import fs from 'node:fs';
import path from 'node:path';

export interface EmailSendResult {
  deliveredLive: boolean;
  provider: string;
  error?: string;
  htmlBody: string;
  textBody: string;
}

export interface EmailServiceConfig {
  brevoApiKey?: string;
  brevoSenderEmail?: string;
  brevoSenderName?: string;
  brevoWhatsappSender?: string;
  brevoWhatsappTemplateId?: string;
  resendApiKey?: string;
  sendgridApiKey?: string;
  webhookUrl?: string;
  fromAddress?: string;
}

interface RootBrevoConfig {
  apiKey?: string;
  senderEmail?: string;
  senderName?: string;
  whatsappSenderNumber?: string;
  whatsappTemplateId?: string;
}

let runtimeBrevoOverride: RootBrevoConfig | null = null;

export function setRuntimeBrevoConfig(cfg?: RootBrevoConfig | null): void {
  if (!cfg || typeof cfg !== 'object') {
    runtimeBrevoOverride = null;
    return;
  }
  runtimeBrevoOverride = {
    ...(cfg.apiKey ? { apiKey: cfg.apiKey.trim() } : {}),
    ...(cfg.senderEmail ? { senderEmail: cfg.senderEmail.trim() } : {}),
    ...(cfg.senderName ? { senderName: cfg.senderName.trim() } : {}),
    ...(cfg.whatsappSenderNumber ? { whatsappSenderNumber: cfg.whatsappSenderNumber.trim() } : {}),
    ...(cfg.whatsappTemplateId ? { whatsappTemplateId: cfg.whatsappTemplateId.trim() } : {}),
  };
}

function getRootBrevoConfigPath(): string {
  try {
    return path.resolve(typeof process !== 'undefined' && typeof process.cwd === 'function' ? process.cwd() : '.', 'brevo.config.json');
  } catch {
    return 'brevo.config.json';
  }
}

function readRootBrevoConfig(): RootBrevoConfig {
  try {
    const cfgPath = getRootBrevoConfigPath();
    if (!fs.existsSync(cfgPath)) return {};
    const raw = fs.readFileSync(cfgPath, 'utf8');
    const parsed = JSON.parse(raw) as RootBrevoConfig;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function maskSecret(secret?: string): string | undefined {
  const s = String(secret || '').trim();
  if (!s) return undefined;
  if (s.length <= 8) return '••••••••';
  return `${s.slice(0, 6)}••••${s.slice(-4)}`;
}

export function normalizeWhatsAppPhone(phone?: string): string {
  const raw = String(phone || '').trim();
  if (!raw) return '';
  let digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('03') && digits.length === 11) {
    digits = `92${digits.slice(1)}`;
  } else if (digits.startsWith('0') && digits.length >= 10 && digits.length <= 12) {
    digits = `92${digits.slice(1)}`;
  }
  return digits;
}

export function saveRootBrevoConfig(params: {
  apiKey?: string;
  senderEmail?: string;
  senderName?: string;
  whatsappSenderNumber?: string;
  whatsappTemplateId?: string;
}): {
  configured: boolean;
  maskedApiKey?: string;
  senderEmail: string;
  senderName: string;
  whatsappConfigured: boolean;
  whatsappSenderNumber: string;
  whatsappTemplateId: string;
} {
  const current = { ...readRootBrevoConfig(), ...(runtimeBrevoOverride || {}) };
  const nextApiKey =
    typeof params.apiKey === 'string' && params.apiKey.trim() && !params.apiKey.includes('••••')
      ? params.apiKey.trim()
      : current.apiKey || '';
  const nextConfig: RootBrevoConfig = {
    apiKey: nextApiKey,
    senderEmail:
      typeof params.senderEmail === 'string' ? params.senderEmail.trim() : current.senderEmail || '',
    senderName:
      typeof params.senderName === 'string' && params.senderName.trim()
        ? params.senderName.trim()
        : current.senderName || 'MarkIt Campus',
    whatsappSenderNumber:
      typeof params.whatsappSenderNumber === 'string'
        ? normalizeWhatsAppPhone(params.whatsappSenderNumber) || params.whatsappSenderNumber.trim()
        : current.whatsappSenderNumber || '',
    whatsappTemplateId:
      typeof params.whatsappTemplateId === 'string'
        ? params.whatsappTemplateId.trim()
        : current.whatsappTemplateId || '',
  };
  runtimeBrevoOverride = nextConfig;
  try {
    fs.writeFileSync(getRootBrevoConfigPath(), `${JSON.stringify(nextConfig, null, 2)}\n`, 'utf8');
  } catch {
    // Cloudflare Workers / read-only FS: persisted in registry/Durable Object instead
  }
  return getBrevoStatus();
}

export function getBrevoStatus(): {
  configured: boolean;
  maskedApiKey?: string;
  senderEmail: string;
  senderName: string;
  whatsappConfigured: boolean;
  whatsappSenderNumber: string;
  whatsappTemplateId: string;
} {
  const cfg = getEmailConfig();
  const waNum = cfg.brevoWhatsappSender || '';
  return {
    configured: Boolean(cfg.brevoApiKey),
    maskedApiKey: maskSecret(cfg.brevoApiKey),
    senderEmail: cfg.brevoSenderEmail || cfg.fromAddress?.match(/<([^>]+)>/)?.[1] || 'no-reply@markitcampus.com',
    senderName: cfg.brevoSenderName || 'MarkIt Campus',
    whatsappConfigured: Boolean(cfg.brevoApiKey && waNum),
    whatsappSenderNumber: waNum,
    whatsappTemplateId: cfg.brevoWhatsappTemplateId || '',
  };
}

function getEmailConfig(): EmailServiceConfig {
  const rootBrevo = { ...readRootBrevoConfig(), ...(runtimeBrevoOverride || {}) };
  const brevoApiKey =
    process.env.BREVO_API_KEY?.trim() || runtimeBrevoOverride?.apiKey?.trim() || rootBrevo.apiKey?.trim() || undefined;
  const brevoSenderEmail =
    process.env.BREVO_SENDER_EMAIL?.trim() ||
    runtimeBrevoOverride?.senderEmail?.trim() ||
    rootBrevo.senderEmail?.trim() ||
    undefined;
  const brevoSenderName =
    process.env.BREVO_SENDER_NAME?.trim() ||
    runtimeBrevoOverride?.senderName?.trim() ||
    rootBrevo.senderName?.trim() ||
    'MarkIt Campus';
  const brevoWhatsappSender =
    normalizeWhatsAppPhone(
      process.env.BREVO_WHATSAPP_SENDER?.trim() ||
        runtimeBrevoOverride?.whatsappSenderNumber?.trim() ||
        rootBrevo.whatsappSenderNumber?.trim()
    ) || undefined;
  const brevoWhatsappTemplateId =
    process.env.BREVO_WHATSAPP_TEMPLATE_ID?.trim() ||
    runtimeBrevoOverride?.whatsappTemplateId?.trim() ||
    rootBrevo.whatsappTemplateId?.trim() ||
    undefined;
  return {
    brevoApiKey,
    brevoSenderEmail,
    brevoSenderName,
    brevoWhatsappSender,
    brevoWhatsappTemplateId,
    resendApiKey: process.env.RESEND_API_KEY?.trim() || undefined,
    sendgridApiKey: process.env.SENDGRID_API_KEY?.trim() || undefined,
    webhookUrl: process.env.SMTP_WEBHOOK_URL?.trim() || undefined,
    fromAddress:
      process.env.MAIL_FROM?.trim() ||
      (brevoSenderEmail ? `${brevoSenderName} <${brevoSenderEmail}>` : 'MarkIt Campus <onboarding@resend.dev>'),
  };
}

function escapeHtml(text?: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildAdminAccessEmailHtml(params: {
  schoolName: string;
  schoolCode: string;
  principalName: string;
  adminEmail: string;
  temporaryPassword: string;
  otpCode: string;
  loginUrl?: string;
}): { subject: string; htmlBody: string; textBody: string } {
  const subject = `MarkIt Admin Access & Verification Code — ${params.schoolName}`;
  const htmlBody = `
  <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #f8fafc; padding: 24px; border-radius: 16px; border: 1px solid #e2e8f0;">
    <div style="background: linear-gradient(135deg, #091d4a 0%, #14367a 100%); color: #ffffff; padding: 22px 24px; border-radius: 12px;">
      <p style="margin: 0; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; opacity: 0.8;">MarkIt Multi-School Access</p>
      <h1 style="margin: 6px 0 0; font-size: 20px; font-weight: 700;">${escapeHtml(params.schoolName)}</h1>
      <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.9;">School Code: <strong>${escapeHtml(params.schoolCode)}</strong></p>
    </div>
    <div style="background: #ffffff; padding: 22px 24px; border-radius: 12px; margin-top: 16px; border: 1px solid #e2e8f0; color: #0f172a;">
      <p style="margin: 0 0 12px; font-size: 14px;">Hello <strong>${escapeHtml(params.principalName)}</strong>,</p>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.55; color: #334155;">
        Super Admin has provisioned your Principal / Administrator portal access for <strong>${escapeHtml(params.schoolName)}</strong>.
      </p>
      <div style="background: #f1f5f9; padding: 14px 16px; border-radius: 10px; margin-bottom: 16px;">
        <div style="font-size: 12px; color: #475569; margin-bottom: 4px;">Login Email: <strong style="color: #091d4a;">${escapeHtml(params.adminEmail)}</strong></div>
        <div style="font-size: 12px; color: #475569;">Temporary Password: <strong style="color: #091d4a; font-family: monospace;">${escapeHtml(params.temporaryPassword)}</strong></div>
      </div>
      <div style="background: #eff6ff; border: 1px solid #bfdbfe; padding: 16px; border-radius: 10px; text-align: center; margin-bottom: 16px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #1d4ed8; font-weight: 700;">2-Step First-Login Verification OTP</div>
        <div style="font-size: 30px; letter-spacing: 0.25em; font-weight: 800; color: #091d4a; font-family: monospace; margin-top: 6px;">${escapeHtml(params.otpCode)}</div>
        <div style="font-size: 11px; color: #475569; margin-top: 6px;">Sign in with your Email + Temporary Password, verify this OTP, and set your custom password.</div>
      </div>
      <p style="margin: 0; font-size: 12px; color: #64748b;">If you did not expect this access invitation, please ignore this email.</p>
    </div>
  </div>`;

  const textBody = [
    `MarkIt Admin Access — ${params.schoolName} (${params.schoolCode})`,
    `Hello ${params.principalName},`,
    `Login Email: ${params.adminEmail}`,
    `Temporary Password: ${params.temporaryPassword}`,
    `2-Step Verification OTP Code: ${params.otpCode}`,
    `Sign in using your Email & Temporary Password, enter the OTP code, and set your new custom password.`,
  ].join('\n');

  return { subject, htmlBody, textBody };
}

export function buildAdminOtpEmailHtml(params: {
  schoolName: string;
  principalName: string;
  adminEmail: string;
  otpCode: string;
}): { subject: string; htmlBody: string; textBody: string } {
  const subject = `Your MarkIt Verification OTP (${params.otpCode}) — ${params.schoolName}`;
  const htmlBody = `
  <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #f8fafc; padding: 24px; border-radius: 16px; border: 1px solid #e2e8f0;">
    <div style="background: #091d4a; color: #ffffff; padding: 18px 22px; border-radius: 12px;">
      <h2 style="margin: 0; font-size: 18px;">2-Step Email Verification</h2>
      <p style="margin: 4px 0 0; font-size: 12px; opacity: 0.85;">${escapeHtml(params.schoolName)}</p>
    </div>
    <div style="background: #ffffff; padding: 22px; border-radius: 12px; margin-top: 14px; border: 1px solid #e2e8f0;">
      <p style="margin: 0 0 12px; font-size: 14px;">Hello <strong>${escapeHtml(params.principalName)}</strong>,</p>
      <p style="margin: 0 0 14px; font-size: 14px; color: #334155;">Use this 6-digit OTP code to verify your Admin email and configure your permanent password:</p>
      <div style="background: #eff6ff; border: 1px dashed #3b82f6; padding: 14px; border-radius: 10px; text-align: center;">
        <span style="font-size: 32px; font-weight: 800; letter-spacing: 0.25em; color: #091d4a; font-family: monospace;">${escapeHtml(params.otpCode)}</span>
      </div>
      <p style="margin: 14px 0 0; font-size: 12px; color: #64748b;">This verification code expires in 15 minutes.</p>
    </div>
  </div>`;

  const textBody = `Hello ${params.principalName}, your MarkIt 2-Step Verification OTP for ${params.schoolName} is: ${params.otpCode}. It expires in 15 minutes.`;
  return { subject, htmlBody, textBody };
}

export function buildDemoApprovalOtpEmailHtml(params: {
  brandName: string;
  schoolName: string;
  email: string;
  temporaryPassword: string;
  otpCode: string;
  daysGranted: number;
  expiresAt: string;
}): { subject: string; htmlBody: string; textBody: string } {
  const subject = `${params.brandName} Demo Approved (${params.daysGranted} Day Trial) — OTP: ${params.otpCode}`;
  const htmlBody = `
  <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #f8fafc; padding: 24px; border-radius: 16px; border: 1px solid #e2e8f0;">
    <div style="background: linear-gradient(135deg, #091d4a 0%, #14367a 100%); color: #ffffff; padding: 22px 24px; border-radius: 12px;">
      <p style="margin: 0; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; opacity: 0.85;">${escapeHtml(params.brandName)} Interactive Demo</p>
      <h1 style="margin: 6px 0 0; font-size: 20px; font-weight: 700;">${escapeHtml(params.schoolName)}</h1>
      <p style="margin: 4px 0 0; font-size: 12px; opacity: 0.9;">Approved Access: <strong>${params.daysGranted} Day(s)</strong> · Valid until ${escapeHtml(params.expiresAt.slice(0, 10))}</p>
    </div>
    <div style="background: #ffffff; padding: 22px 24px; border-radius: 12px; margin-top: 16px; border: 1px solid #e2e8f0; color: #0f172a;">
      <p style="margin: 0 0 12px; font-size: 14px;">Your interactive sandbox demo request has been approved by Super Admin.</p>
      <div style="background: #f1f5f9; padding: 14px 16px; border-radius: 10px; margin-bottom: 16px;">
        <div style="font-size: 12px; color: #475569; margin-bottom: 4px;">Demo Email: <strong style="color: #091d4a;">${escapeHtml(params.email)}</strong></div>
        <div style="font-size: 12px; color: #475569;">Demo Password: <strong style="color: #091d4a; font-family: monospace;">${escapeHtml(params.temporaryPassword)}</strong></div>
      </div>
      <div style="background: #eff6ff; border: 1px solid #bfdbfe; padding: 16px; border-radius: 10px; text-align: center;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #1d4ed8; font-weight: 700;">First-Login Verification OTP</div>
        <div style="font-size: 30px; letter-spacing: 0.25em; font-weight: 800; color: #091d4a; font-family: monospace; margin-top: 6px;">${escapeHtml(params.otpCode)}</div>
      </div>
    </div>
  </div>`;
  const textBody = [
    `${params.brandName} Demo Approved (${params.daysGranted} Day(s), expires ${params.expiresAt.slice(0, 10)})`,
    `Demo Email: ${params.email}`,
    `Password: ${params.temporaryPassword}`,
    `First-Login OTP: ${params.otpCode}`,
  ].join('\n');
  return { subject, htmlBody, textBody };
}

export function buildManualDispatchEmailHtml(params: {
  schoolName: string;
  schoolCode: string;
  recipientName: string;
  toEmail: string;
  subject: string;
  bodyText: string;
  temporaryPassword?: string;
}): { subject: string; htmlBody: string; textBody: string } {
  const isPortalCredEmail = Boolean(params.temporaryPassword) || (Boolean(params.schoolCode) && params.schoolCode !== 'CAMPUS');
  const htmlBody = `
  <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #f8fafc; padding: 20px; border-radius: 14px; border: 1px solid #e2e8f0;">
    <div style="background: linear-gradient(135deg, #091d4a 0%, #14367a 100%); color: #ffffff; padding: 16px 20px; border-radius: 10px;">
      <p style="margin: 0; font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; opacity: 0.85;">${escapeHtml(params.schoolName)}</p>
      <h2 style="margin: 4px 0 0; font-size: 17px; font-weight: 700;">${escapeHtml(params.subject)}</h2>
      ${isPortalCredEmail ? `<p style="margin: 4px 0 0; font-size: 12px; opacity: 0.9;">School Code: <strong>${escapeHtml(params.schoolCode)}</strong></p>` : ''}
    </div>
    <div style="background: #ffffff; padding: 20px; border-radius: 10px; margin-top: 12px; border: 1px solid #e2e8f0; color: #0f172a;">
      <p style="margin: 0 0 10px; font-size: 14px;">Hello <strong>${escapeHtml(params.recipientName)}</strong>,</p>
      <p style="margin: 0; font-size: 14px; line-height: 1.6; color: #334155; white-space: pre-line;">${escapeHtml(params.bodyText)}</p>
      ${
        isPortalCredEmail
          ? `<div style="background: #f1f5f9; padding: 12px 14px; border-radius: 8px; margin-top: 14px;">
              <div style="font-size: 12px; color: #475569; margin-bottom: 4px;">Login Email / ID: <strong style="color: #091d4a;">${escapeHtml(params.toEmail)}</strong></div>
              ${params.temporaryPassword ? `<div style="font-size: 12px; color: #475569;">Temporary Password: <strong style="color: #091d4a; font-family: monospace;">${escapeHtml(params.temporaryPassword)}</strong></div>` : ''}
            </div>`
          : ''
      }
    </div>
  </div>`;

  const textBody = [
    `${params.schoolName}${isPortalCredEmail ? ` (${params.schoolCode})` : ''}`,
    `Hello ${params.recipientName},`,
    params.bodyText,
    isPortalCredEmail ? `Login Email: ${params.toEmail}` : '',
    params.temporaryPassword ? `Temporary Password: ${params.temporaryPassword}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return { subject: params.subject, htmlBody, textBody };
}

export function buildSchoolSettingsUpdatedEmailHtml(params: {
  brandName: string;
  schoolName: string;
  schoolCode: string;
  principalName: string;
  adminEmail: string;
  adminId: string;
  adminPassword?: string;
  planType?: string;
  expiresAt?: string | null;
  loginUrl?: string;
  changesSummary?: string[];
  rechargePhone?: string;
}): { subject: string; htmlBody: string; textBody: string } {
  const brand = params.brandName || 'MarkIt Campus';
  const subject = `${brand} Settings & Credentials Updated — ${params.schoolName} (${params.schoolCode})`;
  const portalUrl = params.loginUrl || '/';

  const htmlBody = `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f8fafc; padding: 24px; border-radius: 18px; border: 1px solid #e2e8f0; color: #0f172a;">
    <div style="background: linear-gradient(135deg, #071947 0%, #1e3a8a 100%); color: #ffffff; padding: 24px; border-radius: 14px; text-align: left; box-shadow: 0 4px 14px rgba(7,25,71,0.25);">
      <p style="margin: 0; font-size: 11px; letter-spacing: 0.15em; text-transform: uppercase; color: #71ebd4; font-weight: 700;">${escapeHtml(brand)} · Campus Administration</p>
      <h1 style="margin: 6px 0 0; font-size: 20px; font-weight: 800; color: #ffffff;">${escapeHtml(params.schoolName)}</h1>
      <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.9; color: #e2e8f0;">School Code: <strong style="color: #facc15; font-family: monospace; font-size: 14px;">${escapeHtml(params.schoolCode)}</strong></p>
    </div>

    <div style="background: #ffffff; padding: 24px; border-radius: 14px; margin-top: 16px; border: 1px solid #e2e8f0;">
      <p style="margin: 0 0 12px; font-size: 15px; font-weight: 600;">Respected <strong>${escapeHtml(params.principalName)}</strong>,</p>
      <p style="margin: 0 0 18px; font-size: 13px; line-height: 1.6; color: #334155;">
        Your school settings, account details, or access credentials have been updated by Super Admin on <strong>${escapeHtml(brand)}</strong>. Please find your active credentials and configuration summary below:
      </p>

      <!-- Credentials Box -->
      <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-left: 4px solid #071947; padding: 18px; border-radius: 12px; margin-bottom: 20px;">
        <h3 style="margin: 0 0 12px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: #071947; font-weight: 800;">Principal / Admin Access Credentials</h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <tr>
            <td style="padding: 6px 0; color: #64748b; width: 140px;">School Code:</td>
            <td style="padding: 6px 0; font-family: monospace; font-weight: 700; color: #071947;">${escapeHtml(params.schoolCode)}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;">Admin Login ID:</td>
            <td style="padding: 6px 0; font-family: monospace; font-weight: 700; color: #071947;">${escapeHtml(params.adminId)}</td>
          </tr>
          ${
            params.adminPassword
              ? `<tr>
                  <td style="padding: 6px 0; color: #64748b;">Password:</td>
                  <td style="padding: 6px 0; font-family: monospace; font-weight: 700; color: #059669; font-size: 14px;">${escapeHtml(params.adminPassword)}</td>
                </tr>`
              : ''
          }
          <tr>
            <td style="padding: 6px 0; color: #64748b;">Registered Email:</td>
            <td style="padding: 6px 0; font-weight: 600; color: #334155;">${escapeHtml(params.adminEmail)}</td>
          </tr>
          ${
            params.planType
              ? `<tr>
                  <td style="padding: 6px 0; color: #64748b;">Active Plan:</td>
                  <td style="padding: 6px 0; font-weight: 700; text-transform: capitalize; color: #2563eb;">${escapeHtml(params.planType)}${params.expiresAt ? ` (Valid till ${escapeHtml(params.expiresAt.slice(0, 10))})` : ' (Active)'}</td>
                </tr>`
              : ''
          }
        </table>
      </div>

      ${
        params.changesSummary && params.changesSummary.length > 0
          ? `<div style="background: #f0fdf4; border: 1px solid #bbf7d0; padding: 14px 18px; border-radius: 12px; margin-bottom: 20px;">
              <h4 style="margin: 0 0 8px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: #166534; font-weight: 700;">Recent Updates Applied:</h4>
              <ul style="margin: 0; padding-left: 20px; font-size: 12px; color: #15803d; line-height: 1.6;">
                ${params.changesSummary.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
              </ul>
            </div>`
          : ''
      }

      <div style="text-align: center; margin: 24px 0 16px;">
        <a href="${escapeHtml(portalUrl)}" style="background: #071947; color: #ffffff; padding: 12px 28px; border-radius: 10px; font-weight: 700; text-decoration: none; display: inline-block; font-size: 14px; box-shadow: 0 4px 12px rgba(7,25,71,0.2);">
          Open Campus Portal
        </a>
      </div>

      <!-- Quick Handover Guide -->
      <div style="background: #f1f5f9; padding: 14px 16px; border-radius: 10px; font-size: 12px; color: #475569; line-height: 1.55;">
        <strong style="color: #071947; display: block; margin-bottom: 4px;">Principal Quick Start Guide:</strong>
        1. Open the portal link above.<br/>
        2. Sign in with your <strong>School Code (${escapeHtml(params.schoolCode)})</strong> and <strong>Admin ID (${escapeHtml(params.adminId)})</strong>.<br/>
        3. From the <strong>Directory</strong> tab, you can add teachers, classes, and students directly.
      </div>

      ${
        params.rechargePhone
          ? `<p style="margin: 16px 0 0; font-size: 11px; color: #64748b; text-align: center;">
              Super Admin Support &amp; WhatsApp: <strong>${escapeHtml(params.rechargePhone)}</strong>
            </p>`
          : ''
      }
    </div>
  </div>`;

  const textBody = [
    `${brand} — School Settings & Credentials Updated`,
    `School: ${params.schoolName} (${params.schoolCode})`,
    `Principal: ${params.principalName}`,
    `Admin Login ID: ${params.adminId}`,
    params.adminPassword ? `Password: ${params.adminPassword}` : '',
    `Admin Email: ${params.adminEmail}`,
    params.planType ? `Plan: ${params.planType}` : '',
    params.changesSummary && params.changesSummary.length > 0 ? `Updates:\n- ${params.changesSummary.join('\n- ')}` : '',
    `Portal Link: ${portalUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, htmlBody, textBody };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function buildRawMimeMessage(params: {
  fromEmail?: string;
  toEmail: string;
  subject: string;
  textBody: string;
  htmlBody: string;
}): string {
  const boundary = `markit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const cleanSubject = params.subject.replace(/[\r\n]+/g, ' ').trim();
  const encodedSubject = `=?UTF-8?B?${encodeUtf8Base64(cleanSubject)}?=`;
  const cleanTo = params.toEmail.replace(/[\r\n<>]+/g, '').trim();
  const cleanFrom = params.fromEmail?.replace(/[\r\n<>]+/g, '').trim();

  const headers: string[] = [];
  if (cleanFrom && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanFrom)) {
    headers.push(`From: ${cleanFrom}`);
    headers.push(`Reply-To: ${cleanFrom}`);
  }
  headers.push(`To: ${cleanTo}`);
  headers.push(`Subject: ${encodedSubject}`);
  headers.push('MIME-Version: 1.0');
  headers.push(`Content-Type: multipart/alternative; boundary="${boundary}"`);

  const mime = [
    ...headers,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    encodeUtf8Base64(params.textBody),
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    encodeUtf8Base64(params.htmlBody),
    '',
    `--${boundary}--`,
  ].join('\r\n');

  return bytesToBase64Url(new TextEncoder().encode(mime));
}

export async function sendEmailViaProvider(params: {
  toEmail: string;
  toName?: string;
  subject: string;
  htmlBody: string;
  textBody: string;
  senderName?: string;
  gmailAccessToken?: string;
  gmailFromEmail?: string;
}): Promise<EmailSendResult> {
  const cfg = getEmailConfig();
  const to = params.toEmail.trim().toLowerCase();
  const gmailToken = params.gmailAccessToken?.trim();

  if (gmailToken) {
    try {
      const raw = buildRawMimeMessage({
        fromEmail: params.gmailFromEmail,
        toEmail: to,
        subject: params.subject,
        textBody: params.textBody,
        htmlBody: params.htmlBody,
      });
      const resp = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${gmailToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw }),
      });
      if (resp.ok) {
        return {
          deliveredLive: true,
          provider: params.gmailFromEmail ? `gmail (${params.gmailFromEmail})` : 'gmail',
          htmlBody: params.htmlBody,
          textBody: params.textBody,
        };
      }
      const errText = await resp.text().catch(() => `HTTP ${resp.status}`);
      let parsedMsg = errText;
      try {
        const parsed = JSON.parse(errText) as { error?: { message?: string; status?: string } };
        if (parsed?.error?.message) {
          parsedMsg = parsed.error.message;
        }
      } catch {
        // keep raw text
      }
      return {
        deliveredLive: false,
        provider: 'gmail',
        error: `Gmail (${resp.status}): ${parsedMsg.slice(0, 260)}`,
        htmlBody: params.htmlBody,
        textBody: params.textBody,
      };
    } catch (err) {
      return {
        deliveredLive: false,
        provider: 'gmail',
        error: err instanceof Error ? err.message : 'Gmail network error',
        htmlBody: params.htmlBody,
        textBody: params.textBody,
      };
    }
  }

  if (cfg.brevoApiKey) {
    const senderEmail =
      cfg.brevoSenderEmail ||
      cfg.fromAddress?.match(/<([^>]+)>/)?.[1] ||
      'no-reply@markitcampus.com';
    const senderName = params.senderName?.trim() || cfg.brevoSenderName || 'MarkIt Campus';
    try {
      const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': cfg.brevoApiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { name: senderName, email: senderEmail },
          to: [{ email: to, ...(params.toName?.trim() ? { name: params.toName.trim() } : {}) }],
          subject: params.subject,
          htmlContent: params.htmlBody,
          textContent: params.textBody,
        }),
      });
      if (resp.ok) {
        return {
          deliveredLive: true,
          provider: `brevo (${senderEmail})`,
          htmlBody: params.htmlBody,
          textBody: params.textBody,
        };
      }
      const errText = await resp.text().catch(() => `HTTP ${resp.status}`);
      let parsedMsg = errText;
      try {
        const parsed = JSON.parse(errText) as { message?: string };
        if (parsed?.message) parsedMsg = parsed.message;
      } catch {
        // keep raw text
      }
      return {
        deliveredLive: false,
        provider: 'brevo',
        error: `Brevo (${resp.status}): ${parsedMsg.slice(0, 220)}`,
        htmlBody: params.htmlBody,
        textBody: params.textBody,
      };
    } catch (err) {
      return {
        deliveredLive: false,
        provider: 'brevo',
        error: err instanceof Error ? err.message : 'Brevo network error',
        htmlBody: params.htmlBody,
        textBody: params.textBody,
      };
    }
  }

  if (cfg.resendApiKey) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: cfg.fromAddress,
          to: [to],
          subject: params.subject,
          html: params.htmlBody,
          text: params.textBody,
        }),
      });
      if (resp.ok) {
        return { deliveredLive: true, provider: 'resend', htmlBody: params.htmlBody, textBody: params.textBody };
      }
      const errText = await resp.text().catch(() => `HTTP ${resp.status}`);
      return {
        deliveredLive: false,
        provider: 'resend',
        error: errText.slice(0, 200),
        htmlBody: params.htmlBody,
        textBody: params.textBody,
      };
    } catch (err) {
      return {
        deliveredLive: false,
        provider: 'resend',
        error: err instanceof Error ? err.message : 'Resend network error',
        htmlBody: params.htmlBody,
        textBody: params.textBody,
      };
    }
  }

  if (cfg.sendgridApiKey) {
    try {
      const resp = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.sendgridApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: to }] }],
          from: { email: cfg.fromAddress?.match(/<([^>]+)>/)?.[1] || cfg.fromAddress || 'no-reply@markit.campus' },
          subject: params.subject,
          content: [
            { type: 'text/plain', value: params.textBody },
            { type: 'text/html', value: params.htmlBody },
          ],
        }),
      });
      if (resp.ok) {
        return { deliveredLive: true, provider: 'sendgrid', htmlBody: params.htmlBody, textBody: params.textBody };
      }
      const errText = await resp.text().catch(() => `HTTP ${resp.status}`);
      return {
        deliveredLive: false,
        provider: 'sendgrid',
        error: errText.slice(0, 200),
        htmlBody: params.htmlBody,
        textBody: params.textBody,
      };
    } catch (err) {
      return {
        deliveredLive: false,
        provider: 'sendgrid',
        error: err instanceof Error ? err.message : 'SendGrid network error',
        htmlBody: params.htmlBody,
        textBody: params.textBody,
      };
    }
  }

  if (cfg.webhookUrl) {
    try {
      const resp = await fetch(cfg.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: cfg.fromAddress,
          to,
          subject: params.subject,
          html: params.htmlBody,
          text: params.textBody,
        }),
      });
      if (resp.ok) {
        return { deliveredLive: true, provider: 'webhook', htmlBody: params.htmlBody, textBody: params.textBody };
      }
      return {
        deliveredLive: false,
        provider: 'webhook',
        error: `Webhook returned ${resp.status}`,
        htmlBody: params.htmlBody,
        textBody: params.textBody,
      };
    } catch (err) {
      return {
        deliveredLive: false,
        provider: 'webhook',
        error: err instanceof Error ? err.message : 'Webhook error',
        htmlBody: params.htmlBody,
        textBody: params.textBody,
      };
    }
  }

  return {
    deliveredLive: false,
    provider: 'sandbox-outbox',
    htmlBody: params.htmlBody,
    textBody: params.textBody,
  };
}

export interface WhatsAppSendResult {
  deliveredLive: boolean;
  provider: string;
  toPhone: string;
  error?: string;
}

export async function sendWhatsAppViaBrevo(params: {
  toPhone: string;
  messageText: string;
  templateId?: string | number;
  templateParams?: Record<string, string>;
}): Promise<WhatsAppSendResult> {
  const cfg = getEmailConfig();
  const toDigits = normalizeWhatsAppPhone(params.toPhone);
  if (!toDigits || toDigits.length < 10) {
    return {
      deliveredLive: false,
      provider: 'brevo-whatsapp',
      toPhone: toDigits || params.toPhone,
      error: 'Valid WhatsApp number (with country code, e.g. 923001234567) is required.',
    };
  }
  if (!cfg.brevoApiKey) {
    return {
      deliveredLive: false,
      provider: 'brevo-whatsapp-outbox',
      toPhone: toDigits,
      error: 'Brevo API key not saved yet (logged in WhatsApp Outbox).',
    };
  }
  const senderNumber = cfg.brevoWhatsappSender;
  if (!senderNumber) {
    return {
      deliveredLive: false,
      provider: 'brevo-whatsapp-outbox',
      toPhone: toDigits,
      error: 'Brevo WhatsApp Sender Number not set yet (logged in WhatsApp Outbox).',
    };
  }

  const effectiveTpl = params.templateId ?? cfg.brevoWhatsappTemplateId;
  const numericTpl = effectiveTpl && /^\d+$/.test(String(effectiveTpl).trim()) ? Number(effectiveTpl) : undefined;
  const payload: Record<string, unknown> = {
    senderNumber,
    contactNumbers: [toDigits],
    ...(numericTpl
      ? { templateId: numericTpl, ...(params.templateParams ? { params: params.templateParams } : {}) }
      : { text: params.messageText }),
  };

  try {
    const resp = await fetch('https://api.brevo.com/v3/whatsapp/sendMessage', {
      method: 'POST',
      headers: {
        'api-key': cfg.brevoApiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (resp.ok) {
      return {
        deliveredLive: true,
        provider: `brevo-whatsapp (${senderNumber})`,
        toPhone: toDigits,
      };
    }
    const errText = await resp.text().catch(() => `HTTP ${resp.status}`);
    let parsedMsg = errText;
    try {
      const parsed = JSON.parse(errText) as { message?: string };
      if (parsed?.message) parsedMsg = parsed.message;
    } catch {
      // keep raw
    }
    return {
      deliveredLive: false,
      provider: 'brevo-whatsapp',
      toPhone: toDigits,
      error: `Brevo WhatsApp (${resp.status}): ${parsedMsg.slice(0, 220)}`,
    };
  } catch (err) {
    return {
      deliveredLive: false,
      provider: 'brevo-whatsapp',
      toPhone: toDigits,
      error: err instanceof Error ? err.message : 'Brevo WhatsApp network error',
    };
  }
}

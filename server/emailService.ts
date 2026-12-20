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

const DEFAULT_EMAIL_LOGO_URL = 'https://collagemangementlms.65912.workers.dev/assets/markit-logo.jpg';

function resolveEmailLogoUrl(customLogoUrl?: string, portalOrigin?: string): string {
  const custom = String(customLogoUrl || '').trim();
  if (/^https:\/\//i.test(custom) || /^http:\/\//i.test(custom)) return custom;
  const origin = String(portalOrigin || '').trim().replace(/\/+$/, '');
  if (/^https:\/\//i.test(origin) && !/localhost|127\.0\.0\.1/i.test(origin)) {
    return `${origin}/assets/markit-logo.jpg`;
  }
  return DEFAULT_EMAIL_LOGO_URL;
}

function safeEmailHref(url?: string): string {
  const raw = String(url || '').trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith('/')) return `https://collagemangementlms.65912.workers.dev${raw}`;
  return 'https://collagemangementlms.65912.workers.dev/';
}

function buildBrandedEmailShell(params: {
  brandName: string;
  eyebrow: string;
  title: string;
  metaHtml?: string;
  bodyHtml: string;
  footerNote?: string;
  supportPhone?: string;
  logoUrl?: string;
  portalOrigin?: string;
}): string {
  const brand = params.brandName || 'MarkIt Campus';
  const logoSrc = resolveEmailLogoUrl(params.logoUrl, params.portalOrigin);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background-color:#eef2f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#eef2f7;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:580px;background-color:#ffffff;border:1px solid #dbe3ef;border-radius:18px;overflow:hidden;box-shadow:0 8px 28px rgba(7,25,71,0.08);">
          <!-- Unified Card Header -->
          <tr>
            <td style="background-color:#071947;background-image:linear-gradient(135deg,#071947 0%,#14367a 100%);padding:22px 26px;color:#ffffff;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td width="56" valign="middle" style="padding-right:14px;">
                    <img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(brand)}" width="46" height="46" style="display:block;width:46px;height:46px;border-radius:12px;object-fit:cover;background-color:#ffffff;border:2px solid rgba(113,235,212,0.55);" />
                  </td>
                  <td valign="middle">
                    <div style="font-size:10px;letter-spacing:0.14em;text-transform:uppercase;color:#71ebd4;font-weight:700;line-height:1.3;">${escapeHtml(params.eyebrow)}</div>
                    <div style="font-size:20px;font-weight:800;color:#ffffff;margin-top:3px;line-height:1.25;">${escapeHtml(params.title)}</div>
                    ${params.metaHtml ? `<div style="margin-top:6px;font-size:12px;color:#e2e8f0;line-height:1.35;">${params.metaHtml}</div>` : ''}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Unified Card Body -->
          <tr>
            <td style="padding:24px 26px 22px;background-color:#ffffff;color:#0f172a;font-size:14px;line-height:1.58;">
              ${params.bodyHtml}
            </td>
          </tr>
          <!-- Unified Card Footer -->
          <tr>
            <td style="padding:14px 26px;background-color:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
              ${
                params.supportPhone
                  ? `<div style="font-size:11px;color:#334155;margin-bottom:4px;">Support &amp; WhatsApp: <strong style="color:#071947;">${escapeHtml(params.supportPhone)}</strong></div>`
                  : ''
              }
              <div style="font-size:11px;color:#64748b;line-height:1.45;">
                ${escapeHtml(params.footerNote || `Sent securely by ${brand}. Please do not share sensitive login details.`)}
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderEmailInfoRows(rows: Array<{ label: string; value: string; mono?: boolean; highlight?: boolean }>): string {
  const validRows = rows.filter((r) => r.value !== '');
  if (!validRows.length) return '';
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f8fafc;border:1px solid #cbd5e1;border-left:4px solid #071947;border-radius:12px;margin:16px 0;">
    <tr>
      <td style="padding:12px 16px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
          ${validRows
            .map(
              (r, idx) => `<tr>
                <td style="padding:${idx === 0 ? '2px' : '7px'} 10px ${idx === validRows.length - 1 ? '2px' : '7px'} 0;${idx < validRows.length - 1 ? 'border-bottom:1px solid #e2e8f0;' : ''}font-size:12px;color:#64748b;width:136px;vertical-align:top;">${escapeHtml(r.label)}</td>
                <td style="padding:${idx === 0 ? '2px' : '7px'} 0 ${idx === validRows.length - 1 ? '2px' : '7px'} 0;${idx < validRows.length - 1 ? 'border-bottom:1px solid #e2e8f0;' : ''}font-size:13px;font-weight:700;color:${r.highlight ? '#059669' : '#071947'};${r.mono ? 'font-family:Consolas,Menlo,Monaco,monospace;' : ''}word-break:break-word;vertical-align:top;">${escapeHtml(r.value)}</td>
              </tr>`
            )
            .join('')}
        </table>
      </td>
    </tr>
  </table>`;
}

function renderEmailOtpBox(label: string, otpCode: string, helper?: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;margin:16px 0;">
    <tr>
      <td align="center" style="padding:16px;">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.12em;color:#1d4ed8;font-weight:700;">${escapeHtml(label)}</div>
        <div style="font-size:32px;letter-spacing:0.24em;font-weight:800;color:#071947;font-family:Consolas,Menlo,Monaco,monospace;margin-top:6px;">${escapeHtml(otpCode)}</div>
        ${helper ? `<div style="font-size:11px;color:#475569;margin-top:8px;line-height:1.45;">${escapeHtml(helper)}</div>` : ''}
      </td>
    </tr>
  </table>`;
}

export function buildAdminAccessEmailHtml(params: {
  schoolName: string;
  schoolCode: string;
  principalName: string;
  adminEmail: string;
  temporaryPassword: string;
  otpCode: string;
  loginUrl?: string;
  brandName?: string;
  logoUrl?: string;
  portalOrigin?: string;
}): { subject: string; htmlBody: string; textBody: string } {
  const brand = params.brandName || 'MarkIt Campus';
  const subject = `${brand} Admin Access & Verification Code — ${params.schoolName}`;
  const htmlBody = buildBrandedEmailShell({
    brandName: brand,
    eyebrow: `${brand} · Multi-School Access`,
    title: params.schoolName,
    metaHtml: `School Code: <strong style="color:#facc15;font-family:Consolas,Menlo,monospace;">${escapeHtml(params.schoolCode)}</strong>`,
    logoUrl: params.logoUrl,
    portalOrigin: params.portalOrigin,
    bodyHtml: `
      <p style="margin:0 0 10px;font-size:14px;">Hello <strong>${escapeHtml(params.principalName)}</strong>,</p>
      <p style="margin:0 0 6px;font-size:13px;color:#334155;">
        Super Admin has provisioned your Principal / Administrator portal access for <strong>${escapeHtml(params.schoolName)}</strong>.
      </p>
      ${renderEmailInfoRows([
        { label: 'School Code', value: params.schoolCode, mono: true },
        { label: 'Login Email', value: params.adminEmail },
        { label: 'Temporary Password', value: params.temporaryPassword, mono: true, highlight: true },
      ])}
      ${renderEmailOtpBox(
        '2-Step First-Login Verification OTP',
        params.otpCode,
        'Sign in with your Email + Temporary Password, verify this OTP, and set your custom password.'
      )}
      ${
        params.loginUrl
          ? `<div style="text-align:center;margin:18px 0 4px;">
              <a href="${escapeHtml(safeEmailHref(params.loginUrl))}" style="display:inline-block;background-color:#071947;color:#ffffff;padding:12px 26px;border-radius:10px;font-weight:700;font-size:13px;text-decoration:none;">Open Campus Portal</a>
            </div>`
          : ''
      }
    `,
    footerNote: 'If you did not expect this access invitation, you can safely ignore this email.',
  });

  const textBody = [
    `${brand} Admin Access — ${params.schoolName} (${params.schoolCode})`,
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
  brandName?: string;
  logoUrl?: string;
  portalOrigin?: string;
}): { subject: string; htmlBody: string; textBody: string } {
  const brand = params.brandName || 'MarkIt Campus';
  const subject = `Your ${brand} Verification OTP (${params.otpCode}) — ${params.schoolName}`;
  const htmlBody = buildBrandedEmailShell({
    brandName: brand,
    eyebrow: `${brand} · Security Verification`,
    title: '2-Step Email Verification',
    metaHtml: escapeHtml(params.schoolName),
    logoUrl: params.logoUrl,
    portalOrigin: params.portalOrigin,
    bodyHtml: `
      <p style="margin:0 0 10px;font-size:14px;">Hello <strong>${escapeHtml(params.principalName)}</strong>,</p>
      <p style="margin:0 0 6px;font-size:13px;color:#334155;">
        Use this 6-digit OTP code to verify your Admin email (<strong style="color:#071947;">${escapeHtml(params.adminEmail)}</strong>) and configure your permanent password:
      </p>
      ${renderEmailOtpBox('One-Time Verification Code', params.otpCode, 'This verification code expires in 15 minutes.')}
    `,
    footerNote: `Sent securely by ${brand}. Never share your OTP code with anyone.`,
  });

  const textBody = `Hello ${params.principalName}, your ${brand} 2-Step Verification OTP for ${params.schoolName} is: ${params.otpCode}. It expires in 15 minutes.`;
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
  logoUrl?: string;
  portalOrigin?: string;
}): { subject: string; htmlBody: string; textBody: string } {
  const brand = params.brandName || 'MarkIt Campus';
  const subject = `${brand} Demo Approved (${params.daysGranted} Day Trial) — OTP: ${params.otpCode}`;
  const htmlBody = buildBrandedEmailShell({
    brandName: brand,
    eyebrow: `${brand} · Interactive Demo`,
    title: params.schoolName,
    metaHtml: `Approved Access: <strong style="color:#facc15;">${params.daysGranted} Day(s)</strong> · Valid until ${escapeHtml(params.expiresAt.slice(0, 10))}`,
    logoUrl: params.logoUrl,
    portalOrigin: params.portalOrigin,
    bodyHtml: `
      <p style="margin:0 0 10px;font-size:13px;color:#334155;">
        Your interactive sandbox demo request has been approved by Super Admin. Use the credentials below to explore the portal:
      </p>
      ${renderEmailInfoRows([
        { label: 'Demo Email', value: params.email },
        { label: 'Demo Password', value: params.temporaryPassword, mono: true, highlight: true },
        { label: 'Valid Until', value: params.expiresAt.slice(0, 10) },
      ])}
      ${renderEmailOtpBox('Verification OTP (Valid 24 Hours)', params.otpCode, 'Enter this 6-digit code to sign in to your demo. This OTP is valid for 24 hours.')}
      <p style="margin:12px 0 0;font-size:12px;color:#64748b;line-height:1.5;">
        Note: For your security, a fresh OTP is sent to your email every time you sign in with your ID &amp; password. If you face any issue or your demo access expires, please apply again for a demo.
      </p>
      <div style="text-align:center;margin:18px 0 4px;">
        <a href="${escapeHtml(safeEmailHref(params.portalOrigin ? `${params.portalOrigin.replace(/\/+$/, '')}/demo` : '/demo'))}" style="display:inline-block;background-color:#071947;color:#ffffff;padding:12px 26px;border-radius:10px;font-weight:700;font-size:13px;text-decoration:none;">Launch Demo Sandbox</a>
      </div>
    `,
  });
  const textBody = [
    `${brand} Demo Approved (${params.daysGranted} Day(s), expires ${params.expiresAt.slice(0, 10)})`,
    `Demo Email: ${params.email}`,
    `Password: ${params.temporaryPassword}`,
    `Verification OTP (Valid 24 Hours): ${params.otpCode}`,
    `If you face any issue or your access expires, please apply again for a demo.`,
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
  brandName?: string;
  logoUrl?: string;
  portalOrigin?: string;
}): { subject: string; htmlBody: string; textBody: string } {
  const brand = params.brandName || 'MarkIt Campus';
  const isPortalCredEmail =
    Boolean(params.temporaryPassword) || (Boolean(params.schoolCode) && params.schoolCode !== 'CAMPUS');
  const htmlBody = buildBrandedEmailShell({
    brandName: brand,
    eyebrow: params.schoolName,
    title: params.subject,
    metaHtml: isPortalCredEmail
      ? `School Code: <strong style="color:#facc15;font-family:Consolas,Menlo,monospace;">${escapeHtml(params.schoolCode)}</strong>`
      : undefined,
    logoUrl: params.logoUrl,
    portalOrigin: params.portalOrigin,
    bodyHtml: `
      <p style="margin:0 0 10px;font-size:14px;">Hello <strong>${escapeHtml(params.recipientName)}</strong>,</p>
      <div style="margin:0 0 6px;font-size:13px;line-height:1.65;color:#334155;white-space:pre-line;">${escapeHtml(params.bodyText)}</div>
      ${
        isPortalCredEmail
          ? renderEmailInfoRows([
              { label: 'School Code', value: params.schoolCode, mono: true },
              { label: 'Login Email / ID', value: params.toEmail },
              ...(params.temporaryPassword
                ? [{ label: 'Temporary Password', value: params.temporaryPassword, mono: true, highlight: true }]
                : []),
            ])
          : ''
      }
    `,
  });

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
  logoUrl?: string;
  portalOrigin?: string;
}): { subject: string; htmlBody: string; textBody: string } {
  const brand = params.brandName || 'MarkIt Campus';
  const subject = `${brand} Settings & Credentials Updated — ${params.schoolName} (${params.schoolCode})`;
  const portalUrl = safeEmailHref(params.loginUrl || '/');

  const updatesHtml =
    params.changesSummary && params.changesSummary.length > 0
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;margin:16px 0;">
          <tr>
            <td style="padding:14px 16px;">
              <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#166534;font-weight:700;margin-bottom:6px;">Recent Updates Applied</div>
              <ul style="margin:0;padding-left:18px;font-size:12px;color:#15803d;line-height:1.6;">
                ${params.changesSummary.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
              </ul>
            </td>
          </tr>
        </table>`
      : '';

  const htmlBody = buildBrandedEmailShell({
    brandName: brand,
    eyebrow: `${brand} · Campus Administration`,
    title: params.schoolName,
    metaHtml: `School Code: <strong style="color:#facc15;font-family:Consolas,Menlo,monospace;">${escapeHtml(params.schoolCode)}</strong>`,
    logoUrl: params.logoUrl,
    portalOrigin: params.portalOrigin,
    supportPhone: params.rechargePhone,
    bodyHtml: `
      <p style="margin:0 0 10px;font-size:14px;">Respected <strong>${escapeHtml(params.principalName)}</strong>,</p>
      <p style="margin:0 0 6px;font-size:13px;color:#334155;">
        Your school settings and access credentials have been updated by Super Admin on <strong>${escapeHtml(brand)}</strong>. Everything you need to sign in is below:
      </p>
      ${renderEmailInfoRows([
        { label: 'School Code', value: params.schoolCode, mono: true },
        { label: 'Admin Login ID', value: params.adminId, mono: true },
        ...(params.adminPassword
          ? [{ label: 'Password', value: params.adminPassword, mono: true, highlight: true }]
          : []),
        { label: 'Registered Email', value: params.adminEmail },
        ...(params.planType
          ? [
              {
                label: 'Active Plan',
                value: `${params.planType.charAt(0).toUpperCase() + params.planType.slice(1)}${
                  params.expiresAt ? ` (Valid till ${params.expiresAt.slice(0, 10)})` : ' (Active)'
                }`,
              },
            ]
          : []),
      ])}
      ${updatesHtml}
      <div style="text-align:center;margin:20px 0 4px;">
        <a href="${escapeHtml(portalUrl)}" style="display:inline-block;background-color:#071947;color:#ffffff;padding:12px 28px;border-radius:10px;font-weight:700;font-size:14px;text-decoration:none;">
          Open Campus Portal
        </a>
      </div>
    `,
    footerNote: `Keep these credentials confidential. Sent securely by ${brand}.`,
  });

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

export function buildCustomerPaymentStatusEmailHtml(params: {
  stage: 'submitted' | 'received_processing' | 'rejected';
  brandName: string;
  schoolName: string;
  principalName: string;
  email: string;
  refCode: string;
  planType: 'monthly' | 'yearly';
  amount: number;
  bankUsed?: string;
  paymentReference?: string;
  rejectionReason?: string;
  rechargePhone?: string;
  portalOrigin?: string;
}): { subject: string; htmlBody: string; textBody: string } {
  const brand = params.brandName || 'MarkIt Campus';
  const baseOrigin = (params.portalOrigin || '').trim().replace(/\/+$/, '');
  const subscribeUrl = safeEmailHref(baseOrigin ? `${baseOrigin}/subscribe` : '/subscribe');

  const isReceived = params.stage === 'received_processing';
  const isRejected = params.stage === 'rejected';

  const subject = isReceived
    ? `Payment Received & Processing — ${params.schoolName} (${params.refCode})`
    : isRejected
      ? `Action Needed: Payment Verification Update — ${params.schoolName} (${params.refCode})`
      : `Request Received — ${params.schoolName} (${params.refCode}) | Pending Bank Verification`;

  const eyebrow = isReceived
    ? `${brand} · Payment Confirmed`
    : isRejected
      ? `${brand} · Verification Update`
      : `${brand} · Subscription Request Received`;

  const title = isReceived
    ? 'Your Payment Has Been Received'
    : isRejected
      ? 'Payment Not Matched Yet'
      : 'Request Queued for Bank Check';

  const introHtml = isReceived
    ? `<p style="margin:0 0 12px;font-size:13px;color:#334155;line-height:1.6;">
        Great news! Your payment for <strong>${escapeHtml(params.schoolName)}</strong> has been <strong>received and confirmed in our bank account</strong>. Your campus setup and onboarding process is now <strong>going on</strong>. Our team will send your login credentials and portal link shortly.
      </p>`
    : isRejected
      ? `<p style="margin:0 0 12px;font-size:13px;color:#334155;line-height:1.6;">
          We checked our bank account for reference <strong>${escapeHtml(params.refCode)}</strong>, and we could not match this transfer yet.
          ${params.rejectionReason ? `<br/><strong>Note:</strong> ${escapeHtml(params.rejectionReason)}` : ''}
          <br/>Please double-check your Transaction ID (TRX) or re-upload a clear payment screenshot using the link below.
        </p>`
      : `<p style="margin:0 0 12px;font-size:13px;color:#334155;line-height:1.6;">
          Thank you for submitting your subscription request for <strong>${escapeHtml(params.schoolName)}</strong>. We have logged your details and payment proof. As soon as your transfer appears in our bank account, you will automatically receive a confirmation email notifying you that your payment has been received and your onboarding process is underway.
        </p>`;

  const statusLabel = isReceived
    ? 'PAYMENT RECEIVED — PROCESSING'
    : isRejected
      ? 'NOT MATCHED — ACTION NEEDED'
      : 'AWAITING BANK VERIFICATION';

  const bannerColors = isReceived
    ? 'background-color:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;'
    : isRejected
      ? 'background-color:#fef2f2;border:1px solid #fca5a5;color:#991b1b;'
      : 'background-color:#fffbeb;border:1px solid #fcd34d;color:#92400e;';

  const htmlBody = buildBrandedEmailShell({
    brandName: brand,
    eyebrow,
    title,
    metaHtml: `Reference: <strong style="color:#facc15;font-family:Consolas,Menlo,monospace;">${escapeHtml(params.refCode)}</strong>`,
    portalOrigin: baseOrigin || undefined,
    supportPhone: params.rechargePhone,
    bodyHtml: `
      <p style="margin:0 0 10px;font-size:14px;">Assalam-o-Alaikum <strong>${escapeHtml(params.principalName)}</strong>,</p>
      <div style="padding:10px 14px;border-radius:10px;font-size:11px;font-weight:800;letter-spacing:0.06em;text-align:center;margin:0 0 14px;${bannerColors}">
        ${escapeHtml(statusLabel)}
      </div>
      ${introHtml}
      ${renderEmailInfoRows([
        { label: 'Reference Code', value: params.refCode, mono: true, highlight: true },
        { label: 'School / Academy', value: params.schoolName },
        {
          label: 'Plan & Fee',
          value: `${params.planType.toUpperCase()} · Rs. ${params.amount.toLocaleString()}`,
          mono: true,
        },
        ...(params.bankUsed ? [{ label: 'Bank / Wallet', value: params.bankUsed }] : []),
        ...(params.paymentReference
          ? [{ label: 'Transaction ID (TRX)', value: params.paymentReference, mono: true }]
          : []),
      ])}
      <div style="text-align:center;margin:20px 0 4px;">
        <a href="${escapeHtml(subscribeUrl)}" style="display:inline-block;background-color:#071947;color:#ffffff;padding:12px 26px;border-radius:10px;font-weight:700;font-size:13px;text-decoration:none;">
          ${isRejected ? 'Re-Upload Payment Receipt' : 'View Request Page'}
        </a>
      </div>
    `,
    footerNote: `Keep Reference Code ${params.refCode} handy when contacting support. Sent by ${brand}.`,
  });

  const textBody = [
    `${brand} — ${title}`,
    `Assalam-o-Alaikum ${params.principalName},`,
    `Status: ${statusLabel}`,
    isReceived
      ? `Your payment for ${params.schoolName} has been received and confirmed. Your setup process is now going on.`
      : isRejected
        ? `We could not match your payment for ${params.schoolName} yet.${params.rejectionReason ? ` Note: ${params.rejectionReason}` : ''} Please re-upload your TRX/receipt.`
        : `Your subscription request for ${params.schoolName} has been received and is awaiting bank verification.`,
    `Reference Code: ${params.refCode}`,
    `Plan: ${params.planType.toUpperCase()} · Rs. ${params.amount.toLocaleString()}`,
    params.bankUsed ? `Bank/Wallet: ${params.bankUsed}` : '',
    params.paymentReference ? `TRX: ${params.paymentReference}` : '',
    `Portal Link: ${subscribeUrl}`,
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

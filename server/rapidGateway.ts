import crypto from 'node:crypto';
import type { RapidGatewayPublicStatus } from '../src/types/markit.ts';

// Ephemeral per-boot CSPRNG secret used ONLY in sandbox mode when RAPID_WEBHOOK_SECRET is not set.
// In live mode (RAPID_MODE=live), RAPID_WEBHOOK_SECRET must be configured in server env vars.
const EPHEMERAL_SANDBOX_WEBHOOK_SECRET = crypto.randomBytes(32).toString('hex');

export interface RapidGatewayRuntimeConfig {
  mode: 'live' | 'sandbox';
  merchantId: string;
  apiKey: string;
  webhookSecret: string;
  apiBaseUrl: string;
  configured: boolean;
}

export function getRapidGatewayConfig(): RapidGatewayRuntimeConfig {
  const rawMode = (process.env.RAPID_MODE || '').trim().toLowerCase();
  const merchantId = (process.env.RAPID_MERCHANT_ID || '').trim();
  const apiKey = (process.env.RAPID_API_KEY || '').trim();
  const envWebhookSecret = (process.env.RAPID_WEBHOOK_SECRET || '').trim();
  const apiBaseUrl = (process.env.RAPID_API_BASE_URL || '').trim().replace(/\/+$/, '');

  const hasLiveCreds = Boolean(merchantId && apiKey && envWebhookSecret && apiBaseUrl);
  const mode: 'live' | 'sandbox' = rawMode === 'live' ? 'live' : 'sandbox';

  return {
    mode,
    merchantId,
    apiKey,
    webhookSecret:
      mode === 'live'
        ? envWebhookSecret
        : envWebhookSecret || EPHEMERAL_SANDBOX_WEBHOOK_SECRET,
    apiBaseUrl,
    configured: hasLiveCreds,
  };
}

export function getRapidPublicStatus(): RapidGatewayPublicStatus {
  const cfg = getRapidGatewayConfig();
  const m = cfg.merchantId;
  const merchantIdMasked =
    m.length >= 6 ? `${m.slice(0, 3)}***${m.slice(-2)}` : m ? '***' : undefined;
  return {
    configured: cfg.configured,
    mode: cfg.mode,
    webhookEndpointPath: '/api/payments/rapid/webhook',
    merchantIdMasked,
  };
}

function isBlockedPrivateHostname(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h.endsWith('.localhost')
  ) {
    return true;
  }
  // IPv4 private / loopback / link-local / CGNAT ranges
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  // IPv6 unique local / link-local
  if (h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80')) {
    return true;
  }
  return false;
}

export function validatePublicHttpsUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (isBlockedPrivateHostname(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface CreateRapidSessionParams {
  orderId: string;
  amountPkr: number;
  purpose: 'new_subscription' | 'school_recharge';
  schoolName: string;
  customerEmail: string;
  customerPhone: string;
  customerName: string;
  returnUrl: string;
  webhookUrl: string;
}

export interface CreateRapidSessionResult {
  ok: boolean;
  mode: 'live' | 'sandbox';
  sessionId: string;
  checkoutUrl?: string;
  error?: string;
}

export async function createRapidGatewaySession(
  params: CreateRapidSessionParams
): Promise<CreateRapidSessionResult> {
  const cfg = getRapidGatewayConfig();
  const fallbackSessionId = `RPD-SESS-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

  if (cfg.mode !== 'live') {
    return {
      ok: true,
      mode: 'sandbox',
      sessionId: fallbackSessionId,
    };
  }

  if (!cfg.merchantId || !cfg.apiKey || !cfg.webhookSecret || !cfg.apiBaseUrl) {
    return {
      ok: false,
      mode: 'live',
      sessionId: fallbackSessionId,
      error:
        'Rapid Gateway live credentials (RAPID_MERCHANT_ID, RAPID_API_KEY, RAPID_WEBHOOK_SECRET, RAPID_API_BASE_URL) are not configured on the server.',
    };
  }

  const baseUrl = validatePublicHttpsUrl(cfg.apiBaseUrl);
  if (!baseUrl) {
    return {
      ok: false,
      mode: 'live',
      sessionId: fallbackSessionId,
      error: 'RAPID_API_BASE_URL must be a valid public HTTPS endpoint.',
    };
  }

  const endpointUrl = new URL(`${baseUrl.toString().replace(/\/+$/, '')}/checkout/sessions`);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    const response = await fetch(endpointUrl.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
        'X-Merchant-Id': cfg.merchantId,
      },
      body: JSON.stringify({
        merchantId: cfg.merchantId,
        orderId: params.orderId,
        amount: params.amountPkr,
        currency: 'PKR',
        purpose: params.purpose,
        description: `School Markaz (${params.schoolName}) - ${params.purpose}`,
        customer: {
          name: params.customerName,
          email: params.customerEmail,
          phone: params.customerPhone,
        },
        returnUrl: params.returnUrl,
        webhookUrl: params.webhookUrl,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    const payload = (await response.json().catch(() => ({}))) as {
      sessionId?: string;
      id?: string;
      checkoutUrl?: string;
      paymentUrl?: string;
      redirectUrl?: string;
      error?: string;
      message?: string;
    };

    if (!response.ok) {
      return {
        ok: false,
        mode: 'live',
        sessionId: fallbackSessionId,
        error: payload.error || payload.message || `Rapid Gateway responded with HTTP ${response.status}`,
      };
    }

    const rawCheckoutUrl = payload.checkoutUrl || payload.paymentUrl || payload.redirectUrl || '';
    const safeCheckoutUrl = rawCheckoutUrl ? validatePublicHttpsUrl(rawCheckoutUrl) : null;
    if (!safeCheckoutUrl) {
      return {
        ok: false,
        mode: 'live',
        sessionId: payload.sessionId || payload.id || fallbackSessionId,
        error: 'Rapid Gateway did not return a valid HTTPS checkout URL.',
      };
    }

    return {
      ok: true,
      mode: 'live',
      sessionId: payload.sessionId || payload.id || fallbackSessionId,
      checkoutUrl: safeCheckoutUrl.toString(),
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'live',
      sessionId: fallbackSessionId,
      error: err instanceof Error ? err.message : 'Unable to reach Rapid Payment Gateway.',
    };
  }
}

export function signRapidWebhookPayload(rawBody: string, secret: string, timestamp?: string): string {
  const material = timestamp ? `${timestamp}.${rawBody}` : rawBody;
  return crypto.createHmac('sha256', secret).update(material, 'utf8').digest('hex');
}

export function verifyRapidWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string | null;
  timestampHeader?: string | null;
}): { valid: boolean; reason?: string } {
  const cfg = getRapidGatewayConfig();
  if (cfg.mode === 'live' && !process.env.RAPID_WEBHOOK_SECRET?.trim()) {
    return { valid: false, reason: 'Server webhook secret is not configured.' };
  }

  const rawSig = (params.signatureHeader || '').trim();
  if (!rawSig) {
    return { valid: false, reason: 'Missing webhook signature header.' };
  }

  const cleanSig = rawSig.replace(/^sha256=/i, '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(cleanSig)) {
    return { valid: false, reason: 'Malformed webhook signature format.' };
  }

  const ts = (params.timestampHeader || '').trim();
  if (ts) {
    const tsNum = Number(ts);
    const tsMs = Number.isFinite(tsNum)
      ? tsNum > 1e12
        ? tsNum
        : tsNum * 1000
      : Date.parse(ts);
    if (!Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > 10 * 60 * 1000) {
      return { valid: false, reason: 'Webhook timestamp expired or invalid.' };
    }
  }

  const providedBuf = Buffer.from(cleanSig, 'hex');
  const candidates: string[] = [];
  if (ts) {
    candidates.push(signRapidWebhookPayload(params.rawBody, cfg.webhookSecret, ts));
  }
  candidates.push(signRapidWebhookPayload(params.rawBody, cfg.webhookSecret));

  for (const expectedHex of candidates) {
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf)) {
      return { valid: true };
    }
  }

  return { valid: false, reason: 'Webhook HMAC signature verification failed.' };
}

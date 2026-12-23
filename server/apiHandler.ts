import crypto from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import {
  type AnnouncementAudience,
  type AnnouncementCategory,
  type CompressedFilePayload,
  type DataFormField,
  type AttendanceStatus,
  type BankProvider,
  type TourFormField,
  type CourseMaterialType,
  type CoursePdfAccessMode,
  type CustomProfileFieldTarget,
  type CustomProfileFieldType,
  type UserProfileCustomAnswer,
  DEFAULT_RELATIVE_PASSWORD,
  deriveSchoolPrefix,
  type ExamCycle,
  type ExamCycleMode,
  type ExamMarkRow,
  type ExamPaperSection,
  type ExamStatus,
  type FeeChallanEntry,
  type FeeChallanStatus,
  getTodayDateKey,
  GRADE_CATALOG,
  isCoordinationStaffRole,
  registerServerTimeContextReader,
  type ServerTimeContext,
  type HxAIConfig,
  type HxAIEngineMode,
  type HxAIPendingAction,
  type HxAIRolePermissions,
  type CheckingAnnotation,
  type CheckingHistoryEntry,
  type QuestionMarkItem,
  type SubmissionFileMeta,
  type TestSeriesSlot,
  type PhotoOriginalMeta,
  type SchoolCloudDbConfig,
  type SchoolFirebaseConfig,
  type SchoolModuleKey,
  type SchoolPlanType,
  type SchoolTenant,
  type SectionLetter,
  type StudentFeeLockNotice,
  type TeacherAttendanceStatus,
  type UserProfile,
  type UserRole,
} from '../src/types/markit.ts';
import { handleAdFrameRequest } from './adFrame.ts';
import {
  computeExamGrade,
  convertVoiceTranscriptToBullets,
  executeConfirmedHxAIAction,
  extractMarksFromSheetImageOrText,
  generateExamScheduleWithAI,
  runHxAIChat,
  runTeacherAssignmentAnalysis,
  runTeacherQuizBuilder,
} from './hxaiService.ts';
import {
  getTenantBlockStatus,
  type MarkItMultiTenantManager,
  SUPERADMIN_SCHOOL_ID,
} from './multiTenant.ts';
import {
  analyzeAssignmentForChecking,
  processSmartVoiceAndText,
  transcribeVoiceAudio,
} from './smartAi.ts';
import { MarkItStore, type PersistedSession, type StoredUserRecord } from './store.ts';
import {
  generateVapidKeys,
  sendWebPushNotification,
  type VapidKeyPair,
} from './webPush.ts';

export interface PushAlertPayload {
  title: string;
  body: string;
  tag?: string;
  targetRole?: UserRole;
  targetRoles?: UserRole[];
  targetUserIds?: string[];
}

import {type DiaryModel,translateDiary} from './translation';
export interface ApiContext {
  diaryModel?: DiaryModel;
  manager: MarkItMultiTenantManager;
  broadcastWorkspaceSync: (
    schoolId: string,
    eventSummary?: { kind: string; message: string },
    pushAlert?: PushAlertPayload
  ) => void;
  scheduleBackgroundTask?: (promise: Promise<unknown>) => void;
  onUserIdRedirects?: (schoolId: string, redirectMap: Map<string, string>) => void;
  onSchoolLocked?: (schoolId: string, reason: string) => void;
  onUserLocked?: (
    schoolId: string,
    userId: string,
    reason: string,
    feeNotice?: StudentFeeLockNotice
  ) => void;
  allowedOriginsEnv?: string;
  appUrlEnv?: string;
  requestOrigin?: string;
  storageMode?: string;
}

export async function deliverWebPushForAlert(
  manager: MarkItMultiTenantManager,
  store: MarkItStore,
  pushAlert: PushAlertPayload
): Promise<{ sent: number; failed: number; total: number }> {
  const subs = store.getMatchingPushSubscriptions({
    targetRole: pushAlert.targetRole,
    targetRoles: pushAlert.targetRoles,
    targetUserIds: pushAlert.targetUserIds,
  });
  if (!subs.length) return { sent: 0, failed: 0, total: 0 };
  const vapidKeys = await manager.getOrCreateVapidKeys();
  const expiredEndpoints: string[] = [];
  let sent = 0;
  let failed = 0;

  const tenant = manager.getSchools().find((s) => manager.getSchoolStore(s.id) === store);
  const effectiveLogo = (store.getSchoolLogo() || tenant?.logoUrl || '').trim();
  const logoTag = effectiveLogo
    ? `${effectiveLogo.length}-${effectiveLogo.slice(12, 24).replace(/[^a-zA-Z0-9]/g, '')}-${effectiveLogo.slice(-12).replace(/[^a-zA-Z0-9]/g, '')}`
    : '';
  const logoIcon = tenant && effectiveLogo
    ? `/api/device/school-logo?schoolId=${encodeURIComponent(tenant.id)}&v=${logoTag}`
    : '/assets/markit-logo.jpg';

  await Promise.allSettled(
    subs.map(async (sub) => {
      const res = await sendWebPushNotification(
        { endpoint: sub.endpoint, keys: sub.keys },
        {
          title: pushAlert.title,
          body: pushAlert.body,
          tag: pushAlert.tag || `markit-push-${Date.now()}`,
          url: '/',
          icon: logoIcon,
          badge: '/assets/notif-badge.png',
        },
        vapidKeys
      );
      if (res.ok) {
        sent++;
      } else {
        failed++;
        if (res.gone) expiredEndpoints.push(sub.endpoint);
      }
    })
  );

  if (expiredEndpoints.length > 0) {
    store.removeExpiredPushEndpoints(expiredEndpoints);
  }
  return { sent, failed, total: subs.length };
}

export function toUserProfile(
  u: StoredUserRecord,
  tenant?: SchoolTenant | null,
  schoolLogoOverride?: string
): UserProfile {
  const display = u.nickname || u.name || u.id;
  const parts = display.replace(/^(Sir|Ms\.|Mr\.|Ustadh)\s+/i, '').trim().split(/\s+/);
  const initials =
    parts
      .slice(0, 2)
      .map((p) => p[0] || '')
      .join('')
      .toUpperCase() || 'MK';

  if (u.role === 'superadmin') {
    return {
      id: u.id,
      role: 'superadmin',
      name: u.name,
      nickname: u.nickname || 'Platform Owner',
      bio: u.bio,
      title: 'Super Admin · Multi-School Control',
      subtitle: 'All Registered Schools & Access Licensing',
      initials: initials || 'HS',
      className: 'Platform Control',
      sectionCode: 'SUPER',
      campusCode: 'ALL',
      campusName: 'MarkIt Multi-School Control',
      schoolId: SUPERADMIN_SCHOOL_ID,
      schoolName: 'MarkIt Multi-School Control',
      schoolExpiresAt: null,
    };
  }

  const schoolName = tenant?.name || 'MarkIt School Portal';
  const schoolCode = tenant?.code || 'MK-01';
  const secLabel = u.sectionCode ? `${u.className} · Section ${u.sectionCode}` : u.className;

  return {
    id: u.id,
    role: u.role,
    name: u.name,
    nickname: u.nickname,
    bio: u.bio,
    subjectDetails: u.subjectDetails,
    title:
      u.role === 'vice_principal' ? 'Vice Principal Desk' :
      u.role === 'finance' ? 'Finance & Accounts' :
      u.role === 'coordinator' ? 'Finance & Coordination' :
      u.role === 'admin'
        ? `Principal · ${schoolName}`
        : u.role === 'teacher'
        ? `${u.subjectDetails || u.subject || 'Faculty'} Teacher`
        : `${secLabel} · ${u.id}`,
    subtitle:
      u.role === 'admin'
        ? `${schoolName} (${schoolCode})`
        : u.role === 'teacher'
        ? `${schoolName} · ${u.subjectDetails || u.subject || 'Faculty'}`
        : `${schoolName} · ${secLabel}`,
    className: u.className,
    sectionCode: u.sectionCode,
    sectionLabel: secLabel,
    initials,
    campusCode: schoolCode,
    campusName: schoolName,
    schoolId: tenant?.id,
    schoolName,
    schoolPrefix: deriveSchoolPrefix(schoolName, schoolCode),
    schoolLogo: schoolLogoOverride !== undefined ? schoolLogoOverride : tenant?.logoUrl,
    schoolExpiresAt: tenant?.expiresAt ?? null,
    mustSetupProfile: Boolean(u.mustSetupProfile),
    email: u.email || (u.role === 'admin' ? tenant?.adminEmail : undefined),
    customAnswers: u.customAnswers,
    multiCampusEnabled: Boolean(tenant?.multiCampusEnabled),
    isMultiCampusHead: Boolean(u.role === 'admin' && tenant?.multiCampusEnabled && !tenant?.parentSchoolId),
    parentSchoolId: tenant?.parentSchoolId,
    branchLabel: tenant?.branchLabel,
    maxCampuses: tenant?.maxCampuses,
  };
}

export function doesPushMatchUser(
  pushAlert: PushAlertPayload | undefined,
  user: StoredUserRecord
): boolean {
  if (!pushAlert) return false;
  if (pushAlert.targetRole && pushAlert.targetRole === user.role) return true;
  if (pushAlert.targetRoles && pushAlert.targetRoles.includes(user.role)) return true;
  if (pushAlert.targetUserIds && pushAlert.targetUserIds.length > 0) {
    const lowerId = user.id.toLowerCase();
    return pushAlert.targetUserIds.some((id) => id.toLowerCase() === lowerId);
  }
  return false;
}

export function isAllowedOrigin(
  origin: string | null | undefined,
  allowedOriginsEnv = '',
  appUrlEnv = '',
  requestOrigin = ''
): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    const extraOrigins = allowedOriginsEnv
      .split(',')
      .map((s) => s.trim().replace(/\/+$/, ''))
      .filter(Boolean);
    const appUrl = appUrlEnv.trim().replace(/\/+$/, '');
    const normalized = `${parsed.protocol}//${parsed.host}`;
    if (
      (requestOrigin && normalized === requestOrigin) ||
      extraOrigins.includes(normalized) ||
      (appUrl && appUrl === normalized)
    ) {
      return true;
    }
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    }
    if (parsed.protocol !== 'https:') return false;
    return (
      parsed.hostname.endsWith('.workers.dev') ||
      parsed.hostname.endsWith('.pages.dev') ||
      parsed.hostname.endsWith('.netlify.app') ||
      parsed.hostname.endsWith('.onrender.com') ||
      parsed.hostname.endsWith('.up.railway.app') ||
      parsed.hostname.endsWith('.run.app') ||
      parsed.hostname.endsWith('.web.app') ||
      parsed.hostname.endsWith('.firebaseapp.com')
    );
  } catch {
    return false;
  }
}

export function buildCorsHeaders(
  origin: string | null | undefined,
  allowedOriginsEnv = '',
  appUrlEnv = '',
  requestOrigin = ''
): Record<string, string> {
  if (origin && isAllowedOrigin(origin, allowedOriginsEnv, appUrlEnv, requestOrigin)) {
    return {
      'Access-Control-Allow-Origin': origin,
      Vary: 'Origin',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers':
        'Content-Type, Authorization, X-Gmail-Authorization, X-Gmail-Sender, X-MarkIt-Device-Id, X-Client-Time, X-Client-Date, X-Client-Timezone',
    };
  }
  return {};
}

function jsonResponse(
  data: unknown,
  status = 200,
  corsHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders,
    },
  });
}

async function readJsonBody<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    const text = await req.text();
    if (!text.trim()) return {} as T;
    const parsed = JSON.parse(text);
    return (parsed && typeof parsed === 'object' ? parsed : {}) as T;
  } catch {
    return {} as T;
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.get('authorization');
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function extractGmailSenderHeaders(req: Request): {
  gmailAccessToken?: string;
  gmailFromEmail?: string;
} {
  const rawAuth = req.headers.get('x-gmail-authorization') || '';
  const gmailAccessToken = rawAuth.startsWith('Bearer ')
    ? rawAuth.slice(7).trim() || undefined
    : rawAuth.trim() || undefined;
  const rawSender = req.headers.get('x-gmail-sender')?.trim();
  const gmailFromEmail =
    rawSender && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawSender) ? rawSender : undefined;
  return { gmailAccessToken, gmailFromEmail };
}

type AuthenticatedContext =
  | {
      kind: 'superadmin';
      session: PersistedSession;
      userRecord: StoredUserRecord;
      tenant: null;
      store: null;
    }
  | {
      kind: 'school';
      session: PersistedSession;
      userRecord: StoredUserRecord;
      tenant: SchoolTenant;
      store: MarkItStore;
    };

function authenticateRequest(
  req: Request,
  manager: MarkItMultiTenantManager,
  corsHeaders: Record<string, string>,
  opts?: { allowFeeLocked?: boolean }
): AuthenticatedContext | Response {
  const token = extractBearerToken(req);
  if (!token) {
    return jsonResponse({ error: 'Authentication required' }, 401, corsHeaders);
  }
  const session = manager.getSession(token);
  if (!session) {
    return jsonResponse({ error: 'Invalid or expired session' }, 401, corsHeaders);
  }

  if (session.role === 'superadmin' || session.schoolId === SUPERADMIN_SCHOOL_ID) {
    return {
      kind: 'superadmin',
      session,
      userRecord: manager.getSuperAdminUserRecord(),
      tenant: null,
      store: null,
    };
  }

  const tenant = manager.getSchoolById(session.schoolId || 'school-main');
  if (!tenant) {
    return jsonResponse({ error: 'School account no longer exists.' }, 401, corsHeaders);
  }
  const block = getTenantBlockStatus(tenant);
  if (block.blocked) {
    const isAdminUser = session.role === 'admin';
    const message = isAdminUser
      ? block.reason || `Access locked for ${tenant.name}.`
      : `Portal access for ${tenant.name} is currently locked by administration. Please contact your School Principal.`;
    return jsonResponse(
      {
        error: message,
        notice: block.reason || message,
        schoolLocked: true,
        schoolExpired: block.expired,
        blockedRole: session.role,
        schoolName: tenant.name,
        rechargePhone: manager.getRechargePhone(),
        rechargeMessage: manager.getRechargeMessage(),
      },
      403,
      corsHeaders
    );
  }

  const store = manager.getSchoolStore(tenant.id);
  if (!store) {
    return jsonResponse({ error: 'School database unavailable.' }, 401, corsHeaders);
  }

  const userRecord = store.getUserById(session.userId);
  if (!userRecord || (isCoordinationStaffRole(userRecord.role) && userRecord.isActive===false)) {
    return jsonResponse({ error: 'Account no longer exists' }, 401, corsHeaders);
  }

  if (!opts?.allowFeeLocked) {
    const feeNotice = store.getStudentFeeLockStatus(userRecord);
    if (feeNotice) {
      return jsonResponse(
        {
          error: feeNotice.reason,
          feeLocked: true,
          feeNotice,
        },
        403,
        corsHeaders
      );
    }
  }

  return { kind: 'school', session, userRecord, tenant, store };
}

function requireRole(
  userRecord: StoredUserRecord,
  allowed: UserRole[],
  corsHeaders: Record<string, string>
): Response | null {
  if (!allowed.includes(userRecord.role)) {
    return jsonResponse({ error: 'Insufficient permissions for this action' }, 403, corsHeaders);
  }
  return null;
}

const tempExportFiles = new Map<
  string,
  { buf: Buffer; name: string; mime: string; expiresAt: number }
>();

const requestTimeStorage = new AsyncLocalStorage<ServerTimeContext>();
registerServerTimeContextReader(() => requestTimeStorage.getStore());

function extractRequestTimeContext(req: Request): ServerTimeContext {
  const rawTz = (req.headers.get('x-client-timezone') || '').trim().slice(0, 80);
  let timeZone = 'Asia/Karachi';
  if (rawTz) {
    try {
      Intl.DateTimeFormat(undefined, { timeZone: rawTz });
      timeZone = rawTz;
    } catch {
      // ignore invalid timezone header
    }
  }
  const rawTime = (req.headers.get('x-client-time') || '').trim();
  const localTime =
    rawTime && /^[0-9]{1,2}:[0-9]{2}(?::[0-9]{2})?(?:\s?[AP]M)?$/i.test(rawTime)
      ? rawTime.slice(0, 16)
      : undefined;
  const rawDate = (req.headers.get('x-client-date') || '').trim();
  const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : undefined;
  return { timeZone, localTime, dateKey };
}

export async function handleMarkItApi(req: Request, ctx: ApiContext): Promise<Response | null> {
  const timeCtx = extractRequestTimeContext(req);
  return requestTimeStorage.run(timeCtx, async () => {
    try {
      return await runMarkItApi(req, ctx);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Storage limit reached.')) {
        return jsonResponse(
          { error: error.message },
          507,
          buildCorsHeaders(
            req.headers.get('origin') || '',
            ctx.allowedOriginsEnv,
            ctx.appUrlEnv,
            ctx.requestOrigin || new URL(req.url).origin
          )
        );
      }
      throw error;
    }
  });
}
async function runMarkItApi(req: Request, ctx: ApiContext): Promise<Response | null> {
  const {
    manager,
    onUserIdRedirects,
    onSchoolLocked,
    allowedOriginsEnv,
    appUrlEnv,
    storageMode = 'node-json',
  } = ctx;

  const broadcastForSchool = (
    schoolId: string,
    store: MarkItStore,
    eventSummary?: { kind: string; message: string },
    pushAlert?: PushAlertPayload
  ) => {
    ctx.broadcastWorkspaceSync(schoolId, eventSummary, pushAlert);
    if (pushAlert) {
      const task = deliverWebPushForAlert(manager, store, pushAlert).catch(() => undefined);
      if (ctx.scheduleBackgroundTask) {
        ctx.scheduleBackgroundTask(task);
      }
    }
  };

  const origin = req.headers.get('origin');
  const url = new URL(req.url);
  const cors = buildCorsHeaders(origin, allowedOriginsEnv, appUrlEnv, ctx.requestOrigin || url.origin);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }

  const path = url.pathname;
  const method = req.method.toUpperCase();

  if (method === 'GET' && path === '/api/health') {
    return jsonResponse(
      {
        ok: true,
        dbReady: true,
        storage: storageMode,
        adminSetupRequired: false,
        multiTenant: true,
        time: new Date().toISOString(),
      },
      200,
      cors
    );
  }

  // Ephemeral HTTPS attachment export tickets so mobile browsers & Android WebView
  // can save PNG/PDF/documents directly to Downloads without blob:/data: limits.
  if (method === 'POST' && path === '/api/export/ticket') {
    try {
      const body = (await req.json().catch(() => null)) as {
        fileName?: string;
        mime?: string;
        base64?: string;
      } | null;
      const rawB64 = String(body?.base64 || '').replace(/^data:[^;]+;base64,/i, '');
      if (!rawB64 || rawB64.length > 14 * 1024 * 1024) {
        return jsonResponse({ error: 'Invalid or oversized export file' }, 400, cors);
      }
      const allowedMimes = new Set([
        'image/png',
        'image/jpeg',
        'image/webp',
        'application/pdf',
        'application/octet-stream',
      ]);
      const rawMime = String(body?.mime || 'application/octet-stream').split(';')[0].trim().toLowerCase();
      const mime = allowedMimes.has(rawMime) ? rawMime : 'application/octet-stream';
      const safeName =
        String(body?.fileName || 'MarkIt-Export.png')
          .replace(/[\\/:*?"<>|\r\n]/g, '_')
          .slice(0, 120) || 'MarkIt-Export.png';
      const buf = Buffer.from(rawB64, 'base64');
      if (buf.length === 0 || buf.length > 10 * 1024 * 1024) {
        return jsonResponse({ error: 'Export file exceeds 10 MB limit' }, 400, cors);
      }
      const now = Date.now();
      for (const [k, v] of tempExportFiles.entries()) {
        if (v.expiresAt <= now) tempExportFiles.delete(k);
      }
      while (tempExportFiles.size >= 30) {
        const oldest = tempExportFiles.keys().next().value;
        if (!oldest) break;
        tempExportFiles.delete(oldest);
      }
      const token = crypto.randomBytes(18).toString('base64url');
      tempExportFiles.set(token, {
        buf,
        name: safeName,
        mime,
        expiresAt: now + 3 * 60 * 1000,
      });
      return jsonResponse({ ok: true, token, url: `/api/export/download/${token}` }, 200, cors);
    } catch {
      return jsonResponse({ error: 'Could not prepare export download' }, 400, cors);
    }
  }

  const exportDlMatch = /^\/api\/export\/download\/([A-Za-z0-9_-]{12,64})$/.exec(path);
  if (method === 'GET' && exportDlMatch) {
    const token = exportDlMatch[1];
    const entry = tempExportFiles.get(token);
    if (!entry || entry.expiresAt <= Date.now()) {
      tempExportFiles.delete(token);
      return jsonResponse({ error: 'Download link expired. Please tap Download again.' }, 404, cors);
    }
    const safeName = entry.name.replace(/["\\]/g, '_');
    return new Response(new Uint8Array(entry.buf), {
      status: 200,
      headers: {
        'Content-Type': entry.mime,
        'Content-Disposition': `attachment; filename="${safeName}"`,
        'Content-Length': String(entry.buf.byteLength),
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
        ...cors,
      },
    });
  }

  if (method === 'GET' && path === '/api/auth/status') {
    return jsonResponse(
      {
        adminSetupRequired: false,
        multiTenant: true,
        publicPricing: manager.getPublicLandingConfig(),
      },
      200,
      cors
    );
  }

  if (method === 'GET' && path === '/api/public/adsterra-config') {
    return jsonResponse({ ok: true, config: manager.getPublicAdsterraConfig() }, 200, cors);
  }

  if (method === 'GET' && path === '/api/public/ad-frame') {
    const cfg = manager.getAdsterraConfig();
    return handleAdFrameRequest(req, cfg.blockAdultAds !== false);
  }

  if (method === 'POST' && path === '/api/public/demo-ad-start') {
    const adCfg = manager.getPublicAdsterraConfig();
    if (!adCfg.activeGate) {
      return jsonResponse({ ok: true, required: false }, 200, cors);
    }
    const session = manager.startDemoAdWatch();
    return jsonResponse({ ok: true, required: true, ...session }, 200, cors);
  }

  if (method === 'POST' && path === '/api/public/demo-ad-complete') {
    const body = await readJsonBody<{ sessionId?: string; nativeRewarded?: boolean }>(req);
    const done = manager.completeDemoAdWatch(
      String(body.sessionId || ''),
      body.nativeRewarded === true
    );
    if ('error' in done) {
      return jsonResponse({ error: done.error, remainingSec: done.remainingSec }, 400, cors);
    }
    return jsonResponse(done, 200, cors);
  }

  if (method === 'POST' && path === '/api/public/demo-access') {
    const body = await readJsonBody<{
      email?: string;
      whatsappNumber?: string;
      otpChannel?: 'email' | 'whatsapp';
      schoolName?: string;
      requesterName?: string;
      password?: string;
      adToken?: string;
    }>(req);
    const adCfg = manager.getPublicAdsterraConfig();
    if (adCfg.activeGate) {
      const verified = manager.consumeDemoAdToken(typeof body.adToken === 'string' ? body.adToken : '');
      if (!verified) {
        return jsonResponse(
          {
            error:
              'Please disable your ad blocker and watch the sponsor ad before submitting your demo request.',
            adRequired: true,
          },
          400,
          cors
        );
      }
    }
    const res = manager.requestDemoAccess({
      email: String(body.email || ''),
      otpChannel: 'email',
      schoolName: typeof body.schoolName === 'string' ? body.schoolName : undefined,
      requesterName: typeof body.requesterName === 'string' ? body.requesterName : undefined,
      password: typeof body.password === 'string' ? body.password : undefined,
    });
    if ('error' in res) {
      return jsonResponse({ error: res.error }, 400, cors);
    }
    return jsonResponse({ ok: true, request: res.request, alreadyApproved: res.alreadyApproved }, 200, cors);
  }

  if (method === 'POST' && path === '/api/public/demo-login') {
    const body = await readJsonBody<{ email?: string; password?: string; otp?: string }>(req);
    const gmail = extractGmailSenderHeaders(req);
    const res = await manager.verifyDemoLogin({
      email: String(body.email || ''),
      password: typeof body.password === 'string' ? body.password : undefined,
      otp: typeof body.otp === 'string' ? body.otp : undefined,
      gmailAccessToken: gmail.gmailAccessToken,
      gmailFromEmail: gmail.gmailFromEmail,
    });
    if ('requiresOtp' in res) {
      return jsonResponse(
        {
          requiresOtp: true,
          emailSent: res.emailSent,
          deliveredLive: res.deliveredLive,
          request: res.request,
          error: res.error,
          message: res.error,
        },
        202,
        cors
      );
    }
    if ('expired' in res) {
      return jsonResponse({ expired: true, request: res.request, error: res.error }, 403, cors);
    }
    if ('error' in res) {
      return jsonResponse({ error: res.error }, 403, cors);
    }
    const adCfg = manager.getPublicAdsterraConfig();
    if (adCfg.activeGate) {
      return jsonResponse({ ok: true, requiresAd: true, unlocked: false, request: res.request }, 200, cors);
    }
    return jsonResponse({ ok: true, requiresAd: false, unlocked: true, request: res.request }, 200, cors);
  }

  if (method === 'POST' && path === '/api/public/demo-login-unlock') {
    const body = await readJsonBody<{ adToken?: string }>(req);
    const adCfg = manager.getPublicAdsterraConfig();
    if (adCfg.activeGate) {
      const ok = manager.consumeDemoAdToken(typeof body.adToken === 'string' ? body.adToken : '');
      if (!ok) {
        return jsonResponse(
          { error: 'Please complete the sponsor ad to unlock the demo workspace.', adRequired: true },
          400,
          cors
        );
      }
    }
    return jsonResponse({ ok: true, unlocked: true }, 200, cors);
  }

  if (method === 'POST' && path === '/api/public/demo-extension') {
    const body = await readJsonBody<{ email?: string; requestedDays?: number; reason?: string }>(req);
    const res = manager.requestDemoExtension({
      email: String(body.email || ''),
      requestedDays: body.requestedDays,
      reason: body.reason,
    });
    if ('error' in res) {
      return jsonResponse({ error: res.error }, 400, cors);
    }
    return jsonResponse({ ok: true, request: res.request }, 200, cors);
  }

  if (method === 'POST' && path === '/api/public/demo-resend-otp') {
    const body = await readJsonBody<{ email?: string }>(req);
    const gmail = extractGmailSenderHeaders(req);
    const res = await manager.resendDemoOtp({
      email: String(body.email || ''),
      otpChannel: 'email',
      gmailAccessToken: gmail.gmailAccessToken,
      gmailFromEmail: gmail.gmailFromEmail,
    });
    if ('error' in res) {
      return jsonResponse({ error: res.error }, 400, cors);
    }
    return jsonResponse(res, 200, cors);
  }

  if (method === 'GET' && path === '/api/public/customer-requests/lookup') {
    const emailParam = (url.searchParams.get('email') || '').trim();
    if (!emailParam) {
      return jsonResponse({ found: false }, 200, cors);
    }
    const found = manager.lookupCustomerRequestByEmail(emailParam);
    return jsonResponse(
      {
        found: Boolean(found),
        request: found || undefined,
      },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/public/customer-requests/receipt') {
    const body = await readJsonBody<{
      requestId?: string;
      email?: string;
      receiptImageUrl?: string;
      bankUsed?: string;
      paymentReference?: string;
    }>(req);
    const receipt = String(body.receiptImageUrl || '').trim();
    if (!receipt || receipt.length > 260_000) {
      return jsonResponse(
        { error: 'Please upload a compressed receipt screenshot (under 180 KB).' },
        400,
        cors
      );
    }
    const attached = manager.attachCustomerRequestReceipt({
      requestId: typeof body.requestId === 'string' ? body.requestId : undefined,
      email: String(body.email || ''),
      receiptImageUrl: receipt,
      bankUsed: typeof body.bankUsed === 'string' ? body.bankUsed : undefined,
      paymentReference: typeof body.paymentReference === 'string' ? body.paymentReference : undefined,
    });
    if (!attached.ok || !attached.request) {
      return jsonResponse({ error: attached.error || 'Could not attach payment receipt.' }, 400, cors);
    }
    try {
      const reqOrigin = new URL(req.url).origin;
      await manager.sendCustomerPaymentStatusEmail(attached.request.id, 'submitted', {
        portalOrigin: reqOrigin,
      });
    } catch {
      // Do not fail receipt upload if email provider is temporarily unavailable.
    }
    return jsonResponse({ ok: true, request: attached.request }, 200, cors);
  }

  if (method === 'POST' && path === '/api/public/validate-voucher') {
    const body = await readJsonBody<{ code?: string; planType?: 'monthly' | 'yearly' }>(req);
    const planType: 'monthly' | 'yearly' = body.planType === 'yearly' ? 'yearly' : 'monthly';
    const check = manager.validateVoucher(String(body.code || ''), planType);
    if (!check.valid) {
      return jsonResponse({ ok: false, error: check.error }, 400, cors);
    }
    return jsonResponse(
      {
        ok: true,
        voucher: {
          code: check.voucher.code,
          discountPercent: check.voucher.discountPercent,
          validForPlan: check.voucher.validForPlan,
          note: check.voucher.note,
        },
      },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/public/customer-requests') {
    const body = await readJsonBody<{
      schoolName?: string;
      principalName?: string;
      email?: string;
      phone?: string;
      location?: string;
      studentCount?: number;
      teacherCount?: number;
      planType?: 'monthly' | 'yearly';
      selectedModules?: string[];
      notes?: string;
      paymentMethod?: 'bank_raast' | 'direct_inquiry';
      paymentReference?: string;
      paymentConfirmed?: boolean;
      receiptImageUrl?: string;
      bankUsed?: string;
      customBankName?: string;
      scannedReceiptData?: {
        scannedTid: string;
        detectedBank: string;
        matchedAmount: number;
        scannedAt: string;
      };
      includeHxAI?: boolean;
      voucherCode?: string;
      forceNew?: boolean;
    }>(req);
    const receiptStr = typeof body.receiptImageUrl === 'string' ? body.receiptImageUrl : undefined;
    if (receiptStr && receiptStr.length > 260_000) {
      return jsonResponse(
        { error: 'Receipt image is too large. Please compress below 180 KB.' },
        400,
        cors
      );
    }
    const result = manager.submitCustomerRequest({
      schoolName: String(body.schoolName || ''),
      principalName: String(body.principalName || ''),
      email: String(body.email || ''),
      phone: String(body.phone || ''),
      location: String(body.location || ''),
      studentCount: Number(body.studentCount) || 1,
      teacherCount: Math.max(0, Number(body.teacherCount) || 0),
      planType: body.planType === 'yearly' ? 'yearly' : 'monthly',
      selectedModules: Array.isArray(body.selectedModules) ? body.selectedModules.map(String) : [],
      notes: typeof body.notes === 'string' ? body.notes : undefined,
      paymentMethod: body.paymentMethod,
      paymentReference: typeof body.paymentReference === 'string' ? body.paymentReference : undefined,
      paymentConfirmed: Boolean(body.paymentConfirmed),
      receiptImageUrl: receiptStr,
      bankUsed: typeof body.bankUsed === 'string' ? body.bankUsed : undefined,
      customBankName: typeof body.customBankName === 'string' ? body.customBankName : undefined,
      scannedReceiptData:
        body.scannedReceiptData && typeof body.scannedReceiptData === 'object'
          ? {
              scannedTid: String(body.scannedReceiptData.scannedTid || ''),
              detectedBank: String(body.scannedReceiptData.detectedBank || ''),
              matchedAmount: Number(body.scannedReceiptData.matchedAmount) || 0,
              scannedAt: String(body.scannedReceiptData.scannedAt || ''),
            }
          : undefined,
      includeHxAI: Boolean(body.includeHxAI),
      voucherCode: typeof body.voucherCode === 'string' ? body.voucherCode.trim() : undefined,
      forceNew: Boolean(body.forceNew),
    });
    if (result.duplicateEmail && result.existingRequest) {
      return jsonResponse(
        {
          ok: false,
          duplicateEmail: true,
          existingRequest: result.existingRequest,
          error: result.error || 'Request already submitted for this email.',
        },
        409,
        cors
      );
    }
    if (!result.ok || !result.request) {
      return jsonResponse({ error: result.error || 'Could not submit request.' }, 400, cors);
    }
    let emailNotification: { ok: boolean; deliveredLive: boolean; provider: string } | undefined;
    try {
      const reqOrigin = new URL(req.url).origin;
      const emailRes = await manager.sendCustomerPaymentStatusEmail(result.request.id, 'submitted', {
        portalOrigin: reqOrigin,
      });
      emailNotification = {
        ok: emailRes.ok,
        deliveredLive: emailRes.deliveredLive,
        provider: emailRes.provider,
      };
    } catch {
      // Keep submission successful even if email dispatch fails.
    }
    return jsonResponse({ ok: true, request: result.request, emailNotification }, 201, cors);
  }


  if (method === 'GET' && path === '/api/auth/device-lock-status') {
    const urlObj = new URL(req.url, 'http://localhost');
    const devRaw = (urlObj.searchParams.get('deviceId') || req.headers.get('x-markit-device-id') || '').trim();
    const fwdIp = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
    const deviceLockKey = devRaw
      ? `dev:${devRaw.slice(0, 80)}`
      : `ip:${crypto.createHash('sha256').update(fwdIp || 'unknown').digest('hex').slice(0, 20)}`;
    const lockInfo = manager.checkDeviceLoginLock(deviceLockKey);
    return jsonResponse(lockInfo, 200, cors);
  }

  if (method === 'POST' && path === '/api/auth/login') {
    const body = await readJsonBody<{
      userId?: string;
      password?: string;
      schoolId?: string;
      dateKey?: string;
      deviceId?: string;
    }>(req);
    const { userId, password, schoolId, dateKey, deviceId } = body;
    const cleanDevHeader = (typeof deviceId === 'string' ? deviceId : req.headers.get('x-markit-device-id') || '').trim();
    const fwdIp = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
    const maskedIp = fwdIp ? fwdIp.split('.').slice(0, 2).join('.') + '.*.*' : 'Device';
    const deviceLockKey = cleanDevHeader
      ? `dev:${cleanDevHeader.slice(0, 80)}`
      : `ip:${crypto.createHash('sha256').update(fwdIp || 'unknown').digest('hex').slice(0, 20)}`;

    const preLock = manager.checkDeviceLoginLock(deviceLockKey);
    if (preLock.locked) {
      const hrs = Math.max(1, Math.ceil((preLock.remainingMs || 3600_000) / 3600_000));
      return jsonResponse(
        {
          error: `Too many failed login attempts. This device is locked for ${preLock.lockHours} hours (try again in about ${hrs}h).`,
          deviceLocked: true,
          lockedUntilMs: preLock.lockedUntilMs,
          remainingMs: preLock.remainingMs,
        },
        429,
        cors
      );
    }

    if (!userId || !password || typeof userId !== 'string' || typeof password !== 'string') {
      return jsonResponse({ error: 'Please enter both your ID and password.' }, 400, cors);
    }

    const result = await manager.authenticateLoginAsync({
      userId,
      password,
      schoolId: typeof schoolId === 'string' && schoolId.trim() ? schoolId.trim() : undefined,
    });

    if (result.kind === 'invalid') {
      const attempt = manager.recordFailedLoginAttempt(deviceLockKey, userId, maskedIp);
      if (attempt.locked) {
        return jsonResponse(
          {
            error: `Too many failed login attempts. This device is locked for ${attempt.lockHours} hours.`,
            deviceLocked: true,
            lockedUntilMs: attempt.lockedUntilMs,
            remainingMs: attempt.remainingMs,
          },
          429,
          cors
        );
      }
      return jsonResponse(
        {
          error: `Invalid ID or password.${attempt.remainingAttempts > 0 && attempt.remainingAttempts <= 3 ? ` ${attempt.remainingAttempts} attempt${attempt.remainingAttempts === 1 ? '' : 's'} left before 24h lock.` : ''}`,
          remainingAttempts: attempt.remainingAttempts,
          maxAttempts: attempt.maxAttempts,
        },
        401,
        cors
      );
    }

    manager.clearFailedLoginAttempts(deviceLockKey);

    if (result.kind === 'otp_required') {
      return jsonResponse(
        {
          requiresOtp: true,
          schoolId: result.tenant.id,
          schoolName: result.tenant.name,
          email: result.email,
          maskedEmail: result.maskedEmail,
          deliveredLive: result.deliveredLive,
          provider: result.provider,
          message: `Verification OTP sent to ${result.maskedEmail}. Enter the 6-digit code and set your custom password.`,
        },
        202,
        cors
      );
    }

    if (result.kind === 'disambiguate') {
      return jsonResponse(
        {
          error: 'This ID exists in multiple schools. Select your school below to sign in.',
          requiresSchoolSelection: true,
          matchingSchools: result.matchingSchools,
        },
        409,
        cors
      );
    }

    if (result.kind === 'blocked') {
      const isAdminUser = result.userRole === 'admin';
      const userMessage = isAdminUser
        ? result.error
        : `Portal access for ${result.tenant.name} is locked. Neither students nor teachers can access the portal right now. Contact your School Admin.`;
      const adminStudentCount = isAdminUser
        ? manager.getSchoolStore(result.tenant.id)?.getUsers().filter((u) => u.role === 'student').length ||
          result.tenant.maxStudents ||
          500
        : undefined;
      return jsonResponse(
        {
          error: userMessage,
          notice: isAdminUser ? result.error : userMessage,
          schoolLocked: true,
          schoolExpired: result.expired,
          blockedRole: result.userRole,
          schoolName: result.tenant.name,
          ...(isAdminUser
            ? {
                schoolId: result.tenant.id,
                schoolCode: result.tenant.code,
                planType: result.tenant.planType === 'monthly' ? 'monthly' : 'yearly',
                studentCount: adminStudentCount,
              }
            : {}),
          rechargePhone: manager.getRechargePhone(),
          rechargeMessage: manager.getRechargeMessage(),
        },
        403,
        cors
      );
    }

    if (result.kind === 'fee_blocked') {
      return jsonResponse(
        {
          error: result.feeNotice.reason,
          feeLocked: true,
          feeNotice: result.feeNotice,
        },
        403,
        cors
      );
    }

    const token = crypto.randomBytes(32).toString('hex');
    const resolvedDate =
      dateKey && /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : getTodayDateKey();

    if (result.kind === 'superadmin') {
      const cleanDev = typeof deviceId === 'string' ? deviceId.trim() : '';
      if (cleanDev) {
        manager.clearDeviceBinding(cleanDev);
        for (const s of manager.getSchools()) {
          manager.getSchoolStore(s.id)?.removePushSubscription({ deviceId: cleanDev });
        }
      }
      manager.saveSession({
        token,
        userId: manager.getSuperAdminUserRecord().id,
        role: 'superadmin',
        schoolId: SUPERADMIN_SCHOOL_ID,
        dateKey: resolvedDate,
        deviceId: cleanDev || undefined,
        createdAt: Date.now(),
      });
      return jsonResponse(
        {
          token,
          user: manager.toSuperAdminProfile(),
          workspace: manager.getSuperAdminWorkspace(),
        },
        200,
        cors
      );
    }

    const cleanLoginDev = typeof deviceId === 'string' ? deviceId.trim() : '';
    if (cleanLoginDev) {
      for (const s of manager.getSchools()) {
        const scStore = manager.getSchoolStore(s.id);
        if (!scStore) continue;
        if (s.id !== result.tenant.id) {
          scStore.removePushSubscription({ deviceId: cleanLoginDev });
        } else {
          scStore.reassignDevicePushUser(cleanLoginDev, result.user.id);
        }
      }
      manager.registerDeviceUser(cleanLoginDev, result.user.id, result.tenant.id);
    }
    manager.saveSession({
      token,
      userId: result.user.id,
      role: result.user.role,
      schoolId: result.tenant.id,
      dateKey: resolvedDate,
      deviceId: cleanLoginDev || undefined,
      createdAt: Date.now(),
    });
    return jsonResponse(
      {
        token,
        user: manager.toSchoolUserProfile(result.user, result.tenant),
        workspace: {
          ...result.store.getWorkspaceForUser(result.user, resolvedDate, undefined, {
            includeYearAnalytics: false,
          }),
          hxaiAccess: manager.resolveHxAIAccess(result.tenant.id, result.user.role),
          enabledModules: result.tenant.enabledModules || null,
          ...(result.user.role === 'admin'
            ? { schoolFirebaseConfig: result.tenant.customFirebaseConfig || null }
            : {}),
        },
      },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/auth/verify-admin-otp') {
    const body = await readJsonBody<{
      email?: string;
      schoolId?: string;
      otp?: string;
      newPassword?: string;
      confirmPassword?: string;
      dateKey?: string;
      deviceId?: string;
    }>(req);
    if (!body.email || !body.otp || !body.newPassword) {
      return jsonResponse({ error: 'Email, OTP code, and new password are required.' }, 400, cors);
    }
    if (body.confirmPassword !== undefined && body.newPassword !== body.confirmPassword) {
      return jsonResponse({ error: 'New password and confirm password do not match.' }, 400, cors);
    }
    const verified = manager.verifyAdminOtpAndSetPassword({
      email: body.email,
      schoolId: body.schoolId,
      otp: body.otp,
      newPassword: body.newPassword,
    });
    if ('error' in verified) {
      return jsonResponse({ error: verified.error }, 400, cors);
    }
    const token = crypto.randomBytes(32).toString('hex');
    const resolvedDate =
      body.dateKey && /^\d{4}-\d{2}-\d{2}$/.test(body.dateKey) ? body.dateKey : getTodayDateKey();
    const cleanOtpDev = typeof body.deviceId === 'string' ? body.deviceId.trim() : '';
    if (cleanOtpDev) {
      for (const s of manager.getSchools()) {
        const scStore = manager.getSchoolStore(s.id);
        if (!scStore) continue;
        if (s.id !== verified.tenant.id) {
          scStore.removePushSubscription({ deviceId: cleanOtpDev });
        } else {
          scStore.reassignDevicePushUser(cleanOtpDev, verified.user.id);
        }
      }
      manager.registerDeviceUser(cleanOtpDev, verified.user.id, verified.tenant.id);
    }
    manager.saveSession({
      token,
      userId: verified.user.id,
      role: verified.user.role,
      schoolId: verified.tenant.id,
      dateKey: resolvedDate,
      deviceId: cleanOtpDev || undefined,
      createdAt: Date.now(),
    });
    return jsonResponse(
      {
        token,
        user: manager.toSchoolUserProfile(verified.user, verified.tenant),
        workspace: {
          ...verified.store.getWorkspaceForUser(verified.user, resolvedDate, undefined, {
            includeYearAnalytics: false,
          }),
          hxaiAccess: manager.resolveHxAIAccess(verified.tenant.id, verified.user.role),
          enabledModules: verified.tenant.enabledModules || null,
          ...(verified.user.role === 'admin'
            ? { schoolFirebaseConfig: verified.tenant.customFirebaseConfig || null }
            : {}),
        },
      },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/auth/resend-admin-otp') {
    const body = await readJsonBody<{ email?: string; schoolId?: string }>(req);
    if (!body.email) {
      return jsonResponse({ error: 'Admin email is required.' }, 400, cors);
    }
    const gmail = extractGmailSenderHeaders(req);
    const res = await manager.resendAdminOtp({
      email: body.email,
      schoolId: body.schoolId,
      gmailAccessToken: gmail.gmailAccessToken,
      gmailFromEmail: gmail.gmailFromEmail,
    });
    if ('error' in res) {
      return jsonResponse({ error: res.error }, 400, cors);
    }
    return jsonResponse(res, 200, cors);
  }

  if (method === 'POST' && path === '/api/school/export-backup') {
    const body = await readJsonBody<{ userId?: string; password?: string; schoolId?: string }>(req);
    const res = manager.exportLockedSchoolBackup({
      userId: String(body.userId || ''),
      password: String(body.password || ''),
      schoolId: body.schoolId,
    });
    if ('error' in res) {
      return jsonResponse({ error: res.error }, 403, cors);
    }
    return jsonResponse(res, 200, cors);
  }

  if (method === 'POST' && path === '/api/auth/logout') {
    const auth = authenticateRequest(req, manager, cors, { allowFeeLocked: true });
    if (auth instanceof Response) return auth;
    // Keep device notification binding and push subscription active after logout until a different user signs in
    manager.deleteSession(auth.session.token);
    return jsonResponse({ ok: true, notificationsPreserved: true }, 200, cors);
  }

  if (method === 'POST' && path === '/api/coordination') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({error:'School account required.'},403,cors);
    const body=await readJsonBody<Record<string,unknown>>(req);
    if (body.action==='account'||body.action==='paid') {
      const denied=requireRole(auth.userRecord,['admin'],cors);
      if(denied) return denied;
    }
    try {
      const result=auth.store.coordinate(auth.userRecord,body);
      if(body.action==='download') return jsonResponse(result,200,{'Cache-Control':'no-store',...cors});
      if(body.action==='account' && body.edit && typeof body.id==='string' && (body.password||!body.active))
        manager.evictSingleSchoolUserSessions(auth.tenant.id,body.id);
      broadcastForSchool(auth.tenant.id,auth.store,{kind:'coordination:'+body.action,message:'School records updated'},result.alert);
      return jsonResponse({ok:true},200,cors);
    } catch(e) {
      return jsonResponse({error:e instanceof Error ? e.message : 'Unable to save.'},400,cors);
    }
  }

  if (method === 'GET' && path === '/api/workspace') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind === 'superadmin') {
      return jsonResponse(
        {
          user: manager.toSuperAdminProfile(),
          workspace: manager.getSuperAdminWorkspace(),
        },
        200,
        cors
      );
    }
    const qDate = url.searchParams.get('dateKey') || undefined;
    const qYearRaw = url.searchParams.get('year');
    const qYear = qYearRaw ? parseInt(qYearRaw, 10) : undefined;
    const resolvedYear = qYear && !Number.isNaN(qYear) ? qYear : undefined;
    const resolvedDate =
      qDate && /^\d{4}-\d{2}-\d{2}$/.test(qDate)
        ? qDate
        : auth.session.dateKey || getTodayDateKey();
    auth.session.dateKey = resolvedDate;
    manager.updateSessionDate(auth.session.token, resolvedDate);
    return jsonResponse(
      {
        user: manager.toSchoolUserProfile(auth.userRecord, auth.tenant),
        workspace: {
          ...auth.store.getWorkspaceForUser(auth.userRecord, resolvedDate, resolvedYear, {
            includeYearAnalytics: false,
          }),
          hxaiAccess: manager.resolveHxAIAccess(auth.tenant.id, auth.userRecord.role),
          enabledModules: auth.tenant.enabledModules || null,
          activeModuleLaunch: manager.getActiveModuleLaunch(),
          ...(auth.userRecord.role === 'admin'
            ? {
                schoolFirebaseConfig: auth.tenant.customFirebaseConfig || null,
              }
            : {}),
        },
      },
      200,
      cors
    );
  }

  // ==================== SUPER ADMIN ROUTES ====================
  if (method === 'GET' && path === '/api/superadmin/overview') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    return jsonResponse(manager.getSuperAdminOverview(), 200, cors);
  }

  if(path==='/api/superadmin/storage'&&(method==='GET'||method==='POST')){
    const auth=authenticateRequest(req,manager,cors);
    if(auth instanceof Response)return auth;
    if(auth.kind!=='superadmin')return jsonResponse({error:'Super Admin access only.'},403,cors);
    if(method==='POST'){
      const {id,mb}=await readJsonBody<{id:string,mb:number}>(req);
      if(!manager.setStorageLimit(id,mb))return jsonResponse({error:'Select a school and a valid storage limit.'},400,cors)
    }
    return jsonResponse(manager.storageOverview(),200,{...cors,'Cache-Control':'no-store'})
  }
  if (method === 'POST' && path === '/api/superadmin/credentials') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      currentPassword?: string;
      newId?: string;
      newName?: string;
      newPassword?: string;
    }>(req);
    const res = manager.updateSuperAdminCredentials({
      currentPassword: String(body.currentPassword || ''),
      newId: typeof body.newId === 'string' ? body.newId : undefined,
      newName: typeof body.newName === 'string' ? body.newName : undefined,
      newPassword: typeof body.newPassword === 'string' ? body.newPassword : undefined,
    });
    if ('error' in res) {
      return jsonResponse({ error: res.error }, 400, cors);
    }
    return jsonResponse(
      {
        ok: true,
        account: res.account,
        user: manager.toSuperAdminProfile(),
        overview: manager.getSuperAdminOverview(),
      },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/superadmin/recharge-contact') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      rechargePhone?: string;
      rechargeMessage?: string;
      contactEmail?: string;
      monthlyPrice?: number | string;
      yearlyPrice?: number | string;
    }>(req);
    const updated = manager.updateSuperAdminRechargeContact({
      rechargePhone: typeof body.rechargePhone === 'string' ? body.rechargePhone : undefined,
      rechargeMessage: typeof body.rechargeMessage === 'string' ? body.rechargeMessage : undefined,
      contactEmail: typeof body.contactEmail === 'string' ? body.contactEmail : undefined,
      monthlyPrice: body.monthlyPrice,
      yearlyPrice: body.yearlyPrice,
    });
    return jsonResponse(
      {
        ok: true,
        ...updated,
        publicPricing: manager.getPublicLandingConfig(),
        overview: manager.getSuperAdminOverview(),
      },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/superadmin/saas') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      rechargePhone?: string;
      contactEmail?: string;
      saasConfig?: Record<string, unknown>;
      pricingFormula?: Record<string, unknown>;
    }>(req);
    const publicPricing = manager.updateSaasSettings({
      rechargePhone: typeof body.rechargePhone === 'string' ? body.rechargePhone : undefined,
      contactEmail: typeof body.contactEmail === 'string' ? body.contactEmail : undefined,
      saasConfig: body.saasConfig as Record<string, never> | undefined,
      pricingFormula: body.pricingFormula as Record<string, never> | undefined,
    });
    return jsonResponse(
      {
        ok: true,
        publicPricing,
        overview: manager.getSuperAdminOverview(),
      },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/superadmin/customer-requests/seen') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    manager.markCustomerRequestsSeen();
    return jsonResponse({ ok: true, overview: manager.getSuperAdminOverview() }, 200, cors);
  }

  if (method === 'POST' && path === '/api/superadmin/customer-requests/status') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      requestId?: string;
      paymentVerified?: boolean;
      paymentStatus?: 'pending_payment' | 'awaiting_verification' | 'received_processing' | 'rejected';
      rejectionReason?: string;
      provisionedSchoolId?: string;
      notifyCustomer?: boolean;
    }>(req);
    if (!body.requestId) {
      return jsonResponse({ error: 'requestId is required.' }, 400, cors);
    }
    const updated = manager.updateCustomerRequestStatus(body.requestId, {
      paymentVerified: typeof body.paymentVerified === 'boolean' ? body.paymentVerified : undefined,
      paymentStatus: body.paymentStatus,
      rejectionReason: typeof body.rejectionReason === 'string' ? body.rejectionReason : undefined,
      provisionedSchoolId: typeof body.provisionedSchoolId === 'string' ? body.provisionedSchoolId : undefined,
    });
    if (!updated) {
      return jsonResponse({ error: 'Customer request not found.' }, 404, cors);
    }
    let emailSent: { ok: boolean; deliveredLive: boolean; provider: string; error?: string } | undefined;
    const shouldNotify = body.notifyCustomer !== false;
    if (shouldNotify) {
      const stage =
        updated.paymentStatus === 'received_processing' || body.paymentVerified === true
          ? 'received_processing'
          : updated.paymentStatus === 'rejected'
            ? 'rejected'
            : null;
      if (stage) {
        const gmail = extractGmailSenderHeaders(req);
        const reqOrigin = new URL(req.url).origin;
        emailSent = await manager.sendCustomerPaymentStatusEmail(updated.id, stage, {
          portalOrigin: reqOrigin,
          gmailAccessToken: gmail.gmailAccessToken,
          gmailFromEmail: gmail.gmailFromEmail,
        });
      }
    }
    return jsonResponse(
      { ok: true, request: updated, emailSent, overview: manager.getSuperAdminOverview() },
      200,
      cors
    );
  }

  if (method === 'DELETE' && path.startsWith('/api/superadmin/customer-requests/')) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const requestId = decodeURIComponent(path.slice('/api/superadmin/customer-requests/'.length));
    const ok = manager.deleteCustomerRequest(requestId);
    if (!ok) {
      return jsonResponse({ error: 'Customer request not found.' }, 404, cors);
    }
    return jsonResponse({ ok: true, overview: manager.getSuperAdminOverview() }, 200, cors);
  }

  if (method === 'GET' && path === '/api/superadmin/hxai') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    return jsonResponse({ hxaiConfig: manager.getHxAIConfig() }, 200, cors);
  }

  if (method === 'POST' && path === '/api/superadmin/hxai') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      globalEnabled?: boolean;
      engineMode?: HxAIEngineMode;
      allowAdminUrlAnalysis?: boolean;
      roleAccess?: Partial<HxAIConfig['roleAccess']>;
      futureModules?: Partial<HxAIConfig['futureModules']>;
      schoolOverride?: {
        schoolId: string;
        mode?: 'inherit' | 'enabled' | 'disabled';
        roles?: Partial<HxAIConfig['roleAccess']>;
        engineMode?: HxAIEngineMode;
        allowAdminUrlAnalysis?: boolean;
      };
    }>(req);

    const updated = manager.updateHxAIConfig({
      globalEnabled: typeof body.globalEnabled === 'boolean' ? body.globalEnabled : undefined,
      engineMode: body.engineMode,
      allowAdminUrlAnalysis:
        typeof body.allowAdminUrlAnalysis === 'boolean' ? body.allowAdminUrlAnalysis : undefined,
      roleAccess: body.roleAccess,
      futureModules: body.futureModules,
      schoolOverride: body.schoolOverride,
    });

    if (body.schoolOverride?.schoolId) {
      const store = manager.getSchoolStore(body.schoolOverride.schoolId);
      if (store) {
        broadcastForSchool(body.schoolOverride.schoolId, store, {
          kind: 'hxai:updated',
          message: 'HxAI availability updated by Super Admin',
        });
      }
    } else {
      for (const s of manager.getSchools()) {
        const store = manager.getSchoolStore(s.id);
        if (store) {
          broadcastForSchool(s.id, store, {
            kind: 'hxai:updated',
            message: 'HxAI availability updated by Super Admin',
          });
        }
      }
    }

    return jsonResponse(
      {
        ok: true,
        hxaiConfig: updated,
        overview: manager.getSuperAdminOverview(),
      },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/superadmin/schools') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      name?: string;
      code?: string;
      principalName?: string;
      adminId?: string;
      adminPassword?: string;
      adminEmail?: string;
      adminPhone?: string;
      logoUrl?: string;
      planType?: SchoolPlanType;
      customDays?: number;
      maxStudents?: number;
      maxTeachers?: number;
      storageLimitMb?: number;
      enabledModules?: SchoolModuleKey[];
      seedMode?: 'empty' | 'demo';
      customFirebaseConfig?: SchoolFirebaseConfig | null;
      cloudDbConfig?: SchoolCloudDbConfig | null;
      multiCampusEnabled?: boolean;
      maxCampuses?: number;
      branchLabel?: string;
    }>(req);

    const planType: SchoolPlanType =
      body.planType && ['monthly', 'yearly', 'custom', 'lifetime'].includes(body.planType)
        ? body.planType
        : 'yearly';

    const gmail = extractGmailSenderHeaders(req);
    const created = await manager.createSchool({
      name: String(body.name || ''),
      code: typeof body.code === 'string' ? body.code : undefined,
      principalName: typeof body.principalName === 'string' ? body.principalName : undefined,
      adminId: typeof body.adminId === 'string' ? body.adminId : undefined,
      adminPassword: typeof body.adminPassword === 'string' ? body.adminPassword : undefined,
      adminEmail: body.adminEmail ? String(body.adminEmail) : undefined,
      adminPhone: body.adminPhone ? String(body.adminPhone) : undefined,
      logoUrl: typeof body.logoUrl === 'string' ? body.logoUrl : undefined,
      planType,
      customDays: typeof body.customDays === 'number' ? body.customDays : undefined,
      maxStudents: typeof body.maxStudents === 'number' ? body.maxStudents : undefined,
      maxTeachers: typeof body.maxTeachers === 'number' ? body.maxTeachers : undefined,
      storageLimitMb: typeof body.storageLimitMb === 'number' ? body.storageLimitMb : undefined,
      enabledModules: Array.isArray(body.enabledModules) ? body.enabledModules : undefined,
      seedMode: body.seedMode === 'demo' ? 'demo' : 'empty',
      customFirebaseConfig: body.customFirebaseConfig ?? null,
      cloudDbConfig: body.cloudDbConfig ?? null,
      multiCampusEnabled: Boolean(body.multiCampusEnabled),
      maxCampuses: typeof body.maxCampuses === 'number' ? body.maxCampuses : undefined,
      branchLabel: typeof body.branchLabel === 'string' ? body.branchLabel : undefined,
      gmailAccessToken: gmail.gmailAccessToken,
      gmailFromEmail: gmail.gmailFromEmail,
    });
    if ('error' in created) {
      return jsonResponse({ error: created.error }, 400, cors);
    }
    return jsonResponse(
      {
        school: created.school,
        emailLog: created.emailLog,
        overview: manager.getSuperAdminOverview(),
      },
      200,
      cors
    );
  }

  const superSchoolMatch = /^\/api\/superadmin\/schools\/([^/]+)$/.exec(path);
  if (superSchoolMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const schoolId = decodeURIComponent(superSchoolMatch[1]);

    if (method === 'PATCH') {
      const body = await readJsonBody<{
        name?: string;
        code?: string;
        principalName?: string;
        adminId?: string;
        adminPassword?: string;
        adminEmail?: string;
        adminPhone?: string;
        logoUrl?: string;
        isLocked?: boolean;
        lockReason?: string;
        planType?: SchoolPlanType;
        customDays?: number;
        extendDays?: number;
        expireNow?: boolean;
        maxStudents?: number;
        maxTeachers?: number;
        storageLimitMb?: number;
        enabledModules?: SchoolModuleKey[];
        customFirebaseConfig?: SchoolFirebaseConfig | null;
        cloudDbConfig?: SchoolCloudDbConfig | null;
        multiCampusEnabled?: boolean;
        maxCampuses?: number;
        branchLabel?: string;
        rechargePhone?: string;
        rechargeMessage?: string;
        hxaiOverride?: {
          mode?: 'inherit' | 'enabled' | 'disabled';
          roles?: Partial<HxAIRolePermissions>;
          engineMode?: HxAIEngineMode;
          allowAdminUrlAnalysis?: boolean;
        };
        sendEmail?: boolean;
      }>(req);

      if (typeof body.rechargePhone === 'string' || typeof body.rechargeMessage === 'string') {
        manager.updateSuperAdminRechargeContact({
          rechargePhone: typeof body.rechargePhone === 'string' ? body.rechargePhone : undefined,
          rechargeMessage: typeof body.rechargeMessage === 'string' ? body.rechargeMessage : undefined,
        });
      }

      const updated = manager.updateSchool(schoolId, body);
      if ('error' in updated) {
        return jsonResponse({ error: updated.error }, 400, cors);
      }
      if (body.hxaiOverride && typeof body.hxaiOverride === 'object') {
        manager.updateHxAIConfig({
          schoolOverride: {
            schoolId,
            mode: body.hxaiOverride.mode,
            roles: body.hxaiOverride.roles,
            engineMode: body.hxaiOverride.engineMode,
            allowAdminUrlAnalysis: body.hxaiOverride.allowAdminUrlAnalysis,
          },
        });
      }
      if (updated.adminIdChanged) {
        ctx.onUserIdRedirects?.(
          schoolId,
          new Map([[updated.adminIdChanged.prev.toLowerCase(), updated.adminIdChanged.next]])
        );
      }
      const blockAfter = getTenantBlockStatus(updated.school);
      if (blockAfter.blocked) {
        onSchoolLocked?.(
          schoolId,
          blockAfter.reason || `Portal locked for ${updated.school.name}. Contact Super Admin.`
        );
      } else {
        const schoolStore = manager.getSchoolStore(schoolId);
        if (schoolStore) {
          broadcastForSchool(schoolId, schoolStore, {
            kind: body.hxaiOverride ? 'hxai:updated' : 'school:updated',
            message: `School settings updated by Super Admin`,
          });
        }
      }
      const reqOrigin = new URL(req.url).origin;
      let emailSentResult: unknown = undefined;
      if (body.sendEmail) {
        emailSentResult = await manager.sendSchoolCredentialsEmail(schoolId, {
          changesSummary: updated.changesSummary,
          portalOrigin: reqOrigin,
        });
      }

      return jsonResponse(
        {
          school: updated.school,
          overview: manager.getSuperAdminOverview(),
          emailSent: emailSentResult,
        },
        200,
        cors
      );
    }

    if (method === 'DELETE') {
      const deleted = manager.deleteSchool(schoolId);
      if ('error' in deleted) {
        return jsonResponse({ error: deleted.error }, 400, cors);
      }
      onSchoolLocked?.(schoolId, 'School portal removed by Super Admin.');
      return jsonResponse(
        {
          ok: true,
          overview: manager.getSuperAdminOverview(),
        },
        200,
        cors
      );
    }
  }

  const superSchoolCredEmailMatch = /^\/api\/superadmin\/schools\/([^/]+)\/send-credentials-email$/.exec(path);
  if (method === 'POST' && superSchoolCredEmailMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const schoolId = decodeURIComponent(superSchoolCredEmailMatch[1]);
    const body = await readJsonBody<{ changesSummary?: string[]; customNote?: string }>(req);
    const reqOrigin = new URL(req.url).origin;
    const emailRes = await manager.sendSchoolCredentialsEmail(schoolId, {
      changesSummary: body.changesSummary,
      customNote: body.customNote,
      portalOrigin: reqOrigin,
    });
    if ('error' in emailRes) {
      return jsonResponse({ error: emailRes.error }, 400, cors);
    }
    return jsonResponse(
      {
        ok: true,
        deliveredLive: emailRes.deliveredLive,
        provider: emailRes.provider,
        toEmail: emailRes.toEmail,
        emailLog: emailRes.emailLog,
        overview: manager.getSuperAdminOverview(),
      },
      200,
      cors
    );
  }

  const superSchoolFbSnapMatch = /^\/api\/superadmin\/schools\/([^/]+)\/firebase-snapshot$/.exec(path);
  if (method === 'GET' && superSchoolFbSnapMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const schoolId = decodeURIComponent(superSchoolFbSnapMatch[1]);
    const snapshot = manager.getSchoolFirebaseSnapshot(schoolId);
    if (!snapshot) {
      return jsonResponse({ error: 'School snapshot not found.' }, 404, cors);
    }
    return jsonResponse({ ok: true, snapshot }, 200, cors);
  }

  const superSchoolFbCfgMatch = /^\/api\/superadmin\/schools\/([^/]+)\/firebase-config$/.exec(path);
  if (method === 'POST' && superSchoolFbCfgMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const schoolId = decodeURIComponent(superSchoolFbCfgMatch[1]);
    const body = await readJsonBody<{ config?: SchoolFirebaseConfig | null }>(req);
    const res = manager.updateSchoolFirebaseConfig(schoolId, body.config ?? null);
    if ('error' in res) {
      return jsonResponse({ error: res.error }, 400, cors);
    }
    const store = manager.getSchoolStore(schoolId);
    if (store) {
      broadcastForSchool(schoolId, store, {
        kind: 'cloud_db:updated',
        message: res.school.customFirebaseConfig?.enabled
          ? `Firebase configured by Super Admin (${res.school.customFirebaseConfig.projectId})`
          : 'School Firebase DB reset to platform',
      });
    }
    return jsonResponse(
      {
        ok: true,
        school: res.school,
        overview: manager.getSuperAdminOverview(),
      },
      200,
      cors
    );
  }

  const superSchoolCloudCfgMatch = /^\/api\/superadmin\/schools\/([^/]+)\/cloud-db-config$/.exec(path);
  if (method === 'POST' && superSchoolCloudCfgMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const schoolId = decodeURIComponent(superSchoolCloudCfgMatch[1]);
    const body = await readJsonBody<{ config?: SchoolCloudDbConfig | null }>(req);
    const res = manager.updateSchoolCloudDbConfig(schoolId, body.config ?? null);
    if ('error' in res) {
      return jsonResponse({ error: res.error }, 400, cors);
    }
    const store = manager.getSchoolStore(schoolId);
    if (store) {
      broadcastForSchool(schoolId, store, {
        kind: 'cloud_db:updated',
        message: `Cloud database updated by Super Admin (${res.school.cloudDbConfig?.provider || 'platform'})`,
      });
    }
    return jsonResponse({ ok: true, school: res.school, overview: manager.getSuperAdminOverview() }, 200, cors);
  }

  const superSchoolCloudMigrateMatch = /^\/api\/superadmin\/schools\/([^/]+)\/cloud-db\/migrate$/.exec(path);
  if (method === 'POST' && superSchoolCloudMigrateMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const schoolId = decodeURIComponent(superSchoolCloudMigrateMatch[1]);
    const body = await readJsonBody<{ config?: SchoolCloudDbConfig | null }>(req);
    const res = await manager.migrateSchoolCloudDb(schoolId, body.config ?? null);
    if ('error' in res) {
      return jsonResponse({ error: res.error }, 400, cors);
    }
    return jsonResponse(
      {
        ok: true,
        school: res.school,
        summary: res.summary,
        requiresClientFirebasePush: res.requiresClientFirebasePush,
        snapshot: res.snapshot,
        overview: manager.getSuperAdminOverview(),
      },
      200,
      cors
    );
  }

  if (method === 'GET' && path === '/api/superadmin/vouchers') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    return jsonResponse({ vouchers: manager.getVouchers() }, 200, cors);
  }

  if (method === 'POST' && path === '/api/superadmin/vouchers') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      code?: string;
      discountPercent?: number;
      maxUses?: number;
      expiresAt?: string | null;
      note?: string;
    }>(req);
    const created = manager.createVoucher({
      code: String(body.code || ''),
      discountPercent: Number(body.discountPercent) || 0,
      maxUses: body.maxUses ? Number(body.maxUses) : undefined,
      expiresAt: body.expiresAt || null,
      note: typeof body.note === 'string' ? body.note : undefined,
    });
    if ('error' in created) {
      return jsonResponse({ error: created.error }, 400, cors);
    }
    return jsonResponse({ ok: true, voucher: created.voucher, overview: manager.getSuperAdminOverview() }, 200, cors);
  }

  const voucherDeleteMatch = /^\/api\/superadmin\/vouchers\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && voucherDeleteMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const ok = manager.deleteVoucher(decodeURIComponent(voucherDeleteMatch[1]));
    if (!ok) {
      return jsonResponse({ error: 'Voucher not found.' }, 404, cors);
    }
    return jsonResponse({ ok: true, overview: manager.getSuperAdminOverview() }, 200, cors);
  }

  if (method === 'POST' && path === '/api/superadmin/launch-module') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      moduleKey?: string;
      title?: string;
      description?: string;
      platformScope?: 'all' | 'web' | 'desktop_exe' | 'android_apk';
    }>(req);
    const announcement = manager.publishModuleLaunch({
      moduleKey: String(body.moduleKey || 'new_module'),
      title: String(body.title || 'New Feature Launched!'),
      description: String(body.description || 'A new feature is now live for 24 hours across Web, Desktop EXE, and Android APK.'),
      platformScope: body.platformScope || 'all',
    });
    for (const s of manager.getSchools()) {
      const store = manager.getSchoolStore(s.id);
      if (store) {
        broadcastForSchool(s.id, store, {
          kind: 'module:launched',
          message: announcement.title,
        });
      }
    }
    return jsonResponse({ ok: true, announcement, overview: manager.getSuperAdminOverview() }, 200, cors);
  }

  if (method === 'DELETE' && path === '/api/superadmin/launch-module') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    manager.clearModuleLaunch();
    return jsonResponse({ ok: true, overview: manager.getSuperAdminOverview() }, 200, cors);
  }

  if (method === 'GET' && path === '/api/superadmin/budget-guide-pdf') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    return Response.redirect(new URL('/downloads/Backend-Budget-5000-Users-Plan.pdf',req.url),302);
  }

  const superSchoolFbSyncedMatch = /^\/api\/superadmin\/schools\/([^/]+)\/firebase-synced$/.exec(path);
  if (method === 'POST' && superSchoolFbSyncedMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const schoolId = decodeURIComponent(superSchoolFbSyncedMatch[1]);
    const body = await readJsonBody<{ ownerEmail?: string }>(req);
    manager.markSchoolFirebaseSynced(schoolId, body.ownerEmail);
    return jsonResponse(
      {
        ok: true,
        overview: manager.getSuperAdminOverview(),
      },
      200,
      cors
    );
  }

  if (method === 'GET' && path === '/api/superadmin/emails') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    return jsonResponse({ emails: manager.getEmailLogs() }, 200, cors);
  }

  if (method === 'DELETE' && path === '/api/superadmin/emails') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const cleared = manager.clearAllEmailLogs();
    return jsonResponse(
      { ok: true, cleared, emails: manager.getEmailLogs(), overview: manager.getSuperAdminOverview() },
      200,
      cors
    );
  }

  const emailDeleteMatch = /^\/api\/superadmin\/emails\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && emailDeleteMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const emailId = decodeURIComponent(emailDeleteMatch[1]);
    const ok = manager.deleteEmailLog(emailId);
    if (!ok) {
      return jsonResponse({ error: 'Email log not found.' }, 404, cors);
    }
    return jsonResponse(
      { ok: true, emails: manager.getEmailLogs(), overview: manager.getSuperAdminOverview() },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/superadmin/security') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      otpBypassEnabled?: boolean;
      loginLockoutConfig?: { enabled?: boolean; maxAttempts?: number; lockHours?: number };
      unlockDeviceKey?: string;
      unlockAllDevices?: boolean;
    }>(req);
    let enabled = manager.getOtpBypassEnabled();
    if (body.otpBypassEnabled !== undefined) {
      enabled = manager.setOtpBypassEnabled(Boolean(body.otpBypassEnabled));
    }
    if (body.loginLockoutConfig) {
      manager.updateLoginLockoutConfig(body.loginLockoutConfig);
    }
    if (body.unlockDeviceKey) {
      manager.unlockLoginDevice(String(body.unlockDeviceKey));
    }
    if (body.unlockAllDevices) {
      manager.unlockAllLoginDevices();
    }
    return jsonResponse(
      {
        ok: true,
        otpBypassEnabled: enabled,
        loginLockoutConfig: manager.getLoginLockoutConfig(),
        overview: manager.getSuperAdminOverview(),
      },
      200,
      cors
    );
  }

  const demoApproveMatch = /^\/api\/superadmin\/demo-requests\/([^/]+)\/approve$/.exec(path);
  if (method === 'POST' && demoApproveMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const requestId = decodeURIComponent(demoApproveMatch[1]);
    const body = await readJsonBody<{ action?: 'approve' | 'reject' | 'extend'; days?: number }>(req);
    const action = body.action === 'reject' ? 'reject' : body.action === 'extend' ? 'extend' : 'approve';
    const gmail = extractGmailSenderHeaders(req);
    const res = await manager.approveOrExtendDemoRequest({
      requestId,
      action,
      days: typeof body.days === 'number' ? body.days : Number(body.days) || undefined,
      gmailAccessToken: gmail.gmailAccessToken,
      gmailFromEmail: gmail.gmailFromEmail,
    });
    if ('error' in res) {
      return jsonResponse({ error: res.error }, 400, cors);
    }
    return jsonResponse(
      {
        ok: true,
        request: res.request,
        otpCode: res.otpCode,
        tempPassword: res.tempPassword,
        emailLog: res.emailLog,
        overview: manager.getSuperAdminOverview(),
      },
      200,
      cors
    );
  }

  const demoDeleteMatch = /^\/api\/superadmin\/demo-requests\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && demoDeleteMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const requestId = decodeURIComponent(demoDeleteMatch[1]);
    const ok = manager.deleteDemoRequest(requestId);
    if (!ok) return jsonResponse({ error: 'Demo request not found.' }, 404, cors);
    return jsonResponse({ ok: true, overview: manager.getSuperAdminOverview() }, 200, cors);
  }

  if (method === 'POST' && path === '/api/superadmin/emails/dispatch') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      toEmail?: string;
      recipientName?: string;
      schoolId?: string;
      customSubject?: string;
      customMessage?: string;
    }>(req);
    if (!body.toEmail || !body.toEmail.includes('@')) {
      return jsonResponse({ error: 'Valid recipient email address is required.' }, 400, cors);
    }
    const gmail = extractGmailSenderHeaders(req);
    const sent = await manager.sendCustomAccessEmail({
      toEmail: body.toEmail,
      recipientName: body.recipientName || 'Recipient',
      schoolId: body.schoolId,
      customSubject: typeof body.customSubject === 'string' ? body.customSubject : undefined,
      customMessage: body.customMessage,
      gmailAccessToken: gmail.gmailAccessToken,
      gmailFromEmail: gmail.gmailFromEmail,
    });
    return jsonResponse({ ok: true, email: sent, emailLog: sent, overview: manager.getSuperAdminOverview() }, 200, cors);
  }

  if (method === 'POST' && path === '/api/superadmin/brevo-config') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      apiKey?: string;
      senderEmail?: string;
      senderName?: string;
      whatsappSenderNumber?: string;
      whatsappTemplateId?: string;
    }>(req);
    const brevoStatus = manager.updateBrevoConfig({
      apiKey: typeof body.apiKey === 'string' ? body.apiKey : undefined,
      senderEmail: typeof body.senderEmail === 'string' ? body.senderEmail : undefined,
      senderName: typeof body.senderName === 'string' ? body.senderName : undefined,
      whatsappSenderNumber:
        typeof body.whatsappSenderNumber === 'string' ? body.whatsappSenderNumber : undefined,
      whatsappTemplateId:
        typeof body.whatsappTemplateId === 'string' ? body.whatsappTemplateId : undefined,
    });
    return jsonResponse({ ok: true, brevoStatus, overview: manager.getSuperAdminOverview() }, 200, cors);
  }

  if (method === 'POST' && path === '/api/superadmin/adsterra-config') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      enabled?: boolean;
      requireAdForDemo?: boolean;
      blockAdultAds?: boolean;
      directLinkUrl?: string;
      scriptKey?: string;
      scriptUrl?: string;
      videoAdUrl?: string;
      watchDurationSec?: number;
      videoWatchDurationSec?: number;
      admobEnabled?: boolean;
      admobAppId?: string;
      admobRewardedUnitId?: string;
      admobBannerUnitId?: string;
      admobAppOpenUnitId?: string;
      admobNativeUnitId?: string;
      admobWebPublisherId?: string;
      admobWebRewardedSlot?: string;
      admobWebBannerSlot?: string;
      saasMixAdsEnabled?: boolean;
      adNetworkMixMode?: 'smart_pk_yield' | 'mix' | 'admob_first' | 'adsterra_first';
    }>(req);
    const result = manager.updateAdsterraConfig({
      enabled: typeof body.enabled === 'boolean' ? body.enabled : undefined,
      requireAdForDemo: typeof body.requireAdForDemo === 'boolean' ? body.requireAdForDemo : undefined,
      blockAdultAds: typeof body.blockAdultAds === 'boolean' ? body.blockAdultAds : undefined,
      directLinkUrl: typeof body.directLinkUrl === 'string' ? body.directLinkUrl : undefined,
      scriptKey: typeof body.scriptKey === 'string' ? body.scriptKey : undefined,
      scriptUrl: typeof body.scriptUrl === 'string' ? body.scriptUrl : undefined,
      videoAdUrl: typeof body.videoAdUrl === 'string' ? body.videoAdUrl : undefined,
      watchDurationSec:
        body.watchDurationSec !== undefined ? Number(body.watchDurationSec) : undefined,
      videoWatchDurationSec:
        body.videoWatchDurationSec !== undefined ? Number(body.videoWatchDurationSec) : undefined,
      admobEnabled: typeof body.admobEnabled === 'boolean' ? body.admobEnabled : undefined,
      admobAppId: typeof body.admobAppId === 'string' ? body.admobAppId : undefined,
      admobRewardedUnitId:
        typeof body.admobRewardedUnitId === 'string' ? body.admobRewardedUnitId : undefined,
      admobBannerUnitId:
        typeof body.admobBannerUnitId === 'string' ? body.admobBannerUnitId : undefined,
      admobAppOpenUnitId:
        typeof body.admobAppOpenUnitId === 'string' ? body.admobAppOpenUnitId : undefined,
      admobNativeUnitId:
        typeof body.admobNativeUnitId === 'string' ? body.admobNativeUnitId : undefined,
      admobWebPublisherId:
        typeof body.admobWebPublisherId === 'string' ? body.admobWebPublisherId : undefined,
      admobWebRewardedSlot:
        typeof body.admobWebRewardedSlot === 'string' ? body.admobWebRewardedSlot : undefined,
      admobWebBannerSlot:
        typeof body.admobWebBannerSlot === 'string' ? body.admobWebBannerSlot : undefined,
      saasMixAdsEnabled:
        typeof body.saasMixAdsEnabled === 'boolean' ? body.saasMixAdsEnabled : undefined,
      adNetworkMixMode:
        body.adNetworkMixMode === 'smart_pk_yield' ||
        body.adNetworkMixMode === 'mix' ||
        body.adNetworkMixMode === 'admob_first' ||
        body.adNetworkMixMode === 'adsterra_first'
          ? body.adNetworkMixMode
          : undefined,
    });
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    return jsonResponse(
      { ok: true, adsterraConfig: result.config, overview: manager.getSuperAdminOverview() },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/superadmin/brevo-test') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{ toEmail?: string }>(req);
    const toEmail = String(body.toEmail || '').trim();
    if (!toEmail || !toEmail.includes('@')) {
      return jsonResponse({ error: 'Enter a valid email address to send a test OTP email.' }, 400, cors);
    }
    const gmail = extractGmailSenderHeaders(req);
    const emailLog = await manager.sendTestBrevoOtpEmail({
      toEmail,
      gmailAccessToken: gmail.gmailAccessToken,
      gmailFromEmail: gmail.gmailFromEmail,
    });
    return jsonResponse({ ok: true, emailLog, overview: manager.getSuperAdminOverview() }, 200, cors);
  }

  if (method === 'POST' && path === '/api/superadmin/whatsapp/dispatch') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      toPhone?: string;
      recipientName?: string;
      schoolName?: string;
      schoolId?: string;
      customerId?: string;
      messageText?: string;
      messageType?: 'transactional' | 'campaign' | 'otp' | 'update';
      templateId?: string;
      broadcastTarget?: 'all_schools' | 'all_customers' | 'all';
    }>(req);

    if (body.broadcastTarget) {
      const msg = String(body.messageText || '').trim();
      if (!msg) {
        return jsonResponse({ error: 'Enter an update or campaign message to broadcast.' }, 400, cors);
      }
      const res = await manager.broadcastAutomatedWhatsApp({
        target: body.broadcastTarget,
        messageText: msg,
        messageType: body.messageType === 'update' ? 'update' : 'campaign',
      });
      return jsonResponse({ ok: true, ...res, overview: manager.getSuperAdminOverview() }, 200, cors);
    }

    let toPhone = String(body.toPhone || '').trim();
    let recipientName = String(body.recipientName || '').trim();
    let schoolName = String(body.schoolName || '').trim();
    let messageText = String(body.messageText || '').trim();

    if (body.schoolId) {
      const school = manager.getSchoolById(body.schoolId);
      if (!school) return jsonResponse({ error: 'School not found.' }, 404, cors);
      toPhone = toPhone || school.adminPhone || '';
      recipientName = recipientName || school.principalName;
      schoolName = schoolName || school.name;
      if (!messageText) {
        const saPhone = manager.getRechargePhone();
        messageText = school.isLocked
          ? `Hello ${school.principalName} (${school.name} · ID: ${school.adminId}), your MarkIt Campus subscription needs renewal/recharge. Support Contact: ${saPhone}`
          : `Hello ${school.principalName} (${school.name} · ID: ${school.adminId}), update from MarkIt Campus Super Admin. Official Support: ${saPhone}`;
      }
    } else if (body.customerId) {
      const cust = manager.getCustomerRequests().find((c) => c.id === body.customerId);
      if (!cust) return jsonResponse({ error: 'Customer request not found.' }, 404, cors);
      toPhone = toPhone || cust.phone || '';
      recipientName = recipientName || cust.principalName;
      schoolName = schoolName || cust.schoolName;
      if (!messageText) {
        messageText = `Assalam-o-Alaikum ${cust.principalName}, thank you for submitting ${cust.schoolName} on MarkIt Campus (${cust.planType.toUpperCase()} - Rs. ${cust.calculatedPrice.toLocaleString()}).`;
      }
    }

    if (!toPhone || !messageText) {
      return jsonResponse({ error: 'Valid WhatsApp number and message text are required.' }, 400, cors);
    }

    const whatsappLog = await manager.sendAutomatedWhatsApp({
      toPhone,
      recipientName: recipientName || undefined,
      schoolName: schoolName || undefined,
      messageText,
      messageType: body.messageType || 'transactional',
      templateId: typeof body.templateId === 'string' ? body.templateId : undefined,
    });
    return jsonResponse({ ok: true, whatsappLog, overview: manager.getSuperAdminOverview() }, 200, cors);
  }

  if (method === 'GET' && path === '/api/superadmin/backup') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    return jsonResponse(manager.exportPlatformBackup(), 200, cors);
  }

  if (method === 'POST' && path === '/api/superadmin/restore') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['superadmin'], cors);
    if (roleErr) return roleErr;
    const payload = await readJsonBody<{
      registry?: { schools?: any[]; emailLogs?: any[] };
      schoolSnapshots?: Record<string, unknown>;
    }>(req);
    const res = manager.restorePlatformBackup(payload);
    if ('error' in res) {
      return jsonResponse({ error: res.error }, 400, cors);
    }
    return jsonResponse({ ok: true, ...res, overview: manager.getSuperAdminOverview() }, 200, cors);
  }

  // ==================== SCHOOL ACCOUNT / PROFILE ROUTES ====================
  if (method === 'POST' && path === '/api/auth/change-password') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind === 'superadmin') {
      return jsonResponse({ error: 'Super Admin password cannot be changed here.' }, 403, cors);
    }
    const { newPassword } = await readJsonBody<{ newPassword?: string }>(req);
    if (!newPassword || typeof newPassword !== 'string' || newPassword.trim().length < 6) {
      return jsonResponse({ error: 'Password must be at least 6 characters.' }, 400, cors);
    }
    auth.store.changeOwnProfile(auth.userRecord.id, { newPassword: newPassword.trim() });
    if (auth.userRecord.role === 'admin') {
      manager.syncSchoolAdminFromUserChange(auth.tenant.id, {
        newPlainPassword: newPassword.trim(),
      });
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'profile:updated',
      message: `${auth.userRecord.id} updated password`,
    });
    return jsonResponse({ ok: true }, 200, cors);
  }

  if (method === 'POST' && path === '/api/auth/update-profile') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind === 'superadmin') {
      return jsonResponse({ error: 'Use Super Admin Account settings to update your ID or password.' }, 403, cors);
    }
    const { loginId, name, nickname, bio, subjectDetails, newPassword } = await readJsonBody<{
      loginId?: string;
      name?: string;
      nickname?: string;
      bio?: string;
      subjectDetails?: string;
      newPassword?: string;
    }>(req);
    const cleanLoginId = typeof loginId === 'string' ? loginId.trim() : '';
    const cleanName = typeof name === 'string' ? name.trim() : undefined;
    const cleanPwd = typeof newPassword === 'string' ? newPassword.trim() : '';

    if (cleanName !== undefined && cleanName.length > 0 && cleanName.length < 2) {
      return jsonResponse({ error: 'Name must be at least 2 characters.' }, 400, cors);
    }
    if (cleanPwd && cleanPwd.length < 6) {
      return jsonResponse({ error: 'New password must be at least 6 characters.' }, 400, cors);
    }
    if (cleanLoginId && auth.userRecord.role === 'admin') {
      if (cleanLoginId.length < 2) {
        return jsonResponse({ error: 'Admin Login ID must be at least 2 characters.' }, 400, cors);
      }
      if (cleanLoginId.toLowerCase() === manager.getSuperAdminId().toLowerCase()) {
        return jsonResponse({ error: 'That Login ID is reserved. Please choose another ID.' }, 400, cors);
      }
      if (auth.store.isUserIdTaken(cleanLoginId, auth.userRecord.id)) {
        return jsonResponse({ error: `Login ID "${cleanLoginId}" is already used inside this school.` }, 400, cors);
      }
    }

    const prevUserId = auth.userRecord.id;
    const updated = auth.store.changeOwnProfile(prevUserId, {
      newId: auth.userRecord.role === 'admin' && cleanLoginId ? cleanLoginId : undefined,
      name: cleanName && cleanName.length >= 2 ? cleanName : undefined,
      nickname: typeof nickname === 'string' ? nickname : undefined,
      bio: typeof bio === 'string' ? bio : undefined,
      subjectDetails: typeof subjectDetails === 'string' ? subjectDetails : undefined,
      newPassword: cleanPwd || undefined,
    });
    if (!updated) {
      return jsonResponse({ error: 'Account not found.' }, 404, cors);
    }
    if (updated.role === 'admin') {
      manager.syncSchoolAdminFromUserChange(auth.tenant.id, {
        prevAdminId: prevUserId,
        newAdminId: updated.id,
        principalName: updated.name,
        newPlainPassword: cleanPwd || undefined,
      });
      if (prevUserId.toLowerCase() !== updated.id.toLowerCase()) {
        ctx.onUserIdRedirects?.(
          auth.tenant.id,
          new Map([[prevUserId.toLowerCase(), updated.id]])
        );
      }
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'profile:updated',
      message: `${updated.name} updated profile`,
    });
    return jsonResponse(
      { ok: true, user: manager.toSchoolUserProfile(updated, auth.tenant) },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/admin/cloud-db-config') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{ config?: SchoolFirebaseConfig | null }>(req);
    const res = manager.updateSchoolFirebaseConfig(auth.tenant.id, body.config ?? null);
    if ('error' in res) {
      return jsonResponse({ error: res.error }, 400, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'cloud_db:updated',
      message: res.school.customFirebaseConfig?.enabled
        ? `School Cloud DB configured (${res.school.customFirebaseConfig.projectId})`
        : 'School Cloud DB disconnected',
    });
    return jsonResponse(
      {
        ok: true,
        schoolFirebaseConfig: res.school.customFirebaseConfig || null,
      },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/admin/cloud-db-synced') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{ ownerEmail?: string }>(req);
    manager.markSchoolFirebaseSynced(auth.tenant.id, body.ownerEmail);
    return jsonResponse(
      {
        ok: true,
        schoolFirebaseConfig: auth.tenant.customFirebaseConfig || null,
      },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/auth/forgot-password') {
    const { userId, schoolId, source, reason } = await readJsonBody<{
      userId?: string;
      schoolId?: string;
      source?: 'login_side' | 'inner_side';
      reason?: string;
    }>(req);
    if (!userId || typeof userId !== 'string' || !userId.trim()) {
      return jsonResponse({ error: 'Please enter your User ID.' }, 400, cors);
    }
    const target = manager.resolveForgotPasswordTarget(
      userId.trim(),
      typeof schoolId === 'string' ? schoolId.trim() : undefined
    );
    if ('error' in target) {
      return jsonResponse({ error: target.error }, 404, cors);
    }
    if ('disambiguate' in target) {
      return jsonResponse(
        {
          error: 'Multiple schools have this User ID. Select your school first.',
          requiresSchoolSelection: true,
          matchingSchools: target.disambiguate,
        },
        409,
        cors
      );
    }
    const block = getTenantBlockStatus(target.tenant);
    if (block.blocked) {
      return jsonResponse({ error: block.reason, schoolLocked: true }, 403, cors);
    }
    const resolvedSource = source === 'inner_side' ? 'inner_side' : 'login_side';
    const result = target.store.submitForgotPasswordRequest(userId.trim(), resolvedSource, reason);
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 404, cors);
    }
    const sourceText =
      resolvedSource === 'login_side' ? 'From Login Screen' : 'From Inside App (Profile)';
    broadcastForSchool(
      target.tenant.id,
      target.store,
      {
        kind: 'password_reset:requested',
        message: `${result.request.userName} (${result.request.userId}) requested password reset (${sourceText})`,
      },
      {
        title: `Password Reset Request · ${result.request.userId}`,
        body: `${result.request.userName} requested a password reset (${sourceText}).`,
        ...target.store.recipients('requests',!['teacher','student'].includes(result.request.userRole)),
      }
    );
    return jsonResponse({ request: result.request }, 200, cors);
  }

  if (method === 'GET' && path === '/api/auth/forgot-status') {
    const userId = String(url.searchParams.get('userId') || '').trim();
    const schoolId = String(url.searchParams.get('schoolId') || '').trim();
    if (!userId) {
      return jsonResponse({ error: 'userId query parameter is required.' }, 400, cors);
    }
    const target = manager.resolveForgotPasswordTarget(userId, schoolId || undefined);
    if (!('ok' in target)) {
      return jsonResponse({ found: false }, 200, cors);
    }
    const latest = target.store.getLatestResetRequestForUser(userId);
    if (!latest) {
      return jsonResponse({ found: false }, 200, cors);
    }
    return jsonResponse(
      {
        found: true,
        status: latest.status,
        source: latest.source,
        requestedAt: latest.requestedAt,
        resolvedAt: latest.resolvedAt,
        hint:
          latest.status === 'Approved'
            ? 'Approved by Admin. Sign in with the new password set by Admin.'
            : latest.status === 'Rejected'
            ? 'Declined by Admin. Please contact Admin office.'
            : 'Waiting for Admin approval.',
      },
      200,
      cors
    );
  }

  // ==================== ADMIN ROUTES (SCHOOL-SCOPED) ====================
  if (method === 'POST' && path === '/api/admin/factory-reset') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') {
      return jsonResponse({ error: 'Only a school Admin can reset school records.' }, 403, cors);
    }
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { confirmText } = await readJsonBody<{ confirmText?: string }>(req);
    if (!confirmText || confirmText.trim().toUpperCase() !== 'RESET') {
      return jsonResponse(
        { error: 'Please type RESET to confirm clearing all school records.' },
        400,
        cors
      );
    }
    const resetSummary = auth.store.factoryReset(auth.userRecord.id);
    manager.evictNonAdminSchoolSessions(auth.tenant.id, auth.store);
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'campus:reset',
      message: `${auth.tenant.name} reset to clean state by Admin.`,
    });
    return jsonResponse(
      {
        ok: true,
        ...resetSummary,
        user: toUserProfile(auth.userRecord, auth.tenant, auth.store.getSchoolLogo()),
        workspace: {
          ...auth.store.getWorkspaceForUser(auth.userRecord, undefined, undefined, {
            includeYearAnalytics: false,
          }),
          hxaiAccess: manager.resolveHxAIAccess(auth.tenant.id, auth.userRecord.role),
          ...(auth.userRecord.role === 'admin'
            ? { schoolFirebaseConfig: auth.tenant.customFirebaseConfig || null }
            : {}),
        },
      },
      200,
      cors
    );
  }

  const resolveResetMatch = /^\/api\/admin\/password-resets\/([^/]+)\/resolve$/.exec(path);
  if (method === 'POST' && resolveResetMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord,'requests') ? null : jsonResponse({error:'Module not assigned.'},403,cors);
    if (roleErr) return roleErr;
    const requestId = decodeURIComponent(resolveResetMatch[1]);
    const { action, newPassword } = await readJsonBody<{
      action?: 'approve' | 'reject';
      newPassword?: string;
    }>(req);
    if (action !== 'approve' && action !== 'reject') {
      return jsonResponse({ error: 'Action must be approve or reject.' }, 400, cors);
    }
    if (newPassword && newPassword.trim().length > 0 && newPassword.trim().length < 4) {
      return jsonResponse({ error: 'New password must be at least 4 characters.' }, 400, cors);
    }
    const result = auth.store.resolveForgotPasswordRequest(
      requestId,
      action,
      auth.userRecord.id,
      newPassword
    );
    if (!result) {
      return jsonResponse({ error: 'Password reset request not found.' }, 404, cors);
    }
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'password_reset:resolved',
        message: `Password reset ${result.request.status.toLowerCase()} for ${result.request.userId}`,
      },
      {
        title: action === 'approve' ? 'Password Reset Approved' : 'Password Reset Declined',
        body:
          action === 'approve'
            ? `Admin reset your password. Sign in with: ${result.issuedPassword}`
            : 'Your password reset request was declined by Admin.',
        targetUserIds: [result.request.userId],
      }
    );
    return jsonResponse(result, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/users/bulk') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;

    const { role, className, count, startingNumber, password } = await readJsonBody<{
      role?: 'student' | 'teacher';
      className?: string;
      count?: number;
      startingNumber?: number;
      password?: string;
    }>(req);

    if (!role || (role !== 'student' && role !== 'teacher')) {
      return jsonResponse({ error: 'Valid role (student or teacher) is required.' }, 400, cors);
    }
    const cleanCount = Number(count);
    if (!Number.isFinite(cleanCount) || cleanCount < 1 || cleanCount > 500) {
      return jsonResponse({ error: 'Enter a valid count between 1 and 500.' }, 400, cors);
    }
    if (password && password.trim().length > 0 && password.trim().length < 4) {
      return jsonResponse({ error: 'Default password must be at least 4 characters.' }, 400, cors);
    }

    const isAllClasses = role === 'student' && className === 'ALL';
    if (isAllClasses && cleanCount > 99) {
      return jsonResponse({ error: 'For All Classes mode, enter 1 to 99 students per class.' }, 400, cors);
    }
    const expectedTotal = isAllClasses ? cleanCount * GRADE_CATALOG.length : cleanCount;
    const stats = auth.store.getStats();
    if (
      role === 'student' &&
      auth.tenant.maxStudents > 0 &&
      stats.studentCount + expectedTotal > auth.tenant.maxStudents
    ) {
      return jsonResponse(
        {
          error: `Adding ${expectedTotal} students exceeds school capacity (${stats.studentCount}/${auth.tenant.maxStudents}). Ask Super Admin to raise capacity or set 0 for Unlimited.`,
        },
        400,
        cors
      );
    }
    if (
      role === 'teacher' &&
      auth.tenant.maxTeachers > 0 &&
      stats.teacherCount + cleanCount > auth.tenant.maxTeachers
    ) {
      return jsonResponse(
        {
          error: `Adding ${cleanCount} teachers exceeds school capacity (${stats.teacherCount}/${auth.tenant.maxTeachers}). Ask Super Admin to raise capacity or set 0 for Unlimited.`,
        },
        400,
        cors
      );
    }

    const result = auth.store.provisionBulkUsers({
      role,
      className: className || 'Nursery',
      count: cleanCount,
      startingNumber: typeof startingNumber === 'number' && startingNumber > 0 ? startingNumber : undefined,
      password,
      actorId: auth.userRecord.id,
    });
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'directory:updated',
      message: `${result.createdCount} ${role} IDs auto-created`,
    });
    return jsonResponse(result, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/users') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { id, role, name, className, password, subject, guardianName, guardianContact } =
      await readJsonBody<{
        id?: string;
        role?: 'student' | 'teacher';
        name?: string;
        className?: string;
        password?: string;
        subject?: string;
        guardianName?: string;
        guardianContact?: string;
      }>(req);
    if (!role || (role !== 'student' && role !== 'teacher')) {
      return jsonResponse(
        { error: 'Valid role (student or teacher) is required.' },
        400,
        cors
      );
    }
    if (id && ['hassan', 'hassan@9'].includes(id.trim().toLowerCase())) {
      return jsonResponse({ error: 'That User ID is reserved.' }, 400, cors);
    }
    const stats = auth.store.getStats();
    if (role === 'student' && auth.tenant.maxStudents > 0 && stats.studentCount >= auth.tenant.maxStudents) {
      return jsonResponse(
        { error: `School student capacity limit (${auth.tenant.maxStudents}) reached. Upgrade plan to add more students.` },
        400,
        cors
      );
    }
    if (role === 'teacher' && auth.tenant.maxTeachers > 0 && stats.teacherCount >= auth.tenant.maxTeachers) {
      return jsonResponse(
        { error: `School teacher capacity limit (${auth.tenant.maxTeachers}) reached. Upgrade plan to add more teachers.` },
        400,
        cors
      );
    }
    if (password && password.trim().length > 0 && password.trim().length < 4) {
      return jsonResponse({ error: 'Password must be at least 4 characters.' }, 400, cors);
    }
    if(id && ['coordinator','finance','vice_principal','admin'].includes(auth.store.getUserById(auth.store.formatNumericOrCustomId(role,id))?.role || ''))
      return jsonResponse({error:'ID already reserved.'},400,cors);
    const result = auth.store.provisionOrUpdateUser({
      id,
      role,
      name,
      className: className || 'Nursery',
      password,
      subject,
      guardianName,
      guardianContact,
      actorId: auth.userRecord.id,
    });
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'directory:updated',
      message: `Credential provisioned for ${result.user.id}`,
    });
    return jsonResponse(result, 200, cors);
  }

  const resetUserPwdMatch = /^\/api\/admin\/users\/([^/]+)\/reset-password$/.exec(path);
  if (method === 'POST' && resetUserPwdMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const targetId = decodeURIComponent(resetUserPwdMatch[1]);
    const { password } = await readJsonBody<{ password?: string }>(req);
    const result = auth.store.resetUserPassword(targetId, password, auth.userRecord.id);
    if (!result) {
      return jsonResponse({ error: 'User ID not found.' }, 404, cors);
    }
    if (result.user.role === 'admin' && result.issuedPassword) {
      manager.syncSchoolAdminFromUserChange(auth.tenant.id, {
        newPlainPassword: result.issuedPassword,
      });
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'directory:updated',
      message: `Password issued for ${result.user.id}`,
    });
    return jsonResponse(result, 200, cors);
  }

  const resetUserAcctMatch = /^\/api\/admin\/users\/([^/]+)\/reset-account$/.exec(path);
  if (method === 'POST' && resetUserAcctMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const targetId = decodeURIComponent(resetUserAcctMatch[1]);
    const result = auth.store.resetUserAccount(targetId, auth.userRecord.id);
    if (!result) {
      return jsonResponse({ error: 'User ID not found.' }, 404, cors);
    }
    manager.evictSingleSchoolUserSessions(auth.tenant.id, result.user.id);
    ctx.onUserLocked?.(
      auth.tenant.id,
      result.user.id,
      'Your account was reset by School Admin. Please sign in with the default password to re-activate.'
    );
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'directory:updated',
      message: `${result.user.id} reset to Blank / Inactive`,
    });
    return jsonResponse(result, 200, cors);
  }

  const toggleUserActiveMatch = /^\/api\/admin\/users\/([^/]+)\/toggle-active$/.exec(path);
  if (method === 'POST' && toggleUserActiveMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const targetId = decodeURIComponent(toggleUserActiveMatch[1]);
    const body = await readJsonBody<{ isActive?: boolean }>(req);
    const result = auth.store.toggleUserActive(targetId, auth.userRecord.id, body.isActive);
    if (!result) {
      return jsonResponse({ error: 'User ID not found.' }, 404, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'directory:updated',
      message: `${result.user.id} ${result.user.isActive ? 'verified active' : 'set inactive'}`,
    });
    return jsonResponse(result, 200, cors);
  }

  const deleteSingleUserMatch = /^\/api\/admin\/users\/([^/]+)$/.exec(path);
  const deleteSingleUserPostMatch = /^\/api\/admin\/users\/([^/]+)\/delete$/.exec(path);
  if ((method === 'DELETE' && deleteSingleUserMatch) || (method === 'POST' && deleteSingleUserPostMatch)) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const targetId = decodeURIComponent((deleteSingleUserMatch || deleteSingleUserPostMatch)![1]);
    const res = auth.store.deleteSingleUser(targetId, auth.userRecord.id);
    if ('error' in res) {
      return jsonResponse({ error: res.error }, 400, cors);
    }
    manager.evictSingleSchoolUserSessions(auth.tenant.id, targetId);
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'directory:updated',
      message: `Removed account ${targetId}`,
    });
    return jsonResponse({ ok: true, ...res }, 200, cors);
  }

  const purgeClassMatch = /^\/api\/admin\/classes\/([^/]+)\/purge$/.exec(path);
  if (method === 'POST' && (path === '/api/admin/classes/purge' || purgeClassMatch)) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{ className?: string }>(req);
    const className = purgeClassMatch ? decodeURIComponent(purgeClassMatch[1]) : body.className;
    if (!className || !className.trim()) {
      return jsonResponse({ error: 'Class name is required.' }, 400, cors);
    }
    const res = auth.store.purgeClassStudents(className, auth.userRecord.id);
    if ('error' in res) {
      return jsonResponse({ error: res.error }, 400, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'directory:updated',
      message: `Cleared ${res.removedCount} students in ${res.className}`,
    });
    return jsonResponse({ ok: true, ...res }, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/passwords/bulk') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { scope, className, password } = await readJsonBody<{
      scope?: 'all' | 'students' | 'teachers' | 'class';
      className?: string;
      password?: string;
    }>(req);
    if (!scope || !['all', 'students', 'teachers', 'class'].includes(scope)) {
      return jsonResponse({ error: 'Invalid password change scope.' }, 400, cors);
    }
    if (scope === 'class' && (!className || !className.trim())) {
      return jsonResponse({ error: 'Please select a class for class-wise password update.' }, 400, cors);
    }
    if (password && password.trim().length > 0 && password.trim().length < 4) {
      return jsonResponse({ error: 'Password must be at least 4 characters.' }, 400, cors);
    }
    const result = auth.store.bulkUpdatePasswords({
      scope,
      className,
      password,
      actorId: auth.userRecord.id,
    });
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'directory:updated',
      message: `Updated ${result.updatedCount} passwords (${result.targetLabel})`,
    });
    return jsonResponse(result, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/bulk-activate') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { className, reissueAll } = await readJsonBody<{
      className?: string;
      reissueAll?: boolean;
    }>(req);
    if (!className) {
      return jsonResponse({ error: 'className is required.' }, 400, cors);
    }
    const issued = auth.store.bulkActivateClassPasswords(
      className,
      auth.userRecord.id,
      Boolean(reissueAll)
    );
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'directory:updated',
      message: `${issued.length} credentials issued in ${className}`,
    });
    return jsonResponse({ issued }, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/promote-class') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { fromClassName } = await readJsonBody<{ fromClassName?: string }>(req);
    if (!fromClassName) {
      return jsonResponse({ error: 'Source class name is required.' }, 400, cors);
    }
    const result = auth.store.promoteClass(fromClassName, auth.userRecord.id);
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    if (result.idRedirects) {
      const redirectMap = new Map(
        result.idRedirects.map((r) => [r.oldId.toLowerCase(), r.newId])
      );
      auth.store.redirectSessionUserIds(redirectMap);
      manager.redirectSchoolSessionUserIds(auth.tenant.id, redirectMap);
      onUserIdRedirects?.(auth.tenant.id, redirectMap);
    }
    const promotedIds = (result.idRedirects || []).map((r) => r.newId);
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'class:promoted',
        message: `${result.fromClassName} promoted to ${result.toClassName} (${result.promotedCount} students updated)`,
      },
      {
        title: `Promoted to ${result.toClassName}`,
        body: `Class ${result.fromClassName} promoted to ${result.toClassName}. Check your updated Student ID.`,
        targetUserIds: promotedIds,
      }
    );
    return jsonResponse(result, 200, cors);
  }

  if (method === 'POST' && (path === '/api/admin/roster' || path === '/api/admin/allocations')) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { teacherId, sectionCodes } = await readJsonBody<{
      teacherId?: string;
      sectionCodes?: string[];
    }>(req);
    if (!teacherId || !Array.isArray(sectionCodes)) {
      return jsonResponse({ error: 'teacherId and sectionCodes array required.' }, 400, cors);
    }
    const updated = auth.store.publishTeacherRoster(teacherId, sectionCodes, auth.userRecord.id);
    if (!updated) {
      return jsonResponse({ error: 'Teacher allocation record not found.' }, 404, cors);
    }
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      { kind: 'roster:updated', message: `Classes updated for ${updated.name}` },
      {
        title: 'Class Roster Updated',
        body: `Admin updated your assigned classes: ${sectionCodes.join(', ') || 'None'}`,
        targetUserIds: [updated.teacherId],
      }
    );
    return jsonResponse({ allocation: updated }, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/incharge') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { gradeCode, sectionCode, teacherId } = await readJsonBody<{
      gradeCode?: string;
      sectionCode?: string;
      teacherId?: string;
    }>(req);
    const targetCode = sectionCode || gradeCode;
    if (!targetCode || !teacherId) {
      return jsonResponse({ error: 'Class/Section and teacherId are required.' }, 400, cors);
    }
    const result = auth.store.assignClassIncharge(targetCode, teacherId, auth.userRecord.id);
    if (!result) {
      return jsonResponse({ error: 'Class/Section or teacher not found.' }, 404, cors);
    }
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'incharge:updated',
        message: `${result.section.sectionLabel} Class Teacher set to ${result.teacher.name}`,
      },
      {
        title: `Class Teacher Assigned · ${result.section.sectionLabel}`,
        body: `You are now Class Teacher for ${result.section.sectionLabel} daily attendance.`,
        targetUserIds: [result.teacher.id],
      }
    );
    return jsonResponse(
      { ok: true, grade: result.grade, section: result.section, teacherId: result.teacher.id },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/admin/incharge/swap') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { codeA, codeB } = await readJsonBody<{ codeA?: string; codeB?: string }>(req);
    if (!codeA || !codeB) {
      return jsonResponse({ error: 'Two classes/sections are required to swap.' }, 400, cors);
    }
    const result = auth.store.swapClassTeachers(codeA, codeB, auth.userRecord.id);
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    const targetIds = [result.clsA.teacherId, result.clsB.teacherId].filter(Boolean);
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'incharge:swapped',
        message: `Swapped Class Teachers: ${result.clsA.code} ↔ ${result.clsB.code}`,
      },
      targetIds.length > 0
        ? {
            title: 'Class Teacher Assignment Swapped',
            body: `Admin swapped daily attendance incharge classes (${result.clsA.code} ↔ ${result.clsB.code}).`,
            targetUserIds: targetIds,
          }
        : undefined
    );
    return jsonResponse(result, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/teachers/free-pool') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { teacherId, isFree } = await readJsonBody<{ teacherId?: string; isFree?: boolean }>(req);
    if (!teacherId) {
      return jsonResponse({ error: 'teacherId is required.' }, 400, cors);
    }
    const result = auth.store.toggleTeacherFreePool(teacherId, Boolean(isFree), auth.userRecord.id);
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'incharge:updated',
      message: `${result.teacherId} ${result.isFree ? 'moved to Free Teachers pool' : 'returned to Active Faculty'}`,
    });
    return jsonResponse(result, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/auto-assign-faculty') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const result = auth.store.autoAssignFacultyAndSubjects(auth.userRecord.id);
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'incharge:updated',
      message: `Auto-assigned ${result.assignedInchargesCount} incharges & ${result.assignedPeriodSlotsCount} shifting periods (${result.maxLecturesPerTeacher}/${result.totalTeachingPeriods} max/teacher)`,
    });
    return jsonResponse(result, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/sections') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { gradeCode, sectionLetter, active } = await readJsonBody<{
      gradeCode?: string;
      sectionLetter?: SectionLetter;
      active?: boolean;
    }>(req);
    const cleanSec = String(sectionLetter || '').trim().toUpperCase();
    if (!gradeCode || !cleanSec || !/^[A-Z0-9]{1,3}$/.test(cleanSec)) {
      return jsonResponse({ error: 'Valid gradeCode and section name (e.g. A, B, C, D) are required.' }, 400, cors);
    }
    const result = auth.store.toggleClassSection(
      gradeCode,
      cleanSec,
      Boolean(active),
      auth.userRecord.id
    );
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'sections:updated',
      message: `${result.section.gradeName} Section ${result.section.label} ${result.section.active ? 'enabled' : 'disabled'}`,
    });
    return jsonResponse(result, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/sections/create') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { gradeCode, sectionLetter, maxCapacity } = await readJsonBody<{
      gradeCode?: string;
      sectionLetter?: string;
      maxCapacity?: number;
    }>(req);
    if (!gradeCode || !sectionLetter) {
      return jsonResponse({ error: 'gradeCode and section name (e.g. D, E, F) are required.' }, 400, cors);
    }
    const result = auth.store.createCustomClassSection(
      gradeCode,
      sectionLetter,
      maxCapacity,
      auth.userRecord.id,
      auth.tenant.maxStudents || 0
    );
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'sections:updated',
      message: `Created ${result.section.gradeName} Section ${result.section.label}`,
    });
    return jsonResponse(result, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/students/assign-section') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { studentId, sectionLetter } = await readJsonBody<{
      studentId?: string;
      sectionLetter?: SectionLetter;
    }>(req);
    const cleanSec = String(sectionLetter || '').trim().toUpperCase();
    if (!studentId || !cleanSec || !/^[A-Z0-9]{1,3}$/.test(cleanSec)) {
      return jsonResponse({ error: 'studentId and valid section name are required.' }, 400, cors);
    }
    const result = auth.store.assignStudentSection(studentId, cleanSec, auth.userRecord.id);
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'directory:updated',
      message: `${result.student.id} moved to Section ${result.sectionCode}`,
    });
    return jsonResponse(result, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/school-logo') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { logoUrl } = await readJsonBody<{ logoUrl?: string | null }>(req);
    const cleanLogo = typeof logoUrl === 'string' && logoUrl.trim() ? logoUrl.trim() : null;
    if (cleanLogo && !/^data:image\/|^https?:\/\//i.test(cleanLogo)) {
      return jsonResponse({ error: 'Logo must be a valid image upload or HTTPS/HTTP URL.' }, 400, cors);
    }
    if (cleanLogo && cleanLogo.length > 450_000) {
      return jsonResponse({ error: 'Logo image is too large (max ~350KB). Please choose a smaller image.' }, 400, cors);
    }
    const resLogo = auth.store.setSchoolLogo(cleanLogo, auth.userRecord.id);
    manager.updateSchoolLogo(auth.tenant.id, resLogo.schoolLogo);
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'logo:updated',
      message: resLogo.schoolLogo ? 'School logo updated by Admin' : 'School logo reset to default',
    });
    return jsonResponse(
      {
        ok: true,
        schoolLogo: resLogo.schoolLogo,
        user: toUserProfile(auth.userRecord, auth.tenant, resLogo.schoolLogo),
      },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/admin/timetable') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord,'timetable') ? null : jsonResponse({error:'Module not assigned.'},403,cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      id?: string;
      className?: string;
      sectionCode?: string;
      periodNumber?: number;
      isBreak?: boolean;
      subjectName?: string;
      teacherId?: string;
      startTime?: string;
      endTime?: string;
      room?: string;
    }>(req);
    if (!body.className || !body.subjectName || !body.startTime || !body.endTime) {
      return jsonResponse(
        { error: 'Class, subject/title, start time, and end time are required.' },
        400,
        cors
      );
    }
    const result = auth.store.upsertTimetableSlot({
      id: body.id,
      className: body.className,
      sectionCode: body.sectionCode,
      periodNumber: Number(body.periodNumber) || 1,
      isBreak: Boolean(body.isBreak),
      subjectName: body.subjectName,
      teacherId: body.teacherId,
      startTime: body.startTime,
      endTime: body.endTime,
      room: body.room,
      actorId: auth.userRecord.id,
    });
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'timetable:updated',
      message: `Timetable updated: ${result.slot.className} · ${result.slot.subjectName}`,
    });
    return jsonResponse(result, 200, cors);
  }

  const deleteTimetableMatch = /^\/api\/admin\/timetable\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && deleteTimetableMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord,'timetable') ? null : jsonResponse({error:'Module not assigned.'},403,cors);
    if (roleErr) return roleErr;
    const ok = auth.store.deleteTimetableSlot(
      decodeURIComponent(deleteTimetableMatch[1]),
      auth.userRecord.id
    );
    if (!ok) return jsonResponse({ error: 'Timetable slot not found.' }, 404, cors);
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'timetable:updated',
      message: 'Timetable slot removed',
    });
    return jsonResponse({ ok: true }, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/exams') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      id?: string;
      examTitle?: string;
      className?: string;
      sectionCode?: string;
      subjectName?: string;
      examDate?: string;
      startTime?: string;
      endTime?: string;
      room?: string;
      totalMarks?: number;
      passingMarks?: number;
      invigilatorTeacherId?: string;
      syllabusNote?: string;
      status?: ExamStatus;
      sendAlert?: boolean;
    }>(req);
    if (!body.examTitle || !body.className || !body.subjectName || !body.examDate) {
      return jsonResponse(
        { error: 'Exam title, class, subject name, and exam date (YYYY-MM-DD) are required.' },
        400,
        cors
      );
    }
    const result = auth.store.upsertExamSchedule({
      id: body.id,
      examTitle: body.examTitle,
      className: body.className,
      sectionCode: body.sectionCode,
      subjectName: body.subjectName,
      examDate: body.examDate,
      startTime: body.startTime || '09:00',
      endTime: body.endTime || '11:00',
      room: body.room,
      totalMarks: body.totalMarks !== undefined ? Number(body.totalMarks) : 100,
      passingMarks: body.passingMarks !== undefined ? Number(body.passingMarks) : undefined,
      invigilatorTeacherId: body.invigilatorTeacherId,
      syllabusNote: body.syllabusNote,
      status: body.status,
      sendAlert: body.sendAlert,
      actorId: auth.userRecord.id,
    });
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    const shouldPush = body.sendAlert !== false && result.recipientIds.length > 0;
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'exam:scheduled',
        message: `Exam scheduled: ${result.exam.className} · ${result.exam.subjectName} (${result.exam.examDate})`,
      },
      shouldPush
        ? {
            title: `Exam Scheduled · ${result.exam.subjectName}`,
            body: `${result.exam.examTitle} (${result.exam.className}) on ${result.exam.examDate} · ${result.exam.startTime}–${result.exam.endTime} at ${result.exam.room}`,
            targetUserIds: result.recipientIds,
          }
        : undefined
    );
    return jsonResponse(result, 200, cors);
  }

  const sendExamAlertMatch = /^\/api\/admin\/exams\/([^/]+)\/alert$/.exec(path);
  if (method === 'POST' && sendExamAlertMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const examId = decodeURIComponent(sendExamAlertMatch[1]);
    const body = await readJsonBody<{ customNote?: string }>(req);
    const result = auth.store.sendExamAlert(examId, auth.userRecord.id, body.customNote);
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 404, cors);
    }
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'exam:alert',
        message: `Exam alert sent for ${result.exam.className} · ${result.exam.subjectName} (${result.exam.examDate})`,
      },
      result.recipientIds.length > 0
        ? {
            title: `Exam Alert · ${result.exam.subjectName} (${result.exam.examDate})`,
            body: `${result.exam.examTitle} (${result.exam.className}) · ${result.exam.startTime}–${result.exam.endTime} at ${result.exam.room}`,
            targetUserIds: result.recipientIds,
          }
        : undefined
    );
    return jsonResponse(result, 200, cors);
  }

  const deleteExamMatch = /^\/api\/admin\/exams\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && deleteExamMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const ok = auth.store.deleteExamSchedule(
      decodeURIComponent(deleteExamMatch[1]),
      auth.userRecord.id
    );
    if (!ok) return jsonResponse({ error: 'Exam schedule not found.' }, 404, cors);
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'exam:deleted',
      message: 'Exam schedule removed',
    });
    return jsonResponse({ ok: true }, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/banks') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord,'fees') ? null : jsonResponse({error:'Module not assigned.'},403,cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      id?: string;
      provider?: BankProvider;
      bankName?: string;
      accountTitle?: string;
      accountNumber?: string;
      iban?: string;
      branchCode?: string;
      isActive?: boolean;
    }>(req);
    if (!body.provider || !body.bankName || !body.accountTitle || !body.accountNumber) {
      return jsonResponse(
        { error: 'Bank provider, bank name, account title, and account number are required.' },
        400,
        cors
      );
    }
    const result = auth.store.upsertBankAccount({
      id: body.id,
      provider: body.provider,
      bankName: body.bankName,
      accountTitle: body.accountTitle,
      accountNumber: body.accountNumber,
      iban: body.iban,
      branchCode: body.branchCode,
      isActive: body.isActive,
      actorId: auth.userRecord.id,
    });
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'banks:updated',
      message: `Payment account updated: ${result.bankAccount.bankName}`,
    });
    return jsonResponse(result, 200, cors);
  }

  const deleteBankMatch = /^\/api\/admin\/banks\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && deleteBankMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord,'fees') ? null : jsonResponse({error:'Module not assigned.'},403,cors);
    if (roleErr) return roleErr;
    const ok = auth.store.deleteBankAccount(decodeURIComponent(deleteBankMatch[1]), auth.userRecord.id);
    if (!ok) return jsonResponse({ error: 'Bank account not found.' }, 404, cors);
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'banks:updated',
      message: 'Payment bank account removed',
    });
    return jsonResponse({ ok: true }, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/fees/launch') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord,'fees') ? null : jsonResponse({error:'Module not assigned.'},403,cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      scope?: 'all' | 'class' | 'section' | 'student';
      className?: string;
      sectionCode?: string;
      studentId?: string;
      title?: string;
      monthLabel?: string;
      issueDate?: string;
      dueDate?: string;
      tuitionFee?: number;
      examFee?: number;
      otherFee?: number;
      lateFine?: number;
      dailyFineRate?: number;
      graceDays?: number;
      autoLockOnOverdue?: boolean;
    }>(req);
    if (!body.scope || !['all', 'class', 'section', 'student'].includes(body.scope)) {
      return jsonResponse({ error: 'Valid fee launch scope is required.' }, 400, cors);
    }
    const result = auth.store.launchFees({
      scope: body.scope,
      className: body.className,
      sectionCode: body.sectionCode,
      studentId: body.studentId,
      title: body.title || 'Monthly School Fee',
      monthLabel: body.monthLabel || (body.issueDate || getTodayDateKey()).slice(0, 7),
      issueDate: body.issueDate || getTodayDateKey(),
      dueDate: body.dueDate || '',
      tuitionFee: Number(body.tuitionFee) || 0,
      examFee: Number(body.examFee) || 0,
      otherFee: Number(body.otherFee) || 0,
      lateFine: Number(body.lateFine) || 0,
      dailyFineRate: body.dailyFineRate !== undefined ? Number(body.dailyFineRate) : 50,
      graceDays: body.graceDays !== undefined ? Number(body.graceDays) : 5,
      autoLockOnOverdue: body.autoLockOnOverdue !== false,
      actorId: auth.userRecord.id,
    });
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    const launchMsg =
      result.mergedCount > 0 && result.createdCount > 0
        ? `Fee challans updated (${result.createdCount} new, ${result.mergedCount} combined)`
        : result.mergedCount > 0
        ? `Fee challans combined (${result.mergedCount} updated)`
        : `Fee challans launched (${result.createdCount} invoices)`;
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'fees:launched',
        message: launchMsg,
      },
      {
        title:
          result.mergedCount > 0
            ? `Fee Challan Updated · ${result.sampleChallan.monthLabel}`
            : `New Fee Challan · ${result.sampleChallan.title}`,
        body: `Rs. ${result.sampleChallan.netAmount.toLocaleString()} due by ${result.sampleChallan.dueDate}. Grace period: ${result.sampleChallan.graceDays || 5} days.`,
        targetUserIds: result.studentIds,
      }
    );
    return jsonResponse(result, 200, cors);
  }

  const updateFeeMatch = /^\/api\/admin\/fees\/([^/]+)$/.exec(path);
  if (method === 'PATCH' && updateFeeMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord,'fees') ? null : jsonResponse({error:'Module not assigned.'},403,cors);
    if (roleErr) return roleErr;
    const challanId = decodeURIComponent(updateFeeMatch[1]);
    const body = await readJsonBody<{
      title?: string;
      monthLabel?: string;
      issueDate?: string;
      dueDate?: string;
      tuitionFee?: number;
      examFee?: number;
      otherFee?: number;
      lateFine?: number;
      fixedLateFine?: number;
      dailyFineRate?: number;
      graceDays?: number;
      scholarshipPercent?: number;
      scholarshipReason?: string;
      status?: FeeChallanStatus;
      autoLockOnOverdue?: boolean;
      removeEntryId?: string;
      entries?: FeeChallanEntry[];
    }>(req);
    const updated = auth.store.updateFeeChallan(challanId, body, auth.userRecord.id);
    if (!updated) {
      return jsonResponse({ error: 'Fee challan not found.' }, 404, cors);
    }
    if ((updated as unknown as { deleted?: boolean }).deleted) {
      const delInfo = updated as unknown as { deleted: true; id: string; studentId: string; challanNo: string };
      broadcastForSchool(auth.tenant.id, auth.store, {
        kind: 'fees:deleted',
        message: `${delInfo.challanNo} removed`,
      });
      return jsonResponse({ ok: true, deleted: true, id: delInfo.id }, 200, cors);
    }
    const stu = auth.store.getUserById(updated.studentId);
    if (stu) {
      const feeNotice = auth.store.getStudentFeeLockStatus(stu);
      if (feeNotice) {
        manager.evictSingleSchoolUserSessions(auth.tenant.id, stu.id);
        ctx.onUserLocked?.(auth.tenant.id, stu.id, feeNotice.reason, feeNotice);
      }
    }
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'fees:updated',
        message: `${updated.challanNo} updated (Rs. ${updated.netAmount.toLocaleString()})`,
      },
      {
        title: `Fee Challan Updated · ${updated.challanNo}`,
        body:
          updated.scholarshipPercent > 0
            ? `${updated.scholarshipPercent}% Scholarship applied! Net payable: Rs. ${updated.netAmount.toLocaleString()}.`
            : `Fee status: ${updated.status} · Net payable: Rs. ${updated.netAmount.toLocaleString()}.`,
        targetUserIds: [updated.studentId],
      }
    );
    return jsonResponse({ challan: updated }, 200, cors);
  }

  if (method === 'DELETE' && updateFeeMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord,'fees') ? null : jsonResponse({error:'Module not assigned.'},403,cors);
    if (roleErr) return roleErr;
    const challanId = decodeURIComponent(updateFeeMatch[1]);
    const removed = auth.store.deleteFeeChallan(challanId, auth.userRecord.id);
    if (!removed) {
      return jsonResponse({ error: 'Fee challan not found.' }, 404, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'fees:deleted',
      message: `${removed.challanNo} deleted`,
    });
    return jsonResponse({ ok: true, id: challanId }, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/fees/class-lock') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord,'fees') ? null : jsonResponse({error:'Module not assigned.'},403,cors);
    if (roleErr) return roleErr;
    const { className, locked, reason } = await readJsonBody<{
      className?: string;
      locked?: boolean;
      reason?: string;
    }>(req);
    if (!className) {
      return jsonResponse({ error: 'Class name is required.' }, 400, cors);
    }
    const result = auth.store.setClassFeeLock(className, Boolean(locked), reason, auth.userRecord.id);
    if (locked) {
      for (const stuId of result.affectedStudentIds) {
        manager.evictSingleSchoolUserSessions(auth.tenant.id, stuId);
      }
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'fees:class-lock',
      message: `${className} fee portals ${locked ? 'locked' : 'unlocked'} (${result.affectedCount} students)`,
    });
    return jsonResponse({ ok: true, ...result }, 200, cors);
  }

  const verifyProofMatch = /^\/api\/admin\/fees\/([^/]+)\/verify-proof$/.exec(path);
  if (method === 'POST' && verifyProofMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord,'fees') ? null : jsonResponse({error:'Module not assigned.'},403,cors);
    if (roleErr) return roleErr;
    const challanId = decodeURIComponent(verifyProofMatch[1]);
    const { action, rejectionReason } = await readJsonBody<{
      action?: 'verify' | 'reject';
      rejectionReason?: string;
    }>(req);
    const res = auth.store.verifyStudentFeePaymentProof(
      challanId,
      action === 'reject' ? 'reject' : 'verify',
      rejectionReason,
      auth.userRecord.id
    );
    if ('error' in res && res.error) {
      return jsonResponse({ error: res.error }, 400, cors);
    }
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'fees:verified',
        message: `${res.challan?.challanNo} proof ${action === 'reject' ? 'rejected' : 'verified and marked PAID'}`,
      },
      {
        title: action === 'reject' ? `Payment TRX Rejected · ${res.challan?.challanNo}` : `Fee Payment Verified · ${res.challan?.challanNo}`,
        body: action === 'reject'
          ? (rejectionReason || 'Please verify TRX reference details and resubmit.')
          : `Payment of Rs. ${res.challan?.netAmount.toLocaleString()} verified by Principal. Status: PAID.`,
        targetUserIds: res.challan ? [res.challan.studentId] : [],
      }
    );
    return jsonResponse({ ok: true, challan: res.challan }, 200, cors);
  }

  const feeLockStudentMatch = /^\/api\/admin\/students\/([^/]+)\/fee-lock$/.exec(path);
  if (method === 'POST' && feeLockStudentMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord,'fees') ? null : jsonResponse({error:'Module not assigned.'},403,cors);
    if (roleErr) return roleErr;
    const studentId = decodeURIComponent(feeLockStudentMatch[1]);
    const { locked, reason } = await readJsonBody<{ locked?: boolean; reason?: string }>(req);
    const stu = auth.store.setStudentFeeLock(studentId, Boolean(locked), reason, auth.userRecord.id);
    if (!stu) {
      return jsonResponse({ error: 'Student not found.' }, 404, cors);
    }
    if (locked) {
      const feeNotice = auth.store.getStudentFeeLockStatus(stu);
      manager.evictSingleSchoolUserSessions(auth.tenant.id, stu.id);
      ctx.onUserLocked?.(
        auth.tenant.id,
        stu.id,
        feeNotice?.reason || 'Student portal locked due to pending fees.',
        feeNotice || undefined
      );
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'fees:lock',
      message: `${stu.id} fee portal ${locked ? 'locked' : 'unlocked'}`,
    });
    return jsonResponse({ ok: true, student: auth.store.toPublicUser(stu, true) }, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/subjects') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord,'timetable') ? null : jsonResponse({error:'Module not assigned.'},403,cors);
    if (roleErr) return roleErr;
    const { id, className, subjectName, teacherId, schedule, room, targetStudentIds } = await readJsonBody<{
      id?: string;
      className?: string;
      subjectName?: string;
      teacherId?: string;
      schedule?: string;
      room?: string;
      targetStudentIds?: string[];
    }>(req);
    if (!className || !subjectName || !teacherId) {
      return jsonResponse({ error: 'Class, subject name, and teacher are required.' }, 400, cors);
    }
    const result = auth.store.createOrUpdateSubjectClass({
      id,
      className,
      subjectName,
      teacherId,
      schedule,
      room,
      targetStudentIds,
      actorId: auth.userRecord.id,
    });
    if (!result) {
      return jsonResponse({ error: 'Valid class and teacher are required.' }, 404, cors);
    }
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'subject:updated',
        message: `${result.item.className} · ${result.item.subjectName} (${result.enrolledCount} students)`,
      },
      {
        title: `Subject Assigned · ${result.item.subjectName}`,
        body: `Assigned to teach ${result.item.subjectName} in ${result.item.className}.`,
        targetUserIds: [result.item.teacherId],
      }
    );
    return jsonResponse(result, 200, cors);
  }

  const deleteSubjectMatch = /^\/api\/admin\/subjects\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && deleteSubjectMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord,'timetable') ? null : jsonResponse({error:'Module not assigned.'},403,cors);
    if (roleErr) return roleErr;
    const ok = auth.store.deleteSubjectClass(decodeURIComponent(deleteSubjectMatch[1]), auth.userRecord.id);
    if (!ok) {
      return jsonResponse({ error: 'Subject class not found.' }, 404, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'subject:removed',
      message: 'Subject removed from schedule',
    });
    return jsonResponse({ ok: true }, 200, cors);
  }

  // ==================== COURSE & SYLLABUS UPLOAD ROUTES ====================
  if (method === 'POST' && path === '/api/courses') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher', 'admin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      subjectClassId?: string;
      title?: string;
      chapterOrTopic?: string;
      description?: string;
      textContent?: string;
      voiceBullets?: string[];
      isVoiceLog?: boolean;
      materialType?: CourseMaterialType;
      externalUrl?: string;
      pdfDataUrl?: string;
      editId?:string;
      removeAttachment?:boolean;
      pdfFileName?: string;
      pdfSizeBytes?: number;
      attachmentMimeType?: string;
      photoOriginalMeta?: PhotoOriginalMeta;
      pdfAccessMode?: CoursePdfAccessMode;
      targetStudentIds?: string[];
      uploadDateKey?: string;
      clientLocalTime?: string;
      isAssignment?: boolean;
      similarityLimit?:number;
      aiLimit?:number;
      assignmentDeadline?: string;
      allowLateSubmissions?: boolean;
      latePenaltyPercent?: number;
      maxMarks?: number;
    }>(req);

    const storageCheck = manager.getSchoolStorageStats(auth.tenant.id);
    if (storageCheck.isFull && !body.editId) {
      return jsonResponse(
        {
          error: `Campus storage limit (${storageCheck.limitMb} MB) reached. Delete old files or ask Super Admin to expand storage / migrate to Cloud DB.`,
        },
        400,
        cors
      );
    }
    if (!body.subjectClassId) {
      return jsonResponse({ error: 'Assigned subject is required.' }, 400, cors);
    }

    const materialType: CourseMaterialType =
      body.materialType &&
      ['voice_log', 'diary', 'notes', 'link', 'assignment', 'photo'].includes(body.materialType)
        ? body.materialType
        : 'voice_log';

    const result = auth.store.uploadCourseMaterial({
      editId:body.editId,removeAttachment:body.removeAttachment===true,
      subjectClassId: body.subjectClassId,
      actorId: auth.userRecord.id,
      isAdmin: auth.userRecord.role === 'admin',
      title: body.title,
      chapterOrTopic: body.chapterOrTopic,
      description: body.description,
      textContent: body.textContent,
      voiceBullets: Array.isArray(body.voiceBullets) ? body.voiceBullets : undefined,
      isVoiceLog: Boolean(body.isVoiceLog || materialType === 'voice_log' || materialType === 'diary'),
      materialType,
      externalUrl: body.externalUrl,
      pdfDataUrl: body.pdfDataUrl,
      pdfFileName: body.pdfFileName,
      pdfSizeBytes: body.pdfSizeBytes,
      attachmentMimeType: body.attachmentMimeType,
      photoOriginalMeta: body.photoOriginalMeta,
      pdfAccessMode: body.pdfAccessMode === 'open_only' ? 'open_only' : 'open_and_download',
      targetStudentIds: body.targetStudentIds,
      uploadDateKey: body.uploadDateKey,
      clientLocalTime: body.clientLocalTime,
      isAssignment: body.isAssignment || materialType === 'assignment',
      similarityLimit:body.similarityLimit,
      aiLimit:body.aiLimit,
      assignmentDeadline: body.assignmentDeadline,
      allowLateSubmissions: body.allowLateSubmissions,
      latePenaltyPercent: body.latePenaltyPercent,
      maxMarks: body.maxMarks,
    });

    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }

    const item = result.item;
    const lessonSummary =
      item.voiceBullets?.[0] ||
      (!item.hasDiary ? item.textContent?.split(/\r?\n/)[0]?.replace(/^[•\-\*]\s*/, '') : '') ||
      item.title;
    const diarySummary = item.diaryBullets?.[0] || item.diaryText?.split(/\r?\n/)[0]?.replace(/^[•\-\*]\s*/, '') || '';
    const hasLessonPart = item.materialType !== 'diary' && (Boolean(item.voiceBullets?.length) || !item.hasDiary);

    const pushTitle =
      item.materialType === 'diary'
        ? `Today's Diary · ${item.subjectName} (${item.className})`
        : item.hasDiary && hasLessonPart
        ? `Course & Today's Diary · ${item.subjectName} (${item.className})`
        : item.hasDiary
        ? `Today's Diary · ${item.subjectName} (${item.className})`
        : `Class Course Update · ${item.subjectName} (${item.className})`;

    const pushBody =
      item.materialType === 'diary'
        ? `Today's Diary: ${String(diarySummary || item.title).slice(0, 120)} · Uploaded by ${result.teacherName}.`
        : item.hasDiary && hasLessonPart
        ? `Studied in class today: ${String(lessonSummary).slice(0, 75)}. Today's Diary: ${String(diarySummary).slice(0, 75)} (${result.teacherName}).`
        : `Studied in class today: ${String(lessonSummary || item.title).slice(0, 120)} · Uploaded by ${result.teacherName}.`;

    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'course:uploaded',
        message: `${result.teacherName} uploaded ${item.subjectName} (${item.className}): ${item.title}`,
      },
      {
        title: pushTitle,
        body: pushBody,
        targetUserIds: ['admin', ...result.recipientStudentIds],
      }
    );

    return jsonResponse({ ok: true, item: result.item }, 200, cors);
  }

  if (method === 'POST' && path === '/api/voice/transcribe') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const body = await readJsonBody<{
      audioDataUrl?: string;
      lang?: string;
      mode?: string;
      subjectName?: string;
      className?: string;
    }>(req);
    const mode =
      body.mode === 'urdu' || body.lang === 'ur-PK' || body.lang === 'ur' ? 'urdu' : 'english';
    const result = await transcribeVoiceAudio({
      audioDataUrl: String(body.audioDataUrl || ''),
      mode,
      subjectName: typeof body.subjectName === 'string' ? body.subjectName : undefined,
      className: typeof body.className === 'string' ? body.className : undefined,
    });
    return jsonResponse(result, result.ok ? 200 : result.needsKey ? 503 : 422, cors);
  }

  if (method === 'POST' && path === '/api/voice/process') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const body = await readJsonBody<{
      text?: string;
      mode?: string;
      instruction?: string;
      subjectName?: string;
      className?: string;
      formatAsBullets?: boolean;
    }>(req);
    const text = String(body.text || '').trim();
    if (!text) {
      return jsonResponse({ ok: false, error: 'Please speak or type text first.' }, 400, cors);
    }
    if (text.length > 8000) {
      return jsonResponse({ ok: false, error: 'Text exceeds 8,000 characters. Please shorten or split.' }, 400, cors);
    }
    const mode = body.mode === 'urdu' || body.mode === 'ur' || body.mode === 'ur-PK' ? 'urdu' : 'english';
    const result = await processSmartVoiceAndText({
      text,
      mode,
      instruction: typeof body.instruction === 'string' ? body.instruction : undefined,
      subjectName: typeof body.subjectName === 'string' ? body.subjectName : undefined,
      className: typeof body.className === 'string' ? body.className : undefined,
      formatAsBullets: Boolean(body.formatAsBullets),
      diaryModel: ctx.diaryModel,
    });
    return jsonResponse(result, result.ok ? 200 : result.needsKey ? 503 : 422, cors);
  }

  if (method === 'POST' && path === '/api/teacher/voice-bullets') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const roleErr = requireRole(auth.userRecord, ['teacher', 'admin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      transcript?: string;
      subjectName?: string;
      className?: string;
      lang?: string;
      instruction?: string;
    }>(req);
    const transcript = String(body.transcript || '').trim();
    if (!transcript) {
      return jsonResponse({ error: 'Please dictate or type spoken lesson notes first.' }, 400, cors);
    }
    if (transcript.length > 4000 || transcript.split(/\n+/).length > 20)
      return jsonResponse({ error: 'Use up to 20 points and 4,000 characters per lesson.' }, 400, cors);

    const isUrdu = body.lang === 'ur-PK' || body.lang === 'ur' || body.lang === 'urdu';
    // Try our strict smart Gemini translation first so English mode NEVER outputs Roman Urdu!
    const smart = await processSmartVoiceAndText({
      text: transcript,
      mode: isUrdu ? 'urdu' : 'english',
      instruction: typeof body.instruction === 'string' ? body.instruction : undefined,
      subjectName: typeof body.subjectName === 'string' ? body.subjectName : undefined,
      className: typeof body.className === 'string' ? body.className : undefined,
      formatAsBullets: true,
      diaryModel: ctx.diaryModel,
    });
    if (smart.ok && smart.usedAi && smart.bullets.length > 0) {
      return jsonResponse(
        {
          ok: true,
          bullets: smart.bullets,
          processedText: smart.processedText,
          detectedLanguage: smart.detectedLanguage,
          usedAi: true,
          provider: smart.provider,
          warning: smart.warning,
        },
        200,
        cors,
      );
    }

    const access = manager.resolveHxAIAccess(auth.tenant?.id, auth.userRecord.role);
    const result = await convertVoiceTranscriptToBullets({
      engineMode: access.enabled ? access.engineMode : 'builtin_only',
      transcript,
      subjectName: typeof body.subjectName === 'string' ? body.subjectName : undefined,
      className: typeof body.className === 'string' ? body.className : undefined,
      lang: typeof body.lang === 'string' ? body.lang : undefined,
    });
    if (!result.usedAi && access.enabled && access.engineMode === 'auto' && ctx.diaryModel) {
      try {
        const bullets = await translateDiary(ctx.diaryModel, transcript, isUrdu);
        if (bullets) return jsonResponse({ ok: true, bullets, usedAi: true }, 200, cors);
      } catch {
        /* Local translation or editable original remains available. */
      }
    }
    return jsonResponse({ ok: true, ...result, detectedLanguage: smart.detectedLanguage, smartError: smart.error }, 200, cors);
  }

  const courseFileMatch = /^\/api\/courses\/([^/]+)\/file$/.exec(path);
  if (method === 'GET' && courseFileMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const isDownload = url.searchParams.get('download') === '1';
    const fileRes = auth.store.getCourseMaterialFile(
      decodeURIComponent(courseFileMatch[1]),
      auth.userRecord,
      isDownload
    );
    if ('error' in fileRes) {
      return jsonResponse({ error: fileRes.error }, fileRes.status, cors);
    }
    const safeName = fileRes.fileName.replace(/["\\]/g, '_');
    return new Response(new Uint8Array(fileRes.buffer), {
      status: 200,
      headers: {
        'Content-Type': fileRes.mimeType || 'application/pdf',
        'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="${safeName}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=300',
        ...cors,
      },
    });
  }

  const courseDeleteMatch = /^\/api\/courses\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && courseDeleteMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher', 'admin'], cors);
    if (roleErr) return roleErr;
    const delRes = auth.store.deleteCourseMaterial(
      decodeURIComponent(courseDeleteMatch[1]),
      auth.userRecord.id,
      auth.userRecord.role === 'admin'
    );
    if ('error' in delRes) {
      return jsonResponse({ error: delRes.error }, 400, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'course:removed',
      message: 'Course material removed',
    });
    return jsonResponse({ ok: true }, 200, cors);
  }

  const subFileMatch = /^\/api\/courses\/([^/]+)\/submissions\/([^/]+)\/file$/.exec(path);
  if (method === 'GET' && subFileMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const isDownload = url.searchParams.get('download') === '1';
    const fileRes = auth.store.getSubmissionFile(
      decodeURIComponent(subFileMatch[1]),
      decodeURIComponent(subFileMatch[2]),
      auth.userRecord,
      isDownload,
    );
    if ('error' in fileRes) {
      return jsonResponse({ error: fileRes.error }, fileRes.status, cors);
    }
    const safeName = fileRes.fileName.replace(/["\\]/g, '_');
    return new Response(new Uint8Array(fileRes.buffer), {
      status: 200,
      headers: {
        'Content-Type': fileRes.mimeType || 'application/octet-stream',
        'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="${safeName}"`,
        'X-Content-Type-Options': 'nosniff',
        'X-File-SHA256': fileRes.sha256,
        'X-File-Lossless': fileRes.isLosslessCompressed ? 'true' : 'false',
        'Cache-Control': 'private, max-age=120',
        ...cors,
      },
    });
  }

  const subDraftMatch = /^\/api\/courses\/([^/]+)\/submissions\/([^/]+)\/draft$/.exec(path);
  if (method === 'POST' && subDraftMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher', 'admin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      marksObtained?: number;
      teacherFeedback?: string;
      improvementSuggestions?: string;
      questionMarks?: QuestionMarkItem[];
      annotations?: CheckingAnnotation[];
      annotatedFileUrl?: string;
      aiAssistSummary?: string;
    }>(req);
    const res = auth.store.saveAssignmentCheckingDraft({
      materialId: decodeURIComponent(subDraftMatch[1]),
      submissionId: decodeURIComponent(subDraftMatch[2]),
      actorName: auth.userRecord.name,
      marksObtained: typeof body.marksObtained === 'number' ? body.marksObtained : undefined,
      teacherFeedback: typeof body.teacherFeedback === 'string' ? body.teacherFeedback : undefined,
      improvementSuggestions:
        typeof body.improvementSuggestions === 'string' ? body.improvementSuggestions : undefined,
      questionMarks: Array.isArray(body.questionMarks) ? body.questionMarks : undefined,
      annotations: Array.isArray(body.annotations) ? body.annotations : undefined,
      annotatedFileUrl: typeof body.annotatedFileUrl === 'string' ? body.annotatedFileUrl : undefined,
      aiAssistSummary: typeof body.aiAssistSummary === 'string' ? body.aiAssistSummary : undefined,
    });
    if ('error' in res) return jsonResponse({ error: res.error }, 400, cors);
    return jsonResponse({ ok: true, submission: res.submission }, 200, cors);
  }

  const subAiMatch = /^\/api\/courses\/([^/]+)\/submissions\/([^/]+)\/ai-assist$/.exec(path);
  if (method === 'POST' && subAiMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher', 'admin'], cors);
    if (roleErr) return roleErr;
    const materialId = decodeURIComponent(subAiMatch[1]);
    const submissionId = decodeURIComponent(subAiMatch[2]);
    const body = await readJsonBody<{
      questionPrompt?: string;
      requirements?: string;
      studentTextOverride?: string;
      studentImageDataUrl?: string;
    }>(req);
    const workspace = auth.store.getWorkspaceForUser(auth.userRecord, undefined, undefined, {
      includeYearAnalytics: false,
    });
    const mat = (workspace.courseMaterials || []).find((m) => m.id === materialId);
    if (!mat) return jsonResponse({ error: 'Assignment not found.' }, 404, cors);
    const sub = (mat.submissions || []).find((s) => s.id === submissionId);
    if (!sub) return jsonResponse({ error: 'Submission not found.' }, 404, cors);

    const peerSources = (mat.submissions || [])
      .filter((s) => s.id !== submissionId && (s.submissionText || '').trim().length > 15)
      .map((s) => ({ label: `${s.studentName} (${s.studentId})`, text: s.submissionText || '' }));

    let studentImg: string | undefined =
      typeof body.studentImageDataUrl === 'string' ? body.studentImageDataUrl : undefined;
    if (!studentImg && sub.fileUrl?.startsWith('data:image/')) {
      studentImg = sub.fileUrl;
    }

    const report = await analyzeAssignmentForChecking({
      title: mat.title,
      subjectName: mat.subjectName,
      className: mat.className,
      maxMarks: mat.maxMarks || 10,
      questionPrompt:
        (typeof body.questionPrompt === 'string' && body.questionPrompt.trim()) ||
        [mat.title, mat.chapterOrTopic, mat.description].filter(Boolean).join('\n'),
      requirements: typeof body.requirements === 'string' ? body.requirements : undefined,
      studentText:
        (typeof body.studentTextOverride === 'string' && body.studentTextOverride.trim()) ||
        sub.submissionText ||
        '',
      studentImageDataUrl: studentImg,
      peerSources,
    });

    if (report.ok) {
      auth.store.saveAssignmentCheckingDraft({
        materialId,
        submissionId,
        actorName: 'AI Assistant',
        aiAssistSummary: report.summary.slice(0, 600),
      });
    }
    return jsonResponse(report, report.ok ? 200 : report.needsKey ? 503 : 422, cors);
  }

  if (method === 'POST' && path === '/api/hxai/paper-check') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher', 'admin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      title?: string;
      subjectName?: string;
      className?: string;
      maxMarks?: number;
      questionPrompt?: string;
      requirements?: string;
      questionImageDataUrl?: string;
      studentText?: string;
      studentImageDataUrl?: string;
      studentId?: string;
      publishToStudent?: boolean;
    }>(req);

    const maxMarks = Math.max(1, Number(body.maxMarks) || 20);
    const report = await analyzeAssignmentForChecking({
      title: String(body.title || 'Checked Paper / Quiz').trim(),
      subjectName: typeof body.subjectName === 'string' ? body.subjectName : undefined,
      className: typeof body.className === 'string' ? body.className : undefined,
      maxMarks,
      questionPrompt: typeof body.questionPrompt === 'string' ? body.questionPrompt : undefined,
      requirements: typeof body.requirements === 'string' ? body.requirements : undefined,
      questionImageDataUrl:
        typeof body.questionImageDataUrl === 'string' ? body.questionImageDataUrl : undefined,
      studentText: typeof body.studentText === 'string' ? body.studentText : undefined,
      studentImageDataUrl:
        typeof body.studentImageDataUrl === 'string' ? body.studentImageDataUrl : undefined,
      peerSources: [],
    });

    if (report.ok && body.publishToStudent && body.studentId) {
      const cls = String(body.className || 'Class 1').trim();
      const subj = String(body.subjectName || 'General').trim();
      const title = String(body.title || 'Checked Paper').trim();
      const row = {
        studentId: String(body.studentId).trim(),
        studentName: String(body.studentId).trim(),
        className: cls,
        obtainedMarks: report.suggestedMarks,
        maxMarks,
        grade: computeExamGrade(report.suggestedMarks, maxMarks),
      };
      auth.store.submitExamResult({
        teacherId: auth.userRecord.id,
        teacherName: auth.userRecord.name,
        examId: `CHECK-${Date.now().toString(36).toUpperCase()}`,
        examTitle: title,
        className: cls,
        subjectName: subj,
        maxMarks,
        rows: [row],
      });
    }

    return jsonResponse(report, report.ok ? 200 : report.needsKey ? 503 : 422, cors);
  }

  if (method === 'GET' && path === '/api/test-series') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const schedules =
      auth.userRecord.role === 'admin'
        ? auth.store.getTestSeriesSchedules()
        : auth.userRecord.role === 'teacher'
          ? auth.store.getTestSeriesSchedulesForTeacher(auth.userRecord.id)
          : auth.store.getTestSeriesSchedulesForStudent(auth.userRecord);
    return jsonResponse({ ok: true, schedules }, 200, cors);
  }

  if (method === 'POST' && path === '/api/test-series') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin', 'teacher'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      title?: string;
      className?: string;
      sectionCode?: string;
      startDate?: string;
      endDate?: string;
      periodLabel?: string;
      slots?: TestSeriesSlot[];
    }>(req);
    const res = auth.store.createTestSeriesSchedule({
      title: String(body.title || ''),
      className: String(body.className || ''),
      sectionCode: typeof body.sectionCode === 'string' ? body.sectionCode : undefined,
      startDate: String(body.startDate || ''),
      endDate: String(body.endDate || ''),
      periodLabel: typeof body.periodLabel === 'string' ? body.periodLabel : '1st Period (Weekly)',
      slots: Array.isArray(body.slots) ? body.slots : [],
      createdBy: auth.userRecord.id,
      createdByName: auth.userRecord.name,
    });
    if ('error' in res) return jsonResponse({ error: res.error }, 400, cors);
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'exam:test-series',
      message: `Test Series published for ${res.schedule.className} (${res.schedule.startDate} to ${res.schedule.endDate})`,
    });
    return jsonResponse({ ok: true, ...res }, 200, cors);
  }

  const tsDeleteMatch = /^\/api\/test-series\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && tsDeleteMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin', 'teacher'], cors);
    if (roleErr) return roleErr;
    const ok = auth.store.deleteTestSeriesSchedule(decodeURIComponent(tsDeleteMatch[1]));
    if (!ok) return jsonResponse({ error: 'Test series schedule not found.' }, 404, cors);
    return jsonResponse({ ok: true }, 200, cors);
  }

  const courseSubMatch = /^\/api\/courses\/([^/]+)\/submissions$/.exec(path);
  if (method === 'POST' && courseSubMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    if(auth.userRecord.role!=='student')return jsonResponse({error:'Student account required.'},403,cors);
    const assignment=auth.store.getWorkspaceForUser(auth.userRecord,undefined,undefined,{includeYearAnalytics:false}).courseMaterials?.find(m=>m.id===decodeURIComponent(courseSubMatch[1])&&m.isAssignment);
    if(!assignment)return jsonResponse({error:'Assignment not available.'},403,cors);
    const body = await readJsonBody<{
      submissionText?: string;
      fileUrl?: string;
      fileName?: string;
      photoOriginalMeta?: PhotoOriginalMeta;
      fileMeta?: SubmissionFileMeta;
    }>(req);
    const storageCheck = manager.getSchoolStorageStats(auth.tenant.id);
    if (storageCheck.isFull) {
      return jsonResponse(
        {
          error: `Campus storage capacity (${storageCheck.limitMb} MB) is full. Please notify your School Admin.`,
        },
        400,
        cors
      );
    }
    const materialId = decodeURIComponent(courseSubMatch[1]);
    const subRes = auth.store.submitAssignmentWork({
      materialId,
      studentId: auth.userRecord.id,
      studentName: auth.userRecord.name,
      submissionText: body.submissionText,
      fileUrl: body.fileUrl,
      fileName: body.fileName,
      photoOriginalMeta: body.photoOriginalMeta,
      fileMeta: body.fileMeta,
    });
    if ('error' in subRes) {
      return jsonResponse({ error: subRes.error }, 400, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'assignment:submitted',
      message: `${auth.userRecord.name} submitted assignment`,
    });
    return jsonResponse({ ok: true, submission: subRes.submission }, 200, cors);
  }

  const courseGradeMatch = /^\/api\/courses\/([^/]+)\/grade$/.exec(path);
  if (method === 'POST' && courseGradeMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher', 'admin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      submissionId?: string;
      marksObtained?: number;
      teacherFeedback?: string;
      improvementSuggestions?: string;
      annotatedFileUrl?: string;
      questionMarks?: QuestionMarkItem[];
      annotations?: CheckingAnnotation[];
      sendToStudent?: boolean;
    }>(req);
    if (!body.submissionId || typeof body.marksObtained !== 'number') {
      return jsonResponse({ error: 'Submission ID and marksObtained are required.' }, 400, cors);
    }
    const materialId = decodeURIComponent(courseGradeMatch[1]);
    const gradeRes = auth.store.gradeAssignmentSubmission({
      materialId,
      submissionId: body.submissionId,
      marksObtained: body.marksObtained,
      teacherFeedback: body.teacherFeedback,
      improvementSuggestions:
        typeof body.improvementSuggestions === 'string' ? body.improvementSuggestions : undefined,
      annotatedFileUrl: typeof body.annotatedFileUrl === 'string' ? body.annotatedFileUrl : undefined,
      questionMarks: Array.isArray(body.questionMarks) ? body.questionMarks : undefined,
      annotations: Array.isArray(body.annotations) ? body.annotations : undefined,
      actorName: auth.userRecord.name,
      sendToStudent: body.sendToStudent !== false,
    });
    if ('error' in gradeRes) {
      return jsonResponse({ error: gradeRes.error }, 400, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'assignment:graded',
      message: `Checked result published directly to student`,
    });
    return jsonResponse({ ok: true, submission: gradeRes.submission }, 200, cors);
  }

  if (method === 'GET' && path === '/api/admin/analytics/year') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const yRaw = url.searchParams.get('year');
    const y = yRaw ? parseInt(yRaw, 10) : undefined;
    return jsonResponse(auth.store.getYearAnalytics(y && !Number.isNaN(y) ? y : undefined), 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/leave-policy') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { annualLeaveLimit } = await readJsonBody<{ annualLeaveLimit?: number }>(req);
    const limitNum = Number(annualLeaveLimit);
    if (!Number.isFinite(limitNum) || limitNum < 1 || limitNum > 60) {
      return jsonResponse({ error: 'Annual leave limit must be between 1 and 60 days.' }, 400, cors);
    }
    const saved = auth.store.setAnnualLeaveLimit(limitNum, auth.userRecord.id);
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'leave_policy:updated',
      message: `Annual leave limit updated to ${saved} days/year`,
    });
    return jsonResponse({ ok: true, annualLeaveLimit: saved }, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/working-schedule') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      workingDays?: number[];
      offWeekdaysOfMonth?: Array<{ weekday: number; nth: 1 | 2 | 3 | 4 | 5 }>;
      customOffDates?: string[];
    }>(req);
    const prevSchedule = auth.store.getWorkingSchedule();
    const saved = auth.store.setWorkingSchedule(body, auth.userRecord.id);
    const holidayAlerts = auth.store.queueImmediateHolidayNotifications(
      prevSchedule,
      saved,
      auth.userRecord.id
    );
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'working_schedule:updated',
      message: 'School working days & off-day schedule updated',
    });
    if (holidayAlerts.length > 0) {
      await Promise.allSettled(
        holidayAlerts.map((a) => {
          const push: PushAlertPayload = {
            title: a.title,
            body: a.body,
            tag: a.tag,
            targetRoles: a.targetRoles,
          };
          broadcastForSchool(auth.tenant.id, auth.store, { kind: 'holiday:notice', message: a.title }, push);
          return deliverWebPushForAlert(manager, auth.store, push);
        })
      );
    }
    return jsonResponse(
      { ok: true, workingSchedule: saved, notificationsSent: holidayAlerts.length },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/admin/teacher-leave-policy') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { teacherAnnualLeaveLimit } = await readJsonBody<{ teacherAnnualLeaveLimit?: number }>(req);
    const limitNum = Number(teacherAnnualLeaveLimit);
    if (!Number.isFinite(limitNum) || limitNum < 1 || limitNum > 90) {
      return jsonResponse({ error: 'Teacher annual leave limit must be between 1 and 90 days.' }, 400, cors);
    }
    const saved = auth.store.setTeacherAnnualLeaveLimit(limitNum, auth.userRecord.id);
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'teacher_leave_policy:updated',
      message: `Teacher annual leave limit updated to ${saved} days/year`,
    });
    return jsonResponse({ ok: true, teacherAnnualLeaveLimit: saved }, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/teacher-attendance') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { teacherId, dateKey, status, note, checkInTime, clientLocalTime } = await readJsonBody<{
      teacherId?: string;
      dateKey?: string;
      status?: TeacherAttendanceStatus;
      note?: string;
      checkInTime?: string;
      clientLocalTime?: string;
    }>(req);
    if (!teacherId || !status || !['Present', 'Late', 'Leave', 'Absent'].includes(status)) {
      return jsonResponse(
        { error: 'teacherId and valid status (Present, Late, Leave, Absent) are required.' },
        400,
        cors
      );
    }
    const result = auth.store.markTeacherAttendance({
      teacherId,
      dateKey,
      status,
      note,
      checkInTime: checkInTime || clientLocalTime,
      markedBy: 'admin',
      actorId: auth.userRecord.id,
      actorName: auth.userRecord.name,
    });
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    const notifyIds = Array.from(
      new Set([
        ...result.lateNotificationTargetIds,
        ...result.endedSubstitutions.map((s) => s.substituteTeacherId),
      ])
    );
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: status === 'Late' ? 'teacher:late' : 'teacher:attendance',
        message: `${result.record.teacherName} marked ${status} for ${result.record.dateKey}${result.endedSubstitutions.length > 0 ? ' (active substitution ended)' : ''}`,
      },
      status === 'Late'
        ? {
            title: `Late Arrival Alert · Admin Office`,
            body: `${result.record.teacherName}, you were marked Late at ${result.record.checkInTime}. Please report to class immediately.`,
            targetUserIds: Array.from(
              new Set([
                result.record.teacherId,
                ...result.endedSubstitutions.map((s) => s.substituteTeacherId),
              ])
            ),
          }
        : notifyIds.length > 0
        ? {
            title: `Substitution Completed · ${result.record.teacherName}`,
            body: `${result.record.teacherName} marked ${status}. Temporary substitution completed.`,
            targetUserIds: notifyIds,
          }
        : undefined
    );
    return jsonResponse(result, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/teacher-attendance-all') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { dateKey, status, clientLocalTime } = await readJsonBody<{
      dateKey?: string;
      status?: TeacherAttendanceStatus;
      clientLocalTime?: string;
    }>(req);
    const safeStatus: TeacherAttendanceStatus =
      status === 'Present' || status === 'Late' || status === 'Absent' ? status : 'Present';
    const teachers = auth.store
      .getUsers()
      .filter((u) => u.role === 'teacher' && u.isActive !== false);
    let updatedCount = 0;
    for (const t of teachers) {
      const result = auth.store.markTeacherAttendance({
        teacherId: t.id,
        dateKey,
        status: safeStatus,
        checkInTime: clientLocalTime,
        markedBy: 'admin',
        actorId: auth.userRecord.id,
        actorName: auth.userRecord.name,
      });
      if ('error' in result) continue;
      updatedCount += 1;
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'teacher:attendance',
      message: `${updatedCount} teacher(s) marked ${safeStatus}${dateKey ? ` for ${dateKey}` : ''}`,
    });
    return jsonResponse({ ok: true, updatedCount }, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/teacher-late-alert') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin', 'vice_principal', 'coordinator'], cors);
    if (roleErr) return roleErr;
    const { teacherId, dateKey, note, alertType, title, clientLocalTime } = await readJsonBody<{
      teacherId?: string;
      dateKey?: string;
      note?: string;
      alertType?: 'attendance' | 'class' | 'duty' | 'office' | 'custom';
      title?: string;
      clientLocalTime?: string;
    }>(req);
    if (!teacherId) {
      return jsonResponse({ error: 'teacherId is required.' }, 400, cors);
    }
    const safeType =
      alertType === 'class' || alertType === 'duty' || alertType === 'office' || alertType === 'custom' || alertType === 'attendance'
        ? alertType
        : 'attendance';
    const result = auth.store.sendTeacherLateAlert({
      teacherId,
      dateKey,
      note,
      title,
      alertType: safeType,
      clientLocalTime,
      actorId: auth.userRecord.id,
      actorName: auth.userRecord.name,
    });
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    const pushTitle = result.alertTitle || `Teacher Alert · ${result.record.teacherName}`;
    const pushBody =
      result.alertBody || result.record.note || 'Please check in with Admin immediately.';
    const pushTag = result.notification?.id
      ? `markit-${result.record.teacherId}-${result.notification.id}`
      : `teacher-alert-${safeType}-${result.record.teacherId}-${Date.now()}`;
    const matchingSubs = auth.store.getMatchingPushSubscriptions({
      targetUserIds: [result.record.teacherId],
    });
    const boundDevices = manager.countBoundDevicesForUser(
      auth.tenant.id,
      result.record.teacherId
    );
    // Live WS delivery to connected clients + background Web Push delivery
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'teacher:late_alert',
        message: `${pushTitle} sent to ${result.record.teacherName}`,
      },
      {
        title: pushTitle,
        body: pushBody,
        tag: pushTag,
        targetUserIds: [result.record.teacherId],
      }
    );
    return jsonResponse(
      {
        ...result,
        pushSubscribers: matchingSubs.length,
        boundDevices,
        notificationCreated: true,
      },
      200,
      cors
    );
  }

  if (method === 'GET' && path === '/api/admin/db-backup') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    return jsonResponse(auth.store.exportStateSnapshot(), 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/db-restore') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<unknown>(req);
    const result = auth.store.importStateSnapshot(body);
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'db:restored',
      message: `Database restored (${result.usersCount} accounts synced)`,
    });
    return jsonResponse({ ok: true, usersCount: result.usersCount }, 200, cors);
  }

  const leaveStatusMatch =
    (method === 'PATCH' && /^\/api\/admin\/leaves\/([^/]+)$/.exec(path)) ||
    (method === 'POST' && /^\/api\/leaves\/([^/]+)\/status$/.exec(path));
  if (leaveStatusMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin', 'teacher'], cors);
    if (roleErr) return roleErr;
    const leaveId = decodeURIComponent(leaveStatusMatch[1]);
    const { status, rejectReason } = await readJsonBody<{
      status?: 'Pending' | 'Approved' | 'Rejected' | 'Acknowledged';
      rejectReason?: string;
    }>(req);
    if (!status || !['Pending', 'Approved', 'Rejected', 'Acknowledged'].includes(status)) {
      return jsonResponse({ error: 'Invalid status. Use Approved or Rejected.' }, 400, cors);
    }
    if(auth.userRecord.role==='teacher'){
      const leave=auth.store.getWorkspaceForUser(auth.userRecord,undefined,undefined,{includeYearAnalytics:false}).leaveRequests?.find(r=>r.id===leaveId);
      if(!leave||leave.applicantRole==='teacher')return jsonResponse({error:'Only your students’ requests may be reviewed.'},403,cors)
    }
    const updated = auth.store.updateLeaveStatus(
      leaveId,
      status,
      auth.userRecord.id,
      auth.userRecord.name,
      rejectReason
    );
    if (!updated) {
      return jsonResponse({error:'Request missing or already reviewed. Refresh the dashboard.'},409,cors);
    }
    const rejectionNote = rejectReason?.trim() || 'Annual leave limit or policy restriction';
    const roleLabel = updated.applicantRole === 'teacher' ? 'Teacher ' : '';
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'leave:updated',
        message: `${updated.studentName} ${roleLabel}leave ${status === 'Approved' ? 'Accepted (Marked as Leave · L)' : status}`,
      },
      {
        title:
          status === 'Approved'
            ? `${roleLabel}Leave Accepted`
            : status === 'Rejected'
            ? `${roleLabel}Leave Declined`
            : `${roleLabel}Leave ${status}`,
        body:
          status === 'Approved'
            ? `Your ${updated.type} leave (${updated.fromDate}${updated.toDate && updated.toDate !== updated.fromDate ? ` to ${updated.toDate}` : ''}) was Accepted and marked as Leave.`
            : status === 'Rejected'
            ? `Your ${updated.type} leave (${updated.fromDate}) was Declined. Reason: ${rejectionNote}`
            : `Your ${updated.type} leave (${updated.fromDate}) was marked ${status}.`,
        targetUserIds: [updated.studentId],
      }
    );
    return jsonResponse({ leaveRequest: updated }, 200, cors);
  }

  const auditAckMatch =
    method === 'POST' &&
    (/^\/api\/admin\/audit\/([^/]+)\/acknowledge$/.exec(path) ||
      /^\/api\/admin\/audits\/([^/]+)\/ack$/.exec(path));
  if (auditAckMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const evt = auth.store.acknowledgeAudit(decodeURIComponent(auditAckMatch[1]));
    if (!evt) {
      return jsonResponse({ error: 'Activity event not found' }, 404, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store);
    return jsonResponse({ auditEvent: evt }, 200, cors);
  }

  const nudgeMatch = method === 'POST' && /^\/api\/admin\/nudge\/([^/]+)$/.exec(path);
  if (nudgeMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { dateKey } = await readJsonBody<{ dateKey?: string }>(req);
    const result = auth.store.nudgeTeacher(
      decodeURIComponent(nudgeMatch[1]),
      auth.userRecord.id,
      dateKey
    );
    if (!result) {
      return jsonResponse({ error: 'Class not found' }, 404, cors);
    }
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'reminder:sent',
        message: `Reminder alert pushed to ${result.cls.teacherName} (${result.cls.gradeLabel})`,
      },
      {
        title: result.notification.title,
        body: result.notification.message,
        targetUserIds: [result.cls.teacherId],
      }
    );
    return jsonResponse({ ok: true, notification: result.notification }, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/broadcast') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const { dateKey } = await readJsonBody<{ dateKey?: string }>(req);
    const result = auth.store.broadcastReminder(auth.userRecord.id, dateKey);
    const targetTeachers = Array.from(new Set(result.notifications.map((n) => n.targetUserId)));
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'broadcast:sent',
        message: `Admin reminder pushed to ${targetTeachers.length} pending teacher(s) at ${result.time}`,
      },
      targetTeachers.length > 0
        ? {
            title: 'Urgent Attendance Reminder',
            body: `Admin requested immediate roll call submission for pending classes (${result.dateKey}).`,
            targetUserIds: targetTeachers,
          }
        : undefined
    );
    return jsonResponse(
      { broadcastSentAt: result.time, notifiedCount: result.notifications.length },
      200,
      cors
    );
  }

  const watchlistNotifyMatch =
    method === 'POST' && /^\/api\/admin\/watchlist\/([^/]+)\/notify$/.exec(path);
  if (watchlistNotifyMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const w = auth.store.notifyGuardian(decodeURIComponent(watchlistNotifyMatch[1]));
    if (!w) {
      return jsonResponse({ error: 'Watchlist student not found' }, 404, cors);
    }
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'watchlist:notified',
        message: `Guardian notified for ${w.name} (${w.id})`,
      },
      {
        title: 'Absence Notice',
        body: `You were marked Absent today. Parent / Guardian has been notified.`,
        targetUserIds: [w.id],
      }
    );
    return jsonResponse({ watchlistStudent: w }, 200, cors);
  }

  // ==================== TEACHER & STUDENT ROUTES ====================
  if (
    method === 'POST' &&
    (path === '/api/teacher/attendance/live' || path === '/api/teacher/attendance/student')
  ) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher', 'admin'], cors);
    if (roleErr) return roleErr;
    const { classId, studentId, status, remark, leaveReason, dateKey, clientLocalTime } = await readJsonBody<{
      classId?: string;
      studentId?: string;
      status?: AttendanceStatus;
      remark?: string;
      leaveReason?: string;
      dateKey?: string;
      clientLocalTime?: string;
    }>(req);
    if (!classId || !studentId || !status || !['P', 'A', 'L'].includes(status)) {
      return jsonResponse(
        { error: 'classId, studentId, and valid P/A/L status are required.' },
        400,
        cors
      );
    }
    const result = auth.store.updateLiveAttendance({
      classId,
      studentId,
      status,
      remark,
      leaveReason,
      dateKey,
      actorId: auth.userRecord.id,
      actorName: auth.userRecord.name,
      isAdmin: auth.userRecord.role === 'admin',
      clientLocalTime,
    });
    if (!result) {
      return jsonResponse({ error: 'Class or student not found.' }, 404, cors);
    }
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'attendance:live',
      message: `${result.cls.gradeLabel} (${result.dateKey}): ${auth.userRecord.name} updated attendance`,
    });
    return jsonResponse({ classSection: result.cls, dateKey: result.dateKey }, 200, cors);
  }

  if (method === 'POST' && path === '/api/teacher/attendance/batch') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher', 'admin'], cors);
    if (roleErr) return roleErr;
    const { classId, status, dateKey, clientLocalTime } = await readJsonBody<{
      classId?: string;
      status?: AttendanceStatus;
      dateKey?: string;
      clientLocalTime?: string;
    }>(req);
    if (!classId || !status || !['P', 'A', 'L'].includes(status)) {
      return jsonResponse({ error: 'classId and valid P/A/L status are required.' }, 400, cors);
    }
    const result = auth.store.batchMarkAttendance({
      classId,
      status,
      dateKey,
      actorId: auth.userRecord.id,
      actorName: auth.userRecord.name,
      isAdmin: auth.userRecord.role === 'admin',
      clientLocalTime,
    });
    if (!result) {
      return jsonResponse({ error: 'Class not found.' }, 404, cors);
    }
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'attendance:batch',
      message: `${result.cls.gradeLabel} (${result.dateKey}) batch marked ${status}`,
    });
    return jsonResponse({ classSection: result.cls, dateKey: result.dateKey }, 200, cors);
  }

  if (method === 'POST' && path === '/api/teacher/attendance/submit') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher', 'admin'], cors);
    if (roleErr) return roleErr;
    const { classId, dateKey, clientLocalTime } = await readJsonBody<{
      classId?: string;
      dateKey?: string;
      clientLocalTime?: string;
    }>(req);
    if (!classId) {
      return jsonResponse({ error: 'classId is required.' }, 400, cors);
    }
    const result = auth.store.submitClassAttendance({
      classId,
      dateKey,
      actorId: auth.userRecord.id,
      actorName: auth.userRecord.name,
      isAdmin: auth.userRecord.role === 'admin',
      clientLocalTime,
    });
    if (!result) {
      return jsonResponse({ error: 'Class not found.' }, 404, cors);
    }
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    const extraTargetIds =
      result.cls.teacherId &&
      result.cls.teacherId.toLowerCase() !== auth.userRecord.id.toLowerCase()
        ? [result.cls.teacherId]
        : undefined;
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'attendance:submitted',
        message: `${result.cls.gradeLabel} (${result.dateKey}) attendance submitted & synced live`,
      },
      {
        title: result.adminNotification.title,
        body: result.adminNotification.message,
        targetRole: 'admin',
        targetUserIds: extraTargetIds,
      }
    );
    return jsonResponse(
      {
        classSection: result.cls,
        dateKey: result.dateKey,
        notification: result.adminNotification,
      },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/teacher/self-attendance') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher', 'admin'], cors);
    if (roleErr) return roleErr;
    const { teacherId, dateKey, status, note, checkInTime, clientLocalTime } = await readJsonBody<{
      teacherId?: string;
      dateKey?: string;
      status?: TeacherAttendanceStatus;
      note?: string;
      checkInTime?: string;
      clientLocalTime?: string;
    }>(req);
    const resolvedTeacherId =
      auth.userRecord.role === 'admin' && teacherId ? teacherId : auth.userRecord.id;
    const safeStatus: TeacherAttendanceStatus =
      status && ['Present', 'Late', 'Leave'].includes(status) ? status : 'Present';
    const result = auth.store.markTeacherAttendance({
      teacherId: resolvedTeacherId,
      dateKey,
      status: safeStatus,
      note,
      checkInTime: checkInTime || clientLocalTime,
      markedBy: 'self',
      actorId: auth.userRecord.id,
      actorName: auth.userRecord.name,
    });
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    const subTargets = result.endedSubstitutions.map((s) => s.substituteTeacherId);
    const targetUserIds = Array.from(
      new Set([
        ...result.lateNotificationTargetIds.filter((id) => id !== resolvedTeacherId),
        ...subTargets,
      ])
    );
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: safeStatus === 'Late' ? 'teacher:late' : 'teacher:self_attendance',
        message: `${result.record.teacherName} sent attendance (${safeStatus}) to Admin${result.endedSubstitutions.length > 0 ? ` · ${result.endedSubstitutions.length} substitution(s) completed` : ''}`,
      },
      {
        title:
          safeStatus === 'Late'
            ? `Late Teacher Alert · ${result.record.teacherName}`
            : `Teacher Attendance · ${result.record.teacherName}`,
        body:
          safeStatus === 'Late'
            ? `${result.record.teacherName} checked in Late at ${result.record.checkInTime}${result.endedSubstitutions.length > 0 ? ' (substitution ended)' : ''}.`
            : `${result.record.teacherName} marked ${safeStatus} at ${result.record.checkInTime}${result.endedSubstitutions.length > 0 ? ' & resumed class (substitution ended)' : ''}.`,
        targetRole: 'admin',
        targetUserIds: targetUserIds.length > 0 ? targetUserIds : undefined,
      }
    );
    return jsonResponse(result, 200, cors);
  }

  if (method === 'POST' && path === '/api/teacher/substitutions') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher', 'admin'], cors);
    if (roleErr) return roleErr;
    const { permanentTeacherId, substituteTeacherId, startDate, durationDays, reason } =
      await readJsonBody<{
        permanentTeacherId?: string;
        substituteTeacherId?: string;
        startDate?: string;
        durationDays?: number;
        reason?: string;
      }>(req);
    const resolvedPermId =
      auth.userRecord.role === 'admin' && permanentTeacherId
        ? permanentTeacherId
        : auth.userRecord.id;
    if (!substituteTeacherId) {
      return jsonResponse({ error: 'Please select a Substitute Teacher.' }, 400, cors);
    }
    const result = auth.store.createTeacherSubstitution({
      permanentTeacherId: resolvedPermId,
      substituteTeacherId,
      startDate,
      durationDays,
      reason,
      actorId: auth.userRecord.id,
      actorName: auth.userRecord.name,
      requestedByRole: auth.userRecord.role === 'teacher' ? 'teacher' : 'admin',
    });
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    const isPending = result.substitution.status === 'pending';
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: isPending ? 'substitution:requested' : 'substitution:created',
        message: isPending
          ? `${result.substitution.permanentTeacherName} requested ${result.substitution.substituteTeacherName} to cover ${result.substitution.gradeLabel || 'class'}`
          : `${result.substitution.permanentTeacherName} assigned ${result.substitution.gradeLabel || 'class'} to ${result.substitution.substituteTeacherName} (${result.substitution.durationDays}d)`,
      },
      {
        title: isPending
          ? `Cover Request · ${result.substitution.gradeLabel || 'Class'}`
          : `Class Substitution · ${result.substitution.gradeLabel || 'Assigned'}`,
        body: isPending
          ? `${result.substitution.permanentTeacherName} asked you to cover ${result.substitution.gradeLabel || 'class'} (${result.substitution.startDate} → ${result.substitution.endDate}). Tap to Accept or Reject.`
          : `${result.substitution.substituteTeacherName} will cover for ${result.substitution.permanentTeacherName} (${result.substitution.startDate} → ${result.substitution.endDate}).`,
        targetRole: isPending ? 'teacher' : 'admin',
        targetUserIds: result.recipientIds,
      }
    );
    return jsonResponse({ substitution: result.substitution }, 200, cors);
  }

  const subRespondMatch = method === 'POST' && /^\/api\/teacher\/substitutions\/([^/]+)\/respond$/.exec(path);
  if (subRespondMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher'], cors);
    if (roleErr) return roleErr;
    const subId = decodeURIComponent(subRespondMatch[1]);
    const body = await readJsonBody<{ action?: 'accept' | 'reject' }>(req);
    const action = body.action === 'reject' ? 'reject' : 'accept';
    const result = auth.store.respondTeacherSubstitution(
      subId,
      auth.userRecord.id,
      auth.userRecord.name,
      action
    );
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: action === 'accept' ? 'substitution:accepted' : 'substitution:rejected',
        message:
          action === 'accept'
            ? `${auth.userRecord.name} accepted cover for ${result.substitution.gradeLabel || 'class'}`
            : `${auth.userRecord.name} declined cover for ${result.substitution.permanentTeacherName} (${result.substitution.gradeLabel || 'class'}) — Admin notified`,
      },
      {
        title: action === 'accept' ? 'Cover Accepted' : 'Action Needed · Cover Declined',
        body:
          action === 'accept'
            ? `${auth.userRecord.name} will cover ${result.substitution.gradeLabel || 'class'}.`
            : `${auth.userRecord.name} declined cover for ${result.substitution.permanentTeacherName}. Please assign an available teacher.`,
        targetRole: 'admin',
        targetUserIds: result.recipientIds,
      }
    );
    return jsonResponse({ substitution: result.substitution }, 200, cors);
  }

  const subEndMatch = method === 'POST' && /^\/api\/teacher\/substitutions\/([^/]+)\/end$/.exec(path);
  if (subEndMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher', 'admin'], cors);
    if (roleErr) return roleErr;
    const subId = decodeURIComponent(subEndMatch[1]);
    const result = auth.store.endTeacherSubstitution(
      subId,
      auth.userRecord.id,
      auth.userRecord.name,
      auth.userRecord.role === 'admin'
    );
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'substitution:ended',
        message: `${result.substitution.permanentTeacherName} resumed ${result.substitution.gradeLabel || 'class'} (substitution completed)`,
      },
      {
        title: `Substitution Completed · ${result.substitution.gradeLabel || 'Class'}`,
        body: `${result.substitution.permanentTeacherName} resumed class. Temporary handover ended.`,
        targetRole: 'admin',
        targetUserIds: [result.substitution.substituteTeacherId],
      }
    );
    return jsonResponse({ substitution: result.substitution }, 200, cors);
  }

  if (method === 'POST' && path === '/api/teacher/leaves') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher', 'admin'], cors);
    if (roleErr) return roleErr;
    const { type, fromDate, toDate, days, reason, coverTeacherId } = await readJsonBody<{
      type?: 'Sick' | 'Family' | 'Other';
      fromDate?: string;
      toDate?: string;
      days?: number;
      reason?: string;
      coverTeacherId?: string;
    }>(req);
    if (!type || !fromDate || !toDate || !reason) {
      return jsonResponse({ error: 'Leave type, dates, and reason are required.' }, 400, cors);
    }
    const result = auth.store.submitTeacherLeave(auth.userRecord, {
      type,
      fromDate,
      toDate,
      days,
      reason,
      coverTeacherId,
    });
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    const targetUserIds = result.substitution ? [result.substitution.substituteTeacherId] : undefined;
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'teacher_leave:submitted',
        message: `Teacher leave request from ${auth.userRecord.name}${result.substitution ? ` (Sub: ${result.substitution.substituteTeacherName})` : ''}`,
      },
      {
        title: `Teacher Leave · ${auth.userRecord.name}`,
        body: `${auth.userRecord.name} applied for ${type} leave (${result.leaveRequest.days}d: ${fromDate} → ${result.leaveRequest.toDate}).${result.substitution ? ` Substitute: ${result.substitution.substituteTeacherName}.` : ''}`,
        targetRole: 'admin',
        targetUserIds,
      }
    );
    return jsonResponse(
      {
        leaveRequest: result.leaveRequest,
        quota: result.quota,
        substitution: result.substitution,
      },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/student/leaves') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['student', 'admin'], cors);
    if (roleErr) return roleErr;
    const { type, fromDate, toDate, days, reason, attachmentName } = await readJsonBody<{
      type?: 'Sick' | 'Family' | 'Other';
      fromDate?: string;
      toDate?: string;
      days?: number;
      reason?: string;
      attachmentName?: string;
    }>(req);
    if (!type || !fromDate || !toDate || !reason) {
      return jsonResponse({ error: 'Leave type, dates, and reason are required.' }, 400, cors);
    }
    const result = auth.store.submitStudentLeave(auth.userRecord, {
      type,
      fromDate,
      toDate,
      days,
      reason,
      attachmentName,
    });
    if ('error' in result) {
      return jsonResponse({ error: result.error }, 400, cors);
    }
    const notifyIds = result.inchargeTeacherId ? [result.inchargeTeacherId] : [];
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'leave:submitted',
        message: `New leave request from ${auth.userRecord.name} (${auth.userRecord.id})`,
      },
      {
        title: `Leave Request · ${auth.userRecord.name}`,
        body: `${auth.userRecord.name} (${auth.userRecord.className}) applied for ${type} leave (${result.leaveRequest.days}d).`,
        targetRole: 'admin',
        targetUserIds: notifyIds,
      }
    );
    return jsonResponse({ leaveRequest: result.leaveRequest, quota: result.quota }, 200, cors);
  }

  if (method === 'POST' && path === '/api/payments/extract-receipt') {
    const body = await readJsonBody<{
      dataUrl?: string;
      mimeType?: string;
      fileName?: string;
    }>(req);
    const dataUrl = String(body.dataUrl || '');
    const fileName = String(body.fileName || '');
    const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
    const mimeType = body.mimeType || match?.[1] || 'image/jpeg';
    const base64Data = match?.[2] || '';

    let transactionId = '';
    let bankName = '';
    let amount: number | undefined;
    let source: 'ai' | 'fallback' = 'fallback';

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (apiKey && base64Data) {
      try {
        const { GoogleGenAI } = await import('@google/genai');
        const ai = new GoogleGenAI({ apiKey });
        const resp = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: [
            {
              role: 'user',
              parts: [
                { inlineData: { mimeType, data: base64Data } },
                {
                  text: 'Read this bank payment receipt/screenshot/PDF. Extract ONLY JSON with keys: transactionId (string, reference/TID/receipt number), bankName (string, bank or wallet name), amount (number or null). No markdown fences, no explanation.',
                },
              ],
            },
          ],
        });
        const rawText = String(resp.text || '').trim().replace(/^```json\s*/i, '').replace(/```$/, '').trim();
        const parsed = JSON.parse(rawText) as { transactionId?: string; bankName?: string; amount?: number | null };
        if (parsed.transactionId) transactionId = String(parsed.transactionId).trim();
        if (parsed.bankName) bankName = String(parsed.bankName).trim();
        if (typeof parsed.amount === 'number' && Number.isFinite(parsed.amount)) amount = parsed.amount;
        if (transactionId || bankName) source = 'ai';
      } catch {
        // fallback below — image is still discarded immediately
      }
    }

    if (!transactionId && fileName) {
      const tidMatch = fileName.match(/(?:trx|tid|ref|id)[_-]?([A-Za-z0-9]{5,24})/i) || fileName.match(/([0-9]{8,20})/);
      if (tidMatch) transactionId = tidMatch[1].toUpperCase();
    }
    if (!bankName && fileName) {
      const lower = fileName.toLowerCase();
      if (lower.includes('meezan')) bankName = 'Meezan Bank';
      else if (lower.includes('hbl')) bankName = 'HBL';
      else if (lower.includes('ubl')) bankName = 'UBL';
      else if (lower.includes('mcb')) bankName = 'MCB';
      else if (lower.includes('alfalah')) bankName = 'Bank Alfalah';
      else if (lower.includes('jazz')) bankName = 'JazzCash';
      else if (lower.includes('easy')) bankName = 'Easypaisa';
      else if (lower.includes('sada')) bankName = 'SadaPay';
      else if (lower.includes('naya')) bankName = 'NayaPay';
      else if (lower.includes('raast')) bankName = 'Raast';
    }

    // Raw image/PDF bytes are intentionally NOT stored anywhere — discarded after extraction
    return jsonResponse(
      {
        transactionId,
        bankName,
        amount,
        source,
        imageDeleted: true,
      },
      200,
      cors
    );
  }

  const submitProofMatch = /^\/api\/student\/fees\/([^/]+)\/submit-proof$/.exec(path);
  if (method === 'POST' && submitProofMatch) {
    const challanId = decodeURIComponent(submitProofMatch[1]);
    const body = await readJsonBody<{
      studentId?: string;
      schoolId?: string;
      bankProvider?: BankProvider;
      customBankName?: string;
      paymentReference?: string;
      paymentDate?: string;
      paidAmount?: number;
      paymentProofMode?: 'computerized_receipt_deleted' | 'manual_trx';
    }>(req);

    const hasToken = Boolean(extractBearerToken(req));
    if (hasToken) {
      const auth = authenticateRequest(req, manager, cors, { allowFeeLocked: true });
      if (auth instanceof Response) return auth;
      if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
      const roleErr = requireRole(auth.userRecord, ['student', 'admin'], cors);
      if (roleErr) return roleErr;
      const targetStuId =
        auth.userRecord.role === 'student'
          ? auth.userRecord.id
          : body.studentId?.trim() || auth.userRecord.id;
      const resProof = auth.store.submitStudentFeePaymentProof(
        challanId,
        targetStuId,
        body.bankProvider || 'other',
        body.paymentReference || '',
        body.paymentDate,
        body.paidAmount,
        body.customBankName,
        body.paymentProofMode
      );
      if ('error' in resProof) {
        return jsonResponse({ error: resProof.error }, 400, cors);
      }
      broadcastForSchool(
        auth.tenant.id,
        auth.store,
        {
          kind: 'fees:proof',
          message: `Fee receipt submitted for ${resProof.challan.challanNo} by ${resProof.challan.studentId}`,
        },
        {
          title: `Fee Receipt Submitted · ${resProof.challan.studentId}`,
          body: `${resProof.challan.studentName} submitted payment Ref #${resProof.challan.paymentReference} via ${resProof.challan.paymentBankName}.`,
          ...auth.store.recipients('fees'),
        }
      );
      return jsonResponse(resProof, 200, cors);
    }

    // Lock-screen unauthenticated submission for currently fee-locked student
    const cleanStuId = (body.studentId || '').trim();
    if (!cleanStuId) {
      return jsonResponse({ error: 'Authentication or valid Student ID is required.' }, 401, cors);
    }
    const candidateSchools = body.schoolId
      ? [manager.getSchoolById(body.schoolId)].filter((s): s is SchoolTenant => Boolean(s))
      : manager.getSchools();
    for (const tenant of candidateSchools) {
      const store = manager.getSchoolStore(tenant.id);
      if (!store) continue;
      const stu = store.getUserById(cleanStuId);
      if (!stu || stu.role !== 'student') continue;
      const lockStatus = store.getStudentFeeLockStatus(stu);
      if (!lockStatus) continue;
      if (!lockStatus.challans.some((c) => c.id === challanId)) continue;
      const resProof = store.submitStudentFeePaymentProof(
        challanId,
        stu.id,
        body.bankProvider || 'easypaisa',
        body.paymentReference || '',
        body.paymentDate,
        body.paidAmount
      );
      if ('error' in resProof) {
        return jsonResponse({ error: resProof.error }, 400, cors);
      }
      broadcastForSchool(
        tenant.id,
        store,
        {
          kind: 'fees:proof',
          message: `Fee receipt submitted for ${resProof.challan.challanNo} by ${resProof.challan.studentId}`,
        },
        {
          title: `Fee Receipt Submitted · ${resProof.challan.studentId}`,
          body: `${resProof.challan.studentName} submitted payment Ref #${resProof.challan.paymentReference} via ${resProof.challan.paymentBankName}.`,
          ...store.recipients('fees'),
        }
      );
      return jsonResponse(resProof, 200, cors);
    }
    return jsonResponse({ error: 'Fee challan not found or unauthorized.' }, 403, cors);
  }

  if (method === 'POST' && path === '/api/notifications/read') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind === 'superadmin') return jsonResponse({ ok: true }, 200, cors);
    auth.store.markNotificationsRead(auth.userRecord.id, auth.userRecord.role === 'admin');
    broadcastForSchool(auth.tenant.id, auth.store);
    return jsonResponse({ ok: true }, 200, cors);
  }

  const singleNotifReadMatch =
    method === 'POST' && /^\/api\/notifications\/([^/]+)\/read$/.exec(path);
  if (singleNotifReadMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Not found' }, 404, cors);
    const updated = auth.store.markSingleNotificationRead(
      auth.userRecord.id,
      auth.userRecord.role === 'admin',
      decodeURIComponent(singleNotifReadMatch[1])
    );
    if (!updated) {
      return jsonResponse({ error: 'Notification not found' }, 404, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store);
    return jsonResponse({ ok: true, notification: updated }, 200, cors);
  }

  const singleNotifDeleteMatch =
    (method === 'DELETE' && /^\/api\/notifications\/([^/]+)$/.exec(path)) ||
    (method === 'POST' && /^\/api\/notifications\/([^/]+)\/delete$/.exec(path));
  if (singleNotifDeleteMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Not found' }, 404, cors);
    const removed = auth.store.deleteNotification(
      auth.userRecord.id,
      auth.userRecord.role === 'admin',
      decodeURIComponent(singleNotifDeleteMatch[1])
    );
    if (!removed) {
      return jsonResponse({ error: 'Notification not found' }, 404, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store);
    return jsonResponse({ ok: true }, 200, cors);
  }

  if (method === 'POST' && path === '/api/device/register') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const { deviceId } = await readJsonBody<{ deviceId?: string }>(req);
    if (!deviceId || typeof deviceId !== 'string' || !deviceId.trim()) {
      return jsonResponse({ error: 'deviceId is required.' }, 400, cors);
    }
    const cleanDev = deviceId.trim();
    if (auth.kind === 'school') {
      for (const s of manager.getSchools()) {
        const scStore = manager.getSchoolStore(s.id);
        if (!scStore) continue;
        if (s.id !== auth.tenant.id) {
          scStore.removePushSubscription({ deviceId: cleanDev });
        } else {
          scStore.reassignDevicePushUser(cleanDev, auth.userRecord.id);
        }
      }
      manager.registerDeviceUser(cleanDev, auth.userRecord.id, auth.tenant.id);
    } else {
      manager.clearDeviceBinding(cleanDev);
      for (const s of manager.getSchools()) {
        manager.getSchoolStore(s.id)?.removePushSubscription({ deviceId: cleanDev });
      }
    }
    return jsonResponse({ ok: true, activeUserId: auth.userRecord.id }, 200, cors);
  }

  if (method === 'POST' && path === '/api/device/unregister') {
    const { deviceId } = await readJsonBody<{ deviceId?: string }>(req);
    if (deviceId && typeof deviceId === 'string') {
      manager.clearDeviceBinding(deviceId);
    }
    return jsonResponse({ ok: true }, 200, cors);
  }

  if (method === 'GET' && path === '/api/device/notifications') {
    const deviceId = String(url.searchParams.get('deviceId') || '').trim();
    const userId = String(url.searchParams.get('userId') || '').trim();
    if (!deviceId || !userId) {
      return jsonResponse({ error: 'deviceId and userId are required.' }, 400, cors);
    }
    return jsonResponse(manager.getDeviceNotifications(deviceId, userId), 200, cors);
  }

  if (method === 'GET' && path === '/api/device/school-logo') {
    const schoolIdParam = String(url.searchParams.get('schoolId') || '').trim();
    const deviceIdParam = String(url.searchParams.get('deviceId') || '').trim();
    const resolvedSchoolId =
      schoolIdParam || (deviceIdParam ? manager.getDeviceBinding(deviceIdParam)?.schoolId || '' : '');
    const tenant = resolvedSchoolId ? manager.getSchoolById(resolvedSchoolId) : null;
    const schoolStore = tenant ? manager.getSchoolStore(tenant.id) : null;
    const rawLogo = (schoolStore?.getSchoolLogo() || tenant?.logoUrl || '').trim();
    const hasVersion = Boolean(url.searchParams.get('v'));
    const cacheHeader = hasVersion ? 'public, max-age=300' : 'no-store';
    if (rawLogo.startsWith('data:image/')) {
      const m = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(rawLogo);
      if (m) {
        try {
          const bin = Buffer.from(m[2], 'base64');
          return new Response(bin, {
            status: 200,
            headers: {
              'Content-Type': m[1],
              'Cache-Control': cacheHeader,
              ...cors,
            },
          });
        } catch {
          // fall through to default logo
        }
      }
    } else if (/^https?:\/\//i.test(rawLogo)) {
      return new Response(null, {
        status: 302,
        headers: { Location: rawLogo, 'Cache-Control': cacheHeader, ...cors },
      });
    }
    return new Response(null, {
      status: 302,
      headers: { Location: `${url.origin}/assets/markit-logo.jpg`, 'Cache-Control': 'no-store', ...cors },
    });
  }

    if (method === 'POST' && (path === '/api/student/complete-first-login' || path === '/api/auth/first-login-setup')) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['student', 'teacher'], cors);
    if (roleErr) return roleErr;
    const { nickname, fullName, newPassword, confirmPassword } = await readJsonBody<{
      nickname?: string;
      fullName?: string;
      newPassword?: string;
      confirmPassword?: string;
    }>(req);
    if (!nickname || !newPassword) {
      return jsonResponse({ error: 'Name / nickname and new password are required.' }, 400, cors);
    }
    if (confirmPassword !== undefined && newPassword.trim() !== confirmPassword.trim()) {
      return jsonResponse({ error: 'New password and confirm password must match.' }, 400, cors);
    }
    const res = auth.store.completeUserFirstLoginSetup({
      userId: auth.userRecord.id,
      nickname,
      fullName,
      newPassword,
    });
    if ('error' in res) {
      return jsonResponse({ error: res.error }, 400, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'profile:updated',
      message: `${res.user.id} completed first-login name & password setup`,
    });
    return jsonResponse(
      {
        ok: true,
        user: manager.toSchoolUserProfile(res.user, auth.tenant),
        workspace: {
          ...auth.store.getWorkspaceForUser(res.user, auth.session.dateKey, undefined, {
            includeYearAnalytics: false,
          }),
          hxaiAccess: manager.resolveHxAIAccess(auth.tenant.id, res.user.role),
        },
      },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/admin/announcements') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord,'announcements') ? null : jsonResponse({error:'Module not assigned.'},403,cors);
    if (roleErr) return roleErr;
    const {
      title,
      message,
      imageUrl,
      category,
      targetAudience,
      targetClassName,
      targetSectionCode,
      targetUserIds,
      tourDate,
      tourDestination,
      tourFee,
      tourFields,
      tourUseCustomAccount,
      tourBankName,
      tourAccountTitle,
      tourAccountNumber,
      tourIban,
      formFields,
      formDeadline,
      showAsPopup,
    } = await readJsonBody<{
      title?: string;
      message?: string;
      imageUrl?: string;
      category?: AnnouncementCategory;
      targetAudience?: AnnouncementAudience;
      targetClassName?: string;
      targetSectionCode?: string;
      targetUserIds?: string[];
      tourDate?: string;
      tourDestination?: string;
      tourFee?: number;
      tourFields?: TourFormField[];
      tourUseCustomAccount?: boolean;
      tourBankName?: string;
      tourAccountTitle?: string;
      tourAccountNumber?: string;
      tourIban?: string;
      formFields?: DataFormField[];
      formDeadline?: string;
      showAsPopup?: boolean;
    }>(req);
    const validAudiences: AnnouncementAudience[] = [
      'all',
      'teachers',
      'students',
      'class',
      'specific_students',
      'specific_teachers',
    ];
    const resolvedAudience: AnnouncementAudience =
      targetAudience && validAudiences.includes(targetAudience) ? targetAudience : 'all';
    const created = auth.store.createAnnouncement({
      title: String(title || ''),
      message: String(message || ''),
      imageUrl: typeof imageUrl === 'string' ? imageUrl : undefined,
      category: category || 'general',
      targetAudience: resolvedAudience,
      targetClassName: typeof targetClassName === 'string' ? targetClassName : undefined,
      targetSectionCode: typeof targetSectionCode === 'string' ? targetSectionCode : undefined,
      targetUserIds: Array.isArray(targetUserIds) ? targetUserIds : undefined,
      tourDate: typeof tourDate === 'string' ? tourDate : undefined,
      tourDestination: typeof tourDestination === 'string' ? tourDestination : undefined,
      tourFee: typeof tourFee === 'number' ? tourFee : undefined,
      tourFields: Array.isArray(tourFields) ? tourFields : undefined,
      tourUseCustomAccount: Boolean(tourUseCustomAccount),
      tourBankName: typeof tourBankName === 'string' ? tourBankName : undefined,
      tourAccountTitle: typeof tourAccountTitle === 'string' ? tourAccountTitle : undefined,
      tourAccountNumber: typeof tourAccountNumber === 'string' ? tourAccountNumber : undefined,
      tourIban: typeof tourIban === 'string' ? tourIban : undefined,
      formFields: Array.isArray(formFields) ? formFields : undefined,
      formDeadline: typeof formDeadline === 'string' ? formDeadline : undefined,
      showAsPopup: showAsPopup !== false,
      actorId: auth.userRecord.id,
      actorName: auth.userRecord.name,
    });
    if ('error' in created) {
      return jsonResponse({ error: created.error }, 400, cors);
    }
    const targetRoles: UserRole[] =
      resolvedAudience === 'teachers' || resolvedAudience === 'specific_teachers'
        ? ['teacher']
        : resolvedAudience === 'students' ||
          resolvedAudience === 'class' ||
          resolvedAudience === 'specific_students'
        ? ['student']
        : ['teacher', 'student'];
    broadcastForSchool(
      auth.tenant.id,
      auth.store,
      {
        kind: 'announcement:new',
        message: `${auth.tenant.name}: ${created.announcement.title}`,
      },
      {
        title: `${created.announcement.category === 'tour' ? '🚌' : '📢'} ${auth.tenant.name} — ${created.announcement.title}`,
        body: created.announcement.message.slice(0, 180),
        targetRoles,
        targetUserIds:
          resolvedAudience === 'class' ||
          resolvedAudience === 'specific_students' ||
          resolvedAudience === 'specific_teachers'
            ? created.targetUserIds
            : undefined,
      }
    );
    return jsonResponse({ ok: true, announcement: created.announcement }, 200, cors);
  }

  // ==================== SCHOOL TOUR / TRIP REGISTRATIONS ====================
  const tourRegisterMatch = method === 'POST' && /^\/api\/student\/tours\/([^/]+)\/register$/.exec(path);
  if (tourRegisterMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['student'], cors);
    if (roleErr) return roleErr;
    const annId = decodeURIComponent(tourRegisterMatch[1]);
    const body = await readJsonBody<{ answers?: Record<string, string> }>(req);
    const result = auth.store.registerForTour(annId, auth.userRecord.id, body.answers || {});
    if ('error' in result) return jsonResponse({ error: result.error }, 400, cors);
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'tour:registered',
      message: `${auth.userRecord.name} registered for school trip`,
    });
    return jsonResponse({ ok: true, registration: result.registration }, 200, cors);
  }

  const tourProofMatch = method === 'POST' && /^\/api\/student\/tours\/([^/]+)\/submit-proof$/.exec(path);
  if (tourProofMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['student'], cors);
    if (roleErr) return roleErr;
    const annId = decodeURIComponent(tourProofMatch[1]);
    const body = await readJsonBody<{
      paymentBankName?: string;
      paymentReference?: string;
      paymentProofMode?: 'computerized_receipt_deleted' | 'manual_trx';
    }>(req);
    const result = auth.store.submitTourPaymentProof(
      annId,
      auth.userRecord.id,
      body.paymentBankName || 'Bank Transfer',
      body.paymentReference || '',
      body.paymentProofMode
    );
    if ('error' in result) return jsonResponse({ error: result.error }, 400, cors);
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'tour:proof',
      message: `${auth.userRecord.name} submitted trip fee proof`,
    });
    return jsonResponse({ ok: true, registration: result.registration }, 200, cors);
  }

  const tourVerifyMatch = method === 'POST' && /^\/api\/admin\/tours\/([^/]+)\/verify$/.exec(path);
  if (tourVerifyMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin', 'vice_principal'], cors);
    if (roleErr) return roleErr;
    const regId = decodeURIComponent(tourVerifyMatch[1]);
    const body = await readJsonBody<{ action?: 'paid' | 'pending_fee' }>(req);
    const result = auth.store.verifyTourRegistration(regId, body.action === 'pending_fee' ? 'pending_fee' : 'paid');
    if ('error' in result) return jsonResponse({ error: result.error }, 400, cors);
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'tour:verified',
      message: `Trip fee status updated for ${result.registration.studentName}`,
    });
    return jsonResponse({ ok: true, registration: result.registration }, 200, cors);
  }

  // ==================== TEACHER ATTENDANCE TIMING & REMINDERS ====================
  if (method === 'POST' && path === '/api/admin/teacher-attendance-window') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin', 'vice_principal'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      startTime?: string;
      endTime?: string;
      reminderEnabled?: boolean;
    }>(req);
    const cfg = auth.store.updateTeacherAttendanceWindow({
      startTime: String(body.startTime || '08:00'),
      endTime: String(body.endTime || '09:00'),
      reminderEnabled: body.reminderEnabled !== false,
      actorId: auth.userRecord.id,
    });
    return jsonResponse({ ok: true, teacherAttendanceWindow: cfg }, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/teacher-attendance-remind') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin', 'vice_principal'], cors);
    if (roleErr) return roleErr;
    const res = auth.store.sendTeacherAttendanceReminders(auth.userRecord.id);
    if (res.targetUserIds.length > 0) {
      const win = auth.store.getTeacherAttendanceWindow();
      broadcastForSchool(
        auth.tenant.id,
        auth.store,
        { kind: 'attendance:teacher-remind', message: `Reminder sent to ${res.notifiedCount} teacher(s).` },
        {
          title: `⏰ Mark Your Attendance (${win.startTime} – ${win.endTime})`,
          body: `Please mark your attendance before ${win.endTime}.`,
          targetRoles: ['teacher'],
          targetUserIds: res.targetUserIds,
        }
      );
    }
    return jsonResponse({ ok: true, ...res }, 200, cors);
  }

  // ==================== AUTO-FEE GENERATION CONFIG ====================
  if (method === 'POST' && path === '/api/admin/auto-fee-config') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord, 'fees')
      ? null
      : jsonResponse({ error: 'Module not assigned.' }, 403, cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      enabled?: boolean;
      dayOfMonth?: number;
      defaultTuitionFee?: number;
      dueDateDaysAfter?: number;
      graceDays?: number;
      dailyFineRate?: number;
      autoLockOnOverdue?: boolean;
    }>(req);
    const cfg = auth.store.updateAutoFeeConfig({ ...body, actorId: auth.userRecord.id });
    return jsonResponse({ ok: true, autoFeeConfig: cfg }, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/auto-salary-config') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord, 'fees')
      ? null
      : jsonResponse({ error: 'Module not assigned.' }, 403, cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      enabled?: boolean;
      dayOfMonth?: number;
      paymentMode?: 'Cash' | 'Bank' | 'Online' | 'Cheque';
    }>(req);
    const cfg = auth.store.updateAutoSalaryConfig({ ...body, actorId: auth.userRecord.id });
    return jsonResponse({ ok: true, autoSalaryConfig: cfg }, 200, cors);
  }

  // ==================== MULTI-CAMPUS HEAD BRANCH MANAGEMENT ====================
  if (method === 'GET' && path === '/api/head/campuses') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const branches = manager.getBranchesForHead(auth.tenant.id);
    return jsonResponse(
      {
        ok: true,
        multiCampusEnabled: Boolean(auth.tenant.multiCampusEnabled),
        maxCampuses: auth.tenant.maxCampuses || 5,
        branches,
      },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/head/campuses') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      branchName?: string;
      branchCode?: string;
      principalName?: string;
      adminId?: string;
      adminPassword?: string;
      adminEmail?: string;
      adminPhone?: string;
      maxStudents?: number;
      maxTeachers?: number;
    }>(req);
    const created = await manager.createBranchCampusForHead(auth.tenant.id, {
      branchName: String(body.branchName || ''),
      branchCode: typeof body.branchCode === 'string' ? body.branchCode : undefined,
      principalName: String(body.principalName || 'Principal'),
      adminId: String(body.adminId || ''),
      adminPassword: String(body.adminPassword || ''),
      adminEmail: typeof body.adminEmail === 'string' ? body.adminEmail : undefined,
      adminPhone: typeof body.adminPhone === 'string' ? body.adminPhone : undefined,
      maxStudents: typeof body.maxStudents === 'number' ? body.maxStudents : undefined,
      maxTeachers: typeof body.maxTeachers === 'number' ? body.maxTeachers : undefined,
    });
    if ('error' in created) {
      return jsonResponse({ error: created.error }, 400, cors);
    }
    return jsonResponse(
      {
        ok: true,
        branch: created.branch,
        branches: manager.getBranchesForHead(auth.tenant.id),
      },
      200,
      cors
    );
  }

  // ==================== TEACHER SALARIES ====================
  if (method === 'POST' && path === '/api/admin/salaries/set') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord, 'fees')
      ? null
      : jsonResponse({ error: 'Module not assigned.' }, 403, cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      teacherId?: string;
      defaultSalary?: number;
      amount?: number;
    }>(req);
    const res = auth.store.setTeacherSalary({ ...body, actorId: auth.userRecord.id });
    if ('error' in res) return jsonResponse({ error: res.error }, 400, cors);
    return jsonResponse(res, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/salaries/pay') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord, 'fees')
      ? null
      : jsonResponse({ error: 'Module not assigned.' }, 403, cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      teacherId?: string;
      monthKey?: string;
      amount?: number;
      paymentMode?: 'Cash' | 'Bank' | 'Online' | 'Cheque';
      recordAsExpense?: boolean;
    }>(req);
    const res = auth.store.payTeacherSalary({
      teacherId: String(body.teacherId || ''),
      monthKey: String(body.monthKey || getTodayDateKey().slice(0, 7)),
      amount: body.amount,
      paymentMode: body.paymentMode,
      recordAsExpense: body.recordAsExpense,
      actorId: auth.userRecord.id,
    });
    if ('error' in res) return jsonResponse({ error: res.error }, 400, cors);
    return jsonResponse({ ok: true, record: res.record }, 200, cors);
  }

  if (method === 'POST' && path === '/api/admin/salaries/pay-all') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord, 'fees')
      ? null
      : jsonResponse({ error: 'Module not assigned.' }, 403, cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      monthKey?: string;
      paymentMode?: 'Cash' | 'Bank' | 'Online' | 'Cheque';
      recordAsExpense?: boolean;
    }>(req);
    const res = auth.store.payAllDueSalaries({
      monthKey: String(body.monthKey || getTodayDateKey().slice(0, 7)),
      paymentMode: body.paymentMode,
      recordAsExpense: body.recordAsExpense,
      actorId: auth.userRecord.id,
    });
    return jsonResponse({ ok: true, ...res }, 200, cors);
  }

  const ackAnnMatch = /^\/api\/announcements\/([^/]+)\/ack$/.exec(path);
  if (method === 'POST' && ackAnnMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ ok: true }, 200, cors);
    const annId = decodeURIComponent(ackAnnMatch[1]);
    const updated = auth.store.acknowledgeAnnouncement(annId, auth.userRecord.id);
    if (!updated) {
      return jsonResponse({ error: 'Announcement not found.' }, 404, cors);
    }
    return jsonResponse({ ok: true, announcement: updated }, 200, cors);
  }

  const formSubmitMatch = /^\/api\/forms\/([^/]+)\/submit$/.exec(path);
  if (method === 'POST' && formSubmitMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    if (auth.userRecord.role !== 'student' && auth.userRecord.role !== 'teacher') {
      return jsonResponse({ error: 'Only students and teachers can submit forms.' }, 403, cors);
    }
    const annId = decodeURIComponent(formSubmitMatch[1]);
    const body = await readJsonBody<{
      answers?: Record<string, string>;
      files?: Record<string, CompressedFilePayload>;
    }>(req);
    const res = auth.store.submitDataForm(annId, auth.userRecord.id, body.answers || {}, body.files || {});
    if ('error' in res) return jsonResponse({ error: res.error }, 400, cors);
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'announcement',
      message: `${auth.userRecord.name} submitted a form response.`,
    });
    return jsonResponse({ ok: true, submission: res.submission }, 200, cors);
  }

  const formDelMatch = /^\/api\/admin\/forms\/submissions\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && formDelMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord, 'announcements')
      ? null
      : jsonResponse({ error: 'Module not assigned.' }, 403, cors);
    if (roleErr) return roleErr;
    const subId = decodeURIComponent(formDelMatch[1]);
    const ok = auth.store.deleteFormSubmission(subId);
    return jsonResponse({ ok }, ok ? 200 : 404, cors);
  }

  const delAnnMatch = /^\/api\/admin\/announcements\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && delAnnMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const annId = decodeURIComponent(delAnnMatch[1]);
    const removed = auth.store.deleteAnnouncement(annId);
    if (!removed) {
      return jsonResponse({ error: 'Announcement not found.' }, 404, cors);
    }
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'announcement:deleted',
      message: 'Announcement removed by Admin',
    });
    return jsonResponse({ ok: true }, 200, cors);
  }

  if (method === 'GET' && path === '/api/push/vapid-key') {
    const keys = await manager.getOrCreateVapidKeys();
    return jsonResponse({ publicKey: keys.publicKey }, 200, cors);
  }

  if (method === 'POST' && path === '/api/push/subscribe') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ ok: true }, 200, cors);
    const body = await readJsonBody<{
      deviceId?: string;
      subscription?: {
        endpoint?: string;
        keys?: { p256dh?: string; auth?: string };
      };
    }>(req);
    const endpoint = body.subscription?.endpoint;
    const p256dh = body.subscription?.keys?.p256dh;
    const authKey = body.subscription?.keys?.auth;
    if (
      !endpoint ||
      typeof endpoint !== 'string' ||
      !/^https:\/\//i.test(endpoint.trim()) ||
      !p256dh ||
      typeof p256dh !== 'string' ||
      !authKey ||
      typeof authKey !== 'string'
    ) {
      return jsonResponse({ error: 'Valid HTTPS push subscription is required.' }, 400, cors);
    }
    const cleanDev = typeof body.deviceId === 'string' && body.deviceId.trim()
      ? body.deviceId.trim()
      : auth.session.deviceId || 'web';
    for (const s of manager.getSchools()) {
      if (s.id !== auth.tenant.id) {
        manager.getSchoolStore(s.id)?.removePushSubscription({ endpoint, deviceId: cleanDev });
      }
    }
    auth.store.savePushSubscription({
      endpoint,
      keys: { p256dh, auth: authKey },
      userId: auth.userRecord.id,
      deviceId: cleanDev,
    });
    return jsonResponse({ ok: true, userId: auth.userRecord.id }, 200, cors);
  }

  if (method === 'POST' && path === '/api/push/unsubscribe') {
    const body = await readJsonBody<{ endpoint?: string; deviceId?: string }>(req);
    for (const s of manager.getSchools()) {
      const store = manager.getSchoolStore(s.id);
      store?.removePushSubscription({
        endpoint: typeof body.endpoint === 'string' ? body.endpoint : undefined,
        deviceId: typeof body.deviceId === 'string' ? body.deviceId : undefined,
      });
    }
    return jsonResponse({ ok: true }, 200, cors);
  }

  if (method === 'POST' && path === '/api/push/test') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') {
      return jsonResponse({ ok: true, sent: 0, failed: 0, total: 0, boundDevices: 0 }, 200, cors);
    }
    const body = await readJsonBody<{ deviceId?: string; clientLocalTime?: string }>(req);
    const testNotif = auth.store.createTestNotificationForUser(
      auth.userRecord,
      body.clientLocalTime
    );
    const pushAlert: PushAlertPayload = {
      title: testNotif.title,
      body: testNotif.message,
      tag: `markit-${auth.userRecord.id}-${testNotif.id}`,
      targetUserIds: [auth.userRecord.id],
    };
    ctx.broadcastWorkspaceSync(
      auth.tenant.id,
      { kind: 'push:test', message: 'Test notification sent' },
      pushAlert
    );
    const result = await deliverWebPushForAlert(manager, auth.store, pushAlert);
    const boundDevices = manager.countBoundDevicesForUser(
      auth.tenant.id,
      auth.userRecord.id
    );
    return jsonResponse(
      { ok: true, ...result, boundDevices, notificationId: testNotif.id },
      200,
      cors
    );
  }

  // ==================== HxAI INTELLIGENT ASSISTANT ROUTES ====================
  if (method === 'GET' && path === '/api/hxai/status') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    const access = manager.resolveHxAIAccess(auth.tenant?.id, auth.userRecord.role);
    return jsonResponse({ hxaiAccess: access }, 200, cors);
  }

  if (method === 'POST' && path === '/api/hxai/chat') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') {
      return jsonResponse({ error: 'HxAI chat operates inside individual school portals.' }, 400, cors);
    }
    const access = manager.resolveHxAIAccess(auth.tenant.id, auth.userRecord.role);
    if (!access.enabled) {
      return jsonResponse(
        {
          error: 'HxAI is coming soon. Your intelligent school assistant is under development.',
          locked: true,
          hxaiAccess: access,
        },
        403,
        cors
      );
    }
    const body = await readJsonBody<{
      message?: string;
      history?: Array<{ role: 'user' | 'assistant'; text: string }>;
      dateKey?: string;
    }>(req);
    const cleanMsg = String(body.message || '').trim();
    if (!cleanMsg) {
      return jsonResponse({ error: 'Please enter a message for HxAI.' }, 400, cors);
    }
    try {
      const reply = await runHxAIChat({
        store: auth.store,
        user: auth.userRecord,
        schoolName: auth.tenant.name,
        message: cleanMsg.slice(0, 2000),
        history: Array.isArray(body.history) ? body.history.slice(-8) : [],
        dateKey: body.dateKey || auth.session.dateKey,
        engineMode: access.engineMode || 'auto',
        allowAdminUrlAnalysis: access.allowAdminUrlAnalysis !== false,
      });
      auth.store.addAudit({
        category: 'roster',
        badgeLabel: 'HxAI',
        title: `HxAI Query (${auth.userRecord.role})`,
        target: auth.tenant.name,
        actor: `${auth.userRecord.name} (${auth.userRecord.id})`,
        changeSummary: cleanMsg.slice(0, 140),
        reason: reply.pendingAction
          ? `Proposed action: ${reply.pendingAction.title}`
          : reply.isRefusal
          ? 'Out-of-scope inquiry declined'
          : 'Completed natural language query',
      });
      if (auth.userRecord.role === 'teacher') {
        auth.store.addHxAITeacherUsageLog({
          teacherId: auth.userRecord.id,
          teacherName: auth.userRecord.name,
          toolType: reply.documentExport ? 'document_export' : 'teacher_chat',
          purposeLabel: reply.documentExport
            ? 'Document / Sheet Preparation'
            : 'Class & Assignment Q&A',
          summary: cleanMsg.slice(0, 180),
        });
      }
      return jsonResponse({ ok: true, message: reply, hxaiAccess: access }, 200, cors);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'HxAI request failed.';
      return jsonResponse({ error: msg }, 500, cors);
    }
  }

  if (method === 'POST' && path === '/api/hxai/confirm') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;
    const access = manager.resolveHxAIAccess(auth.tenant.id, auth.userRecord.role);
    if (!access.enabled) {
      return jsonResponse(
        { error: 'HxAI is coming soon. Your intelligent school assistant is under development.', locked: true },
        403,
        cors
      );
    }
    const body = await readJsonBody<{
      actionType?: HxAIPendingAction['actionType'];
      payload?: Record<string, unknown>;
      cancelled?: boolean;
      title?: string;
    }>(req);

    if (body.cancelled) {
      auth.store.addAudit({
        category: 'roster',
        badgeLabel: 'HxAI',
        title: 'HxAI Proposed Action Cancelled',
        target: body.title || 'Pending operation',
        actor: `${auth.userRecord.name} (${auth.userRecord.id})`,
        changeSummary: 'Admin cancelled proposed HxAI operation before execution',
        reason: 'Cancelled by Admin',
      });
      return jsonResponse({ ok: true, cancelled: true, summary: 'Operation cancelled.' }, 200, cors);
    }

    if (!body.actionType) {
      return jsonResponse({ error: 'actionType is required.' }, 400, cors);
    }
    try {
      const result = executeConfirmedHxAIAction({
        store: auth.store,
        admin: auth.userRecord,
        actionType: body.actionType,
        payload: body.payload && typeof body.payload === 'object' ? body.payload : {},
        defaultDateKey: auth.session.dateKey || getTodayDateKey(),
      });
      auth.store.addAudit({
        category: 'roster',
        badgeLabel: 'HxAI',
        title: `HxAI Action Executed: ${body.actionType}`,
        target: auth.tenant.name,
        actor: `${auth.userRecord.name} (${auth.userRecord.id})`,
        changeSummary: result.summary,
        reason: 'Confirmed by Admin in HxAI',
      });
      broadcastForSchool(auth.tenant.id, auth.store, {
        kind: 'hxai:action',
        message: result.summary,
      });
      return jsonResponse(
        {
          ok: true,
          summary: result.summary,
          workspace: {
            ...auth.store.getWorkspaceForUser(auth.userRecord, auth.session.dateKey, undefined, {
              includeYearAnalytics: false,
            }),
            hxaiAccess: access,
          },
        },
        200,
        cors
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not execute confirmed HxAI action.';
      return jsonResponse({ error: msg }, 400, cors);
    }
  }

  if (method === 'POST' && path === '/api/hxai/teacher/analyze') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher'], cors);
    if (roleErr) return roleErr;
    const access = manager.resolveHxAIAccess(auth.tenant.id, auth.userRecord.role);
    if (!access.enabled) {
      return jsonResponse(
        { error: 'HxAI is coming soon. Your intelligent school assistant is under development.', locked: true },
        403,
        cors
      );
    }
    const body = await readJsonBody<{
      mode?: 'assignment_check' | 'plagiarism_check' | 'ai_detection';
      materialId?: string;
      studentId?: string;
      customText?: string;
      ocrText?: string;
      imageBase64?: string;
      mimeType?: string;
    }>(req);
    const mode =
      body.mode === 'plagiarism_check' || body.mode === 'ai_detection'
        ? body.mode
        : 'assignment_check';

    try {
      const analysis = await runTeacherAssignmentAnalysis({
        store: auth.store,
        teacher: auth.userRecord,
        mode,
        materialId: typeof body.materialId === 'string' ? body.materialId.trim() : undefined,
        studentId: typeof body.studentId === 'string' ? body.studentId.trim() : undefined,
        customText: typeof body.customText === 'string' ? body.customText : undefined,
        ocrText: typeof body.ocrText === 'string' ? body.ocrText : undefined,
        imageBase64: typeof body.imageBase64 === 'string' ? body.imageBase64 : undefined,
        mimeType: typeof body.mimeType === 'string' ? body.mimeType : undefined,
        engineMode: access.engineMode || 'auto',
      });
      auth.store.addAudit({
        category: 'roster',
        badgeLabel: 'HxAI',
        title: `Teacher HxAI Review (${mode})`,
        target: analysis.assignmentTitle,
        actor: `${auth.userRecord.name} (${auth.userRecord.id})`,
        changeSummary: `${analysis.scoreLabel}: ${analysis.scoreValue}/100`,
        reason: analysis.studentId ? `Submission by ${analysis.studentId}` : 'Custom text review',
      });
      auth.store.addHxAITeacherUsageLog({
        teacherId: auth.userRecord.id,
        teacherName: auth.userRecord.name,
        toolType: mode,
        purposeLabel:
          mode === 'assignment_check'
            ? 'Assignment Check'
            : mode === 'plagiarism_check'
            ? 'Plagiarism Similarity Check'
            : 'AI Content Detection',
        summary: `${analysis.assignmentTitle}${analysis.studentName ? ` · ${analysis.studentName}` : ''} (${analysis.scoreValue}/100)`,
      });
      return jsonResponse({ ok: true, analysis }, 200, cors);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Teacher assignment analysis failed.';
      return jsonResponse({ error: msg }, 400, cors);
    }
  }

  if (method === 'POST' && path === '/api/hxai/teacher/quiz') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher'], cors);
    if (roleErr) return roleErr;
    const access = manager.resolveHxAIAccess(auth.tenant.id, auth.userRecord.role);
    if (!access.enabled) {
      return jsonResponse(
        { error: 'HxAI is coming soon. Your intelligent school assistant is under development.', locked: true },
        403,
        cors
      );
    }
    const body = await readJsonBody<{
      subjectId?: string;
      materialIds?: string[];
      referenceText?: string;
      instruction?: string;
    }>(req);

    try {
      const quiz = await runTeacherQuizBuilder({
        store: auth.store,
        teacher: auth.userRecord,
        referenceText:typeof body.referenceText==='string'?body.referenceText.slice(0,30000):undefined,
        subjectId: typeof body.subjectId === 'string' ? body.subjectId.trim() : undefined,
        materialIds: Array.isArray(body.materialIds)
          ? body.materialIds.filter((x): x is string => typeof x === 'string')
          : undefined,
        instruction: String(body.instruction || '').trim(),
        engineMode: access.engineMode || 'auto',
      });
      auth.store.addHxAITeacherUsageLog({
        teacherId: auth.userRecord.id,
        teacherName: auth.userRecord.name,
        toolType: 'quiz_builder',
        purposeLabel: 'Quiz & Outline Builder',
        className: quiz.className,
        subjectName: quiz.subjectName,
        summary: `${quiz.title} (${quiz.questions.length} Qs · ${quiz.totalMarks} marks) — ${(body.instruction || '').slice(0, 90)}`,
      });
      auth.store.addAudit({
        category: 'roster',
        badgeLabel: 'HxAI',
        title: `Teacher HxAI Quiz Generated`,
        target: `${quiz.className} · ${quiz.subjectName}`,
        actor: `${auth.userRecord.name} (${auth.userRecord.id})`,
        changeSummary: `${quiz.title} (${quiz.questions.length} questions, ${quiz.totalMarks} marks)`,
        reason: 'Teacher Quiz & Course Outline Builder',
      });
      return jsonResponse({ ok: true, quiz }, 200, cors);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Quiz generation failed.';
      return jsonResponse({ error: msg }, 400, cors);
    }
  }

  if (method === 'POST' && path === '/api/hxai/teacher/export-log') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['teacher'], cors);
    if (roleErr) return roleErr;
    const body = await readJsonBody<{
      format?: 'pdf' | 'doc' | 'xlsx' | 'png';
      title?: string;
      className?: string;
      subjectName?: string;
    }>(req);
    const fmt =
      body.format === 'pdf' || body.format === 'doc' || body.format === 'png'
        ? body.format
        : 'xlsx';
    auth.store.addHxAITeacherUsageLog({
      teacherId: auth.userRecord.id,
      teacherName: auth.userRecord.name,
      toolType: 'document_export',
      purposeLabel: `Exported ${fmt.toUpperCase()} Document`,
      className: typeof body.className === 'string' ? body.className : undefined,
      subjectName: typeof body.subjectName === 'string' ? body.subjectName : undefined,
      summary: String(body.title || 'HxAI Teacher Document').slice(0, 180),
      exportFormat: fmt,
    });
    return jsonResponse({ ok: true }, 200, cors);
  }

  // ==================== EXAM SCHEDULER, SEATING, PAPERS & HANDWRITTEN MARKS OCR ====================
  if (method === 'POST' && path === '/api/exams/rooms/bulk') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin', 'coordinator', 'vice_principal'], cors);
    if (roleErr) return roleErr;

    const body = await readJsonBody<{
      prefix?: string;
      count?: number;
      useClassRooms?: boolean;
      rowsCount?: number;
      seatsPerRow?: number;
      isHall?: boolean;
    }>(req);

    const created = auth.store.bulkCreateExamRooms({
      prefix: typeof body.prefix === 'string' ? body.prefix : 'Room',
      count: Number(body.count) || 5,
      useClassRooms: Boolean(body.useClassRooms),
      rowsCount: Number(body.rowsCount) || 4,
      seatsPerRow: Number(body.seatsPerRow) || 6,
      isHall: Boolean(body.isHall),
    });
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'exams:rooms',
      message: `${created.length} exam room(s) created in bulk.`,
    });
    return jsonResponse({ ok: true, createdCount: created.length, examRooms: auth.store.getExamRooms() }, 200, cors);
  }

  if (method === 'POST' && path === '/api/exams/rooms') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin', 'coordinator', 'vice_principal'], cors);
    if (roleErr) return roleErr;

    const body = await readJsonBody<{
      id?: string;
      roomNumber?: string;
      name?: string;
      isHall?: boolean;
      rowsCount?: number;
      seatsPerRow?: number;
      active?: boolean;
    }>(req);

    const roomNumber = String(body.roomNumber || '').trim();
    if (!roomNumber) return jsonResponse({ error: 'Room number is required.' }, 400, cors);

    const room = auth.store.upsertExamRoom({
      id: typeof body.id === 'string' ? body.id : undefined,
      roomNumber,
      name: typeof body.name === 'string' ? body.name : undefined,
      isHall: Boolean(body.isHall),
      rowsCount: Number(body.rowsCount) || 4,
      seatsPerRow: Number(body.seatsPerRow) || 6,
      active: body.active !== false,
    });
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'exams:rooms',
      message: `Exam room ${room.roomNumber} (${room.rowsCount}x${room.seatsPerRow}) updated.`,
    });
    return jsonResponse({ ok: true, room, examRooms: auth.store.getExamRooms() }, 200, cors);
  }

  const delRoomMatch = path.match(/^\/api\/exams\/rooms\/([^/]+)$/);
  if (method === 'DELETE' && delRoomMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin', 'coordinator', 'vice_principal'], cors);
    if (roleErr) return roleErr;

    const roomId = decodeURIComponent(delRoomMatch[1]);
    const ok = auth.store.deleteExamRoom(roomId);
    if (!ok) return jsonResponse({ error: 'Exam room not found.' }, 404, cors);
    return jsonResponse({ ok: true, examRooms: auth.store.getExamRooms() }, 200, cors);
  }

  if (method === 'POST' && path === '/api/exams/schedule/generate') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin', 'coordinator', 'vice_principal'], cors);
    if (roleErr) return roleErr;

    const body = await readJsonBody<{
      title?: string;
      termLabel?: string;
      startDate?: string;
      endDate?: string;
      startTime?: string;
      endTime?: string;
      mode?: ExamCycleMode;
      selectedClasses?: string[];
      defaultMaxMarks?: number;
      useAiNotes?: boolean;
      autoPublish?: boolean;
    }>(req);

    const startDate = String(body.startDate || getTodayDateKey()).trim();
    const mode: ExamCycleMode =
      body.mode === 'datesheet_only' || body.mode === 'manual' ? body.mode : 'auto_with_seating';

    try {
      const generated = await generateExamScheduleWithAI({
        store: auth.store,
        title: String(body.title || 'Mid-Term Examinations').trim(),
        termLabel: body.termLabel,
        startDate,
        endDate: body.endDate,
        startTime: String(body.startTime || '09:00'),
        endTime: String(body.endTime || '12:00'),
        mode,
        rooms: auth.store.getExamRooms(),
        selectedClasses: Array.isArray(body.selectedClasses) ? body.selectedClasses : undefined,
        defaultMaxMarks: Number(body.defaultMaxMarks) || 100,
        useAiNotes: body.useAiNotes !== false,
      });
      if (body.autoPublish) {
        generated.cycle.status = 'published';
      }
      const saved = auth.store.upsertExamCycle(generated.cycle, auth.userRecord.id);
      broadcastForSchool(auth.tenant.id, auth.store, {
        kind: 'exams:generated',
        message: `Generated exam schedule "${saved.title}".`,
      });
      return jsonResponse(
        {
          ok: true,
          cycle: saved,
          capacitySummary: generated.capacitySummary,
          examCycles: auth.store.getExamCycles(),
        },
        200,
        cors
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate exam schedule.';
      return jsonResponse({ error: msg }, 400, cors);
    }
  }

  if (method === 'POST' && path === '/api/exams/cycles') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin', 'coordinator', 'vice_principal'], cors);
    if (roleErr) return roleErr;

    const body = await readJsonBody<{ cycle?: ExamCycle }>(req);
    if (!body.cycle || !body.cycle.title) {
      return jsonResponse({ error: 'Valid exam cycle payload is required.' }, 400, cors);
    }
    const saved = auth.store.upsertExamCycle(body.cycle, auth.userRecord.id);
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'exams:updated',
      message: `Exam cycle "${saved.title}" (${saved.status}) saved.`,
    });
    return jsonResponse({ ok: true, cycle: saved, examCycles: auth.store.getExamCycles() }, 200, cors);
  }

  const delCycleMatch = path.match(/^\/api\/exams\/cycles\/([^/]+)$/);
  if (method === 'DELETE' && delCycleMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;

    const cycleId = decodeURIComponent(delCycleMatch[1]);
    const ok = auth.store.deleteExamCycle(cycleId);
    if (!ok) return jsonResponse({ error: 'Exam cycle not found.' }, 404, cors);
    return jsonResponse({ ok: true, examCycles: auth.store.getExamCycles() }, 200, cors);
  }

  if(method==='POST'&&path==='/api/teacher/outline'){
    const auth=authenticateRequest(req,manager,cors);
    if(auth instanceof Response)return auth;
    if(auth.kind!=='school'||auth.userRecord.role!=='teacher')return jsonResponse({error:'Teacher required'},403,cors);
    const {id,outline}=await readJsonBody<{id:string,outline:string}>(req);
    if(!auth.store.changeOutline(id,String(outline||''),auth.userRecord.id))return jsonResponse({error:'Check assignment and outline length.'},400,cors);
    broadcastForSchool(auth.tenant.id,auth.store);return jsonResponse({ok:true},200,cors)
  }
  if(method==='DELETE'&&path.startsWith('/api/exams/papers/')){
    const auth=authenticateRequest(req,manager,cors);
    if(auth instanceof Response)return auth;
    if(auth.kind!=='school'||!auth.store.removePaper(decodeURIComponent(path.split('/').pop()||''),auth.userRecord))
      return jsonResponse({error:'You can only delete your own papers.'},403,cors);
    broadcastForSchool(auth.tenant.id,auth.store);
    return jsonResponse({ok:true},200,cors);
  }

  if (method === 'POST' && path === '/api/exams/papers/visibility') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin'], cors);
    if (roleErr) return roleErr;

    const body = await readJsonBody<{ paperId?: string; visibility?: string[] }>(req);
    const paperId = String(body.paperId || '').trim();
    if (!paperId || !Array.isArray(body.visibility)) {
      return jsonResponse({ error: 'paperId and visibility array required.' }, 400, cors);
    }
    const existingPaper = auth.store.getExamPapers().find((p) => p.id === paperId);
    if (!existingPaper) return jsonResponse({ error: 'Paper not found.' }, 404, cors);
    const cleanVis = body.visibility.filter((v): v is string => typeof v === 'string');
    auth.store.addAudit({
      category: 'edit',
      badgeLabel: 'Principal',
      title: 'Exam Paper Visibility Updated',
      target: `${existingPaper.title} (${existingPaper.className} · ${existingPaper.subjectName})`,
      actor: `${auth.userRecord.name} (${auth.userRecord.id})`,
      actorRole: auth.userRecord.role,
      changeSummary: cleanVis.includes('students') ? 'Visible to Students' : 'Hidden from Students',
      reason: 'Principal paper verification',
    });
    const updated = auth.store.setExamPaperVisibility(paperId, cleanVis);
    if (!updated) return jsonResponse({ error: 'Paper not found.' }, 404, cors);
    broadcastForSchool(auth.tenant.id, auth.store);
    return jsonResponse({ ok: true, paper: updated }, 200, cors);
  }

  if (method === 'POST' && path === '/api/exams/papers') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin', 'teacher'], cors);
    if (roleErr) return roleErr;

    const body = await readJsonBody<{
      id?: string;
      examId?: string;
      examTitle?: string;
      className?: string;
      subjectName?: string;
      title?: string;
      durationMinutes?: number;
      maxMarks?: number;
      instructions?: string;
      sections?: ExamPaperSection[];
      driveUrl?: string;
    }>(req);

    const title = String(body.title || '').trim();
    const className = String(body.className || '').trim();
    const subjectName = String(body.subjectName || '').trim();
    if (!title || !className || !subjectName) {
      return jsonResponse({ error: 'Paper title, class, and subject are required.' }, 400, cors);
    }

    if(body.id&&!auth.store.getExamPapers().some(p=>p.id===body.id&&p.teacherId===auth.userRecord.id))
      return jsonResponse({error:'You can only edit your own papers.'},403,cors);
    const requested=(body as {visibility?:unknown}).visibility;
    const permitted=new Set(['admin','students',...auth.store.getUsers().filter(u=>u.role==='teacher').map(u=>'teacher:'+u.id)]);
    const visibility=Array.isArray(requested)?requested.filter(v=>typeof v==='string'&&permitted.has(v)):[];
    if(visibility.includes('students')&&auth.userRecord.role==='teacher'&&!auth.store.getSubjectClasses().some(sc=>sc.teacherId===auth.userRecord.id&&sc.className===className&&sc.subjectName.toLowerCase()===subjectName.toLowerCase()))return jsonResponse({error:'You can publish only to your assigned class and subject.'},403,cors);
    const paper = auth.store.upsertExamPaper({
      visibility,
      id: typeof body.id === 'string' ? body.id : undefined,
      examId: String(body.examId || 'custom'),
      examTitle: body.examTitle,
      className,
      subjectName,
      teacherId: auth.userRecord.id,
      teacherName: auth.userRecord.name,
      title,
      durationMinutes: Math.max(15, Number(body.durationMinutes) || 120),
      maxMarks: Math.max(1, Number(body.maxMarks) || 100),
      instructions: String(body.instructions || 'Attempt all questions neatly.').trim(),
      sections: Array.isArray(body.sections) ? body.sections.slice(0, 20) : [],
      driveUrl: typeof body.driveUrl === 'string' ? body.driveUrl.trim() : undefined,
    });
    const visText = visibility.includes('students') ? 'Visible to Students' : 'Hidden from Students (Principal Review)';
    if (auth.userRecord.role === 'teacher') {
      const notifMsg = `${auth.userRecord.name} submitted "${title}" for ${className} · ${subjectName} (${paper.maxMarks} marks). Status: ${visText}.`;
      auth.store.addAudit({
        category: 'edit',
        badgeLabel: 'Teacher',
        title: 'Exam Paper Submitted',
        target: `${title} (${className} · ${subjectName})`,
        actor: `${auth.userRecord.name} (${auth.userRecord.id})`,
        actorRole: auth.userRecord.role,
        changeSummary: visText,
        reason: 'Paper submitted for Principal verification',
      });
      auth.store.pushDirectNotification({
        id: `NTF-PAPER-${paper.id}-${Date.now()}`,
        targetUserId: 'admin',
        type: 'exam',
        senderRole: 'teacher',
        senderLabel: 'Teacher',
        senderId: auth.userRecord.id,
        title: `Exam Paper Submitted · ${subjectName} (${className})`,
        message: notifMsg,
        createdAt: new Date().toISOString(),
        read: false,
      });
      broadcastForSchool(
        auth.tenant.id,
        auth.store,
        {
          kind: 'exams:paper_submitted',
          message: notifMsg,
        },
        {
          title: `Exam Paper Submitted · ${subjectName} (${className})`,
          body: notifMsg,
          targetRole: 'admin',
          tag: `paper-${paper.id}`,
        }
      );
    } else {
      broadcastForSchool(auth.tenant.id, auth.store);
    }
    return jsonResponse({ok:true,paper},200,cors);
  }

  if (method === 'GET' && path === '/api/exams/lookup-student') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin', 'teacher'], cors);
    if (roleErr) return roleErr;
    const q = (url.searchParams.get('q') || '').trim();
    const className = (url.searchParams.get('className') || '').trim();
    if (!q) return jsonResponse({ found: false }, 200, cors);
    const resolved =
      auth.store.resolveStudentByLoginOrName(q, className || undefined) ||
      auth.store.resolveStudentByLoginOrName(q, undefined);
    if (!resolved) return jsonResponse({ found: false }, 200, cors);
    return jsonResponse(
      {
        found: true,
        student: {
          id: resolved.id,
          name: resolved.name,
          className: resolved.className,
          sectionCode: resolved.sectionCode,
          nickname: resolved.nickname,
        },
      },
      200,
      cors
    );
  }

  if (method === 'POST' && path === '/api/exams/ocr-marks') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin', 'teacher'], cors);
    if (roleErr) return roleErr;

    const body = await readJsonBody<{
      imageBase64?: string;
      mimeType?: string;
      rawText?: string;
      className?: string;
      subjectName?: string;
      maxMarks?: number;
    }>(req);

    const className = String(body.className || '').trim();
    const subjectName = String(body.subjectName || '').trim();
    if (!className || !subjectName) {
      return jsonResponse({ error: 'Select Class and Subject before scanning marks.' }, 400, cors);
    }

    if (auth.userRecord.role === 'teacher' && !auth.store.teacherHasClassAccess(auth.userRecord.id, className)) {
      return jsonResponse({ error: 'Choose one of your assigned classes.' }, 403, cors);
    }
    const allActiveStudents = auth.store
      .getUsers()
      .filter((u) => u.role === 'student' && u.isActive !== false);
    const rosterStudents = allActiveStudents
      .filter((u) => u.className.toLowerCase() === className.toLowerCase())
      .map((u) => ({ id: u.id, name: u.name, nickname: u.nickname, rollLabel: u.id, className: u.className }));
    const schoolRoster = allActiveStudents.map((u) => ({
      id: u.id,
      name: u.name,
      nickname: u.nickname,
      rollLabel: u.id,
      className: u.className,
    }));
    const schoolPrefix = deriveSchoolPrefix(auth.tenant.name, auth.tenant.code);

    try {
      const result = await extractMarksFromSheetImageOrText({
        imageBase64: typeof body.imageBase64 === 'string' ? body.imageBase64 : undefined,
        mimeType: typeof body.mimeType === 'string' ? body.mimeType : undefined,
        rawText: typeof body.rawText === 'string' ? body.rawText : undefined,
        className,
        subjectName,
        maxMarks: Number(body.maxMarks) || 100,
        rosterStudents,
        allSchoolStudents: schoolRoster,
        schoolPrefix,
      });
      return jsonResponse({ ok: true, ...result }, 200, cors);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Marks OCR failed.';
      return jsonResponse({ error: msg }, 400, cors);
    }
  }

  if (method === 'POST' && path === '/api/exams/results/submit') {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = requireRole(auth.userRecord, ['admin', 'teacher'], cors);
    if (roleErr) return roleErr;

    const body = await readJsonBody<{
      examId?: string;
      examTitle?: string;
      className?: string;
      subjectName?: string;
      maxMarks?: number;
      rows?: ExamMarkRow[];
      ocrSourceImageUrl?: string;
    }>(req);

    const className = String(body.className || '').trim();
    const subjectName = String(body.subjectName || '').trim();
    if (!className || !subjectName || !Array.isArray(body.rows) || body.rows.length === 0) {
      return jsonResponse({ error: 'Class, subject, and at least 1 student mark row are required.' }, 400, cors);
    }

    if (
      body.rows.length > 300 ||
      !Number.isFinite(body.maxMarks) ||
      Number(body.maxMarks) < 1 ||
      body.rows.some(
        (row) =>
          !row ||
          !Number.isFinite(row.obtainedMarks) ||
          row.obtainedMarks < 0 ||
          row.obtainedMarks > Number(body.maxMarks) ||
          (!String(row.studentName || '').trim() && !String(row.studentId || '').trim())
      )
    ) {
      return jsonResponse({ error: 'Check student IDs/names and marks (0 to Max Marks, up to 300 rows).' }, 400, cors);
    }
    const maxMarks = Math.max(1, Number(body.maxMarks) || 100);
    if (auth.userRecord.role === 'teacher' && !auth.store.teacherHasClassAccess(auth.userRecord.id, className)) {
      return jsonResponse({ error: 'Choose an assigned class.' }, 403, cors);
    }
    const submittedIds = new Set<string>();
    const normalizedRows: ExamMarkRow[] = [];
    for (const r of body.rows) {
      const idOrName = String(r.studentId || '').trim();
      const matched =
        (idOrName && !/^ROW-/i.test(idOrName)
          ? auth.store.resolveStudentByLoginOrName(idOrName, className)
          : null) ||
        (r.studentName ? auth.store.resolveStudentByLoginOrName(String(r.studentName), className) : null);
      if (!matched) {
        return jsonResponse(
          {
            error: `Student "${idOrName || r.studentName}" was not found in ${className}. Please verify their Login ID (e.g. OS001).`,
          },
          400,
          cors
        );
      }
      const key = matched.id.toLowerCase();
      if (submittedIds.has(key)) {
        return jsonResponse({ error: `Duplicate student "${matched.name} (${matched.id})" in marks list.` }, 400, cors);
      }
      submittedIds.add(key);
      const obtained = Math.max(0, Math.min(maxMarks, Number(r.obtainedMarks) || 0));
      normalizedRows.push({
        studentId: matched.id,
        studentName: matched.name,
        rollLabel: r.rollLabel ? String(r.rollLabel).trim() : matched.id,
        className: matched.className || className,
        obtainedMarks: obtained,
        maxMarks,
        grade: computeExamGrade(obtained, maxMarks),
        remarks: r.remarks ? String(r.remarks).trim() : undefined,
        ocrConfidence: typeof r.ocrConfidence === 'number' ? r.ocrConfidence : undefined,
      });
    }

    const submission = auth.store.submitExamResult({
      examId: String(body.examId || 'custom'),
      examTitle: String(body.examTitle || 'Term Exam').trim(),
      className,
      subjectName,
      teacherId: auth.userRecord.id,
      teacherName: auth.userRecord.name,
      maxMarks,
      rows: normalizedRows,

    });
    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'exams:result_submitted',
      message: 'Results submitted for review.',
    },{title:'Exam results',body:'A marks list needs review.',...auth.store.recipients('results')});
    return jsonResponse({ ok: true, submission }, 200, cors);
  }

  const approveResultMatch = path.match(/^\/api\/exams\/results\/([^/]+)\/approve$/);
  if (method === 'POST' && approveResultMatch) {
    const auth = authenticateRequest(req, manager, cors);
    if (auth instanceof Response) return auth;
    if (auth.kind !== 'school') return jsonResponse({ error: 'Forbidden' }, 403, cors);
    const roleErr = auth.store.can(auth.userRecord,'results') ? null : jsonResponse({error:'Module not assigned.'},403,cors);
    if (roleErr) return roleErr;

    const submissionId = decodeURIComponent(approveResultMatch[1]);
    const body = await readJsonBody<{
      action?: 'approve' | 'reject';
      rejectionReason?: string;
      updatedRows?: ExamMarkRow[];
    }>(req);

    const action = body.action === 'reject' ? 'reject' : 'approve';
    const updated = auth.store.approveOrRejectExamResult({
      submissionId,
      action,
      actorId: auth.userRecord.id,
      rejectionReason: body.rejectionReason,
      updatedRows: Array.isArray(body.updatedRows) ? body.updatedRows : undefined,
    });
    if (!updated) return jsonResponse({ error: 'Result submission not found.' }, 404, cors);

    broadcastForSchool(auth.tenant.id, auth.store, {
      kind: 'exams:result_resolved',
      message: `Exam results for ${updated.className} ${updated.subjectName} ${action === 'approve' ? 'approved & published' : 'returned'}.`,
    });
    return jsonResponse({ ok: true, submission: updated }, 200, cors);
  }

  return null;
}

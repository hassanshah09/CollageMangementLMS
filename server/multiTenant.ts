import crypto from 'node:crypto';
import {
  type AdNetworkMixMode,
  type AdsterraConfig,
  ALL_SCHOOL_MODULE_KEYS,
  calculateSaasSubscriptionQuote,
  type CloudDbProvider,
  type CustomerPaymentMethod,
  type CustomerSubscriptionRequest,
  DEFAULT_SAAS_LANDING_CONFIG,
  DEFAULT_SAAS_PRICING_FORMULA,
  DEMO_ADSTERRA_UNITS,
  type PublicAdsterraConfig,
  type DemoAccessRequest,
  type DispatchEmailLog,
  type DispatchWhatsAppLog,
  getTodayDateKey,
  type HxAIConfig,
  type HxAIEngineMode,
  type HxAIResolvedAccess,
  type HxAISchoolOverride,
  isCoordinationStaffRole,
  mapSelectedModulesToKeys,
  type ModuleLaunchAnnouncement,
  PLATFORM_LAUNCH_DATE,
  type PlatformQuotaOverview,
  type PublicLandingConfig,
  type SaasDiscountVoucher,
  type SaasLandingConfig,
  type SaasPricingFormula,
  SCHOOL_MODULE_CATALOG,
  type SchoolCloudDbConfig,
  type SchoolFirebaseConfig,
  type SchoolModuleKey,
  type SchoolPlanType,
  type SchoolStorageStats,
  type SchoolTenant,
  type StudentFeeLockNotice,
  type SuperAdminOverviewPayload,
  type UserNotification,
  type UserProfile,
  type UserRole,
} from '../src/types/markit.ts';
import {
  buildAdminAccessEmailHtml,
  buildAdminOtpEmailHtml,
  buildCustomerPaymentStatusEmailHtml,
  buildDemoApprovalOtpEmailHtml,
  buildManualDispatchEmailHtml,
  buildSchoolSettingsUpdatedEmailHtml,
  getBrevoStatus,
  normalizeWhatsAppPhone,
  saveRootBrevoConfig,
  sendEmailViaProvider,
  sendWhatsAppViaBrevo,
  setRuntimeBrevoConfig,
} from './emailService.ts';
import {
  hashPassword,
  MarkItStore,
  type PersistedSession,
  type StoredUserRecord,
  type StorePersistence,
  verifyPassword,
} from './store.ts';
import { generateVapidKeys, type VapidKeyPair } from './webPush.ts';

export const SUPERADMIN_SCHOOL_ID = '__superadmin__';
const REGISTRY_KV_KEY = 'mt_registry';
const SESSIONS_KV_KEY = 'mt_sessions';
const DEFAULT_PRIMARY_SCHOOL_ID = 'school-main';

interface SuperAdminRecord {
  id: string;
  name: string;
  passwordHash: string;
  rechargePhone?: string;
  rechargeMessage?: string;
  contactEmail?: string;
  monthlyPrice?: number;
  yearlyPrice?: number;
}

interface PendingAdminOtp {
  otpHash: string;
  expiresAtMs: number;
  email: string;
}

interface DemoAccessLead {
  email: string;
  schoolName?: string;
  accessedAt: string;
}

interface StoredDemoAccessRequest extends DemoAccessRequest {
  passwordHash?: string;
  otpHash?: string;
  otpExpiresAtMs?: number;
}

interface TenantRegistryState {
  version: number;
  superAdmin: SuperAdminRecord;
  schools: SchoolTenant[];
  emailLogs?: DispatchEmailLog[];
  whatsappLogs?: DispatchWhatsAppLog[];
  adminOtps?: Record<string, PendingAdminOtp>;
  otpBypassEnabled?: boolean;
  loginLockoutConfig?: {
    enabled: boolean;
    maxAttempts: number;
    lockHours: number;
  };
  loginDeviceLocks?: Record<
    string,
    {
      deviceKey: string;
      attempts: number;
      lastAttemptAtMs: number;
      lastUserId?: string;
      lockedUntilMs?: number;
      ipHint?: string;
    }
  >;
  vapidKeys?: VapidKeyPair;
  purgedLegacyAdmin?: boolean;
  superAdminCustomized?: boolean;
  hxaiConfig?: HxAIConfig;
  saasConfig?: SaasLandingConfig;
  pricingFormula?: SaasPricingFormula;
  demoLeads?: DemoAccessLead[];
  demoRequests?: StoredDemoAccessRequest[];
  customerRequests?: CustomerSubscriptionRequest[];
  vouchers?: SaasDiscountVoucher[];
  activeModuleLaunch?: ModuleLaunchAnnouncement | null;
  brevoConfig?: {
    apiKey?: string;
    senderEmail?: string;
    senderName?: string;
    whatsappSenderNumber?: string;
    whatsappTemplateId?: string;
  };
  adsterraConfig?: AdsterraConfig;
}

const ADULT_AD_BLOCK_REGEX =
  /\b(porn|xxx|nsfw|adult|sex|sexy|nude|nudes|naked|hentai|escort|erotic|fetish|milf|camgirl|stripchat|onlyfans|chaturbate|xvideos|xnxx|pornhub|redtube|youporn|brazzers|bangbros|casino|betting|gambling|slots|poker|sportsbook|dating|hookup|18\+|18plus|mature-only|game|games|gaming|gamer|esports|ludo|pubg|freefire|minecraft|roblox|steam|epicgames|modapk|apk-mod|rummy|teenpatti|aviator|1xbet|betway|melbet)\b/i;

function isPrivateOrLocalHostname(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h || h === 'localhost' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h) || /^0\./.test(h)) return true;
  const m172 = h.match(/^172\.(\d{1,3})\./);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
  return false;
}

function validateAdsterraUrl(
  raw: string,
  label: string,
  blockAdultAds: boolean
): { ok: true; url: string } | { error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, url: '' };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { error: `${label} must be a valid https:// URL.` };
  }
  if (parsed.protocol !== 'https:') {
    return { error: `${label} must start with https:// for security.` };
  }
  if (isPrivateOrLocalHostname(parsed.hostname)) {
    return { error: `${label} cannot point to a private or local address.` };
  }
  if (blockAdultAds && ADULT_AD_BLOCK_REGEX.test(trimmed)) {
    return {
      error: `${label} was blocked by the Educational Safety Filter (18+/Adult/Gambling/Gaming). Use a family-safe Mainstream Adsterra link.`,
    };
  }
  return { ok: true, url: parsed.toString() };
}

function validateAdMobAppId(raw: string): { ok: true; value: string } | { error: string } {
  const clean = raw.trim();
  if (!clean) return { ok: true, value: '' };
  const parts = clean
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return { ok: true, value: '' };
  for (const part of parts) {
    if (!/^ca-app-pub-\d{10,20}~\d{6,16}$/.test(part)) {
      return {
        error:
          'AdMob App ID(s) must look like ca-app-pub-1234567890123456~1234567890 (separated by commas if multiple).',
      };
    }
  }
  return { ok: true, value: parts.join(', ') };
}

function validateAdMobUnitId(raw: string, label: string): { ok: true; value: string } | { error: string } {
  const clean = raw.trim();
  if (!clean) return { ok: true, value: '' };
  const parts = clean
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return { ok: true, value: '' };
  for (const part of parts) {
    if (!/^ca-app-pub-\d{10,20}\/\d{6,16}$/.test(part)) {
      return {
        error: `${label} entries must look like ca-app-pub-1234567890123456/1234567890 (separated by commas for backup waterfall).`,
      };
    }
  }
  return { ok: true, value: parts.join(', ') };
}

function validateAdSensePublisherId(raw: string): { ok: true; value: string } | { error: string } {
  const clean = raw.trim();
  if (!clean) return { ok: true, value: '' };
  if (!/^ca-pub-\d{10,20}$/.test(clean)) {
    return {
      error: 'Web Publisher ID must look like ca-pub-1234567890123456.',
    };
  }
  return { ok: true, value: clean };
}

function validateWebAdSlot(raw: string, label: string): { ok: true; value: string } | { error: string } {
  const clean = raw.trim();
  if (!clean) return { ok: true, value: '' };
  if (!/^\d{6,16}$/.test(clean) && !/^\/[a-zA-Z0-9_.,/-]{3,160}$/.test(clean)) {
    return {
      error: `${label} must be an AdSense numeric Slot ID (e.g. 1234567890) or GPT ad unit path (e.g. /1234567/rewarded).`,
    };
  }
  return { ok: true, value: clean };
}

export function createDefaultAdsterraConfig(): AdsterraConfig {
  return {
    enabled: true,
    requireAdForDemo: true,
    blockAdultAds: true,
    directLinkUrl: DEMO_ADSTERRA_UNITS.directLinkUrl,
    scriptKey: DEMO_ADSTERRA_UNITS.banners.rect300x250.key,
    scriptUrl: DEMO_ADSTERRA_UNITS.banners.rect300x250.scriptUrl,
    watchDurationSec: 15,
    admobEnabled: true,
    admobAppId: 'ca-app-pub-7139692476555096~2617798046',
    admobRewardedUnitId: 'ca-app-pub-7139692476555096/8972966179',
    admobBannerUnitId: 'ca-app-pub-7139692476555096/4804977680',
    admobAppOpenUnitId: 'ca-app-pub-7139692476555096/7047997647',
    admobNativeUnitId: 'ca-app-pub-7139692476555096/5543344282',
    admobWebPublisherId: '',
    admobWebRewardedSlot: '',
    admobWebBannerSlot: '',
    saasMixAdsEnabled: true,
    adNetworkMixMode: 'smart_pk_yield',
  };
}

export function createDefaultHxAIConfig(): HxAIConfig {
  return {
    globalEnabled: true,
    engineMode: 'auto',
    allowAdminUrlAnalysis: true,
    roleAccess: {
      admin: true,
      teacher: true,
      student: false,
    },
    schoolOverrides: {},
    futureModules: {
      studentAssistant: false,
      smartTimetable: false,
      advancedAnalytics: false,
    },
    updatedAt: new Date().toISOString(),
  };
}

interface GlobalSessionsState {
  sessions: Record<string, PersistedSession>;
  deviceBindings: Record<string, { deviceId: string; userId: string; schoolId: string; updatedAt: number }>;
}

export interface MultiTenantManagerOptions {
  persistence: StorePersistence;
  adminPasscode?: string;
}

export function computePlanExpiresAt(
  planType: SchoolPlanType,
  customDays?: number,
  fromMs = Date.now()
): string | null {
  if (planType === 'lifetime') return null;
  const days =
    planType === 'monthly'
      ? 30
      : planType === 'yearly'
      ? 365
      : Math.max(1, Math.min(3650, Math.round(Number(customDays) || 30)));
  return new Date(fromMs + days * 86_400_000).toISOString();
}

export function getTenantBlockStatus(tenant: SchoolTenant): {
  blocked: boolean;
  locked: boolean;
  expired: boolean;
  reason?: string;
} {
  const locked = Boolean(tenant.isLocked);
  const expiresMs = tenant.expiresAt ? Date.parse(tenant.expiresAt) : NaN;
  const expired = tenant.expiresAt !== null && Number.isFinite(expiresMs) && Date.now() > expiresMs;
  if (locked) {
    return {
      blocked: true,
      locked: true,
      expired,
      reason:
        tenant.lockReason?.trim() ||
        `You are out of paid plan or access has been locked for ${tenant.name}. Please contact Super Admin (${tenant.code}).`,
    };
  }
  if (expired) {
    return {
      blocked: true,
      locked: false,
      expired: true,
      reason:
        tenant.lockReason?.trim() ||
        `You are out of your paid plan — your trial or subscription time for ${tenant.name} has completed. Contact Super Admin to renew access.`,
    };
  }
  return { blocked: false, locked: false, expired: false };
}

export class MarkItMultiTenantManager {
  private persistence: StorePersistence;
  private adminPasscode: string;
  private registry!: TenantRegistryState;
  private sessionsState!: GlobalSessionsState;
  private schoolStores = new Map<string, MarkItStore>();
  private fallbackKv = new Map<string, string>();

  constructor(options: MultiTenantManagerOptions) {
    this.persistence = options.persistence;
    this.adminPasscode = (options.adminPasscode || '').trim();
    this.init();
  }

  private readKv(key: string): string | null {
    if (this.persistence.loadKey) return this.persistence.loadKey(key);
    return this.fallbackKv.get(key) ?? null;
  }

  private writeKv(key: string, json: string) {
    if (this.persistence.saveKey) {
      this.persistence.saveKey(key, json);
      return;
    }
    this.fallbackKv.set(key, json);
  }

  private removeKv(key: string) {
    if (this.persistence.deleteKey) {
      this.persistence.deleteKey(key);
      return;
    }
    this.fallbackKv.delete(key);
  }

  private saveRegistry() {
    this.writeKv(REGISTRY_KV_KEY, JSON.stringify(this.registry));
  }

  private saveGlobalSessions() {
    this.writeKv(SESSIONS_KV_KEY, JSON.stringify(this.sessionsState));
  }

  private sizes=new Map<string,number>();
  private size(id:string){
    if(!this.sizes.has(id)){
      const prefix='blob:'+id+':';
      this.sizes.set(id,this.persistence.measureSchool?.(id)??[...this.fallbackKv].reduce((n,[k,v])=>n+(k==='school:'+id||k.startsWith(prefix)?Buffer.byteLength(v):0),0));
    }
    return this.sizes.get(id)!
  }
  private quotas():Record<string,number>{
    const saved=JSON.parse(this.readKv('storage_limits_v1')||'{}');
    const values:Record<string,number>={total:saved.total||2048*1048576};
    for(const s of this.registry?.schools||[]) values[s.id]=(s.storageLimitMb||250)*1048576;
    return values
  }
  public storageOverview(){
    const limits=this.quotas();
    return {databaseBytes:this.persistence.databaseBytes?.()||null,capacity:limits.total||null,schools:this.registry.schools.map(s=>({id:s.id,name:s.name,expires:s.expiresAt,used:this.size(s.id),limit:limits[s.id]||null}))}
  }
  public setStorageLimit(id:string,mb:number){
    if(!Number.isSafeInteger(mb)||mb<10||mb>1000000)return false;
    if(id==='total')this.writeKv('storage_limits_v1',JSON.stringify({total:mb*1048576}));
    else{
      const school=this.registry.schools.find(s=>s.id===id);
      if(!school)return false;
      school.storageLimitMb=mb;this.saveRegistry()
    }
    return true
  }
  private writeSchool(id:string,key:string,json:string|null){
    const limits=this.quotas();
    if(!limits.total&&!limits[id]&&!this.sizes.has(id)){
      if(json===null)this.removeKv(key);else this.writeKv(key,json);
      return;
    }
    const before=this.size(id);
    const change=Buffer.byteLength(json||'')-Buffer.byteLength(this.readKv(key)||'');
    if(change>0&&((limits[id]&&before+change>limits[id])||(limits.total&&(this.registry?.schools||[]).reduce((sum,s)=>sum+this.size(s.id),0)+change>limits.total))){
      this.schoolStores.delete(id);
      throw Error('Storage limit reached. Ask Super Admin to increase the allocation or remove unused files.');
    }
    if(json===null)this.removeKv(key);else this.writeKv(key,json);
    this.sizes.set(id,before+change)
  }
  private createSchoolPersistence(schoolId: string): StorePersistence {
    const key = `school:${schoolId}`;
    const blobPrefix = `blob:${schoolId}:`;
    return {
      loadRaw: () => this.readKv(key),
      saveRaw: (json: string) => this.writeSchool(schoolId,key, json),
      loadKey: (subKey: string) => this.readKv(`${blobPrefix}${subKey}`),
      saveKey: (subKey: string, json: string) => this.writeSchool(schoolId,`${blobPrefix}${subKey}`, json),
      deleteKey: (subKey: string) => this.writeSchool(schoolId,`${blobPrefix}${subKey}`,null),
      loadSessionsRaw: () => JSON.stringify({ sessions: {}, deviceBindings: {} }),
      saveSessionsRaw: () => {
        // Global session store manages active auth tokens across tenants
      },
    };
  }

  private init() {
    const rawReg = this.readKv(REGISTRY_KV_KEY);
    const rawSess = this.readKv(SESSIONS_KV_KEY);

    if (rawSess) {
      try {
        const parsedSess = JSON.parse(rawSess) as Partial<GlobalSessionsState>;
        this.sessionsState = {
          sessions: parsedSess.sessions && typeof parsedSess.sessions === 'object' ? parsedSess.sessions : {},
          deviceBindings:
            parsedSess.deviceBindings && typeof parsedSess.deviceBindings === 'object'
              ? parsedSess.deviceBindings
              : {},
        };
      } catch {
        this.sessionsState = { sessions: {}, deviceBindings: {} };
      }
    } else {
      this.sessionsState = { sessions: {}, deviceBindings: {} };
    }

    if (rawReg) {
      try {
        const parsedReg = JSON.parse(rawReg) as Partial<TenantRegistryState>;
        if (parsedReg.superAdmin && Array.isArray(parsedReg.schools)) {
          this.registry = {
            version: parsedReg.version || 2,
            superAdmin: parsedReg.superAdmin,
            schools: parsedReg.schools,
            emailLogs: Array.isArray(parsedReg.emailLogs) ? parsedReg.emailLogs : [],
            adminOtps:
              parsedReg.adminOtps && typeof parsedReg.adminOtps === 'object'
                ? parsedReg.adminOtps
                : {},
            vapidKeys: parsedReg.vapidKeys,
            purgedLegacyAdmin: parsedReg.purgedLegacyAdmin,
            superAdminCustomized: Boolean(parsedReg.superAdminCustomized),
            hxaiConfig: parsedReg.hxaiConfig || createDefaultHxAIConfig(),
            saasConfig: parsedReg.saasConfig
              ? { ...DEFAULT_SAAS_LANDING_CONFIG, ...parsedReg.saasConfig }
              : { ...DEFAULT_SAAS_LANDING_CONFIG },
            pricingFormula: parsedReg.pricingFormula
              ? { ...DEFAULT_SAAS_PRICING_FORMULA, ...parsedReg.pricingFormula }
              : { ...DEFAULT_SAAS_PRICING_FORMULA },
            demoLeads: Array.isArray(parsedReg.demoLeads) ? parsedReg.demoLeads : [],
            demoRequests: Array.isArray(parsedReg.demoRequests) ? parsedReg.demoRequests : [],
            whatsappLogs: Array.isArray(parsedReg.whatsappLogs) ? parsedReg.whatsappLogs : [],
            otpBypassEnabled: Boolean(parsedReg.otpBypassEnabled),
            loginLockoutConfig:
              parsedReg.loginLockoutConfig && typeof parsedReg.loginLockoutConfig === 'object'
                ? {
                    enabled: parsedReg.loginLockoutConfig.enabled !== false,
                    maxAttempts: Math.max(3, Math.min(20, Number(parsedReg.loginLockoutConfig.maxAttempts) || 5)),
                    lockHours: Math.max(1, Math.min(168, Number(parsedReg.loginLockoutConfig.lockHours) || 24)),
                  }
                : { enabled: true, maxAttempts: 5, lockHours: 24 },
            loginDeviceLocks:
              parsedReg.loginDeviceLocks && typeof parsedReg.loginDeviceLocks === 'object'
                ? parsedReg.loginDeviceLocks
                : {},
            customerRequests: Array.isArray(parsedReg.customerRequests)
              ? parsedReg.customerRequests
              : [],
            brevoConfig:
              parsedReg.brevoConfig && typeof parsedReg.brevoConfig === 'object'
                ? parsedReg.brevoConfig
                : undefined,
          };
          if (this.registry.brevoConfig) {
            setRuntimeBrevoConfig(this.registry.brevoConfig);
          }

          const envAdminId = process.env.SUPER_ADMIN_ID?.trim() || 'Hassan@9';
          const envAdminPassword = process.env.SUPER_ADMIN_PASSWORD?.trim() || 'HassanShah@9';
          let registryChanged = false;
          if (
            !this.registry.superAdminCustomized &&
            (this.registry.superAdmin.id.toLowerCase() === 'hassan' ||
              this.registry.superAdmin.id !== envAdminId)
          ) {
            this.registry.superAdmin = {
              id: envAdminId,
              name: 'Hassan Shah',
              passwordHash: hashPassword(envAdminPassword),
            };
            registryChanged = true;
          }

          // Remove legacy default unverified admin/admin123 school-main account once
          if (!this.registry.purgedLegacyAdmin) {
            const beforeLen = this.registry.schools.length;
            this.registry.schools = this.registry.schools.filter(
              (s) => !(s.id === DEFAULT_PRIMARY_SCHOOL_ID && !s.adminEmail)
            );
            if (this.registry.schools.length !== beforeLen) {
              this.evictAllSchoolSessions(DEFAULT_PRIMARY_SCHOOL_ID);
              this.removeKv(`school:${DEFAULT_PRIMARY_SCHOOL_ID}`);
            }
            this.registry.purgedLegacyAdmin = true;
            registryChanged = true;
          }
          if (registryChanged) {
            this.saveRegistry();
          }
          return;
        }
      } catch {
        // fallback to clean registry below
      }
    }

    // Clean multi-tenant boot: Only Super Admin exists initially.
    const envAdminId = process.env.SUPER_ADMIN_ID?.trim() || 'Hassan@9';
    const envAdminPassword = process.env.SUPER_ADMIN_PASSWORD?.trim() || 'HassanShah@9';
    const superAdminHash = hashPassword(envAdminPassword);
    const oneItTenant: SchoolTenant = {
      id: 'school-oneit-5862',
      name: 'OneIt',
      code: '5862',
      principalName: 'Campus Principal',
      adminId: 'admin',
      adminEmail: 'admin@oneit.edu.pk',
      adminPhone: '03001234567',
      planType: 'lifetime',
      startsAt: new Date().toISOString(),
      expiresAt: null,
      isLocked: false,
      maxStudents: 500,
      maxTeachers: 50,
      createdAt: new Date().toISOString(),
    };

    this.registry = {
      version: 2,
      superAdmin: {
        id: envAdminId,
        name: 'Hassan Shah',
        passwordHash: superAdminHash,
      },
      schools: [oneItTenant],
      emailLogs: [],
      whatsappLogs: [],
      adminOtps: {},
      purgedLegacyAdmin: true,
      hxaiConfig: createDefaultHxAIConfig(),
      saasConfig: { ...DEFAULT_SAAS_LANDING_CONFIG },
      pricingFormula: { ...DEFAULT_SAAS_PRICING_FORMULA },
      demoLeads: [],
      customerRequests: [],
    };

    try {
      const store = new MarkItStore({
        persistence: this.createSchoolPersistence('school-oneit-5862'),
        adminPasscode: '',
        seedMode: 'demo',
        schoolId: 'school-oneit-5862',
        schoolName: 'OneIt',
        schoolCode: '5862',
        initialAdmin: {
          adminId: 'admin',
          principalName: 'Campus Principal',
          passwordHash: hashPassword('admin'),
        },
      });
      this.schoolStores.set('school-oneit-5862', store);
    } catch {
      // ignore
    }

    this.saveRegistry();
    this.saveGlobalSessions();
  }

  public getHxAIConfig(): HxAIConfig {
    if (!this.registry.hxaiConfig) {
      this.registry.hxaiConfig = createDefaultHxAIConfig();
      this.saveRegistry();
    }
    const base = createDefaultHxAIConfig();
    const cur = this.registry.hxaiConfig;
    const engineMode: HxAIEngineMode =
      cur.engineMode === 'builtin_only' || cur.engineMode === 'gemini_required'
        ? cur.engineMode
        : 'auto';
    return {
      globalEnabled: Boolean(cur.globalEnabled),
      engineMode,
      allowAdminUrlAnalysis: cur.allowAdminUrlAnalysis !== false,
      roleAccess: {
        admin: cur.roleAccess?.admin ?? base.roleAccess.admin,
        teacher: cur.roleAccess?.teacher ?? base.roleAccess.teacher,
        student: cur.roleAccess?.student ?? base.roleAccess.student,
      },
      schoolOverrides: cur.schoolOverrides && typeof cur.schoolOverrides === 'object' ? { ...cur.schoolOverrides } : {},
      futureModules: {
        studentAssistant: cur.futureModules?.studentAssistant ?? false,
        smartTimetable: cur.futureModules?.smartTimetable ?? false,
        advancedAnalytics: cur.futureModules?.advancedAnalytics ?? false,
      },
      updatedAt: cur.updatedAt || base.updatedAt,
    };
  }

  public updateHxAIConfig(updates: {
    globalEnabled?: boolean;
    engineMode?: HxAIEngineMode;
    allowAdminUrlAnalysis?: boolean;
    roleAccess?: Partial<{ admin: boolean; teacher: boolean; student: boolean }>;
    futureModules?: Partial<{ studentAssistant: boolean; smartTimetable: boolean; advancedAnalytics: boolean }>;
    schoolOverride?: {
      schoolId: string;
      mode?: 'inherit' | 'enabled' | 'disabled';
      roles?: Partial<{ admin: boolean; teacher: boolean; student: boolean }>;
      engineMode?: HxAIEngineMode;
      allowAdminUrlAnalysis?: boolean;
    };
  }): HxAIConfig {
    const cfg = this.getHxAIConfig();
    if (typeof updates.globalEnabled === 'boolean') {
      cfg.globalEnabled = updates.globalEnabled;
    }
    if (
      updates.engineMode === 'auto' ||
      updates.engineMode === 'builtin_only' ||
      updates.engineMode === 'gemini_required'
    ) {
      cfg.engineMode = updates.engineMode;
    }
    if (typeof updates.allowAdminUrlAnalysis === 'boolean') {
      cfg.allowAdminUrlAnalysis = updates.allowAdminUrlAnalysis;
    }
    if (updates.roleAccess) {
      if (typeof updates.roleAccess.admin === 'boolean') cfg.roleAccess.admin = updates.roleAccess.admin;
      if (typeof updates.roleAccess.teacher === 'boolean') cfg.roleAccess.teacher = updates.roleAccess.teacher;
      if (typeof updates.roleAccess.student === 'boolean') cfg.roleAccess.student = updates.roleAccess.student;
    }
    if (updates.futureModules) {
      if (typeof updates.futureModules.studentAssistant === 'boolean') {
        cfg.futureModules.studentAssistant = updates.futureModules.studentAssistant;
      }
      if (typeof updates.futureModules.smartTimetable === 'boolean') {
        cfg.futureModules.smartTimetable = updates.futureModules.smartTimetable;
      }
      if (typeof updates.futureModules.advancedAnalytics === 'boolean') {
        cfg.futureModules.advancedAnalytics = updates.futureModules.advancedAnalytics;
      }
    }
    if (updates.schoolOverride?.schoolId) {
      const sid = updates.schoolOverride.schoolId.trim();
      const prev: HxAISchoolOverride = cfg.schoolOverrides[sid] || { mode: 'inherit' };
      const nextMode = updates.schoolOverride.mode || prev.mode || 'inherit';
      const nextRoles = updates.schoolOverride.roles
        ? { ...(prev.roles || {}), ...updates.schoolOverride.roles }
        : prev.roles;
      const nextEngine =
        updates.schoolOverride.engineMode === 'auto' ||
        updates.schoolOverride.engineMode === 'builtin_only' ||
        updates.schoolOverride.engineMode === 'gemini_required'
          ? updates.schoolOverride.engineMode
          : prev.engineMode;
      const nextAllowUrl =
        typeof updates.schoolOverride.allowAdminUrlAnalysis === 'boolean'
          ? updates.schoolOverride.allowAdminUrlAnalysis
          : prev.allowAdminUrlAnalysis;
      if (
        nextMode === 'inherit' &&
        (!nextRoles || Object.keys(nextRoles).length === 0) &&
        !nextEngine &&
        nextAllowUrl === undefined
      ) {
        delete cfg.schoolOverrides[sid];
      } else {
        cfg.schoolOverrides[sid] = {
          mode: nextMode,
          ...(nextRoles ? { roles: nextRoles } : {}),
          ...(nextEngine ? { engineMode: nextEngine } : {}),
          ...(nextAllowUrl !== undefined ? { allowAdminUrlAnalysis: nextAllowUrl } : {}),
          updatedAt: new Date().toISOString(),
        };
      }
    }
    cfg.updatedAt = new Date().toISOString();
    this.registry.hxaiConfig = cfg;
    this.saveRegistry();
    return cfg;
  }

  public resolveHxAIAccess(schoolId: string | undefined, role: UserRole): HxAIResolvedAccess {
    const cfg = this.getHxAIConfig();
    const geminiConfigured = Boolean((process.env.GEMINI_API_KEY || '').trim());
    if (role === 'superadmin') {
      return {
        enabled: true,
        globalEnabled: cfg.globalEnabled,
        schoolOverrideMode: 'inherit',
        roleAllowed: true,
        engineMode: cfg.engineMode || 'auto',
        allowAdminUrlAnalysis: cfg.allowAdminUrlAnalysis !== false,
        geminiConfigured,
        statusMessage: cfg.globalEnabled
          ? 'HxAI is globally enabled.'
          : 'HxAI is currently in Coming Soon mode for schools.',
        futureModules: cfg.futureModules,
      };
    }

    const override = schoolId ? cfg.schoolOverrides[schoolId] : undefined;
    const schoolOverrideMode = override?.mode || 'inherit';
    const schoolActive =
      schoolOverrideMode === 'enabled'
        ? true
        : schoolOverrideMode === 'disabled'
        ? false
        : cfg.globalEnabled;

    const roleAllowed =
      isCoordinationStaffRole(role) ? false :
      role === 'admin'
        ? override?.roles?.admin ?? cfg.roleAccess.admin
        : role === 'teacher'
        ? override?.roles?.teacher ?? cfg.roleAccess.teacher
        : override?.roles?.student ?? (cfg.roleAccess.student && cfg.futureModules.studentAssistant);

    const engineMode = override?.engineMode || cfg.engineMode || 'auto';
    const allowAdminUrlAnalysis =
      override?.allowAdminUrlAnalysis ?? cfg.allowAdminUrlAnalysis ?? true;
    const enabled = Boolean(schoolActive && roleAllowed);
    return {
      enabled,
      globalEnabled: cfg.globalEnabled,
      schoolOverrideMode,
      roleAllowed,
      engineMode,
      allowAdminUrlAnalysis,
      geminiConfigured,
      statusMessage: enabled
        ? role === 'admin'
          ? 'HxAI Full School Assistant Active'
          : role === 'teacher'
          ? 'HxAI Assignment & Integrity Tools Active'
          : 'HxAI Student Study Assistant Active'
        : 'HxAI is coming soon. Your intelligent school assistant is under development.',
      futureModules: cfg.futureModules,
    };
  }

  public async getOrCreateVapidKeys(): Promise<VapidKeyPair> {
    if (
      this.registry.vapidKeys?.publicKey &&
      this.registry.vapidKeys.privateKeyJwk &&
      this.registry.vapidKeys.publicKeyJwk
    ) {
      return this.registry.vapidKeys;
    }
    const generated = await generateVapidKeys();
    this.registry.vapidKeys = generated;
    this.saveRegistry();
    return generated;
  }

  public getSchools(): SchoolTenant[] {
    return this.registry.schools;
  }

  public getSchoolById(schoolId?: string | null): SchoolTenant | undefined {
    if (!schoolId) return undefined;
    return this.registry.schools.find((s) => s.id === schoolId);
  }

  public getSchoolStore(schoolId: string): MarkItStore | null {
    const tenant = this.getSchoolById(schoolId);
    if (!tenant) return null;
    const cached = this.schoolStores.get(schoolId);
    if (cached) return cached;

    const store = new MarkItStore({
      persistence: this.createSchoolPersistence(schoolId),
      adminPasscode: schoolId === DEFAULT_PRIMARY_SCHOOL_ID ? this.adminPasscode : '',
      seedMode: 'empty',
      schoolId,
      schoolName: tenant.name,
      schoolCode: tenant.code,
      initialAdmin: {
        adminId: tenant.adminId,
        principalName: tenant.principalName,
        passwordHash: null,
      },
    });
    this.schoolStores.set(schoolId, store);
    return store;
  }

  public toSuperAdminProfile(): UserProfile {
    return {
      id: this.registry.superAdmin.id,
      role: 'superadmin',
      name: this.registry.superAdmin.name,
      nickname: 'Platform Owner',
      bio: 'Multi-School Platform Super Administrator managing school portals, plans, expiry, and access locks.',
      title: 'Super Admin · Multi-School Control',
      subtitle: 'All Registered Schools & Access Licensing',
      initials: 'HS',
      className: 'Platform Control',
      sectionCode: 'SUPER',
      campusCode: 'ALL',
      campusName: 'MarkIt Multi-School Control',
      schoolId: SUPERADMIN_SCHOOL_ID,
      schoolName: 'MarkIt Multi-School Control',
      schoolExpiresAt: null,
    };
  }

  public getSuperAdminUserRecord(): StoredUserRecord {
    return {
      id: this.registry.superAdmin.id,
      role: 'superadmin',
      name: this.registry.superAdmin.name,
      nickname: 'Platform Owner',
      className: 'Platform Control',
      sectionCode: 'SUPER',
      passwordHash: this.registry.superAdmin.passwordHash,
      visiblePassword: null,
      isActive: true,
    };
  }

  public getSuperAdminId(): string {
    return this.registry.superAdmin.id;
  }

  public getRechargePhone(): string {
    return (this.registry.superAdmin.rechargePhone || '').trim() || '+92 300 0000000';
  }

  public getRechargeMessage(): string {
    return (
      (this.registry.superAdmin.rechargeMessage || '').trim() ||
      'Your school subscription requires renewal. Please pay the renewal fee and send your payment screenshot on WhatsApp to unlock your campus immediately.'
    );
  }

  public getContactEmail(): string {
    return (
      (this.registry.superAdmin.contactEmail || this.registry.saasConfig?.contactEmail || '').trim() ||
      DEFAULT_SAAS_LANDING_CONFIG.contactEmail
    );
  }

  public getSaasLandingConfig(): SaasLandingConfig {
    const merged: SaasLandingConfig = {
      ...DEFAULT_SAAS_LANDING_CONFIG,
      ...(this.registry.saasConfig || {}),
      contactEmail: this.getContactEmail(),
    };
    const normalizeLegacyBrand = (val?: string) =>
      typeof val === 'string' ? val.replace(/School Markaz/gi, 'MarkIt Campus') : val;
    if (!merged.brandName || merged.brandName.trim().toLowerCase() === 'school markaz') {
      merged.brandName = 'MarkIt Campus';
    }
    merged.heroSubtitle = normalizeLegacyBrand(merged.heroSubtitle) || DEFAULT_SAAS_LANDING_CONFIG.heroSubtitle;
    if (merged.platformBank?.accountTitle) {
      merged.platformBank = {
        ...merged.platformBank,
        accountTitle: normalizeLegacyBrand(merged.platformBank.accountTitle) || 'MarkIt Campus Billing',
      };
    }
    return merged;
  }

  private getEmailBrandName(): string {
    const brevoName = getBrevoStatus().senderName?.trim();
    if (brevoName && brevoName.toLowerCase() !== 'school markaz') {
      return brevoName;
    }
    const saasName = (this.registry.saasConfig?.brandName || '').trim();
    if (saasName && saasName.toLowerCase() !== 'school markaz') {
      return saasName;
    }
    return 'MarkIt Campus';
  }

  public getSaasPricingFormula(): SaasPricingFormula {
    const base = {
      ...DEFAULT_SAAS_PRICING_FORMULA,
      ...(this.registry.pricingFormula || {}),
    };
    if (
      Number.isFinite(this.registry.superAdmin.monthlyPrice) &&
      Number(this.registry.superAdmin.monthlyPrice) >= 0 &&
      this.registry.pricingFormula === undefined
    ) {
      base.monthlyUnder5kPrice = Number(this.registry.superAdmin.monthlyPrice);
    }
    if (
      Number.isFinite(this.registry.superAdmin.yearlyPrice) &&
      Number(this.registry.superAdmin.yearlyPrice) >= 0 &&
      this.registry.pricingFormula === undefined
    ) {
      base.yearlyUnder5kPrice = Number(this.registry.superAdmin.yearlyPrice);
    }
    return base;
  }

  public getMonthlyPrice(): number {
    if (
      Number.isFinite(this.registry.superAdmin.monthlyPrice) &&
      Number(this.registry.superAdmin.monthlyPrice) >= 0
    ) {
      return Number(this.registry.superAdmin.monthlyPrice);
    }
    const f = this.getSaasPricingFormula();
    return Number(f.monthlyUnder2kPrice ?? f.monthlyUnder5kPrice);
  }

  public getYearlyPrice(): number {
    if (
      Number.isFinite(this.registry.superAdmin.yearlyPrice) &&
      Number(this.registry.superAdmin.yearlyPrice) >= 0
    ) {
      return Number(this.registry.superAdmin.yearlyPrice);
    }
    const f = this.getSaasPricingFormula();
    return Number(f.yearlyUnder2kPrice ?? f.yearlyUnder5kPrice);
  }

  public getActiveModuleLaunch(): ModuleLaunchAnnouncement | null {
    const active = this.registry.activeModuleLaunch;
    if (!active) return null;
    if (Date.now() > active.expiresAtMs) {
      return null;
    }
    return active;
  }

  public publishModuleLaunch(params: {
    moduleKey: string;
    title: string;
    description: string;
    platformScope?: 'all' | 'web' | 'desktop_exe' | 'android_apk';
  }): ModuleLaunchAnnouncement {
    const nowMs = Date.now();
    const expiresAtMs = nowMs + 86_400_000; // Strict 1-day (24h) window
    const announcement: ModuleLaunchAnnouncement = {
      id: `mod-launch-${nowMs}-${crypto.randomBytes(2).toString('hex')}`,
      moduleKey: (params.moduleKey || 'new_module').trim(),
      title: (params.title || 'New Feature Launched!').trim().slice(0, 120),
      description: (params.description || 'A new module is now live across Web, Desktop App, and Android APK.').trim().slice(0, 600),
      platformScope: params.platformScope || 'all',
      launchedAtMs: nowMs,
      expiresAtMs,
      launchedAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(expiresAtMs).toISOString(),
    };
    this.registry.activeModuleLaunch = announcement;
    this.saveRegistry();
    return announcement;
  }

  public clearModuleLaunch(): void {
    this.registry.activeModuleLaunch = null;
    this.saveRegistry();
  }

  public getPublicLandingConfig(): PublicLandingConfig {
    return {
      monthlyPrice: this.getMonthlyPrice(),
      yearlyPrice: this.getYearlyPrice(),
      rechargePhone: this.getRechargePhone(),
      contactEmail: this.getContactEmail(),
      saasConfig: this.getSaasLandingConfig(),
      pricingFormula: this.getSaasPricingFormula(),
      activeModuleLaunch: this.getActiveModuleLaunch(),
    };
  }

  public updateSuperAdminRechargeContact(params: {
    rechargePhone?: string;
    rechargeMessage?: string;
    contactEmail?: string;
    monthlyPrice?: number | string;
    yearlyPrice?: number | string;
  }): {
    rechargePhone: string;
    rechargeMessage: string;
    contactEmail: string;
    monthlyPrice: number;
    yearlyPrice: number;
  } {
    if (typeof params.rechargePhone === 'string') {
      this.registry.superAdmin.rechargePhone = params.rechargePhone.trim();
    }
    if (typeof params.rechargeMessage === 'string') {
      this.registry.superAdmin.rechargeMessage = params.rechargeMessage.trim();
    }
    if (typeof params.contactEmail === 'string' && params.contactEmail.trim()) {
      const cleanEmail = params.contactEmail.trim();
      this.registry.superAdmin.contactEmail = cleanEmail;
      this.registry.saasConfig = {
        ...this.getSaasLandingConfig(),
        contactEmail: cleanEmail,
      };
    }
    if (params.monthlyPrice !== undefined) {
      const parsed = Number(params.monthlyPrice);
      if (Number.isFinite(parsed) && parsed >= 0) {
        this.registry.superAdmin.monthlyPrice = parsed;
        this.registry.pricingFormula = {
          ...this.getSaasPricingFormula(),
          monthlyUnder5kPrice: parsed,
        };
      }
    }
    if (params.yearlyPrice !== undefined) {
      const parsed = Number(params.yearlyPrice);
      if (Number.isFinite(parsed) && parsed >= 0) {
        this.registry.superAdmin.yearlyPrice = parsed;
        this.registry.pricingFormula = {
          ...this.getSaasPricingFormula(),
          yearlyUnder5kPrice: parsed,
        };
      }
    }
    this.saveRegistry();
    return {
      rechargePhone: this.getRechargePhone(),
      rechargeMessage: this.getRechargeMessage(),
      contactEmail: this.getContactEmail(),
      monthlyPrice: this.getMonthlyPrice(),
      yearlyPrice: this.getYearlyPrice(),
    };
  }

  public updateSaasSettings(params: {
    rechargePhone?: string;
    contactEmail?: string;
    saasConfig?: Partial<SaasLandingConfig>;
    pricingFormula?: Partial<SaasPricingFormula>;
  }): PublicLandingConfig {
    if (typeof params.rechargePhone === 'string' && params.rechargePhone.trim()) {
      this.registry.superAdmin.rechargePhone = params.rechargePhone.trim();
    }
    const nextEmail =
      (typeof params.contactEmail === 'string' ? params.contactEmail.trim() : '') ||
      (typeof params.saasConfig?.contactEmail === 'string' ? params.saasConfig.contactEmail.trim() : '');
    if (nextEmail) {
      this.registry.superAdmin.contactEmail = nextEmail;
    }

    const curSaas = this.getSaasLandingConfig();
    if (params.saasConfig && typeof params.saasConfig === 'object') {
      const s = params.saasConfig;
      this.registry.saasConfig = {
        brandName: typeof s.brandName === 'string' && s.brandName.trim() ? s.brandName.trim() : curSaas.brandName,
        brandSubtitle: typeof s.brandSubtitle === 'string' && s.brandSubtitle.trim() ? s.brandSubtitle.trim() : curSaas.brandSubtitle,
        trustLabel: typeof s.trustLabel === 'string' && s.trustLabel.trim() ? s.trustLabel.trim() : curSaas.trustLabel,
        heroHeadlineStart: typeof s.heroHeadlineStart === 'string' && s.heroHeadlineStart.trim() ? s.heroHeadlineStart.trim() : curSaas.heroHeadlineStart,
        heroHeadlineHighlight: typeof s.heroHeadlineHighlight === 'string' && s.heroHeadlineHighlight.trim() ? s.heroHeadlineHighlight.trim() : curSaas.heroHeadlineHighlight,
        heroSubtitle: typeof s.heroSubtitle === 'string' && s.heroSubtitle.trim() ? s.heroSubtitle.trim() : curSaas.heroSubtitle,
        primaryCtaLabel: typeof s.primaryCtaLabel === 'string' && s.primaryCtaLabel.trim() ? s.primaryCtaLabel.trim() : curSaas.primaryCtaLabel,
        demoCtaLabel: typeof s.demoCtaLabel === 'string' && s.demoCtaLabel.trim() ? s.demoCtaLabel.trim() : curSaas.demoCtaLabel,
        featuresTitle: typeof s.featuresTitle === 'string' && s.featuresTitle.trim() ? s.featuresTitle.trim() : curSaas.featuresTitle,
        featuresSubtitle: typeof s.featuresSubtitle === 'string' && s.featuresSubtitle.trim() ? s.featuresSubtitle.trim() : curSaas.featuresSubtitle,
        modulesTitle: typeof s.modulesTitle === 'string' && s.modulesTitle.trim() ? s.modulesTitle.trim() : curSaas.modulesTitle,
        modulesSubtitle: typeof s.modulesSubtitle === 'string' && s.modulesSubtitle.trim() ? s.modulesSubtitle.trim() : curSaas.modulesSubtitle,
        pricingTitle: typeof s.pricingTitle === 'string' && s.pricingTitle.trim() ? s.pricingTitle.trim() : curSaas.pricingTitle,
        pricingSubtitle: typeof s.pricingSubtitle === 'string' && s.pricingSubtitle.trim() ? s.pricingSubtitle.trim() : curSaas.pricingSubtitle,
        monthlyCardHint: typeof s.monthlyCardHint === 'string' && s.monthlyCardHint.trim() ? s.monthlyCardHint.trim() : curSaas.monthlyCardHint,
        yearlyCardHint: typeof s.yearlyCardHint === 'string' && s.yearlyCardHint.trim() ? s.yearlyCardHint.trim() : curSaas.yearlyCardHint,
        contactTitle: typeof s.contactTitle === 'string' && s.contactTitle.trim() ? s.contactTitle.trim() : curSaas.contactTitle,
        contactSubtitle: typeof s.contactSubtitle === 'string' && s.contactSubtitle.trim() ? s.contactSubtitle.trim() : curSaas.contactSubtitle,
        contactEmail: nextEmail || curSaas.contactEmail,
        demoEmailRequired:
          typeof s.demoEmailRequired === 'boolean' ? s.demoEmailRequired : curSaas.demoEmailRequired,
        demoAccessLabel:
          typeof s.demoAccessLabel === 'string' && s.demoAccessLabel.trim()
            ? s.demoAccessLabel.trim()
            : curSaas.demoAccessLabel,
        requirePaymentVerification:
          typeof s.requirePaymentVerification === 'boolean'
            ? s.requirePaymentVerification
            : curSaas.requirePaymentVerification,
        platformBank:
          s.platformBank && typeof s.platformBank === 'object'
            ? {
                provider: s.platformBank.provider || curSaas.platformBank?.provider || 'easypaisa',
                bankName: typeof s.platformBank.bankName === 'string' ? s.platformBank.bankName.trim() : curSaas.platformBank?.bankName,
                accountTitle: typeof s.platformBank.accountTitle === 'string' ? s.platformBank.accountTitle.trim() : (curSaas.platformBank?.accountTitle || 'School Markaz Billing'),
                accountNumber: typeof s.platformBank.accountNumber === 'string' ? s.platformBank.accountNumber.trim() : (curSaas.platformBank?.accountNumber || '0300 1234567'),
                iban: typeof s.platformBank.iban === 'string' ? s.platformBank.iban.trim() : curSaas.platformBank?.iban,
                instructions: typeof s.platformBank.instructions === 'string' ? s.platformBank.instructions.trim() : curSaas.platformBank?.instructions,
              }
            : curSaas.platformBank,
      };
    } else if (nextEmail) {
      this.registry.saasConfig = { ...curSaas, contactEmail: nextEmail };
    }

    if (params.pricingFormula && typeof params.pricingFormula === 'object') {
      const curF = this.getSaasPricingFormula();
      const pf = params.pricingFormula;
      const numOr = (val: unknown, fallback: number) => {
        const n = Number(val);
        return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
      };
      const sanitizeModuleMap = (
        incoming: Partial<Record<SchoolModuleKey, number>> | undefined,
        currentMap: Partial<Record<SchoolModuleKey, number>> | undefined,
        kind: 'monthly' | 'yearly'
      ): Record<SchoolModuleKey, number> => {
        const out = {} as Record<SchoolModuleKey, number>;
        for (const m of SCHOOL_MODULE_CATALOG) {
          const defVal = kind === 'yearly' ? m.defaultYearlyPrice : m.defaultMonthlyPrice;
          const curVal = currentMap?.[m.key];
          const fb = typeof curVal === 'number' && Number.isFinite(curVal) && curVal >= 0 ? Math.round(curVal) : defVal;
          out[m.key] = numOr(incoming?.[m.key], fb);
        }
        return out;
      };
      const updatedFormula: SaasPricingFormula = {
        pricingMode:
          pf.pricingMode === 'per_module'
            ? 'per_module'
            : pf.pricingMode === 'fixed'
            ? 'fixed'
            : pf.pricingMode === 'formula'
            ? 'formula'
            : curF.pricingMode,
        monthlyUnder2kPrice: numOr(pf.monthlyUnder2kPrice, Number(curF.monthlyUnder2kPrice ?? 6000)),
        monthlyUnder5kPrice: numOr(pf.monthlyUnder5kPrice, curF.monthlyUnder5kPrice),
        monthlyAround5kPrice: numOr(pf.monthlyAround5kPrice, curF.monthlyAround5kPrice),
        monthlyAbove5kPrice: numOr(pf.monthlyAbove5kPrice, curF.monthlyAbove5kPrice),
        monthlyAbove10kPrice: numOr(pf.monthlyAbove10kPrice, curF.monthlyAbove10kPrice),
        yearlyUnder2kPrice: numOr(pf.yearlyUnder2kPrice, Number(curF.yearlyUnder2kPrice ?? 25000)),
        yearlyUnder5kPrice: numOr(pf.yearlyUnder5kPrice, curF.yearlyUnder5kPrice),
        yearlyAround5kPrice: numOr(pf.yearlyAround5kPrice, curF.yearlyAround5kPrice),
        yearlyAbove5kPrice: numOr(pf.yearlyAbove5kPrice, curF.yearlyAbove5kPrice),
        yearlyAbove10kPrice: numOr(pf.yearlyAbove10kPrice, curF.yearlyAbove10kPrice),
        incrementPerExtra5k: numOr(pf.incrementPerExtra5k, curF.incrementPerExtra5k),
        modulePricesMonthly: sanitizeModuleMap(pf.modulePricesMonthly, curF.modulePricesMonthly, 'monthly'),
        modulePricesYearly: sanitizeModuleMap(pf.modulePricesYearly, curF.modulePricesYearly, 'yearly'),
      };
      this.registry.pricingFormula = updatedFormula;
      this.registry.superAdmin.monthlyPrice = updatedFormula.monthlyUnder2kPrice;
      this.registry.superAdmin.yearlyPrice = updatedFormula.yearlyUnder2kPrice;
    }

    this.saveRegistry();
    return this.getPublicLandingConfig();
  }

  public recordDemoAccessLead(email: string, schoolName?: string): DemoAccessLead {
    if (!Array.isArray(this.registry.demoLeads)) {
      this.registry.demoLeads = [];
    }
    const lead: DemoAccessLead = {
      email: email.trim().toLowerCase(),
      schoolName: schoolName?.trim() || undefined,
      accessedAt: new Date().toISOString(),
    };
    const existingIdx = this.registry.demoLeads.findIndex((l) => l.email === lead.email);
    if (existingIdx >= 0) {
      this.registry.demoLeads[existingIdx] = lead;
    } else {
      this.registry.demoLeads.unshift(lead);
      if (this.registry.demoLeads.length > 200) {
        this.registry.demoLeads.length = 200;
      }
    }
    this.saveRegistry();
    return lead;
  }

  public getOtpBypassEnabled(): boolean {
    return Boolean(this.registry.otpBypassEnabled);
  }

  public setOtpBypassEnabled(enabled: boolean): boolean {
    this.registry.otpBypassEnabled = Boolean(enabled);
    this.saveRegistry();
    return this.registry.otpBypassEnabled;
  }

  public getLoginLockoutConfig(): { enabled: boolean; maxAttempts: number; lockHours: number } {
    const cfg = this.registry.loginLockoutConfig;
    return {
      enabled: cfg?.enabled !== false,
      maxAttempts: Math.max(3, Math.min(20, Number(cfg?.maxAttempts) || 5)),
      lockHours: Math.max(1, Math.min(168, Number(cfg?.lockHours) || 24)),
    };
  }

  public updateLoginLockoutConfig(partial: {
    enabled?: boolean;
    maxAttempts?: number;
    lockHours?: number;
  }): { enabled: boolean; maxAttempts: number; lockHours: number } {
    const prev = this.getLoginLockoutConfig();
    this.registry.loginLockoutConfig = {
      enabled: partial.enabled !== undefined ? Boolean(partial.enabled) : prev.enabled,
      maxAttempts:
        partial.maxAttempts !== undefined
          ? Math.max(3, Math.min(20, Math.round(Number(partial.maxAttempts) || prev.maxAttempts)))
          : prev.maxAttempts,
      lockHours:
        partial.lockHours !== undefined
          ? Math.max(1, Math.min(168, Math.round(Number(partial.lockHours) || prev.lockHours)))
          : prev.lockHours,
    };
    this.saveRegistry();
    return this.getLoginLockoutConfig();
  }

  private pruneExpiredLoginLocks(): boolean {
    const locks = (this.registry.loginDeviceLocks ||= {});
    const cfg = this.getLoginLockoutConfig();
    const now = Date.now();
    const windowMs = cfg.lockHours * 3600_000;
    let changed = false;
    for (const [key, rec] of Object.entries(locks)) {
      const lockExpired = typeof rec.lockedUntilMs === 'number' && rec.lockedUntilMs <= now;
      const windowExpired = now - (rec.lastAttemptAtMs || 0) > windowMs;
      if (lockExpired || (!rec.lockedUntilMs && windowExpired)) {
        delete locks[key];
        changed = true;
      }
    }
    return changed;
  }

  public checkDeviceLoginLock(deviceKey: string): {
    locked: boolean;
    lockedUntilMs?: number;
    remainingMs?: number;
    attempts: number;
    maxAttempts: number;
    lockHours: number;
  } {
    const cfg = this.getLoginLockoutConfig();
    if (!cfg.enabled || !deviceKey) {
      return { locked: false, attempts: 0, maxAttempts: cfg.maxAttempts, lockHours: cfg.lockHours };
    }
    if (this.pruneExpiredLoginLocks()) this.saveRegistry();
    const rec = (this.registry.loginDeviceLocks || {})[deviceKey];
    const now = Date.now();
    if (rec?.lockedUntilMs && rec.lockedUntilMs > now) {
      return {
        locked: true,
        lockedUntilMs: rec.lockedUntilMs,
        remainingMs: rec.lockedUntilMs - now,
        attempts: rec.attempts,
        maxAttempts: cfg.maxAttempts,
        lockHours: cfg.lockHours,
      };
    }
    return {
      locked: false,
      attempts: rec?.attempts || 0,
      maxAttempts: cfg.maxAttempts,
      lockHours: cfg.lockHours,
    };
  }

  public recordFailedLoginAttempt(
    deviceKey: string,
    userId: string,
    ipHint?: string
  ): {
    locked: boolean;
    lockedUntilMs?: number;
    remainingMs?: number;
    attempts: number;
    remainingAttempts: number;
    maxAttempts: number;
    lockHours: number;
  } {
    const cfg = this.getLoginLockoutConfig();
    if (!cfg.enabled || !deviceKey) {
      return {
        locked: false,
        attempts: 0,
        remainingAttempts: cfg.maxAttempts,
        maxAttempts: cfg.maxAttempts,
        lockHours: cfg.lockHours,
      };
    }
    this.pruneExpiredLoginLocks();
    const locks = (this.registry.loginDeviceLocks ||= {});
    const now = Date.now();
    const existing = locks[deviceKey];
    const attempts = (existing?.attempts || 0) + 1;
    const isNowLocked = attempts >= cfg.maxAttempts;
    const lockedUntilMs = isNowLocked ? now + cfg.lockHours * 3600_000 : existing?.lockedUntilMs;
    locks[deviceKey] = {
      deviceKey,
      attempts,
      lastAttemptAtMs: now,
      lastUserId: userId.slice(0, 80),
      lockedUntilMs,
      ipHint: ipHint ? ipHint.slice(0, 48) : existing?.ipHint,
    };
    this.saveRegistry();
    return {
      locked: Boolean(lockedUntilMs && lockedUntilMs > now),
      lockedUntilMs,
      remainingMs: lockedUntilMs && lockedUntilMs > now ? lockedUntilMs - now : undefined,
      attempts,
      remainingAttempts: Math.max(0, cfg.maxAttempts - attempts),
      maxAttempts: cfg.maxAttempts,
      lockHours: cfg.lockHours,
    };
  }

  public clearFailedLoginAttempts(deviceKey: string): void {
    if (!deviceKey) return;
    const locks = this.registry.loginDeviceLocks;
    if (locks && locks[deviceKey]) {
      delete locks[deviceKey];
      this.saveRegistry();
    }
  }

  public listLockedDevices() {
    if (this.pruneExpiredLoginLocks()) this.saveRegistry();
    const locks = this.registry.loginDeviceLocks || {};
    return Object.values(locks).sort((a, b) => (b.lockedUntilMs || b.lastAttemptAtMs) - (a.lockedUntilMs || a.lastAttemptAtMs));
  }

  public unlockLoginDevice(deviceKey: string): boolean {
    const locks = this.registry.loginDeviceLocks;
    if (!locks || !locks[deviceKey]) return false;
    delete locks[deviceKey];
    this.saveRegistry();
    return true;
  }

  public unlockAllLoginDevices(): number {
    const locks = this.registry.loginDeviceLocks;
    if (!locks) return 0;
    const count = Object.keys(locks).length;
    this.registry.loginDeviceLocks = {};
    this.saveRegistry();
    return count;
  }

  private sanitizeDemoRequest(r: StoredDemoAccessRequest): DemoAccessRequest {
    const expMs = r.expiresAt ? Date.parse(r.expiresAt) : NaN;
    const isExpired = r.status === 'approved' && Number.isFinite(expMs) && Date.now() > expMs;
    return {
      id: r.id,
      email: r.email,
      whatsappNumber: r.whatsappNumber,
      otpChannel: r.otpChannel || 'email',
      schoolName: r.schoolName,
      requesterName: r.requesterName,
      status: isExpired ? 'expired' : r.status,
      approvedDays: r.approvedDays,
      expiresAt: r.expiresAt,
      otpRequired: Boolean(r.otpRequired),
      otpVerified: Boolean(r.otpVerified),
      extensionRequested: Boolean(r.extensionRequested),
      extensionRequestedDays: r.extensionRequestedDays,
      extensionReason: r.extensionReason,
      extensionRequestedAt: r.extensionRequestedAt,
      requestedAt: r.requestedAt,
      updatedAt: r.updatedAt,
      lastDeliveredLive: r.lastDeliveredLive,
      lastDeliveryNote: r.lastDeliveryNote,
    };
  }

  public getDemoRequests(): DemoAccessRequest[] {
    if (!Array.isArray(this.registry.demoRequests)) {
      this.registry.demoRequests = [];
    }
    return this.registry.demoRequests.map((r) => this.sanitizeDemoRequest(r));
  }

  public getDemoRequestStatusByEmail(email: string): DemoAccessRequest | null {
    const clean = email.trim().toLowerCase();
    if (!clean) return null;
    const found = (this.registry.demoRequests || []).find((r) => r.email.toLowerCase() === clean);
    return found ? this.sanitizeDemoRequest(found) : null;
  }

  public requestDemoAccess(params: {
    email: string;
    whatsappNumber?: string;
    otpChannel?: 'email' | 'whatsapp';
    schoolName?: string;
    requesterName?: string;
    password?: string;
  }): { ok: true; request: DemoAccessRequest; alreadyApproved?: boolean } | { error: string } {
    const cleanEmail = params.email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { error: 'Please enter a valid Gmail or email address.' };
    }
    const cleanWa = normalizeWhatsAppPhone(params.whatsappNumber);
    const preferredChannel: 'email' = 'email';
    this.recordDemoAccessLead(cleanEmail, params.schoolName);
    if (!Array.isArray(this.registry.demoRequests)) this.registry.demoRequests = [];

    const existing = this.registry.demoRequests.find((r) => r.email.toLowerCase() === cleanEmail);
    const cleanPwd = (params.password || '').trim();
    if (existing) {
      if (params.schoolName?.trim()) existing.schoolName = params.schoolName.trim();
      if (params.requesterName?.trim()) existing.requesterName = params.requesterName.trim();
      if (cleanWa) existing.whatsappNumber = cleanWa;
      if (params.otpChannel) existing.otpChannel = preferredChannel;
      if (cleanPwd.length >= 4) existing.passwordHash = hashPassword(cleanPwd);
      const san = this.sanitizeDemoRequest(existing);
      if (san.status === 'approved') {
        this.saveRegistry();
        return { ok: true, request: san, alreadyApproved: true };
      }
      if (existing.status === 'rejected' || san.status === 'expired') {
        existing.status = 'pending';
        existing.requestedAt = new Date().toISOString();
      }
      existing.updatedAt = new Date().toISOString();
      this.saveRegistry();
      return { ok: true, request: this.sanitizeDemoRequest(existing) };
    }

    const reqItem: StoredDemoAccessRequest = {
      id: `demo-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      email: cleanEmail,
      whatsappNumber: cleanWa || undefined,
      otpChannel: preferredChannel,
      schoolName: params.schoolName?.trim() || undefined,
      requesterName: params.requesterName?.trim() || undefined,
      status: 'pending',
      passwordHash: cleanPwd.length >= 4 ? hashPassword(cleanPwd) : undefined,
      requestedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.registry.demoRequests.unshift(reqItem);
    if (this.registry.demoRequests.length > 200) {
      this.registry.demoRequests.length = 200;
    }
    this.saveRegistry();
    return { ok: true, request: this.sanitizeDemoRequest(reqItem) };
  }

  public async approveOrExtendDemoRequest(params: {
    requestId: string;
    action: 'approve' | 'reject' | 'extend';
    days?: number;
    gmailAccessToken?: string;
    gmailFromEmail?: string;
  }): Promise<{ ok: true; request: DemoAccessRequest; otpCode?: string; tempPassword?: string; emailLog?: DispatchEmailLog } | { error: string }> {
    if (!Array.isArray(this.registry.demoRequests)) this.registry.demoRequests = [];
    const target = this.registry.demoRequests.find((r) => r.id === params.requestId);
    if (!target) return { error: 'Demo request not found.' };

    const nowIso = new Date().toISOString();
    if (params.action === 'reject') {
      target.status = 'rejected';
      target.updatedAt = nowIso;
      this.saveRegistry();
      return { ok: true, request: this.sanitizeDemoRequest(target) };
    }

    const isExtend = params.action === 'extend';
    const grantedDays = isExtend
      ? Math.max(1, Math.min(365, Math.round(Number(params.days) || target.extensionRequestedDays || 3)))
      : Math.max(1, Math.min(3, Math.round(Number(params.days) || 3)));

    const currentExpMs = target.expiresAt ? Date.parse(target.expiresAt) : NaN;
    const baseMs = isExtend && Number.isFinite(currentExpMs) && currentExpMs > Date.now() ? currentExpMs : Date.now();
    const expiresAt = new Date(baseMs + grantedDays * 86_400_000).toISOString();

    const tempPassword = target.passwordHash
      ? '(Your requested password)'
      : `Demo@${crypto.randomInt(1000, 9999)}`;
    if (!target.passwordHash) {
      target.passwordHash = hashPassword(tempPassword);
    }

    const otpBypass = this.getOtpBypassEnabled();
    const otpCode = this.generateOtpCode();
    target.otpHash = hashPassword(otpCode);
    target.otpExpiresAtMs = Date.now() + 24 * 60 * 60 * 1000;
    target.otpRequired = !otpBypass;
    if (!isExtend) target.otpVerified = otpBypass;
    target.status = 'approved';
    target.approvedDays = isExtend ? (target.approvedDays || 0) + grantedDays : grantedDays;
    target.expiresAt = expiresAt;
    target.extensionRequested = false;
    target.extensionRequestedDays = undefined;
    target.extensionReason = undefined;
    target.updatedAt = nowIso;

    const brandName = this.getEmailBrandName();
    target.otpChannel = 'email';

    let deliveredLive = false;
    let providerUsed = 'sandbox-outbox';
    let deliveryNote = '';
    let emailLog: DispatchEmailLog | undefined;

    const tpl = buildDemoApprovalOtpEmailHtml({
        brandName,
        schoolName: target.schoolName || brandName,
        email: target.email,
        temporaryPassword: tempPassword,
        otpCode,
        daysGranted: grantedDays,
        expiresAt,
      });
      const sendRes = await sendEmailViaProvider({
        toEmail: target.email,
        toName: target.requesterName || target.schoolName,
        subject: tpl.subject,
        htmlBody: tpl.htmlBody,
        textBody: tpl.textBody,
        senderName: brandName,
        gmailAccessToken: params.gmailAccessToken,
        gmailFromEmail: params.gmailFromEmail,
      });
      deliveredLive = sendRes.deliveredLive;
      providerUsed = sendRes.provider;
      deliveryNote =
        sendRes.error ||
        (sendRes.deliveredLive
          ? `Delivered live via ${sendRes.provider}`
          : 'Saved in Super Admin Outbox (configure Brevo key for live inbox delivery)');
      emailLog = this.dispatchAccessEmail({
        toEmail: target.email,
        recipientName: target.requesterName || target.schoolName || 'Demo Requester',
        recipientRole: 'admin',
        schoolName: target.schoolName || brandName,
        schoolCode: 'DEMO',
        subject: tpl.subject,
        bodySnippet: `${isExtend ? 'Demo Extended' : 'Demo Approved'} (${grantedDays} day(s), valid until ${expiresAt.slice(0, 10)}) · OTP: ${otpCode}`,
        loginUrl: '/demo',
        credentials: {
          loginIdOrEmail: target.email,
          temporaryPassword: tempPassword,
          otpCode,
        },
        provider: providerUsed,
        deliveredLive,
        deliveryNote,
    });

    target.lastDeliveredLive = deliveredLive;
    target.lastDeliveryNote = deliveryNote;

    this.saveRegistry();
    return {
      ok: true,
      request: this.sanitizeDemoRequest(target),
      otpCode,
      tempPassword,
      emailLog,
    };
  }

  public deleteDemoRequest(requestId: string): boolean {
    if (!Array.isArray(this.registry.demoRequests)) return false;
    const before = this.registry.demoRequests.length;
    this.registry.demoRequests = this.registry.demoRequests.filter((r) => r.id !== requestId);
    if (this.registry.demoRequests.length !== before) {
      this.saveRegistry();
      return true;
    }
    return false;
  }

  public requestDemoExtension(params: {
    email: string;
    requestedDays?: number;
    reason?: string;
  }): { ok: true; request: DemoAccessRequest } | { error: string } {
    const cleanEmail = params.email.trim().toLowerCase();
    if (!cleanEmail) return { error: 'Enter your registered demo email address.' };
    const target = (this.registry.demoRequests || []).find((r) => r.email.toLowerCase() === cleanEmail);
    if (!target) {
      return { error: 'No demo account found for this email. Please submit a Demo Access Request first.' };
    }
    target.extensionRequested = true;
    target.extensionRequestedDays = Math.max(1, Math.min(30, Math.round(Number(params.requestedDays) || 3)));
    target.extensionReason = params.reason?.trim().slice(0, 240) || 'Need more time to test modules.';
    target.extensionRequestedAt = new Date().toISOString();
    target.updatedAt = new Date().toISOString();
    this.saveRegistry();
    return { ok: true, request: this.sanitizeDemoRequest(target) };
  }

  public async resendDemoOtp(params: {
    email: string;
    otpChannel?: 'email' | 'whatsapp';
    whatsappNumber?: string;
    gmailAccessToken?: string;
    gmailFromEmail?: string;
  }): Promise<
    | { ok: true; deliveredLive: boolean; provider: string; channel: 'email'; deliveryNote?: string }
    | { error: string }
  > {
    const cleanEmail = params.email.trim().toLowerCase();
    const target = (this.registry.demoRequests || []).find((r) => r.email.toLowerCase() === cleanEmail);
    if (!target || target.status !== 'approved') {
      return { error: 'Approved demo account not found for this email.' };
    }
    target.otpChannel = 'email';

    const otpCode = this.generateOtpCode();
    target.otpHash = hashPassword(otpCode);
    target.otpExpiresAtMs = Date.now() + 24 * 60 * 60 * 1000;
    target.updatedAt = new Date().toISOString();
    const brandName = this.getEmailBrandName();

    const tpl = buildDemoApprovalOtpEmailHtml({
      brandName,
      schoolName: target.schoolName || brandName,
      email: target.email,
      temporaryPassword: '(Your approved demo password)',
      otpCode,
      daysGranted: target.approvedDays || 3,
      expiresAt: target.expiresAt || new Date(Date.now() + 86_400_000).toISOString(),
    });
    const sendRes = await sendEmailViaProvider({
      toEmail: target.email,
      toName: target.requesterName || target.schoolName,
      subject: tpl.subject,
      htmlBody: tpl.htmlBody,
      textBody: tpl.textBody,
      senderName: brandName,
      gmailAccessToken: params.gmailAccessToken,
      gmailFromEmail: params.gmailFromEmail,
    });
    const note = sendRes.error || (sendRes.deliveredLive ? `Delivered via ${sendRes.provider}` : 'Outbox');
    this.dispatchAccessEmail({
      toEmail: target.email,
      recipientName: target.requesterName || target.schoolName || 'Demo User',
      recipientRole: 'admin',
      schoolName: target.schoolName || brandName,
      schoolCode: 'DEMO',
      subject: tpl.subject,
      bodySnippet: `Resent Demo Verification OTP (valid 24h): ${otpCode}`,
      loginUrl: '/demo',
      credentials: { loginIdOrEmail: target.email, otpCode },
      provider: sendRes.provider,
      deliveredLive: sendRes.deliveredLive,
      deliveryNote: note,
    });
    this.saveRegistry();
    return { ok: true, deliveredLive: sendRes.deliveredLive, provider: sendRes.provider, channel: 'email', deliveryNote: note };
  }

  public async verifyDemoLogin(params: {
    email: string;
    password?: string;
    otp?: string;
    gmailAccessToken?: string;
    gmailFromEmail?: string;
  }): Promise<
    | { ok: true; request: DemoAccessRequest }
    | { requiresOtp: true; emailSent: boolean; deliveredLive: boolean; request: DemoAccessRequest; error: string }
    | { expired: true; request: DemoAccessRequest; error: string }
    | { error: string }
  > {
    const cleanEmail = params.email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { error: 'Enter a valid Gmail / email address.' };
    }
    const target = (this.registry.demoRequests || []).find((r) => r.email.toLowerCase() === cleanEmail);
    if (!target) {
      return { error: 'No approved demo found for this email. Submit a demo request to Super Admin first.' };
    }
    if (target.status === 'pending') {
      return { error: 'Your demo request is awaiting Super Admin approval. You will receive your password by email once approved.' };
    }
    if (target.status === 'rejected') {
      return { error: 'Your demo request was declined by Super Admin. Please apply again for a demo.' };
    }
    const expMs = target.expiresAt ? Date.parse(target.expiresAt) : NaN;
    if (Number.isFinite(expMs) && Date.now() > expMs) {
      target.status = 'expired';
      this.saveRegistry();
      return {
        expired: true,
        request: this.sanitizeDemoRequest(target),
        error: 'Your interactive demo access has expired. Please apply again for a demo or request an extension below.',
      };
    }
    const cleanPwd = (params.password || '').trim();
    if (!cleanPwd || !target.passwordHash || !verifyPassword(cleanPwd, target.passwordHash)) {
      return { error: 'Incorrect demo password. Check your approval email from Super Admin.' };
    }

    const otpBypass = this.getOtpBypassEnabled();
    if (!otpBypass) {
      const cleanOtp = (params.otp || '').trim();
      if (!cleanOtp) {
        // Automatically generate a fresh random 6-digit OTP valid for 24 hours and send via email only.
        // Never return the OTP code in the API response.
        const otpCode = this.generateOtpCode();
        target.otpHash = hashPassword(otpCode);
        target.otpExpiresAtMs = Date.now() + 24 * 60 * 60 * 1000;
        target.otpChannel = 'email';
        target.updatedAt = new Date().toISOString();
        const brandName = this.getEmailBrandName();
        const tpl = buildDemoApprovalOtpEmailHtml({
          brandName,
          schoolName: target.schoolName || brandName,
          email: target.email,
          temporaryPassword: '(Your approved demo password)',
          otpCode,
          daysGranted: target.approvedDays || 3,
          expiresAt: target.expiresAt || new Date(Date.now() + 86_400_000).toISOString(),
        });
        const sendRes = await sendEmailViaProvider({
          toEmail: target.email,
          toName: target.requesterName || target.schoolName,
          subject: tpl.subject,
          htmlBody: tpl.htmlBody,
          textBody: tpl.textBody,
          senderName: brandName,
          gmailAccessToken: params.gmailAccessToken,
          gmailFromEmail: params.gmailFromEmail,
        });
        const note = sendRes.error || (sendRes.deliveredLive ? `Delivered via ${sendRes.provider}` : 'Outbox');
        this.dispatchAccessEmail({
          toEmail: target.email,
          recipientName: target.requesterName || target.schoolName || 'Demo User',
          recipientRole: 'admin',
          schoolName: target.schoolName || brandName,
          schoolCode: 'DEMO',
          subject: tpl.subject,
          bodySnippet: `Auto-sent Demo Login OTP (valid 24h): ${otpCode}`,
          loginUrl: '/demo',
          credentials: { loginIdOrEmail: target.email, otpCode },
          provider: sendRes.provider,
          deliveredLive: sendRes.deliveredLive,
          deliveryNote: note,
        });
        this.saveRegistry();
        return {
          requiresOtp: true,
          emailSent: true,
          deliveredLive: sendRes.deliveredLive,
          request: this.sanitizeDemoRequest(target),
          error: sendRes.deliveredLive
            ? 'A fresh 6-digit OTP has been sent to your email (valid for 24 hours). Enter it below to continue.'
            : 'A fresh 6-digit OTP was generated (valid for 24 hours). Please check your email inbox / spam folder.',
        };
      }
      if (!target.otpHash || !target.otpExpiresAtMs || Date.now() > target.otpExpiresAtMs) {
        return { error: 'Demo OTP expired (24h limit). Submit your email & password again to receive a fresh email OTP.' };
      }
      if (!verifyPassword(cleanOtp, target.otpHash)) {
        return { error: 'Incorrect 6-digit demo OTP code.' };
      }
      // Consume OTP immediately so every sign-in requires a fresh emailed OTP.
      target.otpHash = undefined;
      target.otpExpiresAtMs = undefined;
      target.otpVerified = true;
      target.otpRequired = false;
      target.updatedAt = new Date().toISOString();
      this.saveRegistry();
    }

    return { ok: true, request: this.sanitizeDemoRequest(target) };
  }

  public getCustomerRequests(): CustomerSubscriptionRequest[] {
    if (!Array.isArray(this.registry.customerRequests)) {
      this.registry.customerRequests = [];
    }
    return this.registry.customerRequests;
  }

  public lookupCustomerRequestByEmail(email: string): CustomerSubscriptionRequest | null {
    const clean = email.trim().toLowerCase();
    if (!clean) return null;
    return (
      this.getCustomerRequests().find((r) => r.email.trim().toLowerCase() === clean) || null
    );
  }

  public attachCustomerRequestReceipt(params: {
    requestId?: string;
    email: string;
    receiptImageUrl: string;
    bankUsed?: string;
    paymentReference?: string;
  }): { ok: boolean; request?: CustomerSubscriptionRequest; error?: string } {
    const receiptImageUrl = params.receiptImageUrl.trim();
    if (!receiptImageUrl) {
      return { ok: false, error: 'Please upload a payment receipt screenshot.' };
    }
    const list = this.getCustomerRequests();
    const cleanId = (params.requestId || '').trim();
    const cleanEmail = params.email.trim().toLowerCase();
    const target =
      (cleanId ? list.find((r) => r.id === cleanId) : undefined) ||
      (cleanEmail ? list.find((r) => r.email.trim().toLowerCase() === cleanEmail) : undefined);
    if (!target) {
      return { ok: false, error: 'No existing request found for this email.' };
    }
    target.receiptImageUrl = receiptImageUrl;
    if (params.bankUsed?.trim()) target.bankUsed = params.bankUsed.trim();
    if (params.paymentReference?.trim()) target.paymentReference = params.paymentReference.trim();
    target.paymentMethod = 'bank_raast';
    if (!target.paymentRefCode) {
      target.paymentRefCode = `MRK-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    }
    target.paymentStatus = 'awaiting_verification';
    target.rejectionReason = undefined;
    // Payment is only verified once Super Admin confirms money arrived in the bank account.
    target.paymentVerified = false;
    target.paymentVerifiedAt = undefined;
    target.seenBySuperAdmin = false;
    this.saveRegistry();
    return { ok: true, request: target };
  }

  public getVouchers(): SaasDiscountVoucher[] {
    if (!Array.isArray(this.registry.vouchers)) {
      this.registry.vouchers = [];
    }
    return this.registry.vouchers;
  }

  public createVoucher(params: {
    code: string;
    discountPercent: number;
    maxUses?: number;
    expiresAt?: string | null;
    note?: string;
  }): { ok: true; voucher: SaasDiscountVoucher } | { error: string } {
    const cleanCode = params.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleanCode.length < 3) {
      return { error: 'Voucher code must be at least 3 alphanumeric characters.' };
    }
    const pct = Math.round(Number(params.discountPercent) || 0);
    if (pct < 1 || pct > 80) {
      return { error: 'Discount percentage must be between 1% and 80%.' };
    }
    const list = this.getVouchers();
    if (list.some((v) => v.code.toUpperCase() === cleanCode)) {
      return { error: `Voucher code "${cleanCode}" already exists.` };
    }
    const voucher: SaasDiscountVoucher = {
      id: `vch-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      code: cleanCode,
      discountPercent: pct,
      validForPlan: 'yearly',
      active: true,
      maxUses: params.maxUses && params.maxUses > 0 ? Math.round(params.maxUses) : undefined,
      usedCount: 0,
      expiresAt: params.expiresAt?.trim() || null,
      note: params.note?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    list.unshift(voucher);
    this.saveRegistry();
    return { ok: true, voucher };
  }

  public deleteVoucher(voucherId: string): boolean {
    const list = this.getVouchers();
    const next = list.filter((v) => v.id !== voucherId);
    if (next.length === list.length) return false;
    this.registry.vouchers = next;
    this.saveRegistry();
    return true;
  }

  public validateVoucher(
    codeInput: string,
    planType: 'monthly' | 'yearly'
  ): { valid: true; voucher: SaasDiscountVoucher } | { valid: false; error: string } {
    const clean = codeInput.trim().toUpperCase();
    if (!clean) return { valid: false, error: 'Enter a voucher code.' };
    if (planType !== 'yearly') {
      return {
        valid: false,
        error: 'Discount vouchers are valid exclusively for Yearly Subscription plans. Switch to Yearly to apply this code.',
      };
    }
    const found = this.getVouchers().find((v) => v.code.toUpperCase() === clean);
    if (!found || !found.active) {
      return { valid: false, error: 'Invalid or inactive voucher code.' };
    }
    if (found.expiresAt && new Date(found.expiresAt).getTime() < Date.now()) {
      return { valid: false, error: 'This discount voucher has expired.' };
    }
    if (found.maxUses && found.usedCount >= found.maxUses) {
      return { valid: false, error: 'This discount voucher has reached its maximum usage limit.' };
    }
    return { valid: true, voucher: found };
  }

  public submitCustomerRequest(params: {
    schoolName: string;
    principalName: string;
    email: string;
    phone: string;
    location: string;
    studentCount: number;
    teacherCount: number;
    planType: 'monthly' | 'yearly';
    selectedModules: string[];
    notes?: string;
    paymentMethod?: CustomerPaymentMethod;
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
  }): {
    ok: boolean;
    duplicateEmail?: boolean;
    existingRequest?: CustomerSubscriptionRequest;
    request?: CustomerSubscriptionRequest;
    error?: string;
  } {
    const schoolName = params.schoolName.trim();
    const principalName = params.principalName.trim();
    const email = params.email.trim();
    const phone = params.phone.trim();
    const location = params.location.trim();
    const studentCount = Math.max(1, Math.round(Number(params.studentCount) || 0));
    const teacherCount = Math.max(0, Math.round(Number(params.teacherCount) || 0));

    if (!schoolName || !principalName || !email || !phone || !location) {
      return { ok: false, error: 'Please complete all required school and contact fields.' };
    }

    const existing = !params.forceNew ? this.lookupCustomerRequestByEmail(email) : null;
    if (existing) {
      return {
        ok: false,
        duplicateEmail: true,
        existingRequest: existing,
        error:
          'A request for this email is already submitted to our onboarding desk. You can upload or update your payment receipt picture below.',
      };
    }

    const planType: 'monthly' | 'yearly' = params.planType === 'yearly' ? 'yearly' : 'monthly';
    const formula = this.getSaasPricingFormula();
    const saas = this.getSaasLandingConfig();
    const includeHxAI = Boolean(params.includeHxAI);

    let appliedVoucher: SaasDiscountVoucher | undefined;
    if (params.voucherCode && params.voucherCode.trim()) {
      const check = this.validateVoucher(params.voucherCode, planType);
      if (!check.valid) {
        return { ok: false, error: check.error };
      }
      appliedVoucher = check.voucher;
    }

    const selectedModuleKeys = mapSelectedModulesToKeys(
      Array.isArray(params.selectedModules) ? params.selectedModules : []
    );

    const quote = calculateSaasSubscriptionQuote(
      planType,
      studentCount,
      formula,
      includeHxAI,
      teacherCount,
      appliedVoucher?.discountPercent || 0,
      selectedModuleKeys
    );

    const paymentMethod: CustomerPaymentMethod =
      params.paymentMethod === 'direct_inquiry' ? 'direct_inquiry' : 'bank_raast';
    const paymentReference = (params.paymentReference || '').trim();
    const receiptImageUrl = (params.receiptImageUrl || '').trim();
    const bankUsed = (params.bankUsed || '').trim();
    const customBankName = (params.customBankName || '').trim();
    const hasProof =
      Boolean(receiptImageUrl) ||
      (paymentReference.length >= 4 && paymentMethod !== 'direct_inquiry');
    const paymentStatus: NonNullable<CustomerSubscriptionRequest['paymentStatus']> = hasProof
      ? 'awaiting_verification'
      : 'pending_payment';
    const paymentRefCode = `MRK-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    if (saas.requirePaymentVerification && (!receiptImageUrl || !paymentReference)) {
      return {
        ok: false,
        error:
          'Payment receipt screenshot and Transaction ID (TID) are strictly required before submitting your request.',
      };
    }

    if (appliedVoucher) {
      appliedVoucher.usedCount = (appliedVoucher.usedCount || 0) + 1;
    }

    const request: CustomerSubscriptionRequest = {
      id: `cust-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      schoolName,
      principalName,
      email,
      phone,
      location,
      studentCount,
      teacherCount,
      planType,
      calculatedPrice: quote.price,
      originalPrice: quote.originalPrice,
      voucherCode: appliedVoucher?.code,
      discountPercent: quote.discountPercent || undefined,
      discountAmount: quote.discountAmount || undefined,
      tierLabel: quote.tierLabel,
      selectedModules: Array.isArray(params.selectedModules) ? params.selectedModules : [],
      notes: params.notes?.trim() || undefined,
      paymentMethod,
      paymentReference: paymentReference || undefined,
      paymentRefCode,
      paymentStatus,
      receiptImageUrl: receiptImageUrl || undefined,
      bankUsed: customBankName ? `${bankUsed || 'Other'} (${customBankName})` : bankUsed || undefined,
      customBankName: customBankName || undefined,
      scannedReceiptData: params.scannedReceiptData || undefined,
      includeHxAI,
      // Payment stays unverified until Super Admin confirms funds arrived in bank account.
      paymentVerified: false,
      paymentVerifiedAt: undefined,
      seenBySuperAdmin: false,
      createdAt: new Date().toISOString(),
    };

    if (!Array.isArray(this.registry.customerRequests)) {
      this.registry.customerRequests = [];
    }
    this.registry.customerRequests.unshift(request);
    this.saveRegistry();
    return { ok: true, request };
  }

  public markCustomerRequestsSeen(): CustomerSubscriptionRequest[] {
    const list = this.getCustomerRequests();
    let changed = false;
    for (const item of list) {
      if (!item.seenBySuperAdmin) {
        item.seenBySuperAdmin = true;
        changed = true;
      }
    }
    if (changed) this.saveRegistry();
    return list;
  }

  public updateCustomerRequestStatus(
    requestId: string,
    updates: {
      paymentVerified?: boolean;
      paymentStatus?: CustomerSubscriptionRequest['paymentStatus'];
      rejectionReason?: string;
      provisionedSchoolId?: string;
    }
  ): CustomerSubscriptionRequest | null {
    const list = this.getCustomerRequests();
    const target = list.find((r) => r.id === requestId);
    if (!target) return null;
    if (!target.paymentRefCode) {
      target.paymentRefCode = `MRK-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    }
    if (updates.paymentStatus) {
      target.paymentStatus = updates.paymentStatus;
      if (updates.paymentStatus === 'received_processing') {
        target.paymentVerified = true;
        target.paymentVerifiedAt = new Date().toISOString();
        target.rejectionReason = undefined;
      } else if (updates.paymentStatus === 'rejected') {
        target.paymentVerified = false;
        target.paymentVerifiedAt = undefined;
        target.rejectionReason =
          (updates.rejectionReason || '').trim() ||
          'Transaction ID or transfer amount was not matched in our bank statement yet.';
      } else {
        target.paymentVerified = false;
        target.paymentVerifiedAt = undefined;
      }
      target.seenBySuperAdmin = true;
    } else if (typeof updates.paymentVerified === 'boolean') {
      target.paymentVerified = updates.paymentVerified;
      target.paymentVerifiedAt = updates.paymentVerified ? new Date().toISOString() : undefined;
      target.paymentStatus = updates.paymentVerified
        ? 'received_processing'
        : target.receiptImageUrl || target.paymentReference
          ? 'awaiting_verification'
          : 'pending_payment';
      if (updates.paymentVerified) target.rejectionReason = undefined;
      target.seenBySuperAdmin = true;
    }
    if (typeof updates.provisionedSchoolId === 'string' && updates.provisionedSchoolId.trim()) {
      target.provisionedSchoolId = updates.provisionedSchoolId.trim();
      target.seenBySuperAdmin = true;
    }
    this.saveRegistry();
    return target;
  }

  public async sendCustomerPaymentStatusEmail(
    requestId: string,
    stage: 'submitted' | 'received_processing' | 'rejected',
    options?: { portalOrigin?: string; gmailAccessToken?: string; gmailFromEmail?: string }
  ): Promise<{ ok: boolean; deliveredLive: boolean; provider: string; error?: string }> {
    const target = this.getCustomerRequests().find((r) => r.id === requestId);
    if (!target) {
      return { ok: false, deliveredLive: false, provider: 'none', error: 'Customer request not found.' };
    }
    const toEmail = (target.email || '').trim().toLowerCase();
    if (!toEmail || !toEmail.includes('@')) {
      return { ok: false, deliveredLive: false, provider: 'none', error: 'Customer email missing.' };
    }
    if (!target.paymentRefCode) {
      target.paymentRefCode = `MRK-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    }

    const brandName = this.getEmailBrandName();
    const rechargePhone = this.getRechargePhone();
    const tpl = buildCustomerPaymentStatusEmailHtml({
      stage,
      brandName,
      schoolName: target.schoolName,
      principalName: target.principalName,
      email: toEmail,
      refCode: target.paymentRefCode,
      planType: target.planType,
      amount: target.calculatedPrice,
      bankUsed: target.bankUsed,
      paymentReference: target.paymentReference,
      rejectionReason: target.rejectionReason,
      rechargePhone,
      portalOrigin: options?.portalOrigin,
    });

    const sendRes = await sendEmailViaProvider({
      toEmail,
      subject: tpl.subject,
      htmlBody: tpl.htmlBody,
      textBody: tpl.textBody,
      gmailAccessToken: options?.gmailAccessToken,
      gmailFromEmail: options?.gmailFromEmail,
    });

    target.lastEmailSentAt = new Date().toISOString();
    target.lastEmailStatus = sendRes.deliveredLive
      ? `${stage} · sent via ${sendRes.provider}`
      : `${stage} · logged (${sendRes.provider})`;
    this.saveRegistry();

    this.dispatchAccessEmail({
      toEmail,
      recipientName: target.principalName,
      recipientRole: 'admin',
      schoolName: target.schoolName,
      schoolCode: target.paymentRefCode,
      subject: tpl.subject,
      bodySnippet:
        stage === 'received_processing'
          ? `Payment received and confirmed for ${target.schoolName} (${target.paymentRefCode}). Setup process is underway.`
          : stage === 'rejected'
            ? `Payment not matched yet for ${target.schoolName} (${target.paymentRefCode}). Asked customer to re-check TRX.`
            : `Subscription request received for ${target.schoolName} (${target.paymentRefCode}). Pending bank verification.`,
      loginUrl: '/subscribe',
      credentials: {
        loginIdOrEmail: toEmail,
        schoolCode: target.paymentRefCode,
      },
      provider: sendRes.provider,
      deliveredLive: sendRes.deliveredLive,
      deliveryNote:
        sendRes.error ||
        (sendRes.deliveredLive ? `Delivered live via ${sendRes.provider}` : 'Logged in Super Admin Outbox'),
    });

    return {
      ok: true,
      deliveredLive: sendRes.deliveredLive,
      provider: sendRes.provider,
      error: sendRes.error,
    };
  }

  public deleteCustomerRequest(requestId: string): boolean {
    const list = this.getCustomerRequests();
    const next = list.filter((r) => r.id !== requestId);
    if (next.length === list.length) return false;
    this.registry.customerRequests = next;
    this.saveRegistry();
    return true;
  }


  public updateSuperAdminCredentials(params: {
    currentPassword: string;
    newId?: string;
    newName?: string;
    newPassword?: string;
  }): { ok: true; account: { id: string; name: string; rechargePhone: string; rechargeMessage: string } } | { error: string } {
    if (!params.currentPassword || !verifyPassword(params.currentPassword, this.registry.superAdmin.passwordHash)) {
      return { error: 'Current Super Admin password is incorrect.' };
    }
    const cleanNewId = params.newId?.trim();
    const cleanNewName = params.newName?.trim();
    const cleanNewPwd = params.newPassword?.trim();

    if (cleanNewId !== undefined && cleanNewId.length > 0) {
      if (cleanNewId.length < 3) {
        return { error: 'Super Admin Login ID must be at least 3 characters.' };
      }
      const conflictSchool = this.registry.schools.find(
        (s) => s.adminId.toLowerCase() === cleanNewId.toLowerCase()
      );
      if (conflictSchool) {
        return { error: `Login ID "${cleanNewId}" is already used by ${conflictSchool.name}. Choose another ID.` };
      }
    }
    if (cleanNewName !== undefined && cleanNewName.length > 0 && cleanNewName.length < 2) {
      return { error: 'Display name must be at least 2 characters.' };
    }
    if (cleanNewPwd && cleanNewPwd.length < 6) {
      return { error: 'New Super Admin password must be at least 6 characters.' };
    }

    let changed = false;
    if (cleanNewId && cleanNewId !== this.registry.superAdmin.id) {
      this.registry.superAdmin.id = cleanNewId;
      for (const sess of Object.values(this.sessionsState.sessions)) {
        if (sess.role === 'superadmin' || sess.schoolId === SUPERADMIN_SCHOOL_ID) {
          sess.userId = cleanNewId;
        }
      }
      this.saveGlobalSessions();
      changed = true;
    }
    if (cleanNewName && cleanNewName !== this.registry.superAdmin.name) {
      this.registry.superAdmin.name = cleanNewName;
      changed = true;
    }
    if (cleanNewPwd) {
      this.registry.superAdmin.passwordHash = hashPassword(cleanNewPwd);
      changed = true;
    }
    if (!changed) {
      return { error: 'Enter a new Login ID, Name, or New Password to update.' };
    }
    this.registry.superAdminCustomized = true;
    this.saveRegistry();
    return {
      ok: true,
      account: {
        id: this.registry.superAdmin.id,
        name: this.registry.superAdmin.name,
        rechargePhone: this.getRechargePhone(),
        rechargeMessage: this.getRechargeMessage(),
      },
    };
  }

  public syncSchoolAdminFromUserChange(
    schoolId: string,
    params: {
      prevAdminId?: string;
      newAdminId?: string;
      principalName?: string;
      newPlainPassword?: string;
    }
  ): SchoolTenant | null {
    const tenant = this.getSchoolById(schoolId);
    if (!tenant) return null;
    if (params.newAdminId && params.newAdminId.trim()) {
      tenant.adminId = params.newAdminId.trim();
    }
    if (params.principalName && params.principalName.trim()) {
      tenant.principalName = params.principalName.trim();
    }
    if (params.newPlainPassword && params.newPlainPassword.trim().length >= 4) {
      tenant.adminPasswordVisible = params.newPlainPassword.trim();
      tenant.mustChangePassword = false;
    }
    if (
      params.prevAdminId &&
      params.newAdminId &&
      params.prevAdminId.trim().toLowerCase() !== params.newAdminId.trim().toLowerCase()
    ) {
      this.redirectSchoolSessionUserIds(
        schoolId,
        new Map([[params.prevAdminId.trim().toLowerCase(), params.newAdminId.trim()]])
      );
    }
    this.saveRegistry();
    return tenant;
  }

  public updateSchoolCloudDbConfig(
    schoolId: string,
    config: SchoolCloudDbConfig | null
  ): { school: SchoolTenant } | { error: string } {
    const tenant = this.getSchoolById(schoolId);
    if (!tenant) return { error: 'School not found.' };

    if (!config || !config.enabled || config.provider === 'platform') {
      tenant.cloudDbConfig = {
        provider: 'platform',
        enabled: false,
        updatedAt: new Date().toISOString(),
      };
      tenant.customFirebaseConfig = undefined;
      this.saveRegistry();
      return { school: tenant };
    }

    const provider: CloudDbProvider = ['firebase', 'supabase', 'cloudflare', 'custom_postgres'].includes(config.provider)
      ? config.provider
      : 'firebase';

    if (provider === 'firebase') {
      const projectId = (config.projectId || '').trim();
      if (!projectId) {
        return { error: 'Firebase Project ID is required to link Firebase Firestore.' };
      }
      const cleanFb: SchoolFirebaseConfig = {
        enabled: true,
        ownerEmail: (config.ownerEmail || '').trim().toLowerCase() || undefined,
        projectId,
        apiKey: (config.apiKey || '').trim() || undefined,
        authDomain: (config.authDomain || '').trim() || `${projectId}.firebaseapp.com`,
        appId: (config.appId || '').trim() || undefined,
        storageBucket: (config.storageBucket || '').trim() || `${projectId}.firebasestorage.app`,
        firestoreDatabaseId: (config.firestoreDatabaseId || '').trim() || undefined,
        measurementId: (config.measurementId || '').trim() || undefined,
        updatedAt: new Date().toISOString(),
        lastSyncedAt: config.lastSyncedAt || tenant.customFirebaseConfig?.lastSyncedAt,
      };
      tenant.customFirebaseConfig = cleanFb;
      tenant.cloudDbConfig = {
        ...config,
        ...cleanFb,
        provider: 'firebase',
        enabled: true,
        migratedAt: config.migratedAt || tenant.cloudDbConfig?.migratedAt,
        lastMigrationSummary: config.lastMigrationSummary || tenant.cloudDbConfig?.lastMigrationSummary,
      };
    } else if (provider === 'supabase') {
      const supabaseUrl = (config.supabaseUrl || '').trim();
      const supabaseAnonKey = (config.supabaseAnonKey || '').trim();
      if (!supabaseUrl || !supabaseUrl.startsWith('http')) {
        return { error: 'Valid Supabase Project URL (https://...) is required.' };
      }
      tenant.customFirebaseConfig = undefined;
      tenant.cloudDbConfig = {
        provider: 'supabase',
        enabled: true,
        ownerEmail: (config.ownerEmail || '').trim().toLowerCase() || undefined,
        supabaseUrl,
        supabaseAnonKey: supabaseAnonKey || undefined,
        supabaseServiceKey: (config.supabaseServiceKey || '').trim() || undefined,
        updatedAt: new Date().toISOString(),
        lastSyncedAt: config.lastSyncedAt || tenant.cloudDbConfig?.lastSyncedAt,
        migratedAt: config.migratedAt || tenant.cloudDbConfig?.migratedAt,
        lastMigrationSummary: config.lastMigrationSummary || tenant.cloudDbConfig?.lastMigrationSummary,
      };
    } else if (provider === 'cloudflare') {
      const accountId = (config.cloudflareAccountId || '').trim();
      const d1Id = (config.cloudflareD1DatabaseId || '').trim();
      const workerUrl = (config.cloudflareWorkerUrl || '').trim();
      if (!d1Id && !workerUrl) {
        return { error: 'Cloudflare D1 Database ID or Worker Endpoint URL is required.' };
      }
      tenant.customFirebaseConfig = undefined;
      tenant.cloudDbConfig = {
        provider: 'cloudflare',
        enabled: true,
        ownerEmail: (config.ownerEmail || '').trim().toLowerCase() || undefined,
        cloudflareAccountId: accountId || undefined,
        cloudflareD1DatabaseId: d1Id || undefined,
        cloudflareApiToken: (config.cloudflareApiToken || '').trim() || undefined,
        cloudflareWorkerUrl: workerUrl || undefined,
        updatedAt: new Date().toISOString(),
        lastSyncedAt: config.lastSyncedAt || tenant.cloudDbConfig?.lastSyncedAt,
        migratedAt: config.migratedAt || tenant.cloudDbConfig?.migratedAt,
        lastMigrationSummary: config.lastMigrationSummary || tenant.cloudDbConfig?.lastMigrationSummary,
      };
    } else {
      const connStr = (config.connectionString || '').trim();
      const hostUrl = (config.hostUrl || '').trim();
      if (!connStr && !hostUrl) {
        return { error: 'PostgreSQL / Hosting Connection String or Host URL is required.' };
      }
      tenant.customFirebaseConfig = undefined;
      tenant.cloudDbConfig = {
        provider: 'custom_postgres',
        enabled: true,
        ownerEmail: (config.ownerEmail || '').trim().toLowerCase() || undefined,
        connectionString: connStr || undefined,
        hostUrl: hostUrl || undefined,
        dbName: (config.dbName || '').trim() || undefined,
        updatedAt: new Date().toISOString(),
        lastSyncedAt: config.lastSyncedAt || tenant.cloudDbConfig?.lastSyncedAt,
        migratedAt: config.migratedAt || tenant.cloudDbConfig?.migratedAt,
        lastMigrationSummary: config.lastMigrationSummary || tenant.cloudDbConfig?.lastMigrationSummary,
      };
    }

    this.saveRegistry();
    return { school: tenant };
  }

  public async migrateSchoolCloudDb(
    schoolId: string,
    incomingConfig?: SchoolCloudDbConfig | null
  ): Promise<
    | {
        ok: true;
        school: SchoolTenant;
        summary: string;
        requiresClientFirebasePush?: boolean;
        snapshot: ReturnType<MarkItMultiTenantManager['getSchoolFirebaseSnapshot']>;
      }
    | { error: string }
  > {
    if (incomingConfig) {
      const saved = this.updateSchoolCloudDbConfig(schoolId, incomingConfig);
      if ('error' in saved) return saved;
    }
    const tenant = this.getSchoolById(schoolId);
    const store = this.getSchoolStore(schoolId);
    if (!tenant || !store) return { error: 'School database not found.' };
    const cfg = tenant.cloudDbConfig;
    const snap = this.getSchoolFirebaseSnapshot(schoolId);
    const fullExport = store.exportStateSnapshot();
    const recordCount = snap?.stats.usersCount || 0;
    const sizeKb = snap?.stats.estimatedKb || 1;
    const nowIso = new Date().toISOString();

    if (!cfg || !cfg.enabled || cfg.provider === 'platform') {
      return {
        ok: true,
        school: tenant,
        summary: `Using Platform Storage (${recordCount} accounts · ${sizeKb} KB).`,
        snapshot: snap,
      };
    }

    let summary = '';
    let requiresClientFirebasePush = false;

    if (cfg.provider === 'firebase') {
      requiresClientFirebasePush = true;
      summary = `Prepared ${recordCount} user records & ${sizeKb} KB full school DB for Firebase project "${cfg.projectId}".`;
    } else if (cfg.provider === 'supabase') {
      const targetUrl = (cfg.supabaseUrl || '').replace(/\/+$/, '');
      const key = cfg.supabaseServiceKey || cfg.supabaseAnonKey || '';
      if (targetUrl && key) {
        try {
          const pushRes = await fetch(`${targetUrl}/rest/v1/school_snapshots`, {
            method: 'POST',
            headers: {
              apikey: key,
              Authorization: `Bearer ${key}`,
              'Content-Type': 'application/json',
              Prefer: 'resolution=merge-duplicates',
            },
            body: JSON.stringify({
              school_id: tenant.id,
              school_code: tenant.code,
              school_name: tenant.name,
              snapshot_json: fullExport,
              updated_at: nowIso,
            }),
          });
          if (pushRes.ok) {
            summary = `Live pushed ${sizeKb} KB (${recordCount} accounts) directly to Supabase table "school_snapshots" (${targetUrl}).`;
          } else {
            summary = `Supabase credentials verified (${targetUrl}). Provisioned ${sizeKb} KB migration bundle (${recordCount} accounts) — ensure table "school_snapshots" exists or download SQL/JSON bundle.`;
          }
        } catch {
          summary = `Saved Supabase config (${targetUrl}) and prepared ${sizeKb} KB migration payload.`;
        }
      } else {
        summary = `Saved Supabase config (${targetUrl}) and queued ${sizeKb} KB snapshot (${recordCount} accounts).`;
      }
    } else if (cfg.provider === 'cloudflare') {
      if (cfg.cloudflareWorkerUrl) {
        try {
          const wRes = await fetch(cfg.cloudflareWorkerUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(cfg.cloudflareApiToken ? { Authorization: `Bearer ${cfg.cloudflareApiToken}` } : {}),
            },
            body: JSON.stringify({ schoolId: tenant.id, schoolCode: tenant.code, snapshot: fullExport }),
          });
          summary = wRes.ok
            ? `Migrated ${sizeKb} KB (${recordCount} accounts) to Cloudflare Worker/D1 endpoint.`
            : `Cloudflare D1 target (${cfg.cloudflareD1DatabaseId || cfg.cloudflareWorkerUrl}) configured (${sizeKb} KB ready).`;
        } catch {
          summary = `Saved Cloudflare D1 configuration (${cfg.cloudflareD1DatabaseId || cfg.cloudflareWorkerUrl}) with ${sizeKb} KB migration snapshot.`;
        }
      } else {
        summary = `Cloudflare D1 Database (${cfg.cloudflareD1DatabaseId}) linked with ${sizeKb} KB (${recordCount} accounts) ready.`;
      }
    } else {
      summary = `External Hosting / PostgreSQL target configured (${cfg.hostUrl || cfg.dbName || 'Custom DB'}). Prepared ${sizeKb} KB (${recordCount} accounts) snapshot for zero-downtime shift.`;
    }

    tenant.cloudDbConfig = {
      ...cfg,
      migratedAt: nowIso,
      lastSyncedAt: nowIso,
      lastMigrationSummary: summary,
    };
    this.saveRegistry();
    return { ok: true, school: tenant, summary, requiresClientFirebasePush, snapshot: snap };
  }

  public getSchoolStorageStats(schoolId: string): SchoolStorageStats {
    const tenant = this.getSchoolById(schoolId);
    const store = this.getSchoolStore(schoolId);
    const limitMb = Math.max(10, Math.round(Number(tenant?.storageLimitMb) || 250));
    const limitBytes = limitMb * 1024 * 1024;
    if (!store) {
      return {
        schoolId,
        usedBytes: 0,
        usedMb: 0,
        limitMb,
        limitBytes,
        usedPct: 0,
        isFull: false,
        counts: { students: 0, teachers: 0, courses: 0, submissions: 0, announcements: 0 },
      };
    }
    const snap = store.exportStateSnapshot() as {
      users?: StoredUserRecord[];
      courseMaterials?: Array<{ submissions?: unknown[] }>;
      announcements?: unknown[];
    };
    const usedBytes=this.size(schoolId);
    const usedMb = Math.round((usedBytes / (1024 * 1024)) * 100) / 100;
    const usedPct = Math.min(100, Math.round((usedBytes / limitBytes) * 1000) / 10);
    const users = snap.users || [];
    const courses = snap.courseMaterials || [];
    const submissions = courses.reduce((acc, c) => acc + (c.submissions?.length || 0), 0);
    return {
      schoolId,
      usedBytes,
      usedMb,
      limitMb,
      limitBytes,
      usedPct,
      isFull: usedBytes >= limitBytes,
      counts: {
        students: users.filter((u) => u.role === 'student').length,
        teachers: users.filter((u) => u.role === 'teacher').length,
        courses: courses.length,
        submissions,
        announcements: (snap.announcements || []).length,
      },
    };
  }

  public getPlatformQuotaOverview(): PlatformQuotaOverview {
    let totalUsedBytes = 0;
    let totalRecords = 0;
    const schoolBreakdown = this.registry.schools.map((t) => {
      const st = this.getSchoolStorageStats(t.id);
      totalUsedBytes += st.usedBytes;
      totalRecords += st.counts.students + st.counts.teachers + st.counts.courses + st.counts.submissions;
      const provider: CloudDbProvider =
        t.cloudDbConfig?.enabled
          ? t.cloudDbConfig.provider
          : t.customFirebaseConfig?.enabled
          ? 'firebase'
          : 'platform';
      return {
        schoolId: t.id,
        schoolName: t.name,
        schoolCode: t.code,
        provider,
        usedMb: st.usedMb,
        limitMb: st.limitMb,
        usedPct: st.usedPct,
      };
    });
    const platformLimitMb=this.quotas().total/1048576;
    const totalUsedMb = Math.round((totalUsedBytes / (1024 * 1024)) * 100) / 100;
    return {
      databaseBytes:this.persistence.databaseBytes?.()??null,
      totalUsedBytes,
      totalUsedMb,
      platformLimitMb,
      usedPct: Math.min(100, Math.round((totalUsedMb / platformLimitMb) * 1000) / 10),
      totalRecords,
      schoolBreakdown,
    };
  }

  public updateSchoolFirebaseConfig(
    schoolId: string,
    config: SchoolFirebaseConfig | null
  ): { school: SchoolTenant } | { error: string } {
    if (!config || !config.enabled) {
      return this.updateSchoolCloudDbConfig(schoolId, null);
    }
    return this.updateSchoolCloudDbConfig(schoolId, {
      ...config,
      provider: 'firebase',
      enabled: true,
    });
  }

  public getSchoolFirebaseSnapshot(schoolId: string) {
    const tenant = this.getSchoolById(schoolId);
    const store = this.getSchoolStore(schoolId);
    if (!tenant || !store) return null;
    const dateKey = getTodayDateKey();
    const adminUser = store.getUsers().find((u) => u.role === 'admin') || {
      id: tenant.adminId,
      name: tenant.principalName || 'Principal Admin',
      role: 'admin' as const,
      className: 'Campus Administration',
      sectionCode: 'ADMIN',
      passwordHash: null,
    };
    const ws = store.getWorkspaceForUser(adminUser, dateKey);
    const classes = ws.classes || [];
    const leaveRequests = ws.leaveRequests || [];
    const auditLogs = ws.auditEvents || [];
    const teacherAllocations = ws.teacherAllocations || [];
    const passwordResetRequests = ws.passwordResetRequests || [];
    const notifications = ws.notifications || [];
    const users = store.getUsers();
    const studentsCount = users.filter((u) => u.role === 'student').length;
    const teachersCount = users.filter((u) => u.role === 'teacher').length;
    const payload = {
      schoolId: tenant.id,
      schoolName: tenant.name,
      schoolCode: tenant.code,
      school: tenant,
      dateKey,
      classes,
      leaveRequests: leaveRequests.slice(0, 60),
      auditLogs: auditLogs.slice(0, 40),
      teacherAllocations: teacherAllocations.slice(0, 120),
      passwordResetRequests: passwordResetRequests.slice(0, 40),
      notifications: notifications.slice(0, 40),
    };
    const estimatedBytes = Buffer.byteLength(JSON.stringify(payload), 'utf8');
    return {
      ...payload,
      stats: {
        classesCount: classes.length,
        usersCount: users.length,
        studentsCount,
        teachersCount,
        estimatedKb: Math.max(1, Math.round(estimatedBytes / 1024)),
      },
    };
  }

  public markSchoolFirebaseSynced(schoolId: string, ownerEmail?: string) {
    const tenant = this.getSchoolById(schoolId);
    if (!tenant) return;
    const nowIso = new Date().toISOString();
    if (tenant.customFirebaseConfig) {
      tenant.customFirebaseConfig.lastSyncedAt = nowIso;
      if (ownerEmail && ownerEmail.trim()) {
        tenant.customFirebaseConfig.ownerEmail = ownerEmail.trim().toLowerCase();
      }
    }
    if (tenant.cloudDbConfig) {
      tenant.cloudDbConfig.lastSyncedAt = nowIso;
      tenant.cloudDbConfig.migratedAt = nowIso;
      if (ownerEmail && ownerEmail.trim()) {
        tenant.cloudDbConfig.ownerEmail = ownerEmail.trim().toLowerCase();
      }
    }
    this.saveRegistry();
  }

  public toSchoolUserProfile(user: StoredUserRecord, tenant: SchoolTenant): UserProfile {
    const display = user.nickname || user.name || user.id;
    const parts = display.replace(/^(Sir|Ms\.|Mr\.|Ustadh)\s+/i, '').trim().split(/\s+/);
    const initials =
      parts
        .slice(0, 2)
        .map((p) => p[0] || '')
        .join('')
        .toUpperCase() || 'MK';
    const storeLogo = this.getSchoolStore(tenant.id)?.getSchoolLogo() || tenant.logoUrl;
    const secLabel = user.sectionCode
      ? `${user.className} · Section ${user.sectionCode}`
      : user.className;

    return {
      id: user.id,
      role: user.role,
      name: user.name,
      nickname: user.nickname,
      bio: user.bio,
      subjectDetails: user.subjectDetails,
      title:
        user.role === 'vice_principal' ? 'Vice Principal Desk' :
        user.role === 'finance' ? 'Finance & Accounts' :
        user.role === 'coordinator' ? 'Finance & Coordination' :
        user.role === 'admin'
          ? `Principal · ${tenant.name}`
          : user.role === 'teacher'
          ? `${user.subjectDetails || user.subject || 'Faculty'} Teacher`
          : `${secLabel} · ${user.id}`,
      subtitle:
        user.role === 'admin'
          ? `${tenant.name} (${tenant.code})`
          : user.role === 'teacher'
          ? `${tenant.name} · ${user.subjectDetails || user.subject || 'Faculty'}`
          : `${tenant.name} · ${secLabel}`,
      className: user.className,
      sectionCode: user.sectionCode,
      sectionLabel: secLabel,
      initials,
      campusCode: tenant.code,
      campusName: tenant.name,
      schoolId: tenant.id,
      schoolName: tenant.name,
      schoolLogo: storeLogo,
      schoolExpiresAt: tenant.expiresAt,
      enabledModules: tenant.enabledModules,
      mustSetupProfile: Boolean(user.mustSetupProfile),
      email: user.email || (user.role === 'admin' ? tenant.adminEmail : undefined),
      customAnswers: user.customAnswers,
    };
  }

  public getSuperAdminWorkspace(): {
    selectedDate: string;
    availableDates: string[];
    dailyTrend: [];
    annualLeaveLimit: number;
    classes: [];
    classIncharges: [];
    subjectClasses: [];
    teacherAllocations: [];
    enabledSections: [];
    timetableSlots: [];
    bankAccounts: [];
    feeChallans: [];
    courseMaterials: [];
    courseTeacherStats: [];
    leaveRequests: [];
    passwordResetRequests: [];
    auditEvents: [];
    watchlist: [];
    broadcastSentAt: null;
    notifications: UserNotification[];
    announcements: [];
    directory: [];
    platformLaunchDate: string;
    superAdminOverview: SuperAdminOverviewPayload;
    hxaiConfig: HxAIConfig;
    hxaiAccess: HxAIResolvedAccess;
  } {
    return {
      selectedDate: getTodayDateKey(),
      availableDates: [getTodayDateKey()],
      dailyTrend: [],
      annualLeaveLimit: 12,
      classes: [],
      classIncharges: [],
      subjectClasses: [],
      teacherAllocations: [],
      enabledSections: [],
      timetableSlots: [],
      bankAccounts: [],
      feeChallans: [],
      courseMaterials: [],
      courseTeacherStats: [],
      leaveRequests: [],
      passwordResetRequests: [],
      auditEvents: [],
      watchlist: [],
      broadcastSentAt: null,
      notifications: [],
      announcements: [],
      directory: [],
      platformLaunchDate: PLATFORM_LAUNCH_DATE,
      superAdminOverview: this.getSuperAdminOverview(),
      hxaiConfig: this.getHxAIConfig(),
      hxaiAccess: this.resolveHxAIAccess(undefined, 'superadmin'),
    };
  }

  public getSuperAdminOverview(): SuperAdminOverviewPayload {
    let activeSchools = 0;
    let lockedSchools = 0;
    let expiredSchools = 0;
    let totalTeachers = 0;
    let totalStudents = 0;

    const sessionCountsBySchool = new Map<string, number>();
    for (const sess of Object.values(this.sessionsState.sessions)) {
      if (sess.schoolId && sess.schoolId !== SUPERADMIN_SCHOOL_ID) {
        sessionCountsBySchool.set(sess.schoolId, (sessionCountsBySchool.get(sess.schoolId) || 0) + 1);
      }
    }

    const enriched: SchoolTenant[] = this.registry.schools.map((tenant) => {
      const store = this.getSchoolStore(tenant.id);
      const stats = store
        ? store.getStats()
        : { teacherCount: 0, studentCount: 0, activeSessions: 0, factoryResetDone: false };
      const block = getTenantBlockStatus(tenant);
      if (block.locked) lockedSchools++;
      else if (block.expired) expiredSchools++;
      else activeSchools++;

      totalTeachers += stats.teacherCount;
      totalStudents += stats.studentCount;

      return {
        ...tenant,
        teacherCount: stats.teacherCount,
        studentCount: stats.studentCount,
        activeSessions: sessionCountsBySchool.get(tenant.id) || 0,
        factoryResetDone: stats.factoryResetDone,
      };
    });

    return {
      schools: enriched,
      totals: {
        totalSchools: enriched.length,
        activeSchools,
        lockedSchools,
        expiredSchools,
        totalTeachers,
        totalStudents,
      },
      hxaiConfig: this.getHxAIConfig(),
      customerRequests: this.getCustomerRequests(),
      unseenCustomerCount: this.getCustomerRequests().filter((c) => !c.seenBySuperAdmin).length,
      demoRequests: this.getDemoRequests(),
      emailLogs: this.getEmailLogs().slice(0, 40),
      whatsappLogs: this.getWhatsAppLogs().slice(0, 60),
      otpBypassEnabled: this.getOtpBypassEnabled(),
      loginLockoutConfig: this.getLoginLockoutConfig(),
      lockedDevices: this.listLockedDevices(),
      brevoStatus: getBrevoStatus(),
      adsterraConfig: this.getAdsterraConfig(),
      vouchers: this.getVouchers(),
      platformQuota: this.getPlatformQuotaOverview(),
      activeModuleLaunch: this.getActiveModuleLaunch(),
      superAdminAccount: {
        id: this.registry.superAdmin.id,
        name: this.registry.superAdmin.name,
        rechargePhone: this.getRechargePhone(),
        rechargeMessage: this.getRechargeMessage(),
        contactEmail: this.getContactEmail(),
        monthlyPrice: this.getMonthlyPrice(),
        yearlyPrice: this.getYearlyPrice(),
        saasConfig: this.getSaasLandingConfig(),
        pricingFormula: this.getSaasPricingFormula(),
      },
    };
  }

  private maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    if (!local || !domain) return email;
    const head = local.slice(0, 2);
    return `${head}${'*'.repeat(Math.max(2, local.length - 2))}@${domain}`;
  }

  private generateOtpCode(): string {
    return String(crypto.randomInt(100000, 999999));
  }

  public async issueAndSendAdminOtp(
    tenant: SchoolTenant,
    gmailOpts?: { gmailAccessToken?: string; gmailFromEmail?: string }
  ): Promise<{
    otpCode: string;
    maskedEmail: string;
    emailLog: DispatchEmailLog;
  }> {
    const email = (tenant.adminEmail || `${tenant.adminId}@school.local`).trim().toLowerCase();
    const otpCode = this.generateOtpCode();
    if (!this.registry.adminOtps) this.registry.adminOtps = {};
    this.registry.adminOtps[tenant.id] = {
      otpHash: hashPassword(otpCode),
      expiresAtMs: Date.now() + 15 * 60 * 1000,
      email,
    };
    this.saveRegistry();

    const tpl = buildAdminOtpEmailHtml({
      brandName: this.getEmailBrandName(),
      schoolName: tenant.name,
      principalName: tenant.principalName,
      adminEmail: email,
      otpCode,
      logoUrl: tenant.logoUrl,
    });
    const sendRes = await sendEmailViaProvider({
      toEmail: email,
      subject: tpl.subject,
      htmlBody: tpl.htmlBody,
      textBody: tpl.textBody,
      gmailAccessToken: gmailOpts?.gmailAccessToken,
      gmailFromEmail: gmailOpts?.gmailFromEmail,
    });
    const emailLog = this.dispatchAccessEmail({
      toEmail: email,
      recipientName: tenant.principalName,
      recipientRole: 'admin',
      schoolName: tenant.name,
      schoolCode: tenant.code,
      subject: tpl.subject,
      bodySnippet: `2-Step OTP Code: ${otpCode} — Verify first-time email login and set custom password for ${tenant.name}.`,
      loginUrl: `/?school=${tenant.id}`,
      credentials: {
        loginIdOrEmail: email,
        schoolCode: tenant.code,
        otpCode,
      },
      provider: sendRes.provider,
      deliveredLive: sendRes.deliveredLive,
      deliveryNote:
        sendRes.error ||
        (sendRes.deliveredLive
          ? `Delivered live via ${sendRes.provider}`
          : 'Logged in Super Admin Outbox (connect Gmail or configure RESEND_API_KEY for live inbox delivery)'),
    });

    return {
      otpCode,
      maskedEmail: this.maskEmail(email),
      emailLog,
    };
  }

  public async authenticateLoginAsync(params: {
    userId: string;
    password: string;
    schoolId?: string;
  }): Promise<
    | { kind: 'superadmin' }
    | { kind: 'school_user'; tenant: SchoolTenant; store: MarkItStore; user: StoredUserRecord }
    | {
        kind: 'otp_required';
        tenant: SchoolTenant;
        email: string;
        maskedEmail: string;
        deliveredLive: boolean;
        provider?: string;
      }
    | { kind: 'blocked'; tenant: SchoolTenant; userRole: UserRole; expired: boolean; error: string }
    | { kind: 'fee_blocked'; tenant: SchoolTenant; feeNotice: StudentFeeLockNotice }
    | {
        kind: 'disambiguate';
        matchingSchools: Array<{ id: string; code: string; name: string }>;
      }
    | { kind: 'invalid' }
  > {
    const cleanId = params.userId.trim();
    const cleanPwd = params.password;
    if (!cleanId || !cleanPwd) return { kind: 'invalid' };

    // 1. Check Super Admin first (Hassan / Hassan@9)
    if (
      cleanId.toLowerCase() === this.registry.superAdmin.id.toLowerCase() &&
      verifyPassword(cleanPwd, this.registry.superAdmin.passwordHash)
    ) {
      return { kind: 'superadmin' };
    }

    const isEmail = cleanId.includes('@');
    const lowerId = cleanId.toLowerCase();

    const findMatchingUser = (
      tenant: SchoolTenant,
      store: MarkItStore
    ): StoredUserRecord | null => {
      let user = store.authenticateUser(cleanId, cleanPwd, { deferSave: true });
      if (!user && isEmail) {
        if (tenant.adminEmail && tenant.adminEmail.toLowerCase() === lowerId) {
          const admin = store.getUsers().find((u) => u.role === 'admin');
          if (admin && verifyPassword(cleanPwd, admin.passwordHash)) {
            user = admin;
          }
        }
        if (!user) {
          const found = store.getUsers().find((u) => u.email && u.email.toLowerCase() === lowerId);
          if (found && verifyPassword(cleanPwd, found.passwordHash)) {
            user = found;
          }
        }
      }
      return user;
    };

    // 2. Check target school if provided
    if (params.schoolId) {
      const tenant = this.getSchoolById(params.schoolId);
      if (!tenant) return { kind: 'invalid' };
      const store = this.getSchoolStore(tenant.id);
      if (!store) return { kind: 'invalid' };
      const user = findMatchingUser(tenant, store);
      if (!user) return { kind: 'invalid' };
      const block = getTenantBlockStatus(tenant);
      if (block.blocked) {
        return {
          kind: 'blocked',
          tenant,
          userRole: user.role,
          expired: block.expired,
          error: block.reason || 'School portal is locked.',
        };
      }
      const feeNotice = store.getStudentFeeLockStatus(user);
      if (feeNotice) {
        return { kind: 'fee_blocked', tenant, feeNotice };
      }
      store.authenticateUser(user.id, cleanPwd, { deferSave: false });
      if (user.role === 'admin' && tenant.adminPasswordVisible !== cleanPwd) {
        tenant.adminPasswordVisible = cleanPwd;
        this.saveRegistry();
      }
      return { kind: 'school_user', tenant, store, user };
    }

    // 3. Search across all registered schools
    const matches: Array<{
      tenant: SchoolTenant;
      store: MarkItStore;
      user: StoredUserRecord;
      block: ReturnType<typeof getTenantBlockStatus>;
    }> = [];

    for (const tenant of this.registry.schools) {
      const store = this.getSchoolStore(tenant.id);
      if (!store) continue;
      const user = findMatchingUser(tenant, store);
      if (user) {
        matches.push({
          tenant,
          store,
          user,
          block: getTenantBlockStatus(tenant),
        });
      }
    }

    if (matches.length === 0) return { kind: 'invalid' };
    if (matches.length > 1) {
      return {
        kind: 'disambiguate',
        matchingSchools: matches.map((m) => ({
          id: m.tenant.id,
          code: m.tenant.code,
          name: m.tenant.name,
        })),
      };
    }

    const single = matches[0];
    if (single.block.blocked) {
      return {
        kind: 'blocked',
        tenant: single.tenant,
        userRole: single.user.role,
        expired: single.block.expired,
        error: single.block.reason || 'School portal is locked.',
      };
    }
    const feeNotice = single.store.getStudentFeeLockStatus(single.user);
    if (feeNotice) {
      return { kind: 'fee_blocked', tenant: single.tenant, feeNotice };
    }
    single.store.authenticateUser(single.user.id, cleanPwd, { deferSave: false });
    if (single.user.role === 'admin' && single.tenant.adminPasswordVisible !== cleanPwd) {
      single.tenant.adminPasswordVisible = cleanPwd;
      this.saveRegistry();
    }
    return {
      kind: 'school_user',
      tenant: single.tenant,
      store: single.store,
      user: single.user,
    };
  }

  public verifyAdminOtpAndSetPassword(params: {
    email: string;
    schoolId?: string;
    otp: string;
    newPassword: string;
  }):
    | { kind: 'ok'; tenant: SchoolTenant; store: MarkItStore; user: StoredUserRecord }
    | { error: string } {
    const cleanEmail = params.email.trim().toLowerCase();
    const cleanOtp = params.otp.trim();
    const cleanPwd = params.newPassword.trim();
    if (!cleanEmail || !cleanOtp) {
      return { error: 'Email and 6-digit OTP verification code are required.' };
    }
    if (cleanPwd.length < 6) {
      return { error: 'New password must be at least 6 characters.' };
    }

    const tenant = params.schoolId
      ? this.getSchoolById(params.schoolId)
      : this.registry.schools.find(
          (s) => s.adminEmail && s.adminEmail.toLowerCase() === cleanEmail
        );
    if (!tenant) {
      return { error: 'Admin email / school account not found.' };
    }
    const block = getTenantBlockStatus(tenant);
    if (block.blocked) {
      return { error: block.reason || 'School portal is locked by Super Admin.' };
    }
    const pending = this.registry.adminOtps?.[tenant.id];
    if (!pending) {
      return { error: 'No active verification OTP found. Please sign in again or click Resend OTP.' };
    }
    if (Date.now() > pending.expiresAtMs) {
      return { error: 'Verification OTP has expired. Please click Resend OTP to get a fresh code.' };
    }
    if (!verifyPassword(cleanOtp, pending.otpHash)) {
      return { error: 'Incorrect 6-digit OTP code. Please check your email.' };
    }

    const store = this.getSchoolStore(tenant.id);
    if (!store) return { error: 'School database unavailable.' };
    const updatedAdmin = store.updateAdminCredentials({
      password: cleanPwd,
    });
    if (!updatedAdmin) return { error: 'Admin record missing.' };

    tenant.adminEmailVerified = true;
    tenant.mustChangePassword = false;
    tenant.adminPasswordVisible = cleanPwd;
    if (this.registry.adminOtps) {
      delete this.registry.adminOtps[tenant.id];
    }
    this.saveRegistry();
    return { kind: 'ok', tenant, store, user: updatedAdmin };
  }

  public async resendAdminOtp(params: {
    email: string;
    schoolId?: string;
    gmailAccessToken?: string;
    gmailFromEmail?: string;
  }): Promise<{ ok: true; maskedEmail: string; deliveredLive: boolean; provider?: string; error?: string } | { error: string }> {
    const cleanEmail = params.email.trim().toLowerCase();
    const tenant = params.schoolId
      ? this.getSchoolById(params.schoolId)
      : this.registry.schools.find(
          (s) => s.adminEmail && s.adminEmail.toLowerCase() === cleanEmail
        );
    if (!tenant || !tenant.adminEmail) {
      return { error: 'Admin email not found for this school.' };
    }
    const otpInfo = await this.issueAndSendAdminOtp(tenant, {
      gmailAccessToken: params.gmailAccessToken,
      gmailFromEmail: params.gmailFromEmail,
    });
    return {
      ok: true,
      maskedEmail: otpInfo.maskedEmail,
      deliveredLive: Boolean(otpInfo.emailLog.deliveredLive),
      provider: otpInfo.emailLog.provider,
    };
  }

  public exportLockedSchoolBackup(params: {
    userId: string;
    password: string;
    schoolId?: string;
  }): { filename: string; data: unknown } | { error: string } {
    const cleanId = params.userId.trim();
    const cleanPwd = params.password;
    if (!cleanId || !cleanPwd) {
      return { error: 'Admin email/ID and password are required to download backup.' };
    }
    const lowerId = cleanId.toLowerCase();
    const candidates = params.schoolId
      ? [this.getSchoolById(params.schoolId)].filter((s): s is SchoolTenant => Boolean(s))
      : this.registry.schools;
    for (const tenant of candidates) {
      const store = this.getSchoolStore(tenant.id);
      if (!store) continue;
      const admin = store.getUsers().find((u) => u.role === 'admin');
      if (!admin) continue;
      const idMatches =
        admin.id.toLowerCase() === lowerId ||
        (tenant.adminEmail && tenant.adminEmail.toLowerCase() === lowerId);
      if (idMatches && verifyPassword(cleanPwd, admin.passwordHash)) {
        const snapshot = store.exportStateSnapshot();
        return {
          filename: `${tenant.code || tenant.id}-backup-${getTodayDateKey()}.json`,
          data: {
            exportedAt: new Date().toISOString(),
            school: {
              id: tenant.id,
              code: tenant.code,
              name: tenant.name,
              principalName: tenant.principalName,
              adminEmail: tenant.adminEmail,
            },
            snapshot,
          },
        };
      }
    }
    return { error: 'Invalid Admin credentials for backup download.' };
  }

  public resolveForgotPasswordTarget(
    userIdInput: string,
    schoolId?: string
  ):
    | { ok: true; tenant: SchoolTenant; store: MarkItStore }
    | { disambiguate: Array<{ id: string; code: string; name: string }> }
    | { error: string } {
    const cleanId = userIdInput.trim();
    if (!cleanId) return { error: 'Please enter your User ID.' };
    if (cleanId.toLowerCase() === this.registry.superAdmin.id.toLowerCase()) {
      return { error: 'Super Admin password cannot be reset via forgot-password form.' };
    }
    if (schoolId) {
      const tenant = this.getSchoolById(schoolId);
      const store = tenant ? this.getSchoolStore(tenant.id) : null;
      if (!tenant || !store || !store.getUserById(cleanId)) {
        return { error: `No account found with ID "${cleanId}" in selected school.` };
      }
      return { ok: true, tenant, store };
    }
    const matches: Array<{ tenant: SchoolTenant; store: MarkItStore }> = [];
    for (const tenant of this.registry.schools) {
      const store = this.getSchoolStore(tenant.id);
      if (store && store.getUserById(cleanId)) {
        matches.push({ tenant, store });
      }
    }
    if (matches.length === 0) {
      return { error: `No account found with ID "${cleanId}". Please check your User ID.` };
    }
    if (matches.length > 1) {
      return {
        disambiguate: matches.map((m) => ({
          id: m.tenant.id,
          code: m.tenant.code,
          name: m.tenant.name,
        })),
      };
    }
    return { ok: true, tenant: matches[0].tenant, store: matches[0].store };
  }

  public saveSession(session: PersistedSession) {
    const keys = Object.keys(this.sessionsState.sessions);
    if (keys.length > 300) {
      const sorted = keys
        .map((k) => [k, this.sessionsState.sessions[k].createdAt] as const)
        .sort((a, b) => a[1] - b[1]);
      for (let i = 0; i < sorted.length - 220; i++) {
        delete this.sessionsState.sessions[sorted[i][0]];
      }
    }
    this.sessionsState.sessions[session.token] = session;
    if (session.deviceId && session.schoolId && session.schoolId !== SUPERADMIN_SCHOOL_ID) {
      const cleanDev = session.deviceId.trim().slice(0, 128);
      if (cleanDev) {
        this.sessionsState.deviceBindings[cleanDev] = {
          deviceId: cleanDev,
          userId: session.userId,
          schoolId: session.schoolId,
          updatedAt: Date.now(),
        };
      }
    }
    this.saveGlobalSessions();
  }

  public getSession(token: string): PersistedSession | undefined {
    return this.sessionsState.sessions[token];
  }

  public updateSessionDate(token: string, dateKey: string) {
    const sess = this.sessionsState.sessions[token];
    if (sess && sess.dateKey !== dateKey) {
      sess.dateKey = dateKey;
      this.saveGlobalSessions();
    }
  }

  public deleteSession(token: string) {
    if (this.sessionsState.sessions[token]) {
      delete this.sessionsState.sessions[token];
      this.saveGlobalSessions();
    }
  }

  public clearDeviceBinding(deviceId: string) {
    const cleanDev = deviceId.trim().slice(0, 128);
    if (!cleanDev) return;
    if (this.sessionsState.deviceBindings[cleanDev]) {
      delete this.sessionsState.deviceBindings[cleanDev];
      this.saveGlobalSessions();
    }
  }

  public getDeviceBinding(deviceId: string) {
    const cleanDev = deviceId.trim().slice(0, 128);
    return cleanDev ? this.sessionsState.deviceBindings[cleanDev] || null : null;
  }

  public registerDeviceUser(deviceId: string, userId: string, schoolId: string) {
    const cleanDev = deviceId.trim().slice(0, 128);
    if (!cleanDev || !userId || !schoolId || schoolId === SUPERADMIN_SCHOOL_ID) return;
    this.sessionsState.deviceBindings[cleanDev] = {
      deviceId: cleanDev,
      userId,
      schoolId,
      updatedAt: Date.now(),
    };
    this.saveGlobalSessions();
  }

  public countBoundDevicesForUser(schoolId: string, userId: string): number {
    const target = userId.trim().toLowerCase();
    if (!schoolId || !target) return 0;
    let count = 0;
    for (const binding of Object.values(this.sessionsState.deviceBindings)) {
      if (binding.schoolId === schoolId && binding.userId.toLowerCase() === target) {
        count += 1;
      }
    }
    return count;
  }

  public getDeviceNotifications(deviceId: string, userId: string) {
    const cleanDev = deviceId.trim().slice(0, 128);
    const binding = this.sessionsState.deviceBindings[cleanDev];
    if (!binding) {
      return { authorized: false, activeUserId: null, notifications: [] };
    }
    const tenant = this.getSchoolById(binding.schoolId);
    if (!tenant || getTenantBlockStatus(tenant).blocked) {
      return { authorized: false, activeUserId: null, notifications: [] };
    }
    const store = this.getSchoolStore(tenant.id);
    if (!store) {
      return { authorized: false, activeUserId: null, notifications: [] };
    }
    const user = store.getUserById(binding.userId);
    const reqLower = userId.trim().toLowerCase();
    const boundLower = binding.userId.toLowerCase();
    const adminAliasOk =
      user?.role === 'admin' &&
      (reqLower === boundLower ||
        (tenant.id === DEFAULT_PRIMARY_SCHOOL_ID && (reqLower === 'admin' || reqLower === 'principal')));
    if (boundLower !== reqLower && !adminAliasOk) {
      return { authorized: false, activeUserId: binding.userId, notifications: [] };
    }
    const ws = store.getWorkspaceForUser(user || {
      id: binding.userId,
      role: 'student',
      name: binding.userId,
      className: '',
      sectionCode: '',
      passwordHash: null,
    }, undefined, undefined, { includeYearAnalytics: false });
    const unread = (ws.notifications || []).filter((n) => !n.read).slice(0, 20);
    const effectiveLogo = (store.getSchoolLogo() || tenant.logoUrl || '').trim();
    const logoTag = effectiveLogo
      ? `${effectiveLogo.length}-${effectiveLogo.slice(12, 24).replace(/[^a-zA-Z0-9]/g, '')}-${effectiveLogo.slice(-12).replace(/[^a-zA-Z0-9]/g, '')}`
      : '';
    const schoolLogoUrl = effectiveLogo
      ? `/api/device/school-logo?schoolId=${encodeURIComponent(tenant.id)}&v=${logoTag}`
      : '/assets/markit-logo.jpg';
    return {
      authorized: true,
      activeUserId: binding.userId,
      schoolId: tenant.id,
      schoolName: tenant.name,
      schoolLogoUrl,
      hasCustomLogo: Boolean(effectiveLogo),
      notifications: unread,
    };
  }

  public redirectSchoolSessionUserIds(schoolId: string, redirectMap: Map<string, string>) {
    let changed = false;
    for (const sess of Object.values(this.sessionsState.sessions)) {
      if (sess.schoolId === schoolId) {
        const nextId = redirectMap.get(sess.userId.toLowerCase());
        if (nextId) {
          sess.userId = nextId;
          changed = true;
        }
      }
    }
    for (const b of Object.values(this.sessionsState.deviceBindings)) {
      if (b.schoolId === schoolId) {
        const nextId = redirectMap.get(b.userId.toLowerCase());
        if (nextId) {
          b.userId = nextId;
          changed = true;
        }
      }
    }
    if (changed) this.saveGlobalSessions();
  }

  public evictNonAdminSchoolSessions(schoolId: string, store: MarkItStore) {
    const admin = store.getAdminUser();
    const adminIds = new Set(
      [admin?.id || 'admin', ...(admin?.previousIds || [])].map((s) => s.toLowerCase())
    );
    let changed = false;
    for (const [tok, sess] of Object.entries(this.sessionsState.sessions)) {
      if (sess.schoolId === schoolId && !adminIds.has(sess.userId.toLowerCase())) {
        delete this.sessionsState.sessions[tok];
        changed = true;
      }
    }
    for (const [devId, binding] of Object.entries(this.sessionsState.deviceBindings)) {
      if (binding.schoolId === schoolId && !adminIds.has(binding.userId.toLowerCase())) {
        delete this.sessionsState.deviceBindings[devId];
        changed = true;
      }
    }
    if (changed) this.saveGlobalSessions();
  }

  public evictSingleSchoolUserSessions(schoolId: string, userId: string) {
    const targetLower = userId.trim().toLowerCase();
    let changed = false;
    for (const [tok, sess] of Object.entries(this.sessionsState.sessions)) {
      if (sess.schoolId === schoolId && sess.userId.toLowerCase() === targetLower) {
        delete this.sessionsState.sessions[tok];
        changed = true;
      }
    }
    for (const [devId, binding] of Object.entries(this.sessionsState.deviceBindings)) {
      if (binding.schoolId === schoolId && binding.userId.toLowerCase() === targetLower) {
        delete this.sessionsState.deviceBindings[devId];
        changed = true;
      }
    }
    if (changed) this.saveGlobalSessions();
  }

  public updateSchoolLogo(schoolId: string, logoUrl?: string) {
    const tenant = this.getSchoolById(schoolId);
    if (!tenant) return;
    tenant.logoUrl = logoUrl || undefined;
    this.saveRegistry();
  }

  public evictAllSchoolSessions(schoolId: string) {
    let changed = false;
    for (const [tok, sess] of Object.entries(this.sessionsState.sessions)) {
      if (sess.schoolId === schoolId) {
        delete this.sessionsState.sessions[tok];
        changed = true;
      }
    }
    for (const [devId, binding] of Object.entries(this.sessionsState.deviceBindings)) {
      if (binding.schoolId === schoolId) {
        delete this.sessionsState.deviceBindings[devId];
        changed = true;
      }
    }
    if (changed) this.saveGlobalSessions();
  }

  public async createSchool(params: {
    name: string;
    code?: string;
    principalName?: string;
    adminId?: string;
    adminPassword?: string;
    adminEmail?: string;
    adminPhone?: string;
    logoUrl?: string;
    planType: SchoolPlanType;
    customDays?: number;
    maxStudents?: number;
    maxTeachers?: number;
    seedMode?: 'empty' | 'demo';
    storageLimitMb?: number;
    enabledModules?: SchoolModuleKey[];
    customFirebaseConfig?: SchoolFirebaseConfig | null;
    cloudDbConfig?: SchoolCloudDbConfig | null;
    multiCampusEnabled?: boolean;
    parentSchoolId?: string;
    branchLabel?: string;
    maxCampuses?: number;
    gmailAccessToken?: string;
    gmailFromEmail?: string;
  }): Promise<{ school: SchoolTenant; emailLog?: DispatchEmailLog } | { error: string }> {
    const cleanName = params.name.trim();
    const rawEmailOrId = (params.adminEmail || params.adminId || '').trim();
    const isEmail = rawEmailOrId.includes('@') && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmailOrId);
    const cleanEmail = isEmail ? rawEmailOrId.toLowerCase() : undefined;
    const cleanAdminId =
      (params.adminId || '').trim() ||
      (isEmail ? rawEmailOrId.split('@')[0]?.replace(/[^a-zA-Z0-9._-]/g, '') : rawEmailOrId) ||
      `admin`;
    const cleanPhone = (params.adminPhone || '').trim() || undefined;
    const cleanPrincipal =
      (params.principalName || '').trim() || (cleanEmail ? cleanEmail.split('@')[0] : 'Principal');
    const cleanPassword =
      (params.adminPassword || '').trim() || `MK@${crypto.randomInt(1000, 9999)}`;
    const cleanLogo = params.logoUrl?.trim() || undefined;

    if (cleanName.length < 2) return { error: 'School name is required (at least 2 characters).' };
    if (!cleanAdminId || cleanAdminId.length < 2) {
      return { error: 'Admin ID or Email is required (at least 2 characters).' };
    }
    if (
      cleanEmail &&
      this.registry.schools.some(
        (s) => s.adminEmail && s.adminEmail.toLowerCase() === cleanEmail
      )
    ) {
      return { error: `Email "${cleanEmail}" is already assigned to another school Admin.` };
    }
    if (cleanAdminId.toLowerCase() === this.registry.superAdmin.id.toLowerCase()) {
      return { error: 'That ID is reserved for Super Admin.' };
    }
    if (cleanPassword.length < 4) {
      return { error: 'Admin password must be at least 4 characters.' };
    }

    const baseSlug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 20) || 'school';
    const schoolId = `school-${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
    const cleanCode =
      params.code?.trim().toUpperCase().slice(0, 16) ||
      `MK-${String(this.registry.schools.length + 1).padStart(2, '0')}`;

    if (this.registry.schools.some((s) => s.code.toLowerCase() === cleanCode.toLowerCase())) {
      return { error: `School code "${cleanCode}" is already used.` };
    }

    const nowIso = new Date().toISOString();
    const expiresAt = computePlanExpiresAt(params.planType, params.customDays);
    const validModSet = new Set(ALL_SCHOOL_MODULE_KEYS);
    const normalizedModules = Array.isArray(params.enabledModules)
      ? Array.from(
          new Set(
            params.enabledModules
              .map((m) => String(m || '').trim() as SchoolModuleKey)
              .filter((m) => validModSet.has(m))
          )
        )
      : undefined;
    if (normalizedModules && normalizedModules.length === 0) {
      return { error: 'Select at least one active module for this school.' };
    }

    const tenant: SchoolTenant = {
      id: schoolId,
      code: cleanCode,
      name: cleanName,
      principalName: cleanPrincipal,
      adminId: cleanAdminId,
      adminPasswordVisible: cleanPassword,
      adminEmail: cleanEmail,
      adminPhone: cleanPhone,
      adminEmailVerified: true,
      mustChangePassword: false,
      logoUrl: cleanLogo,
      planType: params.planType,
      startsAt: nowIso,
      expiresAt,
      isLocked: false,
      maxStudents:
        params.maxStudents !== undefined && Number.isFinite(Number(params.maxStudents)) && Number(params.maxStudents) >= 0
          ? Math.round(Number(params.maxStudents))
          : 0,
      maxTeachers:
        params.maxTeachers !== undefined && Number.isFinite(Number(params.maxTeachers)) && Number(params.maxTeachers) >= 0
          ? Math.round(Number(params.maxTeachers))
          : 0,
      storageLimitMb:
        params.storageLimitMb !== undefined && Number.isFinite(Number(params.storageLimitMb)) && Number(params.storageLimitMb) >= 10
          ? Math.round(Number(params.storageLimitMb))
          : 250,
      createdAt: nowIso,
      ...(normalizedModules ? { enabledModules: normalizedModules } : {}),
      ...(params.multiCampusEnabled ? { multiCampusEnabled: true } : {}),
      ...(params.parentSchoolId ? { parentSchoolId: params.parentSchoolId } : {}),
      ...(params.branchLabel ? { branchLabel: params.branchLabel.trim().slice(0, 60) } : {}),
      ...(params.maxCampuses !== undefined && Number.isFinite(Number(params.maxCampuses))
        ? { maxCampuses: Math.max(1, Math.min(50, Math.round(Number(params.maxCampuses)))) }
        : params.multiCampusEnabled
          ? { maxCampuses: 5 }
          : {}),
    };

    const store = new MarkItStore({
      persistence: this.createSchoolPersistence(schoolId),
      adminPasscode: '',
      seedMode: params.seedMode === 'demo' ? 'demo' : 'empty',
      schoolId,
      schoolName: cleanName,
      schoolCode: cleanCode,
      initialAdmin: {
        adminId: cleanAdminId,
        principalName: cleanPrincipal,
        passwordHash: hashPassword(cleanPassword),
      },
    });

    if (cleanLogo) {
      store.setSchoolLogo(cleanLogo, cleanAdminId);
    }

    const adminUser = store.getUsers().find((u) => u.role === 'admin');
    if (adminUser && cleanEmail) {
      adminUser.email = cleanEmail;
    }

    this.schoolStores.set(schoolId, store);
    this.registry.schools.push(tenant);
    if (params.cloudDbConfig?.enabled) {
      this.updateSchoolCloudDbConfig(schoolId, params.cloudDbConfig);
    } else if (params.customFirebaseConfig?.enabled && params.customFirebaseConfig.projectId?.trim()) {
      this.updateSchoolFirebaseConfig(schoolId, params.customFirebaseConfig);
    } else {
      this.saveRegistry();
    }

    return { school: tenant };
  }

  public async sendCustomAccessEmail(params: {
    toEmail: string;
    recipientName: string;
    schoolId?: string;
    customSubject?: string;
    customMessage?: string;
    gmailAccessToken?: string;
    gmailFromEmail?: string;
  }): Promise<DispatchEmailLog> {
    const targetSchool = params.schoolId ? this.getSchoolById(params.schoolId) : undefined;
    const brandName = this.getEmailBrandName();
    const schoolName = targetSchool?.name || brandName;
    const schoolCode = targetSchool?.code || 'CAMPUS';
    const cleanTo = params.toEmail.trim().toLowerCase();
    const cleanName = params.recipientName.trim() || 'Campus Member';
    const subject = params.customSubject?.trim() || `${brandName} Notification`;
    const bodySnippet =
      params.customMessage?.trim() ||
      `Access credentials dispatched for ${schoolName}. Sign in using your email and password to manage your portal.`;

    const tpl = buildManualDispatchEmailHtml({
      brandName,
      schoolName,
      schoolCode,
      recipientName: cleanName,
      toEmail: cleanTo,
      subject,
      bodyText: bodySnippet,
      logoUrl: targetSchool?.logoUrl,
    });

    const sendRes = await sendEmailViaProvider({
      toEmail: cleanTo,
      toName: cleanName,
      subject: tpl.subject,
      htmlBody: tpl.htmlBody,
      textBody: tpl.textBody,
      senderName: targetSchool ? schoolName : brandName,
      gmailAccessToken: params.gmailAccessToken,
      gmailFromEmail: params.gmailFromEmail,
    });

    return this.dispatchAccessEmail({
      toEmail: cleanTo,
      recipientName: cleanName,
      recipientRole: 'admin',
      schoolName,
      schoolCode,
      subject: tpl.subject,
      bodySnippet,
      loginUrl: `/?school=${targetSchool?.id || ''}`,
      credentials: {
        loginIdOrEmail: cleanTo,
        schoolCode,
      },
      provider: sendRes.provider,
      deliveredLive: sendRes.deliveredLive,
      deliveryNote:
        sendRes.error ||
        (sendRes.deliveredLive
          ? `Delivered live via ${sendRes.provider}`
          : 'Logged in Outbox (configure Brevo API key in Brevo Config tab for live delivery)'),
    });
  }

  public updateBrevoConfig(params: {
    apiKey?: string;
    senderEmail?: string;
    senderName?: string;
    whatsappSenderNumber?: string;
    whatsappTemplateId?: string;
  }) {
    const prev = this.registry.brevoConfig || {};
    const nextApiKey =
      typeof params.apiKey === 'string' && params.apiKey.trim() && !params.apiKey.includes('••••')
        ? params.apiKey.trim()
        : prev.apiKey || '';
    this.registry.brevoConfig = {
      apiKey: nextApiKey,
      senderEmail:
        typeof params.senderEmail === 'string' ? params.senderEmail.trim() : prev.senderEmail || '',
      senderName:
        typeof params.senderName === 'string' && params.senderName.trim()
          ? params.senderName.trim()
          : prev.senderName || 'MarkIt Campus',
      whatsappSenderNumber:
        typeof params.whatsappSenderNumber === 'string'
          ? params.whatsappSenderNumber.trim()
          : prev.whatsappSenderNumber || '',
      whatsappTemplateId:
        typeof params.whatsappTemplateId === 'string'
          ? params.whatsappTemplateId.trim()
          : prev.whatsappTemplateId || '',
    };
    this.saveRegistry();
    return saveRootBrevoConfig(params);
  }

  private demoAdSessions = new Map<string, { startedAt: number; requiredSec: number; expiresAt: number }>();
  private demoAdTokens = new Map<string, { expiresAt: number }>();

  private pruneDemoAdStores() {
    const now = Date.now();
    for (const [k, v] of this.demoAdSessions.entries()) {
      if (v.expiresAt <= now) this.demoAdSessions.delete(k);
    }
    for (const [k, v] of this.demoAdTokens.entries()) {
      if (v.expiresAt <= now) this.demoAdTokens.delete(k);
    }
    if (this.demoAdSessions.size > 5000) {
      const oldest = this.demoAdSessions.keys().next().value;
      if (oldest) this.demoAdSessions.delete(oldest);
    }
    if (this.demoAdTokens.size > 5000) {
      const oldest = this.demoAdTokens.keys().next().value;
      if (oldest) this.demoAdTokens.delete(oldest);
    }
  }

  public getAdsterraConfig(): AdsterraConfig {
    const def = createDefaultAdsterraConfig();
    const raw = this.registry.adsterraConfig;
    if (!raw) return { ...def, videoAdUrl: '', videoWatchDurationSec: 15 };
    const dur = Number(raw.watchDurationSec);
    const vDur = Number(raw.videoWatchDurationSec);
    const storedDirect = typeof raw.directLinkUrl === 'string' ? raw.directLinkUrl.trim() : '';
    const storedScript = typeof raw.scriptUrl === 'string' ? raw.scriptUrl.trim() : '';
    const storedKey = typeof raw.scriptKey === 'string' ? raw.scriptKey.trim() : '';
    const storedVideo = typeof raw.videoAdUrl === 'string' ? raw.videoAdUrl.trim() : '';
    const admobSectionUninitialized = raw.admobAppId === undefined && raw.admobEnabled === undefined;
    const oldAppIds = new Set([
      'ca-app-pub-7139692476555096~6322559248',
      'ca-app-pub-7139692476555096~4067046511',
      'ca-app-pub-7139692476555096~5138545486',
    ]);
    const oldUnitIds = new Set([
      'ca-app-pub-7139692476555096/4276889953',
      'ca-app-pub-7139692476555096/3835285604',
      'ca-app-pub-7139692476555096/2863792742',
    ]);
    const hasOldId = (val: string, set: Set<string>) =>
      val
        .split(',')
        .map((s) => s.trim())
        .some((s) => s && set.has(s));

    let admobAppId = admobSectionUninitialized
      ? def.admobAppId || ''
      : typeof raw.admobAppId === 'string'
        ? raw.admobAppId.trim()
        : '';
    if (admobAppId && hasOldId(admobAppId, oldAppIds)) {
      admobAppId = def.admobAppId || '';
    }
    let admobRewardedUnitId = admobSectionUninitialized
      ? def.admobRewardedUnitId || ''
      : typeof raw.admobRewardedUnitId === 'string'
        ? raw.admobRewardedUnitId.trim()
        : '';
    if (admobRewardedUnitId && hasOldId(admobRewardedUnitId, oldUnitIds)) {
      admobRewardedUnitId = def.admobRewardedUnitId || '';
    }
    let admobBannerUnitId = admobSectionUninitialized
      ? def.admobBannerUnitId || ''
      : typeof raw.admobBannerUnitId === 'string'
        ? raw.admobBannerUnitId.trim()
        : '';
    if (admobBannerUnitId && hasOldId(admobBannerUnitId, oldUnitIds)) {
      admobBannerUnitId = def.admobBannerUnitId || '';
    }
    let admobAppOpenUnitId =
      typeof raw.admobAppOpenUnitId === 'string'
        ? raw.admobAppOpenUnitId.trim()
        : def.admobAppOpenUnitId || '';
    if (admobAppOpenUnitId && hasOldId(admobAppOpenUnitId, oldUnitIds)) {
      admobAppOpenUnitId = def.admobAppOpenUnitId || '';
    }
    const admobNativeUnitId =
      admobSectionUninitialized
        ? def.admobNativeUnitId || ''
        : typeof raw.admobNativeUnitId === 'string' && raw.admobNativeUnitId.trim()
          ? raw.admobNativeUnitId.trim()
          : def.admobNativeUnitId || '';
    const admobWebPublisherId = typeof raw.admobWebPublisherId === 'string' ? raw.admobWebPublisherId.trim() : '';
    const admobWebRewardedSlot = typeof raw.admobWebRewardedSlot === 'string' ? raw.admobWebRewardedSlot.trim() : '';
    const admobWebBannerSlot = typeof raw.admobWebBannerSlot === 'string' ? raw.admobWebBannerSlot.trim() : '';
    const mixMode: AdNetworkMixMode =
      raw.adNetworkMixMode === 'mix' ||
      raw.adNetworkMixMode === 'admob_first' ||
      raw.adNetworkMixMode === 'adsterra_first' ||
      raw.adNetworkMixMode === 'smart_pk_yield'
        ? raw.adNetworkMixMode
        : 'smart_pk_yield';
    const hasCustomSource = Boolean(
      storedDirect ||
        storedScript ||
        storedVideo ||
        admobRewardedUnitId ||
        admobBannerUnitId ||
        admobAppOpenUnitId ||
        admobWebRewardedSlot ||
        admobWebBannerSlot
    );
    return {
      enabled: Boolean(raw.enabled),
      requireAdForDemo: raw.requireAdForDemo !== false,
      blockAdultAds: raw.blockAdultAds !== false,
      directLinkUrl: hasCustomSource ? storedDirect : def.directLinkUrl,
      scriptKey: hasCustomSource ? storedKey : def.scriptKey,
      scriptUrl: hasCustomSource ? storedScript : def.scriptUrl,
      videoAdUrl: storedVideo,
      watchDurationSec: Number.isFinite(dur) ? Math.min(180, Math.max(5, Math.round(dur))) : 15,
      videoWatchDurationSec: Number.isFinite(vDur) ? Math.min(180, Math.max(5, Math.round(vDur))) : 15,
      admobEnabled: admobSectionUninitialized ? Boolean(def.admobEnabled) : Boolean(raw.admobEnabled),
      admobAppId,
      admobRewardedUnitId,
      admobBannerUnitId,
      admobAppOpenUnitId,
      admobNativeUnitId,
      admobWebPublisherId,
      admobWebRewardedSlot,
      admobWebBannerSlot,
      saasMixAdsEnabled: raw.saasMixAdsEnabled !== false,
      adNetworkMixMode: mixMode,
      updatedAt: raw.updatedAt,
    };
  }

  public getPublicAdsterraConfig(): PublicAdsterraConfig {
    const cfg = this.getAdsterraConfig();
    const hasAdMobRewarded = Boolean(
      cfg.admobEnabled &&
        (cfg.admobRewardedUnitId || cfg.admobAppOpenUnitId || (cfg.admobWebPublisherId && cfg.admobWebRewardedSlot))
    );
    const hasAdMobAny = Boolean(
      cfg.admobEnabled &&
        (cfg.admobRewardedUnitId ||
          cfg.admobBannerUnitId ||
          cfg.admobAppOpenUnitId ||
          cfg.admobNativeUnitId ||
          (cfg.admobWebPublisherId && (cfg.admobWebBannerSlot || cfg.admobWebRewardedSlot)))
    );
    const hasSource = Boolean(cfg.directLinkUrl || cfg.scriptUrl || cfg.videoAdUrl || hasAdMobAny);
    return {
      ...cfg,
      activeGate: Boolean(cfg.enabled && cfg.requireAdForDemo && hasSource),
      hasAdMobRewarded,
    };
  }

  public updateAdsterraConfig(params: {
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
    adNetworkMixMode?: AdNetworkMixMode;
  }): { ok: true; config: AdsterraConfig } | { error: string } {
    const prev = this.getAdsterraConfig();
    const blockAdultAds =
      typeof params.blockAdultAds === 'boolean' ? params.blockAdultAds : prev.blockAdultAds;
    const nextDirectRaw =
      typeof params.directLinkUrl === 'string' ? params.directLinkUrl : prev.directLinkUrl;
    const nextScriptRaw =
      typeof params.scriptUrl === 'string' ? params.scriptUrl : prev.scriptUrl || '';
    const nextVideoRaw =
      typeof params.videoAdUrl === 'string' ? params.videoAdUrl : prev.videoAdUrl || '';
    const directCheck = validateAdsterraUrl(nextDirectRaw, 'Adsterra Direct Link URL', blockAdultAds);
    if ('error' in directCheck) return directCheck;
    const scriptCheck = validateAdsterraUrl(nextScriptRaw, 'Adsterra Script URL', blockAdultAds);
    if ('error' in scriptCheck) return scriptCheck;
    const videoCheck = validateAdsterraUrl(nextVideoRaw, 'Video Ad URL', blockAdultAds);
    if ('error' in videoCheck) return videoCheck;

    const admobAppCheck = validateAdMobAppId(
      typeof params.admobAppId === 'string' ? params.admobAppId : prev.admobAppId || ''
    );
    if ('error' in admobAppCheck) return admobAppCheck;

    const admobRewardedCheck = validateAdMobUnitId(
      typeof params.admobRewardedUnitId === 'string'
        ? params.admobRewardedUnitId
        : prev.admobRewardedUnitId || '',
      'AdMob Rewarded Ad Unit ID'
    );
    if ('error' in admobRewardedCheck) return admobRewardedCheck;

    const admobBannerCheck = validateAdMobUnitId(
      typeof params.admobBannerUnitId === 'string'
        ? params.admobBannerUnitId
        : prev.admobBannerUnitId || '',
      'AdMob Banner Ad Unit ID'
    );
    if ('error' in admobBannerCheck) return admobBannerCheck;

    const admobAppOpenCheck = validateAdMobUnitId(
      typeof params.admobAppOpenUnitId === 'string'
        ? params.admobAppOpenUnitId
        : prev.admobAppOpenUnitId || '',
      'AdMob App Open Unit ID'
    );
    if ('error' in admobAppOpenCheck) return admobAppOpenCheck;

    const admobNativeCheck = validateAdMobUnitId(
      typeof params.admobNativeUnitId === 'string'
        ? params.admobNativeUnitId
        : prev.admobNativeUnitId || '',
      'AdMob Native Ad Unit ID'
    );
    if ('error' in admobNativeCheck) return admobNativeCheck;

    const webPubCheck = validateAdSensePublisherId(
      typeof params.admobWebPublisherId === 'string'
        ? params.admobWebPublisherId
        : prev.admobWebPublisherId || ''
    );
    if ('error' in webPubCheck) return webPubCheck;

    const webRewardedCheck = validateWebAdSlot(
      typeof params.admobWebRewardedSlot === 'string'
        ? params.admobWebRewardedSlot
        : prev.admobWebRewardedSlot || '',
      'Web Rewarded Slot / GPT Path'
    );
    if ('error' in webRewardedCheck) return webRewardedCheck;

    const webBannerCheck = validateWebAdSlot(
      typeof params.admobWebBannerSlot === 'string'
        ? params.admobWebBannerSlot
        : prev.admobWebBannerSlot || '',
      'Web Banner Slot / GPT Path'
    );
    if ('error' in webBannerCheck) return webBannerCheck;

    const rawScriptKey =
      typeof params.scriptKey === 'string' ? params.scriptKey.trim() : prev.scriptKey || '';
    if (rawScriptKey && !/^[a-zA-Z0-9_-]{4,120}$/.test(rawScriptKey)) {
      return { error: 'Adsterra Zone / Script Key can only contain letters, numbers, hyphens, and underscores.' };
    }
    const rawDur =
      typeof params.watchDurationSec === 'number' && Number.isFinite(params.watchDurationSec)
        ? params.watchDurationSec
        : prev.watchDurationSec;
    const rawVideoDur =
      typeof params.videoWatchDurationSec === 'number' && Number.isFinite(params.videoWatchDurationSec)
        ? params.videoWatchDurationSec
        : prev.videoWatchDurationSec ?? prev.watchDurationSec;
    const nextMixMode: AdNetworkMixMode =
      params.adNetworkMixMode === 'mix' ||
      params.adNetworkMixMode === 'admob_first' ||
      params.adNetworkMixMode === 'adsterra_first' ||
      params.adNetworkMixMode === 'smart_pk_yield'
        ? params.adNetworkMixMode
        : prev.adNetworkMixMode || 'smart_pk_yield';

    const next: AdsterraConfig = {
      enabled: typeof params.enabled === 'boolean' ? params.enabled : prev.enabled,
      requireAdForDemo:
        typeof params.requireAdForDemo === 'boolean' ? params.requireAdForDemo : prev.requireAdForDemo,
      blockAdultAds,
      directLinkUrl: directCheck.url,
      scriptKey: rawScriptKey,
      scriptUrl: scriptCheck.url,
      videoAdUrl: videoCheck.url,
      watchDurationSec: Math.min(180, Math.max(5, Math.round(rawDur || 15))),
      videoWatchDurationSec: Math.min(180, Math.max(5, Math.round(rawVideoDur || 15))),
      admobEnabled:
        typeof params.admobEnabled === 'boolean' ? params.admobEnabled : Boolean(prev.admobEnabled),
      admobAppId: admobAppCheck.value,
      admobRewardedUnitId: admobRewardedCheck.value,
      admobBannerUnitId: admobBannerCheck.value,
      admobAppOpenUnitId: admobAppOpenCheck.value,
      admobNativeUnitId: admobNativeCheck.value,
      admobWebPublisherId: webPubCheck.value,
      admobWebRewardedSlot: webRewardedCheck.value,
      admobWebBannerSlot: webBannerCheck.value,
      saasMixAdsEnabled:
        typeof params.saasMixAdsEnabled === 'boolean'
          ? params.saasMixAdsEnabled
          : prev.saasMixAdsEnabled !== false,
      adNetworkMixMode: nextMixMode,
      updatedAt: new Date().toISOString(),
    };
    this.registry.adsterraConfig = next;
    this.saveRegistry();
    return { ok: true, config: next };
  }

  private getDemoAdSigningSecret(): string {
    return (
      process.env.DEMO_AD_SECRET ||
      process.env.SESSION_SECRET ||
      process.env.BREVO_API_KEY ||
      this.registry.superAdmin?.passwordHash ||
      'markit-demo-ad-signing-v1'
    );
  }

  private signDemoAdPayload(payload: string): string {
    return crypto
      .createHmac('sha256', this.getDemoAdSigningSecret())
      .update(payload)
      .digest('base64url');
  }

  private verifySignedDemoAdToken(raw: string): string | null {
    const idx = raw.lastIndexOf('.');
    if (idx <= 0) return null;
    const payload = raw.slice(0, idx);
    const sig = raw.slice(idx + 1);
    const expected = this.signDemoAdPayload(payload);
    try {
      const a = Buffer.from(sig);
      const b = Buffer.from(expected);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
      return payload;
    } catch {
      return null;
    }
  }

  public startDemoAdWatch(): { sessionId: string; requiredSec: number; expiresAt: string; hasVideo: boolean } {
    this.pruneDemoAdStores();
    const cfg = this.getPublicAdsterraConfig();
    const hasVideo = Boolean(cfg.videoAdUrl && cfg.videoAdUrl.trim());
    const activeDuration = hasVideo
      ? Math.min(180, Math.max(5, Number(cfg.videoWatchDurationSec || cfg.watchDurationSec || 15)))
      : Math.min(180, Math.max(5, Number(cfg.watchDurationSec || 15)));
    const requiredSec = cfg.activeGate ? activeDuration : 5;
    const now = Date.now();
    const expiresAt = now + 15 * 60_000;
    const nonce = crypto.randomBytes(10).toString('hex');
    const payload = Buffer.from(JSON.stringify({ s: now, r: requiredSec, e: expiresAt, n: nonce })).toString('base64url');
    const sessionId = `${payload}.${this.signDemoAdPayload(payload)}`;
    this.demoAdSessions.set(sessionId, { startedAt: now, requiredSec, expiresAt });
    return { sessionId, requiredSec, expiresAt: new Date(expiresAt).toISOString(), hasVideo };
  }

  public completeDemoAdWatch(
    sessionId: string,
    nativeRewarded = false
  ): { ok: true; adToken: string; expiresAt: string } | { error: string; remainingSec?: number } {
    this.pruneDemoAdStores();
    const clean = sessionId.trim();
    if (!clean) return { error: 'Ad session missing. Please try opening the ad again.' };

    let startedAt = 0;
    let requiredSec = 15;
    let expiresAt = 0;
    const mem = this.demoAdSessions.get(clean);
    if (mem) {
      startedAt = mem.startedAt;
      requiredSec = mem.requiredSec;
      expiresAt = mem.expiresAt;
    } else {
      // Stateless fallback so mobile APK & serverless restarts never lose an active ad session
      const payload = this.verifySignedDemoAdToken(clean);
      if (payload) {
        try {
          const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
            s?: number;
            r?: number;
            e?: number;
          };
          if (Number.isFinite(parsed.s) && Number.isFinite(parsed.r) && Number.isFinite(parsed.e)) {
            startedAt = Number(parsed.s);
            requiredSec = Number(parsed.r);
            expiresAt = Number(parsed.e);
          }
        } catch {
          // fall through to expired error
        }
      }
    }

    if (!startedAt || expiresAt <= Date.now()) {
      return { error: 'Ad session expired. Please watch the sponsor ad again.' };
    }
    const pubCfg = this.getPublicAdsterraConfig();
    const elapsedSec = (Date.now() - startedAt) / 1000;
    const minRequired =
      nativeRewarded && pubCfg.hasAdMobRewarded ? 3 : Math.max(4, requiredSec - 1);
    if (elapsedSec < minRequired) {
      return {
        error: `Please finish watching the sponsor ad (${Math.ceil(minRequired - elapsedSec)}s remaining).`,
        remainingSec: Math.ceil(minRequired - elapsedSec),
      };
    }
    this.demoAdSessions.delete(clean);
    const tokenExp = Date.now() + 20 * 60_000;
    const tokenPayload = Buffer.from(
      JSON.stringify({ t: 'adok', e: tokenExp, n: crypto.randomBytes(12).toString('hex') })
    ).toString('base64url');
    const adToken = `${tokenPayload}.${this.signDemoAdPayload(tokenPayload)}`;
    this.demoAdTokens.set(adToken, { expiresAt: tokenExp });
    return { ok: true, adToken, expiresAt: new Date(tokenExp).toISOString() };
  }

  public consumeDemoAdToken(token: string): boolean {
    this.pruneDemoAdStores();
    const clean = token.trim();
    if (!clean) return false;
    const entry = this.demoAdTokens.get(clean);
    if (entry) {
      this.demoAdTokens.delete(clean);
      return entry.expiresAt > Date.now();
    }
    const payload = this.verifySignedDemoAdToken(clean);
    if (!payload) return false;
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
        t?: string;
        e?: number;
      };
      return parsed.t === 'adok' && Number(parsed.e) > Date.now();
    } catch {
      return false;
    }
  }

  public async sendTestBrevoOtpEmail(params: {
    toEmail: string;
    gmailAccessToken?: string;
    gmailFromEmail?: string;
  }): Promise<DispatchEmailLog> {
    const otpCode = this.generateOtpCode();
    const brandName = this.getEmailBrandName();
    const tpl = buildDemoApprovalOtpEmailHtml({
      brandName,
      schoolName: `${brandName} Live OTP Test`,
      email: params.toEmail.trim(),
      temporaryPassword: '(Test Only — Not a real demo account)',
      otpCode,
      daysGranted: 3,
      expiresAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
    });
    const sendRes = await sendEmailViaProvider({
      toEmail: params.toEmail.trim(),
      toName: 'OTP Test Recipient',
      subject: `[Test] ${tpl.subject}`,
      htmlBody: tpl.htmlBody,
      textBody: tpl.textBody,
      senderName: brandName,
      gmailAccessToken: params.gmailAccessToken,
      gmailFromEmail: params.gmailFromEmail,
    });
    const note =
      sendRes.error ||
      (sendRes.deliveredLive
        ? `Live OTP test email delivered via ${sendRes.provider}`
        : 'Logged in Outbox (configure Brevo key for live delivery)');
    return this.dispatchAccessEmail({
      toEmail: params.toEmail.trim(),
      recipientName: 'OTP Test Recipient',
      recipientRole: 'admin',
      schoolName: `${brandName} OTP Test`,
      schoolCode: 'TEST',
      subject: `[Test] ${tpl.subject}`,
      bodySnippet: `Brevo OTP Self-Test Code: ${otpCode}`,
      loginUrl: '/demo',
      credentials: { loginIdOrEmail: params.toEmail.trim(), otpCode },
      provider: sendRes.provider,
      deliveredLive: sendRes.deliveredLive,
      deliveryNote: note,
    });
  }

  public getWhatsAppLogs(): DispatchWhatsAppLog[] {
    if (!Array.isArray(this.registry.whatsappLogs)) {
      this.registry.whatsappLogs = [];
    }
    return this.registry.whatsappLogs;
  }

  public async sendAutomatedWhatsApp(params: {
    toPhone: string;
    recipientName?: string;
    schoolName?: string;
    messageText: string;
    messageType?: DispatchWhatsAppLog['messageType'];
    templateId?: string;
  }): Promise<DispatchWhatsAppLog> {
    const cleanText = params.messageText.trim();
    const res = await sendWhatsAppViaBrevo({
      toPhone: params.toPhone,
      messageText: cleanText,
      templateId: params.templateId,
    });
    const log: DispatchWhatsAppLog = {
      id: `wa-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      toPhone: res.toPhone,
      recipientName: params.recipientName?.trim() || 'Campus Member',
      schoolName: params.schoolName?.trim() || undefined,
      messageType: params.messageType || 'transactional',
      messageText: cleanText,
      provider: res.provider,
      deliveredLive: res.deliveredLive,
      deliveryNote:
        res.error ||
        (res.deliveredLive
          ? `Delivered live via ${res.provider}`
          : 'Saved in WhatsApp Outbox (configure Brevo key + WhatsApp Sender to deliver live)'),
      sentAt: new Date().toISOString(),
      status: res.deliveredLive ? 'Delivered' : 'Queued',
    };
    if (!Array.isArray(this.registry.whatsappLogs)) {
      this.registry.whatsappLogs = [];
    }
    this.registry.whatsappLogs.unshift(log);
    if (this.registry.whatsappLogs.length > 200) {
      this.registry.whatsappLogs.length = 200;
    }
    this.saveRegistry();
    return log;
  }

  public async broadcastAutomatedWhatsApp(params: {
    target: 'all_schools' | 'all_customers' | 'all';
    messageText: string;
    messageType?: 'campaign' | 'update';
  }): Promise<{ total: number; deliveredLiveCount: number; logs: DispatchWhatsAppLog[] }> {
    const seenPhones = new Set<string>();
    const recipients: Array<{ phone: string; name: string; schoolName?: string }> = [];

    if (params.target === 'all_schools' || params.target === 'all') {
      for (const s of this.registry.schools) {
        const digits = normalizeWhatsAppPhone(s.adminPhone);
        if (digits.length >= 10 && !seenPhones.has(digits)) {
          seenPhones.add(digits);
          recipients.push({ phone: digits, name: s.principalName, schoolName: s.name });
        }
      }
    }
    if (params.target === 'all_customers' || params.target === 'all') {
      for (const c of this.getCustomerRequests()) {
        const digits = normalizeWhatsAppPhone(c.phone);
        if (digits.length >= 10 && !seenPhones.has(digits)) {
          seenPhones.add(digits);
          recipients.push({ phone: digits, name: c.principalName, schoolName: c.schoolName });
        }
      }
    }

    const logs: DispatchWhatsAppLog[] = [];
    let deliveredLiveCount = 0;
    for (const r of recipients) {
      const log = await this.sendAutomatedWhatsApp({
        toPhone: r.phone,
        recipientName: r.name,
        schoolName: r.schoolName,
        messageText: params.messageText,
        messageType: params.messageType || 'campaign',
      });
      if (log.deliveredLive) deliveredLiveCount++;
      logs.push(log);
    }
    return { total: recipients.length, deliveredLiveCount, logs };
  }

  public getEmailLogs(): DispatchEmailLog[] {
    return this.registry.emailLogs || [];
  }

  public dispatchAccessEmail(params: {
    toEmail: string;
    recipientName: string;
    recipientRole: 'admin' | 'teacher' | 'student';
    schoolName: string;
    schoolCode: string;
    subject: string;
    bodySnippet: string;
    loginUrl: string;
    credentials: {
      loginIdOrEmail: string;
      temporaryPassword?: string;
      schoolCode?: string;
      otpCode?: string;
    };
    provider?: string;
    deliveredLive?: boolean;
    deliveryNote?: string;
  }): DispatchEmailLog {
    const log: DispatchEmailLog = {
      id: `EML-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      toEmail: params.toEmail.trim().toLowerCase(),
      recipientName: params.recipientName.trim(),
      recipientRole: params.recipientRole,
      schoolName: params.schoolName,
      schoolCode: params.schoolCode,
      subject: params.subject,
      bodySnippet: params.bodySnippet,
      loginUrl: params.loginUrl,
      credentials: params.credentials,
      provider: params.provider || 'sandbox-outbox',
      deliveredLive: Boolean(params.deliveredLive),
      deliveryNote: params.deliveryNote,
      sentAt: new Date().toISOString(),
      status: params.deliveredLive ? 'Delivered' : 'Sent',
    };
    if (!this.registry.emailLogs) this.registry.emailLogs = [];
    this.registry.emailLogs.unshift(log);
    this.registry.emailLogs = this.registry.emailLogs.slice(0, 100);
    this.saveRegistry();
    return log;
  }

  public deleteEmailLog(emailId: string): boolean {
    if (!Array.isArray(this.registry.emailLogs)) return false;
    const initialLen = this.registry.emailLogs.length;
    this.registry.emailLogs = this.registry.emailLogs.filter((e) => e.id !== emailId);
    if (this.registry.emailLogs.length !== initialLen) {
      this.saveRegistry();
      return true;
    }
    return false;
  }

  public clearAllEmailLogs(): number {
    if (!Array.isArray(this.registry.emailLogs)) return 0;
    const count = this.registry.emailLogs.length;
    if (count > 0) {
      this.registry.emailLogs = [];
      this.saveRegistry();
    }
    return count;
  }

  public updateSchool(
    schoolId: string,
    updates: {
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
      sendEmail?: boolean;
    }
  ): { school: SchoolTenant; adminIdChanged?: { prev: string; next: string }; changesSummary: string[] } | { error: string } {
    const tenant = this.getSchoolById(schoolId);
    if (!tenant) return { error: 'School not found.' };

    const store = this.getSchoolStore(schoolId);
    if (!store) return { error: 'School database not found.' };

    const prevAdminId = tenant.adminId;
    const changesSummary: string[] = [];

    if (updates.name && updates.name.trim().length >= 2) {
      const nextName = updates.name.trim();
      if (nextName !== tenant.name) {
        changesSummary.push(`School Name: ${nextName}`);
        tenant.name = nextName;
      }
    }
    if (updates.code && updates.code.trim().length >= 1) {
      const nextCode = updates.code.trim().toUpperCase().slice(0, 16);
      const duplicate = this.registry.schools.find(
        (s) => s.id !== schoolId && s.code.toLowerCase() === nextCode.toLowerCase()
      );
      if (duplicate) return { error: `School code "${nextCode}" is already in use.` };
      if (nextCode !== tenant.code) {
        changesSummary.push(`School Code: ${nextCode}`);
        tenant.code = nextCode;
        store.setSchoolCode(nextCode);
      }
    }
    if (updates.principalName && updates.principalName.trim().length >= 2) {
      const nextPrin = updates.principalName.trim();
      if (nextPrin !== tenant.principalName) {
        changesSummary.push(`Principal: ${nextPrin}`);
        tenant.principalName = nextPrin;
      }
    }
    if (updates.adminId && updates.adminId.trim().length >= 2) {
      const nextAdminId = updates.adminId.trim();
      if (nextAdminId.toLowerCase() === this.registry.superAdmin.id.toLowerCase()) {
        return { error: 'Reserved Super Admin ID cannot be assigned to a school.' };
      }
      if (store.isUserIdTaken(nextAdminId, prevAdminId)) {
        return { error: `ID "${nextAdminId}" is already used by another user in this school.` };
      }
      if (nextAdminId !== tenant.adminId) {
        changesSummary.push(`Admin Login ID: ${nextAdminId}`);
        tenant.adminId = nextAdminId;
      }
    }
    if (updates.adminPhone !== undefined) {
      const nextPhone = updates.adminPhone.trim() || undefined;
      if (nextPhone !== tenant.adminPhone) {
        tenant.adminPhone = nextPhone;
        changesSummary.push(`Admin Phone: ${nextPhone || 'Cleared'}`);
      }
    }
    if (updates.adminEmail !== undefined) {
      const nextEmail = updates.adminEmail?.trim().toLowerCase() || undefined;
      if (nextEmail !== tenant.adminEmail) {
        tenant.adminEmail = nextEmail;
        changesSummary.push(`Admin Email: ${nextEmail || 'Cleared'}`);
        const adminUser = store.getUsers().find((u) => u.role === 'admin');
        if (adminUser) {
          adminUser.email = tenant.adminEmail;
        }
      }
    }
    if (updates.logoUrl !== undefined) {
      tenant.logoUrl = updates.logoUrl?.trim() || undefined;
      store.setSchoolLogo(tenant.logoUrl || null, tenant.adminId);
    }
    if (updates.adminPassword && updates.adminPassword.trim().length > 0 && updates.adminPassword.trim().length < 4) {
      return { error: 'Admin password must be at least 4 characters.' };
    }

    let adminIdChanged: { prev: string; next: string } | undefined;
    if (
      updates.principalName ||
      updates.adminId ||
      (updates.adminPassword && updates.adminPassword.trim().length >= 4)
    ) {
      const updatedAdmin = store.updateAdminCredentials({
        adminId: updates.adminId,
        principalName: updates.principalName,
        password: updates.adminPassword,
      });
      if (updatedAdmin) {
        tenant.adminId = updatedAdmin.id;
        tenant.principalName = updatedAdmin.name;
        if (updates.adminPassword && updates.adminPassword.trim().length >= 4) {
          tenant.adminPasswordVisible = updates.adminPassword.trim();
          changesSummary.push(`Admin Password updated: ${updates.adminPassword.trim()}`);
        }
        if (prevAdminId.toLowerCase() !== updatedAdmin.id.toLowerCase()) {
          this.redirectSchoolSessionUserIds(
            schoolId,
            new Map([[prevAdminId.toLowerCase(), updatedAdmin.id]])
          );
          adminIdChanged = { prev: prevAdminId, next: updatedAdmin.id };
        }
      }
    }

    if (updates.cloudDbConfig !== undefined) {
      const dbRes = this.updateSchoolCloudDbConfig(schoolId, updates.cloudDbConfig);
      if ('error' in dbRes) {
        return { error: dbRes.error };
      }
      changesSummary.push(`Database Provider: ${updates.cloudDbConfig?.provider || 'Platform'}`);
    } else if (updates.customFirebaseConfig !== undefined) {
      const fbRes = this.updateSchoolFirebaseConfig(schoolId, updates.customFirebaseConfig);
      if ('error' in fbRes) {
        return { error: fbRes.error };
      }
      changesSummary.push(`Firebase Integration updated`);
    }

    if (typeof updates.isLocked === 'boolean') {
      tenant.isLocked = updates.isLocked;
      tenant.lockReason = updates.isLocked
        ? updates.lockReason?.trim() || `Portal locked by Super Admin`
        : undefined;
      changesSummary.push(updates.isLocked ? `Portal Access: Locked` : `Portal Access: Active / Unlocked`);
      if (updates.isLocked) {
        this.evictAllSchoolSessions(schoolId);
      }
    } else if (updates.lockReason !== undefined) {
      tenant.lockReason = updates.lockReason.trim() || undefined;
    }

    if (typeof updates.maxStudents === 'number' && Number.isFinite(updates.maxStudents) && updates.maxStudents >= 0) {
      tenant.maxStudents = Math.round(updates.maxStudents);
      changesSummary.push(`Max Students: ${tenant.maxStudents}`);
    }
    if (typeof updates.maxTeachers === 'number' && Number.isFinite(updates.maxTeachers) && updates.maxTeachers >= 0) {
      tenant.maxTeachers = Math.round(updates.maxTeachers);
      changesSummary.push(`Max Teachers: ${tenant.maxTeachers}`);
    }
    if (typeof updates.storageLimitMb === 'number' && Number.isFinite(updates.storageLimitMb) && updates.storageLimitMb >= 10) {
      tenant.storageLimitMb = Math.round(updates.storageLimitMb);
      changesSummary.push(`Campus Storage Limit: ${tenant.storageLimitMb} MB`);
    }

    if (Array.isArray(updates.enabledModules)) {
      const validSet = new Set(ALL_SCHOOL_MODULE_KEYS);
      const nextMods = Array.from(
        new Set(
          updates.enabledModules
            .map((m) => String(m || '').trim() as SchoolModuleKey)
            .filter((m) => validSet.has(m))
        )
      );
      if (nextMods.length === 0) {
        return { error: 'At least one module must remain enabled for the school.' };
      }
      tenant.enabledModules = nextMods;
      changesSummary.push(`Active Modules (${nextMods.length}/${ALL_SCHOOL_MODULE_KEYS.length}): ${nextMods.join(', ')}`);
    }

    if (updates.expireNow) {
      tenant.planType = 'custom';
      tenant.expiresAt = new Date(Date.now() - 60_000).toISOString();
      if (updates.lockReason?.trim()) {
        tenant.lockReason = updates.lockReason.trim();
      }
      changesSummary.push(`Subscription Expired by Super Admin`);
      this.evictAllSchoolSessions(schoolId);
    } else if (updates.planType) {
      tenant.planType = updates.planType;
      tenant.startsAt = new Date().toISOString();
      tenant.expiresAt = computePlanExpiresAt(updates.planType, updates.customDays);
      changesSummary.push(`Plan Type: ${updates.planType}`);
    } else if (typeof updates.extendDays === 'number' && Number.isFinite(updates.extendDays) && updates.extendDays > 0) {
      const baseMs =
        tenant.expiresAt && Date.parse(tenant.expiresAt) > Date.now()
          ? Date.parse(tenant.expiresAt)
          : Date.now();
      tenant.expiresAt = new Date(baseMs + Math.round(updates.extendDays) * 86_400_000).toISOString();
      if (tenant.planType === 'lifetime') tenant.planType = 'custom';
      changesSummary.push(`Plan Extended by ${Math.round(updates.extendDays)} days`);
    }

    if (typeof updates.multiCampusEnabled === 'boolean') {
      tenant.multiCampusEnabled = updates.multiCampusEnabled;
      if (updates.multiCampusEnabled && (!tenant.maxCampuses || tenant.maxCampuses < 2)) {
        tenant.maxCampuses = 5;
      }
      changesSummary.push(`Multi-Campus Mode: ${updates.multiCampusEnabled ? 'Head + Branches' : 'Single Campus'}`);
    }
    if (typeof updates.maxCampuses === 'number' && Number.isFinite(updates.maxCampuses)) {
      tenant.maxCampuses = Math.max(1, Math.min(50, Math.round(updates.maxCampuses)));
      changesSummary.push(`Max Campuses: ${tenant.maxCampuses}`);
    }
    if (typeof updates.branchLabel === 'string') {
      tenant.branchLabel = updates.branchLabel.trim().slice(0, 60) || undefined;
    }

    this.saveRegistry();
    return { school: tenant, adminIdChanged, changesSummary };
  }

  public getBranchesForHead(headSchoolId: string): SchoolTenant[] {
    return this.registry.schools
      .filter((s) => s.parentSchoolId === headSchoolId)
      .map((s) => {
        const st = this.getSchoolStore(s.id);
        const counts = st ? st.getStats() : { studentCount: 0, teacherCount: 0 };
        return {
          ...s,
          studentCount: counts.studentCount,
          teacherCount: counts.teacherCount,
        };
      });
  }

  public async createBranchCampusForHead(
    headSchoolId: string,
    params: {
      branchName: string;
      branchCode?: string;
      principalName: string;
      adminId: string;
      adminPassword: string;
      adminEmail?: string;
      adminPhone?: string;
      maxStudents?: number;
      maxTeachers?: number;
    }
  ): Promise<{ branch: SchoolTenant } | { error: string }> {
    const head = this.getSchoolById(headSchoolId);
    if (!head) return { error: 'Head school not found.' };
    if (!head.multiCampusEnabled) {
      return { error: 'Multi-Campus mode is not enabled for this school. Ask Super Admin to enable it.' };
    }
    const existing = this.getBranchesForHead(headSchoolId);
    const maxCampuses = Math.max(2, head.maxCampuses || 5);
    if (existing.length + 1 >= maxCampuses) {
      return { error: `Campus limit reached (${existing.length + 1}/${maxCampuses}). Ask Super Admin to allow more campuses.` };
    }
    const cleanBranch = params.branchName.trim();
    if (cleanBranch.length < 2) return { error: 'Branch campus name is required.' };
    const created = await this.createSchool({
      name: `${head.name} - ${cleanBranch}`,
      code: (params.branchCode || '').trim().toUpperCase() || `${head.code}B${existing.length + 1}`,
      principalName: params.principalName,
      adminId: params.adminId,
      adminPassword: params.adminPassword,
      adminEmail: params.adminEmail,
      adminPhone: params.adminPhone,
      logoUrl: head.logoUrl,
      planType: head.planType,
      maxStudents: params.maxStudents ?? 0,
      maxTeachers: params.maxTeachers ?? 0,
      seedMode: 'empty',
      storageLimitMb: head.storageLimitMb,
      enabledModules: head.enabledModules,
      parentSchoolId: headSchoolId,
      branchLabel: cleanBranch,
      multiCampusEnabled: false,
    });
    if ('error' in created) return created;
    return { branch: created.school };
  }

  public async sendSchoolCredentialsEmail(
    schoolId: string,
    options?: {
      changesSummary?: string[];
      customNote?: string;
      portalOrigin?: string;
    }
  ): Promise<
    | {
        ok: true;
        deliveredLive: boolean;
        provider: string;
        emailLog: DispatchEmailLog;
        toEmail: string;
      }
    | { error: string }
  > {
    const tenant = this.getSchoolById(schoolId);
    if (!tenant) return { error: 'School not found.' };

    const toEmail = (tenant.adminEmail || '').trim().toLowerCase();
    if (!toEmail || !toEmail.includes('@')) {
      return { error: `School "${tenant.name}" does not have an Admin Email address configured.` };
    }

    const brandName = this.getEmailBrandName();
    const rechargePhone = this.getRechargePhone();
    const adminPassword = tenant.adminPasswordVisible || undefined;
    const baseOrigin = (options?.portalOrigin || '').trim().replace(/\/+$/, '');
    const loginUrl = /^https?:\/\//i.test(baseOrigin)
      ? `${baseOrigin}/?school=${encodeURIComponent(tenant.id)}`
      : `/?school=${encodeURIComponent(tenant.id)}`;

    const tpl = buildSchoolSettingsUpdatedEmailHtml({
      brandName,
      schoolName: tenant.name,
      schoolCode: tenant.code,
      principalName: tenant.principalName,
      adminEmail: toEmail,
      adminId: tenant.adminId,
      adminPassword,
      planType: tenant.planType,
      expiresAt: tenant.expiresAt,
      loginUrl,
      changesSummary: options?.changesSummary,
      rechargePhone,
      logoUrl: tenant.logoUrl,
      portalOrigin: baseOrigin || undefined,
    });

    const sendRes = await sendEmailViaProvider({
      toEmail,
      subject: tpl.subject,
      htmlBody: tpl.htmlBody,
      textBody: tpl.textBody,
    });

    const emailLog = this.dispatchAccessEmail({
      toEmail,
      recipientName: tenant.principalName,
      recipientRole: 'admin',
      schoolName: tenant.name,
      schoolCode: tenant.code,
      subject: tpl.subject,
      bodySnippet: `School settings & credentials updated for ${tenant.name} (${tenant.code}). Login ID: ${tenant.adminId}.`,
      loginUrl: `/?school=${tenant.id}`,
      credentials: {
        loginIdOrEmail: tenant.adminId,
        schoolCode: tenant.code,
        temporaryPassword: adminPassword,
      },
      provider: sendRes.provider,
      deliveredLive: sendRes.deliveredLive,
      deliveryNote:
        sendRes.error ||
        (sendRes.deliveredLive
          ? `Delivered live via ${sendRes.provider}`
          : 'Logged in Super Admin Outbox'),
    });

    return {
      ok: true,
      deliveredLive: sendRes.deliveredLive,
      provider: sendRes.provider,
      emailLog,
      toEmail,
    };
  }

  public deleteSchool(schoolId: string): { ok: true } | { error: string } {
    const idx = this.registry.schools.findIndex((s) => s.id === schoolId);
    if (idx === -1) return { error: 'School not found.' };
    this.evictAllSchoolSessions(schoolId);
    this.schoolStores.delete(schoolId);
    this.removeKv(`school:${schoolId}`);
    if (this.registry.adminOtps) {
      delete this.registry.adminOtps[schoolId];
    }
    this.registry.schools.splice(idx, 1);
    this.saveRegistry();
    return { ok: true };
  }

  public exportPlatformBackup(): {
    format: string;
    exportedAt: string;
    registry: {
      schools: SchoolTenant[];
      emailLogs: DispatchEmailLog[];
    };
    schoolSnapshots: Record<string, unknown>;
  } {
    const schoolSnapshots: Record<string, unknown> = {};
    for (const s of this.registry.schools) {
      const store = this.getSchoolStore(s.id);
      if (store) {
        schoolSnapshots[s.id] = store.exportStateSnapshot();
      }
    }
    return {
      format: 'markit-platform-backup-v1',
      exportedAt: new Date().toISOString(),
      registry: {
        schools: this.registry.schools,
        emailLogs: this.registry.emailLogs || [],
      },
      schoolSnapshots,
    };
  }

  public restorePlatformBackup(payload: {
    registry?: { schools?: SchoolTenant[]; emailLogs?: DispatchEmailLog[] };
    schoolSnapshots?: Record<string, unknown>;
  }): { restoredSchools: number } | { error: string } {
    if (!payload?.registry || !Array.isArray(payload.registry.schools)) {
      return { error: 'Invalid platform backup file format.' };
    }
    let restoredSchools = 0;
    for (const tenant of payload.registry.schools) {
      if (!tenant?.id || !tenant?.name) continue;
      const idx = this.registry.schools.findIndex((s) => s.id === tenant.id);
      if (idx >= 0) {
        this.registry.schools[idx] = tenant;
      } else {
        this.registry.schools.push(tenant);
      }
      const snap = payload.schoolSnapshots?.[tenant.id];
      if (snap && typeof snap === 'object') {
        this.writeKv(`school:${tenant.id}`, JSON.stringify(snap));
        this.schoolStores.delete(tenant.id);
      }
      restoredSchools++;
    }
    this.saveRegistry();
    return { restoredSchools };
  }
}

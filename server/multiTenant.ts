import crypto from 'node:crypto';
import {
  calculateSaasSubscriptionQuote,
  type CustomerPaymentMethod,
  type CustomerSubscriptionRequest,
  DEFAULT_SAAS_LANDING_CONFIG,
  DEFAULT_SAAS_PRICING_FORMULA,
  type DispatchEmailLog,
  getTodayDateKey,
  type HxAIConfig,
  type HxAIEngineMode,
  type HxAIResolvedAccess,
  type HxAISchoolOverride,
  type PaymentTransactionRecord,
  PLATFORM_LAUNCH_DATE,
  type PublicLandingConfig,
  type RapidPaymentPurpose,
  type RapidPaymentStatus,
  type SaasLandingConfig,
  type SaasPricingFormula,
  type SchoolFirebaseConfig,
  type SchoolPlanType,
  type SchoolTenant,
  type StudentFeeLockNotice,
  type SuperAdminOverviewPayload,
  type UserNotification,
  type UserProfile,
  type UserRole,
} from '../src/types/markit.ts';
import { getRapidPublicStatus } from './rapidGateway.ts';
import {
  buildAdminAccessEmailHtml,
  buildAdminOtpEmailHtml,
  buildManualDispatchEmailHtml,
  sendEmailViaProvider,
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

interface TenantRegistryState {
  version: number;
  superAdmin: SuperAdminRecord;
  schools: SchoolTenant[];
  emailLogs?: DispatchEmailLog[];
  adminOtps?: Record<string, PendingAdminOtp>;
  vapidKeys?: VapidKeyPair;
  purgedLegacyAdmin?: boolean;
  superAdminCustomized?: boolean;
  hxaiConfig?: HxAIConfig;
  saasConfig?: SaasLandingConfig;
  pricingFormula?: SaasPricingFormula;
  demoLeads?: DemoAccessLead[];
  customerRequests?: CustomerSubscriptionRequest[];
  paymentTransactions?: PaymentTransactionRecord[];
}

export function createDefaultHxAIConfig(): HxAIConfig {
  return {
    globalEnabled: false,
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

  private createSchoolPersistence(schoolId: string): StorePersistence {
    const key = `school:${schoolId}`;
    const blobPrefix = `blob:${schoolId}:`;
    return {
      loadRaw: () => this.readKv(key),
      saveRaw: (json: string) => this.writeKv(key, json),
      loadKey: (subKey: string) => this.readKv(`${blobPrefix}${subKey}`),
      saveKey: (subKey: string, json: string) => this.writeKv(`${blobPrefix}${subKey}`, json),
      deleteKey: (subKey: string) => this.removeKv(`${blobPrefix}${subKey}`),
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
            customerRequests: Array.isArray(parsedReg.customerRequests)
              ? parsedReg.customerRequests
              : [],
          };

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
    this.registry = {
      version: 2,
      superAdmin: {
        id: envAdminId,
        name: 'Hassan Shah',
        passwordHash: superAdminHash,
      },
      schools: [],
      emailLogs: [],
      adminOtps: {},
      purgedLegacyAdmin: true,
      hxaiConfig: createDefaultHxAIConfig(),
      saasConfig: { ...DEFAULT_SAAS_LANDING_CONFIG },
      pricingFormula: { ...DEFAULT_SAAS_PRICING_FORMULA },
      demoLeads: [],
      customerRequests: [],
    };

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
    return {
      ...DEFAULT_SAAS_LANDING_CONFIG,
      ...(this.registry.saasConfig || {}),
      contactEmail: this.getContactEmail(),
    };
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
    return this.getSaasPricingFormula().monthlyUnder5kPrice;
  }

  public getYearlyPrice(): number {
    if (
      Number.isFinite(this.registry.superAdmin.yearlyPrice) &&
      Number(this.registry.superAdmin.yearlyPrice) >= 0
    ) {
      return Number(this.registry.superAdmin.yearlyPrice);
    }
    return this.getSaasPricingFormula().yearlyUnder5kPrice;
  }

  public getPublicLandingConfig(): PublicLandingConfig {
    return {
      monthlyPrice: this.getMonthlyPrice(),
      yearlyPrice: this.getYearlyPrice(),
      rechargePhone: this.getRechargePhone(),
      contactEmail: this.getContactEmail(),
      saasConfig: this.getSaasLandingConfig(),
      pricingFormula: this.getSaasPricingFormula(),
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
        rapidPaymentNote:
          typeof s.rapidPaymentNote === 'string' && s.rapidPaymentNote.trim()
            ? s.rapidPaymentNote.trim()
            : curSaas.rapidPaymentNote,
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
      const updatedFormula: SaasPricingFormula = {
        pricingMode: pf.pricingMode === 'fixed' ? 'fixed' : pf.pricingMode === 'formula' ? 'formula' : curF.pricingMode,
        monthlyUnder5kPrice: numOr(pf.monthlyUnder5kPrice, curF.monthlyUnder5kPrice),
        monthlyAround5kPrice: numOr(pf.monthlyAround5kPrice, curF.monthlyAround5kPrice),
        monthlyAbove5kPrice: numOr(pf.monthlyAbove5kPrice, curF.monthlyAbove5kPrice),
        monthlyAbove10kPrice: numOr(pf.monthlyAbove10kPrice, curF.monthlyAbove10kPrice),
        yearlyUnder5kPrice: numOr(pf.yearlyUnder5kPrice, curF.yearlyUnder5kPrice),
        yearlyAround5kPrice: numOr(pf.yearlyAround5kPrice, curF.yearlyAround5kPrice),
        yearlyAbove5kPrice: numOr(pf.yearlyAbove5kPrice, curF.yearlyAbove5kPrice),
        yearlyAbove10kPrice: numOr(pf.yearlyAbove10kPrice, curF.yearlyAbove10kPrice),
        incrementPerExtra5k: numOr(pf.incrementPerExtra5k, curF.incrementPerExtra5k),
      };
      this.registry.pricingFormula = updatedFormula;
      this.registry.superAdmin.monthlyPrice = updatedFormula.monthlyUnder5kPrice;
      this.registry.superAdmin.yearlyPrice = updatedFormula.yearlyUnder5kPrice;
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

  public getCustomerRequests(): CustomerSubscriptionRequest[] {
    if (!Array.isArray(this.registry.customerRequests)) {
      this.registry.customerRequests = [];
    }
    return this.registry.customerRequests;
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
    includeHxAI?: boolean;
  }): { ok: boolean; request?: CustomerSubscriptionRequest; error?: string } {
    const schoolName = params.schoolName.trim();
    const principalName = params.principalName.trim();
    const email = params.email.trim();
    const phone = params.phone.trim();
    const location = params.location.trim();
    const studentCount = Math.max(1, Math.round(Number(params.studentCount) || 0));
    const teacherCount = Math.max(1, Math.round(Number(params.teacherCount) || 0));

    if (!schoolName || !principalName || !email || !phone || !location) {
      return { ok: false, error: 'Please complete all required school and contact fields.' };
    }

    const planType: 'monthly' | 'yearly' = params.planType === 'yearly' ? 'yearly' : 'monthly';
    const formula = this.getSaasPricingFormula();
    const saas = this.getSaasLandingConfig();
    const includeHxAI = Boolean(params.includeHxAI);
    const quote = calculateSaasSubscriptionQuote(planType, studentCount, formula, includeHxAI);

    const paymentMethod: CustomerPaymentMethod =
      params.paymentMethod === 'rapid_payfast' || params.paymentMethod === 'bank_raast'
        ? params.paymentMethod
        : 'bank_raast';
    const paymentReference = (params.paymentReference || '').trim();
    const receiptImageUrl = (params.receiptImageUrl || '').trim();
    const bankUsed = (params.bankUsed || '').trim();
    const paymentVerified =
      Boolean(params.paymentConfirmed) ||
      Boolean(receiptImageUrl) ||
      (paymentReference.length >= 4 && paymentMethod !== 'direct_inquiry');

    if (saas.requirePaymentVerification && !paymentVerified) {
      return {
        ok: false,
        error:
          'Payment confirmation, receipt screenshot or transaction TID is required before sending your request.',
      };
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
      tierLabel: quote.tierLabel,
      selectedModules: Array.isArray(params.selectedModules) ? params.selectedModules : [],
      notes: params.notes?.trim() || undefined,
      paymentMethod,
      paymentReference: paymentReference || undefined,
      receiptImageUrl: receiptImageUrl || undefined,
      bankUsed: bankUsed || undefined,
      includeHxAI,
      paymentVerified,
      paymentVerifiedAt: paymentVerified ? new Date().toISOString() : undefined,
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
    updates: { paymentVerified?: boolean; provisionedSchoolId?: string }
  ): CustomerSubscriptionRequest | null {
    const list = this.getCustomerRequests();
    const target = list.find((r) => r.id === requestId);
    if (!target) return null;
    if (typeof updates.paymentVerified === 'boolean') {
      target.paymentVerified = updates.paymentVerified;
      target.paymentVerifiedAt = updates.paymentVerified ? new Date().toISOString() : undefined;
      target.seenBySuperAdmin = true;
    }
    if (typeof updates.provisionedSchoolId === 'string' && updates.provisionedSchoolId.trim()) {
      target.provisionedSchoolId = updates.provisionedSchoolId.trim();
      target.seenBySuperAdmin = true;
    }
    this.saveRegistry();
    return target;
  }

  public deleteCustomerRequest(requestId: string): boolean {
    const list = this.getCustomerRequests();
    const next = list.filter((r) => r.id !== requestId);
    if (next.length === list.length) return false;
    this.registry.customerRequests = next;
    this.saveRegistry();
    return true;
  }

  public getPaymentTransactions(): PaymentTransactionRecord[] {
    if (!Array.isArray(this.registry.paymentTransactions)) {
      this.registry.paymentTransactions = [];
    }
    return this.registry.paymentTransactions;
  }

  public getPaymentTransaction(orderId: string): PaymentTransactionRecord | null {
    const clean = orderId.trim();
    if (!clean) return null;
    return this.getPaymentTransactions().find((t) => t.id === clean) || null;
  }

  public createRapidCheckoutRecord(params: {
    purpose: RapidPaymentPurpose;
    mode: 'live' | 'sandbox';
    schoolId?: string;
    schoolCode?: string;
    schoolName?: string;
    principalName?: string;
    email?: string;
    phone?: string;
    location?: string;
    studentCount?: number;
    teacherCount?: number;
    planType: 'monthly' | 'yearly';
    selectedModules?: string[];
    notes?: string;
  }): {
    ok: boolean;
    transaction?: PaymentTransactionRecord;
    customerRequest?: CustomerSubscriptionRequest;
    error?: string;
  } {
    const planType: 'monthly' | 'yearly' = params.planType === 'yearly' ? 'yearly' : 'monthly';
    const formula = this.getSaasPricingFormula();

    if (params.purpose === 'school_recharge') {
      const targetSchool =
        (params.schoolId ? this.getSchoolById(params.schoolId) : undefined) ||
        (params.schoolCode
          ? this.registry.schools.find(
              (s) => s.code.toLowerCase() === params.schoolCode!.trim().toLowerCase()
            )
          : undefined);
      if (!targetSchool) {
        return { ok: false, error: 'School account not found for recharge.' };
      }
      const store = this.getSchoolStore(targetSchool.id);
      const actualStudents = store
        ? store.getUsers().filter((u) => u.role === 'student').length
        : 0;
      const studentCount = Math.max(
        1,
        actualStudents || targetSchool.maxStudents || Math.round(Number(params.studentCount) || 500)
      );
      const quote = calculateSaasSubscriptionQuote(planType, studentCount, formula);
      const orderId = `RPD-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const txn: PaymentTransactionRecord = {
        id: orderId,
        purpose: 'school_recharge',
        gateway: 'rapid',
        mode: params.mode,
        schoolId: targetSchool.id,
        schoolCode: targetSchool.code,
        schoolName: targetSchool.name,
        principalName: params.principalName?.trim() || targetSchool.principalName,
        email: params.email?.trim() || targetSchool.adminEmail || `${targetSchool.adminId}@school.local`,
        phone: params.phone?.trim() || targetSchool.adminPhone || this.getRechargePhone(),
        planType,
        studentCount,
        amountPkr: quote.price,
        tierLabel: quote.tierLabel,
        currency: 'PKR',
        status: 'pending',
        webhookVerified: false,
        createdAt: new Date().toISOString(),
      };
      this.getPaymentTransactions().unshift(txn);
      this.registry.paymentTransactions = this.getPaymentTransactions().slice(0, 200);
      this.saveRegistry();
      return { ok: true, transaction: txn };
    }

    // New subscription checkout
    const schoolName = (params.schoolName || '').trim();
    const principalName = (params.principalName || '').trim();
    const email = (params.email || '').trim();
    const phone = (params.phone || '').trim();
    const location = (params.location || '').trim() || 'Pakistan';
    const studentCount = Math.max(1, Math.round(Number(params.studentCount) || 0));
    const teacherCount = Math.max(1, Math.round(Number(params.teacherCount) || 0));

    if (!schoolName || !principalName || !email || !phone) {
      return { ok: false, error: 'School name, principal name, email, and phone are required.' };
    }

    const quote = calculateSaasSubscriptionQuote(planType, studentCount, formula);
    const orderId = `RPD-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const customerReq: CustomerSubscriptionRequest = {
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
      tierLabel: quote.tierLabel,
      selectedModules: Array.isArray(params.selectedModules) ? params.selectedModules : [],
      notes: params.notes?.trim() || undefined,
      paymentMethod: 'rapid_payfast',
      paymentReference: orderId,
      paymentVerified: false,
      rapidGatewayOrderId: orderId,
      rapidGatewayStatus: 'pending',
      seenBySuperAdmin: false,
      createdAt: new Date().toISOString(),
    };

    this.getCustomerRequests().unshift(customerReq);
    const txn: PaymentTransactionRecord = {
      id: orderId,
      purpose: 'new_subscription',
      gateway: 'rapid',
      mode: params.mode,
      schoolName,
      customerRequestId: customerReq.id,
      principalName,
      email,
      phone,
      planType,
      studentCount,
      amountPkr: quote.price,
      tierLabel: quote.tierLabel,
      currency: 'PKR',
      status: 'pending',
      webhookVerified: false,
      createdAt: new Date().toISOString(),
    };
    this.getPaymentTransactions().unshift(txn);
    this.registry.paymentTransactions = this.getPaymentTransactions().slice(0, 200);
    this.saveRegistry();
    return { ok: true, transaction: txn, customerRequest: customerReq };
  }

  public attachRapidGatewaySession(
    orderId: string,
    sessionInfo: { sessionId: string; checkoutUrl?: string }
  ): PaymentTransactionRecord | null {
    const txn = this.getPaymentTransaction(orderId);
    if (!txn) return null;
    txn.gatewaySessionId = sessionInfo.sessionId;
    if (sessionInfo.checkoutUrl) {
      txn.checkoutUrl = sessionInfo.checkoutUrl;
    }
    this.saveRegistry();
    return txn;
  }

  public processVerifiedRapidWebhook(params: {
    orderId: string;
    eventId?: string;
    gatewayTransactionId?: string;
    status: RapidPaymentStatus;
    amountPkr?: number;
    signatureValid: boolean;
  }): {
    ok: boolean;
    alreadySettled?: boolean;
    transaction?: PaymentTransactionRecord;
    customerRequest?: CustomerSubscriptionRequest;
    rechargedSchool?: SchoolTenant;
    error?: string;
  } {
    const txn = this.getPaymentTransaction(params.orderId);
    if (!txn) {
      return { ok: false, error: `Transaction order "${params.orderId}" not found.` };
    }

    // Idempotent duplicate webhook handling
    if (txn.status === 'paid' && txn.webhookVerified) {
      const linkedReq = txn.customerRequestId
        ? this.getCustomerRequests().find((r) => r.id === txn.customerRequestId)
        : undefined;
      const linkedSchool = txn.schoolId ? this.getSchoolById(txn.schoolId) : undefined;
      return {
        ok: true,
        alreadySettled: true,
        transaction: txn,
        customerRequest: linkedReq,
        rechargedSchool: linkedSchool,
      };
    }

    if (
      typeof params.amountPkr === 'number' &&
      Number.isFinite(params.amountPkr) &&
      params.amountPkr > 0 &&
      Math.round(params.amountPkr) < txn.amountPkr
    ) {
      txn.status = 'failed';
      txn.webhookSignatureValid = params.signatureValid;
      txn.webhookReceivedAt = new Date().toISOString();
      this.saveRegistry();
      return {
        ok: false,
        error: `Paid amount PKR ${params.amountPkr} is less than required PKR ${txn.amountPkr}.`,
      };
    }

    const nowIso = new Date().toISOString();
    txn.webhookReceivedAt = nowIso;
    txn.webhookSignatureValid = params.signatureValid;
    if (params.eventId) txn.webhookEventId = params.eventId;
    if (params.gatewayTransactionId) txn.gatewayTransactionId = params.gatewayTransactionId;

    if (params.status !== 'paid') {
      txn.status = params.status;
      if (txn.customerRequestId) {
        const linked = this.getCustomerRequests().find((r) => r.id === txn.customerRequestId);
        if (linked) {
          linked.rapidGatewayStatus = params.status;
        }
      }
      this.saveRegistry();
      return { ok: true, transaction: txn };
    }

    txn.status = 'paid';
    txn.webhookVerified = true;
    txn.paidAt = nowIso;

    let linkedCustomer: CustomerSubscriptionRequest | undefined;
    let rechargedSchool: SchoolTenant | undefined;

    if (txn.purpose === 'new_subscription' && txn.customerRequestId) {
      linkedCustomer = this.getCustomerRequests().find((r) => r.id === txn.customerRequestId);
      if (linkedCustomer) {
        linkedCustomer.paymentVerified = true;
        linkedCustomer.paymentVerifiedAt = nowIso;
        linkedCustomer.rapidGatewayStatus = 'paid';
        linkedCustomer.paymentReference =
          params.gatewayTransactionId || txn.gatewayTransactionId || txn.id;
      }
    } else if (txn.purpose === 'school_recharge' && txn.schoolId) {
      const tenant = this.getSchoolById(txn.schoolId);
      if (tenant) {
        const extendDays = txn.planType === 'yearly' ? 365 : 30;
        const baseMs =
          tenant.expiresAt && Date.parse(tenant.expiresAt) > Date.now()
            ? Date.parse(tenant.expiresAt)
            : Date.now();
        tenant.expiresAt = new Date(baseMs + extendDays * 86_400_000).toISOString();
        tenant.planType = txn.planType;
        tenant.isLocked = false;
        tenant.lockReason = undefined;
        rechargedSchool = tenant;

        // Also log verified recharge in Customers list so Super Admin sees green verified payment
        const rechargeLog: CustomerSubscriptionRequest = {
          id: `cust-rch-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          schoolName: `${tenant.name} (Recharge)`,
          principalName: txn.principalName,
          email: txn.email,
          phone: txn.phone,
          location: `School Code: ${tenant.code}`,
          studentCount: txn.studentCount,
          teacherCount: this.getSchoolStore(tenant.id)?.getUsers().filter((u) => u.role === 'teacher').length || 0,
          planType: txn.planType,
          calculatedPrice: txn.amountPkr,
          tierLabel: `${txn.tierLabel} · Auto-Unlocked (+${extendDays}d)`,
          selectedModules: ['Subscription Recharge / Auto-Unlock'],
          notes: `Rapid Gateway Webhook Auto-Recharge. New expiry: ${tenant.expiresAt.slice(0, 10)}`,
          paymentMethod: 'rapid_payfast',
          paymentReference: params.gatewayTransactionId || txn.id,
          paymentVerified: true,
          paymentVerifiedAt: nowIso,
          rapidGatewayOrderId: txn.id,
          rapidGatewayStatus: 'paid',
          provisionedSchoolId: tenant.id,
          seenBySuperAdmin: false,
          createdAt: nowIso,
        };
        this.getCustomerRequests().unshift(rechargeLog);
        linkedCustomer = rechargeLog;
      }
    }

    this.saveRegistry();
    return {
      ok: true,
      transaction: txn,
      customerRequest: linkedCustomer,
      rechargedSchool,
    };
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

  public updateSchoolFirebaseConfig(
    schoolId: string,
    config: SchoolFirebaseConfig | null
  ): { school: SchoolTenant } | { error: string } {
    const tenant = this.getSchoolById(schoolId);
    if (!tenant) return { error: 'School not found.' };
    if (!config || !config.enabled) {
      tenant.customFirebaseConfig = undefined;
      this.saveRegistry();
      return { school: tenant };
    }
    const projectId = (config.projectId || '').trim();
    const apiKey = (config.apiKey || '').trim();
    const appId = (config.appId || '').trim();
    const authDomain = (config.authDomain || '').trim() || (projectId ? `${projectId}.firebaseapp.com` : '');
    if (!projectId) {
      return { error: 'Firebase Project ID is required (minimum field) to link a school Firebase database.' };
    }
    tenant.customFirebaseConfig = {
      enabled: true,
      ownerEmail: (config.ownerEmail || '').trim().toLowerCase() || undefined,
      projectId,
      ...(apiKey ? { apiKey } : {}),
      authDomain,
      ...(appId ? { appId } : {}),
      storageBucket: (config.storageBucket || '').trim() || (projectId ? `${projectId}.firebasestorage.app` : undefined),
      firestoreDatabaseId: (config.firestoreDatabaseId || '').trim() || undefined,
      measurementId: (config.measurementId || '').trim() || undefined,
      updatedAt: new Date().toISOString(),
      lastSyncedAt: config.lastSyncedAt || tenant.customFirebaseConfig?.lastSyncedAt,
    };
    this.saveRegistry();
    return { school: tenant };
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
    if (!tenant?.customFirebaseConfig) return;
    tenant.customFirebaseConfig.lastSyncedAt = new Date().toISOString();
    if (ownerEmail && ownerEmail.trim()) {
      tenant.customFirebaseConfig.ownerEmail = ownerEmail.trim().toLowerCase();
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
      paymentTransactions: this.getPaymentTransactions().slice(0, 100),
      rapidGatewayStatus: getRapidPublicStatus(),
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
      schoolName: tenant.name,
      principalName: tenant.principalName,
      adminEmail: email,
      otpCode,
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
    return {
      authorized: true,
      activeUserId: binding.userId,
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
    customFirebaseConfig?: SchoolFirebaseConfig | null;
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
      createdAt: nowIso,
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
    if (params.customFirebaseConfig?.enabled && params.customFirebaseConfig.projectId?.trim()) {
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
    customMessage?: string;
    gmailAccessToken?: string;
    gmailFromEmail?: string;
  }): Promise<DispatchEmailLog> {
    const targetSchool = params.schoolId ? this.getSchoolById(params.schoolId) : this.registry.schools[0];
    const schoolName = targetSchool?.name || 'MarkIt Campus';
    const schoolCode = targetSchool?.code || 'SCH-01';
    const cleanTo = params.toEmail.trim().toLowerCase();
    const cleanName = params.recipientName.trim() || 'School Administrator';
    const subject = `Portal Access Credentials — ${schoolName}`;
    const bodySnippet =
      params.customMessage?.trim() ||
      `Access credentials dispatched for ${schoolName}. Sign in using your email and password to manage your portal.`;

    const tpl = buildManualDispatchEmailHtml({
      schoolName,
      schoolCode,
      recipientName: cleanName,
      toEmail: cleanTo,
      subject,
      bodyText: bodySnippet,
    });

    const sendRes = await sendEmailViaProvider({
      toEmail: cleanTo,
      subject: tpl.subject,
      htmlBody: tpl.htmlBody,
      textBody: tpl.textBody,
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
          : 'Logged in Outbox (connect Gmail to deliver live)'),
    });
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
      customFirebaseConfig?: SchoolFirebaseConfig | null;
    }
  ): { school: SchoolTenant; adminIdChanged?: { prev: string; next: string } } | { error: string } {
    const tenant = this.getSchoolById(schoolId);
    if (!tenant) return { error: 'School not found.' };

    const store = this.getSchoolStore(schoolId);
    if (!store) return { error: 'School database not found.' };

    const prevAdminId = tenant.adminId;
    if (updates.name && updates.name.trim().length >= 2) {
      tenant.name = updates.name.trim();
    }
    if (updates.code && updates.code.trim().length >= 2) {
      const nextCode = updates.code.trim().toUpperCase().slice(0, 16);
      const duplicate = this.registry.schools.find(
        (s) => s.id !== schoolId && s.code.toLowerCase() === nextCode.toLowerCase()
      );
      if (duplicate) return { error: `School code "${nextCode}" is already in use.` };
      tenant.code = nextCode;
    }
    if (updates.principalName && updates.principalName.trim().length >= 2) {
      tenant.principalName = updates.principalName.trim();
    }
    if (updates.adminId && updates.adminId.trim().length >= 2) {
      const nextAdminId = updates.adminId.trim();
      if (nextAdminId.toLowerCase() === this.registry.superAdmin.id.toLowerCase()) {
        return { error: 'Reserved Super Admin ID cannot be assigned to a school.' };
      }
      if (store.isUserIdTaken(nextAdminId, prevAdminId)) {
        return { error: `ID "${nextAdminId}" is already used by another user in this school.` };
      }
      tenant.adminId = nextAdminId;
    }
    if (updates.adminPhone !== undefined) {
      tenant.adminPhone = updates.adminPhone.trim() || undefined;
    }
    if (updates.adminEmail !== undefined) {
      tenant.adminEmail = updates.adminEmail?.trim().toLowerCase() || undefined;
      const adminUser = store.getUsers().find((u) => u.role === 'admin');
      if (adminUser) {
        adminUser.email = tenant.adminEmail;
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

    if (updates.customFirebaseConfig !== undefined) {
      const fbRes = this.updateSchoolFirebaseConfig(schoolId, updates.customFirebaseConfig);
      if ('error' in fbRes) {
        return { error: fbRes.error };
      }
    }

    if (typeof updates.isLocked === 'boolean') {
      tenant.isLocked = updates.isLocked;
      tenant.lockReason = updates.isLocked
        ? updates.lockReason?.trim() || `Portal locked by Super Admin`
        : undefined;
      if (updates.isLocked) {
        this.evictAllSchoolSessions(schoolId);
      }
    } else if (updates.lockReason !== undefined) {
      tenant.lockReason = updates.lockReason.trim() || undefined;
    }

    if (typeof updates.maxStudents === 'number' && Number.isFinite(updates.maxStudents) && updates.maxStudents >= 0) {
      tenant.maxStudents = Math.round(updates.maxStudents);
    }
    if (typeof updates.maxTeachers === 'number' && Number.isFinite(updates.maxTeachers) && updates.maxTeachers >= 0) {
      tenant.maxTeachers = Math.round(updates.maxTeachers);
    }

    if (updates.expireNow) {
      tenant.planType = 'custom';
      tenant.expiresAt = new Date(Date.now() - 60_000).toISOString();
      if (updates.lockReason?.trim()) {
        tenant.lockReason = updates.lockReason.trim();
      }
      this.evictAllSchoolSessions(schoolId);
    } else if (updates.planType) {
      tenant.planType = updates.planType;
      tenant.startsAt = new Date().toISOString();
      tenant.expiresAt = computePlanExpiresAt(updates.planType, updates.customDays);
    } else if (typeof updates.extendDays === 'number' && Number.isFinite(updates.extendDays) && updates.extendDays > 0) {
      const baseMs =
        tenant.expiresAt && Date.parse(tenant.expiresAt) > Date.now()
          ? Date.parse(tenant.expiresAt)
          : Date.now();
      tenant.expiresAt = new Date(baseMs + Math.round(updates.extendDays) * 86_400_000).toISOString();
      if (tenant.planType === 'lifetime') tenant.planType = 'custom';
    }

    this.saveRegistry();
    return { school: tenant, adminIdChanged };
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

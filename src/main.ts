import {compressPhotoSilently} from './portal/photos';
import {bindAssessments,manualQuiz,openQuiz,readReference} from './portal/assessment';
import {extractDiaryFromLessonContent,lessonPoints,translateLesson} from './portal/lesson';
import {
  bindAndroidAlerts,
  startAndroidVoice,
  cancelAndroidVoice,
  isNativeAppWrapper,
  isAndroidApp,
  requestAndroidRewardedAd,
  syncAndroidAdMobConfig,
} from './portal/android';
import {splitLesson as splitSpokenTextToBulletsLocal,computeExamGrade} from './types/lesson';
import './portal/portal.css';
import {bindTeachers,selectLessons} from './portal/teachers';
import './portal/webUpdates';
import {prepare,prepareLosslessSubmission,unpack,pack,computeSha256Hex} from './portal/uploads';
import {bindDesk} from './portal/coordination';
import {parseVoiceMarksSpeech} from './portal/voiceMarks';
import {
  getCameraPermissionState,
  getMicrophonePermissionState,
  requestCameraPermission,
  requestMicrophonePermission,
} from './utils/permissions';
import {
  bindPaperChecker,
  checkingState,
  generateResultReportPdf,
} from './portal/checkingToolkit';
import {bindTestSeriesForm} from './portal/testSeries';
import {dueNow} from './types/coordination';
import {playAudioGuide, stopAudioGuide, getAudioGuideState, subscribeAudioGuide} from './utils/audioGuide';
import './portal/coordination.css';
import './index.css';
import './portal/campus.css';
import {
  compressFileForForm,
  downloadCompressedFileOriginal,
  formatByteSize,
} from './utils/fileCodec';
import {
  AnnouncementAudience,
  AnnouncementCategory,
  ASSETS,
  AttendanceStatus,
  calculateSaasSubscriptionQuote,
  CloudDbProvider,
  CompressedFilePayload,
  CourseMaterialType,
  CoursePdfAccessMode,
  CustomerPaymentMethod,
  CustomerSubscriptionRequest,
  DataFormField,
  DEFAULT_ANNUAL_LEAVE_LIMIT,
  DEFAULT_DATA_FORM_PRESETS,
  DEFAULT_SAAS_LANDING_CONFIG,
  DEFAULT_SAAS_PRICING_FORMULA,
  DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT,
  DEMO_ADSTERRA_UNITS,
  ExamMarkRow,
  FEATURE_ONBOARDING_VERSION,
  FeeChallan,
  FormFieldType,
  formatSchoolUserId,
  formatUserDisplayName,
  getTodayDateKey,
  HxAIChatMessage,
  HxAIPendingAction,
  isCoordinationStaffRole,
  isDateOffDay,
  isSchoolModuleEnabled,
  LOCKED_MODULES,
  mapSelectedModulesToKeys,
  PAKISTANI_BANKS_CATALOG,
  PhotoOriginalMeta,
  PLATFORM_LAUNCH_DATE,
  SCHOOL_MODULE_CATALOG,
  SchoolCloudDbConfig,
  SchoolFirebaseConfig,
  SchoolModuleKey,
  SchoolPlanType,
  StudentFeeLockNotice,
  SubmissionFileMeta,
  UserProfile,
} from './types/markit';
import { triggerXlsxDownload } from './utils/xlsxExport';
import {
  buildDocumentFromTableOrText,
  triggerDocExport,
  triggerDocumentExcelExport,
  triggerPdfExport,
  triggerPngExport,
} from './utils/docExport';
import {
  clearDeviceUserInServiceWorker,
  getNotificationPermissionState,
  isCustomSchoolLogo,
  registerNotificationServiceWorker,
  requestPushPermission,
  resolveAndroidNotificationLogo,
  resolveEffectiveApiBase,
  resolveSchoolLogoIconUrl,
  subscribeToWebPush,
  syncDeviceUserToServiceWorker,
  triggerDeviceNotification,
} from './utils/notifications';
import {
  AdminTab,
  esc,
  formatCourseBytes,
  getLaunchCountdownParts,
  isMobileOrAndroidClient,
  OfflineQueuedAction,
  PortalState,
  renderAppShell,
  renderDemoSandboxPage,
  renderLoginScreen,
  renderSchoolMarkazLanding,
  renderSessionRestoringScreen,
  renderSplashScreen,
  renderSubscriptionCheckoutPage,
  StudentTab,
  SUBSCRIPTION_MODULE_CHOICES,
  SuperAdminTab,
  TeacherTab,
  resolveNotificationTargetTab,
} from './portal/renderViews';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
import { downloadVoucherAsPdf, downloadVoucherAsPng } from './portal/voucherCanvas';
import { releaseCustomSchoolFirebase, testFirestoreConnection } from './firebase';
import {
  autoSyncActiveWorkspaceToFirestore,
  buildSuggestedSchoolFirestoreRules,
  parseFirebaseSnippetInput,
  syncWorkspaceSnapshotToFirestore,
  syncWorkspaceToCustomSchoolFirestore,
  testCustomSchoolFirestoreConnection,
} from './services/firestoreSync';
import {
  DemoRoleChoice,
  getDemoCourseMaterialBlob,
  handleDemoApiRequest,
  resetDemoSandbox,
  startDemoRole,
  switchDemoRole,
} from './demo/demoSandbox';

const EMPTY_PROFILE: UserProfile = {
  id: '',
  role: 'student',
  name: 'Guest',
  title: 'MarkIt Portal',
  subtitle: 'Not Signed In',
  initials: 'MK',
  campusCode: 'MK-01',
  campusName: 'MarkIt School Portal',
};

const STORAGE_TOKEN_KEY = 'markit_auth_token';
const STORAGE_DEVICE_ID_KEY = 'markit_device_id';
const STORAGE_ACTIVE_USER_KEY = 'markit_active_user_id';
const STORAGE_REMEMBERED_LOGIN_KEY = 'markit_remembered_login';
const STORAGE_OFFLINE_QUEUE_KEY = 'markit_offline_queue';
const STORAGE_CACHED_WS_PREFIX = 'markit_cached_ws_';
const STORAGE_API_BASE_KEY = 'markit_api_base_url';
const STORAGE_LAST_CUSTOMER_REQ_KEY = 'markit_last_customer_request';

function readRememberedLogin(): PortalState['rememberedLogin'] {
  try {
    const raw = localStorage.getItem(STORAGE_REMEMBERED_LOGIN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NonNullable<PortalState['rememberedLogin']>;
    if (!parsed || !parsed.userId) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveRememberedLogin(info: NonNullable<PortalState['rememberedLogin']>) {
  try {
    localStorage.setItem(STORAGE_REMEMBERED_LOGIN_KEY, JSON.stringify(info));
    state.rememberedLogin = info;
  } catch {
    // ignore storage quota errors
  }
}

function clearRememberedLogin() {
  try {
    localStorage.removeItem(STORAGE_REMEMBERED_LOGIN_KEY);
    localStorage.removeItem(STORAGE_ACTIVE_USER_KEY);
  } catch {
    // ignore
  }
  state.rememberedLogin = null;
}

function loadLastCustomerRequest(): CustomerSubscriptionRequest | null {
  try {
    const raw = localStorage.getItem(STORAGE_LAST_CUSTOMER_REQ_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CustomerSubscriptionRequest;
    return parsed && parsed.id && parsed.email ? parsed : null;
  } catch {
    return null;
  }
}

function saveLastCustomerRequest(req: CustomerSubscriptionRequest | null) {
  try {
    if (!req) {
      localStorage.removeItem(STORAGE_LAST_CUSTOMER_REQ_KEY);
    } else {
      localStorage.setItem(STORAGE_LAST_CUSTOMER_REQ_KEY, JSON.stringify(req));
    }
  } catch {
    // ignore storage quota errors
  }
}

function normalizeBaseUrl(raw: unknown): string {
  const cleaned = String(raw || '').trim().replace(/\/+$/, '');
  return /^https?:\/\/[^/\s]+/i.test(cleaned) ? cleaned : '';
}

function getConfiguredApiBaseUrl(): string {
  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_API_BASE_KEY) : '';
  const fromSaved = normalizeBaseUrl(saved);
  if (fromSaved) return fromSaved;
  const fromEnv = normalizeBaseUrl((import.meta as { env?: Record<string, string> }).env?.VITE_API_BASE_URL);
  if (fromEnv) return fromEnv;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    const proto = window.location.protocol.toLowerCase();
    const isStaticOrNative =
      proto === 'capacitor:' ||
      proto === 'file:' ||
      host.endsWith('.netlify.app') ||
      host.endsWith('.pages.dev') ||
      host.endsWith('.vercel.app') ||
      host.endsWith('.web.app') ||
      host.endsWith('.firebaseapp.com');
    if (isStaticOrNative) {
      return 'https://collagemangementlms.65912.workers.dev';
    }
  }
  return '';
}

function buildApiUrl(path: string): string {
  const base = getConfiguredApiBaseUrl();
  return base ? `${base}${path}` : path;
}

function buildWsUrl(token: string, dateKey: string): string {
  const base = getConfiguredApiBaseUrl();
  const qs = `token=${encodeURIComponent(token)}&dateKey=${encodeURIComponent(dateKey)}`;
  if (base) {
    const u = new URL(base);
    const proto = u.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${u.host}/ws?${qs}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws?${qs}`;
}

function getOrCreateDeviceId(): string {
  const existing = localStorage.getItem(STORAGE_DEVICE_ID_KEY);
  if (existing && existing.length >= 6) return existing;
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const randHex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `web-${crypto.randomUUID()}`
      : `web-${Date.now().toString(36)}-${randHex}`;
  localStorage.setItem(STORAGE_DEVICE_ID_KEY, generated);
  return generated;
}

function loadOfflineQueue(): OfflineQueuedAction[] {
  try {
    const raw = localStorage.getItem(STORAGE_OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(queue: OfflineQueuedAction[]) {
  try {
    localStorage.setItem(STORAGE_OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // ignore storage quota errors
  }
}

const deviceId = getOrCreateDeviceId();
const initialRememberedLogin = typeof localStorage !== 'undefined' ? readRememberedLogin() : null;

const state: PortalState = {
  showSplash: false,
  sessionRestoring: Boolean(typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_TOKEN_KEY)),
  onboardingSlide: 0,
  theme: (localStorage.getItem('markit_theme_mode') as 'light' | 'dark') || 'light',
  routePath: window.location.pathname.toLowerCase(),
  isAuthenticated: false,
  isDemoMode: false,
  adminSetupRequired: false,
  forceLoginMode: false,
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  isSyncingOffline: false,
  offlineQueue: loadOfflineQueue(),
  deviceId,
  busyAction: null,
  currentUser: EMPTY_PROFILE,
  enabledModules: null,
  selectedDate: getTodayDateKey(),
  selectedYear: new Date().getFullYear(),
  annualLeaveLimit: DEFAULT_ANNUAL_LEAVE_LIMIT,
  teacherAnnualLeaveLimit: DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT,
  teacherLeaveQuota: null,
  workingSchedule: null,
  studentLeaveQuotaMap: {},
  teacherAttendance: [],
  teacherSubstitutions: [],
  freePoolTeacherIds: [],
  availableDates: [getTodayDateKey()],
  dailyTrend: [],
  classes: [],
  classIncharges: [],
  subjectClasses: [],
  enabledSections: [],
  timetableSlots: [],
  bankAccounts: [],
  feeChallans: [],
  schoolLogo: (typeof localStorage !== 'undefined' ? localStorage.getItem('markit_custom_school_logo') : undefined) || undefined,
  platformLaunchDate: PLATFORM_LAUNCH_DATE,
  postLoginOnboardingOpen: false,
  postLoginSlide: 0,
  adminLaunchPopupOpen: false,
  schoolMarkazDemoModalOpen: false,
  demoAccessEmail: '',
  demoAccessWhatsapp: '',
  demoOtpChannel: 'email',
  demoAccessSchoolName: '',
  demoAccessRequesterName: '',
  demoAccessPassword: '',
  demoAccessUnlocked: false,
  demoGateTab: 'request',
  demoLoginOtpRequired: false,
  demoLoginExpired: false,
  demoStatusBanner: null,
  adsterraConfig: null,
  demoAdToken: null,
  demoAdVerified: false,
  demoAdBlockerDetected: false,
  demoAdModalOpen: false,
  demoAdCountdown: 15,
  demoAdRequiredSec: 15,
  demoAdSessionId: null,
  demoAdLinkOpened: true,
  demoAdStatusText: null,
  demoAdPurpose: 'request',
  demoAdStartedAtMs: 0,
  demoSubmittedRecord: readSubmittedDemoRecord(),
  demoSubmittedPopupOpen: false,
  demoAllowAnotherRequest: false,
  demoAdBlockGuardActive: false,
  demoAdBlockGuardChecking: false,
  demoAdBlockReason: null,
  demoAdUnavailable: false,
  hxaiDirectPhotoUrl: '',
  subPlanType: 'monthly',
  subSchoolName: '',
  subPrincipalName: '',
  subEmail: '',
  subPhone: '',
  subLocation: '',
  subStudentCount: '',
  subTeacherCount: '',
  subSelectedModules: [...SUBSCRIPTION_MODULE_CHOICES],
  subNotes: '',
  subPaymentMethod: 'bank_raast',
  subPaymentReference: '',
  subPaymentConfirmed: false,
  subReceiptImageUrl: '',
  subBankUsed: PAKISTANI_BANKS_CATALOG[0]?.label || 'EasyPaisa Mobile Account',
  subCustomBankName: '',
  subScannedReceipt: null,
  subIncludeHxAI: false,
  subVoucherCode: '',
  subAppliedVoucher: null,
  subVoucherError: null,
  subExistingRequest: loadLastCustomerRequest(),
  subSubmittedRequest: null,
  saasSimStudents: '5000',
  publicPricing: {
    monthlyPrice: DEFAULT_SAAS_PRICING_FORMULA.monthlyUnder2kPrice ?? 6000,
    yearlyPrice: DEFAULT_SAAS_PRICING_FORMULA.yearlyUnder2kPrice ?? 25000,
    rechargePhone: '+92 300 0000000',
    contactEmail: DEFAULT_SAAS_LANDING_CONFIG.contactEmail,
    saasConfig: { ...DEFAULT_SAAS_LANDING_CONFIG },
    pricingFormula: { ...DEFAULT_SAAS_PRICING_FORMULA },
  },
  feeLockNotice: null,
  invoiceChallanId: null,
  scholarshipModalChallanId: null,
  scholarshipPreviewPercent: 0,
  editFeeModalChallanId: null,
  openFeeMenuId: null,
  feeSearch: '',
  feeStatusFilter: 'all',
  feeClassFilter: 'All',
  feeFilterTab: 'all',
  dismissedFeeAlertChallanId: null,
  classLockModalOpen: false,
  selectedClassForLock: null,
  rejectTrxModalChallanId: null,
  feeLaunchScope: 'class',
  financeSubTab: 'challans',
  feeLaunchClassFilter: 'All',
  teacherAttendanceWindow: null,
  autoFeeConfig: null,
  autoSalaryConfig: null,
  editingExpenseId: null,
  teacherSalaries: [],
  defaultTeacherSalary: 35000,
  salaryMonthFilter: getTodayDateKey().slice(0, 7),
  headBranches: [],
  headMaxCampuses: 5,
  timetableGradeFilter: 'Nursery',
  editingTimetableSlot: null,
  timetableModalOpen: false,
  sectionGradeFilter: 'Nursery',
  yearAnalytics: null,
  studentYearSummary: null,
  studentLeaveQuota: null,
  leaveRequests: [],
  passwordResetRequests: [],
  teacherAllocations: [],
  auditEvents: [],
  watchlist: [],
  directory: [],
  notifications: [],
  studentRecentDays: [],
  studentSubjects: [],
  adminTab: 'overview',
  teacherTab: 'today',
  studentTab: 'today',
  superAdminTab: 'schools',
  superAdminCloudProviderFilter: 'all',
  superAdminOverview: null,
  editingSchool: null,
  createSchoolPlanType: 'yearly',
  createSchoolCustomDays: 30,
  customerSearch: '',
  customerSortBy: 'newest',
  customerFilterStatus: 'all',
  expandedCustomerId: null,
  prefillCustomerSchool: null,
  factoryResetModalOpen: false,
  matchingSchoolsForLogin: [],
  selectedLoginSchoolId: '',
  analyticsViewMode: 'class',
  analyticsClassFilter: 'All',
  analyticsStudentId: '',
  analyticsStudentSearch: '',
  analyticsTeacherId: '',
  analyticsTeacherSearch: '',
  activeClassId: null,
  teacherReviewStage: false,
  auditFilter: 'all',
  gradeFilter: 'Nursery',
  subjectGradeFilter: 'All',
  dirSearch: '',
  dirFormTab: 'bulk',
  dirPageSize: 200,
  subjAssignTeacherId: '',
  subjAssignClass: 'Nursery',
  classStatusFilter: 'all',
  registryClassSearch: '',
  inspectingClassId: null,
  inspectStudentSearch: '',
  inspectStatusFilter: 'all',
  leaveModalStudentId: null,
  lockedModuleModal: null,
  mobileDrawerOpen: false,
  notifPanelOpen: false,
  notifFilterTab: 'all',
  notifSearchId: '',
  forgotModalOpen: false,
  forgotStatusText: null,
  apiBaseUrl: getConfiguredApiBaseUrl(),
  appUpdateAvailable: false,
  appUpdating: false,
  appUpdateMeta: undefined,
  backendUnreachable: false,
  toast: null,
  loginUserId:
    typeof localStorage !== 'undefined' && !localStorage.getItem(STORAGE_TOKEN_KEY)
      ? initialRememberedLogin?.userId || ''
      : '',
  loginPassword: '',
  showLoginPassword: false,
  rememberedLogin: initialRememberedLogin,
  setupAdminId: 'admin',
  setupAdminName: 'Tariq Mahmood',
  setupAdminPassword: '',
  loginError: null,
  deviceLoginLock: null,
  schoolLockNotice: null,
  passwordModalUser: null,
  bulkPasswordScope: 'all',
  lockingSchool: null,
  issuedCred: null,
  adminOtpChallenge: null,
  announcements: [],
  announcementDraftImageUrl: '',
  announcementDraftAudience: 'all',
  announcementDraftPopup: true,
  announcementDraftCategory: 'general',
  announcementDraftClassName: 'PG',
  announcementDraftSectionCode: '',
  announcementDraftTargetUserIds: [],
  announcementDraftTourDate: '',
  announcementDraftTourDest: '',
  announcementDraftTourFee: '',
  announcementDraftTourUseCustomAcc: false,
  announcementDraftTourBankName: '',
  announcementDraftTourAccTitle: '',
  announcementDraftTourAccNumber: '',
  announcementDraftTourIban: '',
  announcementDraftTourFields: [],
  announcementDraftFormFields: [
    { id: 'passport_photo', label: 'Passport Size Photo', type: 'photo', required: true },
    { id: 'cnic_front', label: 'CNIC / B-Form Front Photo', type: 'photo', required: true },
    { id: 'cnic_number', label: 'CNIC / B-Form Number', type: 'text', required: true },
  ],
  announcementDraftFormDeadline: '',
  tourRegistrations: [],
  formSubmissions: [],
  activeTourModalAnnId: null,
  activeTourModalStep: 1,
  activeFormModalAnnId: null,
  activeFormDraftFiles: {},
  activeFormCompressingField: null,
  viewFormSubmissionsAnnId: null,
  adminNewUserRole: 'student',
  adminNewUserNumber: '',
  bulkProvisionRole: 'student',
  schoolToDelete: null,
  courseMaterials: [],
  courseTeacherStats: [],
  courseDateFilter: getTodayDateKey(),
  courseClassFilter: 'All',
  courseTeacherFilter: 'All',
  courseAssignClass: 'Nursery',
  courseSelectedSubjectId: '',
  courseDraftType: 'voice_log',
  courseDraftTextContent: '',
  courseDraftPdfAccessMode: 'open_and_download',
  courseDraftPdfDataUrl: '',
  courseDraftPdfName: '',
  courseDraftPdfSize: 0,
  courseViewingMaterial: null,
  voiceLogRecording: false,
  voiceLogLang: 'en-US',
  voiceLogTranscript: '',
  voiceLogBulletsText: '',
  teacherCourseSubTab: 'syllabus',
  studentCourseSubTab: 'all',
  assignmentModalMaterial: null,
  studentSubmittingMaterial: null,
  customProfileFields: [],
  viewingUserProfileUser: null,
  schoolFirebaseConfig: null,
  schoolStorage: null,
  activeModuleLaunch: null,
  dismissedModuleLaunchId: null,
  hxaiAccess: null,
  hxaiConfig: null,
  hxaiMessages: [],
  hxaiTeacherMode: 'assignment_check',
  hxaiSelectedMaterialId: '',
  hxaiSelectedStudentId: '',
  hxaiCustomText: '',
  hxaiTeacherResult: null,
  hxaiQuizResult: null,
  hxaiQuizSubjectId: '',
  hxaiQuizInstruction: '',
  hxaiUsageTeacherFilter: 'all',
  hxaiTeacherUsageLogs: [],
  hxaiChatAttachedFile: null,
  hxaiPendingFileQuiz: null,
  examRooms: [],
  examCycles: [],
  examPapers: [],
  examResultSubmissions: [],
  teacherDuties: [],
  studentExamSeats: [],
  studentExamResults: null,
  adminExamSubTab: 'rooms',
  teacherExamSubTab: 'duty',
  studentExamSubTab: 'datesheet',
  sidebarExpandedGroups: [],
  missingTeacherBannerDismissed: false,
  missingTeacherBannerExpanded: false,
  selectedExamCycleId: '',
  selectedExamSlotId: '',
  ocrMarksRows: [],
  ocrResultNote: '',
  ocrClassName: '',ocrSubjectName:'',ocrTranscript:'',
  ocrExamId: 'Mid-Term Exam',
  ocrMaxMarks: 100,
  previewReceiptImageUrl: null,
  installApkModalOpen: false,
  apkReleaseInfo: {
    loading: false,
    checked: false,
    available: true,
    versionName: '1.1.0',
    versionCode: 3,
    sizeBytes: 2578281,
    sha256: 'e3a36759e11b34b386a65e2ee5a56ad724fe0b65f6684c069a9827310b824483',
    downloadUrl: '/downloads/MarkIt.apk',
    releasePageUrl: '',
  },
  installDownloadState: {
    activeTarget: null,
    progress: 0,
    statusText: '',
    animateOpenOnce: true,
    desktopAvailable: true,
    desktopFilename: 'MarkIt-Setup-x64.exe',
    desktopSizeBytes: 517638,
    desktopSha256: 'c8d138462c62ea7024dcf87a0cebb77e55e9893b6782721036aa167d43e4bcf6',
    wizardStep: 1,
    wizardPlatform: 'windows',
    installPath: 'C:\\Users\\Student\\AppData\\Local\\Programs\\MarkIt Campus',
    createDesktopShortcut: true,
    createStartMenu: true,
    launchAfterInstall: true,
    bytesLoaded: 0,
    bytesTotal: 517638,
    downloadDone: false,
    downloadError: undefined,
    backendCheckStatus: 'idle',
  },
};

let authToken: string | null = localStorage.getItem(STORAGE_TOKEN_KEY);
let quizRequest='',quizFollowups=0;
let courseDocumentText='',studentDocumentText='';
let micLang = state.voiceLogLang;
let formattedDiary='';
let courseDraftMimeType = '';
let courseDraftPhotoMeta: PhotoOriginalMeta | null = null;
let studentDraftFileDataUrl = '';
let studentDraftFileName = '';
let studentDraftPhotoMeta: PhotoOriginalMeta | null = null;
let studentDraftFileMeta: SubmissionFileMeta | null = null;
let voiceRecognition: {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort?: () => void;
  onresult: ((ev: any) => void) | null;
  onerror: ((ev: any) => void) | null;
  onend: (() => void) | null;
} | null = null;
let activeCourseVoiceStop: (() => void) | null = null;
let ws: WebSocket | null = null;
let devicePollTimer: number | null = null;
let demoAdTimerId: number | null = null;
let demoAdBlockMonitorId: number | null = null;
let demoAdGuardVisibilityBound = false;
let lastRenderedAuth = false;
let lastRenderedViewKey = '';
let toastHideTimer: number | null = null;
let pendingSyncRenderWhileEditing = false;
let syncBlurListenerBound = false;
let minHeightReleaseRaf: number | null = null;

function syncNativeAndroidAdMobState() {
  if (!isAndroidApp() || !state.adsterraConfig?.admobEnabled) return;
  const cfg = state.adsterraConfig;
  const allowNativeBanner = Boolean(
    cfg.enabled &&
      cfg.admobBannerUnitId &&
      !state.isAuthenticated &&
      !state.installApkModalOpen
  );
  syncAndroidAdMobConfig(
    cfg.admobAppId || '',
    cfg.admobBannerUnitId || '',
    allowNativeBanner,
    cfg.blockAdultAds !== false,
    cfg.admobAppOpenUnitId || ''
  );
}

async function fetchPublicAdsterraConfig() {
  const res = await api('/api/public/adsterra-config');
  if (res.ok && res.data?.config) {
    state.adsterraConfig = res.data.config;
    if (!state.adsterraConfig?.activeGate) {
      state.demoAdBlockerDetected = false;
    }
    syncNativeAndroidAdMobState();
    if (state.schoolMarkazDemoModalOpen || state.routePath === '/demo') {
      render();
    } else if (!state.isAuthenticated) {
      if (state.adsterraConfig?.enabled === false || state.adsterraConfig?.saasMixAdsEnabled === false) {
        const tag = document.activeElement?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          render();
        }
      } else {
        mountSaasLandingMixedAds();
      }
    }
  }
}

function readSubmittedDemoRecord(): PortalState['demoSubmittedRecord'] {
  try {
    const raw = localStorage.getItem('markit_demo_req_submitted_v1');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      email?: string;
      schoolName?: string;
      submittedAtMs?: number;
      expiresAtMs?: number;
      alreadyApproved?: boolean;
    };
    if (!parsed || typeof parsed.email !== 'string' || !parsed.email.trim()) return null;
    const submittedAtMs = Number(parsed.submittedAtMs || Date.now());
    const expiresAtMs = Number(parsed.expiresAtMs || submittedAtMs + 24 * 60 * 60 * 1000);
    return {
      email: parsed.email.trim(),
      schoolName: typeof parsed.schoolName === 'string' ? parsed.schoolName.trim() : undefined,
      submittedAtMs,
      expiresAtMs,
      alreadyApproved: Boolean(parsed.alreadyApproved),
    };
  } catch {
    return null;
  }
}

function saveSubmittedDemoRecord(rec: NonNullable<PortalState['demoSubmittedRecord']>) {
  try {
    localStorage.setItem('markit_demo_req_submitted_v1', JSON.stringify(rec));
  } catch {
    // ignore storage quota errors
  }
}

function clearSubmittedDemoRecord() {
  try {
    localStorage.removeItem('markit_demo_req_submitted_v1');
  } catch {
    // ignore storage errors
  }
}

function syncDemoGateFormDraft() {
  const form = document.getElementById('demo-email-gate-form') as HTMLFormElement | null;
  if (!form) return;
  const fd = new FormData(form);
  state.demoAccessEmail = String(fd.get('email') || state.demoAccessEmail || '').trim();
  state.demoOtpChannel = 'email';
  const school = fd.get('schoolName');
  if (school !== null) state.demoAccessSchoolName = String(school || '').trim();
  const reqName = fd.get('requesterName');
  if (reqName !== null) state.demoAccessRequesterName = String(reqName || '').trim();
  const pwd = fd.get('password');
  if (pwd !== null) state.demoAccessPassword = String(pwd || '').trim();
}

function stopDemoAdCountdown() {
  if (demoAdTimerId !== null) {
    window.clearInterval(demoAdTimerId);
    demoAdTimerId = null;
  }
}

function syncDemoAdCountdownUI() {
  if (!state.demoAdModalOpen || state.demoAdBlockerDetected || state.demoAdUnavailable) return;
  const requiredSec = Math.max(5, state.demoAdRequiredSec || state.adsterraConfig?.watchDurationSec || 15);
  const startedAt = state.demoAdStartedAtMs || Date.now();
  const elapsedSec = Math.max(0, (Date.now() - startedAt) / 1000);
  const remaining = Math.max(0, Math.ceil(requiredSec - elapsedSec));
  const progressPct = Math.min(100, Math.max(0, Math.round((elapsedSec / requiredSec) * 100)));
  const isLoginPurpose = state.demoAdPurpose === 'login';
  const isAnotherPurpose = state.demoAdPurpose === 'another';
  const isAiPurpose = state.demoAdPurpose === 'ai';
  state.demoAdCountdown = remaining;

  const topTimer = document.getElementById('demo-ad-top-timer');
  if (topTimer) topTimer.textContent = `${remaining}s`;

  const readyHint = isLoginPurpose
    ? 'Tap ✕ to enter demo'
    : isAnotherPurpose
      ? 'Tap ✕ to open new form'
      : isAiPurpose
        ? 'Tap ✕ to continue to HxAI'
        : 'Tap ✕ to submit request';

  const timerLabel = document.getElementById('demo-ad-timer-label');
  if (timerLabel) {
    timerLabel.textContent = remaining > 0 ? `Please wait ${remaining}s to close` : `✓ ${readyHint}`;
    timerLabel.className = remaining > 0 ? 'text-slate-300' : 'text-emerald-400 font-bold';
  }

  const pctEl = document.getElementById('demo-ad-pct');
  if (pctEl) pctEl.textContent = `${remaining > 0 ? progressPct : 100}%`;

  const barEl = document.getElementById('demo-ad-progress-bar') as HTMLElement | null;
  if (barEl) barEl.style.width = `${remaining > 0 ? progressPct : 100}%`;

  const skipPill = document.getElementById('demo-ad-skip-pill');
  const cancelXBtn = document.getElementById('demo-ad-cancel-x') as HTMLButtonElement | null;
  const btn = document.getElementById('demo-ad-verify-btn') as HTMLButtonElement | null;
  const btnLabel = document.getElementById('demo-ad-btn-label');
  if (remaining <= 0) {
    state.demoAdStatusText = null;
    if (skipPill) {
      skipPill.classList.remove('inline-flex');
      skipPill.classList.add('hidden');
    }
    if (cancelXBtn) {
      cancelXBtn.classList.remove('inline-flex');
      cancelXBtn.classList.add('hidden');
    }
    if (btn && state.busyAction !== 'demo-ad-complete') {
      btn.disabled = false;
      btn.removeAttribute('disabled');
      btn.classList.remove('hidden');
      btn.classList.add('inline-flex');
      btn.title = readyHint;
    }
    if (btnLabel && state.busyAction !== 'demo-ad-complete') {
      btnLabel.textContent = 'Continue ✓';
    }
    stopDemoAdCountdown();
  } else {
    if (skipPill) {
      skipPill.classList.remove('hidden');
      skipPill.classList.add('inline-flex');
    }
    if (cancelXBtn) {
      cancelXBtn.classList.remove('hidden');
      cancelXBtn.classList.add('inline-flex');
    }
    if (btn) {
      btn.disabled = true;
      btn.classList.remove('inline-flex');
      btn.classList.add('hidden');
    }
  }
}

function startDemoAdCountdown() {
  stopDemoAdCountdown();
  if (!state.demoAdStartedAtMs) state.demoAdStartedAtMs = Date.now();
  syncDemoAdCountdownUI();
  demoAdTimerId = window.setInterval(() => {
    if (!state.demoAdModalOpen || state.demoAdBlockerDetected || state.demoAdUnavailable) {
      stopDemoAdCountdown();
      return;
    }
    syncDemoAdCountdownUI();
  }, 250);
}

interface AdBlockCheckResult {
  status: 'ok' | 'blocked' | 'unavailable' | 'offline';
  blocked: boolean;
  unavailable: boolean;
  reason: 'extension' | 'dns' | 'both' | null;
}

async function detectAdBlocker(scriptUrl?: string): Promise<AdBlockCheckResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline', blocked: false, unavailable: true, reason: null };
  }

  // Signal 1: Reliable cosmetic ad-bait element check (after browser layout flush)
  let extensionBlocked = false;
  try {
    const bait = document.createElement('div');
    bait.className = 'adsbox ad-banner textads banner-ads';
    bait.setAttribute('aria-hidden', 'true');
    bait.style.position = 'fixed';
    bait.style.left = '-9999px';
    bait.style.top = '0px';
    bait.style.width = '16px';
    bait.style.height = '16px';
    bait.style.display = 'block';
    bait.style.visibility = 'visible';
    bait.style.pointerEvents = 'none';
    bait.innerHTML = '&nbsp;';
    document.body.appendChild(bait);
    await new Promise((r) => window.requestAnimationFrame(() => window.setTimeout(r, 80)));
    const cs = window.getComputedStyle(bait);
    const rect = bait.getBoundingClientRect();
    if (
      !document.body.contains(bait) ||
      cs.display === 'none' ||
      cs.visibility === 'hidden' ||
      rect.height === 0 ||
      rect.width === 0
    ) {
      extensionBlocked = true;
    }
    bait.remove();
  } catch {
    extensionBlocked = false;
  }

  // Verify live backend reachability before blaming DNS or ad blockers
  let backendReachable = false;
  try {
    const healthCtrl = new AbortController();
    const healthTid = window.setTimeout(() => healthCtrl.abort(), 4000);
    const hr = await fetch('/api/health', { cache: 'no-store', signal: healthCtrl.signal });
    window.clearTimeout(healthTid);
    backendReachable = hr.ok;
  } catch {
    backendReachable = false;
  }

  if (!backendReachable && !extensionBlocked) {
    return { status: 'offline', blocked: false, unavailable: true, reason: null };
  }

  // Signal 2: Probe real Adsterra domains and measure speed to distinguish
  // instant DNS/blocker refusal (< 2.5s) from slow network / ad server timeout.
  let okCount = 0;
  let fastFailCount = 0;
  let slowFailCount = 0;
  const probeSet = new Set<string>([...DEMO_ADSTERRA_UNITS.probeUrls]);
  if (scriptUrl) {
    try {
      const parsed = new URL(scriptUrl);
      if (parsed.protocol === 'https:') probeSet.add(parsed.toString());
    } catch {
      // ignore invalid URL
    }
  }
  const probes = Array.from(probeSet);
  await Promise.all(
    probes.map(async (target) => {
      const t0 = performance.now();
      try {
        const ctrl = new AbortController();
        const tid = window.setTimeout(() => ctrl.abort(), 6000);
        await fetch(target, {
          method: 'GET',
          mode: 'no-cors',
          cache: 'no-store',
          signal: ctrl.signal,
        });
        window.clearTimeout(tid);
        okCount += 1;
      } catch {
        const dt = performance.now() - t0;
        if (dt < 2500) {
          fastFailCount += 1;
        } else {
          slowFailCount += 1;
        }
      }
    })
  );

  // Confirmed browser ad blocker (cosmetic filter actually hid our bait element)
  if (extensionBlocked) {
    return {
      status: 'blocked',
      blocked: true,
      unavailable: false,
      reason: fastFailCount >= 2 ? 'both' : 'extension',
    };
  }

  // Confirmed DNS-level ad block: backend is online, NO extension,
  // yet EVERY ad endpoint was actively refused almost instantly (< 2.5s).
  if (okCount === 0 && fastFailCount === probes.length && probes.length >= 2) {
    return {
      status: 'blocked',
      blocked: true,
      unavailable: false,
      reason: 'dns',
    };
  }

  // No ad blocker confirmed, but ad servers didn't respond right now.
  // Do NOT falsely show "Ad Blocker / DNS Detected" — show calm Retry message instead!
  if (okCount === 0 && (slowFailCount > 0 || fastFailCount > 0)) {
    return {
      status: 'unavailable',
      blocked: false,
      unavailable: true,
      reason: null,
    };
  }

  return { status: 'ok', blocked: false, unavailable: false, reason: null };
}

function stopDemoAdBlockMonitor() {
  if (demoAdBlockMonitorId !== null) {
    window.clearInterval(demoAdBlockMonitorId);
    demoAdBlockMonitorId = null;
  }
}

async function runDemoAdBlockGuard(showFeedback = false) {
  if (!state.isDemoMode) return;
  if (!state.adsterraConfig) {
    await fetchPublicAdsterraConfig();
  }
  const cfg = state.adsterraConfig;
  if (cfg && (!cfg.enabled || !cfg.requireAdForDemo)) {
    state.demoAdBlockGuardActive = false;
    state.demoAdUnavailable = false;
    state.demoAdBlockReason = null;
    return;
  }
  state.demoAdBlockGuardChecking = true;
  if (showFeedback) render();

  const check = await detectAdBlocker(cfg?.scriptUrl);
  state.demoAdBlockGuardChecking = false;
  if (!state.isDemoMode) return;

  const wasLocked = Boolean(state.demoAdBlockGuardActive);
  const wasUnavailable = Boolean(state.demoAdUnavailable);
  state.demoAdBlockGuardActive = check.blocked;
  state.demoAdUnavailable = check.unavailable;
  state.demoAdBlockReason = check.reason;

  if (check.blocked) {
    if (!wasLocked || showFeedback) {
      showToast(
        check.reason === 'dns'
          ? 'Private DNS / Ad-Block DNS detected! Disable it to use Demo.'
          : 'Ad Blocker detected! Disable it to use Demo.'
      );
    }
    render();
  } else if (check.unavailable) {
    if (showFeedback) {
      showToast('Sponsor ad system not responding right now. Please tap Retry Ad.');
    }
    if (!wasUnavailable || wasLocked || showFeedback) {
      render();
    }
  } else {
    if (wasLocked || wasUnavailable) {
      showToast('Sponsor ads verified! Demo account active.');
      render();
    } else if (showFeedback) {
      showToast('Ads active — no blocker detected!');
      render();
    } else {
      mountDemoInlineBanner();
    }
  }
}

function startDemoAdBlockMonitor() {
  stopDemoAdBlockMonitor();
  if (!demoAdGuardVisibilityBound) {
    demoAdGuardVisibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        if (state.demoAdModalOpen && !state.demoAdBlockerDetected && !state.demoAdUnavailable) {
          syncDemoAdCountdownUI();
        }
        if (state.isDemoMode) {
          void runDemoAdBlockGuard(false);
        }
      }
    });
  }
  void runDemoAdBlockGuard(false);
  demoAdBlockMonitorId = window.setInterval(() => {
    if (!state.isDemoMode) {
      stopDemoAdBlockMonitor();
      return;
    }
    void runDemoAdBlockGuard(false);
  }, 25000);
}

function getSafeDirectAdUrl(): string | null {
  const raw = (state.adsterraConfig?.directLinkUrl || '').trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function buildAdFrameUrl(params: Record<string, string | number>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    qs.set(k, String(v));
  }
  qs.set('_j', String(Math.floor(Math.random() * 900000 + 100000)));
  return buildApiUrl(`/api/public/ad-frame?${qs.toString()}`);
}

function buildAdsterraFallbackSrcDoc(
  key: string,
  width: number,
  height: number,
  scriptUrl: string
): string {
  const originBase = typeof window !== 'undefined' ? window.location.origin : '';
  const safeAtOptions = JSON.stringify({
    key,
    format: 'iframe',
    height,
    width,
    params: {},
  }).replace(/</g, '\\u003c');
  return `<!doctype html><html><head>${originBase ? `<base href="${escapeHtml(originBase)}/" target="_blank">` : '<base target="_blank">'}<meta name="markit-ad-frame" content="1"><meta name="referrer" content="strict-origin-when-cross-origin"></head><body style="margin:0;padding:0;display:flex;align-items:center;justify-content:center;background:transparent;overflow:hidden;"><script>var atOptions=${safeAtOptions};</script><script data-cfasync="false" src="${escapeHtml(scriptUrl)}"></script></body></html>`;
}

function mountDirectNativeAdIntoSlot(
  slot: HTMLElement,
  containerId: string,
  scriptUrl: string,
  darkTone: boolean
) {
  slot.innerHTML = '';
  // Ensure only one container with this zone ID exists in the document at a time
  const existingContainer = document.getElementById(containerId);
  if (existingContainer && existingContainer.parentElement !== slot) {
    existingContainer.remove();
  }
  document
    .querySelectorAll<HTMLScriptElement>(`script[data-markit-native-src="${scriptUrl}"]`)
    .forEach((s) => s.remove());

  const holder = document.createElement('div');
  holder.className = 'w-full min-h-[96px] flex flex-col items-center justify-center';
  const targetDiv = document.createElement('div');
  targetDiv.id = containerId;
  targetDiv.className = 'w-full';
  holder.appendChild(targetDiv);
  slot.appendChild(holder);

  const script = document.createElement('script');
  script.async = true;
  script.setAttribute('data-cfasync', 'false');
  script.dataset.markitNativeSrc = scriptUrl;
  script.referrerPolicy = 'strict-origin-when-cross-origin';
  script.src = scriptUrl;
  holder.appendChild(script);

  const slotId = slot.id;
  if (slotId) {
    window.setTimeout(() => {
      const currentSlot = document.getElementById(slotId);
      if (!currentSlot || !currentSlot.contains(targetDiv)) return;
      const hasNativeContent =
        targetDiv.children.length > 0 ||
        targetDiv.innerText.trim().length > 8 ||
        targetDiv.scrollHeight >= 28;
      if (!hasNativeContent) {
        renderPartnerDirectFallbackIntoSlot(currentSlot, false, darkTone);
      }
    }, 6500);
  }
}

function renderPartnerDirectFallbackIntoSlot(
  slot: HTMLElement,
  compact = true,
  darkTone = false
) {
  const directUrl = getSafeDirectAdUrl();
  const slotWidth = slot.clientWidth || slot.getBoundingClientRect().width || 0;
  const isNarrowRail = slotWidth > 0 && slotWidth < 240;
  slot.innerHTML = '';

  const wrap = document.createElement('div');
  if (isNarrowRail) {
    wrap.className = darkTone
      ? 'w-full h-full min-h-[120px] px-3 py-4 flex flex-col items-center justify-center gap-3 text-center rounded-xl bg-gradient-to-b from-[#0f2557] via-[#132d6b] to-slate-900 border border-amber-400/35 text-white'
      : 'w-full h-full min-h-[100px] px-3 py-3 flex flex-col items-center justify-center gap-2 text-center rounded-xl bg-gradient-to-b from-slate-50 via-blue-50/70 to-amber-50/60 dark:from-slate-900 dark:via-[#0f2147] dark:to-slate-900 text-slate-900 dark:text-white';
  } else {
    wrap.className = darkTone
      ? 'w-full h-full min-h-[64px] px-3.5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 text-left rounded-xl bg-gradient-to-r from-[#0f2557] via-[#132d6b] to-slate-900 border border-amber-400/35 text-white'
      : 'w-full h-full min-h-[54px] px-3.5 py-2 flex items-center justify-between gap-2.5 text-left rounded-xl bg-gradient-to-r from-slate-50 via-blue-50/70 to-amber-50/60 dark:from-slate-900 dark:via-[#0f2147] dark:to-slate-900 text-slate-900 dark:text-white';
  }

  const left = document.createElement('div');
  left.className = isNarrowRail
    ? 'min-w-0 flex flex-col items-center gap-2'
    : 'min-w-0 flex items-center gap-2.5 flex-1';

  const badge = document.createElement('span');
  badge.className =
    'px-1.5 py-0.5 rounded bg-amber-400 text-[#071947] text-[9px] font-black uppercase tracking-wider shrink-0';
  badge.textContent = 'Sponsor';

  const copyWrap = document.createElement('div');
  copyWrap.className = 'min-w-0';

  const titleEl = document.createElement('p');
  titleEl.className = darkTone
    ? isNarrowRail
      ? 'text-[11px] font-bold text-white leading-snug'
      : 'text-xs font-bold text-white truncate'
    : isNarrowRail
      ? 'text-[11px] font-bold text-[#0a2463] dark:text-amber-300 leading-snug'
      : 'text-xs font-bold text-[#0a2463] dark:text-amber-300 truncate';
  titleEl.textContent = darkTone
    ? isNarrowRail
      ? 'Ad did not load'
      : 'Ad did not load — tap Retry or open sponsor offer'
    : compact
      ? 'Verified Education Partner'
      : 'Sponsored Partner — Education Tools';

  const subEl = document.createElement('p');
  subEl.className = darkTone
    ? isNarrowRail
      ? 'text-[10px] text-slate-300 leading-snug'
      : 'text-[10px] text-slate-300 truncate'
    : 'text-[10px] text-slate-500 dark:text-slate-400 truncate';
  subEl.textContent = darkTone
    ? 'Tap Retry ↻ to reload ad'
    : 'Family-safe sponsor';

  copyWrap.appendChild(titleEl);
  if (!compact || darkTone) copyWrap.appendChild(subEl);
  left.appendChild(badge);
  left.appendChild(copyWrap);
  wrap.appendChild(left);

  const actions = document.createElement('div');
  actions.className = isNarrowRail
    ? 'flex flex-col items-stretch gap-2 w-full'
    : 'flex items-center gap-1.5 shrink-0';

  const retryBtn = document.createElement('button');
  retryBtn.type = 'button';
  retryBtn.setAttribute('data-action', 'retry-demo-ad-units');
  retryBtn.className = darkTone
    ? 'h-8 px-3 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer touch-manipulation'
    : 'h-8 px-2.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer touch-manipulation';
  retryBtn.textContent = '↻ Retry';
  actions.appendChild(retryBtn);

  if (directUrl) {
    const a = document.createElement('a');
    a.href = directUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer sponsored';
    a.className =
      'h-8 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#071947] text-[11px] font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap no-underline';
    a.textContent = 'Open Offer ↗';
    actions.appendChild(a);
  }

  wrap.appendChild(actions);
  slot.appendChild(wrap);
}

function isSelfAppLoadedInIframe(iframe: HTMLIFrameElement): boolean {
  try {
    const doc = iframe.contentDocument;
    if (!doc) return false;
    if (doc.getElementById('app')) return true;
    if (/\bMarkIt\b/i.test(doc.title || '')) return true;
    if (!doc.querySelector('meta[name="markit-ad-frame"]')) {
      const txt = (doc.body?.innerText || '').trim();
      if (!txt || txt.startsWith('{') || txt.includes('MarkIt')) return true;
    }
    return false;
  } catch {
    return false;
  }
}

function scheduleEmptyAdSlotFallback(
  slotId: string,
  iframe: HTMLIFrameElement,
  compact = true,
  darkTone = false
) {
  window.setTimeout(() => {
    const slot = document.getElementById(slotId);
    if (!slot || !slot.contains(iframe)) return;
    try {
      const doc = iframe.contentDocument;
      if (isSelfAppLoadedInIframe(iframe)) {
        renderPartnerDirectFallbackIntoSlot(slot, compact, darkTone);
        return;
      }
      const body = doc?.body;
      const hasVisual = Boolean(
        body &&
          (body.querySelector('img, iframe, ins, video, canvas, svg, a[href], object, embed') ||
            (body.innerText.trim().length > 8 && body.scrollHeight >= 24) ||
            Array.from(body.children).some((el) => el.tagName !== 'SCRIPT' && (el as HTMLElement).offsetHeight >= 24))
      );
      if (!hasVisual) {
        renderPartnerDirectFallbackIntoSlot(slot, compact, darkTone);
      }
    } catch {
      renderPartnerDirectFallbackIntoSlot(slot, compact, darkTone);
    }
  }, 6500);
}

function mountProtectedAdsterraIframe(
  slot: HTMLElement,
  slotId: string,
  unit: { key: string; scriptUrl: string; width: number; height: number },
  title: string,
  compact: boolean,
  darkTone: boolean
) {
  slot.dataset.loaded = '1';
  slot.innerHTML = '';

  const iframe = document.createElement('iframe');
  iframe.width = String(unit.width);
  iframe.height = String(unit.height);
  iframe.frameBorder = '0';
  iframe.scrolling = 'no';
  iframe.title = title;
  iframe.style.border = '0';
  iframe.style.width = '100%';
  iframe.style.maxWidth = `${unit.width}px`;
  iframe.style.display = 'block';
  iframe.style.margin = '0 auto';
  iframe.setAttribute(
    'sandbox',
    'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation'
  );
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  iframe.addEventListener('load', () => {
    if (!iframe.dataset.srcdocFallback && isSelfAppLoadedInIframe(iframe)) {
      iframe.dataset.srcdocFallback = '1';
      iframe.removeAttribute('src');
      iframe.srcdoc = buildAdsterraFallbackSrcDoc(
        unit.key,
        unit.width,
        unit.height,
        unit.scriptUrl
      );
    }
  });
  iframe.src = buildAdFrameUrl({
    mode: 'banner',
    key: unit.key,
    w: unit.width,
    h: unit.height,
    src: unit.scriptUrl,
    safe: state.adsterraConfig?.blockAdultAds === false ? '0' : '1',
  });
  slot.appendChild(iframe);
  scheduleEmptyAdSlotFallback(slotId, iframe, compact, darkTone);
}

function mountDemoInlineBanner() {
  if (!state.isDemoMode || state.demoAdBlockGuardActive || state.demoAdModalOpen) return;
  if (state.adsterraConfig && !state.adsterraConfig.enabled) return;
  const slot = document.getElementById('markit-demo-inline-ad');
  if (!slot || slot.dataset.loaded === '1') return;

  const isMobile = window.innerWidth < 768;
  const unit = isMobile
    ? DEMO_ADSTERRA_UNITS.banners.mobile320x50
    : DEMO_ADSTERRA_UNITS.banners.leaderboard728x90;
  mountProtectedAdsterraIframe(
    slot,
    'markit-demo-inline-ad',
    unit,
    'Sponsored Demo Banner',
    true,
    false
  );
}

function mountDemoWorkspaceAds() {
  if (!state.isDemoMode || state.demoAdBlockGuardActive || state.demoAdModalOpen) return;
  const cfg = state.adsterraConfig;
  if (cfg && cfg.enabled === false) return;

  const isMobile = window.innerWidth < 768;
  const horizUnit = isMobile
    ? DEMO_ADSTERRA_UNITS.banners.mobile320x50
    : DEMO_ADSTERRA_UNITS.banners.leaderboard728x90;

  const hasWebAdMob = Boolean(
    cfg?.admobEnabled &&
      ((cfg.admobWebPublisherId && cfg.admobWebBannerSlot) ||
        (cfg.admobWebBannerSlot && cfg.admobWebBannerSlot.startsWith('/')))
  );
  const mixMode = cfg?.adNetworkMixMode || 'smart_pk_yield';
  const configSig = `demo|${mixMode}|${hasWebAdMob ? '1' : '0'}|${cfg?.admobWebPublisherId || ''}|${cfg?.admobWebBannerSlot || ''}|${cfg?.directLinkUrl || ''}`;

  const targets: Array<{ id: string; title: string; preferAdMob: boolean }> = [
    { id: 'markit-demo-hxai-tools-ad', title: 'Sponsored HxTools Ad', preferAdMob: hasWebAdMob && mixMode !== 'adsterra_first' },
    { id: 'markit-demo-hxai-chat-ad', title: 'Sponsored HxAI Ad', preferAdMob: hasWebAdMob && mixMode !== 'adsterra_first' },
    { id: 'markit-demo-workspace-bottom-ad', title: 'Sponsored Demo Ad', preferAdMob: hasWebAdMob && mixMode !== 'admob_first' },
  ];

  for (const t of targets) {
    const el = document.getElementById(t.id);
    if (!el) continue;
    if (el.dataset.loaded === '1' && el.dataset.configSig === configSig) continue;
    delete el.dataset.loaded;
    el.dataset.configSig = configSig;
    const mountFallback = () =>
      mountProtectedAdsterraIframe(el, t.id, horizUnit, t.title, true, false);
    if (
      !t.preferAdMob ||
      !mountGoogleWebAdInSlot(
        t.id,
        cfg?.admobWebPublisherId || '',
        cfg?.admobWebBannerSlot || '',
        horizUnit.width,
        horizUnit.height,
        mountFallback
      )
    ) {
      mountFallback();
    }
  }
}

function mountAdsterraBannerInSlot() {
  const slot = document.getElementById('markit-adsterra-slot');
  const rawScript = state.adsterraConfig?.scriptUrl;
  if (!slot || !rawScript || slot.dataset.loaded === '1') return;
  let parsed: URL;
  try {
    parsed = new URL(rawScript);
  } catch {
    return;
  }
  if (parsed.protocol !== 'https:') return;

  const key = (state.adsterraConfig?.scriptKey || '').trim();
  const safeKey = key && /^[a-zA-Z0-9_-]{4,120}$/.test(key) ? key : DEMO_ADSTERRA_UNITS.banners.rect300x250.key;
  mountProtectedAdsterraIframe(
    slot,
    'markit-adsterra-slot',
    { key: safeKey, scriptUrl: parsed.toString(), width: 300, height: 250 },
    'Sponsor Ad',
    false,
    true
  );
}

function mountAdsterraNativeInSlot() {
  const slot = document.getElementById('markit-adsterra-native-slot');
  if (!slot || slot.dataset.loaded === '1') return;
  const { containerId, scriptUrl } = DEMO_ADSTERRA_UNITS.nativeBanner;
  if (!containerId || !scriptUrl) return;
  slot.dataset.loaded = '1';
  mountDirectNativeAdIntoSlot(slot, containerId, scriptUrl, true);
}

function mountAdsterraIframeUnit(
  slotId: string,
  unit: { key: string; scriptUrl: string; width: number; height: number },
  title = 'Sponsor Ad',
  darkTone = false
) {
  const slot = document.getElementById(slotId);
  if (!slot || slot.dataset.loaded === '1') return;
  if (!unit.scriptUrl || !unit.scriptUrl.startsWith('https://')) return;
  mountProtectedAdsterraIframe(slot, slotId, unit, title, unit.height <= 90, darkTone);
}

function ensureAdSenseScriptLoaded(pubId: string): boolean {
  if (!/^ca-pub-\d{10,20}$/.test(pubId)) return false;
  const existing = document.querySelector<HTMLScriptElement>(
    `script[data-markit-adsense="${pubId}"]`
  );
  if (existing) return true;
  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.dataset.markitAdsense = pubId;
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(pubId)}`;
  document.head.appendChild(script);
  return true;
}

function ensureGptScriptLoaded(): boolean {
  const existing = document.querySelector<HTMLScriptElement>('script[data-markit-gpt="1"]');
  const win = window as unknown as {
    googletag?: { cmd?: Array<() => void> };
  };
  win.googletag = win.googletag || { cmd: [] };
  win.googletag.cmd = win.googletag.cmd || [];
  if (existing) return true;
  const script = document.createElement('script');
  script.async = true;
  script.dataset.markitGpt = '1';
  script.src = 'https://securepubads.g.doubleclick.net/tag/js/gpt.js';
  document.head.appendChild(script);
  return true;
}

function mountGoogleWebAdInSlot(
  slotId: string,
  pubId: string,
  slotOrPath: string,
  width: number,
  height: number,
  onUnfilled?: () => void
): boolean {
  const host = document.getElementById(slotId);
  if (!host || host.dataset.loaded === '1') return false;
  const cleanPub = pubId.trim();
  const cleanSlot = slotOrPath.trim();
  if (!cleanSlot) return false;
  const enforceFamilySafe = !state.adsterraConfig || state.adsterraConfig.blockAdultAds !== false;

  const scheduleFallbackCheck = (insEl?: HTMLElement) => {
    if (!onUnfilled) return;
    window.setTimeout(() => {
      const currentHost = document.getElementById(slotId);
      if (!currentHost) return;
      const status = insEl?.getAttribute('data-ad-status') || '';
      const hasContent = currentHost.querySelector('iframe') && currentHost.offsetHeight >= 24;
      if (status === 'unfilled' || !hasContent) {
        delete currentHost.dataset.loaded;
        onUnfilled();
      }
    }, 2400);
  };

  // GPT / Google Ad Manager Ad Unit Path (e.g. /1234567/rewarded)
  if (/^\/[a-zA-Z0-9_.,/-]{3,160}$/.test(cleanSlot)) {
    host.dataset.loaded = '1';
    host.innerHTML = '';
    const divId = `gpt-${slotId}-${Date.now()}`;
    const container = document.createElement('div');
    container.id = divId;
    container.style.minWidth = `${Math.min(width, 300)}px`;
    container.style.minHeight = `${height}px`;
    container.style.display = 'flex';
    container.style.alignItems = 'center';
    container.style.justifyContent = 'center';
    host.appendChild(container);
    ensureGptScriptLoaded();
    const win = window as unknown as {
      googletag?: {
        cmd: Array<() => void>;
        defineSlot?: (path: string, size: [number, number], id: string) => { addService: (svc: unknown) => void } | null;
        pubads?: () => {
          enableSingleRequest: () => void;
          setTargeting?: (key: string, val: string) => void;
          setTagForChildDirectedTreatment?: (val: number) => void;
        };
        enableServices?: () => void;
        display?: (id: string) => void;
      };
    };
    win.googletag?.cmd.push(() => {
      try {
        const gt = win.googletag;
        if (!gt?.defineSlot || !gt.pubads || !gt.enableServices || !gt.display) return;
        const defined = gt.defineSlot(cleanSlot, [width, height], divId);
        const pubads = gt.pubads();
        if (defined) defined.addService(pubads);
        if (enforceFamilySafe) {
          pubads.setTargeting?.('max_ad_content_rating', 'G');
          pubads.setTargeting?.('safe_family', '1');
        }
        pubads.enableSingleRequest();
        gt.enableServices();
        gt.display(divId);
      } catch {
        // ignore GPT init errors
      }
    });
    scheduleFallbackCheck(container);
    return true;
  }

  // Standard Google AdSense Web Banner / Auto Unit
  if (!/^ca-pub-\d{10,20}$/.test(cleanPub) || !/^\d{6,16}$/.test(cleanSlot)) {
    return false;
  }
  host.dataset.loaded = '1';
  host.innerHTML = '';
  ensureAdSenseScriptLoaded(cleanPub);

  const ins = document.createElement('ins');
  ins.className = 'adsbygoogle';
  ins.style.display = 'inline-block';
  ins.style.width = `${width}px`;
  ins.style.maxWidth = '100%';
  ins.style.height = `${height}px`;
  ins.setAttribute('data-ad-client', cleanPub);
  ins.setAttribute('data-ad-slot', cleanSlot);
  ins.setAttribute('data-ad-format', 'horizontal');
  ins.setAttribute('data-full-width-responsive', 'true');
  if (enforceFamilySafe) {
    ins.setAttribute('data-max-ad-content-rating', 'G');
  }
  host.appendChild(ins);
  try {
    const win = window as unknown as { adsbygoogle?: unknown[] };
    win.adsbygoogle = win.adsbygoogle || [];
    win.adsbygoogle.push({});
  } catch {
    // ignore push errors
  }
  scheduleFallbackCheck(ins);
  return true;
}

function mountSaasLandingMixedAds() {
  if (state.isAuthenticated) return;
  const cfg = state.adsterraConfig;
  if (cfg && (cfg.enabled === false || cfg.saasMixAdsEnabled === false)) return;

  const sMobileHero = document.getElementById('markit-saas-mix-slot-mobile-hero');
  const sLogin = document.getElementById('markit-login-mix-slot');
  const sDemoReqBottom = document.getElementById('markit-demo-request-bottom-ad');
  const s1 = document.getElementById('markit-saas-mix-slot-1');
  const s2a = document.getElementById('markit-saas-mix-slot-2a');
  const s2b = document.getElementById('markit-saas-mix-slot-2b');
  const s3 = document.getElementById('markit-saas-mix-slot-3');
  if (!sMobileHero && !sLogin && !sDemoReqBottom && !s1 && !s2a && !s2b && !s3) return;

  const isMobile = window.innerWidth < 768;
  const horizUnit = isMobile
    ? DEMO_ADSTERRA_UNITS.banners.mobile320x50
    : DEMO_ADSTERRA_UNITS.banners.leaderboard728x90;
  const compactUnit = isMobile
    ? DEMO_ADSTERRA_UNITS.banners.mobile320x50
    : DEMO_ADSTERRA_UNITS.banners.banner468x60;
  const mobileUnit = DEMO_ADSTERRA_UNITS.banners.mobile320x50;

  const hasWebAdMob = Boolean(
    cfg?.admobEnabled &&
      ((cfg.admobWebPublisherId && cfg.admobWebBannerSlot) ||
        (cfg.admobWebBannerSlot && cfg.admobWebBannerSlot.startsWith('/')))
  );
  const mixMode = cfg?.adNetworkMixMode || 'smart_pk_yield';
  const configSig = `${mixMode}|${hasWebAdMob ? '1' : '0'}|${cfg?.admobWebPublisherId || ''}|${cfg?.admobWebBannerSlot || ''}|${cfg?.directLinkUrl || ''}`;

  const mountSmartHorizSlot = (
    el: HTMLElement | null,
    slotId: string,
    unit: { key: string; scriptUrl: string; width: number; height: number },
    title: string,
    preferAdMob: boolean
  ) => {
    if (!el) return;
    if (el.dataset.loaded === '1' && el.dataset.configSig === configSig) return;
    delete el.dataset.loaded;
    el.dataset.configSig = configSig;
    const mountFallback = () => mountAdsterraIframeUnit(slotId, unit, title, false);
    if (
      !preferAdMob ||
      !mountGoogleWebAdInSlot(
        slotId,
        cfg?.admobWebPublisherId || '',
        cfg?.admobWebBannerSlot || '',
        unit.width,
        unit.height,
        mountFallback
      )
    ) {
      mountFallback();
    }
  };

  // Mobile Hero slot (visible right away on phones without long scrolling)
  mountSmartHorizSlot(
    sMobileHero,
    'markit-saas-mix-slot-mobile-hero',
    mobileUnit,
    'Sponsored Mobile Partner',
    hasWebAdMob && (mixMode === 'admob_first' || mixMode === 'mix')
  );

  // Login / Android APK Entry slot (below login card, never covers inputs)
  mountSmartHorizSlot(
    sLogin,
    'markit-login-mix-slot',
    mobileUnit,
    'Sponsored Partner',
    hasWebAdMob && mixMode !== 'adsterra_first'
  );

  // Compact bottom slot inside Demo Request card (replaces old info box)
  mountSmartHorizSlot(
    sDemoReqBottom,
    'markit-demo-request-bottom-ad',
    compactUnit,
    'Sponsored Partner',
    hasWebAdMob && mixMode !== 'adsterra_first'
  );

  // Slot 1 (Hero -> Features divider): Waterfall between Google Web Ad and Adsterra Leaderboard
  mountSmartHorizSlot(
    s1,
    'markit-saas-mix-slot-1',
    horizUnit,
    'Sponsored Partner',
    hasWebAdMob && (mixMode === 'admob_first' || mixMode === 'mix')
  );

  // Slot 2a (Modules -> Subscribe left card): High-CPM Adsterra Native Banner mounted directly in DOM (skip while modal uses same zone)
  if (!state.demoAdModalOpen && s2a && (s2a.dataset.loaded !== '1' || s2a.dataset.configSig !== configSig)) {
    const { containerId, scriptUrl } = DEMO_ADSTERRA_UNITS.nativeBanner;
    if (containerId && scriptUrl) {
      s2a.dataset.loaded = '1';
      s2a.dataset.configSig = configSig;
      mountDirectNativeAdIntoSlot(s2a, containerId, scriptUrl, false);
    }
  }

  // Slot 2b (Desktop right complement): AdMob Web when configured with instant Adsterra 468x60 fallback
  if (s2b && !isMobile) {
    mountSmartHorizSlot(
      s2b,
      'markit-saas-mix-slot-2b',
      compactUnit,
      'Sponsored Feature',
      hasWebAdMob && mixMode !== 'adsterra_first'
    );
  }

  // Slot 3 (Reviews -> Contact divider): Waterfall alternate network vs Slot 1
  mountSmartHorizSlot(
    s3,
    'markit-saas-mix-slot-3',
    horizUnit,
    'Sponsored Banner',
    hasWebAdMob && (mixMode === 'smart_pk_yield' || mixMode === 'admob_first' || mixMode === 'adsterra_first')
  );
}

function mountAdsterraExtraSlots() {
  const cfg = state.adsterraConfig;
  const isMobile = window.innerWidth < 768;
  if (cfg?.admobEnabled && (cfg.admobWebRewardedSlot || cfg.admobWebBannerSlot)) {
    const slotKey = cfg.admobWebRewardedSlot || cfg.admobWebBannerSlot || '';
    mountGoogleWebAdInSlot(
      'markit-admob-web-rewarded-slot',
      cfg.admobWebPublisherId || '',
      slotKey,
      isMobile ? 320 : 728,
      90
    );
  }
  const topUnit = isMobile
    ? DEMO_ADSTERRA_UNITS.banners.mobile320x50
    : DEMO_ADSTERRA_UNITS.banners.leaderboard728x90;
  mountAdsterraIframeUnit('markit-adsterra-top-slot', topUnit, 'Sponsor Top Banner', true);

  if (window.innerWidth >= 1024) {
    mountAdsterraIframeUnit(
      'markit-adsterra-rail-left',
      DEMO_ADSTERRA_UNITS.banners.skyscraper160x600,
      'Sponsor Skyscraper Left',
      true
    );
  }
  if (window.innerWidth >= 1280) {
    mountAdsterraIframeUnit(
      'markit-adsterra-rail-right',
      DEMO_ADSTERRA_UNITS.banners.skyscraper160x300,
      'Sponsor Skyscraper Right',
      true
    );
  }
  const bottomUnit = isMobile
    ? DEMO_ADSTERRA_UNITS.banners.mobile320x50
    : DEMO_ADSTERRA_UNITS.banners.leaderboard728x90;
  mountAdsterraIframeUnit('markit-adsterra-bottom-slot', bottomUnit, 'Sponsor Bottom Banner', true);
}

function syncDemoSocialBar() {
  const hostId = 'markit-demo-socialbar-host';
  const existing = document.getElementById(hostId);
  const adsAllowed = !state.adsterraConfig || state.adsterraConfig.enabled !== false;
  const inDemoModal =
    state.demoAdModalOpen && !state.demoAdBlockerDetected && !state.demoAdUnavailable;
  const inDemoWorkspace =
    state.isDemoMode && !state.demoAdModalOpen && !state.demoAdBlockGuardActive;
  const shouldShow = adsAllowed && (inDemoWorkspace || inDemoModal);

  if (!shouldShow) {
    if (existing) existing.remove();
    return;
  }

  let host = existing;
  if (!host) {
    host = document.createElement('div');
    host.id = hostId;
    host.setAttribute('aria-label', 'Sponsored');
    const iframe = document.createElement('iframe');
    iframe.title = 'Sponsored Social Bar';
    iframe.style.width = '100%';
    iframe.style.height = '100%';
    iframe.style.border = '0';
    iframe.style.background = 'transparent';
    iframe.scrolling = 'no';
    iframe.setAttribute(
      'sandbox',
      'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation'
    );
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.addEventListener('load', () => {
      if (!iframe.dataset.srcdocFallback && isSelfAppLoadedInIframe(iframe)) {
        iframe.dataset.srcdocFallback = '1';
        iframe.removeAttribute('src');
        const originBase = typeof window !== 'undefined' ? window.location.origin : '';
        iframe.srcdoc = `<!doctype html><html><head>${originBase ? `<base href="${escapeHtml(originBase)}/" target="_blank">` : '<base target="_blank">'}<meta name="markit-ad-frame" content="1"></head><body style="margin:0;padding:0;background:transparent;overflow:hidden;"><script data-cfasync="false" src="${escapeHtml(DEMO_ADSTERRA_UNITS.socialBarScriptUrl)}"></script></body></html>`;
      }
    });
    iframe.src = buildAdFrameUrl({
      mode: 'socialbar',
      src: DEMO_ADSTERRA_UNITS.socialBarScriptUrl,
      safe: state.adsterraConfig?.blockAdultAds === false ? '0' : '1',
    });
    host.appendChild(iframe);
    document.body.appendChild(host);
  }

  if (inDemoModal) {
    // Strictly below the z-[220] top bar & X close button so it can never block taps on mobile or desktop
    host.style.cssText =
      'position:fixed;bottom:48px;left:10px;width:min(300px,calc(100vw - 20px));height:76px;z-index:205;border-radius:12px;overflow:hidden;background:transparent;pointer-events:auto;';
  } else {
    host.style.cssText =
      'position:fixed;bottom:12px;left:12px;width:min(300px,calc(100vw - 24px));height:88px;z-index:45;border-radius:12px;overflow:hidden;background:transparent;';
  }
}

let demoAdDelegatedBound = false;
let lastDemoAdActionTs = 0;

let pendingDemoAiAction: (() => void | Promise<void>) | null = null;

function handleCloseDemoAdModal() {
  stopDemoAdCountdown();
  state.demoAdModalOpen = false;
  state.demoAdSessionId = null;
  state.demoAdStatusText = null;
  state.demoAdStartedAtMs = 0;
  state.busyAction = null;
  pendingDemoAiAction = null;
  syncDemoSocialBar();
  render();
}

async function handleCompleteDemoAdWatch(nativeRewarded = false) {
  if (state.busyAction === 'demo-ad-complete') return;
  if (!state.demoAdSessionId) {
    handleCloseDemoAdModal();
    return;
  }

  if (state.demoAdPurpose === 'ai') {
    const reqSec = Math.max(5, state.demoAdRequiredSec || 5);
    const elapsedSec = Math.max(0, (Date.now() - (state.demoAdStartedAtMs || 0)) / 1000);
    if (!nativeRewarded && elapsedSec + 0.35 < reqSec) {
      const rem = Math.max(1, Math.ceil(reqSec - elapsedSec));
      showToast(`Please wait ${rem}s more.`);
      return;
    }
    const nextAction = pendingDemoAiAction;
    pendingDemoAiAction = null;
    stopDemoAdCountdown();
    state.demoAdModalOpen = false;
    state.demoAdSessionId = null;
    state.demoAdStatusText = null;
    state.demoAdStartedAtMs = 0;
    state.busyAction = null;
    syncDemoSocialBar();
    render();
    if (nextAction) {
      await nextAction();
    }
    return;
  }

  state.busyAction = 'demo-ad-complete';
  const activeBtn = document.getElementById('demo-ad-verify-btn') as HTMLButtonElement | null;
  const activeLbl = document.getElementById('demo-ad-btn-label');
  const isLoginPurpose = state.demoAdPurpose === 'login';
  const isAnotherPurpose = state.demoAdPurpose === 'another';
  if (activeBtn) activeBtn.disabled = true;
  if (activeLbl) activeLbl.textContent = 'Verifying…';

  try {
    const res = await api('/api/public/demo-ad-complete', {
      method: 'POST',
      body: JSON.stringify({
        sessionId: state.demoAdSessionId,
        nativeRewarded: Boolean(nativeRewarded),
      }),
    });
    state.busyAction = null;

    if (res.ok && res.data?.adToken) {
      const freshToken = String(res.data.adToken);
      stopDemoAdCountdown();
      state.demoAdModalOpen = false;
      state.demoAdSessionId = null;
      state.demoAdStatusText = null;
      state.demoAdStartedAtMs = 0;
      syncDemoSocialBar();

      if (isLoginPurpose) {
        const unlockRes = await api('/api/public/demo-login-unlock', {
          method: 'POST',
          body: JSON.stringify({ adToken: freshToken }),
        });
        if (unlockRes.ok && unlockRes.data?.unlocked) {
          state.demoAccessUnlocked = true;
          state.demoLoginOtpRequired = false;
          state.demoLoginExpired = false;
          state.demoStatusBanner = null;
          showToast('✓ Sponsor ad verified! Choose a demo role to enter.');
        } else {
          showToast(unlockRes.data?.error || 'Could not unlock demo workspace. Please retry the ad.');
        }
        render();
        return;
      }

      if (isAnotherPurpose) {
        clearSubmittedDemoRecord();
        state.demoSubmittedRecord = null;
        state.demoAllowAnotherRequest = true;
        state.demoAdVerified = false;
        state.demoAdToken = null;
        state.demoAccessEmail = '';
        state.demoAccessSchoolName = '';
        state.demoAccessPassword = '';
        state.demoStatusBanner = null;
        state.demoGateTab = 'request';
        showToast('✓ Sponsor ad complete! You can now fill out another demo request.');
        render();
        return;
      }

      // Automatically submit the demo request to Super Admin right after ad verification!
      state.demoAdVerified = true;
      state.demoAdToken = freshToken;
      await submitDemoAccessRequest(freshToken);
      return;
    }

    if (typeof res.data?.remainingSec === 'number' && res.data.remainingSec > 0) {
      const reqSec = Math.max(5, state.demoAdRequiredSec || state.adsterraConfig?.watchDurationSec || 15);
      state.demoAdStartedAtMs = Date.now() - Math.max(0, reqSec - res.data.remainingSec) * 1000;
      if (activeLbl) activeLbl.textContent = 'Continue ✓';
      startDemoAdCountdown();
      const errMsg = res.data?.error || `Please wait ${res.data.remainingSec}s more.`;
      state.demoAdStatusText = errMsg;
      const statusLine = document.getElementById('demo-ad-status-line');
      if (statusLine) {
        statusLine.textContent = errMsg;
        statusLine.classList.remove('hidden');
      }
      showToast(errMsg);
      return;
    }

    const errMsg = res.data?.error || 'Ad closed cleanly.';
    showToast(errMsg);
    handleCloseDemoAdModal();
  } catch {
    state.busyAction = null;
    showToast('Ad closed.');
    handleCloseDemoAdModal();
  }
}

async function retryAllDemoAdUnits() {
  const slotIds = [
    'markit-admob-web-rewarded-slot',
    'markit-adsterra-top-slot',
    'markit-adsterra-slot',
    'markit-adsterra-native-slot',
    'markit-adsterra-bottom-slot',
    'markit-adsterra-rail-left',
    'markit-adsterra-rail-right',
    'markit-saas-mix-slot-mobile-hero',
    'markit-login-mix-slot',
    'markit-demo-request-bottom-ad',
    'markit-saas-mix-slot-1',
    'markit-saas-mix-slot-2a',
    'markit-saas-mix-slot-2b',
    'markit-saas-mix-slot-3',
    'markit-demo-inline-ad',
    'markit-demo-hxai-tools-ad',
    'markit-demo-hxai-chat-ad',
    'markit-demo-workspace-bottom-ad',
  ];
  for (const id of slotIds) {
    const el = document.getElementById(id);
    if (el) {
      delete el.dataset.loaded;
      delete el.dataset.configSig;
      if (id.startsWith('markit-adsterra-') || id === 'markit-admob-web-rewarded-slot') {
        el.innerHTML = '<span class="text-[11px] text-amber-200">Retrying sponsor ad...</span>';
      }
    }
  }
  showToast('↻ Retrying sponsor ads...');
  try {
    await fetchPublicAdsterraConfig();
  } catch {
    // ignore fetch error on retry
  }
  if (state.demoAdModalOpen && !state.demoAdBlockerDetected && !state.demoAdUnavailable) {
    if (state.adsterraConfig?.scriptUrl) {
      mountAdsterraBannerInSlot();
    }
    mountAdsterraNativeInSlot();
    mountAdsterraExtraSlots();
  } else {
    mountDemoInlineBanner();
    mountDemoWorkspaceAds();
    mountSaasLandingMixedAds();
  }
}

function ensureDemoAdDelegatedListeners() {
  if (demoAdDelegatedBound) return;
  demoAdDelegatedBound = true;

  const dispatchClick = (e: Event) => {
    const target = e.target as HTMLElement | null;
    if (!target || !target.closest) return;
    const closeBtn = target.closest('[data-action="close-demo-ad-modal"]') as HTMLElement | null;
    const completeBtn = target.closest('[data-action="complete-demo-ad-watch"]') as HTMLButtonElement | null;
    const retryBtn = target.closest('[data-action="retry-demo-ad-units"]') as HTMLElement | null;
    if (!closeBtn && !completeBtn && !retryBtn) return;

    const now = Date.now();
    if (now - lastDemoAdActionTs < 280) return;
    lastDemoAdActionTs = now;

    if (closeBtn) {
      e.preventDefault();
      e.stopPropagation();
      handleCloseDemoAdModal();
      return;
    }

    if (retryBtn) {
      e.preventDefault();
      e.stopPropagation();
      void retryAllDemoAdUnits();
      return;
    }

    if (completeBtn && !completeBtn.disabled) {
      e.preventDefault();
      e.stopPropagation();
      void handleCompleteDemoAdWatch();
    }
  };

  document.addEventListener('click', dispatchClick, true);
  document.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Escape' && state.demoAdModalOpen) {
      handleCloseDemoAdModal();
    }
  });
  window.addEventListener('markit-android-back', () => {
    if (state.demoAdModalOpen) {
      handleCloseDemoAdModal();
    } else if (state.schoolMarkazDemoModalOpen) {
      state.schoolMarkazDemoModalOpen = false;
      render();
    }
  });
}

async function submitDemoAccessRequest(adToken?: string): Promise<boolean> {
  const email = (state.demoAccessEmail || '').trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showToast('Please enter a valid Gmail / email address.');
    return false;
  }
  state.demoStatusBanner = null;
  state.busyAction = 'demo-access';
  render();
  const res = await api('/api/public/demo-access', {
    method: 'POST',
    body: JSON.stringify({
      email,
      otpChannel: 'email',
      schoolName: state.demoAccessSchoolName || undefined,
      requesterName: state.demoAccessRequesterName || undefined,
      password: state.demoAccessPassword || undefined,
      adToken: adToken || state.demoAdToken || undefined,
    }),
  });
  state.busyAction = null;
  if (res.ok) {
    stopDemoAdCountdown();
    state.demoAdModalOpen = false;
    state.demoAdVerified = false;
    state.demoAdToken = null;
    state.demoAdSessionId = null;
    state.demoAdStatusText = null;
    state.demoAdStartedAtMs = 0;
    state.demoAccessPassword = '';

    if (res.data?.unlocked) {
      state.demoAccessUnlocked = true;
      showToast('Interactive demo unlocked! Select a portal role to begin.');
    } else {
      const nowMs = Date.now();
      const record: NonNullable<PortalState['demoSubmittedRecord']> = {
        email,
        schoolName: state.demoAccessSchoolName || undefined,
        submittedAtMs: nowMs,
        expiresAtMs: nowMs + 24 * 60 * 60 * 1000,
        alreadyApproved: Boolean(res.data?.alreadyApproved),
      };
      saveSubmittedDemoRecord(record);
      state.demoSubmittedRecord = record;
      state.demoAllowAnotherRequest = false;
      state.demoSubmittedPopupOpen = true;
      state.demoGateTab = 'request';
      state.demoStatusBanner = null;
      showToast(
        record.alreadyApproved
          ? 'Your demo email is already approved — open Approved Login.'
          : '✓ Demo request sent to Super Admin! Please wait up to 24 hours.'
      );
    }
    render();
    return true;
  }
  if (res.data?.adRequired) {
    state.demoAdVerified = false;
    state.demoAdToken = null;
  }
  const errMsg = res.data?.error || 'Could not submit demo request. Please try again.';
  state.demoStatusBanner = errMsg;
  showToast(errMsg);
  render();
  return false;
}

async function openInstallApkModalNow() {
  if (isMobileOrAndroidClient()) return;
  const isWinDefault = !/Android/i.test(navigator.userAgent || '');
  state.installApkModalOpen = true;
  state.installDownloadState = {
    ...state.installDownloadState,
    activeTarget: null,
    progress: 0,
    statusText: '',
    animateOpenOnce: true,
    desktopNotice: undefined,
    wizardStep: 1,
    wizardPlatform: isWinDefault ? 'windows' : 'android',
    bytesLoaded: 0,
    bytesTotal: isWinDefault ? state.installDownloadState.desktopSizeBytes || 467080 : state.apkReleaseInfo.sizeBytes || 2578281,
    downloadDone: false,
    downloadError: undefined,
    backendCheckStatus: state.isOnline ? 'ok' : 'offline',
  };
  render();
  requestAnimationFrame(() => {
    state.installDownloadState.animateOpenOnce = false;
  });
  const tryVer = async (url: string) => {
    const r = await fetch(url, { cache: 'no-store', headers: { Accept: 'application/json' } });
    if (r.ok && (r.headers.get('content-type') || '').toLowerCase().includes('application/json')) {
      return (await r.json()) as {
        sizeBytes?: number;
        sha256?: string;
        downloadUrl?: string;
        desktopUrl?: string;
        desktopFilename?: string;
        desktopAvailable?: boolean;
        desktopSizeBytes?: number;
        desktopSha256?: string;
      };
    }
    return null;
  };
  try {
    const meta = (await tryVer('/downloads/version.json')) || (await tryVer(buildApiUrl('/downloads/version.json')));
    if (meta) {
      state.apkReleaseInfo = {
        ...state.apkReleaseInfo,
        loading: false,
        checked: true,
        available: true,
        sizeBytes: meta.sizeBytes || state.apkReleaseInfo.sizeBytes,
        sha256: meta.sha256 || state.apkReleaseInfo.sha256,
        downloadUrl: meta.downloadUrl || '/downloads/MarkIt.apk',
      };
      state.installDownloadState = {
        ...state.installDownloadState,
        animateOpenOnce: false,
        desktopAvailable: Boolean(meta.desktopAvailable ?? true),
        desktopFilename: meta.desktopFilename || 'MarkIt-Setup-x64.exe',
        desktopSizeBytes: meta.desktopSizeBytes || state.installDownloadState.desktopSizeBytes,
        desktopSha256: meta.desktopSha256 || state.installDownloadState.desktopSha256,
        backendCheckStatus: 'ok',
      };
      if (state.installApkModalOpen && !state.installDownloadState.activeTarget) {
        render();
      }
    }
  } catch {
    // keep local defaults
  }
}

async function beginDemoAdWatchFlow(purpose: 'request' | 'login' | 'another' = 'request') {
  const email = (state.demoAccessEmail || '').trim();
  if (purpose === 'request' && (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    showToast('Please enter a valid Gmail / email address first.');
    return;
  }
  if (!state.adsterraConfig) {
    await fetchPublicAdsterraConfig();
  }
  const cfg = state.adsterraConfig;
  if (!cfg?.activeGate) {
    if (purpose === 'request') {
      await submitDemoAccessRequest();
    } else if (purpose === 'another') {
      clearSubmittedDemoRecord();
      state.demoSubmittedRecord = null;
      state.demoAllowAnotherRequest = true;
      state.demoAccessEmail = '';
      state.demoAccessSchoolName = '';
      state.demoAccessPassword = '';
      state.demoStatusBanner = null;
      state.demoGateTab = 'request';
      render();
    } else {
      state.demoAccessUnlocked = true;
      render();
    }
    return;
  }
  state.demoAdPurpose = purpose;
  state.busyAction = 'demo-ad-start';
  render();

  const check = await detectAdBlocker(cfg.scriptUrl);
  if (check.blocked) {
    state.busyAction = null;
    state.demoAdBlockerDetected = true;
    state.demoAdUnavailable = false;
    state.demoAdBlockReason = check.reason;
    state.demoAdModalOpen = true;
    state.demoAdStatusText = null;
    showToast(
      check.reason === 'dns'
        ? 'Private DNS / Ad-Block DNS detected! Disable it to continue.'
        : 'Ad blocker detected! Please disable it to continue.'
    );
    render();
    return;
  }
  if (check.unavailable) {
    state.busyAction = null;
    state.demoAdBlockerDetected = false;
    state.demoAdUnavailable = true;
    state.demoAdBlockReason = null;
    state.demoAdModalOpen = true;
    state.demoAdStatusText = null;
    showToast('Sponsor ad system not responding right now. Please tap Retry Ad.');
    render();
    return;
  }
  state.demoAdUnavailable = false;

  const startRes = await api('/api/public/demo-ad-start', { method: 'POST' });
  state.busyAction = null;
  if (!startRes.ok) {
    showToast(startRes.data?.error || 'Could not start sponsor ad verification.');
    render();
    return;
  }
  if (!startRes.data?.required) {
    await fetchPublicAdsterraConfig();
    if (purpose === 'request') {
      await submitDemoAccessRequest();
    } else if (purpose === 'another') {
      clearSubmittedDemoRecord();
      state.demoSubmittedRecord = null;
      state.demoAllowAnotherRequest = true;
      state.demoAccessEmail = '';
      state.demoAccessSchoolName = '';
      state.demoAccessPassword = '';
      state.demoStatusBanner = null;
      state.demoGateTab = 'request';
      render();
    } else {
      state.demoAccessUnlocked = true;
      render();
    }
    return;
  }

  const defaultSec = cfg.videoAdUrl ? cfg.videoWatchDurationSec || cfg.watchDurationSec || 15 : cfg.watchDurationSec || 15;
  const reqSec = Math.max(5, Number(startRes.data.requiredSec || defaultSec));
  state.demoAdBlockerDetected = false;
  state.demoAdVerified = false;
  state.demoAdToken = null;
  state.demoAdSessionId = String(startRes.data.sessionId || '');
  state.demoAdRequiredSec = reqSec;
  state.demoAdCountdown = reqSec;
  state.demoAdStartedAtMs = Date.now();
  state.demoAdLinkOpened = true;
  state.demoAdStatusText = null;

  const mixMode = cfg.adNetworkMixMode || 'smart_pk_yield';
  const shouldTryNativeAdMob =
    isAndroidApp() &&
    Boolean(cfg.admobEnabled && (cfg.admobRewardedUnitId || cfg.admobAppOpenUnitId)) &&
    mixMode !== 'adsterra_first';

  if (shouldTryNativeAdMob) {
    let handedOff = false;
    // Pass Rewarded + App Open + Banner backup IDs in waterfall priority
    const combinedUnitWaterfall = [cfg.admobRewardedUnitId, cfg.admobAppOpenUnitId, cfg.admobBannerUnitId]
      .filter(Boolean)
      .join(', ');
    const dispatched = requestAndroidRewardedAd(
      cfg.admobAppId || '',
      combinedUnitWaterfall,
      state.demoAdSessionId,
      (admobRes) => {
        if (handedOff) return;
        handedOff = true;
        if (admobRes.supported && admobRes.rewarded) {
          void handleCompleteDemoAdWatch(true);
          return;
        }
        if (admobRes.supported && !admobRes.rewarded) {
          showToast(admobRes.error || 'AdMob Rewarded ad closed early. Switching to sponsor countdown...');
          state.demoAdModalOpen = true;
          render();
          startDemoAdCountdown();
          return;
        }
        // Native APK lacks AdMob Play Services SDK or ad unfilled: fall back cleanly to interactive Web/Adsterra Reward Modal
        state.demoAdModalOpen = true;
        render();
        startDemoAdCountdown();
      },
      cfg.blockAdultAds !== false
    );
    if (dispatched) {
      return;
    }
  }

  state.demoAdModalOpen = true;
  render();
  startDemoAdCountdown();
}

function maybeGateDemoAiAction(runAfterAd: () => void | Promise<void>): boolean {
  if (!state.isDemoMode) return false;
  const cfg = state.adsterraConfig;
  if (cfg && cfg.enabled === false) return false;

  const sessionId = `ai-local-${Date.now()}`;
  const reqSec = 5;
  pendingDemoAiAction = runAfterAd;
  state.demoAdPurpose = 'ai';
  state.demoAdBlockerDetected = false;
  state.demoAdUnavailable = false;
  state.demoAdVerified = false;
  state.demoAdToken = null;
  state.demoAdSessionId = sessionId;
  state.demoAdRequiredSec = reqSec;
  state.demoAdCountdown = reqSec;
  state.demoAdStartedAtMs = Date.now();
  state.demoAdLinkOpened = true;
  state.demoAdStatusText = null;

  const mixMode = cfg?.adNetworkMixMode || 'smart_pk_yield';
  const shouldTryNativeAdMob =
    isAndroidApp() &&
    Boolean(cfg?.admobEnabled && (cfg.admobRewardedUnitId || cfg.admobAppOpenUnitId || cfg.admobBannerUnitId)) &&
    mixMode !== 'adsterra_first';

  if (shouldTryNativeAdMob) {
    let handedOff = false;
    const combinedUnitWaterfall = [
      cfg?.admobRewardedUnitId,
      cfg?.admobAppOpenUnitId,
      cfg?.admobBannerUnitId,
    ]
      .filter(Boolean)
      .join(', ');
    const dispatched = requestAndroidRewardedAd(
      cfg?.admobAppId || '',
      combinedUnitWaterfall,
      sessionId,
      (admobRes) => {
        if (handedOff) return;
        handedOff = true;
        if (admobRes.supported && admobRes.rewarded) {
          void handleCompleteDemoAdWatch(true);
          return;
        }
        state.demoAdModalOpen = true;
        render();
        startDemoAdCountdown();
      },
      cfg?.blockAdultAds !== false
    );
    if (dispatched) return true;
  }

  state.demoAdModalOpen = true;
  render();
  startDemoAdCountdown();
  return true;
}
const alertedNotifIds = new Set<string>();
type PenTool = 'red-pen' | 'red-marker' | 'green-pen' | 'eraser';
interface AnnotateStroke {
  tool: PenTool;
  points: Array<{ x: number; y: number }>;
}
const annotationStates = new Map<string, { tool: PenTool; strokes: AnnotateStroke[] }>();

function redrawAnnotationCanvas(subId: string, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const st = annotationStates.get(subId);
  if (!st) return;
  for (const stroke of st.strokes) {
    if (stroke.points.length === 0) continue;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (stroke.tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = Math.max(16, canvas.width * 0.025);
    } else if (stroke.tool === 'red-marker') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.42)';
      ctx.lineWidth = Math.max(14, canvas.width * 0.022);
    } else if (stroke.tool === 'green-pen') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = Math.max(3, canvas.width * 0.004);
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = Math.max(3, canvas.width * 0.004);
    }
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    if (stroke.points.length === 1) {
      ctx.lineTo(stroke.points[0].x + 0.01, stroke.points[0].y + 0.01);
    } else {
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
    }
    ctx.stroke();
    ctx.restore();
  }
}

function normIdHomoglyph(val: string): string {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/[\s\-_]/g, '');
}

function applyThemeClass() {
  document.documentElement.classList.toggle('dark', state.theme === 'dark');
}

function renderToastOverlay(msg: string | null) {
  let host = document.getElementById('markit-toast-root');
  if (!msg) {
    if (host) host.remove();
    return;
  }
  if (!host) {
    host = document.createElement('div');
    host.id = 'markit-toast-root';
    document.body.appendChild(host);
  }
  host.innerHTML = `<div role="status" class="fixed bottom-24 md:bottom-8 left-4 right-4 sm:left-auto sm:right-6 max-w-sm ml-auto z-[250] px-4 py-3 rounded-xl bg-[#091d4a] text-white border border-amber-400/35 text-xs font-semibold shadow-lg flex items-center gap-2 pointer-events-none"><span class="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"></span><span class="min-w-0 break-words">${esc(msg)}</span></div>`;
}

function showToast(msg: string) {
  state.toast = msg;
  renderToastOverlay(msg);
  if (toastHideTimer !== null) {
    window.clearTimeout(toastHideTimer);
  }
  toastHideTimer = window.setTimeout(() => {
    toastHideTimer = null;
    if (state.toast === msg) {
      state.toast = null;
      renderToastOverlay(null);
    }
  }, 3600);
}

function isEditingFormField(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el || el.closest('#app') === null) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
    return !['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'hidden'].includes(type);
  }
  return Boolean(el.isContentEditable);
}

function ensureSyncBlurFlushListener() {
  if (syncBlurListenerBound) return;
  syncBlurListenerBound = true;
  document.addEventListener('focusout', () => {
    if (!pendingSyncRenderWhileEditing) return;
    window.setTimeout(() => {
      if (pendingSyncRenderWhileEditing && !isEditingFormField()) {
        pendingSyncRenderWhileEditing = false;
        render();
      }
    }, 180);
  });
}

function handleForcedSchoolLock(params: {
  schoolName?: string;
  message?: string;
  isAdmin: boolean;
  isExpired: boolean;
  rechargePhone?: string;
  rechargeMessage?: string;
}) {
  if (ws) {
    try {
      ws.close();
    } catch {
      // ignore
    }
    ws = null;
  }
  authToken = null;
  alertedNotifIds.clear();
  localStorage.removeItem(STORAGE_TOKEN_KEY);
  localStorage.removeItem(STORAGE_ACTIVE_USER_KEY);
  const schoolName = params.schoolName || state.currentUser.schoolName || state.currentUser.campusName || 'School Portal';
  const defaultMsg = params.isAdmin
    ? 'You are out of your paid plan or your school portal was locked by Super Admin.'
    : `Portal access for ${schoolName} is currently locked. Neither students nor teachers can access the portal right now. Contact your School Principal.`;
  state.isAuthenticated = false;
  state.sessionRestoring = false;
  state.currentUser = EMPTY_PROFILE;
  state.notifications = [];
  state.mobileDrawerOpen = false;
  state.notifPanelOpen = false;
  state.activeClassId = null;
  state.teacherReviewStage = false;
  state.passwordModalUser = null;
  state.lockingSchool = null;
  state.editingSchool = null;
  state.loginError = null;
  state.schoolLockNotice = {
    schoolName,
    message: params.isAdmin ? params.message || defaultMsg : defaultMsg,
    isAdmin: params.isAdmin,
    isExpired: params.isExpired,
    rechargePhone: params.rechargePhone || '+92 300 0000000',
    rechargeMessage: params.rechargeMessage,
  };
  void clearDeviceUserInServiceWorker();
  render();
}

function handleForcedFeeLock(feeNotice: StudentFeeLockNotice) {
  if (ws) {
    try {
      ws.close();
    } catch {
      // ignore
    }
    ws = null;
  }
  authToken = null;
  alertedNotifIds.clear();
  localStorage.removeItem(STORAGE_TOKEN_KEY);
  localStorage.removeItem(STORAGE_ACTIVE_USER_KEY);
  state.isAuthenticated = false;
  state.sessionRestoring = false;
  state.currentUser = EMPTY_PROFILE;
  state.notifications = [];
  state.mobileDrawerOpen = false;
  state.notifPanelOpen = false;
  state.postLoginOnboardingOpen = false;
  state.adminLaunchPopupOpen = false;
  state.activeClassId = null;
  state.teacherReviewStage = false;
  state.schoolLockNotice = null;
  state.loginError = null;
  state.feeLockNotice = feeNotice;
  void clearDeviceUserInServiceWorker();
  render();
}

function handleAccountResetForced(reason?: string) {
  if (ws) {
    try {
      ws.close();
    } catch {
      // ignore
    }
    ws = null;
  }
  authToken = null;
  alertedNotifIds.clear();
  localStorage.removeItem(STORAGE_TOKEN_KEY);
  localStorage.removeItem(STORAGE_ACTIVE_USER_KEY);
  state.isAuthenticated = false;
  state.sessionRestoring = false;
  state.currentUser = EMPTY_PROFILE;
  state.notifications = [];
  state.mobileDrawerOpen = false;
  state.notifPanelOpen = false;
  state.postLoginOnboardingOpen = false;
  state.adminLaunchPopupOpen = false;
  state.feeLockNotice = null;
  state.schoolLockNotice = null;
  state.loginError = reason || 'Your account was reset by School Principal.';
  void clearDeviceUserInServiceWorker();
  render();
}

let launchCountdownTimer: number | null = null;

function updateLaunchCountdownDom() {
  const modal = document.getElementById('admin-launch-countdown-modal');
  if (!modal || !state.adminLaunchPopupOpen) {
    if (launchCountdownTimer !== null) {
      window.clearInterval(launchCountdownTimer);
      launchCountdownTimer = null;
    }
    return;
  }
  const parts = getLaunchCountdownParts(state.platformLaunchDate || PLATFORM_LAUNCH_DATE);
  if (!parts.isBeforeLaunch) {
    state.adminLaunchPopupOpen = false;
    if (launchCountdownTimer !== null) {
      window.clearInterval(launchCountdownTimer);
      launchCountdownTimer = null;
    }
    render();
    return;
  }
  const pad2 = (n: number) => String(Math.max(0, n)).padStart(2, '0');
  const dEl = modal.querySelector('[data-cd-days]');
  const hEl = modal.querySelector('[data-cd-hours]');
  const mEl = modal.querySelector('[data-cd-mins]');
  const sEl = modal.querySelector('[data-cd-secs]');
  if (dEl) dEl.textContent = pad2(parts.days);
  if (hEl) hEl.textContent = pad2(parts.hours);
  if (mEl) mEl.textContent = pad2(parts.minutes);
  if (sEl) sEl.textContent = pad2(parts.seconds);
}

function syncLaunchCountdownTicker() {
  if (state.adminLaunchPopupOpen && state.isAuthenticated && state.currentUser.role === 'admin') {
    if (launchCountdownTimer === null) {
      launchCountdownTimer = window.setInterval(updateLaunchCountdownDom, 1000);
    }
  } else if (launchCountdownTimer !== null) {
    window.clearInterval(launchCountdownTimer);
    launchCountdownTimer = null;
  }
}

function maybeOpenAdminLaunchPopup(_role:string,_launchDate?:string){
  // Keep the countdown available via its banner. Only the first login opens a tour.
  state.adminLaunchPopupOpen=false;
}

function maybeOpenPostLoginOnboarding(userId: string) {
  if (state.isDemoMode || !userId) return;
  const key = `markit_onboard_${FEATURE_ONBOARDING_VERSION}_${userId.toLowerCase()}`;
  if (localStorage.getItem(key) !== '1') {
    localStorage.setItem(key,'1');
    state.postLoginOnboardingOpen = true;
    state.postLoginSlide = 0;
  }
}

function markPostLoginOnboardingDone() {
  if (!state.isDemoMode && state.currentUser?.id) {
    const key = `markit_onboard_${FEATURE_ONBOARDING_VERSION}_${state.currentUser.id.toLowerCase()}`;
    localStorage.setItem(key, '1');
  }
  state.postLoginOnboardingOpen = false;
  state.postLoginSlide = 0;
}

async function resizeImageToDataUrl(file: File, maxDim = 260): Promise<string> {
  return (await compressPhotoSilently(file,100*1024*1024,110000,maxDim)).dataUrl;
}

function getClientLocalTime(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

async function downloadRestoredPhoto(
  url: string,
  meta?: PhotoOriginalMeta,
  fallbackName = 'MarkIt-Photo.jpg'
): Promise<void> {
  const targetName = meta?.fileName || fallbackName;
  const targetMime = meta?.mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
  try {
    await new Promise<void>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onerror = () => reject(new Error('Image decode failed'));
      img.onload = () => {
        const w = meta?.width && meta.width > 0 ? meta.width : img.naturalWidth || img.width;
        const h = meta?.height && meta.height > 0 ? meta.height : img.naturalHeight || img.height;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, w);
        canvas.height = Math.max(1, h);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No canvas context'));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Blob export failed'));
              return;
            }
            const dlUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = dlUrl;
            a.download = targetName;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
            resolve();
          },
          targetMime,
          0.98
        );
      };
      img.src = url;
    });
  } catch {
    const a = document.createElement('a');
    a.href = url;
    a.download = targetName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}


function cacheWorkspaceLocally(payload: { user: UserProfile; workspace: Record<string, unknown> }) {
  if (state.isDemoMode) return;
  try {
    if (isCoordinationStaffRole(payload.user.role)) {
      localStorage.removeItem(STORAGE_ACTIVE_USER_KEY);
      return;
    }
    localStorage.setItem(
      `${STORAGE_CACHED_WS_PREFIX}${payload.user.id.toLowerCase()}`,
      JSON.stringify({ ...payload, workspace: { ...payload.workspace, desk: undefined } })
    );
    if (payload.user.role !== 'superadmin') {
      localStorage.setItem(STORAGE_ACTIVE_USER_KEY, payload.user.id);
      const rawLogo =
        (payload.workspace?.schoolLogo as string | undefined) ??
        payload.user.schoolLogo ??
        state.schoolLogo;
      const logoIcon = resolveSchoolLogoIconUrl(
        payload.user.schoolId,
        rawLogo,
        getConfiguredApiBaseUrl()
      );
      saveRememberedLogin({
        userId: payload.user.id,
        name: payload.user.name,
        role: payload.user.role,
        schoolId: payload.user.schoolId,
        schoolName: payload.user.schoolName || payload.user.campusName,
        schoolLogo: logoIcon,
      });
    }
  } catch {
    // ignore storage quota errors
  }
}

function loadCachedWorkspaceForRememberedUser(): { user: UserProfile; workspace: Record<string, unknown> } | null {
  try {
    const activeId = localStorage.getItem(STORAGE_ACTIVE_USER_KEY);
    if (!activeId) return null;
    const raw = localStorage.getItem(`${STORAGE_CACHED_WS_PREFIX}${activeId.toLowerCase()}`);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function api(path: string, opts: RequestInit = {}) {
  if (state.isDemoMode) {
    return handleDemoApiRequest(path, opts);
  }
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Client-Time': getClientLocalTime(),
    'X-Client-Date': getTodayDateKey(),
    'X-Client-Timezone': (() => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Karachi';
      } catch {
        return 'Asia/Karachi';
      }
    })(),
    ...((opts.headers as Record<string, string>) || {}),
  };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  if (state.deviceId) headers['X-MarkIt-Device-Id'] = state.deviceId;
  try {
    let resp = await fetch(buildApiUrl(path), { ...opts, headers });
    let contentType = (resp.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json') && getConfiguredApiBaseUrl()) {
      localStorage.removeItem(STORAGE_API_BASE_KEY);
      state.apiBaseUrl = '';
      resp = await fetch(path, { ...opts, headers });
      contentType = (resp.headers.get('content-type') || '').toLowerCase();
    }
    if (!contentType.includes('application/json')) {
      state.backendUnreachable = true;
      const friendly =
        path === '/api/auth/login'
          ? resp.status === 401
            ? 'Invalid ID or password.'
            : 'Unable to sign in right now. Please try again.'
          : 'Unable to reach the server right now. Please try again.';
      return {
        ok: false,
        status: resp.status,
        data: { error: friendly },
        networkError: false,
      };
    }
    const data = await resp.json().catch(() => ({}));
    state.backendUnreachable = false;
    if (!state.isOnline) {
      state.isOnline = true;
    }
    if (resp.status === 403 && data?.feeLocked && data?.feeNotice && path !== '/api/auth/login' && authToken) {
      handleForcedFeeLock(data.feeNotice as StudentFeeLockNotice);
    }
    if (resp.status === 403 && data?.schoolLocked && path !== '/api/auth/login' && authToken) {
      const wasAdmin = state.currentUser.role === 'admin' || data.blockedRole === 'admin';
      handleForcedSchoolLock({
        schoolName: data.schoolName,
        message: data.notice || data.error,
        isAdmin: wasAdmin,
        isExpired: Boolean(data.schoolExpired),
        rechargePhone: data.rechargePhone,
        rechargeMessage: data.rechargeMessage,
      });
    }
    if (!resp.ok && data && typeof data === 'object') {
      const rawErr = String((data as Record<string, unknown>).error || '').trim();
      const isLogin = path === '/api/auth/login';
      const isLockedOrMulti =
        Boolean((data as Record<string, unknown>).deviceLocked) ||
        Boolean((data as Record<string, unknown>).requiresSchoolSelection) ||
        Boolean((data as Record<string, unknown>).schoolLocked) ||
        Boolean((data as Record<string, unknown>).feeLocked);
      if (isLogin && !isLockedOrMulti) {
        if (
          resp.status === 401 ||
          !rawErr ||
          /\bHTTP\s*\d+|invalid credentials|unauthorized|request failed|wrong password/i.test(rawErr)
        ) {
          (data as Record<string, unknown>).error = 'Invalid ID or password.';
        }
      } else if (/\bHTTP\s*\d+/i.test(rawErr)) {
        (data as Record<string, unknown>).error =
          resp.status === 401
            ? 'Session expired. Please sign in again.'
            : 'Something went wrong. Please try again.';
      }
    }
    return { ok: resp.ok, status: resp.status, data, networkError: false };
  } catch {
    state.isOnline = navigator.onLine;
    return { ok: false, status: 0, data: { error: navigator.onLine?'Server did not confirm the request. Please retry.':'No internet connection' }, networkError: true };
  }
}

async function reloadSuperAdminOverview() {
  if (state.currentUser.role !== 'superadmin' || !state.isOnline) return;
  state.busyAction = 'refresh-superadmin';
  render();
  const res = await api('/api/superadmin/overview');
  state.busyAction = null;
  if (res.ok && res.data) {
    state.superAdminOverview = res.data;
    if (res.data.hxaiConfig) state.hxaiConfig = res.data.hxaiConfig;
  }
  render();
}

function applyWorkspace(payload: { user: UserProfile; workspace: Record<string, unknown> }) {
  const w = payload.workspace as Record<string, any>;
  state.isAuthenticated = true;
  state.currentUser = payload.user;
  if (w.superAdminOverview) state.superAdminOverview = w.superAdminOverview;
  if (payload.user.role === 'superadmin' && !state.superAdminOverview && state.isOnline) {
    void reloadSuperAdminOverview();
  }
  state.desk=w.desk;
  if (w.selectedDate) state.selectedDate = w.selectedDate;
  if (w.availableDates) state.availableDates = w.availableDates;
  if (w.dailyTrend) state.dailyTrend = w.dailyTrend;
  if (typeof w.annualLeaveLimit === 'number') state.annualLeaveLimit = w.annualLeaveLimit;
  if (typeof w.teacherAnnualLeaveLimit === 'number') {
    state.teacherAnnualLeaveLimit = w.teacherAnnualLeaveLimit;
  }
  state.teacherLeaveQuota = w.teacherLeaveQuota || null;
  if (w.workingSchedule !== undefined) state.workingSchedule = w.workingSchedule || null;
  state.studentLeaveQuotaMap = w.studentLeaveQuotaMap || {};
  state.teacherAttendance = w.teacherAttendance || [];
  state.teacherSubstitutions = w.teacherSubstitutions || [];
  state.freePoolTeacherIds = w.freePoolTeacherIds || [];
  state.classes = w.classes || [];
  state.classIncharges = w.classIncharges || [];
  state.subjectClasses = w.subjectClasses || [];
  state.enabledSections = w.enabledSections || [];
  state.timetableSlots = w.timetableSlots || [];
  state.bankAccounts = w.bankAccounts || [];
  state.feeChallans = w.feeChallans || [];
  if (w.teacherAttendanceWindow !== undefined) {
    state.teacherAttendanceWindow = w.teacherAttendanceWindow || null;
  }
  if (w.autoFeeConfig !== undefined) {
    state.autoFeeConfig = w.autoFeeConfig || null;
  }
  if (w.autoSalaryConfig !== undefined) {
    state.autoSalaryConfig = w.autoSalaryConfig || null;
  }
  if (w.teacherSalaries !== undefined) {
    state.teacherSalaries = w.teacherSalaries || [];
  }
  if (typeof w.defaultTeacherSalary === 'number') {
    state.defaultTeacherSalary = w.defaultTeacherSalary;
  }
  const prevLogo = state.schoolLogo;
  const resolvedLogo = w.schoolLogo ?? payload.user.schoolLogo ?? undefined;
  state.schoolLogo = resolvedLogo;
  if (resolvedLogo) {
    try { localStorage.setItem('markit_custom_school_logo', resolvedLogo); } catch {}
  } else {
    try { localStorage.removeItem('markit_custom_school_logo'); } catch {}
  }
  if (!state.isDemoMode && payload.user.role !== 'superadmin' && prevLogo !== resolvedLogo) {
    const effectiveBase = resolveEffectiveApiBase(getConfiguredApiBaseUrl());
    const androidLogo = resolveAndroidNotificationLogo(
      payload.user.schoolId,
      resolvedLogo,
      effectiveBase
    );
    bindAndroidAlerts(payload.user.id, state.deviceId, androidLogo, effectiveBase);
  }
  if (w.platformLaunchDate) state.platformLaunchDate = w.platformLaunchDate;
  if (w.yearAnalytics) {
    state.yearAnalytics = w.yearAnalytics;
  } else if (payload.user.role !== 'admin') {
    state.yearAnalytics = null;
  }
  state.studentYearSummary = w.studentYearSummary || null;
  state.studentLeaveQuota = w.studentLeaveQuota || null;
  state.leaveRequests = w.leaveRequests || [];
  state.passwordResetRequests = w.passwordResetRequests || [];
  state.teacherAllocations = w.teacherAllocations || [];
  state.auditEvents = w.auditEvents || [];
  state.watchlist = w.watchlist || [];
  state.directory = w.directory || [];
  state.notifications = w.notifications || [];
  state.announcements = w.announcements || [];
  state.tourRegistrations = w.tourRegistrations || [];
  state.formSubmissions = w.formSubmissions || [];
  state.studentRecentDays = w.studentRecentDays || [];
  state.studentSubjects = w.studentSubjects || [];
  state.courseMaterials = w.courseMaterials || [];
  state.courseTeacherStats = w.courseTeacherStats || [];
  state.customProfileFields = w.customProfileFields || [];
  state.examRooms = w.examRooms || [];
  state.examCycles = w.examCycles || [];
  state.examPapers = w.examPapers || [];
  state.examResultSubmissions = w.examResultSubmissions || [];
  state.testSeriesSchedules = (w as any).testSeriesSchedules || [];
  state.teacherDuties = w.teacherDuties || [];
  state.studentExamSeats = w.studentExamSeats || [];
  state.studentExamResults = w.studentExamResults || null;
  if (
    state.examCycles.length > 0 &&
    (!state.selectedExamCycleId || !state.examCycles.some((c) => c.id === state.selectedExamCycleId))
  ) {
    state.selectedExamCycleId = state.examCycles[0].id;
  }
  if (w.schoolFirebaseConfig !== undefined) {
    state.schoolFirebaseConfig = w.schoolFirebaseConfig || null;
  }
  if (w.schoolStorage !== undefined) {
    state.schoolStorage = w.schoolStorage || null;
  }
  if (w.activeModuleLaunch !== undefined) {
    state.activeModuleLaunch = w.activeModuleLaunch || null;
  }
  if (w.hxaiTeacherUsageLogs !== undefined) {
    state.hxaiTeacherUsageLogs = Array.isArray(w.hxaiTeacherUsageLogs) ? w.hxaiTeacherUsageLogs : [];
  }
  if (w.hxaiAccess !== undefined) state.hxaiAccess = w.hxaiAccess || null;
  if (w.hxaiConfig !== undefined) state.hxaiConfig = w.hxaiConfig || null;
  state.enabledModules =
    (w as { enabledModules?: SchoolModuleKey[] | null }).enabledModules !== undefined
      ? (w as { enabledModules?: SchoolModuleKey[] | null }).enabledModules ?? null
      : payload.user?.enabledModules ?? null;
  if (!state.hxaiAccess?.enabled) {
    if (state.teacherTab === 'hxai') state.teacherTab = 'today';
    if (state.studentTab === 'hxai') state.studentTab = 'today';
  }
  const hasMod = (m: SchoolModuleKey) => isSchoolModuleEnabled(state.enabledModules, m);
  if (payload.user.role === 'admin' || isCoordinationStaffRole(payload.user.role)) {
    const adminBlocked =
      (state.adminTab === 'coordination' && !hasMod('coordination')) ||
      (state.adminTab === 'directory' && !hasMod('coordination')) ||
      ((state.adminTab === 'registry' || state.adminTab === 'analytics') && !hasMod('attendance')) ||
      (state.adminTab === 'exams' && !hasMod('exams')) ||
      (state.adminTab === 'courses' && !hasMod('courses')) ||
      (state.adminTab === 'fees' && !hasMod('fees')) ||
      (state.adminTab === 'incharges' && !hasMod('incharges')) ||
      (state.adminTab === 'reports' && !hasMod('leaves')) ||
      (state.adminTab === 'modules' && payload.user.role !== 'admin');
    if (adminBlocked) state.adminTab = 'overview';
  } else if (payload.user.role === 'teacher') {
    const teacherAllowed = (t: TeacherTab): boolean => {
      if (t === 'today') return hasMod('attendance');
      if (t === 'courses') return hasMod('courses');
      if (t === 'exams') return hasMod('exams');
      if (t === 'leaves') return hasMod('leaves');
      if (t === 'subjects') return hasMod('incharges');
      if (t === 'hxai') return Boolean(state.hxaiAccess?.enabled);
      if (t === 'modules') return false;
      return true;
    };
    if (!teacherAllowed(state.teacherTab)) {
      const order: TeacherTab[] = ['today', 'courses', 'exams', 'leaves', 'subjects', 'alerts', 'profile'];
      state.teacherTab = order.find(teacherAllowed) || 'profile';
    }
  } else if (payload.user.role === 'student') {
    const studentAllowed = (t: StudentTab): boolean => {
      if (t === 'today') return hasMod('attendance');
      if (t === 'courses') return hasMod('courses');
      if (t === 'exams') return hasMod('exams');
      if (t === 'fees') return hasMod('fees');
      if (t === 'classes') return hasMod('incharges');
      if (t === 'leave') return hasMod('leaves');
      if (t === 'hxai') return Boolean(state.hxaiAccess?.enabled);
      if (t === 'modules') return false;
      return true;
    };
    if (!studentAllowed(state.studentTab)) {
      const order: StudentTab[] = ['today', 'courses', 'exams', 'fees', 'classes', 'leave', 'profile'];
      state.studentTab = order.find(studentAllowed) || 'profile';
    }
  }
  if (state.yearAnalytics?.students?.length && !state.analyticsStudentId) {
    state.analyticsStudentId = state.yearAnalytics.students[0].studentId;
  }
  if (!state.isDemoMode) {
    cacheWorkspaceLocally(payload);
    if (payload.user.role === 'admin' && state.isOnline) {
      autoSyncActiveWorkspaceToFirestore({
        schoolId: payload.user.schoolId,
        schoolName: payload.user.schoolName || payload.user.campusName,
        schoolCode: payload.user.campusCode,
        schoolFirebaseConfig: state.schoolFirebaseConfig,
        dateKey: state.selectedDate,
        classes: state.classes,
        leaveRequests: state.leaveRequests,
        auditLogs: state.auditEvents,
        teacherAllocations: state.teacherAllocations,
        passwordResetRequests: state.passwordResetRequests,
        notifications: state.notifications,
      });
    }
  }
  if (payload.user.isMultiCampusHead && state.isOnline && (state.adminTab === 'campuses' || !(state.headBranches || []).length)) {
    void loadHeadBranches();
  }
}

function enqueueOfflineAction(action: Omit<OfflineQueuedAction, 'id' | 'createdAt'>) {
  const suffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Date.now().toString(36);
  const next: OfflineQueuedAction = {
    ...action,
    id: `off-${Date.now()}-${suffix}`,
    createdAt: new Date().toISOString(),
  };
  state.offlineQueue = [...state.offlineQueue, next];
  saveOfflineQueue(state.offlineQueue);
}

async function callOrQueueMutation(
  label: string,
  endpoint: string,
  body: Record<string, unknown>,
  optimisticUpdate?: () => void
) {
  if (!navigator.onLine || !state.isOnline) {
    optimisticUpdate?.();
    enqueueOfflineAction({ label, endpoint, method: 'POST', body });
    if (state.isAuthenticated) {
      cacheWorkspaceLocally({
        user: state.currentUser,
        workspace: {
          selectedDate: state.selectedDate,
          availableDates: state.availableDates,
          dailyTrend: state.dailyTrend,
          annualLeaveLimit: state.annualLeaveLimit,
          teacherAnnualLeaveLimit: state.teacherAnnualLeaveLimit,
          teacherLeaveQuota: state.teacherLeaveQuota,
          teacherAttendance: state.teacherAttendance,
          teacherSubstitutions: state.teacherSubstitutions,
          classes: state.classes,
          classIncharges: state.classIncharges,
          subjectClasses: state.subjectClasses,
          enabledSections: state.enabledSections,
          timetableSlots: state.timetableSlots,
          bankAccounts: state.bankAccounts,
          feeChallans: state.feeChallans,
          schoolLogo: state.schoolLogo,
          platformLaunchDate: state.platformLaunchDate,
          yearAnalytics: state.yearAnalytics,
          studentYearSummary: state.studentYearSummary,
          studentLeaveQuota: state.studentLeaveQuota,
          leaveRequests: state.leaveRequests,
          passwordResetRequests: state.passwordResetRequests,
          teacherAllocations: state.teacherAllocations,
          auditEvents: state.auditEvents,
          watchlist: state.watchlist,
          directory: state.directory,
          notifications: state.notifications,
          announcements: state.announcements,
          studentRecentDays: state.studentRecentDays,
          studentSubjects: state.studentSubjects,
          courseMaterials: state.courseMaterials,
          courseTeacherStats: state.courseTeacherStats,
        },
      });
    }
    showToast(`Offline: ${label} saved on device and will sync when internet returns.`);
    return { queued: true, ok: true, data: {} as Record<string, any> };
  }

  const res = await api(endpoint, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (res.networkError) {
    optimisticUpdate?.();
    enqueueOfflineAction({ label, endpoint, method: 'POST', body });
    if (state.isAuthenticated) {
      cacheWorkspaceLocally({
        user: state.currentUser,
        workspace: {
          selectedDate: state.selectedDate,
          availableDates: state.availableDates,
          dailyTrend: state.dailyTrend,
          annualLeaveLimit: state.annualLeaveLimit,
          teacherAnnualLeaveLimit: state.teacherAnnualLeaveLimit,
          teacherLeaveQuota: state.teacherLeaveQuota,
          teacherAttendance: state.teacherAttendance,
          teacherSubstitutions: state.teacherSubstitutions,
          classes: state.classes,
          classIncharges: state.classIncharges,
          subjectClasses: state.subjectClasses,
          enabledSections: state.enabledSections,
          timetableSlots: state.timetableSlots,
          bankAccounts: state.bankAccounts,
          feeChallans: state.feeChallans,
          schoolLogo: state.schoolLogo,
          platformLaunchDate: state.platformLaunchDate,
          yearAnalytics: state.yearAnalytics,
          studentYearSummary: state.studentYearSummary,
          studentLeaveQuota: state.studentLeaveQuota,
          leaveRequests: state.leaveRequests,
          passwordResetRequests: state.passwordResetRequests,
          teacherAllocations: state.teacherAllocations,
          auditEvents: state.auditEvents,
          watchlist: state.watchlist,
          directory: state.directory,
          notifications: state.notifications,
          announcements: state.announcements,
          studentRecentDays: state.studentRecentDays,
          studentSubjects: state.studentSubjects,
          courseMaterials: state.courseMaterials,
          courseTeacherStats: state.courseTeacherStats,
        },
      });
    }
    showToast(`Connection lost: ${label} saved offline.`);
    return { queued: true, ok: true, data: {} as Record<string, any> };
  }

  return { queued: false, ok: res.ok, data: res.data || {} };
}

async function flushOfflineQueue() {
  if (state.isDemoMode || state.isSyncingOffline || state.offlineQueue.length === 0) return;
  if (!navigator.onLine || !authToken) return;

  state.isSyncingOffline = true;
  render();

  const remaining: OfflineQueuedAction[] = [];
  let syncedCount = 0;

  for (let i = 0; i < state.offlineQueue.length; i++) {
    const item = state.offlineQueue[i];
    const res = await api(item.endpoint, {
      method: item.method || 'POST',
      body: JSON.stringify(item.body),
    });
    if (res.networkError) {
      remaining.push(...state.offlineQueue.slice(i));
      break;
    }
    if (res.ok || res.status < 500) {
      syncedCount++;
    }
  }

  state.offlineQueue = remaining;
  saveOfflineQueue(remaining);
  state.isSyncingOffline = false;

  if (syncedCount > 0) {
    await reloadWorkspace();
    autoSyncActiveWorkspaceToFirestore({
      dateKey: state.selectedDate,
      classes: state.classes,
      leaveRequests: state.leaveRequests,
      auditLogs: state.auditEvents,
      teacherAllocations: state.teacherAllocations,
      passwordResetRequests: state.passwordResetRequests,
      notifications: state.notifications,
    });
    showToast(`Internet restored! Synced ${syncedCount} offline update(s) to server & Cloud.`);
  } else {
    render();
  }
}

async function bindActiveDeviceUser(userId: string, role?: string) {
  if (state.isDemoMode) return;
  if (role === 'superadmin') {
    alertedNotifIds.clear();
    localStorage.removeItem(STORAGE_ACTIVE_USER_KEY);
    await clearDeviceUserInServiceWorker();
    const desktopBridge = (window as unknown as {
      markitDesktop?: {
        registerDeviceNotifications?: (payload: {
          deviceId: string;
          userId: string;
          apiBaseUrl: string;
          schoolLogoUrl?: string;
        }) => Promise<void>;
      };
    }).markitDesktop;
    void desktopBridge?.registerDeviceNotifications?.({
      deviceId: state.deviceId,
      userId: '',
      apiBaseUrl: getConfiguredApiBaseUrl(),
      schoolLogoUrl: '',
    });
    if (authToken && state.isOnline) {
      await api('/api/device/register', {
        method: 'POST',
        body: JSON.stringify({ deviceId: state.deviceId }),
      });
    }
    return;
  }
  const prevId = localStorage.getItem(STORAGE_ACTIVE_USER_KEY);
  if (prevId && prevId.toLowerCase() !== userId.toLowerCase()) {
    alertedNotifIds.clear();
  }
  localStorage.setItem(STORAGE_ACTIVE_USER_KEY, userId);
  const apiBase = resolveEffectiveApiBase(getConfiguredApiBaseUrl());
  const rawLogo =
    state.schoolLogo || state.currentUser.schoolLogo || state.rememberedLogin?.schoolLogo;
  const schoolLogoUrl = resolveSchoolLogoIconUrl(
    state.currentUser.schoolId || state.rememberedLogin?.schoolId,
    rawLogo,
    apiBase
  );
  const androidLogoUrl = resolveAndroidNotificationLogo(
    state.currentUser.schoolId || state.rememberedLogin?.schoolId,
    rawLogo,
    apiBase
  );
  if (authToken && state.isOnline) {
    await api('/api/device/register', {
      method: 'POST',
      body: JSON.stringify({ deviceId: state.deviceId }),
    });
    if (getNotificationPermissionState() === 'granted') {
      void subscribeToWebPush(apiBase, authToken, state.deviceId);
    }
  }
  await syncDeviceUserToServiceWorker(
    state.deviceId,
    userId,
    apiBase,
    schoolLogoUrl,
    androidLogoUrl
  );
  const desktopBridge = (window as unknown as {
    markitDesktop?: {
      registerDeviceNotifications?: (payload: {
        deviceId: string;
        userId: string;
        apiBaseUrl: string;
        schoolLogoUrl?: string;
      }) => Promise<void>;
    };
  }).markitDesktop;
  void desktopBridge?.registerDeviceNotifications?.({
    deviceId: state.deviceId,
    userId,
    apiBaseUrl: apiBase,
    schoolLogoUrl,
  });
}

const STORAGE_NOTIF_PROMPTED_KEY = 'markit_notif_prompted';
let notifPromptAttached = false;

async function pollDeviceNotifications() {
  if (state.isDemoMode || !state.isOnline) return;
  if (state.isAuthenticated && state.currentUser.role === 'superadmin') return;
  const activeId = state.isAuthenticated
    ? state.currentUser.id
    : localStorage.getItem(STORAGE_ACTIVE_USER_KEY) || state.rememberedLogin?.userId || '';
  if (!activeId) return;

  const res = await api(
    `/api/device/notifications?deviceId=${encodeURIComponent(state.deviceId)}&userId=${encodeURIComponent(activeId)}`
  );
  if (!res.ok) return;
  if (res.data?.authorized === false) {
    if (
      res.data.activeUserId &&
      String(res.data.activeUserId).toLowerCase() !== activeId.toLowerCase()
    ) {
      localStorage.removeItem(STORAGE_ACTIVE_USER_KEY);
      void clearDeviceUserInServiceWorker();
    }
    return;
  }
  const currentTarget = state.isAuthenticated
    ? state.currentUser.id
    : localStorage.getItem(STORAGE_ACTIVE_USER_KEY) || state.rememberedLogin?.userId || '';
  if (!currentTarget || currentTarget.toLowerCase() !== activeId.toLowerCase()) return;

  const effectiveBase = resolveEffectiveApiBase(getConfiguredApiBaseUrl());
  const rawLocalLogo = state.schoolLogo || state.currentUser.schoolLogo || state.rememberedLogin?.schoolLogo;
  const serverHasCustom =
    typeof res.data?.hasCustomLogo === 'boolean'
      ? res.data.hasCustomLogo
      : isCustomSchoolLogo(res.data?.schoolLogoUrl);
  const serverLogo =
    serverHasCustom && typeof res.data?.schoolLogoUrl === 'string' && res.data.schoolLogoUrl
      ? res.data.schoolLogoUrl.startsWith('/')
        ? `${effectiveBase}${res.data.schoolLogoUrl}`
        : res.data.schoolLogoUrl
      : serverHasCustom
      ? resolveAndroidNotificationLogo(
          state.currentUser.schoolId || state.rememberedLogin?.schoolId,
          rawLocalLogo,
          effectiveBase
        )
      : '';

  const list = Array.isArray(res.data.notifications) ? res.data.notifications : [];
  for (const n of list) {
    if (!n.read && n.id && !alertedNotifIds.has(n.id)) {
      alertedNotifIds.add(n.id);
      void triggerDeviceNotification(
        n.title || 'MarkIt Alert',
        n.message || '',
        `markit-${activeId}-${n.id}`,
        serverLogo
      );
    }
  }
}

function connectWs() {
  if (state.isDemoMode || !authToken || !state.isOnline || state.backendUnreachable) return;
  if (ws) {
    ws.close();
    ws = null;
  }
  try {
    ws = new WebSocket(buildWsUrl(authToken, state.selectedDate));
  } catch {
    ws = null;
    return;
  }
  ws.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data) as {
        type?: string;
        error?: string;
        schoolLocked?: boolean;
        feeLocked?: boolean;
        feeNotice?: StudentFeeLockNotice | null;
        workspace?: Record<string, unknown>;
        user?: UserProfile;
        pushAlert?: {
          title: string;
          body: string;
          tag?: string;
          targetRole?: string;
          targetUserIds?: string[];
        } | null;
      };
      if (msg.type === 'fee:locked' && msg.feeNotice) {
        handleForcedFeeLock(msg.feeNotice);
        return;
      }
      if (msg.type === 'account:reset') {
        handleAccountResetForced(msg.error || 'Your account was reset by School Principal.');
        return;
      }
      if (msg.type === 'school:locked') {
        const wasAdmin = state.currentUser.role === 'admin';
        const lockMsg = msg as { rechargePhone?: string; rechargeMessage?: string };
        handleForcedSchoolLock({
          schoolName: state.currentUser.schoolName || state.currentUser.campusName,
          message: msg.error || 'Portal locked by Super Admin.',
          isAdmin: wasAdmin,
          isExpired: false,
          rechargePhone: lockMsg.rechargePhone,
          rechargeMessage: lockMsg.rechargeMessage,
        });
        return;
      }
      if (msg.type === 'workspace:sync') {
        if (msg.user && msg.workspace) {
          if (state.currentUser.id && msg.user.id.toLowerCase() !== state.currentUser.id.toLowerCase()) {
            return;
          }
          applyWorkspace({ user: msg.user, workspace: msg.workspace });
        } else {
          void reloadWorkspace();
        }
        if (msg.pushAlert && state.isAuthenticated) {
          const hasRoleTarget = Boolean(msg.pushAlert.targetRole);
          const hasUserTargets = Boolean(msg.pushAlert.targetUserIds?.length);
          const roleMatch =
            hasRoleTarget && msg.pushAlert.targetRole === state.currentUser.role;
          const userMatch =
            hasUserTargets &&
            msg.pushAlert.targetUserIds!.some(
              (id) => id.toLowerCase() === state.currentUser.id.toLowerCase()
            );
          const shouldAlert =
            (!hasRoleTarget && !hasUserTargets) || roleMatch || userMatch;
          if (shouldAlert) {
            const wsLogoIcon = resolveAndroidNotificationLogo(
              state.currentUser.schoolId,
              state.schoolLogo || state.currentUser.schoolLogo,
              getConfiguredApiBaseUrl()
            );
            void triggerDeviceNotification(
              msg.pushAlert.title,
              msg.pushAlert.body,
              msg.pushAlert.tag,
              wsLogoIcon
            );
            showToast(`${msg.pushAlert.title}: ${msg.pushAlert.body}`);
          }
        }
        if (isEditingFormField()) {
          pendingSyncRenderWhileEditing = true;
          ensureSyncBlurFlushListener();
        } else {
          render();
        }
      }
    } catch {
      // ignore invalid frames
    }
  };
}

async function reloadWorkspace() {
  if (!state.isDemoMode && !authToken) return;
  const res = await api(
    `/api/workspace?dateKey=${encodeURIComponent(state.selectedDate)}&year=${state.selectedYear}`
  );
  if (res.ok && res.data?.workspace) {
    applyWorkspace(res.data);
    state.sessionRestoring = false;
    render();
  } else if (!state.isDemoMode && res.status === 401) {
    authToken = null;
    localStorage.removeItem(STORAGE_TOKEN_KEY);
    state.isAuthenticated = false;
    state.sessionRestoring = false;
    state.currentUser = EMPTY_PROFILE;
    state.rememberedLogin = readRememberedLogin();
    if (state.rememberedLogin?.userId && !state.loginUserId) {
      state.loginUserId = state.rememberedLogin.userId;
    }
    render();
  } else if (!state.isDemoMode && res.networkError) {
    const cached = loadCachedWorkspaceForRememberedUser();
    if (cached) {
      applyWorkspace(cached);
    }
    state.sessionRestoring = false;
    render();
  } else {
    state.sessionRestoring = false;
    render();
  }
}

let loadingYearAnalytics = false;
async function fetchYearAnalytics(year = state.selectedYear) {
  if (!authToken || state.currentUser.role !== 'admin' || !state.isOnline || loadingYearAnalytics) return;
  loadingYearAnalytics = true;
  try {
    const res = await api(`/api/admin/analytics/year?year=${year}`);
    if (res.ok && res.data && typeof res.data.year === 'number') {
      state.yearAnalytics = res.data;
      if (state.yearAnalytics?.students?.length && !state.analyticsStudentId) {
        state.analyticsStudentId = state.yearAnalytics.students[0].studentId;
      }
      render();
    }
  } finally {
    loadingYearAnalytics = false;
  }
}

function downloadExcelCsv(filename: string, rows: string[]) {
  const csv = '\uFEFF' + rows.join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

let lastBackPressAt = 0;
let historySentinelActive = false;

function ensureHistorySentinel() {
  if (typeof window === 'undefined' || !state.isAuthenticated) return;
  try {
    if (!window.history.state || !window.history.state.markitSentinel) {
      window.history.pushState({ markitSentinel: true }, '', window.location.href);
    }
    historySentinelActive = true;
  } catch {
    // ignore restricted history environments
  }
}

function isAnyOverlayOpen(): boolean {
  return Boolean(
    state.notifPanelOpen ||
      state.mobileDrawerOpen ||
      state.invoiceChallanId ||
      state.scholarshipModalChallanId ||
      state.editFeeModalChallanId ||
      state.classLockModalOpen ||
      state.rejectTrxModalChallanId ||
      state.leaveModalStudentId ||
      state.lockedModuleModal ||
      state.passwordModalUser ||
      state.lockingSchool ||
      state.editingSchool ||
      state.schoolToDelete ||
      state.courseViewingMaterial ||
      state.assignmentModalMaterial ||
      state.studentSubmittingMaterial ||
      state.viewingUserProfileUser ||
      state.timetableModalOpen ||
      state.factoryResetModalOpen ||
      state.forgotModalOpen ||
      state.activeTourModalAnnId
  );
}

function syncOverlayScrollLock() {
  if (typeof document === 'undefined') return;
  const locked = isAnyOverlayOpen();
  document.documentElement.classList.toggle('markit-scroll-locked', locked);
  document.body.classList.toggle('markit-scroll-locked', locked);
}

function closeTopOverlay(): boolean {
  if (state.openFeeMenuId) { state.openFeeMenuId = null; return true; }
  if (state.activeTourModalAnnId) { state.activeTourModalAnnId = null; return true; }
  if (state.notifPanelOpen) { state.notifPanelOpen = false; return true; }
  if (state.mobileDrawerOpen) { state.mobileDrawerOpen = false; return true; }
  if (state.invoiceChallanId) { state.invoiceChallanId = null; return true; }
  if (state.scholarshipModalChallanId) { state.scholarshipModalChallanId = null; return true; }
  if (state.editFeeModalChallanId) { state.editFeeModalChallanId = null; return true; }
  if (state.rejectTrxModalChallanId) { state.rejectTrxModalChallanId = null; return true; }
  if (state.classLockModalOpen) { state.classLockModalOpen = false; return true; }
  if (state.leaveModalStudentId) { state.leaveModalStudentId = null; return true; }
  if (state.lockedModuleModal) { state.lockedModuleModal = null; return true; }
  if (state.passwordModalUser) { state.passwordModalUser = null; return true; }
  if (state.lockingSchool) { state.lockingSchool = null; return true; }
  if (state.editingSchool) { state.editingSchool = null; return true; }
  if (state.schoolToDelete) { state.schoolToDelete = null; return true; }
  if (state.timetableModalOpen) { state.timetableModalOpen = false; state.editingTimetableSlot = null; return true; }
  if (state.factoryResetModalOpen) { state.factoryResetModalOpen = false; return true; }
  if (state.forgotModalOpen) { state.forgotModalOpen = false; return true; }
  if (state.viewingUserProfileUser) { state.viewingUserProfileUser = null; return true; }
  if (state.assignmentModalMaterial) { state.assignmentModalMaterial = null; return true; }
  if (state.studentSubmittingMaterial) { state.studentSubmittingMaterial = null; return true; }
  if (state.courseViewingMaterial) {
    if (state.courseViewingMaterial.blobUrl) URL.revokeObjectURL(state.courseViewingMaterial.blobUrl);
    state.courseViewingMaterial = null;
    return true;
  }
  return false;
}

function isOnHomeScreen(): boolean {
  if (state.activeClassId || state.inspectingClassId) return false;
  if (state.currentUser.role === 'superadmin') return state.superAdminTab === 'schools';
  if (state.currentUser.role === 'admin' || isCoordinationStaffRole(state.currentUser.role)) {
    return state.adminTab === 'overview';
  }
  if (state.currentUser.role === 'teacher') return state.teacherTab === 'today';
  return state.studentTab === 'today';
}

function navigateToHomeScreen() {
  state.activeClassId = null;
  state.inspectingClassId = null;
  state.financeSubTab = 'challans';
  if (state.currentUser.role === 'superadmin') {
    state.superAdminTab = 'schools';
  } else if (state.currentUser.role === 'admin' || isCoordinationStaffRole(state.currentUser.role)) {
    state.adminTab = 'overview';
  } else if (state.currentUser.role === 'teacher') {
    state.teacherTab = 'today';
  } else {
    state.studentTab = 'today';
  }
}

async function loadHeadBranches() {
  if (!state.isAuthenticated || !state.currentUser.isMultiCampusHead) return;
  const res = await api('/api/head/campuses');
  if (res.ok && res.data) {
    state.headBranches = Array.isArray(res.data.branches) ? res.data.branches : [];
    if (typeof res.data.maxCampuses === 'number') state.headMaxCampuses = res.data.maxCampuses;
    render();
  }
}

function getVoucherArrearsOptions(challan: FeeChallan) {
  const unpaid = (state.feeChallans || []).filter(
    (c) =>
      c.studentId.toLowerCase() === challan.studentId.toLowerCase() &&
      c.id !== challan.id &&
      c.status !== 'Paid' &&
      (c.monthLabel || '') < (challan.monthLabel || '9999-99')
  );
  if (unpaid.length === 0) return undefined;
  const uniqueMonths = Array.from(new Set(unpaid.map((c) => c.monthLabel).filter(Boolean))).sort();
  return {
    arrearsCount: uniqueMonths.length || 1,
    arrearsMonths: uniqueMonths,
    arrearsTotal: unpaid.reduce((sum, c) => sum + Number(c.netAmount || 0), 0),
  };
}

function render() {
  const root = document.getElementById('app');
  if (!root) return;
  applyThemeClass();
  syncOverlayScrollLock();
  if (state.isAuthenticated && !historySentinelActive) {
    ensureHistorySentinel();
  } else if (!state.isAuthenticated) {
    historySentinelActive = false;
  }

  const authChanged = lastRenderedAuth !== state.isAuthenticated;
  lastRenderedAuth = state.isAuthenticated;
  const viewKey = `${state.isAuthenticated ? '1' : '0'}|${state.routePath || ''}|${state.currentUser.role}|${state.adminTab}|${state.teacherTab}|${state.studentTab}|${state.superAdminTab}`;
  const isSameView = !authChanged && lastRenderedViewKey === viewKey;
  lastRenderedViewKey = viewKey;

  const savedScrollX = isSameView ? window.scrollX : (authChanged ? 0 : window.scrollX);
  const savedScrollY = isSameView ? window.scrollY : (authChanged ? 0 : window.scrollY);
  const savedBoxScrolls = new Map<string, number>();
  const savedScrollContainers: Array<{ idx: number; top: number; left: number }> = [];
  if (!authChanged) {
    document.querySelectorAll<HTMLElement>('[data-scroll-box]').forEach((box) => {
      const key = box.dataset.scrollBox;
      if (key) savedBoxScrolls.set(key, box.scrollTop);
    });
    if (isSameView) {
      root
        .querySelectorAll<HTMLElement>('.overflow-y-auto, .overflow-x-auto')
        .forEach((el, idx) => {
          if (el.scrollTop > 0 || el.scrollLeft > 0) {
            savedScrollContainers.push({ idx, top: el.scrollTop, left: el.scrollLeft });
          }
        });
    }
  }

  const activeEl = document.activeElement as HTMLInputElement | HTMLTextAreaElement | null;
  const focusAction = activeEl?.dataset?.action || '';
  const focusId = activeEl?.id || '';
  const focusName = activeEl?.getAttribute('name') || '';
  const focusFormId = activeEl?.closest('form')?.id || '';
  const isSearchFocus =
    focusAction === 'dir-search' ||
    focusAction === 'fee-search' ||
    focusAction === 'scholarship-percent-input' ||
    focusAction === 'analytics-student-search' ||
    focusAction === 'analytics-teacher-search' ||
    focusAction === 'registry-class-search' ||
    focusAction === 'inspect-student-search' ||
    focusAction === 'customer-search' ||
    focusAction === 'login-user-id' ||
    focusAction === 'login-password' ||
    focusName === 'notifSearchId';
  const preserveFocus = isSearchFocus || (isSameView && Boolean(activeEl && root.contains(activeEl) && (focusId || focusName || focusAction)));
  const selStart =
    preserveFocus && activeEl && 'selectionStart' in activeEl
      ? activeEl.selectionStart
      : null;

  const lowerPath = (state.routePath || window.location.pathname || '/').toLowerCase();
  const isApp = isNativeAppWrapper();
  const content = state.showSplash
    ? renderSplashScreen(state)
    : state.sessionRestoring && !state.isAuthenticated
    ? renderSessionRestoringScreen(state)
    : state.isAuthenticated
    ? renderAppShell(state)
    : lowerPath === '/demo'
    ? renderDemoSandboxPage(state)
    : lowerPath === '/subscribe'
    ? renderSubscriptionCheckoutPage(state)
    : lowerPath === '/home' || lowerPath === '/saas'
    ? renderSchoolMarkazLanding(state)
    : (isApp || lowerPath === '/login' || state.forceLoginMode)
    ? renderLoginScreen(state)
    : renderSchoolMarkazLanding(state);
  const draft=!authChanged&&state.currentUser.role==='teacher'
    ? root.querySelector<HTMLFormElement>('#teacher-create-assignment-form,#teacher-exam-paper-form,#teacher-upload-course-form'):null;

  // Prevent document height collapse & fade/slide glitch during same-view re-renders (especially on mobile WebView)
  if (minHeightReleaseRaf !== null) {
    window.cancelAnimationFrame(minHeightReleaseRaf);
    minHeightReleaseRaf = null;
  }
  if (isSameView && (savedScrollY > 0 || root.offsetHeight > 0)) {
    root.style.minHeight = `${Math.max(root.offsetHeight, window.innerHeight)}px`;
    root.classList.add('skip-enter-anim');
  } else {
    root.style.minHeight = '';
    root.classList.remove('skip-enter-anim');
  }

  root.innerHTML = content;
  if (state.toast) {
    renderToastOverlay(state.toast);
  }
  if(draft&&!draft.dataset.discard){
    const fresh=document.getElementById(draft.id) as HTMLFormElement|null;
    if(fresh){
      for(const input of draft.querySelectorAll<HTMLInputElement>('input[name],textarea[name],select[name]')){
        if(input.type==='file'||input.name==='voiceTranscript')continue;
        const field=fresh.elements.namedItem(input.name) as HTMLInputElement;
        if(!field)continue;
        if(field.type==='checkbox')field.checked=input.checked;
        else field.value=input.value;
      }
      if(draft.dataset.editId){
        fresh.dataset.editId=draft.dataset.editId;
        const opt=fresh.querySelector<HTMLElement>('[data-replace]');
        if(opt)opt.hidden=false;
        const action=fresh.querySelector('button[type="submit"]');
        if(action)action.textContent='Save changes';
      }
    }
  }

  bindEvents();

  const restoreScrollNow = () => {
    if (authChanged) {
      window.scrollTo({ left: 0, top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }
    window.scrollTo({ left: savedScrollX, top: savedScrollY, behavior: 'instant' as ScrollBehavior });
    savedBoxScrolls.forEach((top, key) => {
      const nextBox = document.querySelector<HTMLElement>(`[data-scroll-box="${key}"]`);
      if (nextBox) nextBox.scrollTop = top;
    });
    if (savedScrollContainers.length > 0) {
      const freshContainers = root.querySelectorAll<HTMLElement>('.overflow-y-auto, .overflow-x-auto');
      for (const item of savedScrollContainers) {
        const el = freshContainers[item.idx];
        if (el) {
          if (item.top > 0) el.scrollTop = item.top;
          if (item.left > 0) el.scrollLeft = item.left;
        }
      }
    }
  };

  restoreScrollNow();
  if (isSameView) {
    minHeightReleaseRaf = window.requestAnimationFrame(() => {
      restoreScrollNow();
      minHeightReleaseRaf = window.requestAnimationFrame(() => {
        minHeightReleaseRaf = null;
        restoreScrollNow();
        root.style.minHeight = '';
      });
    });
  }

  if (preserveFocus) {
    let nextInput: HTMLInputElement | HTMLTextAreaElement | null = null;
    if (focusAction) {
      nextInput = root.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[data-action="${focusAction}"]`);
    }
    if (!nextInput && focusId) {
      nextInput = document.getElementById(focusId) as HTMLInputElement | HTMLTextAreaElement | null;
    }
    if (!nextInput && focusName) {
      const scope = (focusFormId && document.getElementById(focusFormId)) || root;
      nextInput = scope.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${focusName}"]`);
    }
    if (nextInput && typeof nextInput.focus === 'function') {
      try {
        nextInput.focus({ preventScroll: true });
      } catch {
        // ignore browsers without preventScroll support
      }
      if (selStart !== null && 'setSelectionRange' in nextInput) {
        try {
          nextInput.setSelectionRange(selStart, selStart);
        } catch {
          // ignore input types that reject selection range
        }
      }
    }
  }
}

async function handleSignOut() {
  const wasDemo = state.isDemoMode;
  const tokenToRevoke = wasDemo ? null : authToken;
  if (wasDemo) {
    resetDemoSandbox();
  }
  ws?.close();
  ws = null;
  authToken = null;
  cancelAndroidVoice();
  state.voiceLogRecording=false;
  const oldMic=voiceRecognition;
  voiceRecognition=null;
  try{oldMic?.stop()}catch{}
  state.voiceLogTranscript=formattedDiary=courseDocumentText=studentDocumentText='';
  state.ocrMarksRows=[];state.ocrTranscript='';state.ocrClassName='';state.ocrSubjectName='';
  state.ocrResultNote='';
  courseDraftMimeType = '';
  if (!wasDemo) {
    localStorage.removeItem(STORAGE_TOKEN_KEY);
  }
  stopDemoAdBlockMonitor();
  stopDemoAdCountdown();
  state.isAuthenticated = false;
  state.sessionRestoring = false;
  state.isDemoMode = false;
  state.demoAdBlockGuardActive = false;
  state.demoAdBlockGuardChecking = false;
  state.demoAdBlockReason = null;
  state.demoAdUnavailable = false;
  state.currentUser = EMPTY_PROFILE;
  state.notifications = [];
  state.announcements = [];
  state.classes = [];
  state.desk=undefined;
  state.directory = [];
  state.subjectClasses = [];
  state.timetableSlots = [];
  state.feeChallans = [];
  state.bankAccounts = [];
  state.leaveRequests = [];
  state.passwordResetRequests = [];
  state.auditEvents = [];
  state.watchlist = [];
  state.teacherAllocations = [];
  state.teacherAttendance = [];
  state.workingSchedule = null;
  state.studentLeaveQuotaMap = {};
  state.teacherSubstitutions = [];
  state.freePoolTeacherIds = [];
  state.adminOtpChallenge = null;
  state.announcementDraftImageUrl = '';
  state.announcementDraftCategory = 'general';
  state.announcementDraftTargetUserIds = [];
  state.announcementDraftTourDate = '';
  state.announcementDraftTourDest = '';
  state.announcementDraftTourFee = '';
  state.announcementDraftFormFields = [
    { id: 'passport_photo', label: 'Passport Size Photo', type: 'photo', required: true },
    { id: 'cnic_front', label: 'CNIC / B-Form Front Photo', type: 'photo', required: true },
    { id: 'cnic_number', label: 'CNIC / B-Form Number', type: 'text', required: true },
  ];
  state.announcementDraftFormDeadline = '';
  state.formSubmissions = [];
  state.activeFormModalAnnId = null;
  state.activeFormDraftFiles = {};
  state.activeFormCompressingField = null;
  state.viewFormSubmissionsAnnId = null;
  state.headBranches = [];
  state.mobileDrawerOpen = false;
  state.notifPanelOpen = false;
  state.activeClassId = null;
  state.teacherReviewStage = false;
  state.rememberedLogin = wasDemo ? null : readRememberedLogin();
  state.loginUserId = !wasDemo && state.rememberedLogin?.userId ? state.rememberedLogin.userId : '';
  state.loginPassword = '';
  state.loginError = null;
  state.schoolLockNotice = null;
  state.feeLockNotice = null;
  state.postLoginOnboardingOpen = false;
  state.adminLaunchPopupOpen = false;
  syncLaunchCountdownTicker();
  state.invoiceChallanId = null;
  state.scholarshipModalChallanId = null;
  state.editFeeModalChallanId = null;
  state.openFeeMenuId = null;
  state.classLockModalOpen = false;
  state.rejectTrxModalChallanId = null;
  state.timetableModalOpen = false;
  state.editingTimetableSlot = null;
  state.passwordModalUser = null;
  state.lockingSchool = null;
  state.editingSchool = null;
  state.showLoginPassword = false;
  state.forceLoginMode = false;
  state.forgotModalOpen = false;
  state.forgotStatusText = null;
  state.courseMaterials = [];
  state.courseTeacherStats = [];
  state.courseClassFilter = 'All';
  state.courseTeacherFilter = 'All';
  state.courseSelectedSubjectId = '';
  state.courseDraftTextContent = '';
  state.courseDraftPdfDataUrl = '';
  state.courseDraftPdfName = '';
  state.courseDraftPdfSize = 0;
  if (state.courseViewingMaterial?.blobUrl) {
    URL.revokeObjectURL(state.courseViewingMaterial.blobUrl);
  }
  state.courseViewingMaterial = null;
  state.customProfileFields = [];
  state.viewingUserProfileUser = null;
  state.schoolFirebaseConfig = null;
  state.enabledModules = null;
  state.hxaiAccess = null;
  state.hxaiConfig = null;
  state.hxaiMessages = [];
  state.hxaiSelectedMaterialId = '';
  state.hxaiSelectedStudentId = '';
  state.hxaiCustomText = '';
  state.hxaiDirectPhotoUrl = '';
  state.hxaiTeacherResult = null;
  state.hxaiQuizResult = null;
  state.hxaiQuizSubjectId = '';
  quizRequest='';quizFollowups=0;
  state.hxaiQuizInstruction = '';
  state.hxaiUsageTeacherFilter = 'all';
  state.hxaiTeacherUsageLogs = [];
  state.hxaiChatAttachedFile = null;
  state.hxaiPendingFileQuiz = null;
  annotationStates.clear();
  if (!wasDemo) {
    // Keep active device user binding & Web Push subscription after Sign Out
    // so notifications continue arriving until a different user logs in.
    if (tokenToRevoke && navigator.onLine) {
      fetch(buildApiUrl('/api/auth/logout'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenToRevoke}`,
        },
        body: JSON.stringify({ deviceId: state.deviceId }),
      }).catch(() => undefined);
    }
  }
  render();
}

function updateFeeEdges(){
  const rows=state.isAuthenticated && state.currentUser.role==='student'?state.feeChallans:state.feeLockNotice?.challans;
  document.body.classList.toggle('fee-due',dueNow(rows||[],getTodayDateKey()));
  const smart=document.querySelector<HTMLInputElement>('#smart-pack');
  if(smart)smart.onchange=async()=>{
    const file=smart.files?.[0];if(!file)return;
    try{
      const out=file.type.startsWith('image/')?await (await fetch((await prepare(file,compressPhotoSilently)).dataUrl)).blob():/\.mp3$/i.test(file.name)?await (await import('./portal/audio')).compactAudio(file):await pack(file);
      if(out.size>=file.size){showToast('Already compressed. Original file is smaller.');return}
      const a=document.createElement('a');a.href=URL.createObjectURL(out);a.download=out.type==='audio/mpeg'?file.name.replace(/\.mp3$/i,'-compact.mp3'):file.name+(out.type==='application/gzip'?'.gz':'.jpg');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      showToast('Compressed to '+Math.ceil(out.size/1024)+' KB');
    }catch(err){showToast(String(err))}
  };
}
setInterval(updateFeeEdges,30000);
document.addEventListener('visibilitychange',updateFeeEdges);

function bindEvents() {
  document.querySelector<HTMLFormElement>('#storage-allocation')?.addEventListener('submit',async e=>{
    e.preventDefault();
    const mb=Number(new FormData(e.currentTarget as HTMLFormElement).get('mb'));
    const res=await api('/api/superadmin/storage',{method:'POST',body:JSON.stringify({id:'total',mb})});
    if(res.ok)await reloadSuperAdminOverview();
    showToast(res.ok?'Storage allocation saved.':res.data?.error||'Could not update storage.');
  });
  updateFeeEdges();
  bindAssessments();
  bindTeachers(state,api,reloadWorkspace,showToast,async id=>{
    const response=await fetch(buildApiUrl('/api/courses/'+encodeURIComponent(id)+'/file'),{headers:{Authorization:'Bearer '+authToken}});
    if(!response.ok)throw Error('Unable to read attachment');
    return response.blob();
  },()=>{state.courseDraftPdfDataUrl='';state.courseDraftPdfName='';courseDraftPhotoMeta=null;courseDocumentText='';courseDraftMimeType='';state.courseDraftPdfSize=0});
  bindDesk(api,reloadWorkspace,showToast);
  bindVoiceMarksPanel();
  bindPaperChecker({
    api,
    rerender: render,
    toast: showToast,
    compressPhoto: compressPhotoSilently,
    reload: reloadWorkspace,
  });
  bindTestSeriesForm({
    api,
    reload: reloadWorkspace,
    toast: showToast,
  });
  const perfFilter = document.getElementById('perf-class-filter') as HTMLSelectElement | null;
  if (perfFilter) {
    perfFilter.onchange = () => {
      state.perfClassFilter = perfFilter.value;
      render();
    };
  }
  document.getElementById('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'login') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const userId = String(fd.get('userId') || '').trim();
    const password = String(fd.get('password') || '');
    state.loginUserId = userId;
    state.loginPassword = password;
    state.loginError = null;
    state.schoolLockNotice = null;
    state.feeLockNotice = null;
    state.busyAction = 'login';
    render();
    const schoolId = state.selectedLoginSchoolId || undefined;
    const res = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ userId, password, schoolId, dateKey: state.selectedDate, deviceId: state.deviceId }),
    });
    state.busyAction = null;
    if (res.ok && res.data.token) {
      authToken = res.data.token;
      localStorage.setItem(STORAGE_TOKEN_KEY, authToken!);
      localStorage.setItem('markit_onboarding_done', '1');
      alertedNotifIds.clear();
      state.loginError = null;
      state.deviceLoginLock = null;
      state.schoolLockNotice = null;
      state.feeLockNotice = null;
      state.loginUserId = '';
      state.loginPassword = '';
      state.matchingSchoolsForLogin = [];
      state.selectedLoginSchoolId = '';
      state.showLoginPassword = false;
      state.showSplash = false;
      state.forgotModalOpen = false;
      state.forgotStatusText = null;
      state.adminTab = 'overview';
      state.teacherTab = 'today';
      state.studentTab = 'today';
      state.superAdminTab = 'schools';
      applyWorkspace(res.data);
      maybeOpenPostLoginOnboarding(res.data.user.id);
      maybeOpenAdminLaunchPopup(res.data.user.role, res.data.workspace?.platformLaunchDate);
      render();
      syncLaunchCountdownTicker();
      void bindActiveDeviceUser(res.data.user.id, res.data.user.role);
      if (res.data.user.role === 'admin' && !state.yearAnalytics) {
        void fetchYearAnalytics();
      }
      if (res.data.user.role === 'superadmin') {
        void reloadSuperAdminOverview();
      }
      connectWs();
      void pollDeviceNotifications();
    } else if (res.status === 202 || res.data?.requiresOtp) {
      state.adminOtpChallenge = {
        email: String(res.data.email || userId),
        schoolId: String(res.data.schoolId || ''),
        schoolName: String(res.data.schoolName || 'School Portal'),
        maskedEmail: String(res.data.maskedEmail || userId),
        deliveredLive: Boolean(res.data.deliveredLive),
      };
      state.loginError = null;
      state.matchingSchoolsForLogin = [];
      render();
      showToast(res.data.message || '6-digit verification OTP sent to your email.');
    } else if (res.status === 403 && res.data?.feeLocked && res.data?.feeNotice) {
      state.feeLockNotice = res.data.feeNotice as StudentFeeLockNotice;
      state.schoolLockNotice = null;
      state.loginError = null;
      render();
    } else if (res.status === 403 && res.data?.schoolLocked) {
      state.schoolLockNotice = {
        schoolName: res.data.schoolName || 'School Portal',
        message: res.data.notice || res.data.error || 'Portal is locked by Super Admin.',
        isAdmin: res.data.blockedRole === 'admin',
        isExpired: Boolean(res.data.schoolExpired),
        rechargePhone: res.data.rechargePhone || '+92 300 0000000',
        rechargeMessage: res.data.rechargeMessage,
      };
      state.feeLockNotice = null;
      state.loginError = null;
      render();
    } else if (res.status === 429 || res.data?.deviceLocked) {
      state.deviceLoginLock = {
        locked: true,
        lockedUntilMs: res.data?.lockedUntilMs,
        remainingMs: res.data?.remainingMs,
        message:
          res.data?.error ||
          'Too many failed login attempts. This device is locked for 24 hours.',
      };
      state.loginError = null;
      render();
    } else if (res.data?.requiresSchoolSelection) {
      state.matchingSchoolsForLogin = res.data.matchingSchools || [];
      state.selectedLoginSchoolId = state.matchingSchoolsForLogin[0]?.id || '';
      state.loginError = res.data.error || 'Please select your school campus';
      render();
    } else {
      const rawErr = String(res.data?.error || '').trim();
      state.loginError =
        !rawErr || /\bHTTP\s*\d+/i.test(rawErr) || /^Invalid credentials$/i.test(rawErr)
          ? 'Invalid ID or password.'
          : rawErr;
      render();
    }
  });

  document.getElementById('verify-admin-otp-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.adminOtpChallenge || state.busyAction === 'verify-otp') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const otp = String(fd.get('otpCode') || '').trim();
    const newPassword = String(fd.get('newPassword') || '').trim();
    const confirmPassword = String(fd.get('confirmPassword') || '').trim();
    if (newPassword !== confirmPassword) {
      state.loginError = 'New password and confirm password do not match.';
      render();
      return;
    }
    state.loginError = null;
    state.busyAction = 'verify-otp';
    render();
    const res = await api('/api/auth/verify-admin-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: state.adminOtpChallenge.email,
        schoolId: state.adminOtpChallenge.schoolId,
        otp,
        newPassword,
        confirmPassword,
        dateKey: state.selectedDate,
        deviceId: state.deviceId,
      }),
    });
    state.busyAction = null;
    if (res.ok && res.data?.token) {
      authToken = res.data.token;
      localStorage.setItem(STORAGE_TOKEN_KEY, authToken!);
      localStorage.setItem('markit_onboarding_done', '1');
      alertedNotifIds.clear();
      state.adminOtpChallenge = null;
      state.loginUserId = '';
      state.loginPassword = '';
      state.showLoginPassword = false;
      state.loginError = null;
      state.adminTab = 'overview';
      applyWorkspace(res.data);
      maybeOpenPostLoginOnboarding(res.data.user.id);
      maybeOpenAdminLaunchPopup(res.data.user.role, res.data.workspace?.platformLaunchDate);
      render();
      syncLaunchCountdownTicker();
      void bindActiveDeviceUser(res.data.user.id, res.data.user.role);
      if (res.data.user.role === 'admin' && !state.yearAnalytics) {
        void fetchYearAnalytics();
      }
      connectWs();
      void pollDeviceNotifications();
      showToast('Email verified & custom password saved! Welcome to your portal.');
    } else {
      state.loginError = res.data?.error || 'Invalid or expired OTP code';
      render();
    }
  });

  const setupFormEl = document.getElementById('first-login-setup-form');
  if (setupFormEl) {
    const newPwdEl = document.getElementById('setup-newPassword') as HTMLInputElement | null;
    const confirmPwdEl = document.getElementById('setup-confirmPassword') as HTMLInputElement | null;
    const hintEl = document.getElementById('setup-pwd-hint');
    const bar1 = setupFormEl.querySelector<HTMLElement>('[data-setup-bar="1"]');
    const bar2 = setupFormEl.querySelector<HTMLElement>('[data-setup-bar="2"]');
    const bar3 = setupFormEl.querySelector<HTMLElement>('[data-setup-bar="3"]');

    const eyeSvg = '<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
    const eyeOffSvg = '<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>';

    setupFormEl.querySelectorAll<HTMLButtonElement>('[data-toggle-setup-pwd]').forEach((btn) => {
      btn.onclick = () => {
        const target = btn.dataset.toggleSetupPwd === 'confirm' ? confirmPwdEl : newPwdEl;
        if (!target) return;
        const show = target.type === 'password';
        target.type = show ? 'text' : 'password';
        btn.innerHTML = show ? eyeOffSvg : eyeSvg;
        btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        target.focus({ preventScroll: true });
      };
    });

    const updateStrengthAndMatch = () => {
      const p1 = newPwdEl?.value || '';
      const p2 = confirmPwdEl?.value || '';
      let score = 0;
      if (p1.length >= 6) score += 1;
      if (p1.length >= 8 && (/[A-Za-z]/.test(p1) && /\d/.test(p1))) score += 1;
      if (p1.length >= 10 && /[^A-Za-z0-9]/.test(p1)) score += 1;
      const lvl = score === 3 ? 'strong' : score === 2 ? 'good' : p1.length > 0 ? 'weak' : '';
      if (bar1) bar1.dataset.level = score >= 1 ? lvl : (p1.length > 0 ? 'weak' : '');
      if (bar2) bar2.dataset.level = score >= 2 ? lvl : '';
      if (bar3) bar3.dataset.level = score >= 3 ? lvl : '';
      if (!hintEl) return;
      if (!p1 && !p2) {
        hintEl.textContent = 'Min 6 characters. Keep it private.';
        hintEl.className = 'text-[11px] font-medium text-slate-500 dark:text-slate-400 min-h-[16px]';
      } else if (p1.length > 0 && p1.length < 6) {
        hintEl.textContent = `${6 - p1.length} more character${6 - p1.length === 1 ? '' : 's'} needed.`;
        hintEl.className = 'text-[11px] font-semibold text-amber-600 dark:text-amber-400 min-h-[16px]';
      } else if (p2.length > 0 && p1 !== p2) {
        hintEl.textContent = 'Passwords do not match yet.';
        hintEl.className = 'text-[11px] font-semibold text-rose-600 dark:text-rose-400 min-h-[16px]';
      } else if (p2.length >= 6 && p1 === p2) {
        hintEl.textContent = score >= 3 ? 'Strong password — ready to go!' : 'Passwords match — ready to activate!';
        hintEl.className = 'text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 min-h-[16px]';
      } else {
        hintEl.textContent = score >= 3 ? 'Strong password! Now confirm it.' : score === 2 ? 'Good password! Now confirm it.' : 'Add numbers or symbols to make it stronger.';
        hintEl.className = 'text-[11px] font-medium text-slate-500 dark:text-slate-400 min-h-[16px]';
      }
    };
    newPwdEl?.addEventListener('input', updateStrengthAndMatch);
    confirmPwdEl?.addEventListener('input', updateStrengthAndMatch);
  }

  setupFormEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'student-first-login') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const nickname = String(fd.get('nickname') || '').trim();
    const newPassword = String(fd.get('newPassword') || '').trim();
    const confirmPassword = String(fd.get('confirmPassword') || '').trim();
    if (nickname.length < 2) {
      showToast('Please enter your display name (at least 2 characters)');
      return;
    }
    if (newPassword.length < 6) {
      showToast('Password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New password and confirm password do not match');
      return;
    }
    state.busyAction = 'student-first-login';
    render();
    const res = await api('/api/auth/first-login-setup', {
      method: 'POST',
      body: JSON.stringify({ nickname, name: nickname, newPassword, confirmPassword }),
    });
    state.busyAction = null;
    if (res.ok && res.data?.user && res.data?.workspace) {
      applyWorkspace({ user: res.data.user, workspace: res.data.workspace });
      render();
      showToast('Account verified! Name & private password saved.');
    } else {
      render();
      showToast(res.data?.error || 'Could not save setup');
    }
  });

  document.getElementById('admin-announcement-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'create-announcement') return;
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    const message = String(fd.get('message') || '').trim();
    const category = String(fd.get('category') || state.announcementDraftCategory || 'general') as AnnouncementCategory;
    const targetAudience = String(fd.get('targetAudience') || state.announcementDraftAudience || 'all') as AnnouncementAudience;
    const targetClassName = fd.get('targetClassName') ? String(fd.get('targetClassName')) : undefined;
    const targetSectionCode = fd.get('targetSectionCode') ? String(fd.get('targetSectionCode')) : undefined;
    const targetUserIds = fd.getAll('targetUserIds').map(String).filter(Boolean);
    const tourDestination = String(fd.get('tourDestination') || '').trim() || undefined;
    const tourDate = String(fd.get('tourDate') || '').trim() || undefined;
    const tourFee = fd.get('tourFee') ? Number(fd.get('tourFee')) : undefined;
    const tourFieldsText = String(fd.get('tourFieldsText') || '').trim();
    const tourFields = tourFieldsText
      ? tourFieldsText
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line, idx) => {
            const required = line.endsWith('*');
            const label = (required ? line.slice(0, -1) : line).trim();
            const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `field_${idx + 1}`;
            const type: 'text' | 'tel' | 'number' = /phone|mobile|contact|whatsapp/i.test(label) ? 'tel' : /age|roll|count|qty/i.test(label) ? 'number' : 'text';
            return { id: slug, label, type, required };
          })
      : undefined;
    const tourUseCustomAccount = form.querySelector<HTMLInputElement>('input[name="tourUseCustomAccount"]')?.checked ?? false;
    const tourBankName = String(fd.get('tourBankName') || '').trim() || undefined;
    const tourAccountTitle = String(fd.get('tourAccountTitle') || '').trim() || undefined;
    const tourAccountNumber = String(fd.get('tourAccountNumber') || '').trim() || undefined;
    const tourIban = String(fd.get('tourIban') || '').trim() || undefined;
    const showAsPopup = form.querySelector<HTMLInputElement>('input[name="showAsPopup"]')?.checked ?? true;
    const formDeadline = String(fd.get('formDeadline') || state.announcementDraftFormDeadline || '').trim() || undefined;
    const sanitizedFormFields: DataFormField[] = (state.announcementDraftFormFields || [])
      .map((f, idx) => {
        const label = String(f.label || '').trim();
        if (!label) return null;
        const rawId = String(f.id || '').trim() || label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
        const id = rawId || `field_${idx + 1}`;
        const options =
          f.type === 'select'
            ? (f.options || []).map((o) => String(o).trim()).filter(Boolean)
            : undefined;
        return {
          id,
          label,
          type: f.type,
          required: Boolean(f.required),
          ...(options && options.length > 0 ? { options } : {}),
        } as DataFormField;
      })
      .filter((x): x is DataFormField => Boolean(x));
    if (category === 'form' && sanitizedFormFields.length === 0) {
      showToast('Please add at least one field to the form');
      return;
    }
    if ((targetAudience === 'specific_students' || targetAudience === 'specific_teachers') && targetUserIds.length === 0) {
      showToast('Please select at least one recipient first');
      return;
    }
    state.busyAction = 'create-announcement';
    render();
    const res = await api('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify({
        title,
        message,
        category,
        imageUrl: state.announcementDraftImageUrl || undefined,
        targetAudience,
        targetClassName: targetAudience === 'class' ? targetClassName : undefined,
        targetSectionCode: targetAudience === 'class' ? targetSectionCode : undefined,
        targetUserIds: targetUserIds.length > 0 ? targetUserIds : undefined,
        tourDestination: category === 'tour' ? tourDestination : undefined,
        tourDate: category === 'tour' ? tourDate : undefined,
        tourFee: category === 'tour' ? tourFee : undefined,
        tourFields: category === 'tour' ? tourFields : undefined,
        tourUseCustomAccount: category === 'tour' ? tourUseCustomAccount : undefined,
        tourBankName: category === 'tour' && tourUseCustomAccount ? tourBankName : undefined,
        tourAccountTitle: category === 'tour' && tourUseCustomAccount ? tourAccountTitle : undefined,
        tourAccountNumber: category === 'tour' && tourUseCustomAccount ? tourAccountNumber : undefined,
        tourIban: category === 'tour' && tourUseCustomAccount ? tourIban : undefined,
        formFields: category === 'form' ? sanitizedFormFields : undefined,
        formDeadline: category === 'form' ? formDeadline : undefined,
        showAsPopup,
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      state.announcementDraftImageUrl = '';
      state.announcementDraftCategory = 'general';
      state.announcementDraftAudience = 'all';
      state.announcementDraftTargetUserIds = [];
      state.announcementDraftTourDate = '';
      state.announcementDraftTourDest = '';
      state.announcementDraftTourFee = '';
      state.announcementDraftTourUseCustomAcc = false;
      state.announcementDraftTourBankName = '';
      state.announcementDraftTourAccTitle = '';
      state.announcementDraftTourAccNumber = '';
      state.announcementDraftTourIban = '';
      state.announcementDraftTourFields = [];
      state.announcementDraftFormFields = [
        { id: 'passport_photo', label: 'Passport Size Photo', type: 'photo', required: true },
        { id: 'cnic_front', label: 'CNIC / B-Form Front Photo', type: 'photo', required: true },
        { id: 'cnic_number', label: 'CNIC / B-Form Number', type: 'text', required: true },
      ];
      state.announcementDraftFormDeadline = '';
      await reloadWorkspace();
      showToast(category === 'form' ? 'Form published & sent to recipients!' : 'Notice sent & push alerts delivered!');
    } else {
      render();
      showToast(res.data?.error || 'Could not publish notice');
    }
  });

  const tourCustomAccToggle = document.querySelector<HTMLInputElement>('input[data-action="tour-custom-acc-toggle"]');
  if (tourCustomAccToggle) {
    tourCustomAccToggle.onchange = () => {
      const form = tourCustomAccToggle.closest('form');
      if (form) {
        const fd = new FormData(form);
        state.announcementDraftTourDest = String(fd.get('tourDestination') || '');
        state.announcementDraftTourDate = String(fd.get('tourDate') || '');
        state.announcementDraftTourFee = String(fd.get('tourFee') || '');
        const rawFields = String(fd.get('tourFieldsText') || '').trim();
        state.announcementDraftTourFields = rawFields
          ? rawFields
              .split(/\r?\n/)
              .map((line) => line.trim())
              .filter(Boolean)
              .map((line, idx) => {
                const required = line.endsWith('*');
                const label = (required ? line.slice(0, -1) : line).trim();
                const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `field_${idx + 1}`;
                const type: 'text' | 'tel' | 'number' = /phone|mobile|contact|whatsapp/i.test(label) ? 'tel' : /age|roll|count|qty/i.test(label) ? 'number' : 'text';
                return { id: slug, label, type, required };
              })
          : [];
      }
      state.announcementDraftTourUseCustomAcc = tourCustomAccToggle.checked;
      render();
    };
  }

  const annImageInput = document.getElementById('announcement-image-input') as HTMLInputElement | null;
  if (annImageInput) {
    annImageInput.onchange = async () => {
      const file = annImageInput.files?.[0];
      if (!file) return;
      try {
        state.announcementDraftImageUrl = await resizeImageToDataUrl(file, 560);
        render();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to load image');
      } finally {
        annImageInput.value = '';
      }
    };
  }

  document.getElementById('login-forgot-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    const userId = String(fd.get('userId') || '').trim();
    const reason = String(fd.get('reason') || '').trim();
    if (!userId) return;
    state.busyAction = 'forgot-login';
    render();
    const res = await api('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ userId, source: 'login_side', reason }),
    });
    state.busyAction = null;
    if (res.ok) {
      state.forgotStatusText = `Request sent to Principal (from Login Screen) for ${userId}. Status: Pending Approval.`;
      render();
    } else {
      state.forgotStatusText = res.data?.error || 'Could not send reset request';
      render();
    }
  });

  document.getElementById('provision-user-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    const role = String(fd.get('role') || 'student');
    const className = state.gradeFilter === 'Teachers' ? 'Nursery' : state.gradeFilter;
    state.busyAction = 'provision-user';
    render();
    const res = await api('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        id: String(fd.get('id') || '').trim(),
        role,
        name: String(fd.get('name') || '').trim(),
        className,
        password: String(fd.get('password') || '').trim() || undefined,
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      state.adminNewUserNumber = '';
      state.issuedCred = {
        id: res.data.user.id,
        name: res.data.user.name,
        className: res.data.user.className,
        password: res.data.issuedPassword,
      };
      await reloadWorkspace();
      showToast(`Active login saved: ${res.data.user.id} (${res.data.issuedPassword})`);
    } else {
      render();
      showToast(res.data?.error || 'Could not create user');
    }
  });

  document.getElementById('bulk-provision-users-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'bulk-provision') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const role = String(fd.get('role') || 'student') === 'teacher' ? 'teacher' : 'student';
    const className =
      role === 'teacher'
        ? 'Faculty'
        : String(fd.get('className') || (state.gradeFilter === 'Teachers' ? 'Nursery' : state.gradeFilter));
    const count = Number(fd.get('count') || 0);
    const password = String(fd.get('password') || '').trim();

    const isAllClasses = role === 'student' && className === 'ALL';
    if (!Number.isFinite(count) || count < 1 || count > (isAllClasses ? 99 : 500)) {
      showToast(isAllClasses ? 'For All Classes mode, enter 1 to 99 students per class' : 'Enter how many IDs to generate (1 to 500)');
      return;
    }
    if (password.length < 4) {
      showToast('Default password must be at least 4 characters');
      return;
    }

    state.busyAction = 'bulk-provision';
    render();
    const res = await api('/api/admin/users/bulk', {
      method: 'POST',
      body: JSON.stringify({ role, className, count, password }),
    });
    state.busyAction = null;
    if (res.ok && res.data) {
      state.gradeFilter = role === 'teacher' ? 'Teachers' : className === 'ALL' ? 'PG' : className;
      await reloadWorkspace();
      const firstId = res.data.users?.[0]?.id || '';
      const lastId = res.data.users?.[res.data.users.length - 1]?.id || '';
      showToast(
        className === 'ALL'
          ? `Created ${res.data.createdCount} student IDs across all 15 classes (100-block IDs) · Password "${res.data.issuedPassword}"`
          : `Auto-created ${res.data.createdCount} ${role} IDs (${firstId}–${lastId}) with password "${res.data.issuedPassword}"`
      );
    } else {
      render();
      showToast(res.data?.error || 'Could not generate bulk IDs');
    }
  });

  document.getElementById('bulk-password-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'bulk-pwd') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const scope = String(fd.get('scope') || 'all') as PortalState['bulkPasswordScope'];
    const className = fd.get('className') ? String(fd.get('className')) : undefined;
    const password = String(fd.get('password') || '').trim();
    if (password.length < 4) {
      showToast('Password must be at least 4 characters');
      return;
    }
    state.busyAction = 'bulk-pwd';
    render();
    const res = await api('/api/admin/passwords/bulk', {
      method: 'POST',
      body: JSON.stringify({ scope, className, password }),
    });
    state.busyAction = null;
    if (res.ok && res.data) {
      await reloadWorkspace();
      showToast(
        `Updated ${res.data.updatedCount ?? 0} password(s) for ${res.data.targetLabel || scope} → ${res.data.password}`
      );
    } else {
      render();
      showToast(res.data?.error || 'Could not update passwords');
    }
  });

  document.getElementById('single-user-password-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'single-pwd') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const userId = String(fd.get('userId') || '').trim();
    const password = String(fd.get('password') || '').trim();
    if (!userId || password.length < 4) {
      showToast('Password must be at least 4 characters');
      return;
    }
    state.busyAction = 'single-pwd';
    render();
    const res = await api(`/api/admin/users/${encodeURIComponent(userId)}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
    state.busyAction = null;
    if (res.ok && res.data) {
      state.passwordModalUser = null;
      state.issuedCred = {
        id: res.data.user.id,
        name: res.data.user.name,
        className: res.data.user.className,
        password: res.data.issuedPassword,
      };
      await reloadWorkspace();
      showToast(`Password saved for ${res.data.user.id}: ${res.data.issuedPassword}`);
    } else {
      render();
      showToast(res.data?.error || 'Could not save password');
    }
  });

  document.getElementById('create-subject-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    state.busyAction = 'create-subject';
    render();
    const res = await api('/api/admin/subjects', {
      method: 'POST',
      body: JSON.stringify({
        className: String(fd.get('className') || 'Nursery'),
        subjectName: String(fd.get('subjectName') || '').trim(),
        teacherId: String(fd.get('teacherId') || ''),
        schedule: String(fd.get('schedule') || '').trim() || undefined,
        room: String(fd.get('room') || '').trim() || undefined,
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      await reloadWorkspace();
      showToast(`Subject added (${res.data.enrolledCount} students enrolled automatically)`);
    } else {
      render();
      showToast(res.data?.error || 'Could not add subject');
    }
  });

  document.getElementById('leave-policy-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    const limit = Number(fd.get('annualLeaveLimit') || DEFAULT_ANNUAL_LEAVE_LIMIT);
    const res = await api('/api/admin/leave-policy', {
      method: 'POST',
      body: JSON.stringify({ annualLeaveLimit: limit }),
    });
    if (res.ok) {
      await reloadWorkspace();
      showToast(`Annual leave limit saved: ${res.data.annualLeaveLimit} days/year`);
    } else {
      showToast(res.data?.error || 'Invalid leave limit');
    }
  });

  document.getElementById('teacher-leave-policy-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    const limit = Number(fd.get('teacherAnnualLeaveLimit') || DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT);
    const res = await api('/api/admin/teacher-leave-policy', {
      method: 'POST',
      body: JSON.stringify({ teacherAnnualLeaveLimit: limit }),
    });
    if (res.ok) {
      await reloadWorkspace();
      showToast(`Teacher annual leave limit saved: ${res.data.teacherAnnualLeaveLimit} days/year`);
    } else {
      showToast(res.data?.error || 'Invalid teacher leave limit');
    }
  });

  document.getElementById('student-leave-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    const type = String(fd.get('type') || 'Sick') as 'Sick' | 'Family' | 'Other';
    const fromDate = String(fd.get('fromDate') || state.selectedDate);
    const toDate = String(fd.get('toDate') || state.selectedDate);
    const reason = String(fd.get('reason') || '');
    state.busyAction = 'submit-leave';
    render();

    const out = await callOrQueueMutation(
      'Leave request',
      '/api/student/leaves',
      { type, fromDate, toDate, reason },
      () => {
        state.leaveRequests = [
          {
            id: `LR-LOCAL-${Date.now()}`,
            studentId: state.currentUser.id,
            studentName: state.currentUser.name,
            gradeSection: state.currentUser.className || 'Class',
            type,
            fromDate,
            toDate,
            days: 1,
            reason,
            status: 'Pending',
            submittedAt: 'Saved Offline',
          },
          ...state.leaveRequests,
        ];
      }
    );
    state.busyAction = null;
    if (!out.queued && out.ok) {
      await reloadWorkspace();
      showToast('Leave request sent to Class Teacher & Principal');
    } else if (!out.ok) {
      render();
      showToast(out.data?.error || 'Could not submit leave');
    } else {
      render();
    }
  });

  const profileFormEl = document.getElementById('update-profile-form') as HTMLFormElement | null;
  if (profileFormEl) {
    let profileSaveTimer: number | null = null;
    let profileSaveSeq = 0;

    const applyLocalProfileFields = (
      nextName: string,
      nextNickname: string,
      nextBio: string,
      nextSubjectDetails: string | undefined,
      nextLoginId?: string
    ) => {
      const cleanName = nextName.trim();
      const prevName = String(state.currentUser.name || '').trim();
      let resolvedNick = nextNickname.trim();
      if (cleanName && prevName && cleanName.toLowerCase() !== prevName.toLowerCase() && resolvedNick.toLowerCase() === prevName.toLowerCase()) {
        resolvedNick = '';
      }
      const nextInitials = cleanName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('') || state.currentUser.initials;

      state.currentUser = {
        ...state.currentUser,
        ...(nextLoginId && state.currentUser.role === 'admin' ? { id: nextLoginId } : {}),
        name: cleanName || state.currentUser.name,
        initials: nextInitials,
        nickname: resolvedNick || undefined,
        bio: nextBio.trim() || undefined,
        ...(nextSubjectDetails !== undefined ? { subjectDetails: nextSubjectDetails.trim() || undefined } : {}),
      };
      state.directory = (state.directory || []).map((u) =>
        u.id.toLowerCase() === state.currentUser.id.toLowerCase()
          ? {
              ...u,
              name: state.currentUser.name,
              nickname: state.currentUser.nickname,
              bio: state.currentUser.bio,
              subjectDetails: state.currentUser.subjectDetails,
            }
          : u
      );
      document.querySelectorAll<HTMLElement>('[data-live-profile-name]').forEach((el) => {
        el.textContent = state.currentUser.name || state.currentUser.nickname || state.currentUser.id;
      });
      document.querySelectorAll<HTMLElement>('[data-live-profile-initials]').forEach((el) => {
        el.textContent = state.currentUser.initials || '';
      });
    };

    const runProfileAutoSave = async () => {
      const statusEl = profileFormEl.querySelector<HTMLElement>('[data-profile-autosave-status]');
      const fd = new FormData(profileFormEl);
      const name = String(fd.get('name') || '').trim();
      if (name.length < 2) {
        if (statusEl) statusEl.textContent = 'Enter full name (min 2 letters)';
        return;
      }
      const nickname = String(fd.get('nickname') || '').trim();
      const bio = String(fd.get('bio') || '').trim();
      const subjectField = fd.get('subjectDetails');
      const subjectDetails = subjectField !== null ? String(subjectField).trim() : undefined;

      applyLocalProfileFields(name, nickname, bio, subjectDetails);
      const seq = ++profileSaveSeq;
      if (statusEl) statusEl.textContent = 'Saving...';

      const res = await api('/api/auth/update-profile', {
        method: 'POST',
        body: JSON.stringify({
          name,
          nickname,
          bio,
          ...(subjectDetails !== undefined ? { subjectDetails } : {}),
        }),
      });
      if (seq !== profileSaveSeq) return;
      if (res.ok && res.data?.user) {
        state.currentUser = res.data.user as UserProfile;
        localStorage.setItem(STORAGE_ACTIVE_USER_KEY, state.currentUser.id);
        document.querySelectorAll<HTMLElement>('[data-live-profile-name]').forEach((el) => {
          el.textContent = state.currentUser.name || state.currentUser.nickname || state.currentUser.id;
        });
        document.querySelectorAll<HTMLElement>('[data-live-profile-initials]').forEach((el) => {
          el.textContent = state.currentUser.initials || '';
        });
        if (statusEl) statusEl.textContent = 'Saved automatically ✓';
      } else if (statusEl) {
        statusEl.textContent = state.isOnline ? 'Will retry automatically' : 'Saved locally (offline)';
      }
    };

    profileFormEl.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[name="name"],input[name="nickname"],input[name="subjectDetails"],textarea[name="bio"]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const statusEl = profileFormEl.querySelector<HTMLElement>('[data-profile-autosave-status]');
        if (statusEl) statusEl.textContent = 'Saving...';
        if (profileSaveTimer) window.clearTimeout(profileSaveTimer);
        profileSaveTimer = window.setTimeout(() => {
          void runProfileAutoSave();
        }, 550);
      });
    });

    profileFormEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (profileSaveTimer) {
        window.clearTimeout(profileSaveTimer);
        profileSaveTimer = null;
      }
      const fd = new FormData(profileFormEl);
      const loginIdField = fd.get('loginId');
      const loginId = loginIdField !== null ? String(loginIdField).trim() : '';
      const name = String(fd.get('name') || '').trim();
      const nickname = String(fd.get('nickname') || '').trim();
      const bio = String(fd.get('bio') || '').trim();
      const subjectDetailsField = fd.get('subjectDetails');
      const subjectDetails =
        subjectDetailsField !== null ? String(subjectDetailsField).trim() : undefined;
      const newPassword = String(fd.get('newPassword') || '').trim();
      state.busyAction = 'update-profile';
      render();
      const payloadBody: Record<string, unknown> = {
        ...(loginId ? { loginId } : {}),
        name,
        nickname,
        bio,
        ...(subjectDetails !== undefined ? { subjectDetails } : {}),
        ...(newPassword ? { newPassword } : {}),
      };
      const out = await callOrQueueMutation('Profile update', '/api/auth/update-profile', payloadBody, () => {
        applyLocalProfileFields(name || state.currentUser.name, nickname, bio, subjectDetails, loginId);
      });
      state.busyAction = null;
      if (!out.queued && out.ok) {
        if (out.data?.user) {
          state.currentUser = out.data.user as UserProfile;
          localStorage.setItem(STORAGE_ACTIVE_USER_KEY, state.currentUser.id);
        }
        await reloadWorkspace();
        showToast(
          newPassword
            ? 'Profile, ID & new password saved!'
            : loginId && state.currentUser.role === 'admin'
            ? `Profile & Principal ID (${state.currentUser.id}) updated!`
            : 'Profile updated & synced to Admin!'
        );
      } else if (!out.ok) {
        render();
        showToast(out.data?.error || 'Could not update profile');
      } else {
        render();
      }
    });
  }

  document.querySelectorAll<HTMLElement>('[data-nav-tab]').forEach((el) => {
    el.onclick = () => {
      const tab = el.dataset.navTab!;
      if (state.currentUser.role === 'superadmin') {
        state.superAdminTab = tab as SuperAdminTab;
      } else if (state.currentUser.role === 'admin' || isCoordinationStaffRole(state.currentUser.role)) {
        state.adminTab = tab as AdminTab;
      } else if (state.currentUser.role === 'teacher') {
        state.teacherTab = tab as TeacherTab;
      } else {
        state.studentTab = tab as StudentTab;
      }
      state.activeClassId = null;
      state.mobileDrawerOpen = false;
      if (tab === 'courses') {
        state.courseClassFilter = 'All';
        state.courseTeacherFilter = 'All';
      }
      render();
      if (state.currentUser.role === 'admin' && state.adminTab === 'analytics' && !state.yearAnalytics) {
        void fetchYearAnalytics();
      }
      if (state.currentUser.isMultiCampusHead && state.adminTab === 'campuses') {
        void loadHeadBranches();
      }
      if (
        state.currentUser.role === 'superadmin' &&
        state.superAdminTab === 'customers' &&
        (state.superAdminOverview?.unseenCustomerCount || 0) > 0
      ) {
        void api('/api/superadmin/customer-requests/seen', { method: 'POST' }).then((res) => {
          if (res.ok && res.data?.overview) {
            state.superAdminOverview = res.data.overview;
            render();
          }
        });
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-demo-gate-tab]').forEach((btn) => {
    btn.onclick = () => {
      const tab = btn.getAttribute('data-demo-gate-tab') === 'login' ? 'login' : 'request';
      state.demoGateTab = tab;
      state.demoStatusBanner = null;
      render();
    };
  });

  document.getElementById('superadmin-lockout-config-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const enabled = form.querySelector<HTMLInputElement>('input[name="enabled"]')?.checked ?? true;
    const maxAttempts = Number(fd.get('maxAttempts') || 5);
    const lockHours = Number(fd.get('lockHours') || 24);
    const res = await api('/api/superadmin/security', {
      method: 'POST',
      body: JSON.stringify({ loginLockoutConfig: { enabled, maxAttempts, lockHours } }),
    });
    if (res.ok && res.data?.overview) {
      state.superAdminOverview = res.data.overview;
      showToast(`Login lockout updated: ${maxAttempts} attempts → ${lockHours}h lock.`);
    } else {
      showToast(res.data?.error || 'Could not update lockout rule.');
    }
    render();
  });

  document.querySelectorAll<HTMLElement>('[data-unlock-device]').forEach((btn) => {
    btn.onclick = async () => {
      const unlockDeviceKey = btn.dataset.unlockDevice;
      if (!unlockDeviceKey) return;
      const res = await api('/api/superadmin/security', {
        method: 'POST',
        body: JSON.stringify({ unlockDeviceKey }),
      });
      if (res.ok && res.data?.overview) {
        state.superAdminOverview = res.data.overview;
        showToast('Device unlocked!');
      } else {
        showToast(res.data?.error || 'Could not unlock device.');
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="unlock-all-devices"]').forEach((btn) => {
    btn.onclick = async () => {
      const res = await api('/api/superadmin/security', {
        method: 'POST',
        body: JSON.stringify({ unlockAllDevices: true }),
      });
      if (res.ok && res.data?.overview) {
        state.superAdminOverview = res.data.overview;
        showToast('All locked devices cleared!');
      } else {
        showToast(res.data?.error || 'Could not clear locked devices.');
      }
      render();
    };
  });

  document.getElementById('demo-email-gate-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'demo-access') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const email = String(fd.get('email') || '').trim();
    const schoolName = String(fd.get('schoolName') || '').trim();
    const requesterName = String(fd.get('requesterName') || '').trim();
    const password = String(fd.get('password') || '').trim();
    if (!email) return;
    state.demoAccessEmail = email;
    state.demoOtpChannel = 'email';
    state.demoAccessSchoolName = schoolName;
    state.demoAccessRequesterName = requesterName;
    state.demoAccessPassword = password;
    if (state.adsterraConfig?.activeGate && (!state.demoAdVerified || !state.demoAdToken)) {
      void beginDemoAdWatchFlow('request');
      return;
    }
    await submitDemoAccessRequest();
  });

  document.querySelectorAll<HTMLElement>('[data-action="start-demo-ad-watch"]').forEach((btn) => {
    btn.onclick = () => {
      syncDemoGateFormDraft();
      void beginDemoAdWatchFlow('request');
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="demo-ad-retry-blocker"]').forEach((btn) => {
    btn.onclick = () => {
      syncDemoGateFormDraft();
      if (state.demoAdPurpose === 'ai') {
        if (pendingDemoAiAction) {
          maybeGateDemoAiAction(pendingDemoAiAction);
        }
        return;
      }
      void beginDemoAdWatchFlow(state.demoAdPurpose || 'request');
    };
  });

  ensureDemoAdDelegatedListeners();

  document.querySelectorAll<HTMLElement>('[data-action="close-demo-ad-modal"]').forEach((btn) => {
    btn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const now = Date.now();
      if (now - lastDemoAdActionTs < 280) return;
      lastDemoAdActionTs = now;
      handleCloseDemoAdModal();
    };
  });

  document.querySelectorAll<HTMLButtonElement>('[data-action="complete-demo-ad-watch"]').forEach((btn) => {
    btn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (btn.disabled) return;
      const now = Date.now();
      if (now - lastDemoAdActionTs < 280) return;
      lastDemoAdActionTs = now;
      void handleCompleteDemoAdWatch();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="request-another-demo"]').forEach((btn) => {
    btn.onclick = () => {
      void beginDemoAdWatchFlow('another');
    };
  });

  document.querySelectorAll<HTMLElement>('[data-adblock-tab]').forEach((tabBtn) => {
    tabBtn.onclick = () => {
      const target = tabBtn.getAttribute('data-adblock-tab');
      const root = tabBtn.closest('[data-adblock-guide-root]');
      if (!target || !root) return;
      root.querySelectorAll<HTMLElement>('[data-adblock-tab]').forEach((b) => {
        const isActive = b.getAttribute('data-adblock-tab') === target;
        b.className = isActive
          ? 'h-8 px-3 rounded-lg bg-white text-slate-950 font-extrabold text-[11px] cursor-pointer transition-colors'
          : 'h-8 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 font-semibold text-[11px] cursor-pointer transition-colors';
      });
      root.querySelectorAll<HTMLElement>('[data-adblock-panel]').forEach((panel) => {
        panel.classList.toggle('hidden', panel.getAttribute('data-adblock-panel') !== target);
      });
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="close-demo-submitted-popup"]').forEach((btn) => {
    btn.onclick = () => {
      state.demoSubmittedPopupOpen = false;
      if (btn.getAttribute('data-switch-tab') === 'login') {
        state.demoGateTab = 'login';
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="toggle-demo-ad-mute"]').forEach((btn) => {
    btn.onclick = () => {
      const vid = document.getElementById('markit-sponsor-video') as HTMLVideoElement | null;
      if (!vid) return;
      vid.muted = !vid.muted;
      if (!vid.muted) {
        void vid.play().catch(() => {});
      }
      btn.textContent = vid.muted ? '🔇 Unmute' : '🔊 Mute';
    };
  });

  if (state.demoAdModalOpen && !state.demoAdBlockerDetected && !state.demoAdUnavailable) {
    if (state.adsterraConfig?.scriptUrl) {
      mountAdsterraBannerInSlot();
    }
    mountAdsterraNativeInSlot();
    mountAdsterraExtraSlots();
  }

  document.querySelectorAll<HTMLElement>('[data-action="recheck-demo-adblock"]').forEach((btn) => {
    btn.onclick = () => {
      void runDemoAdBlockGuard(true);
    };
  });

  if (state.isDemoMode && !state.demoAdBlockGuardActive) {
    mountDemoInlineBanner();
    mountDemoWorkspaceAds();
  }

  mountSaasLandingMixedAds();

  syncDemoSocialBar();

  syncNativeAndroidAdMobState();

  document.getElementById('demo-approved-login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'demo-login') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const email = String(fd.get('email') || '').trim();
    const password = String(fd.get('password') || '').trim();
    const otp = String(fd.get('otp') || '').trim();
    if (!email || !password) {
      showToast('Enter your approved demo email and password.');
      return;
    }
    state.demoAccessEmail = email;
    state.demoStatusBanner = null;
    state.busyAction = 'demo-login';
    render();
    const res = await api('/api/public/demo-login', {
      method: 'POST',
      body: JSON.stringify({ email, password, otp: otp || undefined }),
    });
    state.busyAction = null;
    if (res.ok && res.data?.requiresAd) {
      state.demoLoginOtpRequired = false;
      state.demoLoginExpired = false;
      state.demoStatusBanner = null;
      showToast('✓ OTP verified! Watch the quick sponsor ad to enter the demo.');
      void beginDemoAdWatchFlow('login');
      return;
    }
    if (res.ok && res.data?.unlocked) {
      state.demoAccessUnlocked = true;
      state.demoLoginOtpRequired = false;
      state.demoLoginExpired = false;
      state.demoStatusBanner = null;
      showToast('Demo OTP verified & workspace unlocked! Choose a role.');
    } else {
      state.demoLoginOtpRequired = Boolean(res.data?.requiresOtp);
      state.demoLoginExpired = Boolean(res.data?.expired);
      const errMsg = String(res.data?.message || res.data?.error || 'Could not verify demo login.');
      state.demoStatusBanner = errMsg;
      showToast(errMsg);
    }
    render();
  });

  document.querySelectorAll<HTMLElement>('[data-action="demo-resend-otp"]').forEach((btn) => {
    btn.onclick = async () => {
      const formEmail =
        document.querySelector<HTMLInputElement>('#demo-approved-login-form input[name="email"]')?.value?.trim() ||
        state.demoAccessEmail;
      if (!formEmail) {
        showToast('Enter your approved demo email first.');
        return;
      }
      state.demoOtpChannel = 'email';
      const res = await api('/api/public/demo-resend-otp', {
        method: 'POST',
        body: JSON.stringify({
          email: formEmail,
          otpChannel: 'email',
        }),
      });
      if (res.ok) {
        state.demoStatusBanner = res.data?.deliveredLive
          ? 'Fresh 6-digit OTP sent to your Email via Brevo!'
          : `Fresh 6-digit OTP generated (${res.data?.deliveryNote || 'Super Admin Outbox'}).`;
        showToast(state.demoStatusBanner);
      } else {
        showToast(res.data?.error || 'Could not resend demo OTP.');
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="request-demo-extension"]').forEach((btn) => {
    btn.onclick = async () => {
      const formEmail =
        document.querySelector<HTMLInputElement>('#demo-approved-login-form input[name="email"]')?.value?.trim() ||
        state.demoAccessEmail;
      const daysEl = document.getElementById('demo-extend-days-req') as HTMLInputElement | null;
      const requestedDays = Math.max(1, Math.min(30, Number(daysEl?.value || 3)));
      if (!formEmail) {
        showToast('Enter your demo email to request an extension.');
        return;
      }
      const res = await api('/api/public/demo-extension', {
        method: 'POST',
        body: JSON.stringify({ email: formEmail, requestedDays }),
      });
      if (res.ok) {
        state.demoStatusBanner = `Extension request (+${requestedDays} day(s)) sent to Super Admin!`;
        showToast(state.demoStatusBanner);
      } else {
        showToast(res.data?.error || 'Could not send extension request.');
      }
      render();
    };
  });

  const existingReceiptFileInput = document.querySelector<HTMLInputElement>('[data-existing-receipt-file]');
  if (existingReceiptFileInput) {
    existingReceiptFileInput.onchange = async () => {
      const file = existingReceiptFileInput.files?.[0];
      if (!file) return;
      try {
        const out = await compressPhotoSilently(file, 100 * 1024 * 1024, 180_000);
        state.subReceiptImageUrl = out.dataUrl;
        showToast('Receipt picture ready — click Send Receipt to upload!');
      } catch (err) {
        existingReceiptFileInput.value = '';
        showToast(err instanceof Error ? err.message : 'Could not load receipt picture.');
      }
    };
  }

  document.getElementById('existing-receipt-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'upload-existing-receipt') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const bankUsed = String(fd.get('bankUsed') || state.subBankUsed || PAKISTANI_BANKS_CATALOG[0]?.label || '').trim();
    const paymentReference = String(fd.get('paymentReference') || state.subPaymentReference || '').trim();
    const targetReq = state.subExistingRequest;
    const email = (targetReq?.email || state.subEmail || '').trim();
    if (!email || !state.subReceiptImageUrl) {
      showToast('Please select a solid payment receipt screenshot first.');
      return;
    }
    state.subBankUsed = bankUsed;
    state.subPaymentReference = paymentReference;
    state.busyAction = 'upload-existing-receipt';
    render();
    const res = await api('/api/public/customer-requests/receipt', {
      method: 'POST',
      body: JSON.stringify({
        requestId: targetReq?.id,
        email,
        receiptImageUrl: state.subReceiptImageUrl,
        bankUsed,
        paymentReference,
      }),
    });
    state.busyAction = null;
    if (res.ok && res.data?.request) {
      state.subExistingRequest = res.data.request;
      saveLastCustomerRequest(res.data.request);
      state.subReceiptImageUrl = '';
      showToast('Payment receipt uploaded & attached to your request!');
    } else {
      showToast(res.data?.error || 'Could not upload receipt picture.');
    }
    render();
  });

  const syncSubscribeFormToState = () => {
    const form = document.getElementById('subscribe-checkout-form') as HTMLFormElement | null;
    if (!form) return;
    const val = (name: string) => (form.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null)?.value;
    if (typeof val('schoolName') === 'string') state.subSchoolName = val('schoolName')!;
    if (typeof val('principalName') === 'string') state.subPrincipalName = val('principalName')!;
    if (typeof val('email') === 'string') state.subEmail = val('email')!;
    if (typeof val('phone') === 'string') state.subPhone = val('phone')!;
    if (typeof val('location') === 'string') state.subLocation = val('location')!;
    if (typeof val('studentCount') === 'string') state.subStudentCount = val('studentCount')!;
    if (typeof val('teacherCount') === 'string') state.subTeacherCount = val('teacherCount')!;
    if (typeof val('notes') === 'string') state.subNotes = val('notes')!;
    if (typeof val('paymentReference') === 'string') state.subPaymentReference = val('paymentReference')!;
    if (typeof val('customBankName') === 'string') state.subCustomBankName = val('customBankName')!;
    if (typeof val('voucherCode') === 'string') state.subVoucherCode = val('voucherCode')!.trim().toUpperCase();
    const payConfirmEl = form.querySelector<HTMLInputElement>('input[data-action="sub-pay-confirmed"]');
    if (payConfirmEl) state.subPaymentConfirmed = payConfirmEl.checked;
  };

  const getCurrentSubQuote = () => {
    const studentsNum = Math.max(0, Math.round(Number(state.subStudentCount) || 0));
    const teachersNum = Math.max(0, Math.round(Number(state.subTeacherCount) || 0));
    const sa = state.superAdminOverview?.superAdminAccount;
    const formula = {
      ...DEFAULT_SAAS_PRICING_FORMULA,
      ...(state.publicPricing?.pricingFormula || {}),
      ...(sa?.pricingFormula || {}),
    };
    const discountPct =
      state.subPlanType === 'yearly' && state.subAppliedVoucher
        ? state.subAppliedVoucher.discountPercent
        : 0;
    return {
      studentsNum,
      teachersNum,
      quote: calculateSaasSubscriptionQuote(
        state.subPlanType || 'monthly',
        studentsNum,
        formula,
        Boolean(state.subIncludeHxAI),
        teachersNum,
        discountPct,
        mapSelectedModulesToKeys(state.subSelectedModules)
      ),
    };
  };

  const subReceiptFileInput = document.querySelector<HTMLInputElement>('[data-sub-receipt-file]');
  if (subReceiptFileInput) {
    subReceiptFileInput.onchange = async () => {
      const file = subReceiptFileInput.files?.[0];
      if (!file) return;
      try {
        syncSubscribeFormToState();
        const out = await compressPhotoSilently(file, 100 * 1024 * 1024, 180_000);
        const { quote } = getCurrentSubQuote();
        const existingTid = (state.subPaymentReference || '').trim();
        const scannedTid = existingTid || `TID-${Math.floor(10000000 + Math.random() * 90000000)}`;
        if (!existingTid) {
          state.subPaymentReference = scannedTid;
        }
        state.subReceiptImageUrl = out.dataUrl;
        state.subScannedReceipt = {
          scannedTid,
          detectedBank: (state.subCustomBankName || '').trim() || state.subBankUsed,
          matchedAmount: quote.price,
          scannedAt: new Date().toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit', hour12: true }),
        };
        render();
        showToast('Receipt compressed & scanned into computerized record!');
      } catch (err) {
        subReceiptFileInput.value = '';
        showToast(err instanceof Error ? err.message : 'Could not read receipt screenshot.');
      }
    };
  }

  document.querySelectorAll<HTMLSelectElement>('[data-action="sub-bank-select"]').forEach((sel) => {
    sel.onchange = () => {
      syncSubscribeFormToState();
      state.subBankUsed = sel.value;
      if (!sel.value.includes('Other') && !sel.value.includes('SadaPay')) {
        state.subCustomBankName = '';
      }
      render();
    };
  });

  document.querySelectorAll<HTMLInputElement>('[data-action="sub-custom-bank-name"]').forEach((inp) => {
    inp.oninput = () => {
      state.subCustomBankName = inp.value;
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="pick-bank-suggestion"]').forEach((btn) => {
    btn.onclick = () => {
      syncSubscribeFormToState();
      const bankName = btn.getAttribute('data-bank-name') || '';
      state.subCustomBankName = bankName;
      render();
    };
  });

  document.querySelectorAll<HTMLInputElement>('[data-sub-hxai-toggle]').forEach((chk) => {
    chk.onchange = () => {
      syncSubscribeFormToState();
      state.subIncludeHxAI = chk.checked;
      render();
    };
  });

  const subscribeForm = document.getElementById('subscribe-checkout-form') as HTMLFormElement | null;
  if (subscribeForm) {
    subscribeForm.querySelector<HTMLInputElement>('input[name="paymentReference"]')?.addEventListener('input', (e) => {
      state.subPaymentReference = (e.target as HTMLInputElement).value;
    });
    subscribeForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.busyAction === 'submit-customer-request') return;
      const fd = new FormData(subscribeForm);
      const schoolName = String(fd.get('schoolName') || '').trim();
      const principalName = String(fd.get('principalName') || '').trim();
      const email = String(fd.get('email') || '').trim();
      const phone = String(fd.get('phone') || '').trim();
      const location = String(fd.get('location') || '').trim();
      const studentCountStr = String(fd.get('studentCount') || '').trim();
      const teacherCountStr = String(fd.get('teacherCount') || '').trim();
      const notes = String(fd.get('notes') || '').trim();
      const bankUsed = String(fd.get('bankUsed') || state.subBankUsed || '').trim();
      const customBankName = String(fd.get('customBankName') || state.subCustomBankName || '').trim();
      const paymentReference = String(fd.get('paymentReference') || state.subPaymentReference || '').trim();
      const paymentConfirmed =
        subscribeForm.querySelector<HTMLInputElement>('input[data-action="sub-pay-confirmed"]')?.checked ??
        state.subPaymentConfirmed;

      state.subSchoolName = schoolName;
      state.subPrincipalName = principalName;
      state.subEmail = email;
      state.subPhone = phone;
      state.subLocation = location;
      state.subStudentCount = studentCountStr;
      state.subTeacherCount = teacherCountStr;
      state.subNotes = notes;
      state.subBankUsed = bankUsed;
      state.subCustomBankName = customBankName;
      state.subPaymentReference = paymentReference;
      state.subPaymentConfirmed = paymentConfirmed;

      const requirePayment = Boolean(state.publicPricing?.saasConfig?.requirePaymentVerification);
      const effectiveMethod =
        requirePayment || state.subPaymentMethod !== 'direct_inquiry' ? 'bank_raast' : 'direct_inquiry';

      if (effectiveMethod === 'bank_raast') {
        if ((bankUsed.includes('Other') || bankUsed.includes('SadaPay')) && !customBankName) {
          showToast('Please specify the exact Pakistani bank or wallet name.');
          return;
        }
        if (!paymentReference) {
          showToast('Please enter your Transaction ID / Reference (TID) before submitting.');
          return;
        }
        if (!state.subReceiptImageUrl) {
          showToast('Payment receipt screenshot is strictly required — please attach your receipt.');
          return;
        }
      }

      const { quote } = getCurrentSubQuote();
      const scannedReceiptData =
        state.subScannedReceipt ||
        (state.subReceiptImageUrl
          ? {
              scannedTid: paymentReference,
              detectedBank: customBankName || bankUsed,
              matchedAmount: quote.price,
              scannedAt: new Date().toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit', hour12: true }),
            }
          : undefined);

      state.busyAction = 'submit-customer-request';
      render();
      const res = await api('/api/public/customer-requests', {
        method: 'POST',
        body: JSON.stringify({
          schoolName,
          principalName,
          email,
          phone,
          location,
          studentCount: Number(studentCountStr) || 0,
          teacherCount: Math.max(0, Number(teacherCountStr) || 0),
          planType: state.subPlanType || 'monthly',
          selectedModules: state.subSelectedModules,
          includeHxAI: state.subIncludeHxAI,
          voucherCode:
            state.subPlanType === 'yearly' && state.subAppliedVoucher
              ? state.subAppliedVoucher.code
              : undefined,
          notes,
          paymentMethod: effectiveMethod,
          bankUsed: bankUsed || undefined,
          customBankName: customBankName || undefined,
          scannedReceiptData,
          paymentReference,
          paymentConfirmed,
          receiptImageUrl: state.subReceiptImageUrl || undefined,
        }),
      });
      state.busyAction = null;
      if (res.status === 409 && res.data?.duplicateEmail && res.data?.existingRequest) {
        state.subExistingRequest = res.data.existingRequest;
        saveLastCustomerRequest(res.data.existingRequest);
        showToast('Request already exists for this email — upload your receipt picture above!');
      } else if (res.ok && res.data?.request) {
        state.subSubmittedRequest = res.data.request;
        state.subExistingRequest = res.data.request;
        saveLastCustomerRequest(res.data.request);
        state.subReceiptImageUrl = '';
        state.subScannedReceipt = null;
        state.subAppliedVoucher = null;
        state.subVoucherCode = '';
        state.subVoucherError = null;
        showToast('Request & receipt delivered to Official Onboarding Desk!');
      } else {
        showToast(res.data?.error || 'Could not submit subscription request.');
      }
      render();
    });
  }

  document.querySelectorAll<HTMLElement>('[data-sub-plan]').forEach((btn) => {
    btn.onclick = () => {
      syncSubscribeFormToState();
      const nextPlan = btn.getAttribute('data-sub-plan') as 'monthly' | 'yearly';
      if (nextPlan === 'monthly' || nextPlan === 'yearly') {
        state.subPlanType = nextPlan;
        if (nextPlan === 'monthly') {
          state.subAppliedVoucher = null;
          state.subVoucherError = null;
        }
        render();
      }
    };
  });

  document.querySelectorAll<HTMLInputElement>('input[data-action="sub-voucher-input"]').forEach((inp) => {
    inp.oninput = () => {
      state.subVoucherCode = inp.value.toUpperCase();
      state.subVoucherError = null;
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="apply-sub-voucher"]').forEach((btn) => {
    btn.onclick = async () => {
      syncSubscribeFormToState();
      const code = (state.subVoucherCode || '').trim().toUpperCase();
      if (!code) {
        state.subVoucherError = 'Enter a voucher code first.';
        render();
        return;
      }
      if (state.subPlanType !== 'yearly') {
        state.subAppliedVoucher = null;
        state.subVoucherError = 'Discount vouchers are valid ONLY for Yearly plans.';
        render();
        return;
      }
      state.busyAction = 'apply-sub-voucher';
      state.subVoucherError = null;
      render();
      const res = await api('/api/public/validate-voucher', {
        method: 'POST',
        body: JSON.stringify({ code, planType: state.subPlanType }),
      });
      state.busyAction = null;
      if (res.ok && res.data?.voucher) {
        state.subAppliedVoucher = res.data.voucher;
        state.subVoucherError = null;
        showToast(`Voucher ${res.data.voucher.code} applied (-${res.data.voucher.discountPercent}%)!`);
      } else {
        state.subAppliedVoucher = null;
        const errMsg = String(res.data?.error || 'Invalid or expired yearly voucher code.');
        state.subVoucherError = errMsg;
        showToast(errMsg);
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-dismiss-module-launch]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-dismiss-module-launch') || state.activeModuleLaunch?.id || '';
      if (id) {
        try {
          localStorage.setItem(`markit_module_launch_seen_${id}`, '1');
        } catch {}
        state.dismissedModuleLaunchId = id;
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-sub-paymethod]').forEach((btn) => {
    btn.onclick = () => {
      syncSubscribeFormToState();
      const nextMethod = btn.getAttribute('data-sub-paymethod') as CustomerPaymentMethod;
      if (nextMethod === 'bank_raast' || nextMethod === 'direct_inquiry') {
        state.subPaymentMethod = nextMethod;
        if (nextMethod === 'direct_inquiry') {
          state.subPaymentConfirmed = false;
        }
        render();
      }
    };
  });

  document.querySelectorAll<HTMLInputElement>('[data-sub-module]').forEach((chk) => {
    chk.onchange = () => {
      syncSubscribeFormToState();
      const mod = chk.getAttribute('data-sub-module') || '';
      if (!mod) return;
      if (chk.checked) {
        if (!state.subSelectedModules.includes(mod)) {
          state.subSelectedModules = [...state.subSelectedModules, mod];
        }
      } else {
        state.subSelectedModules = state.subSelectedModules.filter((m) => m !== mod);
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-toggle-customer]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-toggle-customer') || '';
      if (!id) return;
      state.expandedCustomerId = state.expandedCustomerId === id ? null : id;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-customer-verify]').forEach((btn) => {
    btn.onclick = async () => {
      const requestId = btn.getAttribute('data-customer-verify') || '';
      const nextVerified = btn.getAttribute('data-next-verified') === 'true';
      if (!requestId) return;
      state.busyAction = `verify-customer-${requestId}`;
      render();
      const res = await api('/api/superadmin/customer-requests/status', {
        method: 'POST',
        body: JSON.stringify({
          requestId,
          paymentVerified: nextVerified,
          paymentStatus: nextVerified ? 'received_processing' : 'awaiting_verification',
          notifyCustomer: nextVerified,
        }),
      });
      state.busyAction = null;
      if (res.ok && res.data?.overview) {
        state.superAdminOverview = res.data.overview;
        const emailLive = Boolean(res.data?.emailSent?.deliveredLive);
        showToast(
          nextVerified
            ? emailLive
              ? 'Payment confirmed & "Received / Processing" email sent to customer!'
              : 'Payment confirmed & notification logged in Outbox!'
            : 'Customer marked Awaiting Bank Check.'
        );
      } else {
        showToast(res.data?.error || 'Could not update payment status.');
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-customer-reject]').forEach((btn) => {
    btn.onclick = async () => {
      const requestId = btn.getAttribute('data-customer-reject') || '';
      if (!requestId) return;
      state.busyAction = `reject-customer-${requestId}`;
      render();
      const res = await api('/api/superadmin/customer-requests/status', {
        method: 'POST',
        body: JSON.stringify({
          requestId,
          paymentVerified: false,
          paymentStatus: 'rejected',
          notifyCustomer: true,
        }),
      });
      state.busyAction = null;
      if (res.ok && res.data?.overview) {
        state.superAdminOverview = res.data.overview;
        const emailLive = Boolean(res.data?.emailSent?.deliveredLive);
        showToast(
          emailLive
            ? 'Marked Not Found in Bank & customer notified by email.'
            : 'Marked Not Found in Bank & notice logged in Outbox.'
        );
      } else {
        showToast(res.data?.error || 'Could not update payment status.');
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-delete-customer]').forEach((btn) => {
    btn.onclick = async () => {
      const requestId = btn.getAttribute('data-delete-customer') || '';
      if (!requestId) return;
      state.busyAction = `delete-customer-${requestId}`;
      render();
      const res = await api(`/api/superadmin/customer-requests/${encodeURIComponent(requestId)}`, {
        method: 'DELETE',
      });
      state.busyAction = null;
      if (res.ok && res.data?.overview) {
        state.superAdminOverview = res.data.overview;
        if (state.expandedCustomerId === requestId) state.expandedCustomerId = null;
        showToast('Customer request deleted.');
      } else {
        showToast(res.data?.error || 'Could not delete customer request.');
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-provision-from-customer]').forEach((btn) => {
    btn.onclick = () => {
      const requestId = btn.getAttribute('data-provision-from-customer') || '';
      const list = state.superAdminOverview?.customerRequests || [];
      const req = list.find((item) => item.id === requestId);
      if (!req) return;
      state.prefillCustomerSchool = {
        requestId: req.id,
        schoolName: req.schoolName,
        principalName: req.principalName,
        email: req.email,
        phone: req.phone,
        planType: req.planType,
        studentCount: req.studentCount,
        teacherCount: req.teacherCount,
        selectedModules: req.selectedModules,
      };
      state.createSchoolPlanType = req.planType;
      state.superAdminTab = 'create';
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-play-guide]').forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      let key = btn.getAttribute('data-play-guide') || '';
      if (!key || key === 'current') {
        if (!state.isAuthenticated) {
          key = 'login';
        } else {
          const role = state.currentUser.role;
          if (role === 'teacher') {
            key = String(state.teacherTab) === 'lessons' ? 'diary_courses' : 'teacher_home';
          } else if (role === 'student') {
            key = 'student_home';
          } else if (role === 'admin' || isCoordinationStaffRole(role)) {
            const tab = String(state.adminTab);
            if (tab === 'attendance') key = 'attendance';
            else if (tab === 'fees') key = 'fees';
            else if (tab === 'exams') key = 'exams';
            else if (tab === 'timetable' || tab === 'subjects') key = 'timetable';
            else key = 'admin_overview';
          } else {
            key = 'admin_overview';
          }
        }
      }
      playAudioGuide(key);
    };
  });

  document.querySelectorAll<HTMLElement>('[data-audio-lang-toggle]').forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const current = getAudioGuideState();
      const nextLang = current.activeLang === 'ur' ? 'en' : 'ur';
      if (current.activeKey) {
        playAudioGuide(current.activeKey, nextLang);
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="stop-audio-guide"]').forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      stopAudioGuide();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action]').forEach((el) => {
    const act = el.dataset.action;
    if (act === 'skip-splash') {
      el.onclick = () => {
        localStorage.setItem('markit_onboarding_done', '1');
        state.showSplash = false;
        render();
      };
    } else if (act === 'next-onboarding') {
      el.onclick = () => {
        if ((state.onboardingSlide || 0) < 3) {
          state.onboardingSlide = (state.onboardingSlide || 0) + 1;
        } else {
          localStorage.setItem('markit_onboarding_done', '1');
          state.showSplash = false;
        }
        render();
      };
    } else if (act === 'prev-onboarding') {
      el.onclick = () => {
        state.onboardingSlide = Math.max(0, (state.onboardingSlide || 0) - 1);
        render();
      };
    } else if (act === 'skip-post-onboarding') {
      el.onclick = () => {
        markPostLoginOnboardingDone();
        render();
      };
    } else if (act === 'next-post-onboarding') {
      el.onclick = () => {
        state.postLoginSlide = (state.postLoginSlide || 0) + 1;
        render();
      };
    } else if (act === 'prev-post-onboarding') {
      el.onclick = () => {
        state.postLoginSlide = Math.max(0, (state.postLoginSlide || 0) - 1);
        render();
      };
    } else if (act === 'refresh-superadmin') {
      el.onclick = async () => {
        await reloadSuperAdminOverview();
      };
    } else if (act === 'create-plan-change') {
      el.onchange = () => {
        state.createSchoolPlanType = (el as HTMLSelectElement).value as SchoolPlanType;
        render();
      };
    } else if (act === 'open-factory-reset-modal') {
      el.onclick = () => {
        state.factoryResetModalOpen = true;
        render();
      };
    } else if (act === 'close-factory-reset-modal') {
      el.onclick = () => {
        state.factoryResetModalOpen = false;
        render();
      };
    } else if (act === 'close-edit-school') {
      el.onclick = () => {
        state.editingSchool = null;
        render();
      };
    } else if (act === 'close-pwd-modal') {
      el.onclick = () => {
        state.passwordModalUser = null;
        render();
      };
    } else if (act === 'close-lock-school') {
      el.onclick = () => {
        state.lockingSchool = null;
        render();
      };
    } else if (act === 'provision-role-change') {
      el.onchange = () => {
        const role = ((el as HTMLSelectElement).value === 'teacher' ? 'teacher' : 'student') as 'student' | 'teacher';
        state.adminNewUserRole = role;
        render();
      };
    } else if (act === 'bulk-provision-role') {
      el.onchange = () => {
        state.bulkProvisionRole =
          (el as HTMLSelectElement).value === 'teacher' ? 'teacher' : 'student';
        render();
      };
    } else if (act === 'directory-number-input') {
      el.oninput = () => {
        const val = (el as HTMLInputElement).value.trim();
        state.adminNewUserNumber = val;
        const form = document.getElementById('provision-user-form') as HTMLFormElement | null;
        const badgeEl = document.getElementById('id-prefix-badge');
        const previewEl = document.getElementById('id-preview-full');
        const prefix =
          state.currentUser.schoolPrefix ||
          state.currentUser.schoolName ||
          state.currentUser.campusCode ||
          'M';
        const roleTag = state.adminNewUserRole === 'teacher' ? 'T' : 'S';
        const initial = prefix.replace(/[^A-Za-z]/g, '').charAt(0).toUpperCase() || 'M';
        if (badgeEl) badgeEl.textContent = `${initial}${roleTag}`;
        if (previewEl) {
          const digits = val.replace(/\D/g, '');
          if (digits) {
            previewEl.textContent = formatSchoolUserId(prefix, state.adminNewUserRole, Number(digits));
          } else {
            previewEl.textContent =
              state.adminNewUserRole === 'teacher'
                ? form?.dataset.nextTeacherId || `${initial}T001`
                : form?.dataset.nextStudentId || `${initial}S001`;
          }
        }
      };
    } else if (act === 'bulk-pwd-scope-change') {
      el.onchange = () => {
        state.bulkPasswordScope = (el as HTMLSelectElement).value as PortalState['bulkPasswordScope'];
        render();
      };
    } else if (act === 'select-login-school') {
      el.onchange = () => {
        state.selectedLoginSchoolId = (el as HTMLSelectElement).value;
      };
    } else if (act === 'login-user-id') {
      el.oninput = () => {
        state.loginUserId = (el as HTMLInputElement).value;
        if (state.loginError) {
          state.loginError = null;
          document.querySelector('[data-login-error]')?.remove();
        }
      };
    } else if (act === 'login-password') {
      el.oninput = () => {
        state.loginPassword = (el as HTMLInputElement).value;
        if (state.loginError) {
          state.loginError = null;
          document.querySelector('[data-login-error]')?.remove();
        }
      };
    } else if (act === 'resend-admin-otp') {
      el.onclick = async () => {
        if (!state.adminOtpChallenge) return;
        const res = await api('/api/auth/resend-admin-otp', {
          method: 'POST',
          body: JSON.stringify({
            email: state.adminOtpChallenge.email,
            schoolId: state.adminOtpChallenge.schoolId,
          }),
        });
        showToast(res.ok ? `Fresh OTP dispatched to ${res.data.maskedEmail}` : res.data?.error || 'Could not resend OTP');
      };
    } else if (act === 'cancel-admin-otp') {
      el.onclick = () => {
        state.adminOtpChallenge = null;
        state.loginError = null;
        render();
      };
    } else if (act === 'print-lock-notice') {
      el.onclick = () => {
        const notice = state.schoolLockNotice;
        if (!notice) return;
        const phone = notice.rechargePhone || '+92 300 0000000';
        const customNote =
          notice.rechargeMessage ||
          'Please contact Super Admin on WhatsApp/Call to recharge and reactivate your school subscription.';
        triggerPdfExport({
          title: `Official Portal Lock & Recharge Notice — ${notice.schoolName}`,
          subtitle: `MarkIt School Management Platform · Issued ${getTodayDateKey()}`,
          documentType: 'Subscription Renewal & Portal Notice',
          generatedBy: 'MarkIt Platform Super Admin',
          generatedAt: getTodayDateKey(),
          fileName: `MarkIt-Lock-Notice-${notice.schoolName.replace(/[^a-z0-9]+/gi, '-')}`,
          sections: [
            {
              heading: 'School Portal Status',
              body: `Institution: ${notice.schoolName}\nStatus: ${notice.isExpired ? 'Subscription / Trial Expired' : 'Locked by Super Admin'}\nReason: ${notice.message}`,
            },
            {
              heading: 'Recharge & Reactivation Instructions',
              body: customNote,
              bullets: [
                `Super Admin WhatsApp / Call: ${phone}`,
                'Send your payment receipt / TRX along with your School Name to reactivate immediately.',
                'School data remains safely preserved while paused.',
              ],
            },
          ],
        });
        showToast('Official Lock & Recharge Notice PDF downloaded!');
      };
    } else if (act === 'preview-recharge-pdf') {
      el.onclick = () => {
        const form = document.getElementById('superadmin-recharge-form') as HTMLFormElement | null;
        const phoneInput = form?.querySelector<HTMLInputElement>('input[name="rechargePhone"]');
        const msgInput = form?.querySelector<HTMLTextAreaElement>('textarea[name="rechargeMessage"]');
        const acct = state.superAdminOverview?.superAdminAccount;
        const phone = phoneInput?.value.trim() || acct?.rechargePhone || '+92 300 0000000';
        const customMsg =
          msgInput?.value.trim() ||
          acct?.rechargeMessage ||
          'Please contact Super Admin on WhatsApp/Call to recharge and reactivate your school subscription.';
        triggerPdfExport({
          title: 'MarkIt Official School Recharge & Renewal Notice',
          subtitle: `Super Admin Contact: ${phone} · Generated ${getTodayDateKey()}`,
          documentType: 'Super Admin Official Recharge Notice',
          generatedBy: state.currentUser.name || 'Super Admin',
          generatedAt: getTodayDateKey(),
          fileName: `MarkIt-Official-Recharge-Notice-${getTodayDateKey()}`,
          sections: [
            {
              heading: 'Subscription Renewal Message',
              body: customMsg,
            },
            {
              heading: 'Official Super Admin Contact',
              bullets: [
                `WhatsApp / Call Number: ${phone}`,
                'Please share School Name & Payment Receipt on the official number above.',
              ],
            },
          ],
        });
        showToast('Printable Recharge Notice PDF downloaded!');
      };
    } else if (act === 'export-locked-backup') {
      el.onclick = async () => {
        const res = await api('/api/school/export-backup', {
          method: 'POST',
          body: JSON.stringify({
            userId: state.loginUserId,
            password: state.loginPassword,
            schoolId: state.selectedLoginSchoolId || undefined,
          }),
        });
        if (!res.ok) {
          showToast(res.data?.error || 'Enter your Admin Email & Password above first to download backup');
          return;
        }
        const blob = new Blob([JSON.stringify(res.data.data || res.data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = res.data.filename || `school-backup-${getTodayDateKey()}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('Complete school backup (.json) downloaded');
      };
    } else if (act === 'announcement-category-change') {
      el.onchange = () => {
        state.announcementDraftCategory = (el as HTMLSelectElement).value as AnnouncementCategory;
        render();
      };
    } else if (act === 'announcement-class-change') {
      el.onchange = () => {
        state.announcementDraftClassName = (el as HTMLSelectElement).value;
        state.announcementDraftSectionCode = '';
        render();
      };
    } else if (act === 'announcement-audience-change') {
      el.onchange = () => {
        state.announcementDraftAudience = (el as HTMLSelectElement).value as AnnouncementAudience;
        state.announcementDraftTargetUserIds = [];
        render();
      };
    } else if (act === 'clear-announcement-image') {
      el.onclick = () => {
        state.announcementDraftImageUrl = '';
        render();
      };
    } else if (act === 'close-class-lock-modal') {
      el.onclick = () => {
        state.classLockModalOpen = false;
        render();
      };
    } else if (act === 'close-reject-trx-modal') {
      el.onclick = () => {
        state.rejectTrxModalChallanId = null;
        render();
      };
    } else if (act === 'toggle-login-password') {
      el.onclick = () => {
        state.showLoginPassword = !state.showLoginPassword;
        render();
      };
    } else if (act === 'toggle-theme') {
      el.onclick = () => {
        state.theme = state.theme === 'light' ? 'dark' : 'light';
        localStorage.setItem('markit_theme_mode', state.theme);
        render();
      };
    } else if (act === 'logout') {
      el.onclick = () => {
        void handleSignOut();
      };
    } else if (act === 'open-drawer') {
      el.onclick = () => {
        state.mobileDrawerOpen = true;
        render();
      };
    } else if (act === 'close-drawer') {
      el.onclick = () => {
        state.mobileDrawerOpen = false;
        render();
      };
    } else if (act === 'open-notif-panel') {
      el.onclick = () => {
        state.notifPanelOpen = true;
        render();
      };
    } else if (act === 'close-notif-panel') {
      el.onclick = () => {
        state.notifPanelOpen = false;
        render();
      };
    } else if (act === 'close-locked-modal') {
      el.onclick = () => {
        state.lockedModuleModal = null;
        render();
      };
    } else if (act === 'mark-all-read') {
      el.onclick = () => {
        state.notifications = state.notifications.map((n) => ({ ...n, read: true }));
        render();
        showToast('All notifications marked as read');
        void api('/api/notifications/read', { method: 'POST' });
      };
    } else if (act === 'sync-offline-now') {
      el.onclick = () => {
        void flushOfflineQueue();
      };
    } else if (act === 'open-forgot-modal') {
      el.onclick = () => {
        state.forgotModalOpen = true;
        state.forgotStatusText = null;
        render();
      };
    } else if (act === 'close-forgot-modal') {
      el.onclick = () => {
        state.forgotModalOpen = false;
        render();
      };
    } else if (act === 'check-forgot-status') {
      el.onclick = async () => {
        const input = document.querySelector<HTMLInputElement>('#login-forgot-form input[name="userId"]');
        const userId = input?.value.trim() || '';
        if (!userId) {
          state.forgotStatusText = 'Please enter your User ID first.';
          render();
          return;
        }
        const res = await api(`/api/auth/forgot-status?userId=${encodeURIComponent(userId)}`);
        if (res.ok && res.data?.found) {
          state.forgotStatusText = res.data.hint || `Status: ${res.data.status}`;
        } else {
          state.forgotStatusText = 'No password reset request found for that User ID.';
        }
        render();
      };
    } else if (act === 'inner-forgot-password') {
      el.onclick = async () => {
        const res = await api('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({
            userId: state.currentUser.id,
            source: 'inner_side',
            reason: 'Requested from My Profile screen',
          }),
        });
        showToast(res.ok ? 'Reset request sent to Principal (from Inside App)!' : res.data?.error || 'Could not send request');
      };
    } else if (act === 'change-date') {
      el.onchange = async () => {
        state.selectedDate = (el as HTMLInputElement).value;
        ws?.send(JSON.stringify({ type: 'set-date', dateKey: state.selectedDate }));
        await reloadWorkspace();
      };
    } else if (act === 'change-analytics-year') {
      el.onchange = async () => {
        state.selectedYear = Number((el as HTMLSelectElement).value) || new Date().getFullYear();
        await reloadWorkspace();
      };
    } else if (act === 'analytics-student-search') {
      el.oninput = () => {
        state.analyticsStudentSearch = (el as HTMLInputElement).value;
        render();
      };
    } else if (act === 'select-analytics-student') {
      el.onchange = () => {
        state.analyticsStudentId = (el as HTMLSelectElement).value;
        render();
      };
    } else if (act === 'broadcast-reminder') {
      el.onclick = async () => {
        state.busyAction = 'broadcast';
        render();
        await api('/api/admin/broadcast', {
          method: 'POST',
          body: JSON.stringify({ dateKey: state.selectedDate }),
        });
        state.busyAction = null;
        render();
        showToast('Reminder sent to pending Class Teachers');
      };
    } else if (act === 'export-attendance-csv') {
      el.onclick = () => {
        const rows = ['Date,Class,Class Teacher,Status,Student ID,Student Name,Attendance'];
        state.classes.forEach((c) => {
          c.students.forEach((s) => {
            rows.push(
              `${state.selectedDate},${c.gradeLabel},"${c.teacherName}",${c.status},${s.id},"${s.name}",${s.status}`
            );
          });
        });
        downloadExcelCsv(`MarkIt_Attendance_${state.selectedDate}.csv`, rows);
        showToast('Attendance Excel sheet downloaded');
      };
    } else if (act === 'admin-export-formatted-xlsx') {
      el.onclick = () => {
        const rows: Array<Array<string | number>> = [];
        state.classes.forEach((c) => {
          c.students.forEach((s) => {
            const feeMatch = state.feeChallans.find(
              (f) => f.studentId === s.id
            );
            rows.push([
              state.selectedDate,
              c.gradeLabel,
              c.teacherName,
              s.id,
              s.name,
              s.status,
              feeMatch ? `${feeMatch.status.toUpperCase()} (Rs. ${feeMatch.netAmount})` : 'No Challan',
            ]);
          });
        });
        triggerXlsxDownload({
          fileName: `${(state.currentUser.campusCode || 'MarkIt')}_Campus_Report_${state.selectedDate}.xlsx`,
          sheetName: 'Campus Records',
          title: `${state.currentUser.campusName || state.currentUser.schoolName || 'MarkIt Campus'} — Formatted Record`,
          subtitle: `Date: ${state.selectedDate} · Classes: ${state.classes.length} · Directory: ${state.directory.length} Users · Storage: ${state.schoolStorage?.usedMb ?? 0}/${state.schoolStorage?.limitMb ?? 50} MB`,
          headers: ['Date', 'Class / Section', 'Class Teacher', 'Student ID', 'Student Name', 'Attendance', 'Fee Status'],
          rows: rows.length > 0 ? rows : [[state.selectedDate, '—', '—', '—', 'No student attendance rows yet', '—', '—']],
        });
        showToast('Formatted Campus Excel (.xlsx) downloaded!');
      };
    } else if (act === 'admin-export-formatted-pdf') {
      el.onclick = () => {
        const rows: Array<Array<string | number>> = [];
        state.classes.forEach((c) => {
          c.students.forEach((s) => {
            const feeMatch = state.feeChallans.find((f) => f.studentId === s.id);
            rows.push([
              c.gradeLabel,
              s.id,
              s.name,
              s.status,
              c.teacherName,
              feeMatch ? `${feeMatch.status.toUpperCase()} (Rs. ${feeMatch.netAmount})` : '—',
            ]);
          });
        });
        const docObj = buildDocumentFromTableOrText({
          title: `${state.currentUser.campusName || state.currentUser.schoolName || 'MarkIt Campus'} — Official Campus Report`,
          subtitle: `Date: ${state.selectedDate} · Classes: ${state.classes.length} · Teachers: ${state.directory.filter((d) => d.role === 'teacher').length} · Students: ${state.directory.filter((d) => d.role === 'student').length}`,
          fileName: `${(state.currentUser.campusCode || 'MarkIt')}_Campus_Report_${state.selectedDate}`,
          generatedBy: `${state.currentUser.name} (${state.currentUser.id})`,
          table: {
            title: `Campus Attendance & Fee Summary (${state.selectedDate})`,
            columns: ['Class', 'Student ID', 'Student Name', 'Attendance', 'Class Teacher', 'Fee Challan'],
            rows: rows.length > 0 ? rows : [['—', '—', 'No student records for selected date', '—', '—', '—']],
          },
        });
        triggerPdfExport(docObj);
        showToast('Formatted Campus PDF (.pdf) downloaded!');
      };
    } else if (act === 'download-db-backup') {
      el.onclick = async () => {
        if (state.busyAction === 'db-backup') return;
        state.busyAction = 'db-backup';
        render();
        try {
          const res = await api('/api/admin/db-backup');
          if (!res.ok) {
            showToast(res.data?.error || 'Could not download database backup');
            return;
          }
          const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `markit-database-backup-${getTodayDateKey()}.json`;
          a.click();
          URL.revokeObjectURL(url);
          showToast('Full database backup (.json) downloaded');
        } finally {
          state.busyAction = null;
          render();
        }
      };
    } else if (act === 'restore-db-input') {
      el.onchange = async () => {
        const inputEl = el as HTMLInputElement;
        const file = inputEl.files?.[0];
        if (!file) return;
        state.busyAction = 'db-restore';
        render();
        try {
          const text = await file.text();
          const parsed = JSON.parse(text);
          const res = await api('/api/admin/db-restore', {
            method: 'POST',
            body: JSON.stringify(parsed),
          });
          if (res.ok) {
            await reloadWorkspace();
            showToast(`Database restored (${res.data.usersCount} accounts live)`);
          } else {
            showToast(res.data?.error || 'Could not restore database');
          }
        } catch {
          showToast('Invalid JSON backup file');
        } finally {
          inputEl.value = '';
          state.busyAction = null;
          render();
        }
      };
    } else if (act === 'test-custom-firebase') {
      el.onclick = async () => {
        if (state.busyAction === 'test-custom-fb') return;
        const cfg = state.schoolFirebaseConfig;
        const schoolId = state.currentUser.schoolId || 'default-school';
        if (!cfg?.enabled || !cfg.projectId || !cfg.apiKey || !cfg.appId) {
          showToast('Save your Own School Firebase config first.');
          return;
        }
        state.busyAction = 'test-custom-fb';
        render();
        const res = await testCustomSchoolFirestoreConnection(schoolId, cfg);
        state.busyAction = null;
        render();
        if (res.ok) {
          showToast(`Connected cleanly to school Gmail (${res.email}) · Project: ${res.projectId}`);
        } else {
          showToast(res.error || 'Could not connect to school Firebase project.');
        }
      };
    } else if (act === 'copy-school-rules') {
      el.onclick = async () => {
        const rules = buildSuggestedSchoolFirestoreRules(state.schoolFirebaseConfig?.ownerEmail);
        try {
          await navigator.clipboard.writeText(rules);
          showToast('Firestore Security Rules copied to clipboard!');
        } catch {
          showToast('Rules ready: allow read, write when request.auth.token.email_verified == true.');
        }
      };
    } else if (act === 'sync-cloud-db') {
      el.onclick = async () => {
        if (state.busyAction === 'sync-cloud') return;
        state.busyAction = 'sync-cloud';
        render();
        try {
          const customCfg = state.schoolFirebaseConfig;
          if (customCfg?.enabled && customCfg.projectId && customCfg.apiKey && customCfg.appId) {
            const schoolId = state.currentUser.schoolId || 'default-school';
            const out = await syncWorkspaceToCustomSchoolFirestore({
              schoolId,
              schoolName: state.currentUser.schoolName || state.currentUser.campusName,
              schoolCode: state.currentUser.campusCode,
              cfg: customCfg,
              dateKey: state.selectedDate,
              classes: state.classes,
              leaveRequests: state.leaveRequests,
              auditLogs: state.auditEvents,
              teacherAllocations: state.teacherAllocations,
              passwordResetRequests: state.passwordResetRequests,
              notifications: state.notifications,
            });
            const ack = await api('/api/admin/cloud-db-synced', {
              method: 'POST',
              body: JSON.stringify({ ownerEmail: out.email }),
            });
            if (ack.ok && ack.data?.schoolFirebaseConfig) {
              state.schoolFirebaseConfig = ack.data.schoolFirebaseConfig;
            }
            showToast(
              `Synced ${out.syncedClasses} classes to School Firebase (${out.projectId} · ${out.email})`
            );
          } else {
            const out = await syncWorkspaceSnapshotToFirestore({
              dateKey: state.selectedDate,
              classes: state.classes,
              leaveRequests: state.leaveRequests,
              auditLogs: state.auditEvents,
              teacherAllocations: state.teacherAllocations,
              passwordResetRequests: state.passwordResetRequests,
              notifications: state.notifications,
              promptLogin: true,
            });
            showToast(`Saved ${out.syncedClasses} classes & ${out.syncedLeaves} leaves to Cloud Firestore`);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Cloud sync cancelled or failed';
          showToast(msg.length > 90 ? 'Please sign in with your School Gmail account to sync' : msg);
        } finally {
          state.busyAction = null;
          render();
        }
      };
    } else if (act === 'dismiss-cred') {
      el.onclick = () => {
        state.issuedCred = null;
        render();
      };
    } else if (act === 'dir-search') {
      el.oninput = () => {
        state.dirSearch = (el as HTMLInputElement).value;
        render();
      };
    } else if (act === 'registry-class-search') {
      el.oninput = () => {
        state.registryClassSearch = (el as HTMLInputElement).value;
        render();
      };
    } else if (act === 'clear-registry-search') {
      el.onclick = () => {
        state.registryClassSearch = '';
        render();
      };
    } else if (act === 'reset-registry-filters') {
      el.onclick = () => {
        state.classStatusFilter = 'all';
        state.registryClassSearch = '';
        render();
      };
    } else if (act === 'inspect-student-search') {
      el.oninput = () => {
        state.inspectStudentSearch = (el as HTMLInputElement).value;
        render();
      };
    } else if (act === 'proceed-review') {
      el.onclick = () => {
        state.teacherReviewStage = true;
        render();
      };
    } else if (act === 'back-to-mark') {
      el.onclick = () => {
        state.teacherReviewStage = false;
        render();
      };
    } else if (act === 'exit-rollcall') {
      el.onclick = () => {
        state.activeClassId = null;
        state.teacherReviewStage = false;
        render();
      };
    } else if (act === 'upload-school-logo') {
      el.onchange = async () => {
        const inputEl = el as HTMLInputElement;
        const file = inputEl.files?.[0];
        if (!file) return;
        state.busyAction = 'upload-logo';
        render();
        try {
          const logoUrl = await resizeImageToDataUrl(file);
          const res = await api('/api/admin/school-logo', {
            method: 'POST',
            body: JSON.stringify({ logoUrl }),
          });
          if (res.ok) {
            state.schoolLogo = res.data.schoolLogo;
            state.currentUser = { ...state.currentUser, schoolLogo: res.data.schoolLogo };
            await reloadWorkspace();
            void bindActiveDeviceUser(state.currentUser.id, state.currentUser.role);
            showToast('Custom school logo saved!');
          } else {
            showToast(res.data?.error || 'Could not save school logo');
          }
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Failed to process image');
        } finally {
          inputEl.value = '';
          state.busyAction = null;
          render();
        }
      };
    } else if (act === 'reset-school-logo') {
      el.onclick = async () => {
        state.busyAction = 'upload-logo';
        render();
        const res = await api('/api/admin/school-logo', {
          method: 'POST',
          body: JSON.stringify({ logoUrl: null }),
        });
        state.busyAction = null;
        if (res.ok) {
          state.schoolLogo = undefined;
          state.currentUser = { ...state.currentUser, schoolLogo: undefined };
          try {
            localStorage.removeItem('markit_custom_school_logo');
          } catch {
            // ignore
          }
          await reloadWorkspace();
          void bindActiveDeviceUser(state.currentUser.id, state.currentUser.role);
          showToast('School logo reset to default');
        } else {
          render();
          showToast(res.data?.error || 'Could not reset logo');
        }
      };
    } else if (act === 'section-grade-filter') {
      el.onchange = () => {
        state.sectionGradeFilter = (el as HTMLSelectElement).value || 'Nursery';
        render();
      };
    } else if (act === 'open-hxai-popup' || act === 'open-voice-command') {
      el.onclick = () => {
        openHxAIQuickChatPopup();
      };
    } else if (act === 'goto-login') {
      el.onclick = () => {
        state.routePath = '/login';
        window.history.pushState({}, '', '/login');
        render();
      };
    } else if (act === 'goto-home') {
      el.onclick = () => {
        const nextHome = isNativeAppWrapper() ? '/home' : '/';
        state.forceLoginMode = false;
        state.routePath = nextHome;
        window.history.pushState({}, '', nextHome);
        render();
      };
    } else if (act === 'open-school-markaz-demo') {
      el.onclick = () => {
        state.schoolMarkazDemoModalOpen = true;
        void fetchPublicAdsterraConfig();
        render();
      };
    } else if (act === 'close-school-markaz-demo') {
      el.onclick = () => {
        state.schoolMarkazDemoModalOpen = false;
        render();
      };
    } else if (act === 'goto-subscribe') {
      el.onclick = () => {
        const plan = el.getAttribute('data-plan') as 'monthly' | 'yearly';
        state.subPlanType = plan === 'yearly' ? 'yearly' : 'monthly';
        state.routePath = '/subscribe';
        window.history.pushState({}, '', '/subscribe');
        window.scrollTo(0, 0);
        render();
      };
    } else if (act === 'sub-students-input' || act === 'sub-teachers-input') {
      el.oninput = () => {
        const raw = (el as HTMLInputElement).value;
        if (act === 'sub-students-input') {
          state.subStudentCount = raw;
        } else {
          state.subTeacherCount = raw;
        }
        const studentsNum = Math.max(0, Math.round(Number(state.subStudentCount) || 0));
        const teachersNum = Math.max(0, Math.round(Number(state.subTeacherCount) || 0));
        const totalUsers = studentsNum + teachersNum;
        const sa = state.superAdminOverview?.superAdminAccount;
        const formula = {
          ...DEFAULT_SAAS_PRICING_FORMULA,
          ...(state.publicPricing?.pricingFormula || {}),
          ...(sa?.pricingFormula || {}),
        };
        const discountPct =
          state.subPlanType === 'yearly' && state.subAppliedVoucher
            ? state.subAppliedVoucher.discountPercent
            : 0;
        const quote = calculateSaasSubscriptionQuote(
          state.subPlanType || 'monthly',
          studentsNum,
          formula,
          Boolean(state.subIncludeHxAI),
          teachersNum,
          discountPct,
          mapSelectedModulesToKeys(state.subSelectedModules)
        );
        const priceEl = document.querySelector('[data-sub-live-price]');
        const studEl = document.querySelector('[data-sub-live-students]');
        const teachEl = document.querySelector('[data-sub-live-teachers]');
        const totalEl = document.querySelector('[data-sub-live-total-users]');
        const capPillEl = document.querySelector('[data-sub-live-capacity-pill]');
        const baseEl = document.querySelector('[data-sub-live-base]');
        const hxaiEl = document.querySelector('[data-sub-live-hxai]');
        const tierEl = document.querySelector('[data-sub-live-tier]');
        if (priceEl) priceEl.textContent = `Rs. ${quote.price.toLocaleString()}`;
        if (studEl) studEl.textContent = studentsNum > 0 ? studentsNum.toLocaleString() : 'Not entered yet';
        if (teachEl) teachEl.textContent = teachersNum > 0 ? teachersNum.toLocaleString() : '0';
        if (totalEl) totalEl.textContent = totalUsers > 0 ? totalUsers.toLocaleString() : '0';
        if (capPillEl) {
          capPillEl.textContent = `${studentsNum.toLocaleString()} Students + ${teachersNum.toLocaleString()} Teachers = ${totalUsers.toLocaleString()} Users`;
        }
        if (baseEl) baseEl.textContent = `Rs. ${quote.basePrice.toLocaleString()}`;
        if (hxaiEl) {
          hxaiEl.textContent = state.subIncludeHxAI ? `+Rs. ${quote.hxaiFee.toLocaleString()}` : 'Not Selected (Rs. 0)';
        }
        if (tierEl) tierEl.textContent = quote.tierLabel;
      };
    } else if (act === 'sub-email-lookup') {
      el.onblur = async () => {
        const email = (el as HTMLInputElement).value.trim();
        state.subEmail = email;
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
        const res = await api(`/api/public/customer-requests/lookup?email=${encodeURIComponent(email)}`);
        if (res.ok && res.data?.found && res.data.request) {
          state.subExistingRequest = res.data.request;
          saveLastCustomerRequest(res.data.request);
          render();
        }
      };
    } else if (act === 'clear-sub-receipt') {
      el.onclick = () => {
        syncSubscribeFormToState();
        state.subReceiptImageUrl = '';
        state.subScannedReceipt = null;
        render();
      };
    } else if (act === 'dismiss-existing-request') {
      el.onclick = () => {
        state.subExistingRequest = null;
        state.subReceiptImageUrl = '';
        saveLastCustomerRequest(null);
        render();
      };
    } else if (act === 'close-receipt-preview') {
      el.onclick = () => {
        state.previewReceiptImageUrl = null;
        render();
      };
    } else if (act === 'saas-sim-students') {
      el.oninput = () => {
        const raw = (el as HTMLInputElement).value;
        state.saasSimStudents = raw;
        const simCount = Math.max(0, Math.round(Number(raw) || 0));
        const sa = state.superAdminOverview?.superAdminAccount;
        const formula = {
          ...DEFAULT_SAAS_PRICING_FORMULA,
          ...(state.publicPricing?.pricingFormula || {}),
          ...(sa?.pricingFormula || {}),
        };
        const simM = calculateSaasSubscriptionQuote('monthly', simCount, formula);
        const simY = calculateSaasSubscriptionQuote('yearly', simCount, formula);
        const mEl = document.querySelector('[data-saas-sim-monthly]');
        const yEl = document.querySelector('[data-saas-sim-yearly]');
        const tEl = document.querySelector('[data-saas-sim-tier]');
        if (mEl) mEl.textContent = `Rs. ${simM.price.toLocaleString()}`;
        if (yEl) yEl.textContent = `Rs. ${simY.price.toLocaleString()}`;
        if (tEl) tEl.textContent = `(${simM.tierLabel})`;
      };
    } else if (act === 'sub-pay-confirmed') {
      el.onchange = () => {
        state.subPaymentConfirmed = (el as HTMLInputElement).checked;
      };
    } else if (act === 'reset-sub-form') {
      el.onclick = () => {
        state.subSubmittedRequest = null;
        state.subReceiptImageUrl = '';
        state.subPaymentReference = '';
        state.subPaymentConfirmed = false;
        render();
      };
    } else if (act === 'mark-customers-seen') {
      el.onclick = async () => {
        const res = await api('/api/superadmin/customer-requests/seen', { method: 'POST' });
        if (res.ok && res.data?.overview) {
          state.superAdminOverview = res.data.overview;
          showToast('All customer requests marked as seen.');
          render();
        }
      };
    } else if (act === 'customer-search') {
      el.oninput = () => {
        state.customerSearch = (el as HTMLInputElement).value;
        render();
      };
    } else if (act === 'customer-filter') {
      el.onchange = () => {
        state.customerFilterStatus = (el as HTMLSelectElement).value as PortalState['customerFilterStatus'];
        render();
      };
    } else if (act === 'customer-sort') {
      el.onchange = () => {
        state.customerSortBy = (el as HTMLSelectElement).value as PortalState['customerSortBy'];
        render();
      };
    } else if (act === 'timetable-grade-filter') {
      el.onchange = () => {
        state.timetableGradeFilter = (el as HTMLSelectElement).value || 'Nursery';
        render();
      };
    } else if (act === 'open-timetable-modal') {
      el.onclick = () => {
        state.editingTimetableSlot = null;
        state.timetableModalOpen = true;
        render();
      };
    } else if (act === 'close-timetable-modal') {
      el.onclick = () => {
        state.editingTimetableSlot = null;
        state.timetableModalOpen = false;
        render();
      };
    } else if (act === 'fee-launch-scope') {
      el.onchange = () => {
        state.feeLaunchScope = (el as HTMLSelectElement).value as PortalState['feeLaunchScope'];
        render();
      };
    } else if (act === 'fee-search') {
      el.oninput = () => {
        state.feeSearch = (el as HTMLInputElement).value;
        render();
      };
    } else if (act === 'fee-status-filter') {
      el.onchange = () => {
        state.feeStatusFilter = (el as HTMLSelectElement).value as PortalState['feeStatusFilter'];
        render();
      };
    } else if (act === 'fee-class-filter') {
      el.onchange = () => {
        state.feeClassFilter = (el as HTMLSelectElement).value || 'All';
        render();
      };
    } else if (act === 'close-scholarship-modal') {
      el.onclick = () => {
        state.scholarshipModalChallanId = null;
        render();
      };
    } else if (act === 'scholarship-percent-input') {
      el.oninput = () => {
        state.scholarshipPreviewPercent = Math.max(0, Math.min(100, Number((el as HTMLInputElement).value) || 0));
        render();
      };
    } else if (act === 'close-edit-fee-modal') {
      el.onclick = () => {
        state.editFeeModalChallanId = null;
        render();
      };
    } else if (act === 'close-invoice-modal') {
      el.onclick = () => {
        state.invoiceChallanId = null;
        render();
      };
    } else if (act === 'print-invoice') {
      el.onclick = () => {
        window.print();
      };
    } else if (act === 'open-feature-popup') {
      el.onclick = () => {
        state.postLoginSlide = 0;
        state.postLoginOnboardingOpen = true;
        render();
      };
    } else if (act === 'open-admin-launch-popup') {
      el.onclick = () => {
        state.adminLaunchPopupOpen = true;
        render();
        syncLaunchCountdownTicker();
      };
    } else if (act === 'close-admin-launch-popup') {
      el.onclick = () => {
        state.adminLaunchPopupOpen = false;
        if (state.currentUser?.id && !state.isDemoMode) {
          try {
            localStorage.setItem(`markit_launch_popup_seen_${state.currentUser.id.toLowerCase()}`, '1');
          } catch {}
        }
        syncLaunchCountdownTicker();
        render();
      };
    } else if (act === 'open-install-apk-modal') {
      el.onclick = () => {
        if (isMobileOrAndroidClient()) return;
        void openInstallApkModalNow();
      };
    } else if (act === 'close-install-apk-modal') {
      el.onclick = () => {
        state.installApkModalOpen = false;
        state.installDownloadState = {
          ...state.installDownloadState,
          activeTarget: null,
          progress: 0,
          statusText: '',
          animateOpenOnce: true,
          downloadError: undefined,
        };
        render();
      };
    } else if (act === 'course-date-filter') {
      el.onchange = () => {
        state.courseDateFilter = (el as HTMLInputElement).value || getTodayDateKey();
        render();
      };
    } else if (act === 'course-date-today') {
      el.onclick = () => {
        state.courseDateFilter = getTodayDateKey();
        render();
      };
    } else if (act === 'course-date-all') {
      el.onclick = () => {
        state.courseDateFilter = 'All';
        render();
      };
    } else if (act === 'course-assign-class') {
      el.onchange = () => {
        state.courseAssignClass = (el as HTMLSelectElement).value || 'Nursery';
        render();
      };
    } else if (act === 'course-class-filter') {
      el.onchange = () => {
        state.courseClassFilter = (el as HTMLSelectElement).value || 'All';
        render();
      };
    } else if (act === 'course-teacher-filter') {
      el.onchange = () => {
        state.courseTeacherFilter = (el as HTMLSelectElement).value || 'All';
        render();
      };
    } else if (act === 'course-select-subject') {
      el.onchange = () => {
        state.courseSelectedSubjectId = (el as HTMLSelectElement).value || '';
      };
    } else if (act === 'clear-course-pdf') {
      el.onclick = () => {
        state.courseDraftPdfDataUrl = '';
        state.courseDraftPdfName = '';
        state.courseDraftPdfSize = 0;
        courseDraftMimeType = '';
        render();
      };
    } else if (act === 'close-course-pdf-modal') {
      el.onclick = () => {
        if (state.courseViewingMaterial?.blobUrl) {
          URL.revokeObjectURL(state.courseViewingMaterial.blobUrl);
        }
        state.courseViewingMaterial = null;
        render();
      };
    } else if (act === 'reset-demo') {
      el.onclick = () => {
        if (!state.isDemoMode) return;
        const role = (
          state.currentUser.role === 'admin' || state.currentUser.role === 'teacher'
            ? state.currentUser.role
            : 'student'
        ) as DemoRoleChoice;
        state.activeClassId = null;
        state.teacherReviewStage = false;
        state.forgotModalOpen = false;
        state.forgotStatusText = null;
        const payload = startDemoRole(role);
        applyWorkspace(payload);
        render();
        showToast('Demo sandbox reset cleanly to default Pakistani school snapshot.');
      };
    } else if (act === 'exit-demo') {
      el.onclick = () => {
        void handleSignOut();
      };
    } else if (act === 'dir-show-more') {
      el.onclick = () => {
        state.dirPageSize = (state.dirPageSize || 200) + 200;
        render();
      };
    } else if (act === 'dir-show-all') {
      el.onclick = () => {
        state.dirPageSize = 99999;
        render();
      };
    } else if (act === 'subj-assign-teacher') {
      el.onchange = () => {
        state.subjAssignTeacherId = (el as HTMLSelectElement).value || '';
        render();
      };
    } else if (act === 'subj-assign-class') {
      el.onchange = () => {
        state.subjAssignClass = (el as HTMLSelectElement).value || 'Nursery';
        render();
      };
    } else if (act === 'superadmin-export-backup') {
      el.onclick = async () => {
        if (state.busyAction === 'sa-backup') return;
        state.busyAction = 'sa-backup';
        render();
        try {
          const res = await api('/api/superadmin/backup');
          if (!res.ok) {
            showToast(res.data?.error || 'Could not export platform backup');
            return;
          }
          const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `markit-platform-backup-${getTodayDateKey()}.json`;
          a.click();
          URL.revokeObjectURL(url);
          showToast('Full platform multi-school backup (.json) downloaded!');
        } finally {
          state.busyAction = null;
          render();
        }
      };
    } else if (act === 'superadmin-restore-input') {
      el.onchange = async () => {
        const inputEl = el as HTMLInputElement;
        const file = inputEl.files?.[0];
        if (!file) return;
        state.busyAction = 'sa-restore';
        render();
        try {
          const text = await file.text();
          const parsed = JSON.parse(text);
          const res = await api('/api/superadmin/restore', {
            method: 'POST',
            body: JSON.stringify(parsed),
          });
          if (res.ok) {
            await reloadSuperAdminOverview();
            showToast(`Platform backup restored (${res.data?.schoolsCount || 0} schools live)`);
          } else {
            showToast(res.data?.error || 'Could not restore platform backup');
          }
        } catch {
          showToast('Invalid JSON platform backup file');
        } finally {
          inputEl.value = '';
          state.busyAction = null;
          render();
        }
      };
    }
  });

  document.querySelectorAll<HTMLElement>('[data-demo-login]').forEach((el) => {
    el.onclick = () => {
      const role = (el.dataset.demoLogin || 'admin') as DemoRoleChoice;
      ws?.close();
      ws = null;
      authToken = null;
      state.isDemoMode = true;
      state.loginError = null;
      state.schoolLockNotice = null;
      state.feeLockNotice = null;
      state.forgotModalOpen = false;
      state.forgotStatusText = null;
      state.activeClassId = null;
      state.teacherReviewStage = false;
      state.adminTab = 'overview';
      state.teacherTab = 'today';
      state.studentTab = 'today';
      state.hxaiMessages = [];
      state.hxaiTeacherResult = null;
      state.hxaiSelectedMaterialId = '';
      state.hxaiSelectedStudentId = '';
      state.hxaiCustomText = '';
      const payload = startDemoRole(role);
      applyWorkspace(payload);
      render();
      startDemoAdBlockMonitor();
      showToast(`Entered Zero-DB Demo Mode as ${payload.user.name} (${role.toUpperCase()}).`);
    };
  });

  document.querySelectorAll<HTMLElement>('[data-demo-switch-role]').forEach((el) => {
    el.onclick = () => {
      if (!state.isDemoMode) return;
      const role = (el.dataset.demoSwitchRole || 'admin') as DemoRoleChoice;
      state.activeClassId = null;
      state.teacherReviewStage = false;
      state.mobileDrawerOpen = false;
      state.notifPanelOpen = false;
      state.hxaiMessages = [];
      state.hxaiTeacherResult = null;
      state.hxaiSelectedMaterialId = '';
      state.hxaiSelectedStudentId = '';
      state.hxaiCustomText = '';
      const payload = switchDemoRole(role);
      applyWorkspace(payload);
      render();
      showToast(`Switched Demo view to ${payload.user.name}`);
    };
  });

  document.querySelectorAll<HTMLElement>('[data-dir-form-tab]').forEach((el) => {
    el.onclick = () => {
      const tab = el.dataset.dirFormTab;
      if (tab === 'bulk' || tab === 'single' || tab === 'passwords') {
        state.dirFormTab = tab;
        render();
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-toggle-user-active]').forEach((el) => {
    el.onclick = async () => {
      const userId = el.dataset.toggleUserActive;
      if (!userId) return;
      const res = await api(`/api/admin/users/${encodeURIComponent(userId)}/toggle-active`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      if (res.ok) {
        await reloadWorkspace();
        const nowActive = Boolean(res.data?.user?.isActive ?? res.data?.isActive);
        showToast(`${userId} marked ${nowActive ? 'Verified Active' : 'Pending Verification'}`);
      } else {
        showToast(res.data?.error || 'Could not update verification status');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-delete-user]').forEach((el) => {
    el.onclick = async () => {
      const userId = el.dataset.deleteUser;
      if (!userId || el.dataset.deleting === '1') return;
      el.dataset.deleting = '1';
      const row = el.closest('tr, .card-surface, .card-surface-3d');
      if (row) row.classList.add('card-deleting');
      const savedY = window.scrollY;
      const res = await api(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        state.directory = state.directory.filter((u) => u.id !== userId);
        await new Promise((r) => setTimeout(r, row ? 140 : 0));
        await reloadWorkspace();
        window.scrollTo(0, savedY);
        showToast(`User ${userId} deleted permanently`);
      } else {
        delete el.dataset.deleting;
        if (row) row.classList.remove('card-deleting');
        showToast(res.data?.error || 'Could not delete user');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-purge-class]').forEach((el) => {
    el.onclick = async () => {
      const className = el.dataset.purgeClass;
      if (!className) return;
      state.busyAction = 'purge-class';
      render();
      const res = await api(`/api/admin/classes/${encodeURIComponent(className)}/purge`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      state.busyAction = null;
      if (res.ok) {
        await reloadWorkspace();
        const count = res.data?.removedCount ?? res.data?.deletedCount ?? 0;
        showToast(`Removed ${count} account(s) from ${className}`);
      } else {
        render();
        showToast(res.data?.error || `Could not delete class ${className}`);
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-pick-suggested-subject]').forEach((el) => {
    el.onclick = () => {
      const subName = el.dataset.pickSuggestedSubject || '';
      const clsName = el.dataset.pickSuggestedClass || state.subjAssignClass || 'Nursery';
      const classChanged = clsName && clsName !== state.subjAssignClass;
      if (clsName) state.subjAssignClass = clsName;
      if (classChanged) {
        render();
      }
      const input = document.getElementById('create-subject-name-input') as HTMLInputElement | null;
      if (input && subName) {
        input.value = subName;
        input.focus({ preventScroll: true });
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-open-locked-module]').forEach((el) => {
    el.onclick = () => {
      const mod = LOCKED_MODULES.find((m) => m.id === el.dataset.openLockedModule);
      if (mod) {
        state.lockedModuleModal = mod;
        render();
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-analytics-mode]').forEach((el) => {
    el.onclick = () => {
      state.analyticsViewMode = el.dataset.analyticsMode as 'class' | 'student' | 'teacher';
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-analytics-class]').forEach((el) => {
    el.onclick = () => {
      state.analyticsClassFilter = el.dataset.analyticsClass!;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-pick-analytics-student]').forEach((el) => {
    el.onclick = () => {
      state.analyticsStudentId = el.dataset.pickAnalyticsStudent!;
      state.analyticsViewMode = 'student';
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-pick-analytics-teacher]').forEach((el) => {
    el.onclick = () => {
      state.analyticsTeacherId = el.dataset.pickAnalyticsTeacher!;
      state.analyticsViewMode = 'teacher';
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-open-teacher-analytics]').forEach((el) => {
    el.onclick = async () => {
      state.adminTab = 'analytics';
      state.analyticsViewMode = 'teacher';
      if (!state.yearAnalytics) {
        await fetchYearAnalytics();
      }
      render();
    };
  });

  const teacherSearchInput = document.querySelector<HTMLInputElement>('input[data-action="analytics-teacher-search"]');
  if (teacherSearchInput) {
    teacherSearchInput.oninput = (e) => {
      state.analyticsTeacherSearch = (e.target as HTMLInputElement).value;
      render();
    };
  }

  const selectTeacherEl = document.querySelector<HTMLSelectElement>('select[data-action="select-analytics-teacher"]');
  if (selectTeacherEl) {
    selectTeacherEl.onchange = (e) => {
      state.analyticsTeacherId = (e.target as HTMLSelectElement).value;
      render();
    };
  }

  document.querySelectorAll<HTMLElement>('[data-assign-incharge], [data-save-incharge]').forEach((el) => {
    el.onclick = async () => {
      const gradeCode = el.dataset.assignIncharge || el.dataset.saveIncharge!;
      const sel = document.getElementById(`incharge-select-${gradeCode}`) as HTMLSelectElement | null;
      const teacherId = sel?.value || '';
      if (!teacherId) return;
      const res = await api('/api/admin/incharge', {
        method: 'POST',
        body: JSON.stringify({ gradeCode, teacherId }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast(`Class Teacher updated for ${res.data.grade?.name || gradeCode}`);
      } else {
        showToast(res.data?.error || 'Could not update Class Teacher');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-inline-assign-incharge]').forEach((el) => {
    el.onclick = async () => {
      const sectionCode = el.dataset.inlineAssignIncharge!;
      const sel = document.getElementById(`inline-incharge-${sectionCode}`) as HTMLSelectElement | null;
      const teacherId = sel?.value || '';
      if (!teacherId) {
        showToast('Please select a teacher first');
        return;
      }
      const res = await api('/api/admin/incharge', {
        method: 'POST',
        body: JSON.stringify({ sectionCode, gradeCode: sectionCode, teacherId }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast(`Class Teacher assigned for ${res.data.section?.sectionLabel || sectionCode}`);
      } else {
        showToast(res.data?.error || 'Could not assign Class Teacher');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-toggle-free-teacher]').forEach((el) => {
    el.onclick = async () => {
      const teacherId = el.dataset.toggleFreeTeacher!;
      const isFree = el.dataset.nextFree === 'true';
      const res = await api('/api/admin/teachers/free-pool', {
        method: 'POST',
        body: JSON.stringify({ teacherId, isFree }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast(
          isFree
            ? `${teacherId} moved to Free / Reserve Teachers pool`
            : `${teacherId} returned to Active Rotation & auto-assigned`
        );
      } else {
        showToast(res.data?.error || 'Could not update Free Pool');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-finance-subtab]').forEach((el) => {
    el.onclick = () => {
      if (state.currentUser.role === 'admin' && state.adminTab !== 'fees') {
        state.adminTab = 'fees';
      }
      state.financeSubTab = (el.dataset.financeSubtab as PortalState['financeSubTab']) || 'challans';
      state.mobileDrawerOpen = false;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-toggle-sidebar-group]').forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const groupId = btn.dataset.toggleSidebarGroup;
      if (!groupId) return;
      const current = new Set(state.sidebarExpandedGroups || []);
      if (current.has(groupId)) {
        current.delete(groupId);
      } else {
        current.add(groupId);
      }
      state.sidebarExpandedGroups = Array.from(current);
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-sidebar-course-class]').forEach((btn) => {
    btn.onclick = () => {
      const cls = btn.dataset.sidebarCourseClass || 'All';
      state.adminTab = 'courses';
      state.courseClassFilter = cls;
      state.mobileDrawerOpen = false;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-sidebar-teacher-subject]').forEach((btn) => {
    btn.onclick = () => {
      const scId = btn.dataset.sidebarTeacherSubject || '';
      state.teacherTab = 'courses';
      state.teacherCourseSubTab = 'syllabus';
      state.courseClassFilter = scId || 'All';
      state.courseSelectedSubjectId = scId;
      state.mobileDrawerOpen = false;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-sidebar-student-subject]').forEach((btn) => {
    btn.onclick = () => {
      const scId = btn.dataset.sidebarStudentSubject || '';
      state.studentTab = 'courses';
      state.studentCourseSubTab = 'all';
      state.courseClassFilter = scId || 'All';
      state.mobileDrawerOpen = false;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-toggle-missing-banner]').forEach((btn) => {
    btn.onclick = () => {
      state.missingTeacherBannerExpanded = !state.missingTeacherBannerExpanded;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-dismiss-missing-banner]').forEach((btn) => {
    btn.onclick = () => {
      state.missingTeacherBannerDismissed = true;
      render();
    };
  });

  const jumpToCard = (targetId: string) => {
    const el = document.getElementById(targetId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    el.classList.remove('card-jump-highlight');
    void el.offsetWidth;
    el.classList.add('card-jump-highlight');
    setTimeout(() => el.classList.remove('card-jump-highlight'), 1300);
  };

  document.querySelectorAll<HTMLElement>('[data-open-teacher-att-sub]').forEach((el) => {
    el.onclick = () => {
      state.adminTab = 'overview';
      state.mobileDrawerOpen = false;
      render();
      setTimeout(() => jumpToCard('admin-teacher-attendance-section'), 60);
    };
  });

  document.querySelectorAll<HTMLElement>('[data-open-card-target]').forEach((el) => {
    el.onclick = () => {
      const targetId = el.dataset.openCardTarget || '';
      const tab = el.dataset.openCardTab;
      if (tab && state.currentUser.role === 'admin') {
        state.adminTab = tab as PortalState['adminTab'];
      }
      state.mobileDrawerOpen = false;
      render();
      if (targetId) {
        setTimeout(() => jumpToCard(targetId), 60);
      }
    };
  });

  document.querySelectorAll<HTMLSelectElement>('[data-action="fee-launch-class-filter"]').forEach((sel) => {
    sel.onchange = () => {
      state.feeLaunchClassFilter = sel.value || 'All';
      render();
    };
  });

  document.getElementById('teacher-att-window-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const startTime = String(fd.get('startTime') || '08:00');
    const endTime = String(fd.get('endTime') || '09:00');
    const reminderEnabled = form.querySelector<HTMLInputElement>('input[name="reminderEnabled"]')?.checked ?? true;
    state.busyAction = 'save-att-window';
    render();
    const res = await api('/api/admin/teacher-attendance-window', {
      method: 'POST',
      body: JSON.stringify({ startTime, endTime, reminderEnabled }),
    });
    state.busyAction = null;
    if (res.ok) {
      await reloadWorkspace();
      showToast(`Attendance window saved (${startTime} – ${endTime})`);
    } else {
      render();
      showToast(res.data?.error || 'Could not save attendance window');
    }
  });

  document.querySelectorAll<HTMLElement>('[data-action="remind-unmarked-teachers"]').forEach((el) => {
    el.onclick = async () => {
      if (state.busyAction === 'remind-teachers') return;
      state.busyAction = 'remind-teachers';
      render();
      const res = await api('/api/admin/teacher-attendance-remind', {
        method: 'POST',
        body: JSON.stringify({ dateKey: state.selectedDate || getTodayDateKey() }),
      });
      state.busyAction = null;
      if (res.ok) {
        await reloadWorkspace();
        showToast(`Reminder sent to ${res.data?.remindedCount ?? 0} unmarked teacher(s)`);
      } else {
        render();
        showToast(res.data?.error || 'Could not send reminders');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-scroll-to]').forEach((el) => {
    el.onclick = () => {
      const targetId = el.dataset.scrollTo;
      if (!targetId) return;
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  });

  document.querySelectorAll<HTMLElement>('[data-assign-cover-teacher]').forEach((el) => {
    el.onclick = async () => {
      const permanentTeacherId = el.dataset.assignCoverTeacher!;
      const sel = document.getElementById(`cover-pick-${permanentTeacherId}`) as HTMLSelectElement | null;
      const substituteTeacherId = sel?.value || '';
      if (!substituteTeacherId) {
        showToast('Please select an available teacher first');
        return;
      }
      const res = await api('/api/teacher/substitutions', {
        method: 'POST',
        body: JSON.stringify({
          permanentTeacherId,
          substituteTeacherId,
          startDate: state.selectedDate || getTodayDateKey(),
          durationDays: 1,
          reason: 'Daily Substitute Teacher',
        }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast('Substitute teacher assigned!');
      } else {
        showToast(res.data?.error || 'Could not assign substitute teacher');
      }
    };
  });

  document.getElementById('auto-fee-config-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const enabled = form.querySelector<HTMLInputElement>('input[name="enabled"]')?.checked ?? false;
    const autoLockOnOverdue = form.querySelector<HTMLInputElement>('input[name="autoLockOnOverdue"]')?.checked ?? true;
    state.busyAction = 'save-auto-fee';
    render();
    const res = await api('/api/admin/auto-fee-config', {
      method: 'POST',
      body: JSON.stringify({
        enabled,
        dayOfMonth: Number(fd.get('dayOfMonth') || 1),
        defaultTuitionFee: Number(fd.get('defaultTuitionFee') || 0),
        dueDateDaysAfter: Number(fd.get('dueDateDaysAfter') || 10),
        graceDays: Number(fd.get('graceDays') || 5),
        dailyFineRate: Number(fd.get('dailyFineRate') || 100),
        autoLockOnOverdue,
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      await reloadWorkspace();
      showToast('Automatic monthly fee settings saved!');
    } else {
      render();
      showToast(res.data?.error || 'Could not save auto-fee settings');
    }
  });

  document.getElementById('auto-salary-config-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const enabled = form.querySelector<HTMLInputElement>('input[name="enabled"]')?.checked ?? false;
    state.busyAction = 'save-auto-salary';
    render();
    const res = await api('/api/admin/auto-salary-config', {
      method: 'POST',
      body: JSON.stringify({
        enabled,
        dayOfMonth: Number(fd.get('dayOfMonth') || 1),
        paymentMode: String(fd.get('paymentMode') || 'Bank'),
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      await reloadWorkspace();
      showToast('Automatic teacher salary settings saved!');
    } else {
      render();
      showToast(res.data?.error || 'Could not save auto-pay salary settings');
    }
  });

  document.getElementById('default-salary-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    const defaultSalary = Number(fd.get('defaultSalary') || 0);
    state.busyAction = 'save-default-salary';
    render();
    const res = await api('/api/admin/salaries/set', {
      method: 'POST',
      body: JSON.stringify({ defaultSalary }),
    });
    state.busyAction = null;
    if (res.ok) {
      await reloadWorkspace();
      showToast(`Default monthly salary set to Rs. ${defaultSalary.toLocaleString()}`);
    } else {
      render();
      showToast(res.data?.error || 'Could not save default salary');
    }
  });

  document.querySelectorAll<HTMLElement>('[data-save-teacher-salary]').forEach((el) => {
    el.onclick = async () => {
      const teacherId = el.dataset.saveTeacherSalary!;
      const input = document.getElementById(`sal-input-${teacherId}`) as HTMLInputElement | null;
      const amount = Number(input?.value || 0);
      const res = await api('/api/admin/salaries/set', {
        method: 'POST',
        body: JSON.stringify({ teacherId, amount }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast(`Salary updated for ${teacherId}`);
      } else {
        showToast(res.data?.error || 'Could not save salary');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-pay-salary]').forEach((el) => {
    el.onclick = async () => {
      const teacherId = el.dataset.paySalary!;
      const monthKey = el.dataset.salaryMonth || state.salaryMonthFilter || getTodayDateKey().slice(0, 7);
      const input = document.getElementById(`sal-input-${teacherId}`) as HTMLInputElement | null;
      const amount = input ? Number(input.value || 0) : undefined;
      const res = await api('/api/admin/salaries/pay', {
        method: 'POST',
        body: JSON.stringify({ teacherId, monthKey, ...(amount ? { amount } : {}) }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast(`Salary marked paid for ${teacherId}`);
      } else {
        showToast(res.data?.error || 'Could not record salary payment');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-pay-all-salaries]').forEach((el) => {
    el.onclick = async () => {
      if (state.busyAction === 'pay-all-salaries') return;
      const monthKey = el.dataset.payAllSalaries || state.salaryMonthFilter || getTodayDateKey().slice(0, 7);
      state.busyAction = 'pay-all-salaries';
      render();
      const res = await api('/api/admin/salaries/pay-all', {
        method: 'POST',
        body: JSON.stringify({ monthKey }),
      });
      state.busyAction = null;
      if (res.ok) {
        await reloadWorkspace();
        showToast(`Paid ${res.data?.paidCount ?? 0} pending teacher salary/salaries!`);
      } else {
        render();
        showToast(res.data?.error || 'Could not process pending salaries');
      }
    };
  });

  const syncExpenseTitleField = (form: HTMLFormElement | null) => {
    if (!form) return;
    const catSel = form.querySelector<HTMLSelectElement>('select[name="category"]');
    const wrap = form.querySelector<HTMLElement>('[data-expense-title-wrap]');
    const titleInp = form.querySelector<HTMLInputElement>('input[name="title"]');
    if (!catSel || !wrap || !titleInp) return;
    const isOther = catSel.value === 'Other';
    wrap.classList.toggle('hidden', !isOther);
    titleInp.required = isOther;
  };

  const expenseAddForm = document.getElementById('finance-expense-form') as HTMLFormElement | null;
  if (expenseAddForm) {
    syncExpenseTitleField(expenseAddForm);
    expenseAddForm.querySelector<HTMLSelectElement>('select[name="category"]')?.addEventListener('change', () => {
      syncExpenseTitleField(expenseAddForm);
    });
    expenseAddForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.busyAction === 'finance-expense-add') return;
      const fd = new FormData(expenseAddForm);
      const category = String(fd.get('category') || 'Other');
      const rawTitle = String(fd.get('title') || '').trim();
      const title = category === 'Other' ? rawTitle : rawTitle || category;
      if (!title) {
        showToast('Please enter what was paid.');
        return;
      }
      state.busyAction = 'finance-expense-add';
      render();
      const res = await api('/api/coordination', {
        method: 'POST',
        body: JSON.stringify({
          action: 'expense-add',
          category,
          title,
          amount: Number(fd.get('amount') || 0),
          dateKey: String(fd.get('dateKey') || getTodayDateKey()),
          paymentMode: String(fd.get('paymentMode') || 'Cash'),
          notes: String(fd.get('notes') || '').trim() || undefined,
        }),
      });
      state.busyAction = null;
      if (res.ok) {
        await reloadWorkspace();
        showToast('Expense recorded!');
      } else {
        render();
        showToast(res.data?.error || 'Could not add expense');
      }
    });
  }

  document.querySelectorAll<HTMLInputElement>('[data-extract-expense-receipt]').forEach((input) => {
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const form = input.closest('form');
      try {
        showToast('Scanning receipt...');
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Could not read file'));
          reader.readAsDataURL(file);
        });
        const res = await api('/api/payments/extract-receipt', {
          method: 'POST',
          body: JSON.stringify({ dataUrl, mimeType: file.type, fileName: file.name }),
        });
        if (res.ok && form) {
          const notesInp = form.querySelector<HTMLInputElement>('input[name="notes"]');
          const modeSel = form.querySelector<HTMLSelectElement>('select[name="paymentMode"]');
          const parts: string[] = [];
          if (res.data?.bankName) parts.push(String(res.data.bankName));
          if (res.data?.transactionId) parts.push(`TRX #${res.data.transactionId}`);
          if (notesInp && parts.length > 0) notesInp.value = parts.join(' · ');
          if (modeSel && res.data?.bankName) modeSel.value = 'Online';
          showToast(parts.length > 0 ? 'Receipt details filled automatically!' : 'Receipt scanned — enter amount & details if needed.');
        } else {
          showToast(res.data?.error || 'Could not read receipt.');
        }
      } catch {
        showToast('Could not scan receipt file.');
      } finally {
        input.value = '';
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-open-edit-expense]').forEach((el) => {
    el.onclick = () => {
      state.editingExpenseId = el.dataset.openEditExpense || null;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="close-edit-expense-modal"]').forEach((el) => {
    el.onclick = () => {
      state.editingExpenseId = null;
      render();
    };
  });

  const editExpenseForm = document.getElementById('edit-expense-form') as HTMLFormElement | null;
  if (editExpenseForm) {
    syncExpenseTitleField(editExpenseForm);
    editExpenseForm.querySelector<HTMLSelectElement>('select[name="category"]')?.addEventListener('change', () => {
      syncExpenseTitleField(editExpenseForm);
    });
    editExpenseForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.busyAction === 'finance-expense-update') return;
      const expenseId = editExpenseForm.dataset.expenseId;
      if (!expenseId) return;
      const fd = new FormData(editExpenseForm);
      const category = String(fd.get('category') || 'Other');
      const rawTitle = String(fd.get('title') || '').trim();
      const title = category === 'Other' ? rawTitle : category;
      if (!title) {
        showToast('Please enter what was paid.');
        return;
      }
      state.busyAction = 'finance-expense-update';
      render();
      const res = await api('/api/coordination', {
        method: 'POST',
        body: JSON.stringify({
          action: 'expense-update',
          expenseId,
          category,
          title,
          amount: Number(fd.get('amount') || 0),
          dateKey: String(fd.get('dateKey') || getTodayDateKey()),
          paymentMode: String(fd.get('paymentMode') || 'Cash'),
          notes: String(fd.get('notes') || '').trim() || undefined,
        }),
      });
      state.busyAction = null;
      if (res.ok) {
        state.editingExpenseId = null;
        await reloadWorkspace();
        showToast('Expense updated!');
      } else {
        render();
        showToast(res.data?.error || 'Could not update expense');
      }
    });
  }

  document.querySelectorAll<HTMLElement>('[data-finance-expense-delete]').forEach((el) => {
    el.onclick = async () => {
      const expenseId = el.dataset.financeExpenseDelete!;
      const res = await api('/api/coordination', {
        method: 'POST',
        body: JSON.stringify({ action: 'expense-delete', expenseId }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast('Expense removed');
      } else {
        showToast(res.data?.error || 'Could not delete expense');
      }
    };
  });

  document.getElementById('create-section-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'create-section') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const gradeCode = String(fd.get('gradeCode') || state.sectionGradeFilter || '').trim();
    const sectionLetter = String(fd.get('sectionLetter') || '').trim().toUpperCase();
    const maxCapacity = Number(fd.get('maxCapacity') || 50);
    if (!sectionLetter) return;
    state.busyAction = 'create-section';
    render();
    const res = await api('/api/admin/sections/create', {
      method: 'POST',
      body: JSON.stringify({ gradeCode, sectionLetter, maxCapacity }),
    });
    state.busyAction = null;
    if (res.ok) {
      await reloadWorkspace();
      showToast(`Section ${sectionLetter} created for ${gradeCode}!`);
    } else {
      render();
      showToast(res.data?.error || 'Could not create section');
    }
  });

  document.getElementById('head-create-branch-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'create-branch') return;
    const fd = new FormData(e.target as HTMLFormElement);
    state.busyAction = 'create-branch';
    render();
    const res = await api('/api/head/campuses', {
      method: 'POST',
      body: JSON.stringify({
        branchName: String(fd.get('branchName') || '').trim(),
        branchCode: String(fd.get('branchCode') || '').trim() || undefined,
        principalName: String(fd.get('principalName') || '').trim(),
        adminId: String(fd.get('adminId') || '').trim(),
        adminPassword: String(fd.get('adminPassword') || '').trim(),
        maxStudents: Number(fd.get('maxStudents') || 0),
        maxTeachers: Number(fd.get('maxTeachers') || 0),
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      await loadHeadBranches();
      showToast('Branch campus & Principal login created!');
    } else {
      render();
      showToast(res.data?.error || 'Could not create branch campus');
    }
  });

  document.querySelectorAll<HTMLElement>('[data-action="auto-assign-faculty"]').forEach((el) => {
    el.onclick = async () => {
      if (state.busyAction === 'auto-assign-faculty') return;
      state.busyAction = 'auto-assign-faculty';
      render();
      const res = await api('/api/admin/auto-assign-faculty', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      state.busyAction = null;
      if (res.ok) {
        await reloadWorkspace();
        showToast(
          `Timetable filled for ${res.data.assignedInchargesCount || 0} class(es) and ${res.data.assignedPeriodSlotsCount || 0} periods (max ${res.data.maxLecturesPerTeacher}/${res.data.totalTeachingPeriods} per teacher)`
        );
      } else {
        render();
        showToast(res.data?.error || 'Could not auto-assign teachers & subjects');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-course-toggle-all]').forEach((el) => {
    el.onclick = () => {
      const checkAll = el.dataset.courseToggleAll === 'check';
      const form = document.getElementById('admin-assign-course-form');
      form
        ?.querySelectorAll<HTMLInputElement>('input[name="targetStudentIds"]')
        .forEach((cb) => {
          cb.checked = checkAll;
        });
    };
  });

  document.querySelectorAll<HTMLElement>('[data-subject-grade]').forEach((el) => {
    el.onclick = () => {
      state.subjectGradeFilter = el.dataset.subjectGrade!;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-delete-subject]').forEach((el) => {
    el.onclick = async () => {
      const id = el.dataset.deleteSubject!;
      if (!id || el.dataset.deleting === '1') return;
      el.dataset.deleting = '1';
      const row = el.closest('tr, .card-surface, .card-surface-3d');
      if (row) row.classList.add('card-deleting');
      const savedY = window.scrollY;
      const res = await api(`/api/admin/subjects/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        state.subjectClasses = state.subjectClasses.filter((s) => s.id !== id);
        await new Promise((r) => setTimeout(r, row ? 140 : 0));
        await reloadWorkspace();
        window.scrollTo(0, savedY);
        showToast('Subject removed');
      } else {
        delete el.dataset.deleting;
        if (row) row.classList.remove('card-deleting');
        showToast(res.data?.error || 'Could not remove subject');
      }
    };
  });

  const syncNotifHeaderCountersInPlace = () => {
    const unreadTotal = state.notifications.filter((n) => !n.read).length;
    const heading = document.querySelector<HTMLElement>('[data-notif-unread-heading]');
    if (heading) heading.textContent = `Notifications (${unreadTotal} unread)`;
    const markAllBtn = document.querySelector<HTMLElement>('[data-action="mark-all-read"]');
    if (markAllBtn && unreadTotal === 0) {
      markAllBtn.style.display = 'none';
    }
    const badge = document.querySelector<HTMLElement>('[data-notif-unread-badge]');
    if (badge) {
      if (unreadTotal <= 0) {
        badge.remove();
      } else {
        badge.textContent = unreadTotal > 9 ? '9+' : String(unreadTotal);
      }
    }
    document.querySelectorAll<HTMLElement>('[data-notif-tab-count]').forEach((cntEl) => {
      const tab = cntEl.dataset.notifTabCount || '';
      const role = state.currentUser.role;
      let count = state.notifications.length;
      if (role === 'teacher') {
        const isStu = (n: (typeof state.notifications)[number]) => {
          const sr = String((n as any).senderRole || '').toLowerCase();
          if (sr === 'student') return true;
          if (sr === 'admin' || sr === 'coordinator' || sr === 'vice_principal' || sr === 'finance') return false;
          const t = `${n.title || ''} ${n.message || ''}`.toLowerCase();
          return t.includes('student') || t.includes('assignment submission') || t.includes('submitted work');
        };
        count = state.notifications.filter((n) => (tab === 'student' ? isStu(n) : !isStu(n))).length;
      } else if (tab !== 'all') {
        count = state.notifications.filter((n) => {
          const titleLower = (n.title || '').toLowerCase();
          const msgLower = (n.message || '').toLowerCase();
          if (tab === 'teacher') return titleLower.includes('teacher') || msgLower.includes('teacher') || (n as any).senderRole === 'teacher';
          if (tab === 'student') return titleLower.includes('student') || msgLower.includes('student') || (n as any).senderRole === 'student';
          if (tab === 'queries') return titleLower.includes('query') || titleLower.includes('support') || titleLower.includes('fee') || titleLower.includes('leave') || msgLower.includes('query') || msgLower.includes('question') || titleLower.includes('attendance');
          return true;
        }).length;
      }
      cntEl.textContent = String(count);
    });
  };

  const deleteNotificationWithSlide = (id: string) => {
    if (!id) return;
    const rows = Array.from(document.querySelectorAll<HTMLElement>(`[data-notif-row="${CSS.escape(id)}"]`));
    if (rows.some((r) => r.dataset.deleting === '1')) return;

    state.notifications = state.notifications.filter((n) => n.id !== id);
    if (state.isAuthenticated && !state.isDemoMode) {
      try {
        const cached = loadCachedWorkspaceForRememberedUser();
        if (cached?.workspace) {
          cached.workspace.notifications = state.notifications;
          cacheWorkspaceLocally(cached);
        }
      } catch {
        // ignore
      }
    }
    syncNotifHeaderCountersInPlace();

    if (rows.length === 0) {
      void api(`/api/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });
      return;
    }

    rows.forEach((row) => {
      row.dataset.deleting = '1';
      const card = row.querySelector<HTMLElement>('[data-notif-swipe-card]');
      const startH = row.getBoundingClientRect().height || row.offsetHeight;
      row.style.height = `${startH}px`;
      row.style.overflow = 'hidden';
      void row.offsetHeight;
      row.classList.add('is-deleting');
      if (card) {
        card.style.transition = 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease';
        card.style.transform = 'translate3d(-108%, 0, 0)';
        card.style.opacity = '0';
      }
      window.requestAnimationFrame(() => {
        row.style.height = '0px';
        row.style.opacity = '0';
        row.style.borderBottomWidth = '0px';
      });
      window.setTimeout(() => {
        const parentBody = row.parentElement;
        row.remove();
        if (parentBody && parentBody.querySelectorAll('[data-notif-row]').length === 0) {
          const isTeacherList = parentBody.dataset.notifListBody === 'teacher';
          parentBody.innerHTML = `<div class="${isTeacherList ? 'p-8' : 'p-10'} text-center text-xs text-slate-500">No notifications here right now.</div>`;
        }
      }, 235);
    });

    void api(`/api/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });
  };

  document.querySelectorAll<HTMLElement>('[data-mark-notif-read]').forEach((el) => {
    el.onclick = (e) => {
      e.stopPropagation();
      const id = el.dataset.markNotifRead;
      if (!id) return;
      state.notifications = state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
      const row = el.closest<HTMLElement>('[data-notif-row]');
      if (row) {
        row.querySelectorAll<HTMLElement>('.bg-amber-500').forEach((dot) => dot.remove());
        el.outerHTML = '<span class="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">Read</span>';
      } else {
        render();
      }
      syncNotifHeaderCountersInPlace();
      void api(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
    };
  });

  document.querySelectorAll<HTMLElement>('[data-delete-notif]').forEach((el) => {
    el.onclick = (e) => {
      e.stopPropagation();
      const id = el.dataset.deleteNotif!;
      deleteNotificationWithSlide(id);
    };
  });

  document.querySelectorAll<HTMLElement>('[data-notif-swipe-card]').forEach((card) => {
    const id = card.dataset.notifSwipeCard || '';
    if (!id) return;
    let startX = 0;
    let startY = 0;
    let deltaX = 0;
    let dragging = false;
    let horizontalLocked = false;
    let lastTouchMs = 0;

    const onStart = (x: number, y: number) => {
      const row = card.closest<HTMLElement>('.notif-swipe-row');
      if (row?.dataset.deleting === '1') return;
      startX = x;
      startY = y;
      deltaX = 0;
      dragging = true;
      horizontalLocked = false;
      card.classList.add('is-dragging');
    };

    const onMove = (x: number, y: number, preventDefault?: () => void) => {
      if (!dragging) return;
      const dx = x - startX;
      const dy = y - startY;
      if (!horizontalLocked) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
          dragging = false;
          card.classList.remove('is-dragging');
          return;
        }
        if (dx < -10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          horizontalLocked = true;
          card.closest('.notif-swipe-row')?.classList.add('is-swiping');
        }
      }
      if (horizontalLocked) {
        preventDefault?.();
        deltaX = Math.min(0, dx);
        card.style.transform = `translate3d(${deltaX}px, 0, 0)`;
      }
    };

    const onEnd = () => {
      if (!dragging) return;
      dragging = false;
      card.classList.remove('is-dragging');
      const row = card.closest<HTMLElement>('.notif-swipe-row');
      if (row?.dataset.deleting === '1') return;
      if (deltaX <= -72) {
        card.dataset.swiped = '1';
        deleteNotificationWithSlide(id);
      } else {
        if (Math.abs(deltaX) > 10) {
          card.dataset.swiped = '1';
          window.setTimeout(() => {
            delete card.dataset.swiped;
          }, 260);
        }
        card.style.transform = '';
        row?.classList.remove('is-swiping');
      }
    };

    card.addEventListener(
      'touchstart',
      (e) => {
        lastTouchMs = Date.now();
        if ((e.target as HTMLElement)?.closest('button')) return;
        const t = e.touches[0];
        if (t) onStart(t.clientX, t.clientY);
      },
      { passive: true }
    );
    card.addEventListener(
      'touchmove',
      (e) => {
        const t = e.touches[0];
        if (t) onMove(t.clientX, t.clientY, () => {
          if (e.cancelable) e.preventDefault();
        });
      },
      { passive: false }
    );
    card.addEventListener('touchend', () => {
      lastTouchMs = Date.now();
      onEnd();
    });
    card.addEventListener('touchcancel', onEnd);

    card.addEventListener('mousedown', (e) => {
      if (Date.now() - lastTouchMs < 650) return;
      if (e.button !== 0 || (e.target as HTMLElement)?.closest('button')) return;
      onStart(e.clientX, e.clientY);
      const handleWinMove = (me: MouseEvent) => onMove(me.clientX, me.clientY);
      const handleWinUp = () => {
        window.removeEventListener('mousemove', handleWinMove);
        window.removeEventListener('mouseup', handleWinUp);
        onEnd();
      };
      window.addEventListener('mousemove', handleWinMove);
      window.addEventListener('mouseup', handleWinUp);
    });
  });

  document.querySelectorAll<HTMLElement>('[data-open-notif-tab]').forEach((card) => {
    card.onclick = async (e) => {
      if (
        card.dataset.swiped === '1' ||
        (e.target as HTMLElement)?.closest('[data-mark-notif-read],[data-delete-notif]')
      ) {
        return;
      }
      const id = card.dataset.openNotifId || '';
      const tab = card.dataset.openNotifTab || '';
      if (id) {
        void api(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
        state.notifications = state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
      }
      state.notifPanelOpen = false;
      if (tab) {
        if (state.currentUser.role === 'admin') {
          state.adminTab = tab as AdminTab;
          if (tab === 'exams') state.adminExamSubTab = 'results';
        } else if (state.currentUser.role === 'teacher') {
          state.teacherTab = tab as TeacherTab;
        } else if (state.currentUser.role === 'student') {
          state.studentTab = tab as StudentTab;
        }
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="clear-remembered-login"]').forEach((el) => {
    el.onclick = () => {
      clearRememberedLogin();
      void clearDeviceUserInServiceWorker();
      const desktopBridge = (window as unknown as {
        markitDesktop?: {
          registerDeviceNotifications?: (payload: {
            deviceId: string;
            userId: string;
            apiBaseUrl: string;
            schoolLogoUrl?: string;
          }) => Promise<void>;
        };
      }).markitDesktop;
      void desktopBridge?.registerDeviceNotifications?.({
        deviceId: state.deviceId,
        userId: '',
        apiBaseUrl: getConfiguredApiBaseUrl(),
        schoolLogoUrl: '',
      });
      state.loginUserId = '';
      render();
      showToast('Switched account — enter a new ID to sign in.');
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="enable-device-push"]').forEach((el) => {
    el.onclick = async () => {
      const res = await subscribeToWebPush(getConfiguredApiBaseUrl(), authToken, state.deviceId);
      if (state.isAuthenticated) {
        await bindActiveDeviceUser(state.currentUser.id, state.currentUser.role);
      }
      render();
      showToast(
        res.ok
          ? res.permission === 'granted'
            ? 'Device notifications & vibration enabled!'
            : 'Please tap Allow on the Android notification prompt.'
          : res.error || 'Could not enable push notifications.'
      );
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="test-device-push"]').forEach((el) => {
    el.onclick = async () => {
      const logoIcon = resolveAndroidNotificationLogo(
        state.currentUser.schoolId,
        state.schoolLogo || state.currentUser.schoolLogo,
        getConfiguredApiBaseUrl()
      );
      const clientLocalTime = getClientLocalTime();
      await triggerDeviceNotification(
        `${state.currentUser.schoolName || state.currentUser.campusName || 'School'} · Test Alert`,
        `Alerts, school logo icon & vibration are active (${clientLocalTime}).`,
        `markit-test-${Date.now()}`,
        logoIcon
      );
      if (authToken && state.isOnline && !state.isDemoMode) {
        const res = await api('/api/push/test', {
          method: 'POST',
          body: JSON.stringify({ deviceId: state.deviceId, clientLocalTime }),
        });
        if (!res.ok) {
          showToast(res.data?.error || 'Could not send server test notification.');
          return;
        }
      }
      showToast('Test notification sent with vibration & school logo!');
    };
  });

  document.querySelectorAll<HTMLElement>('[data-notif-tab]').forEach((btn) => {
    btn.onclick = () => {
      state.notifFilterTab = (btn.getAttribute('data-notif-tab') as any) || 'all';
      render();
    };
  });
  const notifSearchInput = document.querySelector<HTMLInputElement>('[data-notif-search-id]');
  if (notifSearchInput) {
    notifSearchInput.oninput = () => {
      state.notifSearchId = notifSearchInput.value;
      render();
    };
  }

  document.querySelectorAll<HTMLElement>('[data-approve-reset]').forEach((el) => {
    el.onclick = async () => {
      const reqId = el.dataset.approveReset!;
      const customInput = document.getElementById(`reset-custom-${reqId}`) as HTMLInputElement | null;
      const newPassword = customInput?.value.trim() || undefined;
      const res = await api(`/api/admin/password-resets/${encodeURIComponent(reqId)}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ action: 'approve', newPassword }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast(`Approved reset · Password set to ${res.data.issuedPassword || 'academy123'}`);
      } else {
        showToast(res.data?.error || 'Could not approve reset');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-reject-reset]').forEach((el) => {
    el.onclick = async () => {
      const reqId = el.dataset.rejectReset!;
      const res = await api(`/api/admin/password-resets/${encodeURIComponent(reqId)}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ action: 'reject' }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast('Password reset declined');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-copy-cred]').forEach((el) => {
    el.onclick = async () => {
      const text = el.dataset.copyCred || '';
      try {
        await navigator.clipboard.writeText(text);
        showToast(`Copied: ${text}`);
      } catch {
        showToast(text);
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-date-chip]').forEach((el) => {
    el.onclick = async () => {
      state.selectedDate = el.dataset.dateChip!;
      ws?.send(JSON.stringify({ type: 'set-date', dateKey: state.selectedDate }));
      await reloadWorkspace();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-nudge-class]').forEach((el) => {
    el.onclick = async () => {
      if (el.dataset.pending === '1') return;
      el.dataset.pending = '1';
      try {
        await api(`/api/admin/nudge/${el.dataset.nudgeClass}`, {
          method: 'POST',
          body: JSON.stringify({ dateKey: state.selectedDate }),
        });
        showToast('Reminder sent to Class Teacher');
      } finally {
        delete el.dataset.pending;
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-notify-guardian]').forEach((el) => {
    el.onclick = async () => {
      if (el.dataset.pending === '1') return;
      el.dataset.pending = '1';
      try {
        await api(`/api/admin/watchlist/${el.dataset.notifyGuardian}/notify`, { method: 'POST' });
        await reloadWorkspace();
        showToast('Parent notified');
      } finally {
        delete el.dataset.pending;
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-class-filter]').forEach((el) => {
    el.onclick = () => {
      state.classStatusFilter = el.dataset.classFilter as 'all' | 'marked' | 'pending';
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-inspect-class]').forEach((el) => {
    el.onclick = () => {
      state.inspectingClassId = el.dataset.inspectClass || null;
      state.inspectStudentSearch = '';
      state.inspectStatusFilter = 'all';
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-inspect-status]').forEach((el) => {
    el.onclick = () => {
      state.inspectStatusFilter = (el.dataset.inspectStatus as 'all' | 'P' | 'A' | 'L') || 'all';
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-grade-filter]').forEach((el) => {
    el.onclick = () => {
      state.gradeFilter = el.dataset.gradeFilter!;
      state.dirPageSize = 200;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-bulk-excel]').forEach((el) => {
    el.onclick = async () => {
      const cls = el.dataset.bulkExcel!;
      const res = await api('/api/admin/bulk-activate', {
        method: 'POST',
        body: JSON.stringify({ className: cls, reissueAll: true }),
      });
      if (res.ok && Array.isArray(res.data.issued) && res.data.issued.length > 0) {
        const rows = ['Student ID,Student Name,Class,Assigned Password,Portal URL'];
        res.data.issued.forEach((item: { id: string; name: string; className: string; password: string }) => {
          rows.push(`${item.id},"${item.name}",${item.className},${item.password},${window.location.origin}/student`);
        });
        downloadExcelCsv(`${cls.replace(/\s+/g, '_')}_Credentials.csv`, rows);
        await reloadWorkspace();
        showToast(`Excel sheet downloaded for ${res.data.issued.length} students`);
      } else {
        showToast(`No students found in ${cls}`);
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-promote-class]').forEach((el) => {
    el.onclick = async () => {
      const res = await api('/api/admin/promote-class', {
        method: 'POST',
        body: JSON.stringify({ fromClassName: el.dataset.promoteClass }),
      });
      await reloadWorkspace();
      showToast(res.ok ? `Moved ${res.data.promotedCount} students to next class` : res.data?.error || 'Failed');
    };
  });

  document.querySelectorAll<HTMLElement>('[data-open-pwd-modal]').forEach((el) => {
    el.onclick = () => {
      const targetId = el.dataset.openPwdModal;
      const found = state.directory.find((u) => u.id === targetId);
      if (found) {
        state.passwordModalUser = {
          id: found.id,
          name: found.name,
          className: found.className,
          currentPassword: found.assignedPassword,
        };
        render();
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-reset-pwd-default]').forEach((el) => {
    el.onclick = async () => {
      const targetId = el.dataset.resetPwdDefault;
      if (!targetId) return;
      state.busyAction = 'single-pwd';
      render();
      const res = await api(`/api/admin/users/${encodeURIComponent(targetId)}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      state.busyAction = null;
      if (res.ok && res.data) {
        state.passwordModalUser = null;
        state.issuedCred = {
          id: res.data.user.id,
          name: res.data.user.name,
          className: res.data.user.className,
          password: res.data.issuedPassword,
        };
        await reloadWorkspace();
        showToast(`Password reset for ${res.data.user.id}: ${res.data.issuedPassword}`);
      } else {
        render();
        showToast(res.data?.error || 'Could not reset password');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-reset-pwd]').forEach((el) => {
    el.onclick = async () => {
      const res = await api(`/api/admin/users/${el.dataset.resetPwd}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      if (res.ok) {
        state.issuedCred = {
          id: res.data.user.id,
          name: res.data.user.name,
          className: res.data.user.className,
          password: res.data.issuedPassword,
        };
        await reloadWorkspace();
        showToast(`Password reset for ${res.data.user.id}: ${res.data.issuedPassword}`);
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-audit-filter]').forEach((el) => {
    el.onclick = () => {
      state.auditFilter = el.dataset.auditFilter as PortalState['auditFilter'];
      render();
    };
  });

  document.querySelectorAll<HTMLButtonElement>('[data-approve-leave],[data-reject-leave]').forEach(el=>{
    el.onclick=async ev=>{
      ev.preventDefault();
      const id=el.dataset.approveLeave||el.dataset.rejectLeave;
      if(!id||el.disabled)return;
      const status=el.dataset.approveLeave?'Approved':'Rejected';
      const row=state.leaveRequests.find(l=>l.id===id);
      const buttons=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-approve-leave],[data-reject-leave]')).filter(b=>(b.dataset.approveLeave||b.dataset.rejectLeave)===id);
      buttons.forEach(b=>b.disabled=true);
      const send=()=>api('/api/leaves/'+encodeURIComponent(id)+'/status',{method:'POST',body:JSON.stringify({status})});
      let res=await send();
      if(res.networkError&&navigator.onLine){await new Promise(resolve=>setTimeout(resolve,700));res=await send()}
      if(res.ok&&res.data?.leaveRequest){
        if(row)Object.assign(row,res.data.leaveRequest);
        render();showToast(status==='Approved'?'Approved · Attendance marked L':'Leave declined');
        await reloadWorkspace();
      }else{
        buttons.forEach(b=>b.disabled=false);showToast(res.data?.error||'Leave was not confirmed.');
        if(res.status===409)await reloadWorkspace();
      }
    };
  });
  document.querySelectorAll<HTMLElement>('[data-ack-audit]').forEach((el) => {
    el.onclick = async () => {
      await api(`/api/admin/audits/${el.dataset.ackAudit}/ack`, { method: 'POST' });
      await reloadWorkspace();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-open-class]').forEach((el) => {
    el.onclick = () => {
      state.activeClassId = el.dataset.openClass!;
      state.teacherReviewStage = false;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-batch-class]').forEach((el) => {
    el.onclick = async () => {
      if (state.currentUser.role !== 'admin' && state.selectedDate < getTodayDateKey()) {
        showToast('Previous day attendance is locked.');
        return;
      }
      if (state.currentUser.role !== 'admin') {
        const off = isDateOffDay(state.selectedDate, state.workingSchedule);
        if (off.isOff) {
          showToast(`Off Day (${off.reason || 'Holiday'}) — Attendance is paused.`);
          return;
        }
      }
      if (
        state.currentUser.role === 'teacher' &&
        !state.teacherAttendance.some(
          (r) => r.teacherId.toLowerCase() === state.currentUser.id.toLowerCase()
        )
      ) {
        showToast('Please mark your own attendance first.');
        return;
      }
      const classId = el.dataset.batchClass!;
      const status = el.dataset.batchStatus as AttendanceStatus;
      const clientLocalTime = getClientLocalTime();
      const out = await callOrQueueMutation(
        'Batch attendance',
        '/api/teacher/attendance/batch',
        { classId, status, dateKey: state.selectedDate, clientLocalTime },
        () => {
          state.classes = state.classes.map((c) =>
            c.id === classId
              ? {
                  ...c,
                  submittedTime: clientLocalTime,
                  students: c.students.map((s) => (s.acceptedLeaveLocked ? s : { ...s, status })),
                }
              : c
          );
        }
      );
      if (!out.queued) {
        if (!out.ok && out.data?.error) showToast(out.data.error);
        await reloadWorkspace();
      } else {
        render();
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-mark-student]').forEach((el) => {
    el.onclick = async () => {
      if (state.currentUser.role !== 'admin' && state.selectedDate < getTodayDateKey()) {
        showToast('Previous day attendance is locked.');
        return;
      }
      if (state.currentUser.role !== 'admin') {
        const off = isDateOffDay(state.selectedDate, state.workingSchedule);
        if (off.isOff) {
          showToast(`Off Day (${off.reason || 'Holiday'}) — Attendance is paused.`);
          return;
        }
      }
      if (
        state.currentUser.role === 'teacher' &&
        !state.teacherAttendance.some(
          (r) => r.teacherId.toLowerCase() === state.currentUser.id.toLowerCase()
        )
      ) {
        showToast('Please mark your own attendance first.');
        return;
      }
      const studentId = el.dataset.markStudent!;
      const classId = state.activeClassId!;
      const activeCls = state.classes.find((c) => c.id === classId);
      const stu = activeCls?.students.find((s) => s.id === studentId);
      if (stu?.acceptedLeaveLocked) {
        showToast('Student has an Accepted Leave on this date and cannot be modified.');
        return;
      }
      const status = el.dataset.markStatus as AttendanceStatus;
      if (status === 'L') {
        const savedScrollY = window.scrollY;
        state.leaveModalStudentId = studentId;
        render();
        window.scrollTo({ top: savedScrollY });
        return;
      }
      const clientLocalTime = getClientLocalTime();
      const out = await callOrQueueMutation(
        `Mark ${studentId}`,
        '/api/teacher/attendance/student',
        { classId, studentId, status, dateKey: state.selectedDate, clientLocalTime },
        () => {
          state.classes = state.classes.map((c) =>
            c.id === classId
              ? {
                  ...c,
                  submittedTime: clientLocalTime,
                  students: c.students.map((s) =>
                    s.id === studentId ? { ...s, status, leaveReason: undefined } : s
                  ),
                }
              : c
          );
        }
      );
      if (!out.queued) {
        if (!out.ok && out.data?.error) showToast(out.data.error);
        await reloadWorkspace();
      } else {
        render();
      }
    };
  });

  const submitStudentLeaveReason = async (studentId: string, leaveReason: string) => {
    const savedScrollY = window.scrollY;
    const classId = state.activeClassId!;
    const clientLocalTime = getClientLocalTime();
    state.leaveModalStudentId = null;
    const out = await callOrQueueMutation(
      `Leave mark ${studentId}`,
      '/api/teacher/attendance/student',
      { classId, studentId, status: 'L', leaveReason, dateKey: state.selectedDate, clientLocalTime },
      () => {
        state.classes = state.classes.map((c) =>
          c.id === classId
            ? {
                ...c,
                submittedTime: clientLocalTime,
                students: c.students.map((s) =>
                  s.id === studentId ? { ...s, status: 'L', leaveReason } : s
                ),
              }
            : c
        );
      }
    );
    if (!out.queued) {
      if (!out.ok && out.data?.error) showToast(out.data.error);
      await reloadWorkspace();
    } else {
      render();
    }
    window.scrollTo({ top: savedScrollY });
  };

  document.querySelectorAll<HTMLElement>('[data-mark-leave-reason]').forEach((el) => {
    el.onclick = async () => {
      if (state.currentUser.role !== 'admin' && state.selectedDate < getTodayDateKey()) {
        showToast('Previous day attendance is locked.');
        return;
      }
      const leaveReason = el.dataset.markLeaveReason!;
      const studentId = el.dataset.studentId!;
      if (leaveReason.toLowerCase() === 'other') {
        const wrap = document.getElementById('leave-custom-reason-wrap');
        const input = document.getElementById('leave-custom-reason-input') as HTMLInputElement | null;
        if (wrap) {
          wrap.classList.remove('hidden');
          input?.focus({ preventScroll: true });
          return;
        }
      }
      await submitStudentLeaveReason(studentId, leaveReason);
    };
  });

  document.querySelectorAll<HTMLElement>('[data-apply-custom-leave]').forEach((el) => {
    el.onclick = async () => {
      const studentId = el.dataset.applyCustomLeave!;
      const input = document.getElementById('leave-custom-reason-input') as HTMLInputElement | null;
      const customReason = input?.value?.trim();
      if (!customReason) {
        showToast('Please enter a custom leave reason.');
        input?.focus({ preventScroll: true });
        return;
      }
      await submitStudentLeaveReason(studentId, customReason);
    };
  });

  document.querySelectorAll<HTMLElement>('[data-mark-absent-instead]').forEach((el) => {
    el.onclick = async () => {
      const savedScrollY = window.scrollY;
      const studentId = el.dataset.markAbsentInstead!;
      const classId = state.activeClassId!;
      const clientLocalTime = getClientLocalTime();
      state.leaveModalStudentId = null;
      const out = await callOrQueueMutation(
        `Mark ${studentId}`,
        '/api/teacher/attendance/student',
        { classId, studentId, status: 'A', dateKey: state.selectedDate, clientLocalTime },
        () => {
          state.classes = state.classes.map((c) =>
            c.id === classId
              ? {
                  ...c,
                  submittedTime: clientLocalTime,
                  students: c.students.map((s) =>
                    s.id === studentId ? { ...s, status: 'A', leaveReason: undefined } : s
                  ),
                }
              : c
          );
        }
      );
      if (!out.queued) {
        if (!out.ok && out.data?.error) showToast(out.data.error);
        await reloadWorkspace();
      } else {
        render();
      }
      window.scrollTo({ top: savedScrollY });
    };
  });

  document.querySelectorAll<HTMLElement>('[data-close-leave-sheet]').forEach((el) => {
    el.onclick = () => {
      const savedScrollY = window.scrollY;
      state.leaveModalStudentId = null;
      render();
      window.scrollTo({ top: savedScrollY });
    };
  });

  const leaveFloatingBackdrop = document.getElementById('student-leave-floating-modal');
  if (leaveFloatingBackdrop) {
    leaveFloatingBackdrop.onclick = (ev) => {
      if (ev.target === leaveFloatingBackdrop) {
        const savedScrollY = window.scrollY;
        state.leaveModalStudentId = null;
        render();
        window.scrollTo({ top: savedScrollY });
      }
    };
  }

  document.querySelectorAll<HTMLElement>('[data-submit-class]').forEach((el) => {
    el.onclick = async () => {
      if (state.currentUser.role !== 'admin' && state.selectedDate < getTodayDateKey()) {
        showToast('Previous day attendance is locked.');
        return;
      }
      const classId = el.dataset.submitClass!;
      const clientLocalTime = getClientLocalTime();
      state.busyAction = 'submit-class';
      render();
      const out = await callOrQueueMutation(
        `Save class attendance`,
        '/api/teacher/attendance/submit',
        { classId, dateKey: state.selectedDate, clientLocalTime },
        () => {
          state.classes = state.classes.map((c) =>
            c.id === classId ? { ...c, status: 'marked', submittedTime: clientLocalTime } : c
          );
          state.activeClassId = null;
          state.teacherReviewStage = false;
        }
      );
      state.busyAction = null;
      if (!out.queued && out.ok) {
        state.activeClassId = null;
        state.teacherReviewStage = false;
        await reloadWorkspace();
        showToast(`Attendance saved at ${clientLocalTime} & Principal notified!`);
      } else {
        if (!out.queued && !out.ok && out.data?.error) showToast(out.data.error);
        render();
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-onboarding-dot]').forEach((el) => {
    el.onclick = () => {
      const idx = Number(el.dataset.onboardingDot);
      if (!Number.isNaN(idx)) {
        state.onboardingSlide = Math.max(0, Math.min(3, idx));
        render();
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-post-onboard-dot]').forEach((el) => {
    el.onclick = () => {
      const idx = Number(el.dataset.postOnboardDot);
      if (!Number.isNaN(idx)) {
        state.postLoginSlide = Math.max(0, idx);
        render();
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-leave-preset]').forEach((el) => {
    el.onclick = () => {
      const dateStr = el.dataset.leavePreset;
      if (!dateStr) return;
      const form = document.getElementById('student-leave-form') as HTMLFormElement | null;
      const fromInput = form?.querySelector<HTMLInputElement>('input[name="fromDate"]');
      const toInput = form?.querySelector<HTMLInputElement>('input[name="toDate"]');
      if (fromInput) fromInput.value = dateStr;
      if (toInput) toInput.value = dateStr;
    };
  });



  document.getElementById('swap-incharge-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    const codeA = String(fd.get('codeA') || '').trim();
    const codeB = String(fd.get('codeB') || '').trim();
    if (!codeA || !codeB) return;
    state.busyAction = 'swap-incharge';
    render();
    const res = await api('/api/admin/incharge/swap', {
      method: 'POST',
      body: JSON.stringify({ codeA, codeB }),
    });
    state.busyAction = null;
    if (res.ok) {
      await reloadWorkspace();
      showToast(`Swapped Class Teachers (${codeA} ↔ ${codeB})`);
    } else {
      render();
      showToast(res.data?.error || 'Could not swap class teachers');
    }
  });

  document.querySelectorAll<HTMLElement>('[data-toggle-section]').forEach((el) => {
    el.onclick = async () => {
      const gradeCode = el.dataset.toggleSection;
      const sectionLetter = el.dataset.sectionLetter;
      const active = el.dataset.nextActive === 'true';
      if (!gradeCode || !sectionLetter) return;
      const res = await api('/api/admin/sections', {
        method: 'POST',
        body: JSON.stringify({ gradeCode, sectionLetter, active }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast(`Section ${sectionLetter} ${active ? 'enabled' : 'disabled'}`);
      } else {
        showToast(res.data?.error || 'Could not update section');
      }
    };
  });

  document.querySelectorAll<HTMLSelectElement>('[data-student-section]').forEach((el) => {
    el.onchange = async () => {
      const studentId = el.dataset.studentSection;
      const sectionLetter = el.value;
      if (!studentId || !sectionLetter) return;
      const res = await api('/api/admin/students/assign-section', {
        method: 'POST',
        body: JSON.stringify({ studentId, sectionLetter }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast(`${studentId} moved to Section ${res.data.sectionCode}`);
      } else {
        showToast(res.data?.error || 'Could not assign section');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-reset-account]').forEach((el) => {
    el.onclick = async () => {
      const targetId = el.dataset.resetAccount;
      if (!targetId) return;
      const res = await api(`/api/admin/users/${encodeURIComponent(targetId)}/reset-account`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      if (res.ok && res.data) {
        state.issuedCred = {
          id: res.data.user.id,
          name: res.data.user.name || '(Blank — Reset ID)',
          className: res.data.user.className || '',
          password: res.data.issuedPassword,
        };
        await reloadWorkspace();
        showToast(`ID ${res.data.user.id} wiped & reset (Password: ${res.data.issuedPassword})`);
      } else {
        showToast(res.data?.error || 'Could not reset ID');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-edit-timetable-slot]').forEach((el) => {
    el.onclick = () => {
      const slotId = el.dataset.editTimetableSlot;
      const found = state.timetableSlots.find((t) => t.id === slotId);
      if (found) {
        state.editingTimetableSlot = found;
        state.timetableModalOpen = true;
        render();
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-delete-timetable-slot]').forEach((el) => {
    el.onclick = async () => {
      const slotId = el.dataset.deleteTimetableSlot;
      if (!slotId || el.dataset.deleting === '1') return;
      el.dataset.deleting = '1';
      const row = el.closest('tr, .card-surface, .card-surface-3d, [data-slot-item]');
      if (row) row.classList.add('card-deleting');
      const savedY = window.scrollY;
      const res = await api(`/api/admin/timetable/${encodeURIComponent(slotId)}`, { method: 'DELETE' });
      if (res.ok) {
        state.timetableSlots = state.timetableSlots.filter((s) => s.id !== slotId);
        await new Promise((r) => setTimeout(r, row ? 140 : 0));
        await reloadWorkspace();
        window.scrollTo(0, savedY);
        showToast('Timetable slot removed');
      } else {
        delete el.dataset.deleting;
        if (row) row.classList.remove('card-deleting');
        showToast(res.data?.error || 'Could not delete timetable slot');
      }
    };
  });

  document.getElementById('timetable-slot-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const id = fd.get('id') ? String(fd.get('id')) : undefined;
    const className = String(fd.get('className') || 'Nursery');
    const periodNumber = Number(fd.get('periodNumber') || 1);
    const isBreak = form.querySelector<HTMLInputElement>('input[name="isBreak"]')?.checked ?? false;
    const subjectName = String(fd.get('subjectName') || '').trim();
    const teacherId = String(fd.get('teacherId') || '').trim() || undefined;
    const startTime = String(fd.get('startTime') || '').trim();
    const endTime = String(fd.get('endTime') || '').trim();
    const room = String(fd.get('room') || '').trim() || undefined;
    state.busyAction = 'save-timetable';
    render();
    const res = await api('/api/admin/timetable', {
      method: 'POST',
      body: JSON.stringify({
        id,
        className,
        periodNumber,
        isBreak,
        subjectName,
        teacherId,
        startTime,
        endTime,
        room,
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      state.timetableModalOpen = false;
      state.editingTimetableSlot = null;
      state.timetableGradeFilter = className;
      await reloadWorkspace();
      showToast('Timetable slot saved!');
    } else {
      render();
      showToast(res.data?.error || 'Could not save timetable slot');
    }
  });

  document.querySelectorAll<HTMLElement>('[data-bank-preset]').forEach((el) => {
    el.onclick = () => {
      const prov = el.dataset.bankPreset || 'bank';
      const label = el.dataset.bankLabel || '';
      const form = document.getElementById('bank-account-form') as HTMLFormElement | null;
      const sel = form?.querySelector<HTMLSelectElement>('select[name="provider"]');
      const nameInput = form?.querySelector<HTMLInputElement>('input[name="bankName"]');
      if (sel) sel.value = prov;
      if (nameInput) nameInput.value = label;
    };
  });

  document.getElementById('bank-account-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    state.busyAction = 'save-bank';
    render();
    const res = await api('/api/admin/banks', {
      method: 'POST',
      body: JSON.stringify({
        provider: String(fd.get('provider') || 'easypaisa'),
        bankName: String(fd.get('bankName') || '').trim(),
        accountTitle: String(fd.get('accountTitle') || '').trim(),
        accountNumber: String(fd.get('accountNumber') || '').trim(),
        iban: String(fd.get('iban') || '').trim() || undefined,
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      await reloadWorkspace();
      showToast('Payment bank account added!');
    } else {
      render();
      showToast(res.data?.error || 'Could not save bank account');
    }
  });

  document.querySelectorAll<HTMLElement>('[data-delete-bank]').forEach((el) => {
    el.onclick = async () => {
      const bankId = el.dataset.deleteBank;
      if (!bankId || el.dataset.deleting === '1') return;
      el.dataset.deleting = '1';
      const card = el.closest('tr, .card-surface, .card-surface-3d');
      if (card) card.classList.add('card-deleting');
      const savedY = window.scrollY;
      const res = await api(`/api/admin/banks/${encodeURIComponent(bankId)}`, { method: 'DELETE' });
      if (res.ok) {
        state.bankAccounts = state.bankAccounts.filter((b) => b.id !== bankId);
        await new Promise((r) => setTimeout(r, card ? 140 : 0));
        await reloadWorkspace();
        window.scrollTo(0, savedY);
        showToast('Bank account removed');
      } else {
        delete el.dataset.deleting;
        if (card) card.classList.remove('card-deleting');
        showToast(res.data?.error || 'Could not remove bank account');
      }
    };
  });

  document.getElementById('launch-fees-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const scope = String(fd.get('scope') || state.feeLaunchScope || 'class');
    const autoLockOnOverdue = form.querySelector<HTMLInputElement>('input[name="autoLockOnOverdue"]')?.checked ?? true;
    state.busyAction = 'launch-fees';
    render();
    const res = await api('/api/admin/fees/launch', {
      method: 'POST',
      body: JSON.stringify({
        scope,
        className: fd.get('className') ? String(fd.get('className')) : undefined,
        sectionCode: fd.get('sectionCode') ? String(fd.get('sectionCode')) : undefined,
        studentId: fd.get('studentId') ? String(fd.get('studentId')) : undefined,
        title: String(fd.get('title') || 'Monthly Tuition Fee').trim(),
        monthLabel: String(fd.get('monthLabel') || '').trim(),
        issueDate: String(fd.get('issueDate') || getTodayDateKey()),
        dueDate: String(fd.get('dueDate') || ''),
        tuitionFee: Number(fd.get('tuitionFee') || 0),
        examFee: Number(fd.get('examFee') || 0),
        otherFee: Number(fd.get('otherFee') || 0),
        lateFine: Number(fd.get('lateFine') || 0),
        dailyFineRate: fd.get('dailyFineRate') ? Number(fd.get('dailyFineRate')) : 100,
        graceDays: 5,
        autoLockOnOverdue,
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      await reloadWorkspace();
      const created = Number(res.data?.createdCount || 0);
      const merged = Number(res.data?.mergedCount || 0);
      if (merged > 0 && created > 0) {
        showToast(`Created ${created} new slip(s) & combined ${merged} into existing month!`);
      } else if (merged > 0) {
        showToast(`Combined into ${merged} existing monthly slip(s)!`);
      } else {
        showToast(`Created ${created} Fee Slip(s)!`);
      }
    } else {
      render();
      showToast(res.data?.error || 'Could not launch fees');
    }
  });

  document.querySelectorAll<HTMLElement>('[data-toggle-fee-menu]').forEach((el) => {
    el.onclick = () => {
      const id = el.dataset.toggleFeeMenu || null;
      state.openFeeMenuId = state.openFeeMenuId === id ? null : id;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-open-scholarship-modal]').forEach((el) => {
    el.onclick = () => {
      const id = el.dataset.openScholarshipModal || null;
      const ch = state.feeChallans.find((c) => c.id === id);
      state.openFeeMenuId = null;
      state.scholarshipModalChallanId = id;
      state.scholarshipPreviewPercent = ch?.scholarshipPercent ?? 0;
      render();
    };
  });

  document.getElementById('scholarship-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const challanId = form.dataset.challanId;
    if (!challanId) return;
    const fd = new FormData(form);
    const scholarshipPercent = Math.max(0, Math.min(100, Number(fd.get('scholarshipPercent') || 0)));
    const scholarshipReason = String(fd.get('scholarshipReason') || '').trim();
    state.busyAction = 'save-scholarship';
    render();
    const res = await api(`/api/admin/fees/${encodeURIComponent(challanId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ scholarshipPercent, scholarshipReason }),
    });
    state.busyAction = null;
    if (res.ok) {
      state.scholarshipModalChallanId = null;
      await reloadWorkspace();
      showToast(`${scholarshipPercent}% Scholarship applied! New Net Payable: Rs. ${res.data.challan.netAmount.toLocaleString()}`);
    } else {
      render();
      showToast(res.data?.error || 'Could not apply scholarship');
    }
  });

  document.querySelectorAll<HTMLElement>('[data-open-edit-fee-modal]').forEach((el) => {
    el.onclick = () => {
      state.openFeeMenuId = null;
      state.editFeeModalChallanId = el.dataset.openEditFeeModal || null;
      render();
    };
  });

  document.getElementById('edit-fee-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const challanId = form.dataset.challanId;
    if (!challanId) return;
    const fd = new FormData(form);
    const autoLockOnOverdue = form.querySelector<HTMLInputElement>('input[name="autoLockOnOverdue"]')?.checked ?? true;
    state.busyAction = 'save-edit-fee';
    render();
    const res = await api(`/api/admin/fees/${encodeURIComponent(challanId)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        title: String(fd.get('title') || '').trim(),
        monthLabel: String(fd.get('monthLabel') || '').trim(),
        issueDate: String(fd.get('issueDate') || ''),
        dueDate: String(fd.get('dueDate') || ''),
        tuitionFee: Number(fd.get('tuitionFee') || 0),
        examFee: Number(fd.get('examFee') || 0),
        otherFee: Number(fd.get('otherFee') || 0),
        lateFine: Number(fd.get('lateFine') || 0),
        status: String(fd.get('status') || 'Unpaid'),
        autoLockOnOverdue,
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      state.editFeeModalChallanId = null;
      await reloadWorkspace();
      showToast('Fee challan updated!');
    } else {
      render();
      showToast(res.data?.error || 'Could not update fee challan');
    }
  });

  document.querySelectorAll<HTMLElement>('[data-remove-fee-entry]').forEach((el) => {
    el.onclick = async () => {
      const challanId = el.dataset.removeFeeEntry;
      const entryId = el.dataset.entryId;
      if (!challanId || !entryId || el.dataset.busy === '1') return;
      if (el.dataset.armed !== '1') {
        el.dataset.armed = '1';
        el.textContent = 'Confirm?';
        el.classList.add('bg-rose-600', 'text-white', 'border-rose-600');
        setTimeout(() => {
          if (el.isConnected && el.dataset.busy !== '1') {
            delete el.dataset.armed;
            el.textContent = 'Remove';
            el.classList.remove('bg-rose-600', 'text-white', 'border-rose-600');
          }
        }, 4000);
        return;
      }
      el.dataset.busy = '1';
      el.setAttribute('disabled', 'true');
      el.textContent = 'Removing...';
      const savedY = window.scrollY;
      const res = await api(`/api/admin/fees/${encodeURIComponent(challanId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ removeEntryId: entryId }),
      });
      if (res.ok) {
        if (res.data?.deleted) {
          state.editFeeModalChallanId = null;
          showToast('Last fee entry removed — slip deleted.');
        } else {
          showToast('Fee entry removed & total recalculated!');
        }
        await reloadWorkspace();
        window.scrollTo({ top: savedY });
      } else {
        delete el.dataset.busy;
        delete el.dataset.armed;
        el.removeAttribute('disabled');
        el.textContent = 'Remove';
        el.classList.remove('bg-rose-600', 'text-white', 'border-rose-600');
        showToast(res.data?.error || 'Could not remove fee entry');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-delete-fee-challan]').forEach((el) => {
    el.onclick = async () => {
      const challanId = el.dataset.deleteFeeChallan;
      if (!challanId || el.dataset.busy === '1') return;
      if (el.dataset.armed !== '1') {
        el.dataset.armed = '1';
        el.textContent = 'Confirm Delete?';
        el.classList.add('bg-rose-600', 'text-white', 'border-rose-600');
        setTimeout(() => {
          if (el.isConnected && el.dataset.busy !== '1') {
            delete el.dataset.armed;
            el.textContent = 'Delete Slip';
            el.classList.remove('bg-rose-600', 'text-white', 'border-rose-600');
          }
        }, 4000);
        return;
      }
      el.dataset.busy = '1';
      el.setAttribute('disabled', 'true');
      el.textContent = 'Deleting...';
      const savedY = window.scrollY;
      const res = await api(`/api/admin/fees/${encodeURIComponent(challanId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        state.editFeeModalChallanId = null;
        await reloadWorkspace();
        window.scrollTo({ top: savedY });
        showToast('Fee slip deleted.');
      } else {
        delete el.dataset.busy;
        delete el.dataset.armed;
        el.removeAttribute('disabled');
        el.textContent = 'Delete Slip';
        el.classList.remove('bg-rose-600', 'text-white', 'border-rose-600');
        showToast(res.data?.error || 'Could not delete fee slip');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-fee-mark-status]').forEach((el) => {
    el.onclick = async () => {
      const challanId = el.dataset.feeMarkStatus;
      const nextStatus = el.dataset.nextStatus;
      if (!challanId || !nextStatus) return;
      state.openFeeMenuId = null;
      const res = await api(`/api/admin/fees/${encodeURIComponent(challanId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast(`Fee challan marked ${nextStatus}`);
      } else {
        showToast(res.data?.error || 'Could not update fee status');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-fee-lock-student]').forEach((el) => {
    el.onclick = async () => {
      const studentId = el.dataset.feeLockStudent;
      const locked = el.dataset.nextLocked === 'true';
      if (!studentId) return;
      state.openFeeMenuId = null;
      const res = await api(`/api/admin/students/${encodeURIComponent(studentId)}/fee-lock`, {
        method: 'POST',
        body: JSON.stringify({ locked }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast(`${studentId} portal ${locked ? 'locked for pending fee' : 'unlocked'}`);
      } else {
        showToast(res.data?.error || 'Could not update fee lock');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-open-invoice]').forEach((el) => {
    el.onclick = () => {
      state.openFeeMenuId = null;
      state.invoiceChallanId = el.dataset.openInvoice || null;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-download-invoice-pdf]').forEach((el) => {
    el.onclick = async () => {
      const id = el.dataset.downloadInvoicePdf;
      if (!id) return;
      const ch =
        state.feeChallans.find((c) => c.id === id) ||
        state.feeLockNotice?.challans.find((c) => c.id === id);
      if (!ch) return;
      const schoolName = state.currentUser.schoolName || state.currentUser.campusName || 'School Portal';
      const logo = state.currentUser.schoolLogo || state.schoolLogo || ASSETS.logo;
      await downloadVoucherAsPdf(ch, schoolName, logo, state.bankAccounts, getVoucherArrearsOptions(ch));
      showToast('3-Copy Fee Voucher (.pdf) downloaded to device');
    };
  });

  document.querySelectorAll<HTMLElement>('[data-download-invoice-png]').forEach((el) => {
    el.onclick = async () => {
      const id = el.dataset.downloadInvoicePng;
      if (!id) return;
      const ch =
        state.feeChallans.find((c) => c.id === id) ||
        state.feeLockNotice?.challans.find((c) => c.id === id);
      if (!ch) return;
      const schoolName = state.currentUser.schoolName || state.currentUser.campusName || 'School Portal';
      const logo = state.currentUser.schoolLogo || state.schoolLogo || ASSETS.logo;
      await downloadVoucherAsPng(ch, schoolName, logo, state.bankAccounts, getVoucherArrearsOptions(ch));
      showToast('3-Copy Fee Voucher (.png) downloaded to device');
    };
  });

  document.querySelectorAll<HTMLElement>('[data-download-invoice]').forEach((el) => {
    el.onclick = async () => {
      const id = el.dataset.downloadInvoice;
      if (!id) return;
      const ch =
        state.feeChallans.find((c) => c.id === id) ||
        state.feeLockNotice?.challans.find((c) => c.id === id);
      if (!ch) return;
      const schoolName = state.currentUser.schoolName || state.currentUser.campusName || 'School Portal';
      const logo = state.currentUser.schoolLogo || state.schoolLogo || ASSETS.logo;
      await downloadVoucherAsPng(ch, schoolName, logo, state.bankAccounts, getVoucherArrearsOptions(ch));
      showToast('3-Copy Fee Voucher (.png) downloaded to device');
    };
  });

  document.querySelectorAll<HTMLElement>('[data-fee-filter-tab]').forEach((el) => {
    el.onclick = () => {
      state.feeFilterTab = (el.dataset.feeFilterTab as PortalState['feeFilterTab']) || 'all';
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-open-class-lock-modal]').forEach((el) => {
    el.onclick = () => {
      const cls = el.dataset.openClassLockModal;
      state.selectedClassForLock = cls && cls !== 'All' ? cls : null;
      state.classLockModalOpen = true;
      render();
    };
  });

  document.getElementById('class-fee-lock-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'class-fee-lock') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const className = String(fd.get('className') || 'Nursery');
    const locked = String(fd.get('locked') || 'true') === 'true';
    const reason = String(fd.get('reason') || '').trim() || undefined;
    state.busyAction = 'class-fee-lock';
    render();
    const res = await api('/api/admin/fees/class-lock', {
      method: 'POST',
      body: JSON.stringify({ className, locked, reason }),
    });
    state.busyAction = null;
    if (res.ok) {
      state.classLockModalOpen = false;
      await reloadWorkspace();
      showToast(`${className}: ${res.data.affectedCount ?? 0} unpaid student(s) ${locked ? 'locked' : 'unlocked'}`);
    } else {
      render();
      showToast(res.data?.error || 'Could not update class fee lock');
    }
  });

  document.querySelectorAll<HTMLElement>('[data-verify-trx]').forEach((el) => {
    el.onclick = async () => {
      const id = el.dataset.verifyTrx;
      if (!id) return;
      const res = await api(`/api/admin/fees/${encodeURIComponent(id)}/verify-proof`, {
        method: 'POST',
        body: JSON.stringify({ action: 'verify' }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast('Payment TRX verified & marked PAID!');
      } else {
        showToast(res.data?.error || 'Could not verify TRX proof');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-open-reject-trx]').forEach((el) => {
    el.onclick = () => {
      state.rejectTrxModalChallanId = el.dataset.openRejectTrx || null;
      render();
    };
  });

  document.getElementById('reject-trx-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const id = form.dataset.challanId;
    if (!id || state.busyAction === 'reject-trx') return;
    const fd = new FormData(form);
    const rejectionReason = String(fd.get('rejectionReason') || '').trim();
    state.busyAction = 'reject-trx';
    render();
    const res = await api(`/api/admin/fees/${encodeURIComponent(id)}/verify-proof`, {
      method: 'POST',
      body: JSON.stringify({ action: 'reject', rejectionReason }),
    });
    state.busyAction = null;
    if (res.ok) {
      state.rejectTrxModalChallanId = null;
      await reloadWorkspace();
      showToast('TRX payment rejected & student notified.');
    } else {
      render();
      showToast(res.data?.error || 'Could not reject TRX');
    }
  });

  document.querySelectorAll<HTMLElement>('[data-dismiss-fee-alert]').forEach((el) => {
    el.onclick = () => {
      state.dismissedFeeAlertChallanId = el.dataset.dismissFeeAlert || null;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-ack-announcement]').forEach((el) => {
    el.onclick = async () => {
      const id = el.dataset.ackAnnouncement;
      if (!id) return;
      const openFormId = el.dataset.openFormModal;
      state.announcements = state.announcements.map((a) =>
        a.id === id ? { ...a, acknowledgedBy: [...(a.acknowledgedBy || []), state.currentUser.id] } : a
      );
      if (openFormId) {
        state.activeFormModalAnnId = openFormId;
        state.activeFormDraftFiles = {};
        state.activeFormCompressingField = null;
      }
      render();
      await api(`/api/announcements/${encodeURIComponent(id)}/ack`, { method: 'POST' });
    };
  });

  // Google-Form-style Data / Document Form Builder controls (Admin & Coordinator)
  const ensureDraftFormFields = (): DataFormField[] => {
    if (!Array.isArray(state.announcementDraftFormFields)) {
      state.announcementDraftFormFields = [];
    }
    return state.announcementDraftFormFields;
  };

  document.querySelectorAll<HTMLElement>('[data-form-add-preset]').forEach((btn) => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.formAddPreset);
      const preset = DEFAULT_DATA_FORM_PRESETS[idx];
      if (!preset) return;
      const fields = ensureDraftFormFields();
      const baseSlug =
        preset.label
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '') || `field_${fields.length + 1}`;
      const uniqueSuffix = fields.some((f) => f.id === baseSlug) ? `_${Date.now().toString(36).slice(-4)}` : '';
      fields.push({
        label: preset.label,
        type: preset.type,
        required: preset.required,
        id: `${baseSlug}${uniqueSuffix}`,
        ...(preset.options ? { options: [...preset.options] } : {}),
        ...(preset.acceptHint ? { acceptHint: preset.acceptHint } : {}),
      });
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-form-add-custom]').forEach((btn) => {
    btn.onclick = () => {
      const fields = ensureDraftFormFields();
      fields.push({
        id: `custom_${Date.now().toString(36)}`,
        label: 'New Field',
        type: 'text',
        required: false,
      });
      render();
    };
  });

  document.querySelectorAll<HTMLInputElement>('[data-draft-form-label]').forEach((inp) => {
    inp.oninput = () => {
      const idx = Number(inp.dataset.draftFormLabel);
      const fields = ensureDraftFormFields();
      if (fields[idx]) fields[idx].label = inp.value;
    };
  });

  document.querySelectorAll<HTMLInputElement>('[data-draft-form-opts]').forEach((inp) => {
    inp.oninput = () => {
      const idx = Number(inp.dataset.draftFormOpts);
      const fields = ensureDraftFormFields();
      if (fields[idx]) {
        fields[idx].options = inp.value
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }
    };
  });

  document.querySelectorAll<HTMLSelectElement>('[data-draft-form-type]').forEach((sel) => {
    sel.onchange = () => {
      const idx = Number(sel.dataset.draftFormType);
      const fields = ensureDraftFormFields();
      if (fields[idx]) {
        fields[idx].type = sel.value as FormFieldType;
        if (fields[idx].type === 'select' && (!fields[idx].options || fields[idx].options!.length === 0)) {
          fields[idx].options = ['Option 1', 'Option 2'];
        }
        render();
      }
    };
  });

  document.querySelectorAll<HTMLInputElement>('[data-draft-form-req]').forEach((chk) => {
    chk.onchange = () => {
      const idx = Number(chk.dataset.draftFormReq);
      const fields = ensureDraftFormFields();
      if (fields[idx]) fields[idx].required = chk.checked;
    };
  });

  document.querySelectorAll<HTMLElement>('[data-draft-form-move-up]').forEach((btn) => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.draftFormMoveUp);
      const fields = ensureDraftFormFields();
      if (idx > 0 && idx < fields.length) {
        const tmp = fields[idx - 1];
        fields[idx - 1] = fields[idx];
        fields[idx] = tmp;
        render();
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-draft-form-move-down]').forEach((btn) => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.draftFormMoveDown);
      const fields = ensureDraftFormFields();
      if (idx >= 0 && idx < fields.length - 1) {
        const tmp = fields[idx + 1];
        fields[idx + 1] = fields[idx];
        fields[idx] = tmp;
        render();
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-draft-form-del]').forEach((btn) => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.draftFormDel);
      const fields = ensureDraftFormFields();
      if (idx >= 0 && idx < fields.length) {
        fields.splice(idx, 1);
        render();
      }
    };
  });

  const formDeadlineInput = document.querySelector<HTMLInputElement>('input[name="formDeadline"]');
  if (formDeadlineInput) {
    formDeadlineInput.onchange = () => {
      state.announcementDraftFormDeadline = formDeadlineInput.value;
    };
  }

  // Student & Teacher Data Form Modal
  document.querySelectorAll<HTMLElement>('[data-open-form-modal]').forEach((btn) => {
    if (btn.dataset.ackAnnouncement) return;
    btn.onclick = () => {
      const annId = btn.dataset.openFormModal || null;
      if (!annId) return;
      state.activeFormModalAnnId = annId;
      state.activeFormDraftFiles = {};
      state.activeFormCompressingField = null;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-close-form-modal]').forEach((btn) => {
    btn.onclick = () => {
      state.activeFormModalAnnId = null;
      state.activeFormDraftFiles = {};
      state.activeFormCompressingField = null;
      render();
    };
  });

  document.querySelectorAll<HTMLInputElement>('[data-form-file-input]').forEach((input) => {
    input.onchange = async () => {
      const file = input.files?.[0];
      const fieldId = input.dataset.formFileInput || '';
      const kind = (input.dataset.formFileKind === 'photo' ? 'photo' : 'file') as 'photo' | 'file';
      if (!file || !fieldId) return;
      const modalForm = document.getElementById('user-data-form-submit') as HTMLFormElement | null;
      const preserveValues = new Map<string, string>();
      const restoreFormValues = () => {
        const nextForm = document.getElementById('user-data-form-submit') as HTMLFormElement | null;
        if (!nextForm) return;
        preserveValues.forEach((val, name) => {
          const el = nextForm.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
          if (el && el.type !== 'file') el.value = val;
        });
      };
      if (modalForm) {
        modalForm.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input[name^="df_"], textarea[name^="df_"], select[name^="df_"]').forEach((el) => {
          preserveValues.set(el.name, el.value);
        });
      }
      state.activeFormCompressingField = fieldId;
      render();
      restoreFormValues();
      try {
        const payload = await compressFileForForm(file, kind);
        state.activeFormDraftFiles = {
          ...(state.activeFormDraftFiles || {}),
          [fieldId]: payload,
        };
        const savedPct =
          payload.originalSize > 0
            ? Math.max(0, Math.round((1 - payload.compressedSize / payload.originalSize) * 100))
            : 0;
        showToast(
          `Ready: ${formatByteSize(payload.originalSize)} → ${formatByteSize(payload.compressedSize)}${savedPct > 0 ? ` (${savedPct}% smaller)` : ''}`
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not process file');
      } finally {
        state.activeFormCompressingField = null;
        input.value = '';
        render();
        restoreFormValues();
      }
    };
  });

  document.getElementById('user-data-form-submit')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'submit-data-form') return;
    const form = e.target as HTMLFormElement;
    const annId = form.dataset.formAnnId || state.activeFormModalAnnId;
    if (!annId) return;
    const ann = (state.announcements || []).find((a) => a.id === annId);
    if (!ann) return;
    const existing = (state.formSubmissions || []).find(
      (s) =>
        s.announcementId === annId &&
        s.userId.toLowerCase() === (state.currentUser?.id || '').toLowerCase()
    );
    const fd = new FormData(form);
    const answers: Record<string, string> = {};
    const files: Record<string, CompressedFilePayload> = {
      ...(existing?.files || {}),
      ...(state.activeFormDraftFiles || {}),
    };
    for (const field of ann.formFields || []) {
      if (field.type === 'photo' || field.type === 'file') {
        if (field.required && !files[field.id]) {
          showToast(`Please upload "${field.label}"`);
          return;
        }
      } else {
        const val = String(fd.get(`df_${field.id}`) || '').trim();
        if (field.required && !val) {
          showToast(`Please fill "${field.label}"`);
          return;
        }
        answers[field.id] = val;
      }
    }
    state.busyAction = 'submit-data-form';
    render();
    const res = await api(`/api/forms/${encodeURIComponent(annId)}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers, files }),
    });
    state.busyAction = null;
    if (res.ok) {
      state.activeFormModalAnnId = null;
      state.activeFormDraftFiles = {};
      state.activeFormCompressingField = null;
      await reloadWorkspace();
      showToast('Form submitted successfully!');
    } else {
      render();
      showToast(res.data?.error || 'Could not submit form');
    }
  });

  // Admin & Coordinator Submissions Viewer Modal
  document.querySelectorAll<HTMLElement>('[data-open-form-submissions]').forEach((btn) => {
    btn.onclick = () => {
      state.viewFormSubmissionsAnnId = btn.dataset.openFormSubmissions || null;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-close-form-submissions]').forEach((btn) => {
    btn.onclick = () => {
      state.viewFormSubmissionsAnnId = null;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-download-form-file-sub]').forEach((btn) => {
    btn.onclick = async () => {
      const subId = btn.dataset.downloadFormFileSub || '';
      const fieldKey = btn.dataset.downloadFormFileKey || '';
      const sub = (state.formSubmissions || []).find((s) => s.id === subId);
      const payload = sub?.files?.[fieldKey];
      if (!payload) {
        showToast('File not found');
        return;
      }
      try {
        await downloadCompressedFileOriginal(payload);
        showToast(`Restored original file: ${payload.name}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not restore file');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-delete-form-submission]').forEach((btn) => {
    btn.onclick = async () => {
      const subId = btn.dataset.deleteFormSubmission || '';
      if (!subId) return;
      const res = await api(`/api/admin/forms/submissions/${encodeURIComponent(subId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast('Submission removed');
      } else {
        showToast(res.data?.error || 'Could not remove submission');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-delete-announcement]').forEach((el) => {
    el.onclick = async () => {
      const id = el.dataset.deleteAnnouncement;
      if (!id || el.dataset.deleting === '1') return;
      el.dataset.deleting = '1';
      const card = el.closest('tr, .card-surface, .card-surface-3d');
      if (card) card.classList.add('card-deleting');
      const savedY = window.scrollY;
      const res = await api(`/api/admin/announcements/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        state.announcements = state.announcements.filter((a) => a.id !== id);
        await new Promise((r) => setTimeout(r, card ? 140 : 0));
        await reloadWorkspace();
        window.scrollTo(0, savedY);
        showToast('Announcement deleted');
      } else {
        delete el.dataset.deleting;
        if (card) card.classList.remove('card-deleting');
        showToast(res.data?.error || 'Could not delete announcement');
      }
    };
  });

  document.querySelectorAll<HTMLFormElement>('[data-submit-fee-proof]').forEach((form) => {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const challanId = form.dataset.submitFeeProof;
      if (!challanId) return;
      const fd = new FormData(form);
      const customBankName = String(fd.get('customBankName') || '').trim();
      const bankProvider = customBankName ? 'other' : String(fd.get('bankProvider') || 'other');
      const paymentReference = String(fd.get('paymentReference') || '').trim();
      const paymentProofMode = String(fd.get('paymentProofMode') || 'manual_trx');
      if (!paymentReference) return;
      const res = await api(`/api/student/fees/${encodeURIComponent(challanId)}/submit-proof`, {
        method: 'POST',
        body: JSON.stringify({ bankProvider, customBankName: customBankName || undefined, paymentReference, paymentProofMode }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast('Payment proof sent to Principal for verification!');
      } else {
        showToast(res.data?.error || 'Could not submit payment proof');
      }
    };
  });

  // Tap-to-copy account numbers & IBANs
  document.querySelectorAll<HTMLElement>('[data-copy-text]').forEach((btn) => {
    btn.onclick = async () => {
      const text = btn.dataset.copyText || '';
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        showToast('Copied to clipboard!');
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast('Copied to clipboard!');
      }
    };
  });

  // Auto-read payment receipt image/PDF & immediately discard image
  const readReceiptFileToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.readAsDataURL(file);
    });

  document.querySelectorAll<HTMLInputElement>('[data-extract-fee-receipt]').forEach((input) => {
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const form = input.closest('form');
      try {
        showToast('Scanning receipt — image will be deleted right after...');
        const dataUrl = await readReceiptFileToDataUrl(file);
        const res = await api('/api/payments/extract-receipt', {
          method: 'POST',
          body: JSON.stringify({ dataUrl, mimeType: file.type, fileName: file.name }),
        });
        if (res.ok && form) {
          const bankInput = form.querySelector<HTMLInputElement>('input[name="customBankName"]');
          const refInput = form.querySelector<HTMLInputElement>('input[name="paymentReference"]');
          const modeInput = form.querySelector<HTMLInputElement>('input[name="paymentProofMode"]');
          if (bankInput && res.data?.bankName) bankInput.value = res.data.bankName;
          if (refInput && res.data?.transactionId) refInput.value = res.data.transactionId;
          if (modeInput) modeInput.value = 'computerized_receipt_deleted';
          showToast(
            res.data?.transactionId
              ? 'Read from receipt — image deleted! Review & tap Submit Proof.'
              : 'Receipt scanned & image deleted. Enter TRX ID if needed.'
          );
        } else {
          showToast(res.data?.error || 'Could not read receipt — image discarded.');
        }
      } catch {
        showToast('Could not scan receipt file.');
      } finally {
        input.value = '';
      }
    };
  });

  document.querySelectorAll<HTMLInputElement>('[data-extract-tour-receipt]').forEach((input) => {
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const form = input.closest('form');
      try {
        showToast('Scanning receipt — image will be deleted right after...');
        const dataUrl = await readReceiptFileToDataUrl(file);
        const res = await api('/api/payments/extract-receipt', {
          method: 'POST',
          body: JSON.stringify({ dataUrl, mimeType: file.type, fileName: file.name }),
        });
        if (res.ok && form) {
          const bankInput = form.querySelector<HTMLInputElement>('input[name="customBankName"]');
          const refInput = form.querySelector<HTMLInputElement>('input[name="paymentReference"]');
          const modeInput = form.querySelector<HTMLInputElement>('input[name="paymentProofMode"]');
          if (bankInput && res.data?.bankName) bankInput.value = res.data.bankName;
          if (refInput && res.data?.transactionId) refInput.value = res.data.transactionId;
          if (modeInput) modeInput.value = 'computerized_receipt_deleted';
          showToast(
            res.data?.transactionId
              ? 'Read from receipt — image deleted! Review & tap Submit Proof.'
              : 'Receipt scanned & image deleted. Enter TRX ID if needed.'
          );
        } else {
          showToast(res.data?.error || 'Could not read receipt — image discarded.');
        }
      } catch {
        showToast('Could not scan receipt file.');
      } finally {
        input.value = '';
      }
    };
  });

  // School Tour 2-step student registration & Admin verify
  document.querySelectorAll<HTMLElement>('[data-open-tour-modal]').forEach((btn) => {
    btn.onclick = () => {
      const annId = btn.dataset.openTourModal || null;
      if (!annId) return;
      const existing = (state.tourRegistrations || []).find(
        (r) =>
          r.announcementId === annId &&
          r.studentId.toLowerCase() === (state.currentUser?.id || '').toLowerCase()
      );
      state.activeTourModalAnnId = annId;
      state.activeTourModalStep = existing ? 2 : 1;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-close-tour-modal]').forEach((btn) => {
    btn.onclick = () => {
      state.activeTourModalAnnId = null;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-tour-step]').forEach((btn) => {
    btn.onclick = () => {
      const nextStep = Number(btn.dataset.tourStep) === 2 ? 2 : 1;
      state.activeTourModalStep = nextStep;
      render();
    };
  });

  document.getElementById('student-tour-register-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const annId = form.dataset.tourAnnId;
    if (!annId || state.busyAction === 'tour-register') return;
    const fd = new FormData(form);
    const answers: Record<string, string> = {};
    for (const [k, v] of fd.entries()) {
      if (k.startsWith('tour_field_')) {
        answers[k.slice('tour_field_'.length)] = String(v || '').trim();
      }
    }
    state.busyAction = 'tour-register';
    render();
    const res = await api(`/api/student/tours/${encodeURIComponent(annId)}/register`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    });
    state.busyAction = null;
    if (res.ok) {
      await reloadWorkspace();
      state.activeTourModalAnnId = annId;
      state.activeTourModalStep = 2;
      render();
      showToast('Registration saved!');
    } else {
      render();
      showToast(res.data?.error || 'Could not save tour registration');
    }
  });

  document.getElementById('student-tour-proof-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const annId = form.dataset.tourAnnId;
    if (!annId || state.busyAction === 'tour-proof') return;
    const fd = new FormData(form);
    const bankName = String(fd.get('customBankName') || '').trim();
    const paymentReference = String(fd.get('paymentReference') || '').trim();
    const paymentProofMode = String(fd.get('paymentProofMode') || 'manual_trx');
    if (!paymentReference) return;
    state.busyAction = 'tour-proof';
    render();
    const res = await api(`/api/student/tours/${encodeURIComponent(annId)}/submit-proof`, {
      method: 'POST',
      body: JSON.stringify({ bankName, paymentReference, paymentProofMode }),
    });
    state.busyAction = null;
    if (res.ok) {
      await reloadWorkspace();
      state.activeTourModalAnnId = annId;
      state.activeTourModalStep = 2;
      render();
      showToast('Trip fee proof submitted to Principal!');
    } else {
      render();
      showToast(res.data?.error || 'Could not submit trip fee proof');
    }
  });

  document.querySelectorAll<HTMLElement>('[data-verify-tour-reg]').forEach((btn) => {
    btn.onclick = async () => {
      const regId = btn.dataset.verifyTourReg;
      if (!regId) return;
      const res = await api(`/api/admin/tours/${encodeURIComponent(regId)}/verify`, {
        method: 'POST',
        body: JSON.stringify({ action: 'mark_paid' }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast('Tour registration marked Paid!');
      } else {
        showToast(res.data?.error || 'Could not verify tour registration');
      }
    };
  });

  // Teacher substitute cover Accept / Decline (Notify Admin)
  document.querySelectorAll<HTMLElement>('[data-respond-sub]').forEach((btn) => {
    btn.onclick = async () => {
      const subId = btn.dataset.respondSub;
      const action = btn.dataset.subAction === 'reject' ? 'reject' : 'accept';
      if (!subId) return;
      const res = await api(`/api/teacher/substitutions/${encodeURIComponent(subId)}/respond`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast(
          action === 'accept'
            ? 'Accepted! This class is now in your schedule.'
            : 'Sent to Principal so another teacher can be assigned.'
        );
      } else {
        showToast(res.data?.error || 'Could not respond to substitute request');
      }
    };
  });

  document.getElementById('lockscreen-fee-proof-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.feeLockNotice) return;
    const fd = new FormData(e.target as HTMLFormElement);
    const challanId = String(fd.get('challanId') || '').trim();
    const bankProvider = String(fd.get('bankProvider') || 'easypaisa');
    const paymentReference = String(fd.get('paymentReference') || '').trim();
    if (!challanId || !paymentReference) return;
    state.busyAction = 'lockscreen-proof';
    render();
    const res = await api(`/api/student/fees/${encodeURIComponent(challanId)}/submit-proof`, {
      method: 'POST',
      body: JSON.stringify({
        studentId: state.feeLockNotice.studentId,
        schoolId: state.selectedLoginSchoolId || undefined,
        bankProvider,
        paymentReference,
      }),
    });
    state.busyAction = null;
    if (res.ok && res.data?.challan) {
      state.feeLockNotice = {
        ...state.feeLockNotice,
        challans: state.feeLockNotice.challans.map((c) =>
          c.id === challanId ? { ...c, ...res.data.challan } : c
        ),
      };
      showToast('Payment TRX sent to Principal! Portal unlocks once verified.');
    } else {
      showToast(res.data?.error || 'Could not submit TRX proof');
    }
    render();
  });

  document.querySelectorAll<HTMLElement>('[data-open-lock-school]').forEach((el) => {
    el.onclick = () => {
      const schoolId = el.dataset.openLockSchool;
      const found = state.superAdminOverview?.schools.find((s) => s.id === schoolId);
      if (found) {
        state.lockingSchool = found;
        render();
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-lock-preset]').forEach((el) => {
    el.onclick = () => {
      const preset = el.dataset.lockPreset || '';
      const ta = document.querySelector<HTMLTextAreaElement>(
        '#superadmin-lock-school-form textarea[name="lockReason"]'
      );
      if (ta) {
        ta.value = preset;
        ta.focus({ preventScroll: true });
      }
    };
  });

  document.getElementById('superadmin-lock-school-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'lock-school') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const schoolId = String(fd.get('schoolId') || '').trim();
    const lockReason = String(fd.get('lockReason') || '').trim();
    const rechargePhone = String(fd.get('rechargePhone') || '').trim();
    const rechargeMessage = String(fd.get('rechargeMessage') || '').trim();
    if (!schoolId) return;
    state.busyAction = 'lock-school';
    render();
    const res = await api(`/api/superadmin/schools/${encodeURIComponent(schoolId)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        isLocked: true,
        lockReason: lockReason || 'Portal locked by Super Admin.',
        ...(rechargePhone ? { rechargePhone } : {}),
        ...(rechargeMessage ? { rechargeMessage } : {}),
      }),
    });
    state.busyAction = null;
    if (res.ok && res.data) {
      state.superAdminOverview = res.data.overview;
      state.lockingSchool = null;
      showToast('Whole school locked & Super Admin recharge number updated!');
    } else {
      showToast(res.data?.error || 'Failed to lock school');
    }
    render();
  });

  document.querySelectorAll<HTMLElement>('[data-print-school-lock]').forEach((el) => {
    el.onclick = () => {
      const schoolId = el.dataset.printSchoolLock;
      const school = state.superAdminOverview?.schools.find((s) => s.id === schoolId);
      if (!school) return;
      const phone = state.superAdminOverview?.superAdminAccount?.rechargePhone || '+92 300 0000000';
      const customNote =
        state.superAdminOverview?.superAdminAccount?.rechargeMessage ||
        'Please contact Super Admin on WhatsApp/Call to recharge and reactivate your school subscription.';
      triggerPdfExport({
        title: `Official Portal Lock & Recharge Notice — ${school.name}`,
        subtitle: `School Code: ${school.code} · Super Admin Contact: ${phone}`,
        documentType: 'Subscription Renewal & Portal Notice',
        generatedBy: state.currentUser.name || 'Super Admin',
        generatedAt: getTodayDateKey(),
        fileName: `MarkIt-Lock-Notice-${school.name.replace(/[^a-z0-9]+/gi, '-')}`,
        sections: [
          {
            heading: 'Locked School Details',
            body: `School: ${school.name} (${school.code})\nPrincipal: ${school.principalName}\nLock Notice: ${school.lockReason || 'Subscription paused or expired.'}`,
          },
          {
            heading: 'Recharge & Renewal Instructions',
            body: customNote,
            bullets: [
              `Super Admin WhatsApp / Call: ${phone}`,
              `Admin ID: ${school.adminId}`,
              'Send your payment receipt / TRX on WhatsApp above to unlock immediately.',
            ],
          },
        ],
      });
      showToast(`Lock & Recharge PDF downloaded for ${school.name}`);
    };
  });

  document.querySelectorAll<HTMLElement>('[data-toggle-school-lock]').forEach((el) => {
    el.onclick = async () => {
      const schoolId = el.dataset.toggleSchoolLock;
      const nextLock = el.dataset.nextLock === 'true';
      if (!schoolId) return;
      state.busyAction = `lock-${schoolId}`;
      render();
      const res = await api(`/api/superadmin/schools/${encodeURIComponent(schoolId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          isLocked: nextLock,
          lockReason: nextLock ? 'Portal locked by Super Admin' : undefined,
        }),
      });
      state.busyAction = null;
      if (res.ok && res.data) {
        state.superAdminOverview = res.data.overview;
        showToast(nextLock ? 'School portal locked' : 'School portal unlocked');
      } else {
        showToast(res.data?.error || 'Failed to update school lock status');
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-extend-school]').forEach((el) => {
    el.onclick = async () => {
      const schoolId = el.dataset.extendSchool;
      const extendDays = Number(el.dataset.extendDays);
      if (!schoolId || Number.isNaN(extendDays)) return;
      state.busyAction = `extend-${schoolId}`;
      render();
      const res = await api(`/api/superadmin/schools/${encodeURIComponent(schoolId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ extendDays }),
      });
      state.busyAction = null;
      if (res.ok && res.data) {
        state.superAdminOverview = res.data.overview;
        showToast(`Extended access by +${extendDays} days`);
      } else {
        showToast(res.data?.error || 'Failed to extend school access');
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-edit-school]').forEach((el) => {
    el.onclick = () => {
      const schoolId = el.dataset.editSchool;
      const found = state.superAdminOverview?.schools.find((s) => s.id === schoolId);
      if (found) {
        state.editingSchool = found;
        render();
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-expire-school]').forEach((el) => {
    el.onclick = async () => {
      const schoolId = el.dataset.expireSchool;
      if (!schoolId) return;
      const form = document.getElementById('superadmin-edit-school-form') as HTMLFormElement | null;
      const lockReasonInput = form?.querySelector<HTMLInputElement>('input[name="lockReason"]');
      const lockReason = lockReasonInput?.value.trim() || undefined;
      state.busyAction = 'edit-school';
      render();
      const res = await api(`/api/superadmin/schools/${encodeURIComponent(schoolId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          expireNow: true,
          ...(lockReason ? { lockReason } : {}),
        }),
      });
      state.busyAction = null;
      if (res.ok && res.data) {
        state.superAdminOverview = res.data.overview;
        state.editingSchool = null;
        showToast('School trial/plan expired immediately — Whole school locked');
      } else {
        showToast(res.data?.error || 'Failed to expire school plan');
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="open-delete-school"], [data-delete-school]').forEach((el) => {
    el.onclick = () => {
      const schoolId = el.dataset.schoolId || el.dataset.deleteSchool;
      if (!schoolId) return;
      const school = state.superAdminOverview?.schools?.find((s) => s.id === schoolId);
      if (school) {
        state.schoolToDelete = school;
        state.editingSchool = null;
        render();
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="close-delete-school-modal"]').forEach((el) => {
    el.onclick = () => {
      state.schoolToDelete = null;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="confirm-delete-school"]').forEach((el) => {
    el.onclick = async () => {
      const schoolId = el.dataset.schoolId || state.schoolToDelete?.id;
      if (!schoolId) return;
      const schoolName = state.schoolToDelete?.name || 'School';
      state.busyAction = 'delete-school';
      render();
      const res = await api(`/api/superadmin/schools/${encodeURIComponent(schoolId)}`, {
        method: 'DELETE',
      });
      state.busyAction = null;
      if (res.ok) {
        state.schoolToDelete = null;
        state.editingSchool = null;
        await reloadSuperAdminOverview();
        showToast(`School "${schoolName}" permanently deleted successfully.`);
      } else {
        showToast(res.data?.error || 'Failed to delete school');
      }
      render();
    };
  });

  document.getElementById('superadmin-create-school-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'create-school') return;
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    const code = String(fd.get('code') || '').trim();
    const principalName = String(fd.get('principalName') || '').trim();
    const adminIdOrEmail = String(fd.get('adminIdOrEmail') || fd.get('adminEmail') || '').trim();
    const adminPhone = String(fd.get('adminPhone') || '').trim();
    const adminPassword = String(fd.get('adminPassword') || '').trim();
    const seedMode = (String(fd.get('seedMode') || 'empty')) as 'empty' | 'demo';
    const planType = (String(fd.get('planType') || 'yearly')) as SchoolPlanType;
    const customDays = fd.get('customDays') ? Number(fd.get('customDays')) : undefined;
    const rawMaxStudents = String(fd.get('maxStudents') ?? '').trim();
    const rawMaxTeachers = String(fd.get('maxTeachers') ?? '').trim();
    const maxStudents = rawMaxStudents !== '' ? Number(rawMaxStudents) : 0;
    const maxTeachers = rawMaxTeachers !== '' ? Number(rawMaxTeachers) : 0;
    const multiCampusEnabled = fd.get('multiCampusEnabled') === 'on';
    const maxCampuses = Number(fd.get('maxCampuses') || 5);

    const fbEnabled = fd.get('fbEnabled') === 'on';
    const fbProjectId = String(fd.get('fbProjectId') || '').trim();
    const fbOwnerEmail = String(fd.get('fbOwnerEmail') || '').trim();
    const fbApiKey = String(fd.get('fbApiKey') || '').trim();
    const fbAppId = String(fd.get('fbAppId') || '').trim();
    const customFirebaseConfig: SchoolFirebaseConfig | null =
      fbEnabled && fbProjectId
        ? {
            enabled: true,
            projectId: fbProjectId,
            ownerEmail: fbOwnerEmail || (adminIdOrEmail.includes('@') ? adminIdOrEmail : undefined),
            ...(fbApiKey ? { apiKey: fbApiKey } : {}),
            ...(fbAppId ? { appId: fbAppId } : {}),
          }
        : null;

    const enabledModules = fd.getAll('enabledModule').map(String) as SchoolModuleKey[];
    if (enabledModules.length === 0) {
      showToast('Select at least one module for this school.');
      return;
    }

    state.busyAction = 'create-school';
    render();
    const res = await api('/api/superadmin/schools', {
      method: 'POST',
      body: JSON.stringify({
        name,
        code: code || undefined,
        principalName: principalName || undefined,
        adminId: adminIdOrEmail,
        adminEmail: adminIdOrEmail.includes('@') ? adminIdOrEmail : undefined,
        adminPhone: adminPhone || undefined,
        adminPassword: adminPassword || undefined,
        seedMode,
        planType,
        customDays,
        maxStudents,
        maxTeachers,
        multiCampusEnabled,
        maxCampuses: multiCampusEnabled ? maxCampuses : undefined,
        enabledModules,
        customFirebaseConfig,
      }),
    });
    state.busyAction = null;
    if (res.ok && res.data) {
      if (state.prefillCustomerSchool?.requestId) {
        await api('/api/superadmin/customer-requests/status', {
          method: 'POST',
          body: JSON.stringify({
            requestId: state.prefillCustomerSchool.requestId,
            provisionedSchoolId: res.data.school.id,
          }),
        });
        state.prefillCustomerSchool = null;
      }
      state.superAdminOverview = res.data.overview;
      state.superAdminTab = 'schools';
      await reloadSuperAdminOverview();
      showToast(`School "${res.data.school.name}" created successfully! Admin ID: ${res.data.school.adminId}`);
    } else {
      showToast(res.data?.error || 'Failed to create school');
      render();
    }
  });

  document.getElementById('superadmin-edit-school-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const schoolId = String(fd.get('schoolId') || '');
    if (!schoolId) return;

    const name = String(fd.get('name') || '').trim();
    const code = String(fd.get('code') || '').trim();
    const principalName = String(fd.get('principalName') || '').trim();
    const adminId = String(fd.get('adminId') || '').trim();
    const adminEmail = String(fd.get('adminEmail') || '').trim();
    const adminPhone = String(fd.get('adminPhone') || '').trim();
    const adminPassword = String(fd.get('adminPassword') || '').trim();
    const planType = String(fd.get('planType') || '') as SchoolPlanType | '';
    const lockReason = String(fd.get('lockReason') || '').trim();
    const rawMaxStudents = String(fd.get('maxStudents') ?? '').trim();
    const rawMaxTeachers = String(fd.get('maxTeachers') ?? '').trim();
    const rawStorageLimit = String(fd.get('storageLimitMb') ?? '').trim();
    const maxStudents = rawMaxStudents !== '' ? Number(rawMaxStudents) : undefined;
    const maxTeachers = rawMaxTeachers !== '' ? Number(rawMaxTeachers) : undefined;
    const storageLimitMb = rawStorageLimit !== '' ? Number(rawStorageLimit) : undefined;

    const hxModeRaw = String(fd.get('hxaiMode') || 'inherit');
    const hxaiMode: 'inherit' | 'enabled' | 'disabled' =
      hxModeRaw === 'enabled' || hxModeRaw === 'disabled' ? hxModeRaw : 'inherit';
    const hxEngineRaw = String(fd.get('hxaiEngineMode') || 'inherit');
    const hxEngineMode =
      hxEngineRaw === 'auto' || hxEngineRaw === 'builtin_only' || hxEngineRaw === 'gemini_required'
        ? hxEngineRaw
        : undefined;
    const hxaiOverride = {
      mode: hxaiMode,
      ...(hxEngineMode ? { engineMode: hxEngineMode } : {}),
      allowAdminUrlAnalysis: fd.get('hxaiAllowAdminUrls') === 'on',
      roles: {
        admin: fd.get('hxaiRoleAdmin') === 'on',
        teacher: fd.get('hxaiRoleTeacher') === 'on',
        student: fd.get('hxaiRoleStudent') === 'on',
      },
    };

    const fbEnabled = fd.get('fbEnabled') === 'on';
    const fbOwnerEmail = String(fd.get('fbOwnerEmail') || '').trim();
    const fbProjectId = String(fd.get('fbProjectId') || '').trim();
    const fbApiKey = String(fd.get('fbApiKey') || '').trim();
    const fbAppId = String(fd.get('fbAppId') || '').trim();
    const fbAuthDomain = String(fd.get('fbAuthDomain') || '').trim();
    const fbDatabaseId = String(fd.get('fbDatabaseId') || '').trim();

    if (fbEnabled && !fbProjectId) {
      showToast('Enter at least the Firebase Project ID (minimum requirement).');
      return;
    }

    const customFirebaseConfig: SchoolFirebaseConfig | null = fbEnabled
      ? {
          enabled: true,
          ownerEmail: fbOwnerEmail || adminEmail,
          projectId: fbProjectId,
          ...(fbApiKey ? { apiKey: fbApiKey } : {}),
          ...(fbAppId ? { appId: fbAppId } : {}),
          ...(fbAuthDomain ? { authDomain: fbAuthDomain } : {}),
          ...(fbDatabaseId ? { firestoreDatabaseId: fbDatabaseId } : {}),
        }
      : null;

    const enabledModules = fd.getAll('enabledModule').map(String) as SchoolModuleKey[];
    if (enabledModules.length === 0) {
      showToast('Keep at least one module enabled for this school.');
      return;
    }

    const saRechargePhone = String(fd.get('rechargePhone') || '').trim();
    const sendEmail = fd.get('sendEmail') === 'on';
    state.busyAction = 'edit-school';
    render();
    const res = await api(`/api/superadmin/schools/${encodeURIComponent(schoolId)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name,
        code,
        principalName,
        ...(adminId ? { adminId } : {}),
        adminPhone: adminPhone || undefined,
        ...(adminEmail ? { adminEmail } : {}),
        ...(adminPassword ? { adminPassword } : {}),
        ...(planType ? { planType } : {}),
        lockReason: lockReason || undefined,
        ...(saRechargePhone ? { rechargePhone: saRechargePhone } : {}),
        ...(maxStudents !== undefined && !Number.isNaN(maxStudents) ? { maxStudents } : {}),
        ...(maxTeachers !== undefined && !Number.isNaN(maxTeachers) ? { maxTeachers } : {}),
        ...(storageLimitMb !== undefined && !Number.isNaN(storageLimitMb) ? { storageLimitMb } : {}),
        enabledModules,
        customFirebaseConfig,
        hxaiOverride,
        sendEmail,
      }),
    });
    state.busyAction = null;
    if (res.ok && res.data) {
      state.superAdminOverview = res.data.overview;
      if (res.data.overview?.hxaiConfig) state.hxaiConfig = res.data.overview.hxaiConfig;
      state.editingSchool = null;
      if (res.data.emailSent?.error) {
        showToast(`Settings saved, but email skipped: ${res.data.emailSent.error}`);
      } else if (res.data.emailSent?.deliveredLive) {
        showToast(`Settings saved & emailed to Principal (${res.data.emailSent.toEmail || 'Live Inbox'})!`);
      } else if (res.data.emailSent) {
        showToast('Settings saved & logged in Outbox!');
      } else {
        showToast('School settings, HxAI & Cloud DB updated!');
      }
    } else {
      showToast(res.data?.error || 'Failed to update school');
    }
    render();
  });

  document.querySelectorAll<HTMLElement>('[data-send-school-cred-email]').forEach((el) => {
    el.onclick = async () => {
      const schoolId = el.dataset.sendSchoolCredEmail;
      if (!schoolId) return;
      el.setAttribute('disabled', 'true');
      showToast('Sending credentials email...');
      const res = await api(`/api/superadmin/schools/${encodeURIComponent(schoolId)}/send-credentials-email`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      el.removeAttribute('disabled');
      if (res.ok && res.data) {
        state.superAdminOverview = res.data.overview;
        showToast(
          res.data.deliveredLive
            ? `Credentials & settings emailed to Principal (${res.data.toEmail || 'Live Inbox'})!`
            : `Credentials email logged in Outbox for ${res.data.toEmail || 'Principal'}!`
        );
        render();
      } else {
        showToast(res.data?.error || 'Failed to send credentials email');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-lock-suggestion]').forEach((el) => {
    el.onclick = () => {
      const suggestion = el.dataset.lockSuggestion || '';
      const input = document.querySelector<HTMLInputElement>(
        '#superadmin-edit-school-form input[name="lockReason"]'
      );
      if (input) {
        input.value = suggestion;
        input.focus({ preventScroll: true });
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-recharge-suggestion]').forEach((el) => {
    el.onclick = () => {
      const suggestion = el.dataset.rechargeSuggestion || '';
      const ta = document.querySelector<HTMLTextAreaElement>(
        '#superadmin-recharge-form textarea[name="rechargeMessage"]'
      );
      if (ta) {
        ta.value = suggestion;
        const preview = document.querySelector<HTMLElement>('[data-recharge-preview-msg]');
        if (preview) preview.textContent = suggestion;
        ta.focus({ preventScroll: true });
      }
    };
  });

  const rechargeFormEl = document.getElementById('superadmin-recharge-form') as HTMLFormElement | null;
  if (rechargeFormEl) {
    rechargeFormEl.querySelector<HTMLInputElement>('input[name="rechargePhone"]')?.addEventListener('input', (e) => {
      const val = (e.target as HTMLInputElement).value.trim() || '+92 300 0000000';
      const p = rechargeFormEl.querySelector<HTMLElement>('[data-recharge-preview-phone]');
      if (p) p.textContent = `📞 ${val}`;
    });
    rechargeFormEl
      .querySelector<HTMLTextAreaElement>('textarea[name="rechargeMessage"]')
      ?.addEventListener('input', (e) => {
        const val = (e.target as HTMLTextAreaElement).value;
        const p = rechargeFormEl.querySelector<HTMLElement>('[data-recharge-preview-msg]');
        if (p) p.textContent = val;
      });
    rechargeFormEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.busyAction === 'superadmin-recharge') return;
      const fd = new FormData(rechargeFormEl);
      const rechargePhone = String(fd.get('rechargePhone') || '').trim();
      const contactEmail = String(fd.get('contactEmail') || '').trim();
      const rechargeMessage = String(fd.get('rechargeMessage') || '').trim();
      const monthlyPrice = fd.get('monthlyPrice');
      const yearlyPrice = fd.get('yearlyPrice');
      state.busyAction = 'superadmin-recharge';
      render();
      const res = await api('/api/superadmin/recharge-contact', {
        method: 'POST',
        body: JSON.stringify({
          rechargePhone,
          contactEmail: contactEmail || undefined,
          rechargeMessage,
          ...(monthlyPrice !== null ? { monthlyPrice } : {}),
          ...(yearlyPrice !== null ? { yearlyPrice } : {}),
        }),
      });
      state.busyAction = null;
      if (res.ok && res.data?.overview) {
        state.superAdminOverview = res.data.overview;
        if (res.data.publicPricing) {
          state.publicPricing = res.data.publicPricing;
        }
        showToast(`Recharge number (${rechargePhone}) & email saved!`);
      } else {
        showToast(res.data?.error || 'Could not save recharge contact settings.');
      }
      render();
    });
  }

  document.querySelectorAll<HTMLElement>('[data-preview-receipt]').forEach((btn) => {
    btn.onclick = () => {
      const url = btn.getAttribute('data-preview-receipt') || '';
      if (!url) return;
      state.previewReceiptImageUrl = url;
      render();
    };
  });

  const quickRechargeFormEl = document.getElementById('superadmin-quick-recharge-form') as HTMLFormElement | null;
  if (quickRechargeFormEl) {
    quickRechargeFormEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.busyAction === 'superadmin-recharge') return;
      const fd = new FormData(quickRechargeFormEl);
      const rechargePhone = String(fd.get('rechargePhone') || '').trim();
      if (!rechargePhone) return;
      state.busyAction = 'superadmin-recharge';
      render();
      const res = await api('/api/superadmin/recharge-contact', {
        method: 'POST',
        body: JSON.stringify({ rechargePhone }),
      });
      state.busyAction = null;
      if (res.ok && res.data?.overview) {
        state.superAdminOverview = res.data.overview;
        if (res.data.publicPricing) {
          state.publicPricing = res.data.publicPricing;
        }
        showToast(`Super Admin recharge number saved: ${rechargePhone}`);
      } else {
        showToast(res.data?.error || 'Could not update recharge number.');
      }
      render();
    });
  }

  document.querySelectorAll<HTMLElement>('[data-action="toggle-otp-bypass"]').forEach((btn) => {
    btn.onclick = async () => {
      const nextBypass = btn.getAttribute('data-next-bypass') === 'true';
      const res = await api('/api/superadmin/security', {
        method: 'POST',
        body: JSON.stringify({ otpBypassEnabled: nextBypass }),
      });
      if (res.ok && res.data?.overview) {
        state.superAdminOverview = res.data.overview;
        showToast(
          nextBypass
            ? 'OTP Bypass enabled — Demo & Login proceed without OTP.'
            : 'OTP Verification re-enabled!'
        );
      } else {
        showToast(res.data?.error || 'Could not update OTP bypass setting.');
      }
      render();
    };
  });

  document.getElementById('superadmin-custom-email-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'custom-email') return;
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const toEmail = String(fd.get('toEmail') || '').trim();
    const recipientName = String(fd.get('recipientName') || '').trim();
    const customSubject = String(fd.get('customSubject') || '').trim();
    const customMessage = String(fd.get('customMessage') || '').trim();
    if (!toEmail || !customMessage) {
      showToast('Enter recipient email and message.');
      return;
    }
    state.busyAction = 'custom-email';
    render();
    const res = await api('/api/superadmin/emails/dispatch', {
      method: 'POST',
      body: JSON.stringify({
        toEmail,
        recipientName: recipientName || undefined,
        recipientRole: 'admin',
        customSubject: customSubject || undefined,
        customMessage,
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      if (res.data?.overview) state.superAdminOverview = res.data.overview;
      form.reset();
      showToast(
        res.data?.emailLog?.deliveredLive
          ? `Email sent live to ${toEmail} via ${res.data.emailLog.provider}!`
          : `Email logged in Super Admin Outbox (${res.data?.emailLog?.deliveryNote || 'add Brevo key for live send'}).`
      );
    } else {
      showToast(res.data?.error || 'Could not send custom email.');
    }
    render();
  });

  document.getElementById('superadmin-brevo-config-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'brevo-config') return;
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const apiKey = String(fd.get('apiKey') || '').trim();
    const senderEmail = String(fd.get('senderEmail') || '').trim();
    const senderName = String(fd.get('senderName') || '').trim();
    state.busyAction = 'brevo-config';
    render();
    const res = await api('/api/superadmin/brevo-config', {
      method: 'POST',
      body: JSON.stringify({
        apiKey: apiKey || undefined,
        senderEmail: senderEmail || undefined,
        senderName: senderName || undefined,
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      if (res.data?.overview) state.superAdminOverview = res.data.overview;
      showToast('Brevo API Key & Email Sender config saved!');
    } else {
      showToast(res.data?.error || 'Could not save Brevo configuration.');
    }
    render();
  });

  document.getElementById('superadmin-adsterra-config-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'adsterra-config') return;
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const enabled = fd.get('enabled') === 'on';
    const requireAdForDemo = fd.get('requireAdForDemo') === 'on';
    const blockAdultAds = fd.get('blockAdultAds') === 'on';
    const saasMixAdsEnabled = fd.get('saasMixAdsEnabled') === 'on';
    const admobEnabled = fd.get('admobEnabled') === 'on';
    const adNetworkMixMode = String(fd.get('adNetworkMixMode') || 'smart_pk_yield').trim();
    const admobAppId = String(fd.get('admobAppId') || '').trim();
    const admobRewardedUnitId = String(fd.get('admobRewardedUnitId') || '').trim();
    const admobBannerUnitId = String(fd.get('admobBannerUnitId') || '').trim();
    const admobAppOpenUnitId = String(fd.get('admobAppOpenUnitId') || '').trim();
    const admobNativeUnitId = String(fd.get('admobNativeUnitId') || '').trim();
    const admobWebPublisherId = String(fd.get('admobWebPublisherId') || '').trim();
    const admobWebBannerSlot = String(fd.get('admobWebBannerSlot') || '').trim();
    const admobWebRewardedSlot = String(fd.get('admobWebRewardedSlot') || '').trim();
    const directLinkUrl = String(fd.get('directLinkUrl') || '').trim();
    const scriptUrl = String(fd.get('scriptUrl') || '').trim();
    const scriptKey = String(fd.get('scriptKey') || '').trim();
    const videoAdUrl = String(fd.get('videoAdUrl') || '').trim();
    const watchDurationSec = Number(fd.get('watchDurationSec') || 15);
    const videoWatchDurationSec = Number(fd.get('videoWatchDurationSec') || watchDurationSec || 15);
    state.busyAction = 'adsterra-config';
    render();
    const res = await api('/api/superadmin/adsterra-config', {
      method: 'POST',
      body: JSON.stringify({
        enabled,
        requireAdForDemo,
        blockAdultAds,
        saasMixAdsEnabled,
        admobEnabled,
        adNetworkMixMode,
        admobAppId,
        admobRewardedUnitId,
        admobBannerUnitId,
        admobAppOpenUnitId,
        admobNativeUnitId,
        admobWebPublisherId,
        admobWebBannerSlot,
        admobWebRewardedSlot,
        directLinkUrl,
        scriptUrl,
        scriptKey,
        videoAdUrl,
        watchDurationSec,
        videoWatchDurationSec,
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      if (res.data?.overview) state.superAdminOverview = res.data.overview;
      void fetchPublicAdsterraConfig();
      showToast('Ads, AdMob & revenue mix settings saved!');
    } else {
      showToast(res.data?.error || 'Could not save ad configuration.');
    }
    render();
  });

  document.getElementById('superadmin-brevo-test-otp-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'brevo-test') return;
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const toEmail = String(fd.get('toEmail') || '').trim();
    if (!toEmail || !toEmail.includes('@')) {
      showToast('Enter a valid email address for the OTP test.');
      return;
    }
    state.busyAction = 'brevo-test';
    render();
    const res = await api('/api/superadmin/brevo-test', {
      method: 'POST',
      body: JSON.stringify({ toEmail }),
    });
    state.busyAction = null;
    if (res.ok) {
      if (res.data?.overview) state.superAdminOverview = res.data.overview;
      showToast(
        res.data?.emailLog?.deliveredLive
          ? `Test OTP email sent live to ${toEmail} via Brevo!`
          : `Test OTP logged in Outbox (${res.data?.emailLog?.deliveryNote || 'check Brevo API key'}).`
      );
    } else {
      showToast(res.data?.error || 'Could not run Brevo OTP test.');
    }
    render();
  });

  document.querySelectorAll<HTMLElement>('[data-delete-email-id]').forEach((btn) => {
    btn.onclick = async () => {
      const emailId = btn.getAttribute('data-delete-email-id') || '';
      if (!emailId || btn.getAttribute('data-busy') === '1') return;
      btn.setAttribute('data-busy', '1');
      const res = await api(`/api/superadmin/emails/${encodeURIComponent(emailId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        if (res.data?.overview) {
          state.superAdminOverview = res.data.overview;
        } else if (state.superAdminOverview) {
          state.superAdminOverview = {
            ...state.superAdminOverview,
            emailLogs: Array.isArray(res.data?.emails)
              ? res.data.emails
              : (state.superAdminOverview.emailLogs || []).filter((e) => e.id !== emailId),
          };
        }
        showToast('Email log deleted permanently.');
      } else {
        btn.removeAttribute('data-busy');
        showToast(res.data?.error || 'Could not remove email log.');
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="clear-all-email-logs"]').forEach((btn) => {
    btn.onclick = async () => {
      if (btn.getAttribute('data-busy') === '1') return;
      btn.setAttribute('data-busy', '1');
      const res = await api('/api/superadmin/emails', { method: 'DELETE' });
      if (res.ok) {
        if (res.data?.overview) {
          state.superAdminOverview = res.data.overview;
        } else if (state.superAdminOverview) {
          state.superAdminOverview = { ...state.superAdminOverview, emailLogs: [] };
        }
        showToast('All email logs cleared.');
      } else {
        btn.removeAttribute('data-busy');
        showToast(res.data?.error || 'Could not clear email logs.');
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-demo-action]').forEach((btn) => {
    btn.onclick = async () => {
      const action = btn.getAttribute('data-demo-action') as 'approve' | 'reject' | 'extend' | null;
      const id = btn.getAttribute('data-demo-id') || '';
      if (!action || !id) return;
      const daysSel = document.querySelector<HTMLSelectElement | HTMLInputElement>(
        action === 'extend' ? `[data-demo-extend-days="${id}"]` : `[data-demo-approve-days="${id}"]`
      );
      const days = daysSel ? Number(daysSel.value || 3) : 3;
      const res = await api(`/api/superadmin/demo-requests/${encodeURIComponent(id)}/approve`, {
        method: 'POST',
        body: JSON.stringify({ action, days }),
      });
      if (res.ok) {
        if (res.data?.overview) state.superAdminOverview = res.data.overview;
        const otpSuffix = res.data?.otpCode ? ` · OTP: ${res.data.otpCode}` : '';
        showToast(
          action === 'reject'
            ? 'Demo request rejected.'
            : action === 'extend'
            ? `Demo extended by ${days} day(s)${otpSuffix}`
            : `Demo approved (${Math.min(3, days)}d)${otpSuffix}`
        );
      } else {
        showToast(res.data?.error || 'Could not update demo request.');
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-demo-delete]').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.getAttribute('data-demo-delete') || '';
      if (!id) return;
      const res = await api(`/api/superadmin/demo-requests/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        if (res.data?.overview) state.superAdminOverview = res.data.overview;
        showToast('Demo request deleted.');
      } else {
        showToast(res.data?.error || 'Could not remove demo request.');
      }
      render();
    };
  });

  document.getElementById('superadmin-saas-contact-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'superadmin-saas-contact') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const rechargePhone = String(fd.get('rechargePhone') || '').trim();
    const contactEmail = String(fd.get('contactEmail') || '').trim();
    const provider = String(fd.get('platformBankProvider') || 'easypaisa').trim();
    const bankName = String(fd.get('platformBankName') || '').trim();
    const accountTitle = String(fd.get('platformBankTitle') || '').trim();
    const accountNumber = String(fd.get('platformBankNumber') || '').trim();
    const iban = String(fd.get('platformBankIban') || '').trim();
    const instructions = String(fd.get('platformBankInstructions') || '').trim();

    if (!rechargePhone && !contactEmail) {
      showToast('Enter at least a WhatsApp number or Admin email.');
      return;
    }

    const baseSaas =
      state.superAdminOverview?.superAdminAccount?.saasConfig ||
      state.publicPricing?.saasConfig ||
      DEFAULT_SAAS_LANDING_CONFIG;

    state.busyAction = 'superadmin-saas-contact';
    render();
    const res = await api('/api/superadmin/saas', {
      method: 'POST',
      body: JSON.stringify({
        rechargePhone: rechargePhone || undefined,
        contactEmail: contactEmail || undefined,
        saasConfig: {
          ...baseSaas,
          contactEmail: contactEmail || baseSaas.contactEmail,
          platformBank: {
            provider,
            bankName,
            accountTitle,
            accountNumber,
            iban,
            instructions,
          },
        },
      }),
    });
    state.busyAction = null;
    if (res.ok && res.data?.overview) {
      state.superAdminOverview = res.data.overview;
      if (res.data.publicPricing) state.publicPricing = res.data.publicPricing;
      showToast('Super Admin WhatsApp, Email & Pakistani Bank details updated!');
    } else {
      showToast(res.data?.error || 'Could not update contact & bank details.');
    }
    render();
  });

  document.getElementById('superadmin-saas-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'superadmin-saas') return;
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const rechargePhone = String(fd.get('rechargePhone') || '').trim();
    const contactEmail = String(fd.get('contactEmail') || '').trim();
    const demoEmailRequired = form.querySelector<HTMLInputElement>('input[name="demoEmailRequired"]')?.checked ?? true;
    const requirePaymentVerification =
      form.querySelector<HTMLInputElement>('input[name="requirePaymentVerification"]')?.checked ?? false;
    const existingBank =
      state.superAdminOverview?.superAdminAccount?.saasConfig?.platformBank ||
      state.publicPricing?.saasConfig?.platformBank;

    const saasConfig = {
      brandName: String(fd.get('brandName') || '').trim(),
      brandSubtitle: String(fd.get('brandSubtitle') || '').trim(),
      trustLabel: String(fd.get('trustLabel') || '').trim(),
      heroHeadlineStart: String(fd.get('heroHeadlineStart') || '').trim(),
      heroHeadlineHighlight: String(fd.get('heroHeadlineHighlight') || '').trim(),
      heroSubtitle: String(fd.get('heroSubtitle') || '').trim(),
      primaryCtaLabel: String(fd.get('primaryCtaLabel') || '').trim(),
      demoCtaLabel: String(fd.get('demoCtaLabel') || '').trim(),
      featuresTitle: String(fd.get('featuresTitle') || '').trim(),
      featuresSubtitle: String(fd.get('featuresSubtitle') || '').trim(),
      modulesTitle: String(fd.get('modulesTitle') || '').trim(),
      modulesSubtitle: String(fd.get('modulesSubtitle') || '').trim(),
      pricingTitle: String(fd.get('pricingTitle') || '').trim(),
      pricingSubtitle: String(fd.get('pricingSubtitle') || '').trim(),
      monthlyCardHint: String(fd.get('monthlyCardHint') || '').trim(),
      yearlyCardHint: String(fd.get('yearlyCardHint') || '').trim(),
      contactTitle: String(fd.get('contactTitle') || '').trim(),
      contactSubtitle: String(fd.get('contactSubtitle') || '').trim(),
      contactEmail,
      demoEmailRequired,
      demoAccessLabel: String(fd.get('demoAccessLabel') || '').trim(),
      requirePaymentVerification,
      platformBank: existingBank,
    };

    const pricingModeRaw = String(fd.get('pricingMode') || 'formula');
    const pricingMode: 'formula' | 'fixed' | 'per_module' =
      pricingModeRaw === 'fixed' ? 'fixed' : pricingModeRaw === 'per_module' ? 'per_module' : 'formula';
    const modulePricesMonthly: Record<SchoolModuleKey, number> = {} as Record<SchoolModuleKey, number>;
    const modulePricesYearly: Record<SchoolModuleKey, number> = {} as Record<SchoolModuleKey, number>;
    for (const mod of SCHOOL_MODULE_CATALOG) {
      const mVal = Number(fd.get(`modMonthly_${mod.key}`));
      const yVal = Number(fd.get(`modYearly_${mod.key}`));
      modulePricesMonthly[mod.key] = Number.isFinite(mVal) && mVal >= 0 ? Math.round(mVal) : mod.defaultMonthlyPrice;
      modulePricesYearly[mod.key] = Number.isFinite(yVal) && yVal >= 0 ? Math.round(yVal) : mod.defaultYearlyPrice;
    }

    const pricingFormula = {
      pricingMode,
      monthlyUnder2kPrice: Number(fd.get('monthlyUnder2kPrice') ?? 6000),
      monthlyUnder5kPrice: Number(fd.get('monthlyUnder5kPrice') ?? 7500),
      monthlyAround5kPrice: Number(fd.get('monthlyAround5kPrice') ?? 9000),
      monthlyAbove5kPrice: Number(fd.get('monthlyAbove5kPrice') ?? 15000),
      monthlyAbove10kPrice: Number(fd.get('monthlyAbove10kPrice') ?? 30000),
      yearlyUnder2kPrice: Number(fd.get('yearlyUnder2kPrice') ?? 25000),
      yearlyUnder5kPrice: Number(fd.get('yearlyUnder5kPrice') ?? 30000),
      yearlyAround5kPrice: Number(fd.get('yearlyAround5kPrice') ?? 36000),
      yearlyAbove5kPrice: Number(fd.get('yearlyAbove5kPrice') ?? 45000),
      yearlyAbove10kPrice: Number(fd.get('yearlyAbove10kPrice') ?? 60000),
      incrementPerExtra5k: Number(fd.get('incrementPerExtra5k') ?? 5000),
      modulePricesMonthly,
      modulePricesYearly,
    };

    state.busyAction = 'superadmin-saas';
    render();
    const res = await api('/api/superadmin/saas', {
      method: 'POST',
      body: JSON.stringify({
        rechargePhone,
        contactEmail,
        saasConfig,
        pricingFormula,
      }),
    });
    state.busyAction = null;
    if (res.ok && res.data?.overview) {
      state.superAdminOverview = res.data.overview;
      if (res.data.publicPricing) {
        state.publicPricing = res.data.publicPricing;
      }
      showToast('SaaS landing copy, contact, and pricing formula published!');
    } else {
      showToast(res.data?.error || 'Could not save SaaS settings.');
    }
    render();
  });

  document.getElementById('superadmin-credentials-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'superadmin-credentials') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const currentPassword = String(fd.get('currentPassword') || '');
    const newId = String(fd.get('newId') || '').trim();
    const newName = String(fd.get('newName') || '').trim();
    const newPassword = String(fd.get('newPassword') || '').trim();
    const confirmPassword = String(fd.get('confirmPassword') || '').trim();

    if (newPassword && newPassword !== confirmPassword) {
      showToast('New password and confirm password do not match.');
      return;
    }

    state.busyAction = 'superadmin-credentials';
    render();
    const res = await api('/api/superadmin/credentials', {
      method: 'POST',
      body: JSON.stringify({
        currentPassword,
        newId: newId || undefined,
        newName: newName || undefined,
        newPassword: newPassword || undefined,
      }),
    });
    state.busyAction = null;
    if (res.ok && res.data) {
      if (res.data.user) {
        state.currentUser = res.data.user as UserProfile;
        localStorage.setItem(STORAGE_ACTIVE_USER_KEY, state.currentUser.id);
      }
      if (res.data.overview) {
        state.superAdminOverview = res.data.overview;
      }
      showToast(`Super Admin credentials saved (${state.currentUser.id})`);
    } else {
      showToast(res.data?.error || 'Could not update Super Admin credentials.');
    }
    render();
  });

  document.querySelectorAll<HTMLElement>('[data-sa-edit-fb-autofill]').forEach((btn) => {
    btn.onclick = () => {
      const inp = document.querySelector<HTMLInputElement>('input[data-sa-edit-fb-snippet]');
      if (!inp || !inp.value.trim()) {
        showToast('Paste your firebaseConfig snippet first.');
        return;
      }
      const parsed = parseFirebaseSnippetInput(inp.value);
      const form = document.getElementById('superadmin-edit-school-form') as HTMLFormElement | null;
      if (form) {
        if (parsed.projectId) (form.elements.namedItem('fbProjectId') as HTMLInputElement).value = parsed.projectId;
        if (parsed.apiKey) (form.elements.namedItem('fbApiKey') as HTMLInputElement).value = parsed.apiKey;
        if (parsed.appId) (form.elements.namedItem('fbAppId') as HTMLInputElement).value = parsed.appId;
        if (parsed.authDomain) (form.elements.namedItem('fbAuthDomain') as HTMLInputElement).value = parsed.authDomain;
        if (parsed.firestoreDatabaseId) (form.elements.namedItem('fbDatabaseId') as HTMLInputElement).value = parsed.firestoreDatabaseId;
        showToast(`Auto-filled fields for ${parsed.projectId || 'school project'}!`);
      }
    };
  });

  // Super Admin 4-Provider Multi-Cloud DB Management
  const readCloudDbFormConfig = (form: HTMLFormElement): { config: SchoolCloudDbConfig; storageLimitMb?: number } => {
    const fd = new FormData(form);
    const providerRaw = String(fd.get('provider') || 'platform') as CloudDbProvider;
    const provider: CloudDbProvider =
      providerRaw === 'firebase' ||
      providerRaw === 'supabase' ||
      providerRaw === 'cloudflare' ||
      providerRaw === 'custom_postgres'
        ? providerRaw
        : 'platform';
    const rawCap = String(fd.get('storageLimitMb') ?? '').trim();
    const storageLimitMb = rawCap !== '' && !Number.isNaN(Number(rawCap)) ? Math.max(10, Number(rawCap)) : undefined;
    const trim = (name: string) => String(fd.get(name) || '').trim() || undefined;
    return {
      storageLimitMb,
      config: {
        provider,
        enabled: provider !== 'platform',
        ownerEmail: trim('ownerEmail'),
        projectId: trim('projectId'),
        apiKey: trim('apiKey'),
        appId: trim('appId'),
        authDomain: trim('authDomain'),
        firestoreDatabaseId: trim('firestoreDatabaseId'),
        supabaseUrl: trim('supabaseUrl'),
        supabaseAnonKey: trim('supabaseAnonKey'),
        supabaseServiceKey: trim('supabaseServiceKey'),
        cloudflareAccountId: trim('cloudflareAccountId'),
        cloudflareD1DatabaseId: trim('cloudflareD1DatabaseId'),
        cloudflareApiToken: trim('cloudflareApiToken'),
        cloudflareWorkerUrl: trim('cloudflareWorkerUrl'),
        connectionString: trim('connectionString'),
        dbName: trim('dbName'),
      },
    };
  };

  document.querySelectorAll<HTMLSelectElement>('select[data-sa-clouddb-provider]').forEach((sel) => {
    sel.onchange = () => {
      const schoolId = sel.getAttribute('data-sa-clouddb-provider') || '';
      const chosen = sel.value;
      (['firebase', 'supabase', 'cloudflare', 'custom_postgres'] as const).forEach((p) => {
        const panel = document.querySelector<HTMLElement>(`[data-provider-fields="${schoolId}-${p}"]`);
        if (panel) {
          panel.classList.toggle('hidden', chosen !== p);
        }
      });
    };
  });

  document.querySelectorAll<HTMLFormElement>('form[data-sa-clouddb-form]').forEach((form) => {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const schoolId = form.getAttribute('data-sa-clouddb-form') || '';
      if (!schoolId) return;
      const { config, storageLimitMb } = readCloudDbFormConfig(form);
      if (config.provider === 'firebase' && !config.projectId) {
        showToast('Enter Firebase Project ID to enable Firebase DB.');
        return;
      }
      if (config.provider === 'supabase' && (!config.supabaseUrl || !config.supabaseServiceKey)) {
        showToast('Enter Supabase Project URL and Service Role Key.');
        return;
      }
      if (config.provider === 'custom_postgres' && !config.connectionString) {
        showToast('Enter PostgreSQL / Hosting sync DSN or REST endpoint URL.');
        return;
      }
      state.busyAction = `sa-clouddb-save-${schoolId}`;
      render();
      if (storageLimitMb !== undefined) {
        await api(`/api/superadmin/schools/${encodeURIComponent(schoolId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ storageLimitMb }),
        });
      }
      const res = await api(`/api/superadmin/schools/${encodeURIComponent(schoolId)}/cloud-db-config`, {
        method: 'POST',
        body: JSON.stringify({ config }),
      });
      state.busyAction = null;
      if (res.ok && res.data?.overview) {
        state.superAdminOverview = res.data.overview;
        await releaseCustomSchoolFirebase(schoolId);
        showToast(`Cloud DB (${config.provider}) & storage cap saved!`);
      } else {
        showToast(res.data?.error || 'Could not save Cloud DB configuration.');
      }
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-sa-clouddb-migrate]').forEach((btn) => {
    btn.onclick = async () => {
      const schoolId = btn.getAttribute('data-sa-clouddb-migrate') || '';
      if (!schoolId) return;
      const form = document.querySelector<HTMLFormElement>(`form[data-sa-clouddb-form="${schoolId}"]`);
      const parsed = form ? readCloudDbFormConfig(form) : { config: null };
      state.busyAction = `sa-clouddb-migrate-${schoolId}`;
      render();
      try {
        const res = await api(`/api/superadmin/schools/${encodeURIComponent(schoolId)}/cloud-db/migrate`, {
          method: 'POST',
          body: JSON.stringify({ config: parsed.config }),
        });
        if (!res.ok) {
          showToast(res.data?.error || 'Cloud DB migration failed.');
          return;
        }
        if (res.data?.requiresClientFirebasePush && res.data?.snapshot) {
          const snap = res.data.snapshot;
          const fbCfg = parsed.config;
          if (fbCfg?.projectId && fbCfg?.apiKey && fbCfg?.appId) {
            const out = await syncWorkspaceToCustomSchoolFirestore({
              schoolId,
              schoolName: snap.schoolName,
              schoolCode: snap.schoolCode,
              cfg: {
                enabled: true,
                projectId: fbCfg.projectId,
                apiKey: fbCfg.apiKey,
                appId: fbCfg.appId,
                authDomain: fbCfg.authDomain,
                firestoreDatabaseId: fbCfg.firestoreDatabaseId,
                ownerEmail: fbCfg.ownerEmail,
              },
              dateKey: state.selectedDate,
              classes: snap.classes,
              leaveRequests: snap.leaveRequests,
              auditLogs: snap.auditLogs,
              teacherAllocations: snap.teacherAllocations,
              passwordResetRequests: snap.passwordResetRequests,
              notifications: snap.notifications,
            });
            const ack = await api(`/api/superadmin/schools/${encodeURIComponent(schoolId)}/firebase-synced`, {
              method: 'POST',
              body: JSON.stringify({ ownerEmail: out.email }),
            });
            if (ack.ok && ack.data?.overview) {
              state.superAdminOverview = ack.data.overview;
            }
            showToast(`Migrated ${out.syncedClasses} classes to Firebase (${out.projectId})!`);
          } else {
            if (res.data?.overview) state.superAdminOverview = res.data.overview;
            showToast(res.data?.summary || 'Firebase config saved (add API Key + App ID to push snapshot).');
          }
        } else {
          if (res.data?.overview) state.superAdminOverview = res.data.overview;
          showToast(res.data?.summary || 'Database shifted cleanly!');
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Migration failed.');
      } finally {
        state.busyAction = null;
        render();
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-sa-clouddb-reset]').forEach((btn) => {
    btn.onclick = async () => {
      const schoolId = btn.getAttribute('data-sa-clouddb-reset') || '';
      if (!schoolId) return;
      state.busyAction = `sa-clouddb-save-${schoolId}`;
      render();
      const res = await api(`/api/superadmin/schools/${encodeURIComponent(schoolId)}/cloud-db-config`, {
        method: 'POST',
        body: JSON.stringify({ config: { provider: 'platform', enabled: false } }),
      });
      state.busyAction = null;
      if (res.ok && res.data?.overview) {
        state.superAdminOverview = res.data.overview;
        await releaseCustomSchoolFirebase(schoolId);
        showToast('School database reset to Platform Default (Cloudflare DO).');
      } else {
        showToast(res.data?.error || 'Could not reset school database.');
      }
      render();
    };
  });

  // Super Admin Budget 5k PDF, Yearly Vouchers & 1-Day Module Launch Popup
  document.querySelectorAll<HTMLElement>('[data-action="download-budget-5k-pdf"]').forEach((btn) => {
    btn.onclick = async () => {
      try {
        const headers: Record<string, string> = {};
        if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
        const resp = await fetch(buildApiUrl('/api/superadmin/budget-guide-pdf'), { headers });
        if (!resp.ok) {
          showToast('Could not generate 5,000-user budget PDF.');
          return;
        }
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Backend-Budget-5000-Users-Plan.pdf';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
        showToast('5,000-User Rs. 9,000 Budget PDF downloaded!');
      } catch {
        showToast('Could not download 5,000-user budget PDF.');
      }
    };
  });

  document.getElementById('create-voucher-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'create-voucher') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const code = String(fd.get('code') || '').trim().toUpperCase();
    const discountPercent = Number(fd.get('discountPercent') || 0);
    const note = String(fd.get('note') || '').trim();
    if (!code || discountPercent <= 0) {
      showToast('Enter voucher code and valid discount percentage (1–80%).');
      return;
    }
    state.busyAction = 'create-voucher';
    render();
    const res = await api('/api/superadmin/vouchers', {
      method: 'POST',
      body: JSON.stringify({ code, discountPercent, note: note || undefined }),
    });
    state.busyAction = null;
    if (res.ok && res.data?.overview) {
      state.superAdminOverview = res.data.overview;
      showToast(`Yearly Voucher ${code} (-${discountPercent}%) created!`);
    } else {
      showToast(res.data?.error || 'Could not create yearly voucher.');
    }
    render();
  });

  document.querySelectorAll<HTMLElement>('[data-delete-voucher]').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.getAttribute('data-delete-voucher') || '';
      if (!id || btn.dataset.deleting === '1') return;
      btn.dataset.deleting = '1';
      const row = btn.closest('tr, .card-surface, .card-surface-3d');
      if (row) row.classList.add('card-deleting');
      const savedY = window.scrollY;
      const res = await api(`/api/superadmin/vouchers/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok && res.data?.overview) {
        state.superAdminOverview = res.data.overview;
        await new Promise((r) => setTimeout(r, row ? 140 : 0));
        render();
        window.scrollTo(0, savedY);
        showToast('Yearly voucher deleted.');
      } else {
        delete btn.dataset.deleting;
        if (row) row.classList.remove('card-deleting');
        showToast(res.data?.error || 'Could not delete voucher.');
      }
    };
  });

  document.getElementById('launch-module-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'launch-module') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const title = String(fd.get('title') || '').trim();
    const moduleKey = String(fd.get('moduleKey') || 'new_module').trim();
    const platformScope = String(fd.get('platformScope') || 'all').trim();
    const description = String(fd.get('description') || '').trim();
    if (!title || !description) {
      showToast('Enter feature title and announcement message.');
      return;
    }
    state.busyAction = 'launch-module';
    render();
    const res = await api('/api/superadmin/launch-module', {
      method: 'POST',
      body: JSON.stringify({ title, moduleKey, platformScope, description }),
    });
    state.busyAction = null;
    if (res.ok) {
      if (res.data?.overview) state.superAdminOverview = res.data.overview;
      if (res.data?.announcement) {
        state.activeModuleLaunch = res.data.announcement;
        state.dismissedModuleLaunchId = null;
      }
      showToast('24-Hour Module Launch Popup broadcasted to Web, EXE & APK!');
    } else {
      showToast(res.data?.error || 'Could not publish module launch popup.');
    }
    render();
  });

  document.querySelectorAll<HTMLElement>('[data-action="clear-module-launch"]').forEach((btn) => {
    btn.onclick = async () => {
      const res = await api('/api/superadmin/launch-module', { method: 'DELETE' });
      if (res.ok) {
        if (res.data?.overview) state.superAdminOverview = res.data.overview;
        state.activeModuleLaunch = null;
        showToast('Module launch broadcast stopped.');
      } else {
        showToast(res.data?.error || 'Could not stop broadcast.');
      }
      render();
    };
  });

  document.getElementById('factory-reset-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const confirmText = String(fd.get('confirmText') || '').trim();
    if (confirmText.toUpperCase() !== 'RESET') {
      showToast('Please type RESET exactly to confirm');
      return;
    }
    state.busyAction = 'factory-reset';
    render();
    const res = await api('/api/admin/factory-reset', {
      method: 'POST',
      body: JSON.stringify({ confirmText: 'RESET' }),
    });
    state.busyAction = null;
    if (res.ok && res.data) {
      state.factoryResetModalOpen = false;
      applyWorkspace(res.data);
      showToast('All school records wiped clean to fresh state!');
    } else {
      showToast(res.data?.error || 'Failed to reset school data');
    }
    render();
  });

  document.querySelectorAll<HTMLElement>('[data-course-teacher-pick]').forEach((el) => {
    el.onclick = () => {
      state.courseTeacherFilter = el.dataset.courseTeacherPick || 'All';
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-pick-teacher-subject]').forEach((el) => {
    el.onclick = () => {
      state.courseSelectedSubjectId = el.dataset.pickTeacherSubject || '';
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-course-subject-chip]').forEach((el) => {
    el.onclick = () => {
      state.courseClassFilter = el.dataset.courseSubjectChip || 'All';
      render();
    };
  });

  document.querySelectorAll<HTMLSelectElement>('[data-action="course-select-subject"]').forEach((sel) => {
    sel.onchange = () => {
      state.courseSelectedSubjectId = sel.value;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="voice-lang-select"]').forEach((btn) => {
    btn.onclick = () => {
      const lang = btn.dataset.lang === 'ur-PK' ? 'ur-PK' : 'en-US';
      micLang = lang;
      if (state.voiceLogRecording || state.busyAction === 'voice-bullets' || state.voiceLogLang === lang) return;
      state.voiceLogLang = lang;
      formattedDiary = '';
      if (state.voiceLogTranscript.trim()) void formatVoiceToBullets(state.voiceLogTranscript);
      else render();
    };
  });

  const voiceTranscriptArea = document.querySelector<HTMLTextAreaElement>('[data-voice-transcript]');
  if (voiceTranscriptArea) {
    voiceTranscriptArea.readOnly = state.voiceLogRecording;
    voiceTranscriptArea.oninput = () => {
      const edited = formattedDiary === state.voiceLogLang + state.voiceLogTranscript.trim();
      state.voiceLogTranscript = voiceTranscriptArea.value;
      if (edited) formattedDiary = state.voiceLogTranscript.trim() ? state.voiceLogLang + state.voiceLogTranscript.trim() : '';
    };
  }
  const formatVoiceToBullets = async (rawTranscript: string) => {
    const clean = rawTranscript.trim();
    if (!clean) {
      showToast('Speak or write your lesson notes first.');
      return;
    }
    const localBullets = splitSpokenTextToBulletsLocal(clean);
    if (!localBullets.length || localBullets.length > 20 || clean.length > 4000) {
      render();
      showToast('Use 1–20 points and up to 4,000 characters.');
      return false;
    }
    const language = state.voiceLogLang;
    state.busyAction = 'voice-bullets';
    render();
    const selectedSub = state.subjectClasses.find((s) => s.id === state.courseSelectedSubjectId);
    let aiBullets: string[] | null = null;
    let chapterHint: string | undefined = undefined;
    try {
      const res = state.isOnline
        ? await api('/api/teacher/voice-bullets', {
            method: 'POST',
            body: JSON.stringify({
              transcript: localBullets.join('\n'),
              lang: state.voiceLogLang,
              subjectName: selectedSub?.subjectName,
              className: selectedSub?.className,
            }),
          })
        : { ok: false, data: null };
      if (res.ok && res.data?.usedAi && Array.isArray(res.data.bullets) && res.data.bullets.length > 0) {
        aiBullets = res.data.bullets;
        chapterHint = typeof res.data.chapterOrTopic === 'string' ? res.data.chapterOrTopic : undefined;
      }
    } catch {
      // fallback
    }
    state.busyAction = null;
    if (state.voiceLogTranscript.trim() !== clean || language !== state.voiceLogLang) {
      render();
      return false;
    }
    const offlinePoints = lessonPoints(localBullets, language === 'en-US');
    const points = aiBullets || offlinePoints || localBullets;
    if (points && points.length > 0) {
      state.voiceLogTranscript = points.map((s: string) => '• ' + s.replace(/^•\s*/, '')).join('\n');
      formattedDiary = state.voiceLogLang + state.voiceLogTranscript;
      render();
      const topic = document.querySelector<HTMLInputElement>('#teacher-upload-course-form input[name="chapterOrTopic"]');
      if (topic && !topic.value.trim() && chapterHint) {
        topic.value = String(chapterHint).slice(0, 45).trim();
      }
      return true;
    }
    render();
    showToast('Original notes retained for editing.');
    return false;
  };

  document.querySelectorAll<HTMLElement>('[data-action="convert-voice-bullets"]').forEach((btn) => {
    btn.onclick = () => {
      void formatVoiceToBullets(state.voiceLogTranscript);
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="toggle-course-voice"]').forEach((btn) => {
    btn.onclick = () => {
      // STOP immediately whenever recording is active (SpeechRecognition, MediaRecorder, or Android Voice)
      if (state.voiceLogRecording || activeCourseVoiceStop || voiceRecognition) {
        state.voiceLogRecording = false;
        const stopper = activeCourseVoiceStop;
        activeCourseVoiceStop = null;
        if (stopper) {
          stopper();
          return;
        }
        if (voiceRecognition) {
          const recRef = voiceRecognition;
          voiceRecognition = null;
          try {
            recRef.stop();
          } catch {
            try {
              recRef.abort?.();
            } catch {
              // ignore
            }
          }
        }
        cancelAndroidVoice();
        render();
        return;
      }

      const selectedSub = state.subjectClasses.find((s) => s.id === state.courseSelectedSubjectId);

      const triggerAndroidVoiceFallback = (): boolean => {
        if (
          startAndroidVoice(micLang, (text) => {
            activeCourseVoiceStop = null;
            state.voiceLogRecording = false;
            if (!text || !document.querySelector('[data-voice-transcript]')) {
              render();
              return;
            }
            state.voiceLogTranscript = splitSpokenTextToBulletsLocal(
              state.voiceLogTranscript + '\n' + text
            )
              .map((p) => '• ' + p)
              .join('\n');
            void formatVoiceToBullets(state.voiceLogTranscript);
          })
        ) {
          state.voiceLogRecording = true;
          activeCourseVoiceStop = () => {
            cancelAndroidVoice();
            state.voiceLogRecording = false;
            render();
          };
          render();
          return true;
        }
        return false;
      };

      const startAudioClipRecorder = async (): Promise<boolean> => {
        if (
          typeof navigator === 'undefined' ||
          !navigator.mediaDevices?.getUserMedia ||
          typeof MediaRecorder === 'undefined'
        ) {
          return false;
        }
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const mimeCandidates = [
            'audio/webm;codecs=opus',
            'audio/webm',
            'audio/mp4',
            'audio/ogg;codecs=opus',
            'audio/ogg',
          ];
          const chosenMime = mimeCandidates.find(
            (m) => typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(m)
          );
          const recorder = chosenMime
            ? new MediaRecorder(stream, { mimeType: chosenMime })
            : new MediaRecorder(stream);
          const chunks: Blob[] = [];
          let cancelled = false;

          recorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) chunks.push(ev.data);
          };

          recorder.onstop = async () => {
            stream.getTracks().forEach((t) => {
              try {
                t.stop();
              } catch {
                // ignore
              }
            });
            activeCourseVoiceStop = null;
            state.voiceLogRecording = false;
            if (cancelled || chunks.length === 0) {
              render();
              return;
            }
            const blob = new Blob(chunks, { type: recorder.mimeType || chosenMime || 'audio/webm' });
            if (blob.size < 250) {
              render();
              showToast('No audio captured. Tap Speak and speak closer to the mic.');
              return;
            }
            state.busyAction = 'voice-bullets';
            render();
            try {
              const dataUrl = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result || ''));
                reader.onerror = () => reject(new Error('Could not read audio clip'));
                reader.readAsDataURL(blob);
              });
              const tr = await api('/api/voice/transcribe', {
                method: 'POST',
                body: JSON.stringify({
                  audioDataUrl: dataUrl,
                  lang: micLang,
                  mode: state.voiceLogLang === 'ur-PK' ? 'urdu' : 'english',
                  subjectName: selectedSub?.subjectName,
                  className: selectedSub?.className,
                }),
              });
              state.busyAction = null;
              if (tr.ok && tr.data?.transcript) {
                const spoken = String(tr.data.transcript).trim();
                const merged = [state.voiceLogTranscript.trim(), spoken].filter(Boolean).join('\n');
                state.voiceLogTranscript = splitSpokenTextToBulletsLocal(merged)
                  .map((p) => '• ' + p)
                  .join('\n');
                await formatVoiceToBullets(state.voiceLogTranscript);
              } else if (tr.data?.needsKey && isAndroidApp() && triggerAndroidVoiceFallback()) {
                return;
              } else {
                render();
                showToast(
                  tr.data?.error ||
                    'Could not transcribe voice recording. You can type your points below.'
                );
              }
            } catch {
              state.busyAction = null;
              render();
              showToast('Could not process audio recording.');
            }
          };

          activeCourseVoiceStop = () => {
            try {
              if (recorder.state !== 'inactive') {
                recorder.stop();
              } else {
                cancelled = true;
                stream.getTracks().forEach((t) => t.stop());
                state.voiceLogRecording = false;
                render();
              }
            } catch {
              cancelled = true;
              stream.getTracks().forEach((t) => t.stop());
              state.voiceLogRecording = false;
              render();
            }
          };

          state.voiceLogRecording = true;
          recorder.start(400);
          render();
          showToast('🎙️ Listening... Speak now, then tap ⏹ Stop when finished.');
          return true;
        } catch {
          return false;
        }
      };

      const SpeechRec =
        (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

      // On Android APK WebView or browsers without SpeechRecognition, prefer in-page MediaRecorder -> Gemini Transcribe, then native Android Speech Intent fallback
      if (!SpeechRec || isAndroidApp()) {
        void (async () => {
          const startedRecorder = await startAudioClipRecorder();
          if (startedRecorder) return;

          if (triggerAndroidVoiceFallback()) {
            return;
          }
          showToast('Microphone permission denied or unavailable. Please allow mic access or type notes.');
        })();
        return;
      }

      try {
        const rec = new SpeechRec();
        rec.lang = micLang;
        rec.continuous = true;
        rec.interimResults = true;
        let baseText = state.voiceLogTranscript.trim();
        let stopped = false;
        let stopSafetyTimer: number | null = null;
        let lastSpeech = 0;
        let previous = '';
        const pauseOffsets = new Set<number>();

        const finalizeStop = () => {
          if (stopSafetyTimer !== null) {
            window.clearTimeout(stopSafetyTimer);
            stopSafetyTimer = null;
          }
          stopped = true;
          state.voiceLogRecording = false;
          if (voiceRecognition === rec) voiceRecognition = null;
          activeCourseVoiceStop = null;
          try {
            rec.stop();
          } catch {
            try {
              rec.abort?.();
            } catch {
              // ignore
            }
          }
          if (state.voiceLogTranscript.trim() && state.voiceLogTranscript.trim() !== baseText) {
            void formatVoiceToBullets(state.voiceLogTranscript);
          } else {
            render();
          }
        };

        activeCourseVoiceStop = () => {
          stopped = true;
          state.voiceLogRecording = false;
          try {
            rec.stop();
          } catch {
            try {
              rec.abort?.();
            } catch {
              // ignore
            }
          }
          stopSafetyTimer = window.setTimeout(() => {
            if (voiceRecognition === rec || activeCourseVoiceStop) {
              finalizeStop();
            }
          }, 350);
          render();
        };

        rec.onresult = (ev: any) => {
          if (voiceRecognition !== rec) return;
          let speech = '';
          for (let i = 0; i < ev.results.length; i++) {
            const text = ev.results[i][0]?.transcript?.trim();
            if (text) speech += (speech ? ' ' : '') + text;
          }
          if (!speech) return;
          if (lastSpeech && Date.now() - lastSpeech >= 1000 && previous && speech.startsWith(previous + ' ')) {
            pauseOffsets.add(previous.length);
          }
          if (previous !== speech) lastSpeech = Date.now();
          previous = speech;
          let segmented = speech;
          for (const offset of Array.from(pauseOffsets).reverse()) {
            if (segmented[offset] === ' ') {
              segmented = segmented.slice(0, offset) + '\n' + segmented.slice(offset + 1);
            } else {
              pauseOffsets.delete(offset);
            }
          }
          const combined = splitSpokenTextToBulletsLocal([baseText, segmented].filter(Boolean).join('\n'))
            .map((p) => '• ' + p)
            .join('\n');
          state.voiceLogTranscript = combined;
          const ta = document.querySelector<HTMLTextAreaElement>('[data-voice-transcript]');
          if (ta) ta.value = combined;
        };

        rec.onerror = (ev: any) => {
          if (voiceRecognition !== rec) return;
          const errCode = String(ev?.error || '');
          // Ignore harmless silence/abort errors so mic doesn't die before user speaks or stops
          if (errCode === 'no-speech' || errCode === 'aborted') {
            return;
          }
          // Network or blocked browser SpeechRecognition -> fall back seamlessly to MediaRecorder
          if (errCode === 'network' || errCode === 'service-not-allowed') {
            stopped = true;
            voiceRecognition = null;
            activeCourseVoiceStop = null;
            state.voiceLogRecording = false;
            try {
              rec.abort?.();
            } catch {
              // ignore
            }
            void (async () => {
              const okRec = await startAudioClipRecorder();
              if (!okRec) {
                render();
                showToast('Microphone service unavailable in this browser. Type notes below.');
              }
            })();
            return;
          }
          stopped = true;
          state.voiceLogRecording = false;
          voiceRecognition = null;
          activeCourseVoiceStop = null;
          render();
          showToast('Microphone permission denied or unavailable.');
        };

        rec.onend = () => {
          if (stopSafetyTimer !== null) {
            window.clearTimeout(stopSafetyTimer);
            stopSafetyTimer = null;
          }
          if (voiceRecognition !== rec) return;
          if (!stopped && state.voiceLogRecording && document.querySelector('[data-voice-transcript]')) {
            if (state.voiceLogTranscript.trim() !== baseText) {
              baseText = state.voiceLogTranscript.trim();
            }
            pauseOffsets.clear();
            lastSpeech = 0;
            previous = '';
            try {
              rec.start();
              return;
            } catch {
              // fall through to finish cleanly
            }
          }
          const wasRecording = state.voiceLogRecording;
          state.voiceLogRecording = false;
          voiceRecognition = null;
          activeCourseVoiceStop = null;
          if ((wasRecording || stopped) && state.voiceLogTranscript.trim()) {
            void formatVoiceToBullets(state.voiceLogTranscript);
          } else {
            render();
          }
        };

        voiceRecognition = rec;
        state.voiceLogRecording = true;
        rec.start();
        render();
        showToast('🎙️ Listening... Speak your lesson or Today’s Diary, then tap ⏹ Stop.');
      } catch {
        voiceRecognition = null;
        activeCourseVoiceStop = null;
        state.voiceLogRecording = false;
        void (async () => {
          const okRec = await startAudioClipRecorder();
          if (!okRec) {
            showToast('Could not start microphone.');
            render();
          }
        })();
      }
    };
  });

  const teacherPhotoInput = document.getElementById('teacher-course-photo-input') as HTMLInputElement | null;
  const teacherPhotoPreviewWrap = document.getElementById('teacher-photo-preview-wrap');
  const teacherPhotoPreviewName = document.getElementById('teacher-photo-preview-name');
  const teacherPhotoClearBtn = document.getElementById('teacher-photo-clear-btn');

  if (teacherPhotoInput) {
    teacherPhotoInput.onchange = async () => {
      const file = teacherPhotoInput.files?.[0];
      if (!file) return;
      try {
        const out=await prepare(file,compressPhotoSilently);
        courseDocumentText=out.text;
        state.courseDraftPdfDataUrl = out.dataUrl;
        state.courseDraftPdfName = out.photoOriginalMeta.fileName;
        state.courseDraftPdfSize=Math.floor(out.dataUrl.split(',')[1].length*0.75);
        courseDraftMimeType = out.photoOriginalMeta.mimeType;
        courseDraftPhotoMeta = out.photoOriginalMeta;
        if (teacherPhotoPreviewWrap && teacherPhotoPreviewName) {
          teacherPhotoPreviewName.textContent=out.photoOriginalMeta.fileName+' · '+Math.ceil(out.dataUrl.length*0.75/1024)+' KB';
          teacherPhotoPreviewWrap.classList.remove('hidden');
        }
        // Preserve unsaved form values while the attachment preview is visible.
      } catch (err) {
        teacherPhotoInput.value = '';
        showToast(err instanceof Error ? err.message : 'Could not load selected photo');
      }
    };
  }

  if (teacherPhotoClearBtn) {
    teacherPhotoClearBtn.onclick = () => {
      state.courseDraftPdfDataUrl = '';
      state.courseDraftPdfName = '';
      state.courseDraftPdfSize = 0;
      courseDraftMimeType = '';
      courseDraftPhotoMeta = null;
      if (teacherPhotoInput) teacherPhotoInput.value = '';
      if (teacherPhotoPreviewWrap) teacherPhotoPreviewWrap.classList.add('hidden');
    };
  }

  document.getElementById('admin-assign-course-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'assign-course') return;
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const className = String(fd.get('className') || 'Nursery');
    const subjectName = String(fd.get('subjectName') || '').trim();
    const teacherId = String(fd.get('teacherId') || '').trim();
    const schedule = String(fd.get('schedule') || '').trim() || undefined;
    const room = String(fd.get('room') || '').trim() || undefined;
    const allCheckboxes = Array.from(
      form.querySelectorAll<HTMLInputElement>('input[name="targetStudentIds"]')
    );
    const checkedIds = allCheckboxes.filter((cb) => cb.checked).map((cb) => cb.value.trim()).filter(Boolean);
    const allChecked = allCheckboxes.length === 0 || checkedIds.length === allCheckboxes.length;
    const targetStudentIds = allChecked ? [] : checkedIds;

    if (!subjectName || !teacherId) {
      showToast('Please enter Subject Name and choose a Teacher');
      return;
    }

    state.busyAction = 'assign-course';
    render();
    const res = await api('/api/admin/subjects', {
      method: 'POST',
      body: JSON.stringify({
        className,
        subjectName,
        teacherId,
        schedule: schedule || 'Course Syllabus',
        room: room || 'Assigned Class',
        targetStudentIds: targetStudentIds.length > 0 ? targetStudentIds : undefined,
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      await reloadWorkspace();
      showToast(
        allChecked
          ? `Course assigned to all students in ${className}`
          : `Course assigned to ${targetStudentIds.length} selected student(s) in ${className}`
      );
    } else {
      render();
      showToast(res.data?.error || 'Could not assign course');
    }
  });

  document.getElementById('teacher-upload-course-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'upload-course') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const subjectClassId = String(fd.get('subjectClassId') || state.courseSelectedSubjectId || '').trim();
    const chapterOrTopic = String(fd.get('chapterOrTopic') || '').trim() || undefined;
    const uploadDateKey = String(fd.get('uploadDateKey') || getTodayDateKey()).trim();
    const rawVoiceTranscript = String(fd.get('voiceTranscript') || state.voiceLogTranscript || '').trim();
    if(state.voiceLogRecording||state.busyAction==='voice-bullets'){showToast('Finish recording and formatting first.');return}
    if(rawVoiceTranscript&&formattedDiary!==state.voiceLogLang+rawVoiceTranscript){
      const formattedOk = await formatVoiceToBullets(rawVoiceTranscript);
      if(!formattedOk){
        const fallbackBullets = splitSpokenTextToBulletsLocal(rawVoiceTranscript);
        if(fallbackBullets.length===0||fallbackBullets.length>20||rawVoiceTranscript.length>4000){
          return;
        }
        state.voiceLogTranscript = fallbackBullets.map((p) => '• ' + p).join('\n');
        formattedDiary = state.voiceLogLang + state.voiceLogTranscript;
      }
    }
    const voiceBullets=splitSpokenTextToBulletsLocal(state.voiceLogTranscript);
    if(voiceBullets.length>20||state.voiceLogTranscript.length>4000){showToast('Use up to 20 points and 4,000 characters.');return;}

    if (!subjectClassId) {
      showToast('No assigned subject found for your account.');
      return;
    }
    if (voiceBullets.length === 0 && !rawVoiceTranscript && !state.courseDraftPdfDataUrl) {
      showToast('Speak or enter today\'s lesson points, or attach a board photo.');
      return;
    }

    const isDiaryTab = state.teacherCourseSubTab === 'diary';
    const diaryExtract = extractDiaryFromLessonContent(
      voiceBullets.join('\n') || rawVoiceTranscript,
      voiceBullets,
      isDiaryTab
    );
    const materialType: CourseMaterialType = isDiaryTab
      ? 'diary'
      : voiceBullets.length > 0
      ? 'voice_log'
      : state.courseDraftPdfDataUrl
      ? 'photo'
      : 'notes';

    state.busyAction = 'upload-course';
    render();
    const clientLocalTime = getClientLocalTime();
    const res = await api('/api/courses', {
      method: 'POST',
      body: JSON.stringify({
        subjectClassId,
        chapterOrTopic:chapterOrTopic||document.querySelector<HTMLInputElement>('#teacher-upload-course-form input[name="chapterOrTopic"]')?.value.trim()||undefined,
        textContent:[voiceBullets.join('\n'),state.courseDraftPdfDataUrl&&courseDocumentText].filter(Boolean).join('\n')||undefined,
        voiceBullets: voiceBullets.length > 0 ? voiceBullets : undefined,
        isVoiceLog: !isDiaryTab && voiceBullets.length > 0,
        hasDiary: diaryExtract.hasDiary || isDiaryTab,
        diaryText: diaryExtract.diaryText || undefined,
        diaryBullets: diaryExtract.diaryBullets.length > 0 ? diaryExtract.diaryBullets : undefined,
        uploadDateKey,
        clientLocalTime,
        materialType,
        pdfDataUrl: state.courseDraftPdfDataUrl || undefined,
        pdfFileName: state.courseDraftPdfName || undefined,
        pdfSizeBytes: state.courseDraftPdfSize || undefined,
        attachmentMimeType: courseDraftMimeType || undefined,
        photoOriginalMeta: courseDraftPhotoMeta || undefined,
        pdfAccessMode: 'open_and_download',
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      document.getElementById('teacher-upload-course-form')?.setAttribute('data-discard','true');
      state.courseDraftPdfDataUrl = '';
      state.courseDraftPdfName = '';
      state.courseDraftPdfSize = 0;
      state.courseDraftTextContent = '';
      state.voiceLogTranscript = '';
      state.voiceLogBulletsText = '';
      courseDraftMimeType = '';
      courseDraftPhotoMeta = null;
      const savedItem = res.data?.item || res.data?.material;
      if (savedItem?.materialType === 'diary') {
        state.teacherCourseSubTab = 'diary';
      }
      await reloadWorkspace();
      showToast(
        savedItem?.materialType === 'diary'
          ? "Saved in Today's Diary & parents/students notified!"
          : savedItem?.hasDiary || diaryExtract.hasDiary
          ? "Lesson saved & Today's Diary separated into Diary section — Parents & students notified!"
          : 'Course lesson published & parents/students notified!'
      );
    } else {
      render();
      showToast(res.data?.error || 'Could not upload course entry');
    }
  });

  document.querySelectorAll<HTMLElement>('[data-view-course-pdf]').forEach((el) => {
    el.onclick = async () => {
      const id = el.dataset.viewCoursePdf;
      if (!id) return;
      const item = state.courseMaterials.find((m) => m.id === id);
      if (!item) return;

      if (state.isDemoMode) {
        const demoFile = getDemoCourseMaterialBlob(id);
        if (!demoFile) {
          showToast('No file preview available for this item');
          return;
        }
        if (state.courseViewingMaterial?.blobUrl) {
          URL.revokeObjectURL(state.courseViewingMaterial.blobUrl);
        }
        const blobUrl = URL.createObjectURL(demoFile.blob);
        state.courseViewingMaterial = { item, blobUrl };
        render();
        return;
      }

      if (!authToken) return;
      showToast('Opening attachment...');
      try {
        const resp = await fetch(buildApiUrl(`/api/courses/${encodeURIComponent(id)}/file`), {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!resp.ok) {
          const err = await resp.json().catch(() => ({}));
          showToast(err?.error || 'Could not open attachment');
          return;
        }
        const blob=await unpack(await resp.blob(),item.pdfFileName||'');
        if (state.courseViewingMaterial?.blobUrl) {
          URL.revokeObjectURL(state.courseViewingMaterial.blobUrl);
        }
        const mime=blob.type||'application/octet-stream';
        const blobUrl = URL.createObjectURL(new Blob([blob], { type: mime }));
        state.courseViewingMaterial = { item, blobUrl };
        render();
      } catch {
        showToast('Network error while loading file');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-download-course-pdf]').forEach((el) => {
    el.onclick = async () => {
      const id = el.dataset.downloadCoursePdf;
      if (!id) return;
      const item = state.courseMaterials.find((m) => m.id === id);

      if (state.isDemoMode) {
        const demoFile = getDemoCourseMaterialBlob(id);
        if (!demoFile) {
          showToast('No downloadable file attached');
          return;
        }
        const url = URL.createObjectURL(demoFile.blob);
        if (demoFile.blob.type.startsWith('image/')) {
          await downloadRestoredPhoto(url, item?.photoOriginalMeta, demoFile.fileName || item?.pdfFileName || `course-${id}.jpg`);
        } else {
          const a = document.createElement('a');
          a.href = url;
          a.download = demoFile.fileName || item?.pdfFileName || `demo-course-${id}.txt`;
          document.body.appendChild(a);
          a.click();
          a.remove();
        }
        URL.revokeObjectURL(url);
        showToast('Course photo saved');
        return;
      }

      if (!authToken) return;
      try {
        const resp = await fetch(
          buildApiUrl(`/api/courses/${encodeURIComponent(id)}/file?download=1`),
          {
            headers: { Authorization: `Bearer ${authToken}` },
          }
        );
        if (!resp.ok) {
          const err = await resp.json().catch(() => ({}));
          showToast(err?.error || 'Download is restricted for this file');
          return;
        }
        const blob=await unpack(await resp.blob(),item?.pdfFileName||'');
        const url = URL.createObjectURL(blob);
        const mime = (item?.attachmentMimeType || blob.type || '').toLowerCase();
        if(mime.startsWith('image/')){
          await downloadRestoredPhoto(url, item?.photoOriginalMeta, item?.pdfFileName || `course-${id}.jpg`);
        } else {
          const a = document.createElement('a');
          a.href = url;
          a.download = item?.pdfFileName || `course-${id}.jpg`;
          document.body.appendChild(a);
          a.click();
          a.remove();
        }
        URL.revokeObjectURL(url);
        showToast('Course file download started.');
      } catch {
        showToast('Network error while downloading file');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-download-submission-photo]').forEach((el) => {
    el.onclick = async () => {
      const raw = el.dataset.downloadSubmissionPhoto || '';
      const [matId, subId] = raw.split('|');
      if (!matId || !subId) return;
      const mat = state.courseMaterials.find((m) => m.id === matId);
      const sub = mat?.submissions?.find((s) => s.id === subId);
      if (!sub?.fileUrl) {
        showToast('No photo attached to this submission');
        return;
      }
      if(sub.fileUrl.startsWith('data:image/'))await downloadRestoredPhoto(sub.fileUrl,sub.photoOriginalMeta,sub.fileName);
      else {
        const blob=await unpack(await (await fetch(sub.fileUrl)).blob(),sub.fileName||'');
        const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=sub.fileName||'submission';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      }
      showToast('Submission downloaded');
    };
  });

  document.querySelectorAll<HTMLElement>('[data-delete-course]').forEach((el) => {
    el.onclick = async (ev) => {
      ev.stopPropagation();
      const id = el.dataset.deleteCourse;
      if (!id || el.dataset.deleting === '1') return;
      if (!confirm('Delete this entry permanently?')) return;
      el.dataset.deleting = '1';
      el.setAttribute('disabled', 'true');
      const cardEl = document.querySelector<HTMLElement>(`[data-course-card="${CSS.escape(id)}"]`);
      if (cardEl) {
        cardEl.classList.add('card-deleting');
      }
      const savedY = window.scrollY;
      const res = await api(`/api/courses/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        if (state.courseViewingMaterial?.item.id === id) {
          URL.revokeObjectURL(state.courseViewingMaterial.blobUrl);
          state.courseViewingMaterial = null;
        }
        state.courseMaterials = state.courseMaterials.filter((m) => m.id !== id);
        await new Promise((r) => window.setTimeout(r, cardEl ? 180 : 0));
        render();
        window.scrollTo(0, savedY);
        showToast('Entry removed');
      } else {
        delete el.dataset.deleting;
        el.removeAttribute('disabled');
        if (cardEl) cardEl.classList.remove('card-deleting');
        showToast(res.data?.error || 'Could not remove entry');
      }
    };
  });

  // Teacher course subtab toggle
  document.querySelectorAll<HTMLElement>('[data-teacher-subtab]').forEach((el) => {
    el.onclick = () => {
      const nextSub =
        el.dataset.teacherSubtab === 'assignments'
          ? 'assignments'
          : el.dataset.teacherSubtab === 'diary'
          ? 'diary'
          : 'syllabus';
      if (nextSub !== state.teacherCourseSubTab) {
        state.courseDraftPdfDataUrl = '';
        state.courseDraftPdfName = '';
        state.courseDraftPdfSize = 0;
        courseDraftMimeType = '';
        courseDraftPhotoMeta = null;
        courseDocumentText = '';
      }
      state.teacherTab = 'courses';
      state.teacherCourseSubTab = nextSub;
      state.mobileDrawerOpen = false;
      render();
    };
  });

  // Student course subtab toggle
  document.querySelectorAll<HTMLElement>('[data-student-course-subtab]').forEach((el) => {
    el.onclick = () => {
      const nextSub =
        el.dataset.studentCourseSubtab === 'diary'
          ? 'diary'
          : el.dataset.studentCourseSubtab === 'syllabus'
          ? 'syllabus'
          : el.dataset.studentCourseSubtab === 'assignments'
          ? 'assignments'
          : 'all';
      state.studentTab = 'courses';
      state.studentCourseSubTab = nextSub;
      state.mobileDrawerOpen = false;
      render();
    };
  });

  // Open assignment review modal
  document.querySelectorAll<HTMLElement>('[data-open-assignment-review]').forEach((el) => {
    el.onclick = () => {
      const id = el.dataset.openAssignmentReview;
      if (!id) return;
      const m = state.courseMaterials.find((c) => c.id === id);
      if (m) {
        state.assignmentModalMaterial = m;
        render();
      }
    };
  });

  // Close assignment review modal
  document.querySelectorAll<HTMLElement>('[data-action="close-assignment-modal"]').forEach((el) => {
    el.onclick = () => {
      state.assignmentModalMaterial = null;
      render();
    };
  });

  // Open student submit modal
  document.querySelectorAll<HTMLElement>('[data-open-student-submit]').forEach((el) => {
    el.onclick = () => {
      const id = el.dataset.openStudentSubmit;
      if (!id) return;
      const m = state.courseMaterials.find((c) => c.id === id);
      if (m) {
        studentDraftFileDataUrl = '';
        studentDraftFileName = '';
        studentDraftPhotoMeta = null;
        state.studentSubmittingMaterial = m;
        render();
      }
    };
  });

  // Close student submit modal
  document.querySelectorAll<HTMLElement>('[data-action="close-student-submit"]').forEach((el) => {
    el.onclick = () => {
      studentDraftFileDataUrl = '';
      studentDraftFileName = '';
      studentDraftPhotoMeta = null;
      state.studentSubmittingMaterial = null;
      render();
    };
  });

  // Teacher late penalty checkbox toggle
  const lateCheck = document.getElementById('teacher-allow-late-checkbox') as HTMLInputElement | null;
  const lateWrap = document.getElementById('teacher-late-penalty-wrap');
  if (lateCheck && lateWrap) {
    lateCheck.onchange = () => {
      lateWrap.style.display = lateCheck.checked ? 'block' : 'none';
    };
  }

  const teacherAssignPhotoInput = document.getElementById('teacher-assignment-photo-input') as HTMLInputElement | null;
  const teacherAssignPhotoWrap = document.getElementById('teacher-assignment-photo-wrap');
  const teacherAssignPhotoName = document.getElementById('teacher-assignment-photo-name');
  const teacherAssignPhotoClear = document.getElementById('teacher-assignment-photo-clear');

  if (teacherAssignPhotoInput) {
    teacherAssignPhotoInput.onchange = async () => {
      const file = teacherAssignPhotoInput.files?.[0];
      if (!file) return;
      try {
        const out=await prepare(file,compressPhotoSilently);
        courseDocumentText=out.text;
        state.courseDraftPdfDataUrl = out.dataUrl;
        state.courseDraftPdfName = out.photoOriginalMeta.fileName;
        state.courseDraftPdfSize=Math.floor(out.dataUrl.split(',')[1].length*0.75);
        courseDraftMimeType = out.photoOriginalMeta.mimeType;
        courseDraftPhotoMeta = out.photoOriginalMeta;
        if (teacherAssignPhotoWrap && teacherAssignPhotoName) {
          teacherAssignPhotoName.textContent=out.photoOriginalMeta.fileName+' · '+Math.ceil(out.dataUrl.length*0.75/1024)+' KB';
          teacherAssignPhotoWrap.classList.remove('hidden');
        }
        // Preserve unsaved form values while the attachment preview is visible.
      } catch (err) {
        teacherAssignPhotoInput.value = '';
        showToast(err instanceof Error ? err.message : 'Could not attach worksheet photo');
      }
    };
  }

  if (teacherAssignPhotoClear) {
    teacherAssignPhotoClear.onclick = () => {
      state.courseDraftPdfDataUrl = '';
      state.courseDraftPdfName = '';
      state.courseDraftPdfSize = 0;
      courseDraftMimeType = '';
      courseDraftPhotoMeta = null;
      if (teacherAssignPhotoInput) teacherAssignPhotoInput.value = '';
      if (teacherAssignPhotoWrap) teacherAssignPhotoWrap.classList.add('hidden');
    };
  }

  // Teacher create assignment form
  document.getElementById('teacher-create-assignment-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'create-assignment') return;
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const subjectClassId = String(fd.get('subjectClassId') || '').trim();
    const title = String(fd.get('title') || '').trim();
    const chapterOrTopic = String(fd.get('chapterOrTopic') || '').trim() || undefined;
    const description = String(fd.get('description') || '').trim() || undefined;
    const maxMarks = parseInt(String(fd.get('maxMarks') || '10'), 10) || 10;
    const assignmentDeadline = String(fd.get('assignmentDeadline') || '').trim() || undefined;
    const allowLateSubmissions = fd.get('allowLateSubmissions') === 'true';
    const latePenaltyPercent = parseInt(String(fd.get('latePenaltyPercent') || '20'), 10) || 20;
    const externalUrl = String(fd.get('externalUrl') || '').trim();

    if (!subjectClassId || !title) {
      showToast('Please select an assigned class & subject and enter an assignment title');
      return;
    }

    if (!assignmentDeadline) {
      showToast('Please specify a submission deadline');
      return;
    }

    if (externalUrl && !/^https?:\/\//i.test(externalUrl)) {
      showToast('Google Drive / Web Link must start with http:// or https://');
      return;
    }

    state.busyAction = 'create-assignment';
    render();
    const res = await api('/api/courses', {
      method: 'POST',
      body: JSON.stringify({
        editId:form.dataset.editId,removeAttachment:fd.has('removeAttachment'),
        subjectClassId,
        title,
        chapterOrTopic,
        description,
        textContent:state.courseDraftPdfDataUrl&&courseDocumentText||undefined,
        materialType: 'assignment',
        isAssignment: true,
        assignmentDeadline,similarityLimit:Number(fd.get('similarityLimit')),aiLimit:Number(fd.get('aiLimit')),
        allowLateSubmissions,
        latePenaltyPercent,
        maxMarks,
        externalUrl: externalUrl || undefined,
        pdfDataUrl: state.courseDraftPdfDataUrl || undefined,
        pdfFileName: state.courseDraftPdfName || undefined,
        pdfSizeBytes: state.courseDraftPdfSize || undefined,
        attachmentMimeType: courseDraftMimeType || undefined,
        photoOriginalMeta: courseDraftPhotoMeta || undefined,
        pdfAccessMode: 'open_and_download',
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      document.getElementById('teacher-create-assignment-form')?.setAttribute('data-discard','true');
      state.courseDraftPdfDataUrl = '';
      state.courseDraftPdfName = '';
      state.courseDraftPdfSize = 0;
      courseDraftMimeType = '';
      courseDraftPhotoMeta = null;
      await reloadWorkspace();
      showToast('Homework published & opened for student submissions!');
    } else {
      render();
      showToast(res.data?.error || 'Could not publish assignment');
    }
  });

  // Student assignment submission photo input
  const studentFileInput = document.getElementById('student-submission-file-input') as HTMLInputElement | null;
  const studentFilePreviewWrap = document.getElementById('student-file-preview-wrap');
  const studentFilePreviewName = document.getElementById('student-file-preview-name');
  const studentFileClearBtn = document.getElementById('student-file-clear-btn');

  if (studentFileInput) {
    studentFileInput.onchange = async () => {
      const file = studentFileInput.files?.[0];
      if (!file) return;
      try {
        const out = await prepareLosslessSubmission(
          file,
          compressPhotoSilently,
          state.currentUser.id,
          state.studentSubmittingMaterial?.id || '',
        );
        studentDocumentText = out.text;
        studentDraftFileDataUrl = out.dataUrl;
        studentDraftFileName = out.photoOriginalMeta.fileName;
        studentDraftPhotoMeta = out.photoOriginalMeta;
        studentDraftFileMeta = out.fileMeta;
        if (studentFilePreviewWrap && studentFilePreviewName) {
          const savedPct = Math.max(0, Math.round((1 - (out.fileMeta.compressionRatio || 1)) * 100));
          studentFilePreviewName.textContent =
            `${out.photoOriginalMeta.fileName} · ${Math.ceil(out.fileMeta.compressedSizeBytes / 1024)} KB` +
            (savedPct > 0 ? ` (${savedPct}% smaller)` : '') +
            ` · Ready to send`;
          studentFilePreviewWrap.classList.remove('hidden');
        }
      } catch (err) {
        studentFileInput.value = '';
        showToast(err instanceof Error ? err.message : 'Could not load selected file');
      }
    };
  }

  if (studentFileClearBtn) {
    studentFileClearBtn.onclick = () => {
      studentDraftFileDataUrl = '';
      studentDraftFileName = '';
      studentDraftPhotoMeta = null;
      studentDraftFileMeta = null;
      if (studentFileInput) studentFileInput.value = '';
      if (studentFilePreviewWrap) studentFilePreviewWrap.classList.add('hidden');
    };
  }

  // Student assignment submit form
  document.getElementById('student-assignment-submit-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'submit-assignment') return;
    const form = e.target as HTMLFormElement;
    const materialId = form.dataset.materialId;
    if (!materialId) return;

    const fd = new FormData(form);
    const submissionText = String(fd.get('submissionText') || '').trim();
    const driveUrl = String(fd.get('fileUrl') || '').trim();

    if (!submissionText && !driveUrl && !studentDraftFileDataUrl) {
      showToast('Please type an answer, attach a file, or provide a Google Drive link');
      return;
    }

    if (driveUrl && !/^https?:\/\//i.test(driveUrl)) {
      showToast('Google Drive link must start with http:// or https://');
      return;
    }

    const effectiveFileUrl = studentDraftFileDataUrl || driveUrl || undefined;
    const effectiveFileName = studentDraftFileName || (driveUrl ? 'Google Drive Link' : undefined);

    state.busyAction = 'submit-assignment';
    render();

    const res = await api(`/api/courses/${encodeURIComponent(materialId)}/submissions`, {
      method: 'POST',
      body: JSON.stringify({
        submissionText:[submissionText,studentDraftFileDataUrl&&studentDocumentText].filter(Boolean).join('\n')||undefined,
        fileUrl: effectiveFileUrl,
        fileName: effectiveFileName,
        photoOriginalMeta: studentDraftFileDataUrl ? studentDraftPhotoMeta || undefined : undefined,
        fileMeta: studentDraftFileDataUrl ? studentDraftFileMeta || undefined : undefined,
      }),
    });

    state.busyAction = null;
    if (res.ok) {
      studentDraftFileDataUrl = '';
      studentDraftFileName = '';
      studentDraftPhotoMeta = null;
      studentDraftFileMeta = null;
      state.studentSubmittingMaterial = null;
      await reloadWorkspace();
      showToast('Homework submitted successfully!');
    } else {
      render();
      showToast(res.data?.error || 'Could not submit assignment');
    }
  });

  // Interactive Teacher Checking Pen Canvases inside Assignment Review Modal
  if (!state.assignmentModalMaterial) {
    annotationStates.clear();
  } else {
    document.querySelectorAll<HTMLCanvasElement>('[data-annotate-canvas]').forEach((canvas) => {
      const subId = canvas.dataset.annotateCanvas || '';
      if (!subId) return;
      const img = document.querySelector<HTMLImageElement>(`[data-annotate-img="${subId}"]`);
      if (!img) return;
      if (!annotationStates.has(subId)) {
        annotationStates.set(subId, { tool: 'red-pen', strokes: [] });
      }
      const syncSize = () => {
        const w = Math.min(1200, img.naturalWidth || img.clientWidth || 800);
        const h = Math.min(1200, img.naturalHeight || img.clientHeight || 600);
        if (w > 0 && h > 0 && (canvas.width !== w || canvas.height !== h)) {
          canvas.width = w;
          canvas.height = h;
          redrawAnnotationCanvas(subId, canvas);
        }
      };
      if (img.complete) syncSize();
      else img.onload = syncSize;

      let drawing = false;
      const getPos = (ev: PointerEvent) => {
        const rect = canvas.getBoundingClientRect();
        const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
        const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
        return { x: (ev.clientX - rect.left) * scaleX, y: (ev.clientY - rect.top) * scaleY };
      };
      canvas.onpointerdown = (ev) => {
        ev.preventDefault();
        syncSize();
        canvas.setPointerCapture(ev.pointerId);
        const st = annotationStates.get(subId);
        if (!st) return;
        drawing = true;
        st.strokes.push({ tool: st.tool, points: [getPos(ev)] });
        redrawAnnotationCanvas(subId, canvas);
      };
      canvas.onpointermove = (ev) => {
        if (!drawing) return;
        const st = annotationStates.get(subId);
        const curStroke = st?.strokes[st.strokes.length - 1];
        if (!curStroke) return;
        curStroke.points.push(getPos(ev));
        redrawAnnotationCanvas(subId, canvas);
      };
      const endStroke = () => {
        drawing = false;
      };
      canvas.onpointerup = endStroke;
      canvas.onpointercancel = endStroke;
    });

    document.querySelectorAll<HTMLElement>('[data-tool-sub][data-pen-tool]').forEach((btn) => {
      btn.onclick = () => {
        const subId = btn.dataset.toolSub || '';
        const tool = btn.dataset.penTool as PenTool | undefined;
        if (!subId || !tool) return;
        const st = annotationStates.get(subId) || { tool: 'red-pen', strokes: [] };
        st.tool = tool;
        annotationStates.set(subId, st);
        document.querySelectorAll<HTMLElement>(`[data-tool-sub="${subId}"]`).forEach((b) => {
          b.classList.toggle('ring-2', b === btn);
          b.classList.toggle('ring-offset-1', b === btn);
          b.classList.toggle('ring-red-400', b === btn);
        });
      };
    });

    document.querySelectorAll<HTMLElement>('[data-annotate-undo]').forEach((btn) => {
      btn.onclick = () => {
        const subId = btn.dataset.annotateUndo || '';
        const st = annotationStates.get(subId);
        const canvas = document.querySelector<HTMLCanvasElement>(`[data-annotate-canvas="${subId}"]`);
        if (st && st.strokes.length > 0 && canvas) {
          st.strokes.pop();
          redrawAnnotationCanvas(subId, canvas);
        }
      };
    });

    document.querySelectorAll<HTMLElement>('[data-annotate-clear]').forEach((btn) => {
      btn.onclick = () => {
        const subId = btn.dataset.annotateClear || '';
        const st = annotationStates.get(subId);
        const canvas = document.querySelector<HTMLCanvasElement>(`[data-annotate-canvas="${subId}"]`);
        if (st && canvas) {
          st.strokes = [];
          redrawAnnotationCanvas(subId, canvas);
        }
      };
    });
  }

  // Teacher grade assignment form
  document.querySelectorAll<HTMLFormElement>('[data-grade-assignment-form]').forEach((form) => {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const materialId = form.dataset.materialId;
      const submissionId = form.dataset.submissionId;
      if (!materialId || !submissionId) return;

      const fd = new FormData(form);
      const marksObtained = parseFloat(String(fd.get('marksObtained') || '0'));
      const teacherFeedback = String(fd.get('teacherFeedback') || '').trim();
      const improvementSuggestions = String(fd.get('improvementSuggestions') || '').trim();
      const questionMarks = checkingState.questionsBySub.get(submissionId);

      if (Number.isNaN(marksObtained) || marksObtained < 0) {
        showToast('Please enter valid marks');
        return;
      }

      let annotatedFileUrl: string | undefined;
      const st = annotationStates.get(submissionId);
      const canvas = document.querySelector<HTMLCanvasElement>(`[data-annotate-canvas="${submissionId}"]`);
      const img = document.querySelector<HTMLImageElement>(`[data-annotate-img="${submissionId}"]`);
      if (st && st.strokes.length > 0 && canvas && img && canvas.width > 0 && canvas.height > 0) {
        try {
          const out = document.createElement('canvas');
          out.width = canvas.width;
          out.height = canvas.height;
          const octx = out.getContext('2d');
          if (octx) {
            octx.fillStyle = '#ffffff';
            octx.fillRect(0, 0, out.width, out.height);
            octx.drawImage(img, 0, 0, out.width, out.height);
            octx.drawImage(canvas, 0, 0, out.width, out.height);
            annotatedFileUrl = out.toDataURL('image/jpeg', 0.85);
          }
        } catch {
          // fallback without composite
        }
      }

      const res = await api(`/api/courses/${encodeURIComponent(materialId)}/grade`, {
        method: 'POST',
        body: JSON.stringify({
          submissionId,
          marksObtained,
          teacherFeedback: teacherFeedback || undefined,
          improvementSuggestions: improvementSuggestions || undefined,
          questionMarks: questionMarks && questionMarks.length ? questionMarks : undefined,
          annotatedFileUrl,
          sendToStudent: true,
        }),
      });

      if (res.ok) {
        annotationStates.delete(submissionId);
        await reloadWorkspace();
        const updatedMat = state.courseMaterials.find((c) => c.id === materialId);
        if (updatedMat) {
          state.assignmentModalMaterial = updatedMat;
        }
        render();
        showToast(annotatedFileUrl ? 'Grade, feedback & checked copy published to Student!' : 'Result published directly to Student!');
      } else {
        showToast(res.data?.error || 'Could not save grade');
      }
    };
  });

  // Advanced Assignment Checking Toolkit handlers
  if (state.assignmentModalMaterial) {
    const activeMat = state.assignmentModalMaterial;
    const syncQuestionMarksSum = (subId: string) => {
      const qs = checkingState.questionsBySub.get(subId) || [];
      const sum = Math.round(qs.reduce((acc, q) => acc + (Number(q.obtainedMarks) || 0), 0) * 2) / 2;
      const form = document.querySelector<HTMLFormElement>(`[data-grade-assignment-form][data-submission-id="${subId}"]`);
      const marksInput = form?.querySelector<HTMLInputElement>('[name="marksObtained"]');
      if (marksInput && qs.length > 0) marksInput.value = String(Math.min(activeMat.maxMarks || 100, sum));
    };

    const renderPdfPage = async (subId: string) => {
      if (!checkingState.pdfDoc || checkingState.pdfSubId !== subId) return;
      const canvas = document.getElementById(`tk-pdf-canvas-${subId}`) as HTMLCanvasElement | null;
      if (!canvas) return;
      const page = await checkingState.pdfDoc.getPage(checkingState.page);
      const viewport = page.getViewport({ scale: checkingState.zoom, rotation: checkingState.rotation });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      if (ctx) await page.render({ canvasContext: ctx, viewport }).promise;
    };

    if (checkingState.pdfSubId && checkingState.pdfDoc) {
      void renderPdfPage(checkingState.pdfSubId);
    }

    document.querySelectorAll<HTMLElement>('[data-check-filter]').forEach((btn) => {
      btn.onclick = () => {
        checkingState.filter = (btn.dataset.checkFilter as typeof checkingState.filter) || 'all';
        render();
      };
    });

    document.querySelectorAll<HTMLElement>('[data-download-verified-sub]').forEach((btn) => {
      btn.onclick = async () => {
        const [matId, subId] = (btn.dataset.downloadVerifiedSub || '').split('|');
        const fname = btn.dataset.filename || 'submission';
        const expectedSha = btn.dataset.sha || '';
        if (!matId || !subId) return;
        try {
          const resp = await fetch(
            buildApiUrl(`/api/courses/${encodeURIComponent(matId)}/submissions/${encodeURIComponent(subId)}/file?download=1`),
            { headers: authToken ? { Authorization: `Bearer ${authToken}` } : {} },
          );
          if (!resp.ok) {
            showToast('Could not download original file.');
            return;
          }
          const buf = await resp.arrayBuffer();
          const actualSha = await computeSha256Hex(buf);
          const blob = new Blob([buf], { type: resp.headers.get('Content-Type') || 'application/octet-stream' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fname;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 3000);
          if (expectedSha && actualSha.toLowerCase() === expectedSha.toLowerCase()) {
            showToast('Original file downloaded and checked!');
          } else {
            showToast('Original file downloaded.');
          }
        } catch {
          showToast('Download failed.');
        }
      };
    });

    document.querySelectorAll<HTMLElement>('[data-tk-add-q]').forEach((btn) => {
      btn.onclick = () => {
        const subId = btn.dataset.tkAddQ || '';
        const sub = (activeMat.submissions || []).find((s) => s.id === subId);
        if (!sub) return;
        const cur = checkingState.questionsBySub.get(subId) || [...(sub.questionMarks || [])];
        cur.push({
          id: `Q${cur.length + 1}`,
          label: `Q${cur.length + 1}`,
          status: 'ungraded',
          maxMarks: Math.max(1, Math.round((activeMat.maxMarks || 10) / Math.max(1, cur.length + 1))),
          obtainedMarks: 0,
          feedback: '',
        });
        checkingState.questionsBySub.set(subId, cur);
        render();
      };
    });

    document.querySelectorAll<HTMLInputElement>('[data-q-field]').forEach((inp) => {
      inp.oninput = () => {
        const subId = inp.dataset.qSub || '';
        const idx = Number(inp.dataset.qIdx);
        const field = inp.dataset.qField as 'label' | 'obtainedMarks' | 'maxMarks' | 'feedback';
        const sub = (activeMat.submissions || []).find((s) => s.id === subId);
        if (!sub) return;
        const cur = checkingState.questionsBySub.get(subId) || [...(sub.questionMarks || [])];
        if (!cur[idx]) return;
        if (field === 'obtainedMarks' || field === 'maxMarks') {
          cur[idx] = { ...cur[idx], [field]: Math.max(0, Number(inp.value) || 0) };
        } else {
          cur[idx] = { ...cur[idx], [field]: inp.value };
        }
        checkingState.questionsBySub.set(subId, cur);
        if (field === 'obtainedMarks') syncQuestionMarksSum(subId);
      };
    });

    document.querySelectorAll<HTMLElement>('[data-q-status]').forEach((btn) => {
      btn.onclick = () => {
        const subId = btn.dataset.qSub || '';
        const idx = Number(btn.dataset.qIdx);
        const st = btn.dataset.qStatus as 'correct' | 'partial' | 'incorrect';
        const sub = (activeMat.submissions || []).find((s) => s.id === subId);
        if (!sub) return;
        const cur = checkingState.questionsBySub.get(subId) || [...(sub.questionMarks || [])];
        if (!cur[idx]) return;
        const obt =
          st === 'correct'
            ? cur[idx].maxMarks
            : st === 'partial'
              ? Math.round((cur[idx].maxMarks / 2) * 2) / 2
              : 0;
        cur[idx] = { ...cur[idx], status: st, obtainedMarks: obt };
        checkingState.questionsBySub.set(subId, cur);
        render();
        syncQuestionMarksSum(subId);
      };
    });

    document.querySelectorAll<HTMLElement>('[data-q-del]').forEach((btn) => {
      btn.onclick = () => {
        const [subId, idxStr] = (btn.dataset.qDel || '').split('|');
        const idx = Number(idxStr);
        const cur = checkingState.questionsBySub.get(subId) || [];
        cur.splice(idx, 1);
        checkingState.questionsBySub.set(subId, [...cur]);
        render();
      };
    });

    document.querySelectorAll<HTMLElement>('[data-tk-save-draft]').forEach((btn) => {
      btn.onclick = async () => {
        const subId = btn.dataset.tkSaveDraft || '';
        const form = document.querySelector<HTMLFormElement>(`[data-grade-assignment-form][data-submission-id="${subId}"]`);
        const fd = form ? new FormData(form) : null;
        checkingState.draftBusySubId = subId;
        render();
        const res = await api(`/api/courses/${encodeURIComponent(activeMat.id)}/submissions/${encodeURIComponent(subId)}/draft`, {
          method: 'POST',
          body: JSON.stringify({
            marksObtained: fd && fd.get('marksObtained') !== '' ? Number(fd.get('marksObtained')) : undefined,
            teacherFeedback: fd ? String(fd.get('teacherFeedback') || '') : undefined,
            improvementSuggestions: fd ? String(fd.get('improvementSuggestions') || '') : undefined,
            questionMarks: checkingState.questionsBySub.get(subId),
          }),
        });
        checkingState.draftBusySubId = '';
        if (res.ok) {
          await reloadWorkspace();
          const updated = state.courseMaterials.find((c) => c.id === activeMat.id);
          if (updated) state.assignmentModalMaterial = updated;
          showToast('Draft saved! You can resume checking anytime.');
        } else {
          showToast(res.data?.error || 'Could not save draft.');
        }
        render();
      };
    });

    document.querySelectorAll<HTMLElement>('[data-tk-ai-check]').forEach((btn) => {
      btn.onclick = async () => {
        const subId = btn.dataset.tkAiCheck || '';
        checkingState.aiBusySubId = subId;
        render();
        const res = await api(`/api/courses/${encodeURIComponent(activeMat.id)}/submissions/${encodeURIComponent(subId)}/ai-assist`, {
          method: 'POST',
          body: JSON.stringify({}),
        });
        checkingState.aiBusySubId = '';
        if (res.ok && res.data?.ok) {
          checkingState.aiReportBySub.set(subId, res.data);
          showToast('AI Question-First check complete!');
        } else {
          showToast(res.data?.error || 'AI Assistant could not analyze this submission.');
        }
        render();
      };
    });

    document.querySelectorAll<HTMLElement>('[data-tk-apply-ai]').forEach((btn) => {
      btn.onclick = () => {
        const subId = btn.dataset.tkApplyAi || '';
        const report = checkingState.aiReportBySub.get(subId);
        if (!report) return;
        const form = document.querySelector<HTMLFormElement>(`[data-grade-assignment-form][data-submission-id="${subId}"]`);
        if (form) {
          const mEl = form.querySelector<HTMLInputElement>('[name="marksObtained"]');
          const fEl = form.querySelector<HTMLInputElement>('[name="teacherFeedback"]');
          const sEl = form.querySelector<HTMLInputElement>('[name="improvementSuggestions"]');
          if (mEl) mEl.value = String(report.suggestedMarks);
          if (fEl && report.suggestedFeedback) fEl.value = report.suggestedFeedback;
          if (sEl && report.improvementSuggestions) sEl.value = report.improvementSuggestions;
        }
        if (Array.isArray(report.questionBreakdown) && report.questionBreakdown.length > 0) {
          checkingState.questionsBySub.set(
            subId,
            report.questionBreakdown.map((q: any, i: number) => ({
              id: q.id || `Q${i + 1}`,
              label: q.label || `Q${i + 1}`,
              questionWrittenCorrectly: q.questionWrittenCorrectly ?? null,
              status: q.answerCorrect || 'ungraded',
              maxMarks: Number(q.maxMarks) || 1,
              obtainedMarks: Number(q.obtainedMarks) || 0,
              feedback: q.feedback || '',
              answerExcerpt: q.answerExcerpt || '',
            })),
          );
          render();
        }
        showToast('Applied AI suggestions — review and publish when ready!');
      };
    });

    document.querySelectorAll<HTMLElement>('[data-tk-pdf-report]').forEach((btn) => {
      btn.onclick = async () => {
        const subId = btn.dataset.tkPdfReport || '';
        const sub = (activeMat.submissions || []).find((s) => s.id === subId);
        if (!sub) return;
        try {
          const bytes = await generateResultReportPdf({
            schoolName: state.currentUser.schoolName || 'MarkIt Campus',
            assignmentTitle: activeMat.title,
            subjectName: activeMat.subjectName,
            className: activeMat.className,
            studentName: sub.studentName,
            studentId: sub.studentId,
            marksObtained: sub.marksObtained ?? 0,
            maxMarks: activeMat.maxMarks || 10,
            feedback: sub.teacherFeedback,
            improvementSuggestions: sub.improvementSuggestions,
            questionMarks: checkingState.questionsBySub.get(subId) || sub.questionMarks,
            history: sub.checkingHistory,
          });
          const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${sub.studentId}-${activeMat.title.replace(/[^a-zA-Z0-9_-]/g, '_')}-report.pdf`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 3000);
          showToast('Result report PDF downloaded!');
        } catch {
          showToast('Could not generate result PDF.');
        }
      };
    });

    document.querySelectorAll<HTMLElement>('[data-tk-open-pdf]').forEach((btn) => {
      btn.onclick = async () => {
        const subId = btn.dataset.tkOpenPdf || '';
        try {
          const resp = await fetch(
            buildApiUrl(`/api/courses/${encodeURIComponent(activeMat.id)}/submissions/${encodeURIComponent(subId)}/file`),
            { headers: authToken ? { Authorization: `Bearer ${authToken}` } : {} },
          );
          if (!resp.ok) throw Error('Unable to load PDF');
          const data = new Uint8Array(await resp.arrayBuffer());
          const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
          pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default;
          const doc = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
          checkingState.pdfDoc = doc;
          checkingState.pdfSubId = subId;
          checkingState.page = 1;
          checkingState.totalPages = doc.numPages;
          checkingState.zoom = 1;
          checkingState.rotation = 0;
          render();
        } catch {
          showToast('Could not open PDF viewer. Try Download Original.');
        }
      };
    });

    document.querySelectorAll<HTMLElement>('[data-pdf-nav]').forEach((btn) => {
      btn.onclick = () => {
        if (btn.dataset.pdfNav === 'prev') checkingState.page = Math.max(1, checkingState.page - 1);
        else checkingState.page = Math.min(checkingState.totalPages, checkingState.page + 1);
        render();
      };
    });
    document.querySelectorAll<HTMLElement>('[data-pdf-zoom]').forEach((btn) => {
      btn.onclick = () => {
        checkingState.zoom = Math.max(0.5, Math.min(2.6, checkingState.zoom + Number(btn.dataset.pdfZoom || 0)));
        render();
      };
    });
    document.querySelectorAll<HTMLElement>('[data-pdf-rotate]').forEach((btn) => {
      btn.onclick = () => {
        checkingState.rotation = (checkingState.rotation + 90) % 360;
        render();
      };
    });
    document.querySelectorAll<HTMLElement>('[data-pdf-close]').forEach((btn) => {
      btn.onclick = () => {
        checkingState.pdfSubId = '';
        checkingState.pdfDoc = null;
        render();
      };
    });

    document.querySelectorAll<HTMLElement>('[data-tk-open-docx]').forEach((btn) => {
      btn.onclick = async () => {
        const subId = btn.dataset.tkOpenDocx || '';
        try {
          const resp = await fetch(
            buildApiUrl(`/api/courses/${encodeURIComponent(activeMat.id)}/submissions/${encodeURIComponent(subId)}/file`),
            { headers: authToken ? { Authorization: `Bearer ${authToken}` } : {} },
          );
          if (!resp.ok) throw Error('Unable to load DOCX');
          const data = new Uint8Array(await resp.arrayBuffer());
          const { unzipSync, strFromU8 } = await import('fflate');
          const entries = unzipSync(data, {
            filter: (f) => f.name === 'word/document.xml' && f.originalSize < 4_000_000,
          });
          const xml = entries['word/document.xml'];
          if (!xml) throw Error('No readable DOCX body');
          const doc = new DOMParser().parseFromString(strFromU8(xml), 'application/xml');
          checkingState.docxText = Array.from(doc.getElementsByTagNameNS('*', 'p'), (p) => p.textContent || '')
            .filter(Boolean)
            .join('\n');
          checkingState.docxSubId = subId;
          render();
        } catch {
          showToast('Could not preview DOCX. Use Download Original.');
        }
      };
    });
  }

  document.querySelectorAll<HTMLElement>('[data-jump-upload-subject]').forEach((el) => {
    el.onclick = () => {
      const subjectId = el.dataset.jumpUploadSubject || '';
      state.teacherTab = 'courses';
      if (subjectId) state.courseSelectedSubjectId = subjectId;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-teacher-self-att]').forEach((el) => {
    el.onclick = async () => {
      const todayKey = getTodayDateKey();
      if (state.selectedDate < todayKey) {
        showToast('Previous day attendance is locked.');
        return;
      }
      if (state.currentUser.role !== 'admin') {
        const off = isDateOffDay(state.selectedDate, state.workingSchedule);
        if (off.isOff) {
          showToast(`Off Day (${off.reason || 'Holiday'}) — Attendance is paused today.`);
          return;
        }
      }
      const myRec = state.teacherAttendance.find(
        (r) => r.teacherId.toLowerCase() === state.currentUser.id.toLowerCase() && r.dateKey === state.selectedDate
      );
      if (myRec?.acceptedLeaveLocked) {
        showToast('Your Accepted Leave is locked for this date.');
        return;
      }
      const status = (el.dataset.teacherSelfAtt || 'Present') as 'Present' | 'Late' | 'Leave';
      const noteInput = document.getElementById('teacher-self-att-note') as HTMLInputElement | null;
      const note = noteInput?.value?.trim() || undefined;
      const clientLocalTime = getClientLocalTime();
      state.busyAction = 'teacher-self-att';
      render();
      const res = await api('/api/teacher/self-attendance', {
        method: 'POST',
        body: JSON.stringify({ dateKey: state.selectedDate || todayKey, status, note, clientLocalTime }),
      });
      state.busyAction = null;
      if (res.ok) {
        await reloadWorkspace();
        const endedCount = Array.isArray(res.data?.endedSubstitutions) ? res.data.endedSubstitutions.length : 0;
        showToast(
          status === 'Late'
            ? `Late attendance logged at ${clientLocalTime} & Principal notified!`
            : endedCount > 0
            ? 'Attendance sent to Principal — active substitution completed!'
            : `Teacher attendance sent to Principal (${clientLocalTime})!`
        );
      } else {
        render();
        showToast(res.data?.error || 'Could not send teacher attendance');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-admin-teacher-att-all]').forEach((el) => {
    el.onclick = async () => {
      if (state.busyAction === 'mark-all-teachers-present') return;
      const status = el.dataset.adminTeacherAttAll || 'Present';
      state.busyAction = 'mark-all-teachers-present';
      render();
      const clientLocalTime = getClientLocalTime();
      const res = await api('/api/admin/teacher-attendance-all', {
        method: 'POST',
        body: JSON.stringify({ dateKey: state.selectedDate, status, clientLocalTime }),
      });
      state.busyAction = null;
      if (res.ok) {
        await reloadWorkspace();
        showToast(`Marked ${res.data?.updatedCount ?? 'all'} teacher(s) ${status}!`);
      } else {
        render();
        showToast(res.data?.error || 'Could not mark all teachers');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-admin-teacher-att]').forEach((el) => {
    el.onclick = async () => {
      const teacherId = el.dataset.adminTeacherAtt;
      const status = el.dataset.attStatus;
      const alsoLateAlert = el.dataset.alsoLateAlert === '1';
      if (!teacherId || !status) return;
      const existing = state.teacherAttendance.find(
        (r) => r.teacherId.toLowerCase() === teacherId.toLowerCase() && r.dateKey === state.selectedDate
      );
      if (existing?.acceptedLeaveLocked) {
        showToast('Accepted leave is locked on this date.');
        return;
      }
      const clientLocalTime = getClientLocalTime();
      const res = await api('/api/admin/teacher-attendance', {
        method: 'POST',
        body: JSON.stringify({ teacherId, dateKey: state.selectedDate, status, clientLocalTime }),
      });
      if (res.ok) {
        if (alsoLateAlert) {
          void api('/api/admin/teacher-late-alert', {
            method: 'POST',
            body: JSON.stringify({ teacherId, dateKey: state.selectedDate, alertType: 'attendance', clientLocalTime }),
          });
        }
        await reloadWorkspace();
        showToast(alsoLateAlert ? 'Marked Late & alert sent!' : `Teacher attendance saved: ${status}`);
      } else {
        showToast(res.data?.error || 'Could not update teacher attendance');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-admin-late-alert]').forEach((el) => {
    el.onclick = async () => {
      const teacherId = el.dataset.adminLateAlert;
      if (!teacherId) return;
      const clientLocalTime = getClientLocalTime();
      const res = await api('/api/admin/teacher-late-alert', {
        method: 'POST',
        body: JSON.stringify({ teacherId, dateKey: state.selectedDate, alertType: 'attendance', clientLocalTime }),
      });
      if (res.ok) {
        await reloadWorkspace();
        const pushCount = Number(res.data?.pushSubscribers || 0) + Number(res.data?.boundDevices || 0);
        showToast(
          pushCount > 0
            ? `Late Alert sent with long vibration (${pushCount} registered device${pushCount === 1 ? '' : 's'})!`
            : `Late Alert saved inside teacher's portal (teacher sees it on open/sync).`
        );
      } else {
        showToast(res.data?.error || 'Could not send Late Teacher alert');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-admin-open-alert]').forEach((el) => {
    el.onclick = () => {
      const teacherId = el.dataset.adminOpenAlert;
      const teacherName = el.dataset.adminOpenAlertName || teacherId;
      if (!teacherId) return;
      document.getElementById('admin-teacher-alert-modal')?.remove();
      const modal = document.createElement('div');
      modal.id = 'admin-teacher-alert-modal';
      modal.className = 'fixed inset-0 z-[70] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4';
      modal.innerHTML = `
        <div class="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B1F4B] border border-[#081A42]/20 dark:border-[#FFBA05]/40 shadow-2xl p-5 space-y-4">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="font-display text-base font-extrabold text-[#081A42] dark:text-[#FFBA05]">Send Alert to Teacher</h3>
              <p class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">${escapeHtml(teacherName || '')} <span class="font-mono">(${escapeHtml(teacherId)})</span></p>
            </div>
            <button type="button" data-close-talert class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold cursor-pointer">&times;</button>
          </div>
          <form id="admin-teacher-alert-form" class="space-y-3">
            <div class="grid grid-cols-1 gap-2 text-xs">
              <label class="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60">
                <input type="radio" name="alertType" value="class" checked class="accent-[#081A42] dark:accent-[#FFBA05]">
                <div><strong class="block text-slate-900 dark:text-white">Class / Period Reminder</strong><span class="text-[11px] text-slate-500 dark:text-slate-300">Remind teacher to start their scheduled lecture</span></div>
              </label>
              <label class="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60">
                <input type="radio" name="alertType" value="duty" class="accent-[#081A42] dark:accent-[#FFBA05]">
                <div><strong class="block text-slate-900 dark:text-white">Exam Duty Reminder</strong><span class="text-[11px] text-slate-500 dark:text-slate-300">Remind invigilator to report to exam hall/room</span></div>
              </label>
              <label class="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60">
                <input type="radio" name="alertType" value="attendance" class="accent-[#081A42] dark:accent-[#FFBA05]">
                <div><strong class="block text-slate-900 dark:text-white">Attendance / Late Alert</strong><span class="text-[11px] text-slate-500 dark:text-slate-300">Marks teacher Late &amp; sends urgent push alert</span></div>
              </label>
              <label class="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60">
                <input type="radio" name="alertType" value="office" class="accent-[#081A42] dark:accent-[#FFBA05]">
                <div><strong class="block text-slate-900 dark:text-white">Come to the Principal&apos;s Office</strong><span class="text-[11px] text-slate-500 dark:text-slate-300">Ask teacher to report immediately to the Principal&apos;s Office</span></div>
              </label>
              <label class="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60">
                <input type="radio" name="alertType" value="custom" class="accent-[#081A42] dark:accent-[#FFBA05]">
                <div><strong class="block text-slate-900 dark:text-white">Custom Principal Alert</strong><span class="text-[11px] text-slate-500 dark:text-slate-300">Send a custom high-vibration notice</span></div>
              </label>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">Optional Message / Room / Subject Note</label>
              <textarea name="note" rows="2" placeholder="e.g. Please start Grade 9 Mathematics in Room 4 now." class="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs"></textarea>
            </div>
            <div class="flex items-center justify-end gap-2 pt-1">
              <button type="button" data-close-talert class="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer">Cancel</button>
              <button type="submit" class="h-9 px-5 rounded-xl bg-[#081A42] hover:bg-[#0B1F4B] dark:bg-[#FFBA05] dark:hover:bg-amber-400 text-[#FFBA05] dark:text-[#081A42] text-xs font-extrabold cursor-pointer">Send Alert Now</button>
            </div>
          </form>
        </div>
      `;
      modal.querySelectorAll('[data-close-talert]').forEach((b) =>
        b.addEventListener('click', () => modal.remove())
      );
      modal.addEventListener('click', (ev) => {
        if (ev.target === modal) modal.remove();
      });
      modal.querySelector('#admin-teacher-alert-form')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.target as HTMLFormElement);
        const alertType = String(fd.get('alertType') || 'class');
        const note = String(fd.get('note') || '').trim() || undefined;
        const submitBtn = modal.querySelector<HTMLButtonElement>('button[type=submit]');
        if (submitBtn) submitBtn.disabled = true;
        const clientLocalTime = getClientLocalTime();
        const res = await api('/api/admin/teacher-late-alert', {
          method: 'POST',
          body: JSON.stringify({ teacherId, dateKey: state.selectedDate, alertType, note, clientLocalTime }),
        });
        modal.remove();
        if (res.ok) {
          await reloadWorkspace();
          const pushCount = Number(res.data?.pushSubscribers || 0) + Number(res.data?.boundDevices || 0);
          showToast(
            pushCount > 0
              ? `Alert sent to ${teacherName} with long vibration (${pushCount} registered device${pushCount === 1 ? '' : 's'})!`
              : `Alert saved for ${teacherName} (teacher will receive it on open/sync).`
          );
        } else {
          showToast(res.data?.error || 'Could not send alert');
        }
      });
      document.body.appendChild(modal);
    };
  });

  const readCustomOffDatesFromDom = (): string[] => {
    const hidden = document.getElementById('custom-off-dates-json') as HTMLInputElement | null;
    if (!hidden?.value) return [];
    try {
      const arr = JSON.parse(hidden.value);
      return Array.isArray(arr) ? arr.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) : [];
    } catch {
      return [];
    }
  };

  const syncCustomOffDatesDom = (dates: string[]) => {
    const sorted = Array.from(new Set(dates)).sort();
    const hidden = document.getElementById('custom-off-dates-json') as HTMLInputElement | null;
    if (hidden) hidden.value = JSON.stringify(sorted);
    const list = document.getElementById('custom-off-dates-list');
    if (!list) return;
    if (sorted.length === 0) {
      list.innerHTML = `<span class="text-xs text-slate-400">No specific holiday dates added yet.</span>`;
      return;
    }
    list.innerHTML = sorted
      .map(
        (d) => `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-100/80 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-xs font-mono font-bold text-amber-950 dark:text-amber-200">${escapeHtml(d)}<button type="button" data-remove-custom-off="${escapeHtml(d)}" class="text-amber-800 dark:text-amber-300 hover:text-red-600 font-extrabold cursor-pointer leading-none">&times;</button></span>`
      )
      .join('');
    list.querySelectorAll<HTMLElement>('[data-remove-custom-off]').forEach((btn) => {
      btn.onclick = () => {
        const target = btn.dataset.removeCustomOff || '';
        syncCustomOffDatesDom(readCustomOffDatesFromDom().filter((d) => d !== target));
      };
    });
  };

  document.getElementById('add-custom-off-date-btn')?.addEventListener('click', () => {
    const input = document.getElementById('custom-off-date-input') as HTMLInputElement | null;
    const val = input?.value?.trim() || '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      showToast('Please select a valid holiday date.');
      return;
    }
    syncCustomOffDatesDom([...readCustomOffDatesFromDom(), val]);
    if (input) input.value = '';
  });

  document.querySelectorAll<HTMLElement>('[data-remove-custom-off]').forEach((btn) => {
    btn.onclick = () => {
      const target = btn.dataset.removeCustomOff || '';
      syncCustomOffDatesDom(readCustomOffDatesFromDom().filter((d) => d !== target));
    };
  });

  document.getElementById('working-schedule-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'save-working-schedule') return;
    const form = e.target as HTMLFormElement;
    const workingDays = Array.from(form.querySelectorAll<HTMLInputElement>('input[name="workingDays"]:checked'))
      .map((cb) => Number(cb.value))
      .filter((n) => Number.isFinite(n) && n >= 0 && n <= 6);
    if (workingDays.length === 0) {
      showToast('Select at least one regular working day.');
      return;
    }
    const offWeekdaysOfMonth = Array.from(
      form.querySelectorAll<HTMLInputElement>('input[name="offWeekdaysOfMonth"]:checked')
    )
      .map((cb) => {
        const [wd, nth] = String(cb.value).split(':').map(Number);
        if (!Number.isFinite(wd) || !Number.isFinite(nth)) return null;
        return { weekday: wd, nth: nth as 1 | 2 | 3 | 4 | 5 };
      })
      .filter((x): x is { weekday: number; nth: 1 | 2 | 3 | 4 | 5 } => Boolean(x));
    const customOffDates = readCustomOffDatesFromDom();

    state.busyAction = 'save-working-schedule';
    render();
    const res = await api('/api/admin/working-schedule', {
      method: 'POST',
      body: JSON.stringify({ workingDays, offWeekdaysOfMonth, customOffDates }),
    });
    state.busyAction = null;
    if (res.ok) {
      if (res.data?.workingSchedule) state.workingSchedule = res.data.workingSchedule;
      const sentCount = Number(res.data?.notificationsSent || 0);
      await reloadWorkspace();
      showToast(
        sentCount > 0
          ? `Schedule saved & ${sentCount} push notice${sentCount === 1 ? '' : 's'} sent to Teachers & Students!`
          : 'Working days & off-day schedule saved!'
      );
    } else {
      render();
      showToast(res.data?.error || 'Could not save working schedule');
    }
  });

  document.getElementById('teacher-substitution-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'create-sub') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const substituteTeacherId = String(fd.get('substituteTeacherId') || '').trim();
    const targetScope = String(fd.get('targetScope') || '').trim();
    const startDate = String(fd.get('startDate') || getTodayDateKey()).trim();
    const durationDays = Number(fd.get('durationDays') || 1);
    const note = String(fd.get('reason') || '').trim();
    const reason = [targetScope && targetScope !== 'All My Classes Today' ? targetScope : '', note]
      .filter(Boolean)
      .join(' · ') || undefined;
    if (!substituteTeacherId) {
      showToast('Please select an available teacher');
      return;
    }
    state.busyAction = 'create-sub';
    render();
    const res = await api('/api/teacher/substitutions', {
      method: 'POST',
      body: JSON.stringify({ substituteTeacherId, startDate, durationDays, reason }),
    });
    state.busyAction = null;
    if (res.ok) {
      await reloadWorkspace();
      showToast('Request sent! Waiting for the teacher to accept or decline.');
    } else {
      render();
      showToast(res.data?.error || 'Could not send substitute request');
    }
  });

  document.querySelectorAll<HTMLElement>('[data-end-substitution]').forEach((el) => {
    el.onclick = async () => {
      const subId = el.dataset.endSubstitution;
      if (!subId) return;
      const res = await api(`/api/teacher/substitutions/${encodeURIComponent(subId)}/end`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast('Substitution ended — regular class resumed');
      } else {
        showToast(res.data?.error || 'Could not end substitution');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-teacher-leave-preset]').forEach((el) => {
    el.onclick = () => {
      const dateStr = el.dataset.teacherLeavePreset;
      if (!dateStr) return;
      const form = document.getElementById('teacher-leave-form') as HTMLFormElement | null;
      const fromInput = form?.querySelector<HTMLInputElement>('input[name="fromDate"]');
      const toInput = form?.querySelector<HTMLInputElement>('input[name="toDate"]');
      if (fromInput) fromInput.value = dateStr;
      if (toInput) toInput.value = dateStr;
    };
  });

  document.getElementById('teacher-leave-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'teacher-leave') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const type = String(fd.get('type') || 'Sick') as 'Sick' | 'Family' | 'Other';
    const fromDate = String(fd.get('fromDate') || getTodayDateKey());
    const toDate = String(fd.get('toDate') || fromDate);
    const reason = String(fd.get('reason') || '').trim();
    const coverTeacherId = String(fd.get('coverTeacherId') || '').trim() || undefined;
    state.busyAction = 'teacher-leave';
    render();
    const res = await api('/api/teacher/leaves', {
      method: 'POST',
      body: JSON.stringify({ type, fromDate, toDate, reason, coverTeacherId }),
    });
    state.busyAction = null;
    if (res.ok) {
      await reloadWorkspace();
      showToast(
        coverTeacherId
          ? 'Teacher leave submitted & substitute teacher assigned!'
          : 'Teacher leave request sent to Principal!'
      );
    } else {
      render();
      showToast(res.data?.error || 'Could not submit teacher leave');
    }
  });

  // ==================== HxAI GOVERNANCE & ASSISTANT HANDLERS ====================
  const detectQuizDifficulty = (txt: string): 'Easy' | 'Standard' | 'Hard' | undefined => {
    if (/(?:\beasy\b|\bsimple\b|\bbasic\b|آسان|آسان)/i.test(txt)) return 'Easy';
    if (/(?:\bhard\b|\bdifficult\b|\btough\b|\badvanced\b|مشکل|سخت)/i.test(txt)) return 'Hard';
    if (/(?:\bstandard\b|\bmedium\b|\bmoderate\b|\bnormal\b|درمیانہ|نارمل)/i.test(txt)) return 'Standard';
    return undefined;
  };

  const generateQuizFromPendingFile = async (
    difficulty: 'Easy' | 'Standard' | 'Hard',
    extraInstruction = ''
  ) => {
    const pending = state.hxaiPendingFileQuiz;
    if (!pending || state.busyAction === 'hxai-chat') return;
    const subjectId = pending.subjectId || state.subjectClasses[0]?.id || '';
    if (!subjectId) {
      showToast('No assigned subject found. Assign a subject first to build a quiz.');
      return;
    }
    state.busyAction = 'hxai-chat';
    render();
    const instruction = [
      `Analyze uploaded file "${pending.fileName}" and generate a complete quiz with MCQs & short questions.`,
      extraInstruction.trim(),
      `Difficulty: ${difficulty}`,
    ]
      .filter(Boolean)
      .join('\n');
    const generated = await api('/api/hxai/teacher/quiz', {
      method: 'POST',
      body: JSON.stringify({
        subjectId,
        materialIds: [],
        instruction,
        referenceText: pending.extractedText.slice(0, 30000),
      }),
    });
    state.busyAction = null;
    const quiz = generated.data?.quiz;
    if (generated.ok && quiz) {
      quiz.durationMinutes = Math.max(
        1,
        Math.min(360, Number(extraInstruction.match(/(\d+)\s*(?:min|منٹ)/i)?.[1] || 30))
      );
      state.hxaiTeacherMode = 'quiz_builder';
      state.hxaiQuizResult = quiz;
      state.hxaiQuizSubjectId = subjectId;
      state.hxaiQuizInstruction = instruction;
      state.hxaiPendingFileQuiz = null;
      state.hxaiChatAttachedFile = null;
      state.hxaiMessages = [
        ...state.hxaiMessages,
        {
          id: `quiz-${Date.now()}`,
          role: 'assistant',
          text: `${quiz.title} (${difficulty}) · ${quiz.questions.length} questions · ${quiz.durationMinutes} min ready in Quiz & Outline Builder.`,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ];
      render();
      await openQuiz(state);
    } else {
      const errMsg = generated.data?.error || 'Could not build quiz from this file.';
      state.hxaiMessages = [
        ...state.hxaiMessages,
        {
          id: `quiz-err-${Date.now()}`,
          role: 'assistant',
          text: errMsg,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ];
      render();
      showToast(errMsg);
    }
  };

  const submitHxAIChatPrompt = async (promptText: string, skipDemoAd = false) => {
    const clean = promptText.trim();
    if (!clean || state.busyAction === 'hxai-chat') return;
    if (!skipDemoAd && maybeGateDemoAiAction(() => submitHxAIChatPrompt(promptText, true))) {
      return;
    }
    const userMsg: HxAIChatMessage = {
      id: `hxai-u-${Date.now()}`,
      role: 'user',
      text: clean,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const history = state.hxaiMessages.slice(-8).map((m) => ({
      role: m.role,
      text: m.text,
    }));
    state.hxaiMessages = [...state.hxaiMessages, userMsg];

    const isQuiz = /(?:\b(?:quiz|quizzes|mcqs?|outline|question paper|test)\b|کوئز|کویز|پرچہ|آؤٹ لائن|بنا دو)/i.test(
      clean
    );

    if (state.currentUser.role === 'teacher' && state.hxaiPendingFileQuiz) {
      if (/^(cancel|stop|exit)$/i.test(clean)) {
        state.hxaiPendingFileQuiz = null;
        render();
        return;
      }
      const pickedDifficulty = detectQuizDifficulty(clean);
      if (pickedDifficulty) {
        await generateQuizFromPendingFile(pickedDifficulty, clean);
        return;
      }
    }

    if (state.currentUser.role === 'teacher' && state.hxaiChatAttachedFile && isQuiz) {
      const attached = state.hxaiChatAttachedFile;
      const pickedDifficulty = detectQuizDifficulty(clean);
      const matchedSubject =
        state.subjectClasses.find(
          (sub) =>
            clean.toLowerCase().includes(sub.subjectName.toLowerCase()) ||
            clean.toLowerCase().includes(sub.className.toLowerCase())
        ) || state.subjectClasses[0];
      state.hxaiPendingFileQuiz = {
        fileName: attached.name,
        extractedText: attached.extractedText,
        subjectId: matchedSubject?.id || '',
      };
      if (pickedDifficulty) {
        await generateQuizFromPendingFile(pickedDifficulty, clean);
        return;
      }
      state.hxaiMessages = [
        ...state.hxaiMessages,
        {
          id: `hxai-diff-${Date.now()}`,
          role: 'assistant',
          text: `I analyzed "${attached.name}". What difficulty level do you want for this quiz — Easy, Standard, or Hard? Pick a button below or reply with Easy / Standard / Hard.`,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ];
      render();
      const scrollBox = document.querySelector<HTMLElement>('[data-scroll-box="hxai-chat"]');
      if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;
      return;
    }

    state.busyAction = 'hxai-chat';
    render();
    if (state.currentUser.role === 'teacher' && (isQuiz || quizRequest)) {
      if (/^(cancel|stop|exit)$/i.test(clean)) {
        quizRequest = '';
        quizFollowups = 0;
        state.busyAction = null;
        render();
        return;
      }
      if (isQuiz && !quizRequest) quizFollowups = 0;
      const request = [quizRequest, clean].filter(Boolean).join('\n');
      const materials = selectLessons(state, request);
      const ids = [
        ...new Map(materials.map((m) => [m.className + ' / ' + m.subjectName, m.subjectClassId])).values(),
      ];
      const choices = state.subjectClasses.filter(
        (sub) =>
          request.toLowerCase().includes(sub.className.toLowerCase()) &&
          request.toLowerCase().includes(sub.subjectName.toLowerCase())
      );
      const id =
        choices.length === 1
          ? choices[0].id
          : ids.length === 1
          ? ids[0]
          : state.subjectClasses.length === 1
          ? state.subjectClasses[0].id
          : '';
      let message = '';
      try {
        if (!id)
          throw Error(
            'Which class and subject? Include the chapter or link if needed. Example: Class 9 Maths, fractions, 5 easy MCQs, 15 minutes.'
          );
        const link =
          request.match(/https:\/\/[^\s<>]+/i)?.[0] ||
          materials.find((m) => m.externalUrl && !m.textContent)?.externalUrl;
        const referenceText = link ? await readReference(link) : undefined;
        if (link && !referenceText)
          throw Error(
            'No readable text in that reference. Paste the section using Topic: or attach the book in Quiz Builder.'
          );
        const generated = await api('/api/hxai/teacher/quiz', {
          method: 'POST',
          body: JSON.stringify({
            subjectId: id,
            materialIds: materials.map((m) => m.id),
            instruction: request.replace(/https:\/\/[^\s<>]+/gi, 'reference'),
            referenceText,
          }),
        });
        const quiz = generated.data?.quiz;
        if (!generated.ok || !quiz) throw Error(generated.data?.error || 'Could not build the quiz.');
        quiz.durationMinutes = Math.max(
          1,
          Math.min(360, Number(request.match(/(\d+)\s*(?:min|منٹ)/i)?.[1] || 30))
        );
        state.hxaiTeacherMode = 'quiz_builder';
        state.hxaiQuizResult = quiz;
        state.hxaiQuizSubjectId = id;
        state.hxaiQuizInstruction = request;
        message = quiz.questions.length
          ? quiz.title +
            ' · ' +
            quiz.questions.length +
            ' questions · ' +
            quiz.durationMinutes +
            ' min. Review before saving.'
          : 'Outline ready in Quiz & Outline Builder.';
        quizRequest = '';
        quizFollowups = 0;
      } catch (err) {
        if (quizFollowups < 2) {
          quizRequest = request.slice(-2000);
          quizFollowups++;
          message = (err as Error).message + ' Type cancel to exit.';
        } else {
          quizRequest = '';
          quizFollowups = 0;
          message = 'Open Quiz Builder to select your subject and source.';
        }
      }
      state.busyAction = null;
      state.hxaiMessages.push({
        role: 'assistant',
        id: 'quiz-' + Date.now(),
        text: message,
        createdAt: new Date().toLocaleTimeString(),
      });
      render();
      if (message.endsWith('Review before saving.')) await openQuiz(state);
      return;
    }

    const attachedText =
      state.currentUser.role === 'teacher' && state.hxaiChatAttachedFile
        ? `\n\n[Uploaded File: ${state.hxaiChatAttachedFile.name}]\n${state.hxaiChatAttachedFile.extractedText.slice(0, 12000)}`
        : '';

    const res = await api('/api/hxai/chat', {
      method: 'POST',
      body: JSON.stringify({
        message: `${clean}${attachedText}`,
        history,
        dateKey: state.selectedDate,
      }),
    });
    state.busyAction = null;
    if (res.ok && res.data?.message) {
      if (res.data.hxaiAccess) state.hxaiAccess = res.data.hxaiAccess;
      state.hxaiMessages = [...state.hxaiMessages, res.data.message as HxAIChatMessage];
      render();
      const scrollBox = document.querySelector<HTMLElement>('[data-scroll-box="hxai-chat"]');
      if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;
    } else {
      if (res.data?.hxaiAccess) state.hxaiAccess = res.data.hxaiAccess;
      const errMsg = res.data?.error || 'HxAI could not process your request right now.';
      state.hxaiMessages = [
        ...state.hxaiMessages,
        {
          id: `hxai-err-${Date.now()}`,
          role: 'assistant',
          text: errMsg,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isRefusal: Boolean(res.data?.locked),
        },
      ];
      render();
      showToast(errMsg);
    }
  };

  const hxaiChatFileInput = document.getElementById('hxai-chat-file-input') as HTMLInputElement | null;
  if (hxaiChatFileInput) {
    hxaiChatFileInput.onchange = async () => {
      const file = hxaiChatFileInput.files?.[0];
      if (!file) return;
      hxaiChatFileInput.value = '';
      showToast(`Analyzing "${file.name}"...`);
      try {
        const extractedText = await readReference(file, 1, 20);
        if (!extractedText || !extractedText.trim()) {
          showToast('Could not extract readable text from that file. Try PDF, DOCX, TXT, or a clear photo.');
          return;
        }
        state.hxaiChatAttachedFile = {
          name: file.name,
          size: file.size,
          mimeType: file.type || 'application/octet-stream',
          extractedText: extractedText.slice(0, 30000),
        };
        render();
        showToast('File analyzed — ask HxAI to build a quiz or summarize it!');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to analyze file.');
      }
    };
  }

  document.querySelectorAll<HTMLElement>('[data-action="hxai-chat-clear-file"]').forEach((el) => {
    el.onclick = () => {
      state.hxaiChatAttachedFile = null;
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="hxai-cancel-file-quiz"]').forEach((el) => {
    el.onclick = () => {
      state.hxaiPendingFileQuiz = null;
      render();
    };
  });

  const hxaiPendingSubjSel = document.querySelector<HTMLSelectElement>('[data-hxai-pending-subject]');
  if (hxaiPendingSubjSel) {
    hxaiPendingSubjSel.onchange = () => {
      if (state.hxaiPendingFileQuiz) {
        state.hxaiPendingFileQuiz.subjectId = hxaiPendingSubjSel.value;
      }
    };
  }

  document.querySelectorAll<HTMLElement>('[data-hxai-file-quiz-difficulty]').forEach((el) => {
    el.onclick = () => {
      const diffRaw = el.dataset.hxaiFileQuizDifficulty;
      const diff: 'Easy' | 'Standard' | 'Hard' =
        diffRaw === 'Easy' || diffRaw === 'Hard' ? diffRaw : 'Standard';
      void generateQuizFromPendingFile(diff);
    };
  });

  document.getElementById('hxai-chat-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const message = String(fd.get('message') || '').trim();
    if (!message) return;
    if (trySmartCommandInline(message)) {
      form.reset();
      return;
    }
    await submitHxAIChatPrompt(message);
  });

  document.querySelectorAll<HTMLElement>('[data-hxai-prompt]').forEach((el) => {
    el.onclick = () => {
      const prompt = el.dataset.hxaiPrompt || '';
      if (prompt) {
        const handled = trySmartCommandInline(prompt);
        if (!handled) void submitHxAIChatPrompt(prompt);
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="hxai-clear-chat"]').forEach((el) => {
    el.onclick = () => {
      state.hxaiMessages = [];
      state.hxaiPendingFileQuiz = null;
      render();
    };
  });

  const triggerFormattedExport = (
    docObj: NonNullable<HxAIChatMessage['documentExport']>,
    fmt: 'pdf' | 'doc' | 'xlsx' | 'png'
  ) => {
    if (fmt === 'pdf') {
      triggerPdfExport(docObj);
      showToast(`PDF downloaded: ${docObj.title}`);
    } else if (fmt === 'doc') {
      triggerDocExport(docObj);
      showToast(`Word document (.doc) downloaded: ${docObj.title}`);
    } else if (fmt === 'png') {
      triggerPngExport(docObj);
      showToast(`PNG image downloaded: ${docObj.title}`);
    } else {
      triggerDocumentExcelExport(docObj);
      showToast(`Excel workbook (.xlsx) downloaded: ${docObj.title}`);
    }
    if (state.currentUser.role === 'teacher' && !state.isDemoMode) {
      void api('/api/hxai/teacher/export-log', {
        method: 'POST',
        body: JSON.stringify({
          format: fmt,
          title: docObj.title,
        }),
      });
    }
  };

  document.querySelectorAll<HTMLElement>('[data-hxai-doc-export]').forEach((el) => {
    el.onclick = () => {
      const msgId = el.dataset.hxaiDocExport;
      const fmtRaw = el.dataset.exportFmt;
      const fmt: 'pdf' | 'doc' | 'xlsx' | 'png' =
        fmtRaw === 'pdf' || fmtRaw === 'doc' || fmtRaw === 'png' ? fmtRaw : 'xlsx';
      const msg = state.hxaiMessages.find((m) => m.id === msgId);
      if (!msg) return;
      const docObj =
        msg.documentExport ||
        buildDocumentFromTableOrText({
          title: msg.table?.title || 'HxAI MarkIt Report',
          subtitle: msg.table?.subtitle || `${state.currentUser.campusName} · Institutional Record`,
          text: msg.text,
          table: msg.table,
          fileName: msg.table?.fileName,
          generatedBy: `${state.currentUser.name} (${state.currentUser.id})`,
        });
      try {
        triggerFormattedExport(docObj, fmt);
      } catch {
        showToast(`Could not generate ${fmt.toUpperCase()} export.`);
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-hxai-export-msg]').forEach((el) => {
    el.onclick = () => {
      const msgId = el.dataset.hxaiExportMsg;
      const msg = state.hxaiMessages.find((m) => m.id === msgId);
      if (!msg?.table) {
        showToast('No table report found to export.');
        return;
      }
      try {
        triggerXlsxDownload({
          fileName:
            msg.table.fileName ||
            `${(msg.table.title || 'HxAI_Report').replace(/[^a-z0-9]+/gi, '_')}.xlsx`,
          sheetName: msg.table.sheetName || msg.table.title || 'HxAI Report',
          title: msg.table.title,
          subtitle: msg.table.subtitle,
          headers: msg.table.columns,
          rows: msg.table.rows,
        });
        showToast(`Excel workbook (.xlsx) downloaded: ${msg.table.title}`);
        if (state.currentUser.role === 'teacher' && !state.isDemoMode) {
          void api('/api/hxai/teacher/export-log', {
            method: 'POST',
            body: JSON.stringify({
              format: 'xlsx',
              title: msg.table.title,
            }),
          });
        }
      } catch {
        showToast('Could not generate Excel file.');
      }
    };
  });

  const handleHxAIActionDecision = async (msgId: string, cancelled: boolean) => {
    if (state.busyAction === 'hxai-confirm') return;
    const msg = state.hxaiMessages.find((m) => m.id === msgId);
    if (!msg?.pendingAction || msg.pendingAction.status !== 'pending') return;
    state.busyAction = 'hxai-confirm';
    render();
    const res = await api('/api/hxai/confirm', {
      method: 'POST',
      body: JSON.stringify({
        actionType: msg.pendingAction.actionType,
        payload: msg.pendingAction.payload,
        cancelled,
        title: msg.pendingAction.title,
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      const nextStatus: HxAIPendingAction['status'] = cancelled ? 'cancelled' : 'confirmed';
      state.hxaiMessages = state.hxaiMessages.map((m) =>
        m.id === msgId && m.pendingAction
          ? { ...m, pendingAction: { ...m.pendingAction, status: nextStatus } }
          : m
      );
      if (!cancelled && res.data?.workspace) {
        applyWorkspace({
          user: state.currentUser,
          workspace: res.data.workspace as Record<string, unknown>,
        });
      }
      render();
      showToast(res.data?.summary || (cancelled ? 'Operation cancelled.' : 'Operation executed.'));
    } else {
      render();
      showToast(res.data?.error || 'Could not process HxAI operation.');
    }
  };

  document.querySelectorAll<HTMLElement>('[data-hxai-confirm]').forEach((el) => {
    el.onclick = () => {
      const msgId = el.dataset.hxaiConfirm;
      if (msgId) void handleHxAIActionDecision(msgId, false);
    };
  });

  document.querySelectorAll<HTMLElement>('[data-hxai-cancel]').forEach((el) => {
    el.onclick = () => {
      const msgId = el.dataset.hxaiCancel;
      if (msgId) void handleHxAIActionDecision(msgId, true);
    };
  });

  document.querySelectorAll<HTMLElement>('[data-hxai-teacher-mode]').forEach((el) => {
    el.onclick = () => {
      const mode = el.dataset.hxaiTeacherMode;
      if (mode === 'assignment_check' || mode === 'ai_detection' || mode === 'quiz_builder' || mode === 'paper_checker') {
        state.hxaiTeacherMode = mode;
        state.hxaiTeacherResult = null;
        render();
      }
    };
  });

  document.querySelectorAll<HTMLSelectElement>('[data-hxai-quiz-subject]').forEach((el) => {
    el.onchange = () => {
      state.hxaiQuizSubjectId = el.value;
      render();
    };
  });

  const hxaiQuizInstructionArea = document.querySelector<HTMLTextAreaElement>(
    '#hxai-teacher-quiz-form textarea[name="instruction"]'
  );
  if (hxaiQuizInstructionArea) {
    hxaiQuizInstructionArea.oninput = () => {
      state.hxaiQuizInstruction = hxaiQuizInstructionArea.value;
    };
  }

  const runTeacherQuizSubmit = async (fd: FormData, isManual: boolean) => {
    const subjectId = String(fd.get('subjectId') || state.hxaiQuizSubjectId || '').trim();
    const materialIds = fd
      .getAll('materialIds')
      .map((v) => String(v))
      .filter(Boolean);
    const instruction=String(fd.get('instruction')||'').trim()||'Build a quiz with 6 MCQs';
    state.hxaiQuizSubjectId=subjectId;state.hxaiQuizInstruction=instruction;
    const minutes=Number(fd.get('minutes'))||30;
    try{
      if(isManual){
        state.hxaiQuizResult=manualQuiz(state,subjectId,String(fd.get('manualQuestions')||''));
      }else{
        const f=fd.get('referenceFile') as File;
        const url=String(fd.get('referenceUrl')||'').trim();
        const text=String(fd.get('chapterText')||'').trim();
        if([f?.size,url,text].filter(Boolean).length>1)throw Error('Choose only one book, URL or pasted passage.');
        const source=f?.size?f:url||state.courseMaterials.find(m=>materialIds.includes(m.id)&&m.externalUrl&&!m.textContent&&!text)?.externalUrl;
        const referenceText=source?await readReference(source,Number(fd.get('firstPage')),Number(fd.get('lastPage'))):text;
        if(source&&!referenceText)throw Error('No readable text. Choose text pages or a photo.');
        if(referenceText.length>30000)throw Error('Select a shorter section of up to 30,000 characters.');
        if(!referenceText&&!materialIds.length&&!/topic\s*:|outline\s*:/i.test(instruction))throw Error('Select lessons or provide a reference.');
        state.busyAction='hxai-quiz';
        const res=await api('/api/hxai/teacher/quiz',{method:'POST',body:JSON.stringify({subjectId,materialIds,instruction:instruction+'\nDifficulty: '+fd.get('level'),referenceText})});
        state.busyAction=null;
        if(!res.ok||!res.data?.quiz)throw Error(res.data?.error||'Quiz could not be built.');
        state.hxaiQuizResult=res.data.quiz;
      }
      if(state.hxaiQuizResult)state.hxaiQuizResult.durationMinutes=minutes;
      render();await openQuiz(state);
    }catch(err){state.busyAction=null;showToast((err as Error).message)}
  };

  document.getElementById('hxai-teacher-quiz-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'hxai-quiz') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const isManual = (e as SubmitEvent).submitter?.getAttribute('name') === 'manual';
    if (!isManual && maybeGateDemoAiAction(() => runTeacherQuizSubmit(fd, false))) {
      return;
    }
    await runTeacherQuizSubmit(fd, isManual);
  });

  document.querySelectorAll<HTMLElement>('[data-hxai-quiz-export]').forEach((el) => {
    el.onclick = () => {
      const quiz = state.hxaiQuizResult;
      if (!quiz) return;
      const fmtRaw = el.dataset.hxaiQuizExport;
      const fmt: 'pdf' | 'doc' | 'xlsx' | 'png' =
        fmtRaw === 'pdf' || fmtRaw === 'doc' || fmtRaw === 'png' ? fmtRaw : 'xlsx';
      const docObj =
        quiz.documentExport ||
        buildDocumentFromTableOrText({
          title: quiz.title,
          subtitle: `${quiz.className} · ${quiz.subjectName} · Total Marks: ${quiz.totalMarks}`,
          text: `${quiz.coveredTopicsSummary}\n\n${quiz.questions
            .map(
              (q, i) =>
                `Q${i + 1} (${q.marks}m · ${q.type}): ${q.question}\n${
                  q.options?.length ? q.options.join(' | ') + '\n' : ''
                }Answer: ${q.answer}`
            )
            .join('\n\n')}`,
          generatedBy: `${state.currentUser.name} (${state.currentUser.id})`,
        });
      try {
        triggerFormattedExport(docObj, fmt);
      } catch {
        showToast(`Could not export quiz as ${fmt.toUpperCase()}.`);
      }
    };
  });

  document.querySelectorAll<HTMLSelectElement>('[data-hxai-usage-filter]').forEach((el) => {
    el.onchange = () => {
      state.hxaiUsageTeacherFilter = el.value || 'all';
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-hxai-usage-export]').forEach((el) => {
    el.onclick = () => {
      const fmt = el.dataset.hxaiUsageExport === 'pdf' ? 'pdf' : 'xlsx';
      const logs = (state.hxaiTeacherUsageLogs || []).filter(
        (l) => !state.hxaiUsageTeacherFilter || state.hxaiUsageTeacherFilter === 'all' || l.teacherId === state.hxaiUsageTeacherFilter
      );
      if (logs.length === 0) {
        showToast('No teacher HxTools activity to export.');
        return;
      }
      const docObj = buildDocumentFromTableOrText({
        title: 'Teacher HxTools Usage & Purpose History',
        subtitle: `${state.currentUser.campusName} · ${logs.length} recorded actions`,
        table: {
          title: 'Teacher HxTools Usage & Purpose History',
          subtitle: `${state.currentUser.campusName} · Filter: ${state.hxaiUsageTeacherFilter || 'All Teachers'}`,
          columns: ['Time', 'Teacher', 'Teacher ID', 'Purpose', 'Class / Subject', 'Summary'],
          rows: logs.map((l) => [
            l.createdAt.slice(0, 16).replace('T', ' '),
            l.teacherName,
            l.teacherId,
            l.purposeLabel,
            [l.className, l.subjectName].filter(Boolean).join(' · ') || '—',
            l.summary,
          ]),
          fileName: 'MarkIt_Teacher_HxTools_Usage.xlsx',
        },
        fileName: 'MarkIt_Teacher_HxTools_Usage',
        generatedBy: `${state.currentUser.name} (${state.currentUser.id})`,
      });
      if (fmt === 'pdf') {
        triggerPdfExport(docObj);
        showToast('Teacher HxTools usage PDF downloaded.');
      } else {
        triggerDocumentExcelExport(docObj);
        showToast('Teacher HxTools usage Excel downloaded.');
      }
    };
  });

  document.querySelectorAll<HTMLSelectElement>('[data-hxai-material-select]').forEach((el) => {
    el.onchange = () => {
      state.hxaiSelectedMaterialId = el.value;
      state.hxaiSelectedStudentId = '';
      state.hxaiTeacherResult = null;
      render();
    };
  });

  document.querySelectorAll<HTMLSelectElement>('[data-hxai-student-select]').forEach((el) => {
    el.onchange = () => {
      state.hxaiSelectedStudentId = el.value;
    };
  });

  const hxaiCustomTextArea = document.querySelector<HTMLTextAreaElement>(
    '#hxai-teacher-analyze-form textarea[name="customText"]'
  );
  if (hxaiCustomTextArea) {
    hxaiCustomTextArea.oninput = () => {
      state.hxaiCustomText = hxaiCustomTextArea.value;
    };
  }

  const hxaiDirectPhotoInput = document.getElementById('hxai-direct-photo-input') as HTMLInputElement | null;
  if (hxaiDirectPhotoInput) {
    hxaiDirectPhotoInput.onchange = async () => {
      const file = hxaiDirectPhotoInput.files?.[0];
      if (!file) return;
      try {
        const photo = await compressPhotoSilently(file, 100 * 1024 * 1024, 900_000);
        state.hxaiDirectPhotoUrl = photo.dataUrl;
        showToast('Photo ready! Click Run Assignment Check to evaluate.');
        render();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not load photo.');
      }
    };
  }

  document.querySelectorAll<HTMLElement>('[data-action="hxai-clear-photo"]').forEach((btn) => {
    btn.onclick = () => {
      state.hxaiDirectPhotoUrl = '';
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-check-work]').forEach(button=>button.onclick=()=>{
    state.hxaiSelectedMaterialId=button.dataset.checkWork!;
    state.hxaiSelectedStudentId=button.dataset.student!;
    state.hxaiCustomText='';
    state.hxaiDirectPhotoUrl='';
    state.hxaiTeacherResult=null;
    state.hxaiTeacherMode='assignment_check';
    state.assignmentModalMaterial=null;
    state.teacherTab='hxai';
    render();
    document.querySelector<HTMLFormElement>('#hxai-teacher-analyze-form')?.requestSubmit();
  });
  const runTeacherAnalyzeSubmit = async (
    materialId: string,
    studentId: string,
    customText: string,
    directPhoto: string
  ) => {
    state.busyAction = 'hxai-analyze';
    render();
    let localOcrText = '';
    let imageBase64: string | undefined;
    let mimeType: string | undefined;

    let photoUrlToRead = directPhoto;
    if (!photoUrlToRead && materialId && studentId && !customText) {
      const mat = state.courseMaterials.find((m) => m.id === materialId);
      const sub = mat?.submissions?.find((s) => s.studentId.toLowerCase() === studentId.toLowerCase());
      if (sub?.fileUrl?.startsWith('data:image/')) {
        photoUrlToRead = sub.fileUrl;
      }
    }

    if (photoUrlToRead && photoUrlToRead.startsWith('data:image/')) {
      const m = /^data:(image\/[^;]+);base64,(.+)$/i.exec(photoUrlToRead);
      if (m) {
        mimeType = m[1];
        imageBase64 = photoUrlToRead;
      }
      showToast('Reading student work photo…');
      try {
        localOcrText = await (await import('./portal/ocr')).readPhoto(photoUrlToRead);
      } catch {
        // Non-fatal: backend Gemini Vision can still inspect imageBase64 directly
      }
    }

    const res = await api('/api/hxai/teacher/analyze', {
      method: 'POST',
      body: JSON.stringify({
        mode: state.hxaiTeacherMode === 'ai_detection' ? 'ai_detection' : 'assignment_check',
        materialId: materialId || undefined,
        studentId: studentId || undefined,
        customText: customText || undefined,
        ocrText: localOcrText || undefined,
        imageBase64,
        mimeType,
      }),
    });
    state.busyAction = null;
    if (res.ok && res.data?.analysis) {
      state.hxaiTeacherResult = res.data.analysis;
      render();
      showToast('HxAI teacher review complete.');
    } else {
      render();
      showToast(res.data?.error || 'Could not analyze assignment.');
    }
  };

  document.getElementById('hxai-teacher-analyze-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'hxai-analyze') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const materialId = String(fd.get('materialId') || state.hxaiSelectedMaterialId || '').trim();
    const studentId = String(fd.get('studentId') || state.hxaiSelectedStudentId || '').trim();
    const customText = String(fd.get('customText') || state.hxaiCustomText || '').trim();
    const directPhoto = state.hxaiDirectPhotoUrl || '';
    state.hxaiSelectedMaterialId = materialId;
    state.hxaiSelectedStudentId = studentId;
    state.hxaiCustomText = customText;

    if (!studentId && !customText && !directPhoto) {
      showToast('Select a student submission, upload a photo, or paste text to run HxAI review.');
      return;
    }

    if (
      maybeGateDemoAiAction(() =>
        runTeacherAnalyzeSubmit(materialId, studentId, customText, directPhoto)
      )
    ) {
      return;
    }
    await runTeacherAnalyzeSubmit(materialId, studentId, customText, directPhoto);
  });

  document.querySelectorAll<HTMLElement>('[data-action="hxai-confirm-apply-marks"]').forEach((btn) => {
    btn.onclick = async () => {
      if (state.busyAction === 'hxai-apply-marks') return;
      const materialId = btn.dataset.materialId || '';
      const submissionId = btn.dataset.submissionId || '';
      const customInp = btn.parentElement?.querySelector<HTMLInputElement>('[data-hxai-grade-input]');
      const marks = customInp && customInp.value !== '' ? Number(customInp.value) : Number(btn.dataset.marks);
      if(customInp&&!customInp.reportValidity())return;
      if (!materialId || !submissionId || Number.isNaN(marks)) {
        showToast('Missing assignment or recommended mark details.');
        return;
      }
      const feedback =
        [state.hxaiTeacherResult?.summary,...(state.hxaiTeacherResult?.strengthReasons||[]).slice(0,2),...(state.hxaiTeacherResult?.deductionReasons||[]).slice(0,3)].filter(Boolean).join('\n').slice(0,1500) ||
        'Graded with HxAI assistant review.';
      state.busyAction = 'hxai-apply-marks';
      render();
      const res = await api(`/api/courses/${encodeURIComponent(materialId)}/grade`, {
        method: 'POST',
        body: JSON.stringify({
          submissionId,
          marksObtained: marks,
          teacherFeedback: feedback,
        }),
      });
      state.busyAction = null;
      if (res.ok) {
        await reloadWorkspace();
        showToast(`Applied ${marks} marks cleanly to student submission!`);
      } else {
        showToast(res.data?.error || 'Could not apply recommended marks.');
      }
      render();
    };
  });

  const updateSuperAdminHxAIConfig = async (body: Record<string, unknown>, successMsg: string) => {
    if (state.busyAction === 'hxai-config') return;
    state.busyAction = 'hxai-config';
    render();
    const res = await api('/api/superadmin/hxai', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    state.busyAction = null;
    if (res.ok && res.data) {
      if (res.data.hxaiConfig) state.hxaiConfig = res.data.hxaiConfig;
      if (res.data.overview) state.superAdminOverview = res.data.overview;
      render();
      showToast(successMsg);
    } else {
      render();
      showToast(res.data?.error || 'Could not update HxAI configuration.');
    }
  };

  document.querySelectorAll<HTMLElement>('[data-hxai-toggle-global]').forEach((el) => {
    el.onclick = () => {
      const nextGlobal = el.dataset.hxaiToggleGlobal === 'true';
      void updateSuperAdminHxAIConfig(
        { globalEnabled: nextGlobal },
        nextGlobal ? 'HxAI enabled globally!' : 'HxAI locked globally (Coming Soon mode).'
      );
    };
  });

  document.querySelectorAll<HTMLSelectElement>('[data-hxai-global-engine]').forEach((el) => {
    el.onchange = () => {
      const engineMode = el.value as 'auto' | 'builtin_only' | 'gemini_required';
      void updateSuperAdminHxAIConfig(
        { engineMode },
        `Global HxAI Engine set to ${engineMode === 'builtin_only' ? 'Zero-API Built-In' : engineMode === 'gemini_required' ? 'Gemini Required' : 'Auto Hybrid'}.`
      );
    };
  });

  document.querySelectorAll<HTMLInputElement>('[data-hxai-toggle-url-analysis]').forEach((el) => {
    el.onchange = () => {
      void updateSuperAdminHxAIConfig(
        { allowAdminUrlAnalysis: el.checked },
        `Admin live web link analysis ${el.checked ? 'enabled' : 'disabled'}.`
      );
    };
  });

  document.querySelectorAll<HTMLInputElement>('[data-hxai-toggle-role]').forEach((el) => {
    el.onchange = () => {
      const roleKey = el.dataset.hxaiToggleRole as 'admin' | 'teacher' | 'student' | undefined;
      if (!roleKey) return;
      void updateSuperAdminHxAIConfig(
        { roleAccess: { [roleKey]: el.checked } },
        `HxAI ${roleKey} access ${el.checked ? 'enabled' : 'disabled'}.`
      );
    };
  });

  document.querySelectorAll<HTMLInputElement>('[data-hxai-toggle-future]').forEach((el) => {
    el.onchange = () => {
      const modKey = el.dataset.hxaiToggleFuture as
        | 'studentAssistant'
        | 'smartTimetable'
        | 'advancedAnalytics'
        | undefined;
      if (!modKey) return;
      void updateSuperAdminHxAIConfig(
        { futureModules: { [modKey]: el.checked } },
        `HxAI module flag updated.`
      );
    };
  });

  document.querySelectorAll<HTMLElement>('[data-hxai-school-mode]').forEach((el) => {
    el.onclick = () => {
      const schoolId = el.dataset.hxaiSchoolMode;
      const mode = el.dataset.mode as 'inherit' | 'enabled' | 'disabled' | undefined;
      if (!schoolId || !mode) return;
      const msg =
        mode === 'enabled'
          ? 'HxAI granted for school.'
          : mode === 'disabled'
          ? 'HxAI revoked for school.'
          : 'School set to inherit global HxAI rules.';
      void updateSuperAdminHxAIConfig({ schoolOverride: { schoolId, mode } }, msg);
    };
  });

  // ==================== EXAM SCHEDULER, SEATING, INVIGILATORS, PAPERS & OCR ====================
  document.querySelectorAll<HTMLElement>('[data-admin-exam-subtab]').forEach((btn) => {
    btn.onclick = () => {
      const val = btn.getAttribute('data-admin-exam-subtab') as PortalState['adminExamSubTab'];
      if (val === 'rooms' || val === 'scheduler' || val === 'seating' || val === 'results' || val === 'test_series' || val === 'performance') {
        if (state.currentUser.role === 'admin' && state.adminTab !== 'exams') {
          state.adminTab = 'exams';
        }
        state.adminExamSubTab = val;
        state.mobileDrawerOpen = false;
        render();
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-teacher-exam-subtab]').forEach((btn) => {
    btn.onclick = () => {
      const val = btn.getAttribute('data-teacher-exam-subtab') as PortalState['teacherExamSubTab'];
      if (val === 'duty' || val === 'papers' || val === 'ocr') {
        if (state.currentUser.role === 'teacher' && state.teacherTab !== 'exams') {
          state.teacherTab = 'exams';
        }
        state.teacherExamSubTab = val;
        state.mobileDrawerOpen = false;
        render();
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-student-exam-subtab]').forEach((btn) => {
    btn.onclick = () => {
      const val = btn.getAttribute('data-student-exam-subtab') as PortalState['studentExamSubTab'];
      if (val === 'datesheet' || val === 'results' || val === 'test_series') {
        if (state.currentUser.role === 'student' && state.studentTab !== 'exams') {
          state.studentTab = 'exams';
        }
        state.studentExamSubTab = val;
        state.mobileDrawerOpen = false;
        render();
      }
    };
  });

  document.querySelectorAll<HTMLSelectElement>('[data-select-exam-cycle]').forEach((sel) => {
    sel.onchange = () => {
      state.selectedExamCycleId = sel.value;
      render();
    };
  });

  document.getElementById('exam-room-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'exam-room') return;
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const roomNumber = String(fd.get('roomNumber') || '').trim();
    const name = String(fd.get('name') || '').trim() || undefined;
    const rowsCount = Number(fd.get('rowsCount') || 4);
    const seatsPerRow = Number(fd.get('seatsPerRow') || 6);
    const isHall = Boolean(form.querySelector<HTMLInputElement>('input[name="isHall"]')?.checked);
    if (!roomNumber) {
      showToast('Enter a room or hall number.');
      return;
    }
    state.busyAction = 'exam-room';
    render();
    const res = await api('/api/exams/rooms', {
      method: 'POST',
      body: JSON.stringify({ roomNumber, name, rowsCount, seatsPerRow, isHall, active: true }),
    });
    state.busyAction = null;
    if (res.ok) {
      await reloadWorkspace();
      showToast(`Exam room ${roomNumber} saved (${rowsCount}×${seatsPerRow})!`);
    } else {
      render();
      showToast(res.data?.error || 'Could not save exam room.');
    }
  });

  const runBulkExamRooms = async (useClassRooms: boolean) => {
    const form = document.getElementById('exam-room-form') as HTMLFormElement | null;
    const rowsCount = Number(form?.querySelector<HTMLInputElement>('input[name="rowsCount"]')?.value || 4);
    const seatsPerRow = Number(form?.querySelector<HTMLInputElement>('input[name="seatsPerRow"]')?.value || 6);
    const isHall = Boolean(form?.querySelector<HTMLInputElement>('input[name="isHall"]')?.checked);
    const prefix = (document.getElementById('bulk-room-prefix') as HTMLInputElement | null)?.value?.trim() || 'Room';
    const count = Number((document.getElementById('bulk-room-count') as HTMLInputElement | null)?.value || 5);
    const res = await api('/api/exams/rooms/bulk', {
      method: 'POST',
      body: JSON.stringify({ useClassRooms, prefix, count, rowsCount, seatsPerRow, isHall }),
    });
    if (res.ok) {
      await reloadWorkspace();
      const created = Number(res.data?.createdCount || 0);
      showToast(
        created > 0
          ? `${created} exam room(s) created (${rowsCount}×${seatsPerRow})!`
          : 'All matching rooms already exist.'
      );
    } else {
      showToast(res.data?.error || 'Could not create bulk exam rooms.');
    }
  };

  document.getElementById('exam-rooms-bulk-btn')?.addEventListener('click', () => {
    void runBulkExamRooms(false);
  });
  document.getElementById('exam-rooms-class-bulk-btn')?.addEventListener('click', () => {
    void runBulkExamRooms(true);
  });

  document.querySelectorAll<HTMLElement>('[data-toggle-paper-vis]').forEach((btn) => {
    btn.onclick = async () => {
      const paperId = btn.dataset.togglePaperVis;
      const showStudents = btn.dataset.paperShow === '1';
      if (!paperId) return;
      const paper = (state.examPapers || []).find((p) => p.id === paperId);
      const currentVis = Array.isArray(paper?.visibility) ? paper.visibility : [];
      const nextVis = showStudents
        ? Array.from(new Set([...currentVis, 'admin', 'students']))
        : currentVis.filter((v) => v !== 'students');
      const res = await api('/api/exams/papers/visibility', {
        method: 'POST',
        body: JSON.stringify({ paperId, visibility: nextVis }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast(showStudents ? 'Paper is now visible to students.' : 'Paper hidden from students (Principal review).');
      } else {
        showToast(res.data?.error || 'Could not update paper visibility.');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-toggle-exam-room]').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.getAttribute('data-toggle-exam-room') || '';
      const room = state.examRooms.find((r) => r.id === id);
      if (!room) return;
      const res = await api('/api/exams/rooms', {
        method: 'POST',
        body: JSON.stringify({ ...room, active: !room.active }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast(`${room.roomNumber} ${!room.active ? 'activated' : 'disabled'}.`);
      } else {
        showToast(res.data?.error || 'Could not update exam room.');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-delete-exam-room]').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.getAttribute('data-delete-exam-room') || '';
      if (!id || btn.dataset.deleting === '1') return;
      btn.dataset.deleting = '1';
      const card = btn.closest('tr, .card-surface, .card-surface-3d');
      if (card) card.classList.add('card-deleting');
      const savedY = window.scrollY;
      const res = await api(`/api/exams/rooms/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        state.examRooms = state.examRooms.filter((r) => r.id !== id);
        await new Promise((r) => setTimeout(r, card ? 140 : 0));
        await reloadWorkspace();
        window.scrollTo(0, savedY);
        showToast('Exam room removed.');
      } else {
        delete btn.dataset.deleting;
        if (card) card.classList.remove('card-deleting');
        showToast(res.data?.error || 'Could not delete room.');
      }
    };
  });

  document.getElementById('exam-generate-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'exam-generate') return;
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    const startDate = String(fd.get('startDate') || state.selectedDate).trim();
    const endDate = String(fd.get('endDate') || '').trim() || undefined;
    const startTime = String(fd.get('startTime') || '09:00').trim();
    const endTime = String(fd.get('endTime') || '12:00').trim();
    const mode = String(fd.get('mode') || 'auto_with_seating');
    const defaultMaxMarks = Number(fd.get('defaultMaxMarks') || 100);
    const autoPublish = Boolean(form.querySelector<HTMLInputElement>('input[name="autoPublish"]')?.checked);

    state.busyAction = 'exam-generate';
    render();
    const res = await api('/api/exams/schedule/generate', {
      method: 'POST',
      body: JSON.stringify({
        title,
        startDate,
        endDate,
        startTime,
        endTime,
        mode,
        defaultMaxMarks,
        autoPublish,
      }),
    });
    state.busyAction = null;
    if (res.ok && res.data?.cycle) {
      state.selectedExamCycleId = res.data.cycle.id;
      await reloadWorkspace();
      showToast('Exam DateSheet & Mixed Seating Plan generated!');
    } else {
      render();
      showToast(res.data?.error || 'Could not generate exam schedule.');
    }
  });

  document.getElementById('exam-manual-slot-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    const cycleId = String(fd.get('cycleId') || state.selectedExamCycleId || '').trim();
    const cycle = state.examCycles.find((c) => c.id === cycleId);
    if (!cycle) return;
    const dateKey = String(fd.get('dateKey') || cycle.startDate).trim();
    const className = String(fd.get('className') || '').trim();
    const subjectName = String(fd.get('subjectName') || '').trim();
    const startTime = String(fd.get('startTime') || '09:00').trim();
    const endTime = String(fd.get('endTime') || '12:00').trim();
    const maxMarks = Number(fd.get('maxMarks') || 100);
    if (!className || !subjectName) {
      showToast('Enter Class and Subject for manual slot.');
      return;
    }
    const fallbackRoom = (state.examRooms || []).find((r) => r.active !== false) || (state.examRooms || [])[0];
    const newSlot = {
      id: `slot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dateKey,
      startTime,
      endTime,
      shiftLabel: `${startTime} – ${endTime}`,
      className,
      subjectName,
      maxMarks,
      allocations: fallbackRoom
        ? [
            {
              roomId: fallbackRoom.id,
              roomNumber: fallbackRoom.roomNumber || fallbackRoom.name || 'Main Hall',
              roomName: fallbackRoom.name || fallbackRoom.roomNumber || 'Main Hall',
              rows: [],
              totalSeated: 0,
            },
          ]
        : [
            {
              roomId: 'main-hall',
              roomNumber: 'Main Hall',
              roomName: 'Main Hall',
              rows: [],
              totalSeated: 0,
            },
          ],
    };
    const updatedCycle = { ...cycle, slots: [...cycle.slots, newSlot] };
    const res = await api('/api/exams/cycles', {
      method: 'POST',
      body: JSON.stringify({ cycle: updatedCycle }),
    });
    if (res.ok) {
      await reloadWorkspace();
      showToast('Manual exam paper slot added!');
    } else {
      showToast(res.data?.error || 'Could not add exam slot.');
    }
  });

  document.querySelectorAll<HTMLElement>('[data-remove-exam-slot]').forEach((btn) => {
    btn.onclick = async () => {
      const slotId = btn.getAttribute('data-remove-exam-slot') || '';
      const cycle = state.examCycles.find((c) => c.id === state.selectedExamCycleId) || state.examCycles[0];
      if (!cycle || !slotId || btn.dataset.deleting === '1') return;
      btn.dataset.deleting = '1';
      const row = btn.closest('tr, .card-surface, .card-surface-3d');
      if (row) row.classList.add('card-deleting');
      const savedY = window.scrollY;
      const updatedCycle = { ...cycle, slots: cycle.slots.filter((s) => s.id !== slotId) };
      const res = await api('/api/exams/cycles', {
        method: 'POST',
        body: JSON.stringify({ cycle: updatedCycle }),
      });
      if (res.ok) {
        state.examCycles = state.examCycles.map((c) => (c.id === updatedCycle.id ? updatedCycle : c));
        await new Promise((r) => setTimeout(r, row ? 140 : 0));
        await reloadWorkspace();
        window.scrollTo(0, savedY);
        showToast('Paper slot removed.');
      } else {
        delete btn.dataset.deleting;
        if (row) row.classList.remove('card-deleting');
        showToast(res.data?.error || 'Could not remove paper slot.');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-toggle-exam-status]').forEach((btn) => {
    btn.onclick = async () => {
      const cycleId = btn.getAttribute('data-toggle-exam-status') || '';
      const cycle = state.examCycles.find((c) => c.id === cycleId);
      if (!cycle) return;
      const nextStatus: 'draft' | 'published' = cycle.status === 'published' ? 'draft' : 'published';
      const res = await api('/api/exams/cycles', {
        method: 'POST',
        body: JSON.stringify({ cycle: { ...cycle, status: nextStatus } }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast(nextStatus === 'published' ? 'DateSheet published to teachers & students!' : 'DateSheet set to Draft.');
      } else {
        showToast(res.data?.error || 'Could not update exam status.');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-delete-exam-cycle]').forEach((btn) => {
    btn.onclick = async () => {
      const cycleId = btn.getAttribute('data-delete-exam-cycle') || '';
      if (!cycleId || btn.dataset.deleting === '1') return;
      btn.dataset.deleting = '1';
      const card = btn.closest('.card-surface, .card-surface-3d, tr');
      if (card) card.classList.add('card-deleting');
      const savedY = window.scrollY;
      const res = await api(`/api/exams/cycles/${encodeURIComponent(cycleId)}`, { method: 'DELETE' });
      if (res.ok) {
        if (state.selectedExamCycleId === cycleId) state.selectedExamCycleId = '';
        state.examCycles = state.examCycles.filter((c) => c.id !== cycleId);
        await new Promise((r) => setTimeout(r, card ? 140 : 0));
        await reloadWorkspace();
        window.scrollTo(0, savedY);
        showToast('Exam cycle deleted.');
      } else {
        delete btn.dataset.deleting;
        if (card) card.classList.remove('card-deleting');
        showToast(res.data?.error || 'Could not delete exam cycle.');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="save-exam-cycle-edits"]').forEach((btn) => {
    btn.onclick = async () => {
      const cycle = state.examCycles.find((c) => c.id === state.selectedExamCycleId) || state.examCycles[0];
      if (!cycle) return;
      const invigMap = new Map<string, { id: string; name: string }>();
      document.querySelectorAll<HTMLSelectElement>('[data-invigilator-date][data-invigilator-room]').forEach((sel) => {
        const dKey = sel.dataset.invigilatorDate || '';
        const rId = sel.dataset.invigilatorRoom || '';
        const tId = sel.value;
        const opt = sel.selectedOptions?.[0];
        const tName = tId ? opt?.textContent || tId : '';
        invigMap.set(`${dKey}::${rId}`, { id: tId, name: tName });
      });

      const rowMap = new Map<string, string>();
      document.querySelectorAll<HTMLSelectElement>('[data-row-date][data-row-room][data-row-idx]').forEach((sel) => {
        const key = `${sel.dataset.rowDate}::${sel.dataset.rowRoom}::${sel.dataset.rowIdx}`;
        rowMap.set(key, sel.value);
      });

      const updatedCycle = {
        ...cycle,
        slots: cycle.slots.map((sl) => ({
          ...sl,
          allocations: sl.allocations.map((al) => {
            const inv = invigMap.get(`${sl.dateKey}::${al.roomId}`);
            return {
              ...al,
              invigilatorTeacherId: inv ? inv.id || undefined : al.invigilatorTeacherId,
              invigilatorTeacherName: inv ? inv.name || undefined : al.invigilatorTeacherName,
              rows: al.rows.map((row, rIdx) => {
                const nextClass = rowMap.get(`${sl.dateKey}::${al.roomId}::${rIdx}`);
                return nextClass ? { ...row, className: nextClass } : row;
              }),
            };
          }),
        })),
      };

      const res = await api('/api/exams/cycles', {
        method: 'POST',
        body: JSON.stringify({ cycle: updatedCycle }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast('Mixed-class seating rows & invigilator duties saved!');
      } else {
        showToast(res.data?.error || 'Could not save seating & duty updates.');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-approve-result]').forEach((btn) => {
    btn.onclick = async () => {
      const subId = btn.getAttribute('data-approve-result') || '';
      if (!subId) return;
      const res = await api(`/api/exams/results/${encodeURIComponent(subId)}/approve`, {
        method: 'POST',
        body: JSON.stringify({ action: 'approve' }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast('Result list approved & published to Students!');
      } else {
        showToast(res.data?.error || 'Could not approve result list.');
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-reject-result]').forEach((btn) => {
    btn.onclick = async () => {
      const subId = btn.getAttribute('data-reject-result') || '';
      if (!subId) return;
      const res = await api(`/api/exams/results/${encodeURIComponent(subId)}/approve`, {
        method: 'POST',
        body: JSON.stringify({ action: 'reject', rejectionReason: 'Returned for verification by Admin' }),
      });
      if (res.ok) {
        await reloadWorkspace();
        showToast('Result list returned to teacher.');
      } else {
        showToast(res.data?.error || 'Could not return result list.');
      }
    };
  });

  document.getElementById('teacher-exam-paper-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'exam-paper') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const examId = String(fd.get('examId') || 'custom').trim();
    const cycleMatch = state.examCycles.find((c) => c.id === examId);
    const className = String(fd.get('className') || '').trim();
    const subjectName = String(fd.get('subjectName') || '').trim();
    const title = String(fd.get('title') || '').trim();
    const durationMinutes = Number(fd.get('durationMinutes') || 120);
    const maxMarks = Number(fd.get('maxMarks') || 100);
    const questionsText = String(fd.get('questionsText') || '').trim();

    if (!title || !className || !subjectName || !questionsText) {
      showToast('Please enter exam paper heading, class, subject, and questions.');
      return;
    }
    const sections=[{heading:'Questions',marks:maxMarks,questionText:questionsText}];

    state.busyAction = 'exam-paper';
    render();
    const res = await api('/api/exams/papers', {
      method: 'POST',
      body: JSON.stringify({
        visibility:fd.getAll('visibility'),id:(e.target as HTMLFormElement).dataset.editId,instructions:String(fd.get('instructions')||''),
        examId,
        examTitle: cycleMatch?.title || 'Term Assessment',
        className,
        subjectName,
        title,
        durationMinutes,
        maxMarks,
        sections,
      }),
    });
    state.busyAction = null;
    if (res.ok) {
      document.getElementById('teacher-exam-paper-form')?.setAttribute('data-discard','true');
      await reloadWorkspace();
      showToast('Exam Paper saved!');
    } else {
      render();
      showToast(res.data?.error || 'Could not save exam paper.');
    }
  });

  // Live Student ID & Name Autocomplete helper (supports spaces, dashes, school prefix & Urdu digits)
  const normalizeLookupToken = (raw: string) =>
    raw
      .replace(/[۰-۹٠-٩]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(c) % 10))
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();

  const findStudentSuggestions = (rawQuery: string, clsName?: string) => {
    const clean = normalizeLookupToken(rawQuery);
    const compact = clean.replace(/\s+/g, '');
    const students = state.directory.filter((u) => u.role === 'student');
    const inClass = clsName
      ? students.filter((u) => u.className.toLowerCase() === clsName.trim().toLowerCase())
      : students;
    const pool = inClass.length > 0 ? inClass : students;
    if (!clean) return pool.slice(0, 8);
    // Score ID prefix/substring, homoglyph match, name, nickname
    const scored = pool
      .map((u) => {
        const idNorm = u.id.toLowerCase();
        const idCompact = idNorm.replace(/[^a-z0-9]/g, '');
        const nameNorm = (u.name || '').toLowerCase();
        const nickNorm = (u.nickname || '').toLowerCase();
        let score = 0;
        if (idCompact === compact) score = 100;
        else if (compact && idCompact.startsWith(compact)) score = 85;
        else if (compact && idCompact.includes(compact)) score = 70;
        else if (compact && normIdHomoglyph(u.id).includes(normIdHomoglyph(compact))) score = 65;
        else if (nameNorm.startsWith(clean) || nickNorm.startsWith(clean)) score = 60;
        else if (nameNorm.includes(clean) || nickNorm.includes(clean)) score = 45;
        else {
          const digitsOnly = compact.replace(/\D+/g, '');
          if (digitsOnly && idCompact.replace(/\D+/g, '').includes(digitsOnly)) score = 40;
        }
        return { u, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((x) => x.u);
    return scored;
  };

  const renderSuggestionsInto = (
    box: HTMLElement | null,
    list: typeof state.directory,
    onPick: (stu: (typeof state.directory)[number]) => void,
    headerText: string
  ) => {
    if (!box) return;
    if (!list.length) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }
    box.classList.remove('hidden');
    box.innerHTML = `
      <p class="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">${escapeHtml(headerText)}</p>
      <div class="flex flex-wrap gap-1.5">
        ${list
          .map(
            (s) => `<button type="button" data-pick-stu-id="${escapeHtml(s.id)}" class="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#081A42]/20 dark:border-[#FFBA05]/40 hover:bg-[#081A42] hover:text-[#FFBA05] dark:hover:bg-[#FFBA05] dark:hover:text-[#081A42] text-[11px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5">
              <span class="font-mono font-extrabold">${escapeHtml(s.id)}</span>
              <span>${escapeHtml(formatUserDisplayName(s.name, s.nickname, s.id))}</span>
            </button>`
          )
          .join('')}
      </div>
    `;
    box.querySelectorAll<HTMLButtonElement>('[data-pick-stu-id]').forEach((btn) => {
      btn.onmousedown = (ev) => {
        ev.preventDefault();
        const found = list.find((s) => s.id === btn.dataset.pickStuId);
        if (found) onPick(found);
      };
    });
  };

  const marksForm = document.querySelector<HTMLFormElement>('#teacher-ocr-scan-form');
  const transcriptInput = marksForm?.querySelector<HTMLTextAreaElement>('[name=rawText]');
  const textareaSugBox = document.getElementById('marks-id-suggestions');
  if (transcriptInput) {
    const refreshTextareaSuggestions = () => {
      state.ocrTranscript = transcriptInput.value;
      const cls = marksForm?.querySelector<HTMLInputElement>('[name=className]')?.value || state.ocrClassName;
      const caret = transcriptInput.selectionStart ?? transcriptInput.value.length;
      const before = transcriptInput.value.slice(0, caret);
      const lineStart = before.lastIndexOf('\n') + 1;
      const activeLine = before.slice(lineStart);
      // Extract the non-trailing-number part the teacher is currently typing on this line
      const idOrNamePart = activeLine.replace(/\s+\d+(?:\.\d+)?\s*(?:\/\s*\d+)?\s*$/, '').trim();
      const matches = findStudentSuggestions(idOrNamePart, cls);
      renderSuggestionsInto(
        textareaSugBox,
        matches,
        (stu) => {
          const val = transcriptInput.value;
          const afterLineIdx = val.indexOf('\n', caret);
          const lineEnd = afterLineIdx === -1 ? val.length : afterLineIdx;
          const existingScoreMatch = val.slice(lineStart, lineEnd).match(/(\s+\d+(?:\.\d+)?(?:\s*\/\s*\d+)?)\s*$/);
          const suffix = existingScoreMatch ? existingScoreMatch[1] : ' ';
          const replacement = `${stu.id}${suffix}`;
          transcriptInput.value = val.slice(0, lineStart) + replacement + val.slice(lineEnd);
          state.ocrTranscript = transcriptInput.value;
          const nextPos = lineStart + replacement.length;
          transcriptInput.focus({ preventScroll: true });
          transcriptInput.setSelectionRange(nextPos, nextPos);
          textareaSugBox?.classList.add('hidden');
        },
        idOrNamePart ? `Matching students for "${idOrNamePart}" (${cls || 'Class'})` : `Students in ${cls || 'Class'} — tap to insert ID`
      );
    };
    transcriptInput.oninput = refreshTextareaSuggestions;
    transcriptInput.onfocus = refreshTextareaSuggestions;
    transcriptInput.onclick = refreshTextareaSuggestions;
    transcriptInput.onblur = () => {
      setTimeout(() => textareaSugBox?.classList.add('hidden'), 180);
    };
  }
  const quickWhoInput = document.querySelector<HTMLInputElement>('#quick-student');
  const quickSugBox = document.getElementById('quick-student-suggestions');
  const quickPreviewEl = document.getElementById('quick-student-preview');
  const resolveStudentLocally = (query: string, clsName?: string) => {
    const clean = query.trim();
    if (!clean) return null;
    const nq = normIdHomoglyph(clean.replace(/[\s\-_]/g, ''));
    const compact = clean.replace(/[\s\-_]/g, '').toLowerCase();
    const students = state.directory.filter((u) => u.role === 'student');
    const inClass = clsName ? students.filter((u) => u.className.toLowerCase() === clsName.trim().toLowerCase()) : students;
    const pool = inClass.length > 0 ? inClass : students;
    const exact =
      pool.find((u) => u.id.toLowerCase() === clean.toLowerCase() || u.id.toLowerCase() === compact) ||
      students.find((u) => u.id.toLowerCase() === clean.toLowerCase() || u.id.toLowerCase() === compact);
    if (exact) return exact;
    const homoMatches = pool.filter((u) => normIdHomoglyph(u.id) === nq);
    if (homoMatches.length === 1) return homoMatches[0];
    const allHomo = students.filter((u) => normIdHomoglyph(u.id) === nq);
    if (allHomo.length === 1) return allHomo[0];
    const nameMatches = pool.filter(
      (u) =>
        u.name.toLowerCase().includes(clean.toLowerCase()) ||
        (u.nickname && u.nickname.toLowerCase().includes(clean.toLowerCase()))
    );
    return nameMatches.length === 1 ? nameMatches[0] : null;
  };
  if (quickWhoInput && quickPreviewEl) {
    const refreshQuickSuggestions = () => {
      const q = quickWhoInput.value.trim();
      const cls = marksForm?.querySelector<HTMLInputElement>('[name=className]')?.value || state.ocrClassName;
      const matches = findStudentSuggestions(q, cls);
      renderSuggestionsInto(
        quickSugBox,
        matches,
        (stu) => {
          quickWhoInput.value = stu.id;
          quickPreviewEl.textContent = `✓ Selected: ${stu.name} (${stu.id}) · ${stu.className}`;
          quickPreviewEl.className = 'text-[11px] font-semibold text-emerald-700 dark:text-emerald-300';
          quickSugBox?.classList.add('hidden');
          document.getElementById('quick-mark')?.focus({ preventScroll: true });
        },
        q ? `Suggestions for "${q}"` : `Students in ${cls || 'Class'}`
      );
      if (!q) {
        quickPreviewEl.textContent = '';
        quickPreviewEl.classList.add('hidden');
        return;
      }
      const match = resolveStudentLocally(q, cls);
      if (match) {
        quickPreviewEl.textContent = `✓ Matched: ${match.name} (${match.id}) · ${match.className}`;
        quickPreviewEl.className = 'text-[11px] font-semibold text-emerald-700 dark:text-emerald-300';
      } else {
        quickPreviewEl.textContent = `Tap a suggestion above or type full ID (e.g. OS001)`;
        quickPreviewEl.className = 'text-[11px] font-medium text-amber-700 dark:text-amber-300';
      }
    };
    quickWhoInput.oninput = refreshQuickSuggestions;
    quickWhoInput.onfocus = refreshQuickSuggestions;
    quickWhoInput.onblur = () => {
      setTimeout(() => quickSugBox?.classList.add('hidden'), 180);
    };
  }
  const sendOne=document.querySelector<HTMLButtonElement>('#quick-send');
  if(sendOne&&marksForm)sendOne.onclick=async()=>{
    const who=document.querySelector<HTMLInputElement>('#quick-student')!;
    const score=document.querySelector<HTMLInputElement>('#quick-mark')!;
    const rawWho=who.value.trim(),marks=score.valueAsNumber;
    if(!rawWho||!Number.isFinite(marks)||!score.reportValidity()||!syncMarks()||marks<0||marks>state.ocrMaxMarks){showToast('Check student Login ID (e.g. OS001) or name and valid marks.');return}
    const localMatch = resolveStudentLocally(rawWho, state.ocrClassName);
    const lookupKey = localMatch ? localMatch.id : rawWho;
    sendOne.disabled=true;
    try{
      const context={className:state.ocrClassName,subjectName:state.ocrSubjectName,maxMarks:state.ocrMaxMarks};
      const found=await api('/api/exams/ocr-marks',{method:'POST',body:JSON.stringify({...context,rawText:lookupKey+' - '+marks})});
      const rows=found.data?.rows;
      if(!found.ok||rows?.length!==1||!rows[0].studentId||rows[0].studentId.startsWith('ROW-')){
        showToast(found.data?.error||'No unique student matched. Check Login ID (e.g. OS001) and Class.');
        return;
      }
      const examId=state.ocrExamId||'Mid-Term Exam';
      const result=await api('/api/exams/results/submit',{method:'POST',body:JSON.stringify({...context,examId,examTitle:state.examCycles.find(c=>c.id===examId)?.title||examId,rows})});
      if(result.ok){
        who.value='';score.value='';
        if(quickPreviewEl){quickPreviewEl.textContent='';quickPreviewEl.classList.add('hidden');}
        await reloadWorkspace();
        showToast(`Sent ${rows[0].studentName} (${rows[0].studentId}) · ${marks}/${context.maxMarks} to Principal for approval!`);
      }else showToast(result.data?.error||'Result not sent.');
    }finally{sendOne.disabled=false}
  };
  function syncMarks(){
    if(!marksForm || !marksForm.reportValidity())return false;
    const fd=new FormData(marksForm);
    state.ocrClassName=String(fd.get('className')||'').trim();
    state.ocrExamId=String(fd.get('examId')||'').trim();
    state.ocrSubjectName=String(fd.get('subjectName')||'').trim();
    state.ocrMaxMarks=Number(fd.get('maxMarks'));
    state.ocrMarksRows=state.ocrMarksRows.map(row=>({...row,className:state.ocrClassName,maxMarks:state.ocrMaxMarks,grade:computeExamGrade(row.obtainedMarks,state.ocrMaxMarks)}));
    return Boolean(state.ocrClassName && state.ocrSubjectName && state.ocrMaxMarks>=1);
  }
  marksForm?.addEventListener('change',e=>{if((e.target as HTMLElement).matches('[name=className],[name=maxMarks],[name=subjectName],[name=examId]'))syncMarks()});

  document.getElementById('teacher-ocr-scan-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busyAction === 'ocr-scan') return;
    const fd = new FormData(e.target as HTMLFormElement);
    const examId = String(fd.get('examId') || 'Mid-Term Exam').trim();
    const className = String(fd.get('className') || '').trim();
    const subjectName = String(fd.get('subjectName') || '').trim();
    const maxMarks = Math.max(1, Number(fd.get('maxMarks') || 100));
    const rawText = String(fd.get('rawText') || '').trim();

    state.ocrExamId = examId;
    state.ocrClassName = className;
    state.ocrSubjectName = subjectName;
    state.ocrMaxMarks = maxMarks;

    if (!rawText) {
      showToast('Enter student ID and marks (e.g. OS001 40) or use Voice Marks Entry above.');
      return;
    }

    state.busyAction = 'ocr-scan';
    render();
    const detected = rawText;
    state.ocrTranscript = rawText;
    const res = await api('/api/exams/ocr-marks', {
      method: 'POST',
      body: JSON.stringify({
        rawText: detected,
        className,
        subjectName,
        maxMarks,
      }),
    });
    if (res.ok && Array.isArray(res.data?.rows) && res.data.rows.length > 0) {
      const rows = res.data.rows as ExamMarkRow[];
      const allResolved = rows.every(
        (r) =>
          Boolean(r.studentId) &&
          !r.studentId.startsWith('ROW-') &&
          Boolean(r.studentName?.trim()) &&
          Number.isFinite(r.obtainedMarks) &&
          r.obtainedMarks >= 0 &&
          r.obtainedMarks <= r.maxMarks
      );
      if (allResolved) {
        const cycle = state.examCycles.find((c) => c.id === examId);
        const submitRes = await api('/api/exams/results/submit', {
          method: 'POST',
          body: JSON.stringify({
            examId,
            examTitle: cycle?.title || examId,
            className,
            subjectName,
            maxMarks,
            rows,
          }),
        });
        state.busyAction = null;
        if (submitRes.ok) {
          state.ocrMarksRows = [];
          state.ocrTranscript = '';
          state.ocrResultNote = '';
          await reloadWorkspace();
          showToast(`Sent ${rows.length} student mark(s) to Principal for approval!`);
          render();
          return;
        }
        state.ocrMarksRows = rows;
        state.ocrResultNote = submitRes.data?.error || 'Parsed marks — tap Send Marks List to Principal to retry.';
        showToast(submitRes.data?.error || 'Could not submit marks to Principal.');
      } else {
        state.busyAction = null;
        state.ocrMarksRows = rows;
        state.ocrResultNote =
          'Please confirm the highlighted unclear student row(s) below, then tap Send Marks List to Principal.';
        showToast('Some student IDs need quick confirmation below before sending.');
      }
    } else {
      state.busyAction = null;
      state.ocrResultNote = '';
      showToast(res.data?.error || 'Could not match any student marks. Check ID (e.g. OS001 40).');
    }
    render();
    const scanned = document.querySelector<HTMLTextAreaElement>('#teacher-ocr-scan-form [name=rawText]');
    if (scanned) scanned.value = detected;
    document.querySelector('#marks-word')?.scrollIntoView({ block: 'nearest' });
  });

  document.getElementById('marks-word')?.addEventListener('click',async()=>{
    if(syncMarks())(await import('./portal/ocr')).downloadMarks(state.ocrMarksRows,state.currentUser.schoolName||'MarkIt',state.ocrSubjectName);
  });
  document.querySelectorAll<HTMLSelectElement>('[data-select-student]').forEach(select=>select.onchange=()=>{
    const row=state.ocrMarksRows[Number(select.dataset.selectStudent)],student=state.directory.find(u=>u.id===select.value);
    if(row&&student){row.studentId=student.id;row.studentName=student.name;render()}
  });
  document.querySelectorAll<HTMLInputElement>('[data-ocr-field]').forEach((inp) => {
    inp.oninput = () => {
      const idx = Number(inp.dataset.ocrIdx);
      const field = inp.dataset.ocrField as keyof ExamMarkRow | undefined;
      if (Number.isNaN(idx) || !field || !state.ocrMarksRows[idx]) return;
      const cur = state.ocrMarksRows[idx];
      if (field === 'obtainedMarks') {
        const val = inp.valueAsNumber;
        const grade = computeExamGrade(val, cur.maxMarks);
        state.ocrMarksRows[idx] = { ...cur, obtainedMarks: val, grade };
        const cell = inp.closest('tr')?.querySelector('[data-ocr-grade-cell]');
        if (cell) cell.textContent = inp.validity.valid && Number.isFinite(val) ? grade : '—';
      } else if (field === 'studentId') {
        const matched = resolveStudentLocally(inp.value, cur.className || state.ocrClassName);
        if (matched) {
          state.ocrMarksRows[idx] = { ...cur, studentId: matched.id, studentName: matched.name };
          const nameInput = inp.closest('tr')?.querySelector<HTMLInputElement>('[data-ocr-field="studentName"]');
          if (nameInput) nameInput.value = matched.name;
        } else {
          state.ocrMarksRows[idx] = { ...cur, studentId: inp.value };
        }
      } else if (field === 'studentName') {
        state.ocrMarksRows[idx] = { ...cur, studentName: inp.value };
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-remove-ocr-row]').forEach((btn) => {
    btn.onclick = () => {
      const idx = Number(btn.getAttribute('data-remove-ocr-row'));
      if (Number.isNaN(idx)) return;
      state.ocrMarksRows = state.ocrMarksRows.filter((_, i) => i !== idx);
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="add-ocr-row"]').forEach((btn) => {
    btn.onclick = () => {
      if(!syncMarks())return;
      const maxM = state.ocrMaxMarks || 100;
      state.ocrMarksRows = [
        ...state.ocrMarksRows,
        {
          studentId: '',
          studentName: '',
          className: state.ocrClassName || 'Class 1',
          obtainedMarks: 0,
          maxMarks: maxM,
          grade: 'F',
        },
      ];
      render();
    };
  });

  document.querySelectorAll<HTMLElement>('[data-action="submit-ocr-results"]').forEach((btn) => {
    btn.onclick = async () => {
      if (state.busyAction === 'submit-ocr-results' || state.ocrMarksRows.length === 0) return;
      if(!syncMarks())return;
      const resolvedRows = state.ocrMarksRows.map((row) => {
        if (!row.studentId || row.studentId.startsWith('ROW-') || !row.studentName.trim()) {
          const m = resolveStudentLocally(row.studentId || row.studentName, row.className || state.ocrClassName);
          if (m) return { ...row, studentId: m.id, studentName: m.name };
        }
        return row;
      });
      state.ocrMarksRows = resolvedRows;
      if(resolvedRows.some(row=>!Number.isFinite(row.obtainedMarks)||row.obtainedMarks<0||row.obtainedMarks>state.ocrMaxMarks||!row.studentId.trim()||row.studentId.startsWith('ROW-')||!row.studentName.trim())){
        showToast('Check student Login IDs (e.g. OS001), names and marks before submitting.');return;
      }
      const cycle = state.examCycles.find((c) => c.id === state.ocrExamId);
      state.busyAction = 'submit-ocr-results';
      render();
      const res = await api('/api/exams/results/submit', {
        method: 'POST',
        body: JSON.stringify({
          examId: state.ocrExamId || 'Mid-Term Exam',
          examTitle: cycle?.title || state.ocrExamId || 'Term Exam',
          className: state.ocrClassName || 'Class 1',
          subjectName: state.ocrSubjectName || 'Mathematics',
          maxMarks: state.ocrMaxMarks || 100,
          rows: state.ocrMarksRows,
        }),
      });
      state.busyAction = null;
      if (res.ok) {
        state.ocrMarksRows = [];state.ocrTranscript='';
        state.ocrResultNote = '';
        await reloadWorkspace();
        showToast('Computerized marks list sent to Admin for final approval!');
      } else {
        render();
        showToast(res.data?.error || 'Could not submit marks list.');
      }
    };
  });
}

let voiceMarksRec: any = null;
let voiceMarksListening = false;

function upsertOcrRowForStudent(student: { id: string; name: string; className?: string }, marks: number, className: string, maxMarks: number) {
  const safeMax = Math.max(1, maxMarks || 100);
  const existingIdx = state.ocrMarksRows.findIndex(
    (r) => r.studentId.toLowerCase() === student.id.toLowerCase()
  );
  const row = {
    studentId: student.id,
    studentName: student.name,
    className: className || student.className || '',
    obtainedMarks: marks,
    maxMarks: safeMax,
    grade: computeExamGrade(marks, safeMax),
    matched: true,
    confidence: 1,
  };
  if (existingIdx >= 0) {
    state.ocrMarksRows[existingIdx] = { ...state.ocrMarksRows[existingIdx], ...row };
  } else {
    state.ocrMarksRows.push(row);
  }
}

function bindVoiceMarksPanel() {
  const btn = document.getElementById('voice-marks-btn') as HTMLButtonElement | null;
  const input = document.getElementById('voice-marks-input') as HTMLInputElement | null;
  const matchBtn = document.getElementById('voice-marks-match-btn') as HTMLButtonElement | null;
  const langSel = document.getElementById('voice-marks-lang') as HTMLSelectElement | null;
  const resultsEl = document.getElementById('voice-marks-results');
  if (!btn || !input || !matchBtn || !resultsEl) return;

  const getContext = () => {
    const marksForm = document.getElementById('teacher-ocr-scan-form') as HTMLFormElement | null;
    const className =
      marksForm?.querySelector<HTMLInputElement>('[name=className]')?.value?.trim() ||
      state.ocrClassName ||
      '';
    const maxMarks = Math.max(
      1,
      Number(marksForm?.querySelector<HTMLInputElement>('[name=maxMarks]')?.value || state.ocrMaxMarks || 100)
    );
    state.ocrClassName = className;
    state.ocrMaxMarks = maxMarks;
    return { className, maxMarks };
  };

  const runMatch = (rawText: string) => {
    const { className, maxMarks } = getContext();
    const entries = parseVoiceMarksSpeech(rawText, state.directory, className, maxMarks);
    if (!entries.length) {
      resultsEl.innerHTML = '';
      return;
    }
    let addedCount = 0;
    resultsEl.innerHTML = '';
    for (const entry of entries) {
      const card = document.createElement('div');
      if (entry.bestMatch && entry.marks !== null && !entry.error) {
        upsertOcrRowForStudent(entry.bestMatch, entry.marks, className, maxMarks);
        addedCount++;
        card.className =
          'p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2';
        card.textContent = `✓ Added: ${entry.bestMatch.name} (${entry.bestMatch.id}) · ${entry.marks}/${maxMarks}`;
      } else {
        card.className =
          'p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-100 space-y-1.5';
        const msg = document.createElement('p');
        msg.className = 'font-semibold';
        msg.textContent = entry.error
          ? `⚠ "${entry.raw}" — ${entry.error}`
          : `Did you mean one of these for "${entry.query}" (${entry.marks}/${maxMarks})?`;
        card.appendChild(msg);
        if (entry.candidates.length > 0 && entry.marks !== null && entry.marks >= 0 && entry.marks <= maxMarks) {
          const btnRow = document.createElement('div');
          btnRow.className = 'flex flex-wrap gap-1.5';
          for (const cand of entry.candidates) {
            const pick = document.createElement('button');
            pick.type = 'button';
            pick.className =
              'px-2.5 py-1 rounded-lg bg-[#081A42] text-[#FFBA05] font-bold text-[11px] cursor-pointer';
            pick.textContent = `${cand.student.name} (${cand.student.id}) · ${cand.reason}`;
            pick.onclick = () => {
              upsertOcrRowForStudent(cand.student, entry.marks!, className, maxMarks);
              showToast(`Added ${cand.student.name} (${cand.student.id}) · ${entry.marks}/${maxMarks}`);
              render();
            };
            btnRow.appendChild(pick);
          }
          card.appendChild(btnRow);
        }
      }
      resultsEl.appendChild(card);
    }
    if (addedCount > 0) {
      showToast(`Matched & added ${addedCount} student mark(s) from voice!`);
      render();
      const restoredResults = document.getElementById('voice-marks-results');
      if (restoredResults) restoredResults.replaceChildren(...Array.from(resultsEl.childNodes));
    }
  };

  matchBtn.onclick = () => runMatch(input.value.trim());
  input.onkeydown = (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      runMatch(input.value.trim());
    }
  };

  btn.onclick = async () => {
    if (voiceMarksListening && voiceMarksRec) {
      try { voiceMarksRec.stop(); } catch { /* ignore */ }
      return;
    }
    const lang = langSel?.value === 'ur-PK' ? 'ur-PK' : 'en-US';
    if (startAndroidVoice(lang, (text) => {
      voiceMarksListening = false;
      btn.textContent = '🎙️ Speak Marks';
      if (text) {
        input.value = text;
        runMatch(text);
      }
    })) {
      voiceMarksListening = true;
      btn.textContent = '⏹ Stop Mic';
      return;
    }
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('Voice mic unavailable in this browser — type e.g. "Hamza Ali 30" and press Find.');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = lang;
      rec.continuous = false;
      rec.interimResults = true;
      let latest = '';
      rec.onresult = (ev: any) => {
        let txt = '';
        for (let i = 0; i < ev.results.length; i++) {
          txt += (txt ? ' ' : '') + (ev.results[i][0]?.transcript || '');
        }
        latest = txt.trim();
        input.value = latest;
      };
      rec.onerror = () => {
        voiceMarksListening = false;
        voiceMarksRec = null;
        btn.textContent = '🎙️ Speak Marks';
        btn.classList.remove('animate-pulse', 'bg-red-600');
        showToast('Microphone stopped or permission denied. Allow Microphone in site settings.');
      };
      rec.onend = () => {
        voiceMarksListening = false;
        voiceMarksRec = null;
        btn.textContent = '🎙️ Speak Marks';
        btn.classList.remove('animate-pulse', 'bg-red-600');
        if (latest) runMatch(latest);
      };
      voiceMarksRec = rec;
      voiceMarksListening = true;
      btn.textContent = '⏹ Listening…';
      btn.classList.add('animate-pulse', 'bg-red-600');
      rec.start();
    } catch {
      voiceMarksListening = false;
      btn.textContent = '🎙️ Speak Marks';
      showToast('Could not start microphone.');
    }
  };
}

let permissionsBannerShown = false;
async function checkAndPromptAppPermissions() {
  if (permissionsBannerShown || !state.isAuthenticated || state.isDemoMode) return;
  if ((window as any).markitDesktop || typeof (window as any).voiceResult === 'function') return;
  const notifPerm = getNotificationPermissionState();
  const micPerm = await getMicrophonePermissionState();
  const camPerm = await getCameraPermissionState();

  const needsNotif = notifPerm !== 'granted' && notifPerm !== 'unsupported';
  const needsMic = micPerm !== 'granted' && micPerm !== 'unsupported';
  if (!needsNotif && !needsMic) return;

  // Attempt automatic Notification prompt if allowed by browser context
  if (notifPerm === 'default') {
    const res = await requestPushPermission();
    if (res === 'granted' && state.isAuthenticated) {
      await bindActiveDeviceUser(state.currentUser.id, state.currentUser.role);
    }
  }
  const latestNotif = getNotificationPermissionState();
  const latestMic = await getMicrophonePermissionState();
  if ((latestNotif === 'granted' || latestNotif === 'unsupported') && (latestMic === 'granted' || latestMic === 'unsupported')) {
    return;
  }

  permissionsBannerShown = true;
  document.getElementById('markit-permissions-gate')?.remove();
  const wrap = document.createElement('div');
  wrap.id = 'markit-permissions-gate';
  wrap.className =
    'fixed bottom-4 inset-x-4 sm:left-auto sm:right-4 sm:w-[400px] z-[90] rounded-2xl bg-[#081A42] text-white border border-[#FFBA05]/50 shadow-2xl p-4 space-y-3';
  const missing: string[] = [];
  if (latestNotif !== 'granted' && latestNotif !== 'unsupported') missing.push('Notifications (Class-start alerts)');
  if (latestMic !== 'granted' && latestMic !== 'unsupported') missing.push('Microphone (Voice Marks & Course Upload)');
  if (camPerm !== 'granted' && camPerm !== 'unsupported') missing.push('Camera / Photos (Paper checking)');

  const blocked = latestNotif === 'denied' || latestMic === 'denied';
  wrap.innerHTML = `
    <div class="flex items-start justify-between gap-2">
      <div>
        <p class="text-sm font-extrabold text-[#FFBA05]">Required App Permissions</p>
        <p class="text-[11px] text-slate-200 mt-0.5">${
          blocked
            ? 'Some permissions are blocked by your browser. Open Site Settings (lock icon in address bar) and set them to Allow, then reload.'
            : 'Please allow these permissions so class-start alerts, voice marks, and photo uploads work automatically:'
        }</p>
      </div>
      <button type="button" id="perm-gate-close" class="text-slate-300 hover:text-white text-xs font-bold cursor-pointer px-1">✕</button>
    </div>
    <ul class="text-[11px] text-slate-100 space-y-1 list-disc pl-4">
      ${missing.map((m) => `<li>${m}</li>`).join('')}
    </ul>
    <div class="flex flex-wrap gap-2">
      <button type="button" id="perm-gate-allow" class="flex-1 h-9 px-3 rounded-xl bg-[#FFBA05] hover:bg-amber-400 text-[#081A42] text-xs font-extrabold cursor-pointer">Allow All Permissions</button>
    </div>
  `;
  document.body.appendChild(wrap);
  wrap.querySelector<HTMLButtonElement>('#perm-gate-close')!.onclick = () => wrap.remove();
  wrap.querySelector<HTMLButtonElement>('#perm-gate-allow')!.onclick = async () => {
    const np = await requestPushPermission();
    if (np === 'granted' && state.isAuthenticated) {
      await bindActiveDeviceUser(state.currentUser.id, state.currentUser.role);
    }
    if ((await getMicrophonePermissionState()) !== 'granted') {
      await requestMicrophonePermission();
    }
    if ((await getCameraPermissionState()) !== 'granted') {
      await requestCameraPermission();
    }
    const finalNotif = getNotificationPermissionState();
    const finalMic = await getMicrophonePermissionState();
    if (finalNotif === 'granted' && finalMic === 'granted') {
      showToast('All permissions enabled! Class alerts & voice mic are ready.');
      wrap.remove();
    } else if (finalNotif === 'denied' || finalMic === 'denied') {
      showToast('Blocked in browser settings — tap the address-bar lock icon and select Allow.');
    } else {
      wrap.remove();
    }
  };
}

// Automatically check & request Notifications + Microphone on authenticated entry
document.addEventListener('click', (e) => {
  if (!e.isTrusted || !state.isAuthenticated || state.isDemoMode || !authToken || !state.isOnline) return;
  void checkAndPromptAppPermissions();
}, { capture: true });
async function bootstrap() {

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 's') {
      if (!state.isAuthenticated) {
        e.preventDefault();
        state.loginUserId = 'Hassan@9';
        const idInput = document.querySelector<HTMLInputElement>('[data-action="login-user-id"]');
        if (idInput) idInput.value = 'Hassan@9';
        const pwdInput = document.querySelector<HTMLInputElement>('[data-action="login-password"]');
        pwdInput?.focus({ preventScroll: true });
      }
    }
  });

  window.addEventListener('online', () => {
    state.isOnline = true;
    render();
    connectWs();
    void flushOfflineQueue();
    void pollDeviceNotifications();
  });

  window.addEventListener('offline', () => {
    state.isOnline = false;
    render();
  });

  window.addEventListener('popstate', () => {
    if (!state.isAuthenticated) {
      state.routePath = window.location.pathname.toLowerCase();
      render();
      return;
    }
    if (closeTopOverlay()) {
      ensureHistorySentinel();
      render();
      return;
    }
    if (!isOnHomeScreen()) {
      navigateToHomeScreen();
      ensureHistorySentinel();
      render();
      return;
    }
    const now = Date.now();
    if (now - lastBackPressAt < 2200) {
      lastBackPressAt = 0;
      historySentinelActive = false;
      window.history.back();
      return;
    }
    lastBackPressAt = now;
    ensureHistorySentinel();
    showToast('Press back again to exit');
  });

  // Real-time Teacher Class-Start Notifications (checks every 30s)
  const checkTeacherClassStartAlerts = () => {
    if (!state.isAuthenticated || state.currentUser.role !== 'teacher') return;
    const slots = state.timetableSlots || [];
    if (!slots.length) return;
    const now = new Date();
    const todayKey = getTodayDateKey();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const teacherIdLower = state.currentUser.id.toLowerCase();

    for (const slot of slots) {
      if (slot.isBreak) continue;
      const slotTeacherId = (slot.teacherId || '').toLowerCase();
      if (slotTeacherId && slotTeacherId !== teacherIdLower) continue;
      if (!slotTeacherId && slot.teacherName?.toLowerCase() !== state.currentUser.name.toLowerCase()) continue;
      const timeParts = String(slot.startTime || '').trim().match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/i);
      if (!timeParts) continue;
      let hh = parseInt(timeParts[1], 10);
      const mm = parseInt(timeParts[2], 10);
      const mer = (timeParts[3] || '').toLowerCase();
      if (mer === 'pm' && hh < 12) hh += 12;
      if (mer === 'am' && hh === 12) hh = 0;
      const slotMins = hh * 60 + mm;
      const diff = slotMins - nowMins;
      if (diff >= -1 && diff <= 5) {
        const alertKey = `markit_class_alert_${todayKey}_${slot.id || slot.subjectName}_${slotMins}`;
        try {
          if (localStorage.getItem(alertKey)) continue;
          localStorage.setItem(alertKey, '1');
        } catch {
          // ignore
        }
        const title = `Class Reminder: ${slot.subjectName || 'Period'} (${slot.className || slot.sectionCode || 'Class'})`;
        const body = diff <= 0
          ? `Your class is starting NOW (${slot.startTime})${slot.room ? ` · Room ${slot.room}` : ''}.`
          : `Starts in ${diff} min (${slot.startTime})${slot.room ? ` · Room ${slot.room}` : ''}.`;
        showToast(`${title} — ${body}`);
        const classAlertLogo = resolveAndroidNotificationLogo(
          state.currentUser.schoolId,
          state.schoolLogo || state.currentUser.schoolLogo,
          getConfiguredApiBaseUrl()
        );
        void triggerDeviceNotification(title, body, alertKey, classAlertLogo);
      }
    }
  };
  window.setInterval(checkTeacherClassStartAlerts, 30000);
  window.setTimeout(checkTeacherClassStartAlerts, 4000);

  void registerNotificationServiceWorker();
  const routeDeepLinkNotification = (title: string, body: string) => {
    if (!state.isAuthenticated) return;
    const tab = resolveNotificationTargetTab({ title, message: body }, state.currentUser.role);
    state.notifPanelOpen = false;
    if (state.currentUser.role === 'admin') {
      state.adminTab = tab as AdminTab;
      if (tab === 'exams') state.adminExamSubTab = 'results';
    } else if (state.currentUser.role === 'teacher') {
      state.teacherTab = tab as TeacherTab;
    } else if (state.currentUser.role === 'student') {
      state.studentTab = tab as StudentTab;
    }
    render();
  };
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (ev) => {
      const d = ev.data as { type?: string; title?: string; body?: string } | null;
      if (d?.type === 'MARKIT_OPEN_NOTIF') {
        routeDeepLinkNotification(String(d.title || ''), String(d.body || ''));
      }
    });
  }
  void testFirestoreConnection();
  // Restore cached workspace synchronously when a saved token exists to avoid any login flash
  if (authToken) {
    state.showSplash = false;
    const cached = loadCachedWorkspaceForRememberedUser();
    if (cached?.user?.id) {
      applyWorkspace(cached);
      state.sessionRestoring = false;
    } else {
      state.sessionRestoring = true;
    }
  }

  subscribeAudioGuide(() => {
    render();
  });

  render();

  const statusPromise = api('/api/auth/status');
  void fetchPublicAdsterraConfig();
  const workspacePromise = authToken && state.isOnline ? reloadWorkspace() : Promise.resolve();

  const [statusRes] = await Promise.all([statusPromise, workspacePromise]);
  if (statusRes.ok) {
    state.adminSetupRequired = Boolean(statusRes.data?.adminSetupRequired);
    if (statusRes.data?.publicPricing) {
      state.publicPricing = statusRes.data.publicPricing;
      if (statusRes.data.publicPricing.activeModuleLaunch !== undefined) {
        state.activeModuleLaunch = statusRes.data.publicPricing.activeModuleLaunch || null;
      }
    }
  } else if (statusRes.networkError) {
    state.isOnline = false;
  }

  if (authToken) {
    state.showSplash = false;
    state.sessionRestoring = false;
    if (state.isAuthenticated) {
      const uid = state.currentUser.id;
      const role = state.currentUser.role;
      if (state.currentUser.role === 'admin' && !state.yearAnalytics) {
        void fetchYearAnalytics();
      }
      if (state.currentUser.role === 'superadmin') {
        void reloadSuperAdminOverview();
      }
      connectWs();
      void flushOfflineQueue();
      void bindActiveDeviceUser(uid, role).then(() => pollDeviceNotifications());
      const params = new URLSearchParams(location.search);
      const nt = params.get('notifTitle');
      const nb = params.get('notifBody');
      if (nt || nb) {
        routeDeepLinkNotification(nt || '', nb || '');
        params.delete('notifTitle');
        params.delete('notifBody');
        const nextUrl = params.toString() ? `${location.pathname}?${params}` : location.pathname;
        history.replaceState(null, '', nextUrl);
      }
    } else if (!state.isOnline) {
      const cached = loadCachedWorkspaceForRememberedUser();
      if (cached) {
        applyWorkspace(cached);
      }
    }
  } else {
    const lastUserId =
      localStorage.getItem(STORAGE_ACTIVE_USER_KEY) || state.rememberedLogin?.userId || '';
    if (lastUserId) {
      const effectiveBase = resolveEffectiveApiBase(getConfiguredApiBaseUrl());
      const rememberedLogo = resolveSchoolLogoIconUrl(
        state.rememberedLogin?.schoolId,
        state.rememberedLogin?.schoolLogo,
        effectiveBase
      );
      const rememberedAndroidLogo = resolveAndroidNotificationLogo(
        state.rememberedLogin?.schoolId,
        state.rememberedLogin?.schoolLogo,
        effectiveBase
      );
      void syncDeviceUserToServiceWorker(
        state.deviceId,
        lastUserId,
        effectiveBase,
        rememberedLogo,
        rememberedAndroidLogo
      );
      const desktopBridge = (window as unknown as {
        markitDesktop?: {
          registerDeviceNotifications?: (payload: {
            deviceId: string;
            userId: string;
            apiBaseUrl: string;
            schoolLogoUrl?: string;
          }) => Promise<void>;
        };
      }).markitDesktop;
      void desktopBridge?.registerDeviceNotifications?.({
        deviceId: state.deviceId,
        userId: lastUserId,
        apiBaseUrl: getConfiguredApiBaseUrl(),
        schoolLogoUrl: rememberedLogo,
      });
      if (state.isOnline) {
        void pollDeviceNotifications();
      }
    }
  }

  devicePollTimer = window.setInterval(() => {
    if (
      !state.isDemoMode &&
      state.isOnline &&
      (state.isAuthenticated ||
        Boolean(localStorage.getItem(STORAGE_ACTIVE_USER_KEY) || state.rememberedLogin?.userId))
    ) {
      void pollDeviceNotifications();
    }
  }, 20000);
  void devicePollTimer;

  render();
}

let pendingSuggestedAction: { label: string; run: () => void } | null = null;

function findClassMention(q: string) {
  const aliases: Array<{ pat: RegExp; key: string }> = [
    { pat: /(play\s*group|\bpg\b|پلے\s*گروپ)/i, key: 'pg' },
    { pat: /(nursery|nursry|نرسری)/i, key: 'nursery' },
    { pat: /(prep|kg|k\.g|پریپ|کے\s*جی)/i, key: 'prep' },
    { pat: /(\bclass\s*1\b|\bgrade\s*1\b|\b1st\b|\bone\b|پہلی|جماعت\s*1|کلاس\s*1)/i, key: '1' },
    { pat: /(\bclass\s*2\b|\bgrade\s*2\b|\b2nd\b|\btwo\b|دوسری|جماعت\s*2|کلاس\s*2)/i, key: '2' },
    { pat: /(\bclass\s*3\b|\bgrade\s*3\b|\b3rd\b|\bthree\b|تیسری|جماعت\s*3|کلاس\s*3)/i, key: '3' },
    { pat: /(\bclass\s*4\b|\bgrade\s*4\b|\b4th\b|\bfour\b|چوتھی|جماعت\s*4|کلاس\s*4)/i, key: '4' },
    { pat: /(\bclass\s*5\b|\bgrade\s*5\b|\b5th\b|\bfive\b|پانچویں|جماعت\s*5|کلاس\s*5)/i, key: '5' },
    { pat: /(\bclass\s*6\b|\bgrade\s*6\b|\b6th\b|\bsix\b|چھٹی|جماعت\s*6|کلاس\s*6)/i, key: '6' },
    { pat: /(\bclass\s*7\b|\bgrade\s*7\b|\b7th\b|\bseven\b|ساتویں|جماعت\s*7|کلاس\s*7)/i, key: '7' },
    { pat: /(\bclass\s*8\b|\bgrade\s*8\b|\b8th\b|\beight\b|آٹھویں|جماعت\s*8|کلاس\s*8)/i, key: '8' },
    { pat: /(\bclass\s*9\b|\bgrade\s*9\b|\b9th\b|\bnine\b|نویں|جماعت\s*9|کلاس\s*9)/i, key: '9' },
    { pat: /(\bclass\s*10\b|\bgrade\s*10\b|\b10th\b|\bten\b|matric|دسویں|میٹرک|جماعت\s*10|کلاس\s*10)/i, key: '10' },
  ];
  const matched = aliases.find((a) => a.pat.test(q));
  if (!matched) {
    return state.classes.find((c) => {
      const hay = `${c.code} ${c.gradeLabel} ${c.sectionLabel}`.toLowerCase();
      return q.includes(c.code.toLowerCase()) || (c.gradeLabel && q.includes(c.gradeLabel.toLowerCase()));
    }) || null;
  }
  const key = matched.key;
  return (
    state.classes.find((c) => {
      const hay = `${c.code} ${c.gradeCode || ''} ${c.gradeLabel} ${c.sectionLabel}`.toLowerCase();
      if (key === 'pg') return /\bpg\b|play\s*group/.test(hay);
      if (key === 'nursery') return /nursery|nur/.test(hay);
      if (key === 'prep') return /prep|\bkg\b/.test(hay);
      return new RegExp(`(^|[^0-9])${key}([^0-9]|$)`).test(`${c.gradeCode || ''} ${c.gradeLabel} ${c.code}`.toLowerCase());
    }) || null
  );
}

function findRelatedSuggestion(q: string, isUrdu: boolean, makeNav: (a: AdminTab, t: TeacherTab, s: StudentTab) => () => void) {
  if (/(salary|payroll|expense|budget|income|profit|تنخواہ|بجٹ|خرچہ|اکاؤنٹ)/i.test(q)) {
    return {
      label: isUrdu ? 'فیس اور چالان سیکشن' : 'Fees & Slips',
      action: makeNav('fees', 'today', 'fees'),
    };
  }
  if (/(grade|gpa|report\s*card|certificate|transcript|رپورٹ\s*کارڈ|سرٹیفکیٹ|گریڈ)/i.test(q)) {
    return {
      label: isUrdu ? 'امتحانات اور رزلٹ' : 'Exams & Results',
      action: makeNav('exams', 'exams', 'exams'),
    };
  }
  if (/(bus|transport|van|route|hostel|library|بس|ٹرانسپورٹ|لائبریری)/i.test(q)) {
    return {
      label: isUrdu ? 'سٹاف اور کوآرڈینیشن ہب' : 'Staff & Coordination Hub',
      action: makeNav('coordination', 'today', 'today'),
    };
  }
  if (/(parent|guardian|phone|contact|number|والدین|رابطہ|نمبر)/i.test(q)) {
    return {
      label: isUrdu ? 'یوزرز اور ڈائریکٹری' : 'Users & Directory',
      action: makeNav('directory', 'profile', 'profile'),
    };
  }
  if (/(holiday|vacation|event|notice|circular|چھٹیاں|اعلان|نوٹس)/i.test(q)) {
    return {
      label: isUrdu ? 'لیوز اور اسکول سیٹنگز' : 'Leaves & Announcements',
      action: makeNav('announcements', 'alerts', 'today'),
    };
  }
  if (/(graph|chart|stat|summary|progress|گراف|رپورٹ|تجزیہ)/i.test(q)) {
    return {
      label: isUrdu ? 'ڈیش بورڈ / اٹینڈنس انالیٹکس' : 'Dashboard Overview',
      action: makeNav('overview', 'today', 'today'),
    };
  }
  return null;
}

function interpretAppQuery(raw: string): {
  reply: string;
  action?: () => void;
  fallbackToHxAI?: boolean;
  label?: string;
  isSuggestion?: boolean;
} {
  const text = raw.trim();
  const q = text.toLowerCase();
  const isUrdu = /[\u0600-\u06FF]/.test(text) || /(salam|kaise|kya|dikhao|kholo|dekhni|mujhe|yaar|hazri|chutti|kitne|batao|haan|ji)/i.test(text);
  const role = state.currentUser.role;
  const isStaff = role === 'admin' || role === 'coordinator' || role === 'finance' || role === 'vice_principal';

  const makeNav = (adminTab: AdminTab, teacherTab: TeacherTab, studentTab: StudentTab, extra?: () => void) => () => {
    if (isStaff) state.adminTab = adminTab;
    else if (role === 'teacher') state.teacherTab = teacherTab;
    else if (role === 'student') state.studentTab = studentTab;
    extra?.();
    render();
  };

  // Confirm previous related suggestion ("yes", "haan", "ji", "open it", "دکھا دو", "کھول دو")
  if (pendingSuggestedAction && /^(yes|yeah|yep|ok|okay|sure|haan|han|ji|g|open|show|ہاں|جی|کھول\s*دو|دکھا\s*دو|ٹھیک\s*ہے)\b/i.test(q)) {
    const chosen = pendingSuggestedAction;
    pendingSuggestedAction = null;
    return {
      reply: isUrdu ? `جی بالکل! ${chosen.label} کھول رہا ہوں۔` : `Great! Opening ${chosen.label} for you.`,
      label: chosen.label,
      action: chosen.run,
    };
  }

  // Clear pending suggestion if user moves on to a new topic
  if (!/^(no|nahi|نہیں)/i.test(q)) pendingSuggestedAction = null;

  if (/^(no|nahi|cancel|نہیں)\b/i.test(q)) {
    pendingSuggestedAction = null;
    return {
      reply: isUrdu ? 'کوئی بات نہیں! آپ کچھ اور پوچھ سکتے ہیں۔' : 'No problem! Let me know what else you need.',
    };
  }

  // 1. Friendly Greetings
  if (/^(\s*(hi+|hello+|hey+|salam|salaam|assalam[- ]?o?[- ]?alaikum|aoa|ہیلو|ہائے|سلام|السلام\s*علیکم)\b|.*(kaise\s*ho|kya\s*haal|how\s*are\s*you|کیسے\s*ہو|کیا\s*حال))/i.test(q) && q.length < 48) {
    return {
      reply: isUrdu
        ? `وعلیکم السلام ${state.currentUser.name || ''}! میں ٹھیک ہوں، آپ کیسے ہیں؟ آپ مجھ سے ایپ میں کوئی بھی چیز تلاش کروا سکتے ہیں — جیسے "نرسری کی اٹینڈنس"، "غیر حاضر طلباء"، یا "فیس چالان"۔`
        : `Hello ${state.currentUser.name || ''}! I'm doing well and ready to help. You can ask me to find anything in the app — like "Nursery attendance", "Absent students", "Pending fees", or "Exams".`,
    };
  }

  // 2. Class-specific Attendance
  const matchedClass = findClassMention(q);
  if (matchedClass && /(attendance|hazri|حاضری|اٹینڈنس|absent|present|غیر\s*حاضر|دیکھنی|دکھاؤ|open|show|check)/i.test(q)) {
    const p = matchedClass.students.filter((s) => s.status === 'P').length;
    const a = matchedClass.students.filter((s) => s.status === 'A').length;
    const l = matchedClass.students.filter((s) => s.status === 'L').length;
    const name = `${matchedClass.gradeLabel || matchedClass.code} ${matchedClass.sectionLabel || ''}`.trim();
    return {
      reply: isUrdu
        ? `${name} کی حاضری مل گئی ہے: ${p} حاضر، ${a} غیر حاضر، اور ${l} چھٹی پر ہیں۔`
        : `Found ${name} attendance: ${p} Present, ${a} Absent, and ${l} on Leave.`,
      label: `Open ${name}`,
      action: makeNav('registry', 'today', 'today', () => {
        state.activeClassId = matchedClass.id;
      }),
    };
  }

  // 3. Notifications / Alerts
  if (/(notif|alert|نوٹیفکیشن|الرٹ|پیغام)/i.test(q)) {
    const unread = (state.notifications || []).filter((n) => !n.read).length;
    return {
      reply: isUrdu ? `آپ کے ${unread} ان پڑھے نوٹیفکیشنز ہیں۔` : `You have ${unread} unread notifications.`,
      label: 'Open Notifications',
      action: () => {
        state.notifPanelOpen = true;
        render();
      },
    };
  }

  // 4. Absent Students summary
  if (/(absent|ghair\s*hazir|غیر\s*حاضر|ایبسنٹ)/i.test(q)) {
    let absent = 0;
    let present = 0;
    for (const c of state.classes || []) {
      for (const s of c.students || []) {
        if (s.status === 'A') absent++;
        if (s.status === 'P') present++;
      }
    }
    return {
      reply: isUrdu
        ? `آج کل ${absent} طلباء غیر حاضر اور ${present} حاضر ہیں۔`
        : `Today there are ${absent} absent and ${present} present students.`,
      label: 'Open Attendance',
      action: makeNav('registry', 'today', 'today'),
    };
  }

  // 5. General Attendance
  if (/(attendance|hazri|حاضری|اٹینڈنس|roll\s*call)/i.test(q)) {
    return {
      reply: isUrdu ? 'جی بالکل، ڈیلی اٹینڈنس ماڈیول دستیاب ہے۔' : 'Daily Attendance module is ready to open.',
      label: 'Open Attendance',
      action: makeNav('registry', 'today', 'today'),
    };
  }

  // 6. Fees & Challans
  if (/(fee|challan|voucher|فیس|چالان|وؤچر|payment|پیمنٹ)/i.test(q)) {
    const pendingCount = (state.feeChallans || []).filter((c) => c.status !== 'Paid').length;
    return {
      reply: isUrdu ? `اس وقت ${pendingCount} فیس چالان پینڈنگ ہیں۔` : `There are currently ${pendingCount} unpaid fee slips.`,
      label: 'Open Fees & Slips',
      action: makeNav('fees', 'today', 'fees'),
    };
  }

  // 7. Exams & Results
  if (/(exam|result|marks|paper|امتحان|نتیجہ|رزلٹ|پیپر)/i.test(q)) {
    return {
      reply: isUrdu ? 'امتحانات اور رزلٹ ماڈیول دستیاب ہے۔' : 'Exams & Results module is ready.',
      label: 'Open Exams',
      action: makeNav('exams', 'exams', 'exams'),
    };
  }

  // 8. Timetable & Teachers
  if (/(timetable|schedule|period|teacher|ٹائم\s*ٹیبل|کلاس|ٹیچر|اساتذہ)/i.test(q)) {
    return {
      reply: isUrdu ? 'ٹائم ٹیبل اور اساتذہ کا سیکشن دستیاب ہے۔' : 'Timetable & Faculty Schedule is ready.',
      label: 'Open Timetable',
      action: makeNav('incharges', 'subjects', 'classes'),
    };
  }

  // 9. Leaves
  if (/(leave|chutti|چھٹی|لیو)/i.test(q)) {
    return {
      reply: isUrdu ? 'چھٹیوں کی درخواستیں دستیاب ہیں۔' : 'Leave Requests section is ready.',
      label: 'Open Leaves',
      action: makeNav('reports', 'leaves', 'leave'),
    };
  }

  // 10. Staff / Coordination / VP Tasks
  if (/(staff|coordinator|vice\s*principal|task|سٹاف|ٹاسک|وائس\s*پرنسپل|کوآرڈینیٹر)/i.test(q)) {
    return {
      reply: isUrdu ? 'سٹاف اور کوآرڈینیشن ہب (VP ٹاسکس سمیت) دستیاب ہے۔' : 'Staff & Coordination Hub (including VP tasks) is ready.',
      label: 'Open Coordination Hub',
      action: makeNav('coordination', 'today', 'today'),
    };
  }

  // 11. Courses & Homework
  if (/(course|homework|diary|ہوم\s*ورک|ڈائری|کورس|سلیبس)/i.test(q)) {
    return {
      reply: isUrdu ? 'کورسز اور ڈائری سیکشن دستیاب ہے۔' : 'Courses & Diary section is ready.',
      label: 'Open Courses',
      action: makeNav('courses', 'courses', 'courses'),
    };
  }

  // 12. Users / Passwords / Directory
  if (/(user|password|login|directory|یوزر|پاسورڈ|آئی\s*ڈی)/i.test(q)) {
    return {
      reply: isUrdu ? 'یوزرز اور پاسورڈ ڈائریکٹری دستیاب ہے۔' : 'Users & Passwords Directory is ready.',
      label: 'Open Users',
      action: makeNav('directory', 'profile', 'profile'),
    };
  }

  // 13. Not found directly -> offer closest related feature!
  const related = findRelatedSuggestion(q, isUrdu, makeNav);
  if (related) {
    pendingSuggestedAction = { label: related.label, run: related.action };
    return {
      reply: isUrdu
        ? `معذرت، میں "${text}" براہِ راست نہیں دکھا سکتا، لیکن اس سے متعلقہ چیز **${related.label}** ہے۔ اگر آپ کہیں تو میں کھول دوں؟`
        : `Sorry, I can't show "${text}" directly, but the closest related feature in the app is **${related.label}**. Would you like me to open it for you?`,
      label: `Yes, Open ${related.label}`,
      action: related.action,
      isSuggestion: true,
    };
  }

  // 14. General polite not-found / send to Full HxAI Assistant
  return {
    reply: isUrdu
      ? `مجھے ایپ میں "${text}" کا براہِ راست رزلٹ نہیں ملا۔ اگر آپ چاہیں تو میں یہ سوال مکمل HxAI اسسٹنٹ کو بھیج دوں تاکہ وہ تفصیلی جواب دے سکے؟`
      : `I couldn't find a direct app screen for "${text}". Would you like me to ask the full HxAI Assistant for a detailed answer?`,
    label: 'Ask Full HxAI',
    fallbackToHxAI: true,
    action: () => {
      if (isStaff) state.adminTab = 'hxai';
      else if (role === 'teacher') state.teacherTab = 'hxai';
      else if (role === 'student') state.studentTab = 'hxai';
      state.hxaiCustomText = text;
      render();
      window.setTimeout(() => {
        const inputEl = document.querySelector<HTMLInputElement>('#hxai-chat-form input[name="message"]');
        if (inputEl) {
          inputEl.value = text;
          const formEl = document.getElementById('hxai-chat-form') as HTMLFormElement | null;
          formEl?.requestSubmit();
        }
      }, 150);
    },
  };
}

function trySmartCommandInline(raw: string): boolean {
  const res = interpretAppQuery(raw);
  if (res.fallbackToHxAI || res.isSuggestion) return false;
  const nowIso = new Date().toISOString();
  state.hxaiMessages = [
    ...state.hxaiMessages,
    { id: `u-${Date.now()}`, role: 'user', text: raw.trim(), createdAt: nowIso },
    { id: `a-${Date.now() + 1}`, role: 'assistant', text: res.reply.replace(/\*\*/g, ''), createdAt: nowIso },
  ];
  if (res.action) {
    showToast(res.reply.replace(/\*\*/g, ''));
    window.setTimeout(() => res.action?.(), 450);
  } else {
    render();
  }
  return true;
}

const quickPopupHistory: Array<{
  role: 'user' | 'assistant';
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}> = [];

function openHxAIQuickChatPopup() {
  const existing = document.getElementById('markit-hxai-popup');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'markit-hxai-popup';
  overlay.className = 'fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4';

  const closePopup = () => overlay.remove();

  overlay.innerHTML = `
    <div class="w-full max-w-md h-[80vh] sm:h-[560px] rounded-3xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col animate-enter">
      <div class="bg-gradient-to-r from-[#081A42] via-[#102c70] to-[#173f9a] px-4 py-3.5 text-white flex items-center justify-between gap-2 shrink-0 border-b border-amber-400/30">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/></svg>
          </div>
          <div class="min-w-0">
            <h3 class="font-display font-bold text-sm leading-tight truncate">HxAI Assistant</h3>
            <p class="text-[11px] text-slate-200/85 truncate">Ask formally in Urdu, Roman Urdu, or English</p>
          </div>
        </div>
        <button type="button" id="hxq-close" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm cursor-pointer shrink-0">✕</button>
      </div>

      <div id="hxq-messages" class="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50 dark:bg-[#0b1326]"></div>

      <div class="px-3 pt-2.5 pb-1.5 bg-white dark:bg-[#0f172a] border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5 shrink-0">
        ${[
          ['Hello', 'Hello'],
          ['نرسری حاضری', 'نرسری کی اٹینڈنس دکھاؤ'],
          ['Absent', 'Absent students'],
          ['Fees', 'Pending fees'],
          ['Exams', 'Exams & results'],
          ['Timetable', 'Timetable'],
        ]
          .map(
            ([label, cmd]) =>
              `<button type="button" data-hxq-chip="${esc(cmd)}" class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-400/25 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">${esc(label)}</button>`
          )
          .join('')}
      </div>

      <div class="p-3 bg-white dark:bg-[#0f172a] space-y-2 shrink-0">
        <form id="hxq-form" class="flex gap-2">
          <input id="hxq-input" dir="auto" autocomplete="off" placeholder='e.g. "مجھے نرسری کی اٹینڈنس دیکھنی ہے"' class="flex-1 h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400" />
          <button type="submit" class="h-10 px-4 rounded-xl bg-[#081A42] hover:bg-[#13368a] text-[#FFBA05] text-xs font-bold cursor-pointer shrink-0">Send</button>
        </form>
        <button type="button" id="hxq-open-full" class="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-amber-400 text-[#081A42] dark:text-amber-300 text-[11px] font-bold cursor-pointer">
          Open Full HxAI Assistant →
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  overlay.onclick = (e) => {
    if (e.target === overlay) closePopup();
  };

  const messagesEl = overlay.querySelector<HTMLElement>('#hxq-messages')!;
  const formEl = overlay.querySelector<HTMLFormElement>('#hxq-form')!;
  const inputEl = overlay.querySelector<HTMLInputElement>('#hxq-input')!;

  const renderMessages = () => {
    if (quickPopupHistory.length === 0) {
      messagesEl.innerHTML = `
        <div class="p-5 text-center space-y-2">
          <div class="w-11 h-11 rounded-2xl bg-[#081A42]/10 dark:bg-amber-400/15 text-[#081A42] dark:text-amber-300 mx-auto flex items-center justify-center font-bold">AI</div>
          <p class="text-xs font-bold text-slate-800 dark:text-white">How can I help you today?</p>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Ask for any app record or section. If an exact item isn't available, I'll show the closest related feature and ask before opening it.
          </p>
        </div>
      `;
      return;
    }
    messagesEl.innerHTML = quickPopupHistory
      .map((m, idx) => {
        if (m.role === 'user') {
          return `<div class="flex justify-end"><div dir="auto" class="max-w-[85%] px-3.5 py-2 rounded-2xl rounded-br-sm bg-[#081A42] text-white text-xs leading-relaxed">${esc(m.text)}</div></div>`;
        }
        return `<div class="flex justify-start"><div class="max-w-[90%] px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 space-y-2 shadow-xs">
          <p dir="auto" class="leading-relaxed whitespace-pre-wrap">${esc(m.text.replace(/\*\*/g, ''))}</p>
          ${
            m.actionLabel && m.onAction
              ? `<button type="button" data-hxq-act="${idx}" class="h-8 px-3 rounded-lg bg-[#081A42] hover:bg-[#13368a] text-[#FFBA05] text-[11px] font-bold cursor-pointer">${esc(m.actionLabel)} →</button>`
              : ''
          }
        </div></div>`;
      })
      .join('');
    messagesEl.querySelectorAll<HTMLButtonElement>('[data-hxq-act]').forEach((b) => {
      b.onclick = () => {
        const entry = quickPopupHistory[Number(b.dataset.hxqAct)];
        if (entry?.onAction) {
          closePopup();
          entry.onAction();
        }
      };
    });
    messagesEl.scrollTop = messagesEl.scrollHeight;
  };

  const handleSend = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    quickPopupHistory.push({ role: 'user', text: clean });
    const res = interpretAppQuery(clean);
    quickPopupHistory.push({
      role: 'assistant',
      text: res.reply,
      actionLabel: res.label,
      onAction: res.action,
    });
    inputEl.value = '';
    renderMessages();
  };

  renderMessages();
  inputEl.focus({ preventScroll: true });

  overlay.querySelector('#hxq-close')?.addEventListener('click', closePopup);
  overlay.querySelector('#hxq-open-full')?.addEventListener('click', () => {
    closePopup();
    const role = state.currentUser.role;
    if (role === 'admin' || role === 'coordinator' || role === 'finance' || role === 'vice_principal') {
      state.adminTab = 'hxai';
    } else if (role === 'teacher') {
      state.teacherTab = 'hxai';
    } else if (role === 'student') {
      state.studentTab = 'hxai';
    }
    render();
  });

  formEl.onsubmit = (e) => {
    e.preventDefault();
    handleSend(inputEl.value);
  };

  overlay.querySelectorAll<HTMLButtonElement>('[data-hxq-chip]').forEach((chip) => {
    chip.onclick = () => handleSend(chip.dataset.hxqChip || '');
  });
}

async function checkDeviceLockStatus() {
  if (state.isAuthenticated || state.isDemoMode) return;
  try {
    const q = state.deviceId ? `?deviceId=${encodeURIComponent(state.deviceId)}` : '';
    const res = await api(`/api/auth/device-lock-status${q}`);
    if (res.ok && res.data?.locked) {
      const hrs = Math.max(1, Math.ceil((Number(res.data.remainingMs) || 3600_000) / 3600_000));
      state.deviceLoginLock = {
        locked: true,
        lockedUntilMs: res.data.lockedUntilMs,
        remainingMs: res.data.remainingMs,
        message: `Too many failed login attempts. This device is locked for ${res.data.lockHours || 24} hours (try again in about ${hrs}h).`,
      };
      render();
    }
  } catch {
    // Non-blocking check
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('markit-android-notif-perm', (ev) => {
    const granted = Boolean((ev as CustomEvent<{ granted?: boolean }>).detail?.granted);
    if (granted) {
      void pollDeviceNotifications();
      showToast('Android push notifications & school logo alerts active!');
    }
    render();
  });
}

void bootstrap().then(() => {
  void checkDeviceLockStatus();
});

import {examCheckView,quizFields} from './assessment';
import {attendanceOverview,storageControl,roleInsights} from './overview';
import {desk,myRecord} from './coordination';
import {renderVoiceMarksPanelHtml} from './voiceMarks';
import {
  filterSubmissions,
  renderCheckingFilterBar,
  renderPaperCheckerWorkspace,
  renderSubmissionFileMetaBadge,
  renderToolkitPanel,
} from './checkingToolkit';
import {renderStudentPerformanceHub,renderTestSeriesView} from './testSeries';
import type {TestSeriesSchedule} from '../types/markit';
import {
  addDaysToDateKey,
  AnnouncementAudience,
  ASSETS,
  AuditLogEvent,
  BankProvider,
  calculateSaasSubscriptionQuote,
  ClassInchargeAssignment,
  ClassSection,
  ClassSectionConfig,
  CloudDbProvider,
  CourseMaterial,
  CourseMaterialType,
  CoursePdfAccessMode,
  CustomerPaymentMethod,
  CustomerSubscriptionRequest,
  CustomProfileField,
  DailyTrendPoint,
  DEFAULT_ANNUAL_LEAVE_LIMIT,
  DEFAULT_RELATIVE_PASSWORD,
  DEFAULT_SAAS_LANDING_CONFIG,
  DEFAULT_SAAS_PRICING_FORMULA,
  DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT,
  deriveSchoolPrefix,
  diffDaysDateKeys,
  ExamCycle,
  ExamMarkRow,
  ExamPaperRecord,
  ExamResultSubmission,
  ExamRoomConfig,
  FEATURE_ONBOARDING_VERSION,
  FeeChallan,
  FeeChallanStatus,
  FIREBASE_10K_QUOTA_LIMITS,
  formatSchoolUserId,
  getTodayDateKey,
  GRADE_CATALOG,
  HxAIChatMessage,
  HxAIConfig,
  HxAIResolvedAccess,
  HxAITeacherAnalysisResult,
  HxAITeacherQuizResult,
  HxAITeacherUsageLog,
  LEAVE_ISSUE_REASONS,
  LOCKED_MODULES,
  LockedModuleItem,
  ModuleLaunchAnnouncement,
  MonthlyCatalogPoint,
  PAKISTANI_BANKS_CATALOG,
  PasswordResetRequest,
  PLATFORM_LAUNCH_DATE,
  PlatformQuotaOverview,
  ProvisionedUser,
  PublicLandingConfig,
  SaasDiscountVoucher,
  SaasLandingConfig,
  SaasPricingFormula,
  SchoolAnnouncement,
  SchoolBankAccount,
  SchoolCloudDbConfig,
  SchoolFirebaseConfig,
  SchoolPlanType,
  SchoolStorageStats,
  SchoolTenant,
  SectionLetter,
  StudentExamResultsSummary,
  StudentExamSeatView,
  StudentFeeLockNotice,
  StudentLeaveRequest,
  StudentRecentDay,
  StudentSubjectStat,
  StudentYearSummary,
  SubjectClass,
  SuperAdminOverviewPayload,
  TeacherAllocation,
  TeacherAttendanceRecord,
  TeacherCourseUploadStat,
  TeacherDutyItem,
  TeacherSubstitution,
  ThemeMode,
  TimetableSlot,
  UserLeaveQuota,
  UserNotification,
  UserProfile,
  UserProfileCustomAnswer,
  UserRole,
  WatchlistStudent,
  YearAnalyticsPayload,
} from '../types/markit';

export type AdminTab =
  | 'coordination'
  | 'overview'
  | 'registry'
  | 'analytics'
  | 'fees'
  | 'exams'
  | 'courses'
  | 'announcements'
  | 'incharges'
  | 'subjects'
  | 'directory'
  | 'reports'
  | 'hxai'
  | 'modules'
  | 'profile';
export type TeacherTab = 'today' | 'courses' | 'exams' | 'leaves' | 'subjects' | 'alerts' | 'hxai' | 'modules' | 'profile';
export type StudentTab = 'today' | 'courses' | 'exams' | 'classes' | 'fees' | 'leave' | 'hxai' | 'modules' | 'profile';
export type SuperAdminTab = 'schools' | 'customers' | 'brevo' | 'messaging' | 'firebase' | 'create' | 'saas' | 'hxai' | 'account';

export function resolveNotificationTargetTab(
  n: { type?: string; title?: string; message?: string },
  role?: UserRole
): string {
  const text = `${n.title || ''} ${n.message || ''}`.toLowerCase();
  if (/\b(exam|result|results|marks|datesheet|date sheet|invigilat|duty|duties|paper|quiz|seating|transcript)\b/.test(text)) {
    return 'exams';
  }
  if (/\b(fee|fees|challan|payment|receipt|bank|unpaid|overdue)\b/.test(text)) {
    if (role === 'admin' || role === 'student') return 'fees';
    return 'alerts';
  }
  if (/\b(leave|leaves|accepted leave|medical|casual leave)\b/.test(text)) {
    if (role === 'teacher') return 'leaves';
    if (role === 'student') return 'leave';
    return 'overview';
  }
  if (/\b(class starting|period|attendance|late|check in|check-in|present|absent|substitut)\b/.test(text)) {
    if (role === 'admin') return 'overview';
    return 'today';
  }
  if (/\b(course|homework|assignment|diary|lecture|lesson|submission|rubric|checking)\b/.test(text)) {
    return 'courses';
  }
  if (/\b(reset|password|escalat|coordinator|handover|query|queries|ticket)\b/.test(text)) {
    if (role === 'admin') return 'coordination';
    return role === 'teacher' ? 'alerts' : 'today';
  }
  if (/\b(announcement|notice|broadcast|circular|popup)\b/.test(text)) {
    if (role === 'admin') return 'announcements';
    return role === 'teacher' ? 'alerts' : 'today';
  }
  return role === 'admin' ? 'overview' : 'today';
}

export interface OfflineQueuedAction {
  id: string;
  label: string;
  endpoint: string;
  method: string;
  body: Record<string, unknown>;
  createdAt: string;
}

export interface PortalState {
  desk?:import('../types/coordination').Desk;
  showSplash: boolean;
  sessionRestoring?: boolean;
  theme: ThemeMode;
  routePath: string;
  isAuthenticated: boolean;
  adminSetupRequired: boolean;
  forceLoginMode: boolean;
  isOnline: boolean;
  isSyncingOffline: boolean;
  offlineQueue: OfflineQueuedAction[];
  deviceId: string;
  busyAction: string | null;
  currentUser: UserProfile;
  selectedDate: string;
  selectedYear: number;
  annualLeaveLimit: number;
  teacherAnnualLeaveLimit: number;
  teacherLeaveQuota: UserLeaveQuota | null;
  teacherAttendance: TeacherAttendanceRecord[];
  teacherSubstitutions: TeacherSubstitution[];
  freePoolTeacherIds: string[];
  availableDates: string[];
  dailyTrend: DailyTrendPoint[];
  classes: ClassSection[];
  classIncharges: ClassInchargeAssignment[];
  subjectClasses: SubjectClass[];
  yearAnalytics: YearAnalyticsPayload | null;
  studentYearSummary: StudentYearSummary | null;
  studentLeaveQuota: UserLeaveQuota | null;
  leaveRequests: StudentLeaveRequest[];
  passwordResetRequests: PasswordResetRequest[];
  teacherAllocations: TeacherAllocation[];
  auditEvents: AuditLogEvent[];
  watchlist: WatchlistStudent[];
  directory: ProvisionedUser[];
  notifications: UserNotification[];
  studentRecentDays: StudentRecentDay[];
  studentSubjects: StudentSubjectStat[];
  adminTab: AdminTab;
  teacherTab: TeacherTab;
  studentTab: StudentTab;
  superAdminTab: SuperAdminTab;
  superAdminOverview: SuperAdminOverviewPayload | null;
  editingSchool: SchoolTenant | null;
  createSchoolPlanType: SchoolPlanType;
  createSchoolCustomDays: number;
  factoryResetModalOpen: boolean;
  onboardingSlide: number;
  analyticsViewMode: 'class' | 'student';
  analyticsClassFilter: string;
  analyticsStudentId: string;
  analyticsStudentSearch: string;
  activeClassId: string | null;
  teacherReviewStage: boolean;
  auditFilter: 'all' | 'edit' | 'leave' | 'roster';
  gradeFilter: string;
  subjectGradeFilter: string;
  dirSearch: string;
  classStatusFilter: 'all' | 'marked' | 'pending';
  registryClassSearch: string;
  inspectingClassId: string | null;
  inspectStudentSearch: string;
  inspectStatusFilter: 'all' | 'P' | 'A' | 'L';
  leaveModalStudentId: string | null;
  lockedModuleModal: LockedModuleItem | null;
  mobileDrawerOpen: boolean;
  notifPanelOpen: boolean;
  forgotModalOpen: boolean;
  forgotStatusText: string | null;
  apiBaseUrl: string;
  backendUnreachable: boolean;
  toast: string | null;
  loginUserId: string;
  loginPassword: string;
  showLoginPassword: boolean;
  matchingSchoolsForLogin: Array<{ id: string; code: string; name: string }>;
  selectedLoginSchoolId: string;
  setupAdminId: string;
  setupAdminName: string;
  setupAdminPassword: string;
  loginError: string | null;
  schoolLockNotice: {
    schoolName: string;
    message: string;
    isAdmin: boolean;
    isExpired: boolean;
    rechargePhone?: string;
    rechargeMessage?: string;
  } | null;
  passwordModalUser: {
    id: string;
    name: string;
    className: string;
    currentPassword?: string;
  } | null;
  bulkPasswordScope: 'all' | 'students' | 'teachers' | 'class';
  lockingSchool: SchoolTenant | null;
  issuedCred: { id: string; name: string; className: string; password: string } | null;
  enabledSections: ClassSectionConfig[];
  timetableSlots: TimetableSlot[];
  bankAccounts: SchoolBankAccount[];
  feeChallans: FeeChallan[];
  schoolLogo?: string;
  platformLaunchDate: string;
  postLoginOnboardingOpen: boolean;
  postLoginSlide: number;
  adminLaunchPopupOpen: boolean;
  schoolMarkazDemoModalOpen: boolean;
  demoAccessEmail: string;
  demoAccessWhatsapp?: string;
  demoOtpChannel?: 'email' | 'whatsapp';
  demoAccessSchoolName: string;
  demoAccessUnlocked: boolean;
  demoGateTab?: 'request' | 'login';
  demoLoginOtpRequired?: boolean;
  demoLoginExpired?: boolean;
  demoStatusBanner?: string | null;
  hxaiDirectPhotoUrl?: string;
  subPlanType: 'monthly' | 'yearly';
  subSchoolName: string;
  subPrincipalName: string;
  subEmail: string;
  subPhone: string;
  subLocation: string;
  subStudentCount: string;
  subTeacherCount: string;
  subSelectedModules: string[];
  subNotes: string;
  subPaymentMethod: CustomerPaymentMethod;
  subPaymentReference: string;
  subPaymentConfirmed: boolean;
  subReceiptImageUrl: string;
  subBankUsed: string;
  subCustomBankName?: string;
  subScannedReceipt?: {
    scannedTid: string;
    detectedBank: string;
    matchedAmount: number;
    scannedAt: string;
  } | null;
  subIncludeHxAI: boolean;
  subExistingRequest: CustomerSubscriptionRequest | null;
  subSubmittedRequest: CustomerSubscriptionRequest | null;
  subVoucherCode: string;
  subAppliedVoucher: SaasDiscountVoucher | null;
  subVoucherError: string | null;
  saasSimStudents: string;
  customerSearch: string;
  notifFilterTab: 'all' | 'teacher' | 'student' | 'queries' | 'admin';
  notifSearchId: string;
  customerSortBy: 'newest' | 'verified' | 'amount' | 'students' | 'name';
  customerFilterStatus: 'all' | 'verified' | 'pending';
  expandedCustomerId: string | null;
  prefillCustomerSchool: {
    requestId: string;
    schoolName: string;
    principalName: string;
    email: string;
    phone: string;
    planType: 'monthly' | 'yearly';
    studentCount: number;
    teacherCount: number;
  } | null;
  publicPricing: PublicLandingConfig;
  feeLockNotice: StudentFeeLockNotice | null;
  invoiceChallanId: string | null;
  scholarshipModalChallanId: string | null;
  scholarshipPreviewPercent: number;
  editFeeModalChallanId: string | null;
  openFeeMenuId: string | null;
  feeSearch: string;
  feeStatusFilter: 'all' | FeeChallanStatus;
  feeClassFilter: string;
  feeFilterTab: 'all' | 'submitted' | 'non-submitted' | 'paid';
  dismissedFeeAlertChallanId: string | null;
  classLockModalOpen: boolean;
  selectedClassForLock: string | null;
  rejectTrxModalChallanId: string | null;
  feeLaunchScope: 'all' | 'class' | 'section' | 'student';
  timetableGradeFilter: string;
  editingTimetableSlot: TimetableSlot | null;
  timetableModalOpen: boolean;
  sectionGradeFilter: string;
  adminOtpChallenge: {
    email: string;
    schoolId: string;
    schoolName: string;
    maskedEmail: string;
    deliveredLive?: boolean;
  } | null;
  announcements: SchoolAnnouncement[];
  announcementDraftImageUrl: string;
  announcementDraftAudience: AnnouncementAudience;
  announcementDraftPopup: boolean;
  adminNewUserRole: 'student' | 'teacher';
  adminNewUserNumber: string;
  bulkProvisionRole: 'student' | 'teacher';
  schoolToDelete: SchoolTenant | null;
  courseMaterials: CourseMaterial[];
  courseTeacherStats: TeacherCourseUploadStat[];
  courseDateFilter: string;
  courseClassFilter: string;
  courseTeacherFilter: string;
  courseAssignClass: string;
  courseSelectedSubjectId: string;
  courseDraftType: CourseMaterialType;
  courseDraftPdfAccessMode: CoursePdfAccessMode;
  courseDraftPdfDataUrl: string;
  courseDraftPdfName: string;
  courseDraftPdfSize: number;
  courseViewingMaterial: { item: CourseMaterial; blobUrl: string } | null;
  isDemoMode: boolean;
  dirFormTab: 'bulk' | 'single' | 'passwords' | 'requirements';
  dirPageSize: number;
  subjAssignTeacherId: string;
  subjAssignClass: string;
  courseDraftTextContent: string;
  voiceLogRecording: boolean;
  voiceLogLang: 'en-US' | 'ur-PK';
  voiceLogTranscript: string;
  voiceLogBulletsText: string;
  teacherCourseSubTab: 'syllabus' | 'assignments';
  assignmentModalMaterial: CourseMaterial | null;
  studentSubmittingMaterial: CourseMaterial | null;
  customProfileFields: CustomProfileField[];
  viewingUserProfileUser: ProvisionedUser | null;
  hxaiAccess: HxAIResolvedAccess | null;
  hxaiConfig: HxAIConfig | null;
  hxaiMessages: HxAIChatMessage[];
  hxaiTeacherMode: 'assignment_check' | 'plagiarism_check' | 'ai_detection' | 'quiz_builder' | 'paper_checker';
  hxaiSelectedMaterialId: string;
  hxaiSelectedStudentId: string;
  hxaiCustomText: string;
  hxaiTeacherResult: HxAITeacherAnalysisResult | null;
  hxaiQuizResult: HxAITeacherQuizResult | null;
  hxaiQuizSubjectId: string;
  hxaiQuizInstruction: string;
  hxaiUsageTeacherFilter: string;
  hxaiTeacherUsageLogs: HxAITeacherUsageLog[];
  schoolFirebaseConfig: SchoolFirebaseConfig | null;
  schoolStorage: SchoolStorageStats | null;
  activeModuleLaunch: ModuleLaunchAnnouncement | null;
  dismissedModuleLaunchId: string | null;
  superAdminCloudProviderFilter: 'all' | CloudDbProvider;
  examRooms: ExamRoomConfig[];
  examCycles: ExamCycle[];
  examPapers: ExamPaperRecord[];
  examResultSubmissions: ExamResultSubmission[];
  testSeriesSchedules?: TestSeriesSchedule[];
  perfClassFilter?: string;
  teacherDuties: TeacherDutyItem[];
  studentExamSeats: StudentExamSeatView[];
  studentExamResults: StudentExamResultsSummary | null;
  adminExamSubTab: 'rooms' | 'scheduler' | 'seating' | 'results' | 'test_series' | 'performance';
  teacherExamSubTab: 'duty' | 'papers' | 'ocr';
  studentExamSubTab: 'datesheet' | 'results' | 'test_series';
  selectedExamCycleId: string;
  selectedExamSlotId: string;
  ocrMarksRows: ExamMarkRow[];
  ocrResultNote?: string;
  ocrClassName: string;
  ocrTranscript:string;
  ocrSubjectName: string;
  ocrExamId: string;
  ocrMaxMarks: number;
  previewReceiptImageUrl: string | null;
  installApkModalOpen: boolean;
  apkReleaseInfo: {
    loading: boolean;
    checked: boolean;
    available: boolean;
    versionName?: string;
    versionCode?: number;
    sizeBytes?: number;
    sha256?: string;
    signerSha256?: string;
    downloadUrl?: string;
    releasePageUrl: string;
    error?: string;
  };
  installDownloadState: {
    activeTarget: 'apk' | 'desktop' | null;
    progress: number;
    statusText: string;
    animateOpenOnce: boolean;
    desktopAvailable: boolean;
    desktopFilename: string;
    desktopSizeBytes?: number;
    desktopSha256?: string;
    desktopNotice?: string;
  };
  appUpdateAvailable: boolean;
  appUpdating: boolean;
  appUpdateMeta?: {
    versionName: string;
    versionCode: number;
    title: string;
    releaseNotes: string[];
    futureFeatures: string[];
  };
}

export function esc(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeCourseExternalUrl(raw?: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return u.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function formatCourseBytes(bytes?: number): string {
  const b = Number(bytes || 0);
  if (b <= 0) return '';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

function renderMaterialBulletsHtml(m: CourseMaterial): string {
  const bullets = Array.isArray(m.voiceBullets) ? m.voiceBullets.filter(Boolean) : [];
  if (bullets.length === 0) return '';
  return `<div class="p-3 rounded-xl bg-emerald-50/75 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-1.5">
    <p class="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">Daily Lecture Summary (${bullets.length} Key Points)</p>
    <ul class="list-disc pl-4 space-y-1 text-xs text-slate-800 dark:text-slate-100 leading-relaxed">
      ${bullets.map((b) => `<li>${esc(b)}</li>`).join('')}
    </ul>
  </div>`;
}

function groupCourseMaterialsByDate(list: CourseMaterial[]): Array<{ dateKey: string; label: string; items: CourseMaterial[] }> {
  const today = getTodayDateKey();
  const map = new Map<string, CourseMaterial[]>();
  for (const item of list) {
    const dk = item.uploadDateKey || today;
    const arr = map.get(dk) || [];
    arr.push(item);
    map.set(dk, arr);
  }
  return Array.from(map.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([dateKey, items]) => ({
      dateKey,
      label: dateKey === today ? `Today · ${dateKey}` : dateKey,
      items: items.slice().sort((x, y) => (y.createdAt || '').localeCompare(x.createdAt || '')),
    }));
}

function getCourseBadgeInfo(m: CourseMaterial): { label: string; cls: string } {
  if (m.materialType === 'voice_log' || m.isVoiceLog) {
    return {
      label: 'Voice Teaching Diary',
      cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold',
    };
  }
  if (m.isAssignment || m.materialType === 'assignment') {
    return {
      label: 'Assignment / Homework',
      cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-extrabold',
    };
  }
  if (m.materialType === 'photo' || (m.hasPdf && (m.attachmentMimeType || '').startsWith('image/'))) {
    return {
      label: 'Class Photo Note',
      cls: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 font-bold',
    };
  }
  if (m.materialType === 'notes') {
    return {
      label: 'Lesson Notes',
      cls: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300',
    };
  }
  if (m.materialType === 'link') {
    return {
      label: 'Web Link',
      cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
    };
  }
  return {
    label: 'Lesson Attachment',
    cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  };
}

function formatDeadlineDisplay(deadlineIso?: string): { label: string; isPast: boolean; daysLeft: number } {
  if (!deadlineIso) return { label: 'No Deadline', isPast: false, daysLeft: 999 };
  const d = new Date(deadlineIso);
  if (Number.isNaN(d.getTime())) return { label: deadlineIso, isPast: false, daysLeft: 999 };
  const now = new Date();
  const diffMs = d.getTime() - now.getTime();
  const isPast = diffMs < 0;
  const daysDiff = Math.round(diffMs / (1000 * 60 * 60 * 24));
  const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  if (isPast) {
    const daysAgo = Math.max(1, Math.ceil(-diffMs / (1000 * 60 * 60 * 24)));
    return { label: `Deadline ended ${daysAgo}d ago (${dateStr})`, isPast: true, daysLeft: -daysAgo };
  }
  return { label: `Due ${daysDiff <= 0 ? 'today' : `in ${daysDiff}d`} (${dateStr})`, isPast: false, daysLeft: daysDiff };
}

function getCurriculumSuggestionsForClass(className: string): string[] {
  if (className === 'PG' || className === 'Nursery') {
    return ['English Phonics', 'Numbers & Counting', 'Urdu Haroof'];
  }
  if (className === 'Prep') {
    return ['English', 'Mathematics', 'Urdu', 'Islamiat', 'General Knowledge', 'Drawing & Rhyme', 'Reading Practice'];
  }
  if (['Class 9', 'Class 10', 'Class 11', 'Class 12'].includes(className)) {
    return ['English', 'Mathematics', 'Urdu', 'Islamiat', 'Pakistan Studies', 'Physics', 'Chemistry'];
  }
  return ['English', 'Mathematics', 'Urdu', 'General Science', 'Islamiat', 'Social Studies', 'Computer Science'];
}

function computeTeacherCourseStatsForDate(state: PortalState, dateKey: string): TeacherCourseUploadStat[] {
  const teachers = state.directory.filter((u) => u.role === 'teacher');
  if (teachers.length === 0 && state.courseTeacherStats.length > 0 && dateKey === state.selectedDate) {
    return state.courseTeacherStats;
  }
  const materials = state.courseMaterials || [];
  const subjects = state.subjectClasses || [];
  return teachers
    .map((t) => {
      const assigned = subjects.filter((s) => s.teacherId.toLowerCase() === t.id.toLowerCase());
      const mine = materials.filter((m) => m.teacherId.toLowerCase() === t.id.toLowerCase());
      const onDate = mine.filter((m) => m.uploadDateKey === dateKey);
      const sorted = mine.slice().sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      const initials = (t.name || t.id)
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || '')
        .join('') || 'T';
      return {
        teacherId: t.id,
        teacherName: t.name,
        teacherInitials: initials,
        assignedSubjectsCount: assigned.length,
        assignedClasses: Array.from(new Set(assigned.map((s) => s.className))),
        uploadsOnSelectedDate: onDate.length,
        pdfsOnSelectedDate: onDate.filter((m) => m.materialType === 'pdf').length,
        linksOnSelectedDate: onDate.filter((m) => m.materialType === 'link').length,
        totalUploads: mine.length,
        lastUploadAt: sorted[0]?.createdAt,
      };
    })
    .sort(
      (a, b) =>
        b.uploadsOnSelectedDate - a.uploadsOnSelectedDate ||
        b.totalUploads - a.totalUploads ||
        a.teacherName.localeCompare(b.teacherName)
    );
}

type IconName =
  | 'overview'
  | 'classes'
  | 'directory'
  | 'roster'
  | 'audit'
  | 'schedule'
  | 'alerts'
  | 'profile'
  | 'home'
  | 'subjects'
  | 'leave'
  | 'menu'
  | 'close'
  | 'bell'
  | 'bell-ring'
  | 'sun'
  | 'moon'
  | 'logout'
  | 'calendar'
  | 'download'
  | 'send'
  | 'shield'
  | 'check-circle'
  | 'alert'
  | 'users'
  | 'search'
  | 'key'
  | 'chart'
  | 'refresh'
  | 'arrow-left'
  | 'chevron-right'
  | 'user-plus'
  | 'graduation'
  | 'lock'
  | 'wifi-off'
  | 'copy'
  | 'trash'
  | 'upload'
  | 'grid'
  | 'eye'
  | 'eye-off'
  | 'receipt'
  | 'dots'
  | 'printer'
  | 'swap'
  | 'link'
  | 'file-text'
  | 'monitor'
  | 'hxai';

function icon(name: IconName, cls = 'w-4 h-4'): string {
  const paths: Record<IconName, string> = {
    overview:
      '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    classes:
      '<path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m9 14 2 2 4-4"/>',
    directory:
      '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M15 8h2"/><path d="M15 12h2"/><path d="M7 16h10"/>',
    roster:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    audit:
      '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    schedule:
      '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>',
    alerts:
      '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    profile:
      '<circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/>',
    home:
      '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    subjects:
      '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    leave:
      '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M12 14v4"/><path d="M10 16h4"/>',
    menu:
      '<line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/>',
    close:
      '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    bell:
      '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    'bell-ring':
      '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="M4 2C2.8 3.7 2 5.7 2 8"/><path d="M22 8c0-2.3-.8-4.3-2-6"/>',
    sun:
      '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon:
      '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    logout:
      '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    calendar:
      '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    download:
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    send:
      '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    shield:
      '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    'check-circle':
      '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    alert:
      '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    users:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    search:
      '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    key:
      '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
    chart:
      '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    refresh:
      '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    'arrow-left':
      '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    'chevron-right':
      '<polyline points="9 18 15 12 9 6"/>',
    'user-plus':
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/>',
    graduation:
      '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
    lock:
      '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    'wifi-off':
      '<line x1="2" y1="2" x2="22" y2="22"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M2 8.82a15 15 0 0 1 4.17-2.65"/><path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76"/><path d="M16.85 11.25a10 10 0 0 1 2.22 1.68"/><path d="M5 13a10 10 0 0 1 5.24-2.76"/><line x1="12" y1="20" x2="12.01" y2="20"/>',
    copy:
      '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    trash:
      '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    upload:
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    grid:
      '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
    eye:
      '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off':
      '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/>',
    receipt:
      '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/>',
    dots:
      '<circle cx="12" cy="5" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="19" r="1.5" fill="currentColor"/>',
    printer:
      '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    swap:
      '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
    link:
      '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    'file-text':
      '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/>',
    monitor:
      '<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
    hxai:
      '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>',
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="${cls}" aria-hidden="true">${paths[name]}</svg>`;
}

export function renderBankLogoSvg(provider: BankProvider, cls = 'w-10 h-10'): string {
  if (provider === 'easypaisa') {
    return `<svg viewBox="0 0 48 48" class="${cls} shrink-0" aria-label="Easypaisa"><rect width="48" height="48" rx="12" fill="#00A859"/><path d="M14 26c3-7 9-12 19-13-4 4-6 8-6 13-5 0-9 2-13 5 0-2 0-3 0-5z" fill="#ffffff"/><text x="24" y="39" text-anchor="middle" font-size="8.5" font-weight="800" fill="#ffffff" font-family="sans-serif">easypaisa</text></svg>`;
  }
  if (provider === 'jazzcash') {
    return `<svg viewBox="0 0 48 48" class="${cls} shrink-0" aria-label="JazzCash"><rect width="48" height="48" rx="12" fill="#8B0000"/><circle cx="24" cy="19" r="9" fill="#F59E0B"/><path d="M24 13v8a3 3 0 0 1-3 3h-2" stroke="#8B0000" stroke-width="2.5" fill="none" stroke-linecap="round"/><text x="24" y="39" text-anchor="middle" font-size="8.5" font-weight="800" fill="#FDE68A" font-family="sans-serif">JazzCash</text></svg>`;
  }
  if (provider === 'raast') {
    return `<svg viewBox="0 0 48 48" class="${cls} shrink-0" aria-label="Raast"><rect width="48" height="48" rx="12" fill="#047857"/><path d="M13 21h18l-4-5m4 11H13l4 5" stroke="#34D399" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="24" y="40" text-anchor="middle" font-size="8" font-weight="800" fill="#ffffff" font-family="sans-serif">RAAST</text></svg>`;
  }
  if (provider === 'hbl') {
    return `<svg viewBox="0 0 48 48" class="${cls} shrink-0" aria-label="HBL"><rect width="48" height="48" rx="12" fill="#006847"/><rect x="10" y="11" width="28" height="17" rx="4" fill="#ffffff" opacity="0.16"/><text x="24" y="24" text-anchor="middle" font-size="11.5" font-weight="900" fill="#ffffff" font-family="sans-serif">HBL</text><text x="24" y="40" text-anchor="middle" font-size="7" font-weight="700" fill="#A7F3D0" font-family="sans-serif">HABIB BANK</text></svg>`;
  }
  if (provider === 'alfalah') {
    return `<svg viewBox="0 0 48 48" class="${cls} shrink-0" aria-label="Bank Alfalah"><rect width="48" height="48" rx="12" fill="#B91C1C"/><path d="M24 10 34 26H14L24 10Z" fill="#ffffff" opacity="0.9"/><text x="24" y="40" text-anchor="middle" font-size="7.5" font-weight="800" fill="#FEE2E2" font-family="sans-serif">ALFALAH</text></svg>`;
  }
  if (provider === 'ubl') {
    return `<svg viewBox="0 0 48 48" class="${cls} shrink-0" aria-label="UBL"><rect width="48" height="48" rx="12" fill="#00529B"/><circle cx="24" cy="20" r="10" fill="none" stroke="#38BDF8" stroke-width="2.5"/><text x="24" y="24" text-anchor="middle" font-size="11" font-weight="900" fill="#ffffff" font-family="sans-serif">UBL</text><text x="24" y="40" text-anchor="middle" font-size="7" font-weight="700" fill="#BAE6FD" font-family="sans-serif">BANK</text></svg>`;
  }
  if (provider === 'meezan') {
    return `<svg viewBox="0 0 48 48" class="${cls} shrink-0" aria-label="Meezan Bank"><rect width="48" height="48" rx="12" fill="#2E0854"/><path d="M27 11a10 10 0 1 0 7 17 8 8 0 1 1-7-17z" fill="#FBBF24"/><text x="24" y="40" text-anchor="middle" font-size="8" font-weight="800" fill="#ffffff" font-family="sans-serif">MEEZAN</text></svg>`;
  }
  if (provider === 'nbp') {
    return `<svg viewBox="0 0 48 48" class="${cls} shrink-0" aria-label="NBP"><rect width="48" height="48" rx="12" fill="#065F46"/><polygon points="24,9 35,20 24,31 13,20" fill="none" stroke="#34D399" stroke-width="2.2"/><text x="24" y="23.5" text-anchor="middle" font-size="9.5" font-weight="900" fill="#ffffff" font-family="sans-serif">NBP</text><text x="24" y="40" text-anchor="middle" font-size="7" font-weight="700" fill="#A7F3D0" font-family="sans-serif">NATIONAL</text></svg>`;
  }
  return `<svg viewBox="0 0 48 48" class="${cls} shrink-0" aria-label="Pakistani Bank"><rect width="48" height="48" rx="12" fill="#0A2463"/><path d="M12 20h24M16 20v12M24 20v12M32 20v12M10 34h28M24 10l12 8H12l12-8z" stroke="#FBBF24" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export function getLaunchCountdownParts(launchDate = PLATFORM_LAUNCH_DATE): {
  targetDateIso: string;
  formattedDate: string;
  isBeforeLaunch: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  ceilDays: number;
} {
  const targetDateIso = launchDate || PLATFORM_LAUNCH_DATE;
  const targetMs = Date.parse(`${targetDateIso}T00:00:00`);
  const nowMs = Date.now();
  const parsed = new Date(targetMs);
  const formattedDate = Number.isFinite(targetMs)
    ? parsed.toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '2 March 2027';

  if (!Number.isFinite(targetMs) || nowMs >= targetMs) {
    return {
      targetDateIso,
      formattedDate,
      isBeforeLaunch: false,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      ceilDays: 0,
    };
  }
  const diffMs = Math.max(0, targetMs - nowMs);
  const days = Math.floor(diffMs / 86_400_000);
  const hours = Math.floor((diffMs % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diffMs % 3_600_000) / 60_000);
  const seconds = Math.floor((diffMs % 60_000) / 1000);
  return {
    targetDateIso,
    formattedDate,
    isBeforeLaunch: true,
    days,
    hours,
    minutes,
    seconds,
    ceilDays: Math.max(1, Math.ceil(diffMs / 86_400_000)),
  };
}

function getLaunchCountdownDays(launchDate = PLATFORM_LAUNCH_DATE): number {
  return getLaunchCountdownParts(launchDate).ceilDays;
}

function renderLaunchCountdownBanner(state: PortalState): string {
  const parts = getLaunchCountdownParts(state.platformLaunchDate || PLATFORM_LAUNCH_DATE);
  const daysLeft = parts.ceilDays;
  const label =
    parts.isBeforeLaunch
      ? `Official Campus Portal Launch: 2nd March 2027 (${daysLeft} day${daysLeft === 1 ? '' : 's'} remaining)`
      : 'Official Launch Milestone Active — 2nd March 2027';
  return `
    <div class="launch-ribbon mx-3 sm:mx-6 mt-3 px-3.5 sm:px-5 md:px-7 py-2.5 md:py-4 rounded-xl md:rounded-2xl bg-gradient-to-r from-[#091d4a] via-[#13368a] to-[#0a2463] text-white border border-amber-400/50 flex flex-wrap items-center justify-between gap-2.5 md:gap-4 text-xs md:text-sm shadow-sm md:shadow-md no-print">
      <div class="flex items-center gap-2.5 md:gap-3.5">
        <span class="w-7 h-7 md:w-10 md:h-10 rounded-lg md:rounded-xl bg-amber-400 text-[#071947] font-bold flex items-center justify-center shrink-0">
          ${icon('calendar', 'w-4 h-4 md:w-5 md:h-5')}
        </span>
        <div>
          <span class="font-display font-bold md:text-base text-amber-300">${esc(label)}</span>
          <span class="hidden xl:block text-slate-200 mt-1">· Upcoming Exams, Syllabus &amp; Report Cards unlock on schedule.</span>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        ${
          state.currentUser.role === 'admin' && parts.isBeforeLaunch
            ? `<button type="button" data-action="open-admin-launch-popup" class="px-3 md:px-4 py-1.5 md:py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#071947] font-display text-[11px] md:text-xs font-extrabold cursor-pointer shadow-xs">Launch Countdown</button>`
            : ''
        }
        <span class="px-2.5 md:px-3.5 py-0.5 md:py-1.5 rounded-md md:rounded-lg bg-white/10 border border-amber-300/40 font-mono text-[11px] md:text-xs font-bold text-amber-300 tabular-nums shrink-0">
          Target: 02 Mar 2027
        </span>
      </div>
    </div>
  `;
}

function renderModuleLaunchPopupModal(state: PortalState): string {
  const launch = state.activeModuleLaunch || state.publicPricing?.activeModuleLaunch;
  if (!launch || !launch.expiresAtMs || launch.expiresAtMs <= Date.now()) return '';
  if (state.dismissedModuleLaunchId === launch.id) return '';
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(`markit_module_launch_seen_${launch.id}`) === '1') {
      return '';
    }
  } catch {
    // ignore storage check failure
  }
  const remainMs = Math.max(0, launch.expiresAtMs - Date.now());
  const remainHrs = Math.floor(remainMs / 3600000);
  const remainMins = Math.floor((remainMs % 3600000) / 60000);
  const scopeLabel =
    launch.platformScope === 'android_apk'
      ? 'Android APK Live'
      : launch.platformScope === 'desktop_exe'
      ? 'Desktop EXE Live'
      : launch.platformScope === 'web'
      ? 'Web Portal Live'
      : 'Web · Desktop EXE · Android APK';

  return `
    <div class="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 no-print">
      <div class="w-full max-w-md card-surface overflow-hidden shadow-2xl border-2 border-amber-400/80 animate-modal-pop">
        <div class="bg-gradient-to-r from-[#091d4a] via-[#13368a] to-[#0a2463] px-5 py-4 text-white flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-9 h-9 rounded-xl bg-amber-400 text-[#071947] flex items-center justify-center shrink-0 font-bold">
              ${icon('hxai', 'w-5 h-5')}
            </span>
            <div class="min-w-0">
              <span class="inline-block px-2 py-0.5 rounded bg-emerald-500 text-white text-[10px] font-extrabold uppercase tracking-wider">New Module Launched · 24h Notice</span>
              <p class="text-[11px] text-amber-200 font-mono truncate mt-0.5">${esc(scopeLabel)} · ${remainHrs}h ${remainMins}m left</p>
            </div>
          </div>
          <button type="button" data-dismiss-module-launch="${esc(launch.id)}" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0">
            ${icon('close', 'w-4 h-4')}
          </button>
        </div>
        <div class="p-5 space-y-4 bg-white dark:bg-slate-900">
          <div class="space-y-1.5">
            <p class="text-[11px] font-mono font-bold uppercase tracking-wider text-[#0a2463] dark:text-amber-300">Feature Key: ${esc(launch.moduleKey)}</p>
            <h3 class="font-display text-lg font-extrabold text-slate-900 dark:text-white leading-snug">${esc(launch.title)}</h3>
            <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">${esc(launch.description)}</p>
          </div>
          <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300">
            This announcement displays once for 24 hours across Web Portal, Desktop EXE, and Android APK.
          </div>
          <button type="button" data-dismiss-module-launch="${esc(launch.id)}" class="w-full h-11 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white font-display font-bold text-xs shadow-md cursor-pointer">
            Got It — Explore Feature
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderPostLoginOnboardingModal(state: PortalState): string {
  if (!state.postLoginOnboardingOpen || !state.isAuthenticated) return '';
  const role = state.currentUser.role;
  const schoolName = state.currentUser.schoolName || state.currentUser.campusName || 'Your Campus';
  const brandLogo = role === 'superadmin' ? ASSETS.logo : state.currentUser.schoolLogo || state.schoolLogo || ASSETS.logo;

  const slidesByRole: Record<
    UserRole,
    Array<{ badge: string; title: string; subtitle: string; items: Array<{ icon: IconName; title: string; desc: string }> }>
  > = {
    coordinator:[{badge:'Finance & Coordination',title:'Coordinator portal',subtitle:'Access your assigned modules here.',items:[{icon:'directory',title:'Requests',desc:'Review and resolve requests within 24 hours.'}]}],
    admin: [
      {
        badge: 'Complete School Suite · Attendance, Fees & Courses',
        title: `Welcome to ${schoolName}`,
        subtitle: 'Everything active in one portal: Daily Attendance, Fee Vouchers (PDF/PNG), and Courses & Syllabus Tracking.',
        items: [
          {
            icon: 'classes',
            title: 'Attendance & Leaves Management',
            desc: 'Take daily roll call per dedicated Class Teacher, approve Leaves (L), and view yearly attendance charts.',
          },
          {
            icon: 'receipt',
            title: 'Fee Challans & PDF / PNG Voucher Downloads',
            desc: 'Launch fees per class or student, apply Scholarships, manage Bank/Easypaisa/JazzCash accounts, and download PDF/PNG vouchers.',
          },
          {
            icon: 'subjects',
            title: 'Courses & Syllabus + Daily Teacher Upload Tracker',
            desc: 'Assign classes/subjects (Nursery, Class 1–12) to teachers, view all PDFs & Links, and check how much each teacher uploaded today.',
          },
        ],
      },
      {
        badge: 'Campus Rules & Customization',
        title: 'Sections, Timetable & Branding',
        subtitle: 'Manage sections A–C, 08:00 AM Pakistani school schedule, and your custom school logo.',
        items: [
          {
            icon: 'roster',
            title: '1-Teacher = 1-Class + Swap Incharge',
            desc: 'Each Class Teacher holds at most one section for attendance, with instant Class Teacher swapping.',
          },
          {
            icon: 'grid',
            title: 'Sections A, B & C + Targeted Course Access',
            desc: 'Enable sections per class, assign courses to an entire class or selected students, and safeguard student IDs.',
          },
          {
            icon: 'upload',
            title: 'Custom School Logo & Announcements',
            desc: 'Upload your school emblem once in Profile and send instant announcements across mobile & desktop.',
          },
        ],
      },
    ],
    teacher: [
      {
        badge: 'Faculty Portal · Attendance, Fees & Courses',
        title: 'Your Teacher Desk & Course Uploads',
        subtitle: 'Manage daily attendance, student leaves, and upload PDF/Link courses for your Admin-assigned classes.',
        items: [
          {
            icon: 'classes',
            title: 'Daily Attendance & Automatic Leave (L)',
            desc: 'Mark daily roll call for your assigned class; approved student leaves automatically appear as Leave (L).',
          },
          {
            icon: 'subjects',
            title: 'Courses & Syllabus Upload (PDF & Links)',
            desc: 'Upload PDFs or web links only for subjects assigned by Admin — choose Open Only (view-only) or Open & Download for students.',
          },
          {
            icon: 'receipt',
            title: 'School Fees, Timetable & Instant Alerts',
            desc: 'Students receive Fee Vouchers (PDF/PNG) from Principal while you follow the Pakistani bell timetable.',
          },
        ],
      },
    ],
    student: [
      {
        badge: 'Student Portal · Attendance, Fees & Courses',
        title: `Welcome, ${state.currentUser.nickname || state.currentUser.name}`,
        subtitle: `${state.currentUser.className || 'Class'}${state.currentUser.sectionCode ? ` · Section ${state.currentUser.sectionCode}` : ''} · All active features unlocked for your class.`,
        items: [
          {
            icon: 'subjects',
            title: 'Class Courses & Syllabus (PDF & Links)',
            desc: `View PDFs and open study links uploaded by your teachers specifically for ${state.currentUser.className || 'your class'}, on mobile or desktop.`,
          },
          {
            icon: 'receipt',
            title: 'Fees & Challans (Download PDF / PNG)',
            desc: 'Check fee challans, scholarships, and Principal bank accounts — download official Fee Vouchers as PDF or PNG and submit TRX proof.',
          },
          {
            icon: 'classes',
            title: 'Daily Attendance & Leave Requests',
            desc: 'Track your daily attendance history, apply for Today or Next-Day leave, and view your class timetable.',
          },
        ],
      },
    ],
    superadmin: [
      {
        badge: 'Platform Control',
        title: 'Multi-School Tenant Overview',
        subtitle: 'Provision isolated schools, monitor capacities, and manage Attendance, Fees & Courses portals.',
        items: [
          {
            icon: 'shield',
            title: 'Tenant Isolation & Plan Control',
            desc: 'Lock, extend, or adjust student/teacher quotas per registered campus with WhatsApp support details.',
          },
        ],
      },
    ],
  };

  const slides = slidesByRole[role] || slidesByRole.student;
  const maxIdx = Math.max(0, slides.length - 1);
  const idx = Math.max(0, Math.min(maxIdx, state.postLoginSlide || 0));
  const cur = slides[idx];

  return `
    <div class="campus-overlay fixed inset-0 z-50 grid place-items-center p-3 no-print">
      <section role="dialog" aria-modal="true" aria-label="Portal tour" class="tour-panel">
        <div class="tour-top"><span>${esc(cur.badge)}</span><button type="button" data-action="skip-post-onboarding">Skip tour ${icon('close','w-4 h-4')}</button></div>
        <div class="tour-track" aria-label="Step ${idx+1} of ${slides.length}"><i style="width:${100*(idx+1)/slides.length}%"></i></div>

        <div class="flex items-center gap-3.5">
          <div class="w-14 h-14 rounded-2xl bg-white/10 p-1 border border-amber-400/60 overflow-hidden shrink-0">
            <img src="${esc(brandLogo)}" alt="School Logo" class="w-full h-full object-cover rounded-xl" />
          </div>
          <div class="min-w-0">
            <h2 class="font-display text-xl font-extrabold text-white leading-tight">${esc(cur.title)}</h2>
            <p class="text-xs text-slate-300 mt-1">${esc(cur.subtitle)}</p>
          </div>
        </div>

        <div class="tour-steps">
          ${cur.items
            .map(
              (item) => `
            <div class="p-3.5 rounded-xl bg-white/8 border border-white/12 flex items-start gap-3">
              <span class="w-8 h-8 rounded-lg bg-amber-400/15 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                ${icon(item.icon, 'w-4 h-4')}
              </span>
              <div class="min-w-0">
                <p class="text-xs font-bold text-white">${esc(item.title)}</p>
                <p class="text-[11px] text-slate-300 leading-relaxed mt-0.5">${esc(item.desc)}</p>
              </div>
            </div>
          `
            )
            .join('')}
        </div>

        <div class="flex items-center justify-between gap-3 pt-1">
          <div class="flex items-center gap-1.5">
            ${slides
              .map(
                (_, i) =>
                `<button type="button" aria-label="Step ${i+1}" data-post-onboard-dot="${i}" class="h-2 rounded-full transition-all cursor-pointer ${
                    i === idx ? 'w-6 bg-amber-400' : 'w-2 bg-white/30'
                  }"></button>`
              )
              .join('')}
          </div>
          <div class="flex items-center gap-2">
            ${
              idx > 0
                ? `<button type="button" data-action="prev-post-onboarding" class="h-10 px-4 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer">Back</button>`
                : ''
            }
            <button type="button" data-action="${idx < maxIdx ? 'next-post-onboarding' : 'skip-post-onboarding'}" class="h-10 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer">
              <span>${idx < maxIdx ? 'Continue' : 'Start Using Portal'}</span>
              ${icon('chevron-right', 'w-4 h-4')}
            </button>
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderAdminLaunchPopupModal(state: PortalState): string {
  if (state.postLoginOnboardingOpen || !state.adminLaunchPopupOpen || !state.isAuthenticated || state.currentUser.role !== 'admin') {
    return '';
  }
  const parts = getLaunchCountdownParts(state.platformLaunchDate || PLATFORM_LAUNCH_DATE);
  if (!parts.isBeforeLaunch) return '';

  const schoolName = state.currentUser.schoolName || state.currentUser.campusName || 'Your School Campus';
  const principalName = state.currentUser.name || 'Principal';
  const brandLogo = state.currentUser.schoolLogo || state.schoolLogo || ASSETS.logo;
  const pad2 = (n: number) => String(Math.max(0, n)).padStart(2, '0');
  const expiresLabel = state.currentUser.schoolExpiresAt
    ? new Date(state.currentUser.schoolExpiresAt).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : null;

  return `
    <div id="admin-launch-countdown-modal" class="fixed inset-0 z-[60] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 no-print">
      <div class="relative w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-3xl bg-gradient-to-br from-[#061333] via-[#0b2563] to-[#081b4b] text-white border-2 border-amber-400/50 shadow-2xl p-5 sm:p-7 space-y-5 animate-enter">
        <div class="flex items-center justify-between gap-2">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-amber-400/15 border border-amber-400/40 text-amber-300 text-[11px] font-display font-bold tracking-wide uppercase">
            ${icon('hxai', 'w-3.5 h-3.5')}
            <span>Official Campus Launch Countdown</span>
          </div>
          <button type="button" data-action="close-admin-launch-popup" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-slate-200 hover:text-white cursor-pointer" title="Close">
            ${icon('close', 'w-4 h-4')}
          </button>
        </div>

        <div class="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-2xl bg-white/8 border border-amber-300/25">
          <div class="w-16 h-16 rounded-2xl bg-white p-1 border-2 border-amber-400 shadow-lg overflow-hidden shrink-0">
            <img src="${esc(brandLogo)}" alt="${esc(schoolName)}" class="w-full h-full object-cover rounded-xl" />
          </div>
          <div class="min-w-0 space-y-1">
            <p class="text-[11px] font-semibold uppercase tracking-wider text-amber-300">Principal &amp; Admin Desk</p>
            <h2 class="font-display text-xl sm:text-2xl font-extrabold text-white leading-tight truncate">Assalam-o-Alaikum, ${esc(principalName)}</h2>
            <p class="text-xs text-slate-200 truncate">
              ${esc(schoolName)}${state.currentUser.campusCode ? ` (${esc(state.currentUser.campusCode)})` : ''}${expiresLabel ? ` · Plan Active Till ${esc(expiresLabel)}` : ''}
            </p>
          </div>
        </div>

        <div class="rounded-2xl bg-gradient-to-b from-amber-400/15 to-amber-500/5 border border-amber-400/40 p-4 sm:p-5 space-y-4 text-center">
          <div class="space-y-1">
            <p class="text-[11px] font-bold uppercase tracking-widest text-amber-300">Grand Launch Date</p>
            <p class="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">2 March 2027</p>
            <p class="text-xs text-slate-300">${esc(parts.formattedDate)}</p>
          </div>

          <div class="grid grid-cols-4 gap-2 sm:gap-3" data-launch-countdown-grid="${esc(parts.targetDateIso)}">
            <div class="rounded-2xl bg-[#05102b]/90 border border-amber-400/35 py-3 px-2 shadow-inner">
              <p data-cd-days class="font-display text-2xl sm:text-3xl font-black text-amber-300 tabular-nums">${pad2(parts.days)}</p>
              <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-300 mt-0.5">Days Left</p>
            </div>
            <div class="rounded-2xl bg-[#05102b]/90 border border-amber-400/35 py-3 px-2 shadow-inner">
              <p data-cd-hours class="font-display text-2xl sm:text-3xl font-black text-amber-300 tabular-nums">${pad2(parts.hours)}</p>
              <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-300 mt-0.5">Hours</p>
            </div>
            <div class="rounded-2xl bg-[#05102b]/90 border border-amber-400/35 py-3 px-2 shadow-inner">
              <p data-cd-mins class="font-display text-2xl sm:text-3xl font-black text-amber-300 tabular-nums">${pad2(parts.minutes)}</p>
              <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-300 mt-0.5">Minutes</p>
            </div>
            <div class="rounded-2xl bg-[#05102b]/90 border border-amber-400/35 py-3 px-2 shadow-inner">
              <p data-cd-secs class="font-display text-2xl sm:text-3xl font-black text-white tabular-nums">${pad2(parts.seconds)}</p>
              <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-300 mt-0.5">Seconds</p>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div class="p-3 rounded-xl bg-white/8 border border-white/12 flex items-start gap-2.5">
            <span class="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
              ${icon('check-circle', 'w-4 h-4')}
            </span>
            <div>
              <p class="font-bold text-white">Live Right Now</p>
              <p class="text-[11px] text-slate-300 mt-0.5">Attendance, Fee Challans (PDF/PNG), Staff, Students, Courses &amp; Timetable.</p>
            </div>
          </div>
          <div class="p-3 rounded-xl bg-white/8 border border-white/12 flex items-start gap-2.5">
            <span class="w-7 h-7 rounded-lg bg-amber-400/20 text-amber-300 flex items-center justify-center shrink-0">
              ${icon('calendar', 'w-4 h-4')}
            </span>
            <div>
              <p class="font-bold text-white">Unlocking on 2 March 2027</p>
              <p class="text-[11px] text-slate-300 mt-0.5">Full Academic Board Rollout, Final Exams &amp; Smart Report Cards suite.</p>
            </div>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p class="text-[11px] text-slate-300">Shown on Principal login until 2 March 2027 launch.</p>
          <button type="button" data-action="close-admin-launch-popup" class="h-11 px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] font-display font-extrabold text-xs inline-flex items-center gap-2 shadow-lg cursor-pointer">
            <span>Enter Principal Portal</span>
            ${icon('chevron-right', 'w-4 h-4')}
          </button>
        </div>
      </div>
    </div>
  `;
}

function findInvoiceChallanAndContext(state: PortalState): {
  challan: FeeChallan | null;
  schoolName: string;
  schoolLogo: string;
  banks: SchoolBankAccount[];
} {
  const id = state.invoiceChallanId;
  if (!id) {
    return { challan: null, schoolName: '', schoolLogo: ASSETS.logo, banks: [] };
  }
  const fromFeeLock = state.feeLockNotice?.challans.find((c) => c.id === id);
  if (fromFeeLock && state.feeLockNotice) {
    return {
      challan: fromFeeLock,
      schoolName: state.feeLockNotice.schoolName,
      schoolLogo: state.feeLockNotice.schoolLogo || ASSETS.logo,
      banks: state.feeLockNotice.bankAccounts,
    };
  }
  const ch = state.feeChallans.find((c) => c.id === id) || null;
  return {
    challan: ch,
    schoolName: state.currentUser.schoolName || state.currentUser.campusName || 'MarkIt School Portal',
    schoolLogo: state.currentUser.schoolLogo || state.schoolLogo || ASSETS.logo,
    banks: state.bankAccounts.filter((b) => b.isActive),
  };
}

function renderFamilyInvoiceModal(state: PortalState): string {
  const { challan, schoolName, schoolLogo, banks } = findInvoiceChallanAndContext(state);
  if (!challan) return '';

  const statusColors =
    challan.status === 'Paid'
      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
      : challan.status === 'PendingVerification'
      ? 'bg-blue-100 text-blue-800 border-blue-300'
      : challan.status === 'Overdue'
      ? 'bg-red-100 text-red-800 border-red-300'
      : 'bg-amber-100 text-amber-800 border-amber-300';

  return `
    <div class="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div class="w-full max-w-2xl space-y-3 my-auto">
        <div class="flex items-center justify-between gap-2 bg-[#091d4a] text-white px-4 py-3 rounded-xl border border-amber-400/40 shadow-lg no-print">
          <div class="flex items-center gap-2 text-xs font-semibold">
            ${icon('receipt', 'w-4 h-4 text-amber-400')}
            <span>Official Family Fee Invoice · ${esc(challan.challanNo)}</span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button type="button" data-download-invoice-pdf="${esc(challan.id)}" class="h-8 px-2.5 sm:px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer" title="Download PDF Voucher">
              ${icon('download', 'w-3.5 h-3.5')}
              <span>Download PDF</span>
            </button>
            <button type="button" data-download-invoice-png="${esc(challan.id)}" class="h-8 px-2.5 sm:px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer" title="Download PNG Voucher">
              ${icon('download', 'w-3.5 h-3.5')}
              <span>Download PNG</span>
            </button>
            <button type="button" data-action="print-invoice" class="h-8 px-2.5 sm:px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#071947] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              ${icon('printer', 'w-3.5 h-3.5')}
              <span>Print</span>
            </button>
            <button type="button" data-action="close-invoice-modal" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer">
              ${icon('close', 'w-4 h-4')}
            </button>
          </div>
        </div>

        <div id="printable-family-invoice" class="bg-white text-slate-900 rounded-2xl border-2 border-[#0a2463] shadow-2xl overflow-hidden">
          <div class="bg-gradient-to-r from-[#091d4a] via-[#0a2463] to-[#13368a] text-white px-6 py-5 flex items-center justify-between gap-4 border-b-4 border-amber-400">
            <div class="flex items-center gap-4 min-w-0">
              <div class="w-14 h-14 rounded-xl bg-white p-1 border-2 border-amber-400 overflow-hidden shrink-0">
                <img src="${esc(schoolLogo)}" alt="School Logo" class="w-full h-full object-cover rounded-lg" />
              </div>
              <div class="min-w-0">
                <p class="text-[10px] font-bold uppercase tracking-widest text-amber-300">Official Family Fee Voucher</p>
                <h2 class="font-display text-lg sm:text-xl font-extrabold truncate">${esc(schoolName)}</h2>
                <p class="text-xs text-slate-200 mt-0.5">${esc(challan.title)} · ${esc(challan.monthLabel)}</p>
              </div>
            </div>
            <div class="text-right shrink-0 space-y-1">
              <span class="inline-block px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${statusColors}">${esc(challan.status)}</span>
              <p class="font-mono text-xs font-bold text-amber-300">${esc(challan.challanNo)}</p>
            </div>
          </div>

          <div class="p-6 space-y-5 text-xs">
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <span class="text-[10px] uppercase font-bold text-slate-500 block">Student Name</span>
                <span class="font-bold text-slate-900 text-sm">${esc(challan.studentName)}</span>
              </div>
              <div>
                <span class="text-[10px] uppercase font-bold text-slate-500 block">Student ID</span>
                <span class="font-mono font-bold text-[#0a2463] text-sm">${esc(challan.studentId)}</span>
              </div>
              <div>
                <span class="text-[10px] uppercase font-bold text-slate-500 block">Class &amp; Section</span>
                <span class="font-bold text-slate-900">${esc(challan.className)} · ${esc(challan.sectionCode)}</span>
              </div>
              <div>
                <span class="text-[10px] uppercase font-bold text-slate-500 block">Father / Guardian</span>
                <span class="font-bold text-slate-900">${esc(challan.guardianName || 'Parent / Guardian')}</span>
              </div>
              <div>
                <span class="text-[10px] uppercase font-bold text-slate-500 block">Issue Date</span>
                <span class="font-mono font-semibold text-slate-800">${esc(challan.issueDate)}</span>
              </div>
              <div>
                <span class="text-[10px] uppercase font-bold text-slate-500 block">Due Date</span>
                <span class="font-mono font-bold text-red-700">${esc(challan.dueDate)}</span>
              </div>
              <div class="col-span-2">
                <span class="text-[10px] uppercase font-bold text-slate-500 block">Payment Policy</span>
                <span class="font-medium text-slate-700">${challan.autoLockOnOverdue ? 'Portal auto-locks if unpaid after Due Date' : 'Standard Monthly Billing'}</span>
              </div>
            </div>

            <div class="border border-slate-200 rounded-xl overflow-hidden">
              <table class="w-full text-left">
                <thead class="bg-[#091d4a] text-white text-[11px] uppercase">
                  <tr>
                    <th class="px-4 py-2.5">Fee Description</th>
                    <th class="px-4 py-2.5 text-right">Amount (PKR)</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-200">
                  <tr>
                    <td class="px-4 py-2.5 font-medium">Tuition Fee</td>
                    <td class="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">Rs. ${challan.tuitionFee.toLocaleString()}</td>
                  </tr>
                  ${
                    challan.examFee > 0
                      ? `<tr><td class="px-4 py-2.5 font-medium">Examination / Lab Fee</td><td class="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">Rs. ${challan.examFee.toLocaleString()}</td></tr>`
                      : ''
                  }
                  ${
                    challan.otherFee > 0
                      ? `<tr><td class="px-4 py-2.5 font-medium">Other Charges</td><td class="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">Rs. ${challan.otherFee.toLocaleString()}</td></tr>`
                      : ''
                  }
                  ${
                    challan.lateFine > 0
                      ? `<tr><td class="px-4 py-2.5 font-medium text-red-700">Late Fee Fine</td><td class="px-4 py-2.5 text-right font-mono font-semibold text-red-700 tabular-nums">Rs. ${challan.lateFine.toLocaleString()}</td></tr>`
                      : ''
                  }
                  <tr class="bg-slate-50 font-semibold">
                    <td class="px-4 py-2.5">Gross Total</td>
                    <td class="px-4 py-2.5 text-right font-mono tabular-nums">Rs. ${challan.baseAmount.toLocaleString()}</td>
                  </tr>
                  ${
                    challan.scholarshipPercent > 0
                      ? `<tr class="bg-emerald-50 text-emerald-900">
                          <td class="px-4 py-2.5 font-bold">Scholarship / Concession (${challan.scholarshipPercent}%${challan.scholarshipReason ? ` · ${esc(challan.scholarshipReason)}` : ''})</td>
                          <td class="px-4 py-2.5 text-right font-mono font-bold tabular-nums">- Rs. ${challan.scholarshipAmount.toLocaleString()}</td>
                        </tr>`
                      : ''
                  }
                </tbody>
                <tfoot class="bg-amber-50 border-t-2 border-amber-400">
                  <tr>
                    <td class="px-4 py-3 font-display text-sm font-extrabold text-[#091d4a]">NET PAYABLE AMOUNT</td>
                    <td class="px-4 py-3 text-right font-mono text-base font-extrabold text-[#091d4a] tabular-nums">Rs. ${challan.netAmount.toLocaleString()}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            ${
              challan.paymentReference
                ? `<div class="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 flex items-center justify-between gap-2">
                    <span><strong>Submitted Payment Reference:</strong> ${esc(challan.paymentBankName || '')} · TRX #${esc(challan.paymentReference)}</span>
                    ${challan.paidAt ? `<span class="font-mono text-[11px]">Paid: ${esc(challan.paidAt.slice(0, 10))}</span>` : ''}
                  </div>`
                : ''
            }

            <div class="space-y-2">
              <h4 class="font-display font-bold text-slate-900 uppercase tracking-wider text-[11px]">Authorized School Bank &amp; Mobile Accounts</h4>
              ${
                banks.length === 0
                  ? `<p class="text-slate-500 italic">No online bank accounts listed by Principal yet. Please submit fee at the School Accounts Office.</p>`
                  : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      ${banks
                        .map(
                          (b) => `
                        <div class="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-3">
                          ${renderBankLogoSvg(b.provider, 'w-9 h-9')}
                          <div class="min-w-0">
                            <p class="font-bold text-slate-900 truncate">${esc(b.bankName)}</p>
                            <p class="text-[11px] text-slate-600 truncate">${esc(b.accountTitle)}</p>
                            <p class="font-mono text-[11px] font-bold text-[#0a2463] truncate">${esc(b.accountNumber)}</p>
                            ${b.iban ? `<p class="font-mono text-[10px] text-slate-500 truncate">IBAN: ${esc(b.iban)}</p>` : ''}
                          </div>
                        </div>
                      `
                        )
                        .join('')}
                    </div>`
              }
            </div>

            <div class="pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
              <span>Computer-generated Official Family Fee Invoice</span>
              <span class="font-semibold text-slate-700">Principal / Accounts Stamp</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderScholarshipModal(state: PortalState): string {
  const ch = state.feeChallans.find((c) => c.id === state.scholarshipModalChallanId);
  if (!ch) return '';
  const pct = Math.max(0, Math.min(100, Number(state.scholarshipPreviewPercent) || 0));
  const discount = Math.round((ch.baseAmount * pct) / 100);
  const net = Math.max(0, ch.baseAmount - discount);

  return `
    <div class="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print">
      <div class="w-full max-w-md max-h-[92vh] overflow-y-auto card-surface p-5 sm:p-6 space-y-4 animate-enter">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Apply Student Scholarship</h3>
            <p class="text-xs text-slate-500">${esc(ch.studentName)} (${esc(ch.studentId)}) · ${esc(ch.challanNo)}</p>
          </div>
          <button type="button" data-action="close-scholarship-modal" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 cursor-pointer">${icon('close', 'w-4 h-4')}</button>
        </div>

        <form id="scholarship-form" data-challan-id="${esc(ch.id)}" class="space-y-3.5">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Scholarship Percentage (%)</label>
            <input type="number" name="scholarshipPercent" data-action="scholarship-percent-input" min="0" max="100" step="1" value="${pct}" required class="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-mono font-bold" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Scholarship Reason (optional)</label>
            <input name="scholarshipReason" value="${esc(ch.scholarshipReason || '')}" placeholder="e.g. Merit Scholarship, Orphan Concession" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs" />
          </div>

          <div class="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 space-y-1.5 text-xs">
            <div class="flex justify-between">
              <span class="text-slate-600 dark:text-slate-300">Gross Fee Total:</span>
              <span class="font-mono font-semibold tabular-nums">Rs. ${ch.baseAmount.toLocaleString()}</span>
            </div>
            <div class="flex justify-between text-emerald-700 dark:text-emerald-300 font-semibold">
              <span>Scholarship (${pct}%):</span>
              <span class="font-mono tabular-nums">- Rs. ${discount.toLocaleString()}</span>
            </div>
            <div class="flex justify-between pt-1.5 border-t border-emerald-200 dark:border-emerald-800 text-sm font-extrabold text-[#0a2463] dark:text-amber-300">
              <span>New Net Payable:</span>
              <span class="font-mono tabular-nums">Rs. ${net.toLocaleString()}</span>
            </div>
          </div>

          <div class="flex gap-2">
            <button type="button" data-action="close-scholarship-modal" class="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Cancel</button>
            <button type="submit" ${state.busyAction === 'save-scholarship' ? 'disabled' : ''} class="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
              ${busyBtnContent(state, 'save-scholarship', 'Apply Scholarship')}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderEditFeeModal(state: PortalState): string {
  const ch = state.feeChallans.find((c) => c.id === state.editFeeModalChallanId);
  if (!ch) return '';
  return `
    <div class="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print">
      <div class="w-full max-w-md max-h-[92vh] overflow-y-auto card-surface p-5 sm:p-6 space-y-4 animate-enter">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Edit Fee Challan</h3>
            <p class="text-xs text-slate-500">${esc(ch.studentName)} (${esc(ch.studentId)}) · ${esc(ch.challanNo)}</p>
          </div>
          <button type="button" data-action="close-edit-fee-modal" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 cursor-pointer">${icon('close', 'w-4 h-4')}</button>
        </div>
        <form id="edit-fee-form" data-challan-id="${esc(ch.id)}" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold mb-1">Challan Title</label>
            <input name="title" value="${esc(ch.title)}" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs" />
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block text-xs font-semibold mb-1">Issue Date</label>
              <input name="issueDate" type="date" value="${esc(ch.issueDate)}" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">Due Date</label>
              <input name="dueDate" type="date" value="${esc(ch.dueDate)}" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono" />
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block text-xs font-semibold mb-1">Tuition Fee (PKR)</label>
              <input name="tuitionFee" type="number" min="0" value="${ch.tuitionFee}" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">Exam Fee</label>
              <input name="examFee" type="number" min="0" value="${ch.examFee}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">Other Charges</label>
              <input name="otherFee" type="number" min="0" value="${ch.otherFee}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">Late Fine</label>
              <input name="lateFine" type="number" min="0" value="${ch.lateFine}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono" />
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block text-xs font-semibold mb-1">Status</label>
              <select name="status" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                <option value="Unpaid" ${ch.status === 'Unpaid' ? 'selected' : ''}>Unpaid</option>
                <option value="PendingVerification" ${ch.status === 'PendingVerification' ? 'selected' : ''}>PendingVerification</option>
                <option value="Overdue" ${ch.status === 'Overdue' ? 'selected' : ''}>Overdue</option>
                <option value="Paid" ${ch.status === 'Paid' ? 'selected' : ''}>Paid</option>
              </select>
            </div>
            <label class="flex items-center gap-2 pt-5 text-xs font-semibold cursor-pointer">
              <input type="checkbox" name="autoLockOnOverdue" ${ch.autoLockOnOverdue ? 'checked' : ''} class="w-4 h-4 rounded" />
              <span>Auto-Lock Overdue</span>
            </label>
          </div>
          <div class="flex gap-2 pt-1">
            <button type="button" data-action="close-edit-fee-modal" class="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Cancel</button>
            <button type="submit" ${state.busyAction === 'save-edit-fee' ? 'disabled' : ''} class="flex-1 h-10 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold cursor-pointer">
              ${busyBtnContent(state, 'save-edit-fee', 'Save Changes')}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderFirstLoginSetupModal(state: PortalState): string {
  const role = state.currentUser.role;
  if ((role !== 'student' && role !== 'teacher') || !state.currentUser.mustSetupProfile) {
    return '';
  }
  const schoolLogo = state.currentUser.schoolLogo || state.schoolLogo || ASSETS.logo;
  const isTeacher = role === 'teacher';
  return `
    <div class="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 no-print">
      <div role="dialog" aria-modal="true" aria-labelledby="setup-title" class="account-setup w-full max-w-md max-h-[92vh] overflow-y-auto card-surface shadow-2xl animate-enter">
        <div class="h-1.5 bg-gradient-to-r from-[#0a2463] via-amber-400 to-[#13368a]"></div>
        <div class="p-6 space-y-4">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-2xl bg-[#091d4a] p-0.5 border border-amber-400/60 overflow-hidden shrink-0">
              <img src="${esc(schoolLogo)}" alt="School Logo" class="w-full h-full object-cover rounded-xl" />
            </div>
            <div>
              <span class="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 text-[10px] font-bold uppercase tracking-wider">First-Time ${isTeacher ? 'Teacher' : 'Student'} Setup</span>
              <h3 id="setup-title" class="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">Set up your account</h3>
            </div>
          </div>
          <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Confirm your name and set a private password for <strong>${esc(state.currentUser.id)}</strong>.
          </p>
          <form id="first-login-setup-form" class="space-y-3">
            <div>
              <label for="setup-nickname" class="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">${isTeacher ? 'Full Name / Title *' : 'Full Name / Nickname *'}</label>
              <input id="setup-nickname" name="nickname" required minlength="2" value="${esc(state.currentUser.nickname || state.currentUser.name || '')}" placeholder="${isTeacher ? 'e.g. Sir Bilal Mahmood' : 'e.g. Ali Raza'}" class="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
            </div>
            <div>
              <label for="setup-newPassword" class="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">New password (at least 6 characters) *</label>
              <input id="setup-newPassword" name="newPassword" type="password" required minlength="6" autocomplete="new-password" placeholder="Create strong password" class="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
            </div>
            <div>
              <label for="setup-confirmPassword" class="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Confirm password *</label>
              <input id="setup-confirmPassword" name="confirmPassword" type="password" required minlength="6" autocomplete="new-password" placeholder="Re-enter password" class="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
            </div>
            <button type="submit" ${state.busyAction === 'student-first-login' ? 'disabled' : ''} class="w-full h-11 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white font-display font-bold text-sm cursor-pointer">
              ${busyBtnContent(state, 'student-first-login', 'Save &amp; Verify Account')}
            </button>
          </form>
        </div>
      </div>
    </div>
  `;
}

function renderAnnouncementPopupModal(state: PortalState): string {
  const role = state.currentUser.role;
  if (role === 'superadmin' || role === 'admin') return '';
  if ((role === 'student' || role === 'teacher') && state.currentUser.mustSetupProfile) return '';

  const myIdLower = state.currentUser.id.toLowerCase();
  const pendingAnn = (state.announcements || []).find(
    (ann) =>
      ann.showAsPopup !== false &&
      (ann.targetAudience === 'all' ||
        (ann.targetAudience === 'teachers' && role === 'teacher') ||
        (ann.targetAudience === 'students' && role === 'student')) &&
      !(ann.acknowledgedBy || []).some((id) => id.toLowerCase() === myIdLower)
  );
  if (!pendingAnn) return '';

  const logoSrc = pendingAnn.schoolLogo || state.currentUser.schoolLogo || state.schoolLogo || ASSETS.logo;
  const schoolTitle = pendingAnn.schoolName || state.currentUser.schoolName || state.currentUser.campusName || 'School Notice';

  return `
    <div class="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 no-print">
      <div class="w-full max-w-lg card-surface overflow-hidden shadow-2xl border-2 border-amber-400/70 animate-enter max-h-[90vh] flex flex-col">
        <div class="bg-gradient-to-r from-[#091d4a] via-[#13368a] to-[#0a2463] px-6 py-4 flex items-center justify-between gap-3 text-white">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-12 h-12 rounded-2xl bg-white p-0.5 border-2 border-amber-400 shadow-md overflow-hidden shrink-0">
              <img src="${esc(logoSrc)}" alt="School Logo" class="w-full h-full object-cover rounded-xl" />
            </div>
            <div class="min-w-0">
              <span class="px-2 py-0.5 rounded-md bg-amber-400 text-[#071947] text-[10px] font-extrabold uppercase tracking-wider">Important Announcement</span>
              <h3 class="font-display text-sm sm:text-base font-bold text-white truncate mt-0.5">${esc(schoolTitle)}</h3>
            </div>
          </div>
          <span class="text-[11px] text-amber-200 font-mono shrink-0">${esc(pendingAnn.createdAt)}</span>
        </div>

        <div class="p-6 space-y-4 overflow-y-auto">
          <div class="space-y-2">
            <h4 class="font-display text-xl font-extrabold text-slate-900 dark:text-white leading-snug">${esc(pendingAnn.title)}</h4>
            <p class="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">${esc(pendingAnn.message)}</p>
          </div>

          ${
            pendingAnn.imageUrl
              ? `<div class="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
                  <img src="${esc(pendingAnn.imageUrl)}" alt="Announcement Attachment" class="w-full max-h-80 object-contain mx-auto" />
                </div>`
              : ''
          }

          <div class="pt-2 flex items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800">
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Issued by: <strong>${esc(pendingAnn.createdByName)}</strong></p>
            <button type="button" data-ack-announcement="${esc(pendingAnn.id)}" class="h-11 px-6 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white font-display font-bold text-xs shadow-md cursor-pointer">
              Acknowledge &amp; Continue
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderClassLockModal(state: PortalState): string {
  if (!state.classLockModalOpen) return '';
  return `
    <div class="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print">
      <div class="w-full max-w-md max-h-[92vh] overflow-y-auto card-surface p-5 sm:p-6 space-y-4 animate-enter">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Class-Wise Fee Lock Control</h3>
            <p class="text-xs text-slate-500">Lock or unlock portals for students with unpaid fees in a specific class.</p>
          </div>
          <button type="button" data-action="close-class-lock-modal" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 cursor-pointer">${icon('close', 'w-4 h-4')}</button>
        </div>
        <form id="class-fee-lock-form" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold mb-1">Target Class</label>
            <select name="className" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
              ${GRADE_CATALOG.map((g) => `<option value="${esc(g.name)}" ${state.selectedClassForLock === g.name ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Action</label>
            <select name="locked" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
              <option value="true">Lock Unpaid Students in Class</option>
              <option value="false">Unlock All Students in Class</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Lock Reason (shown to students)</label>
            <input name="reason" value="Monthly school fee overdue. Please clear dues to unlock your portal." class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs" />
          </div>
          <div class="flex gap-2 pt-1">
            <button type="button" data-action="close-class-lock-modal" class="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Cancel</button>
            <button type="submit" ${state.busyAction === 'class-fee-lock' ? 'disabled' : ''} class="flex-1 h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer">
              ${busyBtnContent(state, 'class-fee-lock', 'Apply Class Action')}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderRejectTrxModal(state: PortalState): string {
  const ch = state.feeChallans.find((c) => c.id === state.rejectTrxModalChallanId);
  if (!ch) return '';
  return `
    <div class="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print">
      <div class="w-full max-w-md max-h-[92vh] overflow-y-auto card-surface p-5 sm:p-6 space-y-4 animate-enter">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Reject TRX Payment Proof</h3>
            <p class="text-xs text-slate-500">${esc(ch.studentName)} (${esc(ch.challanNo)}) · TRX #${esc(ch.paymentReference || 'N/A')}</p>
          </div>
          <button type="button" data-action="close-reject-trx-modal" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 cursor-pointer">${icon('close', 'w-4 h-4')}</button>
        </div>
        <form id="reject-trx-form" data-challan-id="${esc(ch.id)}" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold mb-1">Rejection Reason *</label>
            <input name="rejectionReason" required value="Invalid or unverified bank TRX reference" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs" />
          </div>
          <div class="flex gap-2">
            <button type="button" data-action="close-reject-trx-modal" class="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Cancel</button>
            <button type="submit" ${state.busyAction === 'reject-trx' ? 'disabled' : ''} class="flex-1 h-10 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer">
              ${busyBtnContent(state, 'reject-trx', 'Confirm Rejection')}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderStudentFeeApproachingModal(state: PortalState): string {
  if (state.currentUser.role !== 'student' || state.currentUser.mustSetupProfile) return '';
  const today = getTodayDateKey();
  const urgentChallan = (state.feeChallans || []).find((c) => {
    if (c.status === 'Paid' || state.dismissedFeeAlertChallanId === c.id) return false;
    const daysToDue = diffDaysDateKeys(today, c.dueDate);
    return daysToDue <= 3;
  });
  if (!urgentChallan) return '';
  const daysToDue = diffDaysDateKeys(today, urgentChallan.dueDate);
  const daysLate = Math.max(0, -daysToDue);
  const graceDays = urgentChallan.graceDays ?? 5;
  const fineMsg =
    daysLate > 0
      ? `Late fine of Rs. ${(urgentChallan.dailyFineRate ?? 100).toLocaleString()}/day is accruing (${daysLate}/${graceDays} grace days used). Total accrued: Rs. ${(urgentChallan.accumulatedLateFine || 0).toLocaleString()}.`
      : daysToDue === 0
      ? 'Today is the final fee submission due date!'
      : `Your fee due date is in ${daysToDue} day(s) (${urgentChallan.dueDate}).`;

  return `
    <div class="fixed bottom-20 md:bottom-6 right-4 z-40 w-[calc(100%-2rem)] max-w-sm card-surface p-4 border-2 border-amber-400 shadow-2xl animate-enter no-print">
      <div class="flex items-start justify-between gap-2">
        <div class="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-display text-xs font-bold">
          ${icon('alert', 'w-4 h-4 shrink-0')}
          <span>${daysLate > 0 ? 'Overdue Fee Grace Period Alert' : 'Fee Due Date Approaching'}</span>
        </div>
        <button type="button" data-dismiss-fee-alert="${esc(urgentChallan.id)}" class="text-slate-400 hover:text-slate-700 cursor-pointer">${icon('close', 'w-4 h-4')}</button>
      </div>
      <p class="text-xs font-bold text-slate-900 dark:text-white mt-1.5">${esc(urgentChallan.title)} · Rs. ${urgentChallan.netAmount.toLocaleString()}</p>
      <p class="text-[11px] text-slate-600 dark:text-slate-300 mt-1">${esc(fineMsg)}</p>
      <div class="flex gap-2 mt-3">
        <button type="button" data-open-invoice="${esc(urgentChallan.id)}" class="flex-1 h-9 rounded-lg bg-[#0a2463] text-white text-xs font-bold cursor-pointer">View Invoice &amp; Pay</button>
        <button type="button" data-dismiss-fee-alert="${esc(urgentChallan.id)}" class="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Dismiss</button>
      </div>
    </div>
  `;
}

function renderTimetableModal(state: PortalState): string {
  if (!state.timetableModalOpen) return '';
  const slot = state.editingTimetableSlot;
  const teachers = state.directory.filter((u) => u.role === 'teacher');
  const defaultClass = slot?.className || (state.timetableGradeFilter !== 'All' ? state.timetableGradeFilter : 'Nursery');

  return `
    <div class="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print">
      <div class="w-full max-w-md max-h-[92vh] overflow-y-auto card-surface p-5 sm:p-6 space-y-4 animate-enter">
        <div class="flex items-center justify-between gap-2">
          <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">${slot ? 'Edit Timetable Period' : 'Add Timetable Period'}</h3>
          <button type="button" data-action="close-timetable-modal" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 cursor-pointer">${icon('close', 'w-4 h-4')}</button>
        </div>
        <form id="timetable-slot-form" class="space-y-3">
          ${slot ? `<input type="hidden" name="id" value="${esc(slot.id)}" />` : ''}
          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block text-xs font-semibold mb-1">Class</label>
              <select name="className" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                ${GRADE_CATALOG.map((g) => `<option value="${esc(g.name)}" ${defaultClass === g.name ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">Period #</label>
              <input name="periodNumber" type="number" min="0" max="10" value="${slot?.periodNumber ?? 1}" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono" />
            </div>
          </div>
          <label class="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input type="checkbox" name="isBreak" ${slot?.isBreak ? 'checked' : ''} class="w-4 h-4 rounded" />
            <span>This slot is Break / Recess Time</span>
          </label>
          <div>
            <label class="block text-xs font-semibold mb-1">Subject / Break Title</label>
            <input name="subjectName" value="${esc(slot?.subjectName || '')}" required placeholder="e.g. Mathematics or Break / Recess" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Teacher</label>
            <select name="teacherId" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
              <option value="">No Teacher (Break)</option>
              ${teachers.map((t) => `<option value="${esc(t.id)}" ${slot?.teacherId === t.id ? 'selected' : ''}>${esc(t.name)} (${esc(t.id)})</option>`).join('')}
            </select>
          </div>
          <div class="grid grid-cols-3 gap-2.5">
            <div>
              <label class="block text-xs font-semibold mb-1">Start (24h)</label>
              <input name="startTime" value="${esc(slot?.startTime || '08:00')}" required placeholder="08:00" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">End (24h)</label>
              <input name="endTime" value="${esc(slot?.endTime || '08:40')}" required placeholder="08:40" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">Room</label>
              <input name="room" value="${esc(slot?.room || 'Room 101')}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs" />
            </div>
          </div>
          <div class="flex gap-2 pt-1">
            <button type="button" data-action="close-timetable-modal" class="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Cancel</button>
            <button type="submit" ${state.busyAction === 'save-timetable' ? 'disabled' : ''} class="flex-1 h-10 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold cursor-pointer">
              ${busyBtnContent(state, 'save-timetable', 'Save Period')}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function busyBtnContent(state: PortalState, actionKey: string, label: string): string {
  if (state.busyAction === actionKey) {
    return `<span class="spinner-ring"></span><span>Please wait...</span>`;
  }
  return label;
}

function renderWheelGraph(
  present: number,
  absent: number,
  leave: number,
  heading: string,
  subtitle: string
): string {
  const total = present + absent + leave;
  if (!total) return '';
  const pct = Math.round((present / total) * 100);
  const r = 52;
  const c = 2 * Math.PI * r;
  const pLen = total > 0 ? (present / total) * c : c;
  const aLen = total > 0 ? (absent / total) * c : 0;
  const lLen = total > 0 ? (leave / total) * c : 0;

  return `
    <div class="card-surface p-5 space-y-4">
      <div>
        <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">${esc(heading)}</h3>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${esc(subtitle)}</p>
      </div>
      <div class="flex flex-col sm:flex-row items-center gap-6">
        <div class="relative w-36 h-36 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 132 132" class="w-full h-full -rotate-90" aria-label="Attendance Wheel Graph">
            <circle cx="66" cy="66" r="${r}" fill="none" stroke="currentColor" class="text-slate-100 dark:text-slate-800" stroke-width="14" />
            ${
              total > 0
                ? `
              <circle cx="66" cy="66" r="${r}" fill="none" stroke="#059669" stroke-width="14"
                stroke-dasharray="${pLen.toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="0" />
              ${
                aLen > 0
                  ? `<circle cx="66" cy="66" r="${r}" fill="none" stroke="#dc2626" stroke-width="14"
                      stroke-dasharray="${aLen.toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="${(-pLen).toFixed(2)}" />`
                  : ''
              }
              ${
                lLen > 0
                  ? `<circle cx="66" cy="66" r="${r}" fill="none" stroke="#d97706" stroke-width="14"
                      stroke-dasharray="${lLen.toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="${(-(pLen + aLen)).toFixed(2)}" />`
                  : ''
              }
            `
                : `<circle cx="66" cy="66" r="${r}" fill="none" stroke="#059669" stroke-width="14" stroke-dasharray="${c.toFixed(2)} ${c.toFixed(2)}" />`
            }
          </svg>
          <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">${pct}%</span>
            <span class="text-[11px] font-medium text-slate-500 dark:text-slate-400">Present</span>
          </div>
        </div>
        <div class="flex-1 w-full space-y-2.5 text-xs">
          <div class="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 flex items-center justify-between">
            <span class="inline-flex items-center gap-2 font-semibold text-emerald-900 dark:text-emerald-200">
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-600"></span> Present Days
            </span>
            <span class="font-mono font-bold text-emerald-800 dark:text-emerald-300 tabular-nums">${present}</span>
          </div>
          <div class="p-2.5 rounded-xl bg-red-50/70 dark:bg-red-950/30 border border-red-200/70 dark:border-red-800/50 flex items-center justify-between">
            <span class="inline-flex items-center gap-2 font-semibold text-red-900 dark:text-red-200">
              <span class="w-2.5 h-2.5 rounded-full bg-red-600"></span> Absent / Off Days
            </span>
            <span class="font-mono font-bold text-red-800 dark:text-red-300 tabular-nums">${absent}</span>
          </div>
          <div class="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 flex items-center justify-between">
            <span class="inline-flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
              <span class="w-2.5 h-2.5 rounded-full bg-amber-600"></span> Leave Days
            </span>
            <span class="font-mono font-bold text-amber-800 dark:text-amber-300 tabular-nums">${leave}</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderMonthlyCatalogGraph(points: MonthlyCatalogPoint[], heading: string, subtitle: string): string {
  const activeMonths = points.filter((m) => m.present + m.absent + m.leave > 0);
  const displayList = activeMonths.length > 0 ? points : points.slice(0, 6);
  return `
    <div class="card-surface p-5 space-y-4">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">${esc(heading)}</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${esc(subtitle)}</p>
        </div>
        <span class="text-[11px] font-medium text-slate-500 dark:text-slate-400">Day-Wise %</span>
      </div>
      <div class="grid grid-cols-6 sm:grid-cols-12 gap-2 items-end h-44 pt-4 border-b border-slate-200 dark:border-slate-800 pb-2">
        ${displayList
          .map((m) => {
            const total = m.present + m.absent + m.leave;
            const heightPct = total > 0 ? Math.max(12, Math.round(m.rate)) : 6;
            const barColor =
              total === 0
                ? 'bg-slate-200 dark:bg-slate-800'
                : m.rate >= 85
                ? 'bg-emerald-600 dark:bg-emerald-500'
                : m.rate >= 65
                ? 'bg-amber-500'
                : 'bg-red-500';
            return `
              <div class="flex flex-col items-center justify-end h-full gap-1.5" title="${esc(m.label)}: ${m.present} Present, ${m.absent} Absent, ${m.leave} Leave">
                <span class="text-[10px] font-mono font-semibold text-slate-600 dark:text-slate-300 tabular-nums">${total > 0 ? `${Math.round(m.rate)}%` : '—'}</span>
                <div class="w-full max-w-[26px] flex-1 flex items-end justify-center bg-slate-100/70 dark:bg-slate-900 rounded-md overflow-hidden">
                  <div class="w-full ${barColor} rounded-t-md transition-all" style="height:${heightPct}%"></div>
                </div>
                <span class="text-[10px] font-semibold text-slate-500 dark:text-slate-400">${esc(m.label)}</span>
              </div>
            `;
          })
          .join('')}
      </div>
      <div class="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
        <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-emerald-600"></span> 85%+ Good</span>
        <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-amber-500"></span> 65–84% Moderate</span>
        <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-red-500"></span> Below 65% Low</span>
      </div>
    </div>
  `;
}

export function renderSessionRestoringScreen(state: PortalState): string {
  const logoSrc = state.schoolLogo && /^https?:\/\//i.test(state.schoolLogo)
    ? state.schoolLogo
    : '/assets/markit-logo.jpg';
  return `
    <div class="min-h-screen w-full flex flex-col items-center justify-center bg-gradient-to-br from-[#071947] via-[#0c2461] to-[#14367a] text-white px-6">
      <div class="flex flex-col items-center gap-4">
        <div class="relative w-16 h-16">
          <img src="${esc(logoSrc)}" alt="MarkIt Campus" class="w-16 h-16 rounded-2xl object-cover shadow-xl border border-[#71ebd4]/50 bg-white" />
          <div class="absolute -inset-2 rounded-[22px] border-2 border-[#71ebd4]/20 border-t-[#71ebd4] animate-spin"></div>
        </div>
        <div class="text-center">
          <p class="font-display text-lg font-bold tracking-tight">MarkIt Campus</p>
          <p class="text-xs text-slate-200/80 mt-1">Restoring your session…</p>
        </div>
      </div>
    </div>
  `;
}

export function renderSplashScreen(state: PortalState): string {
  const slide = Math.max(0, Math.min(3, state.onboardingSlide || 0));

  const slides = [
    {
      badge: 'Welcome to MarkIt',
      title: 'Smart School Attendance',
      subtitle: 'Complete daily roll call, leave tracking & campus administration platform.',
      items: [
        {
          icon: 'classes',
          title: 'Live Day-Wise Roll Call',
          desc: 'Class teachers mark Present, Absent or Leave in seconds with real-time sync.',
        },
        {
          icon: 'roster',
          title: 'Class Incharges & Roster',
          desc: 'Dedicated daily attendance rosters assigned to each grade section.',
        },
        {
          icon: 'chart',
          title: 'Yearly Analytics & Attendance Wheel',
          desc: 'Visual monthly catalogs, day counts, and individual student progress.',
        },
      ],
    },
    {
      badge: 'Attendance & Leaves',
      title: 'Automated Leave Approval',
      subtitle: 'Students apply for Today or Tomorrow, and approved leaves mark Leave (L).',
      items: [
        {
          icon: 'leave',
          title: 'Annual Student Quota Limits',
          desc: 'Track yearly leave usage with policy limits (Sick, Family, Urgent).',
        },
        {
          icon: 'check-circle',
          title: 'Auto-Leave (L) on Approval',
          desc: 'Accepted leave automatically updates roll call and marks student as Leave (L).',
        },
        {
          icon: 'alert',
          title: 'Instant Absence Alerts',
          desc: 'Parents & students receive instant notifications if marked absent.',
        },
      ],
    },
    {
      badge: 'Multi-School Isolation',
      title: 'Dedicated Campus Portals',
      subtitle: 'Each school operates privately with its own Admin, Faculty & Students.',
      items: [
        {
          icon: 'shield',
          title: 'Zero Data Cross-Talk',
          desc: 'Complete database isolation between different registered schools.',
        },
        {
          icon: 'lock',
          title: 'Time Plans & Whole-School Lock',
          desc: 'Monthly, Yearly, and Lifetime access plans with 1-click lock protection.',
        },
        {
          icon: 'users',
          title: 'User Capacity Control',
          desc: 'Enforce custom student and teacher capacity limits per school portal.',
        },
      ],
    },
    {
      badge: 'Roadmap & Future',
      title: 'Milestone Modules Coming Soon',
      subtitle: 'Exciting new features unlocking in upcoming releases for all schools.',
      items: [
        {
          icon: 'subjects',
          title: 'Courses & Syllabus Tracker',
          desc: 'Term study outlines, chapters, worksheets, and teacher notes uploads.',
        },
        {
          icon: 'audit',
          title: 'Fee Vouchers & Challans',
          desc: 'Monthly fee receipts, challan generation, and automated dues reminders.',
        },
        {
          icon: 'chart',
          title: 'Exams, Reports & Timetables',
          desc: 'Report card generation, term exam grading, and campus bell timetable.',
        },
      ],
    },
  ];

  const current = slides[slide];

  return `
    <div class="campus-overlay min-h-screen p-3 grid place-items-center">
      <div class="tour-panel text-center">
        <div class="w-full flex items-center justify-between text-xs px-1">
          <span class="text-amber-300 font-semibold uppercase tracking-wider text-[11px]">${esc(current.badge)}</span>
          <button type="button" data-action="skip-splash" class="text-slate-300 hover:text-white font-medium cursor-pointer">Skip to Login &rarr;</button>
        </div>

        <div class="tour-emblem"><img src="${ASSETS.logo}" alt="MarkIt"></div>

        <div class="space-y-1">
          <h1 class="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">${esc(current.title)}</h1>
          <p class="text-xs sm:text-sm text-slate-300 leading-relaxed">${esc(current.subtitle)}</p>
        </div>

        <div class="tour-steps text-left">
          ${current.items
            .map(
              (item) => `
            <div class="p-3.5 rounded-2xl bg-white/8 border border-white/12 flex items-start gap-3">
              <span class="w-8 h-8 rounded-xl bg-amber-400/15 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                ${icon(item.icon as any, 'w-4 h-4')}
              </span>
              <div class="min-w-0">
                <p class="text-xs font-bold text-white">${esc(item.title)}</p>
                <p class="text-[11px] text-slate-300 leading-normal mt-0.5">${esc(item.desc)}</p>
              </div>
            </div>
          `
            )
            .join('')}
        </div>

        <!-- Step Dots Indicator -->
        <div class="flex items-center justify-center gap-2 pt-1">
          ${[0, 1, 2, 3]
            .map(
              (i) => `
            <button
              type="button"
              data-onboarding-dot="${i}"
              aria-label="Go to slide ${i + 1}"
              class="h-2 rounded-full transition-all cursor-pointer ${
                i === slide ? 'w-6 bg-amber-400' : 'w-2 bg-white/30 hover:bg-white/50'
              }"
            ></button>
          `
            )
            .join('')}
        </div>

        <!-- Carousel Actions -->
        <div class="w-full flex items-center gap-2.5 pt-1">
          ${
            slide > 0
              ? `<button type="button" data-action="prev-onboarding" class="h-11 px-4 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer">
                  ${icon('arrow-left', 'w-4 h-4')}
                  <span>Back</span>
                </button>`
              : ''
          }
          <button
            type="button"
            data-action="${slide < 3 ? 'next-onboarding' : 'skip-splash'}"
            class="flex-1 h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] font-display font-bold text-sm inline-flex items-center justify-center gap-2 shadow-lg transition-colors cursor-pointer"
          >
            <span>${slide < 3 ? 'Continue' : 'Get Started'}</span>
            ${icon('chevron-right', 'w-4 h-4')}
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderOfflineBanner(state: PortalState): string {
  if (state.isOnline && state.offlineQueue.length === 0) return '';
  if (!state.isOnline) {
    return `
      <div class="mx-4 sm:mx-6 mt-3 flex items-center gap-2">
        <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/90 dark:bg-slate-800 text-slate-300 text-xs font-semibold border border-slate-700 shadow-sm">
          <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
          <span>No Internet</span>
          ${state.offlineQueue.length > 0 ? `<span class="px-1.5 py-0.2 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-mono">(${state.offlineQueue.length} saved)</span>` : ''}
        </div>
      </div>
    `;
  }
  return `
    <div class="mx-4 sm:mx-6 mt-3 flex items-center gap-2">
      <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/80 text-cyan-200 text-xs font-semibold border border-cyan-800 shadow-sm">
        <span class="spinner-ring text-cyan-400 w-3 h-3"></span>
        <span>Syncing offline updates to cloud...</span>
      </div>
    </div>
  `;
}

export const LANDING_FEATURES: Array<{
  icon: string;
  toneClass: string;
  title: string;
  desc: string;
}> = [
  {
    icon: '📋',
    toneClass: 'bg-blue-100 dark:bg-blue-600/20 text-blue-700 dark:text-blue-400',
    title: 'Real-Time Attendance & Locked Leaves',
    desc: 'Class Teachers submit roll call with real device timestamps and locked previous days. Multi-day accepted leaves auto-lock as Leave (L) across future rosters.',
  },
  {
    icon: '📝',
    toneClass: 'bg-indigo-100 dark:bg-indigo-600/20 text-indigo-700 dark:text-indigo-400',
    title: 'AI Exam Scheduler, Seating & Results',
    desc: 'Build date sheets from room row capacity, auto-mix different classes per hall row, assign confidential invigilator duties, and submit marks via Voice or typed Student IDs.',
  },
  {
    icon: '💵',
    toneClass: 'bg-emerald-100 dark:bg-emerald-600/20 text-emerald-700 dark:text-emerald-400',
    title: 'Daily Fee & Pakistani Bank Challans',
    desc: 'Collect daily fee payments or launch monthly/term challans per class. Support Meezan, NBP, UBL, EasyPaisa, JazzCash & Raast with instant receipt verification.',
  },
  {
    icon: '🎙️',
    toneClass: 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400',
    title: 'Voice Diary, Photos & Homework',
    desc: 'Teachers dictate daily lessons in English, Urdu, or Roman Urdu—auto-formatted into date-wise student bullets—alongside class board photos and graded homework.',
  },
  {
    icon: '🔐',
    toneClass: 'bg-purple-100 dark:bg-purple-600/20 text-purple-700 dark:text-purple-400',
    title: 'Principal-Issued IDs & Sections A–C',
    desc: 'Principal issues all Teacher & Student IDs, enables Sections A–C across PG–Class 12, swaps substitute teachers seamlessly, and controls unpaid-fee portal access.',
  },
  {
    icon: '📢',
    toneClass: 'bg-rose-100 dark:bg-rose-600/20 text-rose-700 dark:text-rose-400',
    title: 'Noticeboard, Timetables & Backups',
    desc: 'Send campus announcements and popups, publish custom bell schedules, export CSV/PDF reports, and sync isolated backups to each school’s own Firebase.',
  },
  {
    icon: '📲',
    toneClass: 'bg-emerald-100 dark:bg-emerald-600/20 text-emerald-700 dark:text-emerald-400',
    title: 'Automated SMS & WhatsApp Alerts',
    desc: 'Instant parent delivery for daily absent roll-call alerts, monthly fee challan reminders, exam date sheets, and emergency campus circulars with delivery receipts.',
  },
  {
    icon: '🪪',
    toneClass: 'bg-cyan-100 dark:bg-cyan-600/20 text-cyan-700 dark:text-cyan-400',
    title: 'Institutional Document Studio & QR IDs',
    desc: 'Generate printable Student & Staff Photo ID Cards with QR verification, automated Character Certificates, Bonafide Letters, and terminal Result Cards.',
  },
];

export const LANDING_MODULES: Array<{
  badge: string;
  badgeClass: string;
  title: string;
  bullets: string[];
}> = [
  {
    badge: '01 · Principal Desk',
    badgeClass: 'bg-amber-100 dark:bg-amber-400/20 text-amber-900 dark:text-amber-300',
    title: 'Principal & Admin Control Center',
    bullets: [
      'Live campus attendance with real submission clock timestamps',
      'Create & distribute Teacher and Student Login IDs & Passwords',
      'Approve multi-day student & teacher leave requests (locked)',
      'Manage Faculty Present / Late / Leave tracking & substitutions',
    ],
  },
  {
    badge: '02 · Exam & Results Engine',
    badgeClass: 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-800 dark:text-indigo-300',
    title: 'Exam Scheduler, Seating & Results Desk',
    bullets: [
      'Auto/manual Date Sheet generator sized to Room Row capacity',
      'Mixed-Class Row Seating (e.g. Row A Grade 1, Row B Grade 2)',
      'Confidential Invigilator Duties (hidden from Student Portal)',
      'Smart Voice (EN/UR) & typed Student ID marks approval workflow',
    ],
  },
  {
    badge: '03 · Faculty Desk',
    badgeClass: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300',
    title: 'Teacher Voice Diary & Roll Call Desk',
    bullets: [
      'Fast roll call with locked past dates & real-time sync',
      'Speak daily lessons into clean date-wise student bullet points',
      'Upload board/notes photos & review graded homework turn-ins',
      'View assigned Invigilator Exam Duty & upload Exam Papers',
    ],
  },
  {
    badge: '04 · Students & Parents',
    badgeClass: 'bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300',
    title: 'Student & Parent Portal',
    bullets: [
      'Check Date Sheet, Room/Row Seat Roll No & published Result Card',
      'Read daily teacher Voice Diary bullets & download homework photos',
      'Download Fee Vouchers (PDF / PNG) & submit bank receipt proof',
      'Apply single or multi-day leaves & track yearly attendance %',
    ],
  },
  {
    badge: '05 · Daily Fee & Accounts',
    badgeClass: 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300',
    title: 'Daily Fee, Billing & Bank Verification',
    bullets: [
      'Record daily fee receipts or launch monthly/term challans',
      'Apply % scholarships and track Paid vs Overdue balances',
      'Support Meezan, UBL, NBP, JazzCash, EasyPaisa & Raast',
      'Automatic unpaid-fee student portal lock with invoice access',
    ],
  },
  {
    badge: '06 · Analytics & Backups',
    badgeClass: 'bg-teal-100 dark:bg-teal-500/20 text-teal-800 dark:text-teal-300',
    title: 'Reports, Custom DB & Backups',
    bullets: [
      '12-month campus attendance & student risk watchlist',
      'Per-school isolated Firebase sync (1k–10k+ students ready)',
      'Complete JSON backup export & offline-ready action queue',
      'Printable family invoices and CSV attendance reports',
    ],
  },
  {
    badge: '07 · Communication Hub',
    badgeClass: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300',
    title: 'Automated SMS & WhatsApp Broadcast Desk',
    bullets: [
      'Instant parent SMS alerts upon Teacher morning roll-call completion',
      'One-tap WhatsApp monthly fee challans & overdue balance notifications',
      'School-wide emergency holiday & event broadcast announcements',
      'Parent acknowledgment receipts & delivery status history logs',
    ],
  },
  {
    badge: '08 · Document Studio',
    badgeClass: 'bg-cyan-100 dark:bg-cyan-500/20 text-cyan-800 dark:text-cyan-300',
    title: 'Institutional Document Studio & QR ID Cards',
    bullets: [
      'Print barcode/QR Student & Faculty ID cards with custom school logo',
      'Auto-generate Character, Leaving & Bonafide Certificates',
      'Batch-export Term Examination Result Cards with grading scales',
      'Official letterhead templates for notices and official circulars',
    ],
  },
];

export const SUBSCRIPTION_MODULE_CHOICES = [
  'Daily Student & Teacher Attendance',
  'Exam Scheduler, Mixed Seating & OCR Results',
  'Daily Fee Collection & Monthly Challans',
  'Bank & Wallet Verification (JazzCash / EasyPaisa / Meezan)',
  'Principal-Issued Teacher & Student IDs',
  'Voice Diary Syllabus & Homework Grading',
  'Classes (PG–12), Sections A–C & Timetable',
  'Attendance Reports, Analytics & Data Backups',
  'Automated Multi-Channel SMS & WhatsApp Broadcasts',
  'Institutional Document Studio & QR ID Cards',
] as const;

function whatsappAppLogoSvg(cls = 'w-6 h-6'): string {
  return `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="22" fill="#25D366"/>
    <path fill="#FFFFFF" d="M24 11.2c-7.06 0-12.8 5.74-12.8 12.8 0 2.38.65 4.71 1.88 6.73L11.2 37l6.46-1.7a12.74 12.74 0 0 0 6.34 1.68h.01c7.06 0 12.79-5.74 12.79-12.8 0-3.42-1.33-6.64-3.75-9.06A12.7 12.7 0 0 0 24 11.2zm7.48 18.23c-.32.9-1.85 1.72-2.55 1.82-.68.1-1.54.14-2.49-.16-.58-.18-1.32-.43-2.27-.84-4-1.73-6.6-5.78-6.8-6.05-.2-.26-1.63-2.17-1.63-4.14 0-1.97 1.03-2.94 1.4-3.34.36-.4.8-.5 1.06-.5.27 0 .53 0 .76.01.24.01.57-.09.89.68.33.8 1.13 2.75 1.23 2.95.1.2.17.44.03.7-.13.27-.2.43-.4.67-.2.23-.42.52-.6.7-.2.2-.4.41-.17.81.23.4 1.03 1.7 2.21 2.75 1.52 1.35 2.8 1.77 3.2 1.97.4.2.63.17.87-.1.23-.27 1-1.17 1.27-1.57.27-.4.53-.33.9-.2.37.13 2.33 1.1 2.73 1.3.4.2.67.3.77.47.1.17.1.97-.22 1.87z"/>
  </svg>`;
}

function emailAppLogoSvg(cls = 'w-6 h-6'): string {
  return `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true">
    <rect x="4" y="9" width="40" height="30" rx="6" fill="#FFFFFF"/>
    <path d="M8 14.5v19.5c0 1.1.9 2 2 2h4.5V22.2L24 29.5l9.5-7.3V36H38c1.1 0 2-.9 2-2V14.5l-16 12-16-12z" fill="#EA4335"/>
    <path d="M4 15v19c0 2.2 1.8 4 4 4h6.5V22.2L4 15z" fill="#4285F4"/>
    <path d="M44 15v19c0 2.2-1.8 4-4 4h-6.5V22.2L44 15z" fill="#34A853"/>
    <path d="M4 15c0-2.8 2.2-5 5-5h1.2L24 20.5 37.8 10H39c2.8 0 5 2.2 5 5l-20 15L4 15z" fill="#FBBC05" opacity="0.22"/>
    <path d="M6.5 10.6C5 11.4 4 13 4 14.8v.6l10.5 7.9V17L6.5 10.6z" fill="#C5221F"/>
    <path d="M41.5 10.6L33.5 17v6.3L44 15.4v-.6c0-1.8-1-3.4-2.5-4.2z" fill="#1E8E3E"/>
  </svg>`;
}

const TESTER_REVIEWS_DATA = [
  {
    name: 'Dr. Farhan Jameel',
    role: 'Principal & Academic Head',
    quote: 'Morning roll call across 28 classes used to take half the day. Now teachers finish attendance in two minutes and reports update instantly.',
    tag: 'Verified Educator',
  },
  {
    name: 'Syeda Maryam Bukhari',
    role: 'Senior Education Director',
    quote: 'Daily fee recording and PDF/PNG challan printing saved our accounts office from manual register mistakes and fee reconciliation delays.',
    tag: 'Verified Director',
  },
  {
    name: 'Prof. Naveed Akhtar',
    role: 'Campus Administrator & Exam Controller',
    quote: 'Issuing Teacher and Student IDs straight from the Principal directory keeps logins secure and organized without confusion.',
    tag: 'Verified Administrator',
  },
  {
    name: 'Zahra Batool',
    role: 'Senior Academic Coordinator',
    quote: 'Parents and students easily check their fee vouchers, class timetables, and uploaded subject PDFs right from their phones.',
    tag: 'Verified Coordinator',
  },
  {
    name: 'M. Bilal Asghar',
    role: 'Head of School Operations',
    quote: 'Leave requests go cleanly from students to teachers and Principal approval, syncing directly into the daily attendance sheet.',
    tag: 'Verified Operations',
  },
  {
    name: 'Tahir Mehmood',
    role: 'Head of Accounts & Finance',
    quote: 'Tracking bank transfers and unpaid fee challans with automatic student portal lock notices improved monthly fee recovery fast.',
    tag: 'Verified Finance',
  },
  {
    name: 'Hammad Ali',
    role: 'Lead Educational Technologist',
    quote: 'Clean layout on mobile browsers, fast timetable switching, and instant CSV/JSON backup exports give us complete peace of mind.',
    tag: 'Verified IT Lead',
  },
] as const;

function getEffectiveLandingPricing(state: PortalState): PublicLandingConfig {
  const sa = state.superAdminOverview?.superAdminAccount;
  const pricingFormula: SaasPricingFormula = {
    ...DEFAULT_SAAS_PRICING_FORMULA,
    ...(state.publicPricing?.pricingFormula || {}),
    ...(sa?.pricingFormula || {}),
  };
  const saasConfig: SaasLandingConfig = {
    ...DEFAULT_SAAS_LANDING_CONFIG,
    ...(state.publicPricing?.saasConfig || {}),
    ...(sa?.saasConfig || {}),
  };
  const monthlyPrice =
    typeof sa?.monthlyPrice === 'number' && Number.isFinite(sa.monthlyPrice)
      ? sa.monthlyPrice
      : state.publicPricing?.monthlyPrice ?? pricingFormula.monthlyUnder2kPrice ?? pricingFormula.monthlyUnder5kPrice;
  const yearlyPrice =
    typeof sa?.yearlyPrice === 'number' && Number.isFinite(sa.yearlyPrice)
      ? sa.yearlyPrice
      : state.publicPricing?.yearlyPrice ?? pricingFormula.yearlyUnder2kPrice ?? pricingFormula.yearlyUnder5kPrice;
  const rechargePhone = sa?.rechargePhone || state.publicPricing?.rechargePhone || '+92 300 0000000';
  const contactEmail =
    sa?.contactEmail || saasConfig.contactEmail || state.publicPricing?.contactEmail || DEFAULT_SAAS_LANDING_CONFIG.contactEmail;
  return {
    monthlyPrice,
    yearlyPrice,
    rechargePhone,
    contactEmail,
    saasConfig: { ...saasConfig, contactEmail },
    pricingFormula,
    activeModuleLaunch: state.publicPricing?.activeModuleLaunch || state.activeModuleLaunch || null,
  };
}

export function renderSchoolMarkazDemoModal(state: PortalState): string {
  if (!state.schoolMarkazDemoModalOpen) return '';
  const pricing = getEffectiveLandingPricing(state);
  const emailGateActive = pricing.saasConfig.demoEmailRequired && !state.demoAccessUnlocked;

  return `
    <div class="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 no-print animate-enter">
      <div class="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-gradient-to-br dark:from-[#061333] dark:via-[#0b2563] dark:to-[#081b4b] text-slate-900 dark:text-white border-2 border-[#0a2463]/20 dark:border-amber-400/50 shadow-2xl p-4 sm:p-7 space-y-5">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-10 h-10 rounded-xl bg-amber-400 text-[#071947] font-extrabold flex items-center justify-center shadow shrink-0">
              ${icon('overview', 'w-5 h-5')}
            </div>
            <div class="min-w-0">
              <h3 class="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">${esc(pricing.saasConfig.demoAccessLabel || 'Unlimited Free Interactive Demo')}</h3>
              <p class="text-[11px] sm:text-xs text-[#0a2463] dark:text-amber-300 font-medium">Explore full Pakistani school workflows — no time expiration.</p>
            </div>
          </div>
          <button type="button" data-action="close-school-markaz-demo" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 flex items-center justify-center text-slate-600 dark:text-slate-200 shrink-0 cursor-pointer">
            ${icon('close', 'w-4 h-4')}
          </button>
        </div>

        ${
          emailGateActive
            ? `<div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/10 border border-slate-200 dark:border-white/15 space-y-3 text-xs">
                <div class="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <button type="button" data-demo-gate-tab="request" class="h-8 rounded-lg text-[11px] font-bold cursor-pointer ${
                    (state.demoGateTab || 'request') === 'request'
                      ? 'bg-[#0a2463] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }">Request Demo (Max 3d)</button>
                  <button type="button" data-demo-gate-tab="login" class="h-8 rounded-lg text-[11px] font-bold cursor-pointer ${
                    state.demoGateTab === 'login'
                      ? 'bg-[#0a2463] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }">Approved Login &amp; OTP</button>
                </div>
                ${
                  state.demoStatusBanner
                    ? `<div class="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-[11px] text-blue-900 dark:text-blue-200 font-medium">${esc(state.demoStatusBanner)}</div>`
                    : ''
                }
                ${
                  (state.demoGateTab || 'request') === 'request'
                    ? `<form id="demo-email-gate-form" class="space-y-3 text-xs">
                        <div class="space-y-1">
                          <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-200">Valid Gmail / Email Address *</label>
                          <input type="email" name="email" required value="${esc(state.demoAccessEmail)}" placeholder="e.g. principal@gmail.com" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div class="space-y-1">
                            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-200">WhatsApp Number (Optional)</label>
                            <input type="tel" name="whatsappNumber" value="${esc(state.demoAccessWhatsapp || '')}" placeholder="e.g. 03001234567" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                          </div>
                          <div class="space-y-1">
                            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-200">Deliver OTP Via</label>
                            <select name="otpChannel" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold">
                              <option value="email" ${(state.demoOtpChannel || 'email') === 'email' ? 'selected' : ''}>Email / Gmail</option>
                              <option value="whatsapp" ${state.demoOtpChannel === 'whatsapp' ? 'selected' : ''}>WhatsApp</option>
                            </select>
                          </div>
                        </div>
                        <div class="space-y-1">
                          <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-200">School / Academy Name</label>
                          <input type="text" name="schoolName" value="${esc(state.demoAccessSchoolName)}" placeholder="e.g. Al-Madina Public School" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                        </div>
                        <div class="space-y-1">
                          <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-200">Preferred Password (Optional)</label>
                          <input type="password" name="password" minlength="4" placeholder="Set your demo login password" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                        </div>
                        <button type="submit" ${state.busyAction === 'demo-access' ? 'disabled' : ''} class="w-full h-10 rounded-xl bg-[#0a2463] dark:bg-amber-400 hover:bg-[#13368a] dark:hover:bg-amber-300 text-white dark:text-[#071947] font-display font-extrabold text-xs inline-flex items-center justify-center gap-2 shadow-md cursor-pointer">
                          <span>${state.busyAction === 'demo-access' ? 'Sending Request...' : 'Request Demo Approval (Max 3 Days)'}</span>
                          ${icon('chevron-right', 'w-4 h-4')}
                        </button>
                      </form>`
                    : `<form id="demo-approved-login-form" class="space-y-2.5 text-xs">
                        <div class="space-y-1">
                          <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-200">Approved Demo Email *</label>
                          <input type="email" name="email" required value="${esc(state.demoAccessEmail)}" placeholder="principal@gmail.com" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input type="password" name="password" required placeholder="Demo Password *" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                          <input type="text" name="otp" maxlength="6" placeholder="6-Digit OTP" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tracking-widest" />
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select id="demo-resend-channel" class="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] font-semibold">
                            <option value="email" ${(state.demoOtpChannel || 'email') === 'email' ? 'selected' : ''}>OTP via Email / Gmail</option>
                            <option value="whatsapp" ${state.demoOtpChannel === 'whatsapp' ? 'selected' : ''}>OTP via WhatsApp</option>
                          </select>
                          <input id="demo-resend-whatsapp" type="tel" value="${esc(state.demoAccessWhatsapp || '')}" placeholder="WhatsApp # (if WhatsApp OTP)" class="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] font-mono" />
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                          <button type="submit" ${state.busyAction === 'demo-login' ? 'disabled' : ''} class="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-extrabold text-xs cursor-pointer">
                            ${state.busyAction === 'demo-login' ? 'Verifying...' : 'Verify OTP & Open Demo'}
                          </button>
                          <button type="button" data-action="demo-resend-otp" class="h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-600 text-[11px] font-bold cursor-pointer">Resend OTP</button>
                        </div>
                        ${
                          state.demoLoginExpired
                            ? `<div class="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-2">
                                <p class="text-[11px] font-bold text-red-600 dark:text-red-400">Demo Expired? Request Extra Days:</p>
                                <div class="flex items-center gap-2">
                                  <input type="number" id="demo-extend-days-req" min="1" max="30" value="3" class="w-16 h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                                  <button type="button" data-action="request-demo-extension" class="flex-1 h-9 rounded-lg bg-amber-400 text-[#071947] text-[11px] font-extrabold cursor-pointer">Request Extension</button>
                                </div>
                              </div>`
                            : ''
                        }
                      </form>`
                }
              </div>`
            : `<div class="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-white/10 border border-slate-200 dark:border-white/15 space-y-3 text-xs">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <p class="font-semibold text-[#0a2463] dark:text-amber-300">Choose a portal role to test right now:</p>
                  ${
                    state.demoAccessEmail
                      ? `<span class="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 truncate max-w-full">✓ ${esc(state.demoAccessEmail)}</span>`
                      : ''
                  }
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <button type="button" data-demo-login="admin" class="p-3 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white border border-amber-400/40 text-center font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform hover:scale-[1.02]">
                    <span class="text-amber-300">👑 Principal Desk</span>
                    <span class="text-[10px] text-slate-200">Admin, Fees &amp; IDs</span>
                  </button>
                  <button type="button" data-demo-login="teacher" class="p-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-400/40 text-center font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform hover:scale-[1.02]">
                    <span class="text-emerald-100">👩‍🏫 Teacher Desk</span>
                    <span class="text-[10px] text-emerald-100/90">Attendance &amp; Courses</span>
                  </button>
                  <button type="button" data-demo-login="student" class="p-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] text-center font-extrabold flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform hover:scale-[1.02]">
                    <span>🎓 Student Portal</span>
                    <span class="text-[10px] opacity-90">Fees &amp; Timetable</span>
                  </button>
                </div>
              </div>
              <div class="space-y-2.5 pt-1 border-t border-slate-200 dark:border-white/15">
                <a href="/demo" class="w-full h-11 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] font-display font-extrabold text-xs inline-flex items-center justify-center gap-2 shadow-md cursor-pointer">
                  <span>Open Full Interactive Demo Workspace</span>
                  ${icon('chevron-right', 'w-4 h-4')}
                </a>
              </div>`
        }

        <div class="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-[11px] text-slate-700 dark:text-slate-200 leading-relaxed">
          <strong class="text-[#0a2463] dark:text-amber-300">How School Accounts Work:</strong> In a live school, the <strong>School Principal</strong> creates and distributes Login IDs &amp; Passwords to all Teachers and Students directly.
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-300 pt-1">
          <span>Unlimited Interactive Access</span>
          <button type="button" data-action="goto-login" class="text-[#0a2463] dark:text-amber-300 hover:underline font-bold cursor-pointer">Have school ID? Sign In</button>
        </div>
      </div>
    </div>
  `;
}

export function isMobileOrAndroidClient(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  const ua = navigator.userAgent || '';
  const isElectronDesktop = Boolean(w.markitDesktop) || /Electron\//i.test(ua);
  if (isElectronDesktop) return false;
  if (Boolean(w.__MARKIT_ANDROID__) || Boolean(w.AndroidBridge) || /;\s*wv\)/i.test(ua)) return true;
  return false;
}

function renderFloatingInstallApkWidget(state: PortalState): string {
  if (state.isAuthenticated || isMobileOrAndroidClient() || (state.routePath && state.routePath !== '/')) return '';
  return `
    <button
      type="button"
      data-action="open-install-apk-modal"
      title="Install MarkIt (Windows Setup &amp; Mobile APK)"
      class="install-aura-btn fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 h-12 pl-2.5 pr-4 rounded-2xl bg-gradient-to-r from-[#1a0f44] via-[#3b187a] to-[#102c6e] text-white border border-violet-300/70 inline-flex items-center gap-2.5 transition-transform duration-200 hover:scale-[1.05] cursor-pointer no-print"
    >
      <span class="relative w-7 h-7 rounded-xl bg-gradient-to-br from-violet-500/40 to-cyan-400/40 p-0.5 border border-cyan-300/70 shadow-[0_0_12px_rgba(56,189,248,0.5)] overflow-hidden shrink-0">
        <img src="${ASSETS.logo}" alt="MarkIt" class="w-full h-full object-cover rounded-lg" />
      </span>
      <span class="flex items-center gap-1.5 relative z-10">
        ${icon('download', 'w-4 h-4 text-cyan-300 shrink-0')}
        <span class="font-display font-extrabold text-xs tracking-wide text-white drop-shadow">Install</span>
      </span>
    </button>
  `;
}

function renderDesktopApkBannerCard(): string {
  if (isMobileOrAndroidClient()) return '';
  return `
    <section class="hidden md:block">
      <div class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#120a33] via-[#241357] to-[#0c1d4a] text-white border border-violet-400/40 shadow-[0_20px_50px_rgba(88,28,135,0.32)] p-6 sm:p-8 space-y-6">
        <div class="pointer-events-none absolute -top-16 -right-12 w-64 h-64 rounded-full bg-fuchsia-500/20 blur-3xl"></div>
        <div class="pointer-events-none absolute -bottom-16 left-1/3 w-64 h-64 rounded-full bg-cyan-400/20 blur-3xl"></div>

        <div class="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 pb-5 border-b border-white/10">
          <div class="flex items-center gap-4 min-w-0">
            <div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500/30 to-cyan-400/30 p-1 border border-cyan-300/60 shrink-0 shadow-[0_0_24px_rgba(139,92,246,0.5)]">
              <img src="${ASSETS.logo}" alt="MarkIt Logo" class="w-full h-full object-cover rounded-xl" />
            </div>
            <div class="space-y-1.5 min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2.5 py-0.5 rounded-md bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-500 text-white font-display font-extrabold text-[10px] uppercase tracking-wider shadow">Mobile App &amp; Desktop Setup</span>
                <span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold">In-App OTA Auto-Updating</span>
                <span class="text-[11px] text-cyan-200 font-mono">v1.2.0 Active</span>
              </div>
              <h3 class="font-display text-xl sm:text-2xl font-extrabold text-white leading-tight">Install MarkIt on Mobile &amp; Windows Desktop</h3>
              <p class="text-xs text-indigo-100/90 max-w-2xl leading-relaxed">
                Download the verified Android APK (<span class="font-mono text-cyan-300 font-bold">2.45 MB</span>) or Windows Setup Wizard (<span class="font-mono text-cyan-300 font-bold">793 KB</span>). All devices stay synchronized in real time with offline attendance queuing and zero-redownload auto updates.
              </p>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              data-action="open-install-apk-modal"
              class="install-aura-btn h-12 px-6 rounded-xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-cyan-500 text-white border border-white/30 font-display font-extrabold text-xs inline-flex items-center gap-2.5 transition-transform hover:scale-[1.03] cursor-pointer whitespace-nowrap shadow-lg shadow-violet-900/40"
            >
              ${icon('download', 'w-4 h-4 text-cyan-100')}
              <span>Download &amp; Install MarkIt</span>
            </button>
          </div>
        </div>

        <!-- Upcoming Future Features Roadmap -->
        <div class="relative z-10 space-y-2.5 pt-1">
          <div class="flex items-center justify-between text-xs">
            <span class="font-display font-bold uppercase tracking-wider text-[11px] text-cyan-300 flex items-center gap-1.5">
              <span>🚀</span>
              <span>Coming Soon in Future Releases (Roadmap)</span>
            </span>
            <span class="text-[10px] text-indigo-300/80">Delivered via In-App Auto Update without redownloading</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div class="p-3 rounded-2xl bg-white/[0.04] border border-white/10 hover:border-cyan-400/50 transition-colors">
              <div class="flex items-center gap-2 text-cyan-300 text-xs font-bold mb-1">
                <span>🎙️</span>
                <span>Smart Voice AI Teacher Log</span>
              </div>
              <p class="text-[11px] text-indigo-200/80 leading-relaxed">Auto-detects spoken chapter, topics, and homework in Urdu/English and formats bullet notes.</p>
            </div>
            <div class="p-3 rounded-2xl bg-white/[0.04] border border-white/10 hover:border-violet-400/50 transition-colors">
              <div class="flex items-center gap-2 text-violet-300 text-xs font-bold mb-1">
                <span>💬</span>
                <span>WhatsApp Parent Bot</span>
              </div>
              <p class="text-[11px] text-indigo-200/80 leading-relaxed">Direct automated absence and fee payment reminders sent to parents' WhatsApp numbers.</p>
            </div>
            <div class="p-3 rounded-2xl bg-white/[0.04] border border-white/10 hover:border-fuchsia-400/50 transition-colors">
              <div class="flex items-center gap-2 text-fuchsia-300 text-xs font-bold mb-1">
                <span>📅</span>
                <span>AI Timetable Generator</span>
              </div>
              <p class="text-[11px] text-indigo-200/80 leading-relaxed">Smart automated period scheduling preventing teacher overlaps and balancing weekly workload.</p>
            </div>
            <div class="p-3 rounded-2xl bg-white/[0.04] border border-white/10 hover:border-cyan-400/50 transition-colors">
              <div class="flex items-center gap-2 text-cyan-300 text-xs font-bold mb-1">
                <span>🍎</span>
                <span>macOS &amp; Linux Apps</span>
              </div>
              <p class="text-[11px] text-indigo-200/80 leading-relaxed">Dedicated desktop releases for Apple Silicon, Intel macOS (.dmg), and Linux (.AppImage).</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderMandatoryAppUpdateModal(state: PortalState): string {
  if (!state.appUpdateAvailable) return '';
  const meta = state.appUpdateMeta || {
    versionName: '1.2.0',
    versionCode: 3,
    title: 'MarkIt Campus System Update Available',
    releaseNotes: [
      'Smart Voice-to-Course AI: Auto-detects chapters, topics, lessons and fills fields instantly',
      'Direct In-App Seamless OTA Auto-Updater: Never redownload APK or EXE again',
      'Offline Attendance Queuing: Teachers can mark attendance without internet and sync when back',
      'Super Admin Real-time School & Session Monitor',
    ],
    futureFeatures: [
      'Biometric Fingerprint & Face Recognition Attendance Sync',
      'Automated WhatsApp Attendance & Fee Alert Bot',
      'Smart AI Timetable Generator with Teacher Workload Balancer',
      'Student Progress & Exam Performance Prediction Engine',
    ],
  };

  return `
    <div class="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-lg no-print select-none">
      <div class="relative overflow-hidden w-full max-w-xl rounded-3xl bg-gradient-to-br from-[#0f1435] via-[#151c4a] to-[#0a102b] text-white border-2 border-cyan-400/60 shadow-[0_0_80px_rgba(6,182,212,0.45)] p-6 sm:p-7 space-y-5 animate-modal-pop">
        <div class="pointer-events-none absolute -top-24 -left-16 w-60 h-60 rounded-full bg-violet-600/30 blur-3xl"></div>
        <div class="pointer-events-none absolute -bottom-24 -right-16 w-60 h-60 rounded-full bg-cyan-500/25 blur-3xl"></div>

        <div class="relative z-10 flex items-center gap-3.5">
          <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-400 to-violet-600 p-0.5 shadow-[0_0_25px_rgba(56,189,248,0.6)] shrink-0">
            <div class="w-full h-full rounded-[14px] bg-[#0c122f] flex items-center justify-center text-xl">
              🚀
            </div>
          </div>
          <div>
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-cyan-500 to-violet-600 text-[10px] font-extrabold uppercase tracking-wider text-white">Mandatory System Update</span>
              <span class="text-xs font-mono text-cyan-300 font-bold">v${esc(meta.versionName)}</span>
            </div>
            <h3 class="font-display text-lg sm:text-xl font-extrabold text-white tracking-tight mt-0.5">${esc(meta.title)}</h3>
          </div>
        </div>

        <div class="relative z-10 p-3.5 rounded-2xl bg-cyan-950/40 border border-cyan-400/30 text-xs text-cyan-100/90 leading-relaxed space-y-1">
          <p class="font-bold text-white flex items-center gap-1.5">
            <span>⚡</span>
            <span>Zero-Redownload In-App Update Active</span>
          </p>
          <p>This update installs automatically inside the app. No need to visit the website or redownload the APK/EXE. Your attendance, data, and active school session remain completely preserved.</p>
        </div>

        <div class="relative z-10 space-y-2">
          <h4 class="text-xs font-display font-bold uppercase tracking-wider text-cyan-300">What's New in this Release:</h4>
          <div class="space-y-1.5">
            ${meta.releaseNotes
              .map(
                (n) => `
              <div class="flex items-start gap-2 text-xs text-indigo-100/90">
                <span class="text-cyan-400 font-bold shrink-0">✓</span>
                <span>${esc(n)}</span>
              </div>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="relative z-10 space-y-2 pt-1 border-t border-white/10">
          <h4 class="text-xs font-display font-bold uppercase tracking-wider text-indigo-300">Coming Soon in Next Releases:</h4>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-indigo-200/80">
            ${meta.futureFeatures
              .map(
                (f) => `
              <div class="flex items-center gap-1.5 p-2 rounded-xl bg-white/[0.03] border border-white/5">
                <span class="text-violet-400">✦</span>
                <span class="truncate">${esc(f)}</span>
              </div>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="relative z-10 pt-2">
          ${
            state.appUpdating
              ? `<div class="space-y-2">
                  <div class="flex items-center justify-between text-xs font-bold text-cyan-200">
                    <span data-app-update-status>Applying update &amp; reloading app...</span>
                    <span class="spinner-ring w-4 h-4 text-cyan-300"></span>
                  </div>
                  <div class="w-full h-3 rounded-full bg-white/10 overflow-hidden">
                    <div class="h-full rounded-full bg-gradient-to-r from-cyan-400 via-violet-500 to-fuchsia-500 animate-pulse w-full"></div>
                  </div>
                </div>`
              : `<button
                  type="button"
                  data-action="perform-in-app-update"
                  class="install-aura-btn w-full h-12 px-6 rounded-2xl bg-gradient-to-r from-[#0891b2] via-[#6366f1] to-[#9333ea] hover:brightness-110 text-white border border-cyan-300/60 font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-transform hover:scale-[1.02] shadow-[0_0_30px_rgba(56,189,248,0.5)]"
                >
                  <span>✨</span>
                  <span>Update Now &amp; Sync Portal</span>
                </button>`
          }
        </div>
      </div>
    </div>
  `;
}

function renderInstallApkModal(state: PortalState): string {
  const updateModal = renderMandatoryAppUpdateModal(state);
  if (updateModal) return updateModal;
  if (!state.installApkModalOpen || isMobileOrAndroidClient()) return '';
  const dl = state.installDownloadState;
  const logo=`<img src="${esc(ASSETS.logo)}" alt="" class="install-logo">`;
  const platform=(desktop:boolean)=>{
    const file=desktop?'MarkIt-Setup-x64.exe':'MarkIt.apk';
    const size=formatCourseBytes(desktop?dl.desktopSizeBytes||793944:state.apkReleaseInfo.sizeBytes||2574186);
    return `<article class="platform ${desktop?'windows':'android'}">
      <header><span>${desktop?'Windows':'Android'}</span><small>${esc(size)}</small></header>
      <div class="showcase" aria-hidden="true">
        <div class="mock-device"><div class="mock-screen">
          <div class="mock-brand">${logo} MarkIt</div>
          <div class="mock-report"><b>Attendance</b><i></i><div>${[45,70,60,80,68,96,85].map(n=>`<u style="height:${n}%"></u>`).join('')}</div></div>
        </div></div>
      </div>
      <h3>${desktop?'MarkIt Desktop':'MarkIt Mobile'}</h3>
      <p>${desktop?'Windows 10 or 11 · 64-bit':'Android 8.0 or later'}</p>
      <div class="install-note">${desktop?'Open the online installer and follow Setup. This installer is unsigned.':'Open the APK on your phone, choose Install and sign in with your school ID.'}</div>
      <a href="/downloads/${file}" download="${file}">${icon('download','w-4 h-4')} Download ${desktop?'Setup EXE':'Android APK'}</a>
      <small>${file}</small>
    </article>`;
  };
  return `<div class="campus-overlay fixed inset-0 z-[100] flex items-center justify-center p-3">
    <section role="dialog" aria-modal="true" aria-label="Install MarkIt" class="install-picker">
      <header>${logo}<div><h2>Install MarkIt</h2><p>Choose the device you want to use.</p></div>
      <button type="button" data-action="close-install-apk-modal" aria-label="Close">${icon('close','w-5 h-5')}</button></header>
      <div class="platforms">${platform(false)}${platform(true)}</div>
      <footer>${icon('shield','w-4 h-4')} Both apps connect to your school online. Internet required.</footer>
    </section></div>`;
}


export function renderSubscriptionCheckoutPage(state: PortalState): string {
  const pricing = getEffectiveLandingPricing(state);
  const saas = pricing.saasConfig;
  const platformBank = saas.platformBank || DEFAULT_SAAS_LANDING_CONFIG.platformBank!;
  const planType = state.subPlanType || 'monthly';
  const parsedStudents = Math.max(0, Math.round(Number(state.subStudentCount) || 0));
  const parsedTeachers = Math.max(0, Math.round(Number(state.subTeacherCount) || 0));
  const includeHxAI = Boolean(state.subIncludeHxAI);
  const appliedDiscountPct =
    planType === 'yearly' && state.subAppliedVoucher ? state.subAppliedVoucher.discountPercent : 0;
  const quote = calculateSaasSubscriptionQuote(
    planType,
    parsedStudents,
    pricing.pricingFormula,
    includeHxAI,
    parsedTeachers,
    appliedDiscountPct
  );
  const phoneDigits = pricing.rechargePhone.replace(/\D/g, '') || '923000000000';
  const requirePayment = Boolean(saas.requirePaymentVerification);
  const selectedPaymentMethod: CustomerPaymentMethod =
    requirePayment || state.subPaymentMethod !== 'direct_inquiry' ? 'bank_raast' : 'direct_inquiry';

  const buildSmartWhatsAppHref = (schoolLabel: string, hasPaidOrReceipt: boolean) => {
    const cleanSchool = schoolLabel.trim() || 'our school';
    const text = hasPaidOrReceipt
      ? `Assalam-o-Alaikum Admin Team, I have submitted our subscription request and payment receipt for ${cleanSchool} (${planType.toUpperCase()} · Rs. ${quote.price.toLocaleString()}). How much time will it take to activate our school portal?`
      : `Assalam-o-Alaikum Admin Team, I want to subscribe to ${saas.brandName} for ${cleanSchool}. How can I pay? Please guide me on the payment procedure and how much time it will take to activate our school portal?`;
    return `https://api.whatsapp.com/send?phone=${encodeURIComponent(phoneDigits)}&text=${encodeURIComponent(text)}`;
  };

  if (state.subSubmittedRequest) {
    const req = state.subSubmittedRequest;
    const hasReceiptOrPaid = Boolean(req.paymentVerified || req.receiptImageUrl || req.paymentReference);
    const waFollowupHref = buildSmartWhatsAppHref(req.schoolName, hasReceiptOrPaid);
    return `
      <div class="min-h-screen w-full max-w-full overflow-x-clip bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-sans flex flex-col">
        <header class="sticky top-0 z-40 w-full bg-white/95 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-white/10 px-4 sm:px-8 h-16 flex items-center justify-between gap-4 no-print">
          <button type="button" data-action="goto-home" class="flex items-center gap-2.5 min-w-0 cursor-pointer text-left">
            <div class="w-9 h-9 rounded-xl bg-[#091d4a] p-0.5 border border-amber-400/60 overflow-hidden shrink-0">
              <img src="${ASSETS.logo}" alt="${esc(saas.brandName)} Logo" class="w-full h-full object-cover rounded-lg" />
            </div>
            <span class="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate">${esc(saas.brandName)}</span>
          </button>
          <button type="button" data-action="goto-home" class="h-9 px-3.5 rounded-xl bg-[#0a2463] dark:bg-amber-400 text-white dark:text-[#071947] text-xs font-bold cursor-pointer">
            Back to Home
          </button>
        </header>

        <main class="flex-1 max-w-2xl w-full mx-auto px-4 py-10 sm:py-16">
          <div class="card-surface p-6 sm:p-8 space-y-5 border-2 ${req.paymentVerified ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20' : 'border-[#0a2463]/30 dark:border-amber-400/40'}">
            <div class="flex items-start gap-3">
              <div class="w-11 h-11 rounded-2xl ${req.paymentVerified ? 'bg-emerald-600 text-white' : 'bg-[#0a2463] text-amber-300'} flex items-center justify-center shrink-0">
                ${icon('check-circle', 'w-6 h-6')}
              </div>
              <div class="min-w-0 space-y-1">
                <span class="inline-block px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase ${req.paymentVerified ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-900 dark:bg-amber-400/20 dark:text-amber-300'}">
                  ${req.paymentVerified ? 'Payment Receipt &amp; Order Sent (Verified)' : 'Request Sent to Onboarding Desk'}
                </span>
                <h1 class="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">Campus Request Delivered</h1>
                <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Our official onboarding desk has received your request${req.receiptImageUrl ? ' along with your payment receipt screenshot' : ''} in the verification queue.
                </p>
              </div>
            </div>

            <div class="p-4 rounded-2xl bg-[#0a2463] text-white border border-amber-400/60 space-y-2.5 shadow-md">
              <p class="font-display text-sm sm:text-base font-extrabold text-amber-300">
                Our Admin Team Will Contact You Within 24 Hours
              </p>
              <p class="text-xs text-slate-100 leading-relaxed">
                Contact With Admin directly on WhatsApp to ask activation time or payment guidance:
              </p>
              <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div class="flex items-center gap-2 font-mono text-sm font-bold text-white">
                  ${whatsappAppLogoSvg('w-6 h-6 shrink-0')}
                  <span>Admin WhatsApp: ${esc(pricing.rechargePhone)}</span>
                </div>
                <a href="${waFollowupHref}" target="_blank" rel="noopener noreferrer" class="h-9 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#071947] font-bold text-xs inline-flex items-center gap-1.5 shrink-0">
                  ${whatsappAppLogoSvg('w-4 h-4 shrink-0')}
                  <span>Contact With Admin</span>
                </a>
              </div>
            </div>

            <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
              <table class="w-full text-xs text-left">
                <tbody class="divide-y divide-slate-200 dark:divide-slate-800">
                  <tr><th class="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 font-semibold text-slate-500 w-40">Request ID</th><td class="px-3.5 py-2.5 font-mono font-bold">${esc(req.id)}</td></tr>
                  <tr><th class="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 font-semibold text-slate-500">School Name</th><td class="px-3.5 py-2.5 font-bold">${esc(req.schoolName)}</td></tr>
                  <tr><th class="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 font-semibold text-slate-500">Plan &amp; Fee</th><td class="px-3.5 py-2.5 font-mono font-bold text-[#0a2463] dark:text-amber-300">${req.planType.toUpperCase()} · Rs. ${req.calculatedPrice.toLocaleString()}${req.includeHxAI ? ' (Includes HxAI)' : ' (Standard Plan)'}</td></tr>
                  <tr><th class="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 font-semibold text-slate-500">Bank / Payment</th><td class="px-3.5 py-2.5 font-bold ${req.paymentVerified ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-300'}">${req.bankUsed ? `${esc(req.bankUsed)} · ` : ''}${req.receiptImageUrl ? 'Receipt Uploaded' : req.paymentReference ? `TID: ${esc(req.paymentReference)}` : 'Pending Payment Receipt'}</td></tr>
                </tbody>
              </table>
            </div>

            ${
              req.receiptImageUrl
                ? `<div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
                    <p class="text-[11px] font-bold text-slate-600 dark:text-slate-300">Uploaded Payment Receipt Screenshot</p>
                    <img src="${esc(req.receiptImageUrl)}" alt="Payment Receipt" class="max-h-56 rounded-lg border border-slate-200 dark:border-slate-700 object-contain" />
                  </div>`
                : ''
            }

            <div class="flex flex-col sm:flex-row gap-3 pt-2">
              <button type="button" data-action="goto-home" class="flex-1 h-11 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white font-display font-bold text-xs cursor-pointer">
                Return to Home Page
              </button>
              <button type="button" data-action="reset-sub-form" class="flex-1 h-11 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
                Upload Receipt / Submit Another
              </button>
            </div>
          </div>
        </main>
        ${renderInstallApkModal(state)}
        ${renderFloatingInstallApkWidget(state)}
      </div>
    `;
  }

  const existingReq = state.subExistingRequest;
  const existingHasReceipt = Boolean(existingReq?.receiptImageUrl);
  const formHasPaidOrReceipt = Boolean(state.subReceiptImageUrl || state.subPaymentReference.trim());
  const defaultWaHref = buildSmartWhatsAppHref(state.subSchoolName || existingReq?.schoolName || '', formHasPaidOrReceipt);

  return `
    <div class="min-h-screen w-full max-w-full overflow-x-clip bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-sans flex flex-col">
      <header class="sticky top-0 z-40 w-full bg-white/95 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-white/10 px-4 sm:px-8 h-16 flex items-center justify-between gap-4 no-print">
        <button type="button" data-action="goto-home" class="flex items-center gap-2.5 min-w-0 cursor-pointer text-left">
          <div class="w-9 h-9 rounded-xl bg-[#091d4a] p-0.5 border border-amber-400/60 overflow-hidden shrink-0">
            <img src="${ASSETS.logo}" alt="${esc(saas.brandName)} Logo" class="w-full h-full object-cover rounded-lg" />
          </div>
          <span class="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate">${esc(saas.brandName)}</span>
        </button>
        <div class="flex items-center gap-2 shrink-0">
          <button type="button" data-action="goto-home" class="h-9 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            ${icon('arrow-left', 'w-3.5 h-3.5')}
            <span>Back</span>
          </button>
          <button type="button" data-action="toggle-theme" aria-label="Toggle Light/Dark Theme" class="w-9 h-9 sm:w-auto sm:px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-amber-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
            ${icon(state.theme === 'light' ? 'moon' : 'sun', 'w-4 h-4')}
            <span class="hidden sm:inline">${state.theme === 'light' ? 'Dark' : 'Light'}</span>
          </button>
          <button type="button" data-action="goto-login" class="h-9 px-3.5 rounded-xl bg-[#0a2463] dark:bg-amber-400 text-white dark:text-[#071947] text-xs font-bold cursor-pointer whitespace-nowrap">
            Login
          </button>
        </div>
      </header>

      <main class="flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-8 py-6 sm:py-12 space-y-6 sm:space-y-8">
        <div class="max-w-2xl space-y-2">
          <p class="text-xs font-bold uppercase tracking-wider text-[#0a2463] dark:text-amber-300">School Onboarding &amp; Subscription Checkout</p>
          <h1 class="font-display text-2xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">Subscribe &amp; Upload Payment Receipt</h1>
          <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Enter your school capacity, select active modules (add HxAI if required), transfer via any Pakistani bank/wallet shown below, and attach your solid receipt screenshot for official campus activation.
          </p>
        </div>

        ${
          existingReq
            ? `<div class="card-surface p-5 sm:p-6 border-2 border-amber-400 bg-amber-50/80 dark:bg-amber-950/30 space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span class="px-2.5 py-0.5 rounded bg-amber-400 text-[#071947] text-[10px] font-extrabold uppercase">Already Submitted Request Found</span>
                    <h2 class="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white mt-1">
                      ${esc(existingReq.schoolName)} (${esc(existingReq.email)})
                    </h2>
                    <p class="text-xs text-slate-700 dark:text-slate-200 mt-0.5">
                      Your request (<strong>${esc(existingReq.id)}</strong> · Rs. ${existingReq.calculatedPrice.toLocaleString()}) is already being processed by our campus onboarding desk. ${
                        existingHasReceipt
                          ? 'Your receipt picture is uploaded and under review!'
                          : 'Just upload a clear picture of your solid payment receipt below to confirm payment.'
                      }
                    </p>
                  </div>
                  <button type="button" data-action="dismiss-existing-request" class="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer shrink-0">
                    Use Different Email
                  </button>
                </div>

                ${
                  existingReq.receiptImageUrl
                    ? `<div class="p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-400 space-y-2">
                        <p class="text-xs font-bold text-emerald-700 dark:text-emerald-300">✓ Receipt Screenshot Uploaded (${esc(existingReq.bankUsed || 'Pakistani Bank')})</p>
                        <img src="${esc(existingReq.receiptImageUrl)}" alt="Uploaded Receipt" class="max-h-48 rounded-lg object-contain border border-slate-200 dark:border-slate-700" />
                      </div>`
                    : ''
                }

                <form id="existing-receipt-form" class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <div>
                    <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">Bank / Wallet Used *</label>
                    <select name="bankUsed" class="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs">
                      ${PAKISTANI_BANKS_CATALOG.map(
                        (b) => `<option value="${esc(b.label)}" ${state.subBankUsed === b.label ? 'selected' : ''}>${esc(b.label)}</option>`
                      ).join('')}
                    </select>
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">Upload Solid Receipt Picture *</label>
                    <input type="file" accept="image/*" data-existing-receipt-file class="block w-full text-[11px] text-slate-600 dark:text-slate-300 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-bold file:bg-[#0a2463] file:text-white cursor-pointer" />
                  </div>
                  <div class="flex gap-2">
                    <input type="text" name="paymentReference" value="${esc(state.subPaymentReference)}" placeholder="TID (Optional)" class="w-28 h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                    <button type="submit" ${state.busyAction === 'upload-existing-receipt' ? 'disabled' : ''} class="flex-1 h-10 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                      ${busyBtnContent(state, 'upload-existing-receipt', existingHasReceipt ? 'Update Receipt' : 'Send Receipt')}
                    </button>
                  </div>
                </form>

                <div class="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                  <span class="font-mono font-bold text-slate-800 dark:text-slate-200">Official Support WhatsApp: ${esc(pricing.rechargePhone)}</span>
                  <a href="${buildSmartWhatsAppHref(existingReq.schoolName, existingHasReceipt)}" target="_blank" rel="noopener noreferrer" class="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center gap-1.5">
                    ${whatsappAppLogoSvg('w-4 h-4 shrink-0')}
                    <span>Contact With Admin on WhatsApp</span>
                  </a>
                </div>
              </div>`
            : ''
        }

        <form id="subscribe-checkout-form" class="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
          <!-- Left Form Fields -->
          <div class="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900/95 border-2 border-[#0a2463]/15 dark:border-amber-400/25 shadow-xl p-4 sm:p-6 space-y-5">
            <!-- Section 1: Billing Cycle -->
            <div class="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#0a2463]/[0.04] via-blue-50/40 to-amber-50/40 dark:from-[#0a2463]/30 dark:via-slate-900 dark:to-slate-900 border border-[#0a2463]/20 dark:border-amber-400/30 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2.5">
                  <span class="w-6 h-6 rounded-lg bg-[#0a2463] dark:bg-amber-400 text-white dark:text-[#071947] font-display font-black text-xs flex items-center justify-center shrink-0">1</span>
                  <label class="font-display text-xs sm:text-sm font-extrabold text-[#0a2463] dark:text-amber-300">Choose Subscription Billing Cycle</label>
                </div>
                <span class="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">Yearly Saves More</span>
              </div>
              <div class="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-white/90 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 shadow-xs">
                <button type="button" data-sub-plan="monthly" class="h-11 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${planType === 'monthly' ? 'bg-gradient-to-r from-[#0a2463] to-blue-700 text-white shadow-md' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}">
                  Monthly Plan
                </button>
                <button type="button" data-sub-plan="yearly" class="h-11 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${planType === 'yearly' ? 'bg-gradient-to-r from-amber-400 to-yellow-400 text-[#071947] shadow-md' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}">
                  Yearly Plan (Voucher Eligible)
                </button>
              </div>
              ${
                planType === 'yearly'
                  ? `<div class="p-3 rounded-xl bg-white/90 dark:bg-slate-950/80 border border-amber-300/70 dark:border-amber-500/40 space-y-2 text-xs">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-bold text-[#0a2463] dark:text-amber-300">Have a Yearly Discount Voucher Code?</span>
                        ${
                          state.subAppliedVoucher
                            ? `<span class="px-2 py-0.5 rounded bg-emerald-600 text-white font-mono text-[10px] font-bold">Applied: ${esc(state.subAppliedVoucher.code)} (-${state.subAppliedVoucher.discountPercent}%)</span>`
                            : `<span class="text-[10px] font-semibold text-slate-500">Yearly Plan Only</span>`
                        }
                      </div>
                      <div class="flex items-center gap-2">
                        <input type="text" name="voucherCode" data-action="sub-voucher-input" value="${esc(state.subVoucherCode || '')}" placeholder="Enter voucher code (e.g. YEARLY20)" class="flex-1 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono uppercase" />
                        <button type="button" data-action="apply-sub-voucher" ${state.busyAction === 'apply-sub-voucher' ? 'disabled' : ''} class="h-9 px-3.5 rounded-lg bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold cursor-pointer shrink-0">
                          ${busyBtnContent(state, 'apply-sub-voucher', 'Apply Code')}
                        </button>
                      </div>
                      ${
                        state.subVoucherError
                          ? `<p class="text-[11px] font-semibold text-red-600 dark:text-red-400">${esc(state.subVoucherError)}</p>`
                          : ''
                      }
                    </div>`
                  : `<p class="text-[11px] text-slate-500 dark:text-slate-400">Starter Tier (&lt;2,000 Users): Rs. ${(pricing.pricingFormula.monthlyUnder2kPrice ?? 6000).toLocaleString()}/mo · Switch to <strong>Yearly Plan</strong> to apply Discount Vouchers.</p>`
              }
            </div>

            <!-- Section 2: School & Principal Details -->
            <div class="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-indigo-50/40 via-white to-slate-50/60 dark:from-slate-800/40 dark:via-slate-900 dark:to-slate-900 border border-indigo-200/80 dark:border-indigo-500/25 space-y-4">
              <div class="flex items-center justify-between gap-2 pb-2 border-b border-indigo-100 dark:border-white/10">
                <div class="flex items-center gap-2.5">
                  <span class="w-6 h-6 rounded-lg bg-indigo-600 text-white font-display font-black text-xs flex items-center justify-center shrink-0">2</span>
                  <p class="font-display text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">School &amp; Principal Details</p>
                </div>
                <span class="text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">Required Campus Info</span>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div class="space-y-1 min-w-0">
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300">School / Academy Name *</label>
                  <input type="text" name="schoolName" required value="${esc(state.subSchoolName)}" placeholder="e.g. Al-Madina Public School" class="w-full h-11 px-3.5 rounded-xl border border-indigo-200/90 dark:border-slate-700 focus:border-[#0a2463] dark:focus:border-amber-400 focus:outline-none bg-white dark:bg-slate-950 text-xs transition-colors" />
                </div>
                <div class="space-y-1 min-w-0">
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300">Principal / Owner Name *</label>
                  <input type="text" name="principalName" required value="${esc(state.subPrincipalName)}" placeholder="e.g. Mr. Tariq Mahmood" class="w-full h-11 px-3.5 rounded-xl border border-indigo-200/90 dark:border-slate-700 focus:border-[#0a2463] dark:focus:border-amber-400 focus:outline-none bg-white dark:bg-slate-950 text-xs transition-colors" />
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div class="space-y-1 min-w-0">
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300">Official Email Address *</label>
                  <input type="email" name="email" data-action="sub-email-lookup" required value="${esc(state.subEmail)}" placeholder="e.g. principal@school.edu.pk" class="w-full h-11 px-3.5 rounded-xl border border-indigo-200/90 dark:border-slate-700 focus:border-[#0a2463] dark:focus:border-amber-400 focus:outline-none bg-white dark:bg-slate-950 text-xs transition-colors" />
                </div>
                <div class="space-y-1 min-w-0">
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300">WhatsApp / Contact Number *</label>
                  <input type="tel" name="phone" required value="${esc(state.subPhone)}" placeholder="e.g. 0300 1234567" class="w-full h-11 px-3.5 rounded-xl border border-indigo-200/90 dark:border-slate-700 focus:border-[#0a2463] dark:focus:border-amber-400 focus:outline-none bg-white dark:bg-slate-950 text-xs font-mono transition-colors" />
                </div>
              </div>

              <div class="space-y-1">
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300">City &amp; Campus Address *</label>
                <input type="text" name="location" required value="${esc(state.subLocation)}" placeholder="e.g. Satellite Town, Rawalpindi" class="w-full h-11 px-3.5 rounded-xl border border-indigo-200/90 dark:border-slate-700 focus:border-[#0a2463] dark:focus:border-amber-400 focus:outline-none bg-white dark:bg-slate-950 text-xs transition-colors" />
              </div>
            </div>

            <!-- Section 3: Campus Capacity (Students + Teachers = Total Billable Users) -->
            <div class="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-sky-50/60 via-white to-blue-50/40 dark:from-blue-950/30 dark:via-slate-900 dark:to-slate-900 border border-sky-200/90 dark:border-sky-500/30 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-sky-100 dark:border-white/10">
                <div class="flex items-center gap-2.5">
                  <span class="w-6 h-6 rounded-lg bg-sky-600 text-white font-display font-black text-xs flex items-center justify-center shrink-0">3</span>
                  <p class="font-display text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">Campus Capacity (Students + Teachers = Total Users)</p>
                </div>
                <span class="font-mono text-[11px] font-bold text-[#0a2463] dark:text-amber-300 tabular-nums" data-sub-live-capacity-pill>
                  ${parsedStudents.toLocaleString()} Students + ${parsedTeachers.toLocaleString()} Teachers = ${(parsedStudents + parsedTeachers).toLocaleString()} Users
                </span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div class="space-y-1 min-w-0">
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300">Total Students in School *</label>
                  <input type="number" name="studentCount" data-action="sub-students-input" min="1" required value="${esc(state.subStudentCount)}" placeholder="e.g. 4999" class="w-full h-11 px-3.5 rounded-xl border border-sky-200 dark:border-slate-700 focus:border-sky-600 dark:focus:border-amber-400 focus:outline-none bg-white dark:bg-slate-950 text-xs font-mono font-bold transition-colors" />
                </div>
                <div class="space-y-1 min-w-0">
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300">Total Teachers &amp; Staff (Counted as Users) *</label>
                  <input type="number" name="teacherCount" data-action="sub-teachers-input" min="0" required value="${esc(state.subTeacherCount)}" placeholder="e.g. 300" class="w-full h-11 px-3.5 rounded-xl border border-sky-200 dark:border-slate-700 focus:border-sky-600 dark:focus:border-amber-400 focus:outline-none bg-white dark:bg-slate-950 text-xs font-mono font-bold transition-colors" />
                </div>
              </div>
            </div>

            <!-- Section 4: Modules -->
            <div class="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-emerald-50/40 via-white to-teal-50/40 dark:from-emerald-950/20 dark:via-slate-900 dark:to-slate-900 border border-emerald-200/80 dark:border-emerald-500/25 space-y-3.5">
              <div class="flex items-center justify-between gap-2 pb-2 border-b border-emerald-100 dark:border-white/10">
                <div class="flex items-center gap-2.5">
                  <span class="w-6 h-6 rounded-lg bg-emerald-600 text-white font-display font-black text-xs flex items-center justify-center shrink-0">4</span>
                  <p class="font-display text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">Select Modules You Need (Live Active Features)</p>
                </div>
                <span class="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">All Core Modules Included</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${SUBSCRIPTION_MODULE_CHOICES.map((mod) => {
                  const checked = state.subSelectedModules.includes(mod);
                  return `
                  <label class="flex items-start gap-2.5 p-3 rounded-xl border-2 ${checked ? 'border-[#0a2463] dark:border-amber-400 bg-blue-50/70 dark:bg-slate-800/80 shadow-xs' : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-slate-300'} text-xs cursor-pointer transition-all">
                    <input type="checkbox" data-sub-module="${esc(mod)}" ${checked ? 'checked' : ''} class="mt-0.5 w-4 h-4 rounded text-[#0a2463] shrink-0" />
                    <span class="text-slate-800 dark:text-slate-100 font-medium leading-snug">${esc(mod)}</span>
                  </label>`;
                }).join('')}
              </div>

              <label class="flex items-start gap-3 p-3.5 rounded-2xl border-2 ${includeHxAI ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 shadow-xs' : 'border-amber-300/70 dark:border-slate-700 bg-amber-50/30 dark:bg-slate-950 hover:border-amber-400'} cursor-pointer transition-all">
                <input type="checkbox" data-sub-hxai-toggle ${includeHxAI ? 'checked' : ''} class="mt-0.5 w-4 h-4 rounded text-emerald-600 shrink-0" />
                <div class="min-w-0 flex-1 text-xs">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="font-display font-bold text-slate-900 dark:text-white">Add HxAI Smart School Assistant</span>
                    <span class="px-2 py-0.5 rounded bg-emerald-600 text-white font-mono text-[10px] font-bold">
                      ${planType === 'yearly' ? '+Rs. 10,000 / year' : '+Rs. 1,000 / month'}
                    </span>
                  </div>
                  <p class="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">Includes Teacher AI Quiz Builder, Voice-to-Bullets Diary Formatter &amp; Principal PDF/Excel Analytics. Uncheck for standard subscription price.</p>
                </div>
              </label>
            </div>

            <!-- Section 5: Notes -->
            <div class="p-4 sm:p-5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/35 border border-slate-200 dark:border-slate-700/80 space-y-2">
              <div class="flex items-center gap-2.5">
                <span class="w-6 h-6 rounded-lg bg-slate-700 dark:bg-slate-600 text-white font-display font-black text-xs flex items-center justify-center shrink-0">5</span>
                <label class="font-display text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">Custom Requirements / Notes</label>
              </div>
              <textarea name="notes" rows="3" placeholder="e.g. Need JazzCash/Meezan fee integration, custom campus branding, multi-campus setup..." class="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:border-[#0a2463] dark:focus:border-amber-400 focus:outline-none bg-white dark:bg-slate-950 text-xs transition-colors">${esc(state.subNotes)}</textarea>
            </div>

            <!-- Section 6: Pakistani Banks Transfer + Payment Receipt Screenshot -->
            <div class="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-emerald-50/50 via-white to-amber-50/30 dark:from-emerald-950/25 dark:via-slate-900 dark:to-slate-900 border-2 border-emerald-500/35 dark:border-emerald-500/30 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-emerald-200/70 dark:border-white/10">
                <div class="flex items-center gap-2.5">
                  <span class="w-6 h-6 rounded-lg bg-emerald-600 text-white font-display font-black text-xs flex items-center justify-center shrink-0">6</span>
                  <p class="font-display text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">Pakistani Bank / Wallet Payment &amp; Receipt Screenshot</p>
                </div>
                <span class="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  All Pakistani Banks Supported
                </span>
              </div>

              <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-start gap-3.5">
                ${renderBankLogoSvg(platformBank.provider || 'easypaisa', 'w-12 h-12')}
                <div class="min-w-0 flex-1 text-xs space-y-1">
                  <p class="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Official School Markaz Account</p>
                  <p class="font-display text-sm font-extrabold text-slate-900 dark:text-white">${esc(platformBank.bankName || 'EasyPaisa Mobile Account')}</p>
                  <p class="text-slate-700 dark:text-slate-200">Account Title: <strong>${esc(platformBank.accountTitle)}</strong></p>
                  <p class="font-mono font-bold text-sm text-[#0a2463] dark:text-amber-300 select-all">Account / Mobile: ${esc(platformBank.accountNumber)}</p>
                  ${platformBank.iban ? `<p class="font-mono text-[11px] text-slate-500 select-all">IBAN: ${esc(platformBank.iban)}</p>` : ''}
                  ${platformBank.instructions ? `<p class="text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">${esc(platformBank.instructions)}</p>` : ''}
                </div>
              </div>

              <div class="grid grid-cols-1 ${!requirePayment ? 'sm:grid-cols-2' : ''} gap-2">
                <button type="button" data-sub-paymethod="bank_raast" class="p-3 rounded-xl border text-left text-xs transition-colors cursor-pointer ${selectedPaymentMethod === 'bank_raast' ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 font-bold text-emerald-900 dark:text-emerald-200' : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}">
                  <span class="block font-bold">Upload Bank / Wallet Receipt</span>
                  <span class="block text-[10px] opacity-80">EasyPaisa, JazzCash, Raast, Meezan, HBL, UBL...</span>
                </button>
                ${
                  !requirePayment
                    ? `<button type="button" data-sub-paymethod="direct_inquiry" class="p-3 rounded-xl border text-left text-xs transition-colors cursor-pointer ${selectedPaymentMethod === 'direct_inquiry' ? 'border-[#0a2463] dark:border-amber-400 bg-blue-50/70 dark:bg-slate-800 font-bold text-[#0a2463] dark:text-amber-300' : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}">
                        <span class="block font-bold">Send Request First (Pay Later)</span>
                        <span class="block text-[10px] opacity-80">Our support team guides you on WhatsApp</span>
                      </button>`
                    : ''
                }
              </div>

              ${
                selectedPaymentMethod !== 'direct_inquiry'
                  ? `<div class="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3.5 text-xs">
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div class="space-y-1">
                          <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-200">Select Your Pakistani Bank / Wallet *</label>
                          <select name="bankUsed" data-action="sub-bank-select" class="w-full h-10 px-2.5 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-950 text-xs font-semibold">
                            ${PAKISTANI_BANKS_CATALOG.map(
                              (b) => `<option value="${esc(b.label)}" ${state.subBankUsed === b.label ? 'selected' : ''}>${esc(b.label)}</option>`
                            ).join('')}
                          </select>
                        </div>
                        <div class="space-y-1">
                          <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-200">Transaction ID / Reference (Required) *</label>
                          <input type="text" name="paymentReference" required value="${esc(state.subPaymentReference)}" placeholder="e.g. TID-98234109" class="w-full h-10 px-3 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-950 text-xs font-mono font-bold" />
                        </div>
                      </div>

                      ${
                        state.subBankUsed.includes('Other') || state.subBankUsed.includes('SadaPay')
                          ? `<div class="space-y-2 p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-400 dark:border-emerald-600 shadow-xs">
                              <div class="flex items-center justify-between gap-2">
                                <label class="block text-[11px] font-bold text-slate-800 dark:text-slate-100">
                                  Specify Exact Bank / Wallet Name *
                                </label>
                                <span class="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">Any Pakistani Bank / Wallet</span>
                              </div>
                              <input
                                type="text"
                                name="customBankName"
                                data-action="sub-custom-bank-name"
                                required
                                value="${esc(state.subCustomBankName || '')}"
                                list="pk-custom-banks-list"
                                placeholder="Type or click suggestion: e.g. SadaPay, NayaPay, JS Bank..."
                                class="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
                              />
                              <datalist id="pk-custom-banks-list">
                                <option value="SadaPay">
                                <option value="NayaPay">
                                <option value="Bank Alfalah">
                                <option value="Faysal Bank">
                                <option value="Allied Bank (ABL)">
                                <option value="The Bank of Punjab (BOP)">
                                <option value="JS Bank">
                                <option value="Askari Bank">
                                <option value="Standard Chartered Pakistan">
                                <option value="Soneri Bank">
                                <option value="Dubai Islamic Bank">
                                <option value="Al Baraka Bank">
                                <option value="FINCA Microfinance">
                                <option value="U Microfinance Bank">
                                <option value="Mobilink Microfinance Bank">
                                <option value="Telenor Microfinance Bank">
                              </datalist>
                              <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
                                <span class="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">Click to Pick:</span>
                                ${['SadaPay', 'NayaPay', 'Bank Alfalah', 'Faysal Bank', 'ABL', 'BOP', 'JS Bank', 'Askari Bank', 'Standard Chartered']
                                  .map(
                                    (bankItem) => `
                                  <button type="button" data-action="pick-bank-suggestion" data-bank-name="${esc(bankItem)}" class="px-2 py-0.5 rounded-md bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold cursor-pointer transition-colors">
                                    + ${esc(bankItem)}
                                  </button>`
                                  )
                                  .join('')}
                              </div>
                            </div>`
                          : ''
                      }

                      <div class="p-3.5 rounded-xl bg-white dark:bg-slate-900 border-2 border-dashed ${state.subReceiptImageUrl ? 'border-emerald-500' : 'border-amber-400 dark:border-amber-600'} space-y-2.5">
                        <div class="flex items-center justify-between gap-2">
                          <label class="block text-[11px] font-extrabold text-slate-800 dark:text-slate-100">
                            Upload Payment Receipt Screenshot (Strictly Required) *
                          </label>
                          <span class="text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded">
                            Auto Compressed &amp; Scanned
                          </span>
                        </div>
                        <input type="file" accept="image/*" data-sub-receipt-file ${state.subReceiptImageUrl ? '' : 'required'} class="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-600 file:text-white cursor-pointer" />
                        
                        ${
                          state.subReceiptImageUrl
                            ? `<div class="space-y-3 pt-1">
                                <div class="flex items-center justify-between text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                  <span class="flex items-center gap-1.5">
                                    <span>✓</span> Receipt Attached &amp; Compressed (~150KB)
                                  </span>
                                  <button type="button" data-action="clear-sub-receipt" class="text-rose-600 font-bold hover:underline cursor-pointer">Remove &amp; Re-upload</button>
                                </div>
                                <img src="${esc(state.subReceiptImageUrl)}" alt="Receipt Preview" class="max-h-48 rounded-xl border border-slate-200 dark:border-slate-700 object-contain mx-auto shadow-xs" />
                                
                                <!-- Computerized Digitized Record Preview -->
                                <div class="p-3.5 rounded-xl bg-slate-950 text-white border border-emerald-500/50 space-y-2 shadow-sm">
                                  <div class="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                                    <span class="flex items-center gap-1.5 text-emerald-400 font-bold text-xs">
                                      <span>⚡</span> Computerized Verified Receipt Record
                                    </span>
                                    <span class="text-[10px] text-amber-300 font-mono font-bold">Stored In Secure DB</span>
                                  </div>
                                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                                    <div>
                                      <span class="text-slate-400 block text-[10px]">Scanned / Entered TID:</span>
                                      <span class="font-mono font-bold text-amber-300 truncate block">${esc(state.subPaymentReference || 'TID Pending Entry')}</span>
                                    </div>
                                    <div>
                                      <span class="text-slate-400 block text-[10px]">Payable Plan Fee:</span>
                                      <span class="font-mono font-bold text-white block">Rs. ${quote.price.toLocaleString()}</span>
                                    </div>
                                    <div>
                                      <span class="text-slate-400 block text-[10px]">Bank / Wallet Used:</span>
                                      <span class="font-semibold text-slate-200 truncate block">${esc(state.subCustomBankName || state.subBankUsed)}</span>
                                    </div>
                                    <div>
                                      <span class="text-slate-400 block text-[10px]">Data Retention:</span>
                                      <span class="text-emerald-300 font-semibold block">Preserved until Admin review</span>
                                    </div>
                                  </div>
                                </div>
                              </div>`
                            : `<p class="text-[10px] text-slate-500 dark:text-slate-400">
                                Please attach your transaction screenshot. It is automatically compressed to save space and scanned into computerized record for instant activation.
                              </p>`
                        }
                      </div>

                      <label class="flex items-start gap-2.5 cursor-pointer text-[11px] text-slate-700 dark:text-slate-200">
                        <input
                          type="checkbox"
                          name="paymentConfirmed"
                          data-action="sub-pay-confirmed"
                          ${state.subPaymentConfirmed ? 'checked' : ''}
                          required
                          class="mt-0.5 w-4 h-4 rounded text-emerald-600 shrink-0"
                        />
                        <span>I confirm this payment has been sent for the quoted subscription amount and the screenshot above is authentic.</span>
                      </label>
                    </div>`
                  : `<p class="text-[11px] text-slate-500 dark:text-slate-400">Your request will be sent to the campus onboarding desk directly. You can upload your payment receipt screenshot anytime using the same email or WhatsApp us below.</p>`
              }
            </div>
          </div>

          <!-- Right Summary & Contact With Admin -->
          <div class="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
            <div class="rounded-3xl bg-gradient-to-br from-[#091d4a] via-[#13368a] to-[#0a2463] text-white border border-amber-400/50 shadow-2xl p-5 sm:p-6 space-y-5">
              <div class="space-y-1 border-b border-white/15 pb-4">
                <p class="text-[11px] font-bold uppercase tracking-wider text-amber-300">Subscription Quote Summary</p>
                <h2 class="font-display text-xl font-extrabold text-white">${planType === 'yearly' ? 'Yearly Subscription Plan' : 'Monthly Subscription Plan'}</h2>
              </div>

              <div class="space-y-3">
                <div class="flex items-baseline justify-between gap-2 flex-wrap">
                  <span class="text-xs text-slate-200">Total Estimated Fee</span>
                  <div class="text-right">
                    <span class="font-display text-3xl sm:text-4xl font-black text-white tabular-nums" data-sub-live-price>Rs. ${quote.price.toLocaleString()}</span>
                    <span class="text-xs text-amber-300 font-semibold"> / ${planType === 'yearly' ? 'year' : 'month'}</span>
                  </div>
                </div>

                <div class="p-3.5 rounded-2xl bg-white/10 border border-white/15 space-y-1.5 text-xs">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-slate-200">Entered Students</span>
                    <span class="font-mono font-bold text-amber-300 tabular-nums" data-sub-live-students>${parsedStudents > 0 ? parsedStudents.toLocaleString() : 'Not entered yet'}</span>
                  </div>
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-slate-200">Entered Teachers &amp; Staff</span>
                    <span class="font-mono font-bold text-amber-300 tabular-nums" data-sub-live-teachers>${parsedTeachers > 0 ? parsedTeachers.toLocaleString() : '0'}</span>
                  </div>
                  <div class="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                    <span class="text-white font-bold">Total Campus Users</span>
                    <span class="font-mono font-bold text-emerald-300 tabular-nums text-sm" data-sub-live-total-users>${(parsedStudents + parsedTeachers) > 0 ? (parsedStudents + parsedTeachers).toLocaleString() : '0'}</span>
                  </div>
                  <div class="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                    <span class="text-slate-200">Standard Plan Base</span>
                    <span class="font-mono font-bold text-white tabular-nums" data-sub-live-base>Rs. ${quote.basePrice.toLocaleString()}</span>
                  </div>
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-slate-200">HxAI Smart Add-On</span>
                    <span class="font-mono font-bold ${includeHxAI ? 'text-emerald-300' : 'text-slate-300'} tabular-nums" data-sub-live-hxai>${includeHxAI ? `+Rs. ${quote.hxaiFee.toLocaleString()}` : 'Not Selected (Rs. 0)'}</span>
                  </div>
                  ${
                    quote.discountAmount > 0
                      ? `<div class="flex items-center justify-between gap-2 pt-1 border-t border-white/10 text-emerald-300 font-bold">
                          <span>Yearly Voucher (${esc(state.subAppliedVoucher?.code || 'APPLIED')} · -${quote.discountPercent}%)</span>
                          <span class="font-mono tabular-nums">-Rs. ${quote.discountAmount.toLocaleString()}</span>
                        </div>`
                      : ''
                  }
                  <div class="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                    <span class="text-slate-200">Pricing Tier</span>
                    <span class="font-semibold text-white text-right" data-sub-live-tier>${esc(quote.tierLabel)}</span>
                  </div>
                </div>
              </div>

              <button type="submit" ${state.busyAction === 'submit-customer-request' ? 'disabled' : ''} class="w-full h-12 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] font-display font-extrabold text-xs inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-transform hover:scale-[1.01]">
                <span>${busyBtnContent(state, 'submit-customer-request', 'Submit School Onboarding Request')}</span>
                ${icon('send', 'w-4 h-4')}
              </button>

              <div class="p-4 rounded-2xl bg-white/10 border border-emerald-400/50 space-y-2.5 text-xs">
                <p class="font-display font-bold text-amber-300 flex items-center gap-2">
                  ${whatsappAppLogoSvg('w-5 h-5 shrink-0')}
                  <span>Contact With Admin (WhatsApp &amp; Email)</span>
                </p>
                <p class="text-[11px] text-slate-100 leading-relaxed">
                  Need payment steps or want to know activation time? Click below to message our official onboarding team directly with a pre-filled inquiry:
                </p>
                <a href="${defaultWaHref}" target="_blank" rel="noopener noreferrer" class="w-full h-10 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#071947] font-display font-extrabold text-xs inline-flex items-center justify-center gap-2 shadow-sm">
                  ${whatsappAppLogoSvg('w-4 h-4 shrink-0')}
                  <span>Chat With Admin: ${esc(pricing.rechargePhone)}</span>
                </a>
                <a href="mailto:${encodeURIComponent(pricing.contactEmail)}" class="text-slate-200 hover:text-amber-300 transition-colors inline-flex items-center gap-2 break-all text-[11px] font-mono pt-1">
                  ${emailAppLogoSvg('w-4 h-4 shrink-0')}
                  <span>${esc(pricing.contactEmail)}</span>
                </a>
              </div>
            </div>
          </div>
        </form>
      </main>
      ${renderInstallApkModal(state)}
      ${renderFloatingInstallApkWidget(state)}
    </div>
  `;
}

export function renderSchoolMarkazLanding(state: PortalState): string {
  const pricing = getEffectiveLandingPricing(state);
  const saas = pricing.saasConfig;
  const monthlyPrice = pricing.monthlyPrice;
  const yearlyPrice = pricing.yearlyPrice;
  const annualAtMonthlyRate = monthlyPrice * 12;
  const savingsPct =
    annualAtMonthlyRate > yearlyPrice && annualAtMonthlyRate > 0
      ? Math.round(((annualAtMonthlyRate - yearlyPrice) / annualAtMonthlyRate) * 100)
      : 0;
  const phoneDigits = pricing.rechargePhone.replace(/\D/g, '') || '923000000000';

  const effectiveLogo = state.schoolLogo || (typeof localStorage !== 'undefined' ? localStorage.getItem('markit_custom_school_logo') : null) || ASSETS.logo;

  return `
    <div class="min-h-screen w-full max-w-full overflow-x-clip bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-sans selection:bg-amber-400 selection:text-slate-950 relative transition-colors duration-200">
      <div class="hidden sm:block absolute top-0 left-1/4 w-[520px] h-[520px] rounded-full bg-blue-500/10 dark:bg-blue-600/15 blur-[140px] pointer-events-none"></div>
      <div class="hidden sm:block absolute top-1/3 right-0 w-[460px] h-[460px] rounded-full bg-indigo-500/10 dark:bg-indigo-600/15 blur-[140px] pointer-events-none"></div>

      <!-- Top Header / Navbar -->
      <header class="sticky top-0 z-40 w-full bg-white/90 dark:bg-slate-950/85 backdrop-blur-md border-b border-slate-200 dark:border-white/10 px-2 sm:px-8 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-8 no-print">
        <a href="/" class="flex items-center gap-2 min-w-0 shrink-0">
          <div class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-[#091d4a] to-[#13368a] p-0.5 border border-amber-400/60 shadow-md flex items-center justify-center shrink-0">
            <img src="${esc(effectiveLogo)}" alt="${esc(saas.brandName)} Logo" class="w-full h-full object-cover rounded-lg" />
          </div>
          <span class="font-display text-sm sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white truncate max-w-[110px] sm:max-w-none">${esc(saas.brandName)}</span>
        </a>

        <nav class="hidden md:flex items-center gap-4 lg:gap-6 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <a href="#features" class="hover:text-[#0a2463] dark:hover:text-amber-300 transition-colors whitespace-nowrap shrink-0">Features</a>
          <a href="#modules" class="hover:text-[#0a2463] dark:hover:text-amber-300 transition-colors whitespace-nowrap shrink-0">Modules</a>
          <a href="#modules" class="hover:text-[#0a2463] dark:hover:text-amber-300 transition-colors whitespace-nowrap shrink-0">Exam &amp; OCR</a>
          <a href="#reviews" class="hover:text-[#0a2463] dark:hover:text-amber-300 transition-colors whitespace-nowrap shrink-0">Reviews</a>
          <a href="#subscribe-card" class="hover:text-[#0a2463] dark:hover:text-amber-300 transition-colors whitespace-nowrap shrink-0">Get School Portal</a>
          <a href="#contact" class="hover:text-[#0a2463] dark:hover:text-amber-300 transition-colors whitespace-nowrap shrink-0">Contact</a>
        </nav>

        <div class="flex items-center gap-1 sm:gap-2.5 shrink-0">
          <button
            type="button"
            data-action="toggle-theme"
            aria-label="Toggle Light/Dark Theme"
            class="w-8 h-8 sm:w-auto sm:h-10 sm:px-3 rounded-xl border border-slate-200 dark:border-white/20 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-amber-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            ${icon(state.theme === 'light' ? 'moon' : 'sun', 'w-3.5 h-3.5 sm:w-4 sm:h-4')}
            <span class="hidden lg:inline">${state.theme === 'light' ? 'Dark' : 'Light'}</span>
          </button>
          <button type="button" data-action="goto-login" class="h-8 sm:h-10 px-2.5 sm:px-4 rounded-xl border border-slate-200 dark:border-white/20 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-[11px] sm:text-xs font-bold text-slate-800 dark:text-white transition-colors cursor-pointer whitespace-nowrap">
            Login
          </button>
          <button type="button" data-action="open-school-markaz-demo" class="h-8 sm:h-10 px-2.5 sm:px-5 rounded-xl bg-[#0a2463] dark:bg-amber-400 hover:bg-[#13368a] dark:hover:bg-amber-300 text-white dark:text-[#071947] font-display font-extrabold text-[10px] sm:text-xs shadow-md transition-transform hover:scale-[1.03] cursor-pointer whitespace-nowrap">
            <span class="sm:hidden">Demo</span>
            <span class="hidden sm:inline">Create Demo Account</span>
          </button>
        </div>
      </header>

      ${renderSchoolMarkazDemoModal(state)}
      ${renderInstallApkModal(state)}
      ${renderModuleLaunchPopupModal(state)}
      ${renderFloatingInstallApkWidget(state)}

      <!-- Hero Section -->
      <main class="relative z-10 max-w-7xl mx-auto px-3.5 sm:px-8 pt-8 sm:pt-12 pb-16 sm:pb-20 space-y-16 sm:space-y-24">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div class="lg:col-span-7 space-y-5 min-w-0">
            <p class="text-xs font-bold tracking-wide text-[#0a2463] dark:text-amber-300 uppercase">
              ${esc(saas.brandSubtitle)} · ${esc(saas.trustLabel)}
            </p>

            <h1 class="font-display text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-slate-900 dark:text-white leading-[1.12] break-words">
              ${esc(saas.heroHeadlineStart)} <span class="text-transparent bg-clip-text bg-gradient-to-r from-[#0a2463] via-blue-600 to-emerald-600 dark:from-blue-400 dark:via-indigo-300 dark:to-amber-300">${esc(saas.heroHeadlineHighlight)}</span>
            </h1>

            <p class="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              ${esc(saas.heroSubtitle)}
            </p>

            <div class="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
              <button type="button" data-action="goto-login" class="h-12 px-5 sm:px-6 rounded-2xl bg-gradient-to-r from-[#0a2463] to-blue-700 hover:from-[#13368a] hover:to-blue-600 text-white font-display font-bold text-xs inline-flex items-center justify-center gap-2 shadow-lg transition-transform hover:scale-[1.02] cursor-pointer">
                <span>${esc(saas.primaryCtaLabel)}</span>
                ${icon('chevron-right', 'w-4 h-4 shrink-0')}
              </button>
              <button type="button" data-action="open-school-markaz-demo" class="h-12 px-5 sm:px-6 rounded-2xl bg-amber-400 hover:bg-amber-300 text-[#071947] font-display font-black text-xs inline-flex items-center justify-center gap-2 shadow-lg transition-transform hover:scale-[1.02] cursor-pointer">
                <span>${esc(saas.demoCtaLabel)}</span>
                ${icon('hxai', 'w-4 h-4 shrink-0')}
              </button>
            </div>

            <div class="p-3.5 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-white/15 shadow-xs space-y-1.5 text-xs">
              <p class="font-bold text-[#0a2463] dark:text-amber-300 flex items-center gap-1.5">
                ${icon('key', 'w-4 h-4 shrink-0')}
                <span>Login IDs &amp; Passwords Policy</span>
              </p>
              <p class="text-slate-600 dark:text-slate-300 leading-relaxed">
                Teachers and Students do not need to create accounts themselves. Your <strong>School Principal / Admin</strong> creates and gives Login IDs &amp; Passwords to all staff and students directly from the school directory.
              </p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
              <span class="px-3 py-2 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-semibold text-slate-800 dark:text-amber-300">✓ Principal Issues Staff &amp; Student IDs</span>
              <span class="px-3 py-2 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-semibold text-slate-800 dark:text-blue-300">✓ Daily Fee &amp; Bank Challans</span>
              <span class="px-3 py-2 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-semibold text-slate-800 dark:text-emerald-300">✓ Unlimited Free Demo Access</span>
            </div>
          </div>

          <!-- Right Hero Card / 3-Portal System Architecture -->
          <div class="lg:col-span-5 min-w-0">
            <div class="relative rounded-3xl bg-white dark:bg-gradient-to-br dark:from-slate-900/95 dark:via-[#0a1b3f]/95 dark:to-slate-900/95 border border-slate-200 dark:border-white/20 shadow-2xl p-4 sm:p-6 space-y-4 overflow-hidden">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-white/10">
                <div class="min-w-0">
                  <p class="text-[11px] font-bold tracking-wider text-[#0a2463] dark:text-amber-300 uppercase">Campus Architecture</p>
                  <h3 class="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-tight">Three Role-Based Portals</h3>
                </div>
                <span class="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300 shrink-0">Nursery – Class 12</span>
              </div>

              <div class="space-y-2.5">
                <div class="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-white/6 border border-indigo-100 dark:border-white/12 flex items-start gap-3">
                  <span class="w-9 h-9 rounded-xl bg-[#0a2463] text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                    ${icon('shield', 'w-4 h-4')}
                  </span>
                  <div class="min-w-0">
                    <p class="font-display text-xs font-bold text-slate-900 dark:text-white">Principal &amp; Admin Control</p>
                    <p class="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed mt-0.5">Issue staff &amp; student Login IDs, assign 1-Teacher = 1-Class incharges, generate Fee Challans, and track teacher course uploads.</p>
                  </div>
                </div>

                <div class="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-white/6 border border-emerald-100 dark:border-white/12 flex items-start gap-3">
                  <span class="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                    ${icon('classes', 'w-4 h-4')}
                  </span>
                  <div class="min-w-0">
                    <p class="font-display text-xs font-bold text-slate-900 dark:text-white">Teacher Daily Desk</p>
                    <p class="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed mt-0.5">Take 1-click daily attendance, speak lesson notes into bullets, check exam duties &amp; scan marks via OCR.</p>
                  </div>
                </div>

                <div class="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-white/6 border border-amber-200/70 dark:border-white/12 flex items-start gap-3">
                  <span class="w-9 h-9 rounded-xl bg-amber-400 text-[#071947] flex items-center justify-center shrink-0 mt-0.5">
                    ${icon('graduation', 'w-4 h-4')}
                  </span>
                  <div class="min-w-0">
                    <p class="font-display text-xs font-bold text-slate-900 dark:text-white">Student &amp; Family Portal</p>
                    <p class="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed mt-0.5">Check exam seating &amp; published results, read daily voice diary bullets, download fee vouchers &amp; submit homework photos.</p>
                  </div>
                </div>
              </div>

              <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/8 border border-slate-200 dark:border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div class="min-w-0">
                  <p class="font-bold text-slate-900 dark:text-white">Isolated Campus Data &amp; Custom Logo</p>
                  <p class="text-[11px] text-slate-500 dark:text-slate-300">Works seamlessly on Android, iOS &amp; Desktop browsers.</p>
                </div>
                <button type="button" data-action="goto-subscribe" data-plan="monthly" class="h-9 px-3.5 rounded-xl bg-[#0a2463] dark:bg-amber-400 hover:bg-[#13368a] dark:hover:bg-amber-300 text-white dark:text-[#071947] font-display font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0">
                  <span>Get School Quote</span>
                  ${icon('chevron-right', 'w-3.5 h-3.5')}
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Features Section -->
        <section id="features" class="space-y-8 sm:space-y-10 pt-2">
          <div class="text-center max-w-2xl mx-auto space-y-2.5 px-2">
            <p class="font-display font-bold text-xs uppercase tracking-wider text-[#0a2463] dark:text-blue-300">Daily School Work Made Easy</p>
            <h2 class="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">${esc(saas.featuresTitle)}</h2>
            <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300">${esc(saas.featuresSubtitle)}</p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            ${LANDING_FEATURES.map(
              (f) => `
              <div class="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 space-y-3 hover:border-[#0a2463] dark:hover:border-amber-400/50 transition-all shadow-xs min-w-0">
                <div class="w-11 h-11 rounded-2xl ${f.toneClass} flex items-center justify-center text-xl">${f.icon}</div>
                <h3 class="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">${esc(f.title)}</h3>
                <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${esc(f.desc)}</p>
              </div>`
            ).join('')}
          </div>
        </section>

        <!-- Modules Section -->
        <section id="modules" class="space-y-8 sm:space-y-10 pt-2">
          <div class="text-center max-w-2xl mx-auto space-y-2.5 px-2">
            <p class="font-display font-bold text-xs uppercase tracking-wider text-[#0a2463] dark:text-indigo-300">Detailed System Modules</p>
            <h2 class="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">${esc(saas.modulesTitle)}</h2>
            <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300">${esc(saas.modulesSubtitle)}</p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            ${LANDING_MODULES.map(
              (m) => `
              <div class="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 space-y-3 shadow-xs min-w-0">
                <span class="inline-block px-2.5 py-1 rounded ${m.badgeClass} font-bold text-[10px] uppercase">${esc(m.badge)}</span>
                <h4 class="font-display text-base font-bold text-slate-900 dark:text-white">${esc(m.title)}</h4>
                <ul class="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  ${m.bullets.map((b) => `<li>• ${esc(b)}</li>`).join('')}
                </ul>
              </div>`
            ).join('')}
          </div>
        </section>

        <!-- Get School Markaz & Payment Receipt Onboarding Card -->
        <section id="subscribe-card" class="pt-4">
          <div class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#06122d] via-[#0a2358] to-[#08183c] text-white border-2 border-amber-400/40 shadow-[0_25px_60px_-15px_rgba(7,25,71,0.6)] p-6 sm:p-10 lg:p-12">
            <!-- Background ambient lighting & accents -->
            <div class="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-amber-400/15 blur-3xl pointer-events-none"></div>
            <div class="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-blue-500/20 blur-3xl pointer-events-none"></div>
            <div class="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.06)_1px,transparent_0)] bg-[size:24px_24px] pointer-events-none opacity-50"></div>

            <div class="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div class="lg:col-span-7 space-y-4 min-w-0">
                <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300 text-[11px] font-extrabold uppercase tracking-widest shadow-xs">
                  <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                  <span>Instant Campus Onboarding &amp; Licensing</span>
                </div>

                <h2 class="font-display text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-[1.15]">
                  Activate Your School &amp; <span class="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400">Upload Payment Receipt</span>
                </h2>

                <p class="text-xs sm:text-sm text-slate-200/90 leading-relaxed max-w-xl">
                  Choose Monthly or Yearly onboarding, calculate fee by student count, transfer via any Pakistani bank or digital wallet (EasyPaisa, JazzCash, Raast, Meezan, HBL, UBL), and submit your verified receipt screenshot for instant portal activation.
                </p>

                <!-- Value Perks -->
                <div class="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-300">
                  <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/10 backdrop-blur-xs border border-white/15">
                    <span class="text-emerald-400 font-bold">✓</span> Instant Onboarding Verification
                  </span>
                  <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/10 backdrop-blur-xs border border-white/15">
                    <span class="text-amber-300 font-bold">✓</span> Raast &amp; All Pakistani Banks
                  </span>
                  <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/10 backdrop-blur-xs border border-white/15">
                    <span class="text-blue-300 font-bold">✓</span> Free Teacher Training Included
                  </span>
                </div>
              </div>

              <div class="lg:col-span-5 flex flex-col gap-3.5 min-w-0">
                <button
                  type="button"
                  data-action="goto-subscribe"
                  data-plan="monthly"
                  class="group w-full h-13 px-6 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 active:from-amber-500 active:to-yellow-500 text-[#071947] font-display font-black text-xs sm:text-sm inline-flex items-center justify-between shadow-xl hover:shadow-2xl hover:shadow-amber-400/20 transition-all duration-200 hover:scale-[1.02] cursor-pointer"
                >
                  <span class="flex items-center gap-2.5">
                    <span class="w-7 h-7 rounded-xl bg-[#071947] text-amber-300 flex items-center justify-center font-bold text-xs shadow-xs">
                      💳
                    </span>
                    <span>Buy Now / Upload Payment Receipt</span>
                  </span>
                  ${icon('chevron-right', 'w-4 h-4 shrink-0 transition-transform group-hover:translate-x-1')}
                </button>

                <a
                  href="https://api.whatsapp.com/send?phone=${encodeURIComponent(phoneDigits)}&text=${encodeURIComponent(`Assalam-o-Alaikum Admin Team, how can I pay for ${saas.brandName} and how much time will it take to activate our school portal?`)}"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="w-full h-12 px-5 rounded-2xl bg-white/10 hover:bg-white/15 active:bg-white/5 text-white border border-emerald-400/40 hover:border-emerald-400 backdrop-blur-md font-display font-bold text-xs inline-flex items-center justify-between transition-all duration-200 shadow-md group"
                >
                  <span class="flex items-center gap-2.5 min-w-0">
                    <span class="w-7 h-7 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
                      ${whatsappAppLogoSvg('w-4 h-4')}
                    </span>
                    <span class="truncate">Contact Admin (${esc(pricing.rechargePhone)})</span>
                  </span>
                  <span class="text-[10px] text-emerald-300 font-bold uppercase tracking-wider shrink-0">Online Helpdesk</span>
                </a>

                <p class="text-center text-[10px] text-slate-300/80 font-medium">
                  🛡️ Official Campus Onboarding Desk · Support in under 15 minutes
                </p>
              </div>
            </div>
          </div>
        </section>

        <!-- 7 Tester Reviews Section -->
        <section id="reviews" class="space-y-8 pt-2">
          <div class="text-center max-w-2xl mx-auto space-y-2.5 px-2">
            <p class="font-display font-bold text-xs uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Early Pilot Feedback</p>
            <h2 class="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">7 Verified School Tester Reviews</h2>
            <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300">Feedback from the 7 school administrators and staff who piloted School Markaz across daily attendance, fees, and portal workflows.</p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            ${TESTER_REVIEWS_DATA.map(
              (r) => `
              <div class="p-5 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 shadow-xs space-y-3 flex flex-col justify-between min-w-0">
                <div class="space-y-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-amber-500 text-xs tracking-wider" aria-label="5 stars">★★★★★</span>
                    <span class="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded">${esc(r.tag)}</span>
                  </div>
                  <p class="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">"${esc(r.quote)}"</p>
                </div>
                <div class="pt-2 border-t border-slate-100 dark:border-white/10">
                  <p class="font-display text-xs font-bold text-slate-900 dark:text-white truncate">${esc(r.name)}</p>
                  <p class="text-[11px] text-slate-500 dark:text-slate-400 truncate">${esc(r.role)}</p>
                </div>
              </div>`
            ).join('')}
          </div>
        </section>

        <!-- Contact Section (Original App Icons for WhatsApp & Email) -->
        <section id="contact" class="pt-4">
          <div class="rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-white/15 shadow-lg p-5 sm:p-10 space-y-6">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div class="lg:col-span-7 space-y-3 min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <p class="font-display font-bold text-xs uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Institutional Helpdesk &amp; Support</p>
                  <span class="text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <span>⚡</span> 5–15 Mins Avg Response
                  </span>
                </div>
                <h2 class="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">${esc(saas.contactTitle)}</h2>
                <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">${esc(saas.contactSubtitle)}</p>

                <!-- Support Hours & Coverage Detailing -->
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                  <div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 space-y-1">
                    <p class="font-bold text-[#0a2463] dark:text-amber-300 flex items-center gap-1.5">
                      <span>🕒 Support Hours</span>
                    </p>
                    <p class="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      <strong>Monday – Saturday:</strong> 8:00 AM – 8:00 PM (PST)<br/>
                      <span class="text-[10px] text-slate-500">Emergency server on-call: 24/7</span>
                    </p>
                  </div>
                  <div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 space-y-1">
                    <p class="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <span>🇵🇰 Nationwide Campus Onboarding</span>
                    </p>
                    <p class="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      Free remote video setup &amp; teacher training across Punjab, Sindh, KPK, Islamabad, Balochistan &amp; AJK.
                    </p>
                  </div>
                </div>
              </div>

              <div class="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 min-w-0">
                <a href="https://api.whatsapp.com/send?phone=${encodeURIComponent(phoneDigits)}&text=${encodeURIComponent(`Assalam-o-Alaikum Admin, I would like to learn more about ${saas.brandName} for our school.`)}" target="_blank" rel="noopener noreferrer" class="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 hover:border-emerald-500 transition-colors flex items-center gap-3 min-w-0">
                  <span class="w-11 h-11 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0 shadow-xs">
                    ${whatsappAppLogoSvg('w-7 h-7')}
                  </span>
                  <div class="min-w-0">
                    <span class="block text-[11px] font-bold text-emerald-800 dark:text-emerald-300 uppercase">Official WhatsApp Desk</span>
                    <span class="block font-mono text-sm font-bold text-slate-900 dark:text-white truncate">${esc(pricing.rechargePhone)}</span>
                    <span class="block text-[10px] text-emerald-600 dark:text-emerald-400">Chat directly with senior support engineers</span>
                  </div>
                </a>

                <a href="mailto:${encodeURIComponent(pricing.contactEmail)}" class="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 hover:border-blue-500 transition-colors flex items-center gap-3 min-w-0">
                  <span class="w-11 h-11 rounded-2xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 flex items-center justify-center shrink-0 shadow-xs">
                    ${emailAppLogoSvg('w-7 h-7')}
                  </span>
                  <div class="min-w-0">
                    <span class="block text-[11px] font-bold text-[#0a2463] dark:text-amber-300 uppercase">Gmail / Email Support</span>
                    <span class="block font-mono text-sm font-bold text-slate-900 dark:text-white truncate">${esc(pricing.contactEmail)}</span>
                    <span class="block text-[10px] text-slate-500 dark:text-slate-400">Institutional queries &amp; custom quotation</span>
                  </div>
                </a>
              </div>
            </div>
          </div>
        </section>

        ${renderDesktopApkBannerCard()}

        <!-- Footer -->
        <footer class="pt-10 pb-8 border-t border-slate-200 dark:border-white/10 flex flex-col md:flex-row items-center justify-between gap-5 text-xs text-slate-500 dark:text-slate-400">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-8 h-8 rounded-xl bg-[#091d4a] p-0.5 border border-amber-400/50 overflow-hidden shrink-0">
              <img src="${ASSETS.logo}" alt="Logo" class="w-full h-full object-cover rounded-lg" />
            </div>
            <div class="min-w-0">
              <span class="font-display font-bold text-slate-900 dark:text-white">${esc(saas.brandName)}</span>
              <p class="text-[11px] truncate">Pakistani Campus Digital Management System © 2027</p>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <a href="#features" class="hover:text-[#0a2463] dark:hover:text-white transition-colors">Features</a>
            <a href="#modules" class="hover:text-[#0a2463] dark:hover:text-white transition-colors">Modules</a>
            <a href="#subscribe-card" class="hover:text-[#0a2463] dark:hover:text-white transition-colors">Get School Portal</a>
            <a href="#contact" class="hover:text-[#0a2463] dark:hover:text-white transition-colors">Contact</a>
            <button type="button" data-action="goto-login" class="text-[#0a2463] dark:text-amber-300 font-bold hover:underline cursor-pointer">Portal Login</button>
          </div>
        </footer>
      </main>
    </div>
  `;
}

export function renderLoginScreen(state: PortalState): string {
  const isAdminRoute = state.routePath.startsWith('/admin') || state.routePath.startsWith('/principal');
  const otp = state.adminOtpChallenge;
  const title = otp
    ? 'Verify Admin Email & Set Password'
    : isAdminRoute
    ? 'Admin & Principal Login'
    : 'Sign in to School Markaz';

  return `
    <div class="min-h-screen w-full max-w-full overflow-x-clip bg-white dark:bg-[#070d1b] flex flex-col">
      <header class="topbar-suited px-3 sm:px-8 h-16 flex items-center justify-between gap-2">
        <button type="button" data-action="goto-home" class="flex items-center gap-2.5 sm:gap-3 min-w-0 text-left cursor-pointer">
          <div class="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#091d4a] p-0.5 border border-amber-400/50 overflow-hidden shadow-sm shrink-0">
            <img src="${ASSETS.logo}" alt="School Markaz Logo" class="w-full h-full object-cover rounded-lg" />
          </div>
          <div class="leading-tight min-w-0">
            <span class="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white block truncate">School Markaz</span>
            <span class="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 block truncate">Digital School Portal</span>
          </div>
        </button>
        <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            data-action="goto-home"
            class="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            ${icon('arrow-left', 'w-3.5 h-3.5')}
            <span class="hidden sm:inline">Home</span>
          </button>
          <button
            type="button"
            data-action="toggle-theme"
            aria-label="Toggle theme"
            class="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            ${icon(state.theme === 'light' ? 'moon' : 'sun', 'w-4 h-4')}
            <span class="hidden sm:inline">${state.theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
          </button>
        </div>
      </header>

      ${renderOfflineBanner(state)}
      ${
        state.backendUnreachable
          ? `<div class="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800 px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
              <span><strong>Connection issue:</strong> Unable to reach the school server right now. Check your internet connection and try again.</span>
            </div>`
          : ''
      }

      <main class="flex-1 relative overflow-hidden flex items-center justify-center p-3.5 sm:p-8 bg-gradient-to-br from-slate-100 via-slate-200/60 to-slate-300/40 dark:from-slate-950 dark:via-[#061633] dark:to-[#040a17] text-slate-900 dark:text-white">
        <div class="hidden sm:block absolute -top-40 -left-40 w-[500px] h-[500px] rounded-full bg-blue-500/10 dark:bg-blue-600/25 blur-[120px] pointer-events-none"></div>
        <div class="hidden sm:block absolute -bottom-40 -right-40 w-[500px] h-[500px] rounded-full bg-amber-500/10 dark:bg-amber-500/20 blur-[120px] pointer-events-none"></div>

        <div class="relative z-10 w-full max-w-[460px] min-w-0 space-y-4">
        <div class="login-panel w-full rounded-3xl bg-white/95 dark:bg-[#0f172a]/95 backdrop-blur-2xl border border-slate-200 dark:border-slate-800 overflow-hidden transition-all duration-300 text-slate-900 dark:text-white">
          <div class="h-2 bg-gradient-to-r from-[#0a2463] via-[#13368a] to-amber-400"></div>
          <div class="p-4 sm:p-9 space-y-5">
            <div class="text-center space-y-2.5">
              <div class="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-tr from-[#091d4a] to-[#13368a] p-1 mx-auto shadow-xl border-2 border-amber-400/80 flex items-center justify-center">
                <img src="${ASSETS.logo}" alt="School Markaz Logo" class="w-full h-full object-cover rounded-xl" />
              </div>
              <div class="space-y-1">
                <span class="px-3 py-1 rounded-lg bg-amber-400/15 text-amber-800 dark:text-amber-300 font-display font-bold text-[10px] sm:text-[11px] uppercase tracking-widest inline-block border border-amber-400/30">
                  ${otp ? '2-Step Verification' : isAdminRoute ? 'Principal & Admin Portal' : 'Campus Management Suite'}
                </span>
                <h1 class="font-display text-xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white break-words">${title}</h1>
                <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-sm mx-auto leading-relaxed">
                  ${
                    otp
                      ? `Enter the 6-digit verification code sent to ${esc(otp.maskedEmail)} to secure your portal.`
                      : 'Sign in with your School ID or Admin ID to access daily attendance, fees, and courses.'
                  }
                </p>
              </div>
            </div>

            ${
              state.feeLockNotice
                ? `<div data-fee-lock-notice class="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border-2 border-red-400 dark:border-red-700 text-red-950 dark:text-red-100 space-y-3 animate-enter">
                    <div class="flex items-center gap-3">
                      <div class="w-10 h-10 rounded-xl bg-white p-0.5 border border-red-200 overflow-hidden shrink-0">
                        <img src="${esc(state.feeLockNotice.schoolLogo || ASSETS.logo)}" alt="School Logo" class="w-full h-full object-cover rounded-lg" />
                      </div>
                      <div class="min-w-0">
                        <div class="flex items-center gap-1.5 font-display text-sm font-bold text-red-800 dark:text-red-200">
                          ${icon('lock', 'w-4 h-4 shrink-0')}
                          <span>Student Portal Locked · Fee Due</span>
                        </div>
                        <p class="text-[11px] font-semibold opacity-80 truncate">${esc(state.feeLockNotice.schoolName)} · ${esc(state.feeLockNotice.studentName)} (${esc(state.feeLockNotice.studentId)})</p>
                      </div>
                    </div>
                    <p class="text-xs leading-relaxed font-medium">${esc(state.feeLockNotice.reason)}</p>
                    <div class="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-red-200 dark:border-red-800 flex items-center justify-between text-xs">
                      <span class="font-semibold">Total Pending Balance:</span>
                      <span class="font-mono font-extrabold text-red-700 dark:text-red-300 tabular-nums">Rs. ${state.feeLockNotice.totalDue.toLocaleString()}</span>
                    </div>
                    ${
                      state.feeLockNotice.challans.filter((c) => c.status !== 'Paid').length > 0
                        ? `<div class="space-y-1.5">
                            ${state.feeLockNotice.challans
                              .filter((c) => c.status !== 'Paid')
                              .slice(0, 3)
                              .map(
                                (c) => `
                              <div class="p-2.5 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-red-200/80 dark:border-red-800/70 flex items-center justify-between gap-2 text-[11px]">
                                <div class="min-w-0">
                                  <p class="font-bold text-slate-900 dark:text-white truncate">${esc(c.challanNo)} · Rs. ${c.netAmount.toLocaleString()}</p>
                                  <p class="text-slate-500 font-mono">Due: ${esc(c.dueDate)} · ${esc(c.status)}</p>
                                </div>
                                <button type="button" data-open-invoice="${esc(c.id)}" class="h-7 px-2.5 rounded-md bg-[#0a2463] text-white font-semibold shrink-0 cursor-pointer">
                                  Family Invoice
                                </button>
                              </div>`
                              )
                              .join('')}
                          </div>`
                        : ''
                    }
                    ${
                      state.feeLockNotice.bankAccounts.length > 0
                        ? `<div class="space-y-1.5">
                            <p class="text-[11px] font-bold uppercase tracking-wider text-red-800 dark:text-red-300">School Payment Accounts</p>
                            <div class="grid grid-cols-1 gap-1.5">
                              ${state.feeLockNotice.bankAccounts
                                .map(
                                  (b) => `
                                <div class="p-2 rounded-lg bg-white dark:bg-slate-900 border border-red-200/70 dark:border-slate-700 flex items-center gap-2.5 text-[11px]">
                                  ${renderBankLogoSvg(b.provider, 'w-7 h-7')}
                                  <div class="min-w-0">
                                    <p class="font-bold text-slate-900 dark:text-white truncate">${esc(b.bankName)} · ${esc(b.accountTitle)}</p>
                                    <p class="font-mono font-semibold text-[#0a2463] dark:text-amber-300 truncate">${esc(b.accountNumber)}</p>
                                  </div>
                                </div>`
                                )
                                .join('')}
                            </div>
                          </div>
                          <form id="lockscreen-fee-proof-form" class="space-y-2 pt-2 border-t border-red-200 dark:border-red-800">
                            <p class="text-[11px] font-bold">Submit Paid Fee Reference (TRX ID)</p>
                            <select name="challanId" class="w-full h-9 px-2.5 rounded-lg border border-red-200 dark:border-slate-700 text-xs">
                              ${state.feeLockNotice.challans
                                .filter((c) => c.status !== 'Paid')
                                .map((c) => `<option value="${esc(c.id)}">${esc(c.challanNo)} — Rs. ${c.netAmount.toLocaleString()}</option>`)
                                .join('')}
                            </select>
                            <select name="bankProvider" class="w-full h-9 px-2.5 rounded-lg border border-red-200 dark:border-slate-700 text-xs">
                              ${state.feeLockNotice.bankAccounts
                                .map((b) => `<option value="${esc(b.id)}">${esc(b.bankName)} (${esc(b.accountNumber)})</option>`)
                                .join('')}
                            </select>
                            <div class="flex flex-col sm:flex-row gap-2">
                              <input name="paymentReference" required placeholder="Enter TRX / Receipt ID..." class="flex-1 h-10 sm:h-9 px-2.5 rounded-lg border border-red-200 dark:border-slate-700 text-xs font-mono" />
                              <button type="submit" ${state.busyAction === 'lockscreen-proof' ? 'disabled' : ''} class="h-10 sm:h-9 px-3 rounded-lg bg-[#0a2463] text-white text-xs font-bold shrink-0 cursor-pointer">
                                ${busyBtnContent(state, 'lockscreen-proof', 'Submit TRX')}
                              </button>
                            </div>
                          </form>`
                        : `<p class="text-[11px] font-semibold text-red-700 dark:text-red-300">Please pay at the School Accounts Office and contact Principal to unlock your portal.</p>`
                    }
                  </div>`
                : state.schoolLockNotice
                ? `<div data-school-lock-notice class="p-4 rounded-xl ${
                    state.schoolLockNotice.isAdmin
                      ? 'bg-amber-50 dark:bg-amber-950/50 border-2 border-amber-400 dark:border-amber-600 text-amber-950 dark:text-amber-100'
                      : 'bg-red-50 dark:bg-red-950/50 border-2 border-red-300 dark:border-red-700 text-red-900 dark:text-red-100'
                  } space-y-2.5 animate-enter">
                    <div class="flex items-center gap-2 font-display text-sm font-bold">
                      ${icon('lock', 'w-4 h-4 shrink-0')}
                      <span>${esc(
                        state.schoolLockNotice.isAdmin
                          ? state.schoolLockNotice.isExpired
                            ? 'Notice: Paid Plan / Trial Completed'
                            : 'Super Admin Notice — School Locked'
                          : 'Whole School Portal Locked'
                      )}</span>
                    </div>
                    <p class="text-[11px] font-semibold opacity-80">${esc(state.schoolLockNotice.schoolName)}</p>
                    <p class="text-xs leading-relaxed font-medium">${esc(state.schoolLockNotice.message)}</p>
                    ${
                      state.schoolLockNotice.isAdmin
                        ? (() => {
                            const effPricing = getEffectiveLandingPricing(state);
                            const pBank = effPricing.saasConfig.platformBank;
                            const phoneRaw = state.schoolLockNotice.rechargePhone || effPricing.rechargePhone || '+92 300 0000000';
                            const digits = phoneRaw.replace(/\D/g, '');
                            const customNote =
                              state.schoolLockNotice.rechargeMessage ||
                              'Please contact Super Admin on WhatsApp/Call to recharge and reactivate your school subscription.';
                            const waHref = digits
                              ? `https://api.whatsapp.com/send?phone=${encodeURIComponent(digits)}&text=${encodeURIComponent(
                                  `Assalam-o-Alaikum Super Admin, I want to recharge/renew school portal subscription for: ${state.schoolLockNotice.schoolName}. How can I pay and how long will reactivation take?`
                                )}`
                              : `https://api.whatsapp.com/send?text=${encodeURIComponent(
                                  `Assalam-o-Alaikum Super Admin, I want to recharge/renew school portal subscription for: ${state.schoolLockNotice.schoolName}`
                                )}`;
                            return `<div class="p-3 rounded-xl bg-amber-100/90 dark:bg-amber-900/40 border border-amber-300 dark:border-amber-700 text-xs space-y-2.5">
                            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div class="min-w-0">
                                <p class="font-bold text-amber-950 dark:text-amber-200">Recharge / Renew School Access</p>
                                <p class="text-[11px] text-amber-900 dark:text-amber-300 leading-relaxed">${esc(customNote)}</p>
                                ${
                                  pBank?.accountNumber
                                    ? `<p class="text-[11px] font-mono font-bold text-slate-900 dark:text-white mt-1">${esc(pBank.bankName || 'Bank')}: ${esc(pBank.accountNumber)} (${esc(pBank.accountTitle)})</p>`
                                    : ''
                                }
                                <a href="tel:${esc(phoneRaw.replace(/[^0-9+]/g, ''))}" class="inline-block font-mono font-bold text-xs text-[#0a2463] dark:text-amber-300 underline mt-1">📞 ${esc(phoneRaw)}</a>
                              </div>
                              <div class="flex flex-col gap-1.5 shrink-0">
                                <a href="${waHref}" target="_blank" rel="noopener noreferrer" class="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer">
                                  ${whatsappAppLogoSvg('w-4 h-4 shrink-0')}
                                  <span>WhatsApp Admin</span>
                                </a>
                              </div>
                            </div>
                          </div>
                          <div class="pt-2 border-t border-amber-300/60 dark:border-amber-700/60 flex flex-wrap items-center justify-between gap-2">
                            <button type="button" data-action="print-lock-notice" class="h-8 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                              ${icon('download', 'w-3.5 h-3.5')}
                              <span>Print / PDF Notice</span>
                            </button>
                            <button type="button" data-action="export-locked-backup" class="h-8 px-3 rounded-lg bg-[#0a2463] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                              ${icon('download', 'w-3.5 h-3.5 text-amber-300')}
                              <span>Download Backup (.json)</span>
                            </button>
                          </div>`;
                          })()
                        : ''
                    }
                  </div>`
                : state.loginError && state.busyAction !== 'login'
                ? `<div data-login-error class="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-200 font-medium flex items-center gap-2.5 animate-enter">
                    ${icon('alert', 'w-4 h-4 shrink-0')}
                    <span>${esc(state.loginError)}</span>
                  </div>`
                : ''
            }

            ${
              otp
                ? `
              <form id="verify-admin-otp-form" class="space-y-4">
                <div class="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs space-y-1">
                  <p class="font-bold text-[#0a2463] dark:text-amber-300">${esc(otp.schoolName)}</p>
                  <p class="text-slate-600 dark:text-slate-300">OTP dispatched to <strong>${esc(otp.maskedEmail)}</strong>${otp.deliveredLive ? ' (Live Email)' : ' (Ask Super Admin Outbox if email server not configured)'}.</p>
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">6-Digit Email OTP Code *</label>
                  <input name="otpCode" required inputmode="numeric" maxlength="8" placeholder="Enter 6-digit OTP" class="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-mono tracking-widest" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">New Custom Password (min 6 characters) *</label>
                  <div class="relative">
                    <input name="newPassword" type="${state.showLoginPassword ? 'text' : 'password'}" required minlength="6" autocomplete="new-password" placeholder="Create your private password" class="w-full h-11 pl-3.5 pr-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm" />
                    <button type="button" data-action="toggle-login-password" class="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 cursor-pointer">
                      ${icon(state.showLoginPassword ? 'eye-off' : 'eye', 'w-4 h-4')}
                    </button>
                  </div>
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">Confirm New Password *</label>
                  <input name="confirmPassword" type="${state.showLoginPassword ? 'text' : 'password'}" required minlength="6" autocomplete="new-password" placeholder="Re-enter your password" class="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm" />
                </div>
                <button type="submit" ${state.busyAction === 'verify-otp' ? 'disabled' : ''} class="w-full h-11 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white font-display font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer">
                  ${busyBtnContent(state, 'verify-otp', 'Verify Email &amp; Activate Portal')}
                </button>
                <div class="flex items-center justify-between pt-1 text-xs">
                  <button type="button" data-action="resend-admin-otp" class="font-semibold text-[#0a2463] dark:text-amber-400 hover:underline cursor-pointer">Resend OTP Code</button>
                  <button type="button" data-action="cancel-admin-otp" class="text-slate-500 hover:underline cursor-pointer">Back to Sign In</button>
                </div>
              </form>
            `
                : `
              <form id="login-form" class="space-y-4">
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">User ID</label>
                  <input name="userId" data-action="login-user-id" value="${esc(state.loginUserId)}" required autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="User ID" class="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#0a2463]/30 focus:border-[#0a2463]" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">Password</label>
                  <div class="relative">
                    <input name="password" data-action="login-password" type="${state.showLoginPassword ? 'text' : 'password'}" value="${esc(state.loginPassword)}" required autocomplete="current-password" placeholder="Enter your password" class="w-full h-11 pl-3.5 pr-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#0a2463]/30 focus:border-[#0a2463]" />
                    <button type="button" data-action="toggle-login-password" aria-label="${state.showLoginPassword ? 'Hide password' : 'Show password'}" class="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer">
                      ${icon(state.showLoginPassword ? 'eye-off' : 'eye', 'w-4 h-4')}
                    </button>
                  </div>
                </div>
                <div class="flex justify-end -mt-1.5 pb-0.5">
                  <button type="button" data-action="open-forgot-modal" class="text-xs font-semibold text-[#0a2463] dark:text-amber-400 hover:underline cursor-pointer">Forgot Password?</button>
                </div>
                ${
                  state.matchingSchoolsForLogin.length > 0
                    ? `<div>
                        <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">Select Your School</label>
                        <select name="schoolId" data-action="select-login-school" class="w-full h-11 px-3 rounded-xl border border-amber-400 dark:border-amber-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm">
                          ${state.matchingSchoolsForLogin
                            .map(
                              (s) =>
                                `<option value="${esc(s.id)}" ${s.id === state.selectedLoginSchoolId ? 'selected' : ''}>${esc(s.name)} (${esc(s.code)})</option>`
                            )
                            .join('')}
                        </select>
                      </div>`
                    : ''
                }
                <button type="submit" ${state.busyAction === 'login' ? 'disabled' : ''} class="w-full h-11 rounded-xl bg-[#0a2463] hover:bg-[#13368a] disabled:opacity-75 disabled:cursor-wait text-white font-display font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm">
                  ${busyBtnContent(state, 'login', `<span>Sign In</span>${icon('chevron-right', 'w-4 h-4 text-amber-400')}`)}
                </button>

                <div class="p-3.5 rounded-xl bg-blue-50/90 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 text-xs text-slate-700 dark:text-slate-200 space-y-1">
                  <p class="font-bold text-[#0a2463] dark:text-amber-300 flex items-center gap-1.5">
                    ${icon('key', 'w-3.5 h-3.5 shrink-0')}
                    <span>Teachers &amp; Students Login ID Guide</span>
                  </p>
                  <p class="text-[11px] leading-relaxed">
                    Teachers and Students do not register themselves — your <strong>School Principal / Admin</strong> creates and provides your <strong>Login ID and Password</strong> directly. Contact your Principal if you need your ID.
                  </p>
                </div>
              </form>
            `
            }
          </div>
        </div>

        </div>
      </main>

      ${
        state.forgotModalOpen
          ? `
        <div class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div class="w-full max-w-md card-surface p-6 space-y-4 animate-enter">
            <div class="flex items-center justify-between">
              <h3 class="font-display text-lg font-bold text-slate-900 dark:text-white">Forgot Password?</h3>
              <button type="button" data-action="close-forgot-modal" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 cursor-pointer">${icon('close', 'w-4 h-4')}</button>
            </div>
            <p class="text-xs text-slate-600 dark:text-slate-300">Ask your School Admin to approve a password reset for your ID.</p>
            <form id="login-forgot-form" class="space-y-3">
              <input name="userId" required placeholder="Enter your User ID" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
              <input name="reason" placeholder="Short note for Admin (optional)" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
              ${
                state.matchingSchoolsForLogin.length > 0
                  ? `<select name="schoolId" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">
                      ${state.matchingSchoolsForLogin
                        .map((s) => `<option value="${esc(s.id)}">${esc(s.name)} (${esc(s.code)})</option>`)
                        .join('')}
                    </select>`
                  : ''
              }
              <div class="flex gap-2">
                <button type="submit" class="flex-1 h-10 rounded-xl bg-[#0a2463] text-white text-xs font-semibold cursor-pointer">
                  ${busyBtnContent(state, 'forgot-login', 'Ask Admin to Reset')}
                </button>
                <button type="button" data-action="check-forgot-status" class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  Check Status
                </button>
              </div>
            </form>
            ${
              state.forgotStatusText
                ? `<div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200">${esc(state.forgotStatusText)}</div>`
                : ''
            }
          </div>
        </div>
      `
          : ''
      }
      ${renderFamilyInvoiceModal(state)}
      ${renderInstallApkModal(state)}
      ${renderFloatingInstallApkWidget(state)}
    </div>
  `;
}

function getNavItems(
  role: UserRole,
  hxaiEnabled = false
): Array<{ id: string; label: string; shortLabel: string; iconName: IconName }> {
  if (role === 'superadmin') {
    return [
      { id: 'schools', label: 'All Schools', shortLabel: 'Schools', iconName: 'overview' },
      { id: 'customers', label: 'Customers', shortLabel: 'Customers', iconName: 'roster' },
      { id: 'brevo', label: 'Brevo Config', shortLabel: 'Config', iconName: 'key' },
      { id: 'messaging', label: 'Email & OTP', shortLabel: 'Email/OTP', iconName: 'send' },
      { id: 'firebase', label: 'Cloud DBs (4 Providers)', shortLabel: 'Cloud DB', iconName: 'shield' },
      { id: 'create', label: 'Add School', shortLabel: 'Add', iconName: 'user-plus' },
      { id: 'saas', label: 'SaaS', shortLabel: 'SaaS', iconName: 'grid' },
      { id: 'hxai', label: 'HxAI Control', shortLabel: 'HxAI', iconName: 'hxai' },
      { id: 'account', label: 'ID, Password & Recharge #', shortLabel: 'Account', iconName: 'profile' },
    ];
  }
  if (role === 'admin') {
    const items: Array<{ id: string; label: string; shortLabel: string; iconName: IconName }> = [
      { id: 'overview', label: 'Dashboard', shortLabel: 'Home', iconName: 'overview' },
      { id: 'coordination', label: 'Staff & Coordination', shortLabel: 'Staff', iconName: 'directory' },
      { id: 'registry', label: 'Daily Attendance', shortLabel: 'Attendance', iconName: 'classes' },
      { id: 'exams', label: 'Exams & Results', shortLabel: 'Exams', iconName: 'schedule' },
      { id: 'courses', label: 'Courses & Subjects', shortLabel: 'Courses', iconName: 'subjects' },
      { id: 'fees', label: 'Fees & Challans', shortLabel: 'Fees', iconName: 'receipt' },
    ];
    if (hxaiEnabled) {
      items.push({ id: 'hxai', label: 'HxAI Assistant', shortLabel: 'HxAI', iconName: 'hxai' });
    }
    items.push(
      { id: 'incharges', label: 'Teachers & Timetable', shortLabel: 'Faculty', iconName: 'roster' },
      { id: 'directory', label: 'Users & Passwords', shortLabel: 'Users', iconName: 'directory' },
      { id: 'reports', label: 'Leaves & Settings', shortLabel: 'Admin', iconName: 'audit' }
    );
    return items;
  }
  if (role === 'teacher') {
    const items: Array<{ id: string; label: string; shortLabel: string; iconName: IconName }> = [
      { id: 'today', label: 'Daily Attendance', shortLabel: 'Attendance', iconName: 'classes' },
      { id: 'courses', label: 'Courses & Voice Diary', shortLabel: 'Courses', iconName: 'subjects' },
      { id: 'exams', label: 'Exams, Duty & OCR', shortLabel: 'Exams', iconName: 'schedule' },
      { id: 'leaves', label: 'Leave Requests', shortLabel: 'Leaves', iconName: 'leave' },
    ];
    if (hxaiEnabled) {
      items.push({ id: 'hxai', label: 'HxAI Tools', shortLabel: 'HxAI', iconName: 'hxai' });
    }
    items.push(
      { id: 'subjects', label: 'Timetable & Subjects', shortLabel: 'Schedule', iconName: 'schedule' },
      { id: 'alerts', label: 'Notifications', shortLabel: 'Alerts', iconName: 'alerts' },
      { id: 'modules', label: 'Upcoming Features', shortLabel: 'Upcoming', iconName: 'grid' },
      { id: 'profile', label: 'My Profile', shortLabel: 'Profile', iconName: 'profile' }
    );
    return items;
  }
  const items: Array<{ id: string; label: string; shortLabel: string; iconName: IconName }> = [
    { id: 'today', label: 'My Attendance', shortLabel: 'Home', iconName: 'home' },
    { id: 'courses', label: 'My Class Courses', shortLabel: 'Courses', iconName: 'subjects' },
    { id: 'exams', label: 'Exams & Results', shortLabel: 'Exams', iconName: 'schedule' },
    { id: 'fees', label: 'Fees & Invoices', shortLabel: 'Fees', iconName: 'receipt' },
    { id: 'classes', label: 'Timetable & Subjects', shortLabel: 'Timetable', iconName: 'schedule' },
  ];
  if (hxaiEnabled) {
    items.push({ id: 'hxai', label: 'HxAI Assistant', shortLabel: 'HxAI', iconName: 'hxai' });
  }
  items.push(
    { id: 'leave', label: 'Apply Leave', shortLabel: 'Leave', iconName: 'leave' },
    { id: 'modules', label: 'Upcoming Features', shortLabel: 'Upcoming', iconName: 'grid' },
    { id: 'profile', label: 'My Profile', shortLabel: 'Profile', iconName: 'profile' }
  );
  return items;
}

function getNavBadge(
  state: PortalState,
  tabId: string
): { count: number; toneClass: string } | null {
  const role = state.currentUser.role;
  const unreadCount = state.notifications.filter((n) => !n.read).length;

  if (tabId === 'alerts' && unreadCount > 0) {
    return { count: unreadCount, toneClass: 'bg-amber-400 text-[#071947]' };
  }
  if (role === 'superadmin') {
    if (tabId === 'customers') {
      const n = state.superAdminOverview?.unseenCustomerCount || 0;
      if (n > 0) return { count: n, toneClass: 'bg-emerald-400 text-[#071947]' };
    }
    return null;
  }
  if (role === 'admin' || role === 'coordinator') {
    if (tabId === 'coordination') {
      const n =
        (state.desk?.tickets || []).filter((t) => !t.reply).length +
        state.passwordResetRequests.filter((r) => r.status === 'Pending').length;
      if (n > 0) return { count: n, toneClass: 'bg-sky-400 text-[#071947]' };
    }
    if (tabId === 'registry') {
      const n = state.classes.filter((c) => c.status !== 'marked').length;
      if (n > 0) return { count: n, toneClass: 'bg-amber-400 text-[#071947]' };
    }
    if (tabId === 'exams') {
      const n = (state.examResultSubmissions || []).filter((s) => s.status === 'pending_approval').length;
      if (n > 0) return { count: n, toneClass: 'bg-sky-400 text-[#071947]' };
    }
    if (tabId === 'fees') {
      const proofs = state.feeChallans.filter((c) => c.status === 'PendingVerification').length;
      const overdue = state.feeChallans.filter((c) => c.status === 'Overdue').length;
      const n = proofs + overdue;
      if (n > 0) return { count: n, toneClass: proofs > 0 ? 'bg-emerald-400 text-[#071947]' : 'bg-amber-400 text-[#071947]' };
    }
    if (tabId === 'reports') {
      const n = state.leaveRequests.filter((l) => l.status === 'Pending').length;
      if (n > 0) return { count: n, toneClass: 'bg-amber-400 text-[#071947]' };
    }
    return null;
  }
  if (role === 'teacher') {
    if (tabId === 'today') {
      const n = state.classes.filter((c) => c.status !== 'marked').length;
      if (n > 0) return { count: n, toneClass: 'bg-amber-400 text-[#071947]' };
    }
    if (tabId === 'leaves') {
      const n = state.leaveRequests.filter((l) => l.status === 'Pending').length;
      if (n > 0) return { count: n, toneClass: 'bg-amber-400 text-[#071947]' };
    }
    return null;
  }
  // student
  if (tabId === 'fees') {
    const n = state.feeChallans.filter((c) => c.status !== 'Paid').length;
    if (n > 0) return { count: n, toneClass: 'bg-amber-400 text-[#071947]' };
  }
  if (tabId === 'courses') {
    const n = state.courseMaterials.filter(
      (m) =>
        (m.isAssignment || m.materialType === 'assignment') &&
        !(m.submissions || []).some((sub) => sub.studentId === state.currentUser.id)
    ).length;
    if (n > 0) return { count: n, toneClass: 'bg-sky-400 text-[#071947]' };
  }
  if (tabId === 'leave') {
    const n = state.leaveRequests.filter((l) => l.status === 'Pending').length;
    if (n > 0) return { count: n, toneClass: 'bg-amber-400 text-[#071947]' };
  }
  return null;
}

function classifyTeacherAlertSource(n: {
  title?: string;
  message?: string;
  type?: string;
  senderRole?: string;
}): 'admin' | 'student' {
  if (n.senderRole === 'student') return 'student';
  if (n.senderRole === 'admin' || n.senderRole === 'coordinator' || n.senderRole === 'system') return 'admin';
  const hay = `${n.title || ''} ${n.message || ''}`.toLowerCase();
  if (
    n.type === 'leave' ||
    hay.includes('student') ||
    hay.includes('submitted assignment') ||
    hay.includes('submission') ||
    hay.includes('homework') ||
    hay.includes('new school query') ||
    hay.includes('needs assistance')
  ) {
    if (hay.includes('class starting') || hay.includes('timetable') || hay.includes('test series') || hay.includes('admin') || hay.includes('principal') || hay.includes('announcement')) {
      return 'admin';
    }
    return 'student';
  }
  return 'admin';
}

function renderNotificationDrawer(state: PortalState): string {
  if (!state.notifPanelOpen) return '';
  const unread = state.notifications.filter((n) => !n.read);
  const role = state.currentUser.role;
  const isAdmin = role === 'admin';
  const isTeacher = role === 'teacher';
  const canFilter = isAdmin || isTeacher;
  const activeTab = isAdmin
    ? state.notifFilterTab || 'all'
    : isTeacher
      ? state.notifFilterTab === 'student'
        ? 'student'
        : 'admin'
      : 'all';
  const querySearch = (state.notifSearchId || '').trim().toLowerCase();

  const matchesCategory = (n: (typeof state.notifications)[number], tab: string) => {
    if (isTeacher) {
      return classifyTeacherAlertSource(n as any) === (tab === 'student' ? 'student' : 'admin');
    }
    if (tab === 'all') return true;
    const titleLower = (n.title || '').toLowerCase();
    const msgLower = (n.message || '').toLowerCase();
    const isTeacherSrc = titleLower.includes('teacher') || msgLower.includes('teacher') || (n as any).senderRole === 'teacher';
    const isStudentSrc = titleLower.includes('student') || msgLower.includes('student') || (n as any).senderRole === 'student';
    const isQuery = titleLower.includes('query') || titleLower.includes('support') || titleLower.includes('fee') || titleLower.includes('leave') || msgLower.includes('query') || msgLower.includes('question') || titleLower.includes('attendance');
    if (tab === 'teacher') return isTeacherSrc;
    if (tab === 'student') return isStudentSrc;
    if (tab === 'queries') return isQuery;
    return true;
  };

  const countForTab = (tab: string) => state.notifications.filter((n) => matchesCategory(n, tab)).length;

  const filteredNotifs = state.notifications.filter((n) => {
    if (!matchesCategory(n, activeTab)) return false;

    if (querySearch) {
      const matchText = `${n.title} ${n.message} ${(n as any).senderId || ''} ${(n as any).id || ''}`.toLowerCase();
      if (!matchText.includes(querySearch)) return false;
    }
    return true;
  });

  return `
    <div class="fixed inset-0 z-50 flex justify-end">
      <div data-action="close-notif-panel" class="fixed inset-0 bg-slate-950/55 backdrop-blur-xs"></div>
      <div class="relative z-10 w-full max-w-md h-full bg-white dark:bg-[#0f172a] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col animate-enter">
        <div class="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Notifications (${unread.length} unread)</h3>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">Signed in as: <span class="font-mono font-semibold">${esc(state.currentUser.id)}</span></p>
            </div>
            <div class="flex items-center gap-2">
              ${
                unread.length > 0
                  ? `<button type="button" data-action="mark-all-read" class="h-8 px-3 rounded-lg bg-[#0a2463] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer">Mark All Read</button>`
                  : ''
              }
              <button type="button" data-action="close-notif-panel" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer">
                ${icon('close', 'w-4 h-4')}
              </button>
            </div>
          </div>

          <!-- Category Tabs (Admin: role filters; Teacher: Admin Alerts / Student Alerts; Student: unified single list) -->
          ${
            canFilter
              ? `<div class="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                  ${
                    isTeacher
                      ? `<button type="button" data-notif-tab="admin" class="h-8 px-3 rounded-lg font-bold shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${activeTab === 'admin' ? 'bg-[#081A42] text-[#FFBA05]' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">Admin Alerts <span class="px-1.5 py-0.2 rounded bg-white/20 text-[10px] tabular-nums">${countForTab('admin')}</span></button>
                         <button type="button" data-notif-tab="student" class="h-8 px-3 rounded-lg font-bold shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${activeTab === 'student' ? 'bg-[#081A42] text-[#FFBA05]' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">Student Alerts <span class="px-1.5 py-0.2 rounded bg-white/20 text-[10px] tabular-nums">${countForTab('student')}</span></button>`
                      : `<button type="button" data-notif-tab="all" class="h-7 px-2.5 rounded-lg font-bold shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${activeTab === 'all' ? 'bg-[#0a2463] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">All <span class="px-1.5 py-0.2 rounded bg-white/20 text-[10px] tabular-nums">${countForTab('all')}</span></button>
                         <button type="button" data-notif-tab="teacher" class="h-7 px-2.5 rounded-lg font-bold shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${activeTab === 'teacher' ? 'bg-[#0a2463] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">From Teacher <span class="px-1.5 py-0.2 rounded bg-white/20 text-[10px] tabular-nums">${countForTab('teacher')}</span></button>
                         <button type="button" data-notif-tab="student" class="h-7 px-2.5 rounded-lg font-bold shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${activeTab === 'student' ? 'bg-[#0a2463] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">From Student <span class="px-1.5 py-0.2 rounded bg-white/20 text-[10px] tabular-nums">${countForTab('student')}</span></button>
                         <button type="button" data-notif-tab="queries" class="h-7 px-2.5 rounded-lg font-bold shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${activeTab === 'queries' ? 'bg-[#0a2463] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">Queries <span class="px-1.5 py-0.2 rounded bg-white/20 text-[10px] tabular-nums">${countForTab('queries')}</span></button>`
                  }
                </div>`
              : ''
          }

          <!-- Search by ID Bar -->
          <div class="relative">
            <span class="absolute inset-y-0 left-3 flex items-center pointer-events-none text-slate-400">${icon('search', 'w-3.5 h-3.5')}</span>
            <input name="notifSearchId" data-notif-search-id type="text" value="${esc(state.notifSearchId || '')}" placeholder="Search by ID (e.g. S001, T002)..." class="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white" />
          </div>
        </div>
        <div class="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          ${
            filteredNotifs.length === 0
              ? `<div class="p-10 text-center text-xs text-slate-500">No notifications match your filter or search ID.</div>`
              : filteredNotifs
                  .map((n) => {
                    const targetTab = resolveNotificationTargetTab(n, state.currentUser.role);
                    return `
                  <div data-open-notif-id="${esc(n.id)}" data-open-notif-tab="${esc(targetTab)}" data-open-notif-title="${esc(n.title)}" class="p-4 ${n.read ? 'opacity-65' : 'bg-blue-50/40 dark:bg-blue-950/20'} hover:bg-[#081A42]/5 dark:hover:bg-slate-800/70 transition-colors cursor-pointer flex items-start justify-between gap-3">
                    <div class="space-y-1 min-w-0 flex-1">
                      <div class="flex items-center gap-2">
                        ${!n.read ? `<span class="w-2 h-2 rounded-full bg-amber-500 shrink-0"></span>` : ''}
                        <p class="text-xs font-bold text-slate-900 dark:text-white">${esc(n.title)}</p>
                      </div>
                      <p class="text-xs text-slate-600 dark:text-slate-300">${esc(n.message)}</p>
                      <div class="flex items-center gap-2 flex-wrap">
                        <p class="text-[11px] font-mono text-slate-400">${esc(n.createdAt)}</p>
                        <span class="text-[10px] font-bold text-[#081A42] dark:text-[#FFBA05]">Open &rarr;</span>
                      </div>
                    </div>
                    ${
                      !n.read
                        ? `<button type="button" data-mark-notif-read="${esc(n.id)}" class="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-[#0a2463] dark:text-amber-300 shrink-0 cursor-pointer">Mark Read</button>`
                        : `<span class="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">Read</span>`
                    }
                  </div>
                `;
                  })
                  .join('')
          }
        </div>
      </div>
    </div>
  `;
}

function renderLockedModuleModal(state: PortalState): string {
  const m = state.lockedModuleModal;
  if (!m) return '';
  return `
    <div class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div class="w-full max-w-md card-surface p-6 space-y-4 animate-enter">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <span class="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center">
              ${icon('lock', 'w-4 h-4')}
            </span>
            <div>
              <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">${esc(m.title)}</h3>
              <span class="text-[11px] font-semibold text-amber-700 dark:text-amber-400">Coming Soon</span>
            </div>
          </div>
          <button type="button" data-action="close-locked-modal" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 cursor-pointer">${icon('close', 'w-4 h-4')}</button>
        </div>
        <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${esc(m.description)}</p>
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
          This module is locked for now while daily attendance, leaves, class teachers, and subjects are active.
        </div>
        <button type="button" data-action="close-locked-modal" class="w-full h-10 rounded-xl bg-[#0a2463] text-white text-xs font-semibold cursor-pointer">
          Got It
        </button>
      </div>
    </div>
  `;
}

function renderLockedModulesGrid(role?: UserRole, state?: PortalState): string {
  const hxaiUnlocked = Boolean(state?.hxaiAccess?.enabled);
  const visibleModules = role
    ? LOCKED_MODULES.filter((m) => m.audience === 'all' || m.audience === role)
    : LOCKED_MODULES;
  const roleLabel =
    role === 'admin'
      ? 'Principal & School Administration'
      : role === 'teacher'
      ? 'Teacher Classroom & AI Tools'
      : 'Student Learning & AI Companions';

  return `
    <div class="space-y-4">
      <div>
        <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Upcoming Features</h2>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Upcoming capabilities for ${esc(roleLabel)} — click any card to preview</p>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${visibleModules
          .map((m) => {
            if (m.id === 'hxai_assistant' && hxaiUnlocked) {
              return `
          <button type="button" data-nav-tab="hxai" class="card-surface p-5 text-left space-y-2.5 border-emerald-300 dark:border-emerald-700 hover:border-emerald-500 transition-colors cursor-pointer">
            <div class="flex items-start justify-between gap-2">
              <span class="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                ${icon('hxai', 'w-4 h-4')}
              </span>
              <span class="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">Unlocked · Open</span>
            </div>
            <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">${esc(m.title)}</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">${esc(m.subtitle)}</p>
          </button>`;
            }
            return `
          <button type="button" data-open-locked-module="${esc(m.id)}" class="card-surface p-5 text-left space-y-2.5 hover:border-[#0a2463] dark:hover:border-amber-400 transition-colors cursor-pointer">
            <div class="flex items-start justify-between gap-2">
              <span class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                ${icon('lock', 'w-4 h-4')}
              </span>
              <span class="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-[10px] font-bold">Coming Soon</span>
            </div>
            <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">${esc(m.title)}</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">${esc(m.subtitle)}</p>
          </button>`;
          })
          .join('')}
      </div>
    </div>
  `;
}

export function renderAppShell(state: PortalState): string {
  const role = state.currentUser.role;
  const coordinator=role==='coordinator';
  const navItems = coordinator ? getNavItems('admin').filter(i=>i.id==='coordination') : getNavItems(role, Boolean(state.hxaiAccess?.enabled));
  if(coordinator) {
    const allowed=state.desk?.grants||[];
    if(allowed.includes('fees'))navItems.push({id:'fees',label:'Fees & Challans',shortLabel:'Fees',iconName:'receipt'});
    if(allowed.includes('timetable'))navItems.push({id:'subjects',label:'Timetable & Subjects',shortLabel:'Timetable',iconName:'schedule'});
    if(allowed.includes('announcements'))navItems.push({id:'announcements',label:'Announcements',shortLabel:'News',iconName:'alerts'});
    if(!navItems.some(i=>i.id===state.adminTab)) state.adminTab='coordination';
  }
  const activeTab =
    role === 'superadmin'
      ? state.superAdminTab
      : role === 'admin'||coordinator
      ? state.adminTab
      : role === 'teacher'
      ? state.teacherTab
      : state.studentTab;
  const resolvedNavActive =
    role === 'admin'
      ? activeTab === 'analytics'
        ? 'registry'
        : activeTab === 'subjects'
        ? 'incharges'
        : activeTab === 'announcements' || activeTab === 'modules' || activeTab === 'profile'
        ? 'reports'
        : activeTab
      : activeTab;
  const unreadCount = state.notifications.filter((n) => !n.read).length;
  const displayName = state.currentUser.nickname || state.currentUser.name;
  const rawSchoolName =
    state.currentUser.schoolName || state.currentUser.campusName || 'School Portal';
  const schoolName =
    role === 'admin'
      ? rawSchoolName
      : rawSchoolName === 'MarkIt Model Academy'
      ? 'School Portal'
      : rawSchoolName;
  const brandLogo =
    role === 'superadmin'
      ? ASSETS.logo
      : state.currentUser.schoolLogo || state.schoolLogo || ASSETS.logo;

  const roleHeaderTitle =
    role === 'superadmin'
      ? 'Super Admin Control'
      : coordinator ? 'Finance & Coordination'
      : role === 'admin'
      ? schoolName
      : role === 'teacher'
      ? `${schoolName} · Teacher Portal`
      : `${schoolName} · Student Portal`;

  const roleSubtitle =
    role === 'superadmin'
      ? 'Multi-School Platform'
      : schoolName;

  const sidebarContent = `
    <div class="h-full flex flex-col justify-between p-4 overflow-y-auto">
      <div>
        <div class="flex items-center justify-between gap-2 px-2 py-1.5">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 rounded-xl bg-[#091d4a] p-0.5 border border-amber-400/60 overflow-hidden shrink-0">
              <img src="${esc(brandLogo)}" alt="School Logo" class="w-full h-full object-cover rounded-lg" />
            </div>
            <div class="min-w-0">
              <span class="font-display font-bold text-sm text-white block leading-tight truncate">${esc(role === 'superadmin' ? 'MarkIt Owner' : schoolName)}</span>
              <span class="text-xs text-amber-300">${esc(role==='superadmin'?roleSubtitle:state.currentUser.campusCode+' · '+(coordinator?'Coordinator':role==='admin'?'Admin':role==='teacher'?'Teacher':'Student'))}</span>
            </div>
          </div>
          <button
            type="button"
            data-action="close-drawer"
            aria-label="Close navigation"
            class="lg:hidden w-9 h-9 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white flex items-center justify-center cursor-pointer"
          >
            ${icon('close', 'w-5 h-5')}
          </button>
        </div>

        <div class="my-4 border-t border-white/10"></div>

          <nav class="campus-menu">
          ${navItems
            .map((item) => {
              const active = item.id === resolvedNavActive;
              return `
                  ${item===navItems[0]?'<small>Workspace</small>':role==='admin'&&item.id==='registry'?'<small>Academics</small>':role==='admin'&&item.id==='fees'?'<small>Management</small>':item.id==='profile'?'<small>Account</small>':''}
                  <button aria-current="${active?'page':'false'}"
                  type="button"
                  data-nav-tab="${item.id}"
                  class="w-full h-10 px-3 rounded-xl flex items-center justify-between text-xs sm:text-sm transition-colors cursor-pointer ${
                    active
                      ? 'bg-white/12 text-white font-semibold ring-1 ring-amber-400/40'
                      : 'text-slate-300 hover:bg-white/8 hover:text-white font-medium'
                  }"
                >
                  <span class="flex items-center gap-3 min-w-0">
                    <span class="${active ? 'text-amber-400' : 'text-slate-400'} shrink-0">
                      ${icon(item.iconName, 'w-[18px] h-[18px]')}
                    </span>
                      <span class="leading-tight">${esc(item.label)}</span>
                  </span>
                  ${(() => {
                    const badge = getNavBadge(state, item.id);
                    return badge
                      ? `<span class="px-1.5 py-0.5 min-w-[20px] text-center rounded-full text-[10px] font-extrabold ${badge.toneClass} tabular-nums shadow-xs">${badge.count}</span>`
                      : '';
                  })()}
                </button>
              `;
            })
            .join('')}
        </nav>
      </div>

      <div class="space-y-2.5 pt-4 border-t border-white/10 mt-4">
        <div class="p-3 rounded-xl bg-white/8 border border-white/10 flex items-center gap-3">
          <div class="w-9 h-9 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300 font-display font-bold text-xs flex items-center justify-center shrink-0">
            ${esc(state.currentUser.initials)}
          </div>
          <div class="min-w-0">
            <p class="text-xs font-semibold text-white truncate">${esc(displayName)}</p>
            <p class="text-[11px] font-mono text-slate-300 truncate">${esc(state.currentUser.id)}</p>
          </div>
        </div>
        <button
          type="button"
          data-action="logout"
          class="w-full h-10 rounded-xl bg-white/5 hover:bg-red-500/20 border border-white/10 hover:border-red-400/30 text-slate-200 hover:text-red-100 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          ${icon('logout', 'w-4 h-4')}
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  `;

  const tabletRail = `
    <aside class="hidden md:flex lg:hidden w-20 shrink-0 sidebar-navy-gold sticky top-0 h-screen flex-col items-center justify-between py-4 px-2 overflow-y-auto">
      <div class="flex flex-col items-center gap-4 w-full">
        <div class="w-10 h-10 rounded-xl bg-[#091d4a] p-0.5 border border-amber-400/50 overflow-hidden">
          <img src="${esc(brandLogo)}" alt="School Logo" class="w-full h-full object-cover rounded-lg" />
        </div>
        <nav class="flex flex-col gap-1 w-full items-center">
          ${navItems
            .map((item) => {
              const active = item.id === resolvedNavActive;
              return `
                <button
                  type="button"
                  data-nav-tab="${item.id}"
                  title="${esc(item.label)}"
                  class="relative w-16 py-2 px-1 rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white/12 text-white ring-1 ring-amber-400/35'
                      : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }"
                >
                  <span class="${active ? 'text-amber-400' : 'text-slate-400'}">
                    ${icon(item.iconName, 'w-[17px] h-[17px]')}
                  </span>
                  <span class="text-[10px] font-medium truncate max-w-full">${esc(item.shortLabel)}</span>
                  ${(() => {
                    const badge = getNavBadge(state, item.id);
                    return badge
                      ? `<span class="absolute top-1 right-1.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-extrabold leading-4 text-center ${badge.toneClass} tabular-nums">${badge.count}</span>`
                      : '';
                  })()}
                </button>
              `;
            })
            .join('')}
        </nav>
      </div>
      <div class="flex flex-col items-center gap-2 w-full pt-2">
        <button
          type="button"
          data-action="logout"
          title="Sign Out"
          class="w-12 h-11 rounded-xl bg-white/5 hover:bg-red-500/20 border border-white/10 text-slate-300 hover:text-red-100 flex items-center justify-center cursor-pointer"
        >
          ${icon('logout', 'w-4 h-4')}
        </button>
      </div>
    </aside>
  `;

  const mobileBarItems = navItems.slice(0, 5);
  const mobileGridClass =
    mobileBarItems.length === 5
      ? 'grid-cols-5'
      : mobileBarItems.length === 4
      ? 'grid-cols-4'
      : mobileBarItems.length === 3
      ? 'grid-cols-3'
      : 'grid-cols-2';
  const mobileBottomNav = `
    <nav class="md:hidden fixed bottom-0 left-0 right-0 z-40 min-h-16 bg-[#091d4a] border-t border-white/10 px-1 py-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] grid ${mobileGridClass} items-center overflow-hidden">
      ${mobileBarItems
        .map((item) => {
          const active = item.id === resolvedNavActive;
          return `
            <button
              type="button"
              data-nav-tab="${item.id}"
              class="min-h-12 mx-0.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer min-w-0 ${
                active ? 'bg-white/12 text-white' : 'text-slate-300'
              }"
            >
              <span class="relative ${active ? 'text-amber-400' : 'text-slate-400'}">
                ${icon(item.iconName, 'w-[18px] h-[18px]')}
                ${(() => {
                  const badge = getNavBadge(state, item.id);
                  return badge
                    ? `<span class="absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full text-[9px] font-extrabold leading-[15px] text-center ${badge.toneClass} tabular-nums">${badge.count}</span>`
                    : '';
                })()}
              </span>
              <span class="text-[10px] font-medium truncate max-w-full px-1 ${active ? 'text-amber-300 font-semibold' : 'text-slate-300'}">${esc(item.shortLabel)}</span>
            </button>
          `;
        })
        .join('')}
    </nav>
  `;

  let bodyHtml = '';
  if (role === 'superadmin') {
    bodyHtml = renderSuperAdminContent(state);
  } else if (role === 'admin'||coordinator) {
    bodyHtml = renderAdminContent(state);
  } else if (role === 'teacher') {
    bodyHtml = myRecord(state,state.teacherTab==='profile')+renderTeacherContent(state);
  } else {
    bodyHtml = myRecord(state,state.studentTab==='profile')+renderStudentContent(state);
  }
  if(state.desk && !state.isDemoMode && !state.currentUser.mustSetupProfile &&
    (role==='student'||role==='teacher') && !state.desk.records?.[0]?.record &&
    !['profile','fees','leave','leaves','alerts'].includes(activeTab)){
    bodyHtml=myRecord(state,true);
  }

  return `
    <div data-portal="${role}" class="campus-shell w-full max-w-full min-h-screen flex overflow-x-clip text-slate-900 dark:text-slate-100">
      <aside class="hidden lg:block w-64 shrink-0 sidebar-navy-gold sticky top-0 h-screen">
        ${sidebarContent}
      </aside>

      ${tabletRail}

      ${
        state.mobileDrawerOpen
          ? `
        <div class="fixed inset-0 z-50 lg:hidden flex">
          <div data-action="close-drawer" class="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"></div>
          <aside class="relative w-72 max-w-[85vw] h-full sidebar-navy-gold z-10 shadow-2xl">
            ${sidebarContent}
          </aside>
        </div>
      `
          : ''
      }

      ${renderNotificationDrawer(state)}
      ${renderLockedModuleModal(state)}
      ${renderFactoryResetModal(state)}
      ${renderUserPasswordModal(state)}
      ${renderLockSchoolModal(state)}
      ${renderEditSchoolModal(state)}
      ${renderPostLoginOnboardingModal(state)}
      ${renderAdminLaunchPopupModal(state)}
      ${renderFamilyInvoiceModal(state)}
      ${renderScholarshipModal(state)}
      ${renderEditFeeModal(state)}
      ${renderTimetableModal(state)}
      ${renderClassLockModal(state)}
      ${renderRejectTrxModal(state)}
      ${renderStudentFeeApproachingModal(state)}
      ${renderAnnouncementPopupModal(state)}
      ${renderFirstLoginSetupModal(state)}
      ${renderDeleteSchoolModal(state)}
      ${renderCoursePdfViewerModal(state)}
      ${renderAssignmentReviewModal(state)}
      ${renderStudentAssignmentSubmitModal(state)}
      ${renderInstallApkModal(state)}
      ${renderModuleLaunchPopupModal(state)}

      <div class="flex-1 min-w-0 w-full flex flex-col">
        ${
          state.isDemoMode
            ? `<div class="bg-[#091d4a] text-white border-b border-amber-400/40 px-3 sm:px-6 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs no-print w-full">
                <div class="flex items-center justify-between gap-2 min-w-0 w-full sm:w-auto">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="px-2 py-0.5 rounded bg-amber-400 text-[#071947] font-bold text-[10px] uppercase tracking-wider shrink-0">Demo</span>
                    <span class="text-slate-200 truncate text-[11px]">Sandbox memory · Real school DB untouched</span>
                  </div>
                  <button type="button" data-action="exit-demo" class="sm:hidden h-8 px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold shrink-0 whitespace-nowrap cursor-pointer">Exit Demo</button>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 w-full sm:w-auto sm:shrink-0">
                  <button type="button" data-demo-switch-role="admin" class="h-8 sm:h-7 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer ${role === 'admin' ? 'bg-amber-400 text-[#071947]' : 'bg-white/10 text-slate-200 hover:bg-white/20'}">Principal</button>
                  <button type="button" data-demo-switch-role="teacher" class="h-8 sm:h-7 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer ${role === 'teacher' ? 'bg-amber-400 text-[#071947]' : 'bg-white/10 text-slate-200 hover:bg-white/20'}">Teacher</button>
                  <button type="button" data-demo-switch-role="student" class="h-8 sm:h-7 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer ${role === 'student' ? 'bg-amber-400 text-[#071947]' : 'bg-white/10 text-slate-200 hover:bg-white/20'}">Student</button>
                  <button type="button" data-action="reset-demo" class="h-8 sm:h-7 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-300 text-[11px] font-semibold whitespace-nowrap cursor-pointer">Reset</button>
                  <button type="button" data-action="exit-demo" class="hidden sm:inline-flex items-center h-7 px-2.5 rounded-lg bg-red-600/90 hover:bg-red-600 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer">Exit Demo</button>
                </div>
              </div>`
            : ''
        }
        <header class="topbar-suited sticky top-0 z-30 h-14 sm:h-16 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 no-print w-full">
          <div class="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              data-action="open-drawer"
              aria-label="Open menu"
              class="lg:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-50 cursor-pointer shrink-0"
            >
              ${icon('menu', 'w-5 h-5')}
            </button>
            <div class="min-w-0">
              <h1 class="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                ${esc(roleHeaderTitle)}
              </h1>
              <p class="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                ${esc(displayName)} · ${esc(state.selectedDate)}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
            ${
              role !== 'superadmin'
                ? `<button
              type="button"
              data-action="open-feature-popup"
              title="Attendance, Fees &amp; Courses Guide"
              class="h-9 sm:h-10 px-2 sm:px-3 rounded-xl border border-[#0a2463]/20 dark:border-amber-400/35 bg-[#0a2463]/5 dark:bg-amber-400/10 hover:bg-[#0a2463]/10 text-[#0a2463] dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              ${icon('grid', 'w-3.5 h-3.5')}
              <span class="hidden md:inline">Features</span>
            </button>
            <button
              type="button"
              data-action="open-notif-panel"
              title="Open Notifications"
              class="relative h-9 sm:h-10 px-2 sm:px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              ${icon('bell', 'w-4 h-4')}
              <span class="hidden sm:inline">Alerts</span>
              ${
                unreadCount > 0
                  ? `<span class="px-1.5 rounded-full bg-rose-600 text-white text-xs">${unreadCount>9?'9+':unreadCount}</span>`
                  : ''
              }
            </button>
            <button
              type="button"
              data-nav-tab="hxai"
              title="Open HxAI Assistant"
              class="h-9 sm:h-10 px-2 sm:px-3 rounded-xl border border-amber-400/40 bg-amber-400/10 hover:bg-amber-400/20 text-[#0a2463] dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              ${icon('hxai', 'w-4 h-4 text-amber-500')}
              <span class="hidden md:inline">AI Assistant</span>
            </button>`
                : ''
            }
            <button
              type="button"
              data-action="toggle-theme"
              aria-label="Toggle theme"
              class="w-9 h-9 sm:w-auto sm:h-10 sm:px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-amber-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              ${icon(state.theme === 'light' ? 'moon' : 'sun', 'w-4 h-4')}
              <span class="hidden md:inline">${state.theme === 'light' ? 'Dark' : 'Light'}</span>
            </button>
            <button
              type="button"
              data-action="logout"
              title="Sign Out"
              aria-label="Sign Out"
              class="h-9 sm:h-10 px-2 sm:px-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
            >
              ${icon('logout', 'w-4 h-4')}
              <span class="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        ${role==='superadmin'?'':renderLaunchCountdownBanner(state)}
        ${renderOfflineBanner(state)}

        <main class="portal-content flex-1 min-w-0 p-3.5 sm:p-6 lg:p-8 pb-24 md:pb-8 max-w-7xl w-full mx-auto space-y-5">
          ${role==='teacher' && activeTab==='today' && !state.activeClassId && !state.currentUser.mustSetupProfile ? renderTeacherPeriod(state) : ''}
          ${(role==='teacher'||role==='student')&&activeTab==='today'&&!state.activeClassId&&!state.currentUser.mustSetupProfile&&(!state.desk||state.desk.records?.[0]?.record)?`
            <section class="day-heading">
              <div><small>${esc(role==='teacher'?'Faculty':'Student')} · ${esc(state.currentUser.id)}</small>
              <h2>${esc(displayName)}</h2>
              <p>${[role==='teacher'?state.currentUser.subjectDetails:state.currentUser.className,state.selectedDate].filter(Boolean).map(v=>esc(v!)).join(' &nbsp;·&nbsp; ')}</p></div>
              <div class="day-tools"><button data-nav-tab="courses">${icon('subjects','w-4 h-4')} Courses</button>
                <button data-nav-tab="exams">${icon('schedule','w-4 h-4')} Exams</button></div>
            </section>
            ${roleInsights(state)}`:''}
          ${bodyHtml}
        </main>
      </div>

      ${mobileBottomNav}
      ${renderFloatingInstallApkWidget(state)}
    </div>
  `;
}

function renderDatePickerBar(state: PortalState): string {
  return `
    <div class="card-surface px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2 min-w-0">
        <span class="text-slate-500 dark:text-slate-400 shrink-0">${icon('calendar', 'w-4 h-4')}</span>
        <label class="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">Choose Date</label>
        <input
          type="date"
          data-action="change-date"
          value="${esc(state.selectedDate)}"
          class="flex-1 min-w-[140px] max-w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-medium text-slate-900 dark:text-white"
        />
      </div>
      <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
        ${state.availableDates
          .slice(0, 4)
          .map(
            (d) => `
          <button
            type="button"
            data-date-chip="${esc(d)}"
            class="h-9 px-3 rounded-lg text-xs font-mono font-medium shrink-0 transition-colors cursor-pointer ${
              d === state.selectedDate
                ? 'bg-[#0a2463] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }"
          >
            ${esc(d)}
          </button>
        `
          )
          .join('')}
      </div>
    </div>
  `;
}

function renderPasswordResetRequestsCard(state: PortalState): string {
  const pendingResets = state.passwordResetRequests.filter((r) => r.status === 'Pending');
  if (pendingResets.length === 0) return '';
  return `
    <div class="card-surface p-5 space-y-3 border-amber-300 dark:border-amber-700 animate-enter">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="text-amber-600 dark:text-amber-400">${icon('key', 'w-4 h-4')}</span>
          <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Password Reset Requests (${pendingResets.length})</h3>
        </div>
        <span class="text-[11px] font-medium text-slate-500 dark:text-slate-400">Shows if requested from Login or Profile</span>
      </div>
      <div class="space-y-2.5">
        ${pendingResets
          .map(
            (r) => `
          <div class="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <p class="text-sm font-bold text-slate-900 dark:text-white">${esc(r.userName)} (<span class="font-mono">${esc(r.userId)}</span>)</p>
                <span class="px-2 py-0.5 rounded-md text-[11px] font-bold ${
                  r.source === 'login_side'
                    ? 'bg-blue-100 text-blue-900 dark:bg-blue-900/60 dark:text-blue-200'
                    : 'bg-purple-100 text-purple-900 dark:bg-purple-900/60 dark:text-purple-200'
                }">
                  ${r.source === 'login_side' ? 'Requested from Login Screen' : 'Requested from Inside App'}
                </span>
              </div>
              <p class="text-xs text-slate-600 dark:text-slate-300">${esc(r.className)} · ${esc(r.requestedAt)}${r.reason ? ` · "${esc(r.reason)}"` : ''}</p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <input id="reset-custom-${esc(r.id)}" placeholder="${DEFAULT_RELATIVE_PASSWORD}" class="w-28 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono" />
              <button type="button" data-approve-reset="${esc(r.id)}" class="h-9 px-3 rounded-lg bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold cursor-pointer">Accept</button>
              <button type="button" data-reject-reset="${esc(r.id)}" class="h-9 px-3 rounded-lg border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer">Reject</button>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    </div>
  `;
}

function parseHHMMToMinutes(hhmm?: string): number {
  if (!hhmm) return -1;
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return -1;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min)) return -1;
  return h * 60 + min;
}

function getCurrentMinutesOfDay(): { totalMins: number; labelHHMM: string } {
  const now = new Date();
  const h = now.getHours();
  const m = now.getMinutes();
  return {
    totalMins: h * 60 + m,
    labelHHMM: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
  };
}

function renderLeaveReviewCard(
  leaves: StudentLeaveRequest[],
  heading: string,
  emptyLabel = 'No leave requests yet.'
): string {
  const pendingLeaves = leaves.filter((l) => l.status === 'Pending');
  const reviewedLeaves = leaves.filter((l) => l.status !== 'Pending').slice(0, 20);
  const allOrdered = [...pendingLeaves, ...reviewedLeaves];
  if (allOrdered.length === 0) {
    return `
      <div class="card-surface p-6 text-center text-xs text-slate-500">
        ${esc(emptyLabel)}
      </div>
    `;
  }
  return `
    <div class="card-surface p-5 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">${esc(heading)} (${pendingLeaves.length} waiting)</h3>
        <span class="text-[11px] text-slate-500 dark:text-slate-400">Accepting automatically marks attendance as Leave (L) for requested days</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        ${allOrdered
          .map((r) => {
            const isTeacherLeave = r.applicantRole === 'teacher';
            const quotaLabel = r.annualLimit
              ? `Yearly leaves used: ${r.annualUsedAfter ?? 0} / ${r.annualLimit}`
              : '';
            return `
          <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex flex-col justify-between gap-3">
            <div class="min-w-0 text-xs space-y-1">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span class="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                    isTeacherLeave
                      ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                      : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                  }">${isTeacherLeave ? 'Teacher' : 'Student'}</span>
                  <p class="font-bold text-slate-900 dark:text-white truncate">${esc(r.studentName)} (${esc(r.studentId)})</p>
                </div>
                <span class="px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                  r.status === 'Approved'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : r.status === 'Rejected'
                    ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                }">${r.status === 'Approved' ? 'Accepted' : r.status === 'Rejected' ? 'Rejected' : 'Waiting'}</span>
              </div>
              <p class="text-slate-600 dark:text-slate-300 font-medium">${esc(r.gradeSection)} · ${esc(r.type)} · ${esc(r.fromDate)}${r.toDate !== r.fromDate ? ` → ${esc(r.toDate)}` : ''} (${r.days} day${r.days > 1 ? 's' : ''})</p>
              <p class="text-slate-600 dark:text-slate-300">${esc(r.reason)}</p>
              ${
                r.coverTeacherName
                  ? `<p class="text-[11px] font-semibold text-amber-700 dark:text-amber-300">Substitute Cover: ${esc(r.coverTeacherName)} (${esc(r.coverTeacherId)})</p>`
                  : ''
              }
              ${quotaLabel ? `<p class="text-[11px] font-mono text-slate-500 dark:text-slate-400">${esc(quotaLabel)}</p>` : ''}
              ${r.status === 'Approved' ? `<p class="text-[11px] font-semibold text-amber-700 dark:text-amber-400">${isTeacherLeave ? 'Teacher Attendance marked as Leave' : 'Attendance automatically marked as Leave (L)'}</p>` : ''}
            </div>
            ${
              r.status === 'Pending'
                ? `<div class="flex items-center gap-2 pt-1">
                    <button type="button" data-approve-leave="${esc(r.id)}" class="flex-1 h-9 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer">Accept &amp; Mark Leave</button>
                    <button type="button" data-reject-leave="${esc(r.id)}" class="h-9 px-3.5 rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold cursor-pointer">Reject</button>
                  </div>`
                : `<p class="text-[11px] text-slate-400">Reviewed ${r.reviewedBy ? `by ${esc(r.reviewedBy)}` : ''}</p>`
            }
          </div>
        `;
          })
          .join('')}
      </div>
    </div>
  `;
}

function renderAdminTeacherAttendanceAndSubs(state: PortalState): string {
  const teachers = state.directory.filter((u) => u.role === 'teacher' && u.isActive !== false);
  const attMap = new Map<string, TeacherAttendanceRecord>();
  for (const r of state.teacherAttendance || []) {
    attMap.set(r.teacherId.toLowerCase(), r);
  }
  const activeSubs = (state.teacherSubstitutions || []).filter((s) => s.status === 'active');
  const presentCount = teachers.filter((t) => attMap.get(t.id.toLowerCase())?.status === 'Present').length;
  const lateCount = teachers.filter((t) => attMap.get(t.id.toLowerCase())?.status === 'Late').length;
  const leaveCount = teachers.filter((t) => attMap.get(t.id.toLowerCase())?.status === 'Leave').length;

  return `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-7 card-surface p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Faculty Attendance &amp; Late Notifications (${esc(state.selectedDate)})</h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Marking a teacher Late sends instant Late Teacher alert. Marking Present auto-ends active substitution.</p>
          </div>
          <div class="flex items-center gap-1.5 text-[11px] font-bold">
            <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">${presentCount} Present</span>
            <span class="px-2 py-0.5 rounded bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300">${lateCount} Late</span>
            <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">${leaveCount} Leave</span>
          </div>
        </div>
        ${
          teachers.length === 0
            ? `<p class="text-xs text-slate-500 py-3">No active teachers found in school directory.</p>`
            : `<div class="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto pr-1">
                ${teachers
                  .map((t) => {
                    const rec = attMap.get(t.id.toLowerCase());
                    const statusText = rec?.status || 'Unmarked';
                    const isLeaveLocked = Boolean(
                      rec?.acceptedLeaveLocked || (rec?.status === 'Leave' && rec?.markedBy === 'leave')
                    );
                    const subCovering = activeSubs.find(
                      (s) => s.permanentTeacherId.toLowerCase() === t.id.toLowerCase()
                    );
                    const badgeCls =
                      statusText === 'Present'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : statusText === 'Late'
                        ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                        : statusText === 'Leave'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        : statusText === 'Absent'
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
                    return `
                  <div class="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div class="min-w-0">
                      <div class="flex items-center gap-2 flex-wrap">
                        <p class="font-semibold text-slate-900 dark:text-white truncate">${esc(t.name)} <span class="font-mono text-[11px] text-slate-500">(${esc(t.id)})</span></p>
                        <span class="px-2 py-0.5 rounded text-[10px] font-bold ${badgeCls}">${esc(statusText)}${rec?.checkInTime ? ` · ${esc(rec.checkInTime)}` : ''}</span>
                        ${isLeaveLocked ? `<span class="px-2 py-0.5 rounded bg-amber-200 dark:bg-amber-900 text-amber-950 dark:text-amber-200 text-[10px] font-extrabold">Accepted Leave · Locked</span>` : ''}
                      </div>
                      ${
                        subCovering
                          ? `<p class="text-[11px] text-amber-700 dark:text-amber-300 font-medium mt-0.5">Covered by ${esc(subCovering.substituteTeacherName)} until ${esc(subCovering.endDate)}</p>`
                          : rec?.note
                          ? `<p class="text-[11px] text-slate-500 truncate mt-0.5">${esc(rec.note)}</p>`
                          : ''
                      }
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
                      <button type="button" data-admin-teacher-att="${esc(t.id)}" data-att-status="Present" ${isLeaveLocked ? 'disabled' : ''} class="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-[11px] font-semibold cursor-pointer">Present</button>
                      <button type="button" data-admin-open-alert="${esc(t.id)}" data-admin-open-alert-name="${esc(t.name)}" class="h-8 px-2.5 rounded-lg bg-[#081A42] hover:bg-[#0B1F4B] text-[#FFBA05] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer" title="Send Class, Duty, Attendance or Custom Alert">
                        ${icon('bell-ring', 'w-3 h-3')}
                        <span>Send Alert</span>
                      </button>
                      <button type="button" data-admin-late-alert="${esc(t.id)}" ${isLeaveLocked ? 'disabled' : ''} class="h-8 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer" title="Mark Late &amp; Send Push Notification">
                        <span>Late</span>
                      </button>
                      <button type="button" data-admin-teacher-att="${esc(t.id)}" data-att-status="Absent" ${isLeaveLocked ? 'disabled' : ''} class="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-semibold cursor-pointer">Absent</button>
                    </div>
                  </div>`;
                  })
                  .join('')}
              </div>`
        }
      </div>

      <div class="lg:col-span-5 card-surface p-5 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Active Class Substitutions (${activeSubs.length})</h3>
          <span class="text-[11px] text-slate-500">Auto-ends on check-in</span>
        </div>
        ${
          activeSubs.length === 0
            ? `<p class="text-xs text-slate-500 py-3">No active teacher substitutions right now.</p>`
            : `<div class="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                ${activeSubs
                  .map(
                    (s) => `
                  <div class="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-1.5 text-xs">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <p class="font-bold text-slate-900 dark:text-white truncate">${esc(s.gradeLabel || 'Class')} · ${s.durationDays}d</p>
                        <p class="text-[11px] text-slate-700 dark:text-slate-200"><strong>${esc(s.substituteTeacherName)}</strong> covering for <strong>${esc(s.permanentTeacherName)}</strong></p>
                      </div>
                      <button type="button" data-end-substitution="${esc(s.id)}" class="h-7 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-[11px] font-semibold text-amber-900 dark:text-amber-200 shrink-0 cursor-pointer">End</button>
                    </div>
                    <p class="text-[11px] font-mono text-slate-500">${esc(s.startDate)} → ${esc(s.endDate)}${s.reason ? ` · ${esc(s.reason)}` : ''}</p>
                  </div>`
                  )
                  .join('')}
              </div>`
        }
      </div>
    </div>
  `;
}

function renderAdminContent(state: PortalState): string {
  const marked = state.classes.filter((c) => c.status === 'marked');
  const pending = state.classes.filter((c) => c.status !== 'marked');
  const markedStudents = marked.flatMap((c) => c.students);
  const present = markedStudents.filter((s) => s.status === 'P').length;
  const absent = markedStudents.filter((s) => s.status === 'A').length;
  const leave = markedStudents.filter((s) => s.status === 'L').length;
  const rate = markedStudents.length > 0 ? ((present / markedStudents.length) * 100).toFixed(1) : '—';

  if(state.adminTab==='coordination')return desk(state,renderDatePickerBar(state),renderPasswordResetRequestsCard(state));
  if (state.adminTab === 'overview') {
    const yearStats = state.yearAnalytics;
    const pendingLeavesCount = state.leaveRequests.filter((l) => l.status === 'Pending').length;
    return `
      ${attendanceOverview(state,present,absent,leave,marked.length)}
      <div class="action-strip">
        ${(() => {
          const feeProofs = state.feeChallans.filter((c) => c.status === 'PendingVerification').length;
          const openQueries = (state.desk?.tickets || []).filter((t) => !t.reply).length;
          return `
            <button data-nav-tab="reports" style="--act:#f59e0b" data-triggered="${pendingLeavesCount > 0 ? 'true' : 'false'}">
              <span class="act-icon">${icon('leave', 'w-4 h-4')}</span>
              <span class="act-label">Leave requests<span>${pendingLeavesCount > 0 ? 'Needs review' : 'All caught up'}</span></span>
              <b>${pendingLeavesCount}</b>
            </button>
            <button data-nav-tab="fees" style="--act:#10b981" data-triggered="${feeProofs > 0 ? 'true' : 'false'}">
              <span class="act-icon">${icon('receipt', 'w-4 h-4')}</span>
              <span class="act-label">Fee proofs<span>${feeProofs > 0 ? 'Verify slips' : 'Up to date'}</span></span>
              <b>${feeProofs}</b>
            </button>
            <button data-nav-tab="coordination" style="--act:#38bdf8" data-triggered="${openQueries > 0 ? 'true' : 'false'}">
              <span class="act-icon">${icon('directory', 'w-4 h-4')}</span>
              <span class="act-label">Open queries<span>${openQueries > 0 ? 'Reply needed' : 'Inbox clear'}</span></span>
              <b>${openQueries}</b>
            </button>
          `;
        })()}
      </div>
      ${pendingLeavesCount?renderLeaveReviewCard(state.leaveRequests.filter(l=>l.status==='Pending'),'Pending leave requests'):''}
      ${renderPasswordResetRequestsCard(state)}
      <section class="day-tools">
        <div class="flex justify-between items-center gap-3 flex-wrap"><h2 class="font-display font-bold text-lg">Daily attendance</h2>
        <div class="flex items-center gap-2 flex-wrap">
          <button type="button" data-nav-tab="analytics" class="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            ${icon('chart', 'w-4 h-4')}
            <span>Yearly Records</span>
          </button>
          <button data-action="export-attendance-csv" class="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
            ${icon('download', 'w-4 h-4')}
            <span>Download Excel</span>
          </button>
          <button data-action="sync-cloud-db" class="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0a2463] dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
            ${icon('upload', 'w-4 h-4')}
            <span>${busyBtnContent(state, 'sync-cloud', 'Save to Cloud')}</span>
          </button>
          ${
            pending.length > 0
              ? `<button data-action="broadcast-reminder" class="h-10 px-4 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
                  <span class="text-amber-400">${icon('send', 'w-4 h-4')}</span>
                  <span>${busyBtnContent(state, 'broadcast', `Remind Pending (${pending.length})`)}</span>
                </button>`
              : ''
          }
        </div>
        </div>
        ${renderDatePickerBar(state)}
      </section>

      <div class="metric-row grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <div class="card-surface p-4 flex items-start justify-between gap-2">
          <div>
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Present Rate</span>
            <p class="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">${rate}${rate === '—' ? '' : '%'}</p>
          </div>
          <div class="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#0a2463] dark:text-amber-400 flex items-center justify-center shrink-0">
            ${icon('overview', 'w-4 h-4')}
          </div>
        </div>
        <div class="card-surface p-4 flex items-start justify-between gap-2">
          <div>
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Classes Done</span>
            <p class="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">${marked.length} / ${state.classes.length}</p>
          </div>
          <div class="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#0a2463] dark:text-amber-400 flex items-center justify-center shrink-0">
            ${icon('classes', 'w-4 h-4')}
          </div>
        </div>
        <div class="card-surface p-4 flex items-start justify-between gap-2">
          <div>
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Present Today</span>
            <p class="font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">${present}</p>
          </div>
          <div class="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            ${icon('check-circle', 'w-4 h-4')}
          </div>
        </div>
        <div class="card-surface p-4 flex items-start justify-between gap-2">
          <div>
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Absent · Leave</span>
            <p class="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">${absent} <span class="text-sm font-medium text-slate-400">A</span> · ${leave} <span class="text-sm font-medium text-slate-400">L</span></p>
          </div>
          <div class="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            ${icon('alert', 'w-4 h-4')}
          </div>
        </div>
      </div>
      <nav aria-label="School management" class="admin-shortcuts grid grid-cols-2 xl:grid-cols-4 gap-3">
        ${([
          ['coordination','directory','Coordination','Accounts & requests', '#7962e7'],
          ['fees','receipt','Finance','Fees & receipts','#069486'],
          ['subjects','schedule','Timetable','Classes & periods','#347ada'],
          ['reports','leave','Administration','Leaves & settings','#d68b28']
        ] as const).map(([tab,glyph,title,hint,color]) => {
          const b = getNavBadge(state, tab);
          return `<button type="button" data-nav-tab="${tab}" style="--tile:${color}" class="relative card-surface p-4 flex flex-wrap gap-3 text-left items-center cursor-pointer">
            <span class="tile-icon">${icon(glyph,'w-5 h-5')}</span>
            <span class="min-w-0 flex-1"><b class="block text-sm">${title}</b><span class="text-xs text-slate-500 dark:text-slate-400">${hint}</span></span>
            ${b ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold ${b.toneClass} tabular-nums shadow-xs">${b.count}</span>` : ''}
          </button>`;
        }).join('')}
      </nav>

      ${(() => {
        const yStats = yearStats;
        const graphPresent = yStats ? yStats.overallPresent : present;
        const graphAbsent = yStats ? yStats.overallAbsent : absent;
        const graphLeave = yStats ? yStats.overallLeave : leave;
        const monthlyPoints: MonthlyCatalogPoint[] = yStats?.monthlyCatalog?.length
          ? yStats.monthlyCatalog
          : state.classes.slice(0, 12).map((c) => {
              const cPresent = c.students.filter((s) => s.status === 'P').length;
              const cAbsent = c.students.filter((s) => s.status === 'A').length;
              const cLeave = c.students.filter((s) => s.status === 'L').length;
              const tot = cPresent + cAbsent + cLeave;
              return {
                monthKey: c.code || c.id,
                label: c.gradeLabel.replace('Class ', 'C'),
                present: cPresent,
                absent: cAbsent,
                leave: cLeave,
                rate: tot > 0 ? Math.round((cPresent / tot) * 100) : 0,
              };
            });
        return `
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 animate-tab-enter">
          ${renderWheelGraph(
            graphPresent,
            graphAbsent,
            graphLeave,
            yStats ? `School Attendance Wheel (${yStats.year})` : `Today Attendance Wheel (${state.selectedDate})`,
            yStats ? 'Overall year-to-date day-wise attendance breakdown' : 'Live campus roll-call distribution across classes'
          )}
          ${renderMonthlyCatalogGraph(
            monthlyPoints,
            yStats ? `Monthly Attendance Catalog (${yStats.year})` : 'Class-Wise Attendance Bar Chart',
            yStats ? 'Month-by-month percentage of students present' : 'Present attendance % per class section'
          )}
        </div>`;
      })()}

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div class="lg:col-span-7 card-surface p-5 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="text-amber-600 dark:text-amber-400">${icon('schedule', 'w-4 h-4')}</span>
              <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Classes Waiting for Roll Call (${pending.length})</h3>
            </div>
            <span class="text-xs text-slate-500">Pending roll call</span>
          </div>
          ${
            pending.length === 0
              ? `<div class="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2.5">
                  ${icon('check-circle', 'w-4 h-4 shrink-0')}
                  <span>All classes finished attendance for ${esc(state.selectedDate)}.</span>
                </div>`
                : `<div class="roll-queue divide-y divide-slate-100 dark:divide-slate-800">
                  ${pending
                    .map((c) => {
                      const teachers = state.directory.filter((u) => u.role === 'teacher' && u.isActive !== false);
                      const freeSet = new Set((state.freePoolTeacherIds || []).map((id) => id.toLowerCase()));
                      const unassigned = !c.teacherId || c.teacherName === 'Unassigned';
                      return `
                    <div class="py-3 first:pt-0 last:pb-0 space-y-2">
                      <div class="flex items-center justify-between gap-3">
                        <div class="min-w-0">
                          <div class="flex items-center gap-2 flex-wrap">
                            <p class="text-sm font-semibold text-slate-900 dark:text-white truncate">${esc(c.gradeLabel)} · Daily Attendance</p>
                            ${unassigned ? `<span class="px-2 py-0.5 rounded-md bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300 text-[10px] font-bold">Unassigned</span>` : ''}
                          </div>
                          <p class="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">Class Teacher: ${esc(c.teacherName)}${c.teacherId ? ` (${esc(c.teacherId)})` : ''} · ${c.totalStudents} students</p>
                        </div>
                        ${
                          !unassigned
                            ? `<button data-nudge-class="${esc(c.id)}" class="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0a2463] hover:text-[#0a2463] dark:hover:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer">
                                <span class="text-amber-600 dark:text-amber-400">${icon('bell-ring', 'w-3.5 h-3.5')}</span>
                                <span>Remind</span>
                              </button>`
                            : ''
                        }
                      </div>
                    <details ${unassigned?'open':''}><summary class="text-xs font-semibold cursor-pointer text-indigo-600 dark:text-blue-300">${unassigned?'Assign teacher':'Change teacher'}</summary><div class="mt-2 flex items-center gap-2">
                        <select id="inline-incharge-${esc(c.code)}" class="flex-1 h-9 px-2.5 rounded-xl border ${unassigned ? 'border-amber-400 bg-amber-50/40 dark:bg-amber-950/20' : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'} text-xs text-slate-900 dark:text-white">
                          <option value="">-- Choose Class Teacher --</option>
                          ${teachers
                            .map((t) => {
                              const isFree = freeSet.has(t.id.toLowerCase());
                              return `<option value="${esc(t.id)}" ${t.id.toLowerCase() === (c.teacherId || '').toLowerCase() ? 'selected' : ''}>${esc(t.name)} (${esc(t.id)})${isFree ? ' [Free Pool]' : ''}</option>`;
                            })
                            .join('')}
                        </select>
                        <button type="button" data-inline-assign-incharge="${esc(c.code)}" class="h-9 px-3.5 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold shrink-0 cursor-pointer">
                          ${unassigned ? 'Assign' : 'Update'}
                        </button>
                    </div></details>
                    </div>
                  `;
                    })
                    .join('')}
                </div>`
          }
        </div>

        <div class="lg:col-span-5 card-surface p-5 space-y-4">
          <div class="flex items-center gap-2">
            <span class="text-[#0a2463] dark:text-amber-400">${icon('alert', 'w-4 h-4')}</span>
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Students Marked Absent Today</h3>
          </div>
          ${
            state.watchlist.length === 0
              ? `<p class="text-xs text-slate-500 py-2">No students flagged as absent today.</p>`
              : state.watchlist
                  .slice(0, 6)
                  .map(
                    (w) => `
                  <div class="p-3 rounded-xl bg-red-50/60 dark:bg-red-950/25 border border-red-200/80 dark:border-red-900/60 flex items-center justify-between gap-2 text-xs">
                    <div class="min-w-0">
                      <p class="font-semibold text-red-900 dark:text-red-200 truncate">${esc(w.name)} · ${esc(w.id)}</p>
                      <p class="text-red-700 dark:text-red-300 mt-0.5">${esc(w.gradeSection)} · ${w.consecutiveDays}d absent</p>
                    </div>
                    <button data-notify-guardian="${esc(w.id)}" ${w.notified ? 'disabled' : ''} class="h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-red-200 dark:border-red-800 font-semibold shrink-0 cursor-pointer disabled:opacity-50">
                      ${w.notified ? 'Alerted' : 'Notify Parent'}
                    </button>
                  </div>
                `
                  )
                  .join('')
          }
        </div>
      </div>

      ${renderAdminTeacherAttendanceAndSubs(state)}
    `;
  }

  if (state.adminTab === 'analytics') {
    const ya = state.yearAnalytics;
    if (!ya) {
      return `<div class="card-surface p-6 text-xs text-slate-500">Loading yearly attendance records...</div>`;
    }

    const filteredStudents = ya.students.filter((s) => {
      const classOk = state.analyticsClassFilter === 'All' || s.className === state.analyticsClassFilter;
      const q = state.analyticsStudentSearch.trim().toLowerCase();
      const searchOk =
        !q ||
        s.studentId.toLowerCase().includes(q) ||
        s.studentName.toLowerCase().includes(q) ||
        (s.nickname && s.nickname.toLowerCase().includes(q));
      return classOk && searchOk;
    });

    const selectedStudent =
      ya.students.find((s) => s.studentId.toLowerCase() === state.analyticsStudentId.toLowerCase()) ||
      filteredStudents[0] ||
      ya.students[0];

    const selectedClassObj =
      state.analyticsClassFilter === 'All'
        ? null
        : ya.byClass.find((c) => c.gradeName === state.analyticsClassFilter) || null;

    const classMonthlyCatalog = (() => {
      if (state.analyticsClassFilter === 'All') return ya.monthlyCatalog;
      const months = ya.monthlyCatalog.map((m, idx) => {
        const p = filteredStudents.reduce((a, s) => a + (s.monthlyCatalog[idx]?.present || 0), 0);
        const ab = filteredStudents.reduce((a, s) => a + (s.monthlyCatalog[idx]?.absent || 0), 0);
        const lv = filteredStudents.reduce((a, s) => a + (s.monthlyCatalog[idx]?.leave || 0), 0);
        const tot = p + ab + lv;
        return {
          ...m,
          present: p,
          absent: ab,
          leave: lv,
          rate: tot > 0 ? Number(((p / tot) * 100).toFixed(1)) : 0,
        };
      });
      return months;
    })();

    const wheelP = selectedClassObj ? selectedClassObj.presentMarks : ya.overallPresent;
    const wheelA = selectedClassObj ? selectedClassObj.absentMarks : ya.overallAbsent;
    const wheelL = selectedClassObj ? selectedClassObj.leaveMarks : ya.overallLeave;
    const wheelRate = selectedClassObj ? selectedClassObj.attendanceRate : ya.overallRate;

    return `
      <div class="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90">
        <button type="button" data-nav-tab="registry" class="h-9 px-4 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">Today's Roll Call</button>
        <button type="button" data-nav-tab="analytics" class="h-9 px-4 rounded-lg text-xs font-semibold bg-[#0a2463] text-white cursor-pointer">Yearly Attendance Analytics</button>
      </div>

      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Yearly Attendance Records (${ya.year})</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Easy view by Class or by Student — showing Present days, Absences (holidays), and Leave quota</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <select data-action="change-analytics-year" class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-semibold text-slate-900 dark:text-white">
            ${ya.availableYears
              .map((yr) => `<option value="${yr}" ${yr === ya.year ? 'selected' : ''}>Year ${yr}</option>`)
              .join('')}
          </select>
          <div class="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button type="button" data-analytics-mode="class" class="h-8 px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${
              state.analyticsViewMode === 'class'
                ? 'bg-[#0a2463] text-white'
                : 'text-slate-700 dark:text-slate-300'
            }">By Class</button>
            <button type="button" data-analytics-mode="student" class="h-8 px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${
              state.analyticsViewMode === 'student'
                ? 'bg-[#0a2463] text-white'
                : 'text-slate-700 dark:text-slate-300'
            }">By Student</button>
          </div>
        </div>
      </div>

      ${
        state.analyticsViewMode === 'class'
          ? `
        <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button type="button" data-analytics-class="All" class="h-9 px-3.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
            state.analyticsClassFilter === 'All'
              ? 'bg-amber-400 text-[#091d4a]'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }">All Classes</button>
          ${GRADE_CATALOG.map(
            (g) => `
            <button type="button" data-analytics-class="${esc(g.name)}" class="h-9 px-3.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
              state.analyticsClassFilter === g.name
                ? 'bg-[#0a2463] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }">${esc(g.name)}</button>
          `
          ).join('')}
        </div>

        <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div class="card-surface p-4"><span class="text-xs text-slate-500">Attendance %</span><p class="font-display text-2xl font-bold text-[#0a2463] dark:text-amber-400 tabular-nums mt-1">${wheelRate}%</p></div>
          <div class="card-surface p-4"><span class="text-xs text-slate-500">Days Present</span><p class="font-display text-2xl font-bold text-emerald-600 tabular-nums mt-1">${wheelP}</p></div>
          <div class="card-surface p-4"><span class="text-xs text-slate-500">Total Absences</span><p class="font-display text-2xl font-bold text-red-600 tabular-nums mt-1">${wheelA}</p></div>
          <div class="card-surface p-4"><span class="text-xs text-slate-500">Yearly Leave Limit</span><p class="font-display text-2xl font-bold text-amber-600 tabular-nums mt-1">${ya.annualLeaveLimit} / yr</p></div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          ${renderWheelGraph(
            wheelP,
            wheelA,
            wheelL,
            `${state.analyticsClassFilter === 'All' ? 'Whole School' : state.analyticsClassFilter} Wheel Graph`,
            `Day-wise attendance ratio for ${ya.year}`
          )}
          ${renderMonthlyCatalogGraph(
            classMonthlyCatalog,
            `Monthly Attendance Catalog (${ya.year})`,
            `Month-by-month attendance for ${state.analyticsClassFilter}`
          )}
        </div>

        ${
          state.analyticsClassFilter === 'All'
            ? `
          <div class="card-surface p-5 space-y-3">
            <h3 class="font-display text-base font-bold">Class-by-Class Summary (${ya.year})</h3>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th class="py-2.5 pr-3">Class</th>
                    <th class="py-2.5 pr-3">Class Teacher</th>
                    <th class="py-2.5 pr-3">Students</th>
                    <th class="py-2.5 pr-3">Present</th>
                    <th class="py-2.5 pr-3">Absences</th>
                    <th class="py-2.5 pr-3">Rate</th>
                    <th class="py-2.5">Open</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                  ${ya.byClass
                    .map(
                      (c) => `
                    <tr>
                      <td class="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">${esc(c.gradeName)}</td>
                      <td class="py-2.5 pr-3 text-slate-600 dark:text-slate-300">${esc(c.classInchargeName)}</td>
                      <td class="py-2.5 pr-3 font-mono">${c.totalStudents}</td>
                      <td class="py-2.5 pr-3 font-mono text-emerald-700 dark:text-emerald-400 font-semibold">${c.presentMarks}</td>
                      <td class="py-2.5 pr-3 font-mono text-red-600 dark:text-red-400 font-semibold">${c.absentMarks}</td>
                      <td class="py-2.5 pr-3 font-mono font-bold">${c.attendanceRate}%</td>
                      <td class="py-2.5"><button type="button" data-analytics-class="${esc(c.gradeName)}" class="text-[#0a2463] dark:text-amber-400 font-semibold hover:underline cursor-pointer">View Students</button></td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        `
            : `
          <div class="card-surface p-5 space-y-3">
            <h3 class="font-display text-base font-bold">${esc(state.analyticsClassFilter)} Students (${filteredStudents.length})</h3>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th class="py-2.5 pr-3">Student</th>
                    <th class="py-2.5 pr-3">Present</th>
                    <th class="py-2.5 pr-3">Holidays / Absent</th>
                    <th class="py-2.5 pr-3">Leaves Sent</th>
                    <th class="py-2.5 pr-3">Quota Used</th>
                    <th class="py-2.5 pr-3">Rate</th>
                    <th class="py-2.5">Details</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                  ${filteredStudents
                    .map(
                      (s) => `
                    <tr>
                      <td class="py-2.5 pr-3"><span class="font-semibold text-slate-900 dark:text-white">${esc(s.studentName)}</span> <span class="font-mono text-slate-500">(${esc(s.studentId)})</span></td>
                      <td class="py-2.5 pr-3 font-mono text-emerald-700 dark:text-emerald-400 font-semibold">${s.presentDays}d</td>
                      <td class="py-2.5 pr-3 font-mono text-red-600 dark:text-red-400 font-semibold">${s.absentDays}d</td>
                      <td class="py-2.5 pr-3 font-mono">${s.leaveRequestsSent} (${s.leaveApproved} OK)</td>
                      <td class="py-2.5 pr-3 font-mono">${s.leaveDaysUsed} / ${s.annualLeaveLimit}</td>
                      <td class="py-2.5 pr-3 font-mono font-bold">${s.attendanceRate}%</td>
                      <td class="py-2.5"><button type="button" data-pick-analytics-student="${esc(s.studentId)}" class="px-2.5 py-1 rounded-lg bg-[#0a2463] text-white text-[11px] font-semibold cursor-pointer">Open Card</button></td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        `
        }
      `
          : `
        <div class="card-surface p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div class="relative flex-1">
            <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">${icon('search', 'w-4 h-4')}</span>
            <input data-action="analytics-student-search" value="${esc(state.analyticsStudentSearch)}" placeholder="Type student name or ID (e.g. Std0001)..." class="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
          </div>
          <select data-action="select-analytics-student" class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs sm:w-72">
            ${filteredStudents
              .slice(0, 100)
              .map(
                (s) =>
                  `<option value="${esc(s.studentId)}" ${selectedStudent?.studentId === s.studentId ? 'selected' : ''}>${esc(s.studentId)} — ${esc(s.studentName)} (${esc(s.className)})</option>`
              )
              .join('')}
          </select>
        </div>

        ${
          selectedStudent
            ? `
          <div class="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 class="font-display text-lg font-bold text-slate-900 dark:text-white">${esc(selectedStudent.studentName)} ${selectedStudent.nickname ? `(${esc(selectedStudent.nickname)})` : ''}</h3>
              <p class="text-xs text-slate-500 mt-0.5 font-mono">${esc(selectedStudent.studentId)} · ${esc(selectedStudent.className)} · Class Teacher: ${esc(selectedStudent.classInchargeName)}</p>
            </div>
            <div class="text-left sm:text-right">
              <span class="text-[11px] text-slate-500 block">Yearly Attendance Rate</span>
              <span class="font-display text-2xl font-bold text-[#0a2463] dark:text-amber-400 tabular-nums">${selectedStudent.attendanceRate}%</span>
            </div>
          </div>

          <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div class="card-surface p-4"><span class="text-xs text-slate-500">Present Days</span><p class="font-display text-2xl font-bold text-emerald-600 tabular-nums mt-1">${selectedStudent.presentDays}</p></div>
            <div class="card-surface p-4"><span class="text-xs text-slate-500">Holidays / Absences</span><p class="font-display text-2xl font-bold text-red-600 tabular-nums mt-1">${selectedStudent.absentDays}</p></div>
            <div class="card-surface p-4"><span class="text-xs text-slate-500">Leaves Submitted</span><p class="font-display text-2xl font-bold text-amber-600 tabular-nums mt-1">${selectedStudent.leaveRequestsSent} <span class="text-xs font-normal text-slate-500">(${selectedStudent.leaveApproved} OK)</span></p></div>
            <div class="card-surface p-4"><span class="text-xs text-slate-500">Yearly Leave Quota</span><p class="font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">${selectedStudent.leaveDaysUsed} / ${selectedStudent.annualLeaveLimit}</p><p class="text-[11px] text-slate-500 mt-0.5">${selectedStudent.remainingLeaves} days left</p></div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
            ${renderWheelGraph(
              selectedStudent.presentDays,
              selectedStudent.absentDays,
              selectedStudent.leaveDays,
              `${selectedStudent.studentName} · Attendance Wheel`,
              `Day-wise record in ${ya.year}`
            )}
            ${renderMonthlyCatalogGraph(
              selectedStudent.monthlyCatalog,
              'Monthly Attendance Catalog',
              `Day-wise monthly record for ${selectedStudent.studentId}`
            )}
          </div>

          <div class="card-surface p-5 space-y-3">
            <h3 class="font-display text-base font-bold">Recent Day-by-Day Attendance</h3>
            <div class="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
              ${
                selectedStudent.recentDays.length === 0
                  ? `<p class="text-xs text-slate-500 py-3">No marked attendance days recorded yet.</p>`
                  : selectedStudent.recentDays
                      .map(
                        (d) => `
                    <div class="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p class="font-semibold text-slate-900 dark:text-white">${esc(d.dateKey)} (${esc(d.dateLabel)})</p>
                        <p class="text-slate-500">${esc(d.teacher)}${d.note ? ` · ${esc(d.note)}` : ''}</p>
                      </div>
                      <span class="font-bold ${
                        d.status === 'Present'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : d.status === 'Absent'
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }">${esc(d.status)}</span>
                    </div>
                  `
                      )
                      .join('')
              }
            </div>
          </div>
        `
            : ''
        }
      `
      }
    `;
  }

  if (state.adminTab === 'registry') {
    const markedClasses = state.classes.filter((c) => c.status === 'marked');
    const pendingClasses = state.classes.filter((c) => c.status !== 'marked');
    const totalCampusStudents = state.classes.reduce((sum, c) => sum + c.students.length, 0);
    const totalPresent = state.classes.reduce(
      (sum, c) => sum + c.students.filter((s) => s.status === 'P').length,
      0
    );
    const totalAbsent = state.classes.reduce(
      (sum, c) => sum + c.students.filter((s) => s.status === 'A').length,
      0
    );
    const totalLeave = state.classes.reduce(
      (sum, c) => sum + c.students.filter((s) => s.status === 'L').length,
      0
    );
    const completionPct =
      state.classes.length > 0 ? Math.round((markedClasses.length / state.classes.length) * 100) : 0;
    const campusPresentPct =
      totalCampusStudents > 0 ? ((totalPresent / totalCampusStudents) * 100).toFixed(1) : '0.0';

    const query = state.registryClassSearch.trim().toLowerCase();
    const filtered = state.classes.filter((c) => {
      const matchesStatus =
        state.classStatusFilter === 'all'
          ? true
          : state.classStatusFilter === 'marked'
          ? c.status === 'marked'
          : c.status !== 'marked';
      if (!matchesStatus) return false;
      if (!query) return true;
      return (
        c.gradeLabel.toLowerCase().includes(query) ||
        c.code.toLowerCase().includes(query) ||
        c.teacherName.toLowerCase().includes(query) ||
        c.teacherId.toLowerCase().includes(query) ||
        c.room.toLowerCase().includes(query)
      );
    });

    const inspecting = state.classes.find((c) => c.id === state.inspectingClassId);
    const inspectQuery = state.inspectStudentSearch.trim().toLowerCase();
    const inspectingFilteredStudents = inspecting
      ? inspecting.students.filter((s) => {
          if (state.inspectStatusFilter !== 'all' && s.status !== state.inspectStatusFilter) return false;
          if (!inspectQuery) return true;
          return (
            s.name.toLowerCase().includes(inspectQuery) ||
            s.id.toLowerCase().includes(inspectQuery) ||
            s.roll.toLowerCase().includes(inspectQuery) ||
            (s.guardianName || '').toLowerCase().includes(inspectQuery)
          );
        })
      : [];

    const activeTeachersList = state.directory.filter((u) => u.role === 'teacher' && u.isActive !== false);
    const freePoolSet = new Set((state.freePoolTeacherIds || []).map((id) => id.toLowerCase()));
    const unassignedCount = state.classes.filter((c) => !c.teacherId || c.teacherName === 'Unassigned').length;

    return `
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90">
          <button type="button" data-nav-tab="registry" class="h-9 px-4 rounded-lg text-xs font-semibold bg-[#0a2463] text-white cursor-pointer">Today's Roll Call</button>
          <button type="button" data-nav-tab="analytics" class="h-9 px-4 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">Yearly Attendance Analytics</button>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <button type="button" data-action="auto-assign-faculty" ${state.busyAction === 'auto-assign-faculty' ? 'disabled' : ''} class="h-9 px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer">
            ${icon('roster', 'w-4 h-4')}
            <span>${busyBtnContent(state, 'auto-assign-faculty', `Auto-Assign Unassigned (${unassignedCount}) &amp; Subjects`)}</span>
          </button>
          <button type="button" data-nav-tab="incharges" class="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer">
            Free Pool (${freePoolSet.size})
          </button>
        </div>
      </div>
      ${renderDatePickerBar(state)}

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div class="card-surface p-4 flex items-start justify-between gap-3">
          <div>
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Classes Marked</span>
            <p class="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">${markedClasses.length} <span class="text-sm font-medium text-slate-400">/ ${state.classes.length}</span></p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">${completionPct}% roll call complete</p>
          </div>
          <div class="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#0a2463] dark:text-amber-400 flex items-center justify-center shrink-0">
            ${icon('classes', 'w-4 h-4')}
          </div>
        </div>
        <div class="card-surface p-4 flex items-start justify-between gap-3">
          <div>
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Present</span>
            <p class="font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">${totalPresent}</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">${campusPresentPct}% of ${totalCampusStudents} students</p>
          </div>
          <div class="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            ${icon('check-circle', 'w-4 h-4')}
          </div>
        </div>
        <div class="card-surface p-4 flex items-start justify-between gap-3">
          <div>
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Absent &amp; Leave</span>
            <p class="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">${totalAbsent} <span class="text-xs font-semibold text-rose-600 dark:text-rose-400">A</span> · ${totalLeave} <span class="text-xs font-semibold text-amber-600 dark:text-amber-400">L</span></p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Campus-wide on ${esc(state.selectedDate)}</p>
          </div>
          <div class="w-9 h-9 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 flex items-center justify-center shrink-0">
            ${icon('alert', 'w-4 h-4')}
          </div>
        </div>
        <div class="card-surface p-4 flex items-start justify-between gap-3">
          <div>
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Waiting Roll Call</span>
            <p class="font-display text-2xl font-bold ${pendingClasses.length > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'} mt-1 tabular-nums">${pendingClasses.length}</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">${pendingClasses.length > 0 ? 'Awaiting class teacher' : 'All classes submitted'}</p>
          </div>
          <div class="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
            ${icon('schedule', 'w-4 h-4')}
          </div>
        </div>
      </div>

      <div class="card-surface p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2.5">
          <div class="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
            ${(
              [
                { id: 'all', label: `All (${state.classes.length})` },
                { id: 'marked', label: `Done (${markedClasses.length})` },
                { id: 'pending', label: `Waiting (${pendingClasses.length})` },
              ] as const
            )
              .map(
                (f) => `
              <button type="button" data-class-filter="${f.id}" class="h-9 px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  state.classStatusFilter === f.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }">${f.label}</button>
            `
              )
              .join('')}
          </div>
          <div class="relative w-full sm:w-64 sm:flex-initial">
            <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon('search', 'w-4 h-4')}</span>
            <input
              type="text"
              data-action="registry-class-search"
              value="${esc(state.registryClassSearch)}"
              placeholder="Search class or teacher..."
              class="w-full h-10 pl-9 ${state.registryClassSearch ? 'pr-8' : 'pr-3'} rounded-xl border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-[#0a2463]/20"
            />
            ${
              state.registryClassSearch
                ? `<button type="button" data-action="clear-registry-search" aria-label="Clear class search" class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer">${icon('close', 'w-3.5 h-3.5')}</button>`
                : ''
            }
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          ${
            pendingClasses.length > 0
              ? `<button type="button" data-action="broadcast-reminder" class="h-10 px-3.5 rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 text-amber-900 dark:text-amber-200 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer">
                  ${icon('send', 'w-3.5 h-3.5')}
                  <span>${busyBtnContent(state, 'broadcast', `Remind Waiting (${pendingClasses.length})`)}</span>
                </button>`
              : ''
          }
          <button type="button" data-action="export-attendance-csv" class="h-10 px-4 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer">
            ${icon('download', 'w-4 h-4 text-amber-400')}
            <span>Download Excel (.csv)</span>
          </button>
        </div>
      </div>

      ${
        inspecting
          ? (() => {
              const inspPresent = inspecting.students.filter((s) => s.status === 'P').length;
              const inspAbsent = inspecting.students.filter((s) => s.status === 'A').length;
              const inspLeave = inspecting.students.filter((s) => s.status === 'L').length;
              return `
        <div class="card-surface p-5 space-y-4 animate-enter border-[#0a2463]/25 dark:border-amber-400/25">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2.5">
                <h3 class="font-display text-lg font-bold text-slate-900 dark:text-white">${esc(inspecting.gradeLabel)} Student Roster</h3>
                <span class="inline-flex items-center gap-1 text-xs font-semibold ${
                  inspecting.status === 'marked'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }">
                  ${icon(inspecting.status === 'marked' ? 'check-circle' : 'schedule', 'w-3.5 h-3.5')}
                  <span>${inspecting.status === 'marked' ? `Marked${inspecting.submittedTime ? ` · ${esc(inspecting.submittedTime)}` : ''}` : 'Waiting for Teacher'}</span>
                </span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
                ${esc(inspecting.teacherName)} (${esc(inspecting.teacherId)}) · ${esc(inspecting.room)} · ${esc(state.selectedDate)} · <span class="tabular-nums font-medium text-slate-700 dark:text-slate-200">${inspPresent} Present · ${inspAbsent} Absent · ${inspLeave} Leave · ${inspecting.students.length} Total</span>
              </p>
            </div>
            <button type="button" data-inspect-class="" class="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1.5 self-start sm:self-center whitespace-nowrap shrink-0 cursor-pointer">
              ${icon('close', 'w-3.5 h-3.5')}
              <span>Close Roster</span>
            </button>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2.5">
            <div class="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
              ${(
                [
                  { id: 'all', label: `All (${inspecting.students.length})` },
                  { id: 'P', label: `Present (${inspPresent})` },
                  { id: 'A', label: `Absent (${inspAbsent})` },
                  { id: 'L', label: `Leave (${inspLeave})` },
                ] as const
              )
                .map(
                  (tab) => `
                <button type="button" data-inspect-status="${tab.id}" class="h-8 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    state.inspectStatusFilter === tab.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }">${tab.label}</button>
              `
                )
                .join('')}
            </div>
            <div class="relative w-full sm:w-64">
              <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon('search', 'w-4 h-4')}</span>
              <input
                type="text"
                data-action="inspect-student-search"
                value="${esc(state.inspectStudentSearch)}"
                placeholder="Search student or ID..."
                class="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-[#0a2463]/20"
              />
            </div>
          </div>

          ${
            inspectingFilteredStudents.length === 0
              ? `<div class="py-8 text-center text-xs text-slate-500 dark:text-slate-400">No students match the selected filter.</div>`
              : `<div data-scroll-box="inspect-roster" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-80 overflow-y-auto pr-1">
                  ${inspectingFilteredStudents
                    .map((s) => {
                      const statusLabel = s.status === 'P' ? 'Present' : s.status === 'A' ? 'Absent' : 'Leave';
                      const statusTone =
                        s.status === 'P'
                          ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60'
                          : s.status === 'A'
                          ? 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60'
                          : 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60';
                      return `
                      <div class="px-3.5 py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-2.5 text-xs">
                        <div class="min-w-0">
                          <p class="font-semibold text-slate-900 dark:text-white truncate">${esc(s.name)}</p>
                          <p class="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">${esc(s.id)}${s.remark ? ` · ${esc(s.remark)}` : s.leaveReason ? ` · ${esc(s.leaveReason)}` : ''}</p>
                        </div>
                        <span class="px-2 py-1 rounded-md text-[11px] font-semibold shrink-0 ${statusTone}">${statusLabel}</span>
                      </div>
                    `;
                    })
                    .join('')}
                </div>`
          }
        </div>
      `;
            })()
          : ''
      }

      ${
        filtered.length === 0
          ? `<div class="card-surface p-8 text-center space-y-3">
              <p class="font-display text-base font-bold text-slate-900 dark:text-white">No classes found</p>
              <p class="text-xs text-slate-500 dark:text-slate-400">Try clearing your search or switching back to all classes.</p>
              <button type="button" data-action="reset-registry-filters" class="h-9 px-4 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold cursor-pointer">Show All Classes</button>
            </div>`
          : `<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              ${filtered
                .map((c) => {
                  const total = c.students.length;
                  const p = c.students.filter((s) => s.status === 'P').length;
                  const a = c.students.filter((s) => s.status === 'A').length;
                  const l = c.students.filter((s) => s.status === 'L').length;
                  const ratePct = total > 0 ? Math.round((p / total) * 100) : 0;
                  const isMarked = c.status === 'marked';
                  const isInspecting = state.inspectingClassId === c.id;
                  const isUnassigned = !c.teacherId || c.teacherName === 'Unassigned';
                  return `
                    <div class="card-surface p-5 flex flex-col justify-between gap-4 ${
                      isInspecting
                        ? 'ring-2 ring-[#0a2463]/30 dark:ring-amber-400/35'
                        : isUnassigned
                        ? 'border-amber-400/80 dark:border-amber-600/70'
                        : ''
                    }">
                      <div class="space-y-3">
                        <div class="flex items-start justify-between gap-3">
                          <div class="min-w-0">
                            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white leading-snug">${esc(c.gradeLabel)}</h3>
                            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">Daily Attendance · ${esc(c.room || c.code)}</p>
                          </div>
                          <span class="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                            isMarked
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : isUnassigned
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }">
                            ${icon(isMarked ? 'check-circle' : isUnassigned ? 'alert' : 'schedule', 'w-3.5 h-3.5')}
                            <span>${isMarked ? 'Done' : isUnassigned ? 'Unassigned' : 'Waiting'}</span>
                          </span>
                        </div>

                        <div class="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                          <span class="truncate font-medium">${esc(c.teacherName)}</span>
                          <span class="font-mono text-[11px] text-slate-400 dark:text-slate-500 shrink-0 tabular-nums">${esc(c.teacherCode || c.teacherId || 'UNASSIGNED')}</span>
                        </div>

                        <div class="flex items-center gap-1.5">
                          <select id="inline-incharge-${esc(c.code)}" class="flex-1 min-w-0 h-8 px-2 rounded-lg border ${
                            isUnassigned
                              ? 'border-amber-400 bg-amber-50/50 dark:bg-amber-950/25'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                          } text-[11px] text-slate-900 dark:text-white">
                            <option value="">-- Assign Teacher --</option>
                            ${activeTeachersList
                              .map((t) => {
                                const isFree = freePoolSet.has(t.id.toLowerCase());
                                return `<option value="${esc(t.id)}" ${t.id.toLowerCase() === (c.teacherId || '').toLowerCase() ? 'selected' : ''}>${esc(t.name)} (${esc(t.id)})${isFree ? ' [Free]' : ''}</option>`;
                              })
                              .join('')}
                          </select>
                          <button type="button" data-inline-assign-incharge="${esc(c.code)}" class="h-8 px-2.5 rounded-lg bg-[#0a2463] hover:bg-[#13368a] text-white text-[11px] font-semibold shrink-0 cursor-pointer">
                            ${isUnassigned ? 'Assign' : 'Save'}
                          </button>
                        </div>

                        <div class="grid grid-cols-4 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
                          <div>
                            <p class="font-mono text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums leading-tight">${p}</p>
                            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Present</p>
                          </div>
                          <div>
                            <p class="font-mono text-base font-bold text-rose-700 dark:text-rose-400 tabular-nums leading-tight">${a}</p>
                            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Absent</p>
                          </div>
                          <div>
                            <p class="font-mono text-base font-bold text-amber-700 dark:text-amber-400 tabular-nums leading-tight">${l}</p>
                            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Leave</p>
                          </div>
                          <div>
                            <p class="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums leading-tight">${total}</p>
                            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Total</p>
                          </div>
                        </div>

                        <div class="space-y-1.5">
                          <div class="flex items-center justify-between text-[11px]">
                            <span class="text-slate-500 dark:text-slate-400">${isMarked ? (c.submittedTime ? `Submitted at ${esc(c.submittedTime)}` : 'Submitted') : 'Awaiting roll call'}</span>
                            <span class="font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">${ratePct}%</span>
                          </div>
                          <div class="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div class="h-full rounded-full transition-all ${
                              isMarked ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-amber-400/70 dark:bg-amber-500/60'
                            }" style="width: ${ratePct}%"></div>
                          </div>
                        </div>
                      </div>

                      <div class="flex items-center gap-2 pt-1">
                        <button type="button" data-inspect-class="${isInspecting ? '' : esc(c.id)}" class="flex-1 h-10 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                          isInspecting
                            ? 'bg-[#0a2463] text-white'
                            : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#0a2463] hover:text-[#0a2463] dark:hover:border-amber-400 dark:hover:text-amber-300'
                        }">
                          <span>${isInspecting ? 'Hide Students' : `View Students (${total})`}</span>
                          ${icon('chevron-right', 'w-3.5 h-3.5')}
                        </button>
                        ${
                          !isMarked && !isUnassigned
                            ? `<button type="button" data-nudge-class="${esc(c.id)}" title="Send reminder to ${esc(c.teacherName)}" class="h-10 px-3 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer">
                                ${icon('send', 'w-3.5 h-3.5')}
                                <span>Remind</span>
                              </button>`
                            : ''
                        }
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>`
      }
    `;
  }

  if (state.adminTab === 'announcements') {
    const anns = state.announcements || [];
    const schoolLogo = state.currentUser.schoolLogo || state.schoolLogo || ASSETS.logo;
    return `
      ${state.currentUser.role==="admin"?`
      <div class="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90">
        <button type="button" data-nav-tab="reports" class="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">Leaves &amp; Backup</button>
        <button type="button" data-nav-tab="announcements" class="h-9 px-3.5 rounded-lg text-xs font-semibold bg-[#0a2463] text-white cursor-pointer">Announcements</button>
        <button type="button" data-nav-tab="profile" class="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">Profile &amp; Logo</button>
        <button type="button" data-nav-tab="modules" class="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">More Features</button>
      </div>
      `:""}

      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">School Announcements &amp; Broadcasts</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Send center-screen Important Alert Cards with images, your School Logo, and background OS notifications to Teachers, Students, or Both.</p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form id="admin-announcement-form" class="lg:col-span-5 card-surface p-5 space-y-4 h-fit">
          <div class="flex items-center gap-3 pb-2 border-b border-slate-100 dark:border-slate-800">
            <div class="w-10 h-10 rounded-xl bg-[#091d4a] p-0.5 border border-amber-400/60 overflow-hidden shrink-0">
              <img src="${esc(schoolLogo)}" alt="School Logo" class="w-full h-full object-cover rounded-lg" />
            </div>
            <div>
              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Launch Announcement Card</h3>
              <p class="text-[11px] text-slate-500">Top header automatically displays your School Logo</p>
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Target Audience *</label>
            <select name="targetAudience" data-action="announcement-audience-change" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
              <option value="all" ${state.announcementDraftAudience === 'all' ? 'selected' : ''}>Both Teachers &amp; Students</option>
              <option value="teachers" ${state.announcementDraftAudience === 'teachers' ? 'selected' : ''}>Teachers Only</option>
              <option value="students" ${state.announcementDraftAudience === 'students' ? 'selected' : ''}>Students Only</option>
            </select>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Announcement Title *</label>
            <input name="title" required minlength="2" placeholder="e.g. Winter Timings / Holiday Notice" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Message *</label>
            <textarea name="message" rows="4" required minlength="2" placeholder="Write clear announcement details for your school..." class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"></textarea>
          </div>

          <div class="space-y-2">
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300">Attach Image / Notice Circular (optional — shared as-is)</label>
            <div class="flex flex-wrap items-center gap-2">
              <label class="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0a2463] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
                ${icon('upload', 'w-4 h-4 text-[#0a2463] dark:text-amber-400')}
                <span>Choose Image</span>
                <input id="announcement-image-input" type="file" accept="image/*" class="hidden" />
              </label>
              ${
                state.announcementDraftImageUrl
                  ? `<button type="button" data-action="clear-announcement-image" class="h-10 px-3 rounded-xl border border-red-200 text-red-600 text-xs font-semibold cursor-pointer">Remove Image</button>`
                  : ''
              }
            </div>
            ${
              state.announcementDraftImageUrl
                ? `<div class="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-1.5">
                    <img src="${esc(state.announcementDraftImageUrl)}" alt="Preview" class="w-full max-h-48 object-contain rounded-lg" />
                  </div>`
                : ''
            }
          </div>

          <label class="flex items-center gap-2.5 p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs font-semibold cursor-pointer">
            <input type="checkbox" name="showAsPopup" ${state.announcementDraftPopup ? 'checked' : ''} class="w-4 h-4 rounded" />
            <span>Show Center-Screen Important Alert Card immediately on screen</span>
          </label>

          <button type="submit" ${state.busyAction === 'create-announcement' ? 'disabled' : ''} class="w-full h-11 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white font-display font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm">
            ${busyBtnContent(state, 'create-announcement', `${icon('send', 'w-4 h-4 text-amber-400')}<span>Publish &amp; Push Notification</span>`)}
          </button>
        </form>

        <div class="lg:col-span-7 card-surface p-5 space-y-4 h-fit">
          <div class="flex items-center justify-between">
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Published Announcements (${anns.length})</h3>
            <span class="text-[11px] text-slate-500">Delivered to background devices &amp; portals</span>
          </div>
          <div class="space-y-3 max-h-[680px] overflow-y-auto pr-1">
            ${
              anns.length === 0
                ? `<div class="py-12 text-center text-xs text-slate-500">No announcements published yet. Create your first school announcement on the left.</div>`
                : anns
                    .map(
                      (a) => `
                  <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/55 border border-slate-200 dark:border-slate-700 space-y-2.5">
                    <div class="flex items-start justify-between gap-2">
                      <div class="space-y-1 min-w-0">
                        <div class="flex flex-wrap items-center gap-1.5">
                          <span class="px-2 py-0.5 rounded-md bg-[#0a2463] text-amber-300 text-[10px] font-bold uppercase">${a.targetAudience === 'all' ? 'Teachers & Students' : a.targetAudience === 'teachers' ? 'Teachers Only' : 'Students Only'}</span>
                          ${a.showAsPopup ? `<span class="px-2 py-0.5 rounded-md bg-amber-400/25 text-amber-800 dark:text-amber-300 text-[10px] font-bold">Center Alert Card</span>` : ''}
                          <span class="text-[11px] font-mono text-slate-400">${esc(a.createdAt)}</span>
                        </div>
                        <h4 class="font-display text-sm font-bold text-slate-900 dark:text-white">${esc(a.title)}</h4>
                      </div>
                      <button type="button" data-delete-announcement="${esc(a.id)}" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 hover:bg-red-50 flex items-center justify-center shrink-0 cursor-pointer" title="Delete Announcement">
                        ${icon('trash', 'w-3.5 h-3.5')}
                      </button>
                    </div>
                    <p class="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">${esc(a.message)}</p>
                    ${
                      a.imageUrl
                        ? `<div class="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                            <img src="${esc(a.imageUrl)}" alt="Announcement Image" class="w-full max-h-60 object-contain mx-auto" />
                          </div>`
                        : ''
                    }
                    <p class="text-[11px] text-slate-500">Seen/Acknowledged by ${(a.acknowledgedBy || []).length} user(s)</p>
                  </div>`
                    )
                    .join('')
            }
          </div>
        </div>
      </div>
    `;
  }

  if (state.adminTab === 'courses') {
    const dateFilter = state.courseDateFilter || getTodayDateKey();
    const teachers = state.directory.filter((u) => u.role === 'teacher');
    const assignClass = state.courseAssignClass || 'Nursery';
    const classStudents = state.directory.filter(
      (u) => u.role === 'student' && u.className === assignClass
    );
    const teacherStats = computeTeacherCourseStatsForDate(state, dateFilter);
    const uploadsOnDateCount = teacherStats.reduce((sum, s) => sum + s.uploadsOnSelectedDate, 0);
    const pdfsOnDateCount = teacherStats.reduce((sum, s) => sum + s.pdfsOnSelectedDate, 0);
    const linksOnDateCount = teacherStats.reduce((sum, s) => sum + s.linksOnSelectedDate, 0);
    const activeTeachersCount = teacherStats.filter((s) => s.uploadsOnSelectedDate > 0).length;

    const assignedCourses = state.subjectClasses.filter(
      (sc) => state.courseClassFilter === 'All' || sc.className === state.courseClassFilter
    );
    const filteredMaterials = (state.courseMaterials || []).filter((m) => {
      if (state.courseClassFilter !== 'All' && m.className !== state.courseClassFilter) return false;
      if (
        state.courseTeacherFilter !== 'All' &&
        m.teacherId.toLowerCase() !== state.courseTeacherFilter.toLowerCase()
      ) {
        return false;
      }
      if (state.courseDateFilter && state.courseDateFilter !== 'All' && m.uploadDateKey !== state.courseDateFilter) {
        return false;
      }
      return true;
    });

    return `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Courses &amp; Syllabus Oversight</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Assign classes &amp; subjects to teachers, review uploaded PDFs/Links, and monitor daily teacher uploads.</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <button type="button" data-action="auto-assign-faculty" ${state.busyAction === 'auto-assign-faculty' ? 'disabled' : ''} class="h-9 px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer">
            ${icon('roster', 'w-4 h-4')}
            <span>${busyBtnContent(state, 'auto-assign-faculty', 'Auto-Assign Subjects (Periods - 1)')}</span>
          </button>
          <label class="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Activity Date:</label>
          <input
            type="date"
            data-action="course-date-filter"
            value="${esc(dateFilter === 'All' ? getTodayDateKey() : dateFilter)}"
            class="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white"
          />
          <button type="button" data-action="course-date-today" class="h-9 px-3 rounded-xl bg-[#0a2463] text-white text-xs font-semibold cursor-pointer">
            Today
          </button>
          <button type="button" data-action="course-date-all" class="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer ${
            state.courseDateFilter === 'All'
              ? 'bg-amber-400 text-[#071947] border-amber-400'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
          }">
            Show All Dates
          </button>
        </div>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="card-surface p-4">
          <span class="text-xs text-slate-500 dark:text-slate-400">Active Teachers (${esc(dateFilter === 'All' ? getTodayDateKey() : dateFilter)})</span>
          <p class="font-display text-2xl font-bold text-[#0a2463] dark:text-amber-300 mt-1 tabular-nums">${activeTeachersCount} <span class="text-xs font-medium text-slate-400">/ ${teachers.length}</span></p>
        </div>
        <div class="card-surface p-4">
          <span class="text-xs text-slate-500 dark:text-slate-400">Uploaded on Selected Date</span>
          <p class="font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">${uploadsOnDateCount}</p>
        </div>
        <div class="card-surface p-4">
          <span class="text-xs text-slate-500 dark:text-slate-400">PDFs · Web Links (Date)</span>
          <p class="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">${pdfsOnDateCount} <span class="text-xs font-medium text-slate-400">PDF</span> · ${linksOnDateCount} <span class="text-xs font-medium text-slate-400">Link</span></p>
        </div>
        <div class="card-surface p-4">
          <span class="text-xs text-slate-500 dark:text-slate-400">Total School Uploads</span>
          <p class="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">${(state.courseMaterials || []).length}</p>
        </div>
      </div>

      <div class="card-surface p-5 space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Daily Teacher Course Activity (${esc(dateFilter === 'All' ? getTodayDateKey() : dateFilter)})</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">See how many courses each teacher uploaded on the selected date and total materials shared</p>
          </div>
          ${
            state.courseTeacherFilter !== 'All'
              ? `<button type="button" data-course-teacher-pick="All" class="h-8 px-3 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-semibold cursor-pointer self-start">Clear Teacher Filter (${esc(state.courseTeacherFilter)})</button>`
              : ''
          }
        </div>
        ${
          teacherStats.length === 0
            ? `<p class="text-xs text-slate-500 py-3">No teachers found in school directory yet.</p>`
            : `<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                ${teacherStats
                  .map(
                    (ts) => `
                  <div class="p-3.5 rounded-xl border ${
                    ts.uploadsOnSelectedDate > 0
                      ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/70'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                  } space-y-2 text-xs">
                    <div class="flex items-start justify-between gap-2">
                      <div class="flex items-center gap-2.5 min-w-0">
                        <span class="w-9 h-9 rounded-full bg-[#0a2463] text-amber-300 font-display font-bold text-xs flex items-center justify-center shrink-0">${esc(ts.teacherInitials)}</span>
                        <div class="min-w-0">
                          <p class="font-bold text-slate-900 dark:text-white truncate">${esc(ts.teacherName)}</p>
                          <p class="text-[11px] font-mono text-slate-500 truncate">${esc(ts.teacherId)} · ${ts.assignedSubjectsCount} subject(s)</p>
                        </div>
                      </div>
                      <span class="px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${
                        ts.uploadsOnSelectedDate > 0
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }">${ts.uploadsOnSelectedDate} today</span>
                    </div>
                    <div class="flex flex-wrap gap-1">
                      ${
                        ts.assignedClasses.length > 0
                          ? ts.assignedClasses
                              .map(
                                (cls) =>
                                  `<span class="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-[#0a2463] dark:text-amber-300">${esc(cls)}</span>`
                              )
                              .join('')
                          : `<span class="text-[11px] text-amber-700 dark:text-amber-400">No subjects assigned yet</span>`
                      }
                    </div>
                    <div class="flex items-center justify-between pt-1 border-t border-slate-200/70 dark:border-slate-700/70 text-[11px] text-slate-600 dark:text-slate-300">
                      <span>Photos/Docs: <strong>${ts.pdfsOnSelectedDate}</strong> · Links: <strong>${ts.linksOnSelectedDate}</strong> · Total: <strong>${ts.totalUploads}</strong></span>
                      <button type="button" data-course-teacher-pick="${esc(ts.teacherId)}" class="text-[#0a2463] dark:text-amber-300 font-semibold hover:underline cursor-pointer">
                        View &rarr;
                      </button>
                    </div>
                  </div>`
                  )
                  .join('')}
              </div>`
        }
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form id="admin-assign-course-form" class="lg:col-span-5 card-surface p-5 space-y-3.5 h-fit">
          <div>
            <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Assign Course / Subject to Teacher</h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Teachers can only upload courses for subjects &amp; classes assigned here. Students only see their own class courses.</p>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Class *</label>
              <select name="className" data-action="course-assign-class" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">
                ${GRADE_CATALOG.map(
                  (g) =>
                    `<option value="${esc(g.name)}" ${assignClass === g.name ? 'selected' : ''}>${esc(g.name)}</option>`
                ).join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Subject Name *</label>
              <input name="subjectName" required placeholder="e.g. English, Math, Science" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Assign Teacher *</label>
            <select name="teacherId" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">
              ${
                teachers.length === 0
                  ? `<option value="">No teachers created yet</option>`
                  : teachers.map((t) => `<option value="${esc(t.id)}">${esc(t.name)} (${esc(t.id)})</option>`).join('')
              }
            </select>
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <input name="schedule" placeholder="Course Syllabus" class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
            <input name="room" placeholder="Assigned Class" class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
          </div>
          <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="text-xs font-bold text-slate-800 dark:text-slate-200">Student Access Scope (${esc(assignClass)} · ${classStudents.length})</span>
              ${
                classStudents.length > 0
                  ? `<div class="flex items-center gap-1.5">
                      <button type="button" data-course-toggle-all="check" class="px-2.5 py-1 rounded-lg bg-[#0a2463] text-white text-[10px] font-semibold cursor-pointer">Select All</button>
                      <button type="button" data-course-toggle-all="uncheck" class="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 text-[10px] font-semibold cursor-pointer">Clear</button>
                    </div>`
                  : `<span class="text-[10px] text-slate-500">Auto-enrolled when added</span>`
              }
            </div>
            ${
              classStudents.length === 0
                ? `<p class="text-[11px] text-slate-500">No students enrolled in ${esc(assignClass)} yet (entire class will receive it automatically once added).</p>`
                : `<div class="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
                    ${classStudents
                      .map(
                        (st) => `
                      <label class="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 text-[11px] cursor-pointer">
                        <input type="checkbox" name="targetStudentIds" value="${esc(st.id)}" checked class="rounded border-slate-300 text-[#0a2463]" />
                        <span class="truncate text-slate-800 dark:text-slate-200">${esc(st.name)} <span class="font-mono text-slate-400">(${esc(st.id)})</span></span>
                      </label>`
                      )
                      .join('')}
                  </div>`
            }
          </div>
          <button type="submit" ${teachers.length === 0 ? 'disabled' : ''} class="w-full h-10 rounded-xl bg-[#0a2463] hover:bg-[#13368a] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer">
            ${busyBtnContent(state, 'assign-course', 'Assign Course to Teacher')}
          </button>
        </form>

        <div class="lg:col-span-7 space-y-4">
          <div class="card-surface p-5 space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Assigned Class Subjects (${assignedCourses.length})</h3>
              <select data-action="course-class-filter" class="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
                <option value="All" ${state.courseClassFilter === 'All' ? 'selected' : ''}>All Classes</option>
                ${GRADE_CATALOG.map(
                  (g) =>
                    `<option value="${esc(g.name)}" ${state.courseClassFilter === g.name ? 'selected' : ''}>${esc(g.name)}</option>`
                ).join('')}
              </select>
            </div>
            ${
              assignedCourses.length === 0
                ? `<p class="text-xs text-slate-500 py-3">No subjects assigned for this filter yet.</p>`
                : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                    ${assignedCourses
                      .map((sc) => {
                        const targetedCount = sc.targetStudentIds?.length || 0;
                        const materialCount = (state.courseMaterials || []).filter(
                          (m) => m.subjectClassId === sc.id
                        ).length;
                        return `
                      <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/55 border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
                        <div class="flex items-start justify-between gap-2">
                          <div class="min-w-0">
                            <span class="px-2 py-0.5 rounded bg-[#0a2463] text-white text-[10px] font-bold">${esc(sc.className)}</span>
                            <h4 class="font-display font-bold text-sm text-slate-900 dark:text-white truncate mt-1">${esc(sc.subjectName)}</h4>
                          </div>
                          <button type="button" data-delete-subject="${esc(sc.id)}" title="Remove Assignment" class="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 hover:bg-red-50 flex items-center justify-center shrink-0 cursor-pointer">
                            ${icon('trash', 'w-3.5 h-3.5')}
                          </button>
                        </div>
                        <p class="text-[11px] text-slate-600 dark:text-slate-300 truncate">Teacher: <strong>${esc(sc.teacherName)}</strong> (${esc(sc.teacherId)})</p>
                        <div class="flex items-center justify-between text-[10px] font-semibold text-slate-500">
                          <span>${targetedCount > 0 ? `${targetedCount} Assigned Student(s)` : `All ${sc.enrolledCount ?? 0} Class Students`}</span>
                          <span class="text-emerald-700 dark:text-emerald-400">${materialCount} file(s)</span>
                        </div>
                      </div>`;
                      })
                      .join('')}
                  </div>`
            }
          </div>

          <div class="card-surface p-5 space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Uploaded Course Materials (${filteredMaterials.length})</h3>
                <p class="text-[11px] text-slate-500">Preview PDFs, check links, or moderate teacher uploads</p>
              </div>
              <div class="flex items-center gap-2 flex-wrap">
                <select data-action="course-teacher-filter" class="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
                  <option value="All" ${state.courseTeacherFilter === 'All' ? 'selected' : ''}>All Teachers</option>
                  ${teachers
                    .map(
                      (t) =>
                        `<option value="${esc(t.id)}" ${state.courseTeacherFilter.toLowerCase() === t.id.toLowerCase() ? 'selected' : ''}>${esc(t.name)}</option>`
                    )
                    .join('')}
                </select>
              </div>
            </div>
            ${
              filteredMaterials.length === 0
                ? `<p class="text-xs text-slate-500 py-4 text-center">No course materials uploaded for the active filters.</p>`
                : `<div class="space-y-4">
                    ${groupCourseMaterialsByDate(filteredMaterials)
                      .map(
                        (grp) => `
                      <div class="space-y-2">
                        <div class="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-[#0a2463] dark:text-amber-300">
                          <span>📅 ${esc(grp.label)}</span>
                          <span class="font-mono text-slate-500 dark:text-slate-400">${grp.items.length} item(s)</span>
                        </div>
                        <div class="space-y-2">
                          ${grp.items
                            .map((m) => {
                              const safeUrl = safeCourseExternalUrl(m.externalUrl);
                              const badge = getCourseBadgeInfo(m);
                              return `
                            <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/55 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                              <div class="flex flex-wrap items-start justify-between gap-2">
                                <div class="min-w-0 space-y-1.5 flex-1">
                                  <div class="flex flex-wrap items-center gap-1.5">
                                    <span class="px-2 py-0.5 rounded bg-[#0a2463] text-white text-[10px] font-bold">${esc(m.className)}</span>
                                    <span class="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 text-[10px] font-bold">${esc(m.subjectName)}</span>
                                    <span class="px-2 py-0.5 rounded text-[10px] font-bold ${badge.cls}">
                                      ${esc(badge.label)}
                                    </span>
                                    <span class="text-[11px] font-mono text-slate-500">${esc(m.uploadDateKey)}</span>
                                    ${
                                      m.isSubstitution && m.substituteForTeacherName
                                        ? `<span class="px-2 py-0.5 rounded bg-amber-400 text-[#071947] text-[10px] font-extrabold">Substitution · For ${esc(m.substituteForTeacherName)}</span>`
                                        : ''
                                    }
                                  </div>
                                  <h4 class="font-display text-sm font-bold text-slate-900 dark:text-white">${esc(m.title)}</h4>
                                  ${m.chapterOrTopic ? `<p class="text-[11px] font-medium text-[#0a2463] dark:text-amber-300">Topic: ${esc(m.chapterOrTopic)}</p>` : ''}
                                  ${m.description ? `<p class="text-[11px] text-slate-600 dark:text-slate-300">${esc(m.description)}</p>` : ''}
                                  ${renderMaterialBulletsHtml(m)}
                                  ${m.textContent ? `<div class="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">${esc(m.textContent)}</div>` : ''}
                                  <p class="text-[11px] text-slate-500">Uploaded by <strong>${esc(m.teacherName)}</strong> (${esc(m.teacherId)})${m.isSubstitution && m.substituteForTeacherName ? ` · <span class="text-amber-700 dark:text-amber-300 font-semibold">Substituting for ${esc(m.substituteForTeacherName)}</span>` : ''}${m.createdAt ? ` · ${esc(m.createdAt)}` : ''}</p>
                                </div>
                                <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
                                  ${
                                    safeUrl
                                      ? `<a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" class="h-8 px-3 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5">
                                          ${icon('link', 'w-3.5 h-3.5')}
                                          <span>Open Link</span>
                                        </a>`
                                      : ''
                                  }
                                  <button type="button" data-delete-course="${esc(m.id)}" title="Delete Material" class="h-8 w-8 rounded-lg border border-red-200 dark:border-red-800 text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer">
                                    ${icon('trash', 'w-3.5 h-3.5')}
                                  </button>
                                </div>
                              </div>
                            </div>`;
                            })
                            .join('')}
                        </div>
                      </div>`
                      )
                      .join('')}
                  </div>`
            }
          </div>
        </div>
      </div>
    `;
  }

  if (state.adminTab === 'fees') {
    const challans = state.feeChallans || [];
    const totalBilled = challans.reduce((a, c) => a + c.netAmount, 0);
    const totalCollected = challans
      .filter((c) => c.status === 'Paid')
      .reduce((a, c) => a + c.netAmount, 0);
    const pendingOrOverdue = challans.filter((c) => c.status !== 'Paid');
    const submittedCount = challans.filter((c) => c.status === 'PendingVerification').length;
    const overdueCount = challans.filter((c) => c.status === 'Overdue').length;
    const feeLockedStudents = state.directory.filter((u) => u.role === 'student' && u.feePortalLocked).length;

    const fq = state.feeSearch.trim().toLowerCase();
    const filteredChallans = challans.filter((c) => {
      const tabOk =
        state.feeFilterTab === 'all'
          ? true
          : state.feeFilterTab === 'submitted'
          ? c.status === 'PendingVerification'
          : state.feeFilterTab === 'paid'
          ? c.status === 'Paid'
          : c.status === 'Unpaid' || c.status === 'Overdue';
      const stOk = state.feeStatusFilter === 'all' || c.status === state.feeStatusFilter;
      const clOk = state.feeClassFilter === 'All' || c.className === state.feeClassFilter;
      const searchOk =
        !fq ||
        c.studentId.toLowerCase().includes(fq) ||
        c.studentName.toLowerCase().includes(fq) ||
        c.challanNo.toLowerCase().includes(fq) ||
        (c.paymentReference && c.paymentReference.toLowerCase().includes(fq));
      return tabOk && stOk && clOk && searchOk;
    });

    const openItems=filteredChallans.filter(c=>c.status!=='Paid').map(({id,status,netAmount,paymentReference})=>({id,status,netAmount,paymentReference}));
    const activeStudents = state.directory.filter((u) => u.role === 'student' && u.isActive !== false);
    const enabledSecs = (state.enabledSections || []).filter((s) => s.active);
    const todayKey = getTodayDateKey();
    const defaultDue = addDaysToDateKey(todayKey, 10);

    return `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Fees, Family Invoices &amp; Lock Policy</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Verify TRX proofs, configure daily late fines with grace period, download PNG vouchers, and lock unpaid classes.</p>
        </div>
        <button type="button" data-open-class-lock-modal="All" class="h-10 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer">
          ${icon('lock', 'w-4 h-4')}
          <span>Class-Wise Fee Lock</span>
        </button>
      </div>

      <div class="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <div class="card-surface p-4"><span class="text-xs text-slate-500">Total Billed</span><p class="font-display text-xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">Rs. ${totalBilled.toLocaleString()}</p></div>
        <div class="card-surface p-4"><span class="text-xs text-slate-500">Collected (Paid)</span><p class="font-display text-xl font-bold text-emerald-600 mt-1 tabular-nums">Rs. ${totalCollected.toLocaleString()}</p></div>
        <div class="card-surface p-4"><span class="text-xs text-slate-500">Unpaid / Overdue</span><p class="font-display text-xl font-bold text-red-600 mt-1 tabular-nums">${pendingOrOverdue.length} <span class="text-xs font-normal text-slate-500">(${overdueCount} overdue)</span></p></div>
        <div class="card-surface p-4"><span class="text-xs text-slate-500">Fee-Locked Students</span><p class="font-display text-xl font-bold text-amber-600 mt-1 tabular-nums">${feeLockedStudents}</p></div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div class="lg:col-span-5 space-y-5">
          <div class="card-surface p-5 space-y-3.5">
            <div class="flex items-center justify-between gap-2">
              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Authorized School Payment Accounts</h3>
              <span class="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">${state.bankAccounts.filter((b) => b.isActive).length} active</span>
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Only bank accounts you add here are shown inside your students’ portal &amp; Family Invoices.</p>

            <div class="flex flex-wrap gap-1.5">
              ${(
                [
                  ['easypaisa', 'Easypaisa'],
                  ['jazzcash', 'JazzCash'],
                  ['ubl', 'UBL Bank'],
                  ['meezan', 'Meezan Bank'],
                  ['nbp', 'NBP Bank'],
                ] as const
              )
                .map(
                  ([prov, lbl]) => `
                <button type="button" data-bank-preset="${prov}" data-bank-label="${lbl}" class="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0a2463] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  ${renderBankLogoSvg(prov, 'w-5 h-5')}
                  <span>${lbl}</span>
                </button>`
                )
                .join('')}
            </div>

            <form id="bank-account-form" class="space-y-2.5">
              <div class="grid grid-cols-2 gap-2">
                <select name="provider" class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                  <option value="easypaisa">Easypaisa</option>
                  <option value="jazzcash">JazzCash</option>
                  <option value="ubl">UBL Bank</option>
                  <option value="meezan">Meezan Bank</option>
                  <option value="nbp">NBP</option>
                  <option value="other">Other Bank</option>
                </select>
                <input name="bankName" required value="Easypaisa" placeholder="Bank Display Name" class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs" />
              </div>
              <input name="accountTitle" required placeholder="Account Title (e.g. School Accounts)" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs" />
              <div class="grid grid-cols-2 gap-2">
                <input name="accountNumber" required placeholder="Account / Mobile No." class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono" />
                <input name="iban" placeholder="IBAN (optional)" class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono" />
              </div>
              <button type="submit" ${state.busyAction === 'save-bank' ? 'disabled' : ''} class="w-full h-10 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold cursor-pointer">
                ${busyBtnContent(state, 'save-bank', 'Add Payment Account')}
              </button>
            </form>

            <div class="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
              ${
                state.bankAccounts.length === 0
                  ? `<p class="py-3 text-xs text-slate-500">No bank accounts added yet.</p>`
                  : state.bankAccounts
                      .map(
                        (b) => `
                      <div class="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div class="flex items-center gap-2.5 min-w-0">
                          ${renderBankLogoSvg(b.provider, 'w-8 h-8')}
                          <div class="min-w-0">
                            <p class="font-bold text-slate-900 dark:text-white truncate">${esc(b.bankName)} · ${esc(b.accountTitle)}</p>
                            <p class="font-mono text-[11px] text-slate-500 truncate">${esc(b.accountNumber)}</p>
                          </div>
                        </div>
                        <button type="button" data-delete-bank="${esc(b.id)}" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 hover:bg-red-50 flex items-center justify-center shrink-0 cursor-pointer" title="Remove Account">
                          ${icon('trash', 'w-3.5 h-3.5')}
                        </button>
                      </div>`
                      )
                      .join('')
              }
            </div>
          </div>

          <form id="launch-fees-form" class="card-surface p-5 space-y-3">
            <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Launch Fee Challans</h3>
            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="block text-[11px] font-semibold mb-1">Target Scope</label>
                <select name="scope" data-action="fee-launch-scope" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                  <option value="class" ${state.feeLaunchScope === 'class' ? 'selected' : ''}>Single Class</option>
                  <option value="section" ${state.feeLaunchScope === 'section' ? 'selected' : ''}>Specific Section</option>
                  <option value="student" ${state.feeLaunchScope === 'student' ? 'selected' : ''}>Single Student</option>
                  <option value="all" ${state.feeLaunchScope === 'all' ? 'selected' : ''}>Whole School</option>
                </select>
              </div>
              ${
                state.feeLaunchScope === 'class'
                  ? `<div>
                      <label class="block text-[11px] font-semibold mb-1">Class</label>
                      <select name="className" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                        ${GRADE_CATALOG.map((g) => `<option value="${esc(g.name)}">${esc(g.name)}</option>`).join('')}
                      </select>
                    </div>`
                  : state.feeLaunchScope === 'section'
                  ? `<div>
                      <label class="block text-[11px] font-semibold mb-1">Section</label>
                      <select name="sectionCode" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                        ${enabledSecs.map((s) => `<option value="${esc(s.code)}">${esc(s.gradeName)} · ${esc(s.label)}</option>`).join('')}
                      </select>
                    </div>`
                  : state.feeLaunchScope === 'student'
                  ? `<div>
                      <label class="block text-[11px] font-semibold mb-1">Student</label>
                      <select name="studentId" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                        ${activeStudents.slice(0, 200).map((s) => `<option value="${esc(s.id)}">${esc(s.id)} · ${esc(s.name || s.nickname || s.id)} (${esc(s.className)})</option>`).join('')}
                      </select>
                    </div>`
                  : `<div class="flex items-end pb-2 text-[11px] font-semibold text-[#0a2463] dark:text-amber-300">All ${activeStudents.length} active students</div>`
              }
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <input name="title" value="Monthly Tuition Fee" required placeholder="Fee Title" class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs" />
              <input name="monthLabel" value="${esc(todayKey.slice(0, 7))}" required placeholder="Month (YYYY-MM)" class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono" />
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="block text-[11px] font-semibold mb-1">Issue Date</label>
                <input name="issueDate" type="date" value="${esc(todayKey)}" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold mb-1">Due Date</label>
                <input name="dueDate" type="date" value="${esc(defaultDue)}" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono" />
              </div>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <div><label class="block text-[10px] font-semibold mb-1">Tuition</label><input name="tuitionFee" type="number" min="0" value="6000" required class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-mono" /></div>
              <div><label class="block text-[10px] font-semibold mb-1">Exam</label><input name="examFee" type="number" min="0" value="0" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-mono" /></div>
              <div><label class="block text-[10px] font-semibold mb-1">Other</label><input name="otherFee" type="number" min="0" value="0" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-mono" /></div>
              <div><label class="block text-[10px] font-semibold mb-1">Fixed Fine</label><input name="lateFine" type="number" min="0" value="0" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-mono" /></div>
              <div><label class="block text-[10px] font-semibold mb-1">Fine / Day</label><input name="dailyFineRate" type="number" min="0" value="100" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-mono" /></div>
              <div><label class="block text-[10px] font-semibold mb-1">Grace Days</label><input name="graceDays" type="number" min="0" max="60" value="5" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-mono" /></div>
            </div>
            <label class="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input type="checkbox" name="autoLockOnOverdue" checked class="w-4 h-4 rounded" />
              <span>Auto-Lock Student Portal after Due Date + Grace Days</span>
            </label>
            <button type="submit" ${state.busyAction === 'launch-fees' ? 'disabled' : ''} class="w-full h-10 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] font-display font-bold text-xs cursor-pointer">
              ${busyBtnContent(state, 'launch-fees', 'Launch Fee Challans Now')}
            </button>
          </form>
        </div>

        <div class="lg:col-span-7 card-surface p-5 space-y-4 h-fit">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Student Fee Challans (${filteredChallans.length})</h3>
            ${state.currentUser.role==="admin"&&openItems.length?`<button class="px-3 py-2 text-xs rounded-lg bg-emerald-700 text-white cursor-pointer" data-pay-list="${esc(JSON.stringify(openItems))}">Mark all filtered paid (${openItems.length})</button>`:""}
            <span class="text-[11px] text-slate-500">Use ⋮ menu on any challan for Scholarship %, Edit, Paid, or Fee Lock</span>
          </div>

          <div class="flex flex-wrap gap-1.5">
            ${(
              [
                ['all', `All (${challans.length})`],
                ['submitted', `TRX Submitted (${submittedCount})`],
                ['non-submitted', `Non-Submitted (${challans.filter((c) => c.status === 'Unpaid' || c.status === 'Overdue').length})`],
                ['paid', `Paid (${challans.filter((c) => c.status === 'Paid').length})`],
              ] as const
            )
              .map(
                ([k, lbl]) => `
              <button type="button" data-fee-filter-tab="${k}" class="h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                  state.feeFilterTab === k
                    ? 'bg-[#0a2463] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }">${lbl}</button>`
              )
              .join('')}
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input data-action="fee-search" value="${esc(state.feeSearch)}" placeholder="Search Student, Challan, TRX..." class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs" />
            <select data-action="fee-status-filter" class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
              <option value="all" ${state.feeStatusFilter === 'all' ? 'selected' : ''}>All Statuses</option>
              <option value="PendingVerification" ${state.feeStatusFilter === 'PendingVerification' ? 'selected' : ''}>Pending Verification</option>
              <option value="Overdue" ${state.feeStatusFilter === 'Overdue' ? 'selected' : ''}>Overdue</option>
              <option value="Unpaid" ${state.feeStatusFilter === 'Unpaid' ? 'selected' : ''}>Unpaid</option>
              <option value="Paid" ${state.feeStatusFilter === 'Paid' ? 'selected' : ''}>Paid</option>
            </select>
            <select data-action="fee-class-filter" class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
              <option value="All" ${state.feeClassFilter === 'All' ? 'selected' : ''}>All Classes</option>
              ${GRADE_CATALOG.map((g) => `<option value="${esc(g.name)}" ${state.feeClassFilter === g.name ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
            </select>
          </div>

          <div class="space-y-2.5 max-h-[700px] overflow-y-auto pr-1">
            ${
              filteredChallans.length === 0
                ? `<p class="py-10 text-center text-xs text-slate-500">No fee challans launched yet matching this filter. Use "Launch Fee Challans" on the left.</p>`
                : filteredChallans
                    .slice(0, 120)
                    .map((ch) => {
                      const stu = state.directory.find((u) => u.id.toLowerCase() === ch.studentId.toLowerCase());
                      const isLocked = Boolean(stu?.feePortalLocked);
                      const menuOpen = state.openFeeMenuId === ch.id;
                      const badgeCls =
                        ch.status === 'Paid'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : ch.status === 'PendingVerification'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                          : ch.status === 'Overdue'
                          ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300';
                      return `
                      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-start justify-between gap-3 relative">
                        <div class="min-w-0 space-y-1 text-xs">
                          <div class="flex flex-wrap items-center gap-2">
                            <span class="font-bold text-slate-900 dark:text-white">${esc(ch.studentName)}</span>
                            <span class="font-mono text-[11px] text-slate-500">(${esc(ch.studentId)})</span>
                            <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${badgeCls}">${esc(ch.status)}</span>
                            ${ch.scholarshipPercent > 0 ? `<span class="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">${ch.scholarshipPercent}% Scholarship</span>` : ''}
                            ${isLocked ? `<span class="px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-bold">Locked</span>` : ''}
                          </div>
                          <p class="text-slate-600 dark:text-slate-300">${esc(ch.className)} · ${esc(ch.sectionCode)} · ${esc(ch.challanNo)} · Due <span class="font-mono font-semibold">${esc(ch.dueDate)}</span>${ch.accumulatedLateFine ? ` · <span class="text-red-600 font-semibold">+Rs. ${ch.accumulatedLateFine} fine</span>` : ''}</p>
                          ${ch.paymentReference ? `<p class="text-[11px] font-mono text-blue-700 dark:text-blue-300">Paid Proof: ${esc(ch.paymentBankName || '')} · TRX #${esc(ch.paymentReference)}</p>` : ''}
                          ${ch.rejectionReason ? `<p class="text-[11px] text-red-600 font-semibold">Rejected: ${esc(ch.rejectionReason)}</p>` : ''}
                        </div>

                        <div class="flex items-center gap-2 shrink-0">
                          ${
                            ch.status === 'PendingVerification'
                              ? `<button type="button" data-verify-trx="${esc(ch.id)}" class="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer">✓ Verify</button>
                                 <button type="button" data-open-reject-trx="${esc(ch.id)}" class="h-8 px-2.5 rounded-lg border border-red-300 text-red-600 hover:bg-red-50 text-[11px] font-bold cursor-pointer">✕ Reject</button>`
                              : ''
                          }
                          <div class="text-right">
                            ${ch.scholarshipPercent > 0 ? `<p class="text-[10px] line-through text-slate-400 font-mono">Rs. ${ch.baseAmount.toLocaleString()}</p>` : ''}
                            <p class="font-mono text-sm font-extrabold text-[#0a2463] dark:text-amber-300 tabular-nums">Rs. ${ch.netAmount.toLocaleString()}</p>
                          </div>

                          <div class="relative">
                            <button type="button" data-toggle-fee-menu="${esc(ch.id)}" aria-label="Challan actions" class="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0a2463] flex items-center justify-center cursor-pointer">
                              ${icon('dots', 'w-4 h-4')}
                            </button>
                            ${
                              menuOpen
                                ? `<div class="absolute right-0 top-10 z-30 w-56 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-1.5 space-y-0.5 text-xs">
                                    <button type="button" data-open-scholarship-modal="${esc(ch.id)}" class="w-full px-3 py-2 rounded-lg text-left hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer">
                                      Add / Edit Scholarship (%)
                                    </button>
                                    <button type="button" data-open-edit-fee-modal="${esc(ch.id)}" class="w-full px-3 py-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer">
                                      Edit Fee Amount / Due Date
                                    </button>
                                    <button type="button" data-fee-mark-status="${esc(ch.id)}" data-next-status="${ch.status === 'Paid' ? 'Unpaid' : 'Paid'}" class="w-full px-3 py-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer">
                                      ${ch.status === 'Paid' ? 'Mark Unpaid' : 'Verify &amp; Mark Paid'}
                                    </button>
                                    <button type="button" data-fee-lock-student="${esc(ch.studentId)}" data-next-locked="${isLocked ? 'false' : 'true'}" class="w-full px-3 py-2 rounded-lg text-left hover:bg-red-50 dark:hover:bg-red-950/40 font-semibold text-red-700 dark:text-red-300 cursor-pointer">
                                      ${isLocked ? 'Unlock Student Portal' : 'Lock Student Portal (Fee)'}
                                    </button>
                                    <button type="button" data-download-invoice-pdf="${esc(ch.id)}" class="w-full px-3 py-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-red-700 dark:text-red-400 cursor-pointer">
                                      Download Voucher (PDF)
                                    </button>
                                    <button type="button" data-download-invoice-png="${esc(ch.id)}" class="w-full px-3 py-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-emerald-700 dark:text-emerald-400 cursor-pointer">
                                      Download Voucher (PNG)
                                    </button>
                                    <button type="button" data-open-invoice="${esc(ch.id)}" class="w-full px-3 py-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-[#0a2463] dark:text-amber-300 cursor-pointer">
                                      View / Print Voucher
                                    </button>
                                  </div>`
                                : ''
                            }
                          </div>
                        </div>
                      </div>`;
                    })
                    .join('')
            }
          </div>
        </div>
      </div>
    `;
  }

  if (state.adminTab === 'incharges') {
    const teachers = state.directory.filter((u) => u.role === 'teacher');
    const teacherInchargeMap = new Map<string, string>();
    for (const inc of state.classIncharges) {
      if (inc.teacherId) teacherInchargeMap.set(inc.teacherId.toLowerCase(), inc.gradeName);
    }
    const gradeSecs = (state.enabledSections || []).filter((s) => s.gradeName === state.sectionGradeFilter);
    const activeSecStudents = state.directory.filter(
      (u) => u.role === 'student' && u.isActive !== false && u.className === state.sectionGradeFilter
    );

    const freePoolSet = new Set((state.freePoolTeacherIds || []).map((id) => id.toLowerCase()));
    const distinctNonBreakPeriods = new Set(
      (state.timetableSlots || []).filter((s) => !s.isBreak).map((s) => s.startTime)
    ).size || 6;
    const maxPerTeacher = Math.max(1, distinctNonBreakPeriods - 1);

    return `
      <div class="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90">
        <button type="button" data-nav-tab="incharges" class="h-9 px-4 rounded-lg text-xs font-semibold bg-[#0a2463] text-white cursor-pointer">Class Teachers &amp; Free Pool</button>
        <button type="button" data-nav-tab="subjects" class="h-9 px-4 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">Timetable &amp; Subjects</button>
      </div>

      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Class Teachers, Auto-Shifting &amp; Free Pool</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">1 Teacher = 1 Class Teacher · Smart shifting caps each active teacher at ${maxPerTeacher} of ${distinctNonBreakPeriods} periods/day (1+ free period daily, excluding Break).</p>
        </div>
        <button type="button" data-action="auto-assign-faculty" ${state.busyAction === 'auto-assign-faculty' ? 'disabled' : ''} class="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] font-display font-bold text-xs inline-flex items-center gap-2 shrink-0 cursor-pointer">
          ${icon('roster', 'w-4 h-4')}
          <span>${busyBtnContent(state, 'auto-assign-faculty', '1-Click Auto-Assign Teachers &amp; Subjects')}</span>
        </button>
      </div>

      <div class="card-surface p-5 space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Free / Reserve Teachers Pool (${freePoolSet.size} Reserved · ${teachers.length - freePoolSet.size} Active Rotation)</h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Mark 1–2 teachers as Free/Reserve so auto-assignment skips them and keeps them available for substitution cover.</p>
          </div>
        </div>
        ${
          teachers.length === 0
            ? `<p class="text-xs text-slate-500">No teachers added yet. Add teachers in Users &amp; Passwords — they will auto-assign immediately.</p>`
            : `<div class="flex flex-wrap gap-2">
                ${teachers
                  .map((t) => {
                    const isFree = freePoolSet.has(t.id.toLowerCase());
                    return `
                  <button type="button" data-toggle-free-teacher="${esc(t.id)}" data-next-free="${isFree ? 'false' : 'true'}" class="h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
                      isFree
                        ? 'bg-amber-400/20 border-amber-400 text-amber-900 dark:text-amber-200'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#0a2463]'
                    }">
                    <span class="w-2 h-2 rounded-full ${isFree ? 'bg-amber-500' : 'bg-emerald-500'}"></span>
                    <span>${esc(t.name)} (${esc(t.id)})</span>
                    <span class="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                      isFree ? 'bg-amber-400 text-[#071947]' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }">${isFree ? 'Free Pool' : 'Active'}</span>
                  </button>`;
                  })
                  .join('')}
              </div>`
        }
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form id="swap-incharge-form" class="lg:col-span-5 card-surface p-5 space-y-3 h-fit">
          <div class="flex items-center gap-2">
            <span class="text-[#0a2463] dark:text-amber-400">${icon('swap', 'w-4 h-4')}</span>
            <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Swap Two Class Teachers</h3>
          </div>
          <p class="text-[11px] text-slate-500 dark:text-slate-400">Cleanly exchange daily attendance incharge assignments between any two class sections.</p>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select name="codeA" required class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
              ${state.classIncharges
                .map((inc) => `<option value="${esc(inc.gradeCode)}">${esc(inc.gradeName)} (${esc(inc.teacherName)})</option>`)
                .join('')}
            </select>
            <select name="codeB" required class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
              ${state.classIncharges
                .map((inc, idx) => `<option value="${esc(inc.gradeCode)}" ${idx === 1 ? 'selected' : ''}>${esc(inc.gradeName)} (${esc(inc.teacherName)})</option>`)
                .join('')}
            </select>
          </div>
          <button type="submit" ${state.busyAction === 'swap-incharge' ? 'disabled' : ''} class="w-full h-10 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] font-display font-bold text-xs cursor-pointer">
            ${busyBtnContent(state, 'swap-incharge', 'Swap Class Teachers')}
          </button>
        </form>

        <div class="lg:col-span-7 card-surface p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Class Sections (Max 3 Sections A, B, C · 100/Section)</h3>
            <select data-action="section-grade-filter" class="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
              ${GRADE_CATALOG.map((g) => `<option value="${esc(g.name)}" ${state.sectionGradeFilter === g.name ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
            </select>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            ${gradeSecs
              .map(
                (sec) => `
              <div class="p-3.5 rounded-xl border ${sec.active ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/40 dark:bg-emerald-950/25' : 'border-slate-200 dark:border-slate-700 opacity-75'} space-y-2 text-xs">
                <div class="flex items-center justify-between">
                  <span class="font-display font-bold text-sm">Section ${esc(sec.label)}</span>
                  <span class="font-mono text-[11px] font-bold tabular-nums">${sec.enrolledCount ?? 0} / ${sec.maxCapacity}</span>
                </div>
                <p class="text-[11px] text-slate-500 truncate">Incharge: ${esc(sec.teacherName || 'Unassigned')}</p>
                ${
                  sec.sectionLetter === 'A'
                    ? `<span class="inline-block text-[10px] font-bold text-emerald-700 dark:text-emerald-300">Primary Section (Always On)</span>`
                    : `<button type="button" data-toggle-section="${esc(sec.gradeCode)}" data-section-letter="${esc(sec.sectionLetter)}" data-next-active="${sec.active ? 'false' : 'true'}" class="w-full h-8 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        sec.active
                          ? 'border border-red-200 text-red-700 dark:text-red-300'
                          : 'bg-[#0a2463] text-white'
                      }">
                        ${sec.active ? 'Disable Section' : 'Enable Section'}
                      </button>`
                }
              </div>`
              )
              .join('')}
          </div>
          <p class="text-[11px] text-slate-500">${esc(state.sectionGradeFilter)} active students: ${activeSecStudents.length} (assign students between active sections in "Users & Passwords").</p>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        ${state.classIncharges
          .map(
            (inc) => `
          <div class="card-surface p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-10 h-10 rounded-full bg-[#0a2463] text-amber-300 font-display font-bold text-xs flex items-center justify-center shrink-0">
                  ${esc(inc.teacherInitials)}
                </div>
                <div class="min-w-0">
                  <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">${esc(inc.gradeName)}</h3>
                  <p class="text-xs text-slate-500 dark:text-slate-400 truncate">${inc.totalStudents} active students · Current: ${esc(inc.teacherName)}</p>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <select id="incharge-select-${esc(inc.gradeCode)}" class="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">
                ${teachers
                  .map((t) => {
                    const heldClass = teacherInchargeMap.get(t.id.toLowerCase());
                    const suffix = heldClass && heldClass !== inc.gradeName ? ` — moves from ${heldClass}` : '';
                    return `<option value="${esc(t.id)}" ${t.id.toLowerCase() === inc.teacherId.toLowerCase() ? 'selected' : ''}>${esc(t.name)} (${esc(t.id)})${esc(suffix)}</option>`;
                  })
                  .join('')}
              </select>
              <button type="button" data-assign-incharge="${esc(inc.gradeCode)}" class="h-10 px-4 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold shrink-0 cursor-pointer">
                Save
              </button>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    `;
  }

  if (state.adminTab === 'subjects') {
    const teachers = state.directory.filter((u) => u.role === 'teacher');
    const filteredSubjects = state.subjectClasses.filter(
      (s) => state.subjectGradeFilter === 'All' || s.className === state.subjectGradeFilter
    );
    const timetableGrade = state.timetableGradeFilter || 'Nursery';
    const gradeTimetable = (state.timetableSlots || [])
      .filter((t) => t.className === timetableGrade)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    return `
      ${state.currentUser.role==="admin"?`
      <div class="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90">
        <button type="button" data-nav-tab="incharges" class="h-9 px-4 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">Class Teachers &amp; Free Pool</button>
        <button type="button" data-nav-tab="subjects" class="h-9 px-4 rounded-lg text-xs font-semibold bg-[#0a2463] text-white cursor-pointer">Timetable &amp; Subjects</button>
      </div>
      `:""}

      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Pakistani School Timetable &amp; Subjects</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Standard 08:00 AM morning schedule (10:40–11:20 Break · Class 8 Period 6 = 1 Hour). Edit any period or click Auto-Assign Shifting.</p>
        </div>
        ${state.currentUser.role==="admin"?`
        <button type="button" data-action="auto-assign-faculty" ${state.busyAction === 'auto-assign-faculty' ? 'disabled' : ''} class="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] font-display font-bold text-xs inline-flex items-center gap-2 shrink-0 cursor-pointer">
          ${icon('roster', 'w-4 h-4')}
          <span>${busyBtnContent(state, 'auto-assign-faculty', 'Auto-Assign Shifting (Periods - 1)')}</span>
        </button>
        `:""}
      </div>

      <div class="card-surface p-5 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-2.5 flex-wrap">
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Weekly Timetable — ${esc(timetableGrade)}</h3>
            <select data-action="timetable-grade-filter" class="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
              ${GRADE_CATALOG.map((g) => `<option value="${esc(g.name)}" ${timetableGrade === g.name ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
            </select>
          </div>
          <button type="button" data-action="open-timetable-modal" class="h-9 px-3.5 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
            ${icon('schedule', 'w-3.5 h-3.5 text-amber-400')}
            <span>+ Add Period / Slot</span>
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          ${
            gradeTimetable.length === 0
              ? `<p class="col-span-full text-xs text-slate-500 py-4">No timetable periods found for ${esc(timetableGrade)}.</p>`
              : gradeTimetable
                  .map(
                    (slot) => `
                  <div class="p-3.5 rounded-xl border ${
                    slot.isBreak
                      ? 'bg-amber-50/75 dark:bg-amber-950/35 border-amber-300 dark:border-amber-700'
                      : 'bg-slate-50 dark:bg-slate-800/55 border-slate-200 dark:border-slate-700'
                  } flex items-start justify-between gap-2 text-xs">
                    <div class="min-w-0 space-y-1">
                      <div class="flex items-center gap-2">
                        <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          slot.isBreak ? 'bg-amber-400 text-[#071947]' : 'bg-[#0a2463] text-white'
                        }">${slot.isBreak ? 'RECESS' : `Period ${slot.periodNumber}`}</span>
                        <span class="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300">${esc(slot.startTime)} – ${esc(slot.endTime)} (${slot.durationMinutes}m)</span>
                      </div>
                      <p class="font-display font-bold text-sm text-slate-900 dark:text-white truncate">${esc(slot.subjectName)}</p>
                      ${
                        slot.isBreak
                          ? `<p class="text-[11px] text-amber-800 dark:text-amber-300">School-wide Break Time</p>`
                          : `<p class="text-[11px] text-slate-600 dark:text-slate-300 truncate">${esc(slot.teacherName || slot.teacherId || 'Unassigned')} · ${esc(slot.room)}</p>`
                      }
                    </div>
                    <div class="flex flex-col gap-1 shrink-0">
                      <button type="button" data-edit-timetable-slot="${esc(slot.id)}" class="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-600 text-[10px] font-semibold hover:border-[#0a2463] cursor-pointer">Edit</button>
                      <button type="button" data-delete-timetable-slot="${esc(slot.id)}" class="px-2 py-1 rounded-md border border-red-200 dark:border-red-800 text-[10px] font-semibold text-red-600 cursor-pointer">Del</button>
                    </div>
                  </div>`
                  )
                  .join('')
          }
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        ${(() => {
          const activeAssignClass = state.subjAssignClass || (state.subjectGradeFilter !== 'All' ? state.subjectGradeFilter : 'Nursery');
          const activeTeacherId = state.subjAssignTeacherId || teachers[0]?.id || '';
          const teacherSubjects = state.subjectClasses.filter(
            (s) => s.teacherId.toLowerCase() === activeTeacherId.toLowerCase()
          );
          const alreadyAssignedInClass = new Set(
            teacherSubjects
              .filter((s) => s.className === activeAssignClass)
              .map((s) => s.subjectName.trim().toLowerCase())
          );
          const alreadyInClassAnyTeacher = new Set(
            state.subjectClasses
              .filter((s) => s.className === activeAssignClass)
              .map((s) => s.subjectName.trim().toLowerCase())
          );
          const suggestions = getCurriculumSuggestionsForClass(activeAssignClass).filter(
            (sub) => !alreadyAssignedInClass.has(sub.toLowerCase())
          );
          const teacherOccupiedSlots = (state.timetableSlots || [])
            .filter((t) => !t.isBreak && t.teacherId.toLowerCase() === activeTeacherId.toLowerCase())
            .sort((a, b) => a.periodNumber - b.periodNumber);
          const radarRows = GRADE_CATALOG.map((g) => {
            const target = getCurriculumSuggestionsForClass(g.name);
            const assigned = new Set(
              state.subjectClasses
                .filter((s) => s.className === g.name)
                .map((s) => s.subjectName.trim().toLowerCase())
            );
            const missing = target.filter((sub) => !assigned.has(sub.toLowerCase()));
            return { className: g.name, total: target.length, count: target.length - missing.length, missing };
          }).filter((r) => r.missing.length > 0);

          return `
        <form id="create-subject-form" class="lg:col-span-4 card-surface p-5 space-y-3.5 h-fit">
          <div>
            <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Intelligent Subject Assignment</h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Filters out already assigned subjects &amp; checks occupied timetable periods to avoid clashes.</p>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Subject Teacher *</label>
            <select name="teacherId" data-action="subj-assign-teacher" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">
              ${
                teachers.length === 0
                  ? `<option value="">No teachers added yet</option>`
                  : teachers
                      .map((t) => {
                        const cnt = state.subjectClasses.filter((s) => s.teacherId.toLowerCase() === t.id.toLowerCase()).length;
                        return `<option value="${esc(t.id)}" ${t.id.toLowerCase() === activeTeacherId.toLowerCase() ? 'selected' : ''}>${esc(t.name)} (${esc(t.id)}) · ${cnt} subj</option>`;
                      })
                      .join('')
              }
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Class *</label>
            <select name="className" data-action="subj-assign-class" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">
              ${GRADE_CATALOG.map(
                (g) =>
                  `<option value="${esc(g.name)}" ${activeAssignClass === g.name ? 'selected' : ''}>${esc(g.name)}</option>`
              ).join('')}
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Subject Name *</label>
            <input id="create-subject-name-input" name="subjectName" required placeholder="Select suggestion below or type subject" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
          </div>
          ${
            suggestions.length > 0
              ? `<div class="space-y-1.5">
                  <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Available Unassigned Subjects (${esc(activeAssignClass)})</span>
                  <div class="flex flex-wrap gap-1.5">
                    ${suggestions
                      .map((sub) => {
                        const takenOther = alreadyInClassAnyTeacher.has(sub.toLowerCase());
                        return `<button type="button" data-pick-suggested-subject="${esc(sub)}" data-pick-suggested-class="${esc(activeAssignClass)}" class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          takenOther
                            ? 'border-amber-300 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                            : 'border-[#0a2463]/25 bg-slate-50 dark:bg-slate-800 text-[#0a2463] dark:text-amber-300 hover:bg-[#0a2463] hover:text-white'
                        }">${esc(sub)}</button>`;
                      })
                      .join('')}
                  </div>
                </div>`
              : `<p class="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">All recommended subjects for ${esc(activeAssignClass)} are already covered.</p>`
          }
          ${
            activeTeacherId
              ? `<div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5 text-[11px]">
                  <p class="font-bold text-slate-800 dark:text-slate-200">Occupied Load (${teacherSubjects.length} subjects · ${teacherOccupiedSlots.length} periods)</p>
                  ${
                    teacherSubjects.length > 0
                      ? `<p class="text-slate-600 dark:text-slate-300 leading-relaxed">Already teaches: ${teacherSubjects
                          .slice(0, 6)
                          .map((s) => `${esc(s.className)} (${esc(s.subjectName)})`)
                          .join(', ')}${teacherSubjects.length > 6 ? ` +${teacherSubjects.length - 6} more` : ''}</p>`
                      : `<p class="text-emerald-700 dark:text-emerald-400">Free faculty schedule — zero clashes.</p>`
                  }
                  ${
                    teacherOccupiedSlots.length > 0
                      ? `<p class="font-mono text-[10px] text-slate-500">Busy periods: ${teacherOccupiedSlots.map((p) => `P${p.periodNumber} (${esc(p.className)})`).join(' · ')}</p>`
                      : ''
                  }
                </div>`
              : ''
          }
          <div class="grid grid-cols-2 gap-2.5">
            <input name="schedule" placeholder="09:00 – 09:45" class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
            <input name="room" placeholder="Room 102" class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
          </div>
          <button type="submit" ${teachers.length === 0 ? 'disabled' : ''} class="w-full h-10 rounded-xl bg-[#0a2463] hover:bg-[#13368a] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer">
            ${busyBtnContent(state, 'create-subject', 'Save Subject Class')}
          </button>

          ${
            radarRows.length > 0
              ? `<div class="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
                  <p class="text-[11px] font-bold text-slate-800 dark:text-slate-200">Unassigned Curriculum Radar (${radarRows.length} classes)</p>
                  <div class="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                    ${radarRows
                      .slice(0, 8)
                      .map(
                        (r) => `
                      <div class="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 text-[10px] space-y-1">
                        <div class="flex items-center justify-between font-bold text-slate-800 dark:text-slate-200">
                          <span>${esc(r.className)}</span>
                          <span class="font-mono text-amber-700 dark:text-amber-300 tabular-nums">${r.count}/${r.total} filled</span>
                        </div>
                        <div class="flex flex-wrap gap-1">
                          ${r.missing
                            .slice(0, 3)
                            .map(
                              (sub) => `<button type="button" data-pick-suggested-subject="${esc(sub)}" data-pick-suggested-class="${esc(r.className)}" class="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-600 text-[#0a2463] dark:text-amber-300 hover:bg-[#0a2463] hover:text-white cursor-pointer">+ ${esc(sub)}</button>`
                            )
                            .join('')}
                        </div>
                      </div>`
                      )
                      .join('')}
                  </div>
                </div>`
              : ''
          }
        </form>`;
        })()}

        <div class="lg:col-span-8 space-y-3">
          <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button type="button" data-subject-grade="All" class="h-9 px-3 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
              state.subjectGradeFilter === 'All'
                ? 'bg-amber-400 text-[#091d4a]'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }">All Classes</button>
            ${GRADE_CATALOG.map(
              (g) => `
              <button type="button" data-subject-grade="${esc(g.name)}" class="h-9 px-3 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                state.subjectGradeFilter === g.name
                  ? 'bg-[#0a2463] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }">${esc(g.name)}</button>
            `
            ).join('')}
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${
              filteredSubjects.length === 0
                ? `<div class="md:col-span-2 card-surface p-6 text-xs text-slate-500">No subjects added for this class yet.</div>`
                : filteredSubjects
                    .map(
                      (sc) => `
                  <div class="card-surface p-4 space-y-2.5">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <span class="text-[11px] font-bold text-[#0a2463] dark:text-amber-400">${esc(sc.className)}</span>
                        <h4 class="font-display text-sm font-bold text-slate-900 dark:text-white">${esc(sc.subjectName)}</h4>
                      </div>
                      <button type="button" data-delete-subject="${esc(sc.id)}" title="Remove Subject" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center cursor-pointer">
                        ${icon('trash', 'w-3.5 h-3.5')}
                      </button>
                    </div>
                    <p class="text-xs text-slate-600 dark:text-slate-300">Teacher: <strong>${esc(sc.teacherName)}</strong> (${esc(sc.teacherId)})</p>
                    <p class="text-[11px] font-mono text-slate-500">${esc(sc.schedule)} · ${esc(sc.room)} · ${sc.enrolledCount ?? 0} students enrolled</p>
                  </div>
                `
                    )
                    .join('')
            }
          </div>
        </div>
      </div>
    `;
  }

  if (state.adminTab === 'directory') {
    const users = state.directory.filter((u) => {
      const groupOk =
        state.gradeFilter === 'Teachers'
          ? u.role === 'teacher'
          : u.role === 'student' && u.className === state.gradeFilter;
      const q = state.dirSearch.trim().toLowerCase();
      const searchOk =
        !q ||
        u.id.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        (u.assignedPassword && u.assignedPassword.toLowerCase().includes(q));
      return groupOk && searchOk;
    });

    const isStudentClassTab = state.gradeFilter !== 'Teachers';
    const formTab = state.dirFormTab || 'bulk';
    const pageSize = state.dirPageSize || 200;
    const pagedUsers = users.slice(0, pageSize);

    return `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Users, Passwords &amp; Next Class</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Create single or bulk IDs, verify active accounts, manage passwords, or purge a class cleanly</p>
        </div>
        ${
          isStudentClassTab
            ? `<div class="flex items-center gap-2 flex-wrap">
                <button type="button" data-bulk-excel="${esc(state.gradeFilter)}" class="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  ${icon('download', 'w-4 h-4')}
                  <span>Export CSV</span>
                </button>
                <button type="button" data-promote-class="${esc(state.gradeFilter)}" class="h-10 px-3.5 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  ${icon('graduation', 'w-4 h-4 text-amber-400')}
                  <span>Promote ${esc(state.gradeFilter)}</span>
                </button>
                <button type="button" data-purge-class="${esc(state.gradeFilter)}" class="h-10 px-3.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100 text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  ${icon('trash', 'w-3.5 h-3.5')}
                  <span>Delete Entire Class</span>
                </button>
              </div>`
            : ''
        }
      </div>

      ${
        state.issuedCred
          ? `
        <div class="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-3 text-xs animate-enter">
          <div class="flex items-center gap-2.5">
            <span class="text-emerald-700 dark:text-emerald-400">${icon('key', 'w-4 h-4')}</span>
            <div>
              <strong class="text-emerald-900 dark:text-emerald-200">Saved Login:</strong>
              <span class="font-mono ml-1.5 text-slate-800 dark:text-slate-200">ID: <strong>${esc(state.issuedCred.id)}</strong> · Password: <strong>${esc(state.issuedCred.password)}</strong></span>
            </div>
          </div>
          <button data-action="dismiss-cred" class="text-emerald-800 dark:text-emerald-300 font-semibold cursor-pointer">Hide</button>
        </div>
      `
          : ''
      }

      <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button data-grade-filter="Teachers" class="h-9 px-3.5 rounded-lg text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
          state.gradeFilter === 'Teachers'
            ? 'bg-amber-400 text-[#091d4a]'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
        }">Teachers</button>
        ${GRADE_CATALOG.map(
          (g) => `
          <button data-grade-filter="${esc(g.name)}" class="h-9 px-3.5 rounded-lg text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
            state.gradeFilter === g.name
              ? 'bg-[#0a2463] text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
          }">${esc(g.name)}</button>
        `
        ).join('')}
      </div>

      ${(() => {
        const prefix = deriveSchoolPrefix(
          state.currentUser.schoolName || state.currentUser.campusName,
          state.currentUser.campusCode
        );
        const computeNextSeq = (role: 'student' | 'teacher') => {
          const initial = (prefix || 'S').replace(/[^a-zA-Z]/g, '').charAt(0).toUpperCase() || 'S';
          const roleChar = role === 'teacher' ? 'T' : 'S';
          const re = new RegExp(`^${initial}${roleChar}(\\d+)$`, 'i');
          let max = 0;
          const used = new Set(state.directory.map((d) => d.id.toLowerCase()));
          for (const d of state.directory) {
            if (d.role !== role) continue;
            const m = re.exec(d.id.trim());
            if (m) {
              const n = parseInt(m[1], 10);
              if (!Number.isNaN(n) && n > max) max = n;
            }
          }
          let seq = max + 1;
          while (used.has(formatSchoolUserId(prefix, role, seq).toLowerCase())) {
            seq++;
          }
          return seq;
        };
        const nextStuNum = computeNextSeq('student');
        const nextTchNum = computeNextSeq('teacher');
        const activeRole = state.adminNewUserRole || (isStudentClassTab ? 'student' : 'teacher');
        const schoolInitial = (prefix || 'S').replace(/[^a-zA-Z]/g, '').charAt(0).toUpperCase() || 'S';
        const autoPrefixTag = `${schoolInitial}${activeRole === 'teacher' ? 'T' : 'S'}`;
        const parsedInputNum = parseInt((state.adminNewUserNumber || '').replace(/\D+/g, ''), 10);
        const activeSeq = !Number.isNaN(parsedInputNum) && parsedInputNum > 0
          ? parsedInputNum
          : activeRole === 'teacher'
          ? nextTchNum
          : nextStuNum;
        const previewFullId = formatSchoolUserId(prefix, activeRole, activeSeq);
        const suggestedStudentId = formatSchoolUserId(prefix, 'student', nextStuNum);
        const suggestedTeacherId = formatSchoolUserId(prefix, 'teacher', nextTchNum);
        const bulkRole = state.bulkProvisionRole === 'teacher' ? 'teacher' : 'student';
        const bulkStart = bulkRole === 'teacher' ? nextTchNum : nextStuNum;
        const sampleStartId = formatSchoolUserId(prefix, bulkRole, bulkStart);
        const sampleEndId = formatSchoolUserId(prefix, bulkRole, bulkStart + 14);
        const defaultTargetClass = isStudentClassTab ? state.gradeFilter : 'Nursery';

        return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div class="lg:col-span-4 space-y-3 h-fit">
          <div class="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90">
            <button type="button" data-dir-form-tab="bulk" class="h-9 px-2 rounded-lg text-[11px] font-semibold cursor-pointer ${formTab === 'bulk' ? 'bg-[#0a2463] text-white' : 'text-slate-600 dark:text-slate-300'}">Batch IDs</button>
            <button type="button" data-dir-form-tab="single" class="h-9 px-2 rounded-lg text-[11px] font-semibold cursor-pointer ${formTab === 'single' ? 'bg-[#0a2463] text-white' : 'text-slate-600 dark:text-slate-300'}">+ Single User</button>
            <button type="button" data-dir-form-tab="passwords" class="h-9 px-2 rounded-lg text-[11px] font-semibold cursor-pointer ${formTab === 'passwords' ? 'bg-[#0a2463] text-white' : 'text-slate-600 dark:text-slate-300'}">Passwords</button>
          </div>

          ${
            formTab === 'single'
              ? `<form id="provision-user-form" class="card-surface p-5 space-y-3.5" data-next-student-id="${esc(suggestedStudentId)}" data-next-teacher-id="${esc(suggestedTeacherId)}">
                  <div class="flex items-center gap-2">
                    <span class="text-[#0a2463] dark:text-amber-400">${icon('user-plus', 'w-4 h-4')}</span>
                    <h3 class="font-display text-sm font-bold">Add Student or Teacher</h3>
                  </div>
                  <select name="role" data-action="provision-role-change" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">
                    <option value="student" ${activeRole === 'student' ? 'selected' : ''}>Student (${isStudentClassTab ? esc(state.gradeFilter) : 'Nursery'})</option>
                    <option value="teacher" ${activeRole === 'teacher' ? 'selected' : ''}>Teacher</option>
                  </select>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Roll / ID Number (auto-prefix ${esc(schoolInitial)}S / ${esc(schoolInitial)}T)</label>
                    <div class="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
                      <span id="id-prefix-badge" class="h-10 px-3 bg-[#0a2463] text-amber-300 font-mono text-xs font-extrabold flex items-center shrink-0">${esc(autoPrefixTag)}</span>
                      <input name="id" data-action="directory-number-input" value="${esc(state.adminNewUserNumber)}" placeholder="e.g. ${activeSeq} (blank = ${esc(previewFullId)})" class="flex-1 h-10 px-3 bg-transparent text-slate-900 dark:text-white text-xs font-mono focus:outline-none" />
                    </div>
                    <p class="text-[10px] text-slate-500 mt-1">Login ID: <strong id="id-preview-full" class="font-mono text-[#0a2463] dark:text-amber-300">${esc(previewFullId)}</strong></p>
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Full Name (optional)</label>
                    <input name="name" placeholder="User sets Name & Password on first login" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Initial Password</label>
                    <input name="password" placeholder="Default: ${DEFAULT_RELATIVE_PASSWORD}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono" />
                  </div>
                  <button type="submit" class="w-full h-10 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
                    ${busyBtnContent(state, 'provision-user', 'Create Login')}
                  </button>
                </form>`
              : formTab === 'bulk'
              ? `<form id="bulk-provision-users-form" class="card-surface p-5 space-y-3.5 border-[#0a2463]/20 dark:border-amber-500/20">
                  <div class="flex items-center gap-2">
                    <span class="text-[#0a2463] dark:text-amber-400">${icon('users', 'w-4 h-4')}</span>
                    <h3 class="font-display text-sm font-bold">Auto-Create Batch IDs</h3>
                  </div>
                  <p class="text-[11px] text-slate-500 dark:text-slate-400">Generate up to 500 IDs for a class or faculty batch. Users confirm their name &amp; private password on first login.</p>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Batch Type</label>
                    <select name="role" data-action="bulk-provision-role" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">
                      <option value="student" ${bulkRole === 'student' ? 'selected' : ''}>Students (Whole Class)</option>
                      <option value="teacher" ${bulkRole === 'teacher' ? 'selected' : ''}>Teachers (Faculty Batch)</option>
                    </select>
                  </div>
                  ${
                    bulkRole === 'student'
                      ? `<div>
                          <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Target Class</label>
                          <select name="className" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">
                            <option value="ALL">★ ALL CLASSES (Whole School System — 100-block IDs per grade)</option>
                            ${GRADE_CATALOG.map(
                              (g) =>
                                `<option value="${esc(g.name)}" ${defaultTargetClass === g.name ? 'selected' : ''}>${esc(g.name)} (${String(g.rangeStart).padStart(3, '0')}–${String(g.rangeEnd).padStart(3, '0')})</option>`
                            ).join('')}
                          </select>
                        </div>`
                      : ''
                  }
                  <div class="grid grid-cols-2 gap-2.5">
                    <div>
                      <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">How Many IDs? *</label>
                      <input name="count" type="number" min="1" max="500" value="15" required placeholder="e.g. 15 per class" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono" />
                    </div>
                    <div>
                      <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Default Password *</label>
                      <input name="password" required minlength="4" value="${DEFAULT_RELATIVE_PASSWORD}" placeholder="${DEFAULT_RELATIVE_PASSWORD}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono" />
                    </div>
                  </div>
                  <p class="text-[10px] text-slate-500">100-block grade IDs: <strong>PG 001–099 · Nursery 100–199 · Prep 200–299 · Class 1 300–399…</strong> (never collides across classes!). Faculty next: <strong class="font-mono text-[#0a2463] dark:text-amber-300">${esc(sampleStartId)} → ${esc(sampleEndId)}</strong></p>
                  <button type="submit" ${state.busyAction === 'bulk-provision' ? 'disabled' : ''} class="w-full h-10 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
                    ${busyBtnContent(state, 'bulk-provision', 'Auto-Create Batch IDs')}
                  </button>
                </form>`
              : `<form id="bulk-password-form" class="card-surface p-5 space-y-3.5">
                  <div class="flex items-center gap-2">
                    <span class="text-[#0a2463] dark:text-amber-400">${icon('key', 'w-4 h-4')}</span>
                    <h3 class="font-display text-sm font-bold">Bulk &amp; Class-Wise Passwords</h3>
                  </div>
                  <p class="text-[11px] text-slate-500 dark:text-slate-400">Reset passwords across the whole school, teachers, or a specific class.</p>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Target Group</label>
                    <select name="scope" data-action="bulk-pwd-scope-change" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">
                      <option value="all" ${state.bulkPasswordScope === 'all' ? 'selected' : ''}>Whole School (All Students &amp; Teachers)</option>
                      <option value="students" ${state.bulkPasswordScope === 'students' ? 'selected' : ''}>All Students Only</option>
                      <option value="teachers" ${state.bulkPasswordScope === 'teachers' ? 'selected' : ''}>All Teachers Only</option>
                      <option value="class" ${state.bulkPasswordScope === 'class' ? 'selected' : ''}>Specific Class (Class-Wise)</option>
                    </select>
                  </div>
                  ${
                    state.bulkPasswordScope === 'class'
                      ? `<div>
                          <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Select Class</label>
                          <select name="className" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">
                            ${GRADE_CATALOG.map(
                              (g) =>
                                `<option value="${esc(g.name)}" ${state.gradeFilter === g.name ? 'selected' : ''}>${esc(g.name)}</option>`
                            ).join('')}
                          </select>
                        </div>`
                      : ''
                  }
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">New Password (min 4 chars)</label>
                    <input name="password" required minlength="4" value="${DEFAULT_RELATIVE_PASSWORD}" placeholder="Enter new password" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono" />
                  </div>
                  <button type="submit" ${state.busyAction === 'bulk-pwd' ? 'disabled' : ''} class="w-full h-10 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#091d4a] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer">
                    ${busyBtnContent(state, 'bulk-pwd', 'Apply Bulk Password Change')}
                  </button>
                </form>`
          }
        </div>

        <div class="lg:col-span-8 card-surface p-5 space-y-3 h-fit">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div class="relative flex-1">
              <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">${icon('search', 'w-4 h-4')}</span>
              <input data-action="dir-search" value="${esc(state.dirSearch)}" placeholder="Search by ID, name, nickname, or password..." class="w-full h-10 pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
            </div>
            <span class="text-[11px] font-mono text-slate-500 shrink-0 tabular-nums">${pagedUsers.length} / ${users.length} shown</span>
          </div>
          <div class="divide-y divide-slate-100 dark:divide-slate-800 max-h-[600px] overflow-y-auto">
            ${
              pagedUsers.length === 0
                ? `<p class="py-8 text-center text-xs text-slate-500">No users matched your search in ${esc(state.gradeFilter)}.</p>`
                : pagedUsers
                    .map((u) => {
                      const pwd = u.assignedPassword || DEFAULT_RELATIVE_PASSWORD;
                      const activeSecsForGrade = (state.enabledSections || []).filter(
                        (s) => s.active && s.gradeName === u.className
                      );
                      const displayTitle = u.nickname
                        ? `${u.name || u.id} (${u.nickname})`
                        : u.name || `${u.id} (Pending Setup)`;
                      const isVerifiedActive = Boolean(u.isActive && !u.mustSetupProfile);
                      return `
                    <div class="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                      <div class="min-w-0 space-y-1">
                        <p class="font-semibold text-slate-900 dark:text-white truncate">${esc(displayTitle)} <span class="text-slate-500 font-normal">· ${esc(u.className)}${u.sectionCode ? ` (${esc(u.sectionCode)})` : ''}</span>${u.feePortalLocked ? ' <span class="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">Fee Locked</span>' : ''}</p>
                        <div class="flex flex-wrap items-center gap-2">
                          <span class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono text-[11px]">ID: <strong>${esc(u.id)}</strong></span>
                          <span class="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-300 font-mono text-[11px]">Password: <strong>${esc(pwd)}</strong></span>
                          <button type="button" data-toggle-user-active="${esc(u.id)}" class="px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                            isVerifiedActive
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                          }">${isVerifiedActive ? 'Active Verified' : 'Verify Active'}</button>
                          ${
                            u.role === 'student' && activeSecsForGrade.length > 1
                              ? `<select data-student-section="${esc(u.id)}" class="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                                  ${activeSecsForGrade
                                    .map((s) => `<option value="${esc(s.sectionLetter)}" ${s.code === u.sectionCode ? 'selected' : ''}>Sec ${esc(s.sectionLetter)}</option>`)
                                    .join('')}
                                </select>`
                              : ''
                          }
                        </div>
                      </div>
                      <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button type="button" data-copy-cred="${esc(`${u.id} / ${pwd}`)}" class="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0a2463] text-xs font-medium inline-flex items-center gap-1 cursor-pointer" title="Copy ID & Password">
                          ${icon('copy', 'w-3.5 h-3.5')}
                          <span>Copy</span>
                        </button>
                        <button type="button" data-open-pwd-modal="${esc(u.id)}" class="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0a2463] text-xs font-medium inline-flex items-center gap-1 cursor-pointer">
                          ${icon('key', 'w-3.5 h-3.5')}
                          <span>Password</span>
                        </button>
                        <button type="button" data-reset-account="${esc(u.id)}" class="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-amber-500 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer" title="Wipe profile & require setup">
                          Reset
                        </button>
                        <button type="button" data-delete-user="${esc(u.id)}" class="h-8 w-8 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center cursor-pointer" title="Delete User Permanently">
                          ${icon('trash', 'w-3.5 h-3.5')}
                        </button>
                      </div>
                    </div>
                  `;
                    })
                    .join('')
            }
          </div>
          ${
            users.length > pagedUsers.length
              ? `<div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                  <span class="text-slate-500">Showing ${pagedUsers.length} of ${users.length} users</span>
                  <div class="flex items-center gap-2">
                    <button type="button" data-action="dir-show-more" class="h-8 px-3 rounded-lg bg-[#0a2463] text-white font-semibold cursor-pointer">Show +200 More</button>
                    <button type="button" data-action="dir-show-all" class="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer">Show All (${users.length})</button>
                  </div>
                </div>`
              : ''
          }
        </div>
      </div>
      `;
      })()}
    `;
  }

  const adminSettingsSubBar = (activeSub: AdminTab) => `
    <div class="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90">
      <button type="button" data-nav-tab="reports" class="h-9 px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${activeSub === 'reports' ? 'bg-[#0a2463] text-white' : 'text-slate-600 dark:text-slate-300'}">Leaves &amp; Backup</button>
      <button type="button" data-nav-tab="announcements" class="h-9 px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${activeSub === 'announcements' ? 'bg-[#0a2463] text-white' : 'text-slate-600 dark:text-slate-300'}">Announcements</button>
      <button type="button" data-nav-tab="profile" class="h-9 px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${activeSub === 'profile' ? 'bg-[#0a2463] text-white' : 'text-slate-600 dark:text-slate-300'}">Profile &amp; Logo</button>
      <button type="button" data-nav-tab="modules" class="h-9 px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${activeSub === 'modules' ? 'bg-[#0a2463] text-white' : 'text-slate-600 dark:text-slate-300'}">Upcoming Features</button>
    </div>
  `;

  if (state.adminTab === 'exams') {
    return sharedPapers(state)+renderAdminExamsView(state);
  }

  if (state.adminTab === 'hxai') {
    if (!state.hxaiAccess?.enabled) {
      return `${adminSettingsSubBar('modules')}${renderLockedModulesGrid(state.currentUser.role, state)}`;
    }
    return renderHxAIAssistantScreen(state);
  }

  if (state.adminTab === 'modules') {
    return `${adminSettingsSubBar('modules')}${renderLockedModulesGrid(state.currentUser.role, state)}`;
  }

  if (state.adminTab === 'profile') {
    return `${adminSettingsSubBar('profile')}${renderPasswordProfile(state)}`;
  }

  // 'reports' tab: Leaves (Accept/Reject + Annual Limit Setting) + Password Resets + Own Cloud DB + Activity Feed
  const filteredAudits = state.auditEvents.filter((e) => state.auditFilter === 'all' || e.category === state.auditFilter);
  const editCount = state.auditEvents.filter((e) => e.category === 'edit').length;
  const leaveCount = state.auditEvents.filter((e) => e.category === 'leave').length;
  const fbCfg = state.schoolFirebaseConfig;
  const fbActive = Boolean(fbCfg?.enabled && fbCfg?.projectId);

  return `
    ${adminSettingsSubBar('reports')}
    ${renderPasswordResetRequestsCard(state)}

    <div class="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Database Backup &amp; Cloud Transfer</h3>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Download a full database backup (.json) or restore your existing records directly into this live database.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2 shrink-0">
        <button type="button" data-action="download-db-backup" class="h-10 px-4 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer">
          ${icon('download', 'w-4 h-4 text-amber-400')}
          <span>${busyBtnContent(state, 'db-backup', 'Download Database (.json)')}</span>
        </button>
        <label class="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0a2463] text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer">
          ${icon('upload', 'w-4 h-4')}
          <span>${state.busyAction === 'db-restore' ? 'Restoring...' : 'Restore Database (.json)'}</span>
          <input type="file" accept="application/json,.json" data-action="restore-db-input" class="hidden" />
        </label>
      </div>
    </div>

    ${(() => {
      return `
      <div class="card-surface card-surface-3d p-5 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Formatted Campus Data Export (Excel &amp; PDF)</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Download human-readable, structured school records as Formatted Excel (.xlsx) or Formatted PDF (.pdf) reports — ready for audit, printing, or board review.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" data-action="admin-export-formatted-xlsx" class="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer">
              ${icon('download', 'w-4 h-4')}
              <span>Download Formatted Excel (.xlsx)</span>
            </button>
            <button type="button" data-action="admin-export-formatted-pdf" class="h-10 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer">
              ${icon('download', 'w-4 h-4')}
              <span>Download Formatted PDF (.pdf)</span>
            </button>
          </div>
        </div>

      </div>`;
    })()}

    <div class="card-surface p-5 border-red-200 dark:border-red-900/60 bg-red-50/35 dark:bg-red-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h3 class="font-display text-base font-bold text-red-900 dark:text-red-200">Reset School to Brand New</h3>
        <p class="text-xs text-red-700 dark:text-red-300/90 mt-0.5">Deletes every Teacher ID &amp; password, every Student ID &amp; password, all attendance history, leaves, and subjects. Only your Principal Admin account stays.</p>
      </div>
      <button type="button" data-action="open-factory-reset-modal" class="h-10 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer">
        ${icon('trash', 'w-4 h-4')}
        <span>Reset Everything</span>
      </button>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div class="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Yearly Student Leave Limit</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Maximum leave days each student can submit per year</p>
        </div>
        <form id="leave-policy-form" class="flex items-center gap-2 shrink-0">
          <input name="annualLeaveLimit" type="number" min="1" max="60" value="${state.annualLeaveLimit || DEFAULT_ANNUAL_LEAVE_LIMIT}" class="w-24 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono font-bold" />
          <button type="submit" class="h-10 px-4 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold cursor-pointer">Save Limit</button>
        </form>
      </div>

      <div class="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Yearly Teacher Leave Limit</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Maximum annual leave days allowed per teacher</p>
        </div>
        <form id="teacher-leave-policy-form" class="flex items-center gap-2 shrink-0">
          <input name="teacherAnnualLeaveLimit" type="number" min="1" max="90" value="${state.teacherAnnualLeaveLimit || DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT}" class="w-24 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono font-bold" />
          <button type="submit" class="h-10 px-4 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold cursor-pointer">Save Limit</button>
        </form>
      </div>
    </div>

    ${renderLeaveReviewCard(
      state.leaveRequests.filter((l) => l.applicantRole === 'teacher'),
      'Teacher Leave Requests',
      'No teacher leave requests yet.'
    )}

    ${renderLeaveReviewCard(
      state.leaveRequests.filter((l) => l.applicantRole !== 'teacher'),
      'Student Leave Requests',
      'No student leave requests yet.'
    )}

    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h2 class="font-display text-lg font-bold text-slate-900 dark:text-white">Recent School Activity</h2>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${state.auditEvents.length} Updates · ${editCount} Attendance Edits · ${leaveCount} Leaves</p>
      </div>
      <div class="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
        ${(
          [
            ['all', 'All'],
            ['edit', 'Attendance'],
            ['leave', 'Leaves'],
            ['roster', 'Users & Resets'],
          ] as const
        )
          .map(
            ([k, lbl]) => `
          <button data-audit-filter="${k}" class="h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              state.auditFilter === k
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }">${lbl}</button>
        `
          )
          .join('')}
      </div>
    </div>

    <div class="card-surface divide-y divide-slate-100 dark:divide-slate-800">
      ${
        filteredAudits.length === 0
          ? `<div class="p-8 text-center text-xs text-slate-500">No activity recorded yet.</div>`
          : filteredAudits
              .map(
                (evt) => `
              <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="space-y-1 min-w-0">
                  <p class="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    <span class="font-sans font-semibold text-[#0a2463] dark:text-amber-400">${esc(evt.badgeLabel)}</span> · ${esc(evt.timestamp)} · ${esc(evt.dateLabel)}
                  </p>
                  <p class="text-sm font-semibold text-slate-900 dark:text-white">${esc(evt.title)}</p>
                  <p class="text-xs text-slate-600 dark:text-slate-300">${esc(evt.target)} · ${esc(evt.changeSummary)}</p>
                  <p class="text-[11px] text-slate-500">By: ${esc(evt.actor)}</p>
                </div>
                <div class="shrink-0">
                  ${
                    evt.acknowledged
                      ? `<span class="inline-flex items-center gap-1 text-xs font-medium text-slate-500">${icon('check-circle', 'w-3.5 h-3.5 text-emerald-600')} Seen</span>`
                      : `<button data-ack-audit="${esc(evt.id)}" class="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0a2463] text-xs font-semibold cursor-pointer">Mark Seen</button>`
                  }
                </div>
              </div>
            `
              )
              .join('')
      }
    </div>
  `;
}

function renderTeacherPeriod(state: PortalState): string {
  const myClasses = state.classes;
  // Determine current active or next upcoming timetable slot based on current time
  const { totalMins: nowMins, labelHHMM } = getCurrentMinutesOfDay();
  const orderedPeriods = (state.timetableSlots || [])
    .filter((s) => !s.isBreak)
    .slice()
    .sort((a, b) => parseHHMMToMinutes(a.startTime) - parseHHMMToMinutes(b.startTime));
  const runningSlot = orderedPeriods.find((sl) => {
    const st = parseHHMMToMinutes(sl.startTime);
    const en = parseHHMMToMinutes(sl.endTime);
    return st >= 0 && en > st && nowMins >= st && nowMins < en;
  });
  const upcomingSlot =
    runningSlot ||
    orderedPeriods.find((sl) => parseHHMMToMinutes(sl.startTime) > nowMins) ||
    orderedPeriods[0];
  const featuredSlot = runningSlot || upcomingSlot;
  const featuredSubjectMatch = featuredSlot
    ? (state.subjectClasses || []).find(
        (sc) =>
          sc.className === featuredSlot.className &&
          sc.subjectName.toLowerCase() === featuredSlot.subjectName.toLowerCase()
      )
    : undefined;
  const featuredRollCallClass = featuredSlot
    ? myClasses.find((c) => c.gradeLabel === featuredSlot.className)
    : undefined;

  return `
    ${
      featuredSlot
        ? `<div data-teacher-period class="card-surface p-5 bg-gradient-to-r from-[#0a2463] to-[#13368a] text-white border border-amber-400/50 shadow-lg space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="px-2.5 py-0.5 rounded-full ${runningSlot ? 'bg-emerald-400 text-[#071947]' : 'bg-amber-400 text-[#071947]'} text-[10px] font-extrabold uppercase tracking-wider">
                    ${runningSlot ? `Live Period Now · ${esc(labelHHMM)}` : `Next Scheduled Period · ${esc(labelHHMM)}`}
                  </span>
                  <span class="font-mono text-xs font-bold text-amber-300">${esc(featuredSlot.startTime)}–${esc(featuredSlot.endTime)} · Period ${featuredSlot.periodNumber}</span>
                  ${
                    featuredSlot.isSubstitution && featuredSlot.substituteForTeacherName
                      ? `<span class="px-2 py-0.5 rounded bg-white/20 text-amber-200 text-[10px] font-bold">Today's Substitution · For ${esc(featuredSlot.substituteForTeacherName)}</span>`
                      : ''
                  }
                </div>
                <h2 class="font-display text-xl sm:text-2xl font-extrabold text-white">${esc(featuredSlot.className)} — ${esc(featuredSlot.subjectName)}</h2>
                <p class="text-xs text-slate-200">${esc(featuredSlot.room)} · ${featuredSlot.isSubstitution && featuredSlot.substituteTeacherName ? `Taught by ${esc(featuredSlot.substituteTeacherName)} (Sub for ${esc(featuredSlot.substituteForTeacherName)})` : `Teacher: ${esc(featuredSlot.teacherName || state.currentUser.name)}`}</p>
              </div>
              <div class="flex flex-wrap items-center gap-2 shrink-0">
                ${
                  featuredSubjectMatch
                    ? `<button type="button" data-jump-upload-subject="${esc(featuredSubjectMatch.id)}" class="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
                        ${icon('upload', 'w-4 h-4')}
                        <span>Upload Course Now</span>
                      </button>`
                    : `<button type="button" data-nav-tab="courses" class="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
                        ${icon('upload', 'w-4 h-4')}
                        <span>Open Courses</span>
                      </button>`
                }
                ${
                  featuredRollCallClass
                    ? `<button type="button" data-open-class="${esc(featuredRollCallClass.id)}" class="h-10 px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                        ${icon('classes', 'w-4 h-4 text-amber-300')}
                        <span>Roll Call</span>
                      </button>`
                    : ''
                }
              </div>
            </div>
            ${
              orderedPeriods.length > 1
                ? `<div class="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-white/15">
                    ${orderedPeriods
                      .map((p) => {
                        const isLive = runningSlot?.id === p.id;
                        return `<span class="px-2.5 py-1 rounded-lg text-[10px] font-semibold shrink-0 ${
                          isLive
                            ? 'bg-emerald-400 text-[#071947] font-extrabold'
                            : 'bg-white/10 text-slate-200'
                        }">${esc(p.startTime)}–${esc(p.endTime)} · ${esc(p.className)} (${esc(p.subjectName)}) · ${esc(p.room)}${p.isSubstitution ? ' [Sub]' : ''}</span>`;
                      })
                      .join('')}
                  </div>`
                : ''
            }
          </div>`
        : ''
    }`;
}

function renderTeacherContent(state: PortalState): string {
  const activeClass = state.classes.find((c) => c.id === state.activeClassId);
  if (activeClass) {
    const todayKey = getTodayDateKey();
    const isPastLocked = state.selectedDate < todayKey;
    const leaveStudent = activeClass.students.find((s) => s.id === state.leaveModalStudentId);
    if (state.teacherReviewStage) {
      const p = activeClass.students.filter((s) => s.status === 'P').length;
      const a = activeClass.students.filter((s) => s.status === 'A').length;
      const l = activeClass.students.filter((s) => s.status === 'L').length;
      return `
        <div class="card-surface p-5 flex items-center justify-between gap-3">
          <div>
            <h2 class="font-display text-lg font-bold">Review &amp; Save — ${esc(activeClass.gradeLabel)}</h2>
            <p class="text-xs text-slate-500 mt-0.5">${esc(state.selectedDate)} · Daily Attendance${activeClass.submittedTime ? ` · Last saved at ${esc(activeClass.submittedTime)}` : ''}</p>
          </div>
          <button data-action="back-to-mark" class="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            ${icon('arrow-left', 'w-3.5 h-3.5')}
            <span>Back</span>
          </button>
        </div>
        ${
          isPastLocked
            ? `<div class="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-800 dark:text-red-200">
                🔒 Previous Day Locked (${esc(state.selectedDate)}) — Past attendance records cannot be edited.
              </div>`
            : ''
        }
        <div class="grid grid-cols-3 gap-3 sm:gap-4">
          <div class="card-surface p-4 text-center"><span class="text-xs text-slate-500">Present</span><p class="font-display text-2xl font-bold text-emerald-600 tabular-nums mt-1">${p}</p></div>
          <div class="card-surface p-4 text-center"><span class="text-xs text-slate-500">Absent</span><p class="font-display text-2xl font-bold text-red-600 tabular-nums mt-1">${a}</p></div>
          <div class="card-surface p-4 text-center"><span class="text-xs text-slate-500">Leave</span><p class="font-display text-2xl font-bold text-amber-600 tabular-nums mt-1">${l}</p></div>
        </div>
        <button data-submit-class="${esc(activeClass.id)}" ${isPastLocked ? 'disabled' : ''} class="w-full h-12 rounded-xl bg-[#0a2463] hover:bg-[#13368a] disabled:opacity-45 disabled:cursor-not-allowed text-white font-display font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer">
          ${busyBtnContent(state, 'submit-class', `${icon('send', 'w-4 h-4 text-amber-400')}<span>Save Attendance &amp; Alert Admin</span>`)}
        </button>
      `;
    }

    return `
      <div class="card-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-lg font-bold">${esc(activeClass.gradeLabel)} · Daily Attendance</h2>
          <p class="text-xs text-slate-500 mt-0.5">${esc(state.selectedDate)} · ${activeClass.students.length} active students${activeClass.submittedTime ? ` · Saved at <strong class="text-emerald-700 dark:text-emerald-400">${esc(activeClass.submittedTime)}</strong>` : ''}</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <button data-batch-class="${esc(activeClass.id)}" data-batch-status="P" ${isPastLocked ? 'disabled' : ''} class="h-10 px-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold cursor-pointer">All Present</button>
          <button data-batch-class="${esc(activeClass.id)}" data-batch-status="A" ${isPastLocked ? 'disabled' : ''} class="h-10 px-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold cursor-pointer">All Absent</button>
          <button data-action="proceed-review" ${isPastLocked ? 'disabled' : ''} class="h-10 px-4 rounded-xl bg-[#0a2463] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <span>Review &amp; Save</span>
            ${icon('chevron-right', 'w-3.5 h-3.5 text-amber-400')}
          </button>
          <button data-action="exit-rollcall" class="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Exit</button>
        </div>
      </div>

      ${
        isPastLocked
          ? `<div class="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-800 dark:text-red-200">
              🔒 Previous Day Attendance Locked (${esc(state.selectedDate)}) — Past records are read-only and cannot be modified.
            </div>`
          : ''
      }

      ${
        !isPastLocked && leaveStudent
          ? `
        <div class="card-surface p-5 space-y-3 border-amber-300 dark:border-amber-700 animate-enter">
          <div class="flex items-center justify-between">
            <h3 class="font-display text-sm font-bold">Choose Leave Reason — ${esc(leaveStudent.name)}</h3>
            <button data-close-leave-sheet class="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer">Cancel</button>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
            ${LEAVE_ISSUE_REASONS.map(
              (r) => `
              <button data-mark-leave-reason="${esc(r.label)}" data-student-id="${esc(leaveStudent.id)}" class="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0a2463] text-xs font-semibold text-left cursor-pointer">${esc(r.label)}</button>
            `
            ).join('')}
          </div>
        </div>
      `
          : ''
      }

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        ${activeClass.students
          .map((s) => {
            const leaveLocked = Boolean(
              s.acceptedLeaveLocked || (s.status === 'L' && (s.remark === 'Accepted Leave' || s.remark === 'Approved Leave'))
            );
            const rowDisabled = isPastLocked || leaveLocked;
            return `
          <div class="card-surface p-4 flex items-center justify-between gap-3 ${leaveLocked ? 'border-amber-300 dark:border-amber-700 bg-amber-50/35 dark:bg-amber-950/15' : ''}">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <p class="text-sm font-semibold text-slate-900 dark:text-white truncate">${esc(s.name)}</p>
                ${leaveLocked ? `<span class="px-1.5 py-0.5 rounded bg-amber-200 dark:bg-amber-900 text-amber-950 dark:text-amber-200 text-[10px] font-extrabold">Accepted Leave · Locked</span>` : ''}
              </div>
              <p class="text-xs font-mono text-slate-500 mt-0.5">${esc(s.id)}${s.remark ? ` · ${esc(s.remark)}` : ''}</p>
              ${s.status === 'L' && s.leaveReason ? `<p class="text-[11px] text-amber-700 dark:text-amber-400 font-medium mt-0.5">${esc(s.leaveReason)}</p>` : ''}
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${(['P', 'A', 'L'] as const)
                .map(
                  (st) => `
                <button
                  data-mark-student="${esc(s.id)}"
                  data-mark-status="${st}"
                  ${rowDisabled ? 'disabled' : ''}
                  class="w-11 h-11 rounded-xl text-xs font-bold transition-colors ${rowDisabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'} ${
                    s.status === st
                      ? st === 'P'
                        ? 'bg-emerald-600 text-white'
                        : st === 'A'
                        ? 'bg-red-600 text-white'
                        : 'bg-amber-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }"
                >${st}</button>
              `
                )
                .join('')}
            </div>
          </div>
        `;
          })
          .join('')}
      </div>
    `;
  }

  if (state.teacherTab === 'courses') {
    const mySubjects = state.subjectClasses || [];
    const selectedSubjectObj =
      mySubjects.find((s) => s.id === state.courseSelectedSubjectId) || mySubjects[0];
    const selectedSubjectId = selectedSubjectObj?.id || '';
    const syllabusList = (state.courseMaterials || []).filter((m) => !m.isAssignment);
    const assignmentsList = (state.courseMaterials || []).filter((m) => !!m.isAssignment);
    const myMaterials = syllabusList.filter(
      (m) => state.courseClassFilter === 'All' || m.subjectClassId === state.courseClassFilter || m.className === state.courseClassFilter
    );
    const todayKey = getTodayDateKey();
    const todayUploads = (state.courseMaterials || []).filter((m) => m.uploadDateKey === todayKey).length;

    return `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Courses &amp; Syllabus Uploads</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Speak or write today&apos;s lesson topic and upload date-wise bullet points or class photos directly to students.</p>
        </div>
        <div class="flex items-center gap-2 text-xs">
          <span class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-200">
            Assigned Subjects: <strong>${mySubjects.length}</strong>
          </span>
          <span class="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 font-semibold text-emerald-800 dark:text-emerald-300">
            Uploaded Today: <strong>${todayUploads}</strong>
          </span>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button type="button" data-teacher-subtab="syllabus" class="h-10 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-all ${
          state.teacherCourseSubTab !== 'assignments'
            ? 'bg-[#0a2463] text-white shadow-sm'
            : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
        }">
          ${icon('subjects', 'w-4 h-4')}
          <span>Course &amp; Syllabus Upload</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] ${state.teacherCourseSubTab !== 'assignments' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'}">${syllabusList.length}</span>
        </button>
        <button type="button" data-teacher-subtab="assignments" class="h-10 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-all ${
          state.teacherCourseSubTab === 'assignments'
            ? 'bg-[#0a2463] text-white shadow-sm'
            : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
        }">
          ${icon('roster', 'w-4 h-4 text-amber-400')}
          <span>Assignments &amp; Homework Grading</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] ${state.teacherCourseSubTab === 'assignments' ? 'bg-amber-400 text-[#071947] font-extrabold' : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold'}">${assignmentsList.length}</span>
        </button>
      </div>

      ${
        state.teacherCourseSubTab === 'assignments'
          ? renderTeacherAssignmentsView(state, mySubjects, selectedSubjectId)
          : mySubjects.length === 0
          ? `<div class="card-surface p-6 text-center space-y-2 border-amber-300 dark:border-amber-800">
              <div class="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center mx-auto">
                ${icon('subjects', 'w-5 h-5')}
              </div>
              <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">No Course Subjects Assigned Yet</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">Ask your School Admin / Principal to assign a Class &amp; Subject under <strong>Courses &amp; Syllabus</strong>. Once assigned, it appears here automatically.</p>
            </div>`
          : `<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <form id="teacher-upload-course-form" class="lg:col-span-5 card-surface p-5 space-y-3.5 h-fit">
                <div class="flex items-start justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Upload Course Material</h3>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Defaulted to your subject. Tap the mic to speak bullets!</p>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" data-action="voice-lang-select" data-lang="en-US" class="h-8 px-2 rounded-lg text-[10px] font-bold cursor-pointer ${state.voiceLogLang === 'en-US' ? 'bg-[#0a2463] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">EN</button>
                    <button type="button" data-action="voice-lang-select" data-lang="ur-PK" class="h-8 px-2 rounded-lg text-[10px] font-bold cursor-pointer ${state.voiceLogLang === 'ur-PK' ? 'bg-[#0a2463] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">UR</button>
                    <button type="button" data-action="toggle-course-voice" title="${state.voiceLogRecording ? 'Stop Voice Recording' : 'Speak Today\'s Lesson'}" class="h-9 px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm ${
                      state.voiceLogRecording
                        ? 'bg-red-600 hover:bg-red-700 text-white animate-pulse'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }">
                      <span>${state.voiceLogRecording ? '⏹ Stop' : '🎙️ Speak'}</span>
                    </button>
                  </div>
                </div>

                <div class="p-3 rounded-xl bg-blue-50/60 dark:bg-slate-800/70 border border-blue-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs">
                  <div class="min-w-0">
                    <span class="text-[10px] uppercase font-bold tracking-wider text-[#0a2463] dark:text-amber-300 block">Default Course &amp; Subject</span>
                    <p class="font-bold text-slate-900 dark:text-white truncate">${esc(selectedSubjectObj?.className || '')} — ${esc(selectedSubjectObj?.subjectName || '')}</p>
                  </div>
                  ${
                    mySubjects.length > 1
                      ? `<select name="subjectClassId" data-action="course-select-subject" class="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[11px] font-semibold max-w-[160px]">
                          ${mySubjects
                            .map((sc) => `<option value="${esc(sc.id)}" ${sc.id === selectedSubjectId ? 'selected' : ''}>${esc(sc.className)} · ${esc(sc.subjectName)}</option>`)
                            .join('')}
                        </select>`
                      : `<input type="hidden" name="subjectClassId" value="${esc(selectedSubjectId)}" />
                         <span class="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">Auto-Set</span>`
                  }
                </div>

                <div class="grid grid-cols-2 gap-2.5">
                  <div>
                    <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Chapter / Unit</label>
                    <input name="chapterOrTopic" placeholder="Chapter 1" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Upload Date (Changeable)</label>
                    <input name="uploadDateKey" type="date" value="${esc(todayKey)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono" />
                  </div>
                </div>

                <div class="p-3.5 rounded-2xl bg-emerald-50/75 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-700 space-y-2.5 text-xs">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="font-bold text-emerald-900 dark:text-emerald-200">Lesson Description &amp; Bullet Points</span>
                    <button type="button" data-action="convert-voice-bullets" ${state.busyAction === 'voice-bullets' ? 'disabled' : ''} class="h-7 px-2.5 rounded-lg bg-[#0a2463] hover:bg-[#13368a] text-white text-[11px] font-bold cursor-pointer">
                      ${busyBtnContent(state, 'voice-bullets', '✨ Format Bullets')}
                    </button>
                  </div>

                  <div>
                    <label class="block mb-2 text-[11px] text-emerald-900 dark:text-emerald-200"><strong>Smart Translation:</strong> ${state.voiceLogLang === 'ur-PK' ? 'Urdu output mode.' : 'English output mode — speak or type Urdu / Roman Urdu and it automatically translates into proper professional English!'}</label>
                    <label class="text-[11px] font-semibold">I speak <select data-mic-language class="rounded-lg border border-emerald-300 bg-white dark:bg-slate-900 px-2 py-0.5"><option value="ur-PK">Urdu</option><option value="en-US">English</option></select></label>
                    <textarea name="voiceTranscript" data-voice-transcript rows="6" dir="auto" placeholder="Speak Urdu or English — or type here. Say “next” or pause 1 second for a new bullet." class="w-full rounded-xl border border-emerald-300 p-3 mt-2">${esc(state.voiceLogTranscript)}</textarea>
                  </div>
                </div>

                <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-dashed border-slate-300 dark:border-slate-600 space-y-2 text-xs">
            <label>Attach photo, MP3, PDF, DOCX or text · Smart compression to 2 MB</label>
            <input id="teacher-course-photo-input" type="file" accept="image/*,.pdf,.txt,.docx,.mp3" class="block w-full text-xs cursor-pointer"/>
                  <div id="teacher-photo-preview-wrap" class="hidden flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px]">
                    <span id="teacher-photo-preview-name" class="font-semibold text-emerald-800 dark:text-emerald-300 truncate"></span>
                    <button type="button" id="teacher-photo-clear-btn" class="text-red-600 font-bold cursor-pointer shrink-0">Remove</button>
                  </div>
                </div>

                <button type="submit" ${state.busyAction === 'upload-course' ? 'disabled' : ''} class="w-full h-10 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold cursor-pointer">
                  ${busyBtnContent(state, 'upload-course', 'Upload Date-Wise Course Entry')}
                </button>
              </form>

              <div class="lg:col-span-7 space-y-4">
                <div class="card-surface p-5 space-y-3">
                  <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">My Assigned &amp; Substituted Subjects</h3>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    ${mySubjects
                      .map((sc) => {
                        const count = (state.courseMaterials || []).filter((m) => m.subjectClassId === sc.id).length;
                        const activePick = selectedSubjectId === sc.id;
                        return `
                      <button type="button" data-pick-teacher-subject="${esc(sc.id)}" class="p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        activePick
                          ? 'bg-blue-50/70 dark:bg-blue-950/30 border-[#0a2463] dark:border-amber-400'
                          : sc.isSubstitution
                          ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-300 dark:border-amber-700'
                          : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                      }">
                        <div class="flex items-center justify-between gap-2">
                          <span class="px-2 py-0.5 rounded bg-[#0a2463] text-white text-[10px] font-bold">${esc(sc.className)}</span>
                          <span class="text-[11px] font-mono text-slate-500">${count} uploaded</span>
                        </div>
                        <p class="font-display text-sm font-bold text-slate-900 dark:text-white mt-1.5">${esc(sc.subjectName)}</p>
                        ${
                          sc.isSubstitution && sc.substituteForTeacherName
                            ? `<p class="text-[10px] font-bold text-amber-800 dark:text-amber-300 mt-0.5">Today's Substitution · For ${esc(sc.substituteForTeacherName)} (Until ${esc(sc.substitutionEndDate || '')})</p>`
                            : sc.substituteTeacherName
                            ? `<p class="text-[10px] font-semibold text-amber-700 dark:text-amber-300 mt-0.5">Covered by ${esc(sc.substituteTeacherName)}</p>`
                            : ''
                        }
                        <p class="text-[11px] text-slate-500 mt-0.5">${sc.targetStudentIds?.length ? `${sc.targetStudentIds.length} Assigned Student(s)` : `${sc.enrolledCount ?? 0} Class Students`}</p>
                      </button>`;
                      })
                      .join('')}
                  </div>
                </div>

                <div class="card-surface p-5 space-y-3">
                  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Date-Wise Teaching Diary &amp; Course Posts (${myMaterials.length})</h3>
                    <select data-action="course-class-filter" class="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
                      <option value="All" ${state.courseClassFilter === 'All' ? 'selected' : ''}>All My Subjects</option>
                      ${mySubjects
                        .map(
                          (sc) =>
                            `<option value="${esc(sc.id)}" ${state.courseClassFilter === sc.id ? 'selected' : ''}>${esc(sc.className)} · ${esc(sc.subjectName)}</option>`
                        )
                        .join('')}
                    </select>
                  </div>
                  ${
                    myMaterials.length === 0
                      ? `<p class="text-xs text-slate-500 py-4 text-center">No entries yet. Speak or write today's lesson summary on the left to publish date-wise bullets.</p>`
                      : `<div class="space-y-4">
                          ${groupCourseMaterialsByDate(myMaterials)
                            .map(
                              (grp) => `
                            <div class="space-y-2">
                              <div class="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-[#0a2463] dark:text-amber-300">
                                <span>📅 ${esc(grp.label)}</span>
                                <span class="font-mono text-slate-500 dark:text-slate-400">${grp.items.length} entry</span>
                              </div>
                              <div class="space-y-2">
                                ${grp.items
                                  .map((m) => {
                                    const safeUrl = safeCourseExternalUrl(m.externalUrl);
                                    const badge = getCourseBadgeInfo(m);
                                    return `
                                  <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/55 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                                    <div class="flex flex-wrap items-start justify-between gap-2">
                                      <div class="min-w-0 space-y-1.5 flex-1">
                                        <div class="flex flex-wrap items-center gap-1.5">
                                          <span class="px-2 py-0.5 rounded bg-[#0a2463] text-white text-[10px] font-bold">${esc(m.className)}</span>
                                          <span class="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 text-[10px] font-bold">${esc(m.subjectName)}</span>
                                          <span class="px-2 py-0.5 rounded text-[10px] font-bold ${badge.cls}">
                                            ${esc(badge.label)}
                                          </span>
                                          ${
                                            m.isSubstitution && m.substituteForTeacherName
                                              ? `<span class="px-2 py-0.5 rounded bg-amber-400 text-[#071947] text-[10px] font-extrabold">Substitution · By ${esc(m.teacherName)} (For ${esc(m.substituteForTeacherName)})</span>`
                                              : ''
                                          }
                                        </div>
                                        <h4 class="font-display text-sm font-bold text-slate-900 dark:text-white">${esc(m.chapterOrTopic || m.title)}</h4>
                                        ${m.description ? `<p class="text-[11px] text-slate-600 dark:text-slate-300">${esc(m.description)}</p>` : ''}
                                        ${renderMaterialBulletsHtml(m)}
                                        ${!m.voiceBullets?.length && m.textContent ? `<div class="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">${esc(m.textContent)}</div>` : ''}
                                        <p class="text-[11px] text-slate-500">Teacher: <strong>${esc(m.teacherName)}</strong>${m.isSubstitution && m.substituteForTeacherName ? ` (Sub for ${esc(m.substituteForTeacherName)})` : ''}</p>
                                      </div>
                                      <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
                                        ${
                                          m.hasPdf
                                            ? `<button type="button" data-view-course-pdf="${esc(m.id)}" class="h-8 px-3 rounded-lg bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                                                ${icon('eye', 'w-3.5 h-3.5 text-amber-300')}
                                                <span>View Photo</span>
                                              </button>
                                              <button type="button" data-download-course-pdf="${esc(m.id)}" class="h-8 px-2.5 rounded-lg border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                                                ${icon('download', 'w-3.5 h-3.5')}
                                                <span>Save</span>
                                              </button>`
                                            : ''
                                        }
                                        ${
                                          safeUrl
                                            ? `<a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" class="h-8 px-3 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5">
                                                ${icon('link', 'w-3.5 h-3.5')}
                                                <span>Open Link</span>
                                              </a>`
                                            : ''
                                        }
                                        <button type="button" data-delete-course="${esc(m.id)}" title="Delete Material" class="h-8 w-8 rounded-lg border border-red-200 dark:border-red-800 text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer">
                                          ${icon('trash', 'w-3.5 h-3.5')}
                                        </button>
                                      </div>
                                    </div>
                                  </div>`;
                                  })
                                  .join('')}
                              </div>
                            </div>`
                            )
                            .join('')}
                        </div>`
                  }
                </div>
              </div>
            </div>`
      }
    `;
  }

  if (state.teacherTab === 'leaves') {
    const myLeaves = state.leaveRequests.filter(
      (l) =>
        l.applicantRole === 'teacher' &&
        l.studentId.toLowerCase() === state.currentUser.id.toLowerCase()
    );
    const studentLeavesToReview = state.leaveRequests.filter((l) => l.applicantRole !== 'teacher');
    const quota = state.teacherLeaveQuota;
    const used = quota?.usedDays ?? 0;
    const limit = quota?.limit ?? state.teacherAnnualLeaveLimit ?? DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT;
    const remaining = Math.max(0, limit - used);
    const limitReached = remaining <= 0;
    const todayKey = getTodayDateKey();
    const tomorrowKey = addDaysToDateKey(todayKey, 1);
    const colleagues = state.directory.filter(
      (u) =>
        u.role === 'teacher' &&
        u.isActive !== false &&
        u.id.toLowerCase() !== state.currentUser.id.toLowerCase()
    );

    return `
      <div class="card-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-base font-bold text-slate-900 dark:text-white">My Teacher Annual Leave Quota (${quota?.year || new Date().getFullYear()})</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Apply for leave (same workflow as students) and optionally hand over your class to a substitute teacher.</p>
        </div>
        <div class="text-left sm:text-right shrink-0">
          <span class="font-display text-xl font-bold tabular-nums ${limitReached ? 'text-red-600' : 'text-[#0a2463] dark:text-amber-400'}">${used} / ${limit} Used</span>
          <p class="text-xs font-medium ${limitReached ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-400'}">${remaining} leave day(s) left</p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form id="teacher-leave-form" class="lg:col-span-6 card-surface p-5 space-y-3.5">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <span class="text-[#0a2463] dark:text-amber-400">${icon('leave', 'w-4 h-4')}</span>
              <h3 class="font-display text-base font-bold">Apply for Teacher Leave</h3>
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" data-teacher-leave-preset="${esc(todayKey)}" class="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0a2463] text-[11px] font-semibold cursor-pointer">Today</button>
              <button type="button" data-teacher-leave-preset="${esc(tomorrowKey)}" class="h-8 px-2.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-[11px] font-semibold cursor-pointer">Next Day</button>
            </div>
          </div>
          ${
            limitReached
              ? `<div class="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-200">You have reached your yearly teacher leave limit (${limit} days). Contact Admin.</div>`
              : ''
          }
          <select name="type" ${limitReached ? 'disabled' : ''} class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">
            <option value="Sick">Sick Leave</option>
            <option value="Family">Family Emergency</option>
            <option value="Other">Other</option>
          </select>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-[10px] font-semibold text-slate-500 mb-1">From Date *</label>
              <input name="fromDate" type="date" min="${esc(todayKey)}" value="${esc(todayKey)}" ${limitReached ? 'disabled' : ''} required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
            </div>
            <div>
              <label class="block text-[10px] font-semibold text-slate-500 mb-1">To Date *</label>
              <input name="toDate" type="date" min="${esc(todayKey)}" value="${esc(todayKey)}" ${limitReached ? 'disabled' : ''} required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
            </div>
          </div>
          <div>
            <label class="block text-[10px] font-semibold text-slate-500 mb-1">Assign Substitute Teacher for These Days (Optional)</label>
            <select name="coverTeacherId" ${limitReached ? 'disabled' : ''} class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">
              <option value="">No Substitute (Assign Later)</option>
              ${colleagues
                .map((c) => `<option value="${esc(c.id)}">${esc(c.name)} (${esc(c.id)})</option>`)
                .join('')}
            </select>
          </div>
          <textarea name="reason" rows="2" ${limitReached ? 'disabled' : ''} required placeholder="Write reason for leave..." class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs"></textarea>
          <button type="submit" ${limitReached ? 'disabled' : ''} class="w-full h-11 rounded-xl bg-[#0a2463] hover:bg-[#13368a] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer">
            ${busyBtnContent(state, 'teacher-leave', 'Submit Teacher Leave to Admin')}
          </button>
        </form>

        <div class="lg:col-span-6 card-surface p-5 space-y-3">
          <h3 class="font-display text-base font-bold">My Leave History (${myLeaves.length})</h3>
          <div class="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
            ${
              myLeaves.length === 0
                ? `<p class="text-xs text-slate-500 py-4">No teacher leave requests sent yet.</p>`
                : myLeaves
                    .map(
                      (r) => `
                  <div class="py-3 flex items-center justify-between gap-3 text-xs">
                    <div class="min-w-0">
                      <p class="font-semibold text-slate-900 dark:text-white">${esc(r.type)} · ${esc(r.fromDate)}${r.toDate !== r.fromDate ? ` → ${esc(r.toDate)}` : ''} (${r.days}d)</p>
                      <p class="text-slate-500 truncate mt-0.5">${esc(r.reason)}</p>
                      ${r.coverTeacherName ? `<p class="text-[11px] text-amber-700 dark:text-amber-300 font-medium mt-0.5">Substitute Cover: ${esc(r.coverTeacherName)}</p>` : ''}
                    </div>
                    <span class="font-semibold shrink-0 ${
                      r.status === 'Approved'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : r.status === 'Rejected'
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }">${r.status === 'Approved' ? 'Accepted' : r.status === 'Rejected' ? 'Rejected' : 'Waiting Admin'}</span>
                  </div>
                `
                    )
                    .join('')
            }
          </div>
        </div>
      </div>

      <div>
        <h2 class="font-display text-lg font-bold text-slate-900 dark:text-white">Student Leave Requests</h2>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Accepting a student leave marks that student as Leave (L) for the requested day(s)</p>
      </div>
      ${renderLeaveReviewCard(studentLeavesToReview, 'Leave Requests for Your Class', 'No student leave requests yet.')}
    `;
  }

  if (state.teacherTab === 'subjects') {
    const mySlots = (state.timetableSlots || [])
      .filter((s) => !s.isBreak)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    return `
      <div>
        <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">My Teaching Timetable &amp; Subjects (${state.subjectClasses.length})</h2>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Includes your permanent periods plus any active temporary substitutions</p>
      </div>
      ${
        mySlots.length > 0
          ? `<div class="card-surface p-5 space-y-3">
              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">My Assigned Timetable Periods (10:40–11:20 Recess)</h3>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                ${mySlots
                  .map(
                    (sl) => `
                  <div class="p-3 rounded-xl border ${
                    sl.isSubstitution
                      ? 'bg-amber-50/75 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                  } text-xs space-y-1">
                    <div class="flex items-center justify-between gap-2">
                      <span class="px-2 py-0.5 rounded bg-[#0a2463] text-white text-[10px] font-bold">${esc(sl.className)} · P${sl.periodNumber}</span>
                      <span class="font-mono text-[11px] font-semibold text-slate-500">${esc(sl.startTime)}–${esc(sl.endTime)} (${sl.durationMinutes}m)</span>
                    </div>
                    <p class="font-bold text-sm text-slate-900 dark:text-white">${esc(sl.subjectName)}</p>
                    <p class="text-[11px] text-slate-500">${esc(sl.room)}</p>
                    ${
                      sl.isSubstitution && sl.substituteForTeacherName
                        ? `<p class="text-[10px] font-bold text-amber-800 dark:text-amber-300">Substitution · Covering for ${esc(sl.substituteForTeacherName)}</p>`
                        : sl.substituteTeacherName
                        ? `<p class="text-[10px] font-semibold text-amber-700 dark:text-amber-300">Covered by ${esc(sl.substituteTeacherName)}</p>`
                        : ''
                    }
                  </div>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        ${
          state.subjectClasses.length === 0
            ? `<div class="card-surface p-6 text-xs text-slate-500">No subjects assigned to you yet.</div>`
            : state.subjectClasses
                .map(
                  (sc) => `
              <div class="card-surface p-5 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-bold text-[#0a2463] dark:text-amber-300">${esc(sc.className)}</span>
                  <span class="text-xs font-mono text-slate-500">${sc.enrolledCount ?? 0} students</span>
                </div>
                <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">${esc(sc.subjectName)}</h3>
                <p class="text-xs opacity-70">${esc(sc.room)}</p>
                <ol class="pl-5 list-decimal text-sm leading-6 max-h-64 overflow-auto">${sc.schedule.split(/\r?\n|[•]|(?:^|\s)\d+[.)]\s+/).map(s=>s.trim()).filter(Boolean).map(s=>'<li>'+esc(s)+'</li>').join('')}</ol>
                ${state.currentUser.id===sc.teacherId?`<details class="text-xs"><summary class="cursor-pointer font-bold">Edit outline</summary><textarea rows="7" class="w-full p-3 bg-transparent border rounded-xl">${esc(sc.schedule)}</textarea><button class="px-3 py-2 rounded-xl bg-indigo-600 text-white" data-outline="${esc(sc.id)}">Save & notify admin</button></details>`:''}
                ${
                  sc.isSubstitution && sc.substituteForTeacherName
                    ? `<span class="inline-block px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-[10px] font-bold">Today's Substitution · For ${esc(sc.substituteForTeacherName)} (Until ${esc(sc.substitutionEndDate || '')})</span>`
                    : sc.substituteTeacherName
                    ? `<span class="inline-block px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-[10px] font-bold">Covered by ${esc(sc.substituteTeacherName)}</span>`
                    : ''
                }
              </div>
            `
                )
                .join('')
        }
      </div>
    `;
  }

  if (state.teacherTab === 'alerts') {
    const anns = state.announcements || [];
    const teacherTabMode = state.notifFilterTab === 'student' ? 'student' : 'admin';
    const adminAlerts = state.notifications.filter((n) => classifyTeacherAlertSource(n as any) === 'admin');
    const studentAlerts = state.notifications.filter((n) => classifyTeacherAlertSource(n as any) === 'student');
    const shownAlerts = teacherTabMode === 'student' ? studentAlerts : adminAlerts;
    return `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-display text-xl font-bold">Alerts &amp; Announcements</h2>
        <div class="flex flex-wrap items-center gap-2">
          <div class="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button type="button" data-notif-tab="admin" class="h-8 px-3 rounded-lg text-xs font-bold cursor-pointer ${teacherTabMode === 'admin' ? 'bg-[#081A42] text-[#FFBA05]' : 'text-slate-600 dark:text-slate-300'}">Admin Alerts (${adminAlerts.length})</button>
            <button type="button" data-notif-tab="student" class="h-8 px-3 rounded-lg text-xs font-bold cursor-pointer ${teacherTabMode === 'student' ? 'bg-[#081A42] text-[#FFBA05]' : 'text-slate-600 dark:text-slate-300'}">Student Alerts (${studentAlerts.length})</button>
          </div>
          <button data-action="mark-all-read" class="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Mark All Read</button>
        </div>
      </div>
      ${
        teacherTabMode === 'admin' && anns.length > 0
          ? `<div class="card-surface p-5 space-y-3">
              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">School Announcements (${anns.length})</h3>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                ${anns
                  .slice(0, 8)
                  .map(
                    (a) => `
                  <div class="p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60 space-y-2 text-xs">
                    <div class="flex items-center justify-between gap-2">
                      <span class="px-2 py-0.5 rounded bg-[#0a2463] text-amber-300 text-[10px] font-bold">Notice</span>
                      <span class="font-mono text-[10px] text-slate-500">${esc(a.createdAt)}</span>
                    </div>
                    <h4 class="font-display text-sm font-bold text-slate-900 dark:text-white">${esc(a.title)}</h4>
                    <p class="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">${esc(a.message)}</p>
                    ${
                      a.imageUrl
                        ? `<img src="${esc(a.imageUrl)}" alt="Notice" class="w-full max-h-48 object-contain rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />`
                        : ''
                    }
                  </div>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }
      <div class="card-surface divide-y divide-slate-100 dark:divide-slate-800">
        ${
          shownAlerts.length === 0
            ? `<div class="p-8 text-center text-xs text-slate-500">No ${teacherTabMode === 'student' ? 'student' : 'admin'} alerts yet.</div>`
            : shownAlerts
                .map((n) => {
                  const targetTab = resolveNotificationTargetTab(n, 'teacher');
                  return `
              <div data-open-notif-id="${esc(n.id)}" data-open-notif-tab="${esc(targetTab)}" data-open-notif-title="${esc(n.title)}" class="p-4 flex items-start justify-between gap-3 cursor-pointer hover:bg-[#081A42]/5 dark:hover:bg-slate-800/70 transition-colors ${n.read ? 'opacity-65' : ''}">
                <div class="flex items-start gap-3 min-w-0 flex-1">
                  <div class="w-9 h-9 rounded-lg ${teacherTabMode === 'student' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' : 'bg-[#081A42]/10 text-[#081A42] dark:bg-slate-800 dark:text-[#FFBA05]'} flex items-center justify-center shrink-0">
                    ${icon('bell', 'w-4 h-4')}
                  </div>
                  <div class="min-w-0 flex-1">
                    <p class="text-sm font-semibold text-slate-900 dark:text-white">${esc(n.title)}</p>
                    <p class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">${esc(n.message)}</p>
                    <div class="flex items-center gap-2 flex-wrap mt-1">
                      <p class="text-[11px] font-mono text-slate-400">${esc(n.createdAt)}</p>
                      <span class="text-[10px] font-bold text-[#081A42] dark:text-[#FFBA05]">Open &rarr;</span>
                    </div>
                  </div>
                </div>
                ${
                  !n.read
                    ? `<button type="button" data-mark-notif-read="${esc(n.id)}" class="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold shrink-0 cursor-pointer">Mark Read</button>`
                    : `<span class="text-xs text-emerald-600 font-semibold shrink-0">Read</span>`
                }
              </div>
            `;
                })
                .join('')
        }
      </div>
    `;
  }

  if (state.teacherTab === 'exams') {
    return renderTeacherExamsView(state);
  }

  if (state.teacherTab === 'hxai') {
    if (!state.hxaiAccess?.enabled) {
      return renderLockedModulesGrid(state.currentUser.role, state);
    }
    return renderHxAIAssistantScreen(state);
  }

  if (state.teacherTab === 'modules') {
    return renderLockedModulesGrid(state.currentUser.role, state);
  }

  if (state.teacherTab === 'profile') {
    return renderPasswordProfile(state);
  }

  // TEACHER HOME ('today'):
  // 1. Time-aware current / next period module pinned right at top
  // 2. Teacher Self-Attendance (Present/Late -> Admin; sending Present/Late auto-ends active substitution)
  // 3. Roll call classes (permanent + substituted)
  // 4. Class Substitution & Handover manager
  const myIdLower = state.currentUser.id.toLowerCase();
  const myClasses = state.classes;
  const pendingLeaves = state.leaveRequests.filter(
    (l) => l.applicantRole !== 'teacher' && l.status === 'Pending'
  ).length;
  const todayKey = getTodayDateKey();
  const mySelfAtt = (state.teacherAttendance || []).find(
    (r) => r.teacherId.toLowerCase() === myIdLower
  );
  const activeSubs = (state.teacherSubstitutions || []).filter((s) => s.status === 'active');
  const myOutgoingSubs = activeSubs.filter((s) => s.permanentTeacherId.toLowerCase() === myIdLower);
  const myIncomingSubs = activeSubs.filter((s) => s.substituteTeacherId.toLowerCase() === myIdLower);
  const colleagueTeachers = state.directory.filter(
    (u) => u.role === 'teacher' && u.isActive !== false && u.id.toLowerCase() !== myIdLower
  );

  return `
    ${pendingLeaves?renderLeaveReviewCard(state.leaveRequests.filter(l=>l.applicantRole!=='teacher'&&l.status==='Pending'),'Student leave requests'):''}
    ${(() => {
      const selfPastLocked = state.selectedDate < getTodayDateKey();
      const selfLeaveLocked = Boolean(
        mySelfAtt?.acceptedLeaveLocked || (mySelfAtt?.status === 'Leave' && mySelfAtt?.markedBy === 'leave')
      );
      const selfDisabled = selfPastLocked || selfLeaveLocked || state.busyAction === 'teacher-self-att';
      return `<div class="card-surface p-5 space-y-3">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">My Teacher Attendance (Send to Admin)</h3>
            <span class="px-2.5 py-0.5 rounded-md text-[11px] font-bold ${
              mySelfAtt?.status === 'Present'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                : mySelfAtt?.status === 'Late'
                ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                : mySelfAtt?.status === 'Leave'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }">
              ${mySelfAtt ? `${esc(mySelfAtt.status)}${mySelfAtt.checkInTime ? ` · ${esc(mySelfAtt.checkInTime)}` : ''}` : 'Not Sent Today'}
            </span>
            ${selfLeaveLocked ? `<span class="px-2 py-0.5 rounded bg-amber-200 dark:bg-amber-900 text-amber-950 dark:text-amber-200 text-[10px] font-extrabold">Accepted Leave · Locked</span>` : selfPastLocked ? `<span class="px-2 py-0.5 rounded bg-red-100 dark:bg-red-950 text-red-800 dark:text-red-300 text-[10px] font-bold">Previous Day Locked</span>` : ''}
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Send your daily attendance to Admin using your real-time device clock. If you had assigned a substitute, sending Present/Late automatically ends the substitution.
          </p>
        </div>
        <div class="flex items-center gap-2 flex-wrap shrink-0">
          <input id="teacher-self-att-note" ${selfDisabled ? 'disabled' : ''} placeholder="Optional note..." class="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-50 text-xs w-40 sm:w-44" />
          <button type="button" data-teacher-self-att="Present" ${selfDisabled ? 'disabled' : ''} class="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer">
            ${busyBtnContent(state, 'teacher-self-att', 'Mark Present &amp; Send')}
          </button>
          <button type="button" data-teacher-self-att="Late" ${selfDisabled ? 'disabled' : ''} class="h-9 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer">
            Mark Late &amp; Alert
          </button>
        </div>
      </div>
    </div>`;
    })()}

    ${renderDatePickerBar(state)}
    <div class="flex items-center justify-between gap-3 flex-wrap">
      <div>
        <h2 class="font-display text-xl font-bold">${esc(state.currentUser.schoolName || state.currentUser.campusName)} · Daily Roll Call (${myClasses.length})</h2>
        <p class="text-xs text-slate-500 mt-0.5">Includes your assigned attendance class plus any active substituted classes you are covering today</p>
      </div>
      ${
        pendingLeaves > 0
          ? `<button type="button" data-nav-tab="leaves" class="h-9 px-3.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-xs font-semibold cursor-pointer">${pendingLeaves} Student Leave(s) Waiting</button>`
          : ''
      }
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      ${
        myClasses.length === 0
          ? `<div class="card-surface p-6 text-xs text-slate-500">You are not assigned as Class Teacher for any class yet. Check "Subjects I Teach" or contact Admin.</div>`
          : myClasses
              .map(
                (c) => `
            <div class="card-surface p-5 space-y-4 ${c.isSubstitutionClass ? 'border-amber-300 dark:border-amber-700 bg-amber-50/30 dark:bg-amber-950/15' : ''}">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0 space-y-1">
                  ${
                    c.isSubstitutionClass && c.substituteForTeacherName
                      ? `<span class="inline-block px-2 py-0.5 rounded bg-amber-400 text-[#071947] text-[10px] font-extrabold">Today's Substitution (${c.substitutionDays || 1}d · Until ${esc(c.substitutionEndDate || '')}) · Covering for ${esc(c.substituteForTeacherName)}</span>`
                      : c.substitutedToTeacherName
                      ? `<span class="inline-block px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-950/60 text-sky-900 dark:text-sky-200 text-[10px] font-bold">Substituted to ${esc(c.substitutedToTeacherName)} · Permanent Rights Active</span>`
                      : ''
                  }
                  <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">${esc(c.gradeLabel)} · Daily Attendance</h3>
                  <p class="text-xs text-slate-500">${esc(c.room)} · ${esc(c.timeRange)} · ${c.totalStudents} students</p>
                </div>
                <span class="inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                  c.status === 'marked' ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                }">
                  ${icon(c.status === 'marked' ? 'check-circle' : 'schedule', 'w-3.5 h-3.5')}
                  <span>${c.status === 'marked' ? 'Done' : 'Pending'}</span>
                </span>
              </div>
              <button data-open-class="${esc(c.id)}" class="w-full h-11 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
                <span>${c.status === 'marked' ? 'Update Today\'s Attendance' : 'Mark Daily Attendance'}</span>
                ${icon('chevron-right', 'w-4 h-4 text-amber-400')}
              </button>
            </div>
          `
              )
              .join('')
      }
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <form id="teacher-substitution-form" class="lg:col-span-6 card-surface p-5 space-y-3">
        <div>
          <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Assign Class to Substitute Teacher</h3>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Hand over your class &amp; courses to another teacher for 1 or more days. You retain visibility and can upload courses or end it anytime by sending your attendance.</p>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Select Substitute Teacher *</label>
          <select name="substituteTeacherId" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">
            ${
              colleagueTeachers.length === 0
                ? `<option value="">No other active teachers found</option>`
                : colleagueTeachers
                    .map((t) => `<option value="${esc(t.id)}">${esc(t.name)} (${esc(t.id)})</option>`)
                    .join('')
            }
          </select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Start Date *</label>
            <input name="startDate" type="date" min="${esc(todayKey)}" value="${esc(todayKey)}" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">How Many Days? *</label>
            <input name="durationDays" type="number" min="1" max="30" value="1" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold" />
          </div>
        </div>
        <input name="reason" placeholder="Reason / instructions for substitute (e.g. Personal leave today)" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
        <button type="submit" ${colleagueTeachers.length === 0 || state.busyAction === 'create-sub' ? 'disabled' : ''} class="w-full h-10 rounded-xl bg-[#0a2463] hover:bg-[#13368a] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer">
          ${busyBtnContent(state, 'create-sub', 'Assign Substitute Teacher')}
        </button>
      </form>

      <div class="lg:col-span-6 card-surface p-5 space-y-3">
        <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Active Substitutions (${activeSubs.length})</h3>
        ${
          activeSubs.length === 0
            ? `<p class="text-xs text-slate-500 py-3">No active substitutions involving your classes right now.</p>`
            : `<div class="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                ${myOutgoingSubs
                  .map(
                    (s) => `
                  <div class="p-3.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/25 border border-sky-200 dark:border-sky-800 space-y-2 text-xs">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <span class="px-2 py-0.5 rounded bg-sky-700 text-white text-[10px] font-bold">Your Class Handed Over · ${s.durationDays}d</span>
                        <p class="font-bold text-slate-900 dark:text-white mt-1">${esc(s.gradeLabel || 'Class')} → Sub: ${esc(s.substituteTeacherName)}</p>
                        <p class="text-[11px] font-mono text-slate-500">${esc(s.startDate)} → ${esc(s.endDate)}</p>
                      </div>
                      <button type="button" data-end-substitution="${esc(s.id)}" class="h-8 px-3 rounded-lg bg-[#0a2463] hover:bg-[#13368a] text-white text-[11px] font-semibold shrink-0 cursor-pointer">Resume Class</button>
                    </div>
                  </div>`
                  )
                  .join('')}
                ${myIncomingSubs
                  .map(
                    (s) => `
                  <div class="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 space-y-1 text-xs">
                    <span class="px-2 py-0.5 rounded bg-amber-400 text-[#071947] text-[10px] font-extrabold">Covering Today (${s.durationDays}d)</span>
                    <p class="font-bold text-slate-900 dark:text-white mt-1">${esc(s.gradeLabel || 'Class')} · Permanent Teacher: ${esc(s.permanentTeacherName)}</p>
                    <p class="text-[11px] text-slate-600 dark:text-slate-300">Active ${esc(s.startDate)} → ${esc(s.endDate)} · Full roll call &amp; course upload access granted</p>
                  </div>`
                  )
                  .join('')}
              </div>`
        }
      </div>
    </div>
  `;
}

function renderStudentContent(state: PortalState): string {
  const ys = state.studentYearSummary;
  const quota = state.studentLeaveQuota;
  const present = ys ? ys.presentDays : state.studentRecentDays.filter((d) => d.status === 'Present').length;
  const absent = ys ? ys.absentDays : state.studentRecentDays.filter((d) => d.status === 'Absent').length;
  const leave = ys ? ys.leaveDays : state.studentRecentDays.filter((d) => d.status === 'Leave' || d.status === 'Late').length;



  if (state.studentTab === 'leave') {
    const mine = state.leaveRequests.filter((r) => r.studentId.toLowerCase() === state.currentUser.id.toLowerCase());
    const used = quota?.usedDays ?? 0;
    const limit = quota?.limit ?? state.annualLeaveLimit ?? DEFAULT_ANNUAL_LEAVE_LIMIT;
    const remaining = Math.max(0, limit - used);
    const limitReached = remaining <= 0;
    const todayKey = getTodayDateKey();
    const tomorrowKey = addDaysToDateKey(todayKey, 1);

    return `
      <div class="card-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-base font-bold text-slate-900 dark:text-white">Annual Leave Limit (${quota?.year || new Date().getFullYear()})</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Apply for Present Day (Today) or Next Day (Tomorrow). Approved leaves mark you as Leave (L), up to ${limit} days/year.</p>
        </div>
        <div class="text-left sm:text-right shrink-0">
          <span class="font-display text-xl font-bold tabular-nums ${limitReached ? 'text-red-600' : 'text-[#0a2463] dark:text-amber-400'}">${used} / ${limit} Used</span>
          <p class="text-xs font-medium ${limitReached ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-400'}">${remaining} leave day(s) left</p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form id="student-leave-form" class="lg:col-span-6 card-surface p-5 space-y-3.5">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <span class="text-[#0a2463] dark:text-amber-400">${icon('leave', 'w-4 h-4')}</span>
              <h2 class="font-display text-lg font-bold">Apply for Leave</h2>
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" data-leave-preset="${esc(todayKey)}" class="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0a2463] text-[11px] font-semibold cursor-pointer">Today</button>
              <button type="button" data-leave-preset="${esc(tomorrowKey)}" class="h-8 px-2.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-[11px] font-semibold cursor-pointer">Next Day (Tomorrow)</button>
            </div>
          </div>
          ${
            limitReached
              ? `<div class="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-200">You have reached your yearly limit of ${limit} leaves. Contact Admin if there is an emergency.</div>`
              : ''
          }
          <select name="type" ${limitReached ? 'disabled' : ''} class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">
            <option value="Sick">Sick Leave</option>
            <option value="Family">Family Emergency</option>
            <option value="Other">Other</option>
          </select>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-[10px] font-semibold text-slate-500 mb-1">From Date (Today or Future)</label>
              <input name="fromDate" type="date" min="${esc(todayKey)}" value="${esc(todayKey)}" ${limitReached ? 'disabled' : ''} required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
            </div>
            <div>
              <label class="block text-[10px] font-semibold text-slate-500 mb-1">To Date</label>
              <input name="toDate" type="date" min="${esc(todayKey)}" value="${esc(todayKey)}" ${limitReached ? 'disabled' : ''} required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
            </div>
          </div>
          <textarea name="reason" rows="3" ${limitReached ? 'disabled' : ''} required placeholder="Write reason for leave..." class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs"></textarea>
          <button type="submit" ${limitReached ? 'disabled' : ''} class="w-full h-11 rounded-xl bg-[#0a2463] hover:bg-[#13368a] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer">
            ${busyBtnContent(state, 'submit-leave', 'Send Leave Request')}
          </button>
        </form>

        <div class="lg:col-span-6 card-surface p-5 space-y-3">
          <h3 class="font-display text-base font-bold">My Leave History (${mine.length})</h3>
          <div class="divide-y divide-slate-100 dark:divide-slate-800">
            ${
              mine.length === 0
                ? `<p class="text-xs text-slate-500 py-4">No leave requests sent yet.</p>`
                : mine
                    .map(
                      (r) => `
                  <div class="py-3 flex items-center justify-between gap-3 text-xs">
                    <div class="min-w-0">
                      <p class="font-semibold text-slate-900 dark:text-white">${esc(r.type)} · ${esc(r.fromDate)}${r.toDate !== r.fromDate ? ` → ${esc(r.toDate)}` : ''} (${r.days}d)</p>
                      <p class="text-slate-500 truncate mt-0.5">${esc(r.reason)}</p>
                      ${r.status === 'Approved' ? `<p class="text-[11px] text-amber-700 dark:text-amber-400 font-medium mt-0.5">Marked as Leave (L) automatically</p>` : ''}
                    </div>
                    <span class="font-semibold shrink-0 ${
                      r.status === 'Approved'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : r.status === 'Rejected'
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }">${r.status === 'Approved' ? 'Accepted (L)' : r.status === 'Rejected' ? 'Rejected' : 'Waiting'}</span>
                  </div>
                `
                    )
                    .join('')
            }
          </div>
        </div>
      </div>
    `;
  }

  if (state.studentTab === 'courses') {
    const myClass = state.currentUser.className || 'My Class';
    const mySubjects = state.subjectClasses || [];
    const myMaterials = (state.courseMaterials || []).filter(
      (m) => state.courseClassFilter === 'All' || m.subjectClassId === state.courseClassFilter || m.subjectName === state.courseClassFilter
    );

    return `
      <div class="course-mast card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <small>${esc(myClass)} · ${mySubjects.length} subjects</small>
          <h2 class="font-display text-xl sm:text-2xl font-bold mt-1">My class courses</h2>
          <p class="text-xs mt-1">Lessons, notes and assignments by date</p>
        </div>
        <div class="flex items-center gap-3 shrink-0">
          <div class="text-left sm:text-right">
            <span class="text-xs text-slate-300 block">Available Lessons</span>
            <span class="font-display text-2xl font-extrabold text-amber-300 tabular-nums">${(state.courseMaterials || []).length}</span>
          </div>
          <button type="button" data-nav-tab="classes" class="h-9 px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
            ${icon('schedule', 'w-3.5 h-3.5')}
            <span>View Timetable</span>
          </button>
        </div>
      </div>

      ${
        mySubjects.length > 0
          ? `<div class="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button type="button" data-course-subject-chip="All" class="h-9 px-3.5 rounded-xl text-xs font-semibold shrink-0 cursor-pointer ${
                state.courseClassFilter === 'All'
                  ? 'bg-[#0a2463] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }">All Subjects (${(state.courseMaterials || []).length})</button>
              ${mySubjects
                .map((sc) => {
                  const cnt = (state.courseMaterials || []).filter((m) => m.subjectClassId === sc.id).length;
                  return `
                <button type="button" data-course-subject-chip="${esc(sc.id)}" class="h-9 px-3.5 rounded-xl text-xs font-semibold shrink-0 cursor-pointer ${
                  state.courseClassFilter === sc.id
                    ? 'bg-[#0a2463] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }">${esc(sc.subjectName)} (${cnt})</button>`;
                })
                .join('')}
            </div>`
          : ''
      }

      ${
        myMaterials.length === 0
          ? `<div class="card-surface p-8 text-center space-y-2">
              <div class="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-[#0a2463] dark:text-amber-300 flex items-center justify-center mx-auto">
                ${icon('subjects', 'w-5 h-5')}
              </div>
              <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">No Course Material Yet for ${esc(myClass)}</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">When your teachers post Daily Voice Teaching Diaries, notes, or study links for ${esc(myClass)}, they will appear right here date-wise.</p>
            </div>`
          : `<div class="space-y-5">
              ${groupCourseMaterialsByDate(myMaterials)
                .map(
                  (grp) => `
                <div class="space-y-3">
                  <div class="flex items-center justify-between px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-bold text-[#0a2463] dark:text-amber-300">
                    <span>📅 ${esc(grp.label)}</span>
                    <span class="font-mono text-slate-500 dark:text-slate-400">${grp.items.length} item(s)</span>
                  </div>
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    ${grp.items
                      .map((m) => {
                        const safeUrl = safeCourseExternalUrl(m.externalUrl);
                        const badge = getCourseBadgeInfo(m);

                        if (m.isAssignment) {
                          const dl = formatDeadlineDisplay(m.assignmentDeadline);
                          const mySub = (m.submissions || []).find(
                            (s) => s.studentId.toLowerCase() === state.currentUser.id.toLowerCase()
                          );
                          const isLateNow = dl.isPast;
                          const lateAllowed = m.allowLateSubmissions !== false;
                          const cannotSubmit = isLateNow && !lateAllowed;

                          return `
                        <div class="card-surface p-5 flex flex-col justify-between gap-4 border-2 border-amber-400/50 dark:border-amber-600/50 bg-gradient-to-b from-white to-amber-50/20 dark:from-slate-900 dark:to-amber-950/10">
                          <div class="space-y-2 text-xs">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                              <div class="flex flex-wrap items-center gap-1.5">
                                <span class="px-2 py-0.5 rounded bg-[#0a2463] text-white text-[10px] font-bold">${esc(m.subjectName)}</span>
                                <span class="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-400 text-[#071947]">ASSIGNMENT</span>
                                <span class="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 text-[10px] font-bold">Total: ${m.maxMarks || 10} Marks</span>
                              </div>
                              <span class="font-mono text-[11px] font-bold ${dl.isPast ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-300'}">${esc(dl.label)}</span>
                            </div>

                            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">${esc(m.chapterOrTopic || m.title)}</h3>
                            <button data-assignment-print="${esc(m.id)}" class="text-xs font-bold cursor-pointer">Preview & download assignment</button>
                            ${m.description ? `<p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${esc(m.description)}</p>` : ''}
                            <p class="text-[11px] text-slate-500">Teacher: <strong>${esc(m.teacherName)}</strong> · Policy: ${lateAllowed ? `Late accepted (-${m.latePenaltyPercent ?? 20}%/day)` : 'Strict deadline (No late turn-in)'}</p>

                            ${
                              mySub?.status === 'Graded'
                                ? `<div class="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 space-y-1.5">
                                    <div class="flex items-center justify-between">
                                      <span class="font-bold text-xs text-emerald-900 dark:text-emerald-200">Graded by Teacher</span>
                                      <span class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-display text-xs font-bold">${mySub.marksObtained} / ${mySub.totalMarks || m.maxMarks || 10} Marks</span>
                                    </div>
                                    ${mySub.teacherFeedback ? `<p class="text-[11px] text-emerald-800 dark:text-emerald-300 font-medium">Feedback: ${esc(mySub.teacherFeedback)}</p>` : ''}
                                    ${mySub.isLate ? `<p class="text-[10px] text-red-600 dark:text-red-400 font-semibold">Late penalty of ${mySub.penaltyApplied}% applied.</p>` : ''}
                                    ${
                                      mySub.annotatedFileUrl
                                        ? `<div class="pt-1 space-y-1">
                                            <span class="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 block">Teacher Checked Photo:</span>
                                            <img src="${esc(mySub.annotatedFileUrl)}" alt="Teacher Checked Homework" class="max-h-44 rounded-lg border border-emerald-300 object-contain bg-white" />
                                          </div>`
                                        : ''
                                    }
                                  </div>`
                                : mySub?.status === 'Submitted'
                                ? `<div class="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex items-center justify-between gap-2">
                                    <div class="text-[11px] text-amber-900 dark:text-amber-200">
                                      <span class="font-bold block">Turned In · Pending Grading</span>
                                      <span class="text-slate-500">${new Date(mySub.submittedAt).toLocaleDateString()}${mySub.fileName ? ` (${esc(mySub.fileName)})` : ''}</span>
                                    </div>
                                    <button type="button" data-open-student-submit="${esc(m.id)}" class="h-8 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#071947] text-xs font-bold cursor-pointer">
                                      Update / Resubmit
                                    </button>
                                  </div>`
                                : cannotSubmit
                                ? `<div class="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-[11px] text-red-700 dark:text-red-300 font-semibold flex items-center gap-2">
                                    ${icon('alert', 'w-4 h-4 text-red-600 shrink-0')}
                                    <span>Deadline passed · Submissions are closed</span>
                                  </div>`
                                : `<button type="button" data-open-student-submit="${esc(m.id)}" class="w-full h-10 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm">
                                    ${icon('roster', 'w-4 h-4 text-amber-300')}
                                    <span>Upload Homework Photo &amp; Submit</span>
                                  </button>`
                            }
                          </div>

                          <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                            ${
                              m.hasPdf
                                ? `<button type="button" data-view-course-pdf="${esc(m.id)}" class="flex-1 h-9 px-3 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                                    ${icon('eye', 'w-3.5 h-3.5 text-amber-300')}
                                    <span>View Question Photo</span>
                                  </button>
                                  ${
                                    m.pdfAccessMode === 'open_and_download'
                                      ? `<button type="button" data-download-course-pdf="${esc(m.id)}" class="h-9 px-3 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                                          ${icon('download', 'w-3.5 h-3.5')}
                                          <span>Save Photo</span>
                                        </button>`
                                      : ''
                                  }`
                                : ''
                            }
                            ${
                              safeUrl
                                ? `<a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" class="flex-1 h-9 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5">
                                    ${icon('link', 'w-3.5 h-3.5')}
                                    <span>Question Resource Link</span>
                                  </a>`
                                : ''
                            }
                          </div>
                        </div>`;
                        }
                        return `
                      <div class="card-surface p-5 flex flex-col justify-between gap-4">
                        <div class="space-y-2.5 text-xs">
                          <div class="flex flex-wrap items-center justify-between gap-2">
                            <div class="flex flex-wrap items-center gap-1.5">
                              <span class="px-2 py-0.5 rounded bg-[#0a2463] text-white text-[10px] font-bold">${esc(m.subjectName)}</span>
                              <span class="px-2 py-0.5 rounded text-[10px] font-bold ${badge.cls}">
                                ${esc(badge.label)}
                              </span>
                            </div>
                            <span class="font-mono text-[11px] text-slate-500">${esc(m.uploadDateKey)}</span>
                          </div>
                          <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">${esc(m.chapterOrTopic || m.title)}</h3>
                          ${
                            m.isSubstitution && m.substituteForTeacherName
                              ? `<span class="inline-block px-2 py-0.5 rounded bg-amber-400 text-[#071947] text-[10px] font-extrabold">Today's Substitution · Uploaded by ${esc(m.teacherName)} (Covering for ${esc(m.substituteForTeacherName)})</span>`
                              : ''
                          }
                          ${m.description ? `<p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${esc(m.description)}</p>` : ''}
                          ${renderMaterialBulletsHtml(m)}
                          ${!m.voiceBullets?.length && m.textContent ? `<div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">${esc(m.textContent)}</div>` : ''}
                          <p class="text-[11px] text-slate-500">Teacher: <strong>${esc(m.teacherName)}</strong>${m.isSubstitution && m.substituteForTeacherName ? ` (Substitute for ${esc(m.substituteForTeacherName)})` : ''}</p>
                        </div>

                        ${
                          m.hasPdf || safeUrl
                            ? `<div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                                ${
                                  m.hasPdf
                                    ? `<button type="button" data-view-course-pdf="${esc(m.id)}" class="flex-1 h-10 px-4 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
                                        ${icon('eye', 'w-4 h-4 text-amber-300')}
                                        <span>View Photo</span>
                                      </button>
                                      ${
                                        m.pdfAccessMode === 'open_and_download'
                                          ? `<button type="button" data-download-course-pdf="${esc(m.id)}" class="h-10 px-3.5 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                                              ${icon('download', 'w-4 h-4')}
                                              <span>Save</span>
                                            </button>`
                                          : ''
                                      }`
                                    : ''
                                }
                                ${
                                  safeUrl
                                    ? `<a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" class="flex-1 h-10 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2">
                                        ${icon('link', 'w-4 h-4')}
                                        <span>Open Course Link</span>
                                      </a>`
                                    : ''
                                }
                              </div>`
                            : ''
                        }
                      </div>`;
                      })
                      .join('')}
                  </div>
                </div>`
                )
                .join('')}
            </div>`
      }
    `;
  }

  if (state.studentTab === 'fees') {
    const myChallans = state.feeChallans || [];
    const activeBanks = (state.bankAccounts || []).filter((b) => b.isActive);
    const totalUnpaid = myChallans.filter((c) => c.status !== 'Paid').reduce((a, c) => a + c.netAmount, 0);
    const totalScholarship = myChallans.reduce((a, c) => a + c.scholarshipAmount, 0);

    return `
      <div>
        <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Fee Challans &amp; Family Invoices</h2>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Pay directly to the bank accounts authorized by your School Principal and submit your TRX reference.</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div class="card-surface p-4"><span class="text-xs text-slate-500">Pending Balance</span><p class="font-display text-2xl font-bold ${totalUnpaid > 0 ? 'text-red-600' : 'text-emerald-600'} mt-1 tabular-nums">Rs. ${totalUnpaid.toLocaleString()}</p></div>
        <div class="card-surface p-4"><span class="text-xs text-slate-500">Total Challans</span><p class="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">${myChallans.length}</p></div>
        <div class="card-surface p-4"><span class="text-xs text-slate-500">Scholarship Saved</span><p class="font-display text-2xl font-bold text-emerald-600 mt-1 tabular-nums">Rs. ${totalScholarship.toLocaleString()}</p></div>
      </div>

      <div class="card-surface p-5 space-y-3">
        <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">School Payment Accounts (${esc(state.currentUser.schoolName || state.currentUser.campusName)})</h3>
        ${
          activeBanks.length === 0
            ? `<p class="text-xs text-slate-500">No online bank accounts listed by Principal yet. Please submit fees at the School Accounts Office.</p>`
            : `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                ${activeBanks
                  .map(
                    (b) => `
                  <div class="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 flex items-center gap-3 text-xs">
                    ${renderBankLogoSvg(b.provider, 'w-10 h-10')}
                    <div class="min-w-0">
                      <p class="font-bold text-slate-900 dark:text-white truncate">${esc(b.bankName)}</p>
                      <p class="text-[11px] text-slate-600 dark:text-slate-300 truncate">${esc(b.accountTitle)}</p>
                      <p class="font-mono text-xs font-bold text-[#0a2463] dark:text-amber-300 truncate">${esc(b.accountNumber)}</p>
                      ${b.iban ? `<p class="font-mono text-[10px] text-slate-400 truncate">IBAN: ${esc(b.iban)}</p>` : ''}
                    </div>
                  </div>`
                  )
                  .join('')}
              </div>`
        }
      </div>

      <div class="space-y-3">
        ${
          myChallans.length === 0
            ? `<div class="card-surface p-8 text-center text-xs text-slate-500">No fee challans issued for your account yet.</div>`
            : myChallans
                .map((ch) => {
                  const badgeCls =
                    ch.status === 'Paid'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : ch.status === 'PendingVerification'
                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                      : ch.status === 'Overdue'
                      ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300';
                  return `
                  <div class="card-surface p-5 space-y-3">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div class="space-y-1 text-xs">
                        <div class="flex flex-wrap items-center gap-2">
                          <h4 class="font-display text-base font-bold text-slate-900 dark:text-white">${esc(ch.title)} · ${esc(ch.monthLabel)}</h4>
                          <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${badgeCls}">${esc(ch.status)}</span>
                          ${ch.scholarshipPercent > 0 ? `<span class="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">${ch.scholarshipPercent}% Scholarship</span>` : ''}
                        </div>
                        <p class="text-slate-500 font-mono">${esc(ch.challanNo)} · Issue: ${esc(ch.issueDate)} · Due: <strong class="text-red-600 dark:text-red-400">${esc(ch.dueDate)}</strong></p>
                      </div>
                      <div class="flex flex-wrap items-center gap-2 shrink-0">
                        <div class="text-right mr-1">
                          ${ch.scholarshipPercent > 0 ? `<p class="text-xs line-through text-slate-400 font-mono">Rs. ${ch.baseAmount.toLocaleString()}</p>` : ''}
                          <p class="font-display text-xl font-extrabold text-[#0a2463] dark:text-amber-300 tabular-nums">Rs. ${ch.netAmount.toLocaleString()}</p>
                        </div>
                        <button type="button" data-download-invoice-pdf="${esc(ch.id)}" class="h-9 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer" title="Download PDF Challan">
                          ${icon('download', 'w-3.5 h-3.5')}
                          <span>PDF</span>
                        </button>
                        <button type="button" data-download-invoice-png="${esc(ch.id)}" class="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer" title="Download PNG Challan">
                          ${icon('download', 'w-3.5 h-3.5')}
                          <span>PNG</span>
                        </button>
                        <button type="button" data-open-invoice="${esc(ch.id)}" class="h-9 px-3.5 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                          ${icon('receipt', 'w-4 h-4 text-amber-400')}
                          <span>Invoice</span>
                        </button>
                      </div>
                    </div>

                    ${
                      ch.status !== 'Paid' && activeBanks.length > 0
                        ? `<form data-submit-fee-proof="${esc(ch.id)}" class="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                            <select name="bankProvider" class="sm:col-span-4 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                              ${activeBanks.map((b) => `<option value="${esc(b.id)}">${esc(b.bankName)} (${esc(b.accountNumber)})</option>`).join('')}
                            </select>
                            <input name="paymentReference" required value="${esc(ch.paymentReference || '')}" placeholder="Enter Bank TRX / Receipt Reference ID..." class="sm:col-span-5 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono" />
                            <button type="submit" class="sm:col-span-3 h-10 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] font-bold text-xs cursor-pointer">
                              Submit Payment Proof
                            </button>
                          </form>`
                        : ch.paymentReference
                        ? `<p class="text-xs font-mono text-emerald-700 dark:text-emerald-300 pt-2 border-t border-slate-100 dark:border-slate-800">Payment Verified · ${esc(ch.paymentBankName || '')} · TRX #${esc(ch.paymentReference)}</p>`
                        : ''
                    }
                  </div>`;
                })
                .join('')
        }
      </div>
    `;
  }

  if (state.studentTab === 'classes') {
    const mySlots = (state.timetableSlots || [])
      .slice()
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    return `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">My Timetable, Subjects &amp; Teachers</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${esc(state.currentUser.className || 'Class')}${state.currentUser.sectionCode ? ` · Section ${esc(state.currentUser.sectionCode)}` : ''} · Morning schedule (10:40–11:20 Break)</p>
        </div>
        <button type="button" data-nav-tab="courses" class="h-9 px-3.5 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0">
          ${icon('subjects', 'w-3.5 h-3.5 text-amber-300')}
          <span>Open Class Courses (${(state.courseMaterials || []).length})</span>
        </button>
      </div>

      ${
        mySlots.length > 0
          ? `<div class="card-surface p-5 space-y-3">
              <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Daily Class Timetable</h3>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                ${mySlots
                  .map(
                    (slot) => `
                  <div class="p-3.5 rounded-xl border ${
                    slot.isBreak
                      ? 'bg-amber-50/75 dark:bg-amber-950/35 border-amber-300 dark:border-amber-700'
                      : slot.isSubstitution
                      ? 'bg-amber-50/60 dark:bg-amber-950/25 border-amber-300 dark:border-amber-700'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                  } text-xs space-y-1">
                    <div class="flex items-center justify-between gap-2">
                      <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${slot.isBreak ? 'bg-amber-400 text-[#071947]' : 'bg-[#0a2463] text-white'}">${slot.isBreak ? 'BREAK' : `Period ${slot.periodNumber}`}</span>
                      <span class="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300">${esc(slot.startTime)}–${esc(slot.endTime)} (${slot.durationMinutes}m)</span>
                    </div>
                    <p class="font-display font-bold text-sm text-slate-900 dark:text-white">${esc(slot.subjectName)}</p>
                    <p class="text-[11px] text-slate-500">${slot.isBreak ? 'School Recess Time' : `${esc(slot.teacherName || slot.teacherId)} · ${esc(slot.room)}`}</p>
                    ${
                      !slot.isBreak && slot.isSubstitution && slot.substituteTeacherName
                        ? `<p class="text-[10px] font-extrabold text-amber-800 dark:text-amber-300">Today's Substitution · ${esc(slot.substituteTeacherName)} (For ${esc(slot.substituteForTeacherName || '')})</p>`
                        : ''
                    }
                  </div>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        ${
          state.subjectClasses.length === 0
            ? `<div class="card-surface p-6 text-xs text-slate-500">No subjects added for ${esc(state.currentUser.className || 'your class')} yet.</div>`
            : state.subjectClasses
                .map(
                  (sc) => `
              <div class="card-surface p-5 space-y-3">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">${esc(sc.subjectName)}</h3>
                    <p class="text-xs font-mono text-slate-500 mt-0.5">${esc(sc.schedule)} · ${esc(sc.room)}</p>
                  </div>
                  <div class="w-10 h-10 rounded-full bg-[#0a2463] text-amber-300 font-display font-bold text-xs flex items-center justify-center shrink-0">
                    ${esc(sc.teacherInitials)}
                  </div>
                </div>
                <div class="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1 text-xs">
                  <p class="font-semibold text-slate-900 dark:text-white">Teacher: ${esc(sc.teacherName)}</p>
                  ${
                    sc.isSubstitution && sc.substituteTeacherName
                      ? `<p class="text-[11px] font-extrabold text-amber-700 dark:text-amber-300">Today's Substitute Teacher: ${esc(sc.substituteTeacherName)} (Covering for ${esc(sc.substituteForTeacherName || sc.teacherName)})</p>`
                      : ''
                  }
                  ${sc.teacherSubjectDetails ? `<p class="text-[#0a2463] dark:text-amber-300 font-medium">${esc(sc.teacherSubjectDetails)}</p>` : ''}
                  ${sc.teacherBio ? `<p class="text-slate-500 dark:text-slate-400 leading-relaxed">${esc(sc.teacherBio)}</p>` : ''}
                </div>
              </div>
            `
                )
                .join('')
        }
      </div>
    `;
  }

  if (state.studentTab === 'exams') {
    return sharedPapers(state)+renderStudentExamsView(state);
  }

  if (state.studentTab === 'hxai') {
    if (!state.hxaiAccess?.enabled) {
      return renderLockedModulesGrid(state.currentUser.role, state);
    }
    return renderHxAIAssistantScreen(state);
  }

  if (state.studentTab === 'modules') {
    return renderLockedModulesGrid(state.currentUser.role, state);
  }

  if (state.studentTab === 'profile') {
    return renderPasswordProfile(state);
  }

  const usedLeaves = quota?.usedDays ?? ys?.leaveDaysUsed ?? 0;
  const maxLeaves = quota?.limit ?? ys?.annualLeaveLimit ?? state.annualLeaveLimit ?? DEFAULT_ANNUAL_LEAVE_LIMIT;
  const homeSlots = (state.timetableSlots || []).slice().sort((a, b) => a.startTime.localeCompare(b.startTime));
  const homeMaterials = (state.courseMaterials || []).slice().sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  const homeSubjects = state.subjectClasses || [];
  const studentClassLabel = state.currentUser.className || 'My Class';

  return `
    <div class="school-day-foot"><span>${present} present &nbsp; · &nbsp; ${absent} absent &nbsp; · &nbsp; ${leave} on leave</span><button type="button" data-nav-tab="leave">Leave balance &nbsp; ${Math.max(0,maxLeaves-usedLeaves)} / ${maxLeaves}</button></div>
    <div class="card-surface p-5 space-y-3">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div class="flex items-center gap-2">
            <span class="text-[#0a2463] dark:text-amber-400">${icon('schedule', 'w-4 h-4')}</span>
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">${esc(studentClassLabel)} · Daily Class Timetable</h3>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Your class schedule including periods, teachers, rooms, and 10:40–11:20 Break</p>
        </div>
        <button type="button" data-nav-tab="classes" class="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0a2463] text-xs font-semibold text-[#0a2463] dark:text-amber-300 cursor-pointer self-start sm:self-auto shrink-0">
          Full Timetable &amp; Teachers →
        </button>
      </div>
      ${
        homeSlots.length === 0
          ? `<p class="text-xs text-slate-500 py-3">No timetable periods published for ${esc(studentClassLabel)} yet.</p>`
          : `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
              ${homeSlots
                .map(
                  (slot) => `
                <div class="p-3 rounded-xl border ${
                  slot.isBreak
                    ? 'bg-amber-50/75 dark:bg-amber-950/35 border-amber-300 dark:border-amber-700'
                    : slot.isSubstitution
                    ? 'bg-amber-50/60 dark:bg-amber-950/25 border-amber-300 dark:border-amber-700'
                    : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                } text-xs space-y-1">
                  <div class="flex items-center justify-between gap-2">
                    <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${slot.isBreak ? 'bg-amber-400 text-[#071947]' : 'bg-[#0a2463] text-white'}">${slot.isBreak ? 'BREAK' : `Period ${slot.periodNumber}`}</span>
                    <span class="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300">${esc(slot.startTime)}–${esc(slot.endTime)}</span>
                  </div>
                  <p class="font-display font-bold text-sm text-slate-900 dark:text-white truncate">${esc(slot.subjectName)}</p>
                  <p class="text-[11px] text-slate-500 truncate">${slot.isBreak ? 'School Recess Time' : `${esc(slot.teacherName || slot.teacherId || 'Faculty')} · ${esc(slot.room)}`}</p>
                  ${
                    !slot.isBreak && slot.isSubstitution && slot.substituteTeacherName
                      ? `<p class="text-[10px] font-extrabold text-amber-800 dark:text-amber-300 truncate">Sub: ${esc(slot.substituteTeacherName)} (For ${esc(slot.substituteForTeacherName || '')})</p>`
                      : ''
                  }
                </div>`
                )
                .join('')}
            </div>`
      }
    </div>

    <div class="card-surface p-5 space-y-3">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div class="flex items-center gap-2">
            <span class="text-[#0a2463] dark:text-amber-400">${icon('subjects', 'w-4 h-4')}</span>
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">${esc(studentClassLabel)} · My Class Courses (${homeMaterials.length})</h3>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Assigned subjects and latest Voice Teaching Diaries, photos &amp; links for your class</p>
        </div>
        <button type="button" data-nav-tab="courses" class="h-8 px-3 rounded-lg bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold cursor-pointer self-start sm:self-auto shrink-0">
          Open All Courses →
        </button>
      </div>
      ${
        homeSubjects.length > 0
          ? `<div class="flex flex-wrap gap-1.5">
              ${homeSubjects
                .map(
                  (sc) => `<span class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-800 dark:text-slate-200">${esc(sc.subjectName)} <span class="text-slate-400 font-normal">· ${sc.isSubstitution && sc.substituteTeacherName ? `Sub: ${esc(sc.substituteTeacherName)} (For ${esc(sc.substituteForTeacherName || sc.teacherName)})` : esc(sc.teacherName)}</span></span>`
                )
                .join('')}
            </div>`
          : ''
      }
      ${
        homeMaterials.length === 0
          ? `<p class="text-xs text-slate-500 py-2">No course entries uploaded for ${esc(studentClassLabel)} yet. Teacher uploads will show right here automatically.</p>`
          : `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              ${homeMaterials
                .slice(0, 4)
                .map((m) => {
                  const safeUrl = safeCourseExternalUrl(m.externalUrl);
                  const badge = getCourseBadgeInfo(m);
                  return `
                <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/55 border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-3 text-xs">
                  <div class="space-y-1">
                    <div class="flex flex-wrap items-center justify-between gap-1.5">
                      <span class="px-2 py-0.5 rounded bg-[#0a2463] text-white text-[10px] font-bold">${esc(m.subjectName)}</span>
                      <span class="px-2 py-0.5 rounded text-[10px] font-bold ${badge.cls}">
                        ${esc(badge.label)}
                      </span>
                    </div>
                    <h4 class="font-display text-sm font-bold text-slate-900 dark:text-white">${esc(m.chapterOrTopic || m.title)}</h4>
                    ${
                      m.isSubstitution && m.substituteForTeacherName
                        ? `<span class="inline-block px-2 py-0.5 rounded bg-amber-400 text-[#071947] text-[10px] font-extrabold">Today's Substitution · By ${esc(m.teacherName)} (For ${esc(m.substituteForTeacherName)})</span>`
                        : ''
                    }
                    ${m.textContent ? `<p class="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-3 whitespace-pre-wrap">${esc(m.textContent)}</p>` : ''}
                    <p class="text-[11px] text-slate-500">By ${esc(m.teacherName)}${m.isSubstitution && m.substituteForTeacherName ? ` (Sub for ${esc(m.substituteForTeacherName)})` : ''} · ${esc(m.uploadDateKey)}</p>
                  </div>
                  <div class="flex flex-wrap items-center gap-2">
                    ${
                      safeUrl
                        ? `<a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" class="flex-1 h-9 px-3 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5">
                            ${icon('link', 'w-3.5 h-3.5')}
                            <span>Open Link</span>
                          </a>`
                        : ''
                    }
                    ${
                      m.hasPdf
                        ? `<button type="button" data-view-course-pdf="${esc(m.id)}" class="flex-1 h-9 px-3 rounded-lg bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                            ${icon('eye', 'w-3.5 h-3.5 text-amber-300')}
                            <span>View Photo</span>
                          </button>
                          ${
                            m.pdfAccessMode === 'open_and_download'
                              ? `<button type="button" data-download-course-pdf="${esc(m.id)}" class="h-9 px-3 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                                  ${icon('download', 'w-3.5 h-3.5')}
                                  <span>Save</span>
                                </button>`
                              : `<span class="px-2 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-[10px] font-semibold text-purple-700 dark:text-purple-300">Open Only</span>`
                          }`
                        : ''
                    }
                  </div>
                </div>`;
                })
                .join('')}
            </div>`
      }
    </div>

    ${
      (state.announcements || []).length > 0
        ? `<div class="card-surface p-5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-[#0a2463] dark:text-amber-400">${icon('bell-ring', 'w-4 h-4')}</span>
                <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">School Announcements (${state.announcements.length})</h3>
              </div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              ${state.announcements
                .slice(0, 4)
                .map(
                  (a) => `
                <div class="p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60 space-y-2 text-xs">
                  <div class="flex items-center justify-between gap-2">
                    <span class="px-2 py-0.5 rounded bg-[#0a2463] text-amber-300 text-[10px] font-bold">Important Notice</span>
                    <span class="font-mono text-[10px] text-slate-500">${esc(a.createdAt)}</span>
                  </div>
                  <h4 class="font-display text-sm font-bold text-slate-900 dark:text-white">${esc(a.title)}</h4>
                  <p class="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">${esc(a.message)}</p>
                  ${
                    a.imageUrl
                      ? `<img src="${esc(a.imageUrl)}" alt="Notice" class="w-full max-h-48 object-contain rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />`
                      : ''
                  }
                </div>`
                )
                .join('')}
            </div>
          </div>`
        : ''
    }

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
      ${renderWheelGraph(
        present,
        absent,
        leave,
        'My Attendance Wheel',
        'Your yearly day-wise attendance breakdown'
      )}
      ${
        ys
          ? renderMonthlyCatalogGraph(
              ys.monthlyCatalog,
              'My Monthly Attendance Catalog',
              'See how your daily attendance looks each month'
            )
          : ''
      }
    </div>

    <div class="card-surface p-5 space-y-3">
      <h3 class="font-display text-base font-bold">Recent Days (Day-Wise Roll Call)</h3>
      <div class="divide-y divide-slate-100 dark:divide-slate-800">
        ${
          state.studentRecentDays.length === 0
            ? `<p class="text-xs text-slate-500 py-3">No attendance saved yet. Updates show here when your Class Teacher marks daily attendance.</p>`
            : state.studentRecentDays
                .map(
                  (d) => `
              <div class="py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p class="font-semibold text-slate-900 dark:text-white">${esc(d.dateLabel)} (${esc(d.dateKey)})</p>
                  <p class="text-slate-500 mt-0.5">${esc(d.teacher)}${d.note ? ` · ${esc(d.note)}` : ''}</p>
                </div>
                <span class="font-semibold ${
                  d.status === 'Present'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : d.status === 'Absent'
                    ? 'text-red-700 dark:text-red-400'
                    : 'text-amber-700 dark:text-amber-400'
                }">${esc(d.status)}</span>
              </div>
            `
                )
                .join('')
        }
      </div>
    </div>
  `;
}

function renderPasswordProfile(state: PortalState): string {
  const isAdmin = state.currentUser.role === 'admin';
  const isTeacher = state.currentUser.role === 'teacher';
  const isStudent = state.currentUser.role === 'student';
  const currentLogo = state.currentUser.schoolLogo || state.schoolLogo || ASSETS.logo;
  return `
    <div class="max-w-xl space-y-4">
      <div class="card-surface p-5 flex items-center gap-3.5">
        <div class="w-12 h-12 rounded-full bg-[#0a2463] text-amber-400 font-display font-bold text-sm flex items-center justify-center shrink-0">
          ${esc(state.currentUser.initials)}
        </div>
        <div class="min-w-0">
          <h2 class="font-display text-lg font-bold text-slate-900 dark:text-white truncate">${esc(state.currentUser.nickname || state.currentUser.name)}</h2>
          <p class="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">${esc(state.currentUser.id)} · ${esc(state.currentUser.className || state.currentUser.subtitle)}</p>
        </div>
      </div>

      ${
        isAdmin
          ? `<div class="card-surface p-5 space-y-3.5">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Custom School Logo (Admin Exclusive)</h3>
                  <p class="text-[11px] text-slate-500 dark:text-slate-400">Appears ONLY inside this school’s Admin, Teacher &amp; Student portals and Family Invoices.</p>
                </div>
                <div class="w-12 h-12 rounded-xl bg-[#091d4a] p-0.5 border border-amber-400/60 overflow-hidden shrink-0">
                  <img src="${esc(currentLogo)}" alt="School Logo" class="w-full h-full object-cover rounded-lg" />
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <label class="h-10 px-4 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
                  ${icon('upload', 'w-4 h-4 text-amber-400')}
                  <span>${state.busyAction === 'upload-logo' ? 'Uploading...' : 'Upload Logo Image'}</span>
                  <input type="file" accept="image/*" data-action="upload-school-logo" class="hidden" />
                </label>
                ${
                  state.schoolLogo || state.currentUser.schoolLogo
                    ? `<button type="button" data-action="reset-school-logo" class="h-10 px-3.5 rounded-xl border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer">Reset Default</button>`
                    : ''
                }
              </div>
            </div>`
          : ''
      }

      <form id="update-profile-form" class="card-surface p-5 space-y-3.5">
        <div class="flex items-center gap-2">
          <span class="text-[#0a2463] dark:text-amber-400">${icon('profile', 'w-4 h-4')}</span>
          <h3 class="font-display text-sm font-bold">Edit My Profile &amp; ${isAdmin ? 'Admin Credentials' : 'Password'}</h3>
        </div>
        ${
          isAdmin
            ? `<div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Admin Login ID / Username (changes sync live with Super Admin)</label>
                <input name="loginId" value="${esc(state.currentUser.id)}" required minlength="2" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono" />
              </div>`
            : ''
        }
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
          <input name="name" value="${esc(state.currentUser.name)}" required minlength="2" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">${isStudent ? 'Nickname (shown across your Student portal)' : 'Nickname / Short Title (optional)'}</label>
          <input name="nickname" value="${esc(state.currentUser.nickname || '')}" placeholder="e.g. Ahsan" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
        </div>
        ${
          isTeacher
            ? `<div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Subjects &amp; Teaching Details (visible to Students)</label>
                <input name="subjectDetails" value="${esc(state.currentUser.subjectDetails || '')}" placeholder="e.g. Algebra, Geometry & Problem Solving" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
              </div>`
            : ''
        }
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Short Bio / Intro</label>
          <textarea name="bio" rows="2" placeholder="Write a short introduction..." class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs">${esc(state.currentUser.bio || '')}</textarea>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">New Password (leave empty to keep current; ${isAdmin ? 'updated password syncs to Super Admin' : 'old password stops working once changed'})</label>
          <input name="newPassword" type="password" minlength="6" placeholder="Minimum 6 characters" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
        </div>
        <div class="flex flex-wrap items-center gap-2 pt-1">
          <button type="submit" class="h-10 px-4 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold cursor-pointer">
            ${busyBtnContent(state, 'update-profile', isAdmin ? 'Save Profile & ID' : 'Save Profile')}
          </button>
          ${
            !isAdmin
              ? `<button type="button" data-action="inner-forgot-password" class="h-10 px-3.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-xs font-semibold cursor-pointer">
                  Forgot Password? Ask Admin
                </button>`
              : ''
          }
        </div>
      </form>

      <div class="card-surface p-4 flex items-center justify-between gap-3 text-xs">
        <div>
          <p class="font-semibold text-slate-900 dark:text-white">Device Link Active</p>
          <p class="text-slate-500 dark:text-slate-400 mt-0.5">This device sends private alerts only for <span class="font-mono font-semibold">${esc(state.currentUser.id)}</span>.</p>
        </div>
        <span class="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-mono text-[11px] shrink-0">Active</span>
      </div>
    </div>
  `;
}

function renderFactoryResetModal(state: PortalState): string {
  if (!state.factoryResetModalOpen) return '';
  return `
    <div class="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div class="w-full max-w-md card-surface p-6 space-y-4 animate-enter">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <span class="w-9 h-9 rounded-xl bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-300 flex items-center justify-center">
              ${icon('alert', 'w-4 h-4')}
            </span>
            <div>
              <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Confirm Complete Reset</h3>
              <p class="text-[11px] text-slate-500">${esc(state.currentUser.schoolName || state.currentUser.campusName)}</p>
            </div>
          </div>
          <button type="button" data-action="close-factory-reset-modal" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 cursor-pointer">${icon('close', 'w-4 h-4')}</button>
        </div>
        <div class="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200 leading-relaxed">
          This permanently removes all Teachers, all Students (their IDs &amp; passwords), all daily attendance records, leaves, subjects, and notifications for this school. Only your Admin login stays active.
        </div>
        <form id="factory-reset-form" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Type <span class="font-mono font-bold text-red-600">RESET</span> to confirm</label>
            <input name="confirmText" required autocomplete="off" placeholder="RESET" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono" />
          </div>
          <div class="flex gap-2">
            <button type="button" data-action="close-factory-reset-modal" class="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              Cancel
            </button>
            <button type="submit" ${state.busyAction === 'factory-reset' ? 'disabled' : ''} class="flex-1 h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer">
              ${busyBtnContent(state, 'factory-reset', 'Wipe &amp; Reset All')}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function formatSchoolExpiryLabel(school: SchoolTenant): {
  label: string;
  tone: 'active' | 'locked' | 'expired';
  planSummary: string;
} {
  const isExpired =
    school.expiresAt !== null &&
    Number.isFinite(Date.parse(school.expiresAt)) &&
    Date.now() > Date.parse(school.expiresAt);
  const planTitle =
    school.planType === 'lifetime'
      ? 'Lifetime'
      : school.planType === 'yearly'
      ? 'Yearly'
      : school.planType === 'monthly'
      ? 'Monthly'
      : 'Custom';

  if (school.isLocked) {
    return {
      label: 'Locked (Whole School Blocked)',
      tone: 'locked',
      planSummary: `${planTitle}${school.expiresAt ? ` · Until ${school.expiresAt.slice(0, 10)}` : ' · Unlimited'}`,
    };
  }
  if (isExpired && school.expiresAt) {
    return {
      label: `Expired (${school.expiresAt.slice(0, 10)})`,
      tone: 'expired',
      planSummary: `${planTitle} · Renewal Needed`,
    };
  }
  if (!school.expiresAt) {
    return { label: 'Active · Lifetime', tone: 'active', planSummary: 'Unlimited Access' };
  }
  const daysLeft = Math.max(0, Math.ceil((Date.parse(school.expiresAt) - Date.now()) / 86_400_000));
  return {
    label: `Active · ${daysLeft}d left`,
    tone: 'active',
    planSummary: `${planTitle} · Expires ${school.expiresAt.slice(0, 10)}`,
  };
}

function renderHxAILockedScreen(role: UserRole, _access: HxAIResolvedAccess | null): string {
  const previewCards =
    role === 'admin'
      ? [
          {
            title: 'Natural Language School Analytics',
            desc: 'Query student enrollment, absent lists, incomplete profiles, and monthly attendance comparisons.',
          },
          {
            title: 'Excel (.xlsx) Report Generation',
            desc: 'Generate clean school attendance, faculty activity, and class summaries ready for export.',
          },
          {
            title: 'Confirmed School Actions',
            desc: 'Prepare announcements, class reminders, and attendance updates with mandatory confirmation.',
          },
        ]
      : role === 'teacher'
      ? [
          {
            title: 'AI Assignment Checker',
            desc: 'Evaluate student submissions for grammar, clarity, structure, and constructive feedback.',
          },
          {
            title: 'AI Plagiarism Checker',
            desc: 'Review similarity overlap against peer submissions and uploaded course notes with source notes.',
          },
          {
            title: 'AI Content Detection',
            desc: 'Estimate stylistic writing indicators on assignment text for informed manual review.',
          },
        ]
      : [
          {
            title: 'Study & Assignment Companion',
            desc: 'View upcoming assignment deadlines, subject attendance clarity, and guided study support.',
          },
          {
            title: 'Controlled Rollout Status',
            desc: 'Student HxAI access stays locked until enabled by your institution and Platform Super Admin.',
          },
        ];

  return `
    <div class="max-w-4xl mx-auto space-y-5">
      <div class="card-surface p-6 sm:p-8 border-2 border-[#0a2463]/20 dark:border-amber-400/30 bg-gradient-to-br from-slate-50 via-white to-amber-50/40 dark:from-[#0a1633] dark:via-[#0f172a] dark:to-[#132042] space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3.5 min-w-0">
            <div class="w-12 h-12 rounded-2xl bg-[#0a2463] text-amber-400 flex items-center justify-center shrink-0 shadow-md">
              ${icon('hxai', 'w-6 h-6')}
            </div>
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">HxAI</h2>
                <span class="px-2.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-300 text-[11px] font-bold uppercase tracking-wider">Coming Soon · Upcoming Features</span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">MarkIt Intelligent School &amp; College Assistant</p>
            </div>
          </div>
          <span class="h-9 px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0">
            ${icon('lock', 'w-3.5 h-3.5 text-amber-500')}
            <span>Feature Locked</span>
          </span>
        </div>

        <div class="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 flex items-start gap-3">
          <span class="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
            ${icon('lock', 'w-4 h-4')}
          </span>
          <div class="space-y-1">
            <p class="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              HxAI is coming soon. Your intelligent school assistant is under development.
            </p>
            <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              This module is currently locked by platform release governance. No AI requests are executed while the feature is disabled. Your Platform Super Admin controls global, school-level, and role-level activation.
            </p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          ${previewCards
            .map(
              (c) => `
            <div class="p-4 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <h3 class="font-display text-xs font-bold text-slate-900 dark:text-white">${esc(c.title)}</h3>
                <span class="text-slate-400 shrink-0">${icon('lock', 'w-3.5 h-3.5')}</span>
              </div>
              <p class="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">${esc(c.desc)}</p>
            </div>`
            )
            .join('')}
        </div>
      </div>
    </div>
  `;
}

function renderHxAIChatThread(state: PortalState): string {
  if (state.hxaiMessages.length === 0) {
    return `
      <div class="p-6 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl space-y-2">
        <div class="w-10 h-10 rounded-xl bg-[#0a2463]/10 dark:bg-amber-400/15 text-[#0a2463] dark:text-amber-300 flex items-center justify-center mx-auto">
          ${icon('hxai', 'w-5 h-5')}
        </div>
        <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">HxAI Ready to Assist</h3>
        <p class="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Ask a question in English, اردو, or Roman Urdu — or select one of the quick actions above.
        </p>
      </div>
    `;
  }

  return `
    <div class="space-y-3.5">
      ${state.hxaiMessages
        .map((msg) => {
          if (msg.role === 'user') {
            return `
              <div class="flex justify-end">
                <div class="max-w-[88%] sm:max-w-[75%] px-4 py-2.5 rounded-2xl bg-[#0a2463] text-white text-xs sm:text-sm leading-relaxed shadow-xs break-words">
                  ${esc(msg.text)}
                </div>
              </div>
            `;
          }

          return `
            <div class="card-surface p-4 sm:p-5 space-y-3.5 bg-slate-50/70 dark:bg-slate-900/80 border-slate-200 dark:border-slate-700">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="w-7 h-7 rounded-lg bg-[#0a2463] text-amber-400 flex items-center justify-center shrink-0">
                    ${icon('hxai', 'w-3.5 h-3.5')}
                  </span>
                  <span class="font-display text-xs font-bold text-slate-900 dark:text-white">HxAI Assistant</span>
                </div>
                <span class="text-[10px] font-mono text-slate-400 tabular-nums">${esc(msg.createdAt.slice(11, 16))}</span>
              </div>

              <div class="text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed break-words">${esc(msg.text)}</div>

              ${
                msg.summaryMetrics && msg.summaryMetrics.length > 0
                  ? `<div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      ${msg.summaryMetrics
                        .map((m) => {
                          const toneCls =
                            m.tone === 'success'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : m.tone === 'warning'
                              ? 'text-amber-700 dark:text-amber-400'
                              : m.tone === 'danger'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-slate-900 dark:text-white';
                          return `
                          <div class="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                            <span class="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 block">${esc(m.label)}</span>
                            <span class="font-display text-base sm:text-lg font-bold tabular-nums ${toneCls} mt-0.5 block">${esc(m.value)}</span>
                          </div>`;
                        })
                        .join('')}
                    </div>`
                  : ''
              }

              ${
                msg.documentExport
                  ? `<div class="p-3.5 rounded-xl border border-[#0a2463]/20 dark:border-amber-400/30 bg-white dark:bg-slate-950 space-y-2.5">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="min-w-0">
                          <span class="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">${esc(msg.documentExport.documentType || 'MarkIt Document Ready')}</span>
                          <h4 class="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">${esc(msg.documentExport.title)}</h4>
                          ${msg.documentExport.subtitle ? `<p class="text-[11px] text-slate-500 truncate">${esc(msg.documentExport.subtitle)}</p>` : ''}
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5">
                          <button type="button" data-hxai-doc-export="${esc(msg.id)}" data-export-fmt="pdf" class="h-8 px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer">PDF</button>
                          <button type="button" data-hxai-doc-export="${esc(msg.id)}" data-export-fmt="doc" class="h-8 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer">Word (.doc)</button>
                          <button type="button" data-hxai-doc-export="${esc(msg.id)}" data-export-fmt="xlsx" class="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer">Excel (.xlsx)</button>
                          <button type="button" data-hxai-doc-export="${esc(msg.id)}" data-export-fmt="png" class="h-8 px-2.5 rounded-lg bg-slate-700 hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer">PNG</button>
                        </div>
                      </div>
                    </div>`
                  : ''
              }

              ${
                msg.table
                  ? `<div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden">
                      <div class="px-3.5 py-2.5 bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                        <div class="min-w-0">
                          <h4 class="font-display text-xs font-bold text-slate-900 dark:text-white truncate">${esc(msg.table.title)}</h4>
                          <p class="text-[10px] text-slate-500 tabular-nums">${msg.table.rows.length} row(s)</p>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button type="button" data-hxai-export-msg="${esc(msg.id)}" class="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer">
                            ${icon('download', 'w-3.5 h-3.5')}
                            <span>Excel</span>
                          </button>
                          <button type="button" data-hxai-doc-export="${esc(msg.id)}" data-export-fmt="pdf" class="h-8 px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer">PDF</button>
                          <button type="button" data-hxai-doc-export="${esc(msg.id)}" data-export-fmt="doc" class="h-8 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer">Word</button>
                          <button type="button" data-hxai-doc-export="${esc(msg.id)}" data-export-fmt="png" class="h-8 px-2.5 rounded-lg bg-slate-700 hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer">PNG</button>
                        </div>
                      </div>
                      <div class="overflow-x-auto max-h-72">
                        <table class="w-full text-left text-xs">
                          <thead class="bg-slate-50 dark:bg-slate-900 text-[11px] uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                            <tr>
                              ${msg.table.columns.map((c) => `<th class="px-3 py-2 font-semibold whitespace-nowrap">${esc(c)}</th>`).join('')}
                            </tr>
                          </thead>
                          <tbody class="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                            ${
                              msg.table.rows.length === 0
                                ? `<tr><td colspan="${Math.max(1, msg.table.columns.length)}" class="px-3 py-4 text-center text-slate-400">No matching records found.</td></tr>`
                                : msg.table.rows
                                    .slice(0, 80)
                                    .map(
                                      (row) => `
                                  <tr class="hover:bg-slate-50 dark:hover:bg-slate-900/60">
                                    ${row.map((cell) => `<td class="px-3 py-2 text-slate-700 dark:text-slate-200 whitespace-nowrap">${esc(cell)}</td>`).join('')}
                                  </tr>`
                                    )
                                    .join('')
                            }
                          </tbody>
                        </table>
                      </div>
                    </div>`
                  : ''
              }

              ${
                msg.pendingAction
                  ? `<div class="p-4 rounded-xl border-2 ${
                      msg.pendingAction.status === 'confirmed'
                        ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/30'
                        : msg.pendingAction.status === 'cancelled'
                        ? 'border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-800/50 opacity-75'
                        : 'border-amber-400 dark:border-amber-600 bg-amber-50/70 dark:bg-amber-950/35'
                    } space-y-2.5">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <h4 class="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-white">${esc(msg.pendingAction.title)}</h4>
                        <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          msg.pendingAction.status === 'confirmed'
                            ? 'bg-emerald-600 text-white'
                            : msg.pendingAction.status === 'cancelled'
                            ? 'bg-slate-500 text-white'
                            : 'bg-amber-400 text-[#071947]'
                        }">
                          ${msg.pendingAction.status === 'confirmed' ? 'Executed' : msg.pendingAction.status === 'cancelled' ? 'Cancelled' : 'Confirmation Required'}
                        </span>
                      </div>
                      <p class="text-xs text-slate-700 dark:text-slate-200">${esc(msg.pendingAction.summary)}</p>
                      ${
                        msg.pendingAction.impactDetails.length > 0
                          ? `<ul class="space-y-1 text-[11px] text-slate-600 dark:text-slate-300 list-disc pl-4">
                              ${msg.pendingAction.impactDetails.map((d) => `<li>${esc(d)}</li>`).join('')}
                            </ul>`
                          : ''
                      }
                      ${
                        msg.pendingAction.status === 'pending' || !msg.pendingAction.status
                          ? `<div class="flex flex-wrap items-center gap-2 pt-1">
                              <button type="button" data-hxai-confirm="${esc(msg.id)}" ${state.busyAction === 'hxai-confirm' ? 'disabled' : ''} class="h-10 px-4 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold cursor-pointer">
                                ${busyBtnContent(state, 'hxai-confirm', 'Confirm &amp; Execute')}
                              </button>
                              <button type="button" data-hxai-cancel="${esc(msg.id)}" ${state.busyAction === 'hxai-confirm' ? 'disabled' : ''} class="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer">
                                Cancel
                              </button>
                            </div>`
                          : ''
                      }
                    </div>`
                  : ''
              }
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

function renderHxAIAssistantScreen(state: PortalState): string {
  const role = state.currentUser.role;
  const access = state.hxaiAccess;
  if (!access || !access.enabled) {
    return renderHxAILockedScreen(role, access);
  }

  if (role === 'teacher') {
    const assignments = (state.courseMaterials || []).filter((m) => m.isAssignment);
    const selectedMat =
      assignments.find((m) => m.id === state.hxaiSelectedMaterialId) || assignments[0] || null;
    const matSubs = selectedMat?.submissions || [];
    const selectedSub =
      matSubs.find((s) => s.studentId.toLowerCase() === state.hxaiSelectedStudentId.toLowerCase()) ||
      matSubs[0] ||
      null;
    const mode = state.hxaiTeacherMode || 'assignment_check';
    const res = state.hxaiTeacherResult;
    const quizRes = state.hxaiQuizResult;
    const selectedSubjId = state.hxaiQuizSubjectId || state.subjectClasses[0]?.id || '';
    const selectedSubjObj = state.subjectClasses.find((s) => s.id === selectedSubjId) || null;
    const quizCandidateMaterials = (state.courseMaterials || []).filter(m=>!m.isAssignment).filter(
      (m) =>
        !selectedSubjObj ||
        m.subjectClassId === selectedSubjObj.id ||
        (m.className === selectedSubjObj.className && m.subjectName === selectedSubjObj.subjectName)
    );

    return `
      <div class="space-y-5">
        <div class="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-11 h-11 rounded-2xl bg-[#0a2463] text-amber-400 flex items-center justify-center shrink-0">
              ${icon('hxai', 'w-5 h-5')}
            </div>
            <div class="min-w-0">
              <h2 class="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">HxAI · Teacher Tools &amp; Quiz Builder</h2>
              <label class="block text-xs mt-2">Smart Compress · Photos, smaller MP3 copies or lossless GZIP <input id="smart-pack" type="file" class="cursor-pointer"></label>
              <p class="text-xs text-slate-500 dark:text-slate-400">Scoped strictly to your assigned subjects (${state.subjectClasses.length}), uploaded course outlines, and submissions. Activity is logged for Principal review.</p>
            </div>
          </div>
        </div>

        <div class="card-surface p-4 sm:p-5 space-y-4">
          <div class="flex flex-wrap items-center gap-2">
            ${(
              [
                { id: 'paper_checker', label: 'Paper & Quiz Checker (Photo AI)' },
                { id: 'assignment_check', label: 'AI Assignment Checker' },
                { id: 'ai_detection', label: 'AI Content Detection' },
                { id: 'quiz_builder', label: 'Quiz & Outline Builder' },
              ] as const
            )
              .map(
                (t) => `
              <button type="button" data-hxai-teacher-mode="${t.id}" class="h-10 px-3.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  mode === t.id
                    ? 'bg-[#081A42] text-[#FFBA05]'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }">${t.label}</button>`
              )
              .join('')}
          </div>

          ${
            mode === 'paper_checker'
              ? renderPaperCheckerWorkspace({
                  classes: Array.from(new Set(state.subjectClasses.map((s) => s.className))).filter(Boolean),
                  subjects: Array.from(new Set(state.subjectClasses.map((s) => s.subjectName))).filter(Boolean),
                  students: state.directory.filter((u) => u.role === 'student'),
                })
              : mode === 'quiz_builder'
              ? `
                <form id="hxai-teacher-quiz-form" class="space-y-3.5">
                  <div class="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs text-blue-950 dark:text-blue-200">
                    HxAI analyzes what students have already covered in your uploaded course outlines, notes, and previous topics, then builds a quiz or outline assessment ready to download as <strong>PDF, Word (.doc), Excel (.xlsx), or PNG</strong>.
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Subject &amp; Class</label>
                    <select name="subjectId" data-hxai-quiz-subject class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                      ${
                        state.subjectClasses.length === 0
                          ? '<option value="">No assigned subjects yet</option>'
                          : state.subjectClasses
                              .map(
                                (s) =>
                                  `<option value="${esc(s.id)}" ${selectedSubjId === s.id ? 'selected' : ''}>${esc(s.className)} · ${esc(s.subjectName)} (${s.enrolledCount} students)</option>`
                              )
                              .join('')
                      }
                    </select>
                  </div>

                  <div>
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Uploaded Course Outlines, Topics &amp; Notes to Analyze (${quizCandidateMaterials.length})
                    </label>
                    ${
                      quizCandidateMaterials.length === 0
                        ? '<p class="text-[11px] text-slate-500 p-2.5 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">No course materials uploaded for this subject yet — HxAI will build from your subject scope &amp; instructions below.</p>'
                        : `<div class="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60">
                            ${quizCandidateMaterials
                              .map(
                                (m) => `
                              <label class="flex items-start gap-2 p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs cursor-pointer">
                                <input type="checkbox" name="materialIds" value="${esc(m.id)}" checked class="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#0a2463]" />
                                <span class="min-w-0">
                                  <strong class="block text-slate-900 dark:text-white truncate">${esc(m.title)}</strong>
                                  <span class="text-[10px] text-slate-500 block truncate">${esc(m.materialType.toUpperCase())}${m.chapterOrTopic ? ` · ${esc(m.chapterOrTopic)}` : ''}</span>
                                </span>
                              </label>`
                              )
                              .join('')}
                          </div>`
                    }
                  </div>
                  ${quizFields}

                  <div>
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Quiz / Course Outline Instructions</label>
                    <textarea name="instruction" rows="3" placeholder="e.g. Analyze all covered topics above and prepare a 20-mark Quiz with 5 MCQs, 3 Short Questions, and 1 Long Question along with Answer Key." class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs leading-relaxed">${esc(state.hxaiQuizInstruction || '')}</textarea>
                  </div>

                  <button type="submit" ${state.busyAction === 'hxai-quiz' ? 'disabled' : ''} class="h-11 px-5 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer">
                    ${busyBtnContent(state, 'hxai-quiz', `${icon('hxai', 'w-4 h-4 text-amber-300')} Generate Quiz &amp; Outline Paper`)}
                  </button>
                </form>

                ${
                  quizRes
                    ? `<div class="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-4">
                        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                          <div class="min-w-0">
                            <h3 class="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">${esc(quizRes.title)}</h3>
                            <p class="text-xs text-slate-500">${esc(quizRes.className)} · ${esc(quizRes.subjectName)} · ${quizRes.questions.length} Question(s) · ${quizRes.totalMarks} Marks</p>
                          </div>
                          <div class="flex flex-wrap items-center gap-1.5">
                            ${quizRes.questions.length?`<button class="bg-blue-900 text-white rounded-lg px-3 py-2 text-xs cursor-pointer" data-quiz-print>Student paper · Preview & export</button><button data-save-quiz class="font-bold text-xs cursor-pointer">Save to exam papers</button><span class="text-xs w-full">Teacher copy with answer key</span>`:""}
                            <button type="button" data-hxai-quiz-export="pdf" class="h-8 px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer">PDF</button>
                            <button type="button" data-hxai-quiz-export="doc" class="h-8 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer">Word (.doc)</button>
                            <button type="button" data-hxai-quiz-export="xlsx" class="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer">Excel (.xlsx)</button>
                            <button type="button" data-hxai-quiz-export="png" class="h-8 px-2.5 rounded-lg bg-slate-700 hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer">PNG</button>
                          </div>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div class="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                            <span class="text-[10px] font-bold uppercase text-slate-500 block">Topics Covered Analysis</span>
                            <p class="text-xs text-slate-700 dark:text-slate-200 mt-1 leading-relaxed">${esc(quizRes.coveredTopicsSummary)}</p>
                          </div>
                          <div class="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                            <span class="text-[10px] font-bold uppercase text-slate-500 block">Course Outline Alignment</span>
                            <p class="text-xs text-slate-700 dark:text-slate-200 mt-1 leading-relaxed">${esc(quizRes.outlineAlignment)}</p>
                          </div>
                        </div>

                        <div class="space-y-2.5">
                          ${quizRes.questions
                            .map(
                              (q) => `
                            <div class="p-3.5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1.5">
                              <div class="flex items-center justify-between gap-2">
                                <span class="text-xs font-bold text-[#0a2463] dark:text-amber-300">Q${q.number} · ${esc(q.type)}</span>
                                <span class="text-[11px] font-mono text-slate-500">${q.marks} Marks</span>
                              </div>
                              <p class="text-xs sm:text-sm font-medium text-slate-900 dark:text-white">${esc(q.question)}</p>
                              ${
                                q.options && q.options.length > 0
                                  ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                                      ${q.options.map((o) => `<div class="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300">${esc(o)}</div>`).join('')}
                                    </div>`
                                  : ''
                              }
                              <p class="text-[11px] text-emerald-700 dark:text-emerald-400 pt-1"><strong>Answer Key:</strong> ${esc(q.answer)}</p>
                            </div>`
                            )
                            .join('')}
                        </div>
                      </div>`
                    : ''
                }
              `
              : `
                <form id="hxai-teacher-analyze-form" class="space-y-3.5">
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Select Your Assignment / Quiz</label>
                      <select name="materialId" data-hxai-material-select class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                        ${
                          assignments.length === 0
                            ? '<option value="">No assignments uploaded yet — paste text below</option>'
                            : assignments
                                .map(
                                  (m) =>
                                    `<option value="${esc(m.id)}" ${selectedMat?.id === m.id ? 'selected' : ''}>${esc(m.className)} · ${esc(m.subjectName)} — ${esc(m.title)} (${(m.submissions || []).length} sub)</option>`
                                )
                                .join('')
                        }
                      </select>
                    </div>
                    <div>
                      <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Select Student Submission</label>
                      <select name="studentId" data-hxai-student-select class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                        ${
                          matSubs.length === 0
                            ? '<option value="">No submissions on this assignment yet</option>'
                            : matSubs
                                .map(
                                  (s) =>
                                    `<option value="${esc(s.studentId)}" ${selectedSub?.studentId === s.studentId ? 'selected' : ''}>${esc(s.studentName)} (${esc(s.studentId)}) · ${esc(s.status)}</option>`
                                )
                                .join('')
                        }
                      </select>
                    </div>
                  </div>

                  <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-dashed border-slate-300 dark:border-slate-600 space-y-2">
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300">Or Upload Handwritten / Printed Work Photo Directly</label>
                    <input type="file" id="hxai-direct-photo-input" accept="image/*" class="block w-full text-xs cursor-pointer" />
                    ${
                      state.hxaiDirectPhotoUrl
                        ? `<div class="flex items-center gap-2 pt-1">
                            <img src="${esc(state.hxaiDirectPhotoUrl)}" alt="Photo Preview" class="h-14 w-14 object-cover rounded-lg border border-slate-300" />
                            <button type="button" data-action="hxai-clear-photo" class="h-8 px-2.5 rounded-lg border border-red-200 text-red-600 text-[11px] font-bold cursor-pointer">Remove Photo</button>
                          </div>`
                        : ''
                    }
                  </div>

                  <div>
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Optional Submission Text Override / Paste Draft</label>
                    <textarea name="customText" rows="3" placeholder="Leave blank to review the selected student submission or uploaded photo above, or paste text directly..." class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs leading-relaxed">${esc(state.hxaiCustomText || '')}</textarea>
                  </div>

                  <button type="submit" ${state.busyAction === 'hxai-analyze' ? 'disabled' : ''} class="h-11 px-5 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer">
                    ${busyBtnContent(
                      state,
                      'hxai-analyze',
                      `${icon('hxai', 'w-4 h-4 text-amber-300')} Run ${
                        mode === 'assignment_check' ? 'Assignment Check' : 'AI Pattern Detection'
                      }`
                    )}
                  </button>
                </form>

                ${
                  res
                    ? `<div class="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-4 animate-enter">
                        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                          <div class="min-w-0">
                            <div class="flex flex-wrap items-center gap-2">
                              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white truncate">${esc(res.assignmentTitle)}</h3>
                              ${res.usedGeminiVision ? `<span class="px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200 text-[10px] font-bold">Gemini Vision OCR</span>` : ''}
                              ${res.verdictLabel ? `<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 text-[10px] font-bold">${esc(res.verdictLabel)}</span>` : ''}
                            </div>
                            <p class="text-xs text-slate-500 mt-0.5">${esc(res.studentName || 'Manual Draft')}${res.studentId ? ` (${esc(res.studentId)})` : ''}</p>
                          </div>
                          <div class="flex flex-wrap items-center gap-2 shrink-0">
                            ${
                              typeof res.topicRelevancePct === 'number'
                                ? `<div class="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center">
                                    <span class="text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-300 block font-bold">Topic Match</span>
                                    <span class="text-base font-extrabold text-emerald-800 dark:text-emerald-200 tabular-nums">${res.topicRelevancePct}%</span>
                                  </div>`
                                : ''
                            }
                            <div class="px-3.5 py-2 rounded-xl bg-[#0a2463] text-white text-center shrink-0">
                              <span class="text-[10px] uppercase tracking-wider text-amber-300 block">${esc(res.scoreLabel)}</span>
                              <span class="text-xl font-bold tabular-nums">${res.unavailable ? 'N/A' : res.scoreValue + '/100'}</span>
                            </div>
                          </div>
                        </div>

                        ${
                          res.disclaimer
                            ? `<div class="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs text-amber-950 dark:text-amber-200">
                                <strong>Important Review Note:</strong> ${esc(res.disclaimer)}
                              </div>`
                            : ''
                        }

                        ${
                          res.wheelMetrics && res.wheelMetrics.length > 0
                            ? `<div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                ${res.wheelMetrics
                                  .map((m) => {
                                    const maxV = Math.max(1, Number(m.max) || 100);
                                    const pct = Math.min(100, Math.max(0, Math.round((m.earned / maxV) * 100)));
                                    const r = 24;
                                    const circ = 2 * Math.PI * r;
                                    const dash = (pct / 100) * circ;
                                    const stroke = m.color || (pct >= 75 ? '#059669' : pct >= 50 ? '#d97706' : '#dc2626');
                                    return `
                                    <div class="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center gap-3">
                                      <div class="relative w-14 h-14 shrink-0 flex items-center justify-center">
                                        <svg viewBox="0 0 60 60" class="w-full h-full -rotate-90">
                                          <circle cx="30" cy="30" r="${r}" fill="none" stroke="currentColor" class="text-slate-200 dark:text-slate-700" stroke-width="6" />
                                          <circle cx="30" cy="30" r="${r}" fill="none" stroke="${stroke}" stroke-width="6" stroke-dasharray="${dash.toFixed(1)} ${circ.toFixed(1)}" />
                                        </svg>
                                        <span class="absolute text-[11px] font-extrabold font-mono text-slate-900 dark:text-white">${pct}%</span>
                                      </div>
                                      <div class="min-w-0">
                                        <p class="text-[11px] font-bold text-slate-900 dark:text-white leading-tight">${esc(m.label)}</p>
                                        <p class="text-[10px] font-mono text-slate-500 mt-0.5">${m.earned}/${m.max}</p>
                                      </div>
                                    </div>`;
                                  })
                                  .join('')}
                              </div>`
                            : ''
                        }

                        ${
                          res.submissionImageUrl || res.ocrExtractedText
                            ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                ${
                                  res.submissionImageUrl
                                    ? `<div class="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1.5">
                                        <p class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Submitted Photo</p>
                                        <img src="${esc(res.submissionImageUrl)}" alt="Student Submission" class="max-h-52 rounded-lg border border-slate-200 dark:border-slate-700 object-contain mx-auto" />
                                      </div>`
                                    : ''
                                }
                                ${
                                  res.ocrExtractedText
                                    ? `<details class="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs" open>
                                        <summary class="cursor-pointer font-bold text-slate-800 dark:text-slate-100">OCR Extracted Text</summary>
                                        <pre class="mt-2 whitespace-pre-wrap font-mono text-[11px] text-slate-700 dark:text-slate-300 max-h-44 overflow-y-auto">${esc(res.ocrExtractedText)}</pre>
                                      </details>`
                                    : ''
                                }
                              </div>`
                            : ''
                        }

                        <p class="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">${esc(res.summary)}</p>
                        ${res.topicRelevanceNote ? `<p class="text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800">Topic Relevance Note: ${esc(res.topicRelevanceNote)}</p>` : ''}

                        ${
                          (res.strengthReasons?.length || 0) > 0 || (res.deductionReasons?.length || 0) > 0
                            ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                ${
                                  (res.strengthReasons?.length || 0) > 0
                                    ? `<div class="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-1.5">
                                        <h4 class="font-display text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">Why Good / Strengths</h4>
                                        <ul class="list-disc pl-4 space-y-1 text-xs text-emerald-950 dark:text-emerald-100">
                                          ${res.strengthReasons!.map((r) => `<li>${esc(r)}</li>`).join('')}
                                        </ul>
                                      </div>`
                                    : ''
                                }
                                ${
                                  (res.deductionReasons?.length || 0) > 0
                                    ? `<div class="p-3 rounded-xl bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-800 space-y-1.5">
                                        <h4 class="font-display text-xs font-bold uppercase tracking-wider text-red-800 dark:text-red-300">Marks Deduction Reasons</h4>
                                        <ul class="list-disc pl-4 space-y-1 text-xs text-red-950 dark:text-red-100">
                                          ${res.deductionReasons!.map((r) => `<li>${esc(r)}</li>`).join('')}
                                        </ul>
                                      </div>`
                                    : ''
                                }
                              </div>`
                            : ''
                        }

                        ${res.highlightedPassages.map((p) => `<blockquote class="rounded-xl border-l-4 border-amber-500 bg-amber-50 text-slate-900 p-3 text-xs"><mark>${esc(p.excerpt)}</mark><p>${esc(p.note)} · ${esc(p.sourceRef || 'Style review')}</p></blockquote>`).join('')}

                        ${
                          res.findings.length > 0
                            ? `<div class="space-y-2">
                                <h4 class="font-display text-xs font-bold uppercase tracking-wider text-slate-500">Detailed Findings</h4>
                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  ${res.findings
                                    .map(
                                      (f) => `
                                    <div class="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1">
                                      <p class="text-xs font-bold text-slate-900 dark:text-white">${esc(f.title)}</p>
                                      <p class="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">${esc(f.detail)}</p>
                                      ${f.excerpt ? `<p class="text-[11px] font-mono text-slate-500 bg-slate-50 dark:bg-slate-900 p-1.5 rounded">“${esc(f.excerpt)}”</p>` : ''}
                                    </div>`
                                    )
                                    .join('')}
                                </div>
                              </div>`
                            : ''
                        }

                        ${
                          res.suggestions.length > 0
                            ? `<div class="space-y-1.5">
                                <h4 class="font-display text-xs font-bold uppercase tracking-wider text-slate-500">Constructive Feedback Suggestions</h4>
                                <ul class="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                                  ${res.suggestions.map((s) => `<li>${esc(s)}</li>`).join('')}
                                </ul>
                              </div>`
                            : ''
                        }

                        ${
                          res.assignmentId && res.submissionId && typeof res.recommendedMarks === 'number'
                            ? `<div class="p-3.5 rounded-xl bg-[#0a2463] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div class="text-xs flex items-center gap-2.5 flex-wrap">
                                  <div>
                                    <span class="text-amber-300 font-bold uppercase tracking-wider block text-[10px]">Suggested AI Grade</span>
                                    <span class="text-[11px] text-slate-200">Adjust if needed before applying:</span>
                                  </div>
                                  <div class="inline-flex items-center gap-1.5 bg-white/10 rounded-lg px-2 py-1 border border-white/20">
                                    <input type="number" step="0.5" min="0" max="${res.assignmentMaxMarks ?? 10}" value="${res.recommendedMarks}" data-hxai-grade-input class="w-16 h-7 px-1.5 rounded bg-white text-slate-900 font-mono font-bold text-xs text-center" />
                                    <strong class="font-mono text-xs">/ ${res.assignmentMaxMarks ?? 10} Marks</strong>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  data-action="hxai-confirm-apply-marks"
                                  data-material-id="${esc(res.assignmentId)}"
                                  data-submission-id="${esc(res.submissionId)}"
                                  data-marks="${res.recommendedMarks}"
                                  ${state.busyAction === 'hxai-apply-marks' ? 'disabled' : ''}
                                  class="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] font-display font-extrabold text-xs cursor-pointer shrink-0"
                                >
                                  ${busyBtnContent(state, 'hxai-apply-marks', 'Confirm & Apply Marks')}
                                </button>
                              </div>`
                            : ''
                        }
                      </div>`
                    : ''
                }
              `
          }
        </div>

        <div class="card-surface p-4 sm:p-5 space-y-4">
          <div>
            <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Subject, Outline &amp; Export Q&amp;A Assistant</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">Ask about your MarkIt courses, outlines, or request a subject PDF / Word / Excel / PNG document in English, اردو, or Roman Urdu.</p>
          </div>
          ${renderHxAIChatThread(state)}
          <form id="hxai-chat-form" class="flex flex-col sm:flex-row gap-2">
            <input name="message" required placeholder="e.g. Summarize my Class 5 assignments or prepare a submission status PDF..." class="flex-1 h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm" />
            <button type="submit" ${state.busyAction === 'hxai-chat' ? 'disabled' : ''} class="h-11 px-5 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0">
              ${busyBtnContent(state, 'hxai-chat', `${icon('send', 'w-4 h-4 text-amber-300')} Ask HxAI`)}
            </button>
          </form>
        </div>
      </div>
    `;
  }

  const quickPrompts =
    role === 'admin'
      ? [
          'How do I use Attendance, Fee Challans, Exam Scheduler & Multi-School setup in School Markaz?',
          'Show school overview and class-wise enrollment',
          'Prepare a formal PDF/Word report of absent students today',
          'Find students below 75% attendance',
          'Find students with incomplete profiles',
          'Teacher course & assignment uploads today',
        ]
      : [
          'How do I check my daily Voice Diary syllabus, Exam DateSheet & Results?',
          'Show my upcoming assignments & deadlines',
          'Summarize my subject attendance rate',
        ];

  const teacherLogs = role === 'admin' ? state.hxaiTeacherUsageLogs || [] : [];
  const teachersList = role === 'admin' ? state.directory.filter((u) => u.role === 'teacher') : [];
  const logFilter = state.hxaiUsageTeacherFilter || 'all';
  const filteredTeacherLogs =
    logFilter === 'all'
      ? teacherLogs
      : teacherLogs.filter((l) => l.teacherId.toLowerCase() === logFilter.toLowerCase());

  const teacherPurposeStats = (() => {
    const map = new Map<
      string,
      { teacherId: string; teacherName: string; total: number; counts: Record<string, number>; lastUsed: string }
    >();
    for (const log of teacherLogs) {
      const key = log.teacherId.toLowerCase();
      const entry = map.get(key) || {
        teacherId: log.teacherId,
        teacherName: log.teacherName,
        total: 0,
        counts: {},
        lastUsed: log.createdAt,
      };
      entry.total++;
      entry.counts[log.purposeLabel] = (entry.counts[log.purposeLabel] || 0) + 1;
      if (log.createdAt > entry.lastUsed) entry.lastUsed = log.createdAt;
      map.set(key, entry);
    }
    return Array.from(map.values())
      .map((item) => {
        const sortedPurposes = Object.entries(item.counts).sort((a, b) => b[1] - a[1]);
        const topPurpose = sortedPurposes[0] ? `${sortedPurposes[0][0]} (${sortedPurposes[0][1]}x)` : '—';
        return { ...item, topPurpose };
      })
      .sort((a, b) => b.total - a.total);
  })();

  return `
    <div class="space-y-4">
      <div class="card-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-11 h-11 rounded-2xl bg-[#0a2463] text-amber-400 flex items-center justify-center shrink-0">
            ${icon('hxai', 'w-5 h-5')}
          </div>
          <div class="min-w-0">
            <h2 class="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">HxAI · Intelligent School Assistant</h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              ${
                role === 'admin'
                  ? `MarkIt-only Principal assistant · Query records, ${
                      access.allowAdminUrlAnalysis !== false
                        ? 'analyze any shared web link (https://...), '
                        : ''
                    }generate PDF / Word / Excel / PNG documents, and confirm school actions.`
                  : 'Student companion · View your MarkIt classes, attendance, and deadlines (strictly no homework solving or outside info).'
              }
            </p>
          </div>
        </div>
        ${
          state.hxaiMessages.length > 0
            ? `<button type="button" data-action="hxai-clear-chat" class="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer shrink-0">New Chat</button>`
            : ''
        }
      </div>

      <div class="flex flex-wrap gap-2">
        ${quickPrompts
          .map(
            (p) => `
          <button type="button" data-hxai-prompt="${esc(p)}" class="min-h-9 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0a2463] dark:hover:border-amber-400 text-[11px] sm:text-xs font-medium text-slate-700 dark:text-slate-200 text-left cursor-pointer">
            ${esc(p)}
          </button>`
          )
          .join('')}
      </div>

      <div class="card-surface p-4 sm:p-5 space-y-4">
        ${renderHxAIChatThread(state)}

        <form id="hxai-chat-form" class="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <input
            name="message"
            required
            autocomplete="off"
            placeholder="${
              role === 'admin'
                ? 'Ask HxAI: e.g. "Make a PDF report of incomplete profiles" or "Show absent students today"'
                : 'Ask HxAI about your classes or assignment deadlines...'
            }"
            class="flex-1 h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm"
          />
          <button type="submit" ${state.busyAction === 'hxai-chat' ? 'disabled' : ''} class="h-11 px-5 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0">
            ${busyBtnContent(state, 'hxai-chat', `${icon('send', 'w-4 h-4 text-amber-300')} Send`)}
          </button>
        </form>
      </div>

      ${
        role === 'admin'
          ? `
            <div class="card-surface p-4 sm:p-5 space-y-4">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 class="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">Teacher HxTools Usage &amp; Purpose History</h3>
                  <p class="text-xs text-slate-500 dark:text-slate-400">Monitor how each teacher uses HxAI Tools (Quiz Making, Assignment Check, Plagiarism, AI Detection, or Document Exports).</p>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <select data-hxai-usage-filter class="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                    <option value="all" ${logFilter === 'all' ? 'selected' : ''}>All Teachers (${teacherLogs.length})</option>
                    ${teachersList
                      .map(
                        (t) =>
                          `<option value="${esc(t.id)}" ${logFilter.toLowerCase() === t.id.toLowerCase() ? 'selected' : ''}>${esc(t.name)} (${esc(t.id)})</option>`
                      )
                      .join('')}
                  </select>
                  ${
                    filteredTeacherLogs.length > 0
                      ? `<button type="button" data-hxai-usage-export="xlsx" class="h-9 px-3 rounded-xl bg-emerald-600 text-white text-[11px] font-bold cursor-pointer">Export Excel</button>
                         <button type="button" data-hxai-usage-export="pdf" class="h-9 px-3 rounded-xl bg-red-600 text-white text-[11px] font-bold cursor-pointer">Export PDF</button>`
                      : ''
                  }
                </div>
              </div>

              ${
                teacherPurposeStats.length > 0
                  ? `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      ${teacherPurposeStats
                        .map(
                          (ts) => `
                        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1">
                          <div class="flex items-center justify-between gap-2">
                            <span class="font-display text-xs font-bold text-slate-900 dark:text-white truncate">${esc(ts.teacherName)}</span>
                            <span class="px-2 py-0.5 rounded bg-[#0a2463] text-white text-[10px] font-bold tabular-nums">${ts.total} uses</span>
                          </div>
                          <p class="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">Primary Purpose: ${esc(ts.topPurpose)}</p>
                          <p class="text-[10px] text-slate-500 font-mono">ID: ${esc(ts.teacherId)} · Last: ${esc(ts.lastUsed.slice(0, 16).replace('T', ' '))}</p>
                        </div>`
                        )
                        .join('')}
                    </div>`
                  : ''
              }

              <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table class="w-full text-left text-xs">
                  <thead class="bg-slate-50 dark:bg-slate-900 text-[11px] uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th class="px-3 py-2.5">Teacher</th>
                      <th class="px-3 py-2.5">Purpose / Tool</th>
                      <th class="px-3 py-2.5">Class &amp; Subject</th>
                      <th class="px-3 py-2.5">Details</th>
                      <th class="px-3 py-2.5">Time</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                    ${
                      filteredTeacherLogs.length === 0
                        ? `<tr><td colspan="5" class="px-3 py-6 text-center text-slate-400">No Teacher HxAI tool usage recorded yet.</td></tr>`
                        : filteredTeacherLogs
                            .slice(0, 60)
                            .map(
                              (log) => `
                          <tr class="hover:bg-slate-50 dark:hover:bg-slate-900/60">
                            <td class="px-3 py-2.5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">${esc(log.teacherName)} <span class="text-[10px] font-mono text-slate-400">(${esc(log.teacherId)})</span></td>
                            <td class="px-3 py-2.5 whitespace-nowrap"><span class="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 font-semibold text-[11px]">${esc(log.purposeLabel)}</span></td>
                            <td class="px-3 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">${esc([log.className, log.subjectName].filter(Boolean).join(' · ') || '—')}</td>
                            <td class="px-3 py-2.5 text-slate-700 dark:text-slate-200 max-w-xs truncate">${esc(log.summary)}</td>
                            <td class="px-3 py-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">${esc(log.createdAt.slice(0, 16).replace('T', ' '))}</td>
                          </tr>`
                            )
                            .join('')
                    }
                  </tbody>
                </table>
              </div>
            </div>
          `
          : ''
      }
    </div>
  `;
}

function renderSuperAdminHxAIControl(state: PortalState, schools: SchoolTenant[]): string {
  const cfg: HxAIConfig = state.hxaiConfig ||
    state.superAdminOverview?.hxaiConfig || {
      globalEnabled: false,
      engineMode: 'auto',
      allowAdminUrlAnalysis: true,
      geminiConfigured: false,
      roleAccess: { admin: true, teacher: true, student: false },
      schoolOverrides: {},
      futureModules: { studentAssistant: false, smartTimetable: false, advancedAnalytics: false },
      updatedAt: new Date().toISOString(),
    };
  const globalEngine = cfg.engineMode || 'auto';
  const allowUrls = cfg.allowAdminUrlAnalysis !== false;
  const geminiReady = Boolean(cfg.geminiConfigured);

  return `
    <div class="space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">HxAI Platform Release &amp; Governance</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Control HxAI availability, engine mode (Zero-API Built-In vs Gemini Cloud Secret), and Admin live web link analysis globally or per school.
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
            geminiReady
              ? 'bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200'
              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
          }">
            <span>${geminiReady ? 'Gemini Secret: Connected' : 'Built-In Engine Ready (Zero-API)'}</span>
          </span>
          <span class="px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 w-fit ${
            cfg.globalEnabled
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
              : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
          }">
            ${icon(cfg.globalEnabled ? 'check-circle' : 'lock', 'w-4 h-4')}
            <span>${cfg.globalEnabled ? 'Global Rollout: ACTIVE' : 'Global Status: COMING SOON (LOCKED)'}</span>
          </span>
        </div>
      </div>

      <!-- 1-Day Module Launch Broadcaster -->
      ${(() => {
        const curLaunch = state.superAdminOverview?.activeModuleLaunch || state.activeModuleLaunch;
        const activeNow = Boolean(curLaunch && curLaunch.expiresAtMs > Date.now());
        return `
        <div class="card-surface p-5 space-y-3.5 border-l-4 border-l-amber-400">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <div>
              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">1-Day Module Launch Broadcast Popup (Web · EXE · APK)</h3>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">Push a 24-hour once-per-user popup whenever you launch a new module across Website, Desktop EXE, and Android APK.</p>
            </div>
            ${
              activeNow && curLaunch
                ? `<div class="flex items-center gap-2 shrink-0">
                    <span class="px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-bold">Live: ${esc(curLaunch.title)}</span>
                    <button type="button" data-action="clear-module-launch" class="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 text-[11px] font-semibold cursor-pointer">Stop Popup</button>
                  </div>`
                : ''
            }
          </div>
          <form id="launch-module-form" class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Feature Title *</label>
              <input name="title" required placeholder="e.g. AI Photo Assignment Grader Live!" class="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Module Key</label>
              <input name="moduleKey" placeholder="e.g. ai_photo_grader" class="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Target Platforms</label>
              <select name="platformScope" class="w-full h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                <option value="all">All (Web + Desktop EXE + Android APK)</option>
                <option value="web">Web Portal Only</option>
                <option value="desktop_exe">Desktop EXE Only</option>
                <option value="android_apk">Android APK Only</option>
              </select>
            </div>
            <div class="sm:col-span-2">
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Announcement Message *</label>
              <input name="description" required placeholder="Describe what launched and where users can open it..." class="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <button type="submit" ${state.busyAction === 'launch-module' ? 'disabled' : ''} class="h-9 px-4 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold cursor-pointer">
              ${busyBtnContent(state, 'launch-module', 'Broadcast 24h Popup')}
            </button>
          </form>
        </div>`;
      })()}

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <!-- Global Master Toggle & Engine Mode -->
        <div class="card-surface p-5 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">1. Global Activation &amp; Engine</h3>
            <span class="text-xs font-mono text-slate-400">${cfg.globalEnabled ? 'ON' : 'OFF'}</span>
          </div>
          <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Built-In MarkIt Engine runs offline/zero-API for app queries, PDF/Word/Excel/PNG exports &amp; Admin web links. Configure <code>GEMINI_API_KEY</code> in Settings &gt; Secrets when Cloud Gemini is needed.
          </p>
          <button
            type="button"
            data-hxai-toggle-global="${cfg.globalEnabled ? 'false' : 'true'}"
            ${state.busyAction === 'hxai-config' ? 'disabled' : ''}
            class="w-full h-10 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              cfg.globalEnabled
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-[#0a2463] hover:bg-[#13368a] text-white'
            }"
          >
            ${cfg.globalEnabled ? 'Lock HxAI Globally (Coming Soon)' : 'Enable HxAI Globally'}
          </button>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Default AI Engine Mode</label>
            <select data-hxai-global-engine class="w-full h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
              <option value="auto" ${globalEngine === 'auto' ? 'selected' : ''}>Auto (Gemini Secret if Set, Else Built-In)</option>
              <option value="builtin_only" ${globalEngine === 'builtin_only' ? 'selected' : ''}>Built-In MarkIt Engine Only (Zero API)</option>
              <option value="gemini_required" ${globalEngine === 'gemini_required' ? 'selected' : ''}>Require Gemini Cloud Secret</option>
            </select>
          </div>
          <label class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs cursor-pointer">
            <span class="font-semibold text-slate-800 dark:text-slate-200">Allow Admin Live Web Link Analysis</span>
            <input type="checkbox" data-hxai-toggle-url-analysis ${allowUrls ? 'checked' : ''} class="w-4 h-4 rounded text-[#0a2463] cursor-pointer" />
          </label>
        </div>

        <!-- Role Access Control -->
        <div class="card-surface p-5 space-y-3">
          <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">2. Role Permissions</h3>
          <div class="space-y-2.5 text-xs">
            ${(
              [
                { key: 'admin', label: 'Admin / Principal (Full Assistant + Links)' },
                { key: 'teacher', label: 'Teachers (Quiz, Outline & Assignment Tools)' },
                { key: 'student', label: 'Students (Locked by Default)' },
              ] as const
            )
              .map(
                (r) => `
              <label class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer">
                <span class="font-semibold text-slate-800 dark:text-slate-200">${r.label}</span>
                <input type="checkbox" data-hxai-toggle-role="${r.key}" ${cfg.roleAccess[r.key] ? 'checked' : ''} class="w-4 h-4 rounded text-[#0a2463] cursor-pointer" />
              </label>`
              )
              .join('')}
          </div>
        </div>

        <!-- Future Modular Expansion -->
        <div class="card-surface p-5 space-y-3">
          <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">3. Modular Expansions</h3>
          <div class="space-y-2.5 text-xs">
            ${(
              [
                { key: 'studentAssistant', label: 'Student AI Learning Companion' },
                { key: 'smartTimetable', label: 'Smart Timetable Insights' },
                { key: 'advancedAnalytics', label: 'Predictive Attendance Trends' },
              ] as const
            )
              .map(
                (m) => `
              <label class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer">
                <span class="font-semibold text-slate-800 dark:text-slate-200">${m.label}</span>
                <input type="checkbox" data-hxai-toggle-future="${m.key}" ${cfg.futureModules[m.key] ? 'checked' : ''} class="w-4 h-4 rounded text-[#0a2463] cursor-pointer" />
              </label>`
              )
              .join('')}
          </div>
        </div>
      </div>

      <!-- Per-School Access Control -->
      <div class="card-surface p-5 space-y-4">
        <div>
          <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Per-School HxAI Access &amp; Engine Overrides (${schools.length})</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">Grant early access or revoke HxAI for specific institutions, or click Manage School to choose Built-In vs Gemini mode and Admin web link permissions.</p>
        </div>
        ${
          schools.length === 0
            ? '<p class="text-xs text-slate-500">No schools registered yet.</p>'
            : `<div class="space-y-2.5">
                ${schools
                  .map((s) => {
                    const ov = cfg.schoolOverrides?.[s.id] || { mode: 'inherit' };
                    const effSchoolOn =
                      ov.mode === 'enabled' ? true : ov.mode === 'disabled' ? false : cfg.globalEnabled;
                    const effEngine = ov.engineMode || globalEngine;
                    const effUrl = ov.allowAdminUrlAnalysis !== undefined ? ov.allowAdminUrlAnalysis : allowUrls;
                    return `
                    <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-2">
                          <span class="font-display text-sm font-bold text-slate-900 dark:text-white truncate">${esc(s.name)}</span>
                          <span class="font-mono text-[11px] text-slate-500">${esc(s.code)}</span>
                          <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
                            effSchoolOn
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                          }">
                            ${effSchoolOn ? 'HxAI Unlocked' : 'Locked (Coming Soon)'}
                          </span>
                          <span class="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 text-[10px] font-semibold uppercase">
                            ${esc(effEngine === 'builtin_only' ? 'Zero-API Built-In' : effEngine === 'gemini_required' ? 'Gemini Required' : 'Auto Engine')}
                          </span>
                        </div>
                        <p class="text-[11px] text-slate-500 mt-0.5">Override: <strong class="uppercase">${esc(ov.mode)}</strong> · Admin Web Links: <strong>${effUrl ? 'Allowed' : 'Blocked'}</strong></p>
                      </div>
                      <div class="flex flex-wrap items-center gap-2 shrink-0">
                        <button type="button" data-hxai-school-mode="${esc(s.id)}" data-mode="inherit" class="h-9 px-3 rounded-lg text-xs font-semibold cursor-pointer ${ov.mode === 'inherit' ? 'bg-[#0a2463] text-white' : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'}">Inherit</button>
                        <button type="button" data-hxai-school-mode="${esc(s.id)}" data-mode="enabled" class="h-9 px-3 rounded-lg text-xs font-semibold cursor-pointer ${ov.mode === 'enabled' ? 'bg-emerald-600 text-white' : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'}">Grant HxAI</button>
                        <button type="button" data-hxai-school-mode="${esc(s.id)}" data-mode="disabled" class="h-9 px-3 rounded-lg text-xs font-semibold cursor-pointer ${ov.mode === 'disabled' ? 'bg-red-600 text-white' : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'}">Revoke</button>
                      </div>
                    </div>`;
                  })
                  .join('')}
              </div>`
        }
      </div>
    </div>
  `;
}

function renderSuperAdminSaasControl(state: PortalState): string {
  const pricing = getEffectiveLandingPricing(state);
  const saas = pricing.saasConfig;
  const f = pricing.pricingFormula;
  const simCount = Math.max(0, Math.round(Number(state.saasSimStudents) || 5000));
  const simMonthly = calculateSaasSubscriptionQuote('monthly', simCount, f);
  const simYearly = calculateSaasSubscriptionQuote('yearly', simCount, f);
  const pb = saas.platformBank || DEFAULT_SAAS_LANDING_CONFIG.platformBank!;

  const vouchers = state.superAdminOverview?.vouchers || [];

  return `
    <div class="max-w-4xl space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">SaaS Landing Page, Contact &amp; Billing Engine</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Update your SuperAdmin WhatsApp, Email, Preferred Pakistani Receiving Bank, Yearly Discount Vouchers, 5,000-User Backend Budget PDF, and student-tier billing formulas.
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <button type="button" data-action="download-budget-5k-pdf" class="h-10 px-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            ${icon('download', 'w-4 h-4')}
            <span>5,000-User Rs. 9,000 Budget PDF</span>
          </button>
          <button type="button" data-nav-tab="schools" class="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            ${icon('arrow-left', 'w-4 h-4')}
            <span>All Schools</span>
          </button>
        </div>
      </div>

      <!-- Standalone Quick Contact & Preferred Bank Update Form -->
      <form id="superadmin-saas-contact-form" novalidate class="card-surface p-5 sm:p-6 space-y-4 border-l-4 border-l-emerald-600">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Quick Update: Admin Contact, WhatsApp &amp; Preferred Pakistani Bank</h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Save your Phone, Email, and receiving Bank details directly without filling landing page copy fields.</p>
          </div>
          <button type="submit" ${state.busyAction === 'superadmin-saas-contact' ? 'disabled' : ''} class="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shrink-0">
            ${busyBtnContent(state, 'superadmin-saas-contact', 'Save Contact &amp; Bank Only')}
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Connected Admin WhatsApp / Recharge Number *</label>
            <input name="rechargePhone" value="${esc(pricing.rechargePhone)}" placeholder="+92 300 1234567" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Public Admin Contact Email *</label>
            <input name="contactEmail" type="email" value="${esc(pricing.contactEmail)}" placeholder="admin@schoolmarkaz.com" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Preferred Receiving Bank / Wallet</label>
            <select name="platformBankProvider" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
              ${PAKISTANI_BANKS_CATALOG.map((b) => `<option value="${esc(b.provider)}" ${pb.provider === b.provider ? 'selected' : ''}>${esc(b.label)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Display Bank Name</label>
            <input name="platformBankName" value="${esc(pb.bankName || '')}" placeholder="e.g. EasyPaisa / Meezan Bank" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Account Title</label>
            <input name="platformBankTitle" value="${esc(pb.accountTitle || '')}" placeholder="School Markaz Billing" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Account / Wallet Number</label>
            <input name="platformBankNumber" value="${esc(pb.accountNumber || '')}" placeholder="0300 1234567" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">IBAN (Optional)</label>
            <input name="platformBankIban" value="${esc(pb.iban || '')}" placeholder="PK00MEZN..." class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
          </div>
        </div>
        <div>
          <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Checkout Bank Payment Instructions</label>
          <input name="platformBankInstructions" value="${esc(pb.instructions || '')}" placeholder="Send subscription fee via any Pakistani Bank and upload receipt screenshot." class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
        </div>
      </form>

      <form id="superadmin-saas-form" class="space-y-6">
        <!-- 1. Hero & Landing Copy -->
        <div class="card-surface p-5 sm:p-6 space-y-4">
          <div class="border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">1. Hero Headings &amp; Public Page Copy</h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Everything edited here updates your public root landing page immediately.</p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Brand Name *</label>
              <input name="brandName" required value="${esc(saas.brandName)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Brand Sub-Tagline *</label>
              <input name="brandSubtitle" required value="${esc(saas.brandSubtitle)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Trust Notice Line *</label>
              <input name="trustLabel" required value="${esc(saas.trustLabel)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Hero Headline Start *</label>
              <input name="heroHeadlineStart" required value="${esc(saas.heroHeadlineStart)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Hero Headline Highlight *</label>
              <input name="heroHeadlineHighlight" required value="${esc(saas.heroHeadlineHighlight)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Hero Description Paragraph *</label>
            <textarea name="heroSubtitle" rows="3" required class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs leading-relaxed">${esc(saas.heroSubtitle)}</textarea>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Primary Login Button Label</label>
              <input name="primaryCtaLabel" required value="${esc(saas.primaryCtaLabel)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Demo Button Label</label>
              <input name="demoCtaLabel" required value="${esc(saas.demoCtaLabel)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Features Section Title</label>
              <input name="featuresTitle" required value="${esc(saas.featuresTitle)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Modules Section Title</label>
              <input name="modulesTitle" required value="${esc(saas.modulesTitle)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Features Subtitle</label>
              <input name="featuresSubtitle" required value="${esc(saas.featuresSubtitle)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Modules Subtitle</label>
              <input name="modulesSubtitle" required value="${esc(saas.modulesSubtitle)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
          </div>
        </div>

        <!-- 2. Connected Admin Contact & Demo Access -->
        <div class="card-surface p-5 sm:p-6 space-y-4">
          <div class="border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">2. Connected Admin Contact &amp; Unlimited Demo Settings</h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Your phone &amp; email appear publicly under "Admin Contact" across landing, checkout, and recharge lock screens.</p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Contact Section Title</label>
              <input name="contactTitle" required value="${esc(saas.contactTitle)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Contact Section Description</label>
              <input name="contactSubtitle" required value="${esc(saas.contactSubtitle)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-center pt-1">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Demo Modal Heading</label>
              <input name="demoAccessLabel" required value="${esc(saas.demoAccessLabel)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <label class="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs cursor-pointer mt-4 sm:mt-0">
              <span class="font-semibold text-slate-800 dark:text-slate-200">Require Email Before Unlocking Unlimited Demo</span>
              <input type="checkbox" name="demoEmailRequired" ${saas.demoEmailRequired ? 'checked' : ''} class="w-4 h-4 rounded text-[#0a2463]" />
            </label>
          </div>
          <label class="flex items-center justify-between gap-3 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs cursor-pointer">
            <span class="font-semibold text-emerald-900 dark:text-emerald-200">Require Payment Receipt Screenshot or Reference Before Request Can Arrive</span>
            <input type="checkbox" name="requirePaymentVerification" ${saas.requirePaymentVerification ? 'checked' : ''} class="w-4 h-4 rounded text-emerald-600" />
          </label>
        </div>

        <!-- 3. Billing & Student-Tier Pricing Formula -->
        <div class="card-surface p-5 sm:p-6 space-y-4">
          <div class="border-b border-slate-100 dark:border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">3. Billing Mode &amp; Student-Tier Pricing Formula</h3>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">Choose Formula (auto-adjusts by student count on /subscribe) or Fixed Base Pricing.</p>
            </div>
            <select name="pricingMode" class="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold shrink-0">
              <option value="formula" ${f.pricingMode === 'formula' ? 'selected' : ''}>Student-Tier Formula (Recommended)</option>
              <option value="fixed" ${f.pricingMode === 'fixed' ? 'selected' : ''}>Simple Fixed Base Cost</option>
            </select>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Pricing Section Title</label>
              <input name="pricingTitle" required value="${esc(saas.pricingTitle)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Pricing Section Subtitle</label>
              <input name="pricingSubtitle" required value="${esc(saas.pricingSubtitle)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Monthly Card Description (Shown on Landing)</label>
              <input name="monthlyCardHint" required value="${esc(saas.monthlyCardHint)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Yearly Card Description (Shown on Landing)</label>
              <input name="yearlyCardHint" required value="${esc(saas.yearlyCardHint)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Monthly Base (&lt; 2,000 Users) Rs.</label>
              <input name="monthlyUnder2kPrice" type="number" min="0" required value="${f.monthlyUnder2kPrice ?? 6000}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Monthly (2,000–4,999 Users) Rs.</label>
              <input name="monthlyUnder5kPrice" type="number" min="0" required value="${f.monthlyUnder5kPrice}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Monthly (~5,000 Users) Rs.</label>
              <input name="monthlyAround5kPrice" type="number" min="0" required value="${f.monthlyAround5kPrice}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Monthly (5,501–10k Users) Rs.</label>
              <input name="monthlyAbove5kPrice" type="number" min="0" required value="${f.monthlyAbove5kPrice}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Monthly (&gt; 10,000 Users Base) Rs.</label>
              <input name="monthlyAbove10kPrice" type="number" min="0" required value="${f.monthlyAbove10kPrice}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>

            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Yearly Base (&lt; 2,000 Users) Rs.</label>
              <input name="yearlyUnder2kPrice" type="number" min="0" required value="${f.yearlyUnder2kPrice ?? 25000}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Yearly (2,000–4,999 Users) Rs.</label>
              <input name="yearlyUnder5kPrice" type="number" min="0" required value="${f.yearlyUnder5kPrice}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Yearly (~5,000 Users) Rs.</label>
              <input name="yearlyAround5kPrice" type="number" min="0" required value="${f.yearlyAround5kPrice}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Yearly (5,501–10k Users) Rs.</label>
              <input name="yearlyAbove5kPrice" type="number" min="0" required value="${f.yearlyAbove5kPrice}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Yearly (&gt; 10,000 Users Base) Rs.</label>
              <input name="yearlyAbove10kPrice" type="number" min="0" required value="${f.yearlyAbove10kPrice}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Extra Step Increment (+5k Users) Rs.</label>
              <input name="incrementPerExtra5k" type="number" min="0" required value="${f.incrementPerExtra5k}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
          </div>

          <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-bold text-slate-900 dark:text-white">Test Live Quote Formula (Saved Rules):</span>
              <div class="flex items-center gap-2">
                <label class="text-[11px] text-slate-500">Total Users (Students + Teachers):</label>
                <input type="number" min="0" data-action="saas-sim-students" value="${esc(state.saasSimStudents)}" class="w-28 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-4 text-[11px] font-mono">
              <span>Monthly: <strong data-saas-sim-monthly class="text-[#0a2463] dark:text-amber-300">Rs. ${simMonthly.price.toLocaleString()}</strong></span>
              <span>Yearly: <strong data-saas-sim-yearly class="text-emerald-700 dark:text-emerald-300">Rs. ${simYearly.price.toLocaleString()}</strong></span>
              <span data-saas-sim-tier class="text-slate-500">(${esc(simMonthly.tierLabel)})</span>
            </div>
          </div>
        </div>

        <button type="submit" ${state.busyAction === 'superadmin-saas' ? 'disabled' : ''} class="w-full h-11 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white font-display font-bold text-xs cursor-pointer shadow-md">
          ${busyBtnContent(state, 'superadmin-saas', 'Save &amp; Publish All SaaS Settings to Landing &amp; Checkout')}
        </button>
      </form>

      <!-- Yearly Discount Vouchers Manager -->
      <div class="card-surface p-5 sm:p-6 space-y-4 border-l-4 border-l-amber-400">
        <div>
          <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Discount Vouchers Manager (Yearly Plans Only)</h3>
          <p class="text-[11px] text-slate-500 dark:text-slate-400">Create promotional discount codes strictly redeemable on Yearly Subscriptions (Monthly plans automatically reject vouchers).</p>
        </div>
        <form id="create-voucher-form" class="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Voucher Code *</label>
            <input name="code" required placeholder="e.g. YEARLY20" class="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono uppercase" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Discount % (1–80) *</label>
            <input name="discountPercent" type="number" min="1" max="80" value="20" required class="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Note / Max Uses</label>
            <input name="note" placeholder="Optional campaign note" class="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          </div>
          <button type="submit" ${state.busyAction === 'create-voucher' ? 'disabled' : ''} class="h-9 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] font-display font-extrabold text-xs cursor-pointer">
            ${busyBtnContent(state, 'create-voucher', '+ Create Yearly Voucher')}
          </button>
        </form>
        ${
          vouchers.length === 0
            ? `<p class="text-xs text-slate-500">No active yearly vouchers created yet.</p>`
            : `<div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table class="w-full text-xs text-left">
                  <thead class="bg-slate-50 dark:bg-slate-900">
                    <tr>
                      <th class="px-3 py-2 font-bold">Code</th>
                      <th class="px-3 py-2 font-bold">Discount</th>
                      <th class="px-3 py-2 font-bold">Scope</th>
                      <th class="px-3 py-2 font-bold">Uses</th>
                      <th class="px-3 py-2 font-bold">Action</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                    ${vouchers
                      .map(
                        (v) => `<tr>
                          <td class="px-3 py-2 font-mono font-bold text-[#0a2463] dark:text-amber-300">${esc(v.code)}</td>
                          <td class="px-3 py-2 font-mono font-bold text-emerald-700 dark:text-emerald-400">-${v.discountPercent}%</td>
                          <td class="px-3 py-2">Yearly Only</td>
                          <td class="px-3 py-2 font-mono">${v.usedCount}${v.maxUses ? `/${v.maxUses}` : ''}</td>
                          <td class="px-3 py-2"><button type="button" data-delete-voucher="${esc(v.id)}" class="text-red-600 hover:underline font-semibold cursor-pointer">Delete</button></td>
                        </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    </div>
  `;
}

function renderSuperAdminCustomers(state: PortalState): string {
  const overview = state.superAdminOverview;
  const rawList = overview?.customerRequests || [];
  const search = state.customerSearch.trim().toLowerCase();
  const filterStatus = state.customerFilterStatus || 'all';
  const sortBy = state.customerSortBy || 'newest';

  const filtered = rawList
    .filter((c) => {
      if (filterStatus === 'verified' && !c.paymentVerified) return false;
      if (filterStatus === 'pending' && c.paymentVerified) return false;
      if (!search) return true;
      return (
        c.schoolName.toLowerCase().includes(search) ||
        c.principalName.toLowerCase().includes(search) ||
        c.phone.toLowerCase().includes(search) ||
        c.email.toLowerCase().includes(search) ||
        c.location.toLowerCase().includes(search)
      );
    })
    .slice()
    .sort((a, b) => {
      if (sortBy === 'verified') {
        if (a.paymentVerified !== b.paymentVerified) return a.paymentVerified ? -1 : 1;
      } else if (sortBy === 'amount') {
        if (a.calculatedPrice !== b.calculatedPrice) return b.calculatedPrice - a.calculatedPrice;
      } else if (sortBy === 'students') {
        if (a.studentCount !== b.studentCount) return b.studentCount - a.studentCount;
      } else if (sortBy === 'name') {
        return a.schoolName.localeCompare(b.schoolName);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });

  const verifiedCount = rawList.filter((r) => r.paymentVerified).length;
  const unseenCount = rawList.filter((r) => !r.seenBySuperAdmin).length;

  return `
    <div class="space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Customers &amp; Subscription Requests</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Click any 1-line customer entry to view all answers in a structured table. Green rows indicate 100% verified paid orders.
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          ${
            unseenCount > 0
              ? `<button type="button" data-action="mark-customers-seen" class="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                  Mark ${unseenCount} New Seen
                </button>`
              : ''
          }
          <button type="button" data-nav-tab="schools" class="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            ${icon('arrow-left', 'w-4 h-4')}
            <span>All Schools</span>
          </button>
        </div>
      </div>

      <!-- Summary & Sort/Filter Controls -->
      <div class="card-surface p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2 text-xs">
          <span class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-200 tabular-nums">Total: ${rawList.length}</span>
          <span class="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 font-bold text-emerald-800 dark:text-emerald-300 tabular-nums">Verified Paid (Green): ${verifiedCount}</span>
          <span class="px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 font-bold text-amber-800 dark:text-amber-300 tabular-nums">Pending: ${rawList.length - verifiedCount}</span>
        </div>

        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
          <input
            type="search"
            data-action="customer-search"
            value="${esc(state.customerSearch)}"
            placeholder="Search school, principal, phone..."
            class="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-full sm:w-52"
          />
          <select data-action="customer-filter" class="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
            <option value="all" ${filterStatus === 'all' ? 'selected' : ''}>All Requests</option>
            <option value="verified" ${filterStatus === 'verified' ? 'selected' : ''}>Verified Paid Only (Green)</option>
            <option value="pending" ${filterStatus === 'pending' ? 'selected' : ''}>Pending Payment</option>
          </select>
          <select data-action="customer-sort" class="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
            <option value="newest" ${sortBy === 'newest' ? 'selected' : ''}>Sort: Newest First</option>
            <option value="verified" ${sortBy === 'verified' ? 'selected' : ''}>Sort: Verified Paid First</option>
            <option value="amount" ${sortBy === 'amount' ? 'selected' : ''}>Sort: Highest Fee</option>
            <option value="students" ${sortBy === 'students' ? 'selected' : ''}>Sort: Largest Students</option>
            <option value="name" ${sortBy === 'name' ? 'selected' : ''}>Sort: School A–Z</option>
          </select>
        </div>
      </div>

      ${
        filtered.length === 0
          ? `<div class="card-surface p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No customer subscription requests found yet. When a school fills and sends the /subscribe form, it appears here automatically.
            </div>`
          : `<div class="space-y-2">
              ${filtered
                .map((c) => {
                  const isExpanded = state.expandedCustomerId === c.id;
                  const hasPhone = Boolean(c.phone && c.phone.trim());
                  const dateShort = c.createdAt.slice(0, 10);
                  const payMethodLabel =
                    c.paymentMethod === 'bank_raast'
                      ? c.bankUsed
                        ? `Pakistani Bank / Wallet (${c.bankUsed})`
                        : 'Pakistani Bank / Raast / Wallet'
                      : 'Direct Inquiry (Receipt Pending)';

                  return `
                    <div class="rounded-2xl border overflow-hidden transition-colors ${
                      c.paymentVerified
                        ? 'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-400 dark:border-emerald-700'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                    }">
                      <!-- Compact 1-Line Row -->
                      <button
                        type="button"
                        data-toggle-customer="${esc(c.id)}"
                        class="w-full px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                      >
                        <div class="flex items-center gap-2.5 min-w-0 flex-1">
                          <span class="w-2.5 h-2.5 rounded-full shrink-0 ${c.paymentVerified ? 'bg-emerald-500' : !c.seenBySuperAdmin ? 'bg-amber-500' : 'bg-slate-400'}"></span>
                          <span class="font-display text-xs sm:text-sm font-bold truncate ${c.paymentVerified ? 'text-emerald-950 dark:text-emerald-100' : 'text-slate-900 dark:text-white'}">
                            ${esc(c.schoolName)}
                          </span>
                          <span class="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 truncate">· ${esc(c.principalName)}</span>
                          ${c.includeHxAI ? '<span class="px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-200 text-[9px] font-bold">+HxAI</span>' : ''}
                          ${c.receiptImageUrl ? '<span class="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-200 text-[9px] font-bold">Receipt</span>' : ''}
                        </div>

                        <div class="flex items-center gap-2 shrink-0">
                          <span class="hidden md:inline font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                            ${c.planType.toUpperCase()} · Rs. ${c.calculatedPrice.toLocaleString()}
                          </span>
                          <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            c.paymentVerified
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200'
                          }">
                            ${c.paymentVerified ? 'Paid Verified' : 'Pending'}
                          </span>
                          <span class="hidden sm:inline font-mono text-[11px] text-slate-400">${esc(dateShort)}</span>
                          <span class="text-slate-500 dark:text-slate-300 text-xs font-bold">${isExpanded ? '▾' : '▸'}</span>
                        </div>
                      </button>

                      <!-- Tabular Answers Drawer -->
                      ${
                        isExpanded
                          ? `<div class="border-t ${c.paymentVerified ? 'border-emerald-300 dark:border-emerald-800' : 'border-slate-200 dark:border-slate-800'} bg-white dark:bg-slate-950 p-3.5 sm:p-5 space-y-4">
                              <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                                <table class="w-full text-xs text-left">
                                  <thead class="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
                                    <tr>
                                      <th class="px-3.5 py-2.5 font-display font-bold text-slate-600 dark:text-slate-300 w-44 sm:w-56">Field</th>
                                      <th class="px-3.5 py-2.5 font-display font-bold text-slate-600 dark:text-slate-300">Submitted Answer</th>
                                    </tr>
                                  </thead>
                                  <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
                                    <tr>
                                      <td class="px-3.5 py-2.5 font-semibold text-slate-500 dark:text-slate-400">School / Academy Name</td>
                                      <td class="px-3.5 py-2.5 font-bold text-slate-900 dark:text-white">${esc(c.schoolName)}</td>
                                    </tr>
                                    <tr>
                                      <td class="px-3.5 py-2.5 font-semibold text-slate-500 dark:text-slate-400">Principal / Owner Name</td>
                                      <td class="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white">${esc(c.principalName)}</td>
                                    </tr>
                                    <tr>
                                      <td class="px-3.5 py-2.5 font-semibold text-slate-500 dark:text-slate-400">Official Email</td>
                                      <td class="px-3.5 py-2.5 font-mono break-all">
                                        <a href="mailto:${encodeURIComponent(c.email)}" class="text-[#0a2463] dark:text-amber-300 hover:underline inline-flex items-center gap-1.5">
                                          ${emailAppLogoSvg('w-4 h-4 shrink-0')}
                                          <span>${esc(c.email)}</span>
                                        </a>
                                      </td>
                                    </tr>
                                    <tr>
                                      <td class="px-3.5 py-2.5 font-semibold text-slate-500 dark:text-slate-400">WhatsApp / Phone Number</td>
                                      <td class="px-3.5 py-2.5">
                                        <span class="font-mono font-bold text-slate-900 dark:text-white">${esc(c.phone)}</span>
                                      </td>
                                    </tr>
                                    <tr>
                                      <td class="px-3.5 py-2.5 font-semibold text-slate-500 dark:text-slate-400">City &amp; Address</td>
                                      <td class="px-3.5 py-2.5 text-slate-800 dark:text-slate-200">${esc(c.location)}</td>
                                    </tr>
                                    <tr>
                                      <td class="px-3.5 py-2.5 font-semibold text-slate-500 dark:text-slate-400">Campus Size (Billable Users)</td>
                                      <td class="px-3.5 py-2.5 font-mono font-semibold text-slate-900 dark:text-white tabular-nums">${(c.studentCount + c.teacherCount).toLocaleString()} Total Users (${c.studentCount.toLocaleString()} Students + ${c.teacherCount.toLocaleString()} Teachers)</td>
                                    </tr>
                                    <tr>
                                      <td class="px-3.5 py-2.5 font-semibold text-slate-500 dark:text-slate-400">Plan &amp; Quoted Amount</td>
                                      <td class="px-3.5 py-2.5 font-mono font-bold text-[#0a2463] dark:text-amber-300 tabular-nums">
                                        ${c.planType.toUpperCase()} · Rs. ${c.calculatedPrice.toLocaleString()} (${esc(c.tierLabel)}) ${c.includeHxAI ? '· Includes HxAI Add-on' : ''}
                                      </td>
                                    </tr>
                                    <tr>
                                      <td class="px-3.5 py-2.5 font-semibold text-slate-500 dark:text-slate-400">Payment Method &amp; TRX</td>
                                      <td class="px-3.5 py-2.5">
                                        <span class="font-semibold">${esc(payMethodLabel)}</span>
                                        ${c.customBankName ? ` · Bank: <span class="font-bold text-emerald-700 dark:text-emerald-300">${esc(c.customBankName)}</span>` : ''}
                                        ${c.paymentReference ? ` · TRX: <span class="font-mono font-bold select-all">${esc(c.paymentReference)}</span>` : ''}
                                        ${c.scannedReceiptData ? `<span class="block text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">Computerized Scan: ${esc(c.scannedReceiptData.scannedTid)} · ${esc(c.scannedReceiptData.detectedBank)} · Rs. ${c.scannedReceiptData.matchedAmount.toLocaleString()} (${esc(c.scannedReceiptData.scannedAt)})</span>` : ''}
                                        <span class="ml-2 px-2 py-0.5 rounded text-[10px] font-bold ${c.paymentVerified ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200'}">
                                          ${c.paymentVerified ? '100% VERIFIED PAID' : 'NOT VERIFIED'}
                                        </span>
                                      </td>
                                    </tr>
                                    <tr>
                                      <td class="px-3.5 py-2.5 font-semibold text-slate-500 dark:text-slate-400">Payment Receipt Screenshot</td>
                                      <td class="px-3.5 py-2.5">
                                        ${
                                          c.receiptImageUrl
                                            ? `<div class="flex items-center gap-3">
                                                <button type="button" data-preview-receipt="${esc(c.receiptImageUrl)}" class="group rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0">
                                                  <img src="${esc(c.receiptImageUrl)}" alt="Receipt Screenshot" class="h-16 w-24 object-cover group-hover:opacity-90" />
                                                </button>
                                                <button type="button" data-preview-receipt="${esc(c.receiptImageUrl)}" class="h-8 px-3 rounded-lg border border-blue-200 dark:border-blue-800 text-[#0a2463] dark:text-amber-300 text-[11px] font-bold cursor-pointer">
                                                  Open Full Screenshot
                                                </button>
                                              </div>`
                                            : `<span class="text-slate-400">No screenshot uploaded yet</span>`
                                        }
                                      </td>
                                    </tr>
                                    <tr>
                                      <td class="px-3.5 py-2.5 font-semibold text-slate-500 dark:text-slate-400">Selected Modules</td>
                                      <td class="px-3.5 py-2.5 text-slate-700 dark:text-slate-300">${c.selectedModules.length > 0 ? esc(c.selectedModules.join(' · ')) : 'Standard Full Suite'}</td>
                                    </tr>
                                    <tr>
                                      <td class="px-3.5 py-2.5 font-semibold text-slate-500 dark:text-slate-400">Custom Requirements</td>
                                      <td class="px-3.5 py-2.5 text-slate-700 dark:text-slate-300">${c.notes ? esc(c.notes) : '—'}</td>
                                    </tr>
                                    <tr>
                                      <td class="px-3.5 py-2.5 font-semibold text-slate-500 dark:text-slate-400">Submitted At</td>
                                      <td class="px-3.5 py-2.5 font-mono text-slate-500 dark:text-slate-400">${esc(new Date(c.createdAt).toLocaleString())}</td>
                                    </tr>
                                  </tbody>
                                </table>
                              </div>

                              <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <div class="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    data-customer-verify="${esc(c.id)}"
                                    data-next-verified="${c.paymentVerified ? 'false' : 'true'}"
                                    class="h-9 px-3 rounded-xl text-xs font-bold cursor-pointer ${
                                      c.paymentVerified
                                        ? 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                    }"
                                  >
                                    ${c.paymentVerified ? 'Mark Unverified' : '✓ Mark Payment Verified (Green)'}
                                  </button>
                                  <button
                                    type="button"
                                    data-provision-from-customer="${esc(c.id)}"
                                    class="h-9 px-3 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold cursor-pointer"
                                  >
                                    ${c.provisionedSchoolId ? 'School Created · Open Form' : '+ Create School Account'}
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  data-delete-customer="${esc(c.id)}"
                                  class="h-9 px-3 rounded-xl border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold cursor-pointer"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>`
                          : ''
                      }
                    </div>
                  `;
                })
                .join('')}
            </div>`
      }
      ${
        state.previewReceiptImageUrl
          ? `<div class="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
              <div class="w-full max-w-xl card-surface p-4 space-y-3">
                <div class="flex items-center justify-between">
                  <h4 class="font-display text-sm font-bold text-slate-900 dark:text-white">Payment Receipt Screenshot</h4>
                  <button type="button" data-action="close-receipt-preview" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer">${icon('close', 'w-4 h-4')}</button>
                </div>
                <img src="${esc(state.previewReceiptImageUrl)}" alt="Receipt Preview" class="w-full max-h-[70vh] object-contain rounded-xl bg-slate-100 dark:bg-slate-900" />
              </div>
            </div>`
          : ''
      }
    </div>
  `;
}

function renderSuperAdminFirebaseControl(state: PortalState, schools: SchoolTenant[]): string {
  const quota: PlatformQuotaOverview | undefined = state.superAdminOverview?.platformQuota;
  const externalCount = schools.filter(
    (s) =>
      (s.cloudDbConfig?.enabled && s.cloudDbConfig?.provider !== 'platform') ||
      (s.customFirebaseConfig?.enabled && s.customFirebaseConfig?.projectId)
  ).length;
  const totalUsedMb = quota?.totalUsedMb ?? 0;
  const platformLimitMb = quota?.platformLimitMb ?? 2048;
  const platformPct = quota?.usedPct ?? 0;
  const providerLabels: Record<CloudDbProvider, string> = {
    platform: 'Platform Default (Cloudflare DO SQLite)',
    firebase: 'Google Firebase Firestore',
    supabase: 'Supabase PostgreSQL REST',
    cloudflare: 'Cloudflare Worker / D1',
    custom_postgres: 'Custom Hosting / PostgreSQL',
  };

  return `
    <div class="space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Multi-Cloud School Databases &amp; Platform Storage Quota</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Choose any database provider per school (<strong>Firebase</strong>, <strong>Supabase</strong>, <strong>Cloudflare D1</strong>, or <strong>Custom PostgreSQL</strong>), enter credentials, and click <strong>Migrate / Shift School Data</strong> directly without touching code.
          </p>
        </div>
        <button type="button" data-nav-tab="schools" class="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
          ${icon('arrow-left', 'w-4 h-4')}
          <span>All Schools</span>
        </button>
      </div>

      <!-- Global Platform Storage Bar -->
      <div class="card-surface p-4 sm:p-5 space-y-2.5 border-l-4 border-l-[#0a2463]">
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span class="font-display text-sm font-bold text-slate-900 dark:text-white">School data allocation</span>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">${externalCount} / ${schools.length} schools shifted to dedicated cloud DBs · ${quota?.totalRecords ?? 0} total platform records</p>
          </div>
          <span class="font-mono text-sm font-extrabold ${platformPct >= 90 ? 'text-red-600' : 'text-[#0a2463] dark:text-amber-300'}">${totalUsedMb} MiB / ${platformLimitMb} MiB (${platformPct}%)</span>
        </div>
        <div class="h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div class="h-full ${platformPct >= 90 ? 'bg-red-600' : platformPct >= 70 ? 'bg-amber-500' : 'bg-emerald-600'} rounded-full" style="width:${Math.min(100, Math.max(2, platformPct))}%"></div>
        </div>
      </div>
      ${storageControl(state)}

      <div class="space-y-4">
        ${
          schools.length === 0
            ? `<div class="card-surface p-8 text-center text-xs text-slate-500">No schools registered yet. Use Add School to create one.</div>`
            : schools
                .map((s) => {
                  const db: SchoolCloudDbConfig = s.cloudDbConfig || {
                    provider: s.customFirebaseConfig?.enabled ? 'firebase' : 'platform',
                    enabled: Boolean(s.customFirebaseConfig?.enabled),
                    ownerEmail: s.customFirebaseConfig?.ownerEmail,
                    projectId: s.customFirebaseConfig?.projectId,
                    apiKey: s.customFirebaseConfig?.apiKey,
                    appId: s.customFirebaseConfig?.appId,
                    authDomain: s.customFirebaseConfig?.authDomain,
                    firestoreDatabaseId: s.customFirebaseConfig?.firestoreDatabaseId,
                  };
                  const activeProvider: CloudDbProvider = db.provider || 'platform';
                  const schoolUsage = quota?.schoolBreakdown?.find((b) => b.schoolId === s.id);
                  const limitMb = s.storageLimitMb ?? schoolUsage?.limitMb ?? 250;
                  const usedMb = schoolUsage?.usedMb ?? 0;
                  const usedPct = schoolUsage?.usedPct ?? 0;

                  return `
                <div class="card-surface p-5 space-y-3.5 border ${activeProvider !== 'platform' && db.enabled ? 'border-emerald-300 dark:border-emerald-800' : 'border-slate-200 dark:border-slate-800'}">
                  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-2">
                        <h3 class="font-display text-base font-bold text-slate-900 dark:text-white truncate">${esc(s.name)}</h3>
                        <span class="font-mono text-[11px] text-slate-500">${esc(s.code)}</span>
                        <span class="px-2 py-0.5 rounded text-[10px] font-bold ${activeProvider !== 'platform' && db.enabled ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}">
                          ${esc(providerLabels[activeProvider])}
                        </span>
                        <span class="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] font-bold">${usedMb} MiB / ${limitMb} MiB (${usedPct}%)</span>
                      </div>
                      <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Admin ID: <strong class="font-mono">${esc(s.adminId)}</strong> · Students: <strong>${s.studentCount ?? 0}</strong> · Teachers: <strong>${s.teacherCount ?? 0}</strong>${db.migratedAt ? ` · Last Shifted: <span class="font-mono">${esc(db.migratedAt.slice(0, 19).replace('T', ' '))}</span>` : ''}
                      </p>
                      ${db.lastMigrationSummary ? `<p class="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 mt-0.5">${esc(db.lastMigrationSummary)}</p>` : ''}
                    </div>
                    <div class="flex flex-wrap items-center gap-2 shrink-0">
                      ${
                        activeProvider !== 'platform'
                          ? `<button type="button" data-sa-clouddb-migrate="${esc(s.id)}" ${state.busyAction === `sa-clouddb-migrate-${s.id}` ? 'disabled' : ''} class="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                              ${busyBtnContent(state, `sa-clouddb-migrate-${s.id}`, 'Migrate / Shift Data Now')}
                            </button>`
                          : ''
                      }
                    </div>
                  </div>

                  <form data-sa-clouddb-form="${esc(s.id)}" class="space-y-3">
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Database Provider *</label>
                        <select name="provider" data-sa-clouddb-provider="${esc(s.id)}" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold">
                          <option value="platform" ${activeProvider === 'platform' ? 'selected' : ''}>Platform Default (Cloudflare DO)</option>
                          <option value="firebase" ${activeProvider === 'firebase' ? 'selected' : ''}>Firebase (Firestore)</option>
                          <option value="supabase" ${activeProvider === 'supabase' ? 'selected' : ''}>Supabase (PostgreSQL)</option>
                          <option value="cloudflare" ${activeProvider === 'cloudflare' ? 'selected' : ''}>Cloudflare (Worker / D1)</option>
                          <option value="custom_postgres" ${activeProvider === 'custom_postgres' ? 'selected' : ''}>Custom Hosting / PostgreSQL</option>
                        </select>
                      </div>
                      <div>
                        <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Campus Storage Limit (MB)</label>
                        <input name="storageLimitMb" type="number" min="10" max="5000" value="${limitMb}" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                      </div>
                      <div>
                        <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Owner Email (Optional)</label>
                        <input name="ownerEmail" type="email" value="${esc(db.ownerEmail || s.adminEmail || '')}" placeholder="owner@gmail.com" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                      </div>
                    </div>

                    <!-- Firebase Fields -->
                    <div data-provider-fields="${esc(s.id)}-firebase" class="${activeProvider === 'firebase' ? '' : 'hidden'} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 p-3 rounded-xl bg-amber-50/40 dark:bg-slate-900/60 border border-amber-200 dark:border-slate-700">
                      <div>
                        <label class="block text-[11px] font-semibold mb-1">Firebase Project ID *</label>
                        <input name="projectId" value="${esc(db.projectId || '')}" placeholder="school-firebase-id" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                      </div>
                      <div>
                        <label class="block text-[11px] font-semibold mb-1">Web API Key</label>
                        <input name="apiKey" value="${esc(db.apiKey || '')}" placeholder="AIzaSy..." class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                      </div>
                      <div>
                        <label class="block text-[11px] font-semibold mb-1">Firebase App ID</label>
                        <input name="appId" value="${esc(db.appId || '')}" placeholder="1:123:web:..." class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                      </div>
                      <div>
                        <label class="block text-[11px] font-semibold mb-1">Auth Domain</label>
                        <input name="authDomain" value="${esc(db.authDomain || '')}" placeholder="project.firebaseapp.com" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                      </div>
                      <div>
                        <label class="block text-[11px] font-semibold mb-1">Firestore DB ID</label>
                        <input name="firestoreDatabaseId" value="${esc(db.firestoreDatabaseId || '')}" placeholder="(default)" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                      </div>
                    </div>

                    <!-- Supabase Fields -->
                    <div data-provider-fields="${esc(s.id)}-supabase" class="${activeProvider === 'supabase' ? '' : 'hidden'} grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-emerald-50/40 dark:bg-slate-900/60 border border-emerald-200 dark:border-slate-700">
                      <div>
                        <label class="block text-[11px] font-semibold mb-1">Supabase Project URL *</label>
                        <input name="supabaseUrl" value="${esc(db.supabaseUrl || '')}" placeholder="https://xyz.supabase.co" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                      </div>
                      <div>
                        <label class="block text-[11px] font-semibold mb-1">Supabase Anon Key</label>
                        <input name="supabaseAnonKey" value="${esc(db.supabaseAnonKey || '')}" placeholder="eyJhbGci..." class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                      </div>
                      <div>
                        <label class="block text-[11px] font-semibold mb-1">Service Role Key *</label>
                        <input name="supabaseServiceKey" value="${esc(db.supabaseServiceKey || '')}" placeholder="eyJhbGci..." class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                      </div>
                    </div>

                    <!-- Cloudflare D1 Fields -->
                    <div data-provider-fields="${esc(s.id)}-cloudflare" class="${activeProvider === 'cloudflare' ? '' : 'hidden'} grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-sky-50/40 dark:bg-slate-900/60 border border-sky-200 dark:border-slate-700">
                      <div>
                        <label class="block text-[11px] font-semibold mb-1">Cloudflare Account ID</label>
                        <input name="cloudflareAccountId" value="${esc(db.cloudflareAccountId || '')}" placeholder="32-char Account ID" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                      </div>
                      <div>
                        <label class="block text-[11px] font-semibold mb-1">D1 Database ID</label>
                        <input name="cloudflareD1DatabaseId" value="${esc(db.cloudflareD1DatabaseId || '')}" placeholder="UUID" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                      </div>
                      <div>
                        <label class="block text-[11px] font-semibold mb-1">Cloudflare API Token</label>
                        <input name="cloudflareApiToken" value="${esc(db.cloudflareApiToken || '')}" placeholder="Bearer Token" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                      </div>
                      <div>
                        <label class="block text-[11px] font-semibold mb-1">Custom Sync Worker URL</label>
                        <input name="cloudflareWorkerUrl" value="${esc(db.cloudflareWorkerUrl || '')}" placeholder="https://school-sync.workers.dev" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                      </div>
                    </div>

                    <!-- Custom Hosting / Postgres Fields -->
                    <div data-provider-fields="${esc(s.id)}-custom_postgres" class="${activeProvider === 'custom_postgres' ? '' : 'hidden'} grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-violet-50/40 dark:bg-slate-900/60 border border-violet-200 dark:border-slate-700">
                      <div class="sm:col-span-2">
                        <label class="block text-[11px] font-semibold mb-1">PostgreSQL / REST Sync Endpoint / DSN *</label>
                        <input name="connectionString" value="${esc(db.connectionString || '')}" placeholder="postgresql://user:pass@host:5432/db or https://api.host/sync" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                      </div>
                      <div>
                        <label class="block text-[11px] font-semibold mb-1">Database Name</label>
                        <input name="dbName" value="${esc(db.dbName || '')}" placeholder="school_db" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                      </div>
                    </div>

                    <div class="flex flex-wrap items-center gap-2">
                      <button type="submit" ${state.busyAction === `sa-clouddb-save-${s.id}` ? 'disabled' : ''} class="h-9 px-4 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold cursor-pointer">
                        ${busyBtnContent(state, `sa-clouddb-save-${s.id}`, 'Save Provider &amp; Storage Config')}
                      </button>
                      ${
                        activeProvider !== 'platform'
                          ? `<button type="button" data-sa-clouddb-reset="${esc(s.id)}" class="h-9 px-3 rounded-xl border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 text-xs font-semibold cursor-pointer">Reset to Platform</button>`
                          : ''
                      }
                    </div>
                  </form>
                </div>`;
                })
                .join('')
        }
      </div>
    </div>
  `;
}

function renderSuperAdminBrevoControl(state: PortalState): string {
  const overview = state.superAdminOverview;
  const otpBypass = Boolean(overview?.otpBypassEnabled);
  const brevo = overview?.brevoStatus;

  return `
    <div class="max-w-3xl space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Brevo Configuration &amp; API Settings</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Configure your Brevo API Key and verified Sender Email for live transactional Emails &amp; 6-digit OTPs.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" data-nav-tab="messaging" class="h-9 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            ${icon('send', 'w-3.5 h-3.5')}
            <span>Go to Email &amp; OTP</span>
          </button>
          <button type="button" data-nav-tab="schools" class="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            ${icon('arrow-left', 'w-4 h-4')}
            <span>All Schools</span>
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div class="card-surface p-4 border-l-4 ${brevo?.configured ? 'border-l-emerald-500' : 'border-l-amber-500'}">
          <span class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Transactional Email &amp; OTP</span>
          <p class="font-display text-sm font-bold mt-1 ${brevo?.configured ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}">
            ${brevo?.configured ? 'Live Connected' : 'API Key Needed'}
          </p>
          <p class="text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate mt-0.5">${esc(brevo?.senderEmail || 'No sender set')}</p>
        </div>
        <div class="card-surface p-4 border-l-4 border-l-indigo-500">
          <span class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Active Brevo API Key</span>
          <p class="font-mono text-sm font-bold text-slate-900 dark:text-white mt-1">${esc(brevo?.maskedApiKey || 'Not configured')}</p>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Sender Name: ${esc(brevo?.senderName || 'MarkIt Campus')}</p>
        </div>
      </div>

      <form id="superadmin-brevo-config-form" class="card-surface p-5 space-y-3.5 border-l-4 border-l-[#0a2463] text-xs">
        <div>
          <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Brevo API Key &amp; Sender Details</h3>
          <p class="text-[11px] text-slate-500 dark:text-slate-400">Saves directly to <code class="font-mono">/brevo.config.json</code> &amp; persistent storage immediately.</p>
        </div>
        <div class="space-y-2.5">
          <div>
            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">Brevo API Key (leave blank to keep existing key)</label>
            <input name="apiKey" type="password" autocomplete="off" placeholder="${brevo?.maskedApiKey ? `Saved (${esc(brevo.maskedApiKey)}) — enter new only to replace` : 'Paste Brevo xkeysib-... API Key'}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">Verified Sender Email *</label>
              <input name="senderEmail" type="email" value="${esc(brevo?.senderEmail || '')}" placeholder="verified@gmail.com" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">Sender Display Name</label>
              <input name="senderName" value="${esc(brevo?.senderName || 'MarkIt Campus')}" placeholder="MarkIt Campus" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
          </div>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button type="submit" ${state.busyAction === 'brevo-config' ? 'disabled' : ''} class="h-10 px-5 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold cursor-pointer">
            ${busyBtnContent(state, 'brevo-config', 'Save Brevo Configuration')}
          </button>
          <button type="button" data-action="toggle-otp-bypass" data-next-bypass="${otpBypass ? 'false' : 'true'}" class="h-10 px-4 rounded-xl text-xs font-bold cursor-pointer ${
            otpBypass ? 'bg-amber-400 text-[#071947]' : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
          }">
            ${otpBypass ? 'OTP Bypass: ON (Click to Require OTP)' : 'OTP Verification: ON (Click to Bypass)'}
          </button>
        </div>
      </form>
    </div>
  `;
}

function renderSuperAdminEmailOtpControl(state: PortalState): string {
  const overview = state.superAdminOverview;
  const otpBypass = Boolean(overview?.otpBypassEnabled);
  const brevo = overview?.brevoStatus;
  const emailLogs = overview?.emailLogs || [];
  const demoReqs = overview?.demoRequests || [];

  return `
    <div class="space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Email Dispatch &amp; Live OTP Control</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Send emails to any recipient via Brevo, test live 6-digit OTP delivery, and approve Demo OTP requests.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" data-action="toggle-otp-bypass" data-next-bypass="${otpBypass ? 'false' : 'true'}" class="h-9 px-3.5 rounded-xl text-xs font-bold cursor-pointer ${
            otpBypass ? 'bg-amber-400 text-[#071947]' : 'bg-[#0a2463] text-white'
          }">
            ${otpBypass ? 'OTP Bypass: ON (Click to Require OTP)' : 'OTP Required: ON (Click to Bypass)'}
          </button>
          <button type="button" data-nav-tab="brevo" class="h-9 px-3.5 rounded-xl border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            ${icon('key', 'w-3.5 h-3.5')}
            <span>Brevo Config</span>
          </button>
          <button type="button" data-nav-tab="schools" class="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            ${icon('arrow-left', 'w-4 h-4')}
            <span>All Schools</span>
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <!-- Section 1: Live Email Dispatch & Log -->
        <div class="card-surface p-5 space-y-3 border-l-4 border-l-indigo-600 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Send Email (Live Brevo)</h3>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">
                Sender: <strong class="font-mono">${esc(brevo?.senderEmail || 'Not configured')}</strong>
              </p>
            </div>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold ${brevo?.configured ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-amber-100 text-amber-900'}">${brevo?.configured ? 'Brevo Live' : 'Key Needed'}</span>
          </div>
          <form id="superadmin-custom-email-form" class="space-y-2.5">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input name="toEmail" type="email" required placeholder="Recipient email (any email)..." class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
              <input name="recipientName" placeholder="Recipient name (optional)" class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <input name="customSubject" placeholder="Email Subject (optional)" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            <textarea name="customMessage" rows="3" required placeholder="Write message to send via Brevo..." class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"></textarea>
            <button type="submit" ${state.busyAction === 'custom-email' ? 'disabled' : ''} class="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer">
              ${busyBtnContent(state, 'custom-email', 'Send Email Now (Brevo)')}
            </button>
          </form>
          ${
            emailLogs.length > 0
              ? `<div class="pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-1.5 max-h-48 overflow-y-auto">
                  <div class="flex items-center justify-between gap-2">
                    <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Sent Email Log (${emailLogs.length})</span>
                    <button type="button" data-action="clear-all-email-logs" class="text-[10px] font-bold text-red-600 hover:text-red-700 hover:underline cursor-pointer">Clear All</button>
                  </div>
                  ${emailLogs
                    .slice(0, 8)
                    .map(
                      (el) => `
                    <div class="flex items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900">
                      <div class="min-w-0 flex-1">
                        <span class="font-mono font-semibold truncate block">${esc(el.toEmail)}</span>
                        <span class="text-[10px] text-slate-500 truncate block">${esc(el.subject)}${el.deliveryNote ? ` · ${esc(el.deliveryNote)}` : ''}</span>
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0">
                        <span class="px-1.5 py-0.5 rounded text-[9px] font-bold ${el.deliveredLive ? 'bg-emerald-600 text-white' : 'bg-amber-200 text-amber-950'}">${el.deliveredLive ? 'Live Sent' : 'Outbox'}</span>
                        <button type="button" data-delete-email-id="${esc(el.id)}" class="w-6 h-6 rounded-md border border-slate-300 dark:border-slate-700 hover:border-red-500 text-slate-500 hover:text-red-600 flex items-center justify-center cursor-pointer" title="Delete Email Log">&times;</button>
                      </div>
                    </div>`
                    )
                    .join('')}
                </div>`
              : `<p class="text-[11px] text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">No emails dispatched yet in this session.</p>`
          }
        </div>

        <!-- Section 2: OTP Testing & Demo OTP Approvals -->
        <div class="space-y-4">
          <form id="superadmin-brevo-test-otp-form" class="card-surface p-5 space-y-3 border-l-4 border-l-amber-500 text-xs">
            <div>
              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Live OTP Verification Tester</h3>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">Send a test 6-digit OTP email via Brevo to verify inbox delivery right away.</p>
            </div>
            <div class="flex flex-col sm:flex-row gap-2">
              <input name="toEmail" type="email" required value="${esc(brevo?.senderEmail || '')}" placeholder="Enter email to receive 6-digit OTP..." class="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
              <button type="submit" ${state.busyAction === 'brevo-test' ? 'disabled' : ''} class="h-10 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-[#071947] text-xs font-extrabold cursor-pointer shrink-0">
                ${busyBtnContent(state, 'brevo-test', 'Send Test OTP Email')}
              </button>
            </div>
          </form>

          <div class="card-surface p-5 space-y-3 border-l-4 border-l-[#0a2463] text-xs">
            <div>
              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Demo OTP Requests &amp; Approvals (${demoReqs.length})</h3>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">Approve requests to automatically email Password + 6-digit Verification OTP via Brevo.</p>
            </div>
            ${
              demoReqs.length === 0
                ? `<p class="text-xs text-slate-500 p-3 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">No pending demo OTP requests. Requests submitted from /demo appear here.</p>`
                : `<div class="space-y-2 max-h-52 overflow-y-auto pr-1">
                    ${demoReqs
                      .map(
                        (dr) => `
                      <div class="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-xs space-y-2">
                        <div class="flex flex-wrap items-center justify-between gap-1.5">
                          <div class="min-w-0">
                            <strong class="block text-slate-900 dark:text-white truncate">${esc(dr.email)}</strong>
                            <span class="text-[10px] text-slate-500">${esc(dr.schoolName || 'Interactive Demo')} · OTP via Email</span>
                          </div>
                          <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            dr.status === 'approved'
                              ? 'bg-emerald-600 text-white'
                              : dr.status === 'rejected' || dr.status === 'expired'
                              ? 'bg-red-600 text-white'
                              : 'bg-amber-400 text-[#071947]'
                          }">${esc(dr.status)}</span>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5">
                          ${
                            dr.status === 'pending' || dr.status === 'rejected'
                              ? `<select data-demo-approve-days="${esc(dr.id)}" class="h-7 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]">
                                  <option value="1">1 Day</option>
                                  <option value="2">2 Days</option>
                                  <option value="3" selected>3 Days</option>
                                </select>
                                <button type="button" data-demo-action="approve" data-demo-id="${esc(dr.id)}" class="h-7 px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer">✓ Approve &amp; Send OTP</button>
                                <button type="button" data-demo-action="reject" data-demo-id="${esc(dr.id)}" class="h-7 px-2 rounded-lg border border-red-300 text-red-600 text-[11px] font-bold cursor-pointer">Reject</button>`
                              : `<input type="number" min="1" max="90" value="${dr.extensionRequestedDays || 3}" data-demo-extend-days="${esc(dr.id)}" class="w-16 h-7 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] font-mono" />
                                <button type="button" data-demo-action="extend" data-demo-id="${esc(dr.id)}" class="h-7 px-2.5 rounded-lg bg-[#0a2463] text-white text-[11px] font-bold cursor-pointer">+ Extend &amp; Send OTP</button>`
                          }
                          <button type="button" data-demo-delete="${esc(dr.id)}" class="h-7 px-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500 text-[11px] cursor-pointer ml-auto">Remove</button>
                        </div>
                      </div>`
                      )
                      .join('')}
                  </div>`
            }
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderSuperAdminContent(state: PortalState): string {
  const overview = state.superAdminOverview;
  const schools = overview?.schools || [];
  const totals = overview?.totals || {
    totalSchools: schools.length,
    activeSchools: schools.length,
    lockedSchools: 0,
    expiredSchools: 0,
    totalTeachers: 0,
    totalStudents: 0,
  };

  if (state.superAdminTab === 'customers') {
    return renderSuperAdminCustomers(state);
  }

  if (state.superAdminTab === 'brevo') {
    return renderSuperAdminBrevoControl(state);
  }

  if (state.superAdminTab === 'messaging') {
    return renderSuperAdminEmailOtpControl(state);
  }

  if (state.superAdminTab === 'firebase') {
    return renderSuperAdminFirebaseControl(state, schools);
  }

  if (state.superAdminTab === 'saas') {
    return renderSuperAdminSaasControl(state);
  }

  if (state.superAdminTab === 'hxai') {
    return renderSuperAdminHxAIControl(state, schools);
  }

  if (state.superAdminTab === 'account') {
    const acct = overview?.superAdminAccount || {
      id: state.currentUser.id,
      name: state.currentUser.name,
      rechargePhone: '+92 300 0000000',
      contactEmail: DEFAULT_SAAS_LANDING_CONFIG.contactEmail,
      rechargeMessage:
        'Please contact Admin on WhatsApp/Call to recharge and reactivate your school portal subscription.',
    };
    const rechargePhone = acct.rechargePhone || '+92 300 0000000';
    const contactEmail = acct.contactEmail || DEFAULT_SAAS_LANDING_CONFIG.contactEmail;
    const rechargeMessage =
      acct.rechargeMessage ||
      'Please contact Admin on WhatsApp/Call to recharge and reactivate your school portal subscription.';

    return `
      <div class="max-w-2xl space-y-5">
        <div class="flex items-center justify-between gap-3">
          <div>
            <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Admin ID, Password &amp; Recharge Contact</h2>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Manage your credentials and configure the WhatsApp/Phone recharge number, contact email &amp; notice displayed when any school is locked.</p>
          </div>
          <button type="button" data-nav-tab="schools" class="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
            ${icon('arrow-left', 'w-4 h-4')}
            <span>All Schools</span>
          </button>
        </div>

        <div class="card-surface p-5 flex items-center gap-3.5">
          <div class="w-11 h-11 rounded-full bg-[#0a2463] text-amber-400 font-display font-bold text-sm flex items-center justify-center shrink-0">
            ${icon('key', 'w-5 h-5')}
          </div>
          <div class="min-w-0">
            <p class="text-sm font-bold text-slate-900 dark:text-white truncate">${esc(acct.name)}</p>
            <p class="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">Active ID: <strong class="text-[#0a2463] dark:text-amber-300">${esc(acct.id)}</strong> · Phone: <strong class="text-emerald-700 dark:text-emerald-400">${esc(rechargePhone)}</strong></p>
          </div>
        </div>

        <!-- Admin Recharge Number, Contact Email, Lock Message & Printable Notice -->
        <form id="superadmin-recharge-form" class="card-surface p-6 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Recharge Contact Number, Email &amp; Lock Screen Message</h3>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">Connected globally across Contact section, Subscription Checkout, and school Lock Screens.</p>
            </div>
            <button type="button" data-action="preview-recharge-pdf" class="h-9 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
              ${icon('download', 'w-3.5 h-3.5')}
              <span>Print / PDF Notice</span>
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Admin WhatsApp / Recharge Number *</label>
              <input name="rechargePhone" required minlength="5" value="${esc(rechargePhone)}" placeholder="e.g. +92 300 1234567" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Public Admin Contact Email *</label>
              <input name="contactEmail" type="email" required value="${esc(contactEmail)}" placeholder="admin@schoolmarkaz.com" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Recharge / Renewal Message Shown on Lock Screen *</label>
            <textarea name="rechargeMessage" rows="3" required minlength="5" placeholder="Enter recharge instructions..." class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs leading-relaxed">${esc(rechargeMessage)}</textarea>
          </div>

          <div class="space-y-1.5">
            <span class="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">Quick Message Suggestions (Click to Fill):</span>
            <div class="flex flex-wrap gap-1.5">
              <button type="button" data-recharge-suggestion="Aap ki school subscription expire ho chuki hai. Portal dubara kholne ke liye neeche diye gaye number par JazzCash/EasyPaisa ya Bank Transfer kar ke receipt WhatsApp karein." class="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-[#0a2463] text-[11px] cursor-pointer">Roman Urdu (Payment)</button>
              <button type="button" data-recharge-suggestion="Your school subscription period has completed. Send monthly/yearly fee on our official WhatsApp number to unlock all teachers and students immediately." class="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-[#0a2463] text-[11px] cursor-pointer">English (Renewal)</button>
              <button type="button" data-recharge-suggestion="Monthly billing due notice: Please clear your campus renewal invoice via WhatsApp contact below to prevent service interruption." class="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-[#0a2463] text-[11px] cursor-pointer">Monthly Billing Due</button>
              <button type="button" data-recharge-suggestion="Portal temporarily paused for account verification. Call or WhatsApp Admin Support to reactivate your school immediately." class="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-[#0a2463] text-[11px] cursor-pointer">Account Verification</button>
            </div>
          </div>

          <div class="p-3.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs space-y-1">
            <span class="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">Live Lock-Screen Preview</span>
            <p class="font-semibold text-slate-900 dark:text-white" data-recharge-preview-msg>${esc(rechargeMessage)}</p>
            <p class="font-mono font-bold text-[#0a2463] dark:text-amber-300" data-recharge-preview-phone>📞 ${esc(rechargePhone)}</p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Base Monthly Plan Price (Rs.) *</label>
              <input name="monthlyPrice" type="number" min="0" required value="${acct.monthlyPrice ?? 6000}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Base Yearly Plan Price (Rs.) *</label>
              <input name="yearlyPrice" type="number" min="0" required value="${acct.yearlyPrice ?? 25000}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
          </div>

          <button type="submit" ${state.busyAction === 'superadmin-recharge' ? 'disabled' : ''} class="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer">
            ${busyBtnContent(state, 'superadmin-recharge', 'Save Contact, Email &amp; Base Pricing')}
          </button>
        </form>

        <form id="superadmin-credentials-form" class="card-surface p-6 space-y-4">
          <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2">Change Login ID &amp; Password</h3>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Current Super Admin Password (Required) *</label>
            <input name="currentPassword" type="password" required placeholder="Enter current password to confirm identity" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">New Super Admin Login ID</label>
              <input name="newId" value="${esc(acct.id)}" required minlength="3" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Display Name</label>
              <input name="newName" value="${esc(acct.name)}" required minlength="2" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">New Password (leave empty to keep current)</label>
              <input name="newPassword" type="password" minlength="6" placeholder="Minimum 6 characters" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Confirm New Password</label>
              <input name="confirmPassword" type="password" minlength="6" placeholder="Re-type new password" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
          </div>
          <button type="submit" ${state.busyAction === 'superadmin-credentials' ? 'disabled' : ''} class="w-full h-10 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold cursor-pointer">
            ${busyBtnContent(state, 'superadmin-credentials', 'Save Super Admin ID &amp; Password')}
          </button>
        </form>
      </div>
    `;
  }

  if (state.superAdminTab === 'create') {
    const pf = state.prefillCustomerSchool;
    return `
      <div class="max-w-2xl space-y-5">
        <div class="flex items-center justify-between gap-3">
          <div>
            <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Add New School Campus</h2>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">School Name, Admin Login ID, and WhatsApp Contact Number. Admin can log in directly using ID and Password.</p>
          </div>
          <button type="button" data-nav-tab="schools" class="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            ${icon('arrow-left', 'w-4 h-4')}
            <span>All Schools</span>
          </button>
        </div>

        <form id="superadmin-create-school-form" class="card-surface p-6 space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">School Name (Required — Sets ID Prefix) *</label>
              <input name="name" required minlength="2" value="${esc(pf?.schoolName || '')}" placeholder="e.g. Al-Noor Model School" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Admin ID or Email (for login) *</label>
              <input name="adminIdOrEmail" required minlength="2" value="${esc(pf?.email || '')}" placeholder="e.g. alnoor_admin or admin@school.edu" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Admin / Principal WhatsApp Phone (for alerts &amp; recharge) *</label>
              <input name="adminPhone" value="${esc(pf?.phone || '')}" placeholder="e.g. 03001234567" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Principal / Admin Name (optional)</label>
              <input name="principalName" value="${esc(pf?.principalName || '')}" placeholder="e.g. Mrs. Nadia Farooq" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">School Code (optional)</label>
              <input name="code" placeholder="Auto-generated if blank" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Admin Password (optional — auto-generated if blank)</label>
              <input name="adminPassword" type="text" minlength="4" placeholder="Auto-generated if blank" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Access Plan Duration *</label>
              <select name="planType" data-action="create-plan-change" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                <option value="monthly" ${(pf?.planType || state.createSchoolPlanType) === 'monthly' ? 'selected' : ''}>Monthly (30 Days)</option>
                <option value="yearly" ${(pf?.planType || state.createSchoolPlanType) === 'yearly' ? 'selected' : ''}>Yearly (365 Days)</option>
                <option value="custom" ${state.createSchoolPlanType === 'custom' ? 'selected' : ''}>Custom Days</option>
                <option value="lifetime" ${state.createSchoolPlanType === 'lifetime' ? 'selected' : ''}>Lifetime (No Expiry)</option>
              </select>
            </div>
            ${
              state.createSchoolPlanType === 'custom'
                ? `<div>
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Number of Days</label>
                    <input name="customDays" type="number" min="1" max="3650" value="${state.createSchoolCustomDays}" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
                  </div>`
                : `<div>
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Starter Campus Mode</label>
                    <select name="seedMode" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                      <option value="empty">Fresh Empty School (0 Teachers, 0 Students)</option>
                      <option value="demo">Sample Starter School (Demo Faculty &amp; Classes)</option>
                    </select>
                  </div>`
            }
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Max Students Capacity (0 = Unlimited)</label>
              <input name="maxStudents" type="number" min="0" value="${pf ? pf.studentCount : 0}" placeholder="0 = Unlimited, or any number" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Max Teachers Capacity (0 = Unlimited)</label>
              <input name="maxTeachers" type="number" min="0" value="${pf ? pf.teacherCount : 0}" placeholder="0 = Unlimited, or any number" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
          </div>

          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <label class="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
              <input type="checkbox" name="fbEnabled" class="w-4 h-4 rounded border-slate-300 text-[#0a2463]" />
              <span>Attach Dedicated Firebase for This School (Optional · Minimum: Project ID)</span>
            </label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Firebase Project ID (Minimum Required if enabled)</label>
                <input name="fbProjectId" placeholder="school-firebase-project" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Customer Gmail (optional)</label>
                <input name="fbOwnerEmail" type="email" value="${esc(pf?.email || '')}" placeholder="customer@gmail.com" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Web API Key (optional)</label>
                <input name="fbApiKey" placeholder="AIzaSy..." class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Firebase App ID (optional)</label>
                <input name="fbAppId" placeholder="1:123:web:..." class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
              </div>
            </div>
          </div>

          <button type="submit" ${state.busyAction === 'create-school' ? 'disabled' : ''} class="w-full h-11 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
            ${busyBtnContent(state, 'create-school', 'Provision School (Admin ID &amp; Password)')}
          </button>
        </form>
      </div>
    `;
  }

  return `
    ${
      (overview?.unseenCustomerCount || 0) > 0
        ? `<div class="card-surface p-3.5 sm:p-4 bg-emerald-50/90 dark:bg-emerald-950/40 border-2 border-emerald-400 dark:border-emerald-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="flex items-center gap-2.5 text-xs text-emerald-950 dark:text-emerald-100">
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
              <span><strong>${overview?.unseenCustomerCount} New Customer Subscription Request(s)</strong> waiting in your Customers portal.</span>
            </div>
            <button type="button" data-nav-tab="customers" class="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer">
              Open Customers Tab
            </button>
          </div>`
        : ''
    }
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Multi-School Platform Control</h2>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Manage schools, campus access and storage allocations.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" data-action="superadmin-export-backup" class="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          ${icon('download', 'w-4 h-4')}
          <span>Export Backup</span>
        </button>
        <label class="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          ${icon('upload', 'w-4 h-4')}
          <span>Restore Backup</span>
          <input type="file" accept=".json,application/json" data-action="superadmin-restore-input" class="hidden" />
        </label>
        <button type="button" data-action="refresh-superadmin" class="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          ${icon('refresh', 'w-4 h-4')}
          <span>Refresh</span>
        </button>
        <button type="button" data-nav-tab="create" class="h-10 px-4 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          ${icon('user-plus', 'w-4 h-4 text-amber-400')}
          <span>Add School</span>
        </button>
      </div>
    </div>

    ${roleInsights(state)}
    <div class="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
      <div class="card-surface p-4 flex items-start justify-between gap-2">
        <div>
          <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Schools</span>
          <p class="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">${totals.totalSchools}</p>
        </div>
        <div class="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#0a2463] dark:text-amber-400 flex items-center justify-center shrink-0">
          ${icon('overview', 'w-4 h-4')}
        </div>
      </div>
      <div class="card-surface p-4 flex items-start justify-between gap-2">
        <div>
          <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Active Portals</span>
          <p class="font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">${totals.activeSchools}</p>
        </div>
        <div class="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
          ${icon('check-circle', 'w-4 h-4')}
        </div>
      </div>
      <div class="card-surface p-4 flex items-start justify-between gap-2">
        <div>
          <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Locked / Expired</span>
          <p class="font-display text-2xl font-bold text-red-600 dark:text-red-400 mt-1 tabular-nums">${totals.lockedSchools + totals.expiredSchools}</p>
        </div>
        <div class="w-9 h-9 rounded-lg bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
          ${icon('lock', 'w-4 h-4')}
        </div>
      </div>
      <div class="card-surface p-4 flex items-start justify-between gap-2">
        <div>
          <span class="text-xs font-medium text-slate-500 dark:text-slate-400">All Enrolled Users</span>
          <p class="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">${totals.totalStudents + totals.totalTeachers}</p>
        </div>
        <div class="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#0a2463] dark:text-amber-400 flex items-center justify-center shrink-0">
          ${icon('users', 'w-4 h-4')}
        </div>
      </div>
    </div>

    ${(() => {
      const saPhone = overview?.superAdminAccount?.rechargePhone || '+92 300 0000000';
      const saMsg =
        overview?.superAdminAccount?.rechargeMessage ||
        'Please contact Super Admin on WhatsApp/Call to recharge and reactivate your school portal subscription.';
      return `
      <form id="superadmin-quick-recharge-form" class="card-surface p-4 border-l-4 border-l-emerald-600 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div class="min-w-0 flex-1 space-y-0.5">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-xs font-bold text-slate-900 dark:text-white">Super Admin Recharge / Lock Contact Number</span>
            <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-mono text-[11px] font-bold">📞 ${esc(saPhone)}</span>
          </div>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 break-words">Shown on locked/expired school screens &amp; recharge notices: "${esc(saMsg)}"</p>
        </div>
        <div class="flex flex-wrap items-center gap-2 w-full lg:w-auto lg:shrink-0">
          <input name="rechargePhone" required minlength="5" value="${esc(saPhone)}" placeholder="+92 300 1234567" class="h-9 w-full sm:w-44 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
          <button type="submit" ${state.busyAction === 'superadmin-recharge' ? 'disabled' : ''} class="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer">
            ${busyBtnContent(state, 'superadmin-recharge', 'Save Number')}
          </button>
          <button type="button" data-nav-tab="account" class="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer">
            Message, Pricing &amp; PDF
          </button>
        </div>
      </form>`;
    })()}

    ${(() => {
      const demoReqs = overview?.demoRequests || [];
      const otpBypass = Boolean(overview?.otpBypassEnabled);
      const brevo = overview?.brevoStatus;
      return `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="card-surface p-4 flex flex-col justify-between gap-3 border-l-4 border-l-indigo-600">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div class="space-y-1">
              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Brevo Live Email &amp; OTP Control</h3>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">
                Email &amp; OTP: ${
                  brevo?.configured
                    ? `<strong class="text-emerald-600">Live (${esc(brevo.senderEmail)})</strong>`
                    : `<strong class="text-amber-600">Pending API Key</strong>`
                }
              </p>
            </div>
            <button type="button" data-action="toggle-otp-bypass" data-next-bypass="${otpBypass ? 'false' : 'true'}" class="h-8 px-3 rounded-lg text-xs font-bold cursor-pointer ${
              otpBypass ? 'bg-amber-400 text-[#071947]' : 'bg-[#0a2463] text-white'
            }">
              ${otpBypass ? 'OTP Bypass: ON' : 'OTP Required: ON'}
            </button>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span class="text-[11px] text-slate-500 dark:text-slate-400">Config is separated from Email/OTP sending for clean management.</span>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button type="button" data-nav-tab="brevo" class="h-9 px-3.5 rounded-xl border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                ${icon('key', 'w-3.5 h-3.5')}
                <span>Brevo Config</span>
              </button>
              <button type="button" data-nav-tab="messaging" class="h-9 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                ${icon('send', 'w-3.5 h-3.5')}
                <span>Send Email &amp; OTP</span>
              </button>
            </div>
          </div>
        </div>

        <div class="card-surface p-4 space-y-3 border-l-4 border-l-amber-500">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Demo Access &amp; Extension Requests (${demoReqs.length})</h3>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">Approve max 3 days initially (sends OTP + Password), or extend dynamically.</p>
            </div>
          </div>
          ${
            demoReqs.length === 0
              ? `<p class="text-xs text-slate-500 p-3 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">No demo requests yet. Users requesting /demo appear here for approval.</p>`
              : `<div class="space-y-2 max-h-52 overflow-y-auto pr-1">
                  ${demoReqs
                    .map(
                      (dr) => `
                    <div class="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-xs space-y-2">
                      <div class="flex flex-wrap items-center justify-between gap-1.5">
                        <div class="min-w-0">
                          <strong class="block text-slate-900 dark:text-white truncate">${esc(dr.email)}</strong>
                          <span class="text-[10px] text-slate-500">${esc(dr.schoolName || 'Interactive Demo')}${dr.whatsappNumber ? ` · WA: ${esc(dr.whatsappNumber)}` : ''} · OTP: ${esc((dr.otpChannel || 'email').toUpperCase())}${dr.expiresAt ? ` · Exp: ${esc(dr.expiresAt.slice(0, 10))}` : ''}</span>
                        </div>
                        <div class="flex items-center gap-1">
                          ${dr.extensionRequested ? `<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">Ext Req: +${dr.extensionRequestedDays || 3}d</span>` : ''}
                          <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            dr.status === 'approved'
                              ? 'bg-emerald-600 text-white'
                              : dr.status === 'rejected' || dr.status === 'expired'
                              ? 'bg-red-600 text-white'
                              : 'bg-amber-400 text-[#071947]'
                          }">${esc(dr.status)}</span>
                        </div>
                      </div>
                      <div class="flex flex-wrap items-center gap-1.5">
                        ${
                          dr.status === 'pending' || dr.status === 'rejected'
                            ? `<select data-demo-approve-days="${esc(dr.id)}" class="h-7 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]">
                                <option value="1">1 Day</option>
                                <option value="2">2 Days</option>
                                <option value="3" selected>3 Days (Max)</option>
                              </select>
                              <button type="button" data-demo-action="approve" data-demo-id="${esc(dr.id)}" class="h-7 px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer">✓ Approve &amp; Send OTP</button>
                              <button type="button" data-demo-action="reject" data-demo-id="${esc(dr.id)}" class="h-7 px-2 rounded-lg border border-red-300 text-red-600 text-[11px] font-bold cursor-pointer">Reject</button>`
                            : `<input type="number" min="1" max="90" value="${dr.extensionRequestedDays || 3}" data-demo-extend-days="${esc(dr.id)}" class="w-16 h-7 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] font-mono" />
                              <button type="button" data-demo-action="extend" data-demo-id="${esc(dr.id)}" class="h-7 px-2.5 rounded-lg bg-[#0a2463] text-white text-[11px] font-bold cursor-pointer">+ Extend Days</button>`
                        }
                        <button type="button" data-demo-delete="${esc(dr.id)}" class="h-7 px-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500 text-[11px] cursor-pointer ml-auto">Remove</button>
                      </div>
                    </div>`
                    )
                    .join('')}
                </div>`
          }
        </div>
      </div>`;
    })()}

    <div class="space-y-3">
      ${schools.length === 0
        ? `
        <div class="card-surface p-8 text-center space-y-3">
          <div class="w-12 h-12 rounded-2xl bg-amber-400/10 text-amber-500 mx-auto flex items-center justify-center">
            ${icon('overview', 'w-6 h-6')}
          </div>
          <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">No Schools Provisioned Yet</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">Add a School with Admin ID &amp; Password to grant instant portal access.</p>
          <div class="flex items-center justify-center gap-2 pt-1">
            <button type="button" data-action="refresh-superadmin" class="h-9 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Refresh</button>
            <button type="button" data-nav-tab="create" class="h-9 px-4 rounded-xl bg-[#0a2463] text-white text-xs font-semibold cursor-pointer">+ Add School</button>
          </div>
        </div>
        `
        : schools
            .map((school) => {
              const status = formatSchoolExpiryLabel(school);
              const statusClass =
                status.tone === 'active'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : status.tone === 'locked'
                  ? 'text-red-700 dark:text-red-400'
                  : 'text-amber-700 dark:text-amber-400';

              return `
            <div class="card-surface p-5 space-y-4">
              <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div class="space-y-1 min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <h3 class="font-display text-base font-bold text-slate-900 dark:text-white truncate">${esc(school.name)}</h3>
                    <span class="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">${esc(school.code)}</span>
                    <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${status.tone === 'active' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'}">${status.tone === 'active' ? 'Active' : 'Expired / Locked'}</span>
                  </div>
                  <div class="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                    <span>Principal: <strong>${esc(school.principalName)}</strong></span>
                    <span>· Admin ID: <span class="font-mono font-bold text-[#0a2463] dark:text-amber-300">${esc(school.adminId)}</span></span>
                    ${
                      school.adminPasswordVisible
                        ? `<span>· Password: <span class="font-mono font-bold bg-amber-50 dark:bg-slate-800 border border-amber-200 dark:border-amber-700/60 px-2 py-0.5 rounded text-[#0a2463] dark:text-amber-300 select-all">${esc(school.adminPasswordVisible)}</span></span>
                           <button type="button" data-copy-cred="${esc(`${school.adminId} / ${school.adminPasswordVisible}`)}" class="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:border-[#0a2463] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer" title="Copy Admin ID &amp; Password">Copy ID/Pass</button>`
                        : `<span>· Password: <button type="button" data-edit-school="${esc(school.id)}" class="font-semibold text-amber-700 dark:text-amber-300 underline decoration-dotted cursor-pointer" title="Auto-captures on next Admin login, or click to set password now">Set / Sync Password</button></span>`
                    }
                    ${school.adminEmail ? `<span>· Email: <span class="font-mono text-slate-500">${esc(school.adminEmail)}</span></span>` : ''}
                    ${school.adminPhone ? `<span>· WhatsApp: <strong class="text-emerald-700 dark:text-emerald-400 font-mono">${esc(school.adminPhone)}</strong></span>` : ''}
                  </div>
                  <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-0.5">
                    <span class="font-semibold ${statusClass}">${esc(status.label)}</span>
                    <span class="text-slate-500 dark:text-slate-400">${esc(status.planSummary)}</span>
                    <span class="text-slate-600 dark:text-slate-300 tabular-nums">Capacity: ${school.teacherCount ?? 0}/${school.maxTeachers === 0 ? 'Unlimited' : (school.maxTeachers ?? 'Unlimited')} Teachers · ${school.studentCount ?? 0}/${school.maxStudents === 0 ? 'Unlimited' : (school.maxStudents ?? 'Unlimited')} Students · Cap: ${school.storageLimitMb ?? 250} MiB</span>
                    ${
                      school.cloudDbConfig?.enabled && school.cloudDbConfig?.provider !== 'platform'
                        ? `<span class="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-mono text-[10px] font-semibold uppercase">Cloud DB: ${esc(school.cloudDbConfig.provider)}</span>`
                        : school.customFirebaseConfig?.enabled && school.customFirebaseConfig?.projectId
                        ? `<span class="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-mono text-[10px] font-semibold">Own Firebase DB: ${esc(school.customFirebaseConfig.projectId)}</span>`
                        : `<span class="text-slate-400 text-[11px]">DB: Platform Shared</span>`
                    }
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-2 shrink-0">
                  ${
                    school.isLocked
                      ? `<button
                          type="button"
                          data-print-school-lock="${esc(school.id)}"
                          class="h-9 px-3 rounded-xl border border-red-300 dark:border-red-700 text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          title="Download Printable Lock & Recharge Notice PDF"
                        >
                          ${icon('download', 'w-3.5 h-3.5')}
                          <span>Print Notice</span>
                        </button>
                        <button
                          type="button"
                          data-toggle-school-lock="${esc(school.id)}"
                          data-next-lock="false"
                          class="h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          ${icon('lock', 'w-3.5 h-3.5')}
                          <span>Unlock School</span>
                        </button>`
                      : `<button
                          type="button"
                          data-open-lock-school="${esc(school.id)}"
                          class="h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer bg-red-600 hover:bg-red-700 text-white"
                        >
                          ${icon('lock', 'w-3.5 h-3.5')}
                          <span>Lock Whole School</span>
                        </button>`
                  }
                  <button
                    type="button"
                    data-extend-school="${esc(school.id)}"
                    data-extend-days="30"
                    class="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0a2463] text-xs font-semibold cursor-pointer"
                  >
                    +30 Days
                  </button>
                  <button
                    type="button"
                    data-extend-school="${esc(school.id)}"
                    data-extend-days="365"
                    class="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0a2463] text-xs font-semibold cursor-pointer"
                  >
                    +1 Year
                  </button>
                  ${
                    school.adminEmail
                      ? `<button
                          type="button"
                          data-send-school-cred-email="${esc(school.id)}"
                          class="h-9 px-3 rounded-xl border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          title="Email updated ID &amp; credentials to ${esc(school.adminEmail)}"
                        >
                          ${icon('send', 'w-3 h-3')}
                          <span>Email ID &amp; Password</span>
                        </button>`
                      : ''
                  }
                  <button
                    type="button"
                    data-edit-school="${esc(school.id)}"
                    class="h-9 px-3.5 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold cursor-pointer"
                  >
                    Manage School
                  </button>
                  <button
                    type="button"
                    data-action="open-delete-school"
                    data-school-id="${esc(school.id)}"
                    class="h-9 px-3 rounded-xl border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    title="Delete School Completely"
                  >
                    ${icon('trash', 'w-3.5 h-3.5')}
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </div>
          `;
            })
            .join('')}
    </div>
  `;
}



function renderEditSchoolModal(state: PortalState): string {
  const s = state.editingSchool;
  if (!s) return '';
  const fb = s.customFirebaseConfig;
  const hxGlobal = state.superAdminOverview?.hxaiConfig || state.hxaiConfig;
  const hxOv = hxGlobal?.schoolOverrides?.[s.id];
  const hxMode = hxOv?.mode || 'inherit';
  const hxEngineOverride = hxOv?.engineMode || 'inherit';
  const hxAllowUrls =
    hxOv?.allowAdminUrlAnalysis !== undefined
      ? hxOv.allowAdminUrlAnalysis
      : hxGlobal?.allowAdminUrlAnalysis !== false;
  const roleAdmin = hxOv?.roles?.admin ?? hxGlobal?.roleAccess?.admin ?? true;
  const roleTeacher = hxOv?.roles?.teacher ?? hxGlobal?.roleAccess?.teacher ?? true;
  const roleStudent = hxOv?.roles?.student ?? hxGlobal?.roleAccess?.student ?? false;
  return `
    <div class="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div class="w-full max-w-2xl card-surface p-5 sm:p-6 space-y-4 animate-enter max-h-[90vh] overflow-y-auto overflow-x-hidden">
        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0">
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white truncate">Manage School · ${esc(s.name)}</h3>
            <p class="text-[11px] text-slate-500 font-mono truncate">${esc(s.code)} · ${esc(s.id)}</p>
          </div>
          <button type="button" data-action="close-edit-school" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 cursor-pointer shrink-0">${icon('close', 'w-4 h-4')}</button>
        </div>

        <form id="superadmin-edit-school-form" class="space-y-3">
          <input type="hidden" name="schoolId" value="${esc(s.id)}" />
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">School Name</label>
              <input name="name" value="${esc(s.name)}" required minlength="2" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">School Code</label>
              <input name="code" value="${esc(s.code)}" required minlength="1" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Principal Name</label>
              <input name="principalName" value="${esc(s.principalName)}" required minlength="2" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Admin Username (ID)</label>
              <input name="adminId" value="${esc(s.adminId)}" required minlength="2" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Admin Password (Visible to Super Admin)</label>
              <input name="adminPassword" type="text" minlength="4" value="${esc(s.adminPasswordVisible || '')}" placeholder="${s.adminPasswordVisible ? 'Admin password' : 'Auto-syncs on Admin login or type new password'}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
              ${!s.adminPasswordVisible ? `<p class="text-[10px] text-amber-700 dark:text-amber-300 mt-1">Legacy school: enter a password to reveal it immediately, or it auto-captures on next Admin sign-in.</p>` : ''}
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Admin Email (optional)</label>
              <input name="adminEmail" type="email" value="${esc(s.adminEmail || '')}" placeholder="principal@school.edu" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">WhatsApp Phone</label>
              <input name="adminPhone" value="${esc(s.adminPhone || '')}" placeholder="e.g. 03001234567" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Reset Plan Duration</label>
            <select name="planType" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
              <option value="">Keep current expiry</option>
              <option value="monthly">Set Monthly (30 Days from now)</option>
              <option value="yearly">Set Yearly (365 Days from now)</option>
              <option value="lifetime">Set Lifetime (No Expiry)</option>
            </select>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Max Students Limit (0 = Unlimited)</label>
              <input name="maxStudents" type="number" min="0" value="${s.maxStudents ?? 0}" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Max Teachers Limit (0 = Unlimited)</label>
              <input name="maxTeachers" type="number" min="0" value="${s.maxTeachers ?? 0}" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Storage Cap (MB)</label>
              <input name="storageLimitMb" type="number" min="10" max="5000" value="${s.storageLimitMb ?? 250}" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300">Lock Notice (shown if locked)</label>
              <input name="lockReason" value="${esc(s.lockReason || '')}" placeholder="e.g. Subscription paused by Super Admin" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
              <div class="flex flex-wrap gap-1.5">
                <button type="button" data-lock-suggestion="Aap ki school subscription expire ho chuki hai. Recharge ke liye Super Admin se WhatsApp par rabta karein." class="px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] hover:border-[#0a2463] cursor-pointer">Roman Urdu Recharge</button>
                <button type="button" data-lock-suggestion="Paid plan completed. Contact Super Admin to renew your school access immediately." class="px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] hover:border-[#0a2463] cursor-pointer">Plan Completed</button>
                <button type="button" data-lock-suggestion="Portal temporarily locked for pending monthly invoice verification." class="px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] hover:border-[#0a2463] cursor-pointer">Invoice Pending</button>
              </div>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Super Admin Recharge # (shown when locked)</label>
              <input name="rechargePhone" value="${esc(state.superAdminOverview?.superAdminAccount?.rechargePhone || '+92 300 0000000')}" placeholder="+92 300 1234567" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
              <p class="text-[10px] text-slate-500 mt-1">Updates your official Super Admin WhatsApp/Call recharge number across lock screens.</p>
            </div>
          </div>

          <div class="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                ${icon('hxai', 'w-4 h-4 text-[#0a2463] dark:text-amber-300')}
                <span>HxAI Access &amp; Engine Control for This School</span>
              </span>
              <span class="text-[10px] font-semibold px-2 py-0.5 rounded ${
                hxMode === 'enabled'
                  ? 'bg-emerald-600 text-white'
                  : hxMode === 'disabled'
                  ? 'bg-slate-500 text-white'
                  : 'bg-[#0a2463] text-white'
              }">
                ${hxMode === 'enabled' ? 'Enabled' : hxMode === 'disabled' ? 'Locked' : hxGlobal?.globalEnabled ? 'Inheriting (Global ON)' : 'Inheriting (Upcoming Features)'}
              </span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              <div>
                <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">School HxAI Mode</label>
                <select name="hxaiMode" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                  <option value="inherit" ${hxMode === 'inherit' ? 'selected' : ''}>Inherit Global Launch Setting</option>
                  <option value="enabled" ${hxMode === 'enabled' ? 'selected' : ''}>Enable HxAI for This School</option>
                  <option value="disabled" ${hxMode === 'disabled' ? 'selected' : ''}>Disable / Keep in Upcoming Features</option>
                </select>
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">AI Engine Mode (API / Zero-API)</label>
                <select name="hxaiEngineMode" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                  <option value="inherit" ${hxEngineOverride === 'inherit' ? 'selected' : ''}>Inherit Global (${esc(hxGlobal?.engineMode || 'auto')})</option>
                  <option value="auto" ${hxEngineOverride === 'auto' ? 'selected' : ''}>Auto (Gemini Secret if Set, Else Built-In)</option>
                  <option value="builtin_only" ${hxEngineOverride === 'builtin_only' ? 'selected' : ''}>Built-In Engine Only (Zero API)</option>
                  <option value="gemini_required" ${hxEngineOverride === 'gemini_required' ? 'selected' : ''}>Require Gemini Cloud Secret</option>
                </select>
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div class="flex flex-wrap items-center gap-3">
                <label class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input type="checkbox" name="hxaiRoleAdmin" ${roleAdmin ? 'checked' : ''} class="w-4 h-4 rounded border-slate-300 text-[#0a2463]" />
                  <span>Admin</span>
                </label>
                <label class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input type="checkbox" name="hxaiRoleTeacher" ${roleTeacher ? 'checked' : ''} class="w-4 h-4 rounded border-slate-300 text-[#0a2463]" />
                  <span>Teacher</span>
                </label>
                <label class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input type="checkbox" name="hxaiRoleStudent" ${roleStudent ? 'checked' : ''} class="w-4 h-4 rounded border-slate-300 text-[#0a2463]" />
                  <span>Student</span>
                </label>
              </div>
              <label class="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0a2463] dark:text-amber-300 cursor-pointer">
                <input type="checkbox" name="hxaiAllowAdminUrls" ${hxAllowUrls ? 'checked' : ''} class="w-4 h-4 rounded border-slate-300 text-[#0a2463]" />
                <span>Admin Live Web Link Analysis</span>
              </label>
            </div>
          </div>

          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <label class="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
              <input type="checkbox" name="fbEnabled" ${fb?.enabled ? 'checked' : ''} class="w-4 h-4 rounded border-slate-300 text-[#0a2463]" />
              <span>Use School's Own Gmail Firebase Database (Zero Owner DB Load)</span>
            </label>
            <div class="flex items-center gap-2">
              <input type="text" data-sa-edit-fb-snippet placeholder="Paste firebaseConfig snippet to auto-fill..." class="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono" />
              <button type="button" data-sa-edit-fb-autofill class="h-8 px-2.5 rounded-lg bg-[#0a2463] text-white text-[10px] font-bold cursor-pointer shrink-0">Auto-Fill</button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">School Owner Gmail (optional)</label>
                <input name="fbOwnerEmail" type="email" value="${esc(fb?.ownerEmail || s.adminEmail || '')}" placeholder="school@gmail.com" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Firebase Project ID (Minimum Required) *</label>
                <input name="fbProjectId" value="${esc(fb?.projectId || '')}" placeholder="school-firebase-id" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Web API Key (optional)</label>
                <input name="fbApiKey" value="${esc(fb?.apiKey || '')}" placeholder="AIzaSy..." class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Firebase App ID (optional)</label>
                <input name="fbAppId" value="${esc(fb?.appId || '')}" placeholder="1:123:web:..." class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Auth Domain (optional)</label>
                <input name="fbAuthDomain" value="${esc(fb?.authDomain || '')}" placeholder="project.firebaseapp.com" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Firestore Database ID (optional)</label>
                <input name="fbDatabaseId" value="${esc(fb?.firestoreDatabaseId || '')}" placeholder="(default)" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
              </div>
            </div>
          </div>

          <div class="p-3.5 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label class="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
              <input type="checkbox" name="sendEmail" checked class="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer" />
              <span>Email updated settings, ID &amp; Password to Principal (<strong>${esc(s.adminEmail || 'admin email')}</strong>)</span>
            </label>
            ${
              s.adminEmail
                ? `<button type="button" data-send-school-cred-email="${esc(s.id)}" class="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                    ${icon('send', 'w-3 h-3')}
                    <span>Send Email Now</span>
                  </button>`
                : ''
            }
          </div>

          <div class="flex flex-wrap items-center gap-2 pt-2">
            <button type="submit" ${state.busyAction === 'edit-school' ? 'disabled' : ''} class="flex-1 min-w-[160px] h-10 px-4 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold cursor-pointer">
              ${busyBtnContent(state, 'edit-school', 'Save Settings &amp; Send Email')}
            </button>
            <button type="button" data-expire-school="${esc(s.id)}" class="h-10 px-3 rounded-xl border border-amber-400 dark:border-amber-700 text-amber-800 dark:text-amber-300 text-xs font-semibold cursor-pointer">
              Expire Trial Now
            </button>
            <button type="button" data-action="open-delete-school" data-school-id="${esc(s.id)}" class="h-10 px-3.5 rounded-xl border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
              ${icon('trash', 'w-3.5 h-3.5')}
              <span>Delete School</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderUserPasswordModal(state: PortalState): string {
  const target = state.passwordModalUser;
  if (!target) return '';
  return `
    <div class="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div class="w-full max-w-md max-h-[92vh] overflow-y-auto card-surface p-5 sm:p-6 space-y-4 animate-enter">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Change Password · ${esc(target.name)}</h3>
            <p class="text-[11px] text-slate-500 font-mono">${esc(target.id)} · ${esc(target.className)}</p>
          </div>
          <button type="button" data-action="close-pwd-modal" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 cursor-pointer">${icon('close', 'w-4 h-4')}</button>
        </div>
        <form id="single-user-password-form" class="space-y-3">
          <input type="hidden" name="userId" value="${esc(target.id)}" />
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">New Password (min 4 characters)</label>
            <input name="password" required minlength="4" value="${esc(target.currentPassword || DEFAULT_RELATIVE_PASSWORD)}" placeholder="Enter new password" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
          </div>
          <div class="flex flex-wrap items-center gap-2 pt-1">
            <button type="submit" ${state.busyAction === 'single-pwd' ? 'disabled' : ''} class="flex-1 h-10 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-semibold cursor-pointer">
              ${busyBtnContent(state, 'single-pwd', 'Save Password')}
            </button>
            <button type="button" data-reset-pwd-default="${esc(target.id)}" class="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">
              Reset to ${DEFAULT_RELATIVE_PASSWORD}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderLockSchoolModal(state: PortalState): string {
  const s = state.lockingSchool;
  if (!s) return '';
  const saPhone = state.superAdminOverview?.superAdminAccount?.rechargePhone || '+92 300 0000000';
  const saRechargeMsg =
    state.superAdminOverview?.superAdminAccount?.rechargeMessage ||
    'Please contact Super Admin on WhatsApp/Call to recharge and reactivate your school subscription.';
  const defaultNotice =
    s.lockReason?.trim() ||
    'You are out of your paid plan — your trial or paid access period has completed. Please contact Super Admin to renew.';
  return `
    <div class="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div class="w-full max-w-lg max-h-[92vh] overflow-y-auto card-surface p-5 sm:p-6 space-y-4 animate-enter">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Lock Whole School · ${esc(s.name)}</h3>
            <p class="text-[11px] text-slate-500">Blocks Admin, all Teachers &amp; all Students from logging in or using the portal.</p>
          </div>
          <button type="button" data-action="close-lock-school" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 cursor-pointer">${icon('close', 'w-4 h-4')}</button>
        </div>
        <form id="superadmin-lock-school-form" class="space-y-3">
          <input type="hidden" name="schoolId" value="${esc(s.id)}" />
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Admin Lock Notice Message *</label>
            <textarea name="lockReason" rows="2" required placeholder="Enter notice shown when Admin tries to access..." class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">${esc(defaultNotice)}</textarea>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" data-lock-preset="Aap ki school subscription expire ho chuki hai. Recharge ke liye Super Admin ke WhatsApp number par payment receipt send karein." class="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer hover:border-[#0a2463]">Roman Urdu Recharge</button>
            <button type="button" data-lock-preset="You are out of your paid plan — your trial period has completed. Contact Super Admin to renew." class="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer hover:border-[#0a2463]">Trial Completed</button>
            <button type="button" data-lock-preset="You are out of paid subscription time. Renew your school plan with Super Admin to restore access." class="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer hover:border-[#0a2463]">Out of Paid Time</button>
            <button type="button" data-lock-preset="Portal temporarily suspended by Super Admin. Contact platform support." class="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer hover:border-[#0a2463]">Admin Suspended</button>
          </div>
          <div class="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 space-y-2">
            <div>
              <label class="block text-xs font-semibold text-amber-950 dark:text-amber-200 mb-1">Super Admin WhatsApp / Recharge Number (Shown on Lock Screen) *</label>
              <input name="rechargePhone" required minlength="5" value="${esc(saPhone)}" placeholder="+92 300 1234567" class="w-full h-9 px-3 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-amber-950 dark:text-amber-200 mb-1">Recharge / Payment Instructions *</label>
              <textarea name="rechargeMessage" rows="2" required minlength="5" class="w-full p-2.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-xs">${esc(saRechargeMsg)}</textarea>
            </div>
          </div>
          <div class="flex gap-2 pt-1">
            <button type="button" data-action="close-lock-school" class="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Cancel</button>
            <button type="submit" ${state.busyAction === 'lock-school' ? 'disabled' : ''} class="flex-1 h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer">
              ${busyBtnContent(state, 'lock-school', 'Lock Whole School')}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderDeleteSchoolModal(state: PortalState): string {
  const s = state.schoolToDelete;
  if (!s) return '';
  return `
    <div class="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div class="w-full max-w-md max-h-[92vh] overflow-y-auto card-surface p-5 sm:p-6 space-y-4 animate-enter border-red-300 dark:border-red-800">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <span class="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-300 flex items-center justify-center shrink-0">
              ${icon('alert', 'w-5 h-5')}
            </span>
            <div>
              <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Delete School Completely?</h3>
              <p class="text-xs text-red-600 dark:text-red-400 font-mono font-bold">${esc(s.name)} (${esc(s.code)})</p>
            </div>
          </div>
          <button type="button" data-action="close-delete-school-modal" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 cursor-pointer">${icon('close', 'w-4 h-4')}</button>
        </div>

        <div class="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200 leading-relaxed space-y-2">
          <p class="font-semibold">Are you sure you want to completely remove this school?</p>
          <ul class="list-disc pl-4 space-y-1 text-[11px]">
            <li>School portal &amp; code <strong>${esc(s.code)}</strong> will be removed.</li>
            <li>Admin account (<strong>${esc(s.adminEmail || s.adminId)}</strong>) will be deleted.</li>
            <li>All enrolled students, teachers, classes, and attendance records will be wiped.</li>
          </ul>
        </div>

        <div class="flex gap-2.5 pt-1">
          <button type="button" data-action="close-delete-school-modal" class="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">
            Cancel
          </button>
          <button type="button" data-action="confirm-delete-school" data-school-id="${esc(s.id)}" ${state.busyAction === 'delete-school' ? 'disabled' : ''} class="flex-1 h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-2">
            ${busyBtnContent(state, 'delete-school', 'Yes, Delete School')}
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderCoursePdfViewerModal(state: PortalState): string {
  const viewing = state.courseViewingMaterial;
  if (!viewing) return '';
  const { item, blobUrl } = viewing;
  const isStudentOpenOnly =
    state.currentUser.role === 'student' && item.pdfAccessMode === 'open_only';
  const canDownload = !isStudentOpenOnly;
  const isImageFile = Boolean(
    (item.attachmentMimeType && item.attachmentMimeType.startsWith('image/')) ||
      /\.(jpe?g|png|webp|gif)$/i.test(item.pdfFileName || '')
  );
  const viewerSrc = isStudentOpenOnly ? `${blobUrl}#toolbar=0&navpanes=0` : blobUrl;

  return `
    <div class="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5 no-print">
      <div class="w-full max-w-4xl max-h-[90vh] card-surface flex flex-col overflow-hidden animate-enter">
        <div class="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2 py-0.5 rounded bg-[#0a2463] text-white text-[10px] font-bold">${esc(item.className)} · ${esc(item.subjectName)}</span>
              <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
                isStudentOpenOnly
                  ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
              }">
                ${isStudentOpenOnly ? 'Open Only (View Only)' : 'View & Download Enabled'}
              </span>
            </div>
            <h3 class="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate mt-1">${esc(item.chapterOrTopic || item.title)}</h3>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            ${
              canDownload
                ? `<button type="button" data-download-course-pdf="${esc(item.id)}" class="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                    ${icon('download', 'w-3.5 h-3.5')}
                    <span>Download file</span>
                  </button>`
                : ''
            }
            <button type="button" data-action="close-course-pdf-modal" class="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer">
              ${icon('close', 'w-4 h-4')}
            </button>
          </div>
        </div>
        <div class="flex-1 bg-slate-100 dark:bg-slate-950 p-3 sm:p-4 overflow-auto flex items-center justify-center">
          ${
            isImageFile
              ? `<img src="${esc(blobUrl)}" alt="${esc(item.title)}" class="max-w-full max-h-[75vh] object-contain rounded-xl border border-slate-200 dark:border-slate-800 bg-white shadow-md" />`
              : /\.mp3$/i.test(item.pdfFileName||'') ? `<audio controls ${isStudentOpenOnly?'controlslist="nodownload"':''} src="${esc(blobUrl)}" class="w-full max-w-xl"></audio>`
              : `<iframe src="${esc(viewerSrc)}" title="${esc(item.title)}" class="w-full h-[72vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white"></iframe>`
          }
        </div>
      </div>
    </div>
  `;
}

function renderTeacherAssignmentsView(
  state: PortalState,
  mySubjects: SubjectClass[],
  selectedSubjectId: string
): string {
  const teacherAssignments = (state.courseMaterials || []).filter(
    (m) =>
      !!m.isAssignment &&
      (state.courseClassFilter === 'All' || m.subjectClassId === state.courseClassFilter || m.className === state.courseClassFilter)
  );

  const threeDaysLater = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  const defaultDeadline = threeDaysLater.toISOString().slice(0, 16);

  return `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <!-- Left: Create Assignment Form -->
      <form id="teacher-create-assignment-form" class="lg:col-span-5 card-surface p-5 space-y-3.5 h-fit border border-amber-300/40 dark:border-amber-800/40">
        <div class="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div class="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center font-bold">
            ${icon('roster', 'w-4 h-4')}
          </div>
          <div>
            <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Create Homework Assignment</h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Post homework with question photos, deadlines &amp; automatic late policy.</p>
          </div>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Target Class &amp; Subject *</label>
          <select name="subjectClassId" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-medium">
            ${mySubjects
              .map((sc) => {
                const targetLabel =
                  sc.targetStudentIds && sc.targetStudentIds.length > 0
                    ? `${sc.targetStudentIds.length} Student(s)`
                    : `All ${sc.className}`;
                return `<option value="${esc(sc.id)}" ${sc.id === selectedSubjectId ? 'selected' : ''}>${esc(sc.className)} — ${esc(sc.subjectName)} (${esc(targetLabel)})</option>`;
              })
              .join('')}
          </select>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Assignment Title *</label>
          <input name="title" required placeholder="e.g. Science Chapter 3 Homework" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
        </div>

        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Chapter / Unit</label>
            <input name="chapterOrTopic" placeholder="e.g. Unit 3" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Maximum Marks *</label>
            <input name="maxMarks" type="number" min="1" max="1000" value="10" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono font-bold" />
          </div>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Submission Deadline *</label>
          <input name="assignmentDeadline" type="datetime-local" value="${esc(defaultDeadline)}" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono" />
          <p class="text-[10px] text-slate-500 mt-1">Students will see a live due countdown based on this date &amp; time.</p>
        </div>
        <div class="grid grid-cols-2 gap-3 text-xs"><label>Allowed text similarity %<input class="w-full border rounded-lg p-2" type="number" min="0" max="100" required name="similarityLimit" value="20"></label>
        <label>AI style review threshold %<input class="w-full border rounded-lg p-2" type="number" min="0" max="100" required name="aiLimit" value="30"></label></div>
        <p class="text-xs">Flags prompt teacher review only. They never reduce marks automatically.</p>

        <!-- Late submission policy settings -->
        <div class="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 space-y-2.5">
          <label class="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" id="teacher-allow-late-checkbox" name="allowLateSubmissions" value="true" checked class="w-4 h-4 rounded text-[#0a2463] cursor-pointer" />
            <span class="text-xs font-bold text-amber-950 dark:text-amber-200">Accept Late Submissions (Late Policy)</span>
          </label>
          <div id="teacher-late-penalty-wrap" class="space-y-1 pt-1 border-t border-amber-200/60 dark:border-amber-800/60">
            <label class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">Late Mark Penalty (% deduction per day late)</label>
            <div class="flex items-center gap-2">
              <input name="latePenaltyPercent" type="number" min="5" max="90" value="20" class="w-20 h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-mono font-bold" />
              <span class="text-[11px] text-slate-600 dark:text-slate-400">% per day late deducted from final score (e.g. 20%)</span>
            </div>
          </div>
          <p class="text-[10px] text-slate-500 dark:text-slate-400">If unchecked, students cannot turn in work after the deadline.</p>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Homework Instructions / Questions</label>
          <textarea name="description" rows="3" placeholder="Write homework instructions or textbook problem numbers clearly..." class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs leading-relaxed"></textarea>
        </div>

        <div data-replace hidden><label><input type="checkbox" name="removeAttachment"> Remove existing file</label> · Upload to replace <button type="button" data-cancel-edit class="underline">Cancel editing</button></div>
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-dashed border-slate-300 dark:border-slate-600 space-y-2 text-xs">
            <label>Attach photo, MP3, PDF, DOCX or text · Smart compression to 2 MB</label>
            <input id="teacher-assignment-photo-input" type="file" accept="image/*,.pdf,.txt,.docx,.mp3" class="block w-full text-xs cursor-pointer"/>
          <div id="teacher-assignment-photo-wrap" class="hidden flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px]">
            <span id="teacher-assignment-photo-name" class="font-semibold text-emerald-800 dark:text-emerald-300 truncate"></span>
            <button type="button" id="teacher-assignment-photo-clear" class="text-red-600 font-bold cursor-pointer shrink-0">Remove</button>
          </div>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Google Drive / Reference Link (Optional)</label>
          <input name="externalUrl" type="url" placeholder="https://drive.google.com/..." class="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono" />
        </div>

        <button type="submit" ${state.busyAction === 'create-assignment' ? 'disabled' : ''} class="w-full h-11 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md">
          ${busyBtnContent(state, 'create-assignment', `${icon('roster', 'w-4 h-4 text-amber-300')} Publish Homework to Students`)}
        </button>
      </form>

      <!-- Right: List of Assignments with Submissions review -->
      <div class="lg:col-span-7 space-y-4">
        <div class="card-surface p-5 space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Active Homework Assignments (${teacherAssignments.length})</h3>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">Review student homework photos, give feedback &amp; record marks.</p>
            </div>
            <select data-action="course-class-filter" class="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
              <option value="All" ${state.courseClassFilter === 'All' ? 'selected' : ''}>All My Assigned Classes</option>
              ${mySubjects
                .map((sc) => `<option value="${esc(sc.id)}" ${state.courseClassFilter === sc.id ? 'selected' : ''}>${esc(sc.className)} · ${esc(sc.subjectName)}</option>`)
                .join('')}
            </select>
          </div>

          ${
            teacherAssignments.length === 0
              ? `<div class="p-8 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl">
                  <div class="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center mx-auto">
                    ${icon('roster', 'w-5 h-5')}
                  </div>
                  <h4 class="font-display text-sm font-bold text-slate-900 dark:text-white">No Assignments Created Yet</h4>
                  <p class="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">Create homework on the left. Students can upload their homework photos directly and you can grade them here.</p>
                </div>`
              : `<div class="space-y-3">
                  ${teacherAssignments
                    .map((m) => {
                      const subs = m.submissions || [];
                      const gradedSubs = subs.filter((s) => s.status === 'Graded');
                      const dl = formatDeadlineDisplay(m.assignmentDeadline);
                      const safeUrl = safeCourseExternalUrl(m.externalUrl);

                      return `
                    <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                      <div class="flex flex-wrap items-start justify-between gap-2">
                        <div class="space-y-1 flex-1 min-w-0">
                          <div class="flex flex-wrap items-center gap-1.5">
                            <span class="px-2 py-0.5 rounded bg-[#0a2463] text-white text-[10px] font-bold">${esc(m.className)}</span>
                            <span class="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 text-[10px] font-bold">${esc(m.subjectName)}</span>
                            <span class="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-300 text-[10px] font-bold">Max: ${m.maxMarks || 10} Marks</span>
                            <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
                              dl.isPast
                                ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            }">
                              ${esc(dl.label)}
                            </span>
                          </div>
                          <h4 class="font-display text-sm font-bold text-slate-900 dark:text-white">${esc(m.title)}</h4>
                          ${m.chapterOrTopic ? `<p class="text-[11px] font-medium text-[#0a2463] dark:text-amber-300">Chapter: ${esc(m.chapterOrTopic)}</p>` : ''}
                          ${m.description ? `<p class="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">${esc(m.description)}</p>` : ''}
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                          ${m.teacherId===state.currentUser.id?`<button data-edit-assignment="${esc(m.id)}" class="text-xs font-bold cursor-pointer">Edit</button>`:""}
                          <button type="button" data-delete-course="${esc(m.id)}" title="Delete Assignment" class="h-8 w-8 rounded-lg border border-red-200 dark:border-red-800 text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer">
                            ${icon('trash', 'w-3.5 h-3.5')}
                          </button>
                        </div>
                      </div>

                      <div class="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div class="flex items-center gap-3">
                          <div>
                            <span class="text-[10px] text-slate-400 uppercase tracking-wider block">Policy</span>
                            <span class="font-semibold text-slate-700 dark:text-slate-200">
                              ${m.allowLateSubmissions !== false ? `Late Accepted (-${m.latePenaltyPercent ?? 20}%/day)` : 'Strict (No late)'}
                            </span>
                          </div>
                          <div class="h-6 w-px bg-slate-200 dark:bg-slate-700"></div>
                          <div>
                            <span class="text-[10px] text-slate-400 uppercase tracking-wider block">Turned In</span>
                            <span class="font-bold text-[#0a2463] dark:text-amber-400">${subs.length} student(s)</span>
                          </div>
                          <div class="h-6 w-px bg-slate-200 dark:bg-slate-700"></div>
                          <div>
                            <span class="text-[10px] text-slate-400 uppercase tracking-wider block">Graded</span>
                            <span class="font-bold text-emerald-600 dark:text-emerald-400">${gradedSubs.length} / ${subs.length}</span>
                          </div>
                        </div>

                        <div class="flex items-center gap-2">
                          ${
                            safeUrl
                              ? `<a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" class="h-8 px-2.5 rounded-lg bg-sky-600 text-white text-[11px] font-semibold inline-flex items-center gap-1">
                                  ${icon('link', 'w-3 h-3')}
                                  <span>Link</span>
                                </a>`
                              : ''
                          }
                          ${
                            m.hasPdf
                              ? `<button type="button" data-view-course-pdf="${esc(m.id)}" class="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                                  ${icon('eye', 'w-3 h-3')}
                                  <span>Photo</span>
                                </button>`
                              : ''
                          }
                          <button data-assignment-print="${esc(m.id)}" class="font-bold text-xs cursor-pointer">Preview & export</button>
                          <button type="button" data-open-assignment-review="${esc(m.id)}" class="h-8 px-3 rounded-lg bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs">
                            ${icon('roster', 'w-3.5 h-3.5 text-amber-300')}
                            <span>Review Submissions (${subs.length})</span>
                          </button>
                        </div>
                      </div>
                    </div>`;
                    })
                    .join('')}
                </div>`
          }
        </div>
      </div>
    </div>
  `;
}

function renderAssignmentReviewModal(state: PortalState): string {
  const m = state.assignmentModalMaterial;
  if (!m) return '';

  const subs = m.submissions || [];
  const maxMarks = m.maxMarks || 10;
  const dl = formatDeadlineDisplay(m.assignmentDeadline);

  return `
    <div class="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 no-print">
      <div class="w-full max-w-3xl max-h-[90vh] card-surface flex flex-col overflow-hidden animate-enter border-2 border-[#0a2463] dark:border-amber-400">
        <!-- Modal Header -->
        <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="px-2 py-0.5 rounded bg-[#0a2463] text-white text-[10px] font-bold">${esc(m.className)} · ${esc(m.subjectName)}</span>
              <span class="px-2 py-0.5 rounded bg-amber-400 text-[#071947] text-[10px] font-extrabold">Total: ${maxMarks} Marks</span>
              <span class="px-2 py-0.5 rounded text-[10px] font-bold ${dl.isPast ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'}">
                ${esc(dl.label)}
              </span>
            </div>
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white mt-1 truncate">${esc(m.title)}</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">Late Policy: ${m.allowLateSubmissions !== false ? `Accepted with -${m.latePenaltyPercent ?? 20}% penalty/day` : 'Strict (No late turn-in)'}</p>
          </div>
          <button type="button" data-action="close-assignment-modal" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0">
            ${icon('close', 'w-4 h-4')}
          </button>
        </div>

        <!-- Submissions list -->
        <div class="flex-1 overflow-y-auto p-5 space-y-4">
          <div class="flex items-center justify-between gap-2 pb-1">
            <h4 class="font-display text-sm font-bold text-slate-900 dark:text-white">Student Submissions (${subs.length})</h4>
            <span class="text-xs text-slate-500 font-mono">${subs.filter((s) => s.status === 'Graded').length} / ${subs.length} Marked</span>
          </div>
          ${subs.length > 0 ? renderCheckingFilterBar(m) : ''}

          ${
            subs.length === 0
              ? `<div class="p-8 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                  <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center mx-auto">
                    ${icon('roster', 'w-5 h-5')}
                  </div>
                  <p class="text-xs font-semibold text-slate-700 dark:text-slate-300">No student submissions received yet.</p>
                  <p class="text-[11px] text-slate-500">Students enrolled in <strong>${esc(m.className)}</strong> will upload their homework from their student portal.</p>
                </div>`
              : `<div class="space-y-3">
                  ${filterSubmissions(subs)
                    .map((sub) => {
                      const isGraded = sub.status === 'Graded';
                      const safeSubUrl = safeCourseExternalUrl(sub.fileUrl);

                      return `
                    <div class="p-4 rounded-xl border ${isGraded ? 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/20 dark:bg-emerald-950/10' : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'} space-y-3 text-xs">
                      <div class="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div class="flex items-center gap-2">
                            <span class="font-bold text-sm text-slate-900 dark:text-white">${esc(sub.studentName)}</span>
                            <span class="font-mono text-[11px] text-slate-500">(${esc(sub.studentId)})</span>
                            ${
                              sub.isLate
                                ? `<span class="px-2 py-0.5 rounded bg-red-100 dark:bg-red-950 text-red-800 dark:text-red-300 text-[10px] font-extrabold">Late Submission (-${sub.penaltyApplied || 0}% applied)</span>`
                                : `<span class="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">On-Time</span>`
                            }
                          </div>
                          <p class="text-[11px] text-slate-500 mt-0.5">Submitted: ${esc(sub.submittedAt ? new Date(sub.submittedAt).toLocaleString() : 'N/A')}</p>
                        </div>
                        <div>
                          ${
                            isGraded
                              ? `<span class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-display text-xs font-bold">Graded: ${sub.marksObtained} / ${maxMarks}</span>`
                              : `<span class="px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-semibold text-[11px]">Pending Grade</span>`
                          }
                        </div>
                      </div>

                      ${
                        sub.submissionText
                          ? `<div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">${esc(sub.submissionText)}</div>`
                          : ''
                      }

                      ${(() => {
                        const displayPhoto = sub.annotatedFileUrl || sub.fileUrl;
                        if (displayPhoto && displayPhoto.startsWith('data:image/')) {
                          return `
                          <div class="space-y-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700" data-annotate-container="${esc(sub.id)}">
                            <div class="flex flex-wrap items-center justify-between gap-1.5">
                              <span class="text-[11px] font-bold text-slate-700 dark:text-slate-200">Checking Pen Tools (Draw Directly on Photo):</span>
                              <div class="flex flex-wrap items-center gap-1" data-annotate-tools="${esc(sub.id)}">
                                <button type="button" data-tool-sub="${esc(sub.id)}" data-pen-tool="red-pen" class="h-7 px-2 rounded-lg bg-red-600 text-white text-[10px] font-bold cursor-pointer ring-2 ring-offset-1 ring-red-400">Red Pen</button>
                                <button type="button" data-tool-sub="${esc(sub.id)}" data-pen-tool="red-marker" class="h-7 px-2 rounded-lg bg-rose-400 text-white text-[10px] font-bold cursor-pointer">Red Marker</button>
                                <button type="button" data-tool-sub="${esc(sub.id)}" data-pen-tool="green-pen" class="h-7 px-2 rounded-lg bg-emerald-600 text-white text-[10px] font-bold cursor-pointer">Green Pen</button>
                                <button type="button" data-tool-sub="${esc(sub.id)}" data-pen-tool="eraser" class="h-7 px-2 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white text-[10px] font-bold cursor-pointer">Eraser</button>
                                <button type="button" data-annotate-undo="${esc(sub.id)}" class="h-7 px-2 rounded-lg border border-slate-300 dark:border-slate-600 text-[10px] font-bold cursor-pointer">Undo</button>
                                <button type="button" data-annotate-clear="${esc(sub.id)}" class="h-7 px-2 rounded-lg border border-red-200 text-red-600 text-[10px] font-bold cursor-pointer">Clear</button>
                              </div>
                            </div>
                            <div class="relative inline-block max-w-full overflow-hidden rounded-lg border border-slate-300 dark:border-slate-700 bg-white">
                              <img src="${esc(displayPhoto)}" data-annotate-img="${esc(sub.id)}" alt="Student Homework Photo" class="block max-h-72 w-auto object-contain select-none pointer-events-none" />
                              <canvas data-annotate-canvas="${esc(sub.id)}" class="absolute inset-0 w-full h-full cursor-crosshair touch-none"></canvas>
                            </div>
                          </div>`;
                        }
                        return '';
                      })()}

                      <div class="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                          <div class="flex flex-wrap items-center gap-2">
                            ${
                              sub.fileUrl && sub.fileUrl.startsWith('data:')
                                ? renderSubmissionFileMetaBadge(sub, m.id)
                                : safeSubUrl
                                ? `<a href="${esc(safeSubUrl)}" target="_blank" rel="noopener noreferrer" class="h-8 px-3 rounded-lg bg-sky-600 text-white text-xs font-semibold inline-flex items-center gap-1.5">
                                    ${icon('link', 'w-3.5 h-3.5')}
                                    <span>Open Student Link</span>
                                  </a>`
                                : `<span class="text-[11px] text-slate-400">Text response only</span>`
                            }
                          </div>

                          <!-- Grade form -->
                          <form data-grade-assignment-form data-material-id="${esc(m.id)}" data-submission-id="${esc(sub.id)}" class="flex flex-wrap items-center gap-2">
                            <div class="flex items-center gap-1">
                              <span class="text-[11px] text-slate-500">Marks:</span>
                              <input name="marksObtained" type="number" step="0.5" min="0" max="${maxMarks}" value="${sub.marksObtained ?? ''}" required class="w-16 h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold text-center" />
                              <span class="text-[11px] text-slate-500">/ ${maxMarks}</span>
                            </div>
                            <input name="teacherFeedback" placeholder="Feedback for student..." value="${esc(sub.teacherFeedback || '')}" class="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs w-36 sm:w-48" />
                            <input name="improvementSuggestions" placeholder="Suggestions (optional)..." value="${esc(sub.improvementSuggestions || '')}" class="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs w-36 sm:w-44" />
                            <button type="submit" class="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                              ${isGraded ? 'Update' : 'Publish to Student'}
                            </button>
                          </form>
                        </div>
                        ${renderToolkitPanel(sub, maxMarks)}
                      </div>
                    </div>`;
                    })
                    .join('')}
                </div>`
          }
        </div>

        <div class="p-3 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button type="button" data-action="close-assignment-modal" class="h-9 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Close</button>
        </div>
      </div>
    </div>
  `;
}

function renderStudentAssignmentSubmitModal(state: PortalState): string {
  const m = state.studentSubmittingMaterial;
  if (!m) return '';

  const dl = formatDeadlineDisplay(m.assignmentDeadline);
  const mySub = (m.submissions || []).find((s) => s.studentId.toLowerCase() === state.currentUser.id.toLowerCase());
  const isLateNow = dl.isPast;
  const lateAllowed = m.allowLateSubmissions !== false;
  const cannotSubmit = isLateNow && !lateAllowed;

  return `
    <div class="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 no-print">
      <div class="w-full max-w-xl max-h-[92vh] overflow-y-auto card-surface flex flex-col animate-enter border-2 border-amber-400">
        <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900">
          <div>
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="px-2 py-0.5 rounded bg-[#0a2463] text-white text-[10px] font-bold">${esc(m.className)} · ${esc(m.subjectName)}</span>
              <span class="px-2 py-0.5 rounded bg-amber-400 text-[#071947] text-[10px] font-extrabold">Total: ${m.maxMarks || 10} Marks</span>
            </div>
            <h3 class="font-display text-base font-bold text-slate-900 dark:text-white mt-1">${esc(m.title)}</h3>
          </div>
          <button type="button" data-action="close-student-submit" class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 cursor-pointer">
            ${icon('close', 'w-4 h-4')}
          </button>
        </div>

        <form id="student-assignment-submit-form" data-material-id="${esc(m.id)}" class="p-5 space-y-4 text-xs">
          ${
            cannotSubmit
              ? `<div class="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-red-900 dark:text-red-200 space-y-1">
                  <p class="font-bold flex items-center gap-1.5">
                    ${icon('alert', 'w-4 h-4 text-red-600')}
                    <span>Submissions Closed</span>
                  </p>
                  <p>The deadline has passed (${esc(dl.label)}). Your teacher has set strict deadlines without late turn-ins.</p>
                </div>`
              : isLateNow
              ? `<div class="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 space-y-1">
                  <p class="font-bold flex items-center gap-1.5">
                    ${icon('alert', 'w-4 h-4 text-amber-600')}
                    <span>Late Submission Policy Notice</span>
                  </p>
                  <p>The original deadline passed on ${esc(dl.label)}. Late submissions are accepted with an automatic <strong>${m.latePenaltyPercent ?? 20}% mark deduction per day</strong>.</p>
                </div>`
              : `<div class="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                  ${icon('overview', 'w-4 h-4 text-emerald-600 shrink-0')}
                  <span>On-time submission window open (${esc(dl.label)}).</span>
                </div>`
          }

          ${
            mySub
              ? `<div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 space-y-1">
                  <p class="font-bold text-slate-900 dark:text-white">Previous Submission on File:</p>
                  <p class="text-[11px]">Submitted at ${esc(new Date(mySub.submittedAt).toLocaleString())}${mySub.fileName ? ` · ${esc(mySub.fileName)}` : ''} · Status: <strong>${esc(mySub.status)}</strong></p>
                  <p class="text-[11px] text-slate-500">Submitting again will replace your previous homework.</p>
                </div>`
              : ''
          }

          <div>
            <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Your Solution Text / Comments</label>
            <textarea name="submissionText" rows="3" placeholder="Write answers or notes about your homework..." class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs leading-relaxed"></textarea>
          </div>

          <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-dashed border-slate-300 dark:border-slate-600 space-y-2">
            <label class="block font-semibold text-slate-700 dark:text-slate-200">Attach PDF, DOC, DOCX, Image, ZIP, TXT, or MP3 · Lossless compression + SHA-256 verification</label>
            <input id="student-submission-file-input" type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,.zip,.txt,.mp3,image/*" class="block w-full text-xs cursor-pointer"/>
            <div id="student-file-preview-wrap" class="hidden flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px]">
              <span id="student-file-preview-name" class="font-semibold text-emerald-800 dark:text-emerald-300 truncate"></span>
              <button type="button" id="student-file-clear-btn" class="text-red-600 font-bold cursor-pointer shrink-0">Remove</button>
            </div>
          </div>

          <div>
            <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Optional Google Drive / Resource Link</label>
            <input name="fileUrl" type="url" placeholder="https://drive.google.com/..." class="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
          </div>

          <div class="flex gap-2 pt-2">
            <button type="button" data-action="close-student-submit" class="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Cancel</button>
            <button type="submit" ${cannotSubmit || state.busyAction === 'submit-assignment' ? 'disabled' : ''} class="flex-1 h-10 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold cursor-pointer disabled:opacity-50">
              ${busyBtnContent(state, 'submit-assignment', 'Turn In Homework')}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

export function renderDemoSandboxPage(state: PortalState): string {
  const pricing = getEffectiveLandingPricing(state);
  const emailGateActive = pricing.saasConfig.demoEmailRequired && !state.demoAccessUnlocked;

  return `
    <div class="min-h-screen bg-gradient-to-br from-slate-900 via-[#071947] to-[#0a2463] text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 selection:bg-amber-400 selection:text-slate-900">
      <div class="w-full max-w-xl space-y-6 animate-enter">
        <div class="text-center space-y-2">
          <a href="/" class="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-400 text-[#071947] shadow-xl mb-1 hover:scale-105 transition-transform cursor-pointer">
            ${icon('overview', 'w-7 h-7')}
          </a>
          <h1 class="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">Live Unlimited Demo Sandbox</h1>
          <p class="text-xs sm:text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
            Test and explore ${esc(pricing.saasConfig.brandName)} across 15 grades, student profiles, teachers, timetables, and daily fees in temporary browser memory — with no expiration.
          </p>
        </div>

        <div class="card-surface p-5 sm:p-8 space-y-5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 shadow-2xl rounded-2xl text-slate-900 dark:text-white">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div class="min-w-0">
              <h2 class="font-display text-base font-bold text-slate-900 dark:text-white">${emailGateActive ? 'Verify Email to Unlock Demo' : 'Select Demo Persona'}</h2>
              <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">${emailGateActive ? 'Enter your email address once for unlimited interactive testing' : 'Unlimited interactive testing · 100% isolated sandbox memory'}</p>
            </div>
            <span class="px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-400/40 text-amber-800 dark:text-amber-300 text-[11px] font-bold uppercase tracking-wide shrink-0">Unlimited Demo</span>
          </div>

          ${
            emailGateActive
              ? `<div class="space-y-3 text-xs">
                  <div class="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                    <button type="button" data-demo-gate-tab="request" class="h-9 rounded-lg text-xs font-bold cursor-pointer ${
                      (state.demoGateTab || 'request') === 'request'
                        ? 'bg-[#0a2463] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }">Request Demo (Max 3 Days)</button>
                    <button type="button" data-demo-gate-tab="login" class="h-9 rounded-lg text-xs font-bold cursor-pointer ${
                      state.demoGateTab === 'login'
                        ? 'bg-[#0a2463] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }">Approved Login &amp; OTP</button>
                  </div>
                  ${
                    state.demoStatusBanner
                      ? `<div class="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-200 font-medium">${esc(state.demoStatusBanner)}</div>`
                      : ''
                  }
                  ${
                    (state.demoGateTab || 'request') === 'request'
                      ? `<form id="demo-email-gate-form" class="space-y-3 text-xs">
                          <div class="space-y-1">
                            <label class="block font-bold text-slate-700 dark:text-slate-200">Valid Gmail / Email Address *</label>
                            <input type="email" name="email" required value="${esc(state.demoAccessEmail)}" placeholder="e.g. principal@gmail.com" class="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                          </div>
                          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div class="space-y-1">
                              <label class="block font-bold text-slate-700 dark:text-slate-200">Your Name (Optional)</label>
                              <input type="text" name="requesterName" placeholder="e.g. Ahmed Khan" class="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                            </div>
                            <div class="space-y-1">
                              <label class="block font-bold text-slate-700 dark:text-slate-200">School / Academy Name</label>
                              <input type="text" name="schoolName" value="${esc(state.demoAccessSchoolName)}" placeholder="e.g. Beacon Light Academy" class="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                            </div>
                          </div>
                          <div class="space-y-1">
                            <label class="block font-bold text-slate-700 dark:text-slate-200">Preferred Password (Optional)</label>
                            <input type="password" name="password" minlength="4" placeholder="Set your demo login password" class="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                          </div>
                          <button type="submit" ${state.busyAction === 'demo-access' ? 'disabled' : ''} class="w-full h-11 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white font-display font-extrabold text-xs inline-flex items-center justify-center gap-2 shadow-md cursor-pointer">
                            <span>${state.busyAction === 'demo-access' ? 'Sending Request...' : 'Request Super Admin Approval (Max 3 Days)'}</span>
                            ${icon('chevron-right', 'w-4 h-4')}
                          </button>
                        </form>`
                      : `<form id="demo-approved-login-form" class="space-y-3 text-xs">
                          <div class="space-y-1">
                            <label class="block font-bold text-slate-700 dark:text-slate-200">Approved Demo Email *</label>
                            <input type="email" name="email" required value="${esc(state.demoAccessEmail)}" placeholder="principal@gmail.com" class="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                          </div>
                          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div class="space-y-1">
                              <label class="block font-bold text-slate-700 dark:text-slate-200">Demo Password *</label>
                              <input type="password" name="password" required placeholder="Password from email" class="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                            </div>
                            <div class="space-y-1">
                              <label class="block font-bold text-slate-700 dark:text-slate-200">6-Digit OTP (First Login)</label>
                              <input type="text" name="otp" maxlength="6" placeholder="123456" class="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tracking-widest" />
                            </div>
                          </div>
                          <div class="flex flex-wrap items-center gap-2">
                            <button type="submit" ${state.busyAction === 'demo-login' ? 'disabled' : ''} class="flex-1 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-extrabold text-xs inline-flex items-center justify-center gap-2 shadow-md cursor-pointer">
                              <span>${state.busyAction === 'demo-login' ? 'Verifying...' : 'Verify OTP & Open Demo'}</span>
                            </button>
                            <button type="button" data-action="demo-resend-otp" class="h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold cursor-pointer">Resend Email OTP</button>
                          </div>
                          ${
                            state.demoLoginExpired
                              ? `<div class="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-2">
                                  <p class="text-[11px] font-bold text-red-600 dark:text-red-400">Demo Expired? Request Extra Days from Super Admin:</p>
                                  <div class="flex items-center gap-2">
                                    <input type="number" id="demo-extend-days-req" min="1" max="30" value="3" class="w-20 h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                                    <button type="button" data-action="request-demo-extension" class="flex-1 h-9 rounded-lg bg-amber-400 text-[#071947] text-xs font-extrabold cursor-pointer">Request Demo Extension</button>
                                  </div>
                                </div>`
                              : ''
                          }
                        </form>`
                  }
                </div>`
              : `<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button type="button" data-demo-login="admin" class="h-14 px-4 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white border border-amber-400/40 text-xs font-bold flex flex-col items-center justify-center gap-1 transition-transform hover:scale-[1.02] cursor-pointer shadow-md">
                    <div class="flex items-center gap-1.5">
                      ${icon('shield', 'w-4 h-4 text-amber-400 shrink-0')}
                      <span>Demo Principal</span>
                    </div>
                    <span class="text-[10px] opacity-75 font-normal">Full School Control</span>
                  </button>
                  <button type="button" data-demo-login="teacher" class="h-14 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex flex-col items-center justify-center gap-1 transition-transform hover:scale-[1.02] cursor-pointer shadow-md">
                    <div class="flex items-center gap-1.5">
                      ${icon('roster', 'w-4 h-4 text-amber-300 shrink-0')}
                      <span>Demo Teacher</span>
                    </div>
                    <span class="text-[10px] opacity-75 font-normal">Attendance &amp; Lessons</span>
                  </button>
                  <button type="button" data-demo-login="student" class="h-14 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071947] text-xs font-extrabold flex flex-col items-center justify-center gap-1 transition-transform hover:scale-[1.02] cursor-pointer shadow-md">
                    <div class="flex items-center gap-1.5">
                      ${icon('graduation', 'w-4 h-4 shrink-0')}
                      <span>Demo Student</span>
                    </div>
                    <span class="text-[10px] opacity-75 font-normal">Challans &amp; Grades</span>
                  </button>
                </div>`
          }

          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 text-[11px] text-slate-600 dark:text-slate-300 space-y-1.5">
            <p class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              ${icon('overview', 'w-3.5 h-3.5 text-[#0a2463] dark:text-amber-400')}
              <span>Sandbox Isolation Guarantee</span>
            </p>
            <p class="leading-relaxed">
              Nothing you do in this sandbox affects live school databases. Admin password changes stay locked and password reset tests stay inside the Sandbox Principal Inbox.
            </p>
          </div>

          <div class="pt-2 text-center flex flex-wrap items-center justify-center gap-4">
            <a href="/" class="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0a2463] dark:text-amber-400 hover:underline cursor-pointer">
              ${icon('arrow-left', 'w-3.5 h-3.5')}
              <span>Back to Home</span>
            </a>
            <button type="button" data-action="goto-login" class="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer">
              Sign In to Live School
            </button>
          </div>
        </div>

        <p class="text-center text-[11px] text-slate-400">
          ${esc(pricing.saasConfig.brandName)} · Digital School Management System
        </p>
      </div>
    </div>
  `;
}

// ==================== EXAM SCHEDULER, SEATING PLAN & OCR RESULTS VIEWS ====================

function renderAdminExamsView(state: PortalState): string {
  const sub = state.adminExamSubTab || 'rooms';
  const rooms = state.examRooms || [];
  const cycles = state.examCycles || [];
  const selectedCycle = cycles.find((c) => c.id === state.selectedExamCycleId) || cycles[0] || null;
  const activeRooms = rooms.filter((r) => r.active);
  const totalSeats = activeRooms.reduce((acc, r) => acc + r.rowsCount * r.seatsPerRow, 0);
  const allStudents = state.directory.filter((u) => u.role === 'student' && u.isActive !== false);
  const teachers = state.directory.filter((u) => u.role === 'teacher' && u.isActive !== false);
  const submissions = state.examResultSubmissions || [];
  const pendingResults = submissions.filter((s) => s.status === 'pending_approval').length;
  const classNames = Array.from(new Set(allStudents.map((s) => s.className))).filter(Boolean);
  if (classNames.length === 0) {
    classNames.push('Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5');
  }

  const subBar = `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Exam Scheduler, Mixed Seating &amp; Result Approvals</h2>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Configure Rooms/Halls, generate AI or manual datesheets, arrange mixed-class rows &amp; invigilators, and publish verified results.</p>
      </div>
      <div class="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl">
        <button type="button" data-admin-exam-subtab="rooms" class="h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${sub === 'rooms' ? 'bg-[#0a2463] text-white' : 'text-slate-600 dark:text-slate-300'}">1. Rooms &amp; Halls (${activeRooms.length})</button>
        <button type="button" data-admin-exam-subtab="scheduler" class="h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${sub === 'scheduler' ? 'bg-[#0a2463] text-white' : 'text-slate-600 dark:text-slate-300'}">2. DateSheet Scheduler (${cycles.length})</button>
        <button type="button" data-admin-exam-subtab="seating" class="h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${sub === 'seating' ? 'bg-[#0a2463] text-white' : 'text-slate-600 dark:text-slate-300'}">3. Seating &amp; Invigilators</button>
        <button type="button" data-admin-exam-subtab="results" class="h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${sub === 'results' ? 'bg-[#0a2463] text-white' : 'text-slate-600 dark:text-slate-300'}">4. Results${pendingResults > 0 ? ` (${pendingResults})` : ''}</button>
        <button type="button" data-admin-exam-subtab="test_series" class="h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${sub === 'test_series' ? 'bg-[#081A42] text-[#FFBA05]' : 'text-slate-600 dark:text-slate-300'}">5. Test Series (${(state.testSeriesSchedules || []).length})</button>
        <button type="button" data-admin-exam-subtab="performance" class="h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${sub === 'performance' ? 'bg-[#081A42] text-[#FFBA05]' : 'text-slate-600 dark:text-slate-300'}">6. Performance</button>
      </div>
    </div>
  `;

  if (sub === 'test_series') {
    const subjects = Array.from(new Set((state.subjectClasses || []).map((s) => s.subjectName))).filter(Boolean);
    return `<div class="space-y-5">${subBar}${renderTestSeriesView({
      schedules: state.testSeriesSchedules || [],
      classes: classNames,
      subjects,
      canManage: true,
    })}</div>`;
  }

  if (sub === 'performance') {
    return `<div class="space-y-5">${subBar}${renderStudentPerformanceHub({
      students: allStudents,
      examSubmissions: submissions,
      courseMaterials: state.courseMaterials || [],
      classFilter: state.perfClassFilter,
    })}</div>`;
  }

  if (sub === 'rooms') {
    return `
      <div class="space-y-5">
        ${subBar}
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div class="card-surface p-4">
            <span class="text-[11px] font-semibold text-slate-500">Active Rooms &amp; Halls</span>
            <p class="font-display text-2xl font-bold text-[#0a2463] dark:text-amber-300 mt-1 tabular-nums">${activeRooms.length}</p>
          </div>
          <div class="card-surface p-4">
            <span class="text-[11px] font-semibold text-slate-500">Total Seating Capacity</span>
            <p class="font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">${totalSeats} Seats</p>
          </div>
          <div class="card-surface p-4">
            <span class="text-[11px] font-semibold text-slate-500">Enrolled Students</span>
            <p class="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">${allStudents.length}</p>
          </div>
          <div class="card-surface p-4">
            <span class="text-[11px] font-semibold text-slate-500">Capacity Check</span>
            <p class="font-display text-sm font-bold mt-2 ${totalSeats >= allStudents.length ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-600'}">
              ${totalSeats >= allStudents.length ? '✓ Ready for Full Strength' : 'Add Rooms / Enable Hall'}
            </p>
          </div>
        </div>

        <form id="exam-room-form" class="card-surface p-5 space-y-4">
          <div class="border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Add or Configure Exam Room / Examination Hall</h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Example: Classroom with 4 rows &times; 6–7 seats per row, or Exam Hall with 8+ rows &times; 10 seats.</p>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-5 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Room / Hall # *</label>
              <input name="roomNumber" required placeholder="e.g. 104 or HALL-B" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Display Name</label>
              <input name="name" placeholder="e.g. Science Block 104" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Rows in Room *</label>
              <input name="rowsCount" type="number" min="1" max="30" value="4" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Seats per Row *</label>
              <input name="seatsPerRow" type="number" min="1" max="40" value="6" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div class="flex items-end gap-2">
              <label class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input type="checkbox" name="isHall" class="w-4 h-4 rounded" />
                <span>Big Hall</span>
              </label>
              <button type="submit" ${state.busyAction === 'exam-room' ? 'disabled' : ''} class="flex-1 h-10 px-3 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold cursor-pointer">
                ${busyBtnContent(state, 'exam-room', 'Save Room')}
              </button>
            </div>
          </div>
        </form>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          ${rooms
            .map(
              (r) => `
            <div class="card-surface p-4 space-y-3 border ${r.active ? 'border-emerald-300 dark:border-emerald-800' : 'border-slate-200 dark:border-slate-800 opacity-75'}">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="flex items-center gap-2">
                    <span class="font-display text-sm font-bold text-slate-900 dark:text-white">${esc(r.name)}</span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase ${r.isHall ? 'bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300' : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200'}">${r.isHall ? 'Exam Hall' : 'Classroom'}</span>
                  </div>
                  <p class="text-[11px] font-mono text-slate-500 mt-0.5">Code: ${esc(r.roomNumber)} · ${r.rowsCount} Rows &times; ${r.seatsPerRow} Seats = <strong>${r.totalCapacity} Seats</strong></p>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <button type="button" data-toggle-exam-room="${esc(r.id)}" class="h-7 px-2.5 rounded-lg text-[10px] font-bold cursor-pointer ${r.active ? 'bg-emerald-600 text-white' : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'}">${r.active ? 'Active' : 'Disabled'}</button>
                  <button type="button" data-delete-exam-room="${esc(r.id)}" class="h-7 px-2 rounded-lg border border-red-200 dark:border-red-800 text-red-600 dark:text-red-300 text-[10px] font-bold cursor-pointer">Del</button>
                </div>
              </div>
              <div class="grid grid-cols-4 gap-1 text-[10px] text-center font-mono">
                ${Array.from({ length: Math.min(4, r.rowsCount) })
                  .map((_, i) => `<div class="p-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">Row ${String.fromCharCode(65 + i)} (${r.seatsPerRow})</div>`)
                  .join('')}
              </div>
            </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  if (sub === 'scheduler') {
    return `
      <div class="space-y-5">
        ${subBar}
        <form id="exam-generate-form" class="card-surface p-5 space-y-4 border-l-4 border-l-[#0a2463]">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Auto / AI Exam DateSheet &amp; Seating Generator</h3>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">Measures active Room/Hall capacity (${totalSeats} seats across ${activeRooms.length} room(s)) vs student strength (${allStudents.length}) and builds the datesheet + mixed seating rows.</p>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Exam Name *</label>
              <input name="title" required value="Mid-Term Examinations 2027" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Start Date *</label>
              <input name="startDate" type="date" required value="${esc(state.selectedDate)}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">End Date (Optional)</label>
              <input name="endDate" type="date" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Paper Start Time</label>
              <input name="startTime" type="time" value="09:00" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Paper End Time</label>
              <input name="endTime" type="time" value="12:00" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Generation Mode</label>
              <select name="mode" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
                <option value="auto_with_seating">DateSheet + Mixed Seating Plan (AI &amp; Capacity)</option>
                <option value="datesheet_only">DateSheet Only (Timing &amp; Subjects)</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Default Max Marks</label>
              <input name="defaultMaxMarks" type="number" min="10" value="100" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <label class="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input type="checkbox" name="autoPublish" checked class="w-4 h-4 rounded" />
              <span>Publish Immediately to Teachers (Duties) &amp; Students (Seats)</span>
            </label>
            <button type="submit" ${state.busyAction === 'exam-generate' ? 'disabled' : ''} class="h-10 px-5 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold cursor-pointer">
              ${busyBtnContent(state, 'exam-generate', 'Generate DateSheet &amp; Mixed Seating')}
            </button>
          </div>
        </form>

        ${
          selectedCycle
            ? `<div class="card-surface p-5 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <div class="flex items-center gap-2">
                      <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">${esc(selectedCycle.title)}</h3>
                      <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase ${selectedCycle.status === 'published' ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-800'}">${esc(selectedCycle.status)}</span>
                    </div>
                    <p class="text-[11px] text-slate-500 mt-0.5">${esc(selectedCycle.aiSummary || `${selectedCycle.slots.length} paper slots`)}</p>
                  </div>
                  <div class="flex flex-wrap items-center gap-2">
                    <select data-select-exam-cycle class="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
                      ${cycles.map((c) => `<option value="${esc(c.id)}" ${c.id === selectedCycle.id ? 'selected' : ''}>${esc(c.title)} (${c.slots.length})</option>`).join('')}
                    </select>
                    <button type="button" data-toggle-exam-status="${esc(selectedCycle.id)}" class="h-9 px-3 rounded-xl text-xs font-bold cursor-pointer ${selectedCycle.status === 'published' ? 'border border-amber-300 text-amber-700 dark:text-amber-300' : 'bg-emerald-600 text-white'}">${selectedCycle.status === 'published' ? 'Set Draft' : 'Publish DateSheet'}</button>
                    <button type="button" data-admin-exam-subtab="seating" class="h-9 px-3 rounded-xl bg-[#0a2463] text-white text-xs font-bold cursor-pointer">Adjust Seating &amp; Duties &rarr;</button>
                    <button type="button" data-delete-exam-cycle="${esc(selectedCycle.id)}" class="h-9 px-3 rounded-xl border border-red-200 text-red-600 text-xs font-bold cursor-pointer">Delete</button>
                  </div>
                </div>

                <form id="exam-manual-slot-form" class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end">
                  <input type="hidden" name="cycleId" value="${esc(selectedCycle.id)}" />
                  <div>
                    <label class="block text-[10px] font-bold text-slate-500 mb-1">Add Manual Paper Date</label>
                    <input name="dateKey" type="date" required value="${esc(selectedCycle.startDate)}" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
                  </div>
                  <div>
                    <label class="block text-[10px] font-bold text-slate-500 mb-1">Class</label>
                    <input name="className" required placeholder="Class 1" list="exam-classes-list" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                    <datalist id="exam-classes-list">${classNames.map((cn) => `<option value="${esc(cn)}"></option>`).join('')}</datalist>
                  </div>
                  <div>
                    <label class="block text-[10px] font-bold text-slate-500 mb-1">Subject</label>
                    <input name="subjectName" required placeholder="Mathematics" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                  </div>
                  <div>
                    <label class="block text-[10px] font-bold text-slate-500 mb-1">Start – End</label>
                    <div class="flex gap-1">
                      <input name="startTime" type="time" value="09:00" class="w-1/2 h-9 px-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono" />
                      <input name="endTime" type="time" value="12:00" class="w-1/2 h-9 px-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono" />
                    </div>
                  </div>
                  <div>
                    <label class="block text-[10px] font-bold text-slate-500 mb-1">Max Marks</label>
                    <input name="maxMarks" type="number" value="100" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
                  </div>
                  <button type="submit" class="h-9 px-3 rounded-lg bg-[#0a2463] text-white text-xs font-bold cursor-pointer">+ Add Slot</button>
                </form>

                <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table class="w-full text-xs text-left">
                    <thead class="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th class="px-3 py-2 font-bold">Date</th>
                        <th class="px-3 py-2 font-bold">Timing</th>
                        <th class="px-3 py-2 font-bold">Class</th>
                        <th class="px-3 py-2 font-bold">Subject</th>
                        <th class="px-3 py-2 font-bold">Rooms &amp; Mixed Rows</th>
                        <th class="px-3 py-2 font-bold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                      ${selectedCycle.slots
                        .map(
                          (sl) => `
                        <tr>
                          <td class="px-3 py-2 font-mono">${esc(sl.dateKey)}</td>
                          <td class="px-3 py-2 font-mono">${esc(sl.startTime)} – ${esc(sl.endTime)}</td>
                          <td class="px-3 py-2 font-bold">${esc(sl.className)}</td>
                          <td class="px-3 py-2">${esc(sl.subjectName)} <span class="text-[10px] text-slate-400">(${sl.maxMarks}m)</span></td>
                          <td class="px-3 py-2 text-[11px]">${
                            sl.allocations.length > 0
                              ? sl.allocations
                                  .map((a) => `${esc(a.roomNumber)} (${a.rows.filter((r) => r.className === sl.className).map((r) => r.rowLabel).join(', ')})`)
                                  .join(' · ')
                              : '<span class="text-slate-400">DateSheet Only</span>'
                          }</td>
                          <td class="px-3 py-2 text-right">
                            <button type="button" data-remove-exam-slot="${esc(sl.id)}" class="text-red-600 hover:underline text-[11px] font-semibold cursor-pointer">Remove</button>
                          </td>
                        </tr>`
                        )
                        .join('')}
                    </tbody>
                  </table>
                </div>
              </div>`
            : `<div class="card-surface p-8 text-center text-xs text-slate-500">No exam datesheet generated yet. Fill the generator form above to build an automatic or manual exam schedule.</div>`
        }
      </div>
    `;
  }

  if (sub === 'seating') {
    const dayGroups = new Map<string, { dateKey: string; shiftLabel: string; allocations: Array<{ slotId: string; alloc: ExamCycle['slots'][number]['allocations'][number] }> }>();
    if (selectedCycle) {
      for (const sl of selectedCycle.slots) {
        for (const al of sl.allocations) {
          const gKey = `${sl.dateKey}::${al.roomId}`;
          if (!dayGroups.has(gKey)) {
            dayGroups.set(gKey, {
              dateKey: sl.dateKey,
              shiftLabel: sl.shiftLabel,
              allocations: [{ slotId: sl.id, alloc: al }],
            });
          }
        }
      }
    }

    return `
      <div class="space-y-5">
        ${subBar}
        ${
          !selectedCycle
            ? `<div class="card-surface p-8 text-center text-xs text-slate-500">Create or generate an Exam Cycle first under DateSheet Scheduler.</div>`
            : `<div class="card-surface p-5 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">Mixed-Class Seating Grid &amp; Invigilator Duties — ${esc(selectedCycle.title)}</h3>
                    <p class="text-[11px] text-slate-500">Adjust which class sits in Row A / Row B / Row C / Row D per room, or reassign the Room Invigilator Teacher (hidden from Students).</p>
                  </div>
                  <div class="flex items-center gap-2">
                    <select data-select-exam-cycle class="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
                      ${cycles.map((c) => `<option value="${esc(c.id)}" ${c.id === selectedCycle.id ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}
                    </select>
                    <button type="button" data-action="save-exam-cycle-edits" class="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">Save Seating &amp; Duties</button>
                  </div>
                </div>

                ${
                  dayGroups.size === 0
                    ? `<div class="p-6 text-center text-xs text-slate-500">This exam cycle was generated in DateSheet-Only mode or has no room allocations yet. Regenerate with "DateSheet + Mixed Seating Plan".</div>`
                    : `<div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        ${Array.from(dayGroups.values())
                          .map((grp) => {
                            const item = grp.allocations[0];
                            const al = item.alloc;
                            return `
                              <div class="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/60 dark:bg-slate-900/50">
                                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                                  <div>
                                    <span class="font-display text-sm font-bold text-[#0a2463] dark:text-amber-300">${esc(al.roomName)} (${esc(al.roomNumber)})</span>
                                    <p class="text-[11px] font-mono text-slate-500">${esc(grp.dateKey)} · ${esc(grp.shiftLabel)}</p>
                                  </div>
                                  <div class="flex items-center gap-1.5">
                                    <label class="text-[10px] font-bold text-slate-500">Invigilator:</label>
                                    <select data-invigilator-date="${esc(grp.dateKey)}" data-invigilator-room="${esc(al.roomId)}" class="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] font-semibold">
                                      <option value="">-- Unassigned --</option>
                                      ${teachers.map((t) => `<option value="${esc(t.id)}" ${al.invigilatorTeacherId === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
                                    </select>
                                  </div>
                                </div>
                                <div class="space-y-1.5">
                                  ${al.rows
                                    .map(
                                      (row, rIdx) => `
                                    <div class="flex items-center justify-between gap-2 p-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                                      <span class="font-mono font-bold text-slate-700 dark:text-slate-200 w-16">${esc(row.rowLabel)}</span>
                                      <select data-row-date="${esc(grp.dateKey)}" data-row-room="${esc(al.roomId)}" data-row-idx="${rIdx}" class="h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold">
                                        ${classNames.map((cn) => `<option value="${esc(cn)}" ${row.className === cn ? 'selected' : ''}>${esc(cn)}</option>`).join('')}
                                      </select>
                                      <span class="font-mono text-[11px] text-slate-500">Seats ${row.seatStart}–${row.seatEnd} (${row.seatCount})</span>
                                    </div>`
                                    )
                                    .join('')}
                                </div>
                              </div>`;
                          })
                          .join('')}
                      </div>`
                }
              </div>`
        }
      </div>
    `;
  }

  // 'results' sub-tab: Admin reviews Teacher OCR/manual result submissions & approves
  return `
    <div class="space-y-5">
      ${subBar}
      ${
        submissions.length === 0
          ? `<div class="card-surface p-10 text-center text-xs text-slate-500">No exam result lists submitted by teachers yet. When a teacher scans/submits marks, they appear here for Admin approval.</div>`
          : `<div class="space-y-4">
              ${submissions
                .map(
                  (subItem) => `
                <div class="card-surface p-5 space-y-3.5 border ${subItem.status === 'approved' ? 'border-emerald-300 dark:border-emerald-800' : subItem.status === 'rejected' ? 'border-red-300 dark:border-red-800' : 'border-amber-300 dark:border-amber-700'}">
                  <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                      <div class="flex items-center gap-2">
                        <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">${esc(subItem.examTitle)} · ${esc(subItem.className)} (${esc(subItem.subjectName)})</h3>
                        <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase ${subItem.status === 'approved' ? 'bg-emerald-600 text-white' : subItem.status === 'rejected' ? 'bg-red-600 text-white' : 'bg-amber-100 text-amber-900'}">${esc(subItem.status.replace('_', ' '))}</span>
                      </div>
                      <p class="text-[11px] text-slate-500 mt-0.5">Submitted by: <strong>${esc(subItem.teacherName)}</strong> · ${subItem.rows.length} Student(s) · Max Marks: ${subItem.maxMarks}</p>
                    </div>
                    <div class="flex items-center gap-2">
                      ${
                        subItem.status !== 'approved'
                          ? `<button type="button" data-approve-result="${esc(subItem.id)}" class="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">✓ Approve &amp; Publish to Students</button>
                             <button type="button" data-reject-result="${esc(subItem.id)}" class="h-9 px-3 rounded-xl border border-red-200 text-red-600 text-xs font-semibold cursor-pointer">Return</button>`
                          : `<span class="text-xs font-bold text-emerald-700 dark:text-emerald-400">✓ Published &amp; Saved</span>`
                      }
                    </div>
                  </div>
                  <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 max-h-64">
                    <table class="w-full text-xs text-left">
                      <thead class="bg-slate-50 dark:bg-slate-900">
                        <tr>
                          <th class="px-3 py-2 font-bold">Student ID</th>
                          <th class="px-3 py-2 font-bold">Name</th>
                          <th class="px-3 py-2 font-bold">Obtained / Max</th>
                          <th class="px-3 py-2 font-bold">Grade</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                        ${subItem.rows
                          .map(
                            (r) => `
                          <tr>
                            <td class="px-3 py-1.5 font-mono">${esc(r.studentId)}</td>
                            <td class="px-3 py-1.5 font-semibold">${esc(r.studentName)}</td>
                            <td class="px-3 py-1.5 font-mono font-bold">${r.obtainedMarks} / ${r.maxMarks}</td>
                            <td class="px-3 py-1.5 font-bold">${esc(r.grade)}</td>
                          </tr>`
                          )
                          .join('')}
                      </tbody>
                    </table>
                  </div>
                </div>`
                )
                .join('')}
            </div>`
      }
    </div>
  `;
}

function renderTeacherExamsView(state: PortalState): string {
  const sub = state.teacherExamSubTab || 'duty';
  const duties = state.teacherDuties || [];
  const cycles = state.examCycles || [];
  const papers = state.examPapers || [];
  const submissions = state.examResultSubmissions || [];
  const classOptions = Array.from(new Set((state.subjectClasses || []).map((s) => s.className)));
  const subjectOptions = Array.from(new Set((state.subjectClasses || []).map((s) => s.subjectName)));

  const subBar = `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">Exams, Invigilator Duty &amp; Voice Marks Entry</h2>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">View exam duties &amp; test series, build Exam Papers, or enter student marks by voice (English &amp; Urdu).</p>
      </div>
      <div class="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl">
        <button type="button" data-teacher-exam-subtab="duty" class="h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${sub === 'duty' ? 'bg-[#0a2463] text-white' : 'text-slate-600 dark:text-slate-300'}">My Duty &amp; DateSheet (${duties.length})</button>
        <button type="button" data-teacher-exam-subtab="papers" class="h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${sub === 'papers' ? 'bg-[#0a2463] text-white' : 'text-slate-600 dark:text-slate-300'}">Exam Papers (${papers.length})</button>
        <button type="button" data-teacher-exam-subtab="ocr" class="h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${sub === 'ocr' ? 'bg-[#081A42] text-[#FFBA05]' : 'text-slate-600 dark:text-slate-300'}">Marks Entry (Voice &amp; Manual)</button>
      </div>
    </div>
  `;

  if (sub === 'duty') {
    const dutyBySlotKey = new Set(duties.map((d) => `${d.dateKey}::${d.roomNumber}`));
    const testSeries = state.testSeriesSchedules || [];
    return `
      <div class="space-y-5">
        ${subBar}
        ${
          testSeries.length > 0
            ? `<div class="rounded-2xl border border-[#FFBA05]/60 bg-[#FFBA05]/10 p-4 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <h3 class="font-display text-sm font-bold text-[#081A42] dark:text-[#FFBA05]">Active Weekly Test Series (1st Period)</h3>
                  <span class="px-2 py-0.5 rounded bg-[#081A42] text-[#FFBA05] text-[10px] font-bold">${testSeries.length} Schedule(s)</span>
                </div>
                ${testSeries
                  .map(
                    (ts) => `<div class="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-xs space-y-1.5">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <strong>${esc(ts.title)} · ${esc(ts.className)}</strong>
                        <span class="text-[11px] text-[#64748B]">${esc(ts.startDate)} → ${esc(ts.endDate)}</span>
                      </div>
                      <div class="flex flex-wrap gap-1.5">
                        ${ts.slots.map((sl) => `<span class="px-2 py-0.5 rounded bg-[#F1F5F9] dark:bg-slate-800 text-[10px] font-semibold">${esc(sl.dayOfWeek)}: ${esc(sl.subjectName)} (${esc(sl.periodLabel)})</span>`).join('')}
                      </div>
                    </div>`,
                  )
                  .join('')}
              </div>`
            : ''
        }
        ${
          duties.length > 0
            ? `<div class="card-surface p-4 border-l-4 border-l-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/30 space-y-2">
                <p class="text-xs font-bold text-emerald-900 dark:text-emerald-200">✓ You have ${duties.length} Invigilator Duty assignment(s) on Exam Days:</p>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  ${duties
                    .map(
                      (d) => `<div class="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-xs">
                        <p class="font-bold text-slate-900 dark:text-white">${esc(d.dateKey)} · ${esc(d.startTime)}–${esc(d.endTime)}</p>
                        <p class="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">${esc(d.roomName)} (${esc(d.roomNumber)})</p>
                        <p class="text-[10px] text-slate-500">Classes: ${esc(d.classesInRoom.join(', '))}</p>
                      </div>`
                    )
                    .join('')}
                </div>
              </div>`
            : `<div class="card-surface p-4 border-l-4 border-l-slate-300 text-xs text-slate-600 dark:text-slate-300">
                No invigilator duty is currently assigned to your ID on upcoming published exam days.
              </div>`
        }

        ${
          cycles.length === 0
            ? `<div class="card-surface p-8 text-center text-xs text-slate-500">No published exam datesheets yet.</div>`
            : cycles
                .map(
                  (c) => `<div class="card-surface p-5 space-y-3">
                    <div class="flex items-center justify-between">
                      <h3 class="font-display text-base font-bold text-slate-900 dark:text-white">${esc(c.title)} (${esc(c.startDate)} – ${esc(c.endDate)})</h3>
                      <span class="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold uppercase">${c.slots.length} Papers</span>
                    </div>
                    <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                      <table class="w-full text-xs text-left">
                        <thead class="bg-slate-50 dark:bg-slate-900">
                          <tr>
                            <th class="px-3 py-2 font-bold">Date</th>
                            <th class="px-3 py-2 font-bold">Timing</th>
                            <th class="px-3 py-2 font-bold">Class &amp; Subject</th>
                            <th class="px-3 py-2 font-bold">Your Duty Status</th>
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                          ${c.slots
                            .map((sl) => {
                              const myAlloc = sl.allocations.find((a) => dutyBySlotKey.has(`${sl.dateKey}::${a.roomNumber}`) && a.invigilatorTeacherId);
                              return `<tr>
                                <td class="px-3 py-2 font-mono">${esc(sl.dateKey)}</td>
                                <td class="px-3 py-2 font-mono">${esc(sl.startTime)}–${esc(sl.endTime)}</td>
                                <td class="px-3 py-2"><strong>${esc(sl.className)}</strong> · ${esc(sl.subjectName)}</td>
                                <td class="px-3 py-2">${
                                  myAlloc
                                    ? `<span class="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">✓ Duty in ${esc(myAlloc.roomName)} (${esc(myAlloc.roomNumber)})</span>`
                                    : `<span class="text-slate-400">No Duty on this paper</span>`
                                }</td>
                              </tr>`;
                            })
                            .join('')}
                        </tbody>
                      </table>
                    </div>
                  </div>`
                )
                .join('')
        }
      </div>
    `;
  }

  if (sub === 'papers') {
    return `
      <div class="space-y-5">
        ${subBar}
        <form id="teacher-exam-paper-form" class="card-surface p-5 space-y-4">
          <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2">Create Exam Question Paper Blueprint</h3>
          <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Exam Title / Cycle</label>
              <select name="examId" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                ${cycles.map((c) => `<option value="${esc(c.id)}">${esc(c.title)}</option>`).join('')}
                <option value="custom">Term Assessment</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Class *</label>
              <input name="className" required value="${esc(classOptions[0] || 'Class 1')}" placeholder="Class 1" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Subject *</label>
              <input name="subjectName" required value="${esc(subjectOptions[0] || 'Mathematics')}" placeholder="Mathematics" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Max Marks *</label>
              <input name="maxMarks" type="number" min="10" value="100" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="sm:col-span-2">
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Paper Heading *</label>
              <input name="title" required placeholder="e.g. Mid-Term Paper — Algebra & Geometry" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Duration (Minutes)</label>
              <input name="durationMinutes" type="number" min="15" value="120" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Paper Questions / Sections *</label>
            <textarea name="questionsText" rows="5" required placeholder="Section A (20 Marks): Attempt all MCQs...&#10;Section B (40 Marks): Short Questions...&#10;Section C (40 Marks): Long Questions..." class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs leading-relaxed"></textarea>
          </div>
          <details class="border border-rose-400 rounded-xl p-3 text-xs"><summary class="text-rose-500 font-bold cursor-pointer">Visibility · Private unless shared</summary>
          <p class="my-2">Only selected recipients can view this paper after saving.</p>
          <div class="flex flex-wrap gap-4">${[['admin','Administrator'],['students','Students in this class'],...state.directory.filter(u=>u.role==='teacher'&&u.id!==state.currentUser.id).map(u=>['teacher:'+u.id,u.name+' · '+u.id])].map(([v,l])=>`<label><input type="checkbox" name="visibility" value="${esc(v)}"> ${esc(l)}</label>`).join('')}</div></details>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Instructions</label>
              <input name="instructions" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" value="Attempt all questions carefully." />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Import Questions (PDF, TXT or DOCX)</label>
              <input type="file" id="import-paper" accept=".txt,.docx,.pdf" class="block w-full text-xs text-slate-500 file:mr-2 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-slate-200 dark:file:bg-slate-800 file:text-slate-800 dark:file:text-slate-200 file:text-xs file:font-semibold cursor-pointer" />
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2 pt-1">
            <button type="submit" ${state.busyAction === 'exam-paper' ? 'disabled' : ''} class="h-10 px-5 rounded-xl bg-[#0a2463] hover:bg-[#13368a] text-white text-xs font-bold cursor-pointer">
              ${busyBtnContent(state, 'exam-paper', 'Save Exam Paper')}
            </button>
            <button type="button" data-preview-draft class="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer">Preview &amp; Export A4</button>
            <button type="button" data-cancel-edit class="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">Clear</button>
          </div>
        </form>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          ${papers
            .map(
              (p) => `<div class="card-surface p-4 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-display text-sm font-bold text-slate-900 dark:text-white">${esc(p.title)}</span>
                  <span class="px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200 text-[10px] font-bold">${p.maxMarks} Marks</span>
                </div>
                <p class="text-[11px] text-slate-500">${esc(p.className)} · ${esc(p.subjectName)} · ${p.durationMinutes} mins</p>
                <p class="text-xs font-bold text-rose-500">${p.teacherId!==state.currentUser.id?'Shared by '+esc(p.teacherName):p.visibility?.length?'Shared with '+esc(p.visibility.join(', ')):'Private · Only you'}</p><div class="flex flex-wrap gap-4 text-xs font-bold"><button class="cursor-pointer" data-paper="${esc(p.id)}">Preview & export</button>${p.teacherId===state.currentUser.id?`<button class="cursor-pointer" data-edit-paper="${esc(p.id)}">Edit</button><button class="cursor-pointer text-red-600" data-remove-paper="${esc(p.id)}">Delete</button>`:""}</div>
                <div class="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl">${esc(p.sections.map((sec) => `${sec.heading}: ${sec.questionText}`).join('\n'))}</div>
              </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  // 'ocr' sub-tab: Inline Voice Marks Entry (English & Urdu ID/Name matching) + Quick Manual Entry
  const ocrRows = state.ocrMarksRows || [];
  return `
    <div class="space-y-5">
      ${subBar}
      ${examCheckView}
      <div class="card-surface p-5 space-y-4 border-l-4 border-l-[#081A42]">
        <div>
          <h3 class="font-display text-sm font-bold text-[#081A42] dark:text-white">Quick Marks Entry (Voice &amp; Manual)</h3>
          <p class="text-[11px] text-slate-500 dark:text-slate-400">Speak student names or IDs with marks directly into the table below, paste typed lines, or add rows manually.</p>
        </div>

        ${renderVoiceMarksPanelHtml(state.ocrClassName || classOptions[0] || '')}

        <form id="teacher-ocr-scan-form" class="space-y-3.5">
          <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Exam Title</label>
              <select name="examId" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                ${cycles.map((c) => `<option value="${esc(c.id)}" ${state.ocrExamId === c.id ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}
                <option value="Mid-Term Exam" ${state.ocrExamId === 'Mid-Term Exam' ? 'selected' : ''}>Mid-Term Exam</option>
                <option value="Final Exam" ${state.ocrExamId === 'Final Exam' ? 'selected' : ''}>Final Exam</option>
                <option value="Test Series" ${state.ocrExamId === 'Test Series' ? 'selected' : ''}>Test Series</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Class *</label>
              <input name="className" required value="${esc(state.ocrClassName || classOptions[0] || 'Class 1')}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Subject *</label>
              <input name="subjectName" required value="${esc(state.ocrSubjectName || subjectOptions[0] || 'Mathematics')}" class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Max Marks *</label>
              <input name="maxMarks" type="number" min="1" value="${state.ocrMaxMarks || 100}" required class="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
            </div>
          </div>

          <div class="space-y-1.5">
            <label class="block text-xs font-bold text-slate-800 dark:text-slate-200">Typed Marks Entry (single or multiple students — spaces, dashes, or Urdu digits supported)</label>
            <textarea name="rawText" rows="4" placeholder="OS001 40&#10;OS-002 38&#10;Hamza Ali 30" class="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono">${esc(state.ocrTranscript)}</textarea>
            <div id="marks-id-suggestions" class="hidden rounded-xl border border-[#081A42]/20 dark:border-[#FFBA05]/40 bg-slate-50 dark:bg-slate-900 p-2 space-y-1 max-h-48 overflow-y-auto"></div>
          </div>

          <div class="quick-result assessment-panel">
            <strong>Single student quick entry</strong><div class="assessment-grid"><label>Student Login ID, name or nickname<input id="quick-student" autocomplete="off" placeholder="OS001 or Hamza"></label>
            <label>Marks<input id="quick-mark" type="number" min="0" step="0.5"></label></div>
            <div id="quick-student-suggestions" class="hidden rounded-xl border border-[#081A42]/20 dark:border-[#FFBA05]/40 bg-slate-50 dark:bg-slate-900 p-2 space-y-1 max-h-40 overflow-y-auto"></div>
            <p id="quick-student-preview" class="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hidden"></p>
            <button type="button" id="quick-send">Send to Admin</button>
            <p>Uses the exam, class and subject above. Automatically logged in Student Performance after approval.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="submit" ${state.busyAction === 'ocr-scan' ? 'disabled' : ''} class="h-10 px-5 rounded-xl bg-[#081A42] hover:bg-[#0B1F4B] text-[#FFBA05] text-xs font-extrabold cursor-pointer">
              ${busyBtnContent(state, 'ocr-scan', 'Send to Admin')}
            </button>
            <button type="button" data-action="add-ocr-row" class="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">+ Add Manual Row</button>
          </div>
        </form>

        ${
          ocrRows.length > 0
            ? `<div class="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                ${state.ocrResultNote ? `<p class="px-3 py-2 rounded-xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800 text-[11px] font-medium text-violet-900 dark:text-violet-200">${esc(state.ocrResultNote)}</p>` : ''}
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold text-slate-900 dark:text-white">Computerized Marks Preview (${ocrRows.length} Student(s))</span>
                  <button type="button" id="marks-word" class="text-xs font-bold text-indigo-500">Word draft</button><button type="button" data-action="submit-ocr-results" ${state.busyAction === 'submit-ocr-results' ? 'disabled' : ''} class="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                    ${busyBtnContent(state, 'submit-ocr-results', 'Send Marks List to Admin for Approval')}
                  </button>
                </div>
                <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table class="w-full text-xs text-left">
                    <thead class="bg-slate-50 dark:bg-slate-900">
                      <tr>
                        <th class="px-3 py-2 font-bold">Student ID / Roll</th>
                        <th class="px-3 py-2 font-bold">Student Name</th>
                        <th class="px-3 py-2 font-bold w-28">Obtained</th>
                        <th class="px-3 py-2 font-bold">Max</th>
                        <th class="px-3 py-2 font-bold">Grade</th>
                        <th class="px-2 py-2 font-bold w-10 text-center"></th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                      ${ocrRows
                        .map(
                          (row, idx) => `
                        <tr>
                          <td class="px-3 py-1.5"> ${!row.studentId||row.studentId.startsWith('ROW-')?`<select aria-label="Resolve student" data-select-student="${idx}" class="block text-xs text-red-600 max-w-52"><option value="">Confirm student · unclear match</option>${state.directory.filter(u=>u.role==='student'&&u.className===row.className).map(u=>'<option value="'+esc(u.id)+'">'+esc(u.name+' · '+u.id)+'</option>').join('')}</select>`:''}<input data-ocr-field="studentId" data-ocr-idx="${idx}" value="${esc(row.studentId)}" class="w-28 h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" /></td>
                          <td class="px-3 py-1.5"><input data-ocr-field="studentName" data-ocr-idx="${idx}" value="${esc(row.studentName)}" class="w-full min-w-36 h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" /></td>
                          <td class="px-3 py-1.5"><input data-ocr-field="obtainedMarks" data-ocr-idx="${idx}" type="number" step="0.5" min="0" max="${row.maxMarks}" value="${row.obtainedMarks}" class="w-20 h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold" /></td>
                          <td class="px-3 py-1.5 font-mono">${row.maxMarks}</td>
                          <td data-ocr-grade-cell class="px-3 py-1.5 font-bold">${esc(row.grade)}</td>
                          <td class="px-2 py-1.5 text-center"><button type="button" data-remove-ocr-row="${idx}" title="Remove row" class="w-7 h-7 rounded-lg border border-red-200 dark:border-red-800 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 text-xs font-bold cursor-pointer">&times;</button></td>
                        </tr>`
                        )
                        .join('')}
                    </tbody>
                  </table>
                </div>
              </div>`
            : ''
        }
      </div>

      ${
        submissions.length > 0
          ? `<div class="card-surface p-5 space-y-3">
              <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Your Submitted Result Lists</h3>
              <div class="space-y-2">
                ${submissions
                  .map(
                    (s) => `<div class="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <strong>${esc(s.examTitle)} · ${esc(s.className)} (${esc(s.subjectName)})</strong>
                        <p class="text-[11px] text-slate-500">${s.rows.length} Student(s) · Submitted ${esc(s.submittedAt.slice(0, 10))}</p>
                      </div>
                      <span class="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase ${s.status === 'approved' ? 'bg-emerald-600 text-white' : s.status === 'rejected' ? 'bg-red-600 text-white' : 'bg-amber-100 text-amber-800'}">${esc(s.status.replace('_', ' '))}</span>
                    </div>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }
    </div>
  `;
}

function sharedPapers(s:PortalState){
 return s.examPapers.length?'<section class="card-surface p-4 mb-4"><h3>Shared papers</h3>'+s.examPapers.map(p=>'<button class="border rounded-xl p-3 m-1 text-sm" data-paper="'+esc(p.id)+'">'+esc(p.title+' · '+p.subjectName+' · '+p.teacherName)+'</button>').join('')+'</section>':''
}
function renderStudentExamsView(state: PortalState): string {
  const sub = state.studentExamSubTab || 'datesheet';
  const seats = state.studentExamSeats || [];
  const cycles = state.examCycles || [];
  const summary = state.studentExamResults;

  const subBar = `
    <div class="course-mast card-surface p-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">My Exams, Seating &amp; Results</h2>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">View your official exam datesheet, assigned Room &amp; Row seat, and Overall, Course-wise &amp; Progress-wise results.</p>
      </div>
      <div class="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl">
        <button type="button" data-student-exam-subtab="datesheet" class="h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${sub === 'datesheet' ? 'bg-[#0a2463] text-white' : 'text-slate-600 dark:text-slate-300'}">DateSheet &amp; My Seat</button>
        <button type="button" data-student-exam-subtab="test_series" class="h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${sub === 'test_series' ? 'bg-[#081A42] text-[#FFBA05]' : 'text-slate-600 dark:text-slate-300'}">Test Series (${(state.testSeriesSchedules || []).length})</button>
        <button type="button" data-student-exam-subtab="results" class="h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${sub === 'results' ? 'bg-[#0a2463] text-white' : 'text-slate-600 dark:text-slate-300'}">Results (${summary?.totalGradedEntries || 0})</button>
      </div>
    </div>
  `;

  if (sub === 'test_series') {
    return `<div class="space-y-5">${subBar}${renderTestSeriesView({
      schedules: state.testSeriesSchedules || [],
      classes: [state.currentUser.className || 'All'],
      subjects: [],
      canManage: false,
    })}</div>`;
  }

  if (sub === 'datesheet') {
    const allSlots = cycles.flatMap((c) => c.slots.map((sl) => ({ examTitle: c.title, sl })));
    return `
      <div class="space-y-5">
        ${subBar}
        ${
          seats.length > 0
            ? `<div class="card-surface p-5 space-y-3 border-l-4 border-l-[#0a2463]">
                <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">My Exam Room &amp; Seat Assignments</h3>
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  ${seats
                    .map(
                      (st) => `<div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1 text-xs">
                        <div class="flex items-center justify-between gap-2">
                          <span class="font-bold text-[#0a2463] dark:text-amber-300">${esc(st.subjectName)}</span>
                          <span class="px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200 font-mono text-[10px] font-bold">${esc(st.roomNumber)}</span>
                        </div>
                        <p class="font-mono text-[11px] text-slate-600 dark:text-slate-300">${esc(st.dateKey)} · ${esc(st.startTime)}–${esc(st.endTime)}</p>
                        <p class="font-semibold text-emerald-700 dark:text-emerald-400">${esc(st.roomName)} · ${esc(st.rowLabel)} · Seat #${st.seatNumber}</p>
                      </div>`
                    )
                    .join('')}
                </div>
              </div>`
            : ''
        }

        ${
          allSlots.length === 0
            ? `<div class="card-surface p-8 text-center text-xs text-slate-500">No published exam datesheet for ${esc(state.currentUser.className || 'your class')} yet.</div>`
            : `<div class="card-surface p-5 space-y-3">
                <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Published Class DateSheet</h3>
                <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table class="w-full text-xs text-left">
                    <thead class="bg-slate-50 dark:bg-slate-900">
                      <tr>
                        <th class="px-3 py-2 font-bold">Exam</th>
                        <th class="px-3 py-2 font-bold">Date</th>
                        <th class="px-3 py-2 font-bold">Time</th>
                        <th class="px-3 py-2 font-bold">Subject</th>
                        <th class="px-3 py-2 font-bold">Max Marks</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                      ${allSlots
                        .map(
                          ({ examTitle, sl }) => `<tr>
                            <td class="px-3 py-2 font-semibold">${esc(examTitle)}</td>
                            <td class="px-3 py-2 font-mono">${esc(sl.dateKey)}</td>
                            <td class="px-3 py-2 font-mono">${esc(sl.startTime)}–${esc(sl.endTime)}</td>
                            <td class="px-3 py-2 font-bold">${esc(sl.subjectName)}</td>
                            <td class="px-3 py-2 font-mono">${sl.maxMarks}</td>
                          </tr>`
                        )
                        .join('')}
                    </tbody>
                  </table>
                </div>
              </div>`
        }
      </div>
    `;
  }

  // Student Approved Results: Overall + Course-wise + Progress-wise
  if (!summary || summary.totalGradedEntries === 0) {
    return `
      <div class="space-y-5">
        ${subBar}
        <div class="card-surface p-10 text-center text-xs text-slate-500">No Admin-approved exam results are published for your ID yet. Once your teacher submits marks and Principal/Admin approves them, your Overall, Course-wise, and Progress-wise results appear here.</div>
      </div>
    `;
  }

  return `
    <div class="space-y-5">
      ${subBar}
      <!-- 1. Overall Summary -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div class="card-surface p-4 border-l-4 border-l-[#0a2463]">
          <span class="text-[11px] font-semibold text-slate-500">Overall Marks</span>
          <p class="font-display text-2xl font-bold text-[#0a2463] dark:text-amber-300 mt-1 tabular-nums">${summary.overallObtained} / ${summary.overallMax}</p>
        </div>
        <div class="card-surface p-4 border-l-4 border-l-emerald-600">
          <span class="text-[11px] font-semibold text-slate-500">Overall Percentage</span>
          <p class="font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">${summary.overallPercentage}%</p>
        </div>
        <div class="card-surface p-4 border-l-4 border-l-amber-400">
          <span class="text-[11px] font-semibold text-slate-500">Overall Grade</span>
          <p class="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">${esc(summary.overallGrade)}</p>
        </div>
        <div class="card-surface p-4">
          <span class="text-[11px] font-semibold text-slate-500">Subjects Passed</span>
          <p class="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">${summary.passedSubjectsCount} / ${summary.totalGradedEntries}</p>
        </div>
      </div>

      <!-- 2. Course-Wise Breakdown -->
      <div class="card-surface p-5 space-y-3">
        <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Course-Wise Result Breakdown</h3>
        <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 dark:bg-slate-900">
              <tr>
                <th class="px-3 py-2 font-bold">Subject</th>
                <th class="px-3 py-2 font-bold">Latest Exam</th>
                <th class="px-3 py-2 font-bold">Obtained / Max</th>
                <th class="px-3 py-2 font-bold">Percentage</th>
                <th class="px-3 py-2 font-bold">Grade</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              ${summary.courseWise
                .map(
                  (c) => `<tr>
                    <td class="px-3 py-2 font-bold text-slate-900 dark:text-white">${esc(c.subjectName)}</td>
                    <td class="px-3 py-2 text-slate-600 dark:text-slate-300">${esc(c.latestExamTitle)}</td>
                    <td class="px-3 py-2 font-mono font-bold">${c.obtainedTotal} / ${c.maxTotal}</td>
                    <td class="px-3 py-2 font-mono font-bold text-emerald-700 dark:text-emerald-400">${c.percentage}%</td>
                    <td class="px-3 py-2 font-bold">${esc(c.grade)}</td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- 3. Progress-Wise Exam Trend -->
      <div class="card-surface p-5 space-y-3">
        <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Progress-Wise Exam Trend</h3>
        <div class="space-y-2.5">
          ${summary.progressWise
            .map(
              (pt) => `<div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span class="font-bold text-slate-900 dark:text-white">${esc(pt.examTitle)}</span>
                  <div class="flex items-center gap-2 font-mono">
                    <span>${pt.obtainedTotal}/${pt.maxTotal} (<strong>${pt.percentage}%</strong> · ${esc(pt.grade)})</span>
                    ${
                      pt.deltaFromPrevious !== null && pt.deltaFromPrevious !== undefined
                        ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${pt.deltaFromPrevious >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}">${pt.deltaFromPrevious >= 0 ? '+' : ''}${pt.deltaFromPrevious}%</span>`
                        : ''
                    }
                  </div>
                </div>
                <div class="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div class="h-full bg-[#0a2463] dark:bg-amber-400 rounded-full" style="width:${Math.min(100, Math.max(2, pt.percentage))}%"></div>
                </div>
              </div>`
            )
            .join('')}
        </div>
      </div>
    </div>
  `;
}



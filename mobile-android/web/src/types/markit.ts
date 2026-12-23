export type UserRole =
  | 'student'
  | 'teacher'
  | 'admin'
  | 'superadmin'
  | 'coordinator'
  | 'finance'
  | 'vice_principal';

export function isCoordinationStaffRole(role?: string | null): boolean {
  return role === 'coordinator' || role === 'finance' || role === 'vice_principal';
}

export type SchoolPlanType = 'monthly' | 'yearly' | 'custom' | 'lifetime';

export type ThemeMode = 'light' | 'dark';

export type AttendanceStatus = 'P' | 'A' | 'L';

export type SchoolModuleKey =
  | 'attendance'
  | 'exams'
  | 'courses'
  | 'fees'
  | 'incharges'
  | 'coordination'
  | 'leaves';

export interface SchoolModuleCatalogEntry {
  key: SchoolModuleKey;
  label: string;
  description: string;
  defaultMonthlyPrice: number;
  defaultYearlyPrice: number;
}

export const SCHOOL_MODULE_CATALOG: SchoolModuleCatalogEntry[] = [
  {
    key: 'attendance',
    label: 'Daily Attendance & Analytics',
    description: 'Student & teacher roll call, reports, exports & attendance insights',
    defaultMonthlyPrice: 1500,
    defaultYearlyPrice: 12000,
  },
  {
    key: 'exams',
    label: 'Exams, Seating & OCR Results',
    description: 'Exam cycles, room seating plan, teacher duty & marks approval',
    defaultMonthlyPrice: 1200,
    defaultYearlyPrice: 10000,
  },
  {
    key: 'courses',
    label: 'Courses, Voice Diary & Homework',
    description: 'Syllabus uploads, student submissions & assignment grading',
    defaultMonthlyPrice: 1200,
    defaultYearlyPrice: 10000,
  },
  {
    key: 'fees',
    label: 'Fees, Challans & Bank Slips',
    description: 'Monthly fee vouchers, scholarships & payment receipt verification',
    defaultMonthlyPrice: 1500,
    defaultYearlyPrice: 12000,
  },
  {
    key: 'incharges',
    label: 'Faculty, Sections & Timetable',
    description: 'Teacher allocations, classes/sections A–C & weekly timetable',
    defaultMonthlyPrice: 1000,
    defaultYearlyPrice: 8000,
  },
  {
    key: 'coordination',
    label: 'Staff, Coordination & Directory',
    description: 'Staff accounts, student/teacher IDs, passwords & support desk',
    defaultMonthlyPrice: 1000,
    defaultYearlyPrice: 8000,
  },
  {
    key: 'leaves',
    label: 'Leaves, Notices & Announcements',
    description: 'Leave requests, annual quotas, broadcasts & school circulars',
    defaultMonthlyPrice: 800,
    defaultYearlyPrice: 6000,
  },
];

export const ALL_SCHOOL_MODULE_KEYS: SchoolModuleKey[] = SCHOOL_MODULE_CATALOG.map((m) => m.key);

export function isSchoolModuleEnabled(
  enabledModules: SchoolModuleKey[] | null | undefined,
  mod: SchoolModuleKey
): boolean {
  if (!enabledModules) return true;
  return enabledModules.includes(mod);
}

export function mapSelectedModulesToKeys(selectedModules?: string[] | null): SchoolModuleKey[] {
  if (!Array.isArray(selectedModules)) return [...ALL_SCHOOL_MODULE_KEYS];
  const keys = new Set<SchoolModuleKey>();
  for (const raw of selectedModules) {
    const val = String(raw || '').trim().toLowerCase();
    if (!val) continue;
    const direct = SCHOOL_MODULE_CATALOG.find(
      (m) => m.key === val || m.label.toLowerCase() === val
    );
    if (direct) {
      keys.add(direct.key);
      continue;
    }
    if (val.includes('attendance') || val.includes('analytics') || val.includes('backup')) keys.add('attendance');
    if (val.includes('exam') || val.includes('seating') || val.includes('ocr')) keys.add('exams');
    if (val.includes('course') || val.includes('diary') || val.includes('homework')) keys.add('courses');
    if (val.includes('fee') || val.includes('challan') || val.includes('bank')) keys.add('fees');
    if (val.includes('timetable') || val.includes('section') || val.includes('faculty') || val.includes('incharge')) keys.add('incharges');
    if (val.includes('staff') || val.includes('coord') || val.includes('directory') || val.includes('document') || val.includes('id')) keys.add('coordination');
    if (val.includes('leave') || val.includes('sms') || val.includes('whatsapp') || val.includes('announcement') || val.includes('notice')) keys.add('leaves');
  }
  return Array.from(keys);
}

export interface GradeCatalogEntry {
  index: number; // 0..12
  name: string; // 'Nursery', 'Class 1'..'Class 12'
  code: string; // 'NUR', 'C1'..'C12'
  rangeStart: number; // 1, 101, 201...
  rangeEnd: number; // 100, 200, 300...
  nextGrade: string | null;
}

export const GRADE_CATALOG: GradeCatalogEntry[] = [
  { index: 0, name: 'PG', code: 'PG', rangeStart: 1, rangeEnd: 99, nextGrade: 'Nursery' },
  { index: 1, name: 'Nursery', code: 'NUR', rangeStart: 100, rangeEnd: 199, nextGrade: 'Prep' },
  { index: 2, name: 'Prep', code: 'PREP', rangeStart: 200, rangeEnd: 299, nextGrade: 'Class 1' },
  { index: 3, name: 'Class 1', code: 'C1', rangeStart: 300, rangeEnd: 399, nextGrade: 'Class 2' },
  { index: 4, name: 'Class 2', code: 'C2', rangeStart: 400, rangeEnd: 499, nextGrade: 'Class 3' },
  { index: 5, name: 'Class 3', code: 'C3', rangeStart: 500, rangeEnd: 599, nextGrade: 'Class 4' },
  { index: 6, name: 'Class 4', code: 'C4', rangeStart: 600, rangeEnd: 699, nextGrade: 'Class 5' },
  { index: 7, name: 'Class 5', code: 'C5', rangeStart: 700, rangeEnd: 799, nextGrade: 'Class 6' },
  { index: 8, name: 'Class 6', code: 'C6', rangeStart: 800, rangeEnd: 899, nextGrade: 'Class 7' },
  { index: 9, name: 'Class 7', code: 'C7', rangeStart: 900, rangeEnd: 999, nextGrade: 'Class 8' },
  { index: 10, name: 'Class 8', code: 'C8', rangeStart: 1000, rangeEnd: 1099, nextGrade: 'Class 9' },
  { index: 11, name: 'Class 9', code: 'C9', rangeStart: 1100, rangeEnd: 1199, nextGrade: 'Class 10' },
  { index: 12, name: 'Class 10', code: 'C10', rangeStart: 1200, rangeEnd: 1299, nextGrade: 'Class 11' },
  { index: 13, name: 'Class 11', code: 'C11', rangeStart: 1300, rangeEnd: 1399, nextGrade: 'Class 12' },
  { index: 14, name: 'Class 12', code: 'C12', rangeStart: 1400, rangeEnd: 1499, nextGrade: null },
];

export function getGradeBlockBounds(className: string): { start: number; end: number; entry: GradeCatalogEntry } {
  const entry =
    GRADE_CATALOG.find((g) => g.name.toLowerCase() === String(className || '').trim().toLowerCase()) ||
    GRADE_CATALOG[0];
  return { start: entry.rangeStart, end: entry.rangeEnd, entry };
}

export const PLATFORM_LAUNCH_DATE = '2027-03-02';
export const FEATURE_ONBOARDING_VERSION = '2027-stylish-tour-v5';

export type SectionLetter = string;
export const STANDARD_SECTION_LETTERS = ['A', 'B', 'C'] as const;

export interface ClassSectionConfig {
  code: string; // e.g. 'C1-A', 'C1-B', 'NUR-A'
  gradeCode: string; // 'NUR', 'C1'..'C12'
  gradeName: string; // 'Nursery', 'Class 1'..'Class 12'
  sectionLetter: SectionLetter; // 'A' | 'B' | 'C'
  label: string; // '1A', '1B', 'NUR-A'
  maxCapacity: number; // default 100 per section
  active: boolean;
  teacherId: string;
  teacherName?: string;
  enrolledCount?: number;
}

export interface TimetableSlot {
  id: string;
  className: string;
  sectionCode: string;
  periodNumber: number;
  isBreak?: boolean;
  subjectName: string;
  teacherId: string;
  teacherName?: string;
  startTime: string; // '08:00'
  endTime: string; // '08:40'
  durationMinutes: number; // 40, or 60 for Class 8 special period
  room: string;
  isSubstitution?: boolean;
  substituteForTeacherId?: string;
  substituteForTeacherName?: string;
  substituteTeacherId?: string;
  substituteTeacherName?: string;
  substitutionEndDate?: string;
}

export type TeacherAttendanceStatus = 'Present' | 'Late' | 'Leave' | 'Absent';

export interface TeacherAttendanceRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  teacherInitials: string;
  dateKey: string;
  status: TeacherAttendanceStatus;
  checkInTime?: string;
  isLate: boolean;
  lateNotified?: boolean;
  note?: string;
  markedBy: 'self' | 'admin' | 'leave';
  markedAt: string;
  markedAtMs: number;
  acceptedLeaveLocked?: boolean;
}

export interface TeacherSubstitution {
  id: string;
  permanentTeacherId: string;
  permanentTeacherName: string;
  substituteTeacherId: string;
  substituteTeacherName: string;
  classId?: string;
  classCode?: string;
  gradeLabel?: string;
  subjectClassIds: string[];
  subjectNames: string[];
  startDate: string;
  endDate: string;
  durationDays: number;
  reason?: string;
  status: 'pending' | 'active' | 'rejected' | 'completed' | 'cancelled';
  requestedByRole?: 'teacher' | 'admin';
  respondedAt?: string;
  createdAt: string;
  createdAtMs: number;
  endedAt?: string;
  endedReason?: string;
}

export type BankProvider =
  | 'easypaisa'
  | 'jazzcash'
  | 'raast'
  | 'meezan'
  | 'hbl'
  | 'alfalah'
  | 'ubl'
  | 'nbp'
  | 'bank_transfer'
  | 'other';

export interface PakistaniBankOption {
  provider: BankProvider;
  label: string;
  shortName: string;
  category: 'Mobile Wallet' | 'Raast / IBFT' | 'Commercial Bank';
}

export const PAKISTANI_BANKS_CATALOG: PakistaniBankOption[] = [
  { provider: 'easypaisa', label: 'EasyPaisa Mobile Account', shortName: 'EasyPaisa', category: 'Mobile Wallet' },
  { provider: 'jazzcash', label: 'JazzCash Mobile Account', shortName: 'JazzCash', category: 'Mobile Wallet' },
  { provider: 'raast', label: 'Raast Instant Transfer (IBAN / Mobile)', shortName: 'Raast', category: 'Raast / IBFT' },
  { provider: 'meezan', label: 'Meezan Bank Limited', shortName: 'Meezan Bank', category: 'Commercial Bank' },
  { provider: 'hbl', label: 'Habib Bank Limited (HBL)', shortName: 'HBL', category: 'Commercial Bank' },
  { provider: 'alfalah', label: 'Bank Alfalah Limited', shortName: 'Bank Alfalah', category: 'Commercial Bank' },
  { provider: 'ubl', label: 'United Bank Limited (UBL)', shortName: 'UBL', category: 'Commercial Bank' },
  { provider: 'nbp', label: 'National Bank of Pakistan (NBP)', shortName: 'NBP', category: 'Commercial Bank' },
  { provider: 'bank_transfer', label: 'MCB Bank Limited', shortName: 'MCB Bank', category: 'Commercial Bank' },
  { provider: 'bank_transfer', label: 'Allied Bank Limited (ABL)', shortName: 'Allied Bank', category: 'Commercial Bank' },
  { provider: 'bank_transfer', label: 'Faysal Bank Limited', shortName: 'Faysal Bank', category: 'Commercial Bank' },
  { provider: 'bank_transfer', label: 'BankIslami Pakistan', shortName: 'BankIslami', category: 'Commercial Bank' },
  { provider: 'bank_transfer', label: 'Askari Bank Limited', shortName: 'Askari Bank', category: 'Commercial Bank' },
  { provider: 'bank_transfer', label: 'Habib Metropolitan Bank', shortName: 'HabibMetro', category: 'Commercial Bank' },
  { provider: 'bank_transfer', label: 'The Bank of Punjab (BOP)', shortName: 'Bank of Punjab', category: 'Commercial Bank' },
  { provider: 'bank_transfer', label: 'Soneri Bank Limited', shortName: 'Soneri Bank', category: 'Commercial Bank' },
  { provider: 'other', label: 'SadaPay / NayaPay / Other Pakistani Bank', shortName: 'SadaPay / Other', category: 'Mobile Wallet' },
];

export interface SchoolBankAccount {
  id: string;
  provider: BankProvider;
  bankName: string;
  accountTitle: string;
  accountNumber: string;
  iban?: string;
  branchCode?: string;
  isActive: boolean;
}

export type FeeChallanStatus = 'Unpaid' | 'PendingVerification' | 'Paid' | 'Overdue';

export interface FeeChallanEntry {
  id: string;
  title: string;
  tuitionFee: number;
  examFee: number;
  otherFee: number;
  lateFine: number;
  amount: number;
  issueDate: string;
  dueDate: string;
  addedAt: string;
  addedAtMs?: number;
  addedBy?: string;
}

export interface FeeChallan {
  opened?: number;
  escalated?: boolean;
  id: string;
  challanNo: string;
  studentId: string;
  studentName: string;
  guardianName: string;
  className: string;
  sectionCode: string;
  title: string;
  monthLabel: string;
  issueDate: string;
  dueDate: string;
  tuitionFee: number;
  examFee: number;
  otherFee: number;
  lateFine: number;
  fixedLateFine?: number;
  dailyFineRate?: number;
  graceDays?: number;
  daysLate?: number;
  accumulatedLateFine?: number;
  baseAmount: number;
  scholarshipPercent: number;
  scholarshipAmount: number;
  scholarshipReason?: string;
  netAmount: number;
  status: FeeChallanStatus;
  autoLockOnOverdue: boolean;
  entries?: FeeChallanEntry[];
  paidAt?: string;
  paymentBankProvider?: BankProvider;
  paymentBankName?: string;
  paymentReference?: string;
  paymentDate?: string;
  paidAmount?: number;
  paymentProofMode?: 'computerized_receipt_deleted' | 'manual_trx';
  receiptDeletedAt?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  rejectionReason?: string;
  createdAt: string;
}

export interface StudentFeeLockNotice {
  studentId: string;
  studentName: string;
  className: string;
  sectionCode: string;
  schoolName: string;
  schoolLogo?: string;
  reason: string;
  totalDue: number;
  overdueCount: number;
  challans: FeeChallan[];
  bankAccounts: SchoolBankAccount[];
}

export interface UserProfile {
  id: string;
  role: UserRole;
  name: string;
  nickname?: string;
  bio?: string;
  subjectDetails?: string;
  title: string;
  subtitle: string;
  initials: string;
  className?: string;
  sectionCode?: string;
  sectionLabel?: string;
  campusCode: string;
  campusName: string;
  schoolId?: string;
  schoolName?: string;
  schoolPrefix?: string;
  schoolLogo?: string;
  schoolExpiresAt?: string | null;
  enabledModules?: SchoolModuleKey[];
  mustSetupProfile?: boolean;
  email?: string;
  customAnswers?: Record<string, UserProfileCustomAnswer>;
  multiCampusEnabled?: boolean;
  isMultiCampusHead?: boolean;
  parentSchoolId?: string;
  branchLabel?: string;
  maxCampuses?: number;
}

export interface SchoolFirebaseConfig {
  enabled: boolean;
  ownerEmail?: string;
  projectId: string;
  apiKey?: string;
  authDomain?: string;
  appId?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  measurementId?: string;
  updatedAt?: string;
  lastSyncedAt?: string;
}

export const FIREBASE_10K_QUOTA_LIMITS = {
  idealUsersTarget: 10_000,
  targetDurationDays: 365,
  maxCourseFileBytes: 250 * 1024, // 250 KB hard cap for teacher docs/PDFs
  maxCourseBase64Chars: 360_000, // ~250 KB base64 payload limit
  maxStudentSubmissionBytes: 150 * 1024, // 150 KB hard cap for student assignment files
  maxStudentBase64Chars: 220_000, // ~150 KB base64 payload limit
  maxImageBase64Chars: 140_000, // ~100 KB compressed image cap (logos/announcements)
} as const;

export type CloudDbProvider = 'platform' | 'firebase' | 'supabase' | 'cloudflare' | 'custom_postgres';

export interface SchoolCloudDbConfig {
  provider: CloudDbProvider;
  enabled: boolean;
  ownerEmail?: string;
  // Firebase
  projectId?: string;
  apiKey?: string;
  authDomain?: string;
  appId?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  measurementId?: string;
  // Supabase
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabaseServiceKey?: string;
  // Cloudflare D1 / R2
  cloudflareAccountId?: string;
  cloudflareD1DatabaseId?: string;
  cloudflareApiToken?: string;
  cloudflareWorkerUrl?: string;
  // Custom Hosting / PostgreSQL
  connectionString?: string;
  hostUrl?: string;
  dbName?: string;
  updatedAt?: string;
  lastSyncedAt?: string;
  migratedAt?: string;
  lastMigrationSummary?: string;
}

export interface SchoolStorageStats {
  schoolId: string;
  usedBytes: number;
  usedMb: number;
  limitMb: number;
  limitBytes: number;
  usedPct: number;
  isFull: boolean;
  counts: {
    students: number;
    teachers: number;
    courses: number;
    submissions: number;
    announcements: number;
  };
}

export interface PlatformQuotaOverview {
  databaseBytes?:number|null;
  totalUsedBytes: number;
  totalUsedMb: number;
  platformLimitMb: number;
  usedPct: number;
  totalRecords: number;
  schoolBreakdown: Array<{
    schoolId: string;
    schoolName: string;
    schoolCode: string;
    provider: CloudDbProvider;
    usedMb: number;
    limitMb: number;
    usedPct: number;
  }>;
}

export interface SaasDiscountVoucher {
  id: string;
  code: string;
  discountPercent: number;
  validForPlan: 'yearly';
  active: boolean;
  maxUses?: number;
  usedCount: number;
  expiresAt?: string | null;
  note?: string;
  createdAt: string;
}

export interface ModuleLaunchAnnouncement {
  id: string;
  moduleKey: string;
  title: string;
  description: string;
  platformScope: 'all' | 'web' | 'desktop_exe' | 'android_apk';
  launchedAtMs: number;
  expiresAtMs: number;
  launchedAt: string;
  expiresAt: string;
}

export interface SchoolTenant {
  id: string;
  code: string;
  name: string;
  principalName: string;
  adminId: string;
  adminPasswordVisible?: string;
  adminEmail?: string;
  adminPhone?: string;
  adminEmailVerified?: boolean;
  mustChangePassword?: boolean;
  logoUrl?: string;
  planType: SchoolPlanType;
  startsAt: string;
  expiresAt: string | null;
  isLocked: boolean;
  lockReason?: string;
  maxStudents: number;
  maxTeachers: number;
  storageLimitMb?: number;
  createdAt: string;
  teacherCount?: number;
  studentCount?: number;
  activeSessions?: number;
  factoryResetDone?: boolean;
  enabledModules?: SchoolModuleKey[];
  customFirebaseConfig?: SchoolFirebaseConfig;
  cloudDbConfig?: SchoolCloudDbConfig;
  multiCampusEnabled?: boolean;
  parentSchoolId?: string;
  branchLabel?: string;
  maxCampuses?: number;
}

export interface DispatchEmailLog {
  id: string;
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
  sentAt: string;
  status: 'Sent' | 'Delivered' | 'Queued' | 'Failed';
}

export interface DispatchWhatsAppLog {
  id: string;
  toPhone: string;
  recipientName: string;
  schoolName?: string;
  messageType: 'transactional' | 'campaign' | 'otp' | 'update';
  messageText: string;
  provider: string;
  deliveredLive: boolean;
  deliveryNote: string;
  sentAt: string;
  status: 'Sent' | 'Delivered' | 'Queued' | 'Failed';
}

export type AnnouncementAudience =
  | 'all'
  | 'teachers'
  | 'students'
  | 'class'
  | 'specific_students'
  | 'specific_teachers';

export type AnnouncementCategory = 'general' | 'tour' | 'form' | 'exam' | 'holiday' | 'urgent';

export type FormFieldType =
  | 'text'
  | 'textarea'
  | 'tel'
  | 'number'
  | 'date'
  | 'select'
  | 'photo'
  | 'file';

export interface DataFormField {
  id: string;
  label: string;
  type: FormFieldType;
  required?: boolean;
  options?: string[];
  acceptHint?: string;
}

export interface CompressedFilePayload {
  name: string;
  mime: string;
  encoding: 'none' | 'gzip' | 'image';
  data: string; // data URL for image, base64 for gzip/none
  originalSize: number;
  compressedSize: number;
}

export interface FormSubmissionRecord {
  id: string;
  announcementId: string;
  userId: string;
  userName: string;
  userRole: 'student' | 'teacher';
  className?: string;
  sectionCode?: string;
  answers: Record<string, string>;
  files: Record<string, CompressedFilePayload>;
  createdAt: string;
  createdAtMs: number;
  updatedAt?: string;
}

export const DEFAULT_DATA_FORM_PRESETS: Array<{ label: string; type: FormFieldType; required: boolean; options?: string[]; acceptHint?: string }> = [
  { label: 'Passport Size Photo', type: 'photo', required: true, acceptHint: 'Auto-compressed JPG' },
  { label: 'CNIC / B-Form Front Photo', type: 'photo', required: true, acceptHint: 'Auto-compressed JPG' },
  { label: 'CNIC / B-Form Back Photo', type: 'photo', required: false, acceptHint: 'Auto-compressed JPG' },
  { label: 'Birth Certificate / Document (PDF or Image)', type: 'file', required: false, acceptHint: 'PDF or Image, auto-compressed' },
  { label: 'CNIC / B-Form Number', type: 'text', required: true },
  { label: 'Parent / Guardian Phone', type: 'tel', required: true },
  { label: 'Home Address', type: 'textarea', required: false },
];

export interface TourFormField {
  id: string;
  label: string;
  required?: boolean;
  type?: 'text' | 'tel' | 'number';
}

export interface TourRegistration {
  id: string;
  announcementId: string;
  studentId: string;
  studentName: string;
  className: string;
  sectionCode?: string;
  answers: Record<string, string>;
  feeAmount: number;
  status: 'pending_fee' | 'proof_submitted' | 'paid';
  paymentBankName?: string;
  paymentReference?: string;
  paymentProofMode?: 'computerized_receipt_deleted' | 'manual_trx';
  receiptDeletedAt?: string;
  createdAt: string;
  createdAtMs: number;
  paidAt?: string;
}

export interface SchoolAnnouncement {
  id: string;
  title: string;
  message: string;
  imageUrl?: string;
  category?: AnnouncementCategory;
  targetAudience: AnnouncementAudience;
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
  showAsPopup: boolean;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  createdAtMs: number;
  schoolName: string;
  schoolLogo?: string;
  acknowledgedBy: string[];
}

export interface SaasPlatformBankDetails {
  provider: BankProvider;
  bankName?: string;
  accountTitle: string;
  accountNumber: string;
  iban?: string;
  instructions?: string;
}

export interface SaasLandingConfig {
  brandName: string;
  brandSubtitle: string;
  trustLabel: string;
  heroHeadlineStart: string;
  heroHeadlineHighlight: string;
  heroSubtitle: string;
  primaryCtaLabel: string;
  demoCtaLabel: string;
  featuresTitle: string;
  featuresSubtitle: string;
  modulesTitle: string;
  modulesSubtitle: string;
  pricingTitle: string;
  pricingSubtitle: string;
  monthlyCardHint: string;
  yearlyCardHint: string;
  contactTitle: string;
  contactSubtitle: string;
  contactEmail: string;
  demoEmailRequired: boolean;
  demoAccessLabel: string;
  requirePaymentVerification?: boolean;
  platformBank?: SaasPlatformBankDetails;
}

export interface SaasPricingFormula {
  pricingMode: 'formula' | 'fixed' | 'per_module';
  monthlyUnder2kPrice?: number;
  monthlyUnder5kPrice: number;
  monthlyAround5kPrice: number;
  monthlyAbove5kPrice: number;
  monthlyAbove10kPrice: number;
  yearlyUnder2kPrice?: number;
  yearlyUnder5kPrice: number;
  yearlyAround5kPrice: number;
  yearlyAbove5kPrice: number;
  yearlyAbove10kPrice: number;
  incrementPerExtra5k: number;
  modulePricesMonthly?: Partial<Record<SchoolModuleKey, number>>;
  modulePricesYearly?: Partial<Record<SchoolModuleKey, number>>;
}

export const DEFAULT_SAAS_LANDING_CONFIG: SaasLandingConfig = {
  brandName: 'MarkIt Campus',
  brandSubtitle: 'Digital School Management System',
  trustLabel: 'Trusted by 500+ Schools Across Pakistan',
  heroHeadlineStart: 'Transform Your School with',
  heroHeadlineHighlight: 'Smart School Management',
  heroSubtitle:
    'MarkIt Campus eliminates manual paperwork and daily campus stress. Manage admissions, student & teacher attendance, automated PDF/PNG fee challans, courses, timetables, and parent alerts — all inside one fast platform.',
  primaryCtaLabel: 'Portal Login (Principal / Teacher / Student)',
  demoCtaLabel: 'Create Demo Account',
  featuresTitle: 'Everything Your Campus Needs in One Suite',
  featuresSubtitle:
    'Built specifically for Pakistani schools, colleges, and academies to replace registers, slow spreadsheets, and manual fee books.',
  modulesTitle: 'Complete End-to-End School Modules',
  modulesSubtitle:
    'Every department in your school works together in one synchronized system with clear role permissions.',
  pricingTitle: "Invest in Your School's Digital Future",
  pricingSubtitle:
    'Flexible subscription plans starting at Rs. 6,000/mo for campuses under 2,000 users and Rs. 9,000/mo for ~5,000 users.',
  monthlyCardHint:
    'Starting at Rs. 6,000/mo (< 2,000 users) and scaling smoothly to Rs. 9,000/mo (~5,000 users).',
  yearlyCardHint:
    'Annual school operations starting at Rs. 25,000 (< 2,000 users) with voucher discount eligibility & full support.',
  contactTitle: 'Connect Directly With Admin Support',
  contactSubtitle:
    'Have questions about campus onboarding, custom modules, or school billing? Contact our Admin team directly by WhatsApp or Email.',
  contactEmail: 'admin@markitcampus.com',
  demoEmailRequired: true,
  demoAccessLabel: 'Unlimited Free Interactive Demo Access',
  requirePaymentVerification: false,
  platformBank: {
    provider: 'easypaisa',
    bankName: 'EasyPaisa Mobile Account',
    accountTitle: 'MarkIt Campus Billing',
    accountNumber: '0300 1234567',
    instructions: 'Send subscription fee via EasyPaisa, JazzCash, Raast, or any Pakistani Bank and upload your payment receipt screenshot below.',
  },
};

export const DEFAULT_SAAS_PRICING_FORMULA: SaasPricingFormula = {
  pricingMode: 'formula',
  monthlyUnder2kPrice: 6000,
  monthlyUnder5kPrice: 7500,
  monthlyAround5kPrice: 9000,
  monthlyAbove5kPrice: 15000,
  monthlyAbove10kPrice: 30000,
  yearlyUnder2kPrice: 25000,
  yearlyUnder5kPrice: 30000,
  yearlyAround5kPrice: 36000,
  yearlyAbove5kPrice: 45000,
  yearlyAbove10kPrice: 60000,
  incrementPerExtra5k: 5000,
  modulePricesMonthly: Object.fromEntries(
    SCHOOL_MODULE_CATALOG.map((m) => [m.key, m.defaultMonthlyPrice])
  ) as Record<SchoolModuleKey, number>,
  modulePricesYearly: Object.fromEntries(
    SCHOOL_MODULE_CATALOG.map((m) => [m.key, m.defaultYearlyPrice])
  ) as Record<SchoolModuleKey, number>,
};

export function getModuleUnitPrice(
  moduleKey: SchoolModuleKey,
  planType: 'monthly' | 'yearly',
  formula?: SaasPricingFormula
): number {
  const entry = SCHOOL_MODULE_CATALOG.find((m) => m.key === moduleKey);
  const fallback = entry ? (planType === 'yearly' ? entry.defaultYearlyPrice : entry.defaultMonthlyPrice) : 0;
  const map = planType === 'yearly' ? formula?.modulePricesYearly : formula?.modulePricesMonthly;
  const raw = map?.[moduleKey];
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? Math.round(raw) : fallback;
}

export function calculateSaasSubscriptionQuote(
  planType: 'monthly' | 'yearly',
  studentCountInput: number,
  formula: SaasPricingFormula = DEFAULT_SAAS_PRICING_FORMULA,
  includeHxAI: boolean = false,
  teacherCountInput: number = 0,
  discountPercentInput: number = 0,
  selectedModuleKeys?: SchoolModuleKey[]
): {
  price: number;
  originalPrice: number;
  discountPercent: number;
  discountAmount: number;
  basePrice: number;
  hxaiFee: number;
  tierLabel: string;
  isFormulaApplied: boolean;
  totalUsers: number;
  studentCount: number;
  teacherCount: number;
} {
  const f = { ...DEFAULT_SAAS_PRICING_FORMULA, ...formula };
  const monthlyUnder2k = Number(f.monthlyUnder2kPrice ?? DEFAULT_SAAS_PRICING_FORMULA.monthlyUnder2kPrice ?? 6000);
  const yearlyUnder2k = Number(f.yearlyUnder2kPrice ?? DEFAULT_SAAS_PRICING_FORMULA.yearlyUnder2kPrice ?? 25000);
  const students = Math.max(0, Math.round(Number(studentCountInput) || 0));
  const teachers = Math.max(0, Math.round(Number(teacherCountInput) || 0));
  const totalUsers = students + teachers;
  const hxaiFee = includeHxAI ? (planType === 'yearly' ? 10000 : 1000) : 0;

  let base = planType === 'yearly' ? yearlyUnder2k : monthlyUnder2k;
  let tierLabel = 'Starter Campus (< 2,000 Users)';
  let isFormulaApplied = f.pricingMode === 'formula';

  if (f.pricingMode === 'per_module') {
    const keys = Array.isArray(selectedModuleKeys)
      ? Array.from(new Set(selectedModuleKeys))
      : ALL_SCHOOL_MODULE_KEYS;
    base = keys.reduce((sum, key) => sum + getModuleUnitPrice(key, planType, f), 0);
    tierLabel = `Per-Module Plan (${keys.length} Module${keys.length === 1 ? '' : 's'} Selected)`;
    isFormulaApplied = false;
  } else if (f.pricingMode === 'fixed' || totalUsers <= 0) {
    base = planType === 'yearly' ? yearlyUnder2k : monthlyUnder2k;
    tierLabel = f.pricingMode === 'fixed' ? 'Standard Fixed Plan' : 'Starter Campus (< 2,000 Users)';
  } else if (totalUsers < 2000) {
    base = planType === 'yearly' ? yearlyUnder2k : monthlyUnder2k;
    tierLabel = `Starter Tier (< 2,000 Users · ${totalUsers.toLocaleString()} Total)`;
  } else if (totalUsers < 5000) {
    base = planType === 'yearly' ? f.yearlyUnder5kPrice : f.monthlyUnder5kPrice;
    tierLabel = `Growth Tier (2,000 – 4,999 Users · ${totalUsers.toLocaleString()} Total)`;
  } else if (totalUsers <= 5500) {
    base = planType === 'yearly' ? f.yearlyAround5kPrice : f.monthlyAround5kPrice;
    tierLabel = `5,000 Users Campus Tier (${totalUsers.toLocaleString()} Users)`;
  } else if (totalUsers <= 10000) {
    base = planType === 'yearly' ? f.yearlyAbove5kPrice : f.monthlyAbove5kPrice;
    tierLabel = `5,501 – 10,000 Users Tier (${totalUsers.toLocaleString()} Users)`;
  } else {
    const extraBlocks = Math.floor((totalUsers - 10001) / 5000);
    const extraAmount = extraBlocks * Math.max(0, f.incrementPerExtra5k);
    const baseAbove10k = planType === 'yearly' ? f.yearlyAbove10kPrice : f.monthlyAbove10kPrice;
    base = baseAbove10k + extraAmount;
    tierLabel = `Enterprise 10,000+ Users Tier (${totalUsers.toLocaleString()} Users)`;
  }

  const originalPrice = base + hxaiFee;
  // Vouchers strictly apply to Yearly plans only
  const appliedPct =
    planType === 'yearly'
      ? Math.max(0, Math.min(80, Math.round(Number(discountPercentInput) || 0)))
      : 0;
  const discountAmount = appliedPct > 0 ? Math.round((originalPrice * appliedPct) / 100) : 0;
  const finalPrice = Math.max(0, originalPrice - discountAmount);

  return {
    price: finalPrice,
    originalPrice,
    discountPercent: appliedPct,
    discountAmount,
    basePrice: base,
    hxaiFee,
    tierLabel,
    isFormulaApplied,
    totalUsers,
    studentCount: students,
    teacherCount: teachers,
  };
}

export interface PublicLandingConfig {
  monthlyPrice: number;
  yearlyPrice: number;
  rechargePhone: string;
  contactEmail: string;
  saasConfig: SaasLandingConfig;
  pricingFormula: SaasPricingFormula;
  activeModuleLaunch?: ModuleLaunchAnnouncement | null;
}

export type CustomerPaymentMethod = 'bank_raast' | 'direct_inquiry';

export interface CustomerSubscriptionRequest {
  id: string;
  schoolName: string;
  principalName: string;
  email: string;
  phone: string;
  location: string;
  studentCount: number;
  teacherCount: number;
  planType: 'monthly' | 'yearly';
  calculatedPrice: number;
  originalPrice?: number;
  voucherCode?: string;
  discountPercent?: number;
  discountAmount?: number;
  tierLabel: string;
  selectedModules: string[];
  notes?: string;
  paymentMethod: CustomerPaymentMethod;
  paymentReference?: string;
  paymentRefCode?: string;
  paymentStatus?: 'pending_payment' | 'awaiting_verification' | 'received_processing' | 'rejected';
  rejectionReason?: string;
  paymentVerified: boolean;
  paymentVerifiedAt?: string;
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
  provisionedSchoolId?: string;
  seenBySuperAdmin?: boolean;
  lastEmailSentAt?: string;
  lastEmailStatus?: string;
  createdAt: string;
}

export interface DemoAccessRequest {
  id: string;
  email: string;
  whatsappNumber?: string;
  otpChannel?: 'email' | 'whatsapp';
  schoolName?: string;
  requesterName?: string;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  approvedDays?: number;
  expiresAt?: string;
  otpRequired?: boolean;
  otpVerified?: boolean;
  extensionRequested?: boolean;
  extensionRequestedDays?: number;
  extensionReason?: string;
  extensionRequestedAt?: string;
  requestedAt: string;
  updatedAt?: string;
  lastDeliveredLive?: boolean;
  lastDeliveryNote?: string;
}

export type AdNetworkMixMode = 'smart_pk_yield' | 'mix' | 'admob_first' | 'adsterra_first';

export interface AdsterraConfig {
  enabled: boolean;
  requireAdForDemo: boolean;
  blockAdultAds: boolean;
  directLinkUrl: string;
  scriptKey?: string;
  scriptUrl?: string;
  videoAdUrl?: string;
  watchDurationSec: number;
  videoWatchDurationSec?: number;
  admobEnabled?: boolean;
  admobAppId?: string;
  admobRewardedUnitId?: string;
  admobBannerUnitId?: string;
  admobNativeUnitId?: string;
  admobAppOpenUnitId?: string;
  admobWebPublisherId?: string;
  admobWebRewardedSlot?: string;
  admobWebBannerSlot?: string;
  saasMixAdsEnabled?: boolean;
  adNetworkMixMode?: AdNetworkMixMode;
  updatedAt?: string;
}

export interface PublicAdsterraConfig extends AdsterraConfig {
  activeGate: boolean;
  hasAdMobRewarded?: boolean;
}

export const DEMO_ADSTERRA_UNITS = {
  websiteId: '6295024',
  directLinkUrl: 'https://araplhn.org/4/88bac71ecc7d0653a517fe025ca635e4',
  nativeBanner: {
    containerId: 'container-9376d33deb43742fb462c90f4306a2ec',
    scriptUrl: 'https://bauval.org/21/9376d33deb43742fb462c90f4306a2ec',
  },
  socialBarScriptUrl: 'https://bauval.org/14/ccdf582c2be59ba2a0e930c557592e64',
  banners: {
    rect300x250: {
      key: 'f5c5e5c2041c8e5a7551dbe244d00f41',
      scriptUrl: 'https://bauval.org/22/f5c5e5c2041c8e5a7551dbe244d00f41',
      width: 300,
      height: 250,
    },
    leaderboard728x90: {
      key: '0f26241442e5e3f8afc279656c1bd1c7',
      scriptUrl: 'https://bauval.org/22/0f26241442e5e3f8afc279656c1bd1c7',
      width: 728,
      height: 90,
    },
    mobile320x50: {
      key: '11149ac3b6fe3c12cdd62364b5774b5a',
      scriptUrl: 'https://bauval.org/22/11149ac3b6fe3c12cdd62364b5774b5a',
      width: 320,
      height: 50,
    },
    banner468x60: {
      key: 'f94793a628afbaef40a4f50e023ff536',
      scriptUrl: 'https://bauval.org/22/f94793a628afbaef40a4f50e023ff536',
      width: 468,
      height: 60,
    },
    skyscraper160x600: {
      key: '7ea36ea8584bc2ff9c761b4a78cfce5b',
      scriptUrl: 'https://bauval.org/22/7ea36ea8584bc2ff9c761b4a78cfce5b',
      width: 160,
      height: 600,
    },
    skyscraper160x300: {
      key: '1fb7b7f467412e2ab8414cb466112f0b',
      scriptUrl: 'https://bauval.org/22/1fb7b7f467412e2ab8414cb466112f0b',
      width: 160,
      height: 300,
    },
  },
  // Popunder URL intentionally excluded from auto-execution on educational pages for safety/UX.
  probeUrls: [
    'https://bauval.org/22/f5c5e5c2041c8e5a7551dbe244d00f41',
    'https://bauval.org/21/9376d33deb43742fb462c90f4306a2ec',
    'https://araplhn.org/4/88bac71ecc7d0653a517fe025ca635e4',
  ],
} as const;

export interface SuperAdminOverviewPayload {
  schools: SchoolTenant[];
  totals: {
    totalSchools: number;
    activeSchools: number;
    lockedSchools: number;
    expiredSchools: number;
    totalTeachers: number;
    totalStudents: number;
  };
  customerRequests?: CustomerSubscriptionRequest[];
  unseenCustomerCount?: number;
  demoRequests?: DemoAccessRequest[];
  emailLogs?: DispatchEmailLog[];
  whatsappLogs?: DispatchWhatsAppLog[];
  otpBypassEnabled?: boolean;
  loginLockoutConfig?: {
    enabled: boolean;
    maxAttempts: number;
    lockHours: number;
  };
  lockedDevices?: Array<{
    deviceKey: string;
    attempts: number;
    lastAttemptAtMs: number;
    lastUserId?: string;
    lockedUntilMs?: number;
    ipHint?: string;
  }>;
  brevoStatus?: {
    configured: boolean;
    maskedApiKey?: string;
    senderEmail: string;
    senderName: string;
    whatsappConfigured?: boolean;
    whatsappSenderNumber?: string;
    whatsappTemplateId?: string;
  };
  adsterraConfig?: AdsterraConfig;
  hxaiConfig?: HxAIConfig;
  vouchers?: SaasDiscountVoucher[];
  platformQuota?: PlatformQuotaOverview;
  activeModuleLaunch?: ModuleLaunchAnnouncement | null;
  superAdminAccount?: {
    id: string;
    name: string;
    rechargePhone?: string;
    rechargeMessage?: string;
    contactEmail?: string;
    monthlyPrice?: number;
    yearlyPrice?: number;
    saasConfig?: SaasLandingConfig;
    pricingFormula?: SaasPricingFormula;
  };
}

export interface ProvisionedUser {
  id: string;
  role: UserRole;
  name: string;
  email?: string;
  nickname?: string;
  bio?: string;
  subjectDetails?: string;
  className: string;
  sectionCode: string;
  subject?: string;
  guardianName?: string;
  guardianContact?: string;
  hasPassword: boolean;
  isActive?: boolean;
  mustSetupProfile?: boolean;
  feePortalLocked?: boolean;
  feeLockReason?: string;
  assignedPassword?: string;
  previousIds?: string[];
  promotedAt?: string;
  qualification?: string;
  monthlySalary?: number;
  customAnswers?: Record<string, UserProfileCustomAnswer>;
}

export type CustomProfileFieldTarget = 'all' | 'student' | 'teacher';
export type CustomProfileFieldType = 'text' | 'number' | 'date' | 'textarea' | 'select' | 'checkbox' | 'file';

export interface CustomProfileField {
  id: string;
  label: string;
  fieldType: CustomProfileFieldType;
  targetRole: CustomProfileFieldTarget;
  isRequired: boolean;
  placeholder?: string;
  options?: string[];
  fileAllowedTypes?: string; // e.g. '.png,.jpg,.jpeg,.pdf,.docx'
  createdAt: string;
}

export interface UserProfileCustomAnswer {
  fieldId: string;
  fieldLabel: string;
  fieldType: CustomProfileFieldType;
  value: string; // text or file base64 dataUrl
  fileName?: string;
  fileSizeBytes?: number;
}

export interface SubjectClass {
  id: string;
  className: string; // e.g. 'Nursery', 'Class 1'
  sectionCode: string; // 'NUR', 'C1'
  subjectName: string;
  teacherId: string;
  teacherName: string;
  teacherInitials: string;
  teacherBio?: string;
  teacherSubjectDetails?: string;
  schedule: string;
  room: string;
  enrolledCount: number;
  targetStudentIds?: string[];
  isSubstitution?: boolean;
  substituteForTeacherId?: string;
  substituteForTeacherName?: string;
  substituteTeacherId?: string;
  substituteTeacherName?: string;
  substitutionEndDate?: string;
  substitutionDays?: number;
}

export type CourseMaterialType = 'voice_log' | 'diary' | 'notes' | 'link' | 'assignment' | 'photo' | 'quiz' | 'pdf' | 'ppt' | 'doc';
export type CoursePdfAccessMode = 'open_only' | 'open_and_download';

export interface PhotoOriginalMeta {
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
}

export interface CourseMaterial {
  id: string;
  subjectClassId: string;
  className: string;
  sectionCode: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  title: string;
  chapterOrTopic?: string;
  description?: string;
  textContent?: string;
  voiceBullets?: string[];
  hasDiary?: boolean;
  diaryText?: string;
  diaryBullets?: string[];
  isVoiceLog?: boolean;
  materialType: CourseMaterialType;
  externalUrl?: string;
  hasPdf: boolean;
  pdfFileName?: string;
  pdfSizeBytes?: number;
  attachmentMimeType?: string;
  photoOriginalMeta?: PhotoOriginalMeta;
  pdfAccessMode: CoursePdfAccessMode;
  targetStudentIds?: string[];
  uploadDateKey: string;
  createdAt: string;
  createdAtMs: number;
  isSubstitution?: boolean;
  substituteForTeacherId?: string;
  substituteForTeacherName?: string;
  isAssignment?: boolean;
  similarityLimit?:number;
  aiLimit?:number;
  assignmentDeadline?: string;
  allowLateSubmissions?: boolean;
  latePenaltyPercent?: number;
  maxMarks?: number;
  submissions?: AssignmentSubmission[];
}

export interface SubmissionFileMeta {
  fileId: string;
  originalName: string;
  mimeType: string;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  compressionRatio: number; // e.g. 0.42 means 58% saved
  sha256: string;
  isLosslessCompressed: boolean;
  ownerId: string;
  assignmentId: string;
  uploadedAt: string;
  downloadCount: number;
  previewDataUrl?: string;
}

export interface QuestionMarkItem {
  id: string;
  label: string;
  questionWrittenCorrectly?: boolean | null;
  status: 'correct' | 'partial' | 'incorrect' | 'ungraded';
  maxMarks: number;
  obtainedMarks: number;
  feedback?: string;
  answerExcerpt?: string;
}

export interface CheckingAnnotation {
  id: string;
  page?: number;
  tool:
    | 'red-pen'
    | 'green-pen'
    | 'highlight'
    | 'underline'
    | 'strikethrough'
    | 'arrow'
    | 'rect'
    | 'circle'
    | 'text'
    | 'star'
    | 'eraser';
  color?: string;
  text?: string;
  x?: number;
  y?: number;
  x2?: number;
  y2?: number;
  points?: Array<{ x: number; y: number }>;
  createdAt: string;
}

export interface CheckingHistoryEntry {
  at: string;
  actor: string;
  action: 'draft_saved' | 'graded' | 'ai_checked' | 'published' | 'updated';
  summary: string;
}

export interface TestSeriesSlot {
  dayOfWeek: string; // Mon, Tue, Wed, Thu, Fri, Sat
  subjectName: string;
  teacherId?: string;
  teacherName?: string;
  periodLabel: string; // Always defaults to '1st Period'
  syllabusNote?: string;
}

export interface TestSeriesSchedule {
  id: string;
  title: string;
  className: string;
  sectionCode?: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  periodLabel: string; // e.g. '1st Period (Every Week)'
  slots: TestSeriesSlot[];
  createdBy: string;
  createdByName?: string;
  createdAt: string;
  notifiedAt?: string;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  submittedAt: string;
  fileUrl?: string;
  annotatedFileUrl?: string;
  fileName?: string;
  photoOriginalMeta?: PhotoOriginalMeta;
  fileMeta?: SubmissionFileMeta;
  submissionText?: string;
  marksObtained?: number;
  totalMarks?: number;
  isLate?: boolean;
  penaltyApplied?: number;
  status: 'Submitted' | 'Graded' | 'Rejected';
  checkingStatus?: 'pending' | 'draft' | 'completed';
  teacherFeedback?: string;
  improvementSuggestions?: string;
  questionMarks?: QuestionMarkItem[];
  annotations?: CheckingAnnotation[];
  checkingHistory?: CheckingHistoryEntry[];
  aiAssistSummary?: string;
  publishedToClassTeacherAt?: string;
  publishedToStudentAt?: string;
}

export type ExamType = 'Daily Test' | '1st Term' | '2nd Term' | '3rd Term' | 'Mid Papers' | 'Final Exam';

export interface ExamResultRecord {
  id: string;
  className: string;
  sectionCode: string;
  subjectName: string;
  examType: ExamType;
  teacherId: string;
  teacherName: string;
  dateKey: string;
  maxMarks: number;
  scores: Record<string, number>;
  status: 'Draft' | 'FinalizedByIncharge' | 'ApprovedByAdmin';
  createdAt: string;
}

export interface TeacherCourseUploadStat {
  teacherId: string;
  teacherName: string;
  teacherInitials: string;
  assignedSubjectsCount: number;
  assignedClasses: string[];
  uploadsOnSelectedDate: number;
  pdfsOnSelectedDate: number;
  linksOnSelectedDate: number;
  totalUploads: number;
  lastUploadAt?: string;
}

export type ExamStatus = 'Scheduled' | 'Completed' | 'Cancelled';

export interface ExamScheduleItem {
  id: string;
  examTitle: string;
  className: string; // e.g. 'Nursery', 'Class 1'..'Class 12', or 'ALL'
  sectionCode?: string;
  subjectName: string;
  examDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  room: string;
  totalMarks: number;
  passingMarks: number;
  invigilatorTeacherId?: string;
  invigilatorTeacherName?: string;
  syllabusNote?: string;
  status: ExamStatus;
  lastAlertSentAt?: string;
  createdBy: string;
  createdAt: string;
  createdAtMs: number;
}

export interface ClassInchargeAssignment {
  gradeCode: string;
  gradeName: string;
  teacherId: string;
  teacherName: string;
  teacherInitials: string;
  totalStudents: number;
}

export interface LockedModuleItem {
  id: string;
  title: string;
  subtitle: string;
  audience: 'all' | 'admin' | 'teacher' | 'student';
  description: string;
}

export const LOCKED_MODULES: LockedModuleItem[] = [
  {
    id: 'hxai_assistant',
    title: 'HxAI — Intelligent School Assistant',
    subtitle: 'Natural language school reports, Excel export & teacher assignment review',
    audience: 'all',
    description: 'HxAI is coming soon. Your intelligent school assistant is under development.',
  },
  {
    id: 'homework',
    title: 'Daily Diary & Homework Tracker',
    subtitle: 'Class tasks & parent homework notices',
    audience: 'all',
    description: 'Assign daily homework tasks, track digital submission status, and send instant parent notifications.',
  },
  {
    id: 'report_cards',
    title: 'Term Report Cards & GPA',
    subtitle: 'Exam grading, transcripts & PDF cards',
    audience: 'all',
    description: 'Compile term marks across subjects, compute GPA / percentage, and generate official PDF report cards.',
  },
  {
    id: 'ai_admin_copilot',
    title: 'AI Principal Copilot & Automation',
    subtitle: 'Automated timetable insights, fee & attendance alerts',
    audience: 'admin',
    description: 'Automate school operations: detect attendance anomalies, draft parent notices, and balance teacher workloads.',
  },
  {
    id: 'ai_teacher_assistant',
    title: 'AI Teacher Lesson & Quiz Assistant',
    subtitle: 'Generate lesson plans, worksheets & rubrics',
    audience: 'teacher',
    description: 'Draft chapter summaries, class quizzes, and differentiated exercises tailored to your assigned subjects.',
  },
  {
    id: 'ai_student_tutor',
    title: 'AI Student Study Buddy',
    subtitle: 'Concept explanations, revision help & practice quizzes',
    audience: 'student',
    description: 'Ask subject questions, get step-by-step explanations, and revise upcoming exam topics interactively.',
  },
  {
    id: 'library',
    title: 'Library & Book Circulation',
    subtitle: 'ISBN tracking, issue/return & fines',
    audience: 'all',
    description: 'Manage school library inventory, issue books to students and teachers with barcode scanning and auto fine calculation.',
  },
  {
    id: 'transport',
    title: 'School Transport & Bus GPS',
    subtitle: 'Bus routes, pickup points & live tracking',
    audience: 'all',
    description: 'Assign students to specific van/bus routes, track vehicle stops, and notify parents on arrival.',
  },
  {
    id: 'payroll',
    title: 'Staff Payroll & Tax Deductions',
    subtitle: 'Salary slips, allowances & loan advances',
    audience: 'admin',
    description: 'Automate monthly staff salary calculations based on attendance, advances, bonuses, and tax deductions with PDF slips.',
  },
  {
    id: 'online_classes',
    title: 'Virtual Live Classroom',
    subtitle: 'Live video lecture links & recorded sessions',
    audience: 'all',
    description: 'Integrate online video conference links directly into student & teacher timetables for remote schooling.',
  },
  {
    id: 'sms_whatsapp',
    title: 'Automated SMS & WhatsApp Gateway',
    subtitle: 'Instant alerts for absent, fee & exam notices',
    audience: 'admin',
    description: 'Bulk SMS and WhatsApp broadcast integration for automated attendance alerts and fee due reminders.',
  },
];

export const DEFAULT_RELATIVE_PASSWORD = 'academy123';

export function deriveSchoolPrefix(schoolName?: string, schoolCode?: string): string {
  // Always prioritize the explicit School Code assigned by Super Admin when it contains letters.
  const codeLetters = (schoolCode || '').trim().replace(/[^a-zA-Z]/g, '').toUpperCase();
  if (codeLetters.length >= 1) {
    return codeLetters.slice(0, 4);
  }
  const cleanName = (schoolName || '').trim();
  if (cleanName) {
    const words = cleanName
      .replace(/[^a-zA-Z0-9\s]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 0 && !['of', 'the', 'and', 'for', 'at', 'in'].includes(w.toLowerCase()));
    if (words.length >= 2) {
      return words
        .map((w) => w[0].toUpperCase())
        .join('')
        .slice(0, 4);
    }
    if (words.length === 1) {
      const w = words[0].toUpperCase();
      return w.slice(0, Math.min(4, Math.max(2, w.length)));
    }
  }
  return 'SCH';
}

export function formatSchoolUserId(prefix: string, role: 'student' | 'teacher', seqNum: number): string {
  const lettersOnly = (prefix || 'S').trim().replace(/[^a-zA-Z]/g, '');
  const schoolInitial = lettersOnly.charAt(0).toUpperCase() || 'S';
  const roleLetter = role === 'teacher' ? 'T' : 'S';
  const padded = String(Math.max(1, seqNum)).padStart(3, '0');
  return `${schoolInitial}${roleLetter}${padded}`;
}

export type PasswordResetSource = 'login_side' | 'inner_side';

export interface PasswordResetRequest {
  opened?: number;
  escalated?: boolean;
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  className: string;
  source: PasswordResetSource;
  reason?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  requestedAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
  issuedPassword?: string;
}

export interface UserNotification {
  id: string;
  targetUserId: string;
  title: string;
  message: string;
  type: 'promotion' | 'attendance' | 'leave' | 'system' | 'password_reset' | 'fee' | 'milestone' | 'announcement' | 'exam';
  senderRole?: 'admin' | 'vice_principal' | 'finance' | 'coordinator' | 'teacher' | 'student' | 'system';
  senderLabel?: string;
  senderId?: string;
  createdAt: string;
  read: boolean;
}

export interface StudentRosterItem {
  id: string;
  roll: string;
  rollCode: string;
  name: string;
  nickname?: string;
  guardianName: string;
  initials: string;
  status: AttendanceStatus;
  remark?: string;
  leaveReason?: string;
  acceptedLeaveLocked?: boolean;
}

export interface ClassSection {
  id: string;
  code: string;
  gradeCode?: string;
  sectionLetter?: SectionLetter;
  maxCapacity?: number;
  dateKey?: string;
  gradeGroup: 'g8' | 'g9' | 'g10';
  gradeLabel: string;
  sectionLabel: string;
  subject: string;
  room: string;
  period: string;
  timeRange: string;
  submittedTime?: string;
  submittedAtMs?: number;
  lastSyncedAt?: string;
  teacherId: string;
  teacherName: string;
  teacherCode: string;
  totalStudents: number;
  status: 'marked' | 'pending' | 'upcoming';
  overdueMinutes?: number;
  newlyAssigned?: boolean;
  lateCount: number;
  students: StudentRosterItem[];
  isSubstitutionClass?: boolean;
  substituteForTeacherId?: string;
  substituteForTeacherName?: string;
  substitutedToTeacherId?: string;
  substitutedToTeacherName?: string;
  substitutionEndDate?: string;
  substitutionDays?: number;
  substitutionId?: string;
}

export interface DailyTrendPoint {
  dateKey: string;
  day: string;
  rate: number;
  markedClasses: number;
  totalClasses: number;
}

export interface ServerTimeContext {
  timeZone?: string;
  localTime?: string;
  dateKey?: string;
}

let serverTimeContextReader: (() => ServerTimeContext | undefined) | null = null;

export function registerServerTimeContextReader(
  reader: () => ServerTimeContext | undefined
) {
  serverTimeContextReader = reader;
}

export function getServerTimeContext(): ServerTimeContext | undefined {
  return serverTimeContextReader ? serverTimeContextReader() : undefined;
}

export function getActiveTimeZone(): string {
  if (typeof window !== 'undefined') {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Karachi';
    } catch {
      return 'Asia/Karachi';
    }
  }
  const ctxTz = getServerTimeContext()?.timeZone;
  if (ctxTz) {
    try {
      Intl.DateTimeFormat(undefined, { timeZone: ctxTz });
      return ctxTz;
    } catch {
      // fall through
    }
  }
  return 'Asia/Karachi';
}

export function getTodayDateKey(explicitTimeZone?: string): string {
  const now = new Date();
  if (typeof window !== 'undefined' && !explicitTimeZone) {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const ctxDate = !explicitTimeZone ? getServerTimeContext()?.dateKey : undefined;
  if (ctxDate && /^\d{4}-\d{2}-\d{2}$/.test(ctxDate)) {
    return ctxDate;
  }
  const tz = explicitTimeZone || getActiveTimeZone();
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fall through
  }
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return getTodayDateKey();
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(dt.getTime())) return getTodayDateKey();
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  const y = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
}

export function diffDaysDateKeys(fromKey: string, toKey: string): number {
  const m1 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fromKey);
  const m2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(toKey);
  if (!m1 || !m2) return 0;
  const dt1 = Date.UTC(Number(m1[1]), Number(m1[2]) - 1, Number(m1[3]));
  const dt2 = Date.UTC(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]));
  return Math.round((dt2 - dt1) / (1000 * 60 * 60 * 24));
}

export interface StudentRecentDay {
  id: string;
  dateKey: string;
  dayNumber: string;
  subject: string;
  dateLabel: string;
  teacher: string;
  period: string;
  status: 'Present' | 'Absent' | 'Leave' | 'Late';
  note?: string;
}

export interface StudentSubjectStat {
  subject: string;
  teacher: string;
  attended: number;
  total: number;
  percentage: number;
  room: string;
  schedule: string;
}

export const DEFAULT_ANNUAL_LEAVE_LIMIT = 12;
export const DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT = 12;

export type LeaveRequestStatus = 'Pending' | 'Approved' | 'Rejected' | 'Acknowledged';

export interface UserLeaveQuota {
  year: number;
  limit: number;
  usedDays: number;
  remainingDays: number;
  approvedCount: number;
  pendingCount: number;
  rejectedCount: number;
}

export interface StudentLeaveRequest {
  id: string;
  applicantRole?: 'student' | 'teacher';
  studentId: string;
  studentName: string;
  gradeSection: string;
  type: 'Sick' | 'Family' | 'Other';
  fromDate: string;
  toDate: string;
  days: number;
  reason: string;
  attachmentName?: string;
  submittedAt: string;
  status: LeaveRequestStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  autoMarkedPresent?: boolean;
  annualUsedAfter?: number;
  annualLimit?: number;
  coverTeacherId?: string;
  coverTeacherName?: string;
}

export interface MonthlyCatalogPoint {
  monthKey: string;
  label: string;
  present: number;
  absent: number;
  leave: number;
  rate: number;
}

export interface StudentYearSummary {
  studentId: string;
  studentName: string;
  nickname?: string;
  className: string;
  classInchargeName: string;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  totalMarkedDays: number;
  attendanceRate: number;
  leaveRequestsSent: number;
  leaveApproved: number;
  leaveRejected: number;
  leavePending: number;
  leaveDaysUsed: number;
  annualLeaveLimit: number;
  remainingLeaves: number;
  monthlyCatalog: MonthlyCatalogPoint[];
  recentDays: StudentRecentDay[];
}

export interface ClassYearSummary {
  gradeCode: string;
  gradeName: string;
  classInchargeName: string;
  totalStudents: number;
  presentMarks: number;
  absentMarks: number;
  leaveMarks: number;
  totalMarks: number;
  attendanceRate: number;
}

export interface TeacherYearSummary {
  teacherId: string;
  teacherName: string;
  email: string;
  phone: string;
  qualification: string;
  presentDays: number;
  lateDays: number;
  absentDays: number;
  leaveDays: number;
  totalMarkedDays: number;
  attendanceRate: number;
  currentMonthPresent: number;
  currentMonthAbsent: number;
  currentMonthLeave: number;
  todayStatus: string;
  todayCheckInTime?: string;
  monthlyCatalog: MonthlyCatalogPoint[];
  recentDays: { dateKey: string; dateLabel: string; status: string; note?: string }[];
}

export interface YearAnalyticsPayload {
  year: number;
  availableYears: number[];
  annualLeaveLimit: number;
  overallPresent: number;
  overallAbsent: number;
  overallLeave: number;
  overallRate: number;
  monthlyCatalog: MonthlyCatalogPoint[];
  byClass: ClassYearSummary[];
  students: StudentYearSummary[];
  teachers: TeacherYearSummary[];
}

export interface TeacherAllocation {
  teacherId: string;
  name: string;
  initials: string;
  subject: string;
  wing: string;
  assignedSectionCodes: string[];
  pendingSlot?: {
    code: string;
    label: string;
    room: string;
  };
}

export type AuditCategory = 'leave' | 'edit' | 'roster' | 'promotion';

export interface AuditLogEvent {
  id: string;
  category: AuditCategory;
  badgeLabel: string;
  secondaryBadge?: string;
  timestamp: string;
  dateLabel: string;
  title: string;
  target: string;
  actor: string;
  actorRole?: string;
  changeSummary: string;
  fromValue?: string;
  toValue?: string;
  reason: string;
  acknowledged: boolean;
  hiddenForPrincipal?: boolean;
  hiddenForVp?: boolean;
}

export type SchoolExpenseCategory =
  | 'Utilities / Bills'
  | 'Salaries'
  | 'Maintenance'
  | 'Stationery'
  | 'Transport'
  | 'Event / Misc'
  | 'Other';

export const SCHOOL_EXPENSE_CATEGORIES: SchoolExpenseCategory[] = [
  'Utilities / Bills',
  'Salaries',
  'Maintenance',
  'Stationery',
  'Transport',
  'Event / Misc',
  'Other',
];

export interface SchoolExpenseRecord {
  id: string;
  dateKey: string;
  category: SchoolExpenseCategory;
  title: string;
  amount: number;
  paymentMode: 'Cash' | 'Bank' | 'Online' | 'Cheque';
  notes?: string;
  createdBy: string;
  createdById: string;
  createdAt: string;
  submittedToPrincipal: boolean;
  submittedAt?: string;
}

export interface WatchlistStudent {
  id: string;
  name: string;
  gradeSection: string;
  consecutiveDays: number;
  lastPresent: string;
  guardianContact: string;
  notified: boolean;
}

export const LEAVE_ISSUE_REASONS = [
  { label: 'Major Issue', icon: 'report_problem' },
  { label: 'Sick Leave', icon: 'medical_services' },
  { label: 'Urgent Leave', icon: 'schedule' },
  { label: 'Family Emergency', icon: 'family_restroom' },
  { label: 'Medical Appointment', icon: 'stethoscope' },
  { label: 'Bereavement', icon: 'volunteer_activism' },
  { label: 'Official School Duty', icon: 'school' },
  { label: 'Transport / Weather Issue', icon: 'commute' },
  { label: 'Religious Observance', icon: 'mosque' },
  { label: 'Other', icon: 'edit_note' },
] as const;

export const LEAVE_REJECTION_REASONS = [
  'Annual leave limit exceeded',
  'Insufficient attendance percentage',
  'Late notice / untimed application',
  'Exam or assessment test conflict',
  'Missing guardian verification note',
  'Incomplete reason details',
  'Other policy restriction',
] as const;

export interface MonthlyOffWeekdayRule {
  weekday: number; // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  nth: 1 | 2 | 3 | 4 | 5; // 1st..4th, or 5=last occurrence of that weekday in the month
}

export interface WorkingScheduleConfig {
  workingDays: number[]; // 0=Sun..6=Sat
  offWeekdaysOfMonth?: MonthlyOffWeekdayRule[];
  customOffDates?: string[]; // YYYY-MM-DD
  updatedAt?: string;
}

export const DEFAULT_WORKING_SCHEDULE: WorkingScheduleConfig = {
  workingDays: [1, 2, 3, 4, 5, 6], // Mon–Sat open by default, Sunday off
  offWeekdaysOfMonth: [],
  customOffDates: [],
};

export const WEEKDAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const WEEKDAY_NAMES_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export function isDateOffDay(
  dateKey: string,
  schedule?: WorkingScheduleConfig | null
): { isOff: boolean; reason?: string } {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return { isOff: false };
  const cfg = schedule && Array.isArray(schedule.workingDays) && schedule.workingDays.length > 0
    ? schedule
    : DEFAULT_WORKING_SCHEDULE;

  if (Array.isArray(cfg.customOffDates) && cfg.customOffDates.includes(dateKey)) {
    return { isOff: true, reason: 'Scheduled Holiday / Custom Off Day' };
  }

  const dt = new Date(`${dateKey}T12:00:00Z`);
  if (!Number.isFinite(dt.getTime())) return { isOff: false };
  const weekday = dt.getUTCDay(); // 0=Sun..6=Sat
  const dayOfMonth = dt.getUTCDate();
  const nth = Math.ceil(dayOfMonth / 7); // 1..5
  const nextWeek = new Date(dt.getTime() + 7 * 86_400_000);
  const isLastOfMonth = nextWeek.getUTCMonth() !== dt.getUTCMonth();

  if (!cfg.workingDays.includes(weekday)) {
    return { isOff: true, reason: `${WEEKDAY_NAMES_FULL[weekday]} Off (Regular Weekly Holiday)` };
  }

  const rules = cfg.offWeekdaysOfMonth || [];
  for (const r of rules) {
    if (r.weekday === weekday) {
      if (r.nth === nth || (r.nth === 5 && isLastOfMonth)) {
        const label = r.nth === 5 ? 'Last' : r.nth === 1 ? '1st' : r.nth === 2 ? '2nd' : r.nth === 3 ? '3rd' : '4th';
        return { isOff: true, reason: `${label} ${WEEKDAY_NAMES_FULL[weekday]} Off (Monthly Schedule)` };
      }
    }
  }
  return { isOff: false };
}

export const ASSETS = {
  logo: '/src/assets/images/markit_lms_logo_1796031893665.jpg',
};

// ==================== HxAI INTELLIGENT ASSISTANT TYPES ====================

export interface HxAIRolePermissions {
  admin: boolean;
  teacher: boolean;
  student: boolean;
}

export type HxAIEngineMode = 'auto' | 'builtin_only' | 'gemini_required';

export interface HxAISchoolOverride {
  mode: 'inherit' | 'enabled' | 'disabled';
  roles?: Partial<HxAIRolePermissions>;
  engineMode?: HxAIEngineMode;
  allowAdminUrlAnalysis?: boolean;
  updatedAt?: string;
}

export interface HxAIFutureModulesConfig {
  studentAssistant: boolean;
  smartTimetable: boolean;
  advancedAnalytics: boolean;
}

export interface HxAIConfig {
  globalEnabled: boolean;
  engineMode?: HxAIEngineMode;
  allowAdminUrlAnalysis?: boolean;
  geminiConfigured?: boolean;
  roleAccess: HxAIRolePermissions;
  schoolOverrides: Record<string, HxAISchoolOverride>;
  futureModules: HxAIFutureModulesConfig;
  updatedAt: string;
}

export interface HxAIResolvedAccess {
  enabled: boolean;
  globalEnabled: boolean;
  schoolOverrideMode: 'inherit' | 'enabled' | 'disabled';
  roleAllowed: boolean;
  engineMode?: HxAIEngineMode;
  allowAdminUrlAnalysis?: boolean;
  geminiConfigured?: boolean;
  statusMessage: string;
  futureModules: HxAIFutureModulesConfig;
}

export interface HxAISummaryMetric {
  label: string;
  value: string | number;
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
}

export interface HxAITablePayload {
  title: string;
  subtitle?: string;
  sheetName?: string;
  fileName?: string;
  columns: string[];
  rows: Array<Array<string | number>>;
}

export interface HxAIPendingAction {
  id: string;
  actionType: 'mark_attendance' | 'create_announcement' | 'send_class_reminder' | 'resolve_leave';
  title: string;
  summary: string;
  impactDetails: string[];
  payload: Record<string, unknown>;
  status?: 'pending' | 'confirmed' | 'cancelled';
}

export interface HxAITeacherAnalysisFinding {
  title: string;
  detail: string;
  severity?: 'info' | 'warning' | 'critical';
  excerpt?: string;
}

export interface HxAITeacherAnalysisResult {
  unavailable?: boolean;
  mode: 'assignment_check' | 'plagiarism_check' | 'ai_detection';
  assignmentId?: string;
  submissionId?: string;
  assignmentTitle: string;
  studentName?: string;
  studentId?: string;
  scoreLabel: string;
  scoreValue: number;
  verdictLabel?: string;
  recommendedMarks?: number;
  assignmentMaxMarks?: number;
  topicRelevancePct?: number;
  topicRelevanceNote?: string;
  deductionReasons?: string[];
  strengthReasons?: string[];
  ocrExtractedText?: string;
  submissionImageUrl?: string;
  usedGeminiVision?: boolean;
  wheelMetrics?: Array<{ label: string; earned: number; max: number; color?: string }>;
  summary: string;
  disclaimer?: string;
  findings: HxAITeacherAnalysisFinding[];
  highlightedPassages: Array<{ excerpt: string; note: string; sourceRef?: string }>;
  suggestions: string[];
}

export type HxAITeacherToolType =
  | 'assignment_check'
  | 'plagiarism_check'
  | 'ai_detection'
  | 'quiz_builder'
  | 'teacher_chat'
  | 'document_export';

export interface HxAITeacherUsageLog {
  id: string;
  teacherId: string;
  teacherName: string;
  toolType: HxAITeacherToolType;
  purposeLabel: string;
  className?: string;
  subjectName?: string;
  summary: string;
  exportFormat?: 'pdf' | 'doc' | 'xlsx' | 'png';
  timestampMs: number;
  createdAt: string;
}

export interface HxAIDocumentExport {
  title: string;
  subtitle?: string;
  documentType?: string;
  sections: Array<{
    heading: string;
    body?: string;
    bullets?: string[];
  }>;
  table?: HxAITablePayload;
  fileName?: string;
  generatedBy?: string;
  generatedAt?: string;
}

export interface HxAIQuizQuestion {
  number: number;
  type: 'MCQ' | 'Short Answer' | 'Long Question' | 'Fill in the Blank' | 'True/False';
  question: string;
  options?: string[];
  answer: string;
  marks: number;
}

export interface HxAITeacherQuizResult {
  durationMinutes?: number;
  title: string;
  className: string;
  subjectName: string;
  coveredTopicsSummary: string;
  outlineAlignment: string;
  totalMarks: number;
  questions: HxAIQuizQuestion[];
  documentExport: HxAIDocumentExport;
}

export interface HxAIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  summaryMetrics?: HxAISummaryMetric[];
  table?: HxAITablePayload;
  documentExport?: HxAIDocumentExport;
  pendingAction?: HxAIPendingAction;
  teacherAnalysis?: HxAITeacherAnalysisResult;
  isRefusal?: boolean;
}

// ==================== EXAM SCHEDULER, SEATING PLAN & OCR RESULTS ====================

export interface ExamRoomConfig {
  id: string;
  roomNumber: string;
  name: string;
  isHall: boolean;
  rowsCount: number;
  seatsPerRow: number;
  totalCapacity: number;
  active: boolean;
}

export interface ExamSeatingRow {
  rowLabel: string; // e.g. 'Row A', 'Row B', 'Row C', 'Row D'
  className: string;
  sectionCode?: string;
  studentIds: string[];
  seatStart: number;
  seatEnd: number;
  seatCount: number;
}

export interface ExamSeatingAllocation {
  id: string;
  roomId: string;
  roomNumber: string;
  roomName: string;
  isHall: boolean;
  invigilatorTeacherId?: string;
  invigilatorTeacherName?: string;
  rows: ExamSeatingRow[];
}

export interface ExamDateSlot {
  id: string;
  dateKey: string; // YYYY-MM-DD
  startTime: string; // '09:00'
  endTime: string; // '12:00'
  shiftLabel: string;
  className: string;
  subjectName: string;
  subjectClassId?: string;
  maxMarks: number;
  allocations: ExamSeatingAllocation[];
}

export type ExamCycleMode = 'auto_with_seating' | 'datesheet_only' | 'manual';
export type ExamCycleStatus = 'draft' | 'published' | 'completed';

export interface ExamCycle {
  id: string;
  title: string;
  termLabel: string;
  startDate: string;
  endDate: string;
  status: ExamCycleStatus;
  mode: ExamCycleMode;
  roomsUsed: string[];
  slots: ExamDateSlot[];
  aiSummary?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ExamPaperSection {
  heading: string;
  questionText: string;
  marks: number;
}

export interface ExamPaperRecord {
  visibility?:string[];
  id: string;
  examId: string;
  examTitle?: string;
  className: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  title: string;
  durationMinutes: number;
  maxMarks: number;
  instructions: string;
  sections: ExamPaperSection[];
  driveUrl?: string;
  createdAt: string;
}

export interface ExamMarkRow {
  studentId: string;
  studentName: string;
  rollLabel?: string;
  className: string;
  obtainedMarks: number;
  maxMarks: number;
  grade: string;
  remarks?: string;
  ocrConfidence?: number;
}

export type ExamResultApprovalStatus = 'pending_approval' | 'approved' | 'rejected';

export interface ExamResultSubmission {
  opened?: number;
  escalated?: boolean;
  id: string;
  examId: string;
  examTitle: string;
  className: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  maxMarks: number;
  rows: ExamMarkRow[];
  ocrSourceImageUrl?: string;
  status: ExamResultApprovalStatus;
  rejectionReason?: string;
  submittedAt: string;
  approvedAt?: string;
  approvedBy?: string;
}

export interface StudentExamSeatView {
  examId: string;
  examTitle: string;
  slotId: string;
  dateKey: string;
  startTime: string;
  endTime: string;
  subjectName: string;
  className: string;
  roomNumber: string;
  roomName: string;
  rowLabel: string;
  seatNumber: number;
}

export interface StudentCourseResultStat {
  subjectName: string;
  examCount: number;
  obtainedTotal: number;
  maxTotal: number;
  percentage: number;
  grade: string;
  latestExamTitle: string;
  latestObtained: number;
  latestMax: number;
  remarks?: string;
}

export interface StudentProgressExamPoint {
  examId: string;
  examTitle: string;
  submittedAt: string;
  obtainedTotal: number;
  maxTotal: number;
  percentage: number;
  grade: string;
  deltaFromPrevious?: number | null;
}

export interface StudentExamResultsSummary {
  overallObtained: number;
  overallMax: number;
  overallPercentage: number;
  overallGrade: string;
  passedSubjectsCount: number;
  totalGradedEntries: number;
  courseWise: StudentCourseResultStat[];
  progressWise: StudentProgressExamPoint[];
}

export interface TeacherDutyItem {
  examId: string;
  examTitle: string;
  slotId: string;
  dateKey: string;
  startTime: string;
  endTime: string;
  roomId: string;
  roomNumber: string;
  roomName: string;
  classesInRoom: string[];
}

export interface TeacherAttendanceWindowConfig {
  startTime: string; // '08:00'
  endTime: string; // '09:00'
  reminderEnabled: boolean;
  lastReminderDateKey?: string;
  updatedAt?: string;
}

export const DEFAULT_TEACHER_ATTENDANCE_WINDOW: TeacherAttendanceWindowConfig = {
  startTime: '08:00',
  endTime: '09:00',
  reminderEnabled: true,
};

export interface AutoFeeConfig {
  enabled: boolean;
  dayOfMonth: number; // 1..28
  defaultTuitionFee: number;
  dueDateDaysAfter: number; // e.g. 10
  graceDays: number; // e.g. 5
  dailyFineRate: number; // e.g. 100
  autoLockOnOverdue: boolean;
  lastGeneratedMonth?: string; // 'YYYY-MM'
  updatedAt?: string;
}

export const DEFAULT_AUTO_FEE_CONFIG: AutoFeeConfig = {
  enabled: false,
  dayOfMonth: 27,
  defaultTuitionFee: 6000,
  dueDateDaysAfter: 10,
  graceDays: 5,
  dailyFineRate: 100,
  autoLockOnOverdue: true,
};

export interface AutoSalaryConfig {
  enabled: boolean;
  dayOfMonth: number; // 1..28
  paymentMode: 'Cash' | 'Bank' | 'Online' | 'Cheque';
  lastPaidMonth?: string; // 'YYYY-MM'
  updatedAt?: string;
}

export const DEFAULT_AUTO_SALARY_CONFIG: AutoSalaryConfig = {
  enabled: false,
  dayOfMonth: 1,
  paymentMode: 'Bank',
};

export interface TeacherSalaryRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  monthKey: string; // 'YYYY-MM'
  amount: number;
  status: 'due' | 'paid';
  paidAt?: string;
  paymentMode?: 'Cash' | 'Bank' | 'Online' | 'Cheque';
  recordedAsExpense?: boolean;
  expenseId?: string;
}

export interface StudentArrearsSummary {
  studentId: string;
  unpaidMonthsCount: number;
  unpaidMonths: string[];
  oldestDueDate: string;
  totalRemaining: number;
}

/**
 * Prevents duplicate display names like "Abbas baji (Abbas baji)".
 * Only appends nickname when it meaningfully differs from the full name.
 */
export function formatUserDisplayName(
  name?: string | null,
  nickname?: string | null,
  fallback = 'User'
): string {
  const cleanName = String(name || '').trim();
  const cleanNick = String(nickname || '').trim();
  if (!cleanName && !cleanNick) return fallback;
  if (!cleanName) return cleanNick;
  if (!cleanNick) return cleanName;
  if (cleanName.toLowerCase() === cleanNick.toLowerCase()) return cleanName;
  return `${cleanName} (${cleanNick})`;
}

/**
 * Extracts a short, readable subject/qualification label for teacher selectors.
 */
export function getTeacherFieldLabel(
  qualification?: string | null,
  assignedSubjects?: string[] | null,
  fallbackSubject?: string | null
): string {
  const cleanSubjects = Array.from(
    new Set((assignedSubjects || []).map((s) => String(s || '').trim()).filter(Boolean))
  );
  if (cleanSubjects.length > 0) {
    return (
      cleanSubjects.slice(0, 2).join(', ') +
      (cleanSubjects.length > 2 ? ` +${cleanSubjects.length - 2}` : '')
    );
  }
  const cleanFallback = String(fallbackSubject || '').trim();
  if (cleanFallback) return cleanFallback;
  const cleanQual = String(qualification || '').trim().split(/\n|,/)[0]?.trim() || '';
  if (cleanQual) return cleanQual.length > 28 ? `${cleanQual.slice(0, 26)}…` : cleanQual;
  return '';
}




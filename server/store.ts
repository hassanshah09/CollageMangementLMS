import {gunzipSync} from 'node:zlib';
import {modules, VP_CORE_GRANTS, COORDINATOR_CORE_GRANTS, FINANCE_CORE_GRANTS, DEFAULT_BUILT_IN_PROFILE_FIELDS, type BuiltInProfileFieldConfig, type BuiltInFieldKey, type Grant, type Desk, type AcademicRecord, type Ticket, type AccountActivity, type DelegatedTask, type VpTeacherMonitorRow, type VpClassMonitorRow, formatPendingElapsed} from '../src/types/coordination';
import { extractDiaryFromLessonContent } from '../src/portal/lesson';
import crypto from 'node:crypto';
import {
  addDaysToDateKey,
  type AnnouncementAudience,
  type AnnouncementCategory,
  type AutoFeeConfig,
  DEFAULT_AUTO_FEE_CONFIG,
  type AutoSalaryConfig,
  DEFAULT_AUTO_SALARY_CONFIG,
  type CompressedFilePayload,
  type DataFormField,
  type FormFieldType,
  type FormSubmissionRecord,
  DEFAULT_TEACHER_ATTENDANCE_WINDOW,
  type TeacherAttendanceWindowConfig,
  type TeacherSalaryRecord,
  type AssignmentSubmission,
  type CheckingAnnotation,
  type CheckingHistoryEntry,
  type QuestionMarkItem,
  type SubmissionFileMeta,
  type TestSeriesSchedule,
  type TestSeriesSlot,
  diffDaysDateKeys,
  type AttendanceStatus,
  type AuditLogEvent,
  type BankProvider,
  type ClassInchargeAssignment,
  type ClassSection,
  type ClassSectionConfig,
  type ClassYearSummary,
  type TeacherYearSummary,
  type CourseMaterial,
  type CourseMaterialType,
  type CoursePdfAccessMode,
  type CustomProfileField,
  type UserProfileCustomAnswer,
  type DailyTrendPoint,
  DEFAULT_ANNUAL_LEAVE_LIMIT,
  DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT,
  DEFAULT_WORKING_SCHEDULE,
  isDateOffDay,
  type MonthlyOffWeekdayRule,
  type WorkingScheduleConfig,
  type SchoolExpenseCategory,
  type SchoolExpenseRecord,
  SCHOOL_EXPENSE_CATEGORIES,
  DEFAULT_RELATIVE_PASSWORD,
  deriveSchoolPrefix,
  type ExamCycle,
  type ExamMarkRow,
  type ExamPaperRecord,
  type ExamResultSubmission,
  type ExamRoomConfig,
  type ExamScheduleItem,
  type ExamStatus,
  type FeeChallan,
  type FeeChallanEntry,
  type FeeChallanStatus,
  FIREBASE_10K_QUOTA_LIMITS,
  formatSchoolUserId,
  getGradeBlockBounds,
  getServerTimeContext,
  getTodayDateKey,
  GRADE_CATALOG,
  isCoordinationStaffRole,
  type HxAITeacherToolType,
  type HxAITeacherUsageLog,
  type MonthlyCatalogPoint,
  type PasswordResetRequest,
  type PasswordResetSource,
  type PhotoOriginalMeta,
  PLATFORM_LAUNCH_DATE,
  type ProvisionedUser,
  type SchoolAnnouncement,
  type SchoolBankAccount,
  type SectionLetter,
  type StudentCourseResultStat,
  type StudentExamResultsSummary,
  type StudentExamSeatView,
  type StudentFeeLockNotice,
  type StudentLeaveRequest,
  type StudentProgressExamPoint,
  type StudentRecentDay,
  type StudentRosterItem,
  type StudentSubjectStat,
  type StudentYearSummary,
  type SubjectClass,
  type TeacherAllocation,
  type TeacherAttendanceRecord,
  type TeacherAttendanceStatus,
  type TeacherCourseUploadStat,
  type TeacherDutyItem,
  type TeacherSubstitution,
  type TimetableSlot,
  type TourFormField,
  type TourRegistration,
  type UserLeaveQuota,
  type UserNotification,
  type UserRole,
  type WatchlistStudent,
  type YearAnalyticsPayload,
} from '../src/types/markit.ts';
import type { VapidKeyPair } from './webPush.ts';

export const CURRENT_SEED_VERSION = '2026-12-pak-v3';

export interface PushSubscriptionRecord {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userId: string;
  deviceId: string;
  updatedAt: number;
}

export interface StoredUserRecord {
  grants?: Grant[];
  academic?: AcademicRecord;
  cv?: string;
  tickets?: Ticket[];
  lastActiveAt?: string;
  actionCount?: number;
  recentActions?: AccountActivity[];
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
  passwordHash: string | null;
  visiblePassword?: string | null;
  isActive?: boolean;
  mustSetupProfile?: boolean;
  feePortalLocked?: boolean;
  feeLockReason?: string;
  previousIds?: string[];
  promotedAt?: string;
  monthlySalary?: number;
  customAnswers?: Record<string, UserProfileCustomAnswer>;
}

export interface StoredSubjectClass {
  id: string;
  className: string;
  sectionCode: string;
  subjectName: string;
  teacherId: string;
  schedule: string;
  room: string;
  targetStudentIds?: string[];
}

export interface StoredCourseMaterial extends CourseMaterial {
  pdfDataUrl?: string;
}

export interface PersistedSession {
  token: string;
  userId: string;
  role: UserRole;
  schoolId?: string;
  dateKey?: string;
  deviceId?: string;
  createdAt: number;
}

export interface DeviceBinding {
  deviceId: string;
  userId: string;
  updatedAt: number;
}

export interface BulkPasswordOverrides {
  all?: string;
  students?: string;
  teachers?: string;
  byClass?: Record<string, string>;
}

export interface StoreState {
  seedVersion?: string;
  adminSetupDone: boolean;
  schoolId?: string;
  schoolName?: string;
  schoolCode?: string;
  schoolLogo?: string;
  factoryResetDone?: boolean;
  allowCatalogLazySeed?: boolean;
  users: StoredUserRecord[];
  classes: ClassSection[];
  enabledSections?: ClassSectionConfig[];
  timetableSlots?: TimetableSlot[];
  bankAccounts?: SchoolBankAccount[];
  feeChallans?: FeeChallan[];
  attendanceByDate: Record<string, ClassSection[]>;
  teacherAllocations: TeacherAllocation[];
  subjectClasses: StoredSubjectClass[];
  courseMaterials?: StoredCourseMaterial[];
  leaveRequests: StudentLeaveRequest[];
  auditEvents: AuditLogEvent[];
  watchlist: WatchlistStudent[];
  notifications: UserNotification[];
  announcements?: SchoolAnnouncement[];
  passwordResetRequests: PasswordResetRequest[];
  sessions: Record<string, PersistedSession>;
  deviceBindings: Record<string, DeviceBinding>;
  pushSubscriptions?: PushSubscriptionRecord[];
  vapidKeys?: VapidKeyPair;
  annualLeaveLimit: number;
  teacherAnnualLeaveLimit?: number;
  teacherAttendanceByDate?: Record<string, Record<string, TeacherAttendanceRecord>>;
  teacherSubstitutions?: TeacherSubstitution[];
  freePoolTeacherIds?: string[];
  examSchedules?: ExamScheduleItem[];
  examRooms?: ExamRoomConfig[];
  examCycles?: ExamCycle[];
  examPapers?: ExamPaperRecord[];
  examResultSubmissions?: ExamResultSubmission[];
  testSeriesSchedules?: TestSeriesSchedule[];
  broadcastSentAt: string | null;
  bulkPasswordOverrides?: BulkPasswordOverrides;
  migratedAcademy123?: boolean;
  customProfileFields?: CustomProfileField[];
  builtInFormFields?: BuiltInProfileFieldConfig[];
  cvMandatoryForTeachers?: boolean;
  classStartAlertsSent?: Record<string, boolean>;
  holidayAlertsSent?: Record<string, boolean>;
  hxaiTeacherUsageLogs?: HxAITeacherUsageLog[];
  delegatedTasks?: DelegatedTask[];
  workingSchedule?: WorkingScheduleConfig;
  teacherAttendanceWindow?: TeacherAttendanceWindowConfig;
  autoFeeConfig?: AutoFeeConfig;
  autoSalaryConfig?: AutoSalaryConfig;
  teacherSalaries?: TeacherSalaryRecord[];
  defaultTeacherSalary?: number;
  expenses?: SchoolExpenseRecord[];
  tourRegistrations?: TourRegistration[];
  formSubmissions?: FormSubmissionRecord[];
}

export interface StorePersistence {
  measureSchool?(id:string):number;
  databaseBytes?():number;
  loadRaw(): string | null;
  saveRaw(json: string): void;
  loadSessionsRaw?(): string | null;
  saveSessionsRaw?(json: string): void;
  loadKey?(key: string): string | null;
  saveKey?(key: string, json: string): void;
  deleteKey?(key: string): void;
}

export interface InitialAdminConfig {
  adminId?: string;
  principalName?: string;
  passwordHash?: string | null;
}

export interface MarkItStoreOptions {
  persistence?: StorePersistence;
  adminPasscode?: string;
  seedMode?: 'demo' | 'empty';
  schoolId?: string;
  schoolName?: string;
  schoolCode?: string;
  initialAdmin?: InitialAdminConfig;
}

const PAKISTANI_STUDENT_FIRST = [
  'Ahsan', 'Fatima', 'Hamza', 'Zainab', 'Bilal', 'Ayesha', 'Usman', 'Hira',
  'Saad', 'Maryam', 'Talha', 'Sana', 'Omar', 'Amna', 'Zohaib', 'Mahnoor',
  'Hassan', 'Khadija', 'Fahad', 'Laiba', 'Taimoor', 'Noor', 'Subhan', 'Iqra',
];

const PAKISTANI_STUDENT_LAST = [
  'Raza', 'Zahra', 'Tariq', 'Siddiqui', 'Ahmed', 'Khan', 'Qureshi', 'Malik',
  'Mahmood', 'Javed', 'Farooq', 'Chaudhry', 'Aslam', 'Niazi', 'Abbasi', 'Hashmi',
  'Sheikh', 'Bukhari', 'Dar', 'Mirza',
];

const PAKISTANI_FACULTY_PROFILES: Array<{
  id: string;
  name: string;
  subject: string;
  subjectDetails: string;
  bio: string;
  gradeCode: string;
}> = [
  {
    id: 'teacher014',
    name: 'Sir Imran Farooq',
    subject: 'Mathematics',
    subjectDetails: 'Foundational Numeracy, Arithmetic & Problem Solving',
    bio: 'Senior Mathematics educator focused on clear step-by-step concept building and classroom discipline.',
    gradeCode: 'NUR',
  },
  {
    id: 'teacher001',
    name: 'Ms. Ayesha Siddiqui',
    subject: 'English Language',
    subjectDetails: 'Reading Comprehension, Grammar & Composition',
    bio: 'Passionate English language mentor helping young learners build confident reading and speaking habits.',
    gradeCode: 'C1',
  },
  {
    id: 'teacher002',
    name: 'Sir Bilal Mahmood',
    subject: 'General Science',
    subjectDetails: 'Everyday Science, Experiments & Nature Observation',
    bio: 'Dedicated science instructor encouraging curiosity and practical understanding of everyday phenomena.',
    gradeCode: 'C2',
  },
  {
    id: 'teacher003',
    name: 'Ms. Sana Tariq',
    subject: 'Urdu Literature',
    subjectDetails: 'Urdu Qaida, Reading Fluency & Creative Writing',
    bio: 'Urdu specialist committed to strong handwriting, expression, and appreciation of Urdu prose.',
    gradeCode: 'C3',
  },
  {
    id: 'teacher004',
    name: 'Mr. Hamza Raza',
    subject: 'Social Studies',
    subjectDetails: 'Pakistan Studies, Geography & Civic Sense',
    bio: 'Social studies teacher guiding students to understand history, geography, and responsible citizenship.',
    gradeCode: 'C4',
  },
  {
    id: 'teacher005',
    name: 'Ms. Mahnoor Khalid',
    subject: 'Islamiat & Ethics',
    subjectDetails: 'Nazra, Seerah & Character Education',
    bio: 'Islamiat & character-building mentor nurturing respect, honesty, and daily moral values.',
    gradeCode: 'C5',
  },
  {
    id: 'teacher006',
    name: 'Sir Usman Ghani',
    subject: 'Mathematics',
    subjectDetails: 'Algebra, Geometry & Quantitative Reasoning',
    bio: 'Experienced middle-school maths faculty simplifying algebra and geometry for every learner.',
    gradeCode: 'C6',
  },
  {
    id: 'teacher007',
    name: 'Ustadh Salman Arshad',
    subject: 'Urdu & Islamiat',
    subjectDetails: 'Classical Urdu Grammar, Islamiat & Ethics',
    bio: 'Long-serving faculty mentor specializing in Urdu composition and ethical development.',
    gradeCode: 'C7',
  },
  {
    id: 'teacher008',
    name: 'Ms. Zainab Fatima',
    subject: 'English & Arts',
    subjectDetails: 'Academic English, Essay Writing & Oral Presentation',
    bio: 'Focuses on structured English writing, vocabulary expansion, and confident class presentations.',
    gradeCode: 'C8',
  },
  {
    id: 'teacher009',
    name: 'Mr. Kamran Aslam',
    subject: 'Physics & Chemistry',
    subjectDetails: 'Mechanics, Matter & Laboratory Foundations',
    bio: 'Secondary science instructor bridging theory with clear real-world physics and chemistry examples.',
    gradeCode: 'C9',
  },
  {
    id: 'teacher010',
    name: 'Ms. Sadia Noor',
    subject: 'Biology',
    subjectDetails: 'Cell Biology, Botany & Human Physiology',
    bio: 'Biology specialist guiding Grade 9–10 students toward conceptual mastery and board readiness.',
    gradeCode: 'C10',
  },
  {
    id: 'teacher022',
    name: 'Ms. Hina Qureshi',
    subject: 'Physics & Maths',
    subjectDetails: 'Higher Secondary Physics & Applied Calculus',
    bio: 'Senior STEM mentor preparing higher secondary classes with structured conceptual problem sets.',
    gradeCode: 'C11',
  },
  {
    id: 'teacher031',
    name: 'Mr. Daniyal Tariq',
    subject: 'Computer Science',
    subjectDetails: 'Programming Fundamentals, Logic & Databases',
    bio: 'Computing & technology educator training senior students in structured programming and logic.',
    gradeCode: 'C12',
  },
];

function formalStudentNameForNumber(i: number): string {
  const first = PAKISTANI_STUDENT_FIRST[(i - 1) % PAKISTANI_STUDENT_FIRST.length];
  const last = PAKISTANI_STUDENT_LAST[Math.floor((i - 1) / PAKISTANI_STUDENT_FIRST.length) % PAKISTANI_STUDENT_LAST.length];
  return `${first} ${last}`;
}

function initialsOf(name: string): string {
  const clean = name.replace(/^(Sir|Ms\.|Mr\.|Ustadh)\s+/i, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  const out = parts
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join('')
    .toUpperCase();
  return out || 'MK';
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatShortDateLabel(dateKey: string): string {
  const mIdx = Math.max(0, Math.min(11, parseInt(dateKey.slice(5, 7), 10) - 1));
  const dayNum = parseInt(dateKey.slice(8, 10), 10) || 1;
  return `${SHORT_MONTHS[mIdx]} ${dayNum}`;
}

function formatShortWeekday(dateKey: string): string {
  const y = parseInt(dateKey.slice(0, 4), 10) || 2026;
  const m = parseInt(dateKey.slice(5, 7), 10) || 1;
  const d = parseInt(dateKey.slice(8, 10), 10) || 1;
  return SHORT_WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

export function formatNowTime(): string {
  const ctx = getServerTimeContext();
  const ctxLocal = typeof ctx?.localTime === 'string' ? ctx.localTime.trim() : '';
  if (ctxLocal && /^[0-9]{1,2}:[0-9]{2}(?::[0-9]{2})?(?:\s?[AP]M)?$/i.test(ctxLocal)) {
    return ctxLocal.slice(0, 16);
  }
  const tz = ctx?.timeZone || 'Asia/Karachi';
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: tz,
    }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Karachi',
    }).format(new Date());
  }
}

export function resolveSubmissionTime(clientLocalTime?: string): string {
  const cleaned = typeof clientLocalTime === 'string' ? clientLocalTime.trim() : '';
  if (cleaned && /^[0-9]{1,2}:[0-9]{2}(?::[0-9]{2})?(?:\s?[AP]M)?$/i.test(cleaned)) {
    return cleaned.slice(0, 16);
  }
  return formatNowTime();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.pbkdf2Sync(password, salt, 2000, 32, 'sha256').toString('hex');
  return `v3:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash || !password) return false;
  if (storedHash.startsWith('v3:') || storedHash.startsWith('v2:')) {
    const parts = storedHash.split(':');
    if (parts.length !== 3) return false;
    const [version, salt, originalHex] = parts;
    const iterations = version === 'v3' ? 2000 : 10000;
    const derived = crypto.pbkdf2Sync(password, salt, iterations, 32, 'sha256');
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  }
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function generateIssuedPassword(): string {
  return DEFAULT_RELATIVE_PASSWORD;
}

let cachedDefaultPrehash: string | null = null;
function getDefaultPrehash(): string {
  if (!cachedDefaultPrehash) {
    cachedDefaultPrehash = hashPassword(DEFAULT_RELATIVE_PASSWORD);
  }
  return cachedDefaultPrehash;
}

function getGradeEntryForStudentNumber(num: number) {
  return (
    GRADE_CATALOG.find((g) => num >= g.rangeStart && num <= g.rangeEnd) ?? GRADE_CATALOG[0]
  );
}

function makeInitialUsers(): StoredUserRecord[] {
  const users: StoredUserRecord[] = [
    {
      id: 'admin',
      role: 'admin',
      name: 'Tariq Mahmood',
      nickname: 'Principal',
      bio: 'Campus Administrator & Principal overseeing daily attendance, class incharges, and academic operations.',
      className: 'Administration',
      sectionCode: 'ALL',
      passwordHash: null,
      visiblePassword: null,
      isActive: true,
    },
  ];

  for (const fac of PAKISTANI_FACULTY_PROFILES) {
    users.push({
      id: fac.id,
      role: 'teacher',
      name: fac.name,
      className: 'Faculty',
      sectionCode: fac.gradeCode,
      subject: fac.subject,
      subjectDetails: fac.subjectDetails,
      bio: fac.bio,
      passwordHash: getDefaultPrehash(),
      visiblePassword: DEFAULT_RELATIVE_PASSWORD,
      isActive: true,
    });
  }

  for (const entry of GRADE_CATALOG) {
    // Seed 35 students per grade (30 initial active + 5 reserve); remaining Std0001..Std1300 materialize lazily on login/lookup
    for (let offset = 1; offset <= 35; offset++) {
      const i = entry.rangeStart + offset - 1;
      const id = `Std${String(i).padStart(4, '0')}`;
      const isInitialActive = offset <= 30;
      const fullName = formalStudentNameForNumber(i);
      users.push({
        id,
        role: 'student',
        name: fullName,
        className: entry.name,
        sectionCode: `${entry.code}-A`,
        guardianName: `${PAKISTANI_STUDENT_LAST[(i + 3) % PAKISTANI_STUDENT_LAST.length]} Family`,
        guardianContact: `+92 300 ${String(5500000 + i)}`,
        passwordHash: getDefaultPrehash(),
        visiblePassword: DEFAULT_RELATIVE_PASSWORD,
        isActive: isInitialActive,
      });
    }
  }

  return users;
}

function formatSectionShortLabel(gradeName: string, gradeCode: string, letter: SectionLetter): string {
  if (gradeCode === 'NUR' || gradeName === 'Nursery') return `Nursery ${letter}`;
  const num = gradeCode.replace(/^C/, '');
  return `${num} ${letter}`;
}

function makeInitialSectionConfigs(users: StoredUserRecord[], isEmpty = false): ClassSectionConfig[] {
  const configs: ClassSectionConfig[] = [];
  const letters: SectionLetter[] = ['A', 'B', 'C'];
  for (const g of GRADE_CATALOG) {
    const fac = isEmpty
      ? undefined
      : PAKISTANI_FACULTY_PROFILES.find((f) => f.gradeCode === g.code);
    const facUser = fac
      ? users.find((u) => u.role === 'teacher' && u.sectionCode === g.code) ||
        users.find((u) => u.id.toLowerCase() === fac.id.toLowerCase())
      : undefined;

    for (const letter of letters) {
      const code = `${g.code}-${letter}`;
      configs.push({
        code,
        gradeCode: g.code,
        gradeName: g.name,
        sectionLetter: letter,
        label: formatSectionShortLabel(g.name, g.code, letter),
        maxCapacity: 100,
        active: letter === 'A',
        teacherId: letter === 'A' ? facUser?.id || '' : '',
        teacherName: letter === 'A' ? facUser?.name || 'Unassigned' : 'Unassigned',
      });
    }
  }
  return configs;
}

function buildRosterForSection(
  gradeName: string,
  sectionCode: string,
  sectionLetter: SectionLetter,
  users: StoredUserRecord[],
  activeSectionsForGrade: SectionLetter[]
): StudentRosterItem[] {
  const activeStudents = users.filter((u) => {
    if (u.role !== 'student' || u.className !== gradeName || u.isActive === false) return false;
    const stuSec = (u.sectionCode || '').toUpperCase();
    if (stuSec === sectionCode.toUpperCase()) return true;
    // Fallback if student's section isn't active yet -> keep under Section A
    if (sectionLetter === 'A') {
      const stuLetter = (stuSec.split('-')[1] || 'A') as SectionLetter;
      return !activeSectionsForGrade.includes(stuLetter);
    }
    return false;
  });

  return activeStudents.slice(0, 100).map((stu, idx) => ({
    id: stu.id,
    roll: String(idx + 1).padStart(2, '0'),
    rollCode: stu.id,
    name: stu.name || stu.id,
    nickname: stu.nickname,
    guardianName: stu.guardianName || 'Parent / Guardian',
    initials: initialsOf(stu.nickname || stu.name || stu.id),
    status: 'A' as AttendanceStatus,
  }));
}

function makeInitialClasses(users: StoredUserRecord[], sectionConfigs?: ClassSectionConfig[]): ClassSection[] {
  const configs = sectionConfigs || makeInitialSectionConfigs(users, false);
  const byGradeActiveLetters = new Map<string, SectionLetter[]>();
  for (const cfg of configs) {
    if (!cfg.active) continue;
    const arr = byGradeActiveLetters.get(cfg.gradeName) || [];
    arr.push(cfg.sectionLetter);
    byGradeActiveLetters.set(cfg.gradeName, arr);
  }

  return configs
    .filter((cfg) => cfg.active)
    .map((cfg) => {
      const g = GRADE_CATALOG.find((x) => x.code === cfg.gradeCode) || GRADE_CATALOG[0];
      const teacher = cfg.teacherId
        ? users.find((u) => u.role === 'teacher' && u.id.toLowerCase() === cfg.teacherId.toLowerCase())
        : undefined;
      const teacherId = teacher?.id || cfg.teacherId || '';
      const teacherName = teacher?.name || (teacherId ? cfg.teacherName || teacherId : 'Unassigned');
      const students = buildRosterForSection(
        g.name,
        cfg.code,
        cfg.sectionLetter,
        users,
        byGradeActiveLetters.get(g.name) || ['A']
      );

      return {
        id: `cls-${cfg.code.toLowerCase()}`,
        code: cfg.code,
        gradeCode: g.code,
        sectionLetter: cfg.sectionLetter,
        maxCapacity: cfg.maxCapacity || 100,
        gradeGroup: g.index >= 10 ? 'g10' : g.index >= 9 ? 'g9' : 'g8',
        gradeLabel: g.name,
        sectionLabel: `${g.name} · Section ${cfg.label}`,
        subject: 'Daily Attendance',
        room: `Room ${101 + g.index}${cfg.sectionLetter === 'A' ? '' : cfg.sectionLetter}`,
        period: 'Morning Roll Call',
        timeRange: '08:00 – 08:30',
        teacherId,
        teacherName,
        teacherCode: teacherId ? `FAC-${teacherId.replace(/\D/g, '') || '01'}` : 'UNASSIGNED',
        totalStudents: students.length,
        status: 'pending',
        lateCount: 0,
        students,
      };
    });
}

function makeInitialAllocations(users?: StoredUserRecord[]): TeacherAllocation[] {
  if (users) {
    const teachers = users.filter((u) => u.role === 'teacher');
    if (teachers.length > 0) {
      return teachers.map((t) => ({
        teacherId: t.id,
        name: t.name,
        initials: initialsOf(t.name),
        subject: t.subject || 'General Studies',
        wing: 'Class Incharge',
        assignedSectionCodes: t.sectionCode ? [`${t.sectionCode}-A`] : [],
      }));
    }
  }
  return PAKISTANI_FACULTY_PROFILES.map((fac) => ({
    teacherId: fac.id,
    name: fac.name,
    initials: initialsOf(fac.name),
    subject: fac.subject,
    wing: 'Class Incharge',
    assignedSectionCodes: [`${fac.gradeCode}-A`],
  }));
}

function makeInitialTimetableSlots(teacherIdMap?: Map<string, string>): TimetableSlot[] {
  const slots: TimetableSlot[] = [];
  const mapTid = (tid: string) => teacherIdMap?.get(tid) || tid;

  for (const g of GRADE_CATALOG) {
    const subjects=['English','Maths','Urdu','Islamiat'].map((name,i)=>[name,'teacher'+String((g.index+i)%32+1).padStart(3,'0')]);
    const room = `Room ${101 + g.index}`;
    const isClass8 = g.code === 'C8';

    // Period 1..4 (40 mins each: 08:00 -> 10:40)
    const morningSchedule: Array<[number, string, string, number]> = [
      [1, '08:00', '08:40', 40],
      [2, '08:40', '09:20', 40],
      [3, '09:20', '10:00', 40],
      [4, '10:00', '10:40', 40],
    ];
    for (let idx = 0; idx < morningSchedule.length; idx++) {
      const [pNum, start, end, dur] = morningSchedule[idx];
      const [subName, rawTid] = subjects[idx];
      slots.push({
        id: `TT-${g.code}-P${pNum}`,
        className: g.name,
        sectionCode: `${g.code}-A`,
        periodNumber: pNum,
        isBreak: false,
        subjectName: subName,
        teacherId: mapTid(rawTid),
        startTime: start,
        endTime: end,
        durationMinutes: dur,
        room,
      });
    }

    // Standard Pakistani School Break: 10:40 - 11:20
    slots.push({
      id: `TT-${g.code}-BRK`,
      className: g.name,
      sectionCode: `${g.code}-A`,
      periodNumber: 0,
      isBreak: true,
      subjectName: 'Break / Recess',
      teacherId: '',
      teacherName: 'All Staff Duty',
      startTime: '10:40',
      endTime: '11:20',
      durationMinutes: 40,
      room: 'Courtyard / Canteen',
    });
  }
  return slots;
}

function deriveSubjectClassesFromTimetable(slots: TimetableSlot[]): StoredSubjectClass[] {
  return slots
    .filter((s) => !s.isBreak)
    .map((s) => ({
      id: s.id,
      className: s.className,
      sectionCode: s.sectionCode,
      subjectName: s.subjectName,
      teacherId: s.teacherId,
      schedule: `${s.startTime} – ${s.endTime} (${s.durationMinutes}m)`,
      room: s.room,
    }));
}

function makeInitialSubjectClasses(): StoredSubjectClass[] {
  return deriveSubjectClassesFromTimetable(makeInitialTimetableSlots());
}

function enumerateDateRange(fromDate: string, toDate: string, maxDays = 31): string[] {
  const from = new Date(`${fromDate}T12:00:00`);
  const to = new Date(`${toDate}T12:00:00`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return [fromDate];
  const start = from <= to ? from : to;
  const end = from <= to ? to : from;
  const out: string[] = [];
  const cursor = new Date(start.getTime());
  while (cursor <= end && out.length < maxDays) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, '0');
    const d = String(cursor.getDate()).padStart(2, '0');
    out.push(`${y}-${m}-${d}`);
    cursor.setDate(cursor.getDate() + 1);
  }
  return out.length > 0 ? out : [fromDate];
}

function cloneClassesForDate(baseClasses: ClassSection[], dateKey: string): ClassSection[] {
  return baseClasses.map((cls) => ({
    ...cls,
    dateKey,
    status: 'pending',
    submittedTime: undefined,
    submittedAtMs: undefined,
    lastSyncedAt: undefined,
    lateCount: 0,
    students: cls.students.map((s) => ({
      ...s,
      status: 'A',
      remark: undefined,
      leaveReason: undefined,
    })),
  }));
}

function buildSeededHistoricalAttendance(_baseClasses: ClassSection[], todayKey: string): Record<string, ClassSection[]> {
  // Fresh present-date reset: start with Today (present date) clean & ready for attendance
  return {
    [todayKey]: cloneClassesForDate(_baseClasses, todayKey),
  };
}

function createEmptyClasses(): ClassSection[] {
  return GRADE_CATALOG.map((g, idx) => ({
    id: `cls-${g.code.toLowerCase()}-a`,
    code: `${g.code}-A`,
    gradeCode: g.code,
    sectionLetter: 'A',
    maxCapacity: 100,
    gradeGroup: idx >= 10 ? 'g10' : idx >= 9 ? 'g9' : 'g8',
    gradeLabel: g.name,
    sectionLabel: `${g.name} · Section ${formatSectionShortLabel(g.name, g.code, 'A')}`,
    subject: 'Daily Attendance',
    room: `Room ${101 + idx}`,
    period: 'Morning Roll Call',
    timeRange: '08:00 – 08:30',
    teacherId: '',
    teacherName: 'Unassigned',
    teacherCode: 'UNASSIGNED',
    totalStudents: 0,
    status: 'pending',
    lateCount: 0,
    students: [],
  }));
}

function makeAdminRecord(initialAdmin?: InitialAdminConfig): StoredUserRecord {
  const adminId = initialAdmin?.adminId?.trim() || 'admin';
  const principalName = initialAdmin?.principalName?.trim() || 'Tariq Mahmood';
  const unifiedAliases = adminId.toLowerCase() === 'admin' ? ['principal'] : [];
  return {
    id: adminId,
    role: 'admin',
    name: principalName,
    nickname: 'Principal',
    bio: 'Campus Administrator & Principal overseeing daily attendance, class incharges, and academic operations.',
    className: 'Administration',
    sectionCode: 'ALL',
    passwordHash: initialAdmin?.passwordHash ?? null,
    visiblePassword: null,
    isActive: true,
    previousIds: unifiedAliases,
  };
}

function createEmptyStore(
  initialAdmin?: InitialAdminConfig,
  schoolId?: string,
  schoolName?: string,
  schoolCode?: string
): StoreState {
  const adminRec = makeAdminRecord(initialAdmin);
  const emptySections = makeInitialSectionConfigs([adminRec], true);
  const baseClasses = createEmptyClasses();
  const todayKey = getTodayDateKey();
  return {
    seedVersion: CURRENT_SEED_VERSION,
    adminSetupDone: Boolean(initialAdmin?.passwordHash),
    schoolId,
    schoolName,
    schoolCode,
    factoryResetDone: true,
    allowCatalogLazySeed: false,
    users: [adminRec],
    classes: baseClasses,
    enabledSections: emptySections,
    timetableSlots: makeInitialTimetableSlots(),
    bankAccounts: [],
    feeChallans: [],
    attendanceByDate: { [todayKey]: cloneClassesForDate(baseClasses, todayKey) },
    teacherAllocations: [],
    subjectClasses: [],
    courseMaterials: [],
    leaveRequests: [],
    auditEvents: [],
    watchlist: [],
    notifications: [],
    passwordResetRequests: [],
    sessions: {},
    deviceBindings: {},
    pushSubscriptions: [],
    annualLeaveLimit: DEFAULT_ANNUAL_LEAVE_LIMIT,
    teacherAnnualLeaveLimit: DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT,
    teacherAttendanceByDate: {},
    teacherSubstitutions: [],
    freePoolTeacherIds: [],
    examSchedules: [],
    examRooms: makeDefaultExamRooms(),
    examCycles: [],
    examPapers: [],
    examResultSubmissions: [],
    testSeriesSchedules: [],
    broadcastSentAt: null,
    migratedAcademy123: true,
  };
}

function makeDefaultExamRooms(): ExamRoomConfig[] {
  return [
    { id: 'room-101', roomNumber: '101', name: 'Room 101', isHall: false, rowsCount: 4, seatsPerRow: 6, totalCapacity: 24, active: true },
    { id: 'room-102', roomNumber: '102', name: 'Room 102', isHall: false, rowsCount: 4, seatsPerRow: 6, totalCapacity: 24, active: true },
    { id: 'room-103', roomNumber: '103', name: 'Room 103', isHall: false, rowsCount: 4, seatsPerRow: 7, totalCapacity: 28, active: true },
    { id: 'hall-main', roomNumber: 'HALL-A', name: 'Main Examination Hall', isHall: true, rowsCount: 8, seatsPerRow: 10, totalCapacity: 80, active: false },
  ];
}

function createDefaultStore(
  initialAdmin?: InitialAdminConfig,
  schoolId?: string,
  schoolName?: string,
  schoolCode?: string
): StoreState {
  const users = makeInitialUsers();
  if (initialAdmin) {
    users[0] = makeAdminRecord(initialAdmin);
  }
  const teacherIdMap = new Map<string, string>();

  // For custom/additional multi-tenant schools, apply School Acronym IDs (e.g. APSSTD001, APSTCH001)
  if (schoolId && schoolId !== 'school-main' && (schoolName || schoolCode)) {
    const prefix = deriveSchoolPrefix(schoolName, schoolCode);
    let tchSeq = 1;
    let stdSeq = 1;
    for (const u of users) {
      if (u.role === 'teacher') {
        const nextId = formatSchoolUserId(prefix, 'teacher', tchSeq++);
        teacherIdMap.set(u.id, nextId);
        u.id = nextId;
      } else if (u.role === 'student') {
        u.id = formatSchoolUserId(prefix, 'student', stdSeq++);
      }
    }
  }

  const enabledSections = makeInitialSectionConfigs(users, false);
  const baseClasses = makeInitialClasses(users, enabledSections);
  const allocations = makeInitialAllocations(users);
  const timetableSlots = makeInitialTimetableSlots(teacherIdMap);
  const subjectClasses = deriveSubjectClassesFromTimetable(timetableSlots);
  const todayKey = getTodayDateKey();

  return {
    seedVersion: CURRENT_SEED_VERSION,
    adminSetupDone: Boolean(initialAdmin?.passwordHash),
    schoolId,
    schoolName,
    schoolCode,
    factoryResetDone: false,
    allowCatalogLazySeed: true,
    users,
    classes: baseClasses,
    enabledSections,
    timetableSlots,
    bankAccounts: [],
    feeChallans: [],
    attendanceByDate: buildSeededHistoricalAttendance(baseClasses, todayKey),
    teacherAllocations: allocations,
    subjectClasses,
    courseMaterials: [],
    leaveRequests: [],
    auditEvents: [],
    watchlist: [],
    notifications: [],
    passwordResetRequests: [],
    sessions: {},
    deviceBindings: {},
    pushSubscriptions: [],
    annualLeaveLimit: DEFAULT_ANNUAL_LEAVE_LIMIT,
    teacherAnnualLeaveLimit: DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT,
    teacherAttendanceByDate: {},
    teacherSubstitutions: [],
    freePoolTeacherIds: [],
    examSchedules: [],
    examRooms: makeDefaultExamRooms(),
    examCycles: [],
    examPapers: [],
    examResultSubmissions: [],
    broadcastSentAt: null,
    migratedAcademy123: true,
  };
}

export class MarkItStore {
  private state: StoreState;
  private persistence?: StorePersistence;
  private adminPasscode: string;

  constructor(options: MarkItStoreOptions = {}) {
    this.persistence = options.persistence;
    const envPass =
      options.adminPasscode !== undefined
        ? options.adminPasscode
        : typeof process !== 'undefined'
        ? process.env?.ADMIN_PASSCODE || ''
        : '';
    this.adminPasscode = envPass.trim();

    const raw = this.persistence ? this.persistence.loadRaw() : null;
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Partial<StoreState>;
        const todayKey = getTodayDateKey();
        const isResetOrFresh =
          Boolean(parsed.factoryResetDone) || parsed.allowCatalogLazySeed === false;

        // Always preserve existing school users, classes, and historical attendance across app updates
        const loadedUsers =
          Array.isArray(parsed.users) && parsed.users.length > 0
            ? parsed.users
            : isResetOrFresh
            ? [makeAdminRecord(options.initialAdmin)]
            : makeInitialUsers();
        let upgraded = parsed.seedVersion !== CURRENT_SEED_VERSION;

        if (!isResetOrFresh) {
          for (const fac of PAKISTANI_FACULTY_PROFILES) {
            const existingFac = loadedUsers.find((u) => u.id.toLowerCase() === fac.id.toLowerCase());
            if (!existingFac) {
              loadedUsers.push({
                id: fac.id,
                role: 'teacher',
                name: fac.name,
                className: 'Faculty',
                sectionCode: fac.gradeCode,
                subject: fac.subject,
                subjectDetails: fac.subjectDetails,
                bio: fac.bio,
                passwordHash: getDefaultPrehash(),
                visiblePassword: DEFAULT_RELATIVE_PASSWORD,
                isActive: true,
              });
              upgraded = true;
            }
          }
        }

        loadedUsers.forEach((u) => {
          if (u.role !== 'admin' && !u.passwordHash) {
            u.passwordHash = getDefaultPrehash();
            u.visiblePassword = DEFAULT_RELATIVE_PASSWORD;
            upgraded = true;
          }
          if (u.role === 'student' && !u.sectionCode) {
            const ge = GRADE_CATALOG.find((g) => g.name === u.className) || GRADE_CATALOG[0];
            u.sectionCode = `${ge.code}-A`;
            upgraded = true;
          }
        });

        const enabledSections =
          Array.isArray(parsed.enabledSections) && parsed.enabledSections.length > 0
            ? parsed.enabledSections
            : makeInitialSectionConfigs(loadedUsers, isResetOrFresh);

        const baseClasses =
          Array.isArray(parsed.classes) && parsed.classes.length > 0
            ? parsed.classes
            : isResetOrFresh
            ? createEmptyClasses()
            : makeInitialClasses(loadedUsers, enabledSections);

        const rawAttendanceByDate =
          parsed.attendanceByDate && typeof parsed.attendanceByDate === 'object'
            ? parsed.attendanceByDate
            : { [todayKey]: cloneClassesForDate(baseClasses, todayKey) };

          const timetableSlots =
            Array.isArray(parsed.timetableSlots) && parsed.timetableSlots.length > 0
              ? parsed.timetableSlots
              : makeInitialTimetableSlots();

          const subjectClasses =
            Array.isArray(parsed.subjectClasses) && parsed.subjectClasses.length > 0
              ? parsed.subjectClasses
              : deriveSubjectClassesFromTimetable(timetableSlots);

          this.state = {
            seedVersion: CURRENT_SEED_VERSION,
            adminSetupDone: Boolean(parsed.adminSetupDone),
            schoolId: parsed.schoolId || options.schoolId,
            schoolName: options.schoolName || parsed.schoolName,
            schoolCode: options.schoolCode || parsed.schoolCode,
            schoolLogo: parsed.schoolLogo,
            factoryResetDone: Boolean(parsed.factoryResetDone),
            allowCatalogLazySeed:
              parsed.allowCatalogLazySeed !== undefined
                ? Boolean(parsed.allowCatalogLazySeed)
                : !parsed.factoryResetDone,
            users: loadedUsers,
            classes: baseClasses,
            enabledSections,
            timetableSlots,
            bankAccounts: Array.isArray(parsed.bankAccounts) ? parsed.bankAccounts : [],
            feeChallans: Array.isArray(parsed.feeChallans) ? parsed.feeChallans : [],
            attendanceByDate: rawAttendanceByDate,
            teacherAllocations: isResetOrFresh
              ? Array.isArray(parsed.teacherAllocations)
                ? parsed.teacherAllocations
                : []
              : Array.isArray(parsed.teacherAllocations) && parsed.teacherAllocations.length > 0
              ? parsed.teacherAllocations
              : makeInitialAllocations(loadedUsers),
            subjectClasses,
            courseMaterials: Array.isArray(parsed.courseMaterials) ? parsed.courseMaterials : [],
            leaveRequests: Array.isArray(parsed.leaveRequests) ? parsed.leaveRequests : [],
            auditEvents: Array.isArray(parsed.auditEvents) ? parsed.auditEvents : [],
            watchlist: Array.isArray(parsed.watchlist) ? parsed.watchlist : [],
            notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
            passwordResetRequests: Array.isArray(parsed.passwordResetRequests)
              ? parsed.passwordResetRequests
              : [],
            sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
            deviceBindings:
              parsed.deviceBindings && typeof parsed.deviceBindings === 'object'
                ? parsed.deviceBindings
                : {},
            pushSubscriptions: Array.isArray(parsed.pushSubscriptions) ? parsed.pushSubscriptions : [],
            vapidKeys: parsed.vapidKeys,
            customProfileFields: Array.isArray(parsed.customProfileFields) ? parsed.customProfileFields : [],
            cvMandatoryForTeachers: typeof parsed.cvMandatoryForTeachers === 'boolean' ? parsed.cvMandatoryForTeachers : false,
            classStartAlertsSent: parsed.classStartAlertsSent && typeof parsed.classStartAlertsSent === 'object' ? parsed.classStartAlertsSent : {},
            holidayAlertsSent: parsed.holidayAlertsSent && typeof parsed.holidayAlertsSent === 'object' ? parsed.holidayAlertsSent : {},
            annualLeaveLimit:
              typeof parsed.annualLeaveLimit === 'number' && parsed.annualLeaveLimit >= 1
                ? parsed.annualLeaveLimit
                : DEFAULT_ANNUAL_LEAVE_LIMIT,
            workingSchedule:
              parsed.workingSchedule && Array.isArray(parsed.workingSchedule.workingDays)
                ? parsed.workingSchedule
                : { ...DEFAULT_WORKING_SCHEDULE },
            expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
            teacherAttendanceWindow:
              parsed.teacherAttendanceWindow && typeof parsed.teacherAttendanceWindow === 'object'
                ? { ...DEFAULT_TEACHER_ATTENDANCE_WINDOW, ...parsed.teacherAttendanceWindow }
                : { ...DEFAULT_TEACHER_ATTENDANCE_WINDOW },
            autoFeeConfig:
              parsed.autoFeeConfig && typeof parsed.autoFeeConfig === 'object'
                ? { ...DEFAULT_AUTO_FEE_CONFIG, ...parsed.autoFeeConfig }
                : { ...DEFAULT_AUTO_FEE_CONFIG },
            autoSalaryConfig:
              parsed.autoSalaryConfig && typeof parsed.autoSalaryConfig === 'object'
                ? { ...DEFAULT_AUTO_SALARY_CONFIG, ...parsed.autoSalaryConfig }
                : { ...DEFAULT_AUTO_SALARY_CONFIG },
            teacherSalaries: Array.isArray(parsed.teacherSalaries) ? parsed.teacherSalaries : [],
            formSubmissions: Array.isArray(parsed.formSubmissions) ? parsed.formSubmissions : [],
            defaultTeacherSalary:
              typeof parsed.defaultTeacherSalary === 'number' && parsed.defaultTeacherSalary >= 0
                ? parsed.defaultTeacherSalary
                : 35000,
            teacherAnnualLeaveLimit:
              typeof parsed.teacherAnnualLeaveLimit === 'number' && parsed.teacherAnnualLeaveLimit >= 1
                ? parsed.teacherAnnualLeaveLimit
                : DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT,
            teacherAttendanceByDate:
              parsed.teacherAttendanceByDate && typeof parsed.teacherAttendanceByDate === 'object'
                ? parsed.teacherAttendanceByDate
                : {},
            teacherSubstitutions: Array.isArray(parsed.teacherSubstitutions)
              ? parsed.teacherSubstitutions
              : [],
            freePoolTeacherIds: Array.isArray(parsed.freePoolTeacherIds)
              ? parsed.freePoolTeacherIds
              : [],
            examSchedules: Array.isArray(parsed.examSchedules) ? parsed.examSchedules : [],
            examRooms: Array.isArray(parsed.examRooms) && parsed.examRooms.length > 0 ? parsed.examRooms : makeDefaultExamRooms(),
            examCycles: Array.isArray(parsed.examCycles) ? parsed.examCycles : [],
            examPapers: Array.isArray(parsed.examPapers) ? parsed.examPapers : [],
            examResultSubmissions: Array.isArray(parsed.examResultSubmissions) ? parsed.examResultSubmissions : [],
            testSeriesSchedules: Array.isArray(parsed.testSeriesSchedules) ? parsed.testSeriesSchedules : [],
            broadcastSentAt: parsed.broadcastSentAt ?? null,
            bulkPasswordOverrides:
              parsed.bulkPasswordOverrides && typeof parsed.bulkPasswordOverrides === 'object'
                ? parsed.bulkPasswordOverrides
                : undefined,
            migratedAcademy123: true,
            hxaiTeacherUsageLogs: Array.isArray(parsed.hxaiTeacherUsageLogs)
              ? parsed.hxaiTeacherUsageLogs
              : [],
          };

          if (this.enforceOneTeacherOneClassInvariant()) {
            upgraded = true;
          }

          if (upgraded) {
            GRADE_CATALOG.forEach((g) => this.syncClassRosterForGrade(g.name));
            this.save();
          }
      } catch {
        this.state =
          options.seedMode === 'empty'
            ? createEmptyStore(options.initialAdmin, options.schoolId, options.schoolName, options.schoolCode)
            : createDefaultStore(options.initialAdmin, options.schoolId, options.schoolName, options.schoolCode);
        this.save();
      }
    } else {
      this.state =
        options.seedMode === 'empty'
          ? createEmptyStore(options.initialAdmin, options.schoolId, options.schoolName, options.schoolCode)
          : createDefaultStore(options.initialAdmin, options.schoolId, options.schoolName, options.schoolCode);
      this.save();
    }

    if (this.persistence?.loadSessionsRaw) {
      try {
        const sRaw = this.persistence.loadSessionsRaw();
        if (sRaw) {
          const parsedSess = JSON.parse(sRaw) as {
            sessions?: Record<string, PersistedSession>;
            deviceBindings?: Record<string, DeviceBinding>;
          };
          if (parsedSess.sessions && typeof parsedSess.sessions === 'object') {
            this.state.sessions = parsedSess.sessions;
          }
          if (parsedSess.deviceBindings && typeof parsedSess.deviceBindings === 'object') {
            this.state.deviceBindings = parsedSess.deviceBindings;
          }
        }
      } catch {
        // ignore invalid session cache
      }
    }
  }

  private saveSessionsOnly() {
    if (this.persistence?.saveSessionsRaw) {
      this.persistence.saveSessionsRaw(
        JSON.stringify({
          sessions: this.state.sessions,
          deviceBindings: this.state.deviceBindings,
        })
      );
      return;
    }
    this.save();
  }

  private save() {
    if (this.persistence?.saveSessionsRaw) {
      const mainCopy: StoreState = {
        ...this.state,
        sessions: {},
        deviceBindings: {},
      };
      this.persistence.saveRaw(JSON.stringify(mainCopy));
      this.saveSessionsOnly();
      return;
    }
    this.persistence?.saveRaw(JSON.stringify(this.state));
  }

  public isAdminSetupRequired(): boolean {
    if (this.adminPasscode.length > 0) return false;
    const adminUser = this.state.users.find((u) => u.role === 'admin');
    return !this.state.adminSetupDone || !adminUser?.passwordHash;
  }

  public setupInitialAdmin(
    password: string,
    adminId = 'admin',
    name = 'Tariq Mahmood',
    options?: { deferSave?: boolean }
  ): StoredUserRecord {
    const trimmedId = adminId.trim() || 'admin';
    let admin = this.state.users.find((u) => u.role === 'admin');
    const hashed = hashPassword(password);
    const unifiedAliases = ['admin', 'principal'].filter(
      (alias) => alias.toLowerCase() !== trimmedId.toLowerCase()
    );
    if (!admin) {
      admin = {
        id: trimmedId,
        role: 'admin',
        name: name.trim() || 'Tariq Mahmood',
        nickname: 'Principal',
        bio: 'Campus Administrator & Principal',
        className: 'Administration',
        sectionCode: 'ALL',
        passwordHash: hashed,
        visiblePassword: null,
        isActive: true,
        previousIds: unifiedAliases,
      };
      this.state.users.unshift(admin);
    } else {
      admin.id = trimmedId;
      admin.name = name.trim() || admin.name;
      admin.passwordHash = hashed;
      admin.visiblePassword = null;
      admin.isActive = true;
      admin.previousIds = unifiedAliases;
    }
    this.state.adminSetupDone = true;
    if (this.persistence?.saveSessionsRaw || !options?.deferSave) {
      this.save();
    }
    return admin;
  }

  private ensureCatalogStudentIfMissing(idInput: string): { user: StoredUserRecord; created: boolean } | undefined {
    if (this.state.factoryResetDone || this.state.allowCatalogLazySeed === false) {
      return undefined;
    }
    const isCustomSchool = Boolean(this.state.schoolId && this.state.schoolId !== 'school-main');
    const prefix = deriveSchoolPrefix(this.state.schoolName, this.state.schoolCode);
    const trimmed = idInput.trim();
    let num = 0;
    let canonicalId = '';
    if (isCustomSchool) {
      const initial = (prefix.replace(/[^a-zA-Z]/g, '').charAt(0) || 'S').toUpperCase();
      const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const customMatch =
        new RegExp(`^${initial}S(\\d{1,4})$`, 'i').exec(trimmed) ||
        new RegExp(`^${escapedPrefix}std(\\d{1,4})$`, 'i').exec(trimmed);
      if (!customMatch) return undefined;
      num = parseInt(customMatch[1], 10);
      if (num < 1 || num > 1300) return undefined;
      canonicalId = formatSchoolUserId(prefix, 'student', num);
    } else {
      const match = /^(?:std|[a-z]s)(\d{1,4})$/i.exec(trimmed);
      if (!match) return undefined;
      num = parseInt(match[1], 10);
      if (num < 1 || num > 1300) return undefined;
      canonicalId = formatSchoolUserId(prefix, 'student', num);
    }
    const existing = this.state.users.find((u) => u.id.toLowerCase() === canonicalId.toLowerCase());
    if (existing) return { user: existing, created: false };
    const entry = getGradeEntryForStudentNumber(num);
    const overrides = this.state.bulkPasswordOverrides;
    const effectivePwd =
      overrides?.byClass?.[entry.name] ||
      overrides?.students ||
      overrides?.all ||
      DEFAULT_RELATIVE_PASSWORD;
    const created: StoredUserRecord = {
      id: canonicalId,
      role: 'student',
      name: formalStudentNameForNumber(num),
      className: entry.name,
      sectionCode: `${entry.code}-A`,
      guardianName: `${PAKISTANI_STUDENT_LAST[(num + 3) % PAKISTANI_STUDENT_LAST.length]} Family`,
      guardianContact: `+92 300 ${String(5500000 + num)}`,
      passwordHash: effectivePwd === DEFAULT_RELATIVE_PASSWORD ? getDefaultPrehash() : hashPassword(effectivePwd),
      visiblePassword: effectivePwd,
      isActive: false,
    };
    this.state.users.push(created);
    return { user: created, created: true };
  }

  public authenticateUser(
    idInput: string,
    passwordInput: string,
    options?: { deferSave?: boolean }
  ): StoredUserRecord | null {
    const normalized = idInput.trim();
    if (!normalized || !passwordInput) return null;

    const lower = normalized.toLowerCase();
    const allowUnifiedAdminAlias =
      !this.state.schoolId || this.state.schoolId === 'school-main';
    const isUnifiedAdminAlias =
      allowUnifiedAdminAlias && (lower === 'admin' || lower === 'principal');

    const envAdminPass = this.adminPasscode;
    if (envAdminPass.length > 0 && isUnifiedAdminAlias) {
      if (safeEqualStrings(passwordInput, envAdminPass)) {
        const admin = this.state.users.find((u) => u.role === 'admin');
        if (admin) return admin;
      }
      return null;
    }

    let user =
      this.state.users.find(
        (u) =>
          u.id.toLowerCase() === lower ||
          (u.previousIds && u.previousIds.some((p) => p.toLowerCase() === lower))
      ) || (isUnifiedAdminAlias ? this.state.users.find((u) => u.role === 'admin') : undefined);

    let lazyCreated = false;
    if (!user) {
      const lazy = this.ensureCatalogStudentIfMissing(normalized);
      if (lazy) {
        user = lazy.user;
        lazyCreated = lazy.created;
      }
    }

    if (!user) return null;
    if (isCoordinationStaffRole(user.role) && user.isActive === false) return null;
    if (!verifyPassword(passwordInput, user.passwordHash)) return null;

    let changed = lazyCreated;
    if (user.passwordHash && !user.passwordHash.startsWith('v3:')) {
      user.passwordHash = hashPassword(passwordInput);
      changed = true;
    }

    // Activate account upon login and sync roster if student
    if (!user.isActive) {
      user.isActive = true;
      if (user.role === 'student') {
        this.syncClassRosterForGrade(user.className);
      }
      changed = true;
    }
    if (changed && (this.persistence?.saveSessionsRaw || !options?.deferSave)) {
      this.save();
    }
    return user;
  }

  public exportStateSnapshot(): StoreState {
    return JSON.parse(JSON.stringify(this.state)) as StoreState;
  }

  public importStateSnapshot(
    rawInput: unknown
  ): { ok: true; usersCount: number } | { error: string } {
    if (!rawInput || typeof rawInput !== 'object') {
      return { error: 'Invalid database backup file.' };
    }
    const parsed = rawInput as Partial<StoreState>;
    if (!Array.isArray(parsed.users) || parsed.users.length === 0) {
      return { error: 'Backup file does not contain users data.' };
    }
    if (!Array.isArray(parsed.classes) || parsed.classes.length === 0) {
      return { error: 'Backup file does not contain classes data.' };
    }
    const todayKey = getTodayDateKey();
    this.state = {
      seedVersion: CURRENT_SEED_VERSION,
      adminSetupDone: Boolean(parsed.adminSetupDone),
      schoolId: this.state.schoolId || parsed.schoolId,
      schoolName: this.state.schoolName || parsed.schoolName,
      schoolCode: this.state.schoolCode || parsed.schoolCode,
      schoolLogo: parsed.schoolLogo ?? this.state.schoolLogo,
      factoryResetDone: Boolean(parsed.factoryResetDone),
      allowCatalogLazySeed:
        parsed.allowCatalogLazySeed !== undefined ? Boolean(parsed.allowCatalogLazySeed) : true,
      users: parsed.users.map((u) =>
        u.role === 'admin' ? { ...u, visiblePassword: null } : u
      ),
      classes: parsed.classes,
      enabledSections: Array.isArray(parsed.enabledSections)
        ? parsed.enabledSections
        : this.state.enabledSections,
      timetableSlots: Array.isArray(parsed.timetableSlots)
        ? parsed.timetableSlots
        : this.state.timetableSlots,
      bankAccounts: Array.isArray(parsed.bankAccounts) ? parsed.bankAccounts : [],
      feeChallans: Array.isArray(parsed.feeChallans) ? parsed.feeChallans : [],
      attendanceByDate:
        parsed.attendanceByDate && typeof parsed.attendanceByDate === 'object'
          ? parsed.attendanceByDate
          : { [todayKey]: cloneClassesForDate(parsed.classes, todayKey) },
      teacherAllocations: Array.isArray(parsed.teacherAllocations)
        ? parsed.teacherAllocations
        : makeInitialAllocations(),
      subjectClasses: Array.isArray(parsed.subjectClasses)
        ? parsed.subjectClasses
        : makeInitialSubjectClasses(),
      courseMaterials: Array.isArray(parsed.courseMaterials) ? parsed.courseMaterials : [],
      leaveRequests: Array.isArray(parsed.leaveRequests) ? parsed.leaveRequests : [],
      auditEvents: Array.isArray(parsed.auditEvents) ? parsed.auditEvents : [],
      watchlist: Array.isArray(parsed.watchlist) ? parsed.watchlist : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
      passwordResetRequests: Array.isArray(parsed.passwordResetRequests)
        ? parsed.passwordResetRequests
        : [],
      sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
      deviceBindings:
        parsed.deviceBindings && typeof parsed.deviceBindings === 'object'
          ? parsed.deviceBindings
          : {},
      pushSubscriptions: Array.isArray(parsed.pushSubscriptions) ? parsed.pushSubscriptions : [],
      vapidKeys: parsed.vapidKeys,
      customProfileFields: Array.isArray(parsed.customProfileFields) ? parsed.customProfileFields : [],
      cvMandatoryForTeachers: typeof parsed.cvMandatoryForTeachers === 'boolean' ? parsed.cvMandatoryForTeachers : false,
      classStartAlertsSent: parsed.classStartAlertsSent && typeof parsed.classStartAlertsSent === 'object' ? parsed.classStartAlertsSent : {},
      holidayAlertsSent: parsed.holidayAlertsSent && typeof parsed.holidayAlertsSent === 'object' ? parsed.holidayAlertsSent : {},
      annualLeaveLimit:
        typeof parsed.annualLeaveLimit === 'number' && parsed.annualLeaveLimit >= 1
          ? parsed.annualLeaveLimit
          : DEFAULT_ANNUAL_LEAVE_LIMIT,
      workingSchedule:
        parsed.workingSchedule && Array.isArray(parsed.workingSchedule.workingDays)
          ? parsed.workingSchedule
          : { ...DEFAULT_WORKING_SCHEDULE },
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      teacherAttendanceWindow:
        parsed.teacherAttendanceWindow && typeof parsed.teacherAttendanceWindow === 'object'
          ? { ...DEFAULT_TEACHER_ATTENDANCE_WINDOW, ...parsed.teacherAttendanceWindow }
          : { ...DEFAULT_TEACHER_ATTENDANCE_WINDOW },
      autoFeeConfig:
        parsed.autoFeeConfig && typeof parsed.autoFeeConfig === 'object'
          ? { ...DEFAULT_AUTO_FEE_CONFIG, ...parsed.autoFeeConfig }
          : { ...DEFAULT_AUTO_FEE_CONFIG },
      autoSalaryConfig:
        parsed.autoSalaryConfig && typeof parsed.autoSalaryConfig === 'object'
          ? { ...DEFAULT_AUTO_SALARY_CONFIG, ...parsed.autoSalaryConfig }
          : { ...DEFAULT_AUTO_SALARY_CONFIG },
      teacherSalaries: Array.isArray(parsed.teacherSalaries) ? parsed.teacherSalaries : [],
      formSubmissions: Array.isArray(parsed.formSubmissions) ? parsed.formSubmissions : [],
      defaultTeacherSalary:
        typeof parsed.defaultTeacherSalary === 'number' && parsed.defaultTeacherSalary >= 0
          ? parsed.defaultTeacherSalary
          : 35000,
      teacherAnnualLeaveLimit:
        typeof parsed.teacherAnnualLeaveLimit === 'number' && parsed.teacherAnnualLeaveLimit >= 1
          ? parsed.teacherAnnualLeaveLimit
          : DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT,
      teacherAttendanceByDate:
        parsed.teacherAttendanceByDate && typeof parsed.teacherAttendanceByDate === 'object'
          ? parsed.teacherAttendanceByDate
          : {},
      teacherSubstitutions: Array.isArray(parsed.teacherSubstitutions)
        ? parsed.teacherSubstitutions
        : [],
      freePoolTeacherIds: Array.isArray(parsed.freePoolTeacherIds)
        ? parsed.freePoolTeacherIds
        : [],
      examSchedules: Array.isArray(parsed.examSchedules) ? parsed.examSchedules : [],
      examRooms: Array.isArray(parsed.examRooms) && parsed.examRooms.length > 0 ? parsed.examRooms : makeDefaultExamRooms(),
      examCycles: Array.isArray(parsed.examCycles) ? parsed.examCycles : [],
      examPapers: Array.isArray(parsed.examPapers) ? parsed.examPapers : [],
      examResultSubmissions: Array.isArray(parsed.examResultSubmissions) ? parsed.examResultSubmissions : [],
      testSeriesSchedules: Array.isArray(parsed.testSeriesSchedules) ? parsed.testSeriesSchedules : [],
      broadcastSentAt: parsed.broadcastSentAt ?? null,
      bulkPasswordOverrides: parsed.bulkPasswordOverrides,
      migratedAcademy123: true,
      hxaiTeacherUsageLogs: Array.isArray(parsed.hxaiTeacherUsageLogs)
        ? parsed.hxaiTeacherUsageLogs
        : [],
    };
    this.save();
    return { ok: true, usersCount: this.state.users.length };
  }

  public getUserById(userId: string): StoredUserRecord | undefined {
    const lower = userId.trim().toLowerCase();
    const allowUnifiedAdminAlias =
      !this.state.schoolId || this.state.schoolId === 'school-main';
    return (
      this.state.users.find(
        (u) =>
          u.id.toLowerCase() === lower ||
          (u.previousIds && u.previousIds.some((p) => p.toLowerCase() === lower))
      ) ||
      (allowUnifiedAdminAlias && (lower === 'admin' || lower === 'principal')
        ? this.state.users.find((u) => u.role === 'admin')
        : undefined)
    );
  }

  public getUsers(): StoredUserRecord[] {
    return this.state.users;
  }

  public getSubjectClasses(): SubjectClass[] {
    return this.computeEnrichedSubjectClasses();
  }

  public toPublicUser(u: StoredUserRecord, includePassword = false): ProvisionedUser {
    return {
      id: u.id,
      role: u.role,
      name: u.name,
      email: u.email,
      nickname: u.nickname,
      bio: u.bio,
      subjectDetails: u.subjectDetails,
      className: u.className,
      sectionCode: u.sectionCode,
      subject: u.subject,
      guardianName: u.guardianName,
      guardianContact: u.guardianContact,
      hasPassword: Boolean(u.passwordHash),
      isActive: u.isActive !== false,
      mustSetupProfile: Boolean(u.mustSetupProfile),
      feePortalLocked: Boolean(u.feePortalLocked),
      feeLockReason: u.feeLockReason,
      assignedPassword: includePassword
        ? u.visiblePassword || (u.passwordHash ? 'Custom (set by user)' : DEFAULT_RELATIVE_PASSWORD)
        : undefined,
      previousIds: u.previousIds,
      promotedAt: u.promotedAt,
      qualification: u.academic?.qualification || u.subjectDetails || undefined,
      monthlySalary: u.monthlySalary,
      customAnswers: u.customAnswers,
    };
  }

  public saveSession(session: PersistedSession) {
    const keys = Object.keys(this.state.sessions);
    if (keys.length > 200) {
      const sorted = keys
        .map((k) => [k, this.state.sessions[k].createdAt] as const)
        .sort((a, b) => a[1] - b[1]);
      for (let i = 0; i < sorted.length - 150; i++) {
        delete this.state.sessions[sorted[i][0]];
      }
    }
    this.state.sessions[session.token] = session;
    if (session.deviceId) {
      const cleanDevice = session.deviceId.trim().slice(0, 128);
      if (cleanDevice) {
        this.state.deviceBindings[cleanDevice] = {
          deviceId: cleanDevice,
          userId: session.userId,
          updatedAt: Date.now(),
        };
      }
    }
    this.saveSessionsOnly();
  }

  public getSession(token: string): PersistedSession | undefined {
    return this.state.sessions[token];
  }

  public updateSessionDate(token: string, dateKey: string) {
    const existing = this.state.sessions[token];
    if (existing && existing.dateKey !== dateKey) {
      existing.dateKey = dateKey;
      this.saveSessionsOnly();
    }
  }

  public deleteSession(token: string) {
    if (this.state.sessions[token]) {
      delete this.state.sessions[token];
      this.saveSessionsOnly();
    }
  }

  public redirectSessionUserIds(redirectMap: Map<string, string>) {
    let changed = false;
    Object.values(this.state.sessions).forEach((sess) => {
      const nextId = redirectMap.get(sess.userId.toLowerCase());
      if (nextId) {
        sess.userId = nextId;
        changed = true;
      }
    });
    Object.values(this.state.deviceBindings).forEach((binding) => {
      const nextId = redirectMap.get(binding.userId.toLowerCase());
      if (nextId) {
        binding.userId = nextId;
        changed = true;
      }
    });
    (this.state.pushSubscriptions || []).forEach((sub) => {
      const nextId = redirectMap.get(sub.userId.toLowerCase());
      if (nextId) {
        sub.userId = nextId;
        changed = true;
      }
    });
    if (changed) this.save();
  }

  public registerDeviceUser(deviceId: string, userId: string) {
    const cleanDevice = deviceId.trim().slice(0, 128);
    if (!cleanDevice || !userId) return;
    const existing = this.state.deviceBindings[cleanDevice];
    if (existing && existing.userId.toLowerCase() === userId.toLowerCase()) {
      return;
    }
    this.state.deviceBindings[cleanDevice] = {
      deviceId: cleanDevice,
      userId,
      updatedAt: Date.now(),
    };
    this.saveSessionsOnly();
  }

  public clearDeviceBinding(deviceId: string) {
    const cleanDevice = deviceId.trim().slice(0, 128);
    if (!cleanDevice) return;
    if (this.state.deviceBindings[cleanDevice]) {
      delete this.state.deviceBindings[cleanDevice];
      this.saveSessionsOnly();
    }
  }

  public getDeviceNotifications(deviceId: string, userId: string): {
    authorized: boolean;
    activeUserId: string | null;
    notifications: UserNotification[];
  } {
    const cleanDevice = deviceId.trim().slice(0, 128);
    const binding = this.state.deviceBindings[cleanDevice];
    if (!binding) {
      return { authorized: false, activeUserId: null, notifications: [] };
    }
    const user = this.getUserById(binding.userId);
    const reqLower = userId.trim().toLowerCase();
    const boundLower = binding.userId.toLowerCase();
    const adminAliasOk =
      user?.role === 'admin' && (reqLower === 'admin' || reqLower === 'principal' || reqLower === boundLower);
    if (boundLower !== reqLower && !adminAliasOk) {
      return { authorized: false, activeUserId: binding.userId, notifications: [] };
    }
    const unread = this.state.notifications.filter((n) => {
      if (n.read) return false;
      if (n.targetUserId === 'ALL') return true;
      if (user?.role === 'admin' && (n.targetUserId === 'admin' || n.targetUserId === 'principal')) {
        return true;
      }
      return n.targetUserId.toLowerCase() === binding.userId.toLowerCase();
    });
    return {
      authorized: true,
      activeUserId: binding.userId,
      notifications: unread.slice(0, 20),
    };
  }

  public getVapidKeys(): VapidKeyPair | undefined {
    return this.state.vapidKeys;
  }

  public setVapidKeys(keys: VapidKeyPair) {
    this.state.vapidKeys = keys;
    this.save();
  }

  public savePushSubscription(input: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
    userId: string;
    deviceId: string;
  }): PushSubscriptionRecord {
    const cleanEndpoint = input.endpoint.trim();
    const cleanDevice = input.deviceId.trim().slice(0, 128);
    const list = this.state.pushSubscriptions || [];
    // Ensure a browser/device only holds one active subscription owned by the latest logged-in user
    const filtered = list.filter(
      (s) => s.endpoint !== cleanEndpoint && (!cleanDevice || s.deviceId !== cleanDevice)
    );
    const record: PushSubscriptionRecord = {
      endpoint: cleanEndpoint,
      keys: { p256dh: input.keys.p256dh, auth: input.keys.auth },
      userId: input.userId,
      deviceId: cleanDevice,
      updatedAt: Date.now(),
    };
    this.state.pushSubscriptions = [...filtered, record];
    this.save();
    return record;
  }

  public removePushSubscription(params: { endpoint?: string; deviceId?: string }) {
    const list = this.state.pushSubscriptions || [];
    if (!list.length) return;
    const cleanEndpoint = params.endpoint?.trim();
    const cleanDevice = params.deviceId?.trim();
    const next = list.filter((s) => {
      if (cleanEndpoint && s.endpoint === cleanEndpoint) return false;
      if (cleanDevice && s.deviceId === cleanDevice) return false;
      return true;
    });
    if (next.length !== list.length) {
      this.state.pushSubscriptions = next;
      this.save();
    }
  }

  public reassignDevicePushUser(deviceId: string, nextUserId: string) {
    const cleanDevice = deviceId.trim().slice(0, 128);
    if (!cleanDevice || !nextUserId) return;
    const list = this.state.pushSubscriptions || [];
    let changed = false;
    for (const sub of list) {
      if (sub.deviceId === cleanDevice && sub.userId.toLowerCase() !== nextUserId.toLowerCase()) {
        sub.userId = nextUserId;
        sub.updatedAt = Date.now();
        changed = true;
      }
    }
    if (changed) {
      this.save();
    }
  }

  public removeExpiredPushEndpoints(endpoints: string[]) {
    if (!endpoints.length) return;
    const goneSet = new Set(endpoints);
    const list = this.state.pushSubscriptions || [];
    const next = list.filter((s) => !goneSet.has(s.endpoint));
    if (next.length !== list.length) {
      this.state.pushSubscriptions = next;
      this.save();
    }
  }

  public getMatchingPushSubscriptions(target?: {
    targetRole?: UserRole;
    targetRoles?: UserRole[];
    targetUserIds?: string[];
  }): PushSubscriptionRecord[] {
    const list = this.state.pushSubscriptions || [];
    if (!list.length) return [];
    if (!target) return list;
    const targetIdsLower = new Set((target.targetUserIds || []).map((id) => id.toLowerCase()));
    return list.filter((sub) => {
      const user = this.getUserById(sub.userId);
      if (!user) return false;
      if (target.targetRole && user.role === target.targetRole) return true;
      if (target.targetRoles && target.targetRoles.includes(user.role)) return true;
      if (targetIdsLower.has(user.id.toLowerCase())) return true;
      return false;
    });
  }

  private sanitizeDateKey(dateKey?: string): string {
    if (dateKey && /^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
    return getTodayDateKey();
  }

  public getClassesForDate(dateKey?: string): ClassSection[] {
    const key = this.sanitizeDateKey(dateKey);
    if (!this.state.attendanceByDate[key]) {
      const cloned = cloneClassesForDate(this.state.classes, key);
      this.state.attendanceByDate[key] = cloned;
    }
    const dayClasses = this.state.attendanceByDate[key];
    let dirty = false;
    for (const cls of dayClasses) {
      for (const stu of cls.students) {
        const approved = this.isDateApprovedLeaveForStudent(stu.id, key);
        if (approved) {
          if (stu.status !== 'L' || !stu.acceptedLeaveLocked || stu.remark !== 'Accepted Leave') {
            stu.status = 'L';
            stu.remark = 'Accepted Leave';
            stu.leaveReason = approved.reason;
            stu.acceptedLeaveLocked = true;
            dirty = true;
          }
        }
      }
    }
    if (dirty) {
      this.save();
    }
    return dayClasses;
  }

  public getAvailableDates(): string[] {
    const set = new Set([getTodayDateKey(), ...Object.keys(this.state.attendanceByDate)]);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }

  public getDailyTrend(): DailyTrendPoint[] {
    const dates = Object.keys(this.state.attendanceByDate).sort().slice(-7);
    return dates.map((dKey) => {
      const dayClasses = this.state.attendanceByDate[dKey] || [];
      let markedClasses = 0;
      let totalStu = 0;
      let presentStu = 0;
      for (const c of dayClasses) {
        if (c.status === 'marked') {
          markedClasses++;
          totalStu += c.students.length;
          for (const s of c.students) {
            if (s.status === 'P') presentStu++;
          }
        }
      }
      return {
        dateKey: dKey,
        day: formatShortWeekday(dKey),
        rate: totalStu > 0 ? Number(((presentStu / totalStu) * 100).toFixed(1)) : 0,
        markedClasses,
        totalClasses: dayClasses.length,
      };
    });
  }

  private buildUserIndexMaps() {
    const byIdLower = new Map<string, StoredUserRecord>();
    const activeCountByGrade = new Map<string, number>();
    for (const u of this.state.users) {
      byIdLower.set(u.id.toLowerCase(), u);
      if (u.role === 'student' && u.isActive !== false) {
        activeCountByGrade.set(u.className, (activeCountByGrade.get(u.className) || 0) + 1);
      }
    }
    return { byIdLower, activeCountByGrade };
  }

  private computeEnrichedSubjectClasses(
    filterFn?: (sc: StoredSubjectClass) => boolean,
    indexMaps?: { byIdLower: Map<string, StoredUserRecord>; activeCountByGrade: Map<string, number> }
  ): SubjectClass[] {
    const { byIdLower, activeCountByGrade } = indexMaps || this.buildUserIndexMaps();

    return this.state.subjectClasses
      .filter((sc) => (filterFn ? filterFn(sc) : true))
      .map((sc) => {
        const teacher = byIdLower.get(sc.teacherId.toLowerCase());
        const teacherName = teacher?.name || sc.teacherId;
        return {
          id: sc.id,
          className: sc.className,
          sectionCode: sc.sectionCode,
          subjectName: sc.subjectName,
          teacherId: teacher?.id || sc.teacherId,
          teacherName,
          teacherInitials: initialsOf(teacherName),
          teacherBio:
            teacher?.bio || 'Dedicated subject teacher guiding students in daily classwork and understanding.',
          teacherSubjectDetails: teacher?.subjectDetails || teacher?.subject || sc.subjectName,
          schedule: sc.schedule,
          room: sc.room,
          enrolledCount:
            sc.targetStudentIds && sc.targetStudentIds.length > 0
              ? sc.targetStudentIds.length
              : activeCountByGrade.get(sc.className) ?? 0,
          targetStudentIds: sc.targetStudentIds,
        };
      });
  }

  private computeClassIncharges(
    indexMaps?: { byIdLower: Map<string, StoredUserRecord>; activeCountByGrade: Map<string, number> }
  ): ClassInchargeAssignment[] {
    const { byIdLower } = indexMaps || this.buildUserIndexMaps();
    return this.state.classes.map((cls) => {
      const teacher = cls.teacherId ? byIdLower.get(cls.teacherId.toLowerCase()) : undefined;
      const teacherId = teacher?.id || cls.teacherId || '';
      const teacherName = teacher?.name || (teacherId ? cls.teacherName : '') || 'Unassigned';
      return {
        gradeCode: cls.code,
        gradeName: cls.sectionLabel || cls.gradeLabel,
        teacherId,
        teacherName,
        teacherInitials: teacherId ? initialsOf(teacherName) : '--',
        totalStudents: cls.students.length,
      };
    });
  }

  private isDateApprovedLeaveForStudent(studentId: string, dKey: string): StudentLeaveRequest | undefined {
    const lowerId = studentId.toLowerCase();
    return this.state.leaveRequests.find(
      (lr) =>
        lr.applicantRole !== 'teacher' &&
        lr.studentId.toLowerCase() === lowerId &&
        lr.status === 'Approved' &&
        dKey >= lr.fromDate &&
        dKey <= lr.toDate
    );
  }

  private isDateApprovedLeaveForTeacher(teacherId: string, dKey: string): StudentLeaveRequest | undefined {
    const lowerId = teacherId.toLowerCase();
    return this.state.leaveRequests.find(
      (lr) =>
        lr.applicantRole === 'teacher' &&
        lr.studentId.toLowerCase() === lowerId &&
        lr.status === 'Approved' &&
        dKey >= lr.fromDate &&
        dKey <= lr.toDate
    );
  }

  public getStudentLeaveQuota(studentId: string, yearInput?: number): UserLeaveQuota {
    const year = yearInput || new Date().getFullYear();
    const limit = this.state.annualLeaveLimit || DEFAULT_ANNUAL_LEAVE_LIMIT;
    const lowerId = studentId.toLowerCase();
    const yearStr = String(year);

    const relevant = this.state.leaveRequests.filter(
      (lr) =>
        lr.applicantRole !== 'teacher' &&
        lr.studentId.toLowerCase() === lowerId &&
        (lr.fromDate.startsWith(yearStr) || lr.toDate.startsWith(yearStr))
    );

    const approvedCount = relevant.filter((l) => l.status === 'Approved' || l.status === 'Acknowledged').length;
    const pendingCount = relevant.filter((l) => l.status === 'Pending').length;
    const rejectedCount = relevant.filter((l) => l.status === 'Rejected').length;
    const usedDays = relevant
      .filter((l) => l.status !== 'Rejected')
      .reduce((acc, l) => acc + (Number(l.days) || 1), 0);

    return {
      year,
      limit,
      usedDays,
      remainingDays: Math.max(0, limit - usedDays),
      approvedCount,
      pendingCount,
      rejectedCount,
    };
  }

  public getTeacherLeaveQuota(teacherId: string, yearInput?: number): UserLeaveQuota {
    const year = yearInput || new Date().getFullYear();
    const limit = this.state.teacherAnnualLeaveLimit || DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT;
    const lowerId = teacherId.toLowerCase();
    const yearStr = String(year);

    const relevant = this.state.leaveRequests.filter(
      (lr) =>
        lr.applicantRole === 'teacher' &&
        lr.studentId.toLowerCase() === lowerId &&
        (lr.fromDate.startsWith(yearStr) || lr.toDate.startsWith(yearStr))
    );

    const approvedCount = relevant.filter((l) => l.status === 'Approved' || l.status === 'Acknowledged').length;
    const pendingCount = relevant.filter((l) => l.status === 'Pending').length;
    const rejectedCount = relevant.filter((l) => l.status === 'Rejected').length;
    const usedDays = relevant
      .filter((l) => l.status !== 'Rejected')
      .reduce((acc, l) => acc + (Number(l.days) || 1), 0);

    return {
      year,
      limit,
      usedDays,
      remainingDays: Math.max(0, limit - usedDays),
      approvedCount,
      pendingCount,
      rejectedCount,
    };
  }

  public setAnnualLeaveLimit(limit: number, actorId: string) {
    const safeLimit = Math.max(1, Math.min(60, Math.round(limit)));
    this.state.annualLeaveLimit = safeLimit;
    this.addAudit({
      category: 'leave',
      badgeLabel: 'Leave Limit Updated',
      title: `Yearly Student Leave Limit set to ${safeLimit} days`,
      target: 'All Students',
      actor: `Admin (${actorId})`,
      changeSummary: `Maximum ${safeLimit} leave days allowed per student per year`,
      reason: 'Annual student leave policy updated by Admin',
    });
    this.save();
    return safeLimit;
  }

  public setTeacherAnnualLeaveLimit(limit: number, actorId: string) {
    const safeLimit = Math.max(1, Math.min(90, Math.round(limit)));
    this.state.teacherAnnualLeaveLimit = safeLimit;
    this.addAudit({
      category: 'leave',
      badgeLabel: 'Teacher Leave Limit',
      title: `Yearly Teacher Leave Limit set to ${safeLimit} days`,
      target: 'All Teachers',
      actor: `Admin (${actorId})`,
      changeSummary: `Maximum ${safeLimit} leave days allowed per teacher per year`,
      reason: 'Annual teacher leave policy updated by Admin',
    });
    this.save();
    return safeLimit;
  }

  private computeStudentYearStats(user: StoredUserRecord, year: number): StudentYearSummary {
    const yearPrefix = `${year}-`;
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthBuckets = monthNames.map((label, idx) => ({
      monthKey: `${year}-${String(idx + 1).padStart(2, '0')}`,
      label,
      present: 0,
      absent: 0,
      leave: 0,
    }));

    const dates = Object.keys(this.state.attendanceByDate)
      .filter((d) => d.startsWith(yearPrefix))
      .sort((a, b) => b.localeCompare(a));

    let presentDays = 0;
    let absentDays = 0;
    let leaveDays = 0;
    const recentDays: StudentRecentDay[] = [];

    for (const dKey of dates) {
      const dayClasses = this.state.attendanceByDate[dKey] || [];
      const cls =
        dayClasses.find((c) => c.students.some((s) => s.id.toLowerCase() === user.id.toLowerCase())) ||
        dayClasses.find((c) => c.gradeLabel === user.className);
      if (!cls) continue;

      const stu = cls.students.find((s) => s.id.toLowerCase() === user.id.toLowerCase());
      const approvedLeave = this.isDateApprovedLeaveForStudent(user.id, dKey);
      const isApprovedLeaveMark =
        Boolean(approvedLeave) || stu?.remark === 'Approved Leave';

      if (cls.status !== 'marked' && !isApprovedLeaveMark) continue;

      const effectiveStatus: AttendanceStatus = isApprovedLeaveMark
        ? 'L'
        : stu?.status ?? 'P';

      if (effectiveStatus === 'P') presentDays++;
      else if (effectiveStatus === 'A') absentDays++;
      else leaveDays++;

      const mIdx = Math.max(0, Math.min(11, parseInt(dKey.slice(5, 7), 10) - 1));
      if (effectiveStatus === 'P') monthBuckets[mIdx].present++;
      else if (effectiveStatus === 'A') monthBuckets[mIdx].absent++;
      else monthBuckets[mIdx].leave++;

      const dateLabel = formatShortDateLabel(dKey);
      recentDays.push({
        id: `${dKey}-${cls.id}`,
        dateKey: dKey,
        dayNumber: dKey.slice(8, 10),
        subject: 'Daily Attendance',
        dateLabel,
        teacher: `${cls.teacherName} (Class Teacher)`,
        period: cls.period,
        status:
          effectiveStatus === 'P'
            ? 'Present'
            : effectiveStatus === 'A'
            ? 'Absent'
            : 'Leave',
        note: isApprovedLeaveMark
          ? 'Approved Leave'
          : stu?.leaveReason || stu?.remark,
      });
    }

    const totalMarkedDays = presentDays + absentDays + leaveDays;
    const attendanceRate =
      totalMarkedDays > 0 ? Number(((presentDays / totalMarkedDays) * 100).toFixed(1)) : 100;

    const quota = this.getStudentLeaveQuota(user.id, year);
    const classObj = this.state.classes.find((c) => c.gradeLabel === user.className);

    const monthlyCatalog: MonthlyCatalogPoint[] = monthBuckets.map((b) => {
      const tot = b.present + b.absent + b.leave;
      return {
        ...b,
        rate: tot > 0 ? Number(((b.present / tot) * 100).toFixed(1)) : 0,
      };
    });

    return {
      studentId: user.id,
      studentName: user.name,
      nickname: user.nickname,
      className: user.className,
      classInchargeName: classObj?.teacherName || 'Class Teacher',
      presentDays,
      absentDays,
      leaveDays,
      totalMarkedDays,
      attendanceRate,
      leaveRequestsSent: quota.approvedCount + quota.pendingCount + quota.rejectedCount,
      leaveApproved: quota.approvedCount,
      leaveRejected: quota.rejectedCount,
      leavePending: quota.pendingCount,
      leaveDaysUsed: quota.usedDays,
      annualLeaveLimit: quota.limit,
      remainingLeaves: quota.remainingDays,
      monthlyCatalog,
      recentDays: recentDays.slice(0, 20),
    };
  }

  public getYearAnalytics(yearInput?: number): YearAnalyticsPayload {
    const currentYear = new Date().getFullYear();
    const yearsSet = new Set<number>([currentYear]);
    for (const dKey of Object.keys(this.state.attendanceByDate)) {
      const y = parseInt(dKey.slice(0, 4), 10);
      if (!Number.isNaN(y)) yearsSet.add(y);
    }
    for (const dKey of Object.keys(this.state.teacherAttendanceByDate || {})) {
      const y = parseInt(dKey.slice(0, 4), 10);
      if (!Number.isNaN(y)) yearsSet.add(y);
    }
    const availableYears = Array.from(yearsSet).sort((a, b) => b - a);
    const year = yearInput && yearsSet.has(yearInput) ? yearInput : currentYear;
    const yearPrefix = `${year}-`;
    const yearStr = String(year);
    const annualLeaveLimit = this.state.annualLeaveLimit || DEFAULT_ANNUAL_LEAVE_LIMIT;

    const classByGrade = new Map<string, ClassSection>();
    for (const cls of this.state.classes) {
      classByGrade.set(cls.gradeLabel, cls);
    }

    const leavesByStudent = new Map<string, StudentLeaveRequest[]>();
    const approvedLeavesByStudent = new Map<string, StudentLeaveRequest[]>();
    for (const lr of this.state.leaveRequests) {
      const sid = lr.studentId.toLowerCase();
      if (lr.fromDate.startsWith(yearStr) || lr.toDate.startsWith(yearStr)) {
        const list = leavesByStudent.get(sid);
        if (list) list.push(lr);
        else leavesByStudent.set(sid, [lr]);
      }
      if (lr.status === 'Approved') {
        const appList = approvedLeavesByStudent.get(sid);
        if (appList) appList.push(lr);
        else approvedLeavesByStudent.set(sid, [lr]);
      }
    }

    const activeStudents = this.state.users.filter(
      (u) => u.role === 'student' && u.isActive !== false
    );

    const accByIdLower = new Map<
      string,
      {
        user: StoredUserRecord;
        presentDays: number;
        absentDays: number;
        leaveDays: number;
        monthPresent: number[];
        monthAbsent: number[];
        monthLeave: number[];
        recentDays: StudentRecentDay[];
      }
    >();

    for (const stu of activeStudents) {
      accByIdLower.set(stu.id.toLowerCase(), {
        user: stu,
        presentDays: 0,
        absentDays: 0,
        leaveDays: 0,
        monthPresent: new Array(12).fill(0),
        monthAbsent: new Array(12).fill(0),
        monthLeave: new Array(12).fill(0),
        recentDays: [],
      });
    }

    const dates = Object.keys(this.state.attendanceByDate)
      .filter((d) => d.startsWith(yearPrefix))
      .sort((a, b) => b.localeCompare(a));

    for (const dKey of dates) {
      const mIdx = Math.max(0, Math.min(11, parseInt(dKey.slice(5, 7), 10) - 1));
      const dateLabel = formatShortDateLabel(dKey);
      const dayNumber = dKey.slice(8, 10);
      const dayClasses = this.state.attendanceByDate[dKey] || [];
      for (const cls of dayClasses) {
        for (const stu of cls.students) {
          const acc = accByIdLower.get(stu.id.toLowerCase());
          if (!acc) continue;
          const approvedList = approvedLeavesByStudent.get(stu.id.toLowerCase());
          const hasApprovedLeave = Boolean(
            approvedList?.some((lr) => dKey >= lr.fromDate && dKey <= lr.toDate)
          );
          const isApprovedLeaveMark =
            hasApprovedLeave || stu.remark === 'Approved Leave';

          if (cls.status !== 'marked' && !isApprovedLeaveMark) continue;

          const effectiveStatus: AttendanceStatus = isApprovedLeaveMark ? 'L' : stu.status;
          if (effectiveStatus === 'P') {
            acc.presentDays++;
            acc.monthPresent[mIdx]++;
          } else if (effectiveStatus === 'A') {
            acc.absentDays++;
            acc.monthAbsent[mIdx]++;
          } else {
            acc.leaveDays++;
            acc.monthLeave[mIdx]++;
          }

          if (acc.recentDays.length < 20) {
            acc.recentDays.push({
              id: `${dKey}-${cls.id}`,
              dateKey: dKey,
              dayNumber,
              subject: 'Daily Attendance',
              dateLabel,
              teacher: `${cls.teacherName} (Class Teacher)`,
              period: cls.period,
              status:
                effectiveStatus === 'P'
                  ? 'Present'
                  : effectiveStatus === 'A'
                  ? 'Absent'
                  : 'Leave',
              note: isApprovedLeaveMark
                ? 'Approved Leave'
                : stu.leaveReason || stu.remark,
            });
          }
        }
      }
    }

    const studentSummaries: StudentYearSummary[] = activeStudents.map((user) => {
      const sid = user.id.toLowerCase();
      const acc = accByIdLower.get(sid)!;
      const totalMarkedDays = acc.presentDays + acc.absentDays + acc.leaveDays;
      const attendanceRate =
        totalMarkedDays > 0 ? Number(((acc.presentDays / totalMarkedDays) * 100).toFixed(1)) : 100;

      const relevantLeaves = leavesByStudent.get(sid) || [];
      let approvedCount = 0;
      let pendingCount = 0;
      let rejectedCount = 0;
      let usedDays = 0;
      for (const l of relevantLeaves) {
        if (l.status === 'Approved' || l.status === 'Acknowledged') approvedCount++;
        else if (l.status === 'Pending') pendingCount++;
        else if (l.status === 'Rejected') rejectedCount++;
        if (l.status !== 'Rejected') usedDays += Number(l.days) || 1;
      }

      const monthlyCatalog: MonthlyCatalogPoint[] = SHORT_MONTHS.map((label, idx) => {
        const present = acc.monthPresent[idx];
        const absent = acc.monthAbsent[idx];
        const leave = acc.monthLeave[idx];
        const tot = present + absent + leave;
        return {
          monthKey: `${year}-${String(idx + 1).padStart(2, '0')}`,
          label,
          present,
          absent,
          leave,
          rate: tot > 0 ? Number(((present / tot) * 100).toFixed(1)) : 0,
        };
      });

      return {
        studentId: user.id,
        studentName: user.name,
        nickname: user.nickname,
        className: user.className,
        classInchargeName: classByGrade.get(user.className)?.teacherName || 'Class Teacher',
        presentDays: acc.presentDays,
        absentDays: acc.absentDays,
        leaveDays: acc.leaveDays,
        totalMarkedDays,
        attendanceRate,
        leaveRequestsSent: approvedCount + pendingCount + rejectedCount,
        leaveApproved: approvedCount,
        leaveRejected: rejectedCount,
        leavePending: pendingCount,
        leaveDaysUsed: usedDays,
        annualLeaveLimit,
        remainingLeaves: Math.max(0, annualLeaveLimit - usedDays),
        monthlyCatalog,
        recentDays: acc.recentDays,
      };
    });

    const overallMonthly: MonthlyCatalogPoint[] = SHORT_MONTHS.map((label, idx) => {
      let present = 0;
      let absent = 0;
      let leave = 0;
      for (const s of studentSummaries) {
        present += s.monthlyCatalog[idx].present;
        absent += s.monthlyCatalog[idx].absent;
        leave += s.monthlyCatalog[idx].leave;
      }
      const tot = present + absent + leave;
      return {
        monthKey: `${year}-${String(idx + 1).padStart(2, '0')}`,
        label,
        present,
        absent,
        leave,
        rate: tot > 0 ? Number(((present / tot) * 100).toFixed(1)) : 0,
      };
    });

    const summariesByClass = new Map<string, StudentYearSummary[]>();
    for (const s of studentSummaries) {
      const arr = summariesByClass.get(s.className);
      if (arr) arr.push(s);
      else summariesByClass.set(s.className, [s]);
    }

    const byClass: ClassYearSummary[] = GRADE_CATALOG.map((g) => {
      const clsStudents = summariesByClass.get(g.name) || [];
      const clsObj = classByGrade.get(g.name);
      let presentMarks = 0;
      let absentMarks = 0;
      let leaveMarks = 0;
      for (const s of clsStudents) {
        presentMarks += s.presentDays;
        absentMarks += s.absentDays;
        leaveMarks += s.leaveDays;
      }
      const totalMarks = presentMarks + absentMarks + leaveMarks;
      return {
        gradeCode: g.code,
        gradeName: g.name,
        classInchargeName: clsObj?.teacherName || 'Unassigned',
        totalStudents: clsStudents.length,
        presentMarks,
        absentMarks,
        leaveMarks,
        totalMarks,
        attendanceRate: totalMarks > 0 ? Number(((presentMarks / totalMarks) * 100).toFixed(1)) : 100,
      };
    });

    let overallPresent = 0;
    let overallAbsent = 0;
    let overallLeave = 0;
    for (const c of byClass) {
      overallPresent += c.presentMarks;
      overallAbsent += c.absentMarks;
      overallLeave += c.leaveMarks;
    }
    const overallTotal = overallPresent + overallAbsent + overallLeave;

    const todayKey = getTodayDateKey();
    const currentMonthIdx = Math.max(0, Math.min(11, parseInt(todayKey.slice(5, 7), 10) - 1));
    const teacherDateKeys = Array.from(
      new Set(
        Object.keys(this.state.teacherAttendanceByDate || {}).filter((d) => d.startsWith(yearPrefix))
      )
    ).sort((a, b) => b.localeCompare(a));

    const activeTeachers = this.state.users.filter(
      (u) => u.role === 'teacher' && u.isActive !== false
    );
    const teacherSummaries: TeacherYearSummary[] = activeTeachers.map((teacher) => {
      const tid = teacher.id.toLowerCase();
      let tp = 0;
      let tLate = 0;
      let ta = 0;
      let tl = 0;
      const monthPresent = new Array(12).fill(0);
      const monthAbsent = new Array(12).fill(0);
      const monthLeave = new Array(12).fill(0);
      const recentDays: { dateKey: string; dateLabel: string; status: string; note?: string }[] = [];

      for (const dKey of teacherDateKeys) {
        const mIdx = Math.max(0, Math.min(11, parseInt(dKey.slice(5, 7), 10) - 1));
        const dayMap = this.state.teacherAttendanceByDate?.[dKey] || {};
        const rec = dayMap[tid];
        if (!rec) continue;
        const st = rec.status;
        if (st === 'Present') {
          tp++;
          monthPresent[mIdx]++;
        } else if (st === 'Late') {
          tLate++;
          monthPresent[mIdx]++;
        } else if (st === 'Absent') {
          ta++;
          monthAbsent[mIdx]++;
        } else if (st === 'Leave') {
          tl++;
          monthLeave[mIdx]++;
        }

        if (recentDays.length < 30) {
          recentDays.push({
            dateKey: dKey,
            dateLabel: formatShortDateLabel(dKey),
            status: st,
            note: rec.note || (rec.checkInTime ? `Checked in at ${rec.checkInTime}` : undefined),
          });
        }
      }

      const attendedDays = tp + tLate;
      const totalMarked = attendedDays + ta + tl;
      const attendanceRate =
        totalMarked > 0 ? Number(((attendedDays / totalMarked) * 100).toFixed(1)) : 0;

      const monthlyCatalog: MonthlyCatalogPoint[] = SHORT_MONTHS.map((label, idx) => {
        const present = monthPresent[idx];
        const absent = monthAbsent[idx];
        const leave = monthLeave[idx];
        const tot = present + absent + leave;
        return {
          monthKey: `${year}-${String(idx + 1).padStart(2, '0')}`,
          label,
          present,
          absent,
          leave,
          rate: tot > 0 ? Number(((present / tot) * 100).toFixed(1)) : 0,
        };
      });

      const todayRec = this.state.teacherAttendanceByDate?.[todayKey]?.[tid];
      const academic = (teacher as { academic?: { qualification?: string; contact?: string; phone?: string } }).academic;

      return {
        teacherId: teacher.id,
        teacherName: teacher.name,
        email: teacher.email || '',
        phone: academic?.phone || academic?.contact || '',
        qualification: academic?.qualification || '',
        presentDays: attendedDays,
        lateDays: tLate,
        absentDays: ta,
        leaveDays: tl,
        totalMarkedDays: totalMarked,
        attendanceRate,
        currentMonthPresent: monthPresent[currentMonthIdx] || 0,
        currentMonthAbsent: monthAbsent[currentMonthIdx] || 0,
        currentMonthLeave: monthLeave[currentMonthIdx] || 0,
        todayStatus: todayRec?.status || 'Unmarked',
        todayCheckInTime: todayRec?.checkInTime,
        monthlyCatalog,
        recentDays,
      };
    });

    return {
      year,
      availableYears,
      annualLeaveLimit,
      overallPresent,
      overallAbsent,
      overallLeave,
      overallRate: overallTotal > 0 ? Number(((overallPresent / overallTotal) * 100).toFixed(1)) : 100,
      monthlyCatalog: overallMonthly,
      byClass,
      students: studentSummaries,
      teachers: teacherSummaries,
    };
  }

  private computeStudentHistory(user: StoredUserRecord): {
    studentRecentDays: StudentRecentDay[];
    studentSubjects: StudentSubjectStat[];
    studentYearSummary: StudentYearSummary;
    studentLeaveQuota: UserLeaveQuota;
  } {
    const year = new Date().getFullYear();
    const summary = this.computeStudentYearStats(user, year);
    const quota = this.getStudentLeaveQuota(user.id, year);

    const cls = this.state.classes.find((c) => c.gradeLabel === user.className);
    const studentSubjects: StudentSubjectStat[] = cls
      ? [
          {
            subject: `${cls.gradeLabel} Daily Attendance`,
            teacher: cls.teacherName,
            attended: summary.presentDays,
            total: summary.totalMarkedDays,
            percentage: summary.attendanceRate,
            room: cls.room,
            schedule: cls.timeRange,
          },
        ]
      : [];

    return {
      studentRecentDays: summary.recentDays,
      studentSubjects,
      studentYearSummary: summary,
      studentLeaveQuota: quota,
    };
  }

  private enrichSectionsWithCounts(indexMaps?: { byIdLower: Map<string, StoredUserRecord> }): ClassSectionConfig[] {
    const { byIdLower } = indexMaps || this.buildUserIndexMaps();
    const configs = this.state.enabledSections || [];
    const activeStudentsBySec = new Map<string, number>();
    for (const u of this.state.users) {
      if (u.role === 'student' && u.isActive !== false) {
        const key = (u.sectionCode || '').toUpperCase();
        activeStudentsBySec.set(key, (activeStudentsBySec.get(key) || 0) + 1);
      }
    }
    return configs.map((cfg) => {
      const teacher = cfg.teacherId ? byIdLower.get(cfg.teacherId.toLowerCase()) : undefined;
      return {
        ...cfg,
        teacherName: teacher?.name || (cfg.teacherId ? cfg.teacherName || cfg.teacherId : 'Unassigned'),
        enrolledCount: activeStudentsBySec.get(cfg.code.toUpperCase()) || 0,
      };
    });
  }

  private enrichTimetableSlots(indexMaps?: { byIdLower: Map<string, StoredUserRecord> }): TimetableSlot[] {
    const { byIdLower } = indexMaps || this.buildUserIndexMaps();
    return (this.state.timetableSlots || []).map((slot) => {
      if (slot.isBreak) return slot;
      const teacher = slot.teacherId ? byIdLower.get(slot.teacherId.toLowerCase()) : undefined;
      return {
        ...slot,
        teacherName: teacher?.name || slot.teacherName || 'To Be Assigned',
      };
    });
  }

  public getBankAccounts(onlyActive = false): SchoolBankAccount[] {
    const list = this.state.bankAccounts || [];
    return onlyActive ? list.filter((b) => b.isActive) : list;
  }

  public getSchoolLogo(): string | undefined {
    return this.state.schoolLogo;
  }

  private staffLabel(id:string){
    const r = this.getUserById(id)?.role;
    const label = r==='vice_principal'?'Vice Principal':r==='finance'?'Finance':r==='coordinator'?'Coordinator':'Principal';
    return label+' ('+id+')';
  }

  public roleDisplayLabel(role?: string): string {
    if (role === 'admin') return 'Principal';
    if (role === 'vice_principal') return 'Vice Principal';
    if (role === 'coordinator') return 'Coordinator';
    if (role === 'finance') return 'Finance';
    if (role === 'teacher') return 'Teacher';
    if (role === 'student') return 'Student';
    return 'System';
  }

  public can(user: StoredUserRecord, grant: Grant) {
    if (user.role === 'admin') return true;
    if (!isCoordinationStaffRole(user.role) || user.isActive === false) return false;
    if (user.role === 'vice_principal' && VP_CORE_GRANTS.includes(grant)) return true;
    if (user.role === 'coordinator' && COORDINATOR_CORE_GRANTS.includes(grant)) return true;
    if (user.role === 'finance' && FINANCE_CORE_GRANTS.includes(grant)) return true;
    const grants = user.grants || [];
    if (grants.includes(grant)) return true;
    if ((grant === 'records_students' || grant === 'records_teachers') && grants.includes('records')) {
      return true;
    }
    return false;
  }

  public recipients(grant: Grant, privileged = false) {
    const ids = privileged ? [] : this.state.users.filter(u => isCoordinationStaffRole(u.role) && this.can(u, grant)).map(u => u.id);
    return ids.length ? { targetUserIds: ids } : { targetRole: 'admin' as const };
  }

  private routeNotice(grant: Grant, notice: UserNotification, privileged = false) {
    const ids = this.recipients(grant, privileged).targetUserIds || ['admin'];
    for (const targetUserId of ids) this.state.notifications.unshift({...notice, targetUserId, id: notice.id + '-' + targetUserId});
    this.state.notifications = this.state.notifications.slice(0,500);
  }

  public checkEscalations(now = Date.now()) {
    const pending = [
      ...this.state.users.flatMap(u => u.tickets || []).filter(t => !t.reply),
      ...this.state.passwordResetRequests.filter(r => r.status === 'Pending'),
      ...(this.state.feeChallans || []).filter(c => c.status === 'PendingVerification'),
      ...(this.state.examResultSubmissions || []).filter(s => s.status === 'pending_approval'),
    ];
    let next = Infinity, count = 0;
    for (const item of pending) {
      if (!item.opened || item.escalated) continue;
      const due = item.opened + 86400000;
      if (now < due) { next = Math.min(next, due); continue; }
      item.escalated = true;
      count++;
      const elapsed = formatPendingElapsed(item.opened, now);
      this.state.notifications.unshift({id:'ESC-'+item.id+'-'+item.opened, targetUserId:'admin', type:'system',
        senderRole:'system',
        title:'Coordinator request overdue ('+elapsed+')',
        message:'Pending '+elapsed+' — escalated to Principal. Open Finance & Coordination to review '+item.id+'.',
        createdAt:new Date(now).toISOString(), read:false});
    }
    if (count) this.save();
    return {next,count};
  }

  public recordCoordinatorActivity(actor: StoredUserRecord, title: string, detail: string) {
    if (!isCoordinationStaffRole(actor.role)) return;
    const at = new Date().toISOString();
    actor.lastActiveAt = at;
    actor.actionCount = (actor.actionCount || 0) + 1;
    const entry: AccountActivity = { id: 'ACT-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), at, title, detail };
    actor.recentActions = [entry, ...(actor.recentActions || [])].slice(0, 25);
  }

  public checkAndPrepareClassStartAlerts(now = Date.now()): {
    alerts: Array<{ teacherId: string; title: string; body: string; tag: string; notification: UserNotification }>;
    sentCount: number;
  } {
    // Convert UTC timestamp to PKT (Asia/Karachi, UTC+5)
    const pktMs = now + 5 * 3600 * 1000;
    const pkt = new Date(pktMs);
    const dayOfWeek = pkt.getUTCDay(); // 0 = Sun
    if (dayOfWeek === 0) return { alerts: [], sentCount: 0 };
    const yyyy = pkt.getUTCFullYear();
    const mm = String(pkt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(pkt.getUTCDate()).padStart(2, '0');
    const dateKey = `${yyyy}-${mm}-${dd}`;
    const currentMins = pkt.getUTCHours() * 60 + pkt.getUTCMinutes();

    const slots = this.state.timetableSlots || [];
    const sentMap = (this.state.classStartAlertsSent ||= {});
    // Prune older days to keep state tiny
    for (const k of Object.keys(sentMap)) {
      if (!k.startsWith(dateKey + '::')) delete sentMap[k];
    }

    const activeSubs = this.getActiveSubstitutionsForDate(dateKey);
    const subByPerm = new Map(activeSubs.map(s => [s.permanentTeacherId.toLowerCase(), s]));
    const alerts: Array<{ teacherId: string; title: string; body: string; tag: string; notification: UserNotification }> = [];

    // 1. Scheduled Class / Period Start Alerts (PKT UTC+5)
    for (const slot of slots) {
      if (slot.isBreak || !slot.startTime || !slot.teacherId) continue;
      const m = /^(\d{1,2}):(\d{2})$/.exec(slot.startTime.trim());
      if (!m) continue;
      const startMins = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
      // Fire inside a 5-minute window starting at class start so cron jitter never misses a period
      if (currentMins < startMins || currentMins > startMins + 4) continue;

      const sub = subByPerm.get(slot.teacherId.toLowerCase());
      const effectiveTeacherId = sub?.substituteTeacherId || slot.teacherId;
      const dedupKey = `${dateKey}::${slot.id}::${effectiveTeacherId.toLowerCase()}`;
      if (sentMap[dedupKey]) continue;
      sentMap[dedupKey] = true;

      const title = `Class Starting Now: ${slot.className}`;
      const body = `${slot.subjectName} (${slot.sectionCode}) starts at ${slot.startTime}–${slot.endTime}${slot.room ? ' · ' + slot.room : ''}.`;
      const tag = `class-start-${dateKey}-${slot.id}`;
      const notification: UserNotification = {
        id: `CLS-${dateKey}-${slot.id}-${effectiveTeacherId}`,
        targetUserId: effectiveTeacherId,
        title,
        message: body,
        type: 'attendance',
        senderRole: 'admin',
        senderId: 'SYSTEM',
        createdAt: new Date(now).toISOString(),
        read: false,
      };
      this.state.notifications.unshift(notification);
      alerts.push({ teacherId: effectiveTeacherId, title, body, tag, notification });
    }

    // 2. Scheduled Exam Invigilator Duty Alerts (15 min warning + start time, PKT UTC+5)
    const cycles = this.state.examCycles || [];
    for (const cycle of cycles) {
      if (cycle.status !== 'published') continue;
      for (const slot of cycle.slots || []) {
        if (slot.dateKey !== dateKey || !slot.startTime) continue;
        const m = /^(\d{1,2}):(\d{2})$/.exec(slot.startTime.trim());
        if (!m) continue;
        const startMins = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
        const phase =
          currentMins >= startMins - 15 && currentMins <= startMins - 11
            ? 'pre15'
            : currentMins >= startMins && currentMins <= startMins + 4
            ? 'start'
            : null;
        if (!phase) continue;

        for (const alloc of slot.allocations || []) {
          const teacherId = alloc.invigilatorTeacherId?.trim();
          if (!teacherId) continue;
          const dedupKey = `${dateKey}::duty::${cycle.id}::${slot.id}::${alloc.roomId}::${phase}::${teacherId.toLowerCase()}`;
          if (sentMap[dedupKey]) continue;
          sentMap[dedupKey] = true;

          const title =
            phase === 'pre15'
              ? `Exam Duty in 15 min: Room ${alloc.roomNumber}`
              : `Exam Duty Starting Now: Room ${alloc.roomNumber}`;
          const body = `${cycle.title} · ${slot.subjectName} (${slot.className}) at ${slot.startTime}–${slot.endTime} in ${alloc.roomName || 'Room ' + alloc.roomNumber}.`;
          const tag = `exam-duty-${dateKey}-${slot.id}-${alloc.roomId}-${phase}`;
          const notification: UserNotification = {
            id: `DTY-${dateKey}-${slot.id}-${alloc.roomId}-${phase}-${teacherId}`,
            targetUserId: teacherId,
            title,
            message: body,
            type: 'attendance',
            senderRole: 'admin',
            senderId: 'SYSTEM',
            createdAt: new Date(now).toISOString(),
            read: false,
          };
          this.state.notifications.unshift(notification);
          alerts.push({ teacherId, title, body, tag, notification });
        }
      }
    }

    if (alerts.length > 0) {
      this.state.notifications = this.state.notifications.slice(0, 500);
      this.save();
    }
    return { alerts, sentCount: alerts.length };
  }

  private desk(user: StoredUserRecord): Desk {
    const admin = user.role === 'admin';
    const canMonitorStaff = admin || this.can(user, 'monitor_staff');
    const monitoredRoles = admin ? ['coordinator', 'finance', 'vice_principal'] : ['coordinator', 'finance'];
    const monitoredStaff = canMonitorStaff
      ? this.state.users.filter(u => monitoredRoles.includes(u.role))
      : [];
    const people = this.state.users.filter(u => u.role === 'student' || u.role === 'teacher');
    const self = people.filter(u => u === user);
    const coordIds = new Set(monitoredStaff.map(u => u.id.toLowerCase()));
    const isVpViewer = user.role === 'vice_principal';
    const coordinatorLogs = canMonitorStaff
      ? (this.state.auditEvents || [])
          .filter(a => {
            if (admin && a.hiddenForPrincipal) return false;
            if (isVpViewer && a.hiddenForVp) return false;
            const actLower = (a.actor || '').toLowerCase();
            return Array.from(coordIds).some(cid => actLower.includes(`(${cid})`));
          })
          .slice(0, 60)
          .map(a => ({
            id: a.id,
            actor: a.actor,
            actorRole: a.actorRole,
            dateLabel: a.dateLabel,
            title: a.title,
            changeSummary: a.changeSummary,
            hiddenForPrincipal: a.hiddenForPrincipal,
            hiddenForVp: a.hiddenForVp,
          }))
      : undefined;
    const canMonitorClasses = admin || user.role === 'vice_principal' || this.can(user, 'monitor_classes');
    const todayKey = getTodayDateKey();
    const canSeeAllRecords = this.can(user, 'records');
    const canSeeStudents = canSeeAllRecords || this.can(user, 'records_students');
    const canSeeTeachers = canSeeAllRecords || this.can(user, 'records_teachers');
    const filteredRecords = people
      .filter((u) => {
        if (u === user) return true;
        if (u.role === 'student') return canSeeStudents;
        if (u.role === 'teacher') return canSeeTeachers;
        return false;
      })
      .map((u) => ({ id: u.id, record: u.academic }));

    let monitoringSnapshot: Desk['monitoringSnapshot'] = undefined;
    if (canMonitorClasses) {
      const todayAtt = this.getTeacherAttendanceForDate(todayKey);
      const attById = new Map(todayAtt.map((a) => [a.teacherId.toLowerCase(), a]));
      const allCourses = this.state.courseMaterials || [];
      const allSubjects = this.state.subjectClasses || [];
      const teachers: VpTeacherMonitorRow[] = this.state.users
        .filter((u) => u.role === 'teacher' && u.isActive !== false)
        .map((t) => {
          const rec = attById.get(t.id.toLowerCase());
          const tCourses = allCourses.filter((c) => c.teacherId.toLowerCase() === t.id.toLowerCase());
          const todayCourses = tCourses.filter((c) => (c.createdAt || '').startsWith(todayKey));
          const latest = [...tCourses].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
          const upcomingSubjects = allSubjects
            .filter((sc) => sc.teacherId.toLowerCase() === t.id.toLowerCase())
            .slice(0, 4)
            .map((sc) => `${sc.subjectName} (${sc.className})`);
          return {
            id: t.id,
            name: t.name,
            subject: t.subject,
            status: rec?.status || 'Unmarked',
            checkInTime: rec?.checkInTime,
            note: rec?.note,
            coursesUploadedToday: todayCourses.length,
            totalCoursesUploaded: tCourses.length,
            latestCourseTitle: latest?.title,
            upcomingSubjects,
          };
        });
      const todayClasses = this.getClassesForDate(todayKey);
      const classes: VpClassMonitorRow[] = todayClasses.map((c) => ({
        id: c.id,
        gradeLabel: c.gradeLabel,
        sectionLabel: c.sectionLabel,
        teacherName: c.teacherName || 'Unassigned',
        status: c.status,
        submittedTime: c.submittedTime,
        present: c.students.filter((s) => s.status === 'P').length,
        absent: c.students.filter((s) => s.status === 'A').length,
        leave: c.students.filter((s) => s.status === 'L').length,
        total: c.students.length,
      }));
      monitoringSnapshot = { dateKey: todayKey, teachers, classes };
    }

    const canSeeFinance = admin || user.role === 'finance' || canMonitorStaff || this.can(user, 'fees');
    const expenses = canSeeFinance ? [...(this.state.expenses || [])] : undefined;
    const financeSummary = canSeeFinance ? this.getFinanceSummary(todayKey) : undefined;

    return {
      grants: user.grants,
      cvMandatory: this.state.cvMandatoryForTeachers === true,
      builtInFormFields: this.getBuiltInFormFields(),
      accounts: canMonitorStaff ? monitoredStaff.map(u=>({
        id:u.id,
        name:u.name,
        role:u.role,
        active:u.isActive!==false,
        grants:u.grants || [],
        lastActiveAt: u.lastActiveAt,
        actionCount: u.actionCount || 0,
        recentActions: (u.recentActions || []).slice(0, 10),
      })) : undefined,
      records: filteredRecords,
      tickets: (this.can(user,'requests') ? people : self).flatMap(u=>(u.tickets||[]).map(t=>({...t,userId:u.id}))),
      coordinatorLogs,
      delegatedTasks: [],
      expenses,
      financeSummary,
      monitoringSnapshot,
    };
  }

  public getFinanceSummary(dateKey?: string) {
    const today = this.sanitizeDateKey(dateKey);
    const challans = this.state.feeChallans || [];
    const revenueCollected = challans
      .filter((c) => c.status === 'Paid')
      .reduce((sum, c) => sum + (Number(c.netAmount) || 0), 0);
    const revenuePending = challans
      .filter((c) => c.status !== 'Paid')
      .reduce((sum, c) => sum + (Number(c.netAmount) || 0), 0);
    const list = this.state.expenses || [];
    const expensesTotal = list.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const expensesToday = list
      .filter((e) => e.dateKey === today)
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const expensesSubmittedCount = list.filter((e) => e.submittedToPrincipal).length;
    const expensesDraftCount = list.length - expensesSubmittedCount;
    return {
      revenueCollected,
      revenuePending,
      expensesTotal,
      expensesToday,
      expensesSubmittedCount,
      expensesDraftCount,
      netBalance: revenueCollected - expensesTotal,
    };
  }

  private notifyStudentAbsent(
    studentId: string,
    studentName: string,
    gradeLabel: string,
    dateKey: string,
    actorName: string
  ) {
    const notifId = `NTF-ABSENT-${dateKey}-${studentId.toLowerCase()}`;
    if (this.state.notifications.some((n) => n.id === notifId)) return;
    const nowTime = formatNowTime();
    this.state.notifications.unshift({
      id: notifId,
      targetUserId: studentId,
      type: 'attendance',
      senderRole: 'coordinator',
      senderLabel: 'Coordinator',
      senderId: 'COORDINATOR',
      title: `Absent Marked · ${dateKey}`,
      message: `${studentName}, you were marked Absent in ${gradeLabel} on ${dateKey} (recorded by ${actorName}). Contact the school office if this is an error.`,
      createdAt: `${nowTime} · ${dateKey}`,
      read: false,
    });
    this.state.notifications = this.state.notifications.slice(0, 500);
  }

  public deleteAuditEntry(actor: StoredUserRecord, auditId: string, scope: 'self' | 'all' = 'self') {
    if (actor.role !== 'admin' && actor.role !== 'vice_principal') {
      throw Error('Only Principal or Vice Principal can manage activity visibility.');
    }
    const idx = (this.state.auditEvents || []).findIndex((e) => e.id === auditId);
    if (idx === -1) throw Error('Activity record not found.');
    if (actor.role === 'admin' && scope === 'all') {
      this.state.auditEvents.splice(idx, 1);
      this.save();
      return { deleted: 'all' as const };
    }
    if (actor.role === 'admin') {
      this.state.auditEvents[idx].hiddenForPrincipal = true;
      this.save();
      return { deleted: 'self' as const };
    }
    // Vice Principal soft-deletes ONLY on VP end — Principal always continues to see it!
    this.state.auditEvents[idx].hiddenForVp = true;
    this.save();
    return { deleted: 'vp' as const };
  }

  public coordinate(actor: StoredUserRecord, body: Record<string,unknown>) {
    const value = (key:string, max=150) => typeof body[key]==='string' ? body[key].trim().slice(0,max) : '';
    const id = value('id');
    const target = id
      ? this.state.users.find((u) => u.id.toLowerCase() === id.toLowerCase())
      : ['student', 'teacher'].includes(actor.role)
      ? actor
      : undefined;
    const audit = (title:string, subject:string, changeSummary:string) => {
      this.recordCoordinatorActivity(actor, title, `${subject} · ${changeSummary}`);
      return this.addAudit({
        category:'roster',badgeLabel:this.roleDisplayLabel(actor.role),title,target:subject,actor:actor.name+' ('+actor.id+')',actorRole:actor.role,
        changeSummary,reason:'School coordination'
      });
    };
    let alert: {title:string;body:string;targetUserIds?:string[];targetRole?:'admin'} | undefined;
    switch (body.action) {
      case 'account': {
        if (actor.role!=='admin') throw Error('Principal/Administrator required.');
        const roleParam = value('staffRole', 30) || value('role', 30) || 'coordinator';
        const validRole = ['coordinator', 'finance', 'vice_principal'].includes(roleParam) ? roleParam : 'coordinator';
        const prefix = deriveSchoolPrefix(this.state.schoolName,this.state.schoolCode);
        const uid = id || (validRole === 'finance' ? prefix+'-F-' : validRole === 'vice_principal' ? prefix+'-VP-' : prefix+'-C-')+crypto.randomBytes(3).toString('hex');
        if (!/^[\w.-]{3,48}$/.test(uid) || /^(admin|principal|superadmin|hassan|all)$/i.test(uid)) throw Error('Choose a valid, unique login ID.');
        if (body.edit ? !['coordinator','finance','vice_principal'].includes(target?.role || '') : this.isUserIdTaken(uid)) throw Error('Account missing or ID already used.');
        const password=value('password',256), name=value('name');
        if (!name || ((!target || password) && password.length<8)) throw Error('Name and an initial password of at least 8 characters required.');
        if (!Array.isArray(body.grants) || body.grants.some(g=>typeof g!=='string'||!Object.hasOwn(modules,g))) throw Error('Invalid permissions.');
        const u:StoredUserRecord=target || {id:uid,name,role:validRole as any,className:validRole==='finance'?'Finance Office':validRole==='vice_principal'?'Vice Principal Office':'Coordination Office',sectionCode:'',passwordHash:null};
        if(password) { u.passwordHash=hashPassword(password); u.visiblePassword=null; }
        u.name=name;
        u.role=validRole as any;
        u.grants=[...new Set<Grant>(body.grants)];
        u.isActive=body.active===true;
        if(!target) this.state.users.push(u);
        audit(target?`${validRole.toUpperCase()} account updated`:`${validRole.toUpperCase()} account created`,uid,(u.isActive?'Enabled':'Disabled')+' · '+u.grants.join(', '));
        break;
      }
      case 'cv-toggle': {
        if (actor.role !== 'admin' && actor.role !== 'vice_principal' && !this.can(actor, 'forms')) {
          throw Error('Principal or Vice Principal required.');
        }
        this.state.cvMandatoryForTeachers = body.mandatory === true;
        audit('CV requirement updated', 'Teachers', this.state.cvMandatoryForTeachers ? 'CV upload set to Mandatory' : 'CV upload set to Optional');
        break;
      }
      case 'form-add': {
        if (actor.role !== 'admin' && actor.role !== 'vice_principal' && !this.can(actor, 'forms')) {
          throw Error('Principal or Vice Principal required.');
        }
        const label = value('label', 120);
        const fieldType = value('fieldType', 30) as CustomProfileField['fieldType'];
        const targetRole = (value('targetRole', 20) || 'all') as CustomProfileField['targetRole'];
        if (!label) throw Error('Enter a field question or label.');
        if (!['text', 'number', 'date', 'textarea', 'select', 'checkbox', 'file'].includes(fieldType)) throw Error('Choose a valid field type.');
        const rawOptions = Array.isArray(body.options) ? body.options : String(body.options || '').split(/[\n,]+/);
        const options = rawOptions.map(x => String(x || '').trim()).filter(Boolean).slice(0, 30);
        if (fieldType === 'select' && options.length < 2) throw Error('Add at least 2 dropdown options separated by commas or new lines.');
        const newField = this.addCustomProfileField({
          label,
          fieldType,
          targetRole: ['all', 'student', 'teacher'].includes(targetRole) ? targetRole : 'all',
          isRequired: body.isRequired === true,
          placeholder: value('placeholder', 120) || undefined,
          options: fieldType === 'select' ? options : undefined,
        });
        audit('Custom form field added', newField.label, `${newField.targetRole} · ${newField.fieldType} · ${newField.isRequired ? 'Required' : 'Optional'}`);
        break;
      }
      case 'form-edit': {
        if (actor.role !== 'admin' && actor.role !== 'vice_principal' && !this.can(actor, 'forms')) {
          throw Error('Principal or Vice Principal required.');
        }
        const fid = value('fieldId', 80);
        const label = value('label', 120);
        const fieldType = value('fieldType', 30) as CustomProfileField['fieldType'];
        const targetRole = (value('targetRole', 20) || 'all') as CustomProfileField['targetRole'];
        if (!fid || !label) throw Error('Field ID and question label are required.');
        if (!['text', 'number', 'date', 'textarea', 'select', 'checkbox', 'file'].includes(fieldType)) throw Error('Choose a valid field type.');
        const rawOptions = Array.isArray(body.options) ? body.options : String(body.options || '').split(/[\n,]+/);
        const options = rawOptions.map(x => String(x || '').trim()).filter(Boolean).slice(0, 30);
        if (fieldType === 'select' && options.length < 2) throw Error('Add at least 2 dropdown options separated by commas or new lines.');
        const updated = this.updateCustomProfileField(fid, {
          label,
          fieldType,
          targetRole: ['all', 'student', 'teacher'].includes(targetRole) ? targetRole : 'all',
          isRequired: body.isRequired === true,
          placeholder: value('placeholder', 120) || undefined,
          options: fieldType === 'select' ? options : undefined,
        });
        if (!updated) throw Error('Form field not found.');
        audit('Custom form field edited', updated.label, `${updated.targetRole} · ${updated.fieldType} · ${updated.isRequired ? 'Required' : 'Optional'}`);
        break;
      }
      case 'form-delete': {
        if (actor.role !== 'admin' && actor.role !== 'vice_principal' && !this.can(actor, 'forms')) {
          throw Error('Principal or Vice Principal required.');
        }
        const fid = value('fieldId', 80);
        if (!fid || !this.deleteCustomProfileField(fid)) throw Error('Form field not found.');
        audit('Custom form field deleted', fid, 'Removed from profile form');
        break;
      }
      case 'form-toggle-req': {
        if (actor.role !== 'admin' && actor.role !== 'vice_principal' && !this.can(actor, 'forms')) {
          throw Error('Principal or Vice Principal required.');
        }
        const fid = value('fieldId', 80);
        const fld = this.getCustomProfileFields().find(f => f.id === fid);
        if (!fld) throw Error('Form field not found.');
        fld.isRequired = !fld.isRequired;
        audit('Form field requirement updated', fld.label, fld.isRequired ? 'Now Required' : 'Now Optional');
        break;
      }
      case 'form-move': {
        if (actor.role !== 'admin' && actor.role !== 'vice_principal' && !this.can(actor, 'forms')) {
          throw Error('Principal or Vice Principal required.');
        }
        const fid = value('fieldId', 80);
        const dir = value('dir', 10) === 'up' ? -1 : 1;
        const fields = this.getCustomProfileFields();
        const idx = fields.findIndex(f => f.id === fid);
        const swap = idx + dir;
        if (idx >= 0 && swap >= 0 && swap < fields.length) {
          const tmp = fields[idx];
          fields[idx] = fields[swap];
          fields[swap] = tmp;
        }
        break;
      }
      case 'builtin-edit': {
        if (actor.role !== 'admin' && actor.role !== 'vice_principal' && !this.can(actor, 'forms')) {
          throw Error('Principal or Vice Principal required.');
        }
        const fid = value('fieldId', 40) as BuiltInFieldKey;
        const label = value('label', 120);
        const targetRole = (value('targetRole', 20) || 'all') as BuiltInProfileFieldConfig['targetRole'];
        const list = this.getBuiltInFormFields();
        const fld = list.find((f) => f.id === fid);
        if (!fld) throw Error('Built-in field not found.');
        if (!label) throw Error('Field label is required.');
        fld.label = label;
        fld.targetRole = ['all', 'student', 'teacher'].includes(targetRole) ? targetRole : 'all';
        fld.isRequired = body.isRequired === true;
        audit('Built-in form field edited', fld.label, `${fld.targetRole} · ${fld.isRequired ? 'Required' : 'Optional'}`);
        break;
      }
      case 'builtin-delete': {
        if (actor.role !== 'admin' && actor.role !== 'vice_principal' && !this.can(actor, 'forms')) {
          throw Error('Principal or Vice Principal required.');
        }
        const fid = value('fieldId', 40) as BuiltInFieldKey;
        const list = this.getBuiltInFormFields();
        const fld = list.find((f) => f.id === fid);
        if (!fld) throw Error('Built-in field not found.');
        if (fld.lockedDelete) {
          throw Error('User ID / Login ID is required for portal login and cannot be deleted.');
        }
        fld.enabled = false;
        audit('Built-in form field deleted', fld.label, 'Removed from profile form');
        break;
      }
      case 'builtin-toggle-req': {
        if (actor.role !== 'admin' && actor.role !== 'vice_principal' && !this.can(actor, 'forms')) {
          throw Error('Principal or Vice Principal required.');
        }
        const fid = value('fieldId', 40) as BuiltInFieldKey;
        const list = this.getBuiltInFormFields();
        const fld = list.find((f) => f.id === fid);
        if (!fld) throw Error('Built-in field not found.');
        fld.isRequired = !fld.isRequired;
        audit('Built-in form requirement updated', fld.label, fld.isRequired ? 'Now Required' : 'Now Optional');
        break;
      }
      case 'builtin-move': {
        if (actor.role !== 'admin' && actor.role !== 'vice_principal' && !this.can(actor, 'forms')) {
          throw Error('Principal or Vice Principal required.');
        }
        const fid = value('fieldId', 40) as BuiltInFieldKey;
        const dir = value('dir', 10) === 'up' ? -1 : 1;
        const list = this.getBuiltInFormFields();
        const idx = list.findIndex((f) => f.id === fid);
        const swap = idx + dir;
        if (idx >= 0 && swap >= 0 && swap < list.length) {
          const tmp = list[idx];
          list[idx] = list[swap];
          list[swap] = tmp;
        }
        break;
      }
      case 'builtin-restore': {
        if (actor.role !== 'admin' && actor.role !== 'vice_principal' && !this.can(actor, 'forms')) {
          throw Error('Principal or Vice Principal required.');
        }
        for (const def of DEFAULT_BUILT_IN_PROFILE_FIELDS) {
          const existing = this.getBuiltInFormFields().find((f) => f.id === def.id);
          if (existing) {
            existing.enabled = true;
          } else {
            this.getBuiltInFormFields().push({ ...def });
          }
        }
        audit('Default form fields restored', 'Built-in fields', 'All default profile fields restored');
        break;
      }
      case 'vp-remind': {
        if (actor.role !== 'admin' && actor.role !== 'vice_principal' && !this.can(actor, 'monitor_classes')) {
          throw Error('Only Principal or Vice Principal can send teacher reminders.');
        }
        const teacherId = value('teacherId', 60);
        const preset = value('preset', 30) || 'class';
        const note = value('note', 500);
        const teacher = this.state.users.find(
          (u) => u.role === 'teacher' && u.isActive !== false && u.id.toLowerCase() === teacherId.toLowerCase()
        );
        if (!teacher) throw Error('Teacher not found.');
        const nowTime = formatNowTime();
        const today = getTodayDateKey();
        const defaultTitle =
          preset === 'office'
            ? `Come to Principal's Office · ${teacher.name}`
            : preset === 'late'
            ? `Attendance / Late Reminder · ${teacher.name}`
            : preset === 'duty'
            ? `Exam Duty Reminder · ${teacher.name}`
            : `Class Reminder · ${teacher.name}`;
        const defaultMsg =
          preset === 'office'
            ? `Please come to the Principal's Office right away (${actor.name}).`
            : preset === 'late'
            ? `Please mark your attendance and report to class immediately (${actor.name}).`
            : preset === 'duty'
            ? `Please report to your assigned exam duty room right away (${actor.name}).`
            : `You are not marked in class yet. Please report to your class immediately (${actor.name}).`;
        const msg = note || defaultMsg;
        const senderRole =
          actor.role === 'admin'
            ? 'admin'
            : actor.role === 'vice_principal'
            ? 'vice_principal'
            : 'coordinator';
        this.state.notifications.unshift({
          id: `NTF-${Date.now()}-VPR-${teacher.id}`,
          targetUserId: teacher.id,
          type: 'attendance',
          senderRole,
          senderLabel: this.roleDisplayLabel(actor.role),
          senderId: actor.id,
          title: defaultTitle,
          message: msg,
          createdAt: `${nowTime} · ${today}`,
          read: false,
        });
        this.state.notifications = this.state.notifications.slice(0, 500);
        alert = { title: defaultTitle, body: msg, targetUserIds: [teacher.id] };
        audit('Teacher reminder sent', teacher.id, `${defaultTitle} · ${msg.slice(0, 80)}`);
        break;
      }
      case 'expense-add': {
        if (actor.role !== 'admin' && actor.role !== 'finance' && !this.can(actor, 'fees')) {
          throw Error('Finance or Principal access required.');
        }
        const catRaw = value('category', 40) as SchoolExpenseCategory;
        const category: SchoolExpenseCategory = SCHOOL_EXPENSE_CATEGORIES.includes(catRaw) ? catRaw : 'Other';
        const rawTitle = value('title', 160);
        const title = rawTitle || (category !== 'Other' ? category : '');
        const amount = Number(body.amount);
        if (!title || !Number.isFinite(amount) || amount <= 0) {
          throw Error(category === 'Other' ? 'Enter what was paid and a positive amount.' : 'Enter a valid positive amount.');
        }
        const pmRaw = value('paymentMode', 20);
        const paymentMode: SchoolExpenseRecord['paymentMode'] =
          pmRaw === 'Bank' || pmRaw === 'Online' || pmRaw === 'Cheque' ? pmRaw : 'Cash';
        const dateKey = this.sanitizeDateKey(value('dateKey', 20) || undefined);
        const notes = value('notes', 400) || undefined;
        const rec: SchoolExpenseRecord = {
          id: 'EXP-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex').toUpperCase(),
          dateKey,
          category,
          title,
          amount: Math.round(amount),
          paymentMode,
          notes,
          createdBy: actor.name,
          createdById: actor.id,
          createdAt: new Date().toISOString(),
          submittedToPrincipal: actor.role === 'admin',
          submittedAt: actor.role === 'admin' ? new Date().toISOString() : undefined,
        };
        (this.state.expenses ||= []).unshift(rec);
        audit('Expense logged', `${category} · ${title}`, `Rs. ${rec.amount.toLocaleString()} (${paymentMode} · ${dateKey})`);
        break;
      }
      case 'expense-update': {
        if (actor.role !== 'admin' && actor.role !== 'finance' && !this.can(actor, 'fees')) {
          throw Error('Finance or Principal access required.');
        }
        const expId = value('expenseId', 80);
        const list = this.state.expenses || [];
        const targetExp = list.find((x) => x.id === expId);
        if (!targetExp) throw Error('Expense record not found.');
        if (actor.role !== 'admin' && targetExp.submittedToPrincipal) {
          throw Error('Submitted expenses can only be edited by Principal.');
        }
        const catRaw = value('category', 40) as SchoolExpenseCategory;
        const category: SchoolExpenseCategory = SCHOOL_EXPENSE_CATEGORIES.includes(catRaw) ? catRaw : targetExp.category;
        const rawTitle = value('title', 160);
        const title = rawTitle || (category !== 'Other' ? category : '');
        const amount = Number(body.amount);
        if (!title || !Number.isFinite(amount) || amount <= 0) {
          throw Error(category === 'Other' ? 'Enter what was paid and a positive amount.' : 'Enter a valid positive amount.');
        }
        const pmRaw = value('paymentMode', 20);
        const paymentMode: SchoolExpenseRecord['paymentMode'] =
          pmRaw === 'Bank' || pmRaw === 'Online' || pmRaw === 'Cheque' ? pmRaw : 'Cash';
        const dateKey = this.sanitizeDateKey(value('dateKey', 20) || targetExp.dateKey);
        const notes = value('notes', 400) || undefined;
        targetExp.category = category;
        targetExp.title = title;
        targetExp.amount = Math.round(amount);
        targetExp.paymentMode = paymentMode;
        targetExp.dateKey = dateKey;
        targetExp.notes = notes;
        audit('Expense updated', `${category} · ${title}`, `Rs. ${targetExp.amount.toLocaleString()} (${paymentMode} · ${dateKey})`);
        break;
      }
      case 'expense-delete': {
        if (actor.role !== 'admin' && actor.role !== 'finance' && !this.can(actor, 'fees')) {
          throw Error('Finance or Principal access required.');
        }
        const expId = value('expenseId', 80);
        const list = this.state.expenses || [];
        const idx = list.findIndex((x) => x.id === expId);
        if (idx === -1) throw Error('Expense record not found.');
        if (actor.role !== 'admin' && list[idx].submittedToPrincipal) {
          throw Error('Submitted expenses can only be removed by Principal.');
        }
        const [removed] = list.splice(idx, 1);
        audit('Expense removed', removed.title, `Rs. ${removed.amount.toLocaleString()} removed`);
        break;
      }
      case 'expense-submit': {
        if (actor.role !== 'admin' && actor.role !== 'finance' && !this.can(actor, 'fees')) {
          throw Error('Finance or Principal access required.');
        }
        const drafts = (this.state.expenses || []).filter((x) => !x.submittedToPrincipal);
        if (!drafts.length) throw Error('No draft expenses waiting to be submitted.');
        const nowIso = new Date().toISOString();
        const totalAmt = drafts.reduce((s, x) => s + (Number(x.amount) || 0), 0);
        for (const d of drafts) {
          d.submittedToPrincipal = true;
          d.submittedAt = nowIso;
        }
        const breakdown = drafts
          .slice(0, 5)
          .map((d) => `${d.title} (Rs. ${d.amount.toLocaleString()})`)
          .join(', ');
        const msg = `${actor.name} submitted ${drafts.length} expense item(s) totaling Rs. ${totalAmt.toLocaleString()}${drafts.length ? `: ${breakdown}${drafts.length > 5 ? '…' : ''}` : ''}.`;
        this.state.notifications.unshift({
          id: `NTF-EXP-${Date.now()}`,
          targetUserId: 'admin',
          type: 'fee',
          senderRole: actor.role === 'admin' ? 'admin' : 'finance',
          senderLabel: this.roleDisplayLabel(actor.role),
          senderId: actor.id,
          title: `Daily Expenses Submitted · Rs. ${totalAmt.toLocaleString()}`,
          message: msg,
          createdAt: nowIso,
          read: false,
        });
        this.state.notifications = this.state.notifications.slice(0, 500);
        alert = {
          title: `Daily Expenses Submitted · Rs. ${totalAmt.toLocaleString()}`,
          body: msg,
          targetRole: 'admin',
        };
        audit('Expenses submitted to Principal', `${drafts.length} bills/items`, `Total Rs. ${totalAmt.toLocaleString()}`);
        break;
      }
      case 'audit-delete': {
        const auditId = value('auditId', 80);
        const scope = value('scope', 10) === 'all' ? 'all' : 'self';
        this.deleteAuditEntry(actor, auditId, scope);
        break;
      }
      case 'record':
      case 'download': {
        const canAccessTarget =
          !!target &&
          ['student', 'teacher'].includes(target.role) &&
          (target === actor ||
            target.id.toLowerCase() === actor.id.toLowerCase() ||
            this.can(actor, 'records') ||
            (target.role === 'student' && this.can(actor, 'records_students')) ||
            (target.role === 'teacher' && this.can(actor, 'records_teachers')));
        if (!canAccessTarget) throw Error('Record unavailable.');
        if(body.action==='download') return {cv:target.cv?.startsWith('gz:')?gunzipSync(Buffer.from(target.cv.slice(3),'base64'),{maxOutputLength:8388608}).toString('base64'):target.cv};
        const isAutoSave = body.autosave === true;
        const activeBuiltIns = this.getBuiltInFormFields().filter(
          (f) => f.enabled && (f.targetRole === 'all' || f.targetRole === target.role)
        );
        const isReqBuiltIn = (k: BuiltInFieldKey) => {
          const cfg = activeBuiltIns.find((f) => f.id === k);
          return Boolean(cfg && cfg.isRequired);
        };
        const rawName = value('name');
        const dob = value('dob');
        const qualification = value('qualification', 1200);
        const phone = value('phone', 60);
        const cnic = value('cnic', 60);
        const emergencyContact = value('emergencyContact', 60);
        const bloodGroup = value('bloodGroup', 20);
        const city = value('city');
        const address = value('address', 500);
        const history = value('history', 2000);

        if (dob && (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || dob > getTodayDateKey() || !Number.isFinite(Date.parse(dob)))) {
          throw Error('Please enter a valid Date of Birth.');
        }

        const valueByKey: Record<string, string> = {
          name: rawName,
          dob,
          qualification,
          phone,
          cnic,
          emergencyContact,
          bloodGroup,
          city,
          address,
          history,
        };
        if (!isAutoSave) {
          for (const cfg of activeBuiltIns) {
            if (cfg.id === 'user_id') continue;
            if (cfg.isRequired && !valueByKey[cfg.id]) {
              throw Error(`Please complete required field: ${cfg.label}`);
            }
          }
        }

        const cv=value('cv',2796205), filename=value('filename');
        if(cv) {
          const payload=Buffer.from(cv,'base64');
          if(target.role!=='teacher'||payload.length>2097152||payload.toString('base64')!==cv)throw Error('Invalid CV or compressed file above 2 MB.');
          const bytes=body.packed===true?gunzipSync(payload,{maxOutputLength:8388608}):payload;
          if(!bytes.length ||
            !((/\.pdf$/i.test(filename)&&bytes.subarray(0,5).toString()==='%PDF-')||
            (/\.docx$/i.test(filename)&&bytes.readUInt16LE(0)===0x4b50)||(/\.txt$/i.test(filename)&&!bytes.includes(0)))) throw Error('Use a valid PDF, DOCX or TXT up to 2 MB after compression.');
          target.cv=body.packed===true?'gz:'+cv:cv;
        }
        if(!isAutoSave && target.role==='teacher' && this.state.cvMandatoryForTeachers === true && !target.cv) throw Error('Teacher CV is required by Admin policy.');
        // Collect & validate custom form answers configured by Admin
        const customMap: Record<string, string> = { ...(target.academic?.custom || {}) };
        const rawCustom = body.custom && typeof body.custom === 'object' ? (body.custom as Record<string, unknown>) : {};
        const applicableFields = this.getCustomProfileFields().filter(f => f.targetRole === 'all' || f.targetRole === target.role);
        for (const f of applicableFields) {
          if (f.id in rawCustom) {
            const val = typeof rawCustom[f.id] === 'boolean' ? (rawCustom[f.id] ? 'Yes' : '') : String(rawCustom[f.id] ?? '').trim().slice(0, 1500);
            customMap[f.id] = val;
          }
          if (!isAutoSave && f.isRequired && f.fieldType !== 'file' && !customMap[f.id]) {
            throw Error(`Please complete required field: ${f.label}`);
          }
        }
        const prevTargetName = target.name;
        if (rawName && rawName.length >= 2) {
          target.name = rawName;
          if (target.nickname && target.nickname.trim().toLowerCase() === prevTargetName.trim().toLowerCase()) {
            target.nickname = undefined;
          }
        }
        target.academic = {
          dob: isReqBuiltIn('dob') || dob ? dob : (target.academic?.dob || ''),
          qualification: qualification || (!isAutoSave ? '' : target.academic?.qualification || ''),
          city,
          address,
          history,
          phone,
          cnic,
          emergencyContact,
          bloodGroup,
          cvName: cv ? filename : target.academic?.cvName,
          custom: customMap,
          updatedAt: new Date().toISOString(),
        };
        this.syncUserIdentityEverywhere(target);
        if (!isAutoSave) {
          audit('Academic profile saved', id, cv ? 'CV and profile updated' : 'Record updated');
        }
        break;
      }
      case 'ask': {
        const question=value('question',1500);
        if(!['teacher','student'].includes(actor.role)||!question) throw Error('Enter your question.');
        const ticket={id:'Q-'+crypto.randomUUID(),question,opened:Date.now()};
        (actor.tickets ||= []).unshift(ticket);
        const preview = question.length > 140 ? question.slice(0, 140) + '…' : question;
        alert={title:`New ${actor.role === 'student' ? 'student' : 'teacher'} query`,body:`${actor.name} (${actor.id}): ${preview}`,...this.recipients('requests')};
        this.routeNotice('requests',{id:ticket.id,targetUserId:'admin',type:'system',senderRole:actor.role==='student'?'student':actor.role==='teacher'?'teacher':'system',senderId:actor.id,title:alert.title,message:alert.body,createdAt:new Date().toISOString(),read:false});
        break;
      }
      case 'reply': {
        const ticket=target?.tickets?.find(t=>t.id===value('ticket'));
        if(!this.can(actor,'requests')||!ticket||ticket.reply||!value('reply')) throw Error('Open request and reply required.');
        ticket.reply=value('reply',1500); ticket.by=actor.name;
        audit('Query resolved',id,ticket.id);
        alert={title:'School query answered',body:'View the reply in My Profile.',targetUserIds:[id]};
        this.state.notifications.unshift({id:ticket.id+'-reply',targetUserId:id,type:'system',senderRole:isCoordinationStaffRole(actor.role)?'coordinator':'admin',senderId:actor.id,title:alert.title,message:alert.body,createdAt:new Date().toISOString(),read:false});
        break;
      }
      case 'paid': {
        if(actor.role!=='admin'||!Array.isArray(body.items)||!body.items.length) throw Error('Admin and unpaid invoices required.');
        const invoices=new Map(this.syncOverdueStatusesOnChallans(this.state.feeChallans||[]).map(c=>[c.id,c]));
        const selected=body.items.map(item=>{
          const c=invoices.get(item?.id);
          if(!c||c.status==='Paid'||c.status!==item.status||c.netAmount!==item.netAmount||c.paymentReference!==item.paymentReference) throw Error('Invoices changed. Refresh before confirming.');
          invoices.delete(c.id);
          return c;
        });
        for(const c of selected) this.updateFeeChallan(c.id,{status:'Paid'},actor.id,true);
        audit('Bulk payment',selected.length+' invoices','Rs. '+selected.reduce((n,c)=>n+c.netAmount,0));
        break;
      }
      case 'task-create': {
        if (actor.role !== 'admin') throw Error('Principal required to assign Vice Principal tasks.');
        const title = value('title', 160);
        const detail = value('detail', 1000);
        const assignedTo = value('assignedTo', 60);
        const moduleKey = (value('moduleKey', 40) || 'coordination') as DelegatedTask['moduleKey'];
        const scope = value('scope', 20) === 'whole' ? 'whole' : 'single';
        const priorityRaw = value('priority', 20);
        const priority: DelegatedTask['priority'] =
          priorityRaw === 'urgent' ? 'urgent' : priorityRaw === 'high' ? 'high' : 'normal';
        const dueDate = value('dueDate', 30) || undefined;
        if (!title) throw Error('Enter a task title.');
        const vp = this.state.users.find(
          (u) => u.id.toLowerCase() === assignedTo.toLowerCase() && u.role === 'vice_principal'
        );
        if (!vp) throw Error('Select an active Vice Principal account.');
        const validModules = ['attendance', 'exams', 'incharges', 'courses', 'fees', 'coordination', 'leaves'];
        if (!validModules.includes(moduleKey)) throw Error('Invalid school module.');
        const task: DelegatedTask = {
          id: 'TASK-' + crypto.randomBytes(4).toString('hex').toUpperCase(),
          title,
          detail: detail || `Assigned ${scope === 'whole' ? 'whole-module' : 'module-wise'} task under ${moduleKey}.`,
          moduleKey,
          scope,
          assignedTo: vp.id,
          assignedToName: vp.name,
          assignedBy: actor.name,
          status: 'pending',
          priority,
          dueDate,
          createdAt: new Date().toISOString(),
        };
        (this.state.delegatedTasks ||= []).unshift(task);
        audit('Task delegated to VP', vp.id, `${task.title} (${moduleKey} · ${scope})`);
        alert = {
          title: `New Task Assigned: ${task.title}`,
          body: `${actor.name} assigned a ${priority} priority task (${moduleKey}).`,
          targetUserIds: [vp.id],
        };
        this.state.notifications.unshift({
          id: task.id + '-notif',
          targetUserId: vp.id,
          type: 'system',
          senderRole: 'admin',
          senderId: actor.id,
          title: alert.title,
          message: alert.body,
          createdAt: new Date().toISOString(),
          read: false,
        });
        break;
      }
      case 'task-status': {
        const taskId = value('taskId', 80);
        const nextStatusRaw = value('status', 20);
        const nextStatus: DelegatedTask['status'] =
          nextStatusRaw === 'completed'
            ? 'completed'
            : nextStatusRaw === 'in_progress'
            ? 'in_progress'
            : 'pending';
        const task = (this.state.delegatedTasks || []).find((t) => t.id === taskId);
        if (!task) throw Error('Task not found.');
        if (actor.role !== 'admin' && task.assignedTo.toLowerCase() !== actor.id.toLowerCase()) {
          throw Error('You can only update your own assigned tasks.');
        }
        task.status = nextStatus;
        task.completedAt = nextStatus === 'completed' ? new Date().toISOString() : undefined;
        audit('Delegated task updated', task.id, `${task.title} → ${nextStatus.replace('_', ' ')}`);
        if (actor.role !== 'admin') {
          alert = {
            title: `Task ${nextStatus === 'completed' ? 'Completed' : 'In Progress'}: ${task.title}`,
            body: `${actor.name} updated task status to ${nextStatus.replace('_', ' ')}.`,
            targetRole: 'admin',
          };
          this.state.notifications.unshift({
            id: `${task.id}-${Date.now()}`,
            targetUserId: 'admin',
            type: 'system',
            senderRole: 'coordinator',
            senderId: actor.id,
            title: alert.title,
            message: alert.body,
            createdAt: new Date().toISOString(),
            read: false,
          });
        }
        break;
      }
      case 'task-delete': {
        if (actor.role !== 'admin') throw Error('Principal required to delete tasks.');
        const taskId = value('taskId', 80);
        const before = (this.state.delegatedTasks || []).length;
        this.state.delegatedTasks = (this.state.delegatedTasks || []).filter((t) => t.id !== taskId);
        if (this.state.delegatedTasks.length === before) throw Error('Task not found.');
        audit('Delegated task deleted', taskId, 'Removed by Principal');
        break;
      }
      default: throw Error('Unknown action.');
    }
    this.save();
    return {ok:true,alert};
  }

  public getWorkspaceForUser(
    user: StoredUserRecord,
    dateKeyInput?: string,
    yearInput?: number,
    options?: { includeYearAnalytics?: boolean }
  ) {
    const selectedDate = this.sanitizeDateKey(dateKeyInput);
    const dayClasses = this.getClassesForDate(selectedDate);
    const availableDates = this.getAvailableDates();
    const dailyTrend = this.getDailyTrend();
    const enrichedLeaves = this.state.leaveRequests.map((lr) => {
      const q = this.getStudentLeaveQuota(lr.studentId, yearInput);
      return {
        ...lr,
        annualUsedAfter: q.usedDays,
        annualLimit: q.limit,
      };
    });

    const baseNotifications = this.state.notifications.filter((n) => {
      if (n.targetUserId === 'ALL') return true;
      if (user.role === 'admin' && (n.targetUserId === 'admin' || n.targetUserId === 'principal')) {
        return true;
      }
      return n.targetUserId.toLowerCase() === user.id.toLowerCase();
    });

    const indexMaps = this.buildUserIndexMaps();
    const allTimetable = this.enrichTimetableSlots(indexMaps);
    const allSections = this.enrichSectionsWithCounts(indexMaps);
    const allChallans = this.syncOverdueStatusesOnChallans(this.state.feeChallans || []);

    this.maybeRunAutoFeeGeneration();
    this.maybeRunAutoSalaryPayment();
    const visibleAnnouncements = this.getAnnouncementsForUser(user);

    const allCourses = (this.state.courseMaterials || []).map((m) =>
      this.toPublicCourseMaterial(m)
    );
    const activeSubsForDate = this.getActiveSubstitutionsForDate(selectedDate);
    const subByPermLower = new Map(
      activeSubsForDate.map((s) => [s.permanentTeacherId.toLowerCase(), s])
    );
    const teacherAttendanceToday = this.getTeacherAttendanceForDate(selectedDate);
    const allSubstitutions = (this.state.teacherSubstitutions || []).slice(0, 100);

    const annotateSlotWithSub = (slot: TimetableSlot): TimetableSlot => {
      if (slot.isBreak || !slot.teacherId) return slot;
      const sub = subByPermLower.get(slot.teacherId.toLowerCase());
      if (!sub) return slot;
      return {
        ...slot,
        isSubstitution: true,
        substituteForTeacherId: sub.permanentTeacherId,
        substituteForTeacherName: sub.permanentTeacherName,
        substituteTeacherId: sub.substituteTeacherId,
        substituteTeacherName: sub.substituteTeacherName,
        substitutionEndDate: sub.endDate,
      };
    };

    const annotateSubjectWithSub = (sc: SubjectClass): SubjectClass => {
      const sub = subByPermLower.get(sc.teacherId.toLowerCase());
      if (!sub) return sc;
      return {
        ...sc,
        isSubstitution: true,
        substituteForTeacherId: sub.permanentTeacherId,
        substituteForTeacherName: sub.permanentTeacherName,
        substituteTeacherId: sub.substituteTeacherId,
        substituteTeacherName: sub.substituteTeacherName,
        substitutionEndDate: sub.endDate,
        substitutionDays: sub.durationDays,
      };
    };

    const annotateClassWithSub = (cls: ClassSection, isSubstituteViewer = false): ClassSection => {
      const sub = cls.teacherId ? subByPermLower.get(cls.teacherId.toLowerCase()) : undefined;
      if (!sub) return cls;
      return {
        ...cls,
        isSubstitutionClass: isSubstituteViewer,
        substituteForTeacherId: sub.permanentTeacherId,
        substituteForTeacherName: sub.permanentTeacherName,
        substitutedToTeacherId: sub.substituteTeacherId,
        substitutedToTeacherName: sub.substituteTeacherName,
        substitutionEndDate: sub.endDate,
        substitutionDays: sub.durationDays,
        substitutionId: sub.id,
      };
    };

    if (isCoordinationStaffRole(user.role)) {
      const allowed = (key:Grant) => this.can(user,key);
      const fees = allowed('fees'), timetable = allowed('timetable'), attendance = allowed('attendance');
      return {
        desk: this.desk(user), selectedDate, availableDates, notifications:baseNotifications,
        workingSchedule: this.getWorkingSchedule(),
        directory:this.state.users.filter(u=> (u.role==='teacher'||u.role==='student') &&
          (allowed('records')||
            (allowed('records_students')&&u.role==='student')||
            (allowed('records_teachers')&&u.role==='teacher')||
            attendance||
            (timetable&&u.role==='teacher')||
            (fees&&u.role==='student')))
          .map(u=>({id:u.id,name:u.name,role:u.role,className:u.className,sectionCode:u.sectionCode,
            isActive:u.isActive!==false,subject:u.subject,feePortalLocked:fees&&u.feePortalLocked,
            guardianName:fees||allowed('records')||allowed('records_students')?u.guardianName:undefined,
            guardianContact:fees||allowed('records')||allowed('records_students')?u.guardianContact:undefined})),
        classes: attendance ? dayClasses : [],
        teacherAttendance: attendance ? teacherAttendanceToday : [],
        enabledSections: timetable||fees ? allSections : [],
        timetableSlots: timetable ? allTimetable.map(annotateSlotWithSub) : [],
        subjectClasses: timetable ? this.computeEnrichedSubjectClasses(undefined,indexMaps).map(annotateSubjectWithSub) : [],
        bankAccounts: fees ? this.getBankAccounts(false) : [],
        feeChallans: fees ? allChallans : [],
        autoFeeConfig: fees ? this.getAutoFeeConfig() : undefined,
        autoSalaryConfig: fees ? this.getAutoSalaryConfig() : undefined,
        teacherSalaries: fees ? this.getTeacherSalaries() : [],
        defaultTeacherSalary: fees ? this.getDefaultTeacherSalary() : undefined,
        teacherAttendanceWindow: attendance ? this.getTeacherAttendanceWindow() : undefined,
        announcements: allowed('announcements') ? this.getAnnouncementsForRole('admin') : [],
        tourRegistrations: allowed('announcements') ? this.getTourRegistrations() : [],
        formSubmissions: allowed('announcements') ? this.getFormSubmissions() : [],
        passwordResetRequests: allowed('requests') ? this.state.passwordResetRequests.filter(r=>r.status==='Pending'&&
          ['student','teacher'].includes(r.userRole)).map(r=>({...r,issuedPassword:undefined})) : [],
        examResultSubmissions: allowed('results') ? this.getExamResultSubmissions() : [],
        examRooms: user.role === 'coordinator' || user.role === 'vice_principal' || allowed('timetable') ? this.getExamRooms() : [],
        examCycles: user.role === 'coordinator' || user.role === 'vice_principal' || allowed('timetable') ? this.getExamCycles() : [],
        auditEvents: user.role === 'vice_principal' ? (this.state.auditEvents || []).filter(a => !a.hiddenForVp) : [],
        customProfileFields: this.getCustomProfileFields(),
      };
    }

    if (user.role === 'admin') {
      return {
        desk: this.desk(user),
        selectedDate,
        availableDates,
        dailyTrend,
        workingSchedule: this.getWorkingSchedule(),
        annualLeaveLimit: this.state.annualLeaveLimit || DEFAULT_ANNUAL_LEAVE_LIMIT,
        teacherAnnualLeaveLimit:
          this.state.teacherAnnualLeaveLimit || DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT,
        yearAnalytics: options?.includeYearAnalytics === false ? null : this.getYearAnalytics(yearInput),
        classes: dayClasses.map((c) => annotateClassWithSub(c, false)),
        classIncharges: this.computeClassIncharges(indexMaps),
        enabledSections: allSections,
        timetableSlots: allTimetable.map(annotateSlotWithSub),
        teacherAttendance: teacherAttendanceToday,
        teacherSubstitutions: allSubstitutions,
        freePoolTeacherIds: this.state.freePoolTeacherIds || [],
        examSchedules: [...(this.state.examSchedules || [])].sort((a, b) =>
          `${a.examDate} ${a.startTime}`.localeCompare(`${b.examDate} ${b.startTime}`)
        ),
        examRooms: this.getExamRooms(),
        examCycles: this.getExamCycles(),
        examPapers: this.getExamPapers(),
        examResultSubmissions: this.getExamResultSubmissions(),
        testSeriesSchedules: this.getTestSeriesSchedules(),
        bankAccounts: this.getBankAccounts(false),
        feeChallans: allChallans,
        autoFeeConfig: this.getAutoFeeConfig(),
        autoSalaryConfig: this.getAutoSalaryConfig(),
        teacherSalaries: this.getTeacherSalaries(),
        defaultTeacherSalary: this.getDefaultTeacherSalary(),
        teacherAttendanceWindow: this.getTeacherAttendanceWindow(),
        schoolLogo: this.state.schoolLogo,
        platformLaunchDate: PLATFORM_LAUNCH_DATE,
        subjectClasses: this.computeEnrichedSubjectClasses(undefined, indexMaps).map(annotateSubjectWithSub),
        courseMaterials: allCourses,
        courseTeacherStats: this.computeTeacherCourseStats(selectedDate),
        teacherAllocations: this.state.teacherAllocations,
        leaveRequests: enrichedLeaves,
        passwordResetRequests: this.state.passwordResetRequests,
        auditEvents: (this.state.auditEvents || []).filter(a => !a.hiddenForPrincipal),
        watchlist: this.state.watchlist,
        broadcastSentAt: this.state.broadcastSentAt,
        notifications: baseNotifications,
        announcements: visibleAnnouncements,
        tourRegistrations: this.getTourRegistrations(),
        formSubmissions: this.getFormSubmissions(),
        directory: this.state.users
          .filter((u) => u.role === 'student' || u.role === 'teacher')
          .map((u) => this.toPublicUser(u, true)),
        customProfileFields: this.getCustomProfileFields(),
        hxaiTeacherUsageLogs: this.getHxAITeacherUsageLogs(),
      };
    }

    if (user.role === 'teacher') {
      const uidLower = user.id.toLowerCase();
      const coveringSubs = activeSubsForDate.filter(
        (s) => s.substituteTeacherId.toLowerCase() === uidLower
      );
      const coveringPermIds = new Set(
        coveringSubs.map((s) => s.permanentTeacherId.toLowerCase())
      );

      // Teacher retains access to their own attendance class AND gains substituted classes
      const ownClasses = dayClasses
        .filter((c) => c.teacherId.toLowerCase() === uidLower)
        .slice(0, 1)
        .map((c) => annotateClassWithSub(c, false));
      const subClasses = dayClasses
        .filter(
          (c) =>
            c.teacherId &&
            coveringPermIds.has(c.teacherId.toLowerCase()) &&
            !ownClasses.some((o) => o.id === c.id)
        )
        .map((c) => annotateClassWithSub(c, true));
      const visibleClasses = [...ownClasses, ...subClasses];

      const myGrades = new Set(visibleClasses.map((c) => c.gradeLabel));
      for(const sc of this.state.subjectClasses)if(sc.teacherId.toLowerCase()===uidLower||coveringPermIds.has(sc.teacherId.toLowerCase()))myGrades.add(sc.className);
      const teacherLeaves = enrichedLeaves.filter((l) => {
        if (l.applicantRole === 'teacher') {
          return l.studentId.toLowerCase() === uidLower;
        }
        return myGrades.has(l.gradeSection);
      });

      const mySubjectClasses = this.computeEnrichedSubjectClasses(
        (sc) => {
          const tidLower = sc.teacherId.toLowerCase();
          return tidLower === uidLower || coveringPermIds.has(tidLower);
        },
        indexMaps
      ).map(annotateSubjectWithSub);

      const mySubjectIds = new Set(mySubjectClasses.map((s) => s.id));
      const myCourseMaterials = allCourses.filter(
        (m) =>
          m.teacherId.toLowerCase() === uidLower ||
          (m.substituteForTeacherId && m.substituteForTeacherId.toLowerCase() === uidLower) ||
          mySubjectIds.has(m.subjectClassId)
      );
      const myTimetable = allTimetable
        .filter(slot=>!slot.isBreak&&mySubjectClasses.some(sc=>sc.className===slot.className&&sc.teacherId.toLowerCase()===slot.teacherId.toLowerCase()&&sc.subjectName===slot.subjectName))
        .map(annotateSlotWithSub);

      const alloc = this.state.teacherAllocations.find(
        (t) => t.teacherId.toLowerCase() === uidLower
      );
      const mySubstitutions = allSubstitutions.filter(
        (s) =>
          s.permanentTeacherId.toLowerCase() === uidLower ||
          s.substituteTeacherId.toLowerCase() === uidLower
      );
      const myTeacherAtt = teacherAttendanceToday.filter(
        (rec) => rec.teacherId.toLowerCase() === uidLower
      );
      const teacherYear = parseInt(selectedDate.slice(0, 4), 10) || new Date().getFullYear();

      const studentLeaveQuotaMap: Record<string, { usedDays: number; limit: number; remainingDays: number }> = {};
      for (const cls of visibleClasses) {
        for (const stu of cls.students) {
          if (!studentLeaveQuotaMap[stu.id]) {
            const q = this.getStudentLeaveQuota(stu.id, teacherYear);
            studentLeaveQuotaMap[stu.id] = {
              usedDays: q.usedDays,
              limit: q.limit,
              remainingDays: q.remainingDays,
            };
          }
        }
      }

      return {
        desk: this.desk(user),
        selectedDate,
        availableDates,
        dailyTrend: [],
        workingSchedule: this.getWorkingSchedule(),
        annualLeaveLimit: this.state.annualLeaveLimit || DEFAULT_ANNUAL_LEAVE_LIMIT,
        teacherAnnualLeaveLimit:
          this.state.teacherAnnualLeaveLimit || DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT,
        teacherLeaveQuota: this.getTeacherLeaveQuota(user.id, teacherYear),
        studentLeaveQuotaMap,
        teacherAttendance: myTeacherAtt,
        teacherSubstitutions: mySubstitutions,
        examSchedules: (this.state.examSchedules || [])
          .filter(
            (ex) =>
              ex.className === 'ALL' ||
              (ex.invigilatorTeacherId && ex.invigilatorTeacherId.toLowerCase() === uidLower) ||
              mySubjectClasses.some((s) => s.className.toLowerCase() === ex.className.toLowerCase()) ||
              ownClasses.some((c) => c.gradeLabel.toLowerCase() === ex.className.toLowerCase())
          )
          .sort((a, b) => `${a.examDate} ${a.startTime}`.localeCompare(`${b.examDate} ${b.startTime}`)),
        examRooms: this.getExamRooms(),
        examCycles: this.getExamCyclesForTeacher(user.id),
        teacherDuties: this.computeTeacherDuties(user.id),
        examPapers: this.getExamPapers().filter(
          (p) =>
            p.teacherId.toLowerCase() === uidLower ||
            !!p.visibility?.includes('teacher:'+user.id)
        ),
        examResultSubmissions: this.getExamResultSubmissions().filter(
          (r) => r.teacherId.toLowerCase() === uidLower
        ),
        testSeriesSchedules: this.getTestSeriesSchedulesForTeacher(user.id),
        classes: visibleClasses,
        classIncharges: this.computeClassIncharges(indexMaps),
        enabledSections: allSections,
        timetableSlots: myTimetable,
        bankAccounts: [],
        feeChallans: [],
        schoolLogo: this.state.schoolLogo,
        platformLaunchDate: PLATFORM_LAUNCH_DATE,
        subjectClasses: mySubjectClasses,
        courseMaterials: myCourseMaterials,
        courseTeacherStats: [],
        teacherAllocations: alloc ? [alloc] : [],
        leaveRequests: teacherLeaves,
        passwordResetRequests: [],
        auditEvents: this.state.auditEvents.slice(0, 15),
        watchlist: [],
        broadcastSentAt: this.state.broadcastSentAt,
        notifications: baseNotifications,
        announcements: visibleAnnouncements,
        formSubmissions: this.getFormSubmissions(user.id),
        directory: this.state.users
          .filter((u) => (u.role === 'student' || u.role === 'teacher') && u.isActive !== false)
          .map((u) => this.toPublicUser(u, false)),
        customProfileFields: this.getCustomProfileFields(),
      };
    }

    // Student role: own section attendance + class timetable + school active banks + student fee challans + class courses
    const myLeaveRequests = enrichedLeaves.filter(
      (l) => l.applicantRole !== 'teacher' && l.studentId.toLowerCase() === user.id.toLowerCase()
    );
    const myClasses = dayClasses.filter(
      (c) =>
        c.code.toLowerCase() === (user.sectionCode || '').toLowerCase() ||
        c.gradeLabel === user.className
    );
    const studentIdLower = user.id.toLowerCase();
    const studentClassLower = (user.className || '').trim().toLowerCase();
    const studentSectionLower = (user.sectionCode || '').trim().toLowerCase();
    const mySubjectClasses = this.computeEnrichedSubjectClasses(
      (sc) =>
        sc.className.trim().toLowerCase() === studentClassLower &&
        (!sc.targetStudentIds ||
          sc.targetStudentIds.length === 0 ||
          sc.targetStudentIds.some((id) => id.toLowerCase() === studentIdLower)),
      indexMaps
    ).map(annotateSubjectWithSub);
    const myCourseMaterials = allCourses.filter(
      (m) =>
        m.className.trim().toLowerCase() === studentClassLower &&
        (!m.targetStudentIds ||
          m.targetStudentIds.length === 0 ||
          m.targetStudentIds.some((id) => id.toLowerCase() === studentIdLower))
    ).map(m=>({...m,submissions:m.submissions?.filter(sub=>sub.studentId.toLowerCase()===studentIdLower)}));
    const classTimetable = allTimetable.filter(
      (slot) => slot.className.trim().toLowerCase() === studentClassLower
    );
    const hasExactSectionPeriod =
      Boolean(studentSectionLower) &&
      classTimetable.some(
        (slot) => !slot.isBreak && (slot.sectionCode || '').trim().toLowerCase() === studentSectionLower
      );
    const myTimetable = (hasExactSectionPeriod
      ? classTimetable.filter(
          (slot) =>
            slot.isBreak ||
            (slot.sectionCode || '').trim().toLowerCase() === studentSectionLower
        )
      : classTimetable
    ).map(annotateSlotWithSub);
    const myChallans = allChallans.filter(
      (ch) => ch.studentId.toLowerCase() === user.id.toLowerCase()
    );
    const { studentRecentDays, studentSubjects, studentYearSummary, studentLeaveQuota } =
      this.computeStudentHistory(user);
    return {
        desk: this.desk(user),
      selectedDate,
      availableDates,
      dailyTrend: [],
      annualLeaveLimit: this.state.annualLeaveLimit || DEFAULT_ANNUAL_LEAVE_LIMIT,
      teacherAnnualLeaveLimit:
        this.state.teacherAnnualLeaveLimit || DEFAULT_TEACHER_ANNUAL_LEAVE_LIMIT,
      studentRecentDays,
      studentSubjects,
      studentYearSummary,
      studentLeaveQuota,
      classes: myClasses.map((c) => annotateClassWithSub(c, false)),
      classIncharges: [],
      enabledSections: allSections.filter((s) => s.gradeName === user.className && s.active),
      timetableSlots: myTimetable,
      examPapers:this.getExamPapers().filter(p=>p.className===user.className&&p.visibility?.includes('students')).map(p=>({...p,visibility:[]})),
      teacherAttendance: [],
      teacherSubstitutions: activeSubsForDate.filter(
        (s) => (s.gradeLabel || '').trim().toLowerCase() === studentClassLower
      ),
      examSchedules: (this.state.examSchedules || [])
        .filter((ex) => ex.className === 'ALL' || ex.className.trim().toLowerCase() === studentClassLower)
        .map((ex) => ({ ...ex, invigilatorTeacherId: undefined, invigilatorTeacherName: undefined }))
        .sort((a, b) => `${a.examDate} ${a.startTime}`.localeCompare(`${b.examDate} ${b.startTime}`)),
      examCycles: this.getExamCyclesForStudent(user),
      studentExamSeats: this.computeStudentExamSeats(user),
      studentExamResults: this.computeStudentExamResultsSummary(user),
      examResultSubmissions: this.getApprovedResultsForStudent(user),
      testSeriesSchedules: this.getTestSeriesSchedulesForStudent(user),
      bankAccounts: this.getBankAccounts(true),
      feeChallans: myChallans,
      schoolLogo: this.state.schoolLogo,
      platformLaunchDate: PLATFORM_LAUNCH_DATE,
      subjectClasses: mySubjectClasses,
      courseMaterials: myCourseMaterials,
      courseTeacherStats: [],
      teacherAllocations: [],
      leaveRequests: myLeaveRequests,
      passwordResetRequests: [],
      auditEvents: [],
      watchlist: [],
      broadcastSentAt: null,
      notifications: baseNotifications,
      announcements: visibleAnnouncements,
      tourRegistrations: this.getTourRegistrations(user.id),
      formSubmissions: this.getFormSubmissions(user.id),
      directory: [],
      customProfileFields: this.getCustomProfileFields(),
    };
  }

  public addAudit(
    evt: Omit<AuditLogEvent, 'id' | 'timestamp' | 'dateLabel' | 'acknowledged'>
  ): AuditLogEvent {
    const time = formatNowTime();
    const record: AuditLogEvent = {
      ...evt,
      id: `AUD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      timestamp: time,
      dateLabel: `${time} · Today`,
      acknowledged: false,
    };
    this.state.auditEvents = [record, ...this.state.auditEvents].slice(0, 200);
    return record;
  }

  public pushDirectNotification(n: UserNotification): void {
    this.state.notifications.unshift(n);
    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
  }

  /**
   * Enforces strictly at most ONE attendance class per teacher across classes & enabledSections.
   */
  private enforceOneTeacherOneClassInvariant(): boolean {
    let changed = false;
    const claimedTeachers = new Set<string>();
    const byTeacherMap = new Map<string, string>();

    for (const cls of this.state.classes) {
      const tid = (cls.teacherId || '').trim();
      if (!tid) continue;
      const lower = tid.toLowerCase();
      if (claimedTeachers.has(lower)) {
        cls.teacherId = '';
        cls.teacherName = 'Unassigned';
        cls.teacherCode = 'UNASSIGNED';
        changed = true;
      } else {
        claimedTeachers.add(lower);
        byTeacherMap.set(lower, cls.code);
      }
    }

    if (Array.isArray(this.state.enabledSections)) {
      for (const cfg of this.state.enabledSections) {
        const matchCls = this.state.classes.find((c) => c.code.toLowerCase() === cfg.code.toLowerCase());
        if (matchCls) {
          if (cfg.teacherId !== matchCls.teacherId) {
            cfg.teacherId = matchCls.teacherId;
            cfg.teacherName = matchCls.teacherName;
            changed = true;
          }
        } else if (cfg.teacherId) {
          cfg.teacherId = '';
          cfg.teacherName = 'Unassigned';
          changed = true;
        }
      }
    }

    for (const alloc of this.state.teacherAllocations) {
      const heldCode = byTeacherMap.get(alloc.teacherId.toLowerCase());
      const expected = heldCode ? [heldCode] : [];
      if (JSON.stringify(alloc.assignedSectionCodes) !== JSON.stringify(expected)) {
        alloc.assignedSectionCodes = expected;
        changed = true;
      }
    }
    return changed;
  }

  public assignClassIncharge(sectionOrGradeCode: string, teacherId: string, actorId: string) {
    const cleanTarget = sectionOrGradeCode.trim().toLowerCase();
    const targetCls = this.state.classes.find(
      (c) =>
        c.code.toLowerCase() === cleanTarget ||
        (c.gradeCode || '').toLowerCase() === cleanTarget ||
        c.gradeLabel.toLowerCase() === cleanTarget
    );
    const teacher = this.state.users.find(
      (u) => u.role === 'teacher' && u.id.toLowerCase() === teacherId.trim().toLowerCase()
    );
    if (!targetCls || !teacher) return null;

    const teacherLower = teacher.id.toLowerCase();
    const targetCodeLower = targetCls.code.toLowerCase();

    // Enforce 1 teacher = max 1 class: vacate teacher from any previously held class first
    const clearAndAssign = (list: ClassSection[]) => {
      list.forEach((cls) => {
        if (cls.code.toLowerCase() === targetCodeLower) {
          cls.teacherId = teacher.id;
          cls.teacherName = teacher.name;
          cls.teacherCode = `FAC-${teacher.id.replace(/\D/g, '') || '01'}`;
          cls.newlyAssigned = true;
        } else if (cls.teacherId.toLowerCase() === teacherLower) {
          cls.teacherId = '';
          cls.teacherName = 'Unassigned';
          cls.teacherCode = 'UNASSIGNED';
        }
      });
    };

    clearAndAssign(this.state.classes);
    Object.values(this.state.attendanceByDate).forEach(clearAndAssign);

    if (Array.isArray(this.state.enabledSections)) {
      this.state.enabledSections.forEach((cfg) => {
        if (cfg.code.toLowerCase() === targetCodeLower) {
          cfg.teacherId = teacher.id;
          cfg.teacherName = teacher.name;
        } else if (cfg.teacherId.toLowerCase() === teacherLower) {
          cfg.teacherId = '';
          cfg.teacherName = 'Unassigned';
        }
      });
    }

    this.state.teacherAllocations.forEach((alloc) => {
      alloc.assignedSectionCodes = this.state.classes
        .filter((c) => c.teacherId.toLowerCase() === alloc.teacherId.toLowerCase())
        .map((c) => c.code);
    });

    const grade = GRADE_CATALOG.find(
      (g) => g.code.toLowerCase() === (targetCls.gradeCode || '').toLowerCase() || g.name === targetCls.gradeLabel
    ) || GRADE_CATALOG[0];

    this.addAudit({
      category: 'roster',
      badgeLabel: 'Incharge Assigned',
      title: `${targetCls.sectionLabel || targetCls.gradeLabel} → ${teacher.name}`,
      target: `${targetCls.code}`,
      actor: `Admin (${actorId})`,
      changeSummary: `Daily attendance incharge assigned (1 class limit enforced): ${teacher.name}`,
      reason: 'Class Incharge assignment updated by Admin',
    });

    const notif: UserNotification = {
      id: `NTF-${Date.now()}-INC`,
      targetUserId: teacher.id,
      type: 'system',
      title: `Class Incharge Assigned · ${targetCls.sectionLabel}`,
      message: `Admin assigned you as the Class Incharge for ${targetCls.sectionLabel} daily attendance.`,
      createdAt: `${formatNowTime()} · Today`,
      read: false,
    };
    this.state.notifications = [notif, ...this.state.notifications].slice(0, 500);
    this.save();
    return { grade, section: targetCls, teacher };
  }

  public swapClassTeachers(codeA: string, codeB: string, actorId: string) {
    const cleanA = codeA.trim().toLowerCase();
    const cleanB = codeB.trim().toLowerCase();
    if (!cleanA || !cleanB || cleanA === cleanB) {
      return { error: 'Please select two different classes/sections to swap.' };
    }
    const findClassTarget = (key: string) =>
      this.state.classes.find(
        (c) =>
          c.code.toLowerCase() === key ||
          (c.gradeCode || '').toLowerCase() === key ||
          c.gradeLabel.toLowerCase() === key
      );
    const clsA = findClassTarget(cleanA);
    const clsB = findClassTarget(cleanB);
    if (!clsA || !clsB || clsA.code.toLowerCase() === clsB.code.toLowerCase()) {
      return { error: 'Please select two different valid classes or sections to swap.' };
    }

    const codeALower = clsA.code.toLowerCase();
    const codeBLower = clsB.code.toLowerCase();
    const teacherA = { id: clsA.teacherId, name: clsA.teacherName, code: clsA.teacherCode };
    const teacherB = { id: clsB.teacherId, name: clsB.teacherName, code: clsB.teacherCode };

    const applySwap = (list: ClassSection[]) => {
      for (const c of list) {
        if (c.code.toLowerCase() === codeALower) {
          c.teacherId = teacherB.id;
          c.teacherName = teacherB.name;
          c.teacherCode = teacherB.code;
          c.newlyAssigned = Boolean(teacherB.id);
        } else if (c.code.toLowerCase() === codeBLower) {
          c.teacherId = teacherA.id;
          c.teacherName = teacherA.name;
          c.teacherCode = teacherA.code;
          c.newlyAssigned = Boolean(teacherA.id);
        }
      }
    };
    applySwap(this.state.classes);
    Object.values(this.state.attendanceByDate).forEach(applySwap);

    if (Array.isArray(this.state.enabledSections)) {
      for (const cfg of this.state.enabledSections) {
        if (cfg.code.toLowerCase() === codeALower) {
          cfg.teacherId = teacherB.id;
          cfg.teacherName = teacherB.name;
        } else if (cfg.code.toLowerCase() === codeBLower) {
          cfg.teacherId = teacherA.id;
          cfg.teacherName = teacherA.name;
        }
      }
    }

    this.enforceOneTeacherOneClassInvariant();

    this.addAudit({
      category: 'roster',
      badgeLabel: 'Teachers Swapped',
      title: `Swapped ${clsA.code} ↔ ${clsB.code}`,
      target: `${clsA.sectionLabel} ↔ ${clsB.sectionLabel}`,
      actor: `Admin (${actorId})`,
      changeSummary: `${teacherA.name || 'Unassigned'} (${clsA.code}) ↔ ${teacherB.name || 'Unassigned'} (${clsB.code})`,
      reason: 'Class Teachers swapped by Admin',
    });

    const nowText = `${formatNowTime()} · Today`;
    if (teacherA.id) {
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-SWA`,
        targetUserId: teacherA.id,
        type: 'system',
        title: `Class Swapped → ${clsB.sectionLabel}`,
        message: `Admin swapped your attendance class to ${clsB.sectionLabel}.`,
        createdAt: nowText,
        read: false,
      });
    }
    if (teacherB.id) {
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-SWB`,
        targetUserId: teacherB.id,
        type: 'system',
        title: `Class Swapped → ${clsA.sectionLabel}`,
        message: `Admin swapped your attendance class to ${clsA.sectionLabel}.`,
        createdAt: nowText,
        read: false,
      });
    }
    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
    return { ok: true as const, clsA, clsB };
  }

  private getFreePoolSetLower(): Set<string> {
    return new Set(
      (this.state.freePoolTeacherIds || []).map((id) => id.trim().toLowerCase()).filter(Boolean)
    );
  }

  private syncClassInchargeToAllDates(codeLower: string, teacher: StoredUserRecord | null) {
    const apply = (list: ClassSection[]) => {
      for (const cls of list) {
        if (cls.code.toLowerCase() === codeLower) {
          if (teacher) {
            cls.teacherId = teacher.id;
            cls.teacherName = teacher.name;
            cls.teacherCode = `FAC-${teacher.id.replace(/\D/g, '') || '01'}`;
            cls.newlyAssigned = true;
          } else {
            cls.teacherId = '';
            cls.teacherName = 'Unassigned';
            cls.teacherCode = 'UNASSIGNED';
          }
        } else if (teacher && cls.teacherId.toLowerCase() === teacher.id.toLowerCase()) {
          cls.teacherId = '';
          cls.teacherName = 'Unassigned';
          cls.teacherCode = 'UNASSIGNED';
        }
      }
    };
    apply(this.state.classes);
    Object.values(this.state.attendanceByDate).forEach(apply);
    if (Array.isArray(this.state.enabledSections)) {
      for (const cfg of this.state.enabledSections) {
        if (cfg.code.toLowerCase() === codeLower) {
          cfg.teacherId = teacher ? teacher.id : '';
          cfg.teacherName = teacher ? teacher.name : 'Unassigned';
        } else if (teacher && cfg.teacherId.toLowerCase() === teacher.id.toLowerCase()) {
          cfg.teacherId = '';
          cfg.teacherName = 'Unassigned';
        }
      }
    }
    this.enforceOneTeacherOneClassInvariant();
  }

  private autoAssignNewTeacherToOpenSlot(teacherId: string, actorId: string) {
    const freeSet = this.getFreePoolSetLower();
    if (freeSet.has(teacherId.toLowerCase())) return;
    const teacher = this.state.users.find(
      (u) => u.role === 'teacher' && u.isActive !== false && u.id.toLowerCase() === teacherId.toLowerCase()
    );
    if (!teacher) return;

    const alreadyHoldsClass = this.state.classes.some(
      (c) => c.teacherId.toLowerCase() === teacher.id.toLowerCase()
    );
    if (!alreadyHoldsClass) {
      const openWithStudents = this.state.classes.find(
        (c) => (!c.teacherId || c.teacherName === 'Unassigned') && c.totalStudents > 0
      );
      const anyOpen =
        openWithStudents ||
        this.state.classes.find((c) => !c.teacherId || c.teacherName === 'Unassigned');
      if (anyOpen) {
        this.syncClassInchargeToAllDates(anyOpen.code.toLowerCase(), teacher);
      }
    }

    if (!Array.isArray(this.state.timetableSlots) || this.state.timetableSlots.length === 0) {
      this.state.timetableSlots = makeInitialTimetableSlots();
    }
    const activeTeacherIds = new Set(
      this.state.users
        .filter((u) => u.role === 'teacher' && u.isActive !== false && !freeSet.has(u.id.toLowerCase()))
        .map((u) => u.id.toLowerCase())
    );
    const nonBreakSlots = this.state.timetableSlots.filter((s) => !s.isBreak);
    const distinctStartTimes = Array.from(new Set(nonBreakSlots.map((s) => s.startTime))).sort();
    const maxLectures = Math.max(1, distinctStartTimes.length - 1);

    const busyTimes = new Set<string>();
    let currentLectures = 0;
    for (const s of nonBreakSlots) {
      if (s.teacherId && s.teacherId.toLowerCase() === teacher.id.toLowerCase()) {
        currentLectures++;
        busyTimes.add(s.startTime);
      }
    }
    if (currentLectures < maxLectures) {
      const prioritizedSlots = [...nonBreakSlots].sort((a, b) => {
        const aOpen = !a.teacherId || !activeTeacherIds.has(a.teacherId.toLowerCase()) ? 0 : 1;
        const bOpen = !b.teacherId || !activeTeacherIds.has(b.teacherId.toLowerCase()) ? 0 : 1;
        if (aOpen !== bOpen) return aOpen - bOpen;
        const aStu =
          this.state.classes.find((c) => c.gradeLabel === a.className)?.totalStudents || 0;
        const bStu =
          this.state.classes.find((c) => c.gradeLabel === b.className)?.totalStudents || 0;
        return bStu - aStu;
      });
      for (const s of prioritizedSlots) {
        if (currentLectures >= maxLectures) break;
        const isOrphan = !s.teacherId || !activeTeacherIds.has(s.teacherId.toLowerCase());
        if (!isOrphan) continue;
        if (busyTimes.has(s.startTime)||nonBreakSlots.some(x=>x.teacherId===teacher.id&&(x.className===s.className||x.startTime<s.endTime&&s.startTime<x.endTime))) continue;
        s.teacherId = teacher.id;
        s.teacherName = teacher.name;
        busyTimes.add(s.startTime);
        currentLectures++;
      }
      this.rebuildSubjectClassesPreservingTargets();
    }
    void actorId;
  }

  public changeOutline(id:string,outline:string,actor:string){
    const sc=this.state.subjectClasses.find(s=>s.id===id&&s.teacherId===actor);
    if(!sc||!outline.trim()||outline.length>12000)return false;
    sc.schedule=outline.trim();
    this.state.notifications.unshift({id:crypto.randomUUID(),targetUserId:this.state.users.find(u=>u.role==='admin')?.id||'admin',type:'system',title:'Course outline changed',message:actor+' updated '+sc.className+' · '+sc.subjectName,createdAt:new Date().toISOString(),read:false});
    this.save();return true
  }
  private rebuildSubjectClassesPreservingTargets() {
    const existingTargetsById = new Map<string, string[] | undefined>();
    const existingTargetsByKey = new Map<string, string[] | undefined>();
    for (const sc of this.state.subjectClasses) {
      if (sc.targetStudentIds && sc.targetStudentIds.length > 0) {
        existingTargetsById.set(sc.id, sc.targetStudentIds);
        existingTargetsByKey.set(
          `${sc.className.toLowerCase()}::${sc.subjectName.toLowerCase()}`,
          sc.targetStudentIds
        );
      }
    }
    const derived = deriveSubjectClassesFromTimetable(this.state.timetableSlots || []);
    const derivedKeys = new Set(
      derived.map((d) => `${d.className.toLowerCase()}::${d.subjectName.toLowerCase()}`)
    );
    const customExtras = this.state.subjectClasses.filter(
      (sc) => !sc.id.startsWith('TT-')&&!derived.some(d=>d.id===sc.id)&&!derivedKeys.has(sc.className.toLowerCase()+'::'+sc.subjectName.toLowerCase())
    );
    this.state.subjectClasses = [
      ...derived.map((d) => ({
        ...d,
        schedule:this.state.subjectClasses.find(sc=>sc.id===d.id&&sc.subjectName===d.subjectName&&!/^\d\d:\d\d/.test(sc.schedule))?.schedule||d.schedule,
        targetStudentIds:
          existingTargetsById.get(d.id) ||
          existingTargetsByKey.get(`${d.className.toLowerCase()}::${d.subjectName.toLowerCase()}`),
      })),
      ...customExtras,
    ];
  }

  public toggleTeacherFreePool(teacherId: string, isFree: boolean, actorId: string) {
    const teacher = this.state.users.find(
      (u) => u.role === 'teacher' && u.id.toLowerCase() === teacherId.trim().toLowerCase()
    );
    if (!teacher) return { error: 'Teacher not found.' };
    if (!Array.isArray(this.state.freePoolTeacherIds)) {
      this.state.freePoolTeacherIds = [];
    }
    const tidLower = teacher.id.toLowerCase();
    this.state.freePoolTeacherIds = this.state.freePoolTeacherIds.filter(
      (id) => id.toLowerCase() !== tidLower
    );

    if (isFree) {
      this.state.freePoolTeacherIds.push(teacher.id);
      const clearTeacher = (list: ClassSection[]) => {
        for (const cls of list) {
          if (cls.teacherId.toLowerCase() === tidLower) {
            cls.teacherId = '';
            cls.teacherName = 'Unassigned';
            cls.teacherCode = 'UNASSIGNED';
          }
        }
      };
      clearTeacher(this.state.classes);
      Object.values(this.state.attendanceByDate).forEach(clearTeacher);
      if (Array.isArray(this.state.enabledSections)) {
        for (const cfg of this.state.enabledSections) {
          if (cfg.teacherId.toLowerCase() === tidLower) {
            cfg.teacherId = '';
            cfg.teacherName = 'Unassigned';
          }
        }
      }
      if (Array.isArray(this.state.timetableSlots)) {
        for (const slot of this.state.timetableSlots) {
          if (!slot.isBreak && slot.teacherId.toLowerCase() === tidLower) {
            slot.teacherId = '';
            slot.teacherName = 'Unassigned';
          }
        }
        this.rebuildSubjectClassesPreservingTargets();
      }
      this.enforceOneTeacherOneClassInvariant();
    } else {
      this.autoAssignNewTeacherToOpenSlot(teacher.id, actorId);
    }

    this.addAudit({
      category: 'roster',
      badgeLabel: isFree ? 'Free Teacher Pool' : 'Active Faculty',
      title: `${teacher.name} (${teacher.id})`,
      target: isFree ? 'Reserved in Free Pool' : 'Returned to Active Rotation',
      actor: `Admin (${actorId})`,
      changeSummary: isFree
        ? 'Teacher kept free/unscheduled for reserve & substitution cover'
        : 'Teacher activated and eligible for class & subject shifting',
      reason: 'Free teacher pool updated by Admin',
    });
    this.save();
    return {
      ok: true as const,
      teacherId: teacher.id,
      isFree,
      freePoolTeacherIds: this.state.freePoolTeacherIds,
    };
  }

  public autoAssignFacultyAndSubjects(actorId: string) {
    const freeSet = this.getFreePoolSetLower();
    const allTeachers = this.state.users.filter(
      (u) => u.role === 'teacher' && u.isActive !== false
    );
    const activeTeachers = allTeachers.filter((t) => !freeSet.has(t.id.toLowerCase()));
    if (activeTeachers.length === 0) {
      return {
        error:
          'No active teachers available outside the Free Teachers pool. Create teachers or activate someone from the Free pool first.',
      };
    }

    // 1) Auto-assign Class Teachers (strictly 1 Teacher = 1 Class)
    const activeIdsLower = new Set(activeTeachers.map((t) => t.id.toLowerCase()));
    // First remove any invalid or free-pool teachers from incharges
    const cleanInvalidIncharges = (list: ClassSection[]) => {
      for (const cls of list) {
        if (cls.teacherId && !activeIdsLower.has(cls.teacherId.toLowerCase())) {
          cls.teacherId = '';
          cls.teacherName = 'Unassigned';
          cls.teacherCode = 'UNASSIGNED';
        }
      }
    };
    cleanInvalidIncharges(this.state.classes);
    Object.values(this.state.attendanceByDate).forEach(cleanInvalidIncharges);
    if (Array.isArray(this.state.enabledSections)) {
      for (const cfg of this.state.enabledSections) {
        if (cfg.teacherId && !activeIdsLower.has(cfg.teacherId.toLowerCase())) {
          cfg.teacherId = '';
          cfg.teacherName = 'Unassigned';
        }
      }
    }
    this.enforceOneTeacherOneClassInvariant();

    const heldTeachers = new Set(
      this.state.classes.map((c) => c.teacherId.toLowerCase()).filter(Boolean)
    );
    const availableForClass = activeTeachers.filter((t) => !heldTeachers.has(t.id.toLowerCase()));
    const openClassesSorted = this.state.classes
      .filter((c) => !c.teacherId || c.teacherName === 'Unassigned')
      .sort((a, b) => {
        const aHas = a.totalStudents > 0 ? 0 : 1;
        const bHas = b.totalStudents > 0 ? 0 : 1;
        if (aHas !== bHas) return aHas - bHas;
        return 0;
      });

    let assignedInchargesCount = 0;
    for (let i = 0; i < openClassesSorted.length && i < availableForClass.length; i++) {
      const cls = openClassesSorted[i];
      const t = availableForClass[i];
      this.syncClassInchargeToAllDates(cls.code.toLowerCase(), t);
      assignedInchargesCount++;
    }

    // 2) Smart Period-Wise Subject Shifting (Total Teaching Periods - 1 per teacher, Break excluded)
    if (!Array.isArray(this.state.timetableSlots) || this.state.timetableSlots.length === 0) {
      this.state.timetableSlots = makeInitialTimetableSlots();
    }

    const teachingSlots = this.state.timetableSlots.filter((s) => !s.isBreak);
    const distinctStartTimes = Array.from(new Set(teachingSlots.map((s) => s.startTime))).sort();
    const totalTeachingPeriods = distinctStartTimes.length;
    const maxLecturesPerTeacher = Math.max(1, totalTeachingPeriods - 1);

    const periodIndexByStart = new Map(distinctStartTimes.map((st, idx) => [st, idx]));
    const classStudentCountMap = new Map(
      this.state.classes.map((c) => [c.gradeLabel.toLowerCase(), c.totalStudents])
    );
    const orderedGrades = [...GRADE_CATALOG].sort((a, b) => {
      const aStu = classStudentCountMap.get(a.name.toLowerCase()) || 0;
      const bStu = classStudentCountMap.get(b.name.toLowerCase()) || 0;
      if ((aStu > 0) !== (bStu > 0)) return aStu > 0 ? -1 : 1;
      return a.index - b.index;
    });
    const gradeOrderMap = new Map(orderedGrades.map((g, idx) => [g.name.toLowerCase(), idx]));

    const teacherPeriodBusy = new Map<string, Set<string>>();
    const teacherLectureCount = new Map<string, number>();
    for (const t of activeTeachers) {
      teacherPeriodBusy.set(t.id.toLowerCase(), new Set());
      teacherLectureCount.set(t.id.toLowerCase(), 0);
    }

    // Sort teaching slots period-by-period, prioritizing classes with students first
    const sortedSlots = [...teachingSlots].sort((a, b) => {
      const timeCmp = a.startTime.localeCompare(b.startTime);
      if (timeCmp !== 0) return timeCmp;
      return (
        (gradeOrderMap.get(a.className.toLowerCase()) ?? 99) -
        (gradeOrderMap.get(b.className.toLowerCase()) ?? 99)
      );
    });

    let assignedPeriodSlotsCount = 0;
    const nTeachers = activeTeachers.length;

    const assigned=new Map<string,TimetableSlot[]>();
    for (const slot of sortedSlots) {
      const pIdx = periodIndexByStart.get(slot.startTime) ?? 0;
      const cIdx = gradeOrderMap.get(slot.className.toLowerCase()) ?? 0;

      // Pick conflict-free candidate with fewest assigned lectures so periods stay balanced across faculty
      const orderedCandidates = activeTeachers
        .map((_, idx) => activeTeachers[(cIdx + pIdx + idx) % nTeachers])
        .filter((candidate) => {
          const key = candidate.id.toLowerCase();
          const busy = teacherPeriodBusy.get(key)!;
          const count = teacherLectureCount.get(key) || 0;
          return !busy.has(slot.startTime) && count < maxLecturesPerTeacher && !assigned.get(key)?.some(x=>x.className===slot.className||x.startTime<slot.endTime&&slot.startTime<x.endTime);
        })
        .sort((a, b) => {
          const ca = teacherLectureCount.get(a.id.toLowerCase()) || 0;
          const cb = teacherLectureCount.get(b.id.toLowerCase()) || 0;
          return ca - cb;
        });

      const chosen = orderedCandidates[0] || null;

      if (chosen) {
        const key = chosen.id.toLowerCase();
        assigned.set(key,[...(assigned.get(key)||[]),slot]);
        slot.teacherId = chosen.id;
        slot.teacherName = chosen.name;
        teacherPeriodBusy.get(key)!.add(slot.startTime);
        teacherLectureCount.set(key, (teacherLectureCount.get(key) || 0) + 1);
        assignedPeriodSlotsCount++;
      } else {
        slot.teacherId = '';
        slot.teacherName = 'Unassigned';
      }
    }

    this.state.timetableSlots.sort((a, b) => a.startTime.localeCompare(b.startTime));
    this.rebuildSubjectClassesPreservingTargets();

    const nowTime = formatNowTime();
    for (const t of activeTeachers) {
      const lecCount = teacherLectureCount.get(t.id.toLowerCase()) || 0;
      const held = this.state.classes.find((c) => c.teacherId.toLowerCase() === t.id.toLowerCase());
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-AUTO-${t.id}`,
        targetUserId: t.id,
        type: 'system',
        title: `Schedule Updated (${lecCount}/${totalTeachingPeriods} Periods)`,
        message: `Auto-assigned ${lecCount} shifting lecture(s) (1+ free period daily${held ? ` · Class Teacher: ${held.sectionLabel}` : ''}).`,
        createdAt: `${nowTime} · Today`,
        read: false,
      });
    }
    this.state.notifications = this.state.notifications.slice(0, 500);

    this.addAudit({
      category: 'roster',
      badgeLabel: 'Auto-Assigned Faculty',
      title: `Smart Shifting (${maxLecturesPerTeacher}/${totalTeachingPeriods} Periods/Teacher)`,
      target: `${activeTeachers.length} Active · ${freeSet.size} Free Reserve`,
      actor: `Admin (${actorId})`,
      changeSummary: `Assigned ${assignedInchargesCount} new class incharges & ${assignedPeriodSlotsCount} conflict-free shifting subject periods (excluding Break).`,
      reason: '1-click smart faculty & subject auto-assignment by Admin',
    });
    this.save();

    return {
      ok: true as const,
      assignedInchargesCount,
      assignedPeriodSlotsCount,
      activeTeachersCount: activeTeachers.length,
      freeTeachersCount: freeSet.size,
      totalTeachingPeriods,
      maxLecturesPerTeacher,
    };
  }

  public toggleClassSection(
    gradeCode: string,
    sectionLetter: SectionLetter,
    active: boolean,
    actorId: string
  ) {
    const grade = GRADE_CATALOG.find(
      (g) => g.code.toLowerCase() === gradeCode.trim().toLowerCase() || g.name.toLowerCase() === gradeCode.trim().toLowerCase()
    );
    if (!grade) return { error: 'Grade not found.' };
    if (sectionLetter === 'A' && !active) {
      return { error: 'Primary Section A cannot be disabled.' };
    }
    if (!this.state.enabledSections) {
      this.state.enabledSections = makeInitialSectionConfigs(this.state.users, false);
    }
    const secCode = `${grade.code}-${sectionLetter}`;
    let cfg = this.state.enabledSections.find((s) => s.code.toLowerCase() === secCode.toLowerCase());
    if (!cfg) {
      cfg = {
        code: secCode,
        gradeCode: grade.code,
        gradeName: grade.name,
        sectionLetter,
        label: formatSectionShortLabel(grade.name, grade.code, sectionLetter),
        maxCapacity: 100,
        active,
        teacherId: '',
        teacherName: 'Unassigned',
      };
      this.state.enabledSections.push(cfg);
    } else {
      cfg.active = active;
      if (!active) {
        cfg.teacherId = '';
        cfg.teacherName = 'Unassigned';
        // Move any students in disabled section back to Section A
        this.state.users.forEach((u) => {
          if (u.role === 'student' && (u.sectionCode || '').toUpperCase() === secCode.toUpperCase()) {
            u.sectionCode = `${grade.code}-A`;
          }
        });
      }
    }

    this.rebuildActiveClassSectionsList();
    this.enforceOneTeacherOneClassInvariant();
    this.addAudit({
      category: 'roster',
      badgeLabel: active ? 'Section Enabled' : 'Section Disabled',
      title: `${grade.name} · Section ${cfg.label}`,
      target: secCode,
      actor: `Admin (${actorId})`,
      changeSummary: active ? `Section ${cfg.label} enabled (Max 100 students)` : `Section ${cfg.label} disabled`,
      reason: 'Section management updated by Admin',
    });
    this.save();
    return { ok: true as const, section: cfg };
  }

  public setSchoolCode(code: string) {
    const clean = (code || '').trim().toUpperCase().slice(0, 16);
    if (!clean) return;
    this.state.schoolCode = clean;
    this.save();
  }

  public createCustomClassSection(
    gradeCode: string,
    sectionLetterRaw: string,
    maxCapacityRaw: number | undefined,
    actorId: string,
    schoolMaxStudents = 0
  ) {
    const grade = GRADE_CATALOG.find(
      (g) =>
        g.code.toLowerCase() === gradeCode.trim().toLowerCase() ||
        g.name.toLowerCase() === gradeCode.trim().toLowerCase()
    );
    if (!grade) return { error: 'Grade not found.' };
    const cleanLetter = sectionLetterRaw
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 3);
    if (!cleanLetter) {
      return { error: 'Enter a valid section name (e.g. D, E, F).' };
    }
    if (!this.state.enabledSections) {
      this.state.enabledSections = makeInitialSectionConfigs(this.state.users, false);
    }
    const secCode = `${grade.code}-${cleanLetter}`;
    if (this.state.enabledSections.some((s) => s.code.toLowerCase() === secCode.toLowerCase())) {
      return { error: `Section ${cleanLetter} already exists for ${grade.name}.` };
    }
    const existingActiveStudents = this.state.users.filter((u) => u.role === 'student' && u.isActive !== false).length;
    const requestedCap = Math.max(10, Math.min(500, Math.round(Number(maxCapacityRaw) || 50)));
    if (schoolMaxStudents > 0 && existingActiveStudents >= schoolMaxStudents) {
      return {
        error: `Your allotted student strength (${existingActiveStudents}/${schoolMaxStudents}) is full. Ask Super Admin to raise strength before adding capacity.`,
      };
    }
    const cfg: ClassSectionConfig = {
      code: secCode,
      gradeCode: grade.code,
      gradeName: grade.name,
      sectionLetter: cleanLetter,
      label: formatSectionShortLabel(grade.name, grade.code, cleanLetter),
      maxCapacity: requestedCap,
      active: true,
      teacherId: '',
      teacherName: 'Unassigned',
    };
    this.state.enabledSections.push(cfg);
    this.rebuildActiveClassSectionsList();
    this.enforceOneTeacherOneClassInvariant();
    this.addAudit({
      category: 'roster',
      badgeLabel: 'New Section Created',
      title: `${grade.name} · Section ${cfg.label}`,
      target: secCode,
      actor: `Admin (${actorId})`,
      changeSummary: `Created custom Section ${cleanLetter} (Capacity ${requestedCap} students)`,
      reason: 'Custom section added by Admin',
    });
    this.save();
    return { ok: true as const, section: cfg };
  }

  public assignStudentSection(studentId: string, sectionLetter: SectionLetter, actorId: string) {
    const stu = this.state.users.find(
      (u) => u.role === 'student' && u.id.toLowerCase() === studentId.trim().toLowerCase()
    );
    if (!stu) return { error: 'Student not found.' };
    const grade = GRADE_CATALOG.find((g) => g.name === stu.className);
    if (!grade) return { error: 'Student grade not found.' };
    const targetCode = `${grade.code}-${sectionLetter}`;
    const cfg = (this.state.enabledSections || []).find(
      (s) => s.code.toLowerCase() === targetCode.toLowerCase()
    );
    if (!cfg || !cfg.active) {
      return { error: `Please enable Section ${grade.code}-${sectionLetter} first.` };
    }
    const currentInSection = this.state.users.filter(
      (u) =>
        u.role === 'student' &&
        u.isActive !== false &&
        (u.sectionCode || '').toUpperCase() === targetCode.toUpperCase() &&
        u.id.toLowerCase() !== stu.id.toLowerCase()
    ).length;
    if (currentInSection >= (cfg.maxCapacity || 100)) {
      return { error: `Section ${cfg.label} has reached its 100-student limit.` };
    }
    stu.sectionCode = targetCode;
    this.syncClassRosterForGrade(grade.name);
    this.addAudit({
      category: 'roster',
      badgeLabel: 'Section Changed',
      title: `${stu.id} → Section ${cfg.label}`,
      target: `${stu.name || stu.id} (${grade.name})`,
      actor: `Admin (${actorId})`,
      changeSummary: `Moved student to ${grade.name} Section ${cfg.label}`,
      reason: 'Section updated by Admin',
    });
    this.save();
    return { ok: true as const, student: this.toPublicUser(stu, true), sectionCode: targetCode };
  }

  private rebuildActiveClassSectionsList() {
    const configs = this.state.enabledSections || makeInitialSectionConfigs(this.state.users, false);
    const activeByGrade = new Map<string, SectionLetter[]>();
    for (const c of configs) {
      if (!c.active) continue;
      const arr = activeByGrade.get(c.gradeName) || [];
      arr.push(c.sectionLetter);
      activeByGrade.set(c.gradeName, arr);
    }
    const existingBaseByCode = new Map(this.state.classes.map((c) => [c.code.toLowerCase(), c]));
    const nextClasses: ClassSection[] = configs
      .filter((c) => c.active)
      .map((cfg) => {
        const g = GRADE_CATALOG.find((x) => x.code === cfg.gradeCode) || GRADE_CATALOG[0];
        const prev = existingBaseByCode.get(cfg.code.toLowerCase());
        const teacher = cfg.teacherId
          ? this.state.users.find((u) => u.role === 'teacher' && u.id.toLowerCase() === cfg.teacherId.toLowerCase())
          : undefined;
        const students = buildRosterForSection(
          g.name,
          cfg.code,
          cfg.sectionLetter,
          this.state.users,
          activeByGrade.get(g.name) || ['A']
        );
        return {
          ...(prev || {}),
          id: `cls-${cfg.code.toLowerCase()}`,
          code: cfg.code,
          gradeCode: g.code,
          sectionLetter: cfg.sectionLetter,
          maxCapacity: cfg.maxCapacity || 100,
          gradeGroup: g.index >= 10 ? 'g10' : g.index >= 9 ? 'g9' : 'g8',
          gradeLabel: g.name,
          sectionLabel: `${g.name} · Section ${cfg.label}`,
          subject: 'Daily Attendance',
          room: prev?.room || `Room ${101 + g.index}${cfg.sectionLetter === 'A' ? '' : cfg.sectionLetter}`,
          period: 'Morning Roll Call',
          timeRange: '08:00 – 08:30',
          teacherId: teacher?.id || '',
          teacherName: teacher?.name || 'Unassigned',
          teacherCode: teacher ? `FAC-${teacher.id.replace(/\D/g, '') || '01'}` : 'UNASSIGNED',
          totalStudents: students.length,
          status: prev?.status || 'pending',
          lateCount: prev?.lateCount || 0,
          students,
        };
      });
    this.state.classes = nextClasses;

    // Sync active sections into today's attendance sheet without erasing already marked students
    const todayKey = getTodayDateKey();
    const todayList = this.state.attendanceByDate[todayKey];
    if (todayList) {
      const existingTodayByCode = new Map(todayList.map((c) => [c.code.toLowerCase(), c]));
      this.state.attendanceByDate[todayKey] = nextClasses.map((base) => {
        const prevToday = existingTodayByCode.get(base.code.toLowerCase());
        if (!prevToday) return { ...base, dateKey: todayKey };
        const stuStatusMap = new Map(prevToday.students.map((s) => [s.id, s]));
        return {
          ...base,
          dateKey: todayKey,
          status: prevToday.status,
          submittedTime: prevToday.submittedTime,
          submittedAtMs: prevToday.submittedAtMs,
          lastSyncedAt: prevToday.lastSyncedAt,
          students: base.students.map((s) => {
            const p = stuStatusMap.get(s.id);
            return p ? { ...s, status: p.status, remark: p.remark, leaveReason: p.leaveReason } : s;
          }),
        };
      });
    }
  }

  public createOrUpdateSubjectClass(params: {
    id?: string;
    className: string;
    subjectName: string;
    teacherId: string;
    schedule?: string;
    room?: string;
    targetStudentIds?: string[];
    actorId: string;
  }) {
    const grade = GRADE_CATALOG.find((g) => g.name === params.className || g.code === params.className);
    const teacher = this.state.users.find(
      (u) => u.role === 'teacher' && u.id.toLowerCase() === params.teacherId.trim().toLowerCase()
    );
    if (!grade || !teacher || !params.subjectName.trim()) return null;

    const cleanSub = params.subjectName.trim();
    const cleanSched = params.schedule?.trim() || '09:00 – 09:45';
    const cleanRoom = params.room?.trim() || `Room ${101 + grade.index}`;
    const validStudentIds = Array.isArray(params.targetStudentIds)
      ? params.targetStudentIds
          .map((s) => s.trim())
          .filter((sid) =>
            this.state.users.some(
              (u) =>
                u.role === 'student' &&
                u.className === grade.name &&
                u.isActive !== false &&
                u.id.toLowerCase() === sid.toLowerCase()
            )
          )
      : undefined;

    let item = params.id
      ? this.state.subjectClasses.find((s) => s.id === params.id)
      : this.state.subjectClasses.find(
          (s) => s.className === grade.name && s.subjectName.toLowerCase() === cleanSub.toLowerCase()
        );

    if (item) {
      item.teacherId = teacher.id;
      item.subjectName = cleanSub;
      item.schedule = cleanSched;
      item.room = cleanRoom;
      item.targetStudentIds = validStudentIds && validStudentIds.length > 0 ? validStudentIds : undefined;
    } else {
      item = {
        id: `SUBJ-${grade.code}-${Date.now().toString(36).slice(-4).toUpperCase()}`,
        className: grade.name,
        sectionCode: grade.code,
        subjectName: cleanSub,
        teacherId: teacher.id,
        schedule: cleanSched,
        room: cleanRoom,
        targetStudentIds: validStudentIds && validStudentIds.length > 0 ? validStudentIds : undefined,
      };
      this.state.subjectClasses.unshift(item);
    }

    const activeEnrolled =
      item.targetStudentIds && item.targetStudentIds.length > 0
        ? item.targetStudentIds.length
        : this.state.users.filter(
            (u) => u.role === 'student' && u.className === grade.name && u.isActive !== false
          ).length;

    this.addAudit({
      category: 'roster',
      badgeLabel: 'Subject Course',
      title: `${grade.name} · ${cleanSub}`,
      target: `${teacher.name} (${activeEnrolled} students enrolled)`,
      actor: `Admin (${params.actorId})`,
      changeSummary: `${cleanSub} assigned to ${teacher.name}`,
      reason: 'Course & subject managed by Admin',
    });

    this.state.notifications.unshift({
      id: `NTF-${Date.now()}-SUB`,
      targetUserId: teacher.id,
      type: 'system',
      title: `Course Assigned · ${cleanSub}`,
      message: `Admin assigned you to teach ${cleanSub} for ${grade.name} (${activeEnrolled} students). Upload syllabus PDFs or links in Courses.`,
      createdAt: `${formatNowTime()} · Today`,
      read: false,
    });
    this.save();
    return { item, enrolledCount: activeEnrolled, teacherName: teacher.name };
  }

  public deleteSubjectClass(subjectId: string, actorId: string) {
    const idx = this.state.subjectClasses.findIndex((s) => s.id === subjectId);
    if (idx === -1) return false;
    const removed = this.state.subjectClasses[idx];
    this.state.subjectClasses.splice(idx, 1);
    this.addAudit({
      category: 'roster',
      badgeLabel: 'Subject Removed',
      title: `Removed ${removed.subjectName}`,
      target: `${removed.className}`,
      actor: `Admin (${actorId})`,
      changeSummary: `Removed ${removed.subjectName} from ${removed.className}`,
      reason: 'Subject schedule updated by Admin',
    });
    this.save();
    return true;
  }

  private toPublicCourseMaterial(m: StoredCourseMaterial): CourseMaterial {
    const { pdfDataUrl, ...rest } = m;
    return {
      ...rest,
      hasPdf: Boolean(pdfDataUrl || m.hasPdf),
    };
  }

  private sanitizeCourseExternalUrl(raw?: string): string | null {
    const trimmed = (raw || '').trim();
    if (!trimmed) return null;
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;
    try {
      const parsed = new URL(withProtocol);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return null;
      }
      return parsed.toString();
    } catch {
      return null;
    }
  }

  public computeTeacherCourseStats(selectedDate?: string): TeacherCourseUploadStat[] {
    const targetDate = this.sanitizeDateKey(selectedDate);
    const materials = this.state.courseMaterials || [];
    const teachers = this.state.users.filter((u) => u.role === 'teacher' && u.isActive !== false);

    return teachers.map((t) => {
      const tidLower = t.id.toLowerCase();
      const assigned = this.state.subjectClasses.filter(
        (sc) => sc.teacherId.toLowerCase() === tidLower
      );
      const assignedClasses = Array.from(new Set(assigned.map((sc) => sc.className)));
      const myMaterials = materials.filter((m) => m.teacherId.toLowerCase() === tidLower);
      const dateUploads = myMaterials.filter((m) => m.uploadDateKey === targetDate);
      const latest = myMaterials[0];
      return {
        teacherId: t.id,
        teacherName: t.name,
        teacherInitials: initialsOf(t.name),
        assignedSubjectsCount: assigned.length,
        assignedClasses,
        uploadsOnSelectedDate: dateUploads.length,
        pdfsOnSelectedDate: dateUploads.filter(
          (m) => m.materialType === 'pdf' || m.materialType === 'doc' || m.materialType === 'ppt'
        ).length,
        linksOnSelectedDate: dateUploads.filter((m) => m.materialType === 'link').length,
        totalUploads: myMaterials.length,
        lastUploadAt: latest?.createdAt,
      };
    });
  }

  public uploadCourseMaterial(params: {
    editId?:string;
    removeAttachment?:boolean;
    subjectClassId: string;
    actorId: string;
    isAdmin: boolean;
    title?: string;
    chapterOrTopic?: string;
    description?: string;
    textContent?: string;
    voiceBullets?: string[];
    isVoiceLog?: boolean;
    materialType?: CourseMaterialType;
    externalUrl?: string;
    pdfDataUrl?: string;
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
  }): { item: CourseMaterial; recipientStudentIds: string[]; teacherName: string } | { error: string } {
    const sc = this.state.subjectClasses.find((s) => s.id === params.subjectClassId);
    if (!sc) {
      return { error: 'Assigned subject course not found. Ask Admin to assign the subject first.' };
    }
    const uploadDateKey = params.uploadDateKey
      ? this.sanitizeDateKey(params.uploadDateKey)
      : getTodayDateKey();
    const isPermanentOwner = sc.teacherId.toLowerCase() === params.actorId.toLowerCase();
    const activeSub = !params.isAdmin && !isPermanentOwner
      ? this.findActiveSubstitutionBetween(sc.teacherId, params.actorId, uploadDateKey)
      : undefined;

    if (!params.isAdmin && !isPermanentOwner && !activeSub) {
      return { error: 'You can only upload course content for subjects assigned to you or currently substituted to you.' };
    }

    const materialTypeRaw: CourseMaterialType =
      params.materialType === 'voice_log' ||
      params.materialType === 'diary' ||
      params.materialType === 'link' ||
      params.materialType === 'notes' ||
      params.materialType === 'photo' ||
      params.materialType === 'assignment'
        ? params.materialType
        : 'voice_log';

    const incomingDataUrl = (params.pdfDataUrl || '').trim();

    let cleanUrl: string | undefined;
    let cleanAttachmentDataUrl: string | undefined;
    let cleanAttachmentFileName: string | undefined;
    let cleanAttachmentSize = 0;
    let cleanMimeType: string | undefined;
    const cleanTextContent = (params.textContent || '').trim() || undefined;
    const rawBullets = Array.isArray(params.voiceBullets)
      ? params.voiceBullets.map((b) => String(b || '').trim().replace(/^[•\-\*]\s*/, '')).filter(Boolean)
      : [];
    const normalizedTextForBullets = cleanTextContent
      ? cleanTextContent.replace(
          /\b(?:point\s*(?:number|no\.?)?\s*\d+|نکتہ\s*نمبر\s*[\d۰-۹]+|پوائنٹ\s*نمبر\s*[\d۰-۹]+|bullet\s*(?:number|no\.?)?\s*\d+)\s*[:\-–.]?\s*/gi,
          '\n• '
        )
      : '';
    const rawDerivedBullets =
      rawBullets.length > 0
        ? rawBullets
        : normalizedTextForBullets
        ? normalizedTextForBullets
            .split(/\r?\n|[۔।;]|(?:\s+and\s+|\s+aur\s+|\s+phir\s+)/i)
            .map((line) => line.trim().replace(/^[•\-\*\d.)]+\s*/, ''))
            .filter(Boolean)
        : [];
    const extractedDiary = materialTypeRaw === 'assignment'
      ? { hasDiary: false, diaryBullets: [] as string[], diaryText: '', lessonBullets: rawDerivedBullets, lessonText: cleanTextContent || '', isPureDiary: false }
      : extractDiaryFromLessonContent(cleanTextContent, rawDerivedBullets, materialTypeRaw === 'diary');
    const derivedBullets = extractedDiary.isPureDiary ? [] : extractedDiary.lessonBullets;
    const hasDiary = extractedDiary.hasDiary;
    const diaryBullets = extractedDiary.diaryBullets;
    const diaryText = extractedDiary.diaryText || undefined;
    const materialType: CourseMaterialType =
      materialTypeRaw === 'assignment'
        ? 'assignment'
        : extractedDiary.isPureDiary
        ? 'diary'
        : materialTypeRaw;
    const isVoiceLog = Boolean(params.isVoiceLog || materialType === 'voice_log' || derivedBullets.length > 0 || hasDiary);

    const chapterClean = params.chapterOrTopic?.trim() || '';
    const fallbackAutoTitle =
      chapterClean ||
      (hasDiary && diaryBullets[0] ? `${sc.subjectName} Diary: ${diaryBullets[0].slice(0, 44)}` : '') ||
      (derivedBullets[0] ? `${sc.subjectName}: ${derivedBullets[0].slice(0, 48)}` : '') ||
      `${sc.subjectName} · ${uploadDateKey}`;
    const cleanTitle = (params.title || '').trim().length >= 2 ? (params.title || '').trim() : fallbackAutoTitle;

    const parseAttachment = (rawData: string, rawName?: string, rawSize?: number, fallbackMime?: string) => {
      const m = /^data:([^;]+);base64,/.exec(rawData);
      if (!m) {
        return { error: 'Please attach a supported file up to 2 MB.' };
      }
      if(rawData.length>2796400||Buffer.byteLength(rawData.slice(m[0].length),'base64')>2097152){
        return {
          error: 'File exceeds 2 MB after compression.',
        };
      }
      const detectedMime = m[1].toLowerCase();
      const fileExt = (rawName || '').toLowerCase();
      const allowedMimes = new Set([
        'application/pdf','application/gzip','text/plain','audio/mpeg',
        'image/jpeg',
        'image/jpg',
        'image/png',
        'image/webp',
        'image/gif',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      ]);
      if(!allowedMimes.has(detectedMime)){
        return { error: 'Unsupported attachment type.' };
      }
      const defaultExt = detectedMime.includes('png') ? 'png' : detectedMime.includes('webp') ? 'webp' : 'jpg';
      const safeName = (rawName || `${cleanTitle}.${defaultExt}`)
        .replace(/[^a-zA-Z0-9._\-\s]/g, '_')
        .slice(0, 120);
      const mime=detectedMime;
      const size =
        typeof rawSize === 'number' && rawSize > 0
          ? rawSize
          : Math.round((rawData.length * 3) / 4);
      return { dataUrl: rawData, fileName: safeName, mime, size };
    };

    if (materialType === 'link') {
      const validated = this.sanitizeCourseExternalUrl(params.externalUrl);
      if (!validated) {
        return { error: 'Please enter a valid http:// or https:// course link.' };
      }
      cleanUrl = validated;
    } else if (materialType === 'voice_log' || materialType === 'diary' || materialType === 'notes' || materialType === 'assignment' || materialType === 'photo') {
      if (params.externalUrl && params.externalUrl.trim()) {
        const validated = this.sanitizeCourseExternalUrl(params.externalUrl);
        if (validated) cleanUrl = validated;
      }
      if (incomingDataUrl) {
        const parsedFile = parseAttachment(
          incomingDataUrl,
          params.pdfFileName,
          params.pdfSizeBytes,
          params.attachmentMimeType
        );
        if ('error' in parsedFile && parsedFile.error) return { error: parsedFile.error };
        cleanAttachmentDataUrl = parsedFile.dataUrl || '';
        cleanAttachmentFileName = parsedFile.fileName || 'photo.jpg';
        cleanAttachmentSize = parsedFile.size ?? 0;
        cleanMimeType = parsedFile.mime || 'image/jpeg';
      }
      if (
        materialType !== 'assignment' &&
        derivedBullets.length === 0 &&
        !hasDiary &&
        !cleanTextContent &&
        !(params.description || '').trim() &&
        !cleanAttachmentDataUrl &&
        !cleanUrl
      ) {
        return { error: 'Please speak/type bullet notes, enter a chapter summary, or attach a photo.' };
      }
    }

    const permTeacher = this.state.users.find(
      (u) => u.id.toLowerCase() === sc.teacherId.toLowerCase()
    );
    const actorUser = this.state.users.find(
      (u) => u.id.toLowerCase() === params.actorId.toLowerCase()
    );
    const effectiveTeacherId = activeSub ? actorUser?.id || params.actorId : sc.teacherId;
    const teacherName = activeSub
      ? actorUser?.name || params.actorId
      : permTeacher?.name || sc.teacherId;
    const accessMode: CoursePdfAccessMode =
      params.pdfAccessMode === 'open_only' ? 'open_only' : 'open_and_download';

    const requestedTargets = Array.isArray(params.targetStudentIds)
      ? params.targetStudentIds
          .map((s) => s.trim())
          .filter((sid) =>
            this.state.users.some(
              (u) =>
                u.role === 'student' &&
                u.className === sc.className &&
                u.isActive !== false &&
                u.id.toLowerCase() === sid.toLowerCase()
            )
          )
      : undefined;

    const finalTargetIds =
      requestedTargets && requestedTargets.length > 0
        ? requestedTargets
        : sc.targetStudentIds && sc.targetStudentIds.length > 0
        ? sc.targetStudentIds
        : undefined;

    const nowTime = resolveSubmissionTime(params.clientLocalTime);
    const previous=this.state.courseMaterials?.find(m=>m.id===params.editId);
    if(params.editId&&(!previous||previous.teacherId!==params.actorId||previous.subjectClassId!==sc.id||!previous.isAssignment||materialType!=='assignment'))
      return {error:'Only the uploading teacher can edit this assignment in its original class.'};
    if(previous?.submissions?.length&&previous.maxMarks!==params.maxMarks)return {error:'Total marks cannot change after submissions.'};
    const materialId=previous?.id||'CRS-'+crypto.randomUUID();

    const offloadToKeyStore = Boolean(cleanAttachmentDataUrl && this.persistence?.saveKey);
    if (offloadToKeyStore && cleanAttachmentDataUrl) {
      this.persistence!.saveKey!(`crs_${materialId}`, cleanAttachmentDataUrl);
    }

    const stored: StoredCourseMaterial = {
      id: materialId,
      subjectClassId: sc.id,
      className: sc.className,
      sectionCode: sc.sectionCode,
      subjectName: sc.subjectName,
      teacherId: effectiveTeacherId,
      teacherName,
      title: cleanTitle,
      chapterOrTopic: chapterClean || undefined,
      description: params.description?.trim() || undefined,
      textContent:
        (derivedBullets.length > 0 ? extractedDiary.lessonText : hasDiary ? diaryText : cleanTextContent) ||
        cleanTextContent ||
        undefined,
      voiceBullets: derivedBullets.length > 0 ? derivedBullets : undefined,
      hasDiary: hasDiary || undefined,
      diaryText,
      diaryBullets: hasDiary ? diaryBullets : undefined,
      isVoiceLog,
      materialType,
      externalUrl: cleanUrl,
      hasPdf: Boolean(cleanAttachmentDataUrl),
      pdfDataUrl: offloadToKeyStore ? undefined : cleanAttachmentDataUrl,
      pdfFileName: cleanAttachmentFileName,
      pdfSizeBytes: cleanAttachmentSize || undefined,
      attachmentMimeType: cleanMimeType,
      photoOriginalMeta: params.photoOriginalMeta,
      pdfAccessMode: accessMode,
      targetStudentIds: finalTargetIds,
      uploadDateKey,
      createdAt: `${nowTime} · ${uploadDateKey}`,
      createdAtMs: Date.now(),
      isSubstitution: Boolean(activeSub),
      substituteForTeacherId: activeSub?.permanentTeacherId,
      substituteForTeacherName: activeSub?.permanentTeacherName,
      isAssignment: Boolean(params.isAssignment || materialType === 'assignment'),
      similarityLimit:Math.min(100,Math.max(0,Math.round(params.similarityLimit??20))),
      aiLimit:Math.min(100,Math.max(0,Math.round(params.aiLimit??30))),
      assignmentDeadline: params.assignmentDeadline,
      allowLateSubmissions: params.allowLateSubmissions !== false,
      latePenaltyPercent: typeof params.latePenaltyPercent === 'number' ? params.latePenaltyPercent : 20,
      maxMarks: typeof params.maxMarks === 'number' && params.maxMarks > 0 ? params.maxMarks : 10,
      submissions: [],
    };

    if (!Array.isArray(this.state.courseMaterials)) {
      this.state.courseMaterials = [];
    }
    if(previous){
      stored.submissions=previous.submissions;
      stored.targetStudentIds=previous.targetStudentIds;
      if(!cleanAttachmentDataUrl&&!params.removeAttachment){
        for(const key of ['pdfDataUrl','hasPdf','pdfFileName','pdfSizeBytes','photoOriginalMeta','attachmentMimeType','textContent','voiceBullets'] as const)
          Object.assign(stored,{[key]:previous[key]});
      }else if(!cleanAttachmentDataUrl)this.persistence?.deleteKey?.('crs_'+materialId);
      Object.assign(previous,stored);
    }else this.state.courseMaterials.unshift(stored);
    this.state.courseMaterials.sort((a, b) => {
      const dateCmp = String(b.uploadDateKey || '').localeCompare(String(a.uploadDateKey || ''));
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAtMs || 0) - (a.createdAtMs || 0);
    });

    const matchingStudents = this.state.users.filter(
      (u) =>
        u.role === 'student' &&
        u.isActive !== false &&
        u.className === sc.className &&
        (!finalTargetIds ||
          finalTargetIds.length === 0 ||
          finalTargetIds.some((id) => id.toLowerCase() === u.id.toLowerCase()))
    );

    const recipientStudentIds = matchingStudents.map((s) => s.id);
    const subTag = activeSub
      ? ` (Substitution today for ${activeSub.permanentTeacherName})`
      : '';
    const typeLabel =
      materialType === 'diary'
        ? "Today's Diary"
        : hasDiary
        ? 'Lesson & Diary'
        : materialType === 'voice_log'
        ? 'Voice Teaching Lesson'
        : materialType === 'notes'
        ? 'Lesson Notes'
        : materialType === 'assignment'
        ? 'Assignment'
        : materialType === 'photo'
        ? 'Photo Attachment'
        : materialType === 'link'
        ? 'Link'
        : 'Study Note';

    this.state.notifications.unshift({
      id: `NTF-${Date.now()}-CRS-ADM`,
      targetUserId: 'admin',
      type: 'system',
      senderRole: params.isAdmin ? 'admin' : 'teacher',
      senderLabel: params.isAdmin ? 'Principal' : teacherName,
      senderId: effectiveTeacherId,
      title: activeSub
        ? `Sub Course Uploaded · ${sc.className} (${sc.subjectName})`
        : `${hasDiary ? "Course & Diary" : "Course"} Uploaded · ${sc.className} (${sc.subjectName})`,
      message: `${teacherName}${subTag} uploaded "${cleanTitle}" (${typeLabel}) on ${uploadDateKey}.`,
      createdAt: `${nowTime} · Today`,
      read: false,
    });

    if (activeSub) {
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-CRS-PERM`,
        targetUserId: activeSub.permanentTeacherId,
        type: 'system',
        senderRole: 'teacher',
        senderLabel: teacherName,
        senderId: effectiveTeacherId,
        title: `Substitute Uploaded Course · ${sc.className}`,
        message: `${teacherName} (your substitute) uploaded "${cleanTitle}" in ${sc.subjectName} for ${uploadDateKey}.`,
        createdAt: `${nowTime} · Today`,
        read: false,
      });
    }

    const lessonSnippet =
      derivedBullets[0]?.slice(0, 70) ||
      (!hasDiary ? cleanTextContent?.split(/\r?\n/)[0]?.replace(/^[•\-\*]\s*/, '').slice(0, 70) : '') ||
      cleanTitle;
    const diarySnippet = diaryBullets[0]?.slice(0, 70) || cleanTitle;
    const hasLessonPart = materialType !== 'diary' && (derivedBullets.length > 0 || !hasDiary);

    for (const st of matchingStudents) {
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-CRS-${st.id}`,
        targetUserId: st.id,
        type: 'system',
        senderRole: 'teacher',
        senderLabel: teacherName,
        senderId: effectiveTeacherId,
        title: activeSub
          ? `Substitution Course · ${sc.subjectName}`
          : materialType === 'diary'
          ? `Today's Diary · ${sc.subjectName} (${sc.className})`
          : hasDiary && hasLessonPart
          ? `Course & Today's Diary · ${sc.subjectName}`
          : `Class Course Update · ${sc.subjectName}`,
        message: activeSub
          ? `Today's substitute teacher ${teacherName} taught "${lessonSnippet}" in ${sc.className}${hasDiary ? ` · Today's Diary: ${diarySnippet}` : ''}.`
          : materialType === 'diary'
          ? `Today's Diary (${sc.subjectName}): ${diarySnippet}. Uploaded by ${teacherName} for parents & students.`
          : hasDiary && hasLessonPart
          ? `Studied in class today: ${lessonSnippet}. Today's Diary: ${diarySnippet}. Uploaded by ${teacherName}.`
          : `Studied in class today (${sc.subjectName}): ${lessonSnippet}. Uploaded by ${teacherName}.`,
        createdAt: `${nowTime} · Today`,
        read: false,
      });
    }

    this.addAudit({
      category: 'roster',
      badgeLabel: activeSub ? 'Sub Course Upload' : `Course ${typeLabel}`,
      title: `${sc.className} · ${sc.subjectName}`,
      target: cleanTitle,
      actor: `${params.isAdmin ? 'Admin' : teacherName}${subTag} (${params.actorId})`,
      changeSummary: `Uploaded ${typeLabel} for ${recipientStudentIds.length} students`,
      reason: `Daily course upload (${uploadDateKey})`,
    });

    this.save();
    return {
      item: this.toPublicCourseMaterial(stored),
      recipientStudentIds,
      teacherName,
    };
  }

  public deleteCourseMaterial(
    materialId: string,
    actorId: string,
    isAdmin: boolean
  ): { ok: true } | { error: string } {
    const list = this.state.courseMaterials || [];
    const idx = list.findIndex((m) => m.id === materialId);
    if (idx === -1) return { error: 'Course material not found.' };
    const m = list[idx];
    const isPermOwner =
      m.substituteForTeacherId && m.substituteForTeacherId.toLowerCase() === actorId.toLowerCase();
    if (!isAdmin && m.teacherId.toLowerCase() !== actorId.toLowerCase() && !isPermOwner) {
      return { error: 'You can only delete your own uploaded course materials.' };
    }
    if (m.hasPdf && this.persistence?.deleteKey) {
      this.persistence.deleteKey(`crs_${m.id}`);
    }
    list.splice(idx, 1);
    this.state.courseMaterials = list;
    this.addAudit({
      category: 'roster',
      badgeLabel: 'Course Removed',
      title: `${m.className} · ${m.subjectName}`,
      target: m.title,
      actor: `${isAdmin ? 'Admin' : m.teacherName} (${actorId})`,
      changeSummary: `Deleted course material "${m.title}"`,
      reason: 'Course content updated',
    });
    this.save();
    return { ok: true };
  }

  public getCourseMaterialFile(
    materialId: string,
    user: StoredUserRecord,
    isDownload: boolean
  ): { buffer: Buffer; fileName: string; mimeType: string } | { error: string; status: number } {
    const m = (this.state.courseMaterials || []).find((c) => c.id === materialId);
    const rawDataUrl =
      m?.pdfDataUrl || (m?.hasPdf && this.persistence?.loadKey ? this.persistence.loadKey(`crs_${m.id}`) : null);
    if (!m || !rawDataUrl) {
      return { error: 'Course attachment not found.', status: 404 };
    }
    if(isCoordinationStaffRole(user.role))return {error:'Course access denied.',status:403};
    if (user.role === 'student') {
      const uidLower = user.id.toLowerCase();
      const inClass = m.className === user.className;
      const inTarget =
        !m.targetStudentIds ||
        m.targetStudentIds.length === 0 ||
        m.targetStudentIds.some((id) => id.toLowerCase() === uidLower);
      if (!inClass || !inTarget) {
        return { error: 'This course file is not assigned to your class.', status: 403 };
      }
      if (isDownload && m.pdfAccessMode === 'open_only') {
        return {
          error: 'This file is set to Open Only by your teacher. Download is disabled.',
          status: 403,
        };
      }
    } else if (user.role === 'teacher') {
      const isOwner =
        m.teacherId.toLowerCase() === user.id.toLowerCase() ||
        (m.substituteForTeacherId && m.substituteForTeacherId.toLowerCase() === user.id.toLowerCase());
      const teachesSubject = this.state.subjectClasses.some(
        (sc) =>
          sc.id === m.subjectClassId &&
          (sc.teacherId.toLowerCase() === user.id.toLowerCase() ||
            Boolean(this.findActiveSubstitutionBetween(sc.teacherId, user.id, getTodayDateKey())))
      );
      if (!isOwner && !teachesSubject) {
        return { error: 'Access denied to this course file.', status: 403 };
      }
    }

    const headerMatch = /^data:([^;]+);base64,/.exec(rawDataUrl);
    const base64Part = rawDataUrl.split(',')[1] || '';
    const buffer = Buffer.from(base64Part, 'base64');
    return {
      buffer,
      fileName: m.pdfFileName || `${m.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`,
      mimeType: m.attachmentMimeType || headerMatch?.[1] || 'application/pdf',
    };
  }

  public submitAssignmentWork(params: {
    materialId: string;
    studentId: string;
    studentName: string;
    submissionText?: string;
    fileUrl?: string;
    fileName?: string;
    photoOriginalMeta?: PhotoOriginalMeta;
    fileMeta?: SubmissionFileMeta;
  }): { submission: AssignmentSubmission } | { error: string } {
    const list = this.state.courseMaterials || [];
    const m = list.find((c) => c.id === params.materialId);
    if (!m) return { error: 'Assignment not found.' };
    let verifiedSha256 = params.fileMeta?.sha256 || '';
    if (params.fileUrl) {
      const fTrim = params.fileUrl.trim();
      const validDataUrl =
        /^data:(?:audio\/mpeg|image\/(?:jpeg|jpg|png|webp)|application\/(?:pdf|gzip|zip|x-zip-compressed|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document)|text\/plain);base64,/i.test(
          fTrim,
        );
      if (!/^https?:\/\//i.test(fTrim)) {
        const b64 = fTrim.split(',')[1] || '';
        const byteLen = Buffer.byteLength(b64, 'base64');
        if (!validDataUrl || fTrim.length > 2_796_400 || byteLen > 2_097_152) {
          return { error: 'Use a supported file (PDF, DOC, DOCX, JPG, PNG, WEBP, ZIP, TXT, MP3) up to 2 MB after compression.' };
        }
        try {
          let rawBuf = Buffer.from(b64, 'base64');
          if (/^data:application\/gzip;base64,/i.test(fTrim)) {
            rawBuf = gunzipSync(rawBuf, { maxOutputLength: 32 * 1024 * 1024 });
          }
          verifiedSha256 = crypto.createHash('sha256').update(rawBuf).digest('hex');
        } catch {
          return { error: 'Could not verify uploaded file integrity. Please retry.' };
        }
      }
    }
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    let isLate = false;
    let penaltyApplied = 0;
    if (m.assignmentDeadline) {
      const deadlineMs = new Date(m.assignmentDeadline).getTime();
      if (!Number.isNaN(deadlineMs) && nowMs > deadlineMs) {
        if (!m.allowLateSubmissions) {
          return { error: 'Submission deadline has passed. Late submissions are not accepted for this assignment.' };
        }
        isLate = true;
        const daysLate = Math.max(1, Math.ceil((nowMs - deadlineMs) / (1000 * 60 * 60 * 24)));
        const penaltyRate = m.latePenaltyPercent ?? 20;
        penaltyApplied = Math.min(100, daysLate * penaltyRate);
      }
    }
    if (!m.submissions) m.submissions = [];
    const existingIdx = m.submissions.findIndex((s) => s.studentId.toLowerCase() === params.studentId.toLowerCase());
    const subId = existingIdx >= 0 ? m.submissions[existingIdx].id : `SUB-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const safeFileMeta: SubmissionFileMeta | undefined = params.fileMeta
      ? {
          fileId: String(params.fileMeta.fileId || `F-${subId}`).slice(0, 48),
          originalName: String(params.fileMeta.originalName || params.fileName || 'submission').slice(0, 180),
          mimeType: String(params.fileMeta.mimeType || 'application/octet-stream').slice(0, 120),
          originalSizeBytes: Math.max(0, Number(params.fileMeta.originalSizeBytes) || 0),
          compressedSizeBytes: Math.max(0, Number(params.fileMeta.compressedSizeBytes) || 0),
          compressionRatio: Number(params.fileMeta.compressionRatio) || 1,
          sha256: verifiedSha256 || String(params.fileMeta.sha256 || '').slice(0, 80),
          isLosslessCompressed: params.fileMeta.isLosslessCompressed !== false,
          ownerId: params.studentId,
          assignmentId: m.id,
          uploadedAt: nowIso,
          downloadCount: 0,
          previewDataUrl:
            typeof params.fileMeta.previewDataUrl === 'string' &&
            params.fileMeta.previewDataUrl.startsWith('data:image/') &&
            params.fileMeta.previewDataUrl.length < 180_000
              ? params.fileMeta.previewDataUrl
              : undefined,
        }
      : undefined;

    const newSub: AssignmentSubmission = {
      id: subId,
      assignmentId: m.id,
      studentId: params.studentId,
      studentName: params.studentName,
      submittedAt: nowIso,
      fileUrl: params.fileUrl,
      fileName: params.fileName || safeFileMeta?.originalName,
      photoOriginalMeta: params.photoOriginalMeta,
      fileMeta: safeFileMeta,
      submissionText: params.submissionText,
      totalMarks: m.maxMarks || 10,
      isLate,
      penaltyApplied,
      status: 'Submitted',
      checkingStatus: 'pending',
    };
    if (existingIdx >= 0) {
      m.submissions[existingIdx] = newSub;
    } else {
      m.submissions.push(newSub);
    }
    this.save();
    return { submission: newSub };
  }

  public getSubmissionFile(
    materialId: string,
    submissionId: string,
    user: StoredUserRecord,
    incrementDownload = false,
  ):
    | { buffer: Buffer; fileName: string; mimeType: string; sha256: string; isLosslessCompressed: boolean }
    | { error: string; status: number } {
    const m = (this.state.courseMaterials || []).find((c) => c.id === materialId);
    if (!m || !m.submissions) return { error: 'Submission not found.', status: 404 };
    const sub = m.submissions.find((s) => s.id === submissionId);
    if (!sub || !sub.fileUrl || !sub.fileUrl.startsWith('data:')) {
      return { error: 'No stored file found for this submission.', status: 404 };
    }
    // Strict access control: student can ONLY download their own submission; teachers/admin see campus submissions
    if (user.role === 'student' && sub.studentId.toLowerCase() !== user.id.toLowerCase()) {
      return { error: 'Forbidden: you can only access your own submissions.', status: 403 };
    }
    if (
      user.role !== 'admin' &&
      user.role !== 'teacher' &&
      user.role !== 'student'
    ) {
      return { error: 'Forbidden.', status: 403 };
    }
    const header = /^data:([^;,]+);base64,/i.exec(sub.fileUrl);
    const storedMime = (header?.[1] || 'application/octet-stream').toLowerCase();
    const b64 = sub.fileUrl.split(',')[1] || '';
    let buffer: Buffer;
    try {
      buffer = Buffer.from(b64, 'base64');
      if (storedMime === 'application/gzip') {
        buffer = gunzipSync(buffer, { maxOutputLength: 32 * 1024 * 1024 });
      }
    } catch {
      return { error: 'Stored file could not be decompressed safely.', status: 500 };
    }
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    if (incrementDownload && sub.fileMeta) {
      sub.fileMeta.downloadCount = (sub.fileMeta.downloadCount || 0) + 1;
      this.save();
    }
    return {
      buffer,
      fileName: sub.fileMeta?.originalName || sub.fileName || 'submission',
      mimeType: sub.fileMeta?.mimeType || (storedMime === 'application/gzip' ? 'application/octet-stream' : storedMime),
      sha256,
      isLosslessCompressed: sub.fileMeta?.isLosslessCompressed !== false,
    };
  }

  public saveAssignmentCheckingDraft(params: {
    materialId: string;
    submissionId: string;
    actorName: string;
    marksObtained?: number;
    teacherFeedback?: string;
    improvementSuggestions?: string;
    questionMarks?: QuestionMarkItem[];
    annotations?: CheckingAnnotation[];
    annotatedFileUrl?: string;
    aiAssistSummary?: string;
  }): { submission: AssignmentSubmission } | { error: string } {
    const m = (this.state.courseMaterials || []).find((c) => c.id === params.materialId);
    if (!m || !m.submissions) return { error: 'Assignment or submission not found.' };
    const sub = m.submissions.find((s) => s.id === params.submissionId);
    if (!sub) return { error: 'Submission not found.' };
    const maxM = Math.max(1, m.maxMarks || 100);
    if (typeof params.marksObtained === 'number' && Number.isFinite(params.marksObtained)) {
      sub.marksObtained = Math.max(0, Math.min(maxM, Math.round(params.marksObtained * 2) / 2));
    }
    if (typeof params.teacherFeedback === 'string') {
      sub.teacherFeedback = params.teacherFeedback.trim().slice(0, 2000);
    }
    if (typeof params.improvementSuggestions === 'string') {
      sub.improvementSuggestions = params.improvementSuggestions.trim().slice(0, 2000);
    }
    if (Array.isArray(params.questionMarks)) {
      sub.questionMarks = params.questionMarks.slice(0, 40).map((q, i) => ({
        id: String(q.id || `Q${i + 1}`).slice(0, 24),
        label: String(q.label || `Q${i + 1}`).slice(0, 120),
        questionWrittenCorrectly: typeof q.questionWrittenCorrectly === 'boolean' ? q.questionWrittenCorrectly : null,
        status:
          q.status === 'correct' || q.status === 'partial' || q.status === 'incorrect'
            ? q.status
            : 'ungraded',
        maxMarks: Math.max(0.5, Number(q.maxMarks) || 1),
        obtainedMarks: Math.max(0, Math.min(Math.max(0.5, Number(q.maxMarks) || 1), Math.round((Number(q.obtainedMarks) || 0) * 2) / 2)),
        feedback: q.feedback ? String(q.feedback).slice(0, 600) : '',
        answerExcerpt: q.answerExcerpt ? String(q.answerExcerpt).slice(0, 300) : '',
      }));
      if (sub.questionMarks.length > 0 && typeof params.marksObtained !== 'number') {
        sub.marksObtained = Math.min(maxM, Math.round(sub.questionMarks.reduce((s, q) => s + q.obtainedMarks, 0) * 2) / 2);
      }
    }
    if (Array.isArray(params.annotations)) {
      sub.annotations = params.annotations.slice(0, 250);
    }
    if (
      typeof params.annotatedFileUrl === 'string' &&
      params.annotatedFileUrl.startsWith('data:image/') &&
      params.annotatedFileUrl.length <= 1_400_000
    ) {
      sub.annotatedFileUrl = params.annotatedFileUrl;
    }
    if (typeof params.aiAssistSummary === 'string') {
      sub.aiAssistSummary = params.aiAssistSummary.slice(0, 1000);
    }
    if (sub.status !== 'Graded') {
      sub.checkingStatus = 'draft';
    }
    if (!sub.checkingHistory) sub.checkingHistory = [];
    sub.checkingHistory.unshift({
      at: new Date().toISOString(),
      actor: params.actorName,
      action: 'draft_saved',
      summary: `Saved draft (${sub.marksObtained ?? 0}/${maxM})`,
    });
    sub.checkingHistory = sub.checkingHistory.slice(0, 25);
    this.save();
    return { submission: sub };
  }

  public gradeAssignmentSubmission(params: {
    materialId: string;
    submissionId: string;
    marksObtained: number;
    teacherFeedback?: string;
    improvementSuggestions?: string;
    annotatedFileUrl?: string;
    questionMarks?: QuestionMarkItem[];
    annotations?: CheckingAnnotation[];
    actorName?: string;
    sendToStudent?: boolean;
  }): { submission: AssignmentSubmission } | { error: string } {
    const list = this.state.courseMaterials || [];
    const m = list.find((c) => c.id === params.materialId);
    if (!m || !m.submissions) return { error: 'Assignment or submissions not found.' };
    const sub = m.submissions.find((s) => s.id === params.submissionId);
    if (!sub) return { error: 'Submission not found.' };
    const maxM = Math.max(1, m.maxMarks || 100);
    const wasGraded = sub.status === 'Graded';
    if (Array.isArray(params.questionMarks) && params.questionMarks.length > 0) {
      sub.questionMarks = params.questionMarks.slice(0, 40).map((q, i) => ({
        id: String(q.id || `Q${i + 1}`).slice(0, 24),
        label: String(q.label || `Q${i + 1}`).slice(0, 120),
        questionWrittenCorrectly: typeof q.questionWrittenCorrectly === 'boolean' ? q.questionWrittenCorrectly : null,
        status:
          q.status === 'correct' || q.status === 'partial' || q.status === 'incorrect'
            ? q.status
            : 'ungraded',
        maxMarks: Math.max(0.5, Number(q.maxMarks) || 1),
        obtainedMarks: Math.max(0, Math.min(Math.max(0.5, Number(q.maxMarks) || 1), Math.round((Number(q.obtainedMarks) || 0) * 2) / 2)),
        feedback: q.feedback ? String(q.feedback).slice(0, 600) : '',
        answerExcerpt: q.answerExcerpt ? String(q.answerExcerpt).slice(0, 300) : '',
      }));
    }
    if (Array.isArray(params.annotations)) {
      sub.annotations = params.annotations.slice(0, 250);
    }
    sub.marksObtained = Math.max(0, Math.min(maxM, Math.round(params.marksObtained * 2) / 2));
    sub.status = 'Graded';
    sub.checkingStatus = 'completed';
    if (typeof params.teacherFeedback === 'string' && params.teacherFeedback.trim()) {
      sub.teacherFeedback = params.teacherFeedback.trim();
    }
    if (typeof params.improvementSuggestions === 'string') {
      sub.improvementSuggestions = params.improvementSuggestions.trim().slice(0, 2000);
    }
    if (
      typeof params.annotatedFileUrl === 'string' &&
      params.annotatedFileUrl.startsWith('data:image/') &&
      params.annotatedFileUrl.length <= 1_400_000
    ) {
      sub.annotatedFileUrl = params.annotatedFileUrl;
    }
    const nowIso = new Date().toISOString();
    sub.publishedToStudentAt = nowIso;
    if (!sub.checkingHistory) sub.checkingHistory = [];
    sub.checkingHistory.unshift({
      at: nowIso,
      actor: params.actorName || 'Teacher',
      action: wasGraded ? 'updated' : 'published',
      summary: `${wasGraded ? 'Updated' : 'Published'} grade: ${sub.marksObtained}/${maxM}`,
    });
    sub.checkingHistory = sub.checkingHistory.slice(0, 25);

    if (sub.studentId && params.sendToStudent !== false) {
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        targetUserId: sub.studentId,
        type: 'exam',
        title: `Checked Result Published · ${m.title}`,
        message: `${m.subjectName}: ${sub.marksObtained}/${m.maxMarks || 10} Marks${sub.teacherFeedback ? ` — ${sub.teacherFeedback.slice(0, 120)}` : ''}`,
        createdAt: `${formatNowTime()} · Today`,
        read: false,
      });
      this.state.notifications = this.state.notifications.slice(0, 500);
    }
    this.save();
    return { submission: sub };
  }

  public getTestSeriesSchedules(): TestSeriesSchedule[] {
    return Array.isArray(this.state.testSeriesSchedules)
      ? [...this.state.testSeriesSchedules].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : [];
  }

  public getTestSeriesSchedulesForTeacher(teacherId: string): TestSeriesSchedule[] {
    const uid = teacherId.toLowerCase();
    const myClasses = new Set(
      this.state.subjectClasses
        .filter((s) => (s.teacherId || '').toLowerCase() === uid)
        .map((s) => s.className.toLowerCase()),
    );
    const alloc = this.state.teacherAllocations.find((a) => a.teacherId.toLowerCase() === uid);
    for (const sec of alloc?.assignedSectionCodes || []) {
      const cls = this.state.classes.find((c) => c.code === sec || c.gradeLabel.toLowerCase() === sec.toLowerCase());
      if (cls) myClasses.add(cls.gradeLabel.toLowerCase());
    }
    return this.getTestSeriesSchedules().filter(
      (ts) =>
        ts.createdBy.toLowerCase() === uid ||
        ts.className === 'ALL' ||
        myClasses.has(ts.className.toLowerCase()) ||
        ts.slots.some((sl) => (sl.teacherId || '').toLowerCase() === uid),
    );
  }

  public getTestSeriesSchedulesForStudent(user: StoredUserRecord): TestSeriesSchedule[] {
    const cls = (user.className || '').trim().toLowerCase();
    return this.getTestSeriesSchedules().filter(
      (ts) => ts.className === 'ALL' || ts.className.trim().toLowerCase() === cls,
    );
  }

  public createTestSeriesSchedule(params: {
    title: string;
    className: string;
    sectionCode?: string;
    startDate: string;
    endDate: string;
    periodLabel?: string;
    slots: TestSeriesSlot[];
    createdBy: string;
    createdByName?: string;
  }): { schedule: TestSeriesSchedule; notifiedTeachers: number; notifiedStudents: number } | { error: string } {
    const title = params.title.trim();
    const className = params.className.trim();
    if (!title || !className || !params.startDate || !params.endDate) {
      return { error: 'Title, class, start date, and end date are required.' };
    }
    if (params.endDate < params.startDate) {
      return { error: 'End date must be on or after the start date.' };
    }
    const cleanSlots: TestSeriesSlot[] = (params.slots || [])
      .filter((s) => s && s.dayOfWeek && s.subjectName?.trim())
      .slice(0, 12)
      .map((s) => ({
        dayOfWeek: String(s.dayOfWeek).trim().slice(0, 16),
        subjectName: String(s.subjectName).trim().slice(0, 60),
        teacherId: s.teacherId ? String(s.teacherId).trim() : undefined,
        teacherName: s.teacherName ? String(s.teacherName).trim() : undefined,
        periodLabel: String(s.periodLabel || params.periodLabel || '1st Period').trim().slice(0, 40),
        syllabusNote: s.syllabusNote ? String(s.syllabusNote).trim().slice(0, 200) : undefined,
      }));
    if (cleanSlots.length === 0) {
      return { error: 'Add at least one weekly subject slot for the test series.' };
    }
    const nowIso = new Date().toISOString();
    const schedule: TestSeriesSchedule = {
      id: `TS-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      title: title.slice(0, 120),
      className,
      sectionCode: params.sectionCode?.trim() || undefined,
      startDate: params.startDate,
      endDate: params.endDate,
      periodLabel: (params.periodLabel || '1st Period (Weekly)').trim().slice(0, 50),
      slots: cleanSlots,
      createdBy: params.createdBy,
      createdByName: params.createdByName,
      createdAt: nowIso,
      notifiedAt: nowIso,
    };
    if (!Array.isArray(this.state.testSeriesSchedules)) {
      this.state.testSeriesSchedules = [];
    }
    this.state.testSeriesSchedules.unshift(schedule);

    // Notify BOTH teachers & students of this class immediately!
    const clsLower = className.toLowerCase();
    const students = this.state.users.filter(
      (u) =>
        u.role === 'student' &&
        u.isActive !== false &&
        (className === 'ALL' || (u.className || '').trim().toLowerCase() === clsLower),
    );
    const teachers = this.state.users.filter((u) => u.role === 'teacher' && u.isActive !== false);
    const summaryLine = cleanSlots.map((s) => `${s.dayOfWeek}: ${s.subjectName} (${s.periodLabel})`).join(' · ');
    const nowLabel = `${formatNowTime()} · Today`;

    for (const st of students) {
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        targetUserId: st.id,
        type: 'exam',
        title: `Test Series Schedule · ${schedule.title}`,
        message: `${className} Test Series starts ${schedule.startDate} till ${schedule.endDate} in ${schedule.periodLabel}. ${summaryLine}`,
        createdAt: nowLabel,
        read: false,
      });
    }
    for (const tc of teachers) {
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        targetUserId: tc.id,
        type: 'exam',
        title: `Test Series Published · ${className}`,
        message: `"${schedule.title}" (${schedule.startDate} to ${schedule.endDate}) — ${schedule.periodLabel}: ${summaryLine}`,
        createdAt: nowLabel,
        read: false,
      });
    }
    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
    return { schedule, notifiedTeachers: teachers.length, notifiedStudents: students.length };
  }

  public deleteTestSeriesSchedule(id: string): boolean {
    if (!Array.isArray(this.state.testSeriesSchedules)) return false;
    const before = this.state.testSeriesSchedules.length;
    this.state.testSeriesSchedules = this.state.testSeriesSchedules.filter((s) => s.id !== id);
    if (this.state.testSeriesSchedules.length !== before) {
      this.save();
      return true;
    }
    return false;
  }

  public generateNextSchoolUserId(role: 'student' | 'teacher'): string {
    const prefix = deriveSchoolPrefix(this.state.schoolName, this.state.schoolCode);
    const initial = (prefix.replace(/[^a-zA-Z]/g, '').charAt(0) || 'S').toUpperCase();
    const roleLetter = role === 'teacher' ? 'T' : 'S';
    const tag = role === 'teacher' ? 'TCH' : 'STD';
    const re = new RegExp(`^(?:${initial}${roleLetter}|(?:${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})?(?:${tag}|teacher))(\\d+)$`, 'i');
    let maxSeq = 0;
    const usedIds = new Set(this.state.users.map((u) => u.id.toLowerCase()));
    for (const u of this.state.users) {
      if (u.role !== role) continue;
      const m = re.exec(u.id.trim());
      if (m) {
        const n = parseInt(m[1], 10);
        if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
      }
    }
    let nextSeq = maxSeq + 1;
    let candidate = formatSchoolUserId(prefix, role, nextSeq);
    while (usedIds.has(candidate.toLowerCase())) {
      nextSeq++;
      candidate = formatSchoolUserId(prefix, role, nextSeq);
    }
    return candidate;
  }

  public formatNumericOrCustomId(role: 'student' | 'teacher', rawInput?: string): string {
    const rawId = (rawInput || '').trim();
    if (!rawId) return this.generateNextSchoolUserId(role);
    const numericMatch = /^\d{1,5}$/.exec(rawId);
    if (numericMatch) {
      const prefix = deriveSchoolPrefix(this.state.schoolName, this.state.schoolCode);
      const seq = Math.max(1, parseInt(rawId, 10));
      return formatSchoolUserId(prefix, role, seq);
    }
    return rawId;
  }

  public provisionOrUpdateUser(params: {
    id?: string;
    role: 'student' | 'teacher';
    name?: string;
    className: string;
    password?: string;
    subject?: string;
    guardianName?: string;
    guardianContact?: string;
    actorId: string;
  }): { user: ProvisionedUser; issuedPassword?: string } {
    const trimmedId = this.formatNumericOrCustomId(params.role, params.id);
    const existing = this.state.users.find((u) => u.id.toLowerCase() === trimmedId.toLowerCase());
    const gradeEntry = GRADE_CATALOG.find((g) => g.name === params.className);
    const sectionCode =
      params.role === 'teacher'
        ? gradeEntry?.code || 'GEN'
        : `${gradeEntry?.code || 'NUR'}-A`;

    const cleanInputName = (params.name || '').trim();
    const resolvedName =
      cleanInputName.length > 0
        ? cleanInputName
        : existing?.name || `${params.role === 'teacher' ? 'Teacher' : 'Student'} ${trimmedId}`;

    const issuedPassword =
      params.password && params.password.trim().length > 0
        ? params.password.trim()
        : existing?.visiblePassword || DEFAULT_RELATIVE_PASSWORD;

    if (existing) {
      if (cleanInputName.length > 0) existing.name = cleanInputName;
      existing.role = params.role;
      existing.className = params.role === 'teacher' ? 'Faculty' : params.className;
      existing.sectionCode = sectionCode;
      existing.isActive = true;
      if (params.subject !== undefined) existing.subject = params.subject.trim();
      if (params.guardianName !== undefined) existing.guardianName = params.guardianName.trim();
      if (params.guardianContact !== undefined) existing.guardianContact = params.guardianContact.trim();
      if (issuedPassword) {
        existing.passwordHash = hashPassword(issuedPassword);
        existing.visiblePassword = issuedPassword;
      }
      this.syncClassRosterForGrade(existing.className);
      this.syncTeacherAllocationEntry(existing);
      this.addAudit({
        category: 'roster',
        badgeLabel: 'Active User Issued',
        title: `Active Login Issued (${existing.id})`,
        target: `${existing.name} (${existing.id})`,
        actor: `Admin (${params.actorId})`,
        changeSummary: `${existing.role} · ${existing.className} · Active`,
        reason: 'Issued & activated by Admin',
      });
      this.save();
      return { user: this.toPublicUser(existing, true), issuedPassword };
    }

    const finalPassword = issuedPassword || DEFAULT_RELATIVE_PASSWORD;
    const created: StoredUserRecord = {
      id: trimmedId,
      role: params.role,
      name: resolvedName,
      className: params.role === 'teacher' ? 'Faculty' : params.className,
      sectionCode,
      subject: params.subject?.trim(),
      subjectDetails: params.role === 'teacher' ? `${params.subject?.trim() || 'General'} Instructor` : undefined,
      bio: params.role === 'teacher' ? 'Faculty member at campus.' : undefined,
      guardianName: params.guardianName?.trim() || 'Parent / Guardian',
      guardianContact: params.guardianContact?.trim() || '',
      passwordHash: hashPassword(finalPassword),
      visiblePassword: finalPassword,
      isActive: true,
      mustSetupProfile: params.role === 'student' || params.role === 'teacher',
      previousIds: [],
    };
    this.state.users.push(created);
    this.syncClassRosterForGrade(created.className);
    this.syncTeacherAllocationEntry(created);
    if (created.role === 'teacher') {
      this.autoAssignNewTeacherToOpenSlot(created.id, params.actorId);
    }
    this.addAudit({
      category: 'roster',
      badgeLabel: 'New Active User',
      title: `Active ${created.role} Created`,
      target: `${created.name} (${created.id})`,
      actor: `Admin (${params.actorId})`,
      changeSummary: `Assigned to ${created.className} · Active`,
      reason: 'Created & activated by Admin',
    });
    this.save();
    return { user: this.toPublicUser(created, true), issuedPassword: finalPassword };
  }

  public provisionBulkUsers(params: {
    role: 'student' | 'teacher';
    className: string;
    count: number;
    startingNumber?: number;
    password?: string;
    actorId: string;
  }): { createdCount: number; users: ProvisionedUser[]; issuedPassword: string; classesSummary?: string[] } {
    const safeCount = Math.max(1, Math.min(500, Math.round(params.count)));
    const finalPassword =
      params.password && params.password.trim().length >= 4
        ? params.password.trim()
        : DEFAULT_RELATIVE_PASSWORD;
    const prefix = deriveSchoolPrefix(this.state.schoolName, this.state.schoolCode);
    const existingIdsLower = new Set(this.state.users.map((u) => u.id.toLowerCase()));
    const pwdHash = hashPassword(finalPassword);
    const createdUsers: ProvisionedUser[] = [];
    const classesSummary: string[] = [];

    const createForGrade = (gradeName: string, qty: number, forceStart?: number) => {
      const { start, end, entry } = getGradeBlockBounds(gradeName);
      const resolvedClass = entry.name;
      const sectionCode = `${entry.code}-A`;
      // Deterministic 100-block allocation per grade (PG: 001-099, Nursery: 100-199, Prep: 200-299, Class 1: 300-399, ...)
      let nextSeq = forceStart && forceStart > 0 ? Math.round(forceStart) : start;
      const blockCreated: ProvisionedUser[] = [];
      for (let i = 0; i < qty; i++) {
        // Stay inside this grade's 100-slot band until exhausted, then overflow cleanly above existing IDs
        let candidateId = formatSchoolUserId(prefix, 'student', nextSeq);
        while (existingIdsLower.has(candidateId.toLowerCase())) {
          nextSeq++;
          if (nextSeq > end && !forceStart) {
            // Find next free slot starting from block end+1 if class exceeds 100 students
            while (existingIdsLower.has(formatSchoolUserId(prefix, 'student', nextSeq).toLowerCase())) {
              nextSeq++;
            }
          }
          candidateId = formatSchoolUserId(prefix, 'student', nextSeq);
        }
        nextSeq++;
        existingIdsLower.add(candidateId.toLowerCase());
        const record: StoredUserRecord = {
          id: candidateId,
          role: 'student',
          name: `Student ${candidateId}`,
          className: resolvedClass,
          sectionCode,
          guardianName: 'Parent / Guardian',
          guardianContact: '',
          passwordHash: pwdHash,
          visiblePassword: finalPassword,
          isActive: true,
          mustSetupProfile: true,
          previousIds: [],
        };
        this.state.users.push(record);
        const pub = this.toPublicUser(record, true);
        createdUsers.push(pub);
        blockCreated.push(pub);
      }
      this.syncClassRosterForGrade(resolvedClass);
      if (blockCreated.length > 0) {
        classesSummary.push(`${resolvedClass} (${blockCreated[0].id}–${blockCreated[blockCreated.length - 1].id})`);
      }
    };

    if (params.role === 'teacher') {
      const gradeEntry = GRADE_CATALOG.find((g) => g.name === params.className);
      const sectionCode = gradeEntry?.code || 'GEN';
      let nextSeq =
        params.startingNumber && params.startingNumber > 0
          ? Math.round(params.startingNumber)
          : 1;
      if (!params.startingNumber || params.startingNumber <= 0) {
        for (const u of this.state.users) {
          if (u.role !== 'teacher') continue;
          const m = /(\d+)$/.exec(u.id);
          if (m) {
            const n = parseInt(m[1], 10);
            if (n >= nextSeq) nextSeq = n + 1;
          }
        }
      }
      for (let i = 0; i < safeCount; i++) {
        let candidateId = formatSchoolUserId(prefix, 'teacher', nextSeq);
        while (existingIdsLower.has(candidateId.toLowerCase())) {
          nextSeq++;
          candidateId = formatSchoolUserId(prefix, 'teacher', nextSeq);
        }
        nextSeq++;
        existingIdsLower.add(candidateId.toLowerCase());
        const record: StoredUserRecord = {
          id: candidateId,
          role: 'teacher',
          name: `Teacher ${candidateId}`,
          className: 'Faculty',
          sectionCode,
          subjectDetails: 'Faculty Instructor',
          bio: 'Faculty member at campus.',
          guardianName: 'Parent / Guardian',
          guardianContact: '',
          passwordHash: pwdHash,
          visiblePassword: finalPassword,
          isActive: true,
          mustSetupProfile: true,
          previousIds: [],
        };
        this.state.users.push(record);
        this.syncTeacherAllocationEntry(record);
        this.autoAssignNewTeacherToOpenSlot(record.id, params.actorId);
        createdUsers.push(this.toPublicUser(record, true));
      }
      this.syncClassRosterForGrade('Faculty');
    } else if (params.className === 'ALL') {
      const perClassCount = Math.max(1, Math.min(99, safeCount));
      for (const grade of GRADE_CATALOG) {
        createForGrade(grade.name, perClassCount);
      }
    } else {
      createForGrade(params.className || 'Nursery', safeCount, params.startingNumber);
    }

    const targetLabel =
      params.role === 'teacher'
        ? `Faculty (${createdUsers[0]?.id} – ${createdUsers[createdUsers.length - 1]?.id})`
        : params.className === 'ALL'
          ? `All Classes (${GRADE_CATALOG.length} grades, ${Math.min(99, safeCount)}/class)`
          : `${params.className} (${createdUsers[0]?.id} – ${createdUsers[createdUsers.length - 1]?.id})`;

    this.addAudit({
      category: 'roster',
      badgeLabel: 'Bulk Auto-IDs',
      title: `${createdUsers.length} ${params.role === 'teacher' ? 'Teacher' : 'Student'} IDs Created`,
      target: targetLabel,
      actor: `Admin (${params.actorId})`,
      changeSummary: `${createdUsers.length} IDs · 100-block grade numbering · Password: ${finalPassword}`,
      reason: 'Automated class/batch ID generation by Admin',
    });
    this.save();

    return {
      createdCount: createdUsers.length,
      users: createdUsers,
      issuedPassword: finalPassword,
      classesSummary,
    };
  }

  public resetUserPassword(userId: string, customPassword: string | undefined, actorId: string) {
    const user = this.state.users.find((u) => u.id.toLowerCase() === userId.toLowerCase());
    if (!user || user.role === 'admin') return null;
    const issuedPassword =
      customPassword && customPassword.trim().length >= 4
        ? customPassword.trim()
        : DEFAULT_RELATIVE_PASSWORD;
    user.passwordHash = hashPassword(issuedPassword);
    user.visiblePassword = issuedPassword;
    user.isActive = true;
    this.syncClassRosterForGrade(user.className);
    this.addAudit({
      category: 'roster',
      badgeLabel: 'Password Reset',
      title: `Password Updated (${user.id})`,
      target: `${user.name || user.id} (${user.id})`,
      actor: `Admin (${actorId})`,
      changeSummary: `Password changed by Admin`,
      reason: 'Admin updated user password',
    });
    this.save();
    return { user: this.toPublicUser(user, true), issuedPassword };
  }

  public resetUserAccount(userId: string, actorId: string) {
    const user = this.state.users.find((u) => u.id.toLowerCase() === userId.toLowerCase());
    if (!user || user.role === 'admin') return null;
    const oldName = user.name || user.id;
    user.name = '';
    user.nickname = undefined;
    user.bio = undefined;
    user.passwordHash = getDefaultPrehash();
    user.visiblePassword = DEFAULT_RELATIVE_PASSWORD;
    user.isActive = false;
    user.feePortalLocked = false;
    user.feeLockReason = undefined;
    this.syncClassRosterForGrade(user.className);
    this.addAudit({
      category: 'roster',
      badgeLabel: 'Account Reset & Deactivated',
      title: `Reset & Cleared (${user.id})`,
      target: `${oldName} → Blank / Non-Active`,
      actor: `Admin (${actorId})`,
      changeSummary: `Previous name "${oldName}" erased, password reset to ${DEFAULT_RELATIVE_PASSWORD}, moved to Non-Active Users`,
      reason: 'Full account reset by Admin',
    });
    this.save();
    return { user: this.toPublicUser(user, true), issuedPassword: DEFAULT_RELATIVE_PASSWORD, oldName };
  }

  public toggleUserActive(userId: string, actorId: string, nextActive?: boolean) {
    const user = this.state.users.find((u) => u.id.toLowerCase() === userId.toLowerCase());
    if (!user || user.role === 'admin') return null;
    const currentlyVerified = Boolean(user.isActive !== false && !user.mustSetupProfile);
    const resolved = nextActive !== undefined ? Boolean(nextActive) : !currentlyVerified;
    user.isActive = resolved;
    if (resolved) {
      user.mustSetupProfile = false;
    }
    this.syncClassRosterForGrade(user.className);
    this.addAudit({
      category: 'roster',
      badgeLabel: resolved ? 'Account Verified' : 'Account Deactivated',
      title: `${user.id} (${resolved ? 'Active Verified' : 'Non-Active'})`,
      target: `${user.name || user.id}`,
      actor: `Admin (${actorId})`,
      changeSummary: `Status changed to ${resolved ? 'Active Verified' : 'Non-Active / Pending'}`,
      reason: 'User verification toggled by Admin',
    });
    this.save();
    return { user: this.toPublicUser(user, true) };
  }

  public deleteSingleUser(userId: string, actorId: string): { deletedUser: ProvisionedUser } | { error: string } {
    const lower = userId.trim().toLowerCase();
    const idx = this.state.users.findIndex((u) => u.id.toLowerCase() === lower);
    if (idx === -1) return { error: 'User not found.' };
    const target = this.state.users[idx];
    if (target.role === 'admin') {
      return { error: 'Principal / Admin account cannot be deleted.' };
    }
    const deletedSnapshot = this.toPublicUser(target, false);
    this.state.users.splice(idx, 1);

    if (target.role === 'student') {
      this.syncClassRosterForGrade(target.className);
    } else if (target.role === 'teacher') {
      this.state.teacherAllocations = this.state.teacherAllocations.filter(
        (a) => a.teacherId.toLowerCase() !== lower
      );
      const vacate = (list: ClassSection[]) => {
        list.forEach((cls) => {
          if (cls.teacherId.toLowerCase() === lower) {
            cls.teacherId = '';
            cls.teacherName = 'Unassigned';
            cls.teacherCode = 'UNASSIGNED';
          }
        });
      };
      vacate(this.state.classes);
      Object.values(this.state.attendanceByDate).forEach(vacate);
      if (Array.isArray(this.state.enabledSections)) {
        this.state.enabledSections.forEach((sec) => {
          if (sec.teacherId.toLowerCase() === lower) {
            sec.teacherId = '';
            sec.teacherName = 'Unassigned';
          }
        });
      }
      if (Array.isArray(this.state.timetableSlots)) {
        this.state.timetableSlots.forEach((slot) => {
          if (slot.teacherId.toLowerCase() === lower) {
            slot.teacherId = '';
            slot.teacherName = 'Unassigned';
          }
        });
      }
      this.state.subjectClasses = this.state.subjectClasses.filter(
        (sc) => sc.teacherId.toLowerCase() !== lower
      );
      this.state.freePoolTeacherIds = (this.state.freePoolTeacherIds || []).filter(
        (id) => id.toLowerCase() !== lower
      );
    }

    for (const [tok, sess] of Object.entries(this.state.sessions)) {
      if (sess.userId.toLowerCase() === lower) delete this.state.sessions[tok];
    }
    for (const [devId, b] of Object.entries(this.state.deviceBindings)) {
      if (b.userId.toLowerCase() === lower) delete this.state.deviceBindings[devId];
    }
    this.state.notifications = this.state.notifications.filter(
      (n) => n.targetUserId.toLowerCase() !== lower
    );

    this.addAudit({
      category: 'roster',
      badgeLabel: 'Account Deleted',
      title: `Removed ${deletedSnapshot.role} (${deletedSnapshot.id})`,
      target: `${deletedSnapshot.name || deletedSnapshot.id}`,
      actor: `Admin (${actorId})`,
      changeSummary: `Permanently removed user ${deletedSnapshot.id} from ${deletedSnapshot.className}`,
      reason: 'Deleted by School Admin',
    });
    this.save();
    return { deletedUser: deletedSnapshot };
  }

  public purgeClassStudents(className: string, actorId: string): { removedCount: number; className: string } | { error: string } {
    const cleanGrade = className.trim();
    const grade = GRADE_CATALOG.find(
      (g) => g.name.toLowerCase() === cleanGrade.toLowerCase() || g.code.toLowerCase() === cleanGrade.toLowerCase()
    );
    const targetName = grade ? grade.name : cleanGrade;
    const targetStudents = this.state.users.filter(
      (u) => u.role === 'student' && u.className.toLowerCase() === targetName.toLowerCase()
    );
    if (targetStudents.length === 0) {
      return { removedCount: 0, className: targetName };
    }
    const idSet = new Set(targetStudents.map((s) => s.id.toLowerCase()));
    this.state.users = this.state.users.filter((u) => !idSet.has(u.id.toLowerCase()));
    for (const [tok, sess] of Object.entries(this.state.sessions)) {
      if (idSet.has(sess.userId.toLowerCase())) delete this.state.sessions[tok];
    }
    for (const [devId, b] of Object.entries(this.state.deviceBindings)) {
      if (idSet.has(b.userId.toLowerCase())) delete this.state.deviceBindings[devId];
    }
    this.state.notifications = this.state.notifications.filter(
      (n) => !idSet.has(n.targetUserId.toLowerCase())
    );
    this.state.feeChallans = (this.state.feeChallans || []).filter(
      (ch) => !idSet.has(ch.studentId.toLowerCase())
    );
    this.syncClassRosterForGrade(targetName);

    this.addAudit({
      category: 'roster',
      badgeLabel: 'Class Roster Cleared',
      title: `Removed ${targetStudents.length} Students from ${targetName}`,
      target: targetName,
      actor: `Admin (${actorId})`,
      changeSummary: `Purged all ${targetStudents.length} student IDs in ${targetName}`,
      reason: 'Whole-class cleanup by Admin',
    });
    this.save();
    return { removedCount: targetStudents.length, className: targetName };
  }

  public bulkUpdatePasswords(params: {
    scope: 'all' | 'students' | 'teachers' | 'class';
    className?: string;
    password?: string;
    actorId: string;
  }): { updatedCount: number; issuedPassword: string; targetLabel: string } {
    const issuedPassword =
      params.password && params.password.trim().length >= 4
        ? params.password.trim()
        : DEFAULT_RELATIVE_PASSWORD;
    const hashed =
      issuedPassword === DEFAULT_RELATIVE_PASSWORD ? getDefaultPrehash() : hashPassword(issuedPassword);

    const cleanClass = (params.className || '').trim();
    const targets = this.state.users.filter((u) => {
      if (u.role === 'admin') return false;
      if (params.scope === 'all') return u.role === 'student' || u.role === 'teacher';
      if (params.scope === 'students') return u.role === 'student';
      if (params.scope === 'teachers') return u.role === 'teacher';
      if (params.scope === 'class') {
        if (cleanClass.toLowerCase() === 'teachers' || cleanClass.toLowerCase() === 'faculty') {
          return u.role === 'teacher';
        }
        return u.role === 'student' && u.className.toLowerCase() === cleanClass.toLowerCase();
      }
      return false;
    });

    for (const u of targets) {
      u.passwordHash = hashed;
      u.visiblePassword = issuedPassword;
    }

    if (!this.state.bulkPasswordOverrides) {
      this.state.bulkPasswordOverrides = {};
    }
    if (params.scope === 'all') {
      this.state.bulkPasswordOverrides = { all: issuedPassword };
    } else if (params.scope === 'students') {
      this.state.bulkPasswordOverrides.students = issuedPassword;
      this.state.bulkPasswordOverrides.byClass = {};
    } else if (params.scope === 'teachers') {
      this.state.bulkPasswordOverrides.teachers = issuedPassword;
    } else if (params.scope === 'class' && cleanClass) {
      if (cleanClass.toLowerCase() === 'teachers' || cleanClass.toLowerCase() === 'faculty') {
        this.state.bulkPasswordOverrides.teachers = issuedPassword;
      } else {
        if (!this.state.bulkPasswordOverrides.byClass) {
          this.state.bulkPasswordOverrides.byClass = {};
        }
        this.state.bulkPasswordOverrides.byClass[cleanClass] = issuedPassword;
      }
    }

    const targetLabel =
      params.scope === 'all'
        ? 'Whole School (All Students & Teachers)'
        : params.scope === 'students'
        ? 'All Students'
        : params.scope === 'teachers'
        ? 'All Teachers'
        : cleanClass || 'Selected Class';

    this.addAudit({
      category: 'roster',
      badgeLabel: 'Bulk Password Update',
      title: `Bulk Password Changed (${targets.length} accounts)`,
      target: targetLabel,
      actor: `Admin (${params.actorId})`,
      changeSummary: `${targets.length} passwords updated across ${targetLabel}`,
      reason: 'Bulk password update by Admin',
    });
    this.save();
    return {
      updatedCount: targets.length,
      issuedPassword,
      targetLabel,
    };
  }

  public bulkActivateClassPasswords(className: string, actorId: string, reissueAll = false) {
    const targets = this.state.users.filter(
      (u) => u.role === 'student' && u.className === className && (reissueAll || !u.passwordHash)
    );
    const issued: Array<{ id: string; name: string; className: string; password: string }> = [];
    targets.forEach((stu) => {
      const pwd =
        !reissueAll && stu.visiblePassword
          ? stu.visiblePassword
          : stu.visiblePassword && reissueAll
          ? stu.visiblePassword
          : DEFAULT_RELATIVE_PASSWORD;
      if (!stu.passwordHash || !stu.visiblePassword) {
        stu.passwordHash = hashPassword(pwd);
        stu.visiblePassword = pwd;
      }
      issued.push({ id: stu.id, name: stu.name, className: stu.className, password: pwd });
    });
    if (issued.length > 0) {
      this.addAudit({
        category: 'roster',
        badgeLabel: 'Excel Sheet Ready',
        title: `Downloaded ${issued.length} Student Logins`,
        target: `${className} Students`,
        actor: `Admin (${actorId})`,
        changeSummary: `${issued.length} accounts exported for Excel sharing`,
        reason: `Class logins downloaded for ${className}`,
      });
      this.save();
    }
    return issued;
  }

  private syncTeacherAllocationEntry(user: StoredUserRecord) {
    if (user.role !== 'teacher') return;
    const exists = this.state.teacherAllocations.some(
      (t) => t.teacherId.toLowerCase() === user.id.toLowerCase()
    );
    if (!exists) {
      this.state.teacherAllocations.push({
        teacherId: user.id,
        name: user.name,
        initials: initialsOf(user.name),
        subject: user.subject || 'General Studies',
        wing: 'Class Incharge',
        assignedSectionCodes: [],
      });
    }
  }

  private syncClassRosterForGrade(gradeName: string) {
    const configs = this.state.enabledSections || [];
    const activeLetters = configs
      .filter((c) => c.gradeName === gradeName && c.active)
      .map((c) => c.sectionLetter);
    const activeSet: SectionLetter[] = activeLetters.length > 0 ? activeLetters : ['A'];

    const applyToClassList = (list: ClassSection[]) => {
      const gradeSections = list.filter((c) => c.gradeLabel === gradeName);
      for (const cls of gradeSections) {
        const secLetter: SectionLetter = cls.sectionLetter || 'A';
        const rosterPool = buildRosterForSection(
          gradeName,
          cls.code,
          secLetter,
          this.state.users,
          activeSet
        );
        cls.totalStudents = rosterPool.length;
        const existingById = new Map(cls.students.map((s) => [s.id, s]));
        cls.students = rosterPool.map((stu, idx) => {
          const prev = existingById.get(stu.id);
          return {
            ...stu,
            roll: String(idx + 1).padStart(2, '0'),
            status: prev?.status ?? 'P',
            remark: prev?.remark,
            leaveReason: prev?.leaveReason,
          };
        });
      }
    };

    applyToClassList(this.state.classes);
    Object.values(this.state.attendanceByDate).forEach((dayClasses) => {
      applyToClassList(dayClasses);
    });
  }

  public promoteClass(fromClassName: string, actorId: string) {
    const currentEntry = GRADE_CATALOG.find((g) => g.name === fromClassName);
    if (!currentEntry || !currentEntry.nextGrade) {
      return { error: 'This class cannot be promoted further.' };
    }
    const nextEntry = GRADE_CATALOG.find((g) => g.name === currentEntry.nextGrade);
    if (!nextEntry) {
      return { error: 'Target promotion grade not found.' };
    }

    const candidates = this.state.users.filter(
      (u) => u.role === 'student' && u.className === fromClassName
    );
    if (candidates.length === 0) {
      return { error: `No students currently assigned to ${fromClassName}.` };
    }

    const nowTime = formatNowTime();
    const idRedirects: Array<{ oldId: string; newId: string; name: string }> = [];
    let nextFallbackNum = nextEntry.rangeStart;

    const findUnusedTargetId = (preferredNum: number): string => {
      const preferredId = `Std${String(preferredNum).padStart(4, '0')}`;
      const conflict = this.state.users.find(
        (u) =>
          u.id.toLowerCase() === preferredId.toLowerCase() &&
          u.className !== fromClassName &&
          u.isActive !== false
      );
      if (!conflict) {
        this.state.users = this.state.users.filter(
          (u) => !(u.id.toLowerCase() === preferredId.toLowerCase() && u.className !== fromClassName)
        );
        return preferredId;
      }
      while (true) {
        const candidateId = `Std${String(nextFallbackNum).padStart(4, '0')}`;
        nextFallbackNum++;
        const taken = this.state.users.some((u) => u.id.toLowerCase() === candidateId.toLowerCase());
        if (!taken) return candidateId;
      }
    };

    candidates.forEach((stu) => {
      const oldId = stu.id;
      const match = /^Std(\d+)$/i.exec(oldId);
      let newId = oldId;
      if (match) {
        const oldNum = parseInt(match[1], 10);
        const offsetInBlock = ((oldNum - currentEntry.rangeStart) % 100 + 100) % 100;
        const preferredNum = nextEntry.rangeStart + offsetInBlock;
        newId = findUnusedTargetId(preferredNum);
      }

      if (oldId !== newId) {
        stu.previousIds = [...(stu.previousIds || []), oldId];
        stu.id = newId;
      }

      stu.className = nextEntry.name;
      stu.sectionCode = `${nextEntry.code}-A`;
      stu.promotedAt = `${nowTime} · Today`;

      idRedirects.push({ oldId, newId, name: stu.name });

      this.state.leaveRequests.forEach((lr) => {
        if (lr.studentId === oldId) {
          lr.studentId = newId;
          lr.gradeSection = nextEntry.name;
        }
      });

      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        targetUserId: newId,
        type: 'promotion',
        title: `Promoted to ${nextEntry.name}`,
        message: `You have been promoted from ${fromClassName} to ${nextEntry.name}. Your updated Student ID is ${newId}.`,
        createdAt: `${nowTime} · Today`,
        read: false,
      });
    });

    this.state.notifications = this.state.notifications.slice(0, 500);
    this.syncClassRosterForGrade(fromClassName);
    this.syncClassRosterForGrade(nextEntry.name);

    this.addAudit({
      category: 'promotion',
      badgeLabel: 'Class Promoted',
      secondaryBadge: `${candidates.length} Students`,
      title: `${fromClassName} → ${nextEntry.name}`,
      target: `${fromClassName} (${candidates.length} students promoted)`,
      actor: `Admin (${actorId})`,
      changeSummary: `${fromClassName} → ${nextEntry.name} (IDs updated to ${nextEntry.rangeStart}–${nextEntry.rangeEnd})`,
      fromValue: fromClassName,
      toValue: nextEntry.name,
      reason: 'Class promotion executed with automatic ID updates',
    });

    this.save();
    return {
      promotedCount: candidates.length,
      fromClassName,
      toClassName: nextEntry.name,
      idRedirects,
    };
  }

  public updateLiveAttendance(params: {
    classId: string;
    studentId: string;
    status: AttendanceStatus;
    remark?: string;
    leaveReason?: string;
    dateKey?: string;
    actorId: string;
    actorName: string;
    isAdmin?: boolean;
    clientLocalTime?: string;
  }) {
    const key = this.sanitizeDateKey(params.dateKey);
    if (!params.isAdmin && key < getTodayDateKey()) {
      return { error: 'Previous day attendance is locked and cannot be edited.' };
    }
    if (!params.isAdmin) {
      const off = isDateOffDay(key, this.getWorkingSchedule());
      if (off.isOff) {
        return { error: `Attendance is not taken on this off day (${off.reason || 'Holiday'}). Preview mode only.` };
      }
      const ownRec = this.state.teacherAttendanceByDate?.[key]?.[params.actorId.toLowerCase()];
      if (!ownRec) {
        return { error: 'Mark your own attendance first before marking students.' };
      }
    }
    const dayClasses = this.getClassesForDate(key);
    const cls = dayClasses.find((c) => c.id === params.classId);
    if (!cls) return null;
    const stu = cls.students.find((s) => s.id === params.studentId);
    if (!stu) return null;

    if (stu.acceptedLeaveLocked || this.isDateApprovedLeaveForStudent(stu.id, key)) {
      return { error: `${stu.name}'s Accepted Leave for ${key} is locked and cannot be edited.` };
    }

    const prevStatus = stu.status;
    stu.status = params.status;
    stu.remark = params.remark !== undefined ? params.remark : params.status === 'P' ? undefined : stu.remark;
    stu.leaveReason =
      params.leaveReason !== undefined
        ? params.leaveReason
        : params.status === 'L'
        ? stu.leaveReason
        : undefined;

    const now = resolveSubmissionTime(params.clientLocalTime);
    cls.lastSyncedAt = now;
    if (cls.status !== 'marked') {
      cls.status = 'marked';
      cls.submittedTime = now;
      cls.submittedAtMs = Date.now();
    }

    if (params.status === 'L' && params.leaveReason) {
      this.addAudit({
        category: 'leave',
        badgeLabel: 'Direct Leave',
        secondaryBadge: key,
        title: 'Direct Leave Logged',
        target: `${stu.name} (${stu.id} · ${cls.gradeLabel})`,
        actor: `${params.actorName} (${params.actorId})`,
        changeSummary: `${prevStatus} → L (Leave)`,
        fromValue: prevStatus,
        toValue: 'L (Leave)',
        reason: `[${key}] Issue: ${params.leaveReason}${params.remark ? ` (${params.remark})` : ''}`,
      });
    } else if (prevStatus !== params.status) {
      this.addAudit({
        category: 'edit',
        badgeLabel: 'Daily Attendance',
        secondaryBadge: key,
        title: 'Daily Attendance Updated',
        target: `${stu.name} (${stu.id} · ${cls.gradeLabel})`,
        actor: `${params.actorName} (${params.actorId})`,
        changeSummary: `${prevStatus} → ${params.status}`,
        fromValue: prevStatus,
        toValue: params.status,
        reason: `[${key}] ${params.remark || 'Daily roll call update'}`,
      });
    }

    if (params.status === 'A' && prevStatus !== 'A') {
      this.notifyStudentAbsent(stu.id, stu.name, cls.gradeLabel, key, params.actorName);
    }

    this.recomputeWatchlistFromClasses(key);
    this.save();
    return { cls, dateKey: key };
  }

  public batchMarkAttendance(params: {
    classId: string;
    status: AttendanceStatus;
    dateKey?: string;
    actorId: string;
    actorName: string;
    isAdmin?: boolean;
    clientLocalTime?: string;
  }) {
    const key = this.sanitizeDateKey(params.dateKey);
    if (!params.isAdmin && key < getTodayDateKey()) {
      return { error: 'Previous day attendance is locked and cannot be edited.' };
    }
    if (!params.isAdmin) {
      const off = isDateOffDay(key, this.getWorkingSchedule());
      if (off.isOff) {
        return { error: `Attendance is not taken on this off day (${off.reason || 'Holiday'}). Preview mode only.` };
      }
      const ownRec = this.state.teacherAttendanceByDate?.[key]?.[params.actorId.toLowerCase()];
      if (!ownRec) {
        return { error: 'Mark your own attendance first before marking students.' };
      }
    }
    const dayClasses = this.getClassesForDate(key);
    const cls = dayClasses.find((c) => c.id === params.classId);
    if (!cls) return null;
    cls.students = cls.students.map((s) => {
      const approved = s.acceptedLeaveLocked ? undefined : this.isDateApprovedLeaveForStudent(s.id, key);
      if (s.acceptedLeaveLocked || approved) {
        return {
          ...s,
          status: 'L' as AttendanceStatus,
          remark: 'Accepted Leave',
          leaveReason: s.leaveReason || approved?.reason,
          acceptedLeaveLocked: true,
        };
      }
      return {
        ...s,
        status: params.status,
        remark: params.status === 'P' ? undefined : s.remark,
      };
    });
    const now = resolveSubmissionTime(params.clientLocalTime);
    cls.lastSyncedAt = now;
    cls.status = 'marked';
    cls.submittedTime = now;
    cls.submittedAtMs = Date.now();
    if (params.status === 'A') {
      for (const s of cls.students) {
        if (s.status === 'A') {
          this.notifyStudentAbsent(s.id, s.name, cls.gradeLabel, key, params.actorName);
        }
      }
    }
    this.recomputeWatchlistFromClasses(key);
    this.save();
    return { cls, dateKey: key };
  }

  public submitClassAttendance(params: {
    classId: string;
    dateKey?: string;
    actorId: string;
    actorName: string;
    isAdmin?: boolean;
    clientLocalTime?: string;
  }) {
    const key = this.sanitizeDateKey(params.dateKey);
    if (!params.isAdmin && key < getTodayDateKey()) {
      return { error: 'Previous day attendance is locked and cannot be edited.' };
    }
    const dayClasses = this.getClassesForDate(key);
    const cls = dayClasses.find((c) => c.id === params.classId);
    if (!cls) return null;
    const now = resolveSubmissionTime(params.clientLocalTime);
    const wasMarked = cls.status === 'marked';
    cls.status = 'marked';
    cls.submittedTime = now;
    cls.submittedAtMs = Date.now();
    cls.lastSyncedAt = now;
    cls.overdueMinutes = undefined;

    const absentOrLeave = cls.students.filter((s) => s.status !== 'P').length;
    const presentCount = cls.students.length - absentOrLeave;
    this.addAudit({
      category: 'edit',
      badgeLabel: wasMarked ? 'Attendance Updated' : 'Attendance Done',
      secondaryBadge: key,
      title: wasMarked ? 'Daily Attendance Updated' : 'Daily Attendance Saved',
      target: `${cls.gradeLabel}`,
      actor: `${params.actorName} (${params.actorId})`,
      changeSummary: `${presentCount}/${cls.students.length} Present · ${absentOrLeave} Absent/Leave · ${now}`,
      reason: `Saved for ${key} by Class Incharge at ${now}`,
    });

    const adminNotif: UserNotification = {
      id: `NTF-${Date.now()}-${cls.code}`,
      targetUserId: 'admin',
      type: 'attendance',
      title: `Attendance Done · ${cls.gradeLabel}`,
      message: `${cls.gradeLabel} (${key}) marked by ${params.actorName} at ${now}: ${presentCount}/${cls.students.length} Present, ${absentOrLeave} Absent/Leave.`,
      createdAt: `${now} · ${key}`,
      read: false,
    };
    this.state.notifications = [adminNotif, ...this.state.notifications].slice(0, 500);

    for (const s of cls.students) {
      if (s.status === 'A') {
        this.notifyStudentAbsent(s.id, s.name, cls.gradeLabel, key, params.actorName);
      }
    }
    this.recomputeWatchlistFromClasses(key);
    this.save();
    return { cls, dateKey: key, adminNotification: adminNotif };
  }

  private recomputeWatchlistFromClasses(dateKey?: string) {
    const dayClasses = this.getClassesForDate(dateKey);
    const flagged: WatchlistStudent[] = [];
    dayClasses.forEach((cls) => {
      cls.students.forEach((stu) => {
        if (stu.status === 'A') {
          const existing = this.state.watchlist.find((w) => w.id === stu.id);
          flagged.push({
            id: stu.id,
            name: stu.name,
            gradeSection: cls.gradeLabel,
            consecutiveDays: existing ? existing.consecutiveDays : 1,
            lastPresent: existing ? existing.lastPresent : 'Previous Session',
            guardianContact: 'On file',
            notified: existing?.notified ?? false,
          });
        }
      });
    });
    this.state.watchlist = flagged.slice(0, 50);
  }

  public publishTeacherRoster(teacherId: string, sectionCodes: string[], actorId: string) {
    const alloc = this.state.teacherAllocations.find(
      (t) => t.teacherId.toLowerCase() === teacherId.toLowerCase()
    );
    if (!alloc) return null;
    // Enforce strictly max 1 attendance class per teacher
    const normalizedCodes = sectionCodes.filter(Boolean).slice(0, 1);
    if (normalizedCodes.length > 0) {
      this.assignClassIncharge(normalizedCodes[0], alloc.teacherId, actorId);
      return (
        this.state.teacherAllocations.find(
          (t) => t.teacherId.toLowerCase() === teacherId.toLowerCase()
        ) || alloc
      );
    }

    const prevCodes = [...alloc.assignedSectionCodes];
    alloc.assignedSectionCodes = [];
    const clearRoster = (list: ClassSection[]) => {
      list.forEach((cls) => {
        if (cls.teacherId.toLowerCase() === alloc.teacherId.toLowerCase()) {
          cls.teacherId = '';
          cls.teacherName = 'Unassigned';
          cls.teacherCode = 'UNASSIGNED';
        }
      });
    };
    clearRoster(this.state.classes);
    Object.values(this.state.attendanceByDate).forEach(clearRoster);
    this.enforceOneTeacherOneClassInvariant();

    this.addAudit({
      category: 'roster',
      badgeLabel: 'Incharge Cleared',
      title: `Class Incharge Cleared for ${alloc.name}`,
      target: prevCodes.join(', ') || 'None',
      actor: `Admin (${actorId})`,
      changeSummary: `${prevCodes.length} → 0 classes`,
      reason: 'Incharge classes updated by Admin',
    });
    this.save();
    return alloc;
  }

  public submitStudentLeave(
    student: StoredUserRecord,
    req: {
      type: 'Sick' | 'Family' | 'Other';
      fromDate: string;
      toDate: string;
      days?: number;
      reason: string;
      attachmentName?: string;
    }
  ): { leaveRequest: StudentLeaveRequest; quota: UserLeaveQuota; inchargeTeacherId?: string } | { error: string } {
    const todayKey = getTodayDateKey();
    if (!req.fromDate || req.fromDate < todayKey) {
      return {
        error: 'Leave requests can only be submitted for Today (Present Day) or Next Day(s) ahead.',
      };
    }
    const safeToDate = !req.toDate || req.toDate < req.fromDate ? req.fromDate : req.toDate;
    const datesCovered = enumerateDateRange(req.fromDate, safeToDate);
    const computedDays = Math.max(1, datesCovered.length);
    const year = parseInt(req.fromDate.slice(0, 4), 10) || new Date().getFullYear();
    const quota = this.getStudentLeaveQuota(student.id, year);

    if (quota.usedDays + computedDays > quota.limit) {
      return {
        error: `Yearly leave limit reached! You have used ${quota.usedDays} of ${quota.limit} leaves in ${year} (${quota.remainingDays} remaining).`,
      };
    }

    const tomorrowKey = addDaysToDateKey(todayKey, 1);
    const dayTag =
      req.fromDate === todayKey
        ? 'Present Day'
        : req.fromDate === tomorrowKey
        ? 'Next Day'
        : req.fromDate;

    const item: StudentLeaveRequest = {
      id: `LR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      studentId: student.id,
      studentName: student.name || student.id,
      gradeSection: student.className,
      type: req.type,
      fromDate: req.fromDate,
      toDate: safeToDate,
      days: computedDays,
      reason: req.reason,
      attachmentName: req.attachmentName,
      submittedAt: `${dayTag}, ${formatNowTime()}`,
      status: 'Pending',
      annualUsedAfter: quota.usedDays + computedDays,
      annualLimit: quota.limit,
    };
    this.state.leaveRequests = [item, ...this.state.leaveRequests];

    const cls =
      this.state.classes.find((c) => c.code.toLowerCase() === (student.sectionCode || '').toLowerCase()) ||
      this.state.classes.find((c) => c.gradeLabel === student.className);
    const inchargeTeacherId = cls?.teacherId;

    this.addAudit({
      category: 'leave',
      badgeLabel: 'Leave Requested',
      secondaryBadge: `${computedDays}d · ${dayTag}`,
      title: 'Student Leave Request',
      target: `${student.name || student.id} (${student.id} · ${student.className})`,
      actor: `${student.name || student.id} (Student)`,
      changeSummary: `${req.type} Leave (${req.fromDate} · ${computedDays}d)`,
      reason: req.reason,
    });

    const adminNotif: UserNotification = {
      id: `NTF-${Date.now()}-LR`,
      targetUserId: 'admin',
      type: 'leave',
      title: `Leave Request · ${student.name || student.id}`,
      message: `${student.name || student.id} (${student.id} · ${student.className}) applied for ${req.type} leave for ${req.fromDate} (${dayTag}, ${computedDays}d).`,
      createdAt: `${formatNowTime()} · Today`,
      read: false,
    };
    this.state.notifications.unshift(adminNotif);

    if (inchargeTeacherId) {
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-LRT`,
        targetUserId: inchargeTeacherId,
        type: 'leave',
        title: `Leave Request · ${student.name || student.id} (${student.className})`,
        message: `${student.name || student.id} applied for ${req.type} leave (${req.fromDate} · ${dayTag}). Accepting marks attendance as Leave (L).`,
        createdAt: `${formatNowTime()} · Today`,
        read: false,
      });
    }

    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
    return {
      leaveRequest: item,
      quota: this.getStudentLeaveQuota(student.id, year),
      inchargeTeacherId,
    };
  }

  public updateLeaveStatus(
    leaveId: string,
    status: StudentLeaveRequest['status'],
    actorId: string,
    actorName = actorId,
    rejectReason?: string
  ) {
    const lr = this.state.leaveRequests.find((l) => l.id === leaveId);
    if (!lr) return null;
    if(lr.status===status)return lr;
    if(lr.status!=='Pending')return null;
    lr.status = status;
    lr.reviewedBy = `${actorName} (${actorId})`;
    lr.reviewedAt = `${formatNowTime()} · Today`;

    let autoMarkedCount = 0;
    if (status === 'Approved') {
      const coveredDates = enumerateDateRange(lr.fromDate, lr.toDate, 31);
      if (lr.applicantRole === 'teacher') {
        for (const dKey of coveredDates) {
          this.markTeacherAttendance({
            teacherId: lr.studentId,
            dateKey: dKey,
            status: 'Leave',
            note: lr.reason,
            markedBy: 'leave',
            actorId,
            actorName,
            skipSave: true,
          });
        }
      } else {
        for (const dKey of coveredDates) {
          // Batch all dates with the decision and audit entry in one persistence write.
          const dayClasses = this.state.attendanceByDate[dKey] ??= cloneClassesForDate(this.state.classes,dKey);
          const cls =
            dayClasses.find((c) => c.students.some((s) => s.id.toLowerCase() === lr.studentId.toLowerCase())) ||
            dayClasses.find((c) => c.gradeLabel === lr.gradeSection);
          if (!cls) continue;
          const stu = cls.students.find((s) => s.id.toLowerCase() === lr.studentId.toLowerCase());
          if (stu) {
            // Accepted Leave MUST be marked as 'L' (Leave) and locked against edits
            stu.status = 'L';
            stu.remark = 'Accepted Leave';
            stu.leaveReason = lr.reason;
            stu.acceptedLeaveLocked = true;
            autoMarkedCount++;
          }
        }
        if (autoMarkedCount > 0) {
          lr.autoMarkedPresent = false;
        }
      }
    }

    const rejectionNote = rejectReason?.trim() || 'Annual leave limit or policy restriction';

    this.addAudit({
      category: 'leave',
      badgeLabel: status === 'Approved' ? 'Leave Accepted (L)' : status === 'Rejected' ? 'Leave Rejected' : `Leave ${status}`,
      title: `${lr.applicantRole === 'teacher' ? 'Teacher ' : ''}Leave ${status} · ${lr.studentName}`,
      target: `${lr.studentName} (${lr.studentId} · ${lr.gradeSection})`,
      actor: `${actorName} (${actorId})`,
      changeSummary:
        status === 'Approved'
          ? `Accepted · Attendance marked as Leave (L) for ${lr.fromDate}${lr.toDate !== lr.fromDate ? ` → ${lr.toDate}` : ''}`
          : status === 'Rejected'
          ? `Declined · Reason: ${rejectionNote}`
          : `Status → ${status}`,
      toValue: status,
      reason: status === 'Rejected' ? rejectionNote : lr.reason,
    });

    this.state.notifications.unshift({
      id: `NTF-${Date.now()}-LRS`,
      targetUserId: lr.studentId,
      type: 'leave',
      title: status === 'Approved' ? 'Leave Accepted (Marked as Leave)' : status === 'Rejected' ? 'Leave Declined' : `Leave ${status}`,
      message:
        status === 'Approved'
          ? `Your ${lr.type} leave (${lr.fromDate}${lr.toDate !== lr.fromDate ? ` → ${lr.toDate}` : ''}) was Accepted and marked as Leave (L).`
          : status === 'Rejected'
          ? `Your ${lr.type} leave (${lr.fromDate}) was Declined. Reason: ${rejectionNote}`
          : `Your ${lr.type} leave (${lr.fromDate}) was marked ${status}.`,
      createdAt: `${formatNowTime()} · Today`,
      read: false,
    });
    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
    return lr;
  }

  public getActiveSubstitutionsForDate(dateKeyInput?: string): TeacherSubstitution[] {
    const key = this.sanitizeDateKey(dateKeyInput);
    return (this.state.teacherSubstitutions || []).filter(
      (s) => s.status === 'active' && key >= s.startDate && key <= s.endDate
    );
  }

  public findActiveSubstitutionBetween(
    permanentTeacherId: string,
    substituteTeacherId: string,
    dateKeyInput?: string
  ): TeacherSubstitution | undefined {
    const permLower = permanentTeacherId.toLowerCase();
    const subLower = substituteTeacherId.toLowerCase();
    return this.getActiveSubstitutionsForDate(dateKeyInput).find(
      (s) =>
        s.permanentTeacherId.toLowerCase() === permLower &&
        s.substituteTeacherId.toLowerCase() === subLower
    );
  }

  public getTeacherAttendanceForDate(dateKeyInput?: string): TeacherAttendanceRecord[] {
    const key = this.sanitizeDateKey(dateKeyInput);
    const map = this.state.teacherAttendanceByDate?.[key] || {};
    const teachers = this.state.users.filter((u) => u.role === 'teacher' && u.isActive !== false);
    const list: TeacherAttendanceRecord[] = [];
    for (const t of teachers) {
      const approved = this.isDateApprovedLeaveForTeacher(t.id, key);
      const existing = map[t.id.toLowerCase()];
      if (approved) {
        list.push(
          existing
            ? { ...existing, status: 'Leave', markedBy: 'leave', note: existing.note || approved.reason, acceptedLeaveLocked: true }
            : {
                id: `TATT-${key}-${t.id}`,
                teacherId: t.id,
                teacherName: t.name,
                teacherInitials: initialsOf(t.name),
                dateKey: key,
                status: 'Leave',
                isLate: false,
                note: approved.reason,
                markedBy: 'leave',
                markedAt: `Leave Accepted · ${key}`,
                markedAtMs: Date.now(),
                acceptedLeaveLocked: true,
              }
        );
      } else if (existing) {
        list.push(existing);
      } else {
        list.push({
          id: `TATT-${key}-${t.id}`,
          teacherId: t.id,
          teacherName: t.name,
          teacherInitials: initialsOf(t.name),
          dateKey: key,
          status: 'Absent',
          isLate: false,
          markedBy: 'admin',
          markedAt: 'Not marked yet',
          markedAtMs: 0,
        });
      }
    }
    return list;
  }

  public markTeacherAttendance(params: {
    teacherId: string;
    dateKey?: string;
    status: TeacherAttendanceStatus;
    note?: string;
    checkInTime?: string;
    markedBy: 'self' | 'admin' | 'leave';
    actorId: string;
    actorName: string;
    skipSave?: boolean;
  }): {
    record: TeacherAttendanceRecord;
    endedSubstitutions: TeacherSubstitution[];
    lateNotificationTargetIds: string[];
  } | { error: string } {
    const teacher = this.state.users.find(
      (u) => u.role === 'teacher' && u.id.toLowerCase() === params.teacherId.trim().toLowerCase()
    );
    if (!teacher) {
      return { error: 'Teacher account not found.' };
    }
    const key = this.sanitizeDateKey(params.dateKey);
    if (!params.skipSave && params.markedBy === 'self' && key < getTodayDateKey()) {
      return { error: 'Previous day attendance is locked and cannot be edited.' };
    }
    const approvedLeave = this.isDateApprovedLeaveForTeacher(teacher.id, key);
    if (params.markedBy !== 'leave' && approvedLeave) {
      return { error: `${teacher.name} has an Accepted Leave on ${key} and it is locked.` };
    }

    const nowTime = resolveSubmissionTime(params.checkInTime);
    const isLate = params.status === 'Late';

    if (!this.state.teacherAttendanceByDate) {
      this.state.teacherAttendanceByDate = {};
    }
    if (!this.state.teacherAttendanceByDate[key]) {
      this.state.teacherAttendanceByDate[key] = {};
    }

    const record: TeacherAttendanceRecord = {
      id: `TATT-${key}-${teacher.id}`,
      teacherId: teacher.id,
      teacherName: teacher.name,
      teacherInitials: initialsOf(teacher.name),
      dateKey: key,
      status: params.status,
      checkInTime: nowTime,
      isLate,
      lateNotified: isLate,
      note: params.note?.trim() || undefined,
      markedBy: params.markedBy,
      markedAt: `${nowTime} · ${key}`,
      markedAtMs: Date.now(),
      acceptedLeaveLocked: params.markedBy === 'leave' || Boolean(approvedLeave),
    };
    this.state.teacherAttendanceByDate[key][teacher.id.toLowerCase()] = record;

    const lateNotificationTargetIds: string[] = [];
    if (isLate) {
      if (params.markedBy === 'self') {
        this.state.notifications.unshift({
          id: `NTF-${Date.now()}-TLATE-ADM-${teacher.id}`,
          targetUserId: 'admin',
          type: 'attendance',
          senderRole: 'teacher',
          senderId: teacher.id,
          title: `Late Teacher Alert · ${teacher.name}`,
          message: `${teacher.name} (${teacher.id}) marked Late for ${key} at ${nowTime}${record.note ? ` · Note: ${record.note}` : ''}.`,
          createdAt: `${nowTime} · Today`,
          read: false,
        });
        lateNotificationTargetIds.push('admin');
      } else {
        this.state.notifications.unshift({
          id: `NTF-${Date.now()}-TLATE-${teacher.id}`,
          targetUserId: teacher.id,
          type: 'attendance',
          senderRole: 'admin',
          senderId: params.actorId,
          title: `Late Arrival Alert · Admin Office (${key})`,
          message:
            record.note ||
            `You have been marked Late by Admin at ${nowTime} (${key}). Please report to class immediately.`,
          createdAt: `${nowTime} · Today`,
          read: false,
        });
        lateNotificationTargetIds.push(teacher.id);
      }
    } else if (params.markedBy === 'self') {
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-TATT-ADM-${teacher.id}`,
        targetUserId: 'admin',
        type: 'attendance',
        title: `Teacher Attendance · ${teacher.name}`,
        message: `${teacher.name} (${teacher.id}) sent attendance to Admin: ${params.status} at ${nowTime} (${key}).`,
        createdAt: `${nowTime} · Today`,
        read: false,
      });
    }

    // When Permanent Teacher submits Present or Late attendance to Admin, automatically end their active substitutions!
    const endedSubstitutions: TeacherSubstitution[] = [];
    if (params.status === 'Present' || params.status === 'Late') {
      const subs = this.state.teacherSubstitutions || [];
      for (const sub of subs) {
        if (
          sub.status === 'active' &&
          sub.permanentTeacherId.toLowerCase() === teacher.id.toLowerCase() &&
          key >= sub.startDate &&
          key <= sub.endDate
        ) {
          sub.status = 'completed';
          sub.endedAt = `${nowTime} · ${key}`;
          sub.endedReason = `Permanent teacher (${teacher.name}) sent attendance to Admin`;
          endedSubstitutions.push(sub);

          this.state.notifications.unshift({
            id: `NTF-${Date.now()}-SUBEND-${sub.substituteTeacherId}`,
            targetUserId: sub.substituteTeacherId,
            type: 'system',
            title: `Substitution Ended · ${teacher.name} Back on Duty`,
            message: `${teacher.name} submitted attendance to Admin for ${key}. Your temporary substitution for ${sub.gradeLabel || 'class'} has ended automatically.`,
            createdAt: `${nowTime} · Today`,
            read: false,
          });
          this.state.notifications.unshift({
            id: `NTF-${Date.now()}-SUBEND-ADM`,
            targetUserId: 'admin',
            type: 'system',
            title: `Substitution Auto-Ended · ${teacher.name}`,
            message: `${teacher.name} marked ${params.status} to Admin. Substitution by ${sub.substituteTeacherName} completed.`,
            createdAt: `${nowTime} · Today`,
            read: false,
          });
        }
      }
    }

    this.addAudit({
      category: 'attendance' === 'attendance' ? 'edit' : 'edit',
      badgeLabel: isLate ? 'Teacher Late' : `Teacher ${params.status}`,
      secondaryBadge: key,
      title: `Teacher Attendance · ${teacher.name}`,
      target: `${teacher.name} (${teacher.id})`,
      actor: `${params.actorName} (${params.actorId})`,
      changeSummary: `${params.status} at ${nowTime}${endedSubstitutions.length > 0 ? ` · Ended ${endedSubstitutions.length} substitution(s)` : ''}`,
      reason: record.note || (params.markedBy === 'self' ? 'Teacher self check-in sent to Admin' : `Marked by ${params.markedBy}`),
    });

    this.state.notifications = this.state.notifications.slice(0, 500);
    if (!params.skipSave) {
      this.save();
    }
    return { record, endedSubstitutions, lateNotificationTargetIds };
  }

  public sendTeacherLateAlert(params: {
    teacherId: string;
    dateKey?: string;
    actorId: string;
    actorName: string;
    note?: string;
    alertType?: 'attendance' | 'class' | 'duty' | 'office' | 'custom';
    title?: string;
    clientLocalTime?: string;
  }) {
    const actorUser = this.state.users.find((u) => u.id.toLowerCase() === params.actorId.toLowerCase());
    const senderRole: UserNotification['senderRole'] =
      actorUser?.role === 'vice_principal'
        ? 'vice_principal'
        : actorUser?.role === 'coordinator'
        ? 'coordinator'
        : actorUser?.role === 'finance'
        ? 'finance'
        : 'admin';
    const senderLabel = this.roleDisplayLabel(senderRole);
    const alertType = params.alertType || 'attendance';
    if (alertType !== 'attendance') {
      const teacher = this.state.users.find(
        (u) => u.role === 'teacher' && u.isActive !== false && u.id.toLowerCase() === params.teacherId.trim().toLowerCase()
      );
      if (!teacher) {
        return { error: 'Teacher not found.' };
      }
      const key = this.sanitizeDateKey(params.dateKey);
      const nowTime = resolveSubmissionTime(params.clientLocalTime);
      const defaultTitle =
        alertType === 'class'
          ? `Class / Period Reminder · ${teacher.name}`
          : alertType === 'duty'
          ? `Exam Duty Reminder · ${teacher.name}`
          : alertType === 'office'
          ? `Come to Principal's Office · ${teacher.name}`
          : `${senderLabel} Alert · ${teacher.name}`;
      const defaultBody =
        alertType === 'class'
          ? 'Your class period is scheduled now. Please report to your classroom immediately.'
          : alertType === 'duty'
          ? 'You have an assigned exam invigilator duty. Please report to your assigned room immediately.'
          : alertType === 'office'
          ? `Please come to the Principal's Office immediately (${params.actorName}).`
          : `Please check in with the ${senderLabel} Office right away.`;
      const title = (params.title || '').trim() || defaultTitle;
      const message = (params.note || '').trim() || defaultBody;
      const notification: UserNotification = {
        id: `NTF-${Date.now()}-TALERT-${alertType.toUpperCase()}-${teacher.id}`,
        targetUserId: teacher.id,
        type: 'attendance',
        senderRole,
        senderLabel,
        senderId: params.actorId,
        title,
        message,
        createdAt: `${nowTime} · ${key}`,
        read: false,
      };
      this.state.notifications.unshift(notification);
      this.state.notifications = this.state.notifications.slice(0, 500);
      this.save();
      const existingRec = this.state.teacherAttendanceByDate?.[key]?.[teacher.id.toLowerCase()] || {
        teacherId: teacher.id,
        teacherName: teacher.name,
        dateKey: key,
        status: 'Unmarked' as const,
        note: message,
        markedBy: 'admin' as const,
        markedAt: `${nowTime} · ${key}`,
        markedAtMs: Date.now(),
      };
      return {
        record: { ...existingRec, teacherId: teacher.id, teacherName: teacher.name, note: message },
        endedSubstitutions: [] as TeacherSubstitution[],
        lateNotificationTargetIds: [teacher.id],
        alertType,
        alertTitle: title,
        alertBody: message,
        notification,
      };
    }

    const res = this.markTeacherAttendance({
      teacherId: params.teacherId,
      dateKey: params.dateKey,
      status: 'Late',
      note: params.note || 'Marked Late — please report to class and submit attendance immediately',
      checkInTime: params.clientLocalTime,
      markedBy: 'admin',
      actorId: params.actorId,
      actorName: params.actorName,
    });
    if ('error' in res) return res;
    const createdNotif = this.state.notifications.find(
      (n) => n.targetUserId.toLowerCase() === res.record.teacherId.toLowerCase()
    );
    return {
      ...res,
      alertType: 'attendance' as const,
      alertTitle: `Late Teacher Alert · ${res.record.teacherName}`,
      alertBody: res.record.note || 'You have been marked Late by Admin. Please check in and update your class.',
      notification: createdNotif,
    };
  }

  public createTeacherSubstitution(params: {
    permanentTeacherId: string;
    substituteTeacherId: string;
    startDate?: string;
    durationDays?: number;
    reason?: string;
    actorId: string;
    actorName: string;
    requestedByRole?: 'teacher' | 'admin';
  }): { substitution: TeacherSubstitution; recipientIds: string[] } | { error: string } {
    const perm = this.state.users.find(
      (u) => u.role === 'teacher' && u.isActive !== false && u.id.toLowerCase() === params.permanentTeacherId.trim().toLowerCase()
    );
    const sub = this.state.users.find(
      (u) => u.role === 'teacher' && u.isActive !== false && u.id.toLowerCase() === params.substituteTeacherId.trim().toLowerCase()
    );
    if (!perm || !sub) {
      return { error: 'Both Permanent Teacher and Substitute Teacher must be valid active teachers.' };
    }
    if (perm.id.toLowerCase() === sub.id.toLowerCase()) {
      return { error: 'Please select a different teacher to act as your substitute.' };
    }

    const todayKey = getTodayDateKey();
    const startDate =
      params.startDate && params.startDate >= todayKey
        ? this.sanitizeDateKey(params.startDate)
        : todayKey;
    const durationDays = Math.max(1, Math.min(30, Math.round(Number(params.durationDays) || 1)));
    const endDate = addDaysToDateKey(startDate, durationDays - 1);

    const permCls = this.state.classes.find(
      (c) => c.teacherId.toLowerCase() === perm.id.toLowerCase()
    );
    const permSubjects = this.state.subjectClasses.filter(
      (sc) => sc.teacherId.toLowerCase() === perm.id.toLowerCase()
    );

    if (!Array.isArray(this.state.teacherSubstitutions)) {
      this.state.teacherSubstitutions = [];
    }

    // Prevent booking a substitute who is Absent or on Leave on the startDate
    const subAtt = this.state.teacherAttendanceByDate?.[startDate]?.[sub.id.toLowerCase()];
    if (subAtt && (subAtt.status === 'Absent' || subAtt.status === 'Leave')) {
      return { error: `${sub.name} is marked ${subAtt.status} on ${startDate}. Please pick another available teacher.` };
    }

    // Prevent double-booking a substitute who is already assigned or requested for another absent teacher on overlapping dates
    const alreadyBookedSub = this.state.teacherSubstitutions.find(
      (prev) =>
        (prev.status === 'active' || prev.status === 'pending') &&
        prev.substituteTeacherId.toLowerCase() === sub.id.toLowerCase() &&
        prev.permanentTeacherId.toLowerCase() !== perm.id.toLowerCase() &&
        prev.startDate <= endDate &&
        prev.endDate >= startDate
    );
    if (alreadyBookedSub) {
      return {
        error: `${sub.name} is already ${alreadyBookedSub.status === 'pending' ? 'requested' : 'assigned'} to cover ${alreadyBookedSub.gradeLabel || alreadyBookedSub.permanentTeacherName} on ${alreadyBookedSub.startDate}. Please pick another available teacher.`,
      };
    }

    // Complete/replace any previous overlapping active/pending substitution for this permanent teacher
    for (const prev of this.state.teacherSubstitutions) {
      if (
        (prev.status === 'active' || prev.status === 'pending') &&
        prev.permanentTeacherId.toLowerCase() === perm.id.toLowerCase()
      ) {
        prev.status = 'cancelled';
        prev.endedAt = `${formatNowTime()} · ${todayKey}`;
        prev.endedReason = `Replaced by new substitution to ${sub.name}`;
      }
    }

    const isTeacherRequest = params.requestedByRole === 'teacher';
    const nowTime = formatNowTime();
    const item: TeacherSubstitution = {
      id: `SUBT-${Date.now().toString(36).toUpperCase()}`,
      permanentTeacherId: perm.id,
      permanentTeacherName: perm.name,
      substituteTeacherId: sub.id,
      substituteTeacherName: sub.name,
      classId: permCls?.id,
      classCode: permCls?.code,
      gradeLabel: permCls?.gradeLabel || permSubjects[0]?.className || 'Assigned Classes',
      subjectClassIds: permSubjects.map((s) => s.id),
      subjectNames: Array.from(new Set(permSubjects.map((s) => s.subjectName))),
      startDate,
      endDate,
      durationDays,
      reason: params.reason?.trim() || 'Teacher unavailable / on leave',
      status: isTeacherRequest ? 'pending' : 'active',
      requestedByRole: isTeacherRequest ? 'teacher' : 'admin',
      createdAt: `${nowTime} · ${startDate}`,
      createdAtMs: Date.now(),
    };

    this.state.teacherSubstitutions.unshift(item);

    const classDesc = item.gradeLabel || 'Class';
    const subjDesc = item.subjectNames.length > 0 ? item.subjectNames.join(', ') : 'Daily Attendance & Courses';

    if (isTeacherRequest) {
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-SUBT-REQ`,
        targetUserId: sub.id,
        type: 'system',
        title: `Substitute Request (${durationDays}d) · ${classDesc}`,
        message: `${perm.name} asked you to take ${classDesc} (${subjDesc}) from ${startDate} to ${endDate}. Open Daily Attendance to Accept or say I Can't Take It.`,
        createdAt: `${nowTime} · Today`,
        read: false,
      });

      this.addAudit({
        category: 'roster',
        badgeLabel: `Sub Request (${durationDays}d)`,
        secondaryBadge: startDate,
        title: `${perm.name} requested ${sub.name}`,
        target: `${classDesc} · ${subjDesc}`,
        actor: `${params.actorName} (${params.actorId})`,
        changeSummary: `Waiting for ${sub.name} to accept or decline (${startDate} → ${endDate})`,
        reason: item.reason || 'Teacher substitution request',
      });

      this.state.notifications = this.state.notifications.slice(0, 500);
      this.save();
      return { substitution: item, recipientIds: [sub.id] };
    }

    this.state.notifications.unshift({
      id: `NTF-${Date.now()}-SUBT-SUB`,
      targetUserId: sub.id,
      type: 'system',
      title: `Substitute Class Assigned (${durationDays}d) · ${classDesc}`,
      message: `${params.actorName} assigned ${classDesc} (${subjDesc}) to you for ${perm.name} from ${startDate} to ${endDate}.`,
      createdAt: `${nowTime} · Today`,
      read: false,
    });

    this.state.notifications.unshift({
      id: `NTF-${Date.now()}-SUBT-ADM`,
      targetUserId: 'admin',
      type: 'system',
      title: `Substitute Assigned · ${perm.name} → ${sub.name}`,
      message: `${sub.name} will take ${perm.name}'s class (${classDesc}) for ${durationDays} day(s): ${startDate} → ${endDate}.`,
      createdAt: `${nowTime} · Today`,
      read: false,
    });

    const classStudents = this.state.users.filter(
      (u) =>
        u.role === 'student' &&
        u.isActive !== false &&
        (u.className === item.gradeLabel ||
          permSubjects.some((sc) => sc.className === u.className))
    );
    for (const st of classStudents) {
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-SUBT-STU-${st.id}`,
        targetUserId: st.id,
        type: 'system',
        title: `Today's Substitute Teacher · ${sub.name}`,
        message: `${sub.name} is taking ${classDesc} as substitute for ${perm.name} (${startDate} → ${endDate}).`,
        createdAt: `${nowTime} · Today`,
        read: false,
      });
    }

    this.addAudit({
      category: 'roster',
      badgeLabel: `Substitution (${durationDays}d)`,
      secondaryBadge: startDate,
      title: `${perm.name} → ${sub.name}`,
      target: `${classDesc} · ${subjDesc}`,
      actor: `${params.actorName} (${params.actorId})`,
      changeSummary: `Substituted ${durationDays} day(s): ${startDate} → ${endDate}`,
      reason: item.reason || 'Temporary class handover',
    });

    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
    return {
      substitution: item,
      recipientIds: [sub.id, 'admin', ...classStudents.map((s) => s.id)],
    };
  }

  public respondTeacherSubstitution(
    subId: string,
    responderId: string,
    responderName: string,
    action: 'accept' | 'reject'
  ): { substitution: TeacherSubstitution; recipientIds: string[] } | { error: string } {
    const sub = (this.state.teacherSubstitutions || []).find((s) => s.id === subId);
    if (!sub) return { error: 'Substitution request not found.' };
    if (sub.substituteTeacherId.toLowerCase() !== responderId.toLowerCase()) {
      return { error: 'Only the requested teacher can respond to this cover request.' };
    }
    if (sub.status !== 'pending') {
      return { substitution: sub, recipientIds: [] };
    }
    const nowTime = formatNowTime();
    const todayKey = getTodayDateKey();
    sub.respondedAt = `${nowTime} · ${todayKey}`;

    if (action === 'accept') {
      sub.status = 'active';
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-SUBACC-P`,
        targetUserId: sub.permanentTeacherId,
        type: 'system',
        title: `Cover Accepted · ${sub.gradeLabel || 'Class'}`,
        message: `${responderName} accepted your cover request for ${sub.gradeLabel || 'Class'} (${sub.startDate} → ${sub.endDate}).`,
        createdAt: `${nowTime} · Today`,
        read: false,
      });
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-SUBACC-A`,
        targetUserId: 'admin',
        type: 'system',
        title: `Substitute Confirmed · ${sub.permanentTeacherName} → ${responderName}`,
        message: `${responderName} accepted cover for ${sub.gradeLabel || 'Class'} (${sub.startDate} → ${sub.endDate}).`,
        createdAt: `${nowTime} · Today`,
        read: false,
      });
      this.state.notifications = this.state.notifications.slice(0, 500);
      this.save();
      return { substitution: sub, recipientIds: [sub.permanentTeacherId, 'admin'] };
    }

    // Rejected -> escalate to Admin so they can assign a free teacher immediately
    sub.status = 'rejected';
    sub.endedAt = `${nowTime} · ${todayKey}`;
    sub.endedReason = `Rejected by ${responderName}`;

    this.state.notifications.unshift({
      id: `NTF-${Date.now()}-SUBREJ-P`,
      targetUserId: sub.permanentTeacherId,
      type: 'system',
      title: `Cover Request Declined · ${sub.gradeLabel || 'Class'}`,
      message: `${responderName} declined your cover request. Admin has been notified to assign a free teacher.`,
      createdAt: `${nowTime} · Today`,
      read: false,
    });
    this.state.notifications.unshift({
      id: `NTF-${Date.now()}-SUBREJ-A`,
      targetUserId: 'admin',
      type: 'system',
      title: `Action Needed · Class Vacant (${sub.gradeLabel || 'Class'})`,
      message: `${responderName} declined to cover for ${sub.permanentTeacherName} (${sub.gradeLabel || 'Class'}). Open Teacher Attendance to assign an available cover teacher.`,
      createdAt: `${nowTime} · Today`,
      read: false,
    });
    this.addAudit({
      category: 'roster',
      badgeLabel: 'Sub Rejected',
      secondaryBadge: sub.startDate,
      title: `${responderName} declined cover for ${sub.permanentTeacherName}`,
      target: sub.gradeLabel || 'Class',
      actor: `${responderName} (${responderId})`,
      changeSummary: 'Escalated to Admin for free teacher assignment',
      reason: sub.reason || 'Teacher declined cover request',
    });
    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
    return { substitution: sub, recipientIds: [sub.permanentTeacherId, 'admin'] };
  }

  public endTeacherSubstitution(
    subId: string,
    actorId: string,
    actorName: string,
    isAdmin: boolean
  ): { substitution: TeacherSubstitution } | { error: string } {
    const sub = (this.state.teacherSubstitutions || []).find((s) => s.id === subId);
    if (!sub) {
      return { error: 'Substitution record not found.' };
    }
    if (
      !isAdmin &&
      sub.permanentTeacherId.toLowerCase() !== actorId.toLowerCase()
    ) {
      return { error: 'Only the permanent teacher or Admin can end this substitution.' };
    }
    if (sub.status !== 'active') {
      return { substitution: sub };
    }
    const nowTime = formatNowTime();
    const todayKey = getTodayDateKey();
    sub.status = 'completed';
    sub.endedAt = `${nowTime} · ${todayKey}`;
    sub.endedReason = isAdmin
      ? `Ended by Admin (${actorName})`
      : `Permanent teacher (${actorName}) resumed class`;

    this.state.notifications.unshift({
      id: `NTF-${Date.now()}-SUBENDM-${sub.substituteTeacherId}`,
      targetUserId: sub.substituteTeacherId,
      type: 'system',
      title: `Substitution Completed · ${sub.gradeLabel || 'Class'}`,
      message: `${sub.permanentTeacherName} resumed ${sub.gradeLabel || 'class'}. Your substitution access is complete.`,
      createdAt: `${nowTime} · Today`,
      read: false,
    });

    this.addAudit({
      category: 'roster',
      badgeLabel: 'Substitution Ended',
      title: `${sub.permanentTeacherName} resumed class`,
      target: `${sub.gradeLabel || 'Class'} (Sub: ${sub.substituteTeacherName})`,
      actor: `${actorName} (${actorId})`,
      changeSummary: 'Substitution closed & normal assignment active',
      reason: sub.endedReason,
    });

    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
    return { substitution: sub };
  }

  public submitTeacherLeave(
    teacher: StoredUserRecord,
    req: {
      type: 'Sick' | 'Family' | 'Other';
      fromDate: string;
      toDate: string;
      days?: number;
      reason: string;
      coverTeacherId?: string;
    }
  ): {
    leaveRequest: StudentLeaveRequest;
    quota: UserLeaveQuota;
    substitution?: TeacherSubstitution;
  } | { error: string } {
    const todayKey = getTodayDateKey();
    if (!req.fromDate || req.fromDate < todayKey) {
      return {
        error: 'Teacher leave requests can only be submitted for Today or future dates.',
      };
    }
    const safeToDate = !req.toDate || req.toDate < req.fromDate ? req.fromDate : req.toDate;
    const datesCovered = enumerateDateRange(req.fromDate, safeToDate);
    const computedDays = Math.max(1, datesCovered.length);
    const year = parseInt(req.fromDate.slice(0, 4), 10) || new Date().getFullYear();
    const quota = this.getTeacherLeaveQuota(teacher.id, year);

    if (quota.usedDays + computedDays > quota.limit) {
      return {
        error: `Yearly teacher leave limit reached! You have used ${quota.usedDays} of ${quota.limit} leaves in ${year} (${quota.remainingDays} remaining).`,
      };
    }

    let substitution: TeacherSubstitution | undefined;
    let coverTeacherName: string | undefined;
    if (req.coverTeacherId && req.coverTeacherId.trim()) {
      const subRes = this.createTeacherSubstitution({
        permanentTeacherId: teacher.id,
        substituteTeacherId: req.coverTeacherId.trim(),
        startDate: req.fromDate,
        durationDays: computedDays,
        reason: `${req.type} Leave: ${req.reason}`,
        actorId: teacher.id,
        actorName: teacher.name,
      });
      if ('error' in subRes) {
        return { error: subRes.error };
      }
      substitution = subRes.substitution;
      coverTeacherName = substitution.substituteTeacherName;
    }

    const permCls = this.state.classes.find(
      (c) => c.teacherId.toLowerCase() === teacher.id.toLowerCase()
    );
    const tomorrowKey = addDaysToDateKey(todayKey, 1);
    const dayTag =
      req.fromDate === todayKey
        ? 'Present Day'
        : req.fromDate === tomorrowKey
        ? 'Next Day'
        : req.fromDate;

    const item: StudentLeaveRequest = {
      id: `TLR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      applicantRole: 'teacher',
      studentId: teacher.id,
      studentName: teacher.name || teacher.id,
      gradeSection: permCls ? `${permCls.gradeLabel} (Teacher)` : `${teacher.subject || 'Faculty'} (Teacher)`,
      type: req.type,
      fromDate: req.fromDate,
      toDate: safeToDate,
      days: computedDays,
      reason: req.reason,
      submittedAt: `${dayTag}, ${formatNowTime()}`,
      status: 'Pending',
      annualUsedAfter: quota.usedDays + computedDays,
      annualLimit: quota.limit,
      coverTeacherId: substitution?.substituteTeacherId,
      coverTeacherName,
    };

    this.state.leaveRequests = [item, ...this.state.leaveRequests];

    this.addAudit({
      category: 'leave',
      badgeLabel: 'Teacher Leave',
      secondaryBadge: `${computedDays}d · ${dayTag}`,
      title: 'Teacher Leave Request',
      target: `${teacher.name} (${teacher.id})`,
      actor: `${teacher.name} (Teacher)`,
      changeSummary: `${req.type} Leave (${req.fromDate} · ${computedDays}d)${coverTeacherName ? ` · Sub: ${coverTeacherName}` : ''}`,
      reason: req.reason,
    });

    this.state.notifications.unshift({
      id: `NTF-${Date.now()}-TLR`,
      targetUserId: 'admin',
      type: 'leave',
      title: `Teacher Leave · ${teacher.name}`,
      message: `${teacher.name} (${teacher.id}) requested ${req.type} leave for ${req.fromDate}${safeToDate !== req.fromDate ? ` → ${safeToDate}` : ''} (${computedDays}d).${coverTeacherName ? ` Substitute: ${coverTeacherName}.` : ''}`,
      createdAt: `${formatNowTime()} · Today`,
      read: false,
    });

    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
    return {
      leaveRequest: item,
      quota: this.getTeacherLeaveQuota(teacher.id, year),
      substitution,
    };
  }

  public acknowledgeAudit(id: string) {
    const evt = this.state.auditEvents.find((e) => e.id === id);
    if (!evt) return null;
    evt.acknowledged = true;
    this.save();
    return evt;
  }

  public nudgeTeacher(classId: string, actorId: string, dateKey?: string) {
    const key = this.sanitizeDateKey(dateKey);
    const dayClasses = this.getClassesForDate(key);
    const cls = dayClasses.find((c) => c.id === classId);
    if (!cls) return null;
    this.addAudit({
      category: 'edit',
      badgeLabel: 'Reminder Sent',
      secondaryBadge: key,
      title: 'Attendance Reminder',
      target: `${cls.gradeLabel} (${cls.teacherName})`,
      actor: `Admin (${actorId})`,
      changeSummary: 'Reminder dispatched to Class Incharge',
      reason: `Daily attendance pending for ${cls.gradeLabel} (${key})`,
    });
    const teacherNotif: UserNotification = {
      id: `NTF-${Date.now()}-${cls.code}`,
      targetUserId: cls.teacherId,
      type: 'attendance',
      title: `Attendance Reminder · ${cls.gradeLabel}`,
      message: `Admin Reminder: Please mark and save daily attendance for ${cls.gradeLabel} (${key}).`,
      createdAt: `${formatNowTime()} · ${key}`,
      read: false,
    };
    this.state.notifications = [teacherNotif, ...this.state.notifications].slice(0, 500);
    this.save();
    return { cls, notification: teacherNotif, dateKey: key };
  }

  public broadcastReminder(actorId: string, dateKey?: string) {
    const key = this.sanitizeDateKey(dateKey);
    const now = formatNowTime();
    this.state.broadcastSentAt = now;
    const dayClasses = this.getClassesForDate(key);
    const pending = dayClasses.filter((c) => c.status === 'pending');
    const createdNotifs: UserNotification[] = [];
    pending.forEach((cls) => {
      const notif: UserNotification = {
        id: `NTF-${Date.now()}-${cls.code}`,
        targetUserId: cls.teacherId,
        type: 'attendance',
        title: `Attendance Reminder · ${cls.gradeLabel}`,
        message: `Admin requested daily attendance submission for ${cls.gradeLabel} (${key}).`,
        createdAt: `${now} · ${key}`,
        read: false,
      };
      createdNotifs.push(notif);
      this.state.notifications.unshift(notif);
    });
    this.addAudit({
      category: 'edit',
      badgeLabel: 'Broadcast Alert',
      secondaryBadge: key,
      title: 'Admin Broadcast Reminder',
      target: `${pending.length} Pending Classes`,
      actor: `Admin (${actorId})`,
      changeSummary: 'Reminder sent to pending Class Incharges',
      reason: `Reminder alert sent for ${key}`,
    });
    this.save();
    return { time: now, notifications: createdNotifs, dateKey: key };
  }

  public notifyGuardian(studentId: string) {
    const w = this.state.watchlist.find((item) => item.id === studentId);
    if (!w) return null;
    w.notified = true;
    const notif: UserNotification = {
      id: `NTF-${Date.now()}-ABS`,
      targetUserId: studentId,
      type: 'attendance',
      title: 'Absence Notice · Guardian Notified',
      message: `Attendance Notice: You were marked Absent in class today (${getTodayDateKey()}). Parent / Guardian has been notified.`,
      createdAt: `${formatNowTime()} · Today`,
      read: false,
    };
    this.state.notifications.unshift(notif);
    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
    return w;
  }

  public markNotificationsRead(userId: string, isAdmin = false) {
    this.state.notifications.forEach((n) => {
      const matchesAdmin = isAdmin && (n.targetUserId === 'admin' || n.targetUserId === 'principal');
      if (
        n.targetUserId.toLowerCase() === userId.toLowerCase() ||
        n.targetUserId === 'ALL' ||
        matchesAdmin
      ) {
        n.read = true;
      }
    });
    this.save();
  }

  public markSingleNotificationRead(userId: string, isAdmin: boolean, notifId: string) {
    const target = this.state.notifications.find((n) => {
      if (n.id !== notifId) return false;
      const matchesAdmin = isAdmin && (n.targetUserId === 'admin' || n.targetUserId === 'principal');
      return (
        n.targetUserId.toLowerCase() === userId.toLowerCase() ||
        n.targetUserId === 'ALL' ||
        matchesAdmin
      );
    });
    if (!target) return null;
    target.read = true;
    this.save();
    return target;
  }

  public deleteNotification(userId: string, isAdmin: boolean, notifId: string): boolean {
    const idx = this.state.notifications.findIndex((n) => {
      if (n.id !== notifId) return false;
      const matchesAdmin = isAdmin && (n.targetUserId === 'admin' || n.targetUserId === 'principal');
      return (
        n.targetUserId.toLowerCase() === userId.toLowerCase() ||
        n.targetUserId === 'ALL' ||
        matchesAdmin
      );
    });
    if (idx === -1) return false;
    this.state.notifications.splice(idx, 1);
    this.save();
    return true;
  }

  public isUserIdTaken(candidateId: string, excludeUserId?: string): boolean {
    const targetLower = candidateId.trim().toLowerCase();
    const excludeLower = (excludeUserId || '').trim().toLowerCase();
    if (!targetLower) return false;
    return this.state.users.some(
      (u) =>
        u.id.toLowerCase() !== excludeLower &&
        (u.id.toLowerCase() === targetLower ||
          (u.previousIds || []).some((prev) => prev.toLowerCase() === targetLower))
    );
  }

  public changeOwnPassword(userId: string, newPassword: string) {
    const res = this.changeOwnProfile(userId, { newPassword });
    return Boolean(res);
  }

  public changeOwnProfile(
    userId: string,
    updates: {
      newId?: string;
      name?: string;
      nickname?: string;
      bio?: string;
      subjectDetails?: string;
      newPassword?: string;
    }
  ): StoredUserRecord | null {
    const user = this.state.users.find((u) => u.id.toLowerCase() === userId.toLowerCase());
    if (!user) return null;

    const changes: string[] = [];
    const cleanNextId = updates.newId?.trim();
    if (
      user.role === 'admin' &&
      cleanNextId &&
      cleanNextId.length >= 2 &&
      cleanNextId.toLowerCase() !== user.id.toLowerCase() &&
      !this.isUserIdTaken(cleanNextId, user.id)
    ) {
      const prevId = user.id;
      user.id = cleanNextId;
      user.previousIds = cleanNextId.toLowerCase() === 'admin' ? ['principal'] : [];
      for (const sess of Object.values(this.state.sessions)) {
        if (sess.userId.toLowerCase() === prevId.toLowerCase()) {
          sess.userId = cleanNextId;
        }
      }
      for (const binding of Object.values(this.state.deviceBindings)) {
        if (binding.userId.toLowerCase() === prevId.toLowerCase()) {
          binding.userId = cleanNextId;
        }
      }
      changes.push(`Login ID changed to ${cleanNextId}`);
    }

    const prevName = user.name;
    const cleanName = updates.name?.trim();
    if (cleanName && cleanName.length >= 2 && cleanName !== user.name) {
      user.name = cleanName;
      if (
        updates.nickname === undefined ||
        (user.nickname && user.nickname.trim().toLowerCase() === prevName.trim().toLowerCase() && updates.nickname.trim().toLowerCase() === prevName.trim().toLowerCase())
      ) {
        user.nickname = undefined;
      }
      changes.push('Name updated');
      this.syncUserIdentityEverywhere(user);
    }

    if (updates.nickname !== undefined) {
      const cleanNick = updates.nickname.trim();
      const unchangedDuplicate =
        cleanName &&
        cleanName !== prevName &&
        cleanNick.toLowerCase() === prevName.trim().toLowerCase();
      user.nickname = unchangedDuplicate ? undefined : cleanNick || undefined;
      changes.push('Nickname updated');
      this.syncUserIdentityEverywhere(user);
    }

    if (updates.bio !== undefined) {
      user.bio = updates.bio.trim() || undefined;
      changes.push('Bio updated');
    }

    if (updates.subjectDetails !== undefined) {
      user.subjectDetails = updates.subjectDetails.trim() || undefined;
      if (user.role === 'teacher' && user.subjectDetails) {
        const alloc = this.state.teacherAllocations.find(
          (t) => t.teacherId.toLowerCase() === user.id.toLowerCase()
        );
        if (alloc) alloc.subject = user.subjectDetails;
      }
      changes.push('Subject details updated');
    }

    const cleanPwd = updates.newPassword?.trim();
    if (cleanPwd && cleanPwd.length >= 6) {
      user.passwordHash = hashPassword(cleanPwd);
      user.visiblePassword = user.role === 'admin' ? null : cleanPwd;
      changes.push('Password updated (old password disabled)');
    }

    if ((user.role === 'student' || user.role === 'teacher') && (user.nickname || cleanName) && cleanPwd && cleanPwd.length >= 6) {
      user.mustSetupProfile = false;
    }

    if (changes.length > 0) {
      this.addAudit({
        category: 'roster',
        badgeLabel: 'Profile Updated',
        title: `Profile Updated (${user.id})`,
        target: `${user.name} (${user.id})`,
        actor: `${user.name} (${user.id})`,
        changeSummary: changes.join(' · '),
        reason: 'Updated by user inside Profile',
      });
      this.save();
    }
    return user;
  }

  public syncUserIdentityEverywhere(user: StoredUserRecord) {
    if (user.role === 'student') {
      this.syncClassRosterForGrade(user.className);
      return;
    }
    if (user.role === 'teacher') {
      const uidLower = user.id.toLowerCase();
      const alloc = this.state.teacherAllocations.find((t) => t.teacherId.toLowerCase() === uidLower);
      if (alloc) {
        alloc.name = user.name;
        alloc.initials = initialsOf(user.name);
      }
      const syncTeacherName = (list: ClassSection[]) => {
        list.forEach((cls) => {
          if (cls.teacherId.toLowerCase() === uidLower) {
            cls.teacherName = user.name;
          }
        });
      };
      syncTeacherName(this.state.classes);
      Object.values(this.state.attendanceByDate).forEach(syncTeacherName);
      if (Array.isArray(this.state.enabledSections)) {
        this.state.enabledSections.forEach((sec) => {
          if (sec.teacherId.toLowerCase() === uidLower) {
            sec.teacherName = user.name;
          }
        });
      }
      if (Array.isArray(this.state.timetableSlots)) {
        this.state.timetableSlots.forEach((slot) => {
          if (slot.teacherId.toLowerCase() === uidLower) {
            slot.teacherName = user.name;
          }
        });
      }
      if (Array.isArray(this.state.examPapers)) {
        this.state.examPapers.forEach((p) => {
          if (p.teacherId.toLowerCase() === uidLower) {
            p.teacherName = user.name;
          }
        });
      }
    }
  }

  public completeUserFirstLoginSetup(params: {
    userId: string;
    nickname: string;
    fullName?: string;
    newPassword: string;
    customAnswers?: Record<string, UserProfileCustomAnswer>;
  }): { user: StoredUserRecord } | { error: string } {
    const user = this.state.users.find((u) => u.id.toLowerCase() === params.userId.toLowerCase());
    if (!user || (user.role !== 'student' && user.role !== 'teacher')) {
      return { error: 'Account not found.' };
    }
    const cleanNick = params.nickname.trim();
    const cleanFull = (params.fullName || '').trim();
    const cleanPwd = params.newPassword.trim();
    if (cleanNick.length < 2) {
      return { error: 'Please enter your name or nickname (at least 2 characters).' };
    }
    if (cleanPwd.length < 6) {
      return { error: 'New password must be at least 6 characters.' };
    }
    const isDefaultPlaceholder =
      !user.name ||
      user.name.toLowerCase() === `student ${user.id}`.toLowerCase() ||
      user.name.toLowerCase() === `teacher ${user.id}`.toLowerCase();

    if (cleanFull.length >= 2) {
      user.name = cleanFull;
    } else if (isDefaultPlaceholder) {
      user.name = cleanNick;
    }
    // Only keep nickname separate when it intentionally differs from user.name,
    // so later Full Name updates are never shadowed by a stale first-login name.
    user.nickname =
      cleanFull.length >= 2 && cleanFull.toLowerCase() !== cleanNick.toLowerCase()
        ? cleanNick
        : undefined;
    user.passwordHash = hashPassword(cleanPwd);
    user.visiblePassword = cleanPwd;
    if (params.customAnswers) {
      if (!user.customAnswers) user.customAnswers = {};
      user.customAnswers = { ...user.customAnswers, ...params.customAnswers };
    }
    user.mustSetupProfile = false;
    user.isActive = true;

    this.syncUserIdentityEverywhere(user);

    this.addAudit({
      category: 'roster',
      badgeLabel: `${user.role === 'teacher' ? 'Teacher' : 'Student'} Setup Complete`,
      title: `First-Login Verified (${user.id})`,
      target: `${user.name} · "${cleanNick}" (${user.id})`,
      actor: `${cleanNick} (${user.id})`,
      changeSummary: `Profile activated with custom name & password (synced to Admin)`,
      reason: `Mandatory ${user.role} first-login setup completed`,
    });
    this.save();
    return { user };
  }

  public completeStudentFirstLogin(params: {
    userId: string;
    nickname: string;
    newPassword: string;
  }): { user: StoredUserRecord } | { error: string } {
    return this.completeUserFirstLoginSetup(params);
  }

  public getBuiltInFormFields(): BuiltInProfileFieldConfig[] {
    if (!Array.isArray(this.state.builtInFormFields) || this.state.builtInFormFields.length === 0) {
      this.state.builtInFormFields = DEFAULT_BUILT_IN_PROFILE_FIELDS.map((f) => ({ ...f }));
    }
    return this.state.builtInFormFields;
  }

  public getCustomProfileFields(): CustomProfileField[] {
    if (!this.state.customProfileFields) {
      this.state.customProfileFields = [];
    }
    return this.state.customProfileFields;
  }

  public addCustomProfileField(field: Omit<CustomProfileField, 'id' | 'createdAt'>): CustomProfileField {
    if (!this.state.customProfileFields) {
      this.state.customProfileFields = [];
    }
    const id = `field_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newField: CustomProfileField = {
      id,
      label: field.label.trim(),
      fieldType: field.fieldType,
      targetRole: field.targetRole,
      isRequired: field.isRequired !== false,
      placeholder: field.placeholder?.trim() || undefined,
      options: Array.isArray(field.options) && field.options.length ? field.options : undefined,
      fileAllowedTypes: field.fileAllowedTypes || (field.fieldType === 'file' ? '.png,.jpg,.jpeg,.pdf,.docx' : undefined),
      createdAt: new Date().toISOString(),
    };
    this.state.customProfileFields.push(newField);
    this.save();
    return newField;
  }

  public updateCustomProfileField(
    id: string,
    patch: Partial<Omit<CustomProfileField, 'id' | 'createdAt'>>
  ): CustomProfileField | null {
    if (!this.state.customProfileFields) return null;
    const fld = this.state.customProfileFields.find((f) => f.id === id);
    if (!fld) return null;
    if (patch.label !== undefined) fld.label = patch.label.trim();
    if (patch.fieldType !== undefined) fld.fieldType = patch.fieldType;
    if (patch.targetRole !== undefined) fld.targetRole = patch.targetRole;
    if (patch.isRequired !== undefined) fld.isRequired = patch.isRequired;
    fld.placeholder = patch.placeholder?.trim() || undefined;
    fld.options =
      patch.fieldType === 'select' && Array.isArray(patch.options) && patch.options.length
        ? patch.options
        : undefined;
    this.save();
    return fld;
  }

  public getWorkingSchedule(): WorkingScheduleConfig {
    const ws = this.state.workingSchedule;
    if (ws && Array.isArray(ws.workingDays) && ws.workingDays.length > 0) {
      return {
        workingDays: [...ws.workingDays],
        offWeekdaysOfMonth: Array.isArray(ws.offWeekdaysOfMonth)
          ? ws.offWeekdaysOfMonth.filter((r) => Number(r?.weekday) === 6 && [1, 2, 3, 4, 5].includes(Number(r?.nth)))
          : [],
        customOffDates: Array.isArray(ws.customOffDates) ? [...ws.customOffDates] : [],
        updatedAt: ws.updatedAt,
      };
    }
    return { ...DEFAULT_WORKING_SCHEDULE, offWeekdaysOfMonth: [], customOffDates: [] };
  }

  public setWorkingSchedule(
    input: Partial<WorkingScheduleConfig>,
    actorId: string
  ): WorkingScheduleConfig {
    const validDays = Array.isArray(input.workingDays)
      ? Array.from(new Set(input.workingDays.map((d) => Number(d)).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))).sort()
      : [...DEFAULT_WORKING_SCHEDULE.workingDays];
    const safeDays = validDays.length > 0 ? validDays : [1, 2, 3, 4, 5];
    // Strictly Saturday monthly recurring off rules (no Friday/Thursday off)
    const offRules: MonthlyOffWeekdayRule[] = Array.isArray(input.offWeekdaysOfMonth)
      ? input.offWeekdaysOfMonth
          .filter(
            (r): r is MonthlyOffWeekdayRule =>
              Boolean(r) &&
              Number(r.weekday) === 6 &&
              [1, 2, 3, 4, 5].includes(Number(r.nth))
          )
          .map((r) => ({ weekday: 6, nth: Number(r.nth) as 1 | 2 | 3 | 4 | 5 }))
      : [];
    const customOffDates = Array.isArray(input.customOffDates)
      ? Array.from(
          new Set(
            input.customOffDates
              .map((d) => String(d || '').trim())
              .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
          )
        ).sort()
      : [];
    const saved: WorkingScheduleConfig = {
      workingDays: safeDays,
      offWeekdaysOfMonth: offRules,
      customOffDates,
      updatedAt: new Date().toISOString(),
    };
    this.state.workingSchedule = saved;
    this.addAudit({
      category: 'edit',
      badgeLabel: 'Schedule',
      title: 'Working Days & Off-Day Schedule Updated',
      target: 'School Calendar',
      actor: actorId,
      changeSummary: `${safeDays.length} working days/week · ${offRules.length} Saturday off rule(s) · ${customOffDates.length} custom holiday(s)`,
      reason: 'School working schedule settings',
    });
    this.save();
    return saved;
  }

  private getPktClock(now = Date.now()): { dateKey: string; hour: number; minute: number; weekday: number } {
    const pkt = new Date(now + 5 * 3600 * 1000);
    const yyyy = pkt.getUTCFullYear();
    const mm = String(pkt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(pkt.getUTCDate()).padStart(2, '0');
    return {
      dateKey: `${yyyy}-${mm}-${dd}`,
      hour: pkt.getUTCHours(),
      minute: pkt.getUTCMinutes(),
      weekday: pkt.getUTCDay(),
    };
  }

  private getSaturdayNthLabel(nth: number): string {
    return nth === 5 ? 'Last' : nth === 1 ? '1st' : nth === 2 ? '2nd' : nth === 3 ? '3rd' : '4th';
  }

  private doesDateMatchSaturdayRule(dateKey: string, nth: 1 | 2 | 3 | 4 | 5): boolean {
    const dt = new Date(`${dateKey}T12:00:00Z`);
    if (!Number.isFinite(dt.getTime()) || dt.getUTCDay() !== 6) return false;
    const occ = Math.ceil(dt.getUTCDate() / 7);
    const nextWeek = new Date(dt.getTime() + 7 * 86_400_000);
    const isLast = nextWeek.getUTCMonth() !== dt.getUTCMonth();
    return nth === occ || (nth === 5 && isLast);
  }

  private findNextMatchingSaturday(fromDateKey: string, nth: 1 | 2 | 3 | 4 | 5): string | null {
    for (let i = 0; i <= 40; i++) {
      const candidate = addDaysToDateKey(fromDateKey, i);
      if (this.doesDateMatchSaturdayRule(candidate, nth)) return candidate;
    }
    return null;
  }

  private formatFriendlyDate(dateKey: string): string {
    const dt = new Date(`${dateKey}T12:00:00Z`);
    if (!Number.isFinite(dt.getTime())) return dateKey;
    return dt.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }

  private queueHolidayBroadcastNotification(params: {
    idPrefix: string;
    title: string;
    body: string;
    actorId?: string;
  }): void {
    const createdAt = `${formatNowTime()} · Today`;
    const targets = this.state.users.filter(
      (u) => u.isActive !== false && (u.role === 'teacher' || u.role === 'student')
    );
    for (const u of targets) {
      this.state.notifications.unshift({
        id: `${params.idPrefix}-${u.id}-${Date.now().toString(36)}`,
        targetUserId: u.id,
        title: params.title,
        message: params.body,
        type: 'announcement',
        senderRole: 'admin',
        senderLabel: 'School Schedule',
        senderId: params.actorId || 'admin',
        createdAt,
        read: false,
      });
    }
    if (this.state.notifications.length > 500) {
      this.state.notifications = this.state.notifications.slice(0, 500);
    }
  }

  public queueImmediateHolidayNotifications(
    prev: WorkingScheduleConfig,
    next: WorkingScheduleConfig,
    actorId: string,
    now = Date.now()
  ): Array<{ title: string; body: string; tag: string; targetRoles: Array<'teacher' | 'student'> }> {
    const { dateKey: todayKey } = this.getPktClock(now);
    const sentMap = (this.state.holidayAlertsSent ||= {});
    const alerts: Array<{ title: string; body: string; tag: string; targetRoles: Array<'teacher' | 'student'> }> = [];

    const prevSatSet = new Set((prev.offWeekdaysOfMonth || []).filter((r) => r.weekday === 6).map((r) => r.nth));
    const addedSatRules = (next.offWeekdaysOfMonth || []).filter((r) => r.weekday === 6 && !prevSatSet.has(r.nth));

    for (const rule of addedSatRules) {
      const nextSat = this.findNextMatchingSaturday(todayKey, rule.nth);
      const label = this.getSaturdayNthLabel(rule.nth);
      const friendly = nextSat ? this.formatFriendlyDate(nextSat) : `${label} Saturday`;
      const daysUntil = nextSat ? diffDaysDateKeys(todayKey, nextSat) : null;
      const title = `Upcoming ${label} Saturday Off`;
      const body =
        daysUntil !== null && daysUntil === 0
          ? `School Notice: Today (${friendly}) is now marked as ${label} Saturday Off for Teachers and Students.`
          : daysUntil !== null && daysUntil <= 7
          ? `School Notice: This upcoming week, ${label} Saturday (${friendly}) will be an off day for Teachers and Students.`
          : `School Notice: ${label} Saturday of each month is now scheduled off. Next off day: ${friendly}.`;
      const tag = `holiday-sat-rule-${rule.nth}-${nextSat || todayKey}`;
      this.queueHolidayBroadcastNotification({ idPrefix: tag, title, body, actorId });
      if (nextSat && daysUntil !== null && daysUntil <= 7) {
        sentMap[`sat-week::${nextSat}`] = true;
        if (daysUntil === 0) sentMap[`sat-d0::${nextSat}`] = true;
      }
      alerts.push({ title, body, tag, targetRoles: ['teacher', 'student'] });
    }

    const prevCustomSet = new Set(prev.customOffDates || []);
    const addedCustomDates = (next.customOffDates || []).filter((d) => !prevCustomSet.has(d));

    for (const dKey of addedCustomDates) {
      const daysUntil = diffDaysDateKeys(todayKey, dKey);
      if (daysUntil < 0) continue; // Past holiday dates do not trigger push alerts
      const friendly = this.formatFriendlyDate(dKey);
      const title = daysUntil === 0 ? 'Today is a School Off Day' : 'New Holiday Scheduled';
      const body =
        daysUntil === 0
          ? `School Notice: Today (${friendly}) has been announced as an official off day for Teachers and Students.`
          : daysUntil === 1
          ? `School Notice: Tomorrow (${friendly}) has been declared an official holiday / off day.`
          : `School Notice: ${friendly} (${daysUntil} days from now) has been declared an official holiday / off day.`;
      const tag = `holiday-custom-add-${dKey}`;
      this.queueHolidayBroadcastNotification({ idPrefix: tag, title, body, actorId });
      sentMap[`custom-add::${dKey}`] = true;
      alerts.push({ title, body, tag, targetRoles: ['teacher', 'student'] });
    }

    if (alerts.length > 0) {
      this.save();
    }
    return alerts;
  }

  public checkAndPrepareHolidayAlerts(now = Date.now()): Array<{
    title: string;
    body: string;
    tag: string;
    targetRoles: Array<'teacher' | 'student'>;
  }> {
    const { dateKey: todayKey, hour } = this.getPktClock(now);
    const schedule = this.getWorkingSchedule();
    const sentMap = (this.state.holidayAlertsSent ||= {});
    let dirty = false;

    // Prune stale sent keys older than 40 days
    for (const k of Object.keys(sentMap)) {
      const dPart = k.split('::')[1] || '';
      if (/^\d{4}-\d{2}-\d{2}$/.test(dPart) && diffDaysDateKeys(dPart, todayKey) > 40) {
        delete sentMap[k];
        dirty = true;
      }
    }

    const alerts: Array<{ title: string; body: string; tag: string; targetRoles: Array<'teacher' | 'student'> }> = [];
    const isNoonWindow = hour >= 12 && hour <= 14;

    // 1. Custom Holiday Date reminders: 2 days before, 1 day before, and same day at 12:00 PM PKT
    for (const dKey of schedule.customOffDates || []) {
      const daysUntil = diffDaysDateKeys(todayKey, dKey);
      const friendly = this.formatFriendlyDate(dKey);

      if (daysUntil === 2 && !sentMap[`custom-d2::${dKey}`]) {
        const title = 'Holiday Reminder: In 2 Days';
        const body = `Reminder: In 2 days (${friendly}), school will remain closed for an official holiday / off day.`;
        const tag = `holiday-custom-d2-${dKey}`;
        this.queueHolidayBroadcastNotification({ idPrefix: tag, title, body });
        sentMap[`custom-d2::${dKey}`] = true;
        dirty = true;
        alerts.push({ title, body, tag, targetRoles: ['teacher', 'student'] });
      } else if (daysUntil === 1 && !sentMap[`custom-d1::${dKey}`]) {
        const title = 'Holiday Reminder: Tomorrow is Off';
        const body = `Reminder: Tomorrow (${friendly}) is a scheduled off day. Classes will remain closed for Teachers and Students.`;
        const tag = `holiday-custom-d1-${dKey}`;
        this.queueHolidayBroadcastNotification({ idPrefix: tag, title, body });
        sentMap[`custom-d1::${dKey}`] = true;
        dirty = true;
        alerts.push({ title, body, tag, targetRoles: ['teacher', 'student'] });
      } else if (daysUntil === 0 && isNoonWindow && !sentMap[`custom-d0::${dKey}`]) {
        const title = 'Today is a School Off Day';
        const body = `Holiday Notice: Today (${friendly}) is an official school off day. No attendance will be recorded.`;
        const tag = `holiday-custom-d0-${dKey}`;
        this.queueHolidayBroadcastNotification({ idPrefix: tag, title, body });
        sentMap[`custom-d0::${dKey}`] = true;
        dirty = true;
        alerts.push({ title, body, tag, targetRoles: ['teacher', 'student'] });
      }
    }

    // 2. Monthly Saturday Off rules: upcoming-week notice + same-day 12:00 PM PKT notice
    const satRules = (schedule.offWeekdaysOfMonth || []).filter((r) => r.weekday === 6);
    if (satRules.length > 0) {
      for (let offset = 1; offset <= 6; offset++) {
        const candidate = addDaysToDateKey(todayKey, offset);
        const matchingRule = satRules.find((r) => this.doesDateMatchSaturdayRule(candidate, r.nth));
        if (!matchingRule) continue;
        const sentKey = `sat-week::${candidate}`;
        if (sentMap[sentKey]) continue;
        const label = this.getSaturdayNthLabel(matchingRule.nth);
        const friendly = this.formatFriendlyDate(candidate);
        const title = `Upcoming Week: ${label} Saturday Off`;
        const body = `Schedule Notice: This upcoming week, ${label} Saturday (${friendly}) will be an off day for Teachers and Students.`;
        const tag = `holiday-sat-week-${candidate}`;
        this.queueHolidayBroadcastNotification({ idPrefix: tag, title, body });
        sentMap[sentKey] = true;
        dirty = true;
        alerts.push({ title, body, tag, targetRoles: ['teacher', 'student'] });
      }

      const todaySatRule = satRules.find((r) => this.doesDateMatchSaturdayRule(todayKey, r.nth));
      if (todaySatRule && isNoonWindow && !sentMap[`sat-d0::${todayKey}`]) {
        const label = this.getSaturdayNthLabel(todaySatRule.nth);
        const friendly = this.formatFriendlyDate(todayKey);
        const title = `Today is ${label} Saturday Off`;
        const body = `Holiday Notice: Today (${friendly}) is ${label} Saturday Off. School remains closed for Teachers and Students.`;
        const tag = `holiday-sat-d0-${todayKey}`;
        this.queueHolidayBroadcastNotification({ idPrefix: tag, title, body });
        sentMap[`sat-d0::${todayKey}`] = true;
        dirty = true;
        alerts.push({ title, body, tag, targetRoles: ['teacher', 'student'] });
      }
    }

    if (dirty) {
      this.save();
    }
    return alerts;
  }

  public deleteCustomProfileField(id: string): boolean {
    if (!this.state.customProfileFields) return false;
    const initialLen = this.state.customProfileFields.length;
    this.state.customProfileFields = this.state.customProfileFields.filter((f) => f.id !== id);
    if (this.state.customProfileFields.length !== initialLen) {
      this.save();
      return true;
    }
    return false;
  }

  public getAnnouncementsForRole(role: UserRole): SchoolAnnouncement[] {
    const all = this.state.announcements || [];
    if (role === 'admin' || role === 'superadmin') return all;
    if (role === 'teacher') {
      return all.filter(
        (a) =>
          a.targetAudience === 'all' ||
          a.targetAudience === 'teachers' ||
          a.targetAudience === 'specific_teachers'
      );
    }
    return all.filter(
      (a) =>
        a.targetAudience === 'all' ||
        a.targetAudience === 'students' ||
        a.targetAudience === 'class' ||
        a.targetAudience === 'specific_students'
    );
  }

  public getAnnouncementsForUser(user: StoredUserRecord): SchoolAnnouncement[] {
    const all = this.state.announcements || [];
    if (user.role === 'admin' || user.role === 'superadmin' || isCoordinationStaffRole(user.role)) {
      return all;
    }
    const uidLower = user.id.toLowerCase();
    const uClass = (user.className || '').trim().toLowerCase();
    const uSec = (user.sectionCode || '').trim().toLowerCase();
    return all.filter((a) => {
      if (a.targetAudience === 'all') return true;
      if (a.targetAudience === 'teachers') return user.role === 'teacher';
      if (a.targetAudience === 'students') return user.role === 'student';
      if (a.targetAudience === 'class') {
        if (user.role === 'student') {
          const matchClass = !a.targetClassName || a.targetClassName.trim().toLowerCase() === uClass;
          const matchSec = !a.targetSectionCode || a.targetSectionCode.trim().toLowerCase() === uSec;
          return matchClass && matchSec;
        }
        return false;
      }
      if (a.targetAudience === 'specific_students' || a.targetAudience === 'specific_teachers') {
        const list = (a.targetUserIds || []).map((id) => id.trim().toLowerCase());
        return list.includes(uidLower);
      }
      return false;
    });
  }

  public createAnnouncement(params: {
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
    actorId: string;
    actorName: string;
  }): { announcement: SchoolAnnouncement; targetUserIds: string[] } | { error: string } {
    const cleanTitle = params.title.trim();
    const cleanMsg = params.message.trim();
    if (cleanTitle.length < 2 && cleanMsg.length < 2) {
      return { error: 'Please enter a title or announcement message.' };
    }
    const cleanImg = params.imageUrl?.trim();
    if (cleanImg && cleanImg.length > FIREBASE_10K_QUOTA_LIMITS.maxImageBase64Chars) {
      return { error: 'Announcement image exceeds ~100 KB compressed quota limit.' };
    }
    const cleanIds = Array.isArray(params.targetUserIds)
      ? Array.from(new Set(params.targetUserIds.map((id) => String(id || '').trim()).filter(Boolean)))
      : undefined;
    const defaultTourFields: TourFormField[] = [
      { id: 'studentName', label: 'Student Full Name', required: true, type: 'text' },
      { id: 'fatherName', label: 'Father / Guardian Name', required: true, type: 'text' },
      { id: 'parentPhone', label: 'Parent Phone Number', required: true, type: 'tel' },
      { id: 'emergencyContact', label: 'Emergency Contact', required: false, type: 'tel' },
      { id: 'medicalNote', label: 'Medical / Allergy Note (Optional)', required: false, type: 'text' },
    ];
    const cleanTourFields =
      params.category === 'tour'
        ? Array.isArray(params.tourFields) && params.tourFields.length > 0
          ? params.tourFields
              .map((f, idx) => ({
                id: String(f.id || `field_${idx + 1}`).replace(/[^a-zA-Z0-9_]/g, '_'),
                label: String(f.label || '').trim(),
                required: Boolean(f.required),
                type: (f.type === 'tel' || f.type === 'number' ? f.type : 'text') as 'text' | 'tel' | 'number',
              }))
              .filter((f) => f.label.length > 0)
          : defaultTourFields
        : undefined;
    const validFormTypes: FormFieldType[] = ['text', 'textarea', 'tel', 'number', 'date', 'select', 'photo', 'file'];
    const cleanFormFields: DataFormField[] | undefined =
      params.category === 'form'
        ? Array.isArray(params.formFields) && params.formFields.length > 0
          ? params.formFields
              .map((f, idx) => {
                const type: FormFieldType = validFormTypes.includes(f.type) ? f.type : 'text';
                const opts =
                  type === 'select' && Array.isArray(f.options)
                    ? f.options.map((o) => String(o || '').trim()).filter(Boolean).slice(0, 30)
                    : undefined;
                return {
                  id: String(f.id || `f_${idx + 1}`).replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 48) || `f_${idx + 1}`,
                  label: String(f.label || '').trim().slice(0, 140),
                  type,
                  required: Boolean(f.required),
                  ...(opts && opts.length > 0 ? { options: opts } : {}),
                  ...(f.acceptHint ? { acceptHint: String(f.acceptHint).slice(0, 80) } : {}),
                };
              })
              .filter((f) => f.label.length > 0)
          : []
        : undefined;
    if (params.category === 'form' && (!cleanFormFields || cleanFormFields.length === 0)) {
      return { error: 'Add at least one form field before publishing.' };
    }
    const ann: SchoolAnnouncement = {
      id: `ANN-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      title:
        cleanTitle ||
        (params.category === 'tour'
          ? 'School Tour / Trip Notice'
          : params.category === 'form'
          ? 'Required Documents / Information Form'
          : 'Important School Notice'),
      message: cleanMsg || cleanTitle,
      imageUrl: cleanImg || undefined,
      category: params.category || 'general',
      targetAudience: params.targetAudience,
      targetClassName: params.targetClassName?.trim() || undefined,
      targetSectionCode: params.targetSectionCode?.trim() || undefined,
      targetUserIds: cleanIds && cleanIds.length > 0 ? cleanIds : undefined,
      tourDate: params.tourDate?.trim() || undefined,
      tourDestination: params.tourDestination?.trim() || undefined,
      tourFee:
        typeof params.tourFee === 'number' && Number.isFinite(params.tourFee) && params.tourFee >= 0
          ? Math.round(params.tourFee)
          : undefined,
      tourFields: cleanTourFields,
      tourUseCustomAccount: params.category === 'tour' ? Boolean(params.tourUseCustomAccount) : undefined,
      tourBankName: params.tourUseCustomAccount ? params.tourBankName?.trim() || undefined : undefined,
      tourAccountTitle: params.tourUseCustomAccount ? params.tourAccountTitle?.trim() || undefined : undefined,
      tourAccountNumber: params.tourUseCustomAccount ? params.tourAccountNumber?.trim() || undefined : undefined,
      tourIban: params.tourUseCustomAccount ? params.tourIban?.trim() || undefined : undefined,
      formFields: cleanFormFields,
      formDeadline: params.category === 'form' && params.formDeadline ? String(params.formDeadline).trim().slice(0, 20) : undefined,
      showAsPopup: params.showAsPopup !== false,
      createdBy: params.actorId,
      createdByName: params.actorName || 'Principal',
      createdAt: `${formatNowTime()} · Today`,
      createdAtMs: Date.now(),
      schoolName: this.state.schoolName || 'School Portal',
      schoolLogo: this.state.schoolLogo,
      acknowledgedBy: [],
    };
    if (!this.state.announcements) this.state.announcements = [];
    this.state.announcements.unshift(ann);
    this.state.announcements = this.state.announcements.slice(0, 60);

    // Queue notification records strictly for targeted recipients
    const nowTime = formatNowTime();
    const cleanIdsLower = new Set((cleanIds || []).map((x) => x.toLowerCase()));
    const tClsLower = (ann.targetClassName || '').toLowerCase();
    const tSecLower = (ann.targetSectionCode || '').toLowerCase();
    const targets = this.state.users.filter((u) => {
      if (u.isActive === false) return false;
      if (params.targetAudience === 'teachers') return u.role === 'teacher';
      if (params.targetAudience === 'students') return u.role === 'student';
      if (params.targetAudience === 'class') {
        if (u.role !== 'student') return false;
        const matchCls = !tClsLower || (u.className || '').toLowerCase() === tClsLower;
        const matchSec = !tSecLower || (u.sectionCode || '').toLowerCase() === tSecLower;
        return matchCls && matchSec;
      }
      if (params.targetAudience === 'specific_students') {
        return u.role === 'student' && cleanIdsLower.has(u.id.toLowerCase());
      }
      if (params.targetAudience === 'specific_teachers') {
        return u.role === 'teacher' && cleanIdsLower.has(u.id.toLowerCase());
      }
      return u.role === 'teacher' || u.role === 'student';
    });
    const iconPrefix = ann.category === 'tour' ? '🚌' : ann.category === 'urgent' ? '🚨' : '📢';
    for (const u of targets) {
      this.state.notifications.unshift({
        id: `NOTIF-${ann.id}-${u.id}`,
        targetUserId: u.id,
        title: `${iconPrefix} ${ann.title}`,
        message: ann.message.slice(0, 180),
        type: 'announcement',
        createdAt: `${nowTime} · Today`,
        read: false,
      });
    }
    this.state.notifications = this.state.notifications.slice(0, 600);
    const audienceLabel =
      params.targetAudience === 'all'
        ? 'Teachers & Students'
        : params.targetAudience === 'teachers'
        ? 'Teachers Only'
        : params.targetAudience === 'students'
        ? 'Students Only'
        : params.targetAudience === 'class'
        ? `${ann.targetClassName || 'Class'}${ann.targetSectionCode ? ` · ${ann.targetSectionCode}` : ''}`
        : `${targets.length} selected ${params.targetAudience === 'specific_teachers' ? 'teacher(s)' : 'student(s)'}`;
    this.addAudit({
      category: 'roster',
      badgeLabel: ann.category === 'tour' ? 'Tour Announcement' : 'Announcement Published',
      title: ann.title,
      target: audienceLabel,
      actor: this.staffLabel(params.actorId),
      changeSummary: `${ann.showAsPopup ? 'Center Alert Card' : 'Notice'} · ${ann.imageUrl ? 'With Image' : 'Text Card'}`,
      reason: 'Published by Principal / Admin',
    });
    this.save();
    return { announcement: ann, targetUserIds: targets.map((t) => t.id) };
  }

  public getTeacherAttendanceWindow(): TeacherAttendanceWindowConfig {
    return {
      ...DEFAULT_TEACHER_ATTENDANCE_WINDOW,
      ...(this.state.teacherAttendanceWindow || {}),
    };
  }

  public updateTeacherAttendanceWindow(params: {
    startTime: string;
    endTime: string;
    reminderEnabled: boolean;
    actorId: string;
  }): TeacherAttendanceWindowConfig {
    const start = /^\d{2}:\d{2}$/.test(params.startTime) ? params.startTime : '08:00';
    const end = /^\d{2}:\d{2}$/.test(params.endTime) ? params.endTime : '09:00';
    this.state.teacherAttendanceWindow = {
      startTime: start,
      endTime: end,
      reminderEnabled: Boolean(params.reminderEnabled),
      lastReminderDateKey: this.state.teacherAttendanceWindow?.lastReminderDateKey,
      updatedAt: new Date().toISOString(),
    };
    this.addAudit({
      category: 'roster',
      badgeLabel: 'Teacher Timing Updated',
      title: 'Attendance Window Changed',
      target: `${start} – ${end}`,
      actor: this.staffLabel(params.actorId),
      changeSummary: `Daily reminder: ${params.reminderEnabled ? 'ON' : 'OFF'}`,
      reason: 'Updated by Admin',
    });
    this.save();
    return this.getTeacherAttendanceWindow();
  }

  public sendTeacherAttendanceReminders(actorId: string): { notifiedCount: number; targetUserIds: string[] } {
    const today = getTodayDateKey();
    const win = this.getTeacherAttendanceWindow();
    const marked = this.state.teacherAttendanceByDate?.[today] || {};
    const unmarkedTeachers = this.state.users.filter(
      (u) => u.role === 'teacher' && u.isActive !== false && !marked[u.id.toLowerCase()]
    );
    const nowTime = formatNowTime();
    for (const t of unmarkedTeachers) {
      this.state.notifications.unshift({
        id: `NOTIF-TATT-${today}-${t.id}-${Date.now()}`,
        targetUserId: t.id,
        title: `⏰ Mark Your Attendance (${win.startTime} – ${win.endTime})`,
        message: `Please mark your daily attendance before ${win.endTime}. Unmarked teachers appear absent until checked in.`,
        type: 'attendance',
        createdAt: `${nowTime} · Today`,
        read: false,
      });
    }
    this.state.notifications = this.state.notifications.slice(0, 600);
    if (!this.state.teacherAttendanceWindow) {
      this.state.teacherAttendanceWindow = { ...DEFAULT_TEACHER_ATTENDANCE_WINDOW };
    }
    this.state.teacherAttendanceWindow.lastReminderDateKey = today;
    this.save();
    return {
      notifiedCount: unmarkedTeachers.length,
      targetUserIds: unmarkedTeachers.map((t) => t.id),
    };
  }

  public getAutoFeeConfig(): AutoFeeConfig {
    return {
      ...DEFAULT_AUTO_FEE_CONFIG,
      ...(this.state.autoFeeConfig || {}),
    };
  }

  public updateAutoFeeConfig(params: Partial<AutoFeeConfig> & { actorId: string }): AutoFeeConfig {
    const prev = this.getAutoFeeConfig();
    const dayOfMonth = Math.max(1, Math.min(28, Math.round(Number(params.dayOfMonth ?? prev.dayOfMonth) || 27)));
    const defaultTuitionFee = Math.max(0, Math.round(Number(params.defaultTuitionFee ?? prev.defaultTuitionFee) || 0));
    const dueDateDaysAfter = Math.max(1, Math.min(45, Math.round(Number(params.dueDateDaysAfter ?? prev.dueDateDaysAfter) || 10)));
    const graceDays = Math.max(0, Math.min(60, Math.round(Number(params.graceDays ?? prev.graceDays) || 5)));
    const dailyFineRate = Math.max(0, Math.round(Number(params.dailyFineRate ?? prev.dailyFineRate) || 0));
    this.state.autoFeeConfig = {
      ...prev,
      enabled: params.enabled !== undefined ? Boolean(params.enabled) : prev.enabled,
      dayOfMonth,
      defaultTuitionFee,
      dueDateDaysAfter,
      graceDays,
      dailyFineRate,
      autoLockOnOverdue: params.autoLockOnOverdue !== undefined ? Boolean(params.autoLockOnOverdue) : prev.autoLockOnOverdue,
      updatedAt: new Date().toISOString(),
    };
    this.addAudit({
      category: 'roster',
      badgeLabel: 'Auto-Fee Config',
      title: 'Monthly Auto-Fee Generation',
      target: `Day ${dayOfMonth} of every month`,
      actor: this.staffLabel(params.actorId),
      changeSummary: `${this.state.autoFeeConfig.enabled ? 'Enabled' : 'Disabled'} · Rs. ${defaultTuitionFee.toLocaleString()}`,
      reason: 'Updated by Admin',
    });
    this.save();
    return this.getAutoFeeConfig();
  }

  public maybeRunAutoFeeGeneration(): number {
    const cfg = this.getAutoFeeConfig();
    if (!cfg.enabled || cfg.defaultTuitionFee <= 0) return 0;
    const today = getTodayDateKey();
    const currentDay = Number(today.slice(8, 10));
    if (currentDay < cfg.dayOfMonth) return 0;
    // Generate upcoming month challans when configured at end of month (day >= 20), otherwise current month
    const dt = new Date(`${today}T12:00:00Z`);
    if (cfg.dayOfMonth >= 20) {
      dt.setUTCMonth(dt.getUTCMonth() + 1);
    }
    const targetMonth = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    if (cfg.lastGeneratedMonth === targetMonth) return 0;
    const existingForMonth = (this.state.feeChallans || []).some((c) => c.monthLabel === targetMonth);
    if (existingForMonth) {
      this.state.autoFeeConfig = { ...cfg, lastGeneratedMonth: targetMonth };
      this.save();
      return 0;
    }
    const dueDate = addDaysToDateKey(today, cfg.dueDateDaysAfter || 10);
    const res = this.launchFees({
      scope: 'all',
      title: 'Monthly Tuition Fee',
      monthLabel: targetMonth,
      issueDate: today,
      dueDate,
      tuitionFee: cfg.defaultTuitionFee,
      dailyFineRate: cfg.dailyFineRate,
      graceDays: cfg.graceDays,
      autoLockOnOverdue: cfg.autoLockOnOverdue,
      actorId: 'system',
    });
    this.state.autoFeeConfig = { ...cfg, lastGeneratedMonth: targetMonth };
    this.save();
    return 'createdCount' in res ? Number(res.createdCount) || 0 : 0;
  }

  public getAutoSalaryConfig(): AutoSalaryConfig {
    return {
      ...DEFAULT_AUTO_SALARY_CONFIG,
      ...(this.state.autoSalaryConfig || {}),
    };
  }

  public updateAutoSalaryConfig(params: Partial<AutoSalaryConfig> & { actorId: string }): AutoSalaryConfig {
    const prev = this.getAutoSalaryConfig();
    const dayOfMonth = Math.max(1, Math.min(28, Math.round(Number(params.dayOfMonth ?? prev.dayOfMonth) || 1)));
    const pmRaw = params.paymentMode ?? prev.paymentMode;
    const paymentMode: AutoSalaryConfig['paymentMode'] =
      pmRaw === 'Cash' || pmRaw === 'Bank' || pmRaw === 'Online' || pmRaw === 'Cheque' ? pmRaw : 'Bank';
    this.state.autoSalaryConfig = {
      ...prev,
      enabled: params.enabled !== undefined ? Boolean(params.enabled) : prev.enabled,
      dayOfMonth,
      paymentMode,
      updatedAt: new Date().toISOString(),
    };
    this.addAudit({
      category: 'roster',
      badgeLabel: 'Auto-Salary',
      title: 'Monthly Auto-Pay Teacher Salaries',
      target: `Day ${dayOfMonth} of every month`,
      actor: this.staffLabel(params.actorId),
      changeSummary: `${this.state.autoSalaryConfig.enabled ? 'Enabled' : 'Disabled'} · ${paymentMode}`,
      reason: 'Updated by Admin',
    });
    this.save();
    return this.getAutoSalaryConfig();
  }

  public maybeRunAutoSalaryPayment(): number {
    const cfg = this.getAutoSalaryConfig();
    if (!cfg.enabled) return 0;
    const today = getTodayDateKey();
    const currentDay = Number(today.slice(8, 10));
    if (currentDay < cfg.dayOfMonth) return 0;
    const targetMonth = today.slice(0, 7);
    if (cfg.lastPaidMonth === targetMonth) return 0;
    const res = this.payAllDueSalaries({
      monthKey: targetMonth,
      paymentMode: cfg.paymentMode,
      recordAsExpense: true,
      actorId: 'system',
    });
    this.state.autoSalaryConfig = { ...cfg, lastPaidMonth: targetMonth };
    if (res.paidCount > 0) {
      this.state.notifications.unshift({
        id: 'N-AUTOSAL-' + targetMonth + '-' + crypto.randomBytes(2).toString('hex').toUpperCase(),
        targetUserId: 'admin',
        type: 'system',
        senderRole: 'system',
        senderId: 'system',
        title: `Auto-Paid ${res.paidCount} Teacher Salaries`,
        message: `Paid Rs. ${res.totalAmount.toLocaleString()} for ${targetMonth} via ${cfg.paymentMode} on day ${cfg.dayOfMonth}.`,
        createdAt: new Date().toISOString(),
        read: false,
      });
      this.state.notifications = this.state.notifications.slice(0, 600);
    }
    this.save();
    return res.paidCount;
  }

  public getDefaultTeacherSalary(): number {
    return typeof this.state.defaultTeacherSalary === 'number' && this.state.defaultTeacherSalary >= 0
      ? this.state.defaultTeacherSalary
      : 35000;
  }

  public getTeacherSalaries(): TeacherSalaryRecord[] {
    return [...(this.state.teacherSalaries || [])];
  }

  public setTeacherSalary(params: {
    teacherId?: string;
    defaultSalary?: number;
    amount?: number;
    actorId: string;
  }): { ok: true; defaultTeacherSalary: number } | { error: string } {
    if (typeof params.defaultSalary === 'number' && Number.isFinite(params.defaultSalary) && params.defaultSalary >= 0) {
      this.state.defaultTeacherSalary = Math.round(params.defaultSalary);
    }
    if (params.teacherId) {
      const user = this.state.users.find(
        (u) => u.role === 'teacher' && u.id.toLowerCase() === params.teacherId!.trim().toLowerCase()
      );
      if (!user) return { error: 'Teacher not found.' };
      const amt = Math.max(0, Math.round(Number(params.amount) || 0));
      user.monthlySalary = amt;
    }
    this.save();
    return { ok: true, defaultTeacherSalary: this.getDefaultTeacherSalary() };
  }

  public payTeacherSalary(params: {
    teacherId: string;
    monthKey: string;
    amount?: number;
    paymentMode?: 'Cash' | 'Bank' | 'Online' | 'Cheque';
    recordAsExpense?: boolean;
    actorId: string;
  }): { record: TeacherSalaryRecord } | { error: string } {
    const teacher = this.state.users.find(
      (u) => u.role === 'teacher' && u.id.toLowerCase() === params.teacherId.trim().toLowerCase()
    );
    if (!teacher) return { error: 'Teacher not found.' };
    const monthKey = /^\d{4}-\d{2}$/.test(params.monthKey) ? params.monthKey : getTodayDateKey().slice(0, 7);
    const amount = Math.max(
      0,
      Math.round(
        Number(
          params.amount !== undefined
            ? params.amount
            : teacher.monthlySalary !== undefined
            ? teacher.monthlySalary
            : this.getDefaultTeacherSalary()
        ) || 0
      )
    );
    if (amount <= 0) return { error: 'Salary amount must be greater than Rs. 0.' };
    if (!this.state.teacherSalaries) this.state.teacherSalaries = [];
    const existing = this.state.teacherSalaries.find(
      (r) => r.teacherId.toLowerCase() === teacher.id.toLowerCase() && r.monthKey === monthKey
    );
    const paymentMode = params.paymentMode || 'Cash';
    const todayKey = getTodayDateKey();
    let expenseId: string | undefined;
    if (params.recordAsExpense !== false && !existing?.recordedAsExpense) {
      const exp: SchoolExpenseRecord = {
        id: `EXP-SAL-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        dateKey: todayKey,
        category: 'Salaries',
        title: `Salary: ${teacher.name} (${monthKey})`,
        amount,
        paymentMode,
        notes: `Teacher ID: ${teacher.id}`,
        createdBy: this.staffLabel(params.actorId),
        createdById: params.actorId,
        createdAt: new Date().toISOString(),
        submittedToPrincipal: true,
        submittedAt: new Date().toISOString(),
      };
      (this.state.expenses ||= []).unshift(exp);
      expenseId = exp.id;
    }
    const rec: TeacherSalaryRecord = {
      id: existing?.id || `SAL-${monthKey}-${teacher.id}`,
      teacherId: teacher.id,
      teacherName: teacher.name,
      monthKey,
      amount,
      status: 'paid',
      paidAt: todayKey,
      paymentMode,
      recordedAsExpense: Boolean(expenseId || existing?.recordedAsExpense),
      expenseId: expenseId || existing?.expenseId,
    };
    if (existing) {
      Object.assign(existing, rec);
    } else {
      this.state.teacherSalaries.unshift(rec);
    }
    this.save();
    return { record: rec };
  }

  public payAllDueSalaries(params: {
    monthKey: string;
    paymentMode?: 'Cash' | 'Bank' | 'Online' | 'Cheque';
    recordAsExpense?: boolean;
    actorId: string;
  }): { paidCount: number; totalAmount: number } {
    const monthKey = /^\d{4}-\d{2}$/.test(params.monthKey) ? params.monthKey : getTodayDateKey().slice(0, 7);
    const teachers = this.state.users.filter((u) => u.role === 'teacher' && u.isActive !== false);
    const paidIds = new Set(
      (this.state.teacherSalaries || [])
        .filter((r) => r.monthKey === monthKey && r.status === 'paid')
        .map((r) => r.teacherId.toLowerCase())
    );
    let paidCount = 0;
    let totalAmount = 0;
    for (const t of teachers) {
      if (paidIds.has(t.id.toLowerCase())) continue;
      const amt = t.monthlySalary !== undefined ? t.monthlySalary : this.getDefaultTeacherSalary();
      if (amt <= 0) continue;
      const res = this.payTeacherSalary({
        teacherId: t.id,
        monthKey,
        amount: amt,
        paymentMode: params.paymentMode || 'Cash',
        recordAsExpense: params.recordAsExpense !== false,
        actorId: params.actorId,
      });
      if ('record' in res) {
        paidCount += 1;
        totalAmount += res.record.amount;
      }
    }
    return { paidCount, totalAmount };
  }

  public acknowledgeAnnouncement(announcementId: string, userId: string): SchoolAnnouncement | null {
    const ann = (this.state.announcements || []).find((a) => a.id === announcementId);
    if (!ann) return null;
    const lower = userId.trim().toLowerCase();
    if (!ann.acknowledgedBy.some((id) => id.toLowerCase() === lower)) {
      ann.acknowledgedBy.push(userId);
      this.save();
    }
    return ann;
  }

  public deleteAnnouncement(announcementId: string): boolean {
    const prevLen = (this.state.announcements || []).length;
    this.state.announcements = (this.state.announcements || []).filter((a) => a.id !== announcementId);
    if (this.state.announcements.length !== prevLen) {
      this.save();
      return true;
    }
    return false;
  }

  public submitForgotPasswordRequest(
    userIdInput: string,
    source: PasswordResetSource,
    reason?: string
  ): { request: PasswordResetRequest } | { error: string } {
    const user = this.getUserById(userIdInput);
    if (!user) {
      return { error: `No account found with ID "${userIdInput.trim()}". Please check your User ID.` };
    }
    const sourceLabel = source === 'login_side' ? 'From Login Screen' : 'From Inside App (Profile)';
    const existingPending = this.state.passwordResetRequests.find(
      (r) => r.userId.toLowerCase() === user.id.toLowerCase() && r.status === 'Pending'
    );
    const nowTime = formatNowTime();
    if (existingPending) {
      existingPending.source = source;
      existingPending.reason = reason?.trim() || existingPending.reason;
      existingPending.requestedAt = `${nowTime} · Today`;
      this.save();
      return { request: existingPending };
    }

    const reqItem: PasswordResetRequest = {
      opened: Date.now(),
      id: `PWR-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      className: user.className,
      source,
      reason: reason?.trim() || 'Forgot current password',
      status: 'Pending',
      requestedAt: `${nowTime} · Today`,
    };
    this.state.passwordResetRequests = [reqItem, ...this.state.passwordResetRequests].slice(0, 150);

    this.addAudit({
      category: 'roster',
      badgeLabel: source === 'login_side' ? 'Reset (Login Screen)' : 'Reset (Inside App)',
      secondaryBadge: sourceLabel,
      title: `Password Reset Request · ${user.id}`,
      target: `${user.name} (${user.id} · ${user.className})`,
      actor: `${user.name} (${sourceLabel})`,
      changeSummary: `Requested ${sourceLabel}`,
      reason: reqItem.reason || 'Forgot password',
    });

    const adminNotif: UserNotification = {
      id: `NTF-${Date.now()}-PWR`,
      targetUserId: 'admin',
      type: 'password_reset',
      title: `Password Reset Request · ${user.id}`,
      message: `${user.name} (${user.id}) forgot password (${sourceLabel}). Tap to approve reset.`,
      createdAt: `${nowTime} · Today`,
      read: false,
    };
    this.routeNotice('requests',adminNotif,!['student','teacher'].includes(user.role));
    this.save();
    return { request: reqItem };
  }

  public getLatestResetRequestForUser(userIdInput: string): PasswordResetRequest | null {
    const user = this.getUserById(userIdInput);
    const lookupId = (user?.id || userIdInput).trim().toLowerCase();
    return (
      this.state.passwordResetRequests.find((r) => r.userId.toLowerCase() === lookupId) || null
    );
  }

  public resolveForgotPasswordRequest(
    requestId: string,
    action: 'approve' | 'reject',
    actorId: string,
    customPassword?: string
  ): { request: PasswordResetRequest; issuedPassword?: string } | null {
    const reqItem = this.state.passwordResetRequests.find((r) => r.id === requestId);
    if (!reqItem || reqItem.status!=='Pending') return null;
    const resolver = this.getUserById(actorId);
    const subject = this.getUserById(reqItem.userId);
    if (!subject || !resolver || !this.can(resolver,'requests') ||
        (isCoordinationStaffRole(resolver.role) && !['teacher','student'].includes(subject.role))) return null;

    const nowTime = formatNowTime();
    reqItem.resolvedAt = `${nowTime} · Today`;
    reqItem.resolvedBy = actorId;

    if (action === 'reject') {
      reqItem.status = 'Rejected';
      this.addAudit({
        category: 'roster',
        badgeLabel: 'Reset Rejected',
        title: `Password Reset Rejected (${reqItem.userId})`,
        target: `${reqItem.userName} (${reqItem.userId})`,
      actor: this.staffLabel(actorId),
        changeSummary: `Request ${reqItem.source === 'login_side' ? 'From Login Screen' : 'From Inside App'} rejected`,
        reason: 'Rejected by Admin',
      });
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-PWRR`,
        targetUserId: reqItem.userId,
        type: 'password_reset',
        title: 'Password Reset Declined',
        message: 'Your password reset request was declined. Contact Admin & Principal.',
        createdAt: `${nowTime} · Today`,
        read: false,
      });
      this.save();
      return { request: reqItem };
    }

    const user = this.getUserById(reqItem.userId);
    const newPassword =
      customPassword && customPassword.trim().length >= 4
        ? customPassword.trim()
        : DEFAULT_RELATIVE_PASSWORD;

    if (user) {
      user.passwordHash = hashPassword(newPassword);
      user.visiblePassword = user.role === 'admin' ? null : newPassword;
      user.isActive = true;
    }

    reqItem.status = 'Approved';
    reqItem.issuedPassword = newPassword;

    const sourceLabel =
      reqItem.source === 'login_side' ? 'From Login Screen' : 'From Inside App (Profile)';
    this.addAudit({
      category: 'roster',
      badgeLabel: 'Reset Approved',
      secondaryBadge: sourceLabel,
      title: `Password Reset Approved (${reqItem.userId})`,
      target: `${reqItem.userName} (${reqItem.userId})`,
      actor: this.staffLabel(actorId),
      changeSummary: `Request ${sourceLabel} approved · New password set`,
      reason: 'Approved by Admin',
    });

    this.state.notifications.unshift({
      id: `NTF-${Date.now()}-PWRA`,
      targetUserId: reqItem.userId,
      type: 'password_reset',
      title: 'Password Reset Approved',
      message: `Admin approved your password reset (${sourceLabel}). Use your new password to sign in.`,
      createdAt: `${nowTime} · Today`,
      read: false,
    });
    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
    return { request: reqItem, issuedPassword: newPassword };
  }

  public setSchoolLogo(logoUrl: string | null, actorId: string) {
    const raw = logoUrl && logoUrl.trim() ? logoUrl.trim() : undefined;
    const clean =
      raw && raw.length <= FIREBASE_10K_QUOTA_LIMITS.maxImageBase64Chars ? raw : undefined;
    this.state.schoolLogo = clean;
    this.addAudit({
      category: 'roster',
      badgeLabel: clean ? 'School Logo Updated' : 'School Logo Removed',
      title: clean ? 'Custom School Logo Set' : 'Custom School Logo Reset',
      target: this.state.schoolName || 'Campus Branding',
      actor: `Admin (${actorId})`,
      changeSummary: clean ? 'Visible across Admin, Teachers, Students & Invoices of this school' : 'Reverted to default emblem',
      reason: 'School logo branding updated by Admin',
    });
    this.save();
    return { schoolLogo: this.state.schoolLogo };
  }

  public upsertTimetableSlot(params: {
    id?: string;
    className: string;
    sectionCode?: string;
    periodNumber: number;
    isBreak?: boolean;
    subjectName: string;
    teacherId?: string;
    startTime: string;
    endTime: string;
    room?: string;
    actorId: string;
  }) {
    const grade = GRADE_CATALOG.find(
      (g) => g.name === params.className || g.code === params.className
    );
    if (!grade) return { error: 'Valid class is required.' };
    if (!params.subjectName.trim()) return { error: 'Subject or slot title is required.' };

    const teacher = params.teacherId
      ? this.state.users.find(
          (u) => u.role === 'teacher' && u.id.toLowerCase() === params.teacherId!.trim().toLowerCase()
        )
      : undefined;

    const parseMin = (hhmm: string) => {
      const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
      if (!m) return null;
      return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
    };
    const startMin = parseMin(params.startTime);
    const endMin = parseMin(params.endTime);
    const durationMinutes =
      startMin !== null && endMin !== null && endMin > startMin ? endMin - startMin : 40;

    if (!this.state.timetableSlots) {
      this.state.timetableSlots = makeInitialTimetableSlots();
    }

    const sectionCode = params.sectionCode?.trim() || `${grade.code}-A`;
    if(startMin===null||endMin===null||startMin>=endMin||endMin>1440||[params.startTime,params.endTime].some(t=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(t)))return {error:'Choose valid start and end times.'};
    if(!params.isBreak&&teacher&&this.state.timetableSlots.some(s=>!s.isBreak&&s.id!==params.id&&s.teacherId===teacher.id&&s.startTime<params.endTime&&params.startTime<s.endTime))return {error:'Teacher already has an overlapping period.'};
    let slot = params.id ? this.state.timetableSlots.find((s) => s.id === params.id) : undefined;
    if (slot) {
      slot.className = grade.name;
      slot.sectionCode = sectionCode;
      slot.periodNumber = params.isBreak ? 0 : Math.max(1, Number(params.periodNumber) || 1);
      slot.isBreak = Boolean(params.isBreak);
      slot.subjectName = params.subjectName.trim();
      slot.teacherId = params.isBreak ? '' : teacher?.id || slot.teacherId;
      slot.teacherName = params.isBreak ? 'All Staff Duty' : teacher?.name;
      slot.startTime = params.startTime.trim();
      slot.endTime = params.endTime.trim();
      slot.durationMinutes = durationMinutes;
      slot.room = params.room?.trim() || slot.room;
    } else {
      slot = {
        id: `TT-${grade.code}-${Date.now().toString(36).slice(-4).toUpperCase()}`,
        className: grade.name,
        sectionCode,
        periodNumber: params.isBreak ? 0 : Math.max(1, Number(params.periodNumber) || 1),
        isBreak: Boolean(params.isBreak),
        subjectName: params.subjectName.trim(),
        teacherId: params.isBreak ? '' : teacher?.id || '',
        teacherName: params.isBreak ? 'All Staff Duty' : teacher?.name,
        startTime: params.startTime.trim(),
        endTime: params.endTime.trim(),
        durationMinutes,
        room: params.room?.trim() || `Room ${101 + grade.index}`,
      };
      this.state.timetableSlots.push(slot);
    }

    this.state.timetableSlots.sort((a, b) => a.startTime.localeCompare(b.startTime));
    this.rebuildSubjectClassesPreservingTargets();

    this.addAudit({
      category: 'roster',
      badgeLabel: 'Timetable Updated',
      title: `${grade.name} · ${slot.subjectName}`,
      target: `${slot.startTime} – ${slot.endTime} (${slot.durationMinutes}m)`,
      actor: this.staffLabel(params.actorId),
      changeSummary: `Updated timetable slot (${slot.isBreak ? 'Break' : `Period ${slot.periodNumber}`})`,
      reason: 'Timetable updated by Admin',
    });
    this.save();
    return { slot };
  }

  public deleteTimetableSlot(slotId: string, actorId: string) {
    if (!this.state.timetableSlots) return false;
    const idx = this.state.timetableSlots.findIndex((s) => s.id === slotId);
    if (idx === -1) return false;
    const [removed] = this.state.timetableSlots.splice(idx, 1);
    this.state.subjectClasses=this.state.subjectClasses.filter(s=>s.id!==slotId);
    this.rebuildSubjectClassesPreservingTargets();
    this.addAudit({
      category: 'roster',
      badgeLabel: 'Timetable Slot Deleted',
      title: `Removed ${removed.subjectName}`,
      target: `${removed.className} (${removed.startTime} – ${removed.endTime})`,
      actor: this.staffLabel(actorId),
      changeSummary: 'Period slot removed from class timetable',
      reason: 'Timetable updated by Admin',
    });
    this.save();
    return true;
  }

  public upsertExamSchedule(params: {
    id?: string;
    examTitle: string;
    className: string;
    sectionCode?: string;
    subjectName: string;
    examDate: string;
    startTime: string;
    endTime: string;
    room?: string;
    totalMarks?: number;
    passingMarks?: number;
    invigilatorTeacherId?: string;
    syllabusNote?: string;
    status?: ExamStatus;
    sendAlert?: boolean;
    actorId: string;
  }): { exam: ExamScheduleItem; recipientIds: string[] } | { error: string } {
    const cleanTitle = params.examTitle.trim();
    const cleanSubject = params.subjectName.trim();
    const cleanDate = params.examDate.trim();
    if (!cleanTitle || !cleanSubject || !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      return { error: 'Exam title, subject name, and valid exam date (YYYY-MM-DD) are required.' };
    }
    const isAllClasses = params.className.trim().toUpperCase() === 'ALL';
    const grade = isAllClasses
      ? null
      : GRADE_CATALOG.find(
          (g) =>
            g.name.toLowerCase() === params.className.trim().toLowerCase() ||
            g.code.toLowerCase() === params.className.trim().toLowerCase()
        );
    if (!isAllClasses && !grade) {
      return { error: 'Please select a valid class (Nursery – Class 12 or All Classes).' };
    }
    const resolvedClassName = isAllClasses ? 'ALL' : grade!.name;
    const invigilator = params.invigilatorTeacherId
      ? this.state.users.find(
          (u) =>
            u.role === 'teacher' &&
            u.id.toLowerCase() === params.invigilatorTeacherId!.trim().toLowerCase()
        )
      : undefined;

    if (!Array.isArray(this.state.examSchedules)) {
      this.state.examSchedules = [];
    }

    const totalMarks = Math.max(10, Number(params.totalMarks) || 100);
    const passingMarks = Math.min(totalMarks, Math.max(1, Number(params.passingMarks) || Math.round(totalMarks * 0.4)));
    const startTime = params.startTime.trim() || '09:00';
    const endTime = params.endTime.trim() || '11:00';
    const room = params.room?.trim() || (grade ? `Room ${101 + grade.index}` : 'Main Exam Hall');
    const status: ExamStatus =
      params.status && ['Scheduled', 'Completed', 'Cancelled'].includes(params.status)
        ? params.status
        : 'Scheduled';
    const nowTime = formatNowTime();

    let exam = params.id ? this.state.examSchedules.find((e) => e.id === params.id) : undefined;
    if (exam) {
      exam.examTitle = cleanTitle;
      exam.className = resolvedClassName;
      exam.sectionCode = params.sectionCode?.trim() || undefined;
      exam.subjectName = cleanSubject;
      exam.examDate = cleanDate;
      exam.startTime = startTime;
      exam.endTime = endTime;
      exam.room = room;
      exam.totalMarks = totalMarks;
      exam.passingMarks = passingMarks;
      exam.invigilatorTeacherId = invigilator?.id;
      exam.invigilatorTeacherName = invigilator?.name;
      exam.syllabusNote = params.syllabusNote?.trim() || undefined;
      exam.status = status;
      if (params.sendAlert !== false) {
        exam.lastAlertSentAt = `${nowTime} · ${getTodayDateKey()}`;
      }
    } else {
      exam = {
        id: `EXM-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        examTitle: cleanTitle,
        className: resolvedClassName,
        sectionCode: params.sectionCode?.trim() || undefined,
        subjectName: cleanSubject,
        examDate: cleanDate,
        startTime,
        endTime,
        room,
        totalMarks,
        passingMarks,
        invigilatorTeacherId: invigilator?.id,
        invigilatorTeacherName: invigilator?.name,
        syllabusNote: params.syllabusNote?.trim() || undefined,
        status,
        lastAlertSentAt: params.sendAlert !== false ? `${nowTime} · ${getTodayDateKey()}` : undefined,
        createdBy: params.actorId,
        createdAt: `${nowTime} · ${getTodayDateKey()}`,
        createdAtMs: Date.now(),
      };
      this.state.examSchedules.unshift(exam);
    }

    this.state.examSchedules.sort((a, b) =>
      `${a.examDate} ${a.startTime}`.localeCompare(`${b.examDate} ${b.startTime}`)
    );

    const recipientIds: string[] = [];
    for (const u of this.state.users) {
      if (u.isActive === false) continue;
      if (u.role === 'student' && (resolvedClassName === 'ALL' || u.className.toLowerCase() === resolvedClassName.toLowerCase())) {
        recipientIds.push(u.id);
      }
    }
    if (invigilator) {
      recipientIds.push(invigilator.id);
    }
    const uniqueRecipients = Array.from(new Set(recipientIds));

    if (params.sendAlert !== false) {
      for (const uid of uniqueRecipients) {
        this.state.notifications.unshift({
          id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          targetUserId: uid,
          type: 'system',
          title: `Exam Scheduled · ${exam.subjectName}`,
          message: `${exam.examTitle} (${exam.className}) on ${exam.examDate} (${exam.startTime}–${exam.endTime}) in ${exam.room}.${exam.syllabusNote ? ` Syllabus: ${exam.syllabusNote}` : ''}`,
          createdAt: `${nowTime} · Today`,
          read: false,
        });
      }
      this.state.notifications = this.state.notifications.slice(0, 500);
    }

    this.addAudit({
      category: 'roster',
      badgeLabel: 'Exam Scheduled',
      title: `${exam.className} · ${exam.subjectName}`,
      target: `${exam.examTitle} (${exam.examDate} · ${exam.startTime})`,
      actor: this.staffLabel(params.actorId),
      changeSummary: `Scheduled in ${exam.room} (${exam.totalMarks} marks)${exam.invigilatorTeacherName ? ` · Invigilator: ${exam.invigilatorTeacherName}` : ''}`,
      reason: 'Exam date sheet updated by Admin',
    });

    this.save();
    return { exam, recipientIds: uniqueRecipients };
  }

  public deleteExamSchedule(examId: string, actorId: string): boolean {
    if (!Array.isArray(this.state.examSchedules)) return false;
    const idx = this.state.examSchedules.findIndex((e) => e.id === examId);
    if (idx === -1) return false;
    const [removed] = this.state.examSchedules.splice(idx, 1);
    this.addAudit({
      category: 'roster',
      badgeLabel: 'Exam Removed',
      title: `Removed ${removed.subjectName} Exam`,
      target: `${removed.className} (${removed.examDate})`,
      actor: this.staffLabel(actorId),
      changeSummary: `Deleted from ${removed.examTitle}`,
      reason: 'Exam schedule removed by Admin',
    });
    this.save();
    return true;
  }

  public sendExamAlert(
    examId: string,
    actorId: string,
    customNote?: string
  ): { exam: ExamScheduleItem; recipientIds: string[] } | { error: string } {
    const exam = (this.state.examSchedules || []).find((e) => e.id === examId);
    if (!exam) return { error: 'Exam schedule not found.' };
    const nowTime = formatNowTime();
    exam.lastAlertSentAt = `${nowTime} · ${getTodayDateKey()}`;

    const recipientIds: string[] = [];
    for (const u of this.state.users) {
      if (u.isActive === false) continue;
      if (u.role === 'student' && (exam.className === 'ALL' || u.className.toLowerCase() === exam.className.toLowerCase())) {
        recipientIds.push(u.id);
      }
    }
    if (exam.invigilatorTeacherId) {
      recipientIds.push(exam.invigilatorTeacherId);
    }
    const uniqueRecipients = Array.from(new Set(recipientIds));
    const noteText = customNote?.trim()
      ? ` ${customNote.trim()}`
      : exam.syllabusNote
      ? ` Syllabus: ${exam.syllabusNote}`
      : '';

    for (const uid of uniqueRecipients) {
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        targetUserId: uid,
        type: 'system',
        title: `Exam Alert · ${exam.subjectName} (${exam.examDate})`,
        message: `Reminder: ${exam.examTitle} (${exam.className}) from ${exam.startTime} to ${exam.endTime} at ${exam.room}.${noteText}`,
        createdAt: `${nowTime} · Today`,
        read: false,
      });
    }
    this.state.notifications = this.state.notifications.slice(0, 500);
    this.addAudit({
      category: 'roster',
      badgeLabel: 'Exam Alert Sent',
      title: `${exam.subjectName} (${exam.className})`,
      target: `${uniqueRecipients.length} recipients notified`,
      actor: this.staffLabel(actorId),
      changeSummary: `Exam date sheet alert sent for ${exam.examDate}`,
      reason: 'Exam reminder dispatched by Admin',
    });
    this.save();
    return { exam, recipientIds: uniqueRecipients };
  }

  public upsertBankAccount(params: {
    id?: string;
    provider: BankProvider;
    bankName: string;
    accountTitle: string;
    accountNumber: string;
    iban?: string;
    branchCode?: string;
    isActive?: boolean;
    actorId: string;
  }) {
    if (!this.state.bankAccounts) this.state.bankAccounts = [];
    const cleanTitle = params.accountTitle.trim();
    const cleanNumber = params.accountNumber.trim();
    const cleanBank = params.bankName.trim();
    if (!cleanTitle || !cleanNumber || !cleanBank) {
      return { error: 'Bank name, account title, and account number are required.' };
    }
    let rec = params.id ? this.state.bankAccounts.find((b) => b.id === params.id) : undefined;
    if (rec) {
      rec.provider = params.provider;
      rec.bankName = cleanBank;
      rec.accountTitle = cleanTitle;
      rec.accountNumber = cleanNumber;
      rec.iban = params.iban?.trim() || undefined;
      rec.branchCode = params.branchCode?.trim() || undefined;
      rec.isActive = params.isActive !== undefined ? params.isActive : rec.isActive;
    } else {
      rec = {
        id: `BNK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        provider: params.provider,
        bankName: cleanBank,
        accountTitle: cleanTitle,
        accountNumber: cleanNumber,
        iban: params.iban?.trim() || undefined,
        branchCode: params.branchCode?.trim() || undefined,
        isActive: params.isActive !== undefined ? params.isActive : true,
      };
      this.state.bankAccounts.push(rec);
    }

    this.addAudit({
      category: 'roster',
      badgeLabel: 'Fee Bank Updated',
      title: `${rec.bankName} · ${rec.accountTitle}`,
      target: rec.accountNumber,
      actor: this.staffLabel(params.actorId),
      changeSummary: `${rec.isActive ? 'Active on Student Fee Portal' : 'Hidden'}`,
      reason: 'School bank details managed by Admin',
    });
    this.save();
    return { bankAccount: rec };
  }

  public deleteBankAccount(bankId: string, actorId: string) {
    if (!this.state.bankAccounts) return false;
    const idx = this.state.bankAccounts.findIndex((b) => b.id === bankId);
    if (idx === -1) return false;
    const [removed] = this.state.bankAccounts.splice(idx, 1);
    this.addAudit({
      category: 'roster',
      badgeLabel: 'Fee Bank Removed',
      title: `Removed ${removed.bankName}`,
      target: removed.accountNumber,
      actor: this.staffLabel(actorId),
      changeSummary: 'Removed payment account from school fee portal',
      reason: 'Bank account removed by Admin',
    });
    this.save();
    return true;
  }

  private buildEntryFromChallan(ch: FeeChallan): FeeChallanEntry[] {
    if (Array.isArray(ch.entries) && ch.entries.length > 0) {
      return ch.entries.map((e) => ({ ...e }));
    }
    const fixed = ch.fixedLateFine !== undefined ? ch.fixedLateFine : (ch.accumulatedLateFine ? Math.max(0, ch.lateFine - ch.accumulatedLateFine) : ch.lateFine || 0);
    const tuition = Math.max(0, Number(ch.tuitionFee) || 0);
    const exam = Math.max(0, Number(ch.examFee) || 0);
    const other = Math.max(0, Number(ch.otherFee) || 0);
    const amount = tuition + exam + other + fixed;
    return [
      {
        id: `FE-${ch.id}`,
        title: ch.title || 'Monthly School Fee',
        tuitionFee: tuition,
        examFee: exam,
        otherFee: other,
        lateFine: fixed,
        amount,
        issueDate: ch.issueDate || getTodayDateKey(),
        dueDate: ch.dueDate || ch.issueDate || getTodayDateKey(),
        addedAt: ch.createdAt || ch.issueDate || getTodayDateKey(),
      },
    ];
  }

  private recomputeChallanTotals(ch: FeeChallan, today = getTodayDateKey()) {
    ch.dailyFineRate = ch.dailyFineRate !== undefined ? ch.dailyFineRate : 50;
    ch.graceDays = ch.graceDays !== undefined ? ch.graceDays : 5;
    if (ch.status !== 'Paid') {
      if (ch.dueDate && today > ch.dueDate) {
        const daysLate = Math.max(0, diffDaysDateKeys(ch.dueDate, today));
        ch.daysLate = daysLate;
        ch.accumulatedLateFine = daysLate * (ch.dailyFineRate || 50);
      } else {
        ch.daysLate = 0;
        ch.accumulatedLateFine = 0;
      }
    } else {
      ch.daysLate = 0;
      ch.accumulatedLateFine = 0;
    }
    ch.lateFine = (ch.fixedLateFine || 0) + (ch.accumulatedLateFine || 0);
    ch.baseAmount = (ch.tuitionFee || 0) + (ch.examFee || 0) + (ch.otherFee || 0) + (ch.lateFine || 0);
    ch.scholarshipAmount = Math.round((ch.baseAmount * (ch.scholarshipPercent || 0)) / 100);
    ch.netAmount = Math.max(0, ch.baseAmount - ch.scholarshipAmount);
  }

  private syncOverdueStatusesOnChallans(challans: FeeChallan[]): FeeChallan[] {
    const today = getTodayDateKey();
    // Auto-merge duplicate non-Paid challans for the same student + same monthLabel
    const isFullList = challans === this.state.feeChallans;
    const grouped = new Map<string, FeeChallan>();
    const mergedList: FeeChallan[] = [];
    let didMerge = false;

    for (const raw of challans) {
      const ch = raw;
      ch.dailyFineRate = ch.dailyFineRate !== undefined ? ch.dailyFineRate : 50;
      ch.graceDays = ch.graceDays !== undefined ? ch.graceDays : 5;

      if (ch.status === 'Paid') {
        mergedList.push(ch);
        continue;
      }

      const key = `${(ch.studentId || '').trim().toLowerCase()}::${(ch.monthLabel || ch.issueDate?.slice(0, 7) || '').trim().toLowerCase()}`;
      const existing = grouped.get(key);
      if (!existing) {
        grouped.set(key, ch);
        mergedList.push(ch);
      } else {
        didMerge = true;
        const prevEntries = this.buildEntryFromChallan(existing);
        const addEntries = this.buildEntryFromChallan(ch);
        const seenIds = new Set(prevEntries.map((e) => e.id));
        for (const e of addEntries) {
          if (!seenIds.has(e.id)) {
            prevEntries.push(e);
            seenIds.add(e.id);
          }
        }
        prevEntries.sort((a, b) => (a.addedAtMs || 0) - (b.addedAtMs || 0) || a.issueDate.localeCompare(b.issueDate));
        existing.entries = prevEntries;
        existing.tuitionFee = prevEntries.reduce((s, e) => s + (e.tuitionFee || 0), 0);
        existing.examFee = prevEntries.reduce((s, e) => s + (e.examFee || 0), 0);
        existing.otherFee = prevEntries.reduce((s, e) => s + (e.otherFee || 0), 0);
        existing.fixedLateFine = prevEntries.reduce((s, e) => s + (e.lateFine || 0), 0);
        if (ch.issueDate && (!existing.issueDate || ch.issueDate < existing.issueDate)) {
          existing.issueDate = ch.issueDate;
        }
        if (ch.dueDate && (!existing.dueDate || ch.dueDate > existing.dueDate)) {
          existing.dueDate = ch.dueDate;
        }
        if (ch.status === 'PendingVerification') existing.status = 'PendingVerification';
        if (!existing.paymentReference && ch.paymentReference) {
          existing.paymentReference = ch.paymentReference;
          existing.paymentBankName = ch.paymentBankName;
        }
        if (ch.scholarshipPercent > existing.scholarshipPercent) {
          existing.scholarshipPercent = ch.scholarshipPercent;
          existing.scholarshipReason = ch.scholarshipReason;
        }
        const uniqueTitles = Array.from(new Set(prevEntries.map((e) => e.title).filter(Boolean)));
        if (uniqueTitles.length > 1) {
          existing.title = uniqueTitles.slice(0, 2).join(' + ') + (uniqueTitles.length > 2 ? ` (+${uniqueTitles.length - 2})` : '');
        }
        this.recomputeChallanTotals(existing, today);
      }
    }

    if (didMerge && isFullList) {
      this.state.feeChallans = mergedList;
      try {
        this.save();
      } catch {
        // non-fatal during read
      }
    }

    return mergedList.map((ch) => {
      this.recomputeChallanTotals(ch, today);
      if (ch.status !== 'Paid') {
        if (ch.dueDate && today > ch.dueDate && ch.status === 'Unpaid') {
          ch.status = 'Overdue';
        }
      }
      return ch;
    });
  }

  public launchFees(params: {
    scope: 'all' | 'class' | 'section' | 'student';
    className?: string;
    sectionCode?: string;
    studentId?: string;
    title: string;
    monthLabel: string;
    issueDate: string;
    dueDate: string;
    tuitionFee: number;
    examFee?: number;
    otherFee?: number;
    lateFine?: number;
    dailyFineRate?: number;
    graceDays?: number;
    autoLockOnOverdue?: boolean;
    actorId: string;
  }) {
    if (!this.state.feeChallans) this.state.feeChallans = [];
    // Ensure any legacy duplicates are merged before adding new fees
    this.syncOverdueStatusesOnChallans(this.state.feeChallans);

    const tuitionFee = Math.max(0, Math.round(Number(params.tuitionFee) || 0));
    const examFee = Math.max(0, Math.round(Number(params.examFee) || 0));
    const otherFee = Math.max(0, Math.round(Number(params.otherFee) || 0));
    const fixedLateFine = Math.max(0, Math.round(Number(params.lateFine) || 0));
    const dailyFineRate = params.dailyFineRate !== undefined ? Math.max(0, Math.round(Number(params.dailyFineRate) || 0)) : 50;
    const graceDays = params.graceDays !== undefined ? Math.max(0, Math.round(Number(params.graceDays) || 0)) : 5;
    const baseAmount = tuitionFee + examFee + otherFee + fixedLateFine;
    if (baseAmount <= 0) {
      return { error: 'Total fee amount must be greater than Rs. 0.' };
    }
    const cleanIssue = /^\d{4}-\d{2}-\d{2}$/.test(params.issueDate || '') ? params.issueDate : getTodayDateKey();
    const cleanDue = /^\d{4}-\d{2}-\d{2}$/.test(params.dueDate || '')
      ? params.dueDate
      : addDaysToDateKey(cleanIssue, 10);
    const cleanMonth = params.monthLabel.trim() || cleanIssue.slice(0, 7);
    const cleanTitle = params.title.trim() || 'Monthly School Fee';

    const targets = this.state.users.filter((u) => {
      if (u.role !== 'student' || u.isActive === false) return false;
      if (params.scope === 'all') return true;
      if (params.scope === 'class') return u.className === params.className;
      if (params.scope === 'section') {
        return (u.sectionCode || '').toUpperCase() === (params.sectionCode || '').toUpperCase();
      }
      if (params.scope === 'student') {
        return u.id.toLowerCase() === (params.studentId || '').trim().toLowerCase();
      }
      return false;
    });

    if (targets.length === 0) {
      return { error: 'No active students matched the selected fee launch scope.' };
    }

    const today = getTodayDateKey();
    const nowTime = formatNowTime();
    const nowMs = Date.now();
    const monthTag = cleanIssue.slice(0, 7).replace('-', '');
    let seq = this.state.feeChallans.length + 1;
    const created: FeeChallan[] = [];
    let mergedCount = 0;

    for (const stu of targets) {
      const entry: FeeChallanEntry = {
        id: `FE-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        title: cleanTitle,
        tuitionFee,
        examFee,
        otherFee,
        lateFine: fixedLateFine,
        amount: baseAmount,
        issueDate: cleanIssue,
        dueDate: cleanDue,
        addedAt: `${nowTime} · ${today}`,
        addedAtMs: nowMs,
        addedBy: this.staffLabel(params.actorId),
      };

      const existing = this.state.feeChallans.find(
        (c) =>
          c.status !== 'Paid' &&
          c.studentId.toLowerCase() === stu.id.toLowerCase() &&
          (c.monthLabel || c.issueDate?.slice(0, 7) || '').trim().toLowerCase() === cleanMonth.toLowerCase()
      );

      if (existing) {
        mergedCount += 1;
        const prevEntries = this.buildEntryFromChallan(existing);
        prevEntries.push(entry);
        existing.entries = prevEntries;
        existing.tuitionFee = (existing.tuitionFee || 0) + tuitionFee;
        existing.examFee = (existing.examFee || 0) + examFee;
        existing.otherFee = (existing.otherFee || 0) + otherFee;
        existing.fixedLateFine = (existing.fixedLateFine || 0) + fixedLateFine;
        existing.dailyFineRate = dailyFineRate;
        existing.graceDays = graceDays;
        existing.autoLockOnOverdue = params.autoLockOnOverdue !== false;
        if (cleanDue > (existing.dueDate || '')) {
          existing.dueDate = cleanDue;
        }
        const uniqueTitles = Array.from(new Set(prevEntries.map((e) => e.title).filter(Boolean)));
        existing.title =
          uniqueTitles.length > 1
            ? uniqueTitles.slice(0, 2).join(' + ') + (uniqueTitles.length > 2 ? ` (+${uniqueTitles.length - 2})` : '')
            : cleanTitle;
        this.recomputeChallanTotals(existing, today);
        if (existing.status === 'Unpaid' && today > existing.dueDate) {
          existing.status = 'Overdue';
        }
        created.push(existing);

        this.state.notifications.unshift({
          id: `NTF-${Date.now()}-${seq++}`,
          targetUserId: stu.id,
          type: 'fee',
          title: `Fee Updated (+Rs. ${baseAmount.toLocaleString()}) · Total Rs. ${existing.netAmount.toLocaleString()}`,
          message: `${cleanTitle} (+Rs. ${baseAmount.toLocaleString()}) added to your ${cleanMonth} challan (${existing.challanNo}). Due Date: ${existing.dueDate}.`,
          createdAt: `${nowTime} · Today`,
          read: false,
        });
      } else {
        const chNo = `INV-${monthTag}-${String(seq++).padStart(4, '0')}`;
        const challan: FeeChallan = {
          id: `FEE-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
          challanNo: chNo,
          studentId: stu.id,
          studentName: stu.name || stu.id,
          guardianName: stu.guardianName || 'Parent / Guardian',
          className: stu.className,
          sectionCode: stu.sectionCode || '',
          title: cleanTitle,
          monthLabel: cleanMonth,
          issueDate: cleanIssue,
          dueDate: cleanDue,
          tuitionFee,
          examFee,
          otherFee,
          lateFine: fixedLateFine,
          fixedLateFine,
          dailyFineRate,
          graceDays,
          daysLate: 0,
          accumulatedLateFine: 0,
          baseAmount,
          scholarshipPercent: 0,
          scholarshipAmount: 0,
          netAmount: baseAmount,
          status: today > cleanDue ? 'Overdue' : 'Unpaid',
          autoLockOnOverdue: params.autoLockOnOverdue !== false,
          entries: [entry],
          createdAt: `${nowTime} · ${cleanIssue}`,
        };
        this.state.feeChallans.unshift(challan);
        created.push(challan);

        this.state.notifications.unshift({
          id: `NTF-${Date.now()}-${seq}`,
          targetUserId: stu.id,
          type: 'fee',
          title: `Fee Challan Issued · Rs. ${baseAmount.toLocaleString()}`,
          message: `${challan.title} (${challan.challanNo}) issued on ${cleanIssue}. Due Date: ${cleanDue}. Grace period: ${graceDays} days.`,
          createdAt: `${nowTime} · Today`,
          read: false,
        });
      }
    }

    this.state.notifications = this.state.notifications.slice(0, 500);
    this.addAudit({
      category: 'roster',
      badgeLabel: mergedCount > 0 ? 'Fees Combined' : 'Fees Launched',
      secondaryBadge: `${created.length} Invoices`,
      title: `${cleanTitle} Launched`,
      target:
        params.scope === 'all'
          ? 'Whole School'
          : params.scope === 'class'
          ? params.className || 'Class'
          : params.scope === 'section'
          ? params.sectionCode || 'Section'
          : targets[0].id,
      actor: this.staffLabel(params.actorId),
      changeSummary: `${created.length} challans updated (${mergedCount} combined into existing ${cleanMonth} slips) · +Rs. ${baseAmount.toLocaleString()} each · Due ${cleanDue}`,
      reason: 'Fee launch initiated by Admin',
    });
    this.save();
    return {
      createdCount: created.length - mergedCount,
      mergedCount,
      totalAffected: created.length,
      sampleChallan: created[0],
      studentIds: targets.map((t) => t.id),
    };
  }

  public deleteFeeChallan(challanId: string, actorId: string) {
    if (!this.state.feeChallans) return null;
    const idx = this.state.feeChallans.findIndex((c) => c.id === challanId);
    if (idx === -1) return null;
    const [removed] = this.state.feeChallans.splice(idx, 1);
    const stu = this.getUserById(removed.studentId);
    if (stu) {
      const stillBlocked = this.getStudentFeeLockStatus(stu, { ignoreManualLockIfPaidAll: true });
      if (!stillBlocked) {
        stu.feePortalLocked = false;
        stu.feeLockReason = undefined;
      }
    }
    this.addAudit({
      category: 'roster',
      badgeLabel: 'Fee Deleted',
      title: `Removed ${removed.challanNo} · ${removed.studentName}`,
      target: `${removed.studentId} (${removed.className})`,
      actor: this.staffLabel(actorId),
      changeSummary: `Deleted Rs. ${removed.netAmount.toLocaleString()} (${removed.monthLabel})`,
      reason: 'Fee slip removed by Admin',
    });
    this.save();
    return removed;
  }

  public updateFeeChallan(
    challanId: string,
    updates: {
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
    },
    actorId: string, deferSave = false
  ) {
    if (!this.state.feeChallans) return null;
    const ch = this.state.feeChallans.find((c) => c.id === challanId);
    if (!ch) return null;

    if (updates.removeEntryId) {
      const currentEntries = this.buildEntryFromChallan(ch);
      const nextEntries = currentEntries.filter((e) => e.id !== updates.removeEntryId);
      if (nextEntries.length === 0) {
        this.deleteFeeChallan(challanId, actorId);
        return { deleted: true, id: challanId, studentId: ch.studentId, challanNo: ch.challanNo } as unknown as FeeChallan;
      }
      ch.entries = nextEntries;
      ch.tuitionFee = nextEntries.reduce((s, e) => s + (e.tuitionFee || 0), 0);
      ch.examFee = nextEntries.reduce((s, e) => s + (e.examFee || 0), 0);
      ch.otherFee = nextEntries.reduce((s, e) => s + (e.otherFee || 0), 0);
      ch.fixedLateFine = nextEntries.reduce((s, e) => s + (e.lateFine || 0), 0);
      const dates = nextEntries.map((e) => e.dueDate).filter(Boolean).sort();
      if (dates.length > 0) ch.dueDate = dates[dates.length - 1];
      const issues = nextEntries.map((e) => e.issueDate).filter(Boolean).sort();
      if (issues.length > 0) ch.issueDate = issues[0];
      const uniqueTitles = Array.from(new Set(nextEntries.map((e) => e.title).filter(Boolean)));
      ch.title =
        uniqueTitles.length > 1
          ? uniqueTitles.slice(0, 2).join(' + ') + (uniqueTitles.length > 2 ? ` (+${uniqueTitles.length - 2})` : '')
          : uniqueTitles[0] || ch.title;
    } else if (Array.isArray(updates.entries) && updates.entries.length > 0) {
      ch.entries = updates.entries.map((e) => ({
        ...e,
        tuitionFee: Math.max(0, Math.round(Number(e.tuitionFee) || 0)),
        examFee: Math.max(0, Math.round(Number(e.examFee) || 0)),
        otherFee: Math.max(0, Math.round(Number(e.otherFee) || 0)),
        lateFine: Math.max(0, Math.round(Number(e.lateFine) || 0)),
        amount:
          Math.max(0, Math.round(Number(e.tuitionFee) || 0)) +
          Math.max(0, Math.round(Number(e.examFee) || 0)) +
          Math.max(0, Math.round(Number(e.otherFee) || 0)) +
          Math.max(0, Math.round(Number(e.lateFine) || 0)),
      }));
      ch.tuitionFee = ch.entries.reduce((s, e) => s + e.tuitionFee, 0);
      ch.examFee = ch.entries.reduce((s, e) => s + e.examFee, 0);
      ch.otherFee = ch.entries.reduce((s, e) => s + e.otherFee, 0);
      ch.fixedLateFine = ch.entries.reduce((s, e) => s + e.lateFine, 0);
    }

    if (updates.title !== undefined && updates.title.trim()) ch.title = updates.title.trim();
    if (updates.monthLabel !== undefined && updates.monthLabel.trim()) ch.monthLabel = updates.monthLabel.trim();
    if (updates.issueDate && /^\d{4}-\d{2}-\d{2}$/.test(updates.issueDate)) ch.issueDate = updates.issueDate;
    if (updates.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(updates.dueDate)) ch.dueDate = updates.dueDate;
    if (!updates.removeEntryId && !updates.entries) {
      if (updates.tuitionFee !== undefined) ch.tuitionFee = Math.max(0, Math.round(Number(updates.tuitionFee) || 0));
      if (updates.examFee !== undefined) ch.examFee = Math.max(0, Math.round(Number(updates.examFee) || 0));
      if (updates.otherFee !== undefined) ch.otherFee = Math.max(0, Math.round(Number(updates.otherFee) || 0));
      if (updates.fixedLateFine !== undefined) ch.fixedLateFine = Math.max(0, Math.round(Number(updates.fixedLateFine) || 0));
      if (updates.lateFine !== undefined && updates.fixedLateFine === undefined) {
        ch.fixedLateFine = Math.max(0, Math.round(Number(updates.lateFine) || 0));
      }
      // If editing a single-entry challan directly, keep its history entry in sync
      if (Array.isArray(ch.entries) && ch.entries.length === 1) {
        const e0 = ch.entries[0];
        e0.title = ch.title;
        e0.issueDate = ch.issueDate;
        e0.dueDate = ch.dueDate;
        e0.tuitionFee = ch.tuitionFee;
        e0.examFee = ch.examFee;
        e0.otherFee = ch.otherFee;
        e0.lateFine = ch.fixedLateFine || 0;
        e0.amount = e0.tuitionFee + e0.examFee + e0.otherFee + e0.lateFine;
      }
    }
    if (updates.dailyFineRate !== undefined) ch.dailyFineRate = Math.max(0, Math.round(Number(updates.dailyFineRate) || 0));
    if (updates.graceDays !== undefined) ch.graceDays = Math.max(0, Math.round(Number(updates.graceDays) || 0));
    if (updates.autoLockOnOverdue !== undefined) ch.autoLockOnOverdue = Boolean(updates.autoLockOnOverdue);

    const today = getTodayDateKey();
    if (updates.scholarshipPercent !== undefined) {
      ch.scholarshipPercent = Math.max(0, Math.min(100, Number(updates.scholarshipPercent) || 0));
      ch.scholarshipReason = updates.scholarshipReason?.trim() || ch.scholarshipReason || 'Merit / Need Scholarship';
    }
    if (updates.status) {
      ch.status = updates.status;
      if (updates.status === 'Paid') {
        ch.paidAt = getTodayDateKey();
      } else {
        ch.paidAt = undefined;
      }
    }
    this.recomputeChallanTotals(ch, today);

    const stu = this.getUserById(ch.studentId);
    if (stu && ch.status === 'Paid') {
      const stillBlocked = this.getStudentFeeLockStatus(stu, { ignoreManualLockIfPaidAll: true });
      if (!stillBlocked) {
        stu.feePortalLocked = false;
        stu.feeLockReason = undefined;
      }
    }

    const nowTime = formatNowTime();
    const isScholarship = updates.scholarshipPercent !== undefined && updates.scholarshipPercent > 0;
    this.addAudit({
      category: 'roster',
      badgeLabel: isScholarship ? `Scholarship ${ch.scholarshipPercent}%` : ch.status === 'Paid' ? 'Fee Paid' : updates.removeEntryId ? 'Entry Removed' : 'Fee Updated',
      title: `${ch.challanNo} · ${ch.studentName}`,
      target: `${ch.studentId} (${ch.className})`,
      actor: this.staffLabel(actorId),
      changeSummary: `Net Rs. ${ch.netAmount.toLocaleString()} (Base ${ch.baseAmount.toLocaleString()} - ${ch.scholarshipPercent}% Scholarship) · ${ch.status}`,
      reason: ch.scholarshipReason || 'Fee invoice updated by Admin',
    });

    this.state.notifications.unshift({
      id: `NTF-${Date.now()}-FEEU`,
      targetUserId: ch.studentId,
      type: 'fee',
      title: isScholarship
        ? `Scholarship Applied (${ch.scholarshipPercent}% Off)`
        : ch.status === 'Paid'
        ? `Fee Payment Confirmed · ${ch.challanNo}`
        : `Fee Invoice Updated · ${ch.challanNo}`,
      message: isScholarship
        ? `A ${ch.scholarshipPercent}% scholarship (-Rs. ${ch.scholarshipAmount.toLocaleString()}) was applied to ${ch.challanNo}. Payable Amount: Rs. ${ch.netAmount.toLocaleString()}.`
        : ch.status === 'Paid'
        ? `Your fee invoice ${ch.challanNo} (Rs. ${ch.netAmount.toLocaleString()}) has been marked Paid.`
        : `Your fee invoice ${ch.challanNo} was updated. Net Payable: Rs. ${ch.netAmount.toLocaleString()} (Due ${ch.dueDate}).`,
      createdAt: `${nowTime} · Today`,
      read: false,
    });
    this.state.notifications = this.state.notifications.slice(0, 500);
    if (!deferSave) this.save();
    return ch;
  }

  public setStudentFeeLock(studentId: string, locked: boolean, reason: string | undefined, actorId: string) {
    const stu = this.state.users.find(
      (u) => u.role === 'student' && u.id.toLowerCase() === studentId.trim().toLowerCase()
    );
    if (!stu) return null;
    stu.feePortalLocked = locked;
    stu.feeLockReason = locked
      ? reason?.trim() || 'Student portal locked due to pending / overdue fee challan.'
      : undefined;

    this.addAudit({
      category: 'roster',
      badgeLabel: locked ? 'Fee Portal Locked' : 'Fee Portal Unlocked',
      title: `${stu.id} Portal ${locked ? 'Locked' : 'Unlocked'}`,
      target: `${stu.name || stu.id} (${stu.className})`,
      actor: this.staffLabel(actorId),
      changeSummary: stu.feeLockReason || 'Fee access restored',
      reason: 'Fee lock policy enforced by Admin',
    });

    this.state.notifications.unshift({
      id: `NTF-${Date.now()}-FEELK`,
      targetUserId: stu.id,
      type: 'fee',
      title: locked ? 'Portal Locked · Pending Fee' : 'Portal Unlocked · Fee Cleared',
      message: locked
        ? stu.feeLockReason!
        : 'Your student portal access has been restored by Administration.',
      createdAt: `${formatNowTime()} · Today`,
      read: false,
    });
    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
    return stu;
  }

  public setClassFeeLock(className: string, locked: boolean, reason: string | undefined, actorId: string) {
    const students = this.state.users.filter(
      (u) => u.role === 'student' && u.className === className && u.isActive !== false
    );
    const lockReason = locked
      ? reason?.trim() || `Class ${className} portals locked due to unpaid school fee policy.`
      : undefined;

    const affectedStudentIds: string[] = [];
    const nowTime = formatNowTime();
    for (const stu of students) {
      stu.feePortalLocked = locked;
      stu.feeLockReason = lockReason;
      affectedStudentIds.push(stu.id);

      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-CFLK-${stu.id}`,
        targetUserId: stu.id,
        type: 'fee',
        title: locked ? `Class ${className} Portal Locked` : `Class ${className} Portal Restored`,
        message: locked
          ? (lockReason || 'Portal locked by Principal due to pending fees.')
          : 'Your class portal access has been restored.',
        createdAt: `${nowTime} · Today`,
        read: false,
      });
    }

    this.addAudit({
      category: 'roster',
      badgeLabel: locked ? 'Class Fee Locked' : 'Class Fee Unlocked',
      title: `${className} (${affectedStudentIds.length} Students) ${locked ? 'Locked' : 'Unlocked'}`,
      target: className,
      actor: this.staffLabel(actorId),
      changeSummary: locked
        ? `Locked fee portals for all ${affectedStudentIds.length} students in ${className}`
        : `Restored fee portal access for all ${affectedStudentIds.length} students in ${className}`,
      reason: lockReason || 'Class-level fee enforcement by Admin',
    });

    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
    return { className, locked, affectedCount: affectedStudentIds.length, affectedStudentIds };
  }

  public submitStudentFeePaymentProof(
    challanId: string,
    studentId: string,
    bankProvider: BankProvider,
    paymentReference: string,
    paymentDate?: string,
    paidAmount?: number,
    customBankName?: string,
    paymentProofMode?: 'computerized_receipt_deleted' | 'manual_trx'
  ) {
    if (!this.state.feeChallans) return { error: 'Challan not found.' };
    const ch = this.state.feeChallans.find(
      (c) => c.id === challanId && c.studentId.toLowerCase() === studentId.toLowerCase()
    );
    if (!ch) return { error: 'Fee challan not found.' };
    const ref = paymentReference.trim();
    if (ref.length < 3) return { error: 'Please enter a valid Transaction / Receipt ID (TRX).' };

    const bank = this.getBankAccounts(true).find((b) => b.provider === bankProvider || b.id === bankProvider);
    if (ch.status==='Paid') return {error:'Challan already paid.'};
    if(ch.status!=='PendingVerification') { ch.opened=Date.now(); ch.escalated=false; }
    ch.status = 'PendingVerification';
    ch.paymentBankProvider = bank?.provider || bankProvider || 'other';
    ch.paymentBankName = customBankName?.trim() || bank?.bankName || (bankProvider && bankProvider !== 'other' ? bankProvider.toUpperCase() : 'Bank Transfer');
    ch.paymentReference = ref;
    ch.paymentDate = paymentDate || getTodayDateKey();
    ch.paidAmount = paidAmount !== undefined && paidAmount > 0 ? paidAmount : ch.netAmount;
    ch.paymentProofMode = paymentProofMode || 'manual_trx';
    if (paymentProofMode === 'computerized_receipt_deleted') {
      ch.receiptDeletedAt = `${formatNowTime()} · ${getTodayDateKey()}`;
    }
    ch.rejectionReason = undefined;

    this.addAudit({
      category: 'roster',
      badgeLabel: 'Fee Proof Submitted',
      title: `${ch.challanNo} · ${ch.studentName}`,
      target: `${ch.paymentBankName} · TRX #${ref}`,
      actor: `${ch.studentName} (${ch.studentId})`,
      changeSummary: `Rs. ${ch.netAmount.toLocaleString()} submitted via ${ch.paymentBankName} · TRX: ${ref}${ch.receiptDeletedAt ? ' (receipt auto-read & image deleted)' : ''} (awaiting verification)`,
      reason: 'Student submitted bank payment reference',
    });

    this.routeNotice('fees',{
      id: `NTF-${Date.now()}-FPR`,
      targetUserId: 'admin',
      type: 'fee',
      title: `Fee Receipt Submitted · ${ch.studentId}`,
      message: `${ch.studentName} (${ch.className}) submitted TRX #${ref} via ${ch.paymentBankName} for ${ch.challanNo} (Rs. ${ch.netAmount.toLocaleString()}).`,
      createdAt: `${formatNowTime()} · Today`,
      read: false,
    });
    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
    return { challan: ch };
  }

  public getTourRegistrations(studentId?: string): TourRegistration[] {
    const list = Array.isArray(this.state.tourRegistrations) ? this.state.tourRegistrations : [];
    if (!studentId) return list;
    return list.filter((r) => r.studentId.toLowerCase() === studentId.toLowerCase());
  }

  public getFormSubmissions(userId?: string): FormSubmissionRecord[] {
    const list = Array.isArray(this.state.formSubmissions) ? this.state.formSubmissions : [];
    if (!userId) return list;
    return list.filter((s) => s.userId.toLowerCase() === userId.toLowerCase());
  }

  public submitDataForm(
    announcementId: string,
    userId: string,
    answers: Record<string, string>,
    files: Record<string, CompressedFilePayload>
  ): { submission: FormSubmissionRecord } | { error: string } {
    const ann = (this.state.announcements || []).find((a) => a.id === announcementId && a.category === 'form');
    if (!ann) return { error: 'Form notice not found.' };
    const usr = this.getUserById(userId);
    if (!usr || (usr.role !== 'student' && usr.role !== 'teacher')) {
      return { error: 'Student or teacher account required.' };
    }
    const cleanAnswers: Record<string, string> = {};
    for (const [k, v] of Object.entries(answers || {})) {
      cleanAnswers[String(k).slice(0, 60)] = String(v ?? '').trim().slice(0, 1200);
    }
    const cleanFiles: Record<string, CompressedFilePayload> = {};
    for (const [k, payload] of Object.entries(files || {})) {
      if (!payload || typeof payload !== 'object' || typeof payload.data !== 'string') continue;
      if (payload.data.length > 360_000) {
        return { error: `File "${payload.name || k}" is too large even after compression.` };
      }
      const enc = payload.encoding === 'gzip' || payload.encoding === 'image' ? payload.encoding : 'none';
      cleanFiles[String(k).slice(0, 60)] = {
        name: String(payload.name || 'document').slice(0, 140),
        mime: String(payload.mime || 'application/octet-stream').slice(0, 100),
        encoding: enc,
        data: payload.data,
        originalSize: Math.max(0, Number(payload.originalSize) || 0),
        compressedSize: Math.max(0, Number(payload.compressedSize) || 0),
      };
    }
    const fields = ann.formFields || [];
    for (const f of fields) {
      if (!f.required) continue;
      if (f.type === 'photo' || f.type === 'file') {
        if (!cleanFiles[f.id]) return { error: `Please upload required file: ${f.label}` };
      } else {
        if (!cleanAnswers[f.id]) return { error: `Please fill required field: ${f.label}` };
      }
    }
    if (!Array.isArray(this.state.formSubmissions)) this.state.formSubmissions = [];
    const nowStr = `${formatNowTime()} · ${getTodayDateKey()}`;
    const existing = this.state.formSubmissions.find(
      (s) => s.announcementId === announcementId && s.userId.toLowerCase() === userId.toLowerCase()
    );
    if (existing) {
      existing.answers = cleanAnswers;
      existing.files = { ...(existing.files || {}), ...cleanFiles };
      existing.updatedAt = nowStr;
      this.save();
      return { submission: existing };
    }
    const sub: FormSubmissionRecord = {
      id: `FRM-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      announcementId,
      userId: usr.id,
      userName: usr.name,
      userRole: usr.role,
      className: usr.className,
      sectionCode: usr.sectionCode,
      answers: cleanAnswers,
      files: cleanFiles,
      createdAt: nowStr,
      createdAtMs: Date.now(),
    };
    this.state.formSubmissions.unshift(sub);
    this.routeNotice('announcements', {
      id: `NTF-${Date.now()}-FRMSUB`,
      targetUserId: 'admin',
      type: 'announcement',
      title: `Form Submitted · ${usr.name}`,
      message: `${usr.name} (${usr.className || usr.role}) submitted "${ann.title}".`,
      createdAt: `${formatNowTime()} · Today`,
      read: false,
    });
    this.save();
    return { submission: sub };
  }

  public deleteFormSubmission(submissionId: string): boolean {
    const list = this.state.formSubmissions || [];
    const next = list.filter((s) => s.id !== submissionId);
    if (next.length === list.length) return false;
    this.state.formSubmissions = next;
    this.save();
    return true;
  }

  public registerForTour(
    announcementId: string,
    studentId: string,
    answers: Record<string, string>
  ): { registration: TourRegistration } | { error: string } {
    const ann = (this.state.announcements || []).find((a) => a.id === announcementId && a.category === 'tour');
    if (!ann) return { error: 'Tour notice not found.' };
    const stu = this.getUserById(studentId);
    if (!stu) return { error: 'Student account not found.' };
    if (!Array.isArray(this.state.tourRegistrations)) this.state.tourRegistrations = [];
    const existing = this.state.tourRegistrations.find(
      (r) => r.announcementId === announcementId && r.studentId.toLowerCase() === studentId.toLowerCase()
    );
    const cleanAnswers: Record<string, string> = {};
    for (const [k, v] of Object.entries(answers || {})) {
      cleanAnswers[String(k).slice(0, 60)] = String(v || '').trim().slice(0, 240);
    }
    if (existing) {
      existing.answers = cleanAnswers;
      this.save();
      return { registration: existing };
    }
    const reg: TourRegistration = {
      id: `TOUR-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      announcementId,
      studentId: stu.id,
      studentName: stu.name,
      className: stu.className || 'Class',
      sectionCode: stu.sectionCode,
      answers: cleanAnswers,
      feeAmount: Math.max(0, Number(ann.tourFee || 0)),
      status: Number(ann.tourFee || 0) > 0 ? 'pending_fee' : 'paid',
      createdAt: `${formatNowTime()} · ${getTodayDateKey()}`,
      createdAtMs: Date.now(),
    };
    this.state.tourRegistrations.unshift(reg);
    this.routeNotice('announcements', {
      id: `NTF-${Date.now()}-TOURREG`,
      targetUserId: 'admin',
      type: 'announcement',
      title: `New Trip Registration · ${stu.name}`,
      message: `${stu.name} (${stu.className || ''}) registered for "${ann.title}" (${reg.status === 'paid' ? 'No Fee' : `Fee Pending: Rs. ${reg.feeAmount.toLocaleString()}`}).`,
      createdAt: `${formatNowTime()} · Today`,
      read: false,
    });
    this.save();
    return { registration: reg };
  }

  public submitTourPaymentProof(
    announcementId: string,
    studentId: string,
    paymentBankName: string,
    paymentReference: string,
    proofMode?: 'computerized_receipt_deleted' | 'manual_trx'
  ): { registration: TourRegistration } | { error: string } {
    if (!Array.isArray(this.state.tourRegistrations)) return { error: 'Registration not found.' };
    const reg = this.state.tourRegistrations.find(
      (r) => r.announcementId === announcementId && r.studentId.toLowerCase() === studentId.toLowerCase()
    );
    if (!reg) return { error: 'Please complete the registration form first.' };
    const ref = paymentReference.trim();
    if (ref.length < 3) return { error: 'Please provide a valid Transaction ID.' };
    reg.paymentBankName = paymentBankName.trim() || 'Bank Transfer';
    reg.paymentReference = ref;
    reg.paymentProofMode = proofMode || 'manual_trx';
    if (proofMode === 'computerized_receipt_deleted') {
      reg.receiptDeletedAt = `${formatNowTime()} · ${getTodayDateKey()}`;
    }
    reg.status = 'proof_submitted';
    this.routeNotice('announcements', {
      id: `NTF-${Date.now()}-TOURPRF`,
      targetUserId: 'admin',
      type: 'fee',
      title: `Trip Payment Proof · ${reg.studentName}`,
      message: `${reg.studentName} (${reg.className}) sent ${reg.paymentBankName} TRX #${ref} for trip payment.`,
      createdAt: `${formatNowTime()} · Today`,
      read: false,
    });
    this.save();
    return { registration: reg };
  }

  public verifyTourRegistration(
    regId: string,
    action: 'paid' | 'pending_fee'
  ): { registration: TourRegistration } | { error: string } {
    const reg = (this.state.tourRegistrations || []).find((r) => r.id === regId);
    if (!reg) return { error: 'Trip registration not found.' };
    reg.status = action;
    if (action === 'paid') {
      reg.paidAt = `${formatNowTime()} · ${getTodayDateKey()}`;
      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-TOURPAID`,
        targetUserId: reg.studentId,
        type: 'fee',
        title: `Trip Fee Confirmed`,
        message: `Your trip payment (TRX #${reg.paymentReference || 'Manual'}) has been confirmed by the school.`,
        createdAt: `${formatNowTime()} · Today`,
        read: false,
      });
    }
    this.save();
    return { registration: reg };
  }

  public verifyStudentFeePaymentProof(
    challanId: string,
    action: 'verify' | 'reject',
    rejectionReason: string | undefined,
    actorId: string
  ) {
    if (!this.state.feeChallans) return { error: 'No fee challans found.' };
    const ch = this.state.feeChallans.find((c) => c.id === challanId);
    if (!ch) return { error: 'Fee challan not found.' };

    const today = getTodayDateKey();
    const nowTime = formatNowTime();
    const stu = this.getUserById(ch.studentId);

    if (action === 'verify') {
      ch.status = 'Paid';
      ch.paidAt = today;
      ch.verifiedBy = actorId;
      ch.verifiedAt = `${nowTime} · ${today}`;
      ch.rejectionReason = undefined;

      // Unlock student portal if this was the last unpaid fee
      if (stu) {
        const otherUnpaid = (this.state.feeChallans || []).filter(
          (c) => c.studentId.toLowerCase() === stu.id.toLowerCase() && c.status !== 'Paid' && c.id !== ch.id
        );
        if (otherUnpaid.length === 0) {
          stu.feePortalLocked = false;
          stu.feeLockReason = undefined;
        }
      }

      this.addAudit({
        category: 'roster',
        badgeLabel: 'TRX Verified & Paid',
        title: `${ch.challanNo} · Rs. ${ch.netAmount.toLocaleString()}`,
        target: `${ch.studentName} (${ch.studentId}) · TRX #${ch.paymentReference || 'N/A'}`,
      actor: this.staffLabel(actorId),
        changeSummary: `Verified ${ch.paymentBankName || 'Bank'} transaction #${ch.paymentReference || ''}. Status set to PAID.`,
        reason: 'Payment verified and confirmed by Principal/Admin',
      });

      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-VP`,
        targetUserId: ch.studentId,
        type: 'fee',
        title: `Payment Verified & Paid · ${ch.challanNo}`,
        message: `Your fee payment of Rs. ${ch.netAmount.toLocaleString()} via ${ch.paymentBankName || 'Bank'} (TRX #${ch.paymentReference || ''}) has been verified. Status is now PAID.`,
        createdAt: `${nowTime} · Today`,
        read: false,
      });
    } else {
      ch.status = today > ch.dueDate ? 'Overdue' : 'Unpaid';
      ch.rejectionReason =
        rejectionReason?.trim() ||
        'Transaction ID or payment reference was not found in school account. Please re-check and submit valid TRX.';
      ch.verifiedBy = undefined;
      ch.verifiedAt = undefined;

      this.addAudit({
        category: 'roster',
        badgeLabel: 'TRX Rejected',
        title: `${ch.challanNo} · TRX Proof Rejected`,
        target: `${ch.studentName} (${ch.studentId}) · Ref: ${ch.paymentReference || ''}`,
      actor: this.staffLabel(actorId),
        changeSummary: `Rejected payment reference #${ch.paymentReference || ''}. Reason: ${ch.rejectionReason}`,
        reason: ch.rejectionReason,
      });

      this.state.notifications.unshift({
        id: `NTF-${Date.now()}-RP`,
        targetUserId: ch.studentId,
        type: 'fee',
        title: `Payment TRX Rejected · ${ch.challanNo}`,
        message: `Your payment submission for ${ch.challanNo} was rejected: "${ch.rejectionReason}". Please re-submit a valid TRX reference.`,
        createdAt: `${nowTime} · Today`,
        read: false,
      });
    }

    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
    return { ok: true, challan: ch };
  }

  public getStudentFeeLockStatus(
    user: StoredUserRecord,
    opts?: { ignoreManualLockIfPaidAll?: boolean }
  ): StudentFeeLockNotice | null {
    if (user.role !== 'student') return null;
    const today = getTodayDateKey();
    const myChallans = this.syncOverdueStatusesOnChallans(
      (this.state.feeChallans || []).filter((c) => c.studentId.toLowerCase() === user.id.toLowerCase())
    );
    const unpaidChallans = myChallans.filter((c) => c.status !== 'Paid');

    // Auto-lock applies ONLY after the 5-day grace period has passed (i.e. daysLate > graceDays)!
    // During days 1 to 5 past due date, the portal continues to work with late fine accruing!
    const overdueLockedChallans = unpaidChallans.filter((c) => {
      if (!c.autoLockOnOverdue || !c.dueDate || today <= c.dueDate) return false;
      const daysLate = Math.max(0, diffDaysDateKeys(c.dueDate, today));
      const grace = c.graceDays !== undefined ? c.graceDays : 5;
      return daysLate > grace;
    });

    if (opts?.ignoreManualLockIfPaidAll && unpaidChallans.length === 0) {
      return null;
    }

    const isManuallyLocked = Boolean(user.feePortalLocked);
    if (!isManuallyLocked && overdueLockedChallans.length === 0) {
      return null;
    }

    const totalDue = unpaidChallans.reduce((acc, c) => acc + c.netAmount, 0);
    const reason = isManuallyLocked
      ? user.feeLockReason || 'Portal access is locked by Administration due to unpaid school fee.'
      : `Fee submission 5-day grace period for ${overdueLockedChallans[0].challanNo} (Due: ${overdueLockedChallans[0].dueDate}) has expired. Daily late fine accrued: Rs. ${(overdueLockedChallans[0].accumulatedLateFine || 0).toLocaleString()}. Please submit fee TRX reference to unlock your portal.`;

    return {
      studentId: user.id,
      studentName: user.name || user.id,
      className: user.className,
      sectionCode: user.sectionCode,
      schoolName: this.state.schoolName || 'MarkIt Model Academy',
      schoolLogo: this.state.schoolLogo,
      reason,
      totalDue,
      overdueCount: overdueLockedChallans.length || unpaidChallans.length,
      challans: myChallans,
      bankAccounts: this.getBankAccounts(true),
    };
  }

  public getStats(): {
    teacherCount: number;
    studentCount: number;
    activeSessions: number;
    factoryResetDone: boolean;
  } {
    let teacherCount = 0;
    let studentCount = 0;
    for (const u of this.state.users) {
      if (u.role === 'teacher') teacherCount++;
      else if (u.role === 'student') studentCount++;
    }
    return {
      teacherCount,
      studentCount,
      activeSessions: Object.keys(this.state.sessions).length,
      factoryResetDone: Boolean(this.state.factoryResetDone),
    };
  }

  public addHxAITeacherUsageLog(params: {
    teacherId: string;
    teacherName: string;
    toolType: HxAITeacherToolType;
    purposeLabel: string;
    className?: string;
    subjectName?: string;
    summary: string;
    exportFormat?: 'pdf' | 'doc' | 'xlsx' | 'png';
  }): HxAITeacherUsageLog {
    if (!Array.isArray(this.state.hxaiTeacherUsageLogs)) {
      this.state.hxaiTeacherUsageLogs = [];
    }
    const entry: HxAITeacherUsageLog = {
      id: `hxlog-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      teacherId: params.teacherId,
      teacherName: params.teacherName,
      toolType: params.toolType,
      purposeLabel: params.purposeLabel,
      className: params.className,
      subjectName: params.subjectName,
      summary: params.summary.slice(0, 240),
      exportFormat: params.exportFormat,
      timestampMs: Date.now(),
      createdAt: new Date().toISOString(),
    };
    this.state.hxaiTeacherUsageLogs.unshift(entry);
    if (this.state.hxaiTeacherUsageLogs.length > 500) {
      this.state.hxaiTeacherUsageLogs = this.state.hxaiTeacherUsageLogs.slice(0, 500);
    }
    this.save();
    return entry;
  }

  public getHxAITeacherUsageLogs(): HxAITeacherUsageLog[] {
    return Array.isArray(this.state.hxaiTeacherUsageLogs)
      ? this.state.hxaiTeacherUsageLogs
      : [];
  }

  public getAdminUser(): StoredUserRecord | undefined {
    return this.state.users.find((u) => u.role === 'admin');
  }

  public updateAdminCredentials(params: {
    adminId?: string;
    principalName?: string;
    password?: string;
  }): StoredUserRecord | null {
    const admin = this.state.users.find((u) => u.role === 'admin');
    if (!admin) return null;
    const prevId = admin.id;
    if (params.adminId && params.adminId.trim()) {
      const nextId = params.adminId.trim();
      admin.id = nextId;
      admin.previousIds = nextId.toLowerCase() === 'admin' ? ['principal'] : [];
      if (prevId.toLowerCase() !== nextId.toLowerCase()) {
        for (const sess of Object.values(this.state.sessions)) {
          if (sess.userId.toLowerCase() === prevId.toLowerCase()) {
            sess.userId = nextId;
          }
        }
      }
    }
    if (params.principalName && params.principalName.trim()) {
      admin.name = params.principalName.trim();
    }
    if (params.password && params.password.trim().length >= 4) {
      admin.passwordHash = hashPassword(params.password.trim());
      admin.visiblePassword = null;
      this.state.adminSetupDone = true;
    }
    this.save();
    return admin;
  }

  public factoryReset(actorId: string): {
    clearedTeachers: number;
    clearedStudents: number;
    clearedAttendanceDays: number;
  } {
    let clearedTeachers = 0;
    let clearedStudents = 0;
    for (const u of this.state.users) {
      if (u.role === 'teacher') clearedTeachers++;
      else if (u.role === 'student') clearedStudents++;
    }
    const clearedAttendanceDays = Object.keys(this.state.attendanceByDate).length;

    const admins = this.state.users.filter((u) => u.role === 'admin');
    const adminUser = admins[0] || makeAdminRecord();
    const adminIdsLower = new Set(
      [adminUser.id, ...(adminUser.previousIds || []), 'admin', 'principal'].map((s) =>
        s.toLowerCase()
      )
    );

    const emptyClasses = createEmptyClasses();
    const emptySections = makeInitialSectionConfigs([adminUser], true);
    const todayKey = getTodayDateKey();

    this.state.users = [adminUser];
    this.state.classes = emptyClasses;
    this.state.enabledSections = emptySections;
    this.state.feeChallans = [];
    this.state.attendanceByDate = { [todayKey]: cloneClassesForDate(emptyClasses, todayKey) };
    this.state.teacherAllocations = [];
    this.state.subjectClasses = [];
    this.state.courseMaterials = [];
    this.state.leaveRequests = [];
    this.state.teacherAttendanceByDate = {};
    this.state.teacherSubstitutions = [];
    this.state.freePoolTeacherIds = [];
    this.state.examSchedules = [];
    this.state.examRooms = makeDefaultExamRooms();
    this.state.examCycles = [];
    this.state.examPapers = [];
    this.state.examResultSubmissions = [];
    this.state.auditEvents = [];
    this.state.watchlist = [];
    this.state.notifications = [];
    this.state.announcements = [];
    this.state.passwordResetRequests = [];
    this.state.broadcastSentAt = null;
    this.state.bulkPasswordOverrides = undefined;
    this.state.hxaiTeacherUsageLogs = [];
    this.state.factoryResetDone = true;
    this.state.allowCatalogLazySeed = false;

    const nextSessions: Record<string, PersistedSession> = {};
    for (const [tok, sess] of Object.entries(this.state.sessions)) {
      if (adminIdsLower.has(sess.userId.toLowerCase())) {
        nextSessions[tok] = sess;
      }
    }
    this.state.sessions = nextSessions;

    const nextBindings: Record<string, DeviceBinding> = {};
    for (const [devId, binding] of Object.entries(this.state.deviceBindings)) {
      if (adminIdsLower.has(binding.userId.toLowerCase())) {
        nextBindings[devId] = binding;
      }
    }
    this.state.deviceBindings = nextBindings;

    this.state.pushSubscriptions = (this.state.pushSubscriptions || []).filter((sub) =>
      adminIdsLower.has(sub.userId.toLowerCase())
    );

    void actorId;
    this.save();
    return {
      clearedTeachers,
      clearedStudents,
      clearedAttendanceDays,
    };
  }

  // ==================== EXAM ROOMS, CYCLES, PAPERS & RESULTS ====================

  public getExamRooms(): ExamRoomConfig[] {
    if (!Array.isArray(this.state.examRooms) || this.state.examRooms.length === 0) {
      this.state.examRooms = makeDefaultExamRooms();
    }
    return this.state.examRooms;
  }

  public upsertExamRoom(input: {
    id?: string;
    roomNumber: string;
    name?: string;
    isHall?: boolean;
    rowsCount: number;
    seatsPerRow: number;
    active?: boolean;
  }): ExamRoomConfig {
    const rooms = this.getExamRooms();
    const rowsCount = Math.max(1, Math.min(30, Math.round(Number(input.rowsCount) || 4)));
    const seatsPerRow = Math.max(1, Math.min(40, Math.round(Number(input.seatsPerRow) || 6)));
    const totalCapacity = rowsCount * seatsPerRow;
    const roomNumber = input.roomNumber.trim() || `Room-${rooms.length + 1}`;
    const name = (input.name || (input.isHall ? `Hall ${roomNumber}` : `Room ${roomNumber}`)).trim();

    let existing = input.id ? rooms.find((r) => r.id === input.id) : undefined;
    if (!existing) {
      existing = {
        id: `room-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        roomNumber,
        name,
        isHall: Boolean(input.isHall),
        rowsCount,
        seatsPerRow,
        totalCapacity,
        active: input.active !== false,
      };
      rooms.push(existing);
    } else {
      existing.roomNumber = roomNumber;
      existing.name = name;
      existing.isHall = Boolean(input.isHall);
      existing.rowsCount = rowsCount;
      existing.seatsPerRow = seatsPerRow;
      existing.totalCapacity = totalCapacity;
      if (input.active !== undefined) existing.active = Boolean(input.active);
    }
    this.state.examRooms = rooms;
    this.save();
    return existing;
  }

  public bulkCreateExamRooms(input: {
    prefix?: string;
    count?: number;
    useClassRooms?: boolean;
    rowsCount: number;
    seatsPerRow: number;
    isHall?: boolean;
  }): ExamRoomConfig[] {
    const rooms = this.getExamRooms();
    const rowsCount = Math.max(1, Math.min(30, Math.round(Number(input.rowsCount) || 4)));
    const seatsPerRow = Math.max(1, Math.min(40, Math.round(Number(input.seatsPerRow) || 6)));
    const totalCapacity = rowsCount * seatsPerRow;
    const existingCodes = new Set(rooms.map((r) => r.roomNumber.trim().toLowerCase()));
    const created: ExamRoomConfig[] = [];

    if (input.useClassRooms) {
      const classRooms = Array.from(
        new Set(
          (this.state.classes || [])
            .map((c) => c.room?.trim() || c.gradeLabel?.trim())
            .filter((v): v is string => Boolean(v))
        )
      );
      for (const label of classRooms) {
        if (existingCodes.has(label.toLowerCase())) continue;
        const rec: ExamRoomConfig = {
          id: `room-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          roomNumber: label,
          name: input.isHall ? `Hall ${label}` : `Room ${label}`,
          isHall: Boolean(input.isHall),
          rowsCount,
          seatsPerRow,
          totalCapacity,
          active: true,
        };
        rooms.push(rec);
        created.push(rec);
        existingCodes.add(label.toLowerCase());
      }
    } else {
      const prefix = (input.prefix || 'Room').trim();
      const count = Math.max(1, Math.min(30, Math.round(Number(input.count) || 5)));
      for (let i = 1; i <= count; i++) {
        const code = `${prefix}-${i}`;
        if (existingCodes.has(code.toLowerCase())) continue;
        const rec: ExamRoomConfig = {
          id: `room-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          roomNumber: code,
          name: input.isHall ? `Hall ${code}` : `Room ${code}`,
          isHall: Boolean(input.isHall),
          rowsCount,
          seatsPerRow,
          totalCapacity,
          active: true,
        };
        rooms.push(rec);
        created.push(rec);
        existingCodes.add(code.toLowerCase());
      }
    }

    this.state.examRooms = rooms;
    this.save();
    return created;
  }

  public setExamPaperVisibility(paperId: string, visibility: string[]): ExamPaperRecord | null {
    const list = this.state.examPapers || [];
    const found = list.find((p) => p.id === paperId);
    if (!found) return null;
    found.visibility = Array.from(new Set(visibility));
    this.save();
    return found;
  }

  public deleteExamRoom(roomId: string): boolean {
    const rooms = this.getExamRooms();
    const idx = rooms.findIndex((r) => r.id === roomId);
    if (idx === -1) return false;
    rooms.splice(idx, 1);
    this.state.examRooms = rooms;
    this.save();
    return true;
  }

  public getExamCycles(): ExamCycle[] {
    return Array.isArray(this.state.examCycles) ? this.state.examCycles : [];
  }

  public getExamCyclesForTeacher(teacherId: string): ExamCycle[] {
    const tidLower = teacherId.trim().toLowerCase();
    return this.getExamCycles()
      .filter((c) => c.status !== 'draft')
      .map((c) => ({
        ...c,
        slots: c.slots.map((s) => ({
          ...s,
          allocations: s.allocations.map((a) => {
            const isMine = (a.invigilatorTeacherId || '').toLowerCase() === tidLower;
            return {
              ...a,
              invigilatorTeacherId: isMine ? a.invigilatorTeacherId : undefined,
              invigilatorTeacherName: isMine ? a.invigilatorTeacherName : undefined,
            };
          }),
        })),
      }));
  }

  public getExamCyclesForStudent(user: StoredUserRecord): ExamCycle[] {
    const clsLower = (user.className || '').trim().toLowerCase();
    return this.getExamCycles()
      .filter((c) => c.status !== 'draft')
      .map((c) => ({
        ...c,
        slots: c.slots
          .filter((s) => !clsLower || s.className.trim().toLowerCase() === clsLower)
          .map((s) => ({
            ...s,
            // Strictly NEVER expose invigilator teacher details to students
            allocations: s.allocations.map((a) => ({
              ...a,
              invigilatorTeacherId: undefined,
              invigilatorTeacherName: undefined,
            })),
          })),
      }));
  }

  public computeTeacherDuties(teacherId: string): TeacherDutyItem[] {
    const tidLower = teacherId.trim().toLowerCase();
    const duties: TeacherDutyItem[] = [];
    const seen = new Set<string>();
    for (const c of this.getExamCycles()) {
      if (c.status === 'draft') continue;
      for (const s of c.slots) {
        for (const a of s.allocations) {
          if ((a.invigilatorTeacherId || '').toLowerCase() === tidLower) {
            const key = `${c.id}::${s.dateKey}::${s.startTime}::${a.roomId}`;
            if (seen.has(key)) continue;
            seen.add(key);
            duties.push({
              examId: c.id,
              examTitle: c.title,
              slotId: s.id,
              dateKey: s.dateKey,
              startTime: s.startTime,
              endTime: s.endTime,
              roomId: a.roomId,
              roomNumber: a.roomNumber,
              roomName: a.roomName,
              classesInRoom: Array.from(new Set(a.rows.map((r) => r.className))),
            });
          }
        }
      }
    }
    return duties.sort((a, b) => `${a.dateKey} ${a.startTime}`.localeCompare(`${b.dateKey} ${b.startTime}`));
  }

  public computeStudentExamSeats(user: StoredUserRecord): StudentExamSeatView[] {
    const uidLower = user.id.toLowerCase();
    const clsLower = (user.className || '').trim().toLowerCase();
    const seats: StudentExamSeatView[] = [];
    for (const c of this.getExamCycles()) {
      if (c.status === 'draft') continue;
      for (const s of c.slots) {
        if (s.className.trim().toLowerCase() !== clsLower) continue;
        let found = false;
        for (const a of s.allocations) {
          for (const r of a.rows) {
            const stuIdx = r.studentIds.findIndex((id) => id.toLowerCase() === uidLower);
            if (stuIdx !== -1) {
              seats.push({
                examId: c.id,
                examTitle: c.title,
                slotId: s.id,
                dateKey: s.dateKey,
                startTime: s.startTime,
                endTime: s.endTime,
                subjectName: s.subjectName,
                className: s.className,
                roomNumber: a.roomNumber,
                roomName: a.roomName,
                rowLabel: r.rowLabel,
                seatNumber: r.seatStart + stuIdx,
              });
              found = true;
              break;
            }
          }
          if (found) break;
        }
        if (!found && s.allocations.length > 0) {
          const matchingRow = s.allocations[0].rows.find((r) => r.className.trim().toLowerCase() === clsLower);
          if (matchingRow) {
            seats.push({
              examId: c.id,
              examTitle: c.title,
              slotId: s.id,
              dateKey: s.dateKey,
              startTime: s.startTime,
              endTime: s.endTime,
              subjectName: s.subjectName,
              className: s.className,
              roomNumber: s.allocations[0].roomNumber,
              roomName: s.allocations[0].roomName,
              rowLabel: matchingRow.rowLabel,
              seatNumber: matchingRow.seatStart,
            });
          }
        }
      }
    }
    return seats.sort((a, b) => `${a.dateKey} ${a.startTime}`.localeCompare(`${b.dateKey} ${b.startTime}`));
  }

  public upsertExamCycle(cycle: ExamCycle, actorId: string): ExamCycle {
    if (!Array.isArray(this.state.examCycles)) this.state.examCycles = [];
    const idx = this.state.examCycles.findIndex((c) => c.id === cycle.id);
    const updated: ExamCycle = {
      ...cycle,
      updatedAt: new Date().toISOString(),
    };
    if (idx === -1) {
      this.state.examCycles.unshift(updated);
    } else {
      this.state.examCycles[idx] = updated;
    }

    if (updated.status === 'published') {
      const notifiedTeachers = new Set<string>();
      for (const s of updated.slots) {
        for (const a of s.allocations) {
          if (a.invigilatorTeacherId && !notifiedTeachers.has(`${a.invigilatorTeacherId}:${s.dateKey}:${a.roomNumber}`)) {
            notifiedTeachers.add(`${a.invigilatorTeacherId}:${s.dateKey}:${a.roomNumber}`);
            this.state.notifications.unshift({
              id: `NTF-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
              targetUserId: a.invigilatorTeacherId,
              type: 'exam',
              title: `Invigilator Duty · ${updated.title}`,
              message: `Exam Duty on ${s.dateKey} (${s.startTime}–${s.endTime}) in ${a.roomName} (${a.roomNumber}).`,
              createdAt: `${formatNowTime()} · Today`,
              read: false,
            });
          }
        }
      }
      this.state.notifications = this.state.notifications.slice(0, 500);
    }

    this.addAudit({
      category: 'roster',
      badgeLabel: 'Exam Cycle',
      title: `${updated.title} (${updated.status})`,
      target: `${updated.slots.length} paper slot(s)`,
      actor: `Admin (${actorId})`,
      changeSummary: `Saved exam schedule ${updated.title} (${updated.startDate} to ${updated.endDate})`,
      reason: 'Exam Scheduler & Seating Management',
    });
    this.save();
    return updated;
  }

  public deleteExamCycle(cycleId: string): boolean {
    if (!Array.isArray(this.state.examCycles)) return false;
    const idx = this.state.examCycles.findIndex((c) => c.id === cycleId);
    if (idx === -1) return false;
    this.state.examCycles.splice(idx, 1);
    this.save();
    return true;
  }

  public getExamPapers(): ExamPaperRecord[] {
    return Array.isArray(this.state.examPapers) ? this.state.examPapers : [];
  }

  public removePaper(id:string,actor:StoredUserRecord){
    const list=this.state.examPapers||[];
    const index=list.findIndex(p=>p.id===id&&p.teacherId===actor.id&&actor.role==='teacher');
    if(index<0)return false;
    list.splice(index,1);this.save();return true;
  }

  public upsertExamPaper(paper: Omit<ExamPaperRecord, 'id' | 'createdAt'> & { id?: string }): ExamPaperRecord {
    if (!Array.isArray(this.state.examPapers)) this.state.examPapers = [];
    const existing = paper.id ? this.state.examPapers.find((p) => p.id === paper.id) : undefined;
    if(paper.id&&existing?.teacherId!==paper.teacherId)throw Error('Paper ownership mismatch');
    if (existing) {
      Object.assign(existing, paper);
      this.save();
      return existing;
    }
    const created: ExamPaperRecord = {
      ...paper,
      id: `paper-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      createdAt: new Date().toISOString(),
    };
    this.state.examPapers.unshift(created);
    this.save();
    return created;
  }

  public teacherHasClassAccess(teacherId: string, className: string): boolean {
    const tid = teacherId.trim().toLowerCase();
    const cls = className.trim().toLowerCase();
    if (!tid || !cls) return false;
    if (
      this.getSubjectClasses().some(
        (s) =>
          (s.teacherId.toLowerCase() === tid || s.substituteTeacherId?.toLowerCase() === tid) &&
          s.className.trim().toLowerCase() === cls
      )
    ) {
      return true;
    }
    if (
      this.state.classes.some(
        (c) =>
          c.teacherId.toLowerCase() === tid &&
          (c.gradeLabel.trim().toLowerCase() === cls ||
            `${c.gradeLabel} ${c.sectionLabel}`.trim().toLowerCase() === cls ||
            c.code.trim().toLowerCase() === cls)
      )
    ) {
      return true;
    }
    return false;
  }

  public resolveStudentByLoginOrName(query: string, className?: string): StoredUserRecord | null {
    const clean = query.trim();
    if (!clean) return null;
    const lower = clean.toLowerCase();
    const normHomoglyph = lower.replace(/0/g, 'o');
    const clsLower = className?.trim().toLowerCase();
    const pool = this.state.users.filter(
      (u) =>
        u.role === 'student' &&
        u.isActive !== false &&
        (!clsLower || u.className.trim().toLowerCase() === clsLower)
    );
    const exactId = pool.find((u) => u.id.toLowerCase() === lower);
    if (exactId) return exactId;
    const homoIdMatches = pool.filter((u) => u.id.toLowerCase().replace(/0/g, 'o') === normHomoglyph);
    if (homoIdMatches.length === 1) return homoIdMatches[0];
    const nameMatches = pool.filter(
      (u) =>
        u.name.trim().toLowerCase() === lower ||
        (u.nickname && u.nickname.trim().toLowerCase() === lower)
    );
    if (nameMatches.length === 1) return nameMatches[0];
    return null;
  }

  public getExamResultSubmissions(): ExamResultSubmission[] {
    return Array.isArray(this.state.examResultSubmissions) ? this.state.examResultSubmissions : [];
  }

  public submitExamResult(params: {
    examId: string;
    examTitle: string;
    className: string;
    subjectName: string;
    teacherId: string;
    teacherName: string;
    maxMarks: number;
    rows: ExamMarkRow[];
    ocrSourceImageUrl?: string;
  }): ExamResultSubmission {
    if (!Array.isArray(this.state.examResultSubmissions)) this.state.examResultSubmissions = [];
    const classStudents = this.state.users.filter(
      (u) => u.role === 'student' && u.isActive !== false && u.className.toLowerCase() === params.className.trim().toLowerCase()
    );
    const resolvedRows = params.rows.slice(0, 300).map((r) => {
      if(!r.studentId||/^ROW-/i.test(r.studentId)){
        const nm=r.studentName.trim().toLowerCase();
        const matches=classStudents.filter(u=>u.name.trim().toLowerCase()===nm||u.nickname?.trim().toLowerCase()===nm);
        if(matches.length===1)return {...r,studentId:matches[0].id,studentName:matches[0].name}
      }
      return r;
    });
    const sub: ExamResultSubmission = {
      id: `res-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      examId: params.examId || 'custom',
      examTitle: params.examTitle.trim() || 'Exam Result',
      className: params.className.trim(),
      subjectName: params.subjectName.trim(),
      teacherId: params.teacherId,
      teacherName: params.teacherName,
      maxMarks: Math.max(1, Number(params.maxMarks) || 100),
      rows: resolvedRows,

      status: 'pending_approval',
      opened:Date.now(),
      submittedAt: new Date().toISOString(),
    };
    this.state.examResultSubmissions.unshift(sub);
    this.routeNotice('results',{id:'RESULT-'+sub.id,targetUserId:'admin',type:'exam',title:'Results awaiting approval',message:sub.examTitle+' · '+sub.className,createdAt:sub.submittedAt,read:false});
    this.addAudit({
      category: 'roster',
      badgeLabel: 'Result List Submitted',
      title: `${sub.className} · ${sub.subjectName}`,
      target: `${sub.rows.length} student mark(s) · ${sub.examTitle}`,
      actor: `${params.teacherName} (${params.teacherId})`,
      changeSummary: `Submitted marks list to Admin for verification & publishing.`,
      reason: 'Teacher Result Submission',
    });
    this.save();
    return sub;
  }

  public approveOrRejectExamResult(params: {
    submissionId: string;
    action: 'approve' | 'reject';
    actorId: string;
    rejectionReason?: string;
    updatedRows?: ExamMarkRow[];
  }): ExamResultSubmission | null {
    if (!Array.isArray(this.state.examResultSubmissions)) return null;
    const sub = this.state.examResultSubmissions.find((r) => r.id === params.submissionId);
    if (!sub) return null;
    if (Array.isArray(params.updatedRows) && params.updatedRows.length > 0) {
      sub.rows = params.updatedRows;
    }
    if (params.action === 'approve') {
      sub.status = 'approved';
      sub.approvedAt = new Date().toISOString();
      sub.approvedBy = params.actorId;
      sub.rejectionReason = undefined;
      for (const row of sub.rows) {
        if (row.studentId && !row.studentId.startsWith('ROW-')) {
          this.state.notifications.unshift({
            id: `NTF-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            targetUserId: row.studentId,
            type: 'exam',
            title: `Result Published · ${sub.subjectName}`,
            message: `${sub.examTitle}: ${row.obtainedMarks}/${row.maxMarks} (Grade ${row.grade}) approved by Principal.`,
            createdAt: `${formatNowTime()} · Today`,
            read: false,
          });
        }
      }
    } else {
      sub.status = 'rejected';
      sub.rejectionReason = params.rejectionReason?.trim() || 'Returned by Admin for correction.';
    }
    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
    return sub;
  }

  public getApprovedResultsForStudent(user: StoredUserRecord): ExamResultSubmission[] {
    const uidLower = user.id.toLowerCase();
    return this.getExamResultSubmissions()
      .filter((s) => s.status === 'approved')
      .map((s) => {
        const myRows = s.rows.filter(
          (r) =>
            r.studentId.toLowerCase() === uidLower
        );
        return { ...s, rows: myRows, ocrSourceImageUrl: undefined };
      })
      .filter((s) => s.rows.length > 0);
  }

  public computeStudentExamResultsSummary(user: StoredUserRecord): StudentExamResultsSummary {
    const approvedSubs = this.getApprovedResultsForStudent(user);
    const courseMap = new Map<
      string,
      {
        subjectName: string;
        examCount: number;
        obtainedTotal: number;
        maxTotal: number;
        latestExamTitle: string;
        latestObtained: number;
        latestMax: number;
        remarks?: string;
      }
    >();
    const examMap = new Map<
      string,
      {
        examId: string;
        examTitle: string;
        submittedAt: string;
        obtainedTotal: number;
        maxTotal: number;
      }
    >();

    let overallObtained = 0;
    let overallMax = 0;
    let passedSubjectsCount = 0;
    let totalGradedEntries = 0;

    for (const sub of approvedSubs) {
      for (const row of sub.rows) {
        overallObtained += row.obtainedMarks;
        overallMax += row.maxMarks;
        totalGradedEntries++;
        if (row.obtainedMarks / Math.max(1, row.maxMarks) >= 0.4) {
          passedSubjectsCount++;
        }

        const cKey = sub.subjectName;
        const cEntry = courseMap.get(cKey) || {
          subjectName: sub.subjectName,
          examCount: 0,
          obtainedTotal: 0,
          maxTotal: 0,
          latestExamTitle: sub.examTitle,
          latestObtained: row.obtainedMarks,
          latestMax: row.maxMarks,
          remarks: row.remarks,
        };
        cEntry.examCount++;
        cEntry.obtainedTotal += row.obtainedMarks;
        cEntry.maxTotal += row.maxMarks;
        courseMap.set(cKey, cEntry);

        const eKey = `${sub.examId}::${sub.examTitle}`;
        const eEntry = examMap.get(eKey) || {
          examId: sub.examId,
          examTitle: sub.examTitle,
          submittedAt: sub.approvedAt || sub.submittedAt,
          obtainedTotal: 0,
          maxTotal: 0,
        };
        eEntry.obtainedTotal += row.obtainedMarks;
        eEntry.maxTotal += row.maxMarks;
        examMap.set(eKey, eEntry);
      }
    }

    const gradeFor = (pct: number) =>
      pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B' : pct >= 60 ? 'C' : pct >= 50 ? 'D' : pct >= 40 ? 'E' : 'F';

    const courseWise: StudentCourseResultStat[] = Array.from(courseMap.values()).map((c) => {
      const pct = c.maxTotal > 0 ? Math.round((c.obtainedTotal / c.maxTotal) * 1000) / 10 : 0;
      return {
        ...c,
        percentage: pct,
        grade: gradeFor(pct),
      };
    });

    const sortedExams = Array.from(examMap.values()).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
    const progressWise: StudentProgressExamPoint[] = sortedExams.map((e, i) => {
      const pct = e.maxTotal > 0 ? Math.round((e.obtainedTotal / e.maxTotal) * 1000) / 10 : 0;
      const prev = i > 0 ? sortedExams[i - 1] : null;
      const prevPct = prev && prev.maxTotal > 0 ? Math.round((prev.obtainedTotal / prev.maxTotal) * 1000) / 10 : null;
      return {
        examId: e.examId,
        examTitle: e.examTitle,
        submittedAt: e.submittedAt,
        obtainedTotal: e.obtainedTotal,
        maxTotal: e.maxTotal,
        percentage: pct,
        grade: gradeFor(pct),
        deltaFromPrevious: prevPct !== null ? Math.round((pct - prevPct) * 10) / 10 : null,
      };
    });

    const overallPercentage = overallMax > 0 ? Math.round((overallObtained / overallMax) * 1000) / 10 : 0;
    return {
      overallObtained,
      overallMax,
      overallPercentage,
      overallGrade: totalGradedEntries > 0 ? gradeFor(overallPercentage) : '—',
      passedSubjectsCount,
      totalGradedEntries,
      courseWise,
      progressWise,
    };
  }

  public createTestNotificationForUser(
    user: { id: string; name: string },
    clientLocalTime?: string
  ): UserNotification {
    const nowTime = resolveSubmissionTime(clientLocalTime);
    const todayKey = getTodayDateKey();
    const notif: UserNotification = {
      id: `NTF-${Date.now()}-TEST-${user.id}`,
      targetUserId: user.id,
      type: 'system',
      title: 'MarkIt Push Active',
      message: `Notifications, school logo icon & alerts are active for ${user.name} (${nowTime} · ${todayKey}).`,
      createdAt: `${nowTime} · ${todayKey}`,
      read: false,
    };
    this.state.notifications.unshift(notif);
    this.state.notifications = this.state.notifications.slice(0, 500);
    this.save();
    return notif;
  }
}

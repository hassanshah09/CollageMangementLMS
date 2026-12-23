import type { SchoolExpenseRecord, SchoolModuleKey } from './markit';

export const modules = {
  records: 'Student & teacher records (both)',
  records_students: 'Students records only',
  records_teachers: 'Teachers records only',
  attendance: 'Attendance reports',
  timetable: 'Timetable & subjects',
  requests: 'Support & password resets',
  fees: 'Fees, banks & payment proofs',
  results: 'Review & publish results',
  announcements: 'Announcements',
  forms: 'Custom Form Builder',
  monitor_staff: 'Monitor Finance & Coordinators Activity',
  monitor_classes: 'Live Class & Teacher Monitoring + Reminders',
};
export type Grant = keyof typeof modules;
export const defaults: Grant[] = ['records','attendance','timetable','requests'];
export const VP_CORE_GRANTS: Grant[] = ['monitor_staff', 'monitor_classes', 'forms'];
export const COORDINATOR_CORE_GRANTS: Grant[] = ['timetable', 'attendance'];
export const FINANCE_CORE_GRANTS: Grant[] = ['fees'];
export type BuiltInFieldKey =
  | 'name'
  | 'user_id'
  | 'phone'
  | 'cnic'
  | 'dob'
  | 'city'
  | 'address'
  | 'qualification'
  | 'history'
  | 'emergencyContact'
  | 'bloodGroup';

export interface BuiltInProfileFieldConfig {
  id: BuiltInFieldKey;
  label: string;
  targetRole: 'all' | 'student' | 'teacher';
  isRequired: boolean;
  enabled: boolean;
  lockedDelete?: boolean;
}

export const DEFAULT_BUILT_IN_PROFILE_FIELDS: BuiltInProfileFieldConfig[] = [
  { id: 'name', label: 'Full Name', targetRole: 'all', isRequired: true, enabled: true, lockedDelete: false },
  { id: 'user_id', label: 'User ID / Email', targetRole: 'all', isRequired: true, enabled: true, lockedDelete: true },
  { id: 'phone', label: 'Phone Number', targetRole: 'all', isRequired: false, enabled: true },
  { id: 'cnic', label: 'CNIC / B-Form', targetRole: 'all', isRequired: false, enabled: true },
  { id: 'dob', label: 'Date of Birth', targetRole: 'student', isRequired: true, enabled: true },
  { id: 'city', label: 'City / Village', targetRole: 'all', isRequired: false, enabled: true },
  { id: 'address', label: 'Home Address', targetRole: 'all', isRequired: false, enabled: true },
  { id: 'qualification', label: 'Qualification / Grade', targetRole: 'all', isRequired: true, enabled: true },
  { id: 'history', label: 'Education History', targetRole: 'all', isRequired: false, enabled: true },
  { id: 'emergencyContact', label: 'Emergency Contact', targetRole: 'all', isRequired: false, enabled: true },
  { id: 'bloodGroup', label: 'Blood Group', targetRole: 'all', isRequired: false, enabled: true },
];

export interface AcademicRecord {
  dob: string;
  address: string;
  city: string;
  qualification: string;
  history: string;
  phone?: string;
  cnic?: string;
  emergencyContact?: string;
  bloodGroup?: string;
  cvName?: string;
  custom?: Record<string, string>;
  updatedAt: string;
}
export type AccountActivity = {
  id: string;
  at: string;
  title: string;
  detail: string;
};
export type Account = {
  id: string;
  name: string;
  role?: string;
  grants: Grant[];
  active: boolean;
  lastActiveAt?: string;
  actionCount?: number;
  recentActions?: AccountActivity[];
};
export type Ticket = {
  id: string;
  question: string;
  opened: number;
  reply?: string;
  by?: string;
  escalated?: boolean;
};

export interface DelegatedTask {
  id: string;
  title: string;
  detail: string;
  moduleKey: SchoolModuleKey;
  scope: 'single' | 'whole';
  assignedTo: string;
  assignedToName: string;
  assignedBy: string;
  status: 'pending' | 'in_progress' | 'completed';
  priority: 'normal' | 'high' | 'urgent';
  dueDate?: string;
  createdAt: string;
  completedAt?: string;
}

export const SUGGESTED_VP_TASKS_BY_MODULE: Record<
  SchoolModuleKey,
  Array<{ title: string; detail: string; scope: 'single' | 'whole' }>
> = {
  attendance: [
    {
      title: 'Monitor Daily Roll Call & Teacher Punctuality',
      detail: 'Inspect unsubmitted morning class roll calls by 08:30 AM and notify late teachers.',
      scope: 'single',
    },
    {
      title: 'Track Chronically Absent Students & Call Parents',
      detail: 'Review watchlist of students with consecutive absences and alert guardians.',
      scope: 'single',
    },
    {
      title: 'Full Attendance & Analytics Module Oversight',
      detail: 'Oversee daily school attendance, monthly catalog trends, and export attendance records.',
      scope: 'whole',
    },
  ],
  exams: [
    {
      title: 'Monitor Teacher & Student Exam Performance',
      detail: 'Analyze class averages, subject pass rates, and flag students needing academic help.',
      scope: 'single',
    },
    {
      title: 'Review & Approve OCR Mark Submissions',
      detail: 'Verify computerized mark sheets submitted by faculty before final publication.',
      scope: 'single',
    },
    {
      title: 'Complete Examination & Marks Approval Oversight',
      detail: 'Supervise exam cycles, datesheets, hall seating arrangements, and result publishing.',
      scope: 'whole',
    },
  ],
  incharges: [
    {
      title: 'Timetable Creation & Period Clash Resolution',
      detail: 'Build and adjust class timetable periods, rooms, and ensure no teacher period conflicts.',
      scope: 'single',
    },
    {
      title: 'Manage Class Teachers & Temporary Substitutions',
      detail: 'Allocate active class incharge teachers and assign substitute faculty for absentees.',
      scope: 'single',
    },
    {
      title: 'Complete Faculty & Schedule Management Oversight',
      detail: 'Oversee full timetable, faculty workload, sections A–C, and daily substitute operations.',
      scope: 'whole',
    },
  ],
  courses: [
    {
      title: 'Monitor Daily Teacher Course Uploads & Voice Diary',
      detail: 'Track which teachers uploaded syllabus, homework, and voice diary recordings today.',
      scope: 'single',
    },
    {
      title: 'Audit Student Assignment Submissions',
      detail: 'Check student submission rates and remind classes falling behind on homework.',
      scope: 'single',
    },
    {
      title: 'Complete Courses & Academic Diary Oversight',
      detail: 'Supervise syllabus completion across all grades, course materials, and homework audits.',
      scope: 'whole',
    },
  ],
  fees: [
    {
      title: 'Verify Bank Slips & Online Payment Receipts',
      detail: 'Review student payment proofs, match TRX IDs with bank statements, and mark paid.',
      scope: 'single',
    },
    {
      title: 'Audit Overdue Challans & Defaulter Follow-Up',
      detail: 'Review pending fee challans and coordinate with guardians on due dates.',
      scope: 'single',
    },
    {
      title: 'Complete Fee Recovery & Invoices Oversight',
      detail: 'Supervise fee vouchers, bank accounts, family receipts, and fee clearance.',
      scope: 'whole',
    },
  ],
  coordination: [
    {
      title: 'Resolve Support Queries & Reset Requests in 24h',
      detail: 'Answer student/teacher support queries and clear password resets before 24h escalation.',
      scope: 'single',
    },
    {
      title: 'Monitor Coordinator Desks & Activity Logs',
      detail: 'Inspect actions recorded by assigned coordinators and ensure smooth staff workflow.',
      scope: 'single',
    },
    {
      title: 'Complete Staff & Coordination Hub Oversight',
      detail: 'Oversee all staff desks, student/teacher records, and school query resolution.',
      scope: 'whole',
    },
  ],
  leaves: [
    {
      title: 'Review Teacher & Student Leave Requests',
      detail: 'Check leave applications against annual limits and accept/reject accordingly.',
      scope: 'single',
    },
    {
      title: 'Draft & Broadcast Official School Circulars',
      detail: 'Prepare campus notices and broadcast announcements to staff, students, and parents.',
      scope: 'single',
    },
    {
      title: 'Complete Leaves & School Settings Oversight',
      detail: 'Supervise leave quotas, institutional announcements, and campus policy enforcement.',
      scope: 'whole',
    },
  ],
};

export interface VpTeacherMonitorRow {
  id: string;
  name: string;
  subject?: string;
  status: 'Present' | 'Late' | 'Absent' | 'Leave' | 'Unmarked';
  checkInTime?: string;
  note?: string;
  coursesUploadedToday: number;
  totalCoursesUploaded: number;
  latestCourseTitle?: string;
  upcomingSubjects: string[];
}

export interface VpClassMonitorRow {
  id: string;
  gradeLabel: string;
  sectionLabel: string;
  teacherName: string;
  status: 'marked' | 'pending' | 'upcoming';
  submittedTime?: string;
  present: number;
  absent: number;
  leave: number;
  total: number;
}

export type Desk = {
  grants?: Grant[];
  accounts?: Account[];
  records?: { id: string; record?: AcademicRecord }[];
  tickets?: (Ticket & { userId: string })[];
  cvMandatory?: boolean;
  builtInFormFields?: BuiltInProfileFieldConfig[];
  coordinatorLogs?: {
    id: string;
    actor: string;
    actorId?: string;
    actorRole?: string;
    dateLabel: string;
    title: string;
    changeSummary: string;
    hiddenForPrincipal?: boolean;
    hiddenForVp?: boolean;
  }[];
  delegatedTasks?: DelegatedTask[];
  expenses?: SchoolExpenseRecord[];
  financeSummary?: {
    revenueCollected: number;
    revenuePending: number;
    expensesTotal: number;
    expensesToday: number;
    expensesSubmittedCount: number;
    expensesDraftCount: number;
    netBalance: number;
  };
  monitoringSnapshot?: {
    dateKey: string;
    teachers: VpTeacherMonitorRow[];
    classes: VpClassMonitorRow[];
  };
};
export function dueNow(rows: {status:string;dueDate:string;netAmount:number}[], today:string) {
  return rows.some(c => c.status !== 'Paid' && c.netAmount > 0 && !!c.dueDate && c.dueDate <= today);
}
export function formatPendingElapsed(openedMs?: number, nowMs = Date.now()): string {
  if (!openedMs || !Number.isFinite(openedMs)) return '';
  const diffMs = Math.max(0, nowMs - openedMs);
  const totalMins = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMins / 1440);
  const hours = Math.floor((totalMins % 1440) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
}
export function isOver24Hours(openedMs?: number, nowMs = Date.now()): boolean {
  return Boolean(openedMs && nowMs - openedMs >= 86400000);
}

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function formatDateWithDay(dateKey?: string): string {
  const clean = String(dateKey || '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(clean);
  if (!m) return clean;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (!Number.isFinite(dt.getTime())) return clean;
  return `${SHORT_WEEKDAYS[dt.getDay()]} · ${clean.slice(0, 10)}`;
}

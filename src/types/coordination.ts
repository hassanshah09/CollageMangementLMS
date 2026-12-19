export const modules = {
  records: 'Student & teacher records',
  attendance: 'Attendance reports',
  timetable: 'Timetable & subjects',
  requests: 'Support & password resets',
  fees: 'Fees, banks & payment proofs',
  results: 'Review & publish results',
  announcements: 'Announcements',
  monitor_staff: 'Monitor Finance & Coordinators Activity',
};
export type Grant = keyof typeof modules;
export const defaults: Grant[] = ['records','attendance','timetable','requests'];
export interface AcademicRecord {
  dob: string;
  address: string;
  city: string;
  qualification: string;
  history: string;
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
export type Desk = {
  grants?: Grant[];
  accounts?: Account[];
  records?: { id: string; record?: AcademicRecord }[];
  tickets?: (Ticket & { userId: string })[];
  cvMandatory?: boolean;
  coordinatorLogs?: { id: string; actor: string; actorId?: string; dateLabel: string; title: string; changeSummary: string }[];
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

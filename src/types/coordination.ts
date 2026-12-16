export const modules = {
  records: 'Student & teacher records',
  attendance: 'Attendance reports',
  timetable: 'Timetable & subjects',
  requests: 'Support & password resets',
  fees: 'Fees, banks & payment proofs',
  results: 'Review & publish results',
  announcements: 'Announcements',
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
  updatedAt: string;
}
export type Account = {id:string; name:string; grants:Grant[]; active:boolean};
export type Ticket = {id:string; question:string; opened:number; reply?:string; by?:string; escalated?:boolean};
export type Desk = {
  grants?: Grant[];
  accounts?: Account[];
  records?: {id:string; record?:AcademicRecord}[];
  tickets?: (Ticket & {userId:string})[];
};
export function dueNow(rows: {status:string;dueDate:string;netAmount:number}[], today:string) {
  return rows.some(c => c.status !== 'Paid' && c.netAmount > 0 && !!c.dueDate && c.dueDate <= today);
}

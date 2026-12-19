import type {
  CourseMaterial,
  ExamResultSubmission,
  ProvisionedUser,
  TestSeriesSchedule,
} from '../types/markit';
import { esc } from './renderViews';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function renderTestSeriesView(opts: {
  schedules: TestSeriesSchedule[];
  classes: string[];
  subjects: string[];
  canManage: boolean;
}): string {
  const clsOpts = opts.classes.length ? opts.classes : ['Class 1', 'Class 2', 'Class 3', 'Class 9', 'Class 10'];
  const today = new Date().toISOString().slice(0, 10);
  const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  return `
    <div class="space-y-5">
      ${
        opts.canManage
          ? `<form id="test-series-form" class="rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-sm">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-slate-800">
                <div>
                  <h3 class="font-display text-base font-bold text-[#081A42] dark:text-white">Publish Weekly Test Series Schedule</h3>
                  <p class="text-xs text-[#64748B]">Every week each subject test runs in the <strong>1st Period</strong>. Publishing notifies BOTH Teachers and Students immediately.</p>
                </div>
                <span class="px-2.5 py-1 rounded-lg bg-[#FFBA05] text-[#081A42] text-[10px] font-extrabold uppercase">Auto-Notifies All</span>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">Series Title *
                  <input name="title" required placeholder="e.g. Monthly Test Series" class="w-full h-10 px-3 mt-1 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                </label>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">Class *
                  <select name="className" required class="w-full h-10 px-3 mt-1 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-950 text-xs">
                    <option value="ALL">All Classes</option>
                    ${clsOpts.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
                  </select>
                </label>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">Start Date *
                  <input name="startDate" type="date" value="${today}" required class="w-full h-10 px-3 mt-1 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                </label>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">End Date *
                  <input name="endDate" type="date" value="${nextMonth}" required class="w-full h-10 px-3 mt-1 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                </label>
              </div>

              <div class="space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-xs font-extrabold uppercase text-[#081A42] dark:text-[#FFBA05]">Weekly Subject Schedule (1st Period Every Week)</span>
                  <span class="text-[11px] text-[#64748B]">Leave a day blank if no test on that day</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  ${WEEKDAYS.map(
                    (day, i) => `
                    <div class="p-2.5 rounded-xl bg-[#F1F5F9] dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700 space-y-1.5">
                      <div class="flex items-center justify-between text-[11px] font-bold text-[#081A42] dark:text-[#FFBA05]">
                        <span>${day}</span>
                        <span class="font-normal text-[#64748B]">1st Period</span>
                      </div>
                      <input name="day_${day}_subject" list="ts-subj-list" value="${esc(opts.subjects[i] || '')}" placeholder="Subject (e.g. Math)" class="w-full h-8 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                      <input name="day_${day}_note" placeholder="Syllabus / chapter note (optional)" class="w-full h-7 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]" />
                    </div>`,
                  ).join('')}
                </div>
                <datalist id="ts-subj-list">${opts.subjects.map((sub) => `<option value="${esc(sub)}"></option>`).join('')}</datalist>
              </div>

              <div class="flex justify-end pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
                <button type="submit" class="h-10 px-5 rounded-xl bg-[#081A42] hover:bg-[#0B1F4B] text-white text-xs font-bold cursor-pointer">
                  Publish Test Series &amp; Notify Teachers + Students
                </button>
              </div>
            </form>`
          : ''
      }

      <div class="space-y-3">
        ${
          opts.schedules.length === 0
            ? `<div class="rounded-2xl border border-dashed border-[#E2E8F0] dark:border-slate-700 p-8 text-center text-xs text-[#64748B]">No weekly test series schedules published yet.</div>`
            : opts.schedules
                .map(
                  (ts) => `
              <div class="rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3">
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div class="flex items-center gap-2 flex-wrap">
                      <h4 class="font-display text-sm font-bold text-[#081A42] dark:text-white">${esc(ts.title)}</h4>
                      <span class="px-2 py-0.5 rounded bg-[#081A42] text-[#FFBA05] text-[10px] font-bold">${esc(ts.className)}</span>
                      <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-bold">${esc(ts.periodLabel)}</span>
                    </div>
                    <p class="text-xs text-[#64748B] mt-0.5">Active from <strong>${esc(ts.startDate)}</strong> till <strong>${esc(ts.endDate)}</strong></p>
                  </div>
                  ${
                    opts.canManage
                      ? `<button type="button" data-delete-test-series="${esc(ts.id)}" class="h-8 px-3 rounded-lg border border-red-200 text-red-600 text-xs font-semibold cursor-pointer">Delete</button>`
                      : ''
                  }
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  ${ts.slots
                    .map(
                      (sl) => `
                    <div class="p-2.5 rounded-xl bg-[#F1F5F9] dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700 text-xs">
                      <span class="block text-[10px] font-extrabold text-[#081A42] dark:text-[#FFBA05] uppercase">${esc(sl.dayOfWeek)}</span>
                      <strong class="block text-slate-900 dark:text-white mt-0.5">${esc(sl.subjectName)}</strong>
                      <span class="block text-[10px] text-[#64748B]">${esc(sl.periodLabel)}</span>
                      ${sl.syllabusNote ? `<span class="block text-[10px] text-slate-500 mt-0.5">${esc(sl.syllabusNote)}</span>` : ''}
                    </div>`,
                    )
                    .join('')}
                </div>
              </div>`,
                )
                .join('')
        }
      </div>
    </div>
  `;
}

export function renderStudentPerformanceHub(opts: {
  students: ProvisionedUser[];
  examSubmissions: ExamResultSubmission[];
  courseMaterials: CourseMaterial[];
  classFilter?: string;
}): string {
  const classes = Array.from(new Set(opts.students.map((s) => s.className).filter(Boolean))).sort();
  const activeClass = opts.classFilter || '';
  const targetStudents = opts.students
    .filter((s) => s.role === 'student' && s.isActive !== false)
    .filter((s) => !activeClass || s.className === activeClass);

  const stats = targetStudents.map((st) => {
    const uid = st.id.toLowerCase();
    // Exam/Term/Test Series scores
    let examObt = 0;
    let examMax = 0;
    let examCount = 0;
    for (const sub of opts.examSubmissions) {
      for (const r of sub.rows || []) {
        if ((r.studentId || '').toLowerCase() === uid) {
          examObt += Number(r.obtainedMarks) || 0;
          examMax += Number(r.maxMarks) || 0;
          examCount++;
        }
      }
    }
    // Assignment scores
    let assignObt = 0;
    let assignMax = 0;
    let assignCount = 0;
    for (const m of opts.courseMaterials) {
      if (!m.isAssignment) continue;
      for (const s of m.submissions || []) {
        if (s.studentId.toLowerCase() === uid && s.status === 'Graded' && typeof s.marksObtained === 'number') {
          assignObt += s.marksObtained;
          assignMax += s.totalMarks || m.maxMarks || 10;
          assignCount++;
        }
      }
    }
    const totalObt = examObt + assignObt;
    const totalMax = examMax + assignMax;
    const pct = totalMax > 0 ? Math.round((totalObt / totalMax) * 100) : null;
    return { st, examCount, assignCount, examPct: examMax > 0 ? Math.round((examObt / examMax) * 100) : null, assignPct: assignMax > 0 ? Math.round((assignObt / assignMax) * 100) : null, pct };
  });

  const scored = stats.filter((x) => x.pct !== null);
  const classAvg = scored.length ? Math.round(scored.reduce((s, x) => s + (x.pct || 0), 0) / scored.length) : 0;
  const topCount = scored.filter((x) => (x.pct || 0) >= 80).length;
  const needsSupport = scored.filter((x) => (x.pct || 0) < 50).length;

  return `
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="font-display text-base font-bold text-[#081A42] dark:text-white">Student Performance Hub (Exams, Monthly Tests &amp; Test Series)</h3>
          <p class="text-xs text-[#64748B]">Teachers check &amp; send results straight to students — Admin monitors overall progress here.</p>
        </div>
        <select id="perf-class-filter" class="h-9 px-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
          <option value="">All Classes</option>
          ${classes.map((c) => `<option value="${esc(c)}" ${activeClass === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div class="rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
          <span class="text-[11px] font-semibold text-[#64748B]">Students Tracked</span>
          <p class="font-display text-2xl font-extrabold text-[#081A42] dark:text-white mt-1 tabular-nums">${targetStudents.length}</p>
        </div>
        <div class="rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
          <span class="text-[11px] font-semibold text-[#64748B]">Overall Average</span>
          <p class="font-display text-2xl font-extrabold text-[#081A42] dark:text-[#FFBA05] mt-1 tabular-nums">${scored.length ? `${classAvg}%` : '—'}</p>
        </div>
        <div class="rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
          <span class="text-[11px] font-semibold text-[#64748B]">High Performers (80%+)</span>
          <p class="font-display text-2xl font-extrabold text-emerald-600 mt-1 tabular-nums">${topCount}</p>
        </div>
        <div class="rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
          <span class="text-[11px] font-semibold text-[#64748B]">Needs Attention (&lt;50%)</span>
          <p class="font-display text-2xl font-extrabold text-red-600 mt-1 tabular-nums">${needsSupport}</p>
        </div>
      </div>

      <div class="rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-[#081A42] text-white">
              <tr>
                <th class="px-4 py-2.5 font-bold">Student</th>
                <th class="px-4 py-2.5 font-bold">Class</th>
                <th class="px-4 py-2.5 font-bold">Exams / Tests</th>
                <th class="px-4 py-2.5 font-bold">Assignments</th>
                <th class="px-4 py-2.5 font-bold">Overall %</th>
                <th class="px-4 py-2.5 font-bold">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#E2E8F0] dark:divide-slate-800">
              ${
                stats.length === 0
                  ? `<tr><td colspan="6" class="px-4 py-6 text-center text-[#64748B]">No students found for this filter.</td></tr>`
                  : stats
                      .sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1))
                      .map(
                        (x) => `
                    <tr>
                      <td class="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">${esc(x.st.name)} <span class="font-mono text-[10px] text-[#64748B]">(${esc(x.st.id)})</span></td>
                      <td class="px-4 py-2.5">${esc(x.st.className)}</td>
                      <td class="px-4 py-2.5 font-mono">${x.examPct !== null ? `${x.examPct}% (${x.examCount})` : '—'}</td>
                      <td class="px-4 py-2.5 font-mono">${x.assignPct !== null ? `${x.assignPct}% (${x.assignCount})` : '—'}</td>
                      <td class="px-4 py-2.5 font-mono font-bold text-[#081A42] dark:text-[#FFBA05]">${x.pct !== null ? `${x.pct}%` : '—'}</td>
                      <td class="px-4 py-2.5">${
                        x.pct === null
                          ? '<span class="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">No Data Yet</span>'
                          : x.pct >= 80
                            ? '<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">Excellent</span>'
                            : x.pct >= 50
                              ? '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">On Track</span>'
                              : '<span class="px-2 py-0.5 rounded bg-red-100 text-red-800 text-[10px] font-bold">Needs Support</span>'
                      }</td>
                    </tr>`,
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

export function bindTestSeriesForm(opts: {
  api: (url: string, init?: RequestInit) => Promise<{ ok: boolean; data?: any }>;
  reload: () => Promise<void>;
  toast: (msg: string) => void;
}): void {
  const form = document.getElementById('test-series-form') as HTMLFormElement | null;
  if (form) {
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      const slots = WEEKDAYS.map((day) => ({
        dayOfWeek: day,
        subjectName: String(fd.get(`day_${day}_subject`) || '').trim(),
        periodLabel: '1st Period',
        syllabusNote: String(fd.get(`day_${day}_note`) || '').trim() || undefined,
      })).filter((s) => s.subjectName);

      if (slots.length === 0) {
        opts.toast('Enter at least one weekday subject for the test series.');
        return;
      }

      const res = await opts.api('/api/test-series', {
        method: 'POST',
        body: JSON.stringify({
          title: String(fd.get('title') || '').trim(),
          className: String(fd.get('className') || '').trim(),
          startDate: String(fd.get('startDate') || '').trim(),
          endDate: String(fd.get('endDate') || '').trim(),
          periodLabel: '1st Period (Weekly)',
          slots,
        }),
      });
      if (res.ok) {
        await opts.reload();
        opts.toast(
          `Test Series published! Notified ${res.data?.notifiedStudents || 0} student(s) and ${res.data?.notifiedTeachers || 0} teacher(s).`,
        );
      } else {
        opts.toast(res.data?.error || 'Could not publish Test Series schedule.');
      }
    };
  }

  document.querySelectorAll<HTMLElement>('[data-delete-test-series]').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.deleteTestSeries;
      if (!id || !confirm('Delete this Test Series schedule?')) return;
      const res = await opts.api(`/api/test-series/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        await opts.reload();
        opts.toast('Test Series schedule deleted.');
      } else {
        opts.toast(res.data?.error || 'Could not delete schedule.');
      }
    };
  });
}

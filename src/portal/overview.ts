import type { PortalState } from './renderViews';
export function attendanceOverview(s: PortalState, p: number, a: number, l: number, done: number) {
  const n = p + a + l,
    pct = (v: number) => (n ? (v * 100) / n : 0);
  const days = s.dailyTrend.slice(-7);
  const history = days.some((d) => d.markedClasses);
  const bars = history
    ? days.map((d) => ({ label: d.dateKey.slice(5), v: d.markedClasses ? Math.round(d.rate) : null }))
    : s.classes.slice(0, 7).map((c) => ({ label: c.code, v: c.students.length }));
  const max = history ? 100 : Math.max(1, ...bars.map((b) => b.v || 0));
  const esc = (s: string) =>
    String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  return `<section class="campus-pulse">
 <article><header>Daily attendance <small>${done} / ${s.classes.length} registers</small></header>
 <div class="pulse-data"><div class="pulse-ring" style="${n ? '' : 'background:var(--empty,#344565);'}--p:${pct(p)}%;--a:${pct(p + a)}%"><strong>${n ? Math.round(pct(p)) + '%' : '—'}</strong></div>
 <div>${['Present', 'Absent', 'On leave'].map((name, i) => `<div class="pulse-key"><i style="background:${['#22d3ac', '#fb7185', '#fbbf24'][i]}"></i>${name}<b>${[p, a, l][i]}</b></div>`).join('')}</div></div></article>
 <article><header>${history ? 'Attendance trend' : 'Class enrolment'}<small>${history ? 'Present %' : 'Students'}</small></header>
 <div class="pulse-bars">${bars.map(({ label, v }) => `<div title="${esc(label)}"><b>${v ?? '–'}</b><i style="height:${((v || 0) * 78) / max}px"></i><span>${esc(label)}</span></div>`).join('') || 'Add a class to start tracking enrolment.'}</div></article></section>`;
}
export function storageControl(s: PortalState) {
  const q = s.superAdminOverview?.platformQuota;
  if (!q || s.currentUser.role !== 'superadmin') return '';
  return `<form id="storage-allocation" class="card-surface p-5 space-y-3"><label>School data limit (MiB)
 <input class="input-field" type="number" required min="10" max="1000000" name="mb" value="${q.platformLimitMb}"></label>
 <button class="btn-primary">Save limit</button>
 <p>SQLite database · ${q.databaseBytes == null ? 'Measurement unavailable' : (q.databaseBytes / 1048576).toFixed(2) + ' MiB'}</p>
 <p class="text-xs">The bar tracks stored school data including attachments. This allocation stays in effect across renewals. Cloudflare account usage and billing are separate.</p></form>`;
}

export function roleInsights(s: PortalState) {
  const role = s.currentUser.role;
  const lessons = s.courseMaterials.filter((x) => !x.isAssignment);
  const assignments = s.courseMaterials.filter((x) => x.isAssignment);
  const bar = (label: string, num: number, total: number, caption: string, tone: string) => {
    const pct = total ? Math.round((100 * num) / total) : 0;
    if (!total)
      return (
        '<article class="no-stat" style="--tone:' +
        tone +
        '"><div><small>' +
        label +
        '</small><span>' +
        caption +
        '</span></div></article>'
      );
    return (
      '<article style="--tone:' +
      tone +
      '"><div><small>' +
      label +
      '</small><strong>' +
      (total ? pct + '%' : '—') +
      '</strong><span>' +
      caption +
      '</span></div><i style="--progress:' +
      Math.min(100, pct) +
      '%"></i></article>'
    );
  };
  let cards = '';
  if (role === 'student') {
    const y = s.studentYearSummary,
      r = s.studentExamResults;
    const completed = assignments.filter((x) =>
      x.submissions?.some((v) => v.studentId === s.currentUser.id),
    ).length;
    cards =
      bar(
        'Attendance',
        y?.presentDays || 0,
        y?.totalMarkedDays || 0,
        y?.totalMarkedDays ? y.presentDays + ' present · ' + y.absentDays + ' absent' : 'No roll call yet',
        '#0daca2',
      ) +
      bar(
        'Assignments',
        completed,
        assignments.length,
        assignments.length ? completed + ' of ' + assignments.length + ' turned in' : 'No assignments yet',
        '#635ddb',
      ) +
      bar(
        'Exam average',
        r?.overallObtained || 0,
        r?.overallMax || 0,
        r?.totalGradedEntries ? r.totalGradedEntries + ' approved results' : 'No published results',
        '#2580da',
      );
  } else if (role === 'teacher') {
    const work = assignments.flatMap((m) => m.submissions || []);
    const graded = work.filter((x) => x.status === 'Graded').length;
    const taught = s.subjectClasses.filter((sc) => lessons.some((m) => m.subjectClassId === sc.id)).length;
    const done = s.classes.filter((c) => c.status === 'marked').length;
    cards =
      bar('Roll call', done, s.classes.length, done + ' of ' + s.classes.length + ' registers', '#0daca2') +
      bar(
        'Classes with notes',
        taught,
        s.subjectClasses.length,
        lessons.length + ' materials shared',
        '#2580da',
      ) +
      bar(
        'Marking',
        graded,
        work.length,
        work.length ? work.length - graded + ' awaiting review' : 'No submissions yet',
        '#635ddb',
      );
  } else if (role === 'superadmin') {
    const q = s.superAdminOverview?.platformQuota,
      t = s.superAdminOverview?.totals;
    if (!t) return '';
    cards =
      bar(
        'Active schools',
        t.activeSchools,
        t.totalSchools,
        t.activeSchools + ' of ' + t.totalSchools + ' schools',
        '#0daca2',
      ) +
      bar(
        'Student share',
        t.totalStudents,
        t.totalStudents + t.totalTeachers,
        t.totalStudents + ' students · ' + t.totalTeachers + ' teachers',
        '#635ddb',
      ) +
      bar(
        'School data',
        q?.totalUsedBytes || 0,
        (q?.platformLimitMb || 0) * 1048576,
        (q?.totalUsedMb || 0) + ' MiB allocated to records',
        '#2580da',
      );
  }
  return cards ? '<section class="role-insights">' + cards + '</section>' : '';
}

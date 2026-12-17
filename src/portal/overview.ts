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
 <div class="pulse-data"><div class="pulse-ring" style="${n ? '' : 'background:#344565;'}--p:${pct(p)}%;--a:${pct(p + a)}%"><strong>${n ? Math.round(pct(p)) + '%' : '—'}</strong></div>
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

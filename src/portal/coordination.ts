import { pack } from './uploads';
import { esc as e, type PortalState } from './renderViews';
import {
  modules,
  defaults,
  VP_CORE_GRANTS,
  COORDINATOR_CORE_GRANTS,
  FINANCE_CORE_GRANTS,
  DEFAULT_BUILT_IN_PROFILE_FIELDS,
  formatPendingElapsed,
  isOver24Hours,
  type BuiltInProfileFieldConfig,
  type Grant,
  type Account,
  type AcademicRecord,
} from '../types/coordination';
import {
  SCHOOL_EXPENSE_CATEGORIES,
  formatUserDisplayName,
  type CustomProfileField,
} from '../types/markit';

let editingBuiltInFieldId: string | null = null;
let builderRoleFilter: 'all' | 'teacher' | 'student' = 'all';

export function resolveBuiltInFields(list?: BuiltInProfileFieldConfig[]): BuiltInProfileFieldConfig[] {
  return Array.isArray(list) && list.length > 0 ? list : DEFAULT_BUILT_IN_PROFILE_FIELDS;
}

export function isAcademicProfileIncomplete(
  u: { id: string; name: string; role: string; className?: string },
  r: AcademicRecord | undefined,
  opts: { cvMandatory?: boolean; customFields?: CustomProfileField[]; builtInFields?: BuiltInProfileFieldConfig[] } = {}
): { incomplete: boolean; missingLabels: string[]; missingKeys: Set<string> } {
  const missingLabels: string[] = [];
  const missingKeys = new Set<string>();
  const builtIns = resolveBuiltInFields(opts.builtInFields).filter(
    (f) => f.enabled && (f.targetRole === 'all' || f.targetRole === u.role)
  );
  const valFor = (id: string): string => {
    if (id === 'name') return String(u.name || '').trim();
    if (id === 'user_id') return String(u.id || '').trim();
    if (!r) return '';
    return String((r as unknown as Record<string, unknown>)[id] || '').trim();
  };
  for (const f of builtIns) {
    if (f.id === 'user_id') continue;
    if (f.isRequired && !valFor(f.id)) {
      missingLabels.push(f.label);
      missingKeys.add(f.id);
    }
  }
  if (opts.cvMandatory && u.role === 'teacher' && !r?.cvName) {
    missingLabels.push('CV Document');
    missingKeys.add('cv');
  }
  const applicableCustom = (opts.customFields || []).filter(
    (f) => f.targetRole === 'all' || f.targetRole === u.role
  );
  for (const cf of applicableCustom) {
    if (cf.isRequired && cf.fieldType !== 'file' && !String(r?.custom?.[cf.id] || '').trim()) {
      missingLabels.push(cf.label);
      missingKeys.add(`custom_${cf.id}`);
    }
  }
  return { incomplete: missingLabels.length > 0, missingLabels, missingKeys };
}

const btn =
  'rounded-xl px-4 py-2 bg-[#081A42] hover:bg-[#0B1F4B] text-white font-semibold cursor-pointer text-xs transition';
const field =
  'w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 mt-1 text-sm focus:border-[#FFBA05] focus:outline-none';
const box =
  'card-surface p-4 sm:p-5 space-y-3 text-sm break-words rounded-2xl border border-slate-200 dark:border-slate-700/80';
const input = (label: string, key: string, value = '', attrs = '') =>
  `<label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">${label}<input class="${field}" name="${key}" value="${e(value)}" ${attrs}></label>`;
const text = (label: string, key: string, value = '', attrs = '') =>
  `<label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">${label}<textarea class="${field}" name="${key}" ${attrs}>${e(value)}</textarea></label>`;
const section = (title: string, body: string, open = false) =>
  `<details class="${box}" ${open ? 'open' : ''}><summary class="cursor-pointer font-bold text-[#081A42] dark:text-white flex items-center justify-between gap-2"><span>${e(title)}</span></summary><div class="pt-3 space-y-3">${body}</div></details>`;

let recordsSubTab: 'students' | 'teachers' = 'students';
let recordsSearchText = '';
let editingFormFieldId: string | null = null;

function renderGrantChecklist(roleType: 'coordinator' | 'finance' | 'vice_principal', selected: Grant[], isNew: boolean) {
  const isVp = roleType === 'vice_principal';
  const entries = Object.entries(modules) as Array<[Grant, string]>;
  const isCoord = roleType === 'coordinator';
  const isFin = roleType === 'finance';
  const coreStrip = isVp
    ? `<div class="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 space-y-1.5">
        <p class="text-[11px] font-extrabold text-emerald-900 dark:text-emerald-200">Core Built-in Features (Always Enabled for Vice Principal)</p>
        <div class="flex flex-wrap gap-1.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
          <span class="px-2 py-0.5 rounded bg-white/80 dark:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-700">✓ Teacher &amp; Student Monitoring</span>
          <span class="px-2 py-0.5 rounded bg-white/80 dark:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-700">✓ Taught / Upcoming Course Tracking</span>
          <span class="px-2 py-0.5 rounded bg-white/80 dark:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-700">✓ Teacher Reminders &amp; Alerts</span>
          <span class="px-2 py-0.5 rounded bg-white/80 dark:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-700">✓ Custom Form Builder</span>
        </div>
      </div>`
    : isCoord
    ? `<div class="p-3 rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/70 space-y-1.5">
        <p class="text-[11px] font-extrabold text-sky-900 dark:text-sky-200">Core Built-in Features (Always Enabled for Coordinator)</p>
        <div class="flex flex-wrap gap-1.5 text-[10px] font-bold text-sky-800 dark:text-sky-300">
          <span class="px-2 py-0.5 rounded bg-white/80 dark:bg-sky-900/50 border border-sky-200 dark:border-sky-700">✓ Auto Absent Student Alerts</span>
          <span class="px-2 py-0.5 rounded bg-white/80 dark:bg-sky-900/50 border border-sky-200 dark:border-sky-700">✓ Timetable &amp; Clash Detection</span>
          <span class="px-2 py-0.5 rounded bg-white/80 dark:bg-sky-900/50 border border-sky-200 dark:border-sky-700">✓ Exam Halls &amp; One-Click Bulk Rooms</span>
        </div>
      </div>`
    : isFin
    ? `<div class="p-3 rounded-xl bg-violet-50/80 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800/70 space-y-1.5">
        <p class="text-[11px] font-extrabold text-violet-900 dark:text-violet-200">Core Built-in Features (Always Enabled for Finance)</p>
        <div class="flex flex-wrap gap-1.5 text-[10px] font-bold text-violet-800 dark:text-violet-300">
          <span class="px-2 py-0.5 rounded bg-white/80 dark:bg-violet-900/50 border border-violet-200 dark:border-violet-700">✓ Fee Revenue &amp; Collection</span>
          <span class="px-2 py-0.5 rounded bg-white/80 dark:bg-violet-900/50 border border-violet-200 dark:border-violet-700">✓ Daily Expenses &amp; Bills Ledger</span>
          <span class="px-2 py-0.5 rounded bg-white/80 dark:bg-violet-900/50 border border-violet-200 dark:border-violet-700">✓ Save &amp; Submit to Principal</span>
        </div>
      </div>`
    : '';

  const checksHtml = entries
    .map(([k, v]) => {
      const isCoreLocked =
        (isVp && VP_CORE_GRANTS.includes(k)) ||
        (isCoord && COORDINATOR_CORE_GRANTS.includes(k)) ||
        (isFin && FINANCE_CORE_GRANTS.includes(k));
      const checked = isCoreLocked ? true : isNew ? (isVp ? true : defaults.includes(k)) : selected.includes(k);
      return `<label data-grant-item="${e(`${k} ${v}`.toLowerCase())}" class="flex items-center gap-2 p-2 rounded-lg border ${
        isCoreLocked
          ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/25'
          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
      } cursor-pointer">
        <input type="checkbox" name="grants" value="${k}" ${checked ? 'checked' : ''} ${isCoreLocked ? 'data-core-vp="1"' : ''} class="accent-[#081A42]">
        <span class="flex-1 min-w-0">${e(v)}${isCoreLocked ? ' <span class="text-[9px] font-extrabold text-emerald-700 dark:text-emerald-400 uppercase">(Core)</span>' : ''}</span>
      </label>`;
    })
    .join('');

  return `<div class="space-y-2" data-grant-root>
    ${coreStrip}
    <p class="text-xs font-bold text-slate-600 dark:text-slate-300">Handed-Over Principal Modules (Select whole modules or specific sub-parts)</p>
    <div class="grid gap-2 sm:grid-cols-2 text-xs" data-grant-grid>
      ${checksHtml}
    </div>
    <input
      type="text"
      data-grant-keyword
      placeholder="Quick keyword filter — e.g. attendance, student, teacher, reminder, fees, exam, form..."
      class="w-full h-9 px-3 rounded-lg border-0 border-b-2 border-[#081A42]/30 dark:border-[#FFBA05]/40 bg-slate-50 dark:bg-slate-800/60 text-xs focus:border-[#081A42] dark:focus:border-[#FFBA05] focus:outline-none"
    />
  </div>`;
}

function accountCard(roleType: 'coordinator' | 'finance' | 'vice_principal' = 'coordinator', a?: Account) {
  const roleTitle = roleType === 'finance' ? 'Finance Account' : roleType === 'vice_principal' ? 'Vice Principal Account' : 'Coordinator Account';
  const roleName = roleType === 'finance' ? 'Finance' : roleType === 'vice_principal' ? 'Vice Principal' : 'Coordinator';
  if (!a) {
    return section(
      `+ Create New ${roleTitle}`,
      `<form data-desk="account" class="space-y-3">
        <input type="hidden" name="staffRole" value="${roleType}">
        <div class="grid sm:grid-cols-2 gap-3">
          ${input('Full name *', 'name', '', 'required placeholder="e.g. Full Name"')}
          ${input('Login ID', 'id', '', 'placeholder="Leave blank to auto-generate"')}
        </div>
        ${input('Initial password *', 'password', '', 'type="password" autocomplete="new-password" minlength="8" required placeholder="At least 8 characters"')}
        <label class="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input type="checkbox" name="active" checked class="accent-[#081A42]"> Active account
        </label>
        ${renderGrantChecklist(roleType, [], true)}
        <button class="${btn}">Create ${roleName}</button>
      </form>`,
      false
    );
  }

  const lastSeen = a.lastActiveAt ? new Date(a.lastActiveAt).toLocaleString() : 'No actions yet';
  const badge = a.active
    ? '<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-bold">Active</span>'
    : '<span class="px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 text-[10px] font-bold">Disabled</span>';

  return `<details class="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 p-4 space-y-3">
    <summary class="cursor-pointer flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <span class="w-8 h-8 rounded-lg bg-[#081A42] text-[#FFBA05] font-bold text-xs flex items-center justify-center shrink-0">${e((a.name || a.id).slice(0, 2).toUpperCase())}</span>
        <div class="min-w-0">
          <p class="font-bold text-sm text-[#081A42] dark:text-white truncate">${e(a.name)} <span class="font-mono text-xs text-slate-500">· ${e(a.id)}</span></p>
          <p class="text-[11px] text-slate-500 dark:text-slate-400">Role: <strong class="capitalize">${e(a.role || roleType)}</strong> · Actions: <strong>${a.actionCount || 0}</strong> · Last Active: ${e(lastSeen)}</p>
        </div>
      </div>
      <div class="flex items-center gap-2">${badge}</div>
    </summary>
    <div class="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-4">
      <div class="flex flex-wrap gap-1.5 text-[11px]">
        ${(a.grants || []).length
          ? a.grants.map((g) => `<span class="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">${e(modules[g] || g)}</span>`).join('')
          : '<span class="text-slate-400">No modules assigned</span>'}
      </div>
      ${
        a.recentActions && a.recentActions.length > 0
          ? `<div class="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
              <div class="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300">Recent Activity</div>
              <div class="divide-y divide-slate-100 dark:divide-slate-800 max-h-40 overflow-y-auto text-[11px]">
                ${a.recentActions
                  .map(
                    (act) => `<div class="px-3 py-2 flex flex-wrap items-center justify-between gap-1">
                      <span><strong class="text-[#081A42] dark:text-white">${e(act.title)}</strong> · ${e(act.detail)}</span>
                      <span class="font-mono text-slate-400">${e(new Date(act.at).toLocaleString())}</span>
                    </div>`
                  )
                  .join('')}
              </div>
            </div>`
          : `<p class="text-[11px] text-slate-400">No recorded activity yet.</p>`
      }
      <form data-desk="account" class="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800" data-edit="yes">
        <input type="hidden" name="staffRole" value="${e(a.role || roleType)}">
        <div class="grid sm:grid-cols-2 gap-3">
          ${input('Full name', 'name', a.name, 'required')}
          ${input('Login ID', 'id', a.id, 'readonly')}
        </div>
        ${input('New password (optional)', 'password', '', 'type="password" autocomplete="new-password" minlength="8" placeholder="Leave blank to keep current"')}
        <label class="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input type="checkbox" name="active" ${a.active ? 'checked' : ''} class="accent-[#081A42]"> Active account
        </label>
        ${renderGrantChecklist((a.role as 'coordinator' | 'finance' | 'vice_principal') || roleType, a.grants || [], false)}
        <button class="${btn}">Update ${roleName}</button>
      </form>
    </div>
  </details>`;
}

function renderCustomFieldInputs(
  fields: CustomProfileField[],
  saved: Record<string, string>,
  missingKeys: Set<string>
) {
  if (!fields.length) return '';
  return `<div class="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
    <p class="text-xs font-extrabold uppercase tracking-wide text-[#081A42] dark:text-[#FFBA05]">Additional School Form Fields</p>
    <div class="grid sm:grid-cols-2 gap-3">
      ${fields
        .map((f) => {
          const val = saved[f.id] || '';
          const isMissing = missingKeys.has(`custom_${f.id}`);
          const errBorder = isMissing ? 'border-rose-500 ring-1 ring-rose-400/50 bg-rose-50/40 dark:bg-rose-950/20' : '';
          const reqAttr = f.isRequired && f.fieldType !== 'file' ? 'required' : '';
          const star = f.isRequired
            ? isMissing
              ? ' <span class="text-rose-600 font-bold">* Required</span>'
              : ' <span class="text-rose-600">*</span>'
            : ' <span class="font-normal text-slate-400">(optional)</span>';
          const nameAttr = `custom_${f.id}`;
          if (f.fieldType === 'textarea') {
            return `<label class="block sm:col-span-2 text-xs font-semibold ${isMissing ? 'text-rose-700 dark:text-rose-300' : 'text-slate-700 dark:text-slate-200'}">${e(f.label)}${star}
              <textarea name="${e(nameAttr)}" data-custom-field="${e(f.id)}" rows="2" placeholder="${e(f.placeholder || '')}" ${reqAttr} class="${field} ${errBorder}">${e(val)}</textarea>
            </label>`;
          }
          if (f.fieldType === 'select') {
            const opts = f.options || [];
            return `<label class="block text-xs font-semibold ${isMissing ? 'text-rose-700 dark:text-rose-300' : 'text-slate-700 dark:text-slate-200'}">${e(f.label)}${star}
              <select name="${e(nameAttr)}" data-custom-field="${e(f.id)}" ${reqAttr} class="${field} ${errBorder}">
                <option value="">Select an option…</option>
                ${opts.map((o) => `<option value="${e(o)}" ${val === o ? 'selected' : ''}>${e(o)}</option>`).join('')}
              </select>
            </label>`;
          }
          if (f.fieldType === 'checkbox') {
            return `<label class="flex items-center gap-2.5 p-3 rounded-xl border ${isMissing ? 'border-rose-500 bg-rose-50/40 dark:bg-rose-950/20 text-rose-700 dark:text-rose-300' : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'} text-xs font-semibold cursor-pointer">
              <input type="checkbox" name="${e(nameAttr)}" data-custom-field="${e(f.id)}" data-custom-type="checkbox" ${val === 'Yes' ? 'checked' : ''} ${reqAttr} class="w-4 h-4 accent-[#081A42]">
              <span>${e(f.label)}${star}</span>
            </label>`;
          }
          if (f.fieldType === 'date' || f.fieldType === 'number') {
            return `<label class="block text-xs font-semibold ${isMissing ? 'text-rose-700 dark:text-rose-300' : 'text-slate-700 dark:text-slate-200'}">${e(f.label)}${star}
              <input type="${f.fieldType}" name="${e(nameAttr)}" data-custom-field="${e(f.id)}" value="${e(val)}" placeholder="${e(f.placeholder || '')}" ${reqAttr} class="${field} ${errBorder}">
            </label>`;
          }
          return `<label class="block text-xs font-semibold ${isMissing ? 'text-rose-700 dark:text-rose-300' : 'text-slate-700 dark:text-slate-200'}">${e(f.label)}${star}
            <input type="text" name="${e(nameAttr)}" data-custom-field="${e(f.id)}" value="${e(val)}" placeholder="${e(f.placeholder || '')}" ${reqAttr} class="${field} ${errBorder}">
          </label>`;
        })
        .join('')}
    </div>
  </div>`;
}

function record(
  u: { id: string; name: string; role: string; className?: string },
  r: AcademicRecord | undefined,
  opts: { cvMandatory?: boolean; customFields?: CustomProfileField[]; builtInFields?: BuiltInProfileFieldConfig[] } = {}
) {
  const teacher = u.role === 'teacher';
  const cvRequired = teacher && opts.cvMandatory === true;
  const activeBuiltIns = resolveBuiltInFields(opts.builtInFields).filter(
    (f) => f.enabled && (f.targetRole === 'all' || f.targetRole === u.role)
  );
  const builtInMap = new Map(activeBuiltIns.map((f) => [f.id, f]));
  const applicableFields = (opts.customFields || []).filter(
    (f) => f.targetRole === 'all' || f.targetRole === u.role
  );
  const completeness = isAcademicProfileIncomplete(u, r, opts);
  const isMissing = (k: string) => completeness.missingKeys.has(k);
  const errCls = (k: string) =>
    isMissing(k)
      ? 'border-rose-500 ring-1 ring-rose-400/50 bg-rose-50/40 dark:bg-rose-950/20'
      : '';
  const lblCls = (k: string) =>
    isMissing(k) ? 'text-rose-700 dark:text-rose-300' : 'text-slate-700 dark:text-slate-200';
  const reqTag = (k: string, isReq?: boolean) =>
    isReq
      ? isMissing(k)
        ? ' <span class="text-rose-600 font-bold">* Required</span>'
        : ' <span class="text-rose-600">*</span>'
      : ' <span class="font-normal text-slate-400">(optional)</span>';

  const valMap: Record<string, string> = {
    name: u.name || '',
    phone: r?.phone || '',
    cnic: r?.cnic || '',
    dob: r?.dob || '',
    city: r?.city || '',
    address: r?.address || '',
    qualification: r?.qualification || (!teacher ? u.className || '' : ''),
    history: r?.history || '',
    emergencyContact: r?.emergencyContact || '',
    bloodGroup: r?.bloodGroup || '',
  };

  const renderBuiltInControl = (cfg: BuiltInProfileFieldConfig) => {
    if (cfg.id === 'user_id') return '';
    const k = cfg.id;
    const reqAttr = cfg.isRequired ? 'required' : '';
    const val = valMap[k] || '';
    if (k === 'qualification') {
      return `<label class="block sm:col-span-2 text-xs font-semibold ${lblCls(k)}">${e(cfg.label)}${reqTag(k, cfg.isRequired)}
        <textarea class="${field} ${errCls(k)}" name="qualification" rows="2" placeholder="${teacher ? 'e.g. M.Sc Mathematics, B.Ed' : 'e.g. Class 9 Science'}" ${reqAttr} maxlength="1200">${e(val)}</textarea>
      </label>`;
    }
    if (k === 'history') {
      return `<label class="block sm:col-span-2 text-xs font-semibold ${lblCls(k)}">${e(cfg.label)}${reqTag(k, cfg.isRequired)}
        <textarea class="${field} ${errCls(k)}" name="history" rows="3" placeholder="e.g. Previous school or university" ${reqAttr} maxlength="2000">${e(val)}</textarea>
      </label>`;
    }
    if (k === 'dob') {
      return `<label class="block text-xs font-semibold ${lblCls(k)}">${e(cfg.label)}${reqTag(k, cfg.isRequired)}
        <input class="${field} ${errCls(k)}" name="dob" type="date" value="${e(val)}" ${reqAttr}>
      </label>`;
    }
    if (k === 'bloodGroup') {
      const groups = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
      return `<label class="block text-xs font-semibold ${lblCls(k)}">${e(cfg.label)}${reqTag(k, cfg.isRequired)}
        <select class="${field} ${errCls(k)}" name="bloodGroup" ${reqAttr}>
          <option value="">Select blood group…</option>
          ${groups.map((g) => `<option value="${g}" ${val === g ? 'selected' : ''}>${g}</option>`).join('')}
        </select>
      </label>`;
    }
    const placeholders: Record<string, string> = {
      name: 'e.g. Muhammad Abbas',
      phone: 'e.g. 0300-1234567',
      cnic: 'e.g. 35202-1234567-1',
      city: 'e.g. Lahore / Rawalpindi',
      address: 'Street, sector, area',
      emergencyContact: 'e.g. Parent / Guardian phone',
    };
    const inputType = k === 'phone' || k === 'emergencyContact' ? 'tel' : 'text';
    return `<label class="block text-xs font-semibold ${lblCls(k)}">${e(cfg.label)}${reqTag(k, cfg.isRequired)}
      <input class="${field} ${errCls(k)}" name="${e(k)}" type="${inputType}" value="${e(val)}" placeholder="${e(placeholders[k] || '')}" ${reqAttr}>
    </label>`;
  };

  return `<form data-desk="record" data-record-user="${e(u.id)}" class="${box} border ${completeness.incomplete ? 'border-rose-300 dark:border-rose-800/80' : 'border-slate-200 dark:border-slate-700/80'} rounded-2xl p-4 sm:p-5 space-y-4">
    <input type="hidden" name="id" value="${e(u.id)}">
    <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-700/60">
      <div>
        <h3 class="text-base font-extrabold text-[#081A42] dark:text-white">${teacher ? 'Teacher Academic Profile &amp; CV' : 'Student Academic Profile'}</h3>
        <p class="text-xs text-slate-500 dark:text-slate-400">${e(u.className || u.id)} · ID: <span class="font-mono font-semibold">${e(u.id)}</span></p>
      </div>
      <span data-record-badge class="px-2.5 py-1 rounded-lg text-[11px] font-bold ${
        completeness.incomplete
          ? 'bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-800'
          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
      }">${completeness.incomplete ? 'Incomplete' : 'Profile Complete'}</span>
    </div>
    ${
      completeness.incomplete
        ? `<div data-record-incomplete-banner class="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
            <span class="font-extrabold shrink-0">!</span>
            <div>
              <p class="font-bold">Profile Incomplete — Please fill the red-highlighted fields:</p>
              <p class="text-[11px] mt-0.5">${e(completeness.missingLabels.join(' · '))}</p>
            </div>
          </div>`
        : ''
    }
    ${
      teacher
        ? `<div class="rounded-xl bg-[#081A42]/5 dark:bg-[#0B1F4B]/60 border border-dashed ${isMissing('cv') ? 'border-rose-500 bg-rose-50/40' : 'border-[#081A42]/30 dark:border-[#D4BA6C]/40'} p-4 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-extrabold uppercase tracking-wide ${isMissing('cv') ? 'text-rose-700 dark:text-rose-300' : 'text-[#081A42] dark:text-[#FFBA05]'}">Upload CV ${cvRequired ? '(Required *)' : '(Optional — Auto-fills form)'}</span>
              <span class="text-[11px] text-slate-500 dark:text-slate-400">PDF, DOCX or TXT · up to 8 MB</span>
            </div>
            <input type="file" name="file" class="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[#081A42] file:text-white file:text-xs file:font-bold hover:file:bg-[#0B1F4B] cursor-pointer" accept=".pdf,.txt,.docx" ${cvRequired && !r?.cvName ? 'required' : ''}>
            <div data-hint class="text-xs text-slate-500 dark:text-slate-400 min-h-[1rem]">Select a CV file to automatically fill matching details.</div>
            ${r?.cvName ? `<button type="button" class="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 bg-[#0B1F4B] text-white font-semibold cursor-pointer text-xs" data-cv="${e(u.id)}" data-name="${e(r.cvName)}">Download saved CV: ${e(r.cvName)}</button>` : ''}
          </div>`
        : ''
    }
    <div class="space-y-3">
      <p class="text-xs font-extrabold uppercase tracking-wide text-[#081A42] dark:text-[#FFBA05]">Profile Details</p>
      <div class="grid sm:grid-cols-2 gap-3">
        ${activeBuiltIns.map((cfg) => renderBuiltInControl(cfg)).join('')}
        ${!builtInMap.has('name') ? `<input type="hidden" name="name" value="${e(u.name)}">` : ''}
      </div>
    </div>
    ${renderCustomFieldInputs(applicableFields, r?.custom || {}, completeness.missingKeys)}
    <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
      <span data-record-autosave-status class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Changes save automatically</span>
      <button class="rounded-xl px-5 py-2.5 bg-[#081A42] hover:bg-[#0B1F4B] text-white font-bold cursor-pointer text-xs min-h-[40px]">Save Now</button>
    </div>
  </form>`;
}

function renderFormBuilder(state: PortalState): string {
  const cvMandatory = state.desk?.cvMandatory === true;
  const allBuiltIns = resolveBuiltInFields(state.desk?.builtInFormFields);
  const visibleBuiltIns = allBuiltIns.filter(
    (f) => f.enabled && (builderRoleFilter === 'all' || f.targetRole === 'all' || f.targetRole === builderRoleFilter)
  );
  const disabledBuiltInsCount = allBuiltIns.filter((f) => !f.enabled).length;
  const fields = (state.customProfileFields || []).filter(
    (f) => builderRoleFilter === 'all' || f.targetRole === 'all' || f.targetRole === builderRoleFilter
  );
  const typeLabels: Record<string, string> = {
    text: 'Short Text',
    textarea: 'Long Answer',
    select: 'Dropdown',
    number: 'Number',
    date: 'Date',
    checkbox: 'Checkbox',
    file: 'File Upload',
  };
  const roleLabel = (r: string) => (r === 'teacher' ? 'Teachers Only' : r === 'student' ? 'Students Only' : 'All Users');

  return `<div class="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
    <div class="h-2 bg-gradient-to-r from-[#081A42] via-[#13368a] to-[#FFBA05]"></div>
    <div class="p-4 sm:p-5 space-y-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 class="text-base font-extrabold text-[#081A42] dark:text-white">Profile Form Builder</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Edit, require, reorder, or delete any profile field for Teachers &amp; Students.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <div class="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
            <button type="button" data-builder-role-filter="all" class="h-8 px-2.5 rounded-lg font-bold cursor-pointer ${builderRoleFilter === 'all' ? 'bg-[#081A42] text-[#FFBA05]' : 'text-slate-600 dark:text-slate-300'}">All</button>
            <button type="button" data-builder-role-filter="teacher" class="h-8 px-2.5 rounded-lg font-bold cursor-pointer ${builderRoleFilter === 'teacher' ? 'bg-[#081A42] text-[#FFBA05]' : 'text-slate-600 dark:text-slate-300'}">Teachers</button>
            <button type="button" data-builder-role-filter="student" class="h-8 px-2.5 rounded-lg font-bold cursor-pointer ${builderRoleFilter === 'student' ? 'bg-[#081A42] text-[#FFBA05]' : 'text-slate-600 dark:text-slate-300'}">Students</button>
          </div>
          <label class="inline-flex items-center gap-2.5 px-3 py-2 rounded-xl border ${cvMandatory ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800' : 'border-slate-200 bg-slate-50 dark:bg-slate-800 dark:border-slate-700'} cursor-pointer text-xs font-bold">
            <input type="checkbox" id="cv-mandatory-toggle" ${cvMandatory ? 'checked' : ''} class="w-4 h-4 accent-[#081A42]">
            <span class="${cvMandatory ? 'text-emerald-900 dark:text-emerald-200' : 'text-slate-700 dark:text-slate-200'}">Teacher CV: ${cvMandatory ? 'Required' : 'Optional'}</span>
          </label>
        </div>
      </div>

      <!-- Editable Default Built-In Profile Fields -->
      <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h4 class="font-display text-xs font-extrabold uppercase tracking-wider text-[#081A42] dark:text-amber-300">Default Profile Fields (${visibleBuiltIns.length})</h4>
          ${
            disabledBuiltInsCount > 0
              ? `<button type="button" data-builtin-restore class="h-8 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#081A42] text-[11px] font-bold cursor-pointer">Restore ${disabledBuiltInsCount} Removed Field(s)</button>`
              : `<span class="text-[11px] font-medium text-slate-500">Tap Edit, Required, or Delete on any field</span>`
          }
        </div>
        <div class="space-y-2">
          ${visibleBuiltIns
            .map((bf, idx) => {
              if (editingBuiltInFieldId === bf.id) {
                return `<form data-desk="builtin-edit" class="p-3.5 rounded-xl border-2 border-[#081A42] dark:border-[#FFBA05] bg-white dark:bg-slate-900 space-y-2.5 text-xs">
                  <input type="hidden" name="fieldId" value="${e(bf.id)}">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-extrabold text-[#081A42] dark:text-[#FFBA05]">Editing Field: ${e(bf.label)}</span>
                    <button type="button" data-builtin-edit-cancel class="ui-btn-secondary ui-btn-sm">Cancel</button>
                  </div>
                  <div class="grid sm:grid-cols-2 gap-2.5">
                    <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300">Field Label *
                      <input name="label" required maxlength="120" value="${e(bf.label)}" class="${field}">
                    </label>
                    <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300">Show To
                      <select name="targetRole" class="${field}">
                        <option value="all" ${bf.targetRole === 'all' ? 'selected' : ''}>Both Teachers &amp; Students</option>
                        <option value="teacher" ${bf.targetRole === 'teacher' ? 'selected' : ''}>Teachers Only</option>
                        <option value="student" ${bf.targetRole === 'student' ? 'selected' : ''}>Students Only</option>
                      </select>
                    </label>
                  </div>
                  <div class="flex items-center justify-between gap-2 pt-1">
                    <label class="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <input type="checkbox" name="isRequired" ${bf.isRequired ? 'checked' : ''} class="w-4 h-4 accent-[#081A42]"> Required (*)
                    </label>
                    <button type="submit" class="${btn}">Save Field</button>
                  </div>
                </form>`;
              }
              return `<div class="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div class="min-w-0">
                  <p class="font-bold text-slate-900 dark:text-white">${idx + 1}. ${e(bf.label)} ${bf.isRequired ? '<span class="text-rose-600">*</span>' : ''}</p>
                  <p class="text-[11px] text-slate-500 dark:text-slate-400">Built-in · Show To: <strong>${e(roleLabel(bf.targetRole))}</strong></p>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                  <button type="button" data-builtin-edit="${e(bf.id)}" class="ui-btn-secondary ui-btn-sm">Edit</button>
                  <button type="button" data-builtin-move="${e(bf.id)}" data-dir="up" ${idx === 0 ? 'disabled' : ''} class="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer">↑</button>
                  <button type="button" data-builtin-move="${e(bf.id)}" data-dir="down" ${idx === visibleBuiltIns.length - 1 ? 'disabled' : ''} class="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer">↓</button>
                  <button type="button" data-builtin-toggle-req="${e(bf.id)}" class="px-2.5 py-1 rounded-lg font-bold cursor-pointer ${bf.isRequired ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'}">${bf.isRequired ? 'Required' : 'Optional'}</button>
                  ${
                    bf.lockedDelete
                      ? `<span class="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 text-[10px] font-semibold">Login Key</span>`
                      : `<button type="button" data-builtin-delete="${e(bf.id)}" class="ui-btn-danger ui-btn-sm">Delete</button>`
                  }
                </div>
              </div>`;
            })
            .join('')}
        </div>
      </div>

      <form data-desk="form-add" class="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 space-y-3">
        <div class="grid sm:grid-cols-12 gap-3">
          <div class="sm:col-span-5">
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300">Question / Field Label *</label>
            <input name="label" required maxlength="120" placeholder="e.g. Blood Group, Emergency Contact, CNIC..." class="${field}">
          </div>
          <div class="sm:col-span-3">
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300">Field Type</label>
            <select name="fieldType" id="builder-field-type" class="${field}">
              <option value="text">Short Text</option>
              <option value="textarea">Long Answer</option>
              <option value="select">Dropdown Options</option>
              <option value="number">Number</option>
              <option value="date">Date</option>
              <option value="checkbox">Checkbox (Yes/No)</option>
            </select>
          </div>
          <div class="sm:col-span-4">
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300">Show To</label>
            <select name="targetRole" class="${field}">
              <option value="all">Both Teachers &amp; Students</option>
              <option value="teacher">Teachers Only</option>
              <option value="student">Students Only</option>
            </select>
          </div>
        </div>
        <div id="builder-options-wrap" class="hidden">
          <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300">Dropdown Options (comma or new line separated)</label>
          <input name="options" placeholder="e.g. A+, A-, B+, B-, O+, O-, AB+" class="${field}">
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <label class="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
            <input type="checkbox" name="isRequired" class="w-4 h-4 accent-[#081A42]"> Mark as Required (*)
          </label>
          <button type="submit" class="rounded-xl px-4 py-2 bg-[#FFBA05] hover:bg-amber-400 text-[#081A42] font-extrabold text-xs cursor-pointer">+ Add Form Question</button>
        </div>
      </form>

      <div class="space-y-2">
        ${
          fields.length === 0
            ? `<div class="p-6 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500">No custom questions yet. Add fields above to customize Student &amp; Teacher forms.</div>`
            : fields
                .map((f, idx) => {
                  const isEditing = editingFormFieldId === f.id;
                  if (isEditing) {
                    return `<form data-desk="form-edit" class="p-4 rounded-xl border-2 border-[#081A42] dark:border-[#FFBA05] bg-slate-50 dark:bg-slate-800/70 space-y-3 text-xs">
                      <input type="hidden" name="fieldId" value="${e(f.id)}">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-extrabold text-[#081A42] dark:text-[#FFBA05]">Editing Question #${idx + 1}</span>
                        <button type="button" data-form-edit-cancel class="ui-btn-secondary ui-btn-sm">Cancel</button>
                      </div>
                      <div class="grid sm:grid-cols-12 gap-3">
                        <div class="sm:col-span-5">
                          <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300">Question / Field Label *</label>
                          <input name="label" required maxlength="120" value="${e(f.label)}" class="${field}">
                        </div>
                        <div class="sm:col-span-3">
                          <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300">Field Type</label>
                          <select name="fieldType" data-edit-field-type class="${field}">
                            <option value="text" ${f.fieldType === 'text' ? 'selected' : ''}>Short Text</option>
                            <option value="textarea" ${f.fieldType === 'textarea' ? 'selected' : ''}>Long Answer</option>
                            <option value="select" ${f.fieldType === 'select' ? 'selected' : ''}>Dropdown Options</option>
                            <option value="number" ${f.fieldType === 'number' ? 'selected' : ''}>Number</option>
                            <option value="date" ${f.fieldType === 'date' ? 'selected' : ''}>Date</option>
                            <option value="checkbox" ${f.fieldType === 'checkbox' ? 'selected' : ''}>Checkbox (Yes/No)</option>
                          </select>
                        </div>
                        <div class="sm:col-span-4">
                          <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300">Show To</label>
                          <select name="targetRole" class="${field}">
                            <option value="all" ${f.targetRole === 'all' ? 'selected' : ''}>Both Teachers &amp; Students</option>
                            <option value="teacher" ${f.targetRole === 'teacher' ? 'selected' : ''}>Teachers Only</option>
                            <option value="student" ${f.targetRole === 'student' ? 'selected' : ''}>Students Only</option>
                          </select>
                        </div>
                      </div>
                      <div class="grid sm:grid-cols-2 gap-3">
                        <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300">Placeholder (optional)
                          <input name="placeholder" maxlength="120" value="${e(f.placeholder || '')}" class="${field}">
                        </label>
                        <div data-edit-options-wrap class="${f.fieldType === 'select' ? '' : 'hidden'}">
                          <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300">Dropdown Options (comma or new line separated)
                            <input name="options" value="${e((f.options || []).join(', '))}" placeholder="e.g. A+, A-, B+, O+" class="${field}">
                          </label>
                        </div>
                      </div>
                      <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <label class="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                          <input type="checkbox" name="isRequired" ${f.isRequired ? 'checked' : ''} class="w-4 h-4 accent-[#081A42]"> Required (*)
                        </label>
                        <button type="submit" class="${btn}">Save Changes</button>
                      </div>
                    </form>`;
                  }
                  return `<div class="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div class="min-w-0">
                      <p class="font-bold text-slate-900 dark:text-white">${idx + 1}. ${e(f.label)} ${f.isRequired ? '<span class="text-rose-600">*</span>' : ''}</p>
                      <p class="text-[11px] text-slate-500 dark:text-slate-400">${e(typeLabels[f.fieldType] || f.fieldType)} · Target: <strong>${e(f.targetRole)}</strong>${f.options?.length ? ` · Options: ${e(f.options.join(', '))}` : ''}</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                      <button type="button" data-form-edit="${e(f.id)}" class="ui-btn-secondary ui-btn-sm">Edit</button>
                      <button type="button" data-form-move="${e(f.id)}" data-dir="up" ${idx === 0 ? 'disabled' : ''} class="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer">↑</button>
                      <button type="button" data-form-move="${e(f.id)}" data-dir="down" ${idx === fields.length - 1 ? 'disabled' : ''} class="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer">↓</button>
                      <button type="button" data-form-toggle-req="${e(f.id)}" class="px-2.5 py-1 rounded-lg font-bold cursor-pointer ${f.isRequired ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'}">${f.isRequired ? 'Required' : 'Optional'}</button>
                      <button type="button" data-form-delete="${e(f.id)}" class="ui-btn-danger ui-btn-sm">Delete</button>
                    </div>
                  </div>`;
                })
                .join('')
        }
      </div>
    </div>
  </div>`;
}

function queries(s: PortalState, staff: boolean) {
  return (s.desk?.tickets || [])
    .map((t) => {
      const elapsed = !t.reply ? formatPendingElapsed(t.opened) : '';
      const over24 = !t.reply && (t.escalated || isOver24Hours(t.opened));
      const statusBadge = t.reply
        ? 'Closed'
        : over24
          ? `ESCALATED TO PRINCIPAL · Pending ${elapsed || '>24h'}`
          : `Pending ${elapsed || 'now'}`;
      return `<details class="rounded-xl border ${over24 ? 'border-rose-400 bg-rose-50/40 dark:bg-rose-950/20' : 'border-slate-200 dark:border-slate-700'} p-3.5 text-xs" ${!t.reply ? 'open' : ''}>
        <summary class="cursor-pointer font-bold flex flex-wrap items-center justify-between gap-2">
          <span>${e(t.userId)} · ${e(new Date(t.opened).toLocaleString())}</span>
          <span class="px-2 py-0.5 rounded text-[10px] font-bold ${t.reply ? 'bg-emerald-100 text-emerald-800' : over24 ? 'bg-rose-600 text-white' : 'bg-amber-100 text-amber-900'}">${e(statusBadge)}</span>
        </summary>
        <div class="pt-2.5 space-y-2">
          <p class="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">${e(t.question)}</p>
          ${
            t.reply
              ? `<div class="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800"><strong>${e(t.by || 'Staff')}:</strong> ${e(t.reply)}</div>`
              : staff
                ? `<form data-desk="reply" class="space-y-2"><input type="hidden" name="id" value="${e(t.userId)}"><input type="hidden" name="ticket" value="${e(t.id)}">${text('Reply', 'reply', '', 'required maxlength="1500"')}<button class="${btn}">Resolve &amp; Notify</button></form>`
                : ''
          }
        </div>
      </details>`;
    })
    .join('');
}

export function myRecord(s: PortalState, profile: boolean) {
  if (!s.desk || s.isDemoMode || s.currentUser.mustSetupProfile) return '';
  const r = s.desk.records?.[0]?.record;
  const opts = {
    cvMandatory: s.desk.cvMandatory,
    customFields: s.customProfileFields,
    builtInFields: s.desk.builtInFormFields,
  };
  const status = isAcademicProfileIncomplete(s.currentUser, r, opts);
  if (!profile)
    return !status.incomplete
      ? ''
      : `<button class="w-full text-left rounded-xl bg-rose-100 border border-rose-300 text-rose-900 dark:bg-rose-950/60 dark:border-rose-800 dark:text-rose-200 p-3 font-semibold flex items-center justify-between gap-2 cursor-pointer" data-nav-tab="profile"><span><strong class="text-rose-700 dark:text-rose-300">Profile Incomplete:</strong> Fill ${e(status.missingLabels.slice(0, 3).join(', '))}${status.missingLabels.length > 3 ? ` +${status.missingLabels.length - 3} more` : ''}</span><span class="shrink-0 font-bold">Complete →</span></button>`;
  return (
    record(s.currentUser, r, opts) +
    section(
      'Support requests',
      `<form data-desk="ask" class="space-y-2">${text('Question (use Leave Requests for leave)', 'question', '', 'required maxlength="1500"')}<button class="${btn}">Send request</button></form>` +
        queries(s, false)
    )
  );
}

export function desk(s: PortalState, date: string, resets: string) {
  const admin = s.currentUser.role === 'admin',
    d = s.desk || {},
    can = (g: Grant) => admin || d.grants?.includes(g);
  const pending = s.feeChallans.filter((c) => c.status === 'PendingVerification');
  const results = s.examResultSubmissions.filter((r) => r.status === 'pending_approval');
  const marks = results
    .map((r) => {
      const openedMs = (r as { opened?: number }).opened;
      const elapsed = formatPendingElapsed(openedMs);
      const esc24 = r.escalated || isOver24Hours(openedMs);
      return section(
        `${esc24 ? `ESCALATED (${elapsed || '>24h'}) · ` : elapsed ? `Pending ${elapsed} · ` : ''}${r.className} · ${r.subjectName} · ${r.examTitle}`,
        r.rows.map((row) => `<p>${e(row.studentName)} · ${e(row.obtainedMarks)}/${e(row.maxMarks)}</p>`).join('') +
          `<div class="flex flex-wrap gap-2"><button class="${btn}" data-approve-result="${e(r.id)}">Approve &amp; publish</button> <button class="rounded-xl px-4 py-2 border border-slate-300 dark:border-slate-600 text-xs font-semibold cursor-pointer" data-reject-result="${e(r.id)}">Return</button></div>`
      );
    })
    .join('');

  const links = (
    [
      ['fees', 'fees'],
      ['subjects', 'timetable'],
      ['announcements', 'announcements'],
    ] as const
  )
    .filter(([, g]) => can(g))
    .map(([tab, g]) => `<button class="${btn}" data-nav-tab="${tab}">${e(modules[g])}</button>`)
    .join('');

  const people = new Map(s.directory.map((u) => [u.id, u]));
  const studentRows = (d.records || [])
    .map(({ id, record: r }) => ({ u: people.get(id), r }))
    .filter((x): x is { u: (typeof s.directory)[number]; r: AcademicRecord | undefined } => !!x.u && x.u.role === 'student');
  const teacherRows = (d.records || [])
    .map(({ id, record: r }) => ({ u: people.get(id), r }))
    .filter((x): x is { u: (typeof s.directory)[number]; r: AcademicRecord | undefined } => !!x.u && x.u.role === 'teacher');

  const renderPersonList = (list: typeof studentRows, roleKey: 'students' | 'teachers') =>
    list
      .map(({ u, r }) => {
        const hay = [u.id, u.name, u.nickname || '', u.className || '', u.role].join(' ').toLowerCase();
        const inc = isAcademicProfileIncomplete(u, r, {
          cvMandatory: d.cvMandatory,
          customFields: s.customProfileFields,
          builtInFields: d.builtInFormFields,
        });
        return `<div data-person-group="${roleKey}" data-person="${e(hay)}" ${recordsSearchText && !hay.includes(recordsSearchText.toLowerCase()) ? 'hidden' : ''}>
          ${section(
            `${formatUserDisplayName(u.name, u.nickname, u.id)} · ${u.id} · ${u.className || u.role}${inc.incomplete ? ' · Incomplete' : ''}`,
            record(u, r, { cvMandatory: d.cvMandatory, customFields: s.customProfileFields, builtInFields: d.builtInFormFields })
          )}
        </div>`;
      })
      .join('');

  const accounts = d.accounts || [];
  const coords = accounts.filter((a: Account) => !a.role || a.role === 'coordinator');
  const finances = accounts.filter((a: Account) => a.role === 'finance');
  const vps = accounts.filter((a: Account) => a.role === 'vice_principal');
  const activeCoordCount = accounts.filter((a: Account) => a.active).length;
  const overdueTickets = (d.tickets || []).filter((t) => !t.reply && (t.escalated || isOver24Hours(t.opened))).length;
  const overdueResets = s.passwordResetRequests.filter((r) => r.status === 'Pending' && (r.escalated || isOver24Hours(r.opened))).length;
  const overdueFees = pending.filter((c) => c.escalated || isOver24Hours(c.opened)).length;
  const totalOverdue = overdueTickets + overdueResets + overdueFees;

  const attendance = () =>
    date +
    section(
      'Teachers',
      s.directory
        .filter((u) => u.role === 'teacher')
        .map(
          (u) =>
            `<p>${e(u.name)} · ${e(s.teacherAttendance.find((t) => t.teacherId === u.id)?.status || 'Unmarked')}</p>`
        )
        .join('')
    ) +
    s.classes
      .map((c) =>
        section(
          c.gradeLabel + ' · ' + c.sectionLabel,
          c.status !== 'marked'
            ? 'Unmarked'
            : c.students
                .map((u) => `<p>${e(u.name)} · ${e(({ P: 'Present', A: 'Absent', L: 'Leave' })[u.status])}</p>`)
                .join('')
        )
      )
      .join('');

  return `<div class="space-y-5">
    <div class="${box}">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="font-display font-bold text-xl text-[#081A42] dark:text-white">Staff &amp; Coordination Hub</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">Monitor staff accounts, 24-hour request escalations, separated records, and custom academic forms.</p>
        </div>
        <div class="flex flex-wrap gap-2">${links}</div>
      </div>
      ${
        admin
          ? `<div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700"><p class="text-[10px] font-bold uppercase text-slate-500">Staff Accounts</p><p class="text-xl font-extrabold text-[#081A42] dark:text-white">${accounts.length}</p></div>
              <div class="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800"><p class="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">Active</p><p class="text-xl font-extrabold text-emerald-700 dark:text-emerald-300">${activeCoordCount}</p></div>
              <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700"><p class="text-[10px] font-bold uppercase text-slate-500">Disabled</p><p class="text-xl font-extrabold text-slate-600 dark:text-slate-300">${accounts.length - activeCoordCount}</p></div>
              <div class="p-3 rounded-xl ${totalOverdue > 0 ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800' : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'} border"><p class="text-[10px] font-bold uppercase ${totalOverdue > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-slate-500'}">Escalated (&gt;24h)</p><p class="text-xl font-extrabold ${totalOverdue > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-slate-600 dark:text-slate-300'}">${totalOverdue}</p></div>
            </div>`
          : ''
      }
    </div>

    ${
      admin
        ? `<div class="space-y-4">
            ${section(
              `Coordinators List & Activity (${coords.length} total · ${coords.filter(c=>c.active).length} active)`,
              accountCard('coordinator') + (coords.length ? coords.map(c=>accountCard('coordinator', c)).join('') : '<p class="text-xs text-slate-500">No coordinator accounts created yet.</p>'),
              true
            )}
            ${section(
              `Finance Accounts & Activity (${finances.length} total · ${finances.filter(c=>c.active).length} active)`,
              accountCard('finance') + (finances.length ? finances.map(c=>accountCard('finance', c)).join('') : '<p class="text-xs text-slate-500">No finance accounts created yet.</p>'),
              false
            )}
            ${section(
              `Vice Principal Accounts & Activity (${vps.length} total · ${vps.filter(c=>c.active).length} active)`,
              accountCard('vice_principal') + (vps.length ? vps.map(c=>accountCard('vice_principal', c)).join('') : '<p class="text-xs text-slate-500">No vice principal accounts created yet.</p>'),
              false
            )}
           </div>`
        : ''
    }

    ${(() => {
      const isVp = s.currentUser.role === 'vice_principal';
      const snap = d.monitoringSnapshot;
      if (!admin && !isVp && !can('monitor_classes')) return '';
      if (!snap) return '';
      const tRows = snap.teachers || [];
      const cRows = snap.classes || [];
      const presentCount = tRows.filter((t) => t.status === 'Present').length;
      const unmarkedCount = tRows.filter((t) => t.status === 'Unmarked').length;
      const markedClasses = cRows.filter((c) => c.status === 'marked').length;

      const teacherListHtml = tRows.length
        ? `<div class="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">${tRows
            .map((t) => {
              const badgeCls =
                t.status === 'Present'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : t.status === 'Late'
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  : t.status === 'Leave'
                  ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                  : t.status === 'Absent'
                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
              return `<div class="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                <div class="min-w-0 space-y-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="font-bold text-slate-900 dark:text-white">${e(t.name)}</span>
                    <span class="font-mono text-[10px] text-slate-500">(${e(t.id)})</span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold ${badgeCls}">${e(t.status)}${t.checkInTime ? ` · ${e(t.checkInTime)}` : ''}</span>
                  </div>
                  <p class="text-[11px] text-slate-600 dark:text-slate-300">
                    Courses Uploaded Today: <strong>${t.coursesUploadedToday}</strong> (Total: ${t.totalCoursesUploaded})${t.latestCourseTitle ? ` · Latest Taught: <strong>${e(t.latestCourseTitle)}</strong>` : ''}
                  </p>
                  ${
                    t.upcomingSubjects.length
                      ? `<p class="text-[11px] text-slate-500 dark:text-slate-400">Assigned / Upcoming: ${e(t.upcomingSubjects.join(', '))}</p>`
                      : ''
                  }
                </div>
                <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button type="button" data-vp-remind="${e(t.id)}" data-vp-preset="class" data-vp-name="${e(t.name)}" class="h-8 px-2.5 rounded-lg bg-[#081A42] hover:bg-[#0B1F4B] text-[#FFBA05] text-[11px] font-bold cursor-pointer">Remind Class</button>
                  <button type="button" data-vp-remind="${e(t.id)}" data-vp-preset="office" data-vp-name="${e(t.name)}" class="h-8 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer">Principal Office</button>
                  <button type="button" data-vp-remind="${e(t.id)}" data-vp-preset="custom" data-vp-name="${e(t.name)}" class="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-semibold cursor-pointer">Custom</button>
                </div>
              </div>`;
            })
            .join('')}</div>`
        : '<p class="text-xs text-slate-500">No active teachers found.</p>';

      const classListHtml = cRows.length
        ? `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">${cRows
            .map(
              (c) => `<div class="p-3 rounded-xl border ${
                c.status === 'marked'
                  ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                  : 'border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20'
              } text-xs space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <strong class="text-slate-900 dark:text-white truncate">${e(c.gradeLabel)} · ${e(c.sectionLabel)}</strong>
                  <span class="px-2 py-0.5 rounded text-[10px] font-bold ${c.status === 'marked' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}">${c.status === 'marked' ? 'Marked' : 'Pending'}</span>
                </div>
                <p class="text-[11px] text-slate-600 dark:text-slate-300">Teacher: ${e(c.teacherName)}${c.submittedTime ? ` · ${e(c.submittedTime)}` : ''}</p>
                <p class="text-[11px] font-mono text-slate-500">P: ${c.present} · A: ${c.absent} · L: ${c.leave} (${c.total} total)</p>
              </div>`
            )
            .join('')}</div>`
        : '<p class="text-xs text-slate-500">No classes scheduled.</p>';

      return section(
        `Core Monitoring & Teacher Reminders (${snap.dateKey} · ${presentCount}/${tRows.length} Teachers In · ${markedClasses}/${cRows.length} Classes Done)`,
        `<div class="space-y-4">
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div class="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800"><span class="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-300">Teachers Present</span><p class="text-lg font-extrabold text-emerald-800 dark:text-emerald-200">${presentCount}</p></div>
            <div class="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800"><span class="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-300">Unmarked Teachers</span><p class="text-lg font-extrabold text-amber-800 dark:text-amber-200">${unmarkedCount}</p></div>
            <div class="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800"><span class="text-[10px] uppercase font-bold text-sky-700 dark:text-sky-300">Classes Marked</span><p class="text-lg font-extrabold text-sky-800 dark:text-sky-200">${markedClasses} / ${cRows.length}</p></div>
            <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700"><span class="text-[10px] uppercase font-bold text-slate-600 dark:text-slate-300">Total Courses Today</span><p class="text-lg font-extrabold text-[#081A42] dark:text-white">${tRows.reduce((n, t) => n + t.coursesUploadedToday, 0)}</p></div>
          </div>
          <div class="space-y-1.5">
            <p class="text-xs font-extrabold text-[#081A42] dark:text-[#FFBA05]">Faculty Arrival, Teaching Progress &amp; Quick Reminders</p>
            ${teacherListHtml}
          </div>
          <div class="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <p class="text-xs font-extrabold text-[#081A42] dark:text-[#FFBA05]">Student Roll-Call Status by Class</p>
            ${classListHtml}
          </div>
        </div>`,
        true
      );
    })()}

    ${
      !admin && can('monitor_staff')
        ? (() => {
            const monitorCard = (a: Account, labelRole: string) => {
              const lastSeen = a.lastActiveAt ? new Date(a.lastActiveAt).toLocaleString() : 'No actions yet';
              const badge = a.active
                ? '<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-bold">Active</span>'
                : '<span class="px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 text-[10px] font-bold">Disabled</span>';
              return `<div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 p-3.5 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="w-8 h-8 rounded-lg bg-[#081A42] text-[#FFBA05] font-bold text-xs flex items-center justify-center shrink-0">${e((a.name || a.id).slice(0, 2).toUpperCase())}</span>
                    <div class="min-w-0">
                      <p class="font-bold text-xs text-[#081A42] dark:text-white truncate">${e(a.name)} <span class="font-mono text-[11px] text-slate-500">· ${e(a.id)}</span></p>
                      <p class="text-[11px] text-slate-500 dark:text-slate-400">${e(labelRole)} · Actions: <strong>${a.actionCount || 0}</strong> · Last Active: ${e(lastSeen)}</p>
                    </div>
                  </div>
                  ${badge}
                </div>
                <div class="flex flex-wrap gap-1 text-[10px]">
                  ${(a.grants || []).map((g) => `<span class="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">${e(modules[g] || g)}</span>`).join('')}
                </div>
                ${
                  a.recentActions && a.recentActions.length > 0
                    ? `<div class="rounded-lg border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800 max-h-36 overflow-y-auto text-[11px]">
                        ${a.recentActions.map((act) => `<div class="px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1"><span><strong class="text-[#081A42] dark:text-white">${e(act.title)}</strong> · ${e(act.detail)}</span><span class="font-mono text-slate-400">${e(new Date(act.at).toLocaleString())}</span></div>`).join('')}
                      </div>`
                    : `<p class="text-[11px] text-slate-400">No recorded activity yet.</p>`
                }
              </div>`;
            };
            return `<div class="space-y-4">
              ${section(
                `Monitor Coordinators Activity (${coords.length} total · ${coords.filter(c=>c.active).length} active)`,
                coords.length ? coords.map(c => monitorCard(c, 'Coordinator')).join('') : '<p class="text-xs text-slate-500">No coordinator accounts created yet.</p>',
                true
              )}
              ${section(
                `Monitor Finance Officers Activity (${finances.length} total · ${finances.filter(c=>c.active).length} active)`,
                finances.length ? finances.map(c => monitorCard(c, 'Finance')).join('') : '<p class="text-xs text-slate-500">No finance accounts created yet.</p>',
                true
              )}
            </div>`;
          })()
        : ''
    }

    ${section(
      `Request Inbox & 24h Escalations${totalOverdue ? ` · ${totalOverdue} Overdue!` : ''}`,
      `<p class="text-xs text-slate-500 dark:text-slate-400">Requests go to assigned Coordinators first. Any request pending <strong>24 hours</strong> automatically escalates to Principal with exact elapsed time. Leave stays with Principal.</p>
      ${pending.length ? `<button class="${btn}" data-nav-tab="fees">Review payment proofs (${pending.length})</button>` : ''}
      ${pending
        .filter((c) => c.escalated || isOver24Hours(c.opened))
        .map(
          (c) =>
            `<div class="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 text-xs font-semibold text-rose-800 dark:text-rose-200">Escalated Fee Proof · ${e(c.challanNo)} · Pending ${e(formatPendingElapsed(c.opened) || '>24h')}</div>`
        )
        .join('')}
      ${s.passwordResetRequests
        .filter((r) => r.status === 'Pending' && (r.escalated || isOver24Hours(r.opened)))
        .map(
          (r) =>
            `<div class="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 text-xs font-semibold text-rose-800 dark:text-rose-200">Escalated Password Reset · ${e(r.userId)} · Pending ${e(formatPendingElapsed(r.opened) || '>24h')}</div>`
        )
        .join('')}
      ${resets}${marks}${queries(s, true)}`,
      true
    )}

    ${
      can('records') || can('records_students') || can('records_teachers')
        ? `<details class="${box}">
            <summary class="cursor-pointer font-bold text-[#081A42] dark:text-white flex items-center justify-between gap-2">
              <div>
                <h3 class="font-bold text-base text-[#081A42] dark:text-white">Records (${can('records') || (can('records_students') && can('records_teachers')) ? 'Students &amp; Teachers' : can('records_students') ? 'Students Only' : 'Teachers Only'})</h3>
                <p class="text-xs text-slate-500 dark:text-slate-400">Separated directories with instant search by ID, Full Name, Nickname, or Class (Click to expand/collapse).</p>
              </div>
            </summary>
            <div class="pt-3 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  ${can('records') || can('records_students') ? `<button type="button" data-records-subtab="students" class="h-8 px-3 rounded-lg text-xs font-bold cursor-pointer ${recordsSubTab === 'students' || !can('records_teachers') ? 'bg-[#081A42] text-[#FFBA05]' : 'text-slate-600 dark:text-slate-300'}">Students Record (${studentRows.length})</button>` : ''}
                  ${can('records') || can('records_teachers') ? `<button type="button" data-records-subtab="teachers" class="h-8 px-3 rounded-lg text-xs font-bold cursor-pointer ${recordsSubTab === 'teachers' && (can('records') || can('records_teachers')) && (!can('records_students') && !can('records') ? true : recordsSubTab === 'teachers') ? 'bg-[#081A42] text-[#FFBA05]' : 'text-slate-600 dark:text-slate-300'}">Teachers Record (${teacherRows.length})</button>` : ''}
                </div>
              </div>
              <input class="${field}" id="people-search" value="${e(recordsSearchText)}" placeholder="Search by Login ID, Full Name, Nickname, or Class…">
              ${can('records') || can('records_students') ? `<div id="records-list-students" class="space-y-2.5 ${recordsSubTab === 'students' || (!can('records') && !can('records_teachers')) ? '' : 'hidden'}">
                ${studentRows.length ? renderPersonList(studentRows, 'students') : '<p class="text-xs text-slate-500 py-4 text-center">No student records yet.</p>'}
              </div>` : ''}
              ${can('records') || can('records_teachers') ? `<div id="records-list-teachers" class="space-y-2.5 ${recordsSubTab === 'teachers' || (!can('records') && !can('records_students')) ? '' : 'hidden'}">
                ${teacherRows.length ? renderPersonList(teacherRows, 'teachers') : '<p class="text-xs text-slate-500 py-4 text-center">No teacher records yet.</p>'}
              </div>` : ''}
            </div>
          </details>`
        : ''
    }

    ${admin || s.currentUser.role === 'vice_principal' || can('forms') ? renderFormBuilder(s) : ''}

    ${can('attendance') ? section('Daily attendance', attendance()) : ''}

    ${
      admin || s.currentUser.role === 'finance' || can('fees') || can('monitor_staff')
        ? (() => {
            const fs = d.financeSummary || {
              revenueCollected: 0,
              revenuePending: 0,
              expensesTotal: 0,
              expensesToday: 0,
              expensesSubmittedCount: 0,
              expensesDraftCount: 0,
              netBalance: 0,
            };
            const expenses = d.expenses || [];
            const canAddExp = admin || s.currentUser.role === 'finance' || can('fees');
            const todayIso = s.selectedDate || new Date().toISOString().slice(0, 10);
            return section(
              `Finance Core: Revenue & Daily Expenses (${fs.expensesDraftCount ? `${fs.expensesDraftCount} draft ready` : `${expenses.length} entries`})`,
              `<div class="space-y-4">
                <div class="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                  <div class="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                    <span class="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">Revenue Collected</span>
                    <p class="text-base font-extrabold text-emerald-800 dark:text-emerald-200 tabular-nums mt-0.5">Rs. ${fs.revenueCollected.toLocaleString()}</p>
                  </div>
                  <div class="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                    <span class="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">Pending Fees</span>
                    <p class="text-base font-extrabold text-amber-800 dark:text-amber-200 tabular-nums mt-0.5">Rs. ${fs.revenuePending.toLocaleString()}</p>
                  </div>
                  <div class="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
                    <span class="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300">Total Expenses</span>
                    <p class="text-base font-extrabold text-rose-800 dark:text-rose-200 tabular-nums mt-0.5">Rs. ${fs.expensesTotal.toLocaleString()}</p>
                  </div>
                  <div class="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800">
                    <span class="text-[10px] font-bold uppercase text-sky-700 dark:text-sky-300">Today&apos;s Spend</span>
                    <p class="text-base font-extrabold text-sky-800 dark:text-sky-200 tabular-nums mt-0.5">Rs. ${fs.expensesToday.toLocaleString()}</p>
                  </div>
                  <div class="p-3 rounded-xl bg-[#081A42] text-white border border-[#081A42] col-span-2 sm:col-span-1">
                    <span class="text-[10px] font-bold uppercase text-[#FFBA05]">Net Balance</span>
                    <p class="text-base font-extrabold tabular-nums mt-0.5">Rs. ${fs.netBalance.toLocaleString()}</p>
                  </div>
                </div>

                ${
                  canAddExp
                    ? `<form data-desk="expense-add" class="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                          <p class="text-xs font-extrabold text-[#081A42] dark:text-[#FFBA05]">Record Daily Expense / Bill</p>
                          ${
                            fs.expensesDraftCount > 0
                              ? `<button type="button" data-expense-submit class="h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer">
                                  Save &amp; Submit ${fs.expensesDraftCount} to Principal
                                </button>`
                              : ''
                          }
                        </div>
                        <div class="grid sm:grid-cols-3 gap-2.5">
                          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">Category
                            <select name="category" class="${field}">
                              ${SCHOOL_EXPENSE_CATEGORIES.map((c) => `<option value="${e(c)}">${e(c)}</option>`).join('')}
                            </select>
                          </label>
                          ${input('Expense Title / Bill *', 'title', '', 'required placeholder="e.g. Electricity Bill"')}
                          ${input('Amount (Rs.) *', 'amount', '', 'type="number" min="1" required placeholder="e.g. 15000"')}
                        </div>
                        <div class="grid sm:grid-cols-3 gap-2.5">
                          ${input('Date', 'dateKey', todayIso, 'type="date" required')}
                          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">Payment Mode
                            <select name="paymentMode" class="${field}">
                              <option value="Cash">Cash</option>
                              <option value="Bank">Bank</option>
                              <option value="Online">Online</option>
                              <option value="Cheque">Cheque</option>
                            </select>
                          </label>
                          ${input('Notes (optional)', 'notes', '', 'placeholder="Invoice # or details"')}
                        </div>
                        <button class="${btn}">+ Add Expense Entry</button>
                      </form>`
                    : ''
                }

                <div class="space-y-2">
                  <p class="text-xs font-bold text-slate-700 dark:text-slate-200">Expense &amp; Bills Ledger (${expenses.length})</p>
                  ${
                    expenses.length === 0
                      ? `<p class="text-xs text-slate-500 py-2">No expenses recorded yet.</p>`
                      : `<div class="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden max-h-72 overflow-y-auto">
                          ${expenses
                            .map(
                              (ex) => `
                            <div class="p-3 flex flex-wrap items-center justify-between gap-2 text-xs bg-white dark:bg-slate-900/50">
                              <div class="min-w-0 space-y-0.5">
                                <div class="flex items-center gap-2 flex-wrap">
                                  <strong class="text-slate-900 dark:text-white">${e(ex.title)}</strong>
                                  <span class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300">${e(ex.category)}</span>
                                  <span class="px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                                    ex.submittedToPrincipal
                                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                      : 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
                                  }">${ex.submittedToPrincipal ? 'Submitted to Principal' : 'Draft'}</span>
                                </div>
                                <p class="text-[11px] text-slate-500">${e(ex.dateKey)} · ${e(ex.paymentMode)} · By ${e(ex.createdBy)}${ex.notes ? ` · ${e(ex.notes)}` : ''}</p>
                              </div>
                              <div class="flex items-center gap-2 shrink-0">
                                <strong class="font-mono text-rose-700 dark:text-rose-300">Rs. ${Number(ex.amount).toLocaleString()}</strong>
                                ${
                                  admin || (canAddExp && !ex.submittedToPrincipal)
                                    ? `<button type="button" data-expense-delete="${e(ex.id)}" class="ui-btn-danger ui-btn-sm">Delete</button>`
                                    : ''
                                }
                              </div>
                            </div>`
                            )
                            .join('')}
                        </div>`
                  }
                </div>
              </div>`,
              s.currentUser.role === 'finance' || fs.expensesDraftCount > 0
            );
          })()
        : ''
    }

    ${
      admin || can('monitor_staff')
        ? section(
            `${admin ? 'Coordinator, Finance & School Activity Log' : 'Finance & Coordinators Activity Log'} (${(d.coordinatorLogs || []).length} actions)`,
            `<p class="text-[11px] text-slate-500 dark:text-slate-400">All staff actions are monitored here. <strong>Hiding</strong> an entry on the Vice Principal side never removes it from the Principal&apos;s view until the Principal deletes it.</p>` +
            ((d.coordinatorLogs || []).length
              ? `<div class="space-y-1.5 text-xs"><p class="font-bold text-[#081A42] dark:text-[#FFBA05]">Recent Finance, Coordinator &amp; VP Actions</p>${(d.coordinatorLogs || [])
                  .map(
                    (a) => {
                      const roleBadge =
                        a.actorRole === 'vice_principal'
                          ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">Vice Principal</span>'
                          : a.actorRole === 'finance'
                          ? '<span class="px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 text-[10px] font-bold">Finance</span>'
                          : a.actorRole === 'coordinator'
                          ? '<span class="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">Coordinator</span>'
                          : '<span class="px-1.5 py-0.5 rounded bg-[#081A42] text-[#FFBA05] text-[10px] font-bold">Principal</span>';
                      return `<div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 flex flex-wrap items-center justify-between gap-2">
                        <div class="min-w-0">
                          ${roleBadge} <strong>${e(a.actor)}</strong> · ${e(a.title)} · ${e(a.changeSummary)} <span class="text-slate-400 font-mono">(${e(a.dateLabel)})</span>
                          ${admin && a.hiddenForVp ? '<span class="ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[9px] font-bold">Hidden by VP</span>' : ''}
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                          <button type="button" data-audit-delete="${e(a.id)}" data-audit-scope="self" class="ui-btn-secondary ui-btn-sm">Hide for Me</button>
                          ${admin ? `<button type="button" data-audit-delete="${e(a.id)}" data-audit-scope="all" class="ui-btn-danger ui-btn-sm">Delete</button>` : ''}
                        </div>
                      </div>`;
                    }
                  )
                  .join('')}</div>`
              : `<p class="text-xs text-slate-500">No finance or coordinator actions logged yet.</p>`) +
              (admin
                ? `<hr class="border-slate-200 dark:border-slate-700 my-2"><div class="space-y-1.5 text-xs max-h-64 overflow-y-auto">${s.auditEvents
                    .slice(0, 40)
                    .map((a) => `<div class="flex flex-wrap items-center justify-between gap-2 p-1.5 rounded bg-white/60 dark:bg-slate-900/40">
                      <span>${e(a.dateLabel)} · <strong>${e(a.actor)}</strong> · ${e(a.title)} · ${e(a.changeSummary)}</span>
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" data-audit-delete="${e(a.id)}" data-audit-scope="self" class="ui-btn-secondary ui-btn-sm">Hide for Me</button>
                        <button type="button" data-audit-delete="${e(a.id)}" data-audit-scope="all" class="ui-btn-danger ui-btn-sm">Delete</button>
                      </div>
                    </div>`)
                    .join('')}</div>`
                : '')
          )
        : ''
    }
  </div>`;
}

export function bindDesk(
  api: (url: string, init: RequestInit) => Promise<any>,
  reload: () => Promise<void>,
  toast: (v: string) => void
) {
  async function send(body: object) {
    const res = await api('/api/coordination', { method: 'POST', body: JSON.stringify(body) });
    if (!res.ok) throw Error(res.data?.error || 'Unable to save');
    return res.data;
  }

  // Separated Records sub-tabs (Students vs Teachers)
  document.querySelectorAll<HTMLButtonElement>('[data-records-subtab]').forEach((btnEl) => {
    btnEl.onclick = () => {
      recordsSubTab = btnEl.dataset.recordsSubtab === 'teachers' ? 'teachers' : 'students';
      document.querySelectorAll<HTMLButtonElement>('[data-records-subtab]').forEach((b) => {
        const active = b.dataset.recordsSubtab === recordsSubTab;
        b.className = `h-8 px-3 rounded-lg text-xs font-bold cursor-pointer ${active ? 'bg-[#081A42] text-[#FFBA05]' : 'text-slate-600 dark:text-slate-300'}`;
      });
      document.getElementById('records-list-students')?.classList.toggle('hidden', recordsSubTab !== 'students');
      document.getElementById('records-list-teachers')?.classList.toggle('hidden', recordsSubTab !== 'teachers');
    };
  });

  const search = document.querySelector<HTMLInputElement>('#people-search');
  if (search) {
    search.oninput = () => {
      recordsSearchText = search.value;
      const q = search.value.trim().toLowerCase();
      document.querySelectorAll<HTMLElement>('[data-person]').forEach((row) => {
        row.hidden = Boolean(q && !row.dataset.person?.includes(q));
      });
    };
  }

  // CV Mandatory Toggle
  const cvToggle = document.getElementById('cv-mandatory-toggle') as HTMLInputElement | null;
  if (cvToggle) {
    cvToggle.onchange = async () => {
      cvToggle.disabled = true;
      try {
        await send({ action: 'cv-toggle', mandatory: cvToggle.checked });
        await reload();
        toast(cvToggle.checked ? 'Teacher CV set to Mandatory.' : 'Teacher CV set to Optional.');
      } catch (err) {
        toast(String(err));
      } finally {
        cvToggle.disabled = false;
      }
    };
  }

  // Form builder field type dropdown options reveal
  const fieldTypeSel = document.getElementById('builder-field-type') as HTMLSelectElement | null;
  const optWrap = document.getElementById('builder-options-wrap');
  if (fieldTypeSel && optWrap) {
    const sync = () => optWrap.classList.toggle('hidden', fieldTypeSel.value !== 'select');
    fieldTypeSel.onchange = sync;
    sync();
  }

  // Granular grant keyword quick-filter line inside Create/Edit Staff cards
  document.querySelectorAll<HTMLInputElement>('[data-grant-keyword]').forEach((inp) => {
    inp.oninput = () => {
      const q = inp.value.trim().toLowerCase();
      const root = inp.closest('[data-grant-root]');
      if (!root) return;
      root.querySelectorAll<HTMLElement>('[data-grant-item]').forEach((lbl) => {
        const hay = lbl.dataset.grantItem || '';
        lbl.classList.toggle('hidden', Boolean(q && !hay.includes(q)));
      });
    };
  });

  // Inline Edit button for existing Form Builder questions
  document.querySelectorAll<HTMLElement>('[data-form-edit]').forEach((b) => {
    b.onclick = async () => {
      editingFormFieldId = b.dataset.formEdit || null;
      await reload();
    };
  });
  document.querySelectorAll<HTMLElement>('[data-form-edit-cancel]').forEach((b) => {
    b.onclick = async () => {
      editingFormFieldId = null;
      await reload();
    };
  });
  document.querySelectorAll<HTMLSelectElement>('[data-edit-field-type]').forEach((sel) => {
    const form = sel.closest('form');
    const wrap = form?.querySelector('[data-edit-options-wrap]');
    if (!wrap) return;
    sel.onchange = () => wrap.classList.toggle('hidden', sel.value !== 'select');
  });

  // Vice Principal core quick teacher reminder buttons
  document.querySelectorAll<HTMLElement>('[data-vp-remind]').forEach((b) => {
    b.onclick = async () => {
      const teacherId = b.dataset.vpRemind;
      const teacherName = b.dataset.vpName || teacherId;
      const preset = b.dataset.vpPreset || 'class';
      if (!teacherId) return;
      let note = '';
      if (preset === 'custom') {
        document.getElementById('vp-custom-remind-modal')?.remove();
        const modal = document.createElement('div');
        modal.id = 'vp-custom-remind-modal';
        modal.className = 'fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4';
        modal.innerHTML = `<div class="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B1F4B] border border-[#081A42]/20 dark:border-[#FFBA05]/40 shadow-2xl p-5 space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="font-display text-sm font-extrabold text-[#081A42] dark:text-[#FFBA05]">Send Reminder to Teacher</h3>
              <p class="text-[11px] text-slate-600 dark:text-slate-300">${e(teacherName || '')} <span class="font-mono">(${e(teacherId)})</span></p>
            </div>
            <button type="button" data-close-vpr class="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">&times;</button>
          </div>
          <form class="space-y-3">
            <textarea name="note" rows="3" required placeholder="e.g. Please come to class Room 4 immediately..." class="${field}"></textarea>
            <div class="flex justify-end gap-2">
              <button type="button" data-close-vpr class="ui-btn-secondary">Cancel</button>
              <button type="submit" class="${btn}">Send Reminder</button>
            </div>
          </form>
        </div>`;
        modal.querySelectorAll('[data-close-vpr]').forEach((c) => c.addEventListener('click', () => modal.remove()));
        modal.addEventListener('click', (ev) => { if (ev.target === modal) modal.remove(); });
        modal.querySelector('form')?.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const fd = new FormData(ev.target as HTMLFormElement);
          const customNote = String(fd.get('note') || '').trim();
          if (!customNote) return;
          modal.remove();
          try {
            await send({ action: 'vp-remind', teacherId, preset: 'custom', note: customNote });
            toast(`Reminder sent to ${teacherName}!`);
            await reload();
          } catch (err) {
            toast(String(err));
          }
        });
        document.body.appendChild(modal);
        return;
      }
      b.setAttribute('disabled', 'disabled');
      try {
        await send({ action: 'vp-remind', teacherId, preset, note });
        toast(`Reminder sent to ${teacherName}!`);
        await reload();
      } catch (err) {
        toast(String(err));
      } finally {
        b.removeAttribute('disabled');
      }
    };
  });

  // Finance expense submit & delete + soft-delete activity monitoring buttons
  document.querySelectorAll<HTMLElement>('[data-expense-submit]').forEach((b) => {
    b.onclick = async () => {
      b.setAttribute('disabled', 'disabled');
      try {
        await send({ action: 'expense-submit' });
        await reload();
        toast('Expenses saved & submitted to Principal!');
      } catch (err) {
        toast(err instanceof Error ? err.message : String(err));
      } finally {
        b.removeAttribute('disabled');
      }
    };
  });
  document.querySelectorAll<HTMLElement>('[data-expense-delete]').forEach((b) => {
    b.onclick = async () => {
      try {
        await send({ action: 'expense-delete', expenseId: b.dataset.expenseDelete });
        await reload();
        toast('Expense removed.');
      } catch (err) {
        toast(err instanceof Error ? err.message : String(err));
      }
    };
  });
  document.querySelectorAll<HTMLElement>('[data-audit-delete]').forEach((b) => {
    b.onclick = async () => {
      const scope = b.dataset.auditScope === 'all' ? 'all' : 'self';
      try {
        await send({ action: 'audit-delete', auditId: b.dataset.auditDelete, scope });
        await reload();
        toast(scope === 'all' ? 'Activity deleted permanently.' : 'Activity hidden from your view.');
      } catch (err) {
        toast(err instanceof Error ? err.message : String(err));
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-form-delete]').forEach((b) => {
    b.onclick = async () => {
      if (b.dataset.busy === '1') return;
      b.dataset.busy = '1';
      try {
        if (editingFormFieldId === b.dataset.formDelete) editingFormFieldId = null;
        await send({ action: 'form-delete', fieldId: b.dataset.formDelete });
        await reload();
        toast('Form question removed.');
      } catch (err) {
        b.dataset.busy = '';
        toast(String(err));
      }
    };
  });
  document.querySelectorAll<HTMLElement>('[data-form-toggle-req]').forEach((b) => {
    b.onclick = async () => {
      try {
        await send({ action: 'form-toggle-req', fieldId: b.dataset.formToggleReq });
        await reload();
      } catch (err) {
        toast(String(err));
      }
    };
  });
  document.querySelectorAll<HTMLElement>('[data-form-move]').forEach((b) => {
    b.onclick = async () => {
      try {
        await send({ action: 'form-move', fieldId: b.dataset.formMove, dir: b.dataset.dir });
        await reload();
      } catch (err) {
        toast(String(err));
      }
    };
  });

  // Built-In Form Builder Actions
  document.querySelectorAll<HTMLElement>('[data-builder-role-filter]').forEach((b) => {
    b.onclick = () => {
      const val = b.dataset.builderRoleFilter;
      builderRoleFilter = val === 'teacher' ? 'teacher' : val === 'student' ? 'student' : 'all';
      void reload();
    };
  });
  document.querySelectorAll<HTMLElement>('[data-builtin-edit]').forEach((b) => {
    b.onclick = () => {
      editingBuiltInFieldId = b.dataset.builtinEdit || null;
      void reload();
    };
  });
  document.querySelectorAll<HTMLElement>('[data-builtin-edit-cancel]').forEach((b) => {
    b.onclick = () => {
      editingBuiltInFieldId = null;
      void reload();
    };
  });
  document.querySelectorAll<HTMLElement>('[data-builtin-delete]').forEach((b) => {
    b.onclick = async () => {
      if (b.dataset.busy === '1') return;
      b.dataset.busy = '1';
      try {
        if (editingBuiltInFieldId === b.dataset.builtinDelete) editingBuiltInFieldId = null;
        await send({ action: 'builtin-delete', fieldId: b.dataset.builtinDelete });
        await reload();
        toast('Profile field removed.');
      } catch (err) {
        b.dataset.busy = '';
        toast(err instanceof Error ? err.message : String(err));
      }
    };
  });
  document.querySelectorAll<HTMLElement>('[data-builtin-toggle-req]').forEach((b) => {
    b.onclick = async () => {
      try {
        await send({ action: 'builtin-toggle-req', fieldId: b.dataset.builtinToggleReq });
        await reload();
      } catch (err) {
        toast(err instanceof Error ? err.message : String(err));
      }
    };
  });
  document.querySelectorAll<HTMLElement>('[data-builtin-move]').forEach((b) => {
    b.onclick = async () => {
      try {
        await send({ action: 'builtin-move', fieldId: b.dataset.builtinMove, dir: b.dataset.dir });
        await reload();
      } catch (err) {
        toast(err instanceof Error ? err.message : String(err));
      }
    };
  });
  document.querySelectorAll<HTMLElement>('[data-builtin-restore]').forEach((b) => {
    b.onclick = async () => {
      try {
        await send({ action: 'builtin-restore' });
        await reload();
        toast('Default profile fields restored.');
      } catch (err) {
        toast(err instanceof Error ? err.message : String(err));
      }
    };
  });

  document.querySelectorAll<HTMLElement>('[data-cv]').forEach(
    (b) =>
      (b.onclick = async () => {
        try {
          const { cv } = await send({ action: 'download', id: b.dataset.cv });
          const link = document.createElement('a');
          link.href = 'data:application/octet-stream;base64,' + cv;
          link.download = b.dataset.name || 'CV';
          link.click();
        } catch (err) {
          toast(String(err));
        }
      })
  );

  const paid = document.querySelector<HTMLButtonElement>('[data-pay-list]');
  if (paid)
    paid.onclick = async () => {
      const items = JSON.parse(paid.dataset.payList!);
      if (
        !confirm(
          'Mark all ' +
            items.length +
            ' filtered open challans paid for Rs. ' +
            items.reduce((n: number, c: any) => n + c.netAmount, 0).toLocaleString() +
            '? Includes ' +
            items.filter((c: any) => c.status === 'PendingVerification').length +
            ' unverified proofs.'
        )
      )
        return;
      paid.disabled = true;
      try {
        await send({ action: 'paid', items });
        await reload();
        toast('Challans marked paid');
      } catch (err) {
        toast(String(err));
      } finally {
        paid.disabled = false;
      }
    };

  document.querySelectorAll<HTMLFormElement>('form[data-desk]').forEach((f) => {
    const submit = f.querySelector<HTMLButtonElement>('button:not([type=button])')!;
    const picker = f.querySelector<HTMLInputElement>('input[type=file]');
    if (picker)
      picker.onchange = async () => {
        const file = picker.files?.[0];
        if (!file) return;
        const hint = f.querySelector<HTMLElement>('[data-hint]')!;
        if (file.size > 8388608) {
          picker.value = '';
          hint.textContent = 'Choose a CV up to 8 MB.';
          return;
        }
        submit.disabled = true;
        hint.className = 'text-xs text-[#081A42] dark:text-[#FFBA05] font-semibold';
        hint.textContent = 'Reading CV & auto-filling details…';
        try {
          const values = await (await import('./cv')).readCV(file);
          if (values.emptyText) {
            hint.className = 'text-xs text-amber-700 dark:text-amber-300 font-medium';
            hint.textContent =
              'No selectable text found (this PDF may be a scanned image). Please fill in the fields manually.';
            return;
          }
          const applied: string[] = [];
          const labelMap: Record<string, string> = {
            name: 'Name',
            dob: 'Date of Birth',
            city: 'City',
            address: 'Address',
            qualification: 'Qualifications',
            history: 'Education History',
          };
          let detectedNameToOffer = '';
          for (const key of ['name', 'dob', 'city', 'address', 'qualification', 'history'] as const) {
            const val = values[key];
            if (!val) continue;
            const el = f.elements.namedItem(key);
            if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) continue;
            if (key === 'name') {
              if (!el.value.trim()) {
                el.value = val;
                applied.push(labelMap[key]);
              } else if (el.value.trim().toLowerCase() !== val.trim().toLowerCase()) {
                detectedNameToOffer = val;
              }
            } else {
              el.value = val;
              applied.push(labelMap[key]);
              el.classList.add('ring-2', 'ring-emerald-400/70');
              window.setTimeout(() => el.classList.remove('ring-2', 'ring-emerald-400/70'), 3200);
            }
          }
          hint.innerHTML = '';
          hint.className =
            'text-xs font-medium flex flex-wrap items-center gap-2 ' +
            (applied.length ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300');
          const msg = document.createElement('span');
          msg.textContent = applied.length
            ? `Auto-filled from CV: ${applied.join(', ')}. Please review and save.`
            : 'CV read, but no matching fields were detected. Complete the details below.';
          hint.appendChild(msg);
          if (detectedNameToOffer) {
            const nameBtn = document.createElement('button');
            nameBtn.type = 'button';
            nameBtn.className = 'rounded-lg px-2.5 py-1 bg-[#FFBA05] text-[#081A42] font-bold text-[11px] cursor-pointer';
            nameBtn.textContent = `Use CV Name: ${detectedNameToOffer}`;
            nameBtn.onclick = () => {
              const nameEl = f.elements.namedItem('name');
              if (nameEl instanceof HTMLInputElement) {
                nameEl.value = detectedNameToOffer;
                nameEl.classList.add('ring-2', 'ring-emerald-400/70');
                window.setTimeout(() => nameEl.classList.remove('ring-2', 'ring-emerald-400/70'), 3200);
              }
              nameBtn.remove();
            };
            hint.appendChild(nameBtn);
          }
        } catch (err) {
          hint.className = 'text-xs text-red-600 dark:text-red-400 font-medium';
          hint.textContent =
            err instanceof Error && err.message
              ? err.message
              : 'Could not extract text from this CV. Fill in details manually.';
        } finally {
          submit.disabled = false;
        }
      };

    f.onsubmit = async (ev) => {
      ev.preventDefault();
      if (submit.disabled) return;
      const data = new FormData(f),
        file = picker?.files?.[0];
      data.delete('file');
      submit.disabled = true;
      try {
        let cv = '';
        let packed = false;
        if (file) {
          const blob = await pack(file);
          if (blob.size > 2097152) throw Error('CV exceeds 2 MB after compression. Choose a smaller document.');
          packed = blob.type === 'application/gzip';
          cv = await new Promise<string>((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(String(r.result).split(',')[1]);
            r.onerror = reject;
            r.readAsDataURL(blob);
          });
        }
        const custom: Record<string, string | boolean> = {};
        f.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('[data-custom-field]').forEach(
          (el) => {
            const fid = el.dataset.customField!;
            if (el instanceof HTMLInputElement && el.type === 'checkbox') {
              custom[fid] = el.checked;
            } else {
              custom[fid] = el.value.trim();
            }
          }
        );
        const deskAction = f.dataset.desk;
        await send({
          ...Object.fromEntries(data),
          action: deskAction,
          active: data.has('active'),
          isRequired: data.has('isRequired'),
          grants: data.getAll('grants'),
          edit: !!f.dataset.edit,
          cv,
          packed,
          filename: file?.name,
          custom,
        });
        if (deskAction === 'form-edit') editingFormFieldId = null;
        if (deskAction === 'builtin-edit') editingBuiltInFieldId = null;
        await reload();
        toast(
          deskAction === 'form-add'
            ? 'Custom form question added!'
            : deskAction === 'form-edit' || deskAction === 'builtin-edit'
            ? 'Form field updated!'
            : 'Saved successfully'
        );
      } catch (err) {
        toast(err instanceof Error ? err.message : String(err));
      } finally {
        submit.disabled = false;
      }
    };

    // Real-time focus-safe auto-save on Academic Record forms (no full DOM re-render while typing)
    if (f.dataset.desk === 'record') {
      let timer: number | null = null;
      const statusEl = f.querySelector<HTMLElement>('[data-record-autosave-status]');
      const runAutoSave = async () => {
        if (timer) {
          window.clearTimeout(timer);
          timer = null;
        }
        const data = new FormData(f);
        data.delete('file');
        const custom: Record<string, string | boolean> = {};
        f.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('[data-custom-field]').forEach(
          (el) => {
            const fid = el.dataset.customField!;
            custom[fid] = el instanceof HTMLInputElement && el.type === 'checkbox' ? el.checked : el.value.trim();
          }
        );
        if (statusEl) statusEl.textContent = 'Saving…';
        try {
          await send({
            ...Object.fromEntries(data),
            action: 'record',
            autosave: true,
            custom,
          });
          if (statusEl) {
            statusEl.textContent = 'Saved automatically ✓';
            statusEl.className = 'text-[11px] font-bold text-emerald-600 dark:text-emerald-400';
          }
          // Update profile card display name immediately if on My Profile
          const newName = String(data.get('name') || '').trim();
          if (newName.length >= 2) {
            document.querySelectorAll<HTMLElement>('[data-live-profile-name]').forEach((h) => {
              if (!f.dataset.recordUser || h.dataset.liveProfileUser === f.dataset.recordUser) {
                h.textContent = newName;
              }
            });
          }
        } catch (err) {
          if (statusEl) {
            statusEl.textContent = err instanceof Error ? err.message : 'Check required fields';
            statusEl.className = 'text-[11px] font-bold text-rose-600 dark:text-rose-400';
          }
        }
      };

      const scheduleAutoSave = () => {
        if (statusEl) {
          statusEl.textContent = 'Unsaved edits · saving…';
          statusEl.className = 'text-[11px] font-semibold text-amber-600 dark:text-amber-400';
        }
        if (timer) window.clearTimeout(timer);
        timer = window.setTimeout(() => void runAutoSave(), 550);
      };

      f.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input:not([type="file"]), textarea, select').forEach(
        (el) => {
          el.addEventListener('input', () => {
            if (el.hasAttribute('required')) {
              const empty = !String((el as HTMLInputElement).value || '').trim();
              el.classList.toggle('border-rose-500', empty);
              el.classList.toggle('ring-1', empty);
              el.classList.toggle('ring-rose-400/50', empty);
            }
            scheduleAutoSave();
          });
          el.addEventListener('change', () => {
            void runAutoSave();
          });
        }
      );
    }
  });
}

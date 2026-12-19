import type {
  AssignmentSubmission,
  CheckingAnnotation,
  CourseMaterial,
  ProvisionedUser,
  QuestionMarkItem,
} from '../types/markit';
import { esc } from './renderViews';
import { formatFileSize } from './uploads';

export interface PaperCheckerState {
  title: string;
  className: string;
  subjectName: string;
  maxMarks: number;
  questionPrompt: string;
  requirements: string;
  questionImageDataUrl: string;
  questionImageName: string;
  studentText: string;
  studentImageDataUrl: string;
  studentImageName: string;
  studentId: string;
  busy: boolean;
  error: string;
  result: any | null;
  publishedMsg: string;
}

export const paperCheckerState: PaperCheckerState = {
  title: '',
  className: '',
  subjectName: '',
  maxMarks: 20,
  questionPrompt: '',
  requirements: '',
  questionImageDataUrl: '',
  questionImageName: '',
  studentText: '',
  studentImageDataUrl: '',
  studentImageName: '',
  studentId: '',
  busy: false,
  error: '',
  result: null,
  publishedMsg: '',
};

export interface CheckingWorkspaceState {
  filter: 'all' | 'pending' | 'draft' | 'completed';
  activeSubId: string;
  zoom: number;
  rotation: number;
  page: number;
  totalPages: number;
  searchQuery: string;
  tool: CheckingAnnotation['tool'];
  pdfDoc: any | null;
  pdfSubId: string;
  docxText: string;
  docxSubId: string;
  annotationsBySub: Map<string, CheckingAnnotation[]>;
  questionsBySub: Map<string, QuestionMarkItem[]>;
  activeQIdx: number;
  aiReportBySub: Map<string, any>;
  aiBusySubId: string;
  aiError: string;
  draftBusySubId: string;
}

export const checkingState: CheckingWorkspaceState = {
  filter: 'all',
  activeSubId: '',
  zoom: 1,
  rotation: 0,
  page: 1,
  totalPages: 1,
  searchQuery: '',
  tool: 'red-pen',
  pdfDoc: null,
  pdfSubId: '',
  docxText: '',
  docxSubId: '',
  annotationsBySub: new Map(),
  questionsBySub: new Map(),
  activeQIdx: 0,
  aiReportBySub: new Map(),
  aiBusySubId: '',
  aiError: '',
  draftBusySubId: '',
};

export async function generateResultReportPdf(params: {
  schoolName: string;
  assignmentTitle: string;
  subjectName: string;
  className: string;
  studentName: string;
  studentId: string;
  marksObtained: number;
  maxMarks: number;
  feedback?: string;
  improvementSuggestions?: string;
  questionMarks?: QuestionMarkItem[];
  history?: Array<{ at: string; actor: string; summary: string }>;
}): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(8 / 255, 26 / 255, 66 / 255);
  const gold = rgb(255 / 255, 186 / 255, 5 / 255);
  const slate = rgb(100 / 255, 116 / 255, 139 / 255);

  const safe = (t: string) => t.replace(/[^\x20-\x7E]/g, ' ').trim();

  // Header band
  page.drawRectangle({ x: 0, y: 748, width: 595, height: 94, color: navy });
  page.drawRectangle({ x: 0, y: 742, width: 595, height: 6, color: gold });
  page.drawText(safe(params.schoolName || 'MarkIt Campus'), { x: 40, y: 800, size: 18, font: bold, color: rgb(1, 1, 1) });
  page.drawText('Checked Assignment / Paper Result Report', { x: 40, y: 775, size: 12, font, color: gold });
  page.drawText(`Generated: ${new Date().toLocaleDateString()}`, { x: 420, y: 775, size: 10, font, color: rgb(0.9, 0.92, 0.96) });

  let y = 710;
  page.drawText(safe(params.assignmentTitle), { x: 40, y, size: 15, font: bold, color: navy });
  y -= 22;
  page.drawText(safe(`Class: ${params.className}   |   Subject: ${params.subjectName}`), { x: 40, y, size: 11, font, color: slate });
  y -= 18;
  page.drawText(safe(`Student: ${params.studentName} (${params.studentId})`), { x: 40, y, size: 11, font: bold, color: rgb(0.1, 0.1, 0.15) });
  y -= 28;

  const pct = params.maxMarks > 0 ? Math.round((params.marksObtained / params.maxMarks) * 100) : 0;
  page.drawRectangle({ x: 40, y: y - 16, width: 515, height: 42, color: rgb(0.95, 0.96, 0.98) });
  page.drawText(`Final Score: ${params.marksObtained} / ${params.maxMarks}  (${pct}%)`, { x: 56, y, size: 14, font: bold, color: navy });
  y -= 44;

  if (params.questionMarks && params.questionMarks.length > 0) {
    page.drawText('Question-wise Marking Breakdown', { x: 40, y, size: 12, font: bold, color: navy });
    y -= 18;
    for (const q of params.questionMarks.slice(0, 18)) {
      if (y < 140) break;
      const line = safe(`${q.label}: ${q.obtainedMarks}/${q.maxMarks} [${q.status.toUpperCase()}]${q.feedback ? ' - ' + q.feedback.slice(0, 75) : ''}`);
      page.drawText(line, { x: 48, y, size: 9.5, font, color: rgb(0.15, 0.18, 0.24) });
      y -= 15;
    }
    y -= 12;
  }

  if (params.feedback) {
    page.drawText('Teacher Feedback', { x: 40, y, size: 11.5, font: bold, color: navy });
    y -= 16;
    const words = safe(params.feedback).split(/\s+/);
    let line = '';
    for (const w of words) {
      if ((line + ' ' + w).length > 86) {
        page.drawText(line.trim(), { x: 48, y, size: 10, font, color: rgb(0.15, 0.18, 0.24) });
        y -= 14;
        line = w;
      } else line += ' ' + w;
    }
    if (line.trim()) {
      page.drawText(line.trim(), { x: 48, y, size: 10, font, color: rgb(0.15, 0.18, 0.24) });
      y -= 20;
    }
  }

  if (params.improvementSuggestions && y > 110) {
    page.drawText('Improvement Suggestions', { x: 40, y, size: 11.5, font: bold, color: navy });
    y -= 16;
    const txt = safe(params.improvementSuggestions).slice(0, 320);
    page.drawText(txt.slice(0, 90), { x: 48, y, size: 9.5, font, color: slate });
    y -= 14;
    if (txt.length > 90) {
      page.drawText(txt.slice(90, 180), { x: 48, y, size: 9.5, font, color: slate });
      y -= 18;
    }
  }

  if (params.history && params.history.length > 0 && y > 90) {
    page.drawText('Checking History', { x: 40, y, size: 11, font: bold, color: navy });
    y -= 14;
    for (const h of params.history.slice(0, 5)) {
      if (y < 45) break;
      page.drawText(safe(`${h.at.slice(0, 10)} · ${h.actor}: ${h.summary}`), { x: 48, y, size: 8.5, font, color: slate });
      y -= 12;
    }
  }

  return pdf.save();
}

export function renderSubmissionFileMetaBadge(sub: AssignmentSubmission, materialId: string): string {
  const fm = sub.fileMeta;
  if (!fm) {
    return sub.fileUrl && sub.fileUrl.startsWith('data:')
      ? `<button type="button" data-download-submission-photo="${esc(materialId)}|${esc(sub.id)}" class="h-8 px-3 rounded-lg bg-[#081A42] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">Download (${esc(sub.fileName || 'file')})</button>`
      : '';
  }
  const savedPct = Math.max(0, Math.round((1 - (fm.compressionRatio || 1)) * 100));
  return `
    <div class="flex flex-wrap items-center gap-2 text-[10px]">
      <span class="px-2 py-0.5 rounded bg-[#F1F5F9] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 font-mono text-[#081A42] dark:text-slate-200">
        Orig: ${formatFileSize(fm.originalSizeBytes)} → Stored: ${formatFileSize(fm.compressedSizeBytes)}${savedPct > 0 ? ` (${savedPct}% saved)` : ''}
      </span>
      <span class="px-2 py-0.5 rounded ${fm.isLosslessCompressed ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-amber-100 text-amber-800'} font-bold">
        ${fm.isLosslessCompressed ? 'Lossless Exact Original' : 'Optimized Copy'}
      </span>
      <span class="font-mono text-[#64748B]" title="SHA-256: ${esc(fm.sha256)}">SHA-256: ${esc((fm.sha256 || '').slice(0, 10))}…</span>
      <span class="text-[#64748B]">Downloads: ${fm.downloadCount || 0}</span>
      <button type="button" data-download-verified-sub="${esc(materialId)}|${esc(sub.id)}" data-filename="${esc(fm.originalName)}" data-sha="${esc(fm.sha256)}" class="h-7 px-2.5 rounded-lg bg-[#081A42] hover:bg-[#0B1F4B] text-white text-[10px] font-bold cursor-pointer">
        Download Original
      </button>
    </div>
  `;
}

export function renderCheckingFilterBar(material: CourseMaterial): string {
  const subs = material.submissions || [];
  const counts = {
    all: subs.length,
    pending: subs.filter((s) => s.status !== 'Graded' && s.checkingStatus !== 'draft').length,
    draft: subs.filter((s) => s.status !== 'Graded' && s.checkingStatus === 'draft').length,
    completed: subs.filter((s) => s.status === 'Graded' || s.checkingStatus === 'completed').length,
  };
  return `
    <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-slate-800">
      <div class="flex flex-wrap items-center gap-1.5">
        ${(
          [
            ['all', `All (${counts.all})`],
            ['pending', `Pending (${counts.pending})`],
            ['draft', `Saved Drafts (${counts.draft})`],
            ['completed', `Completed (${counts.completed})`],
          ] as const
        )
          .map(
            ([id, label]) => `
          <button type="button" data-check-filter="${id}" class="h-8 px-3 rounded-lg text-xs font-bold cursor-pointer ${
            checkingState.filter === id
              ? 'bg-[#081A42] text-white'
              : 'bg-[#F1F5F9] dark:bg-slate-800 text-[#64748B] dark:text-slate-300 hover:bg-slate-200'
          }">${label}</button>`,
          )
          .join('')}
      </div>
      <span class="text-[11px] text-[#64748B]">Checked grades publish directly to Students (no Admin wait).</span>
    </div>
  `;
}

export function filterSubmissions(subs: AssignmentSubmission[]): AssignmentSubmission[] {
  if (checkingState.filter === 'pending') {
    return subs.filter((s) => s.status !== 'Graded' && s.checkingStatus !== 'draft');
  }
  if (checkingState.filter === 'draft') {
    return subs.filter((s) => s.status !== 'Graded' && s.checkingStatus === 'draft');
  }
  if (checkingState.filter === 'completed') {
    return subs.filter((s) => s.status === 'Graded' || s.checkingStatus === 'completed');
  }
  return subs;
}

export function renderToolkitPanel(sub: AssignmentSubmission, maxMarks: number): string {
  const qs = checkingState.questionsBySub.get(sub.id) || sub.questionMarks || [];
  const aiReport = checkingState.aiReportBySub.get(sub.id);
  const totalQMarks = qs.reduce((s, q) => s + (Number(q.obtainedMarks) || 0), 0);
  const totalQMax = qs.reduce((s, q) => s + (Number(q.maxMarks) || 0), 0);
  const isPdf = /\.pdf$/i.test(sub.fileName || '') || sub.fileMeta?.mimeType === 'application/pdf';
  const isDocx = /\.docx$/i.test(sub.fileName || '') || /wordprocessingml/i.test(sub.fileMeta?.mimeType || '');
  const isDocLegacy = /\.doc$/i.test(sub.fileName || '');

  return `
    <div class="space-y-3 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
      <div class="flex flex-wrap items-center gap-1.5">
        <button type="button" data-tk-ai-check="${esc(sub.id)}" ${checkingState.aiBusySubId === sub.id ? 'disabled' : ''} class="h-8 px-3 rounded-lg bg-[#081A42] hover:bg-[#0B1F4B] disabled:opacity-60 text-[#FFBA05] text-xs font-bold cursor-pointer">
          ${checkingState.aiBusySubId === sub.id ? 'Checking Question & Answer…' : 'AI Question-First Assistant'}
        </button>
        <button type="button" data-tk-add-q="${esc(sub.id)}" class="h-8 px-3 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer">+ Add Question Mark</button>
        <button type="button" data-tk-save-draft="${esc(sub.id)}" ${checkingState.draftBusySubId === sub.id ? 'disabled' : ''} class="h-8 px-3 rounded-lg bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 text-xs font-bold cursor-pointer">
          ${checkingState.draftBusySubId === sub.id ? 'Saving…' : 'Save Draft'}
        </button>
        <button type="button" data-tk-pdf-report="${esc(sub.id)}" class="h-8 px-3 rounded-lg border border-[#081A42]/30 dark:border-[#D4BA6C]/40 text-[#081A42] dark:text-[#FFBA05] text-xs font-bold cursor-pointer">Download Result PDF</button>
        ${
          isPdf
            ? `<button type="button" data-tk-open-pdf="${esc(sub.id)}" class="h-8 px-3 rounded-lg bg-sky-600 text-white text-xs font-bold cursor-pointer">Open PDF Viewer</button>`
            : isDocx
              ? `<button type="button" data-tk-open-docx="${esc(sub.id)}" class="h-8 px-3 rounded-lg bg-sky-600 text-white text-xs font-bold cursor-pointer">Preview DOCX</button>`
              : isDocLegacy
                ? `<span class="text-[11px] text-amber-700">Legacy .doc — download original to view in Word</span>`
                : ''
        }
      </div>

      ${
        checkingState.pdfSubId === sub.id && checkingState.pdfDoc
          ? `<div class="p-3 rounded-xl bg-slate-900 text-white space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div class="flex items-center gap-1.5">
                  <button type="button" data-pdf-nav="prev" class="px-2 py-1 rounded bg-white/15 cursor-pointer">Prev</button>
                  <span>Page ${checkingState.page} / ${checkingState.totalPages}</span>
                  <button type="button" data-pdf-nav="next" class="px-2 py-1 rounded bg-white/15 cursor-pointer">Next</button>
                </div>
                <div class="flex items-center gap-1.5">
                  <button type="button" data-pdf-zoom="-0.2" class="px-2 py-1 rounded bg-white/15 cursor-pointer">-</button>
                  <span>${Math.round(checkingState.zoom * 100)}%</span>
                  <button type="button" data-pdf-zoom="0.2" class="px-2 py-1 rounded bg-white/15 cursor-pointer">+</button>
                  <button type="button" data-pdf-rotate class="px-2 py-1 rounded bg-white/15 cursor-pointer">Rotate</button>
                  <button type="button" data-pdf-close class="px-2 py-1 rounded bg-red-600 cursor-pointer">Close</button>
                </div>
              </div>
              <div class="overflow-auto max-h-96 bg-slate-950 rounded-lg p-2 flex justify-center">
                <canvas id="tk-pdf-canvas-${esc(sub.id)}" class="max-w-full bg-white rounded"></canvas>
              </div>
            </div>`
          : ''
      }

      ${
        checkingState.docxSubId === sub.id && checkingState.docxText
          ? `<div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 max-h-64 overflow-y-auto text-xs whitespace-pre-wrap leading-relaxed">${esc(checkingState.docxText)}</div>`
          : ''
      }

      ${
        qs.length > 0
          ? `<div class="rounded-xl bg-[#F1F5F9] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 p-3 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <strong class="text-[#081A42] dark:text-[#FFBA05]">Question-wise Marking (${qs.length})</strong>
                <span class="font-mono font-bold text-[#081A42] dark:text-white">Sum: ${totalQMarks} / ${totalQMax || maxMarks}</span>
              </div>
              <div class="space-y-1.5">
                ${qs
                  .map(
                    (q, idx) => `
                  <div class="p-2 rounded-lg bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs">
                    <input data-q-field="label" data-q-sub="${esc(sub.id)}" data-q-idx="${idx}" value="${esc(q.label)}" class="sm:col-span-3 h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-xs font-semibold" />
                    <div class="sm:col-span-3 flex items-center gap-1">
                      <button type="button" data-q-status="correct" data-q-sub="${esc(sub.id)}" data-q-idx="${idx}" class="px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${q.status === 'correct' ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'}">Correct</button>
                      <button type="button" data-q-status="partial" data-q-sub="${esc(sub.id)}" data-q-idx="${idx}" class="px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${q.status === 'partial' ? 'bg-amber-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'}">Partial</button>
                      <button type="button" data-q-status="incorrect" data-q-sub="${esc(sub.id)}" data-q-idx="${idx}" class="px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${q.status === 'incorrect' ? 'bg-red-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'}">Wrong</button>
                    </div>
                    <div class="sm:col-span-2 flex items-center gap-1">
                      <input type="number" step="0.5" min="0" data-q-field="obtainedMarks" data-q-sub="${esc(sub.id)}" data-q-idx="${idx}" value="${q.obtainedMarks}" class="w-12 h-7 px-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-xs font-mono text-center" />
                      <span>/</span>
                      <input type="number" step="0.5" min="0.5" data-q-field="maxMarks" data-q-sub="${esc(sub.id)}" data-q-idx="${idx}" value="${q.maxMarks}" class="w-12 h-7 px-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-xs font-mono text-center" />
                    </div>
                    <input data-q-field="feedback" data-q-sub="${esc(sub.id)}" data-q-idx="${idx}" value="${esc(q.feedback || '')}" placeholder="Feedback…" class="sm:col-span-3 h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-xs" />
                    <button type="button" data-q-del="${esc(sub.id)}|${idx}" class="sm:col-span-1 text-red-600 text-xs font-bold cursor-pointer">&times;</button>
                  </div>`,
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }

      ${
        aiReport
          ? `<div class="rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 p-3 space-y-2 text-xs">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <strong class="text-[#081A42] dark:text-[#FFBA05]">AI Assistant Suggestion (Teacher controls final mark)</strong>
                <span class="px-2 py-0.5 rounded bg-[#081A42] text-white font-bold">Suggested: ${aiReport.suggestedMarks}/${aiReport.maxMarks}</span>
              </div>
              <p class="text-slate-700 dark:text-slate-200">${esc(aiReport.summary)}</p>
              <p class="text-[11px] font-semibold ${aiReport.requirementsSatisfied ? 'text-emerald-700' : 'text-amber-700'}">
                Requirements: ${aiReport.requirementsSatisfied === null ? 'Not verified' : aiReport.requirementsSatisfied ? 'Satisfied ✓' : 'Partially/Not satisfied'} — ${esc(aiReport.requirementsNote || '')}
              </p>
              ${
                aiReport.plagiarismRisk
                  ? `<p class="text-[11px] text-[#64748B]">Peer-overlap heuristic: <strong>${aiReport.plagiarismRisk.peerOverlapPercent === null ? 'N/A' : aiReport.plagiarismRisk.peerOverlapPercent + '%'}</strong> (${esc(aiReport.plagiarismRisk.note)})</p>`
                  : ''
              }
              <button type="button" data-tk-apply-ai="${esc(sub.id)}" class="h-7 px-3 rounded-lg bg-[#FFBA05] text-[#081A42] text-[11px] font-extrabold cursor-pointer">Apply Suggested Marks &amp; Feedback</button>
            </div>`
          : ''
      }

      ${
        sub.checkingHistory && sub.checkingHistory.length > 0
          ? `<details class="text-[11px] text-[#64748B]">
              <summary class="cursor-pointer font-semibold">Checking History (${sub.checkingHistory.length})</summary>
              <ul class="mt-1 space-y-0.5 pl-4 list-disc">
                ${sub.checkingHistory.slice(0, 6).map((h) => `<li>${esc(h.at.slice(0, 16).replace('T', ' '))} · ${esc(h.actor)} — ${esc(h.summary)}</li>`).join('')}
              </ul>
            </details>`
          : ''
      }
    </div>
  `;
}

export function renderPaperCheckerWorkspace(opts: {
  classes: string[];
  subjects: string[];
  students: ProvisionedUser[];
}): string {
  const s = paperCheckerState;
  const cls = s.className || opts.classes[0] || 'Class 1';
  const subj = s.subjectName || opts.subjects[0] || 'General';
  const classStudents = opts.students.filter(
    (u) => u.role === 'student' && (!cls || (u.className || '').toLowerCase() === cls.toLowerCase()),
  );
  const res = s.result;

  return `
    <div id="hx-paper-checker" class="space-y-4">
      <div class="p-4 rounded-2xl bg-gradient-to-r from-[#081A42] to-[#0B1F4B] text-white space-y-1">
        <div class="flex flex-wrap items-center gap-2">
          <h3 class="font-display text-base font-bold">Question-First Paper, Quiz &amp; Assignment Checking System</h3>
          <span class="px-2 py-0.5 rounded bg-[#FFBA05] text-[#081A42] text-[10px] font-extrabold">PHOTO &amp; TEXT</span>
        </div>
        <p class="text-xs text-slate-200">Step 1: Upload the Question Paper/Requirements. Step 2: Upload the Student Paper Photo or Answer Text. AI verifies requirements, checks whether the question is written right, checks the answer, and lets you publish straight to the Student.</p>
      </div>

      <form id="hx-paper-check-form" class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200 sm:col-span-2">Paper / Quiz / Assignment Title *
            <input name="title" value="${esc(s.title)}" required placeholder="e.g. Chapter 4 Algebra Quiz" class="w-full h-10 px-3 mt-1 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          </label>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">Class *
            <input name="className" value="${esc(cls)}" required list="pc-class-list" class="w-full h-10 px-3 mt-1 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            <datalist id="pc-class-list">${opts.classes.map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist>
          </label>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">Max Marks *
            <input name="maxMarks" type="number" min="1" value="${s.maxMarks}" required class="w-full h-10 px-3 mt-1 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono" />
          </label>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">Subject *
            <input name="subjectName" value="${esc(subj)}" required list="pc-subj-list" class="w-full h-10 px-3 mt-1 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            <datalist id="pc-subj-list">${opts.subjects.map((sub) => `<option value="${esc(sub)}"></option>`).join('')}</datalist>
          </label>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">Send Result Directly To Student (Optional)
            <select name="studentId" class="w-full h-10 px-3 mt-1 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
              <option value="">— Preview first (select student after check) —</option>
              ${(classStudents.length ? classStudents : opts.students.filter((u) => u.role === 'student')).map((st) => `<option value="${esc(st.id)}" ${s.studentId === st.id ? 'selected' : ''}>${esc(st.name)} (${esc(st.id)}) · ${esc(st.className)}</option>`).join('')}
            </select>
          </label>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F1F5F9]/60 dark:bg-slate-800/50 p-4 space-y-2.5">
            <span class="text-xs font-extrabold uppercase text-[#081A42] dark:text-[#FFBA05]">1. Teacher Question / Requirement</span>
            <input type="file" id="pc-q-photo" accept="image/*" class="block w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#081A42] file:text-white file:text-xs file:font-bold cursor-pointer" />
            ${s.questionImageName ? `<p class="text-[11px] text-emerald-700 font-semibold">Attached: ${esc(s.questionImageName)}</p>` : ''}
            <textarea name="questionPrompt" rows="4" placeholder="Paste the question paper / quiz questions here (or attach a photo above)…" class="w-full p-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">${esc(s.questionPrompt)}</textarea>
            <input name="requirements" value="${esc(s.requirements)}" placeholder="Requirements / rubric (optional, e.g. Show all steps, minimum 2 examples)" class="w-full h-9 px-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          </div>

          <div class="rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F1F5F9]/60 dark:bg-slate-800/50 p-4 space-y-2.5">
            <span class="text-xs font-extrabold uppercase text-[#081A42] dark:text-[#FFBA05]">2. Student Answer Sheet / Photo</span>
            <input type="file" id="pc-s-photo" accept="image/*" class="block w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#FFBA05] file:text-[#081A42] file:text-xs file:font-bold cursor-pointer" />
            ${s.studentImageName ? `<p class="text-[11px] text-emerald-700 font-semibold">Attached: ${esc(s.studentImageName)}</p>` : ''}
            <textarea name="studentText" rows="5" placeholder="Paste student answer text here (or upload handwritten paper photo above)…" class="w-full p-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">${esc(s.studentText)}</textarea>
          </div>
        </div>

        ${s.error ? `<div role="alert" class="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 font-medium">${esc(s.error)}</div>` : ''}
        ${s.publishedMsg ? `<div class="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 font-semibold">${esc(s.publishedMsg)}</div>` : ''}

        <div class="flex flex-wrap items-center gap-2">
          <button type="submit" ${s.busy ? 'disabled' : ''} class="h-10 px-5 rounded-xl bg-[#081A42] hover:bg-[#0B1F4B] disabled:opacity-60 text-white text-xs font-bold cursor-pointer">
            ${s.busy ? 'Analyzing Question & Student Answer…' : 'Check Paper with AI'}
          </button>
          <button type="button" id="pc-clear-btn" class="h-10 px-4 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold cursor-pointer">Clear</button>
        </div>
      </form>

      ${
        res
          ? `<div class="rounded-2xl border-2 border-[#FFBA05] bg-white dark:bg-slate-900 p-5 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0] dark:border-slate-800">
                <div>
                  <h4 class="font-display text-base font-bold text-[#081A42] dark:text-white">Question-First Checking Result</h4>
                  <p class="text-xs text-[#64748B]">${esc(res.disclaimer || '')}</p>
                </div>
                <span class="px-4 py-1.5 rounded-xl bg-[#081A42] text-[#FFBA05] font-display text-lg font-extrabold">${res.suggestedMarks} / ${res.maxMarks}</span>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div class="p-3 rounded-xl bg-[#F1F5F9] dark:bg-slate-800">
                  <strong class="block text-[#081A42] dark:text-[#FFBA05]">Requirement Check</strong>
                  <p class="mt-1">${res.requirementsSatisfied ? '✓ Satisfied' : '⚠ Incomplete / Needs Review'} — ${esc(res.requirementsNote || '')}</p>
                </div>
                <div class="p-3 rounded-xl bg-[#F1F5F9] dark:bg-slate-800">
                  <strong class="block text-[#081A42] dark:text-[#FFBA05]">Question &amp; Answer Check</strong>
                  <p class="mt-1">${esc(res.questionCheckSummary || res.summary || '')}</p>
                </div>
              </div>
              ${
                Array.isArray(res.questionBreakdown) && res.questionBreakdown.length > 0
                  ? `<div class="space-y-2">
                      <strong class="text-xs text-[#081A42] dark:text-white">Question-by-Question Breakdown:</strong>
                      ${res.questionBreakdown
                        .map(
                          (q: any) => `
                        <div class="p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700 flex flex-wrap items-start justify-between gap-2 text-xs">
                          <div class="space-y-0.5 max-w-xl">
                            <div class="flex items-center gap-2 flex-wrap">
                              <strong class="text-[#081A42] dark:text-white">${esc(q.label)}</strong>
                              <span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${q.questionWrittenCorrectly === false ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}">
                                ${q.questionWrittenCorrectly === false ? 'Question Incorrect/Off-topic' : 'Question OK'}
                              </span>
                              <span class="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${q.answerCorrect === 'correct' ? 'bg-emerald-600 text-white' : q.answerCorrect === 'partial' ? 'bg-amber-500 text-white' : 'bg-red-600 text-white'}">${esc(q.answerCorrect)}</span>
                            </div>
                            <p class="text-slate-600 dark:text-slate-300">${esc(q.feedback)}</p>
                          </div>
                          <span class="font-mono font-bold text-[#081A42] dark:text-[#FFBA05]">${q.obtainedMarks} / ${q.maxMarks}</span>
                        </div>`,
                        )
                        .join('')}
                    </div>`
                  : ''
              }
              <div class="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 text-xs">
                <strong class="block text-emerald-800 dark:text-emerald-300">Suggested Feedback:</strong>
                <p class="mt-1">${esc(res.suggestedFeedback || '')}</p>
              </div>
              <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
                <button type="button" id="pc-publish-btn" class="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">Send Result Directly to Student</button>
                <span class="text-[11px] text-[#64748B]">Also automatically visible in Admin's Student Performance tab.</span>
              </div>
            </div>`
          : ''
      }
    </div>
  `;
}

export function bindPaperChecker(opts: {
  api: (url: string, init?: RequestInit) => Promise<{ ok: boolean; data?: any }>;
  rerender: () => void;
  toast: (msg: string) => void;
  compressPhoto: (file: File, max: number, target: number) => Promise<{ dataUrl: string }>;
  reload: () => Promise<void>;
}): void {
  const form = document.getElementById('hx-paper-check-form') as HTMLFormElement | null;
  if (!form) return;

  const qPhoto = document.getElementById('pc-q-photo') as HTMLInputElement | null;
  const sPhoto = document.getElementById('pc-s-photo') as HTMLInputElement | null;
  if (qPhoto) {
    qPhoto.onchange = async () => {
      const f = qPhoto.files?.[0];
      if (!f) return;
      try {
        const res = await opts.compressPhoto(f, 50 * 1024 * 1024, 900000);
        paperCheckerState.questionImageDataUrl = res.dataUrl;
        paperCheckerState.questionImageName = f.name;
        opts.rerender();
      } catch {
        opts.toast('Could not load question photo.');
      }
    };
  }
  if (sPhoto) {
    sPhoto.onchange = async () => {
      const f = sPhoto.files?.[0];
      if (!f) return;
      try {
        const res = await opts.compressPhoto(f, 50 * 1024 * 1024, 900000);
        paperCheckerState.studentImageDataUrl = res.dataUrl;
        paperCheckerState.studentImageName = f.name;
        opts.rerender();
      } catch {
        opts.toast('Could not load student paper photo.');
      }
    };
  }

  document.getElementById('pc-clear-btn')?.addEventListener('click', () => {
    Object.assign(paperCheckerState, {
      questionPrompt: '',
      requirements: '',
      questionImageDataUrl: '',
      questionImageName: '',
      studentText: '',
      studentImageDataUrl: '',
      studentImageName: '',
      error: '',
      result: null,
      publishedMsg: '',
    });
    opts.rerender();
  });

  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData(form);
    paperCheckerState.title = String(fd.get('title') || '').trim();
    paperCheckerState.className = String(fd.get('className') || '').trim();
    paperCheckerState.subjectName = String(fd.get('subjectName') || '').trim();
    paperCheckerState.maxMarks = Math.max(1, Number(fd.get('maxMarks') || 20));
    paperCheckerState.questionPrompt = String(fd.get('questionPrompt') || '').trim();
    paperCheckerState.requirements = String(fd.get('requirements') || '').trim();
    paperCheckerState.studentText = String(fd.get('studentText') || '').trim();
    paperCheckerState.studentId = String(fd.get('studentId') || '').trim();
    paperCheckerState.busy = true;
    paperCheckerState.error = '';
    paperCheckerState.publishedMsg = '';
    opts.rerender();

    const res = await opts.api('/api/hxai/paper-check', {
      method: 'POST',
      body: JSON.stringify({
        title: paperCheckerState.title,
        className: paperCheckerState.className,
        subjectName: paperCheckerState.subjectName,
        maxMarks: paperCheckerState.maxMarks,
        questionPrompt: paperCheckerState.questionPrompt,
        requirements: paperCheckerState.requirements,
        questionImageDataUrl: paperCheckerState.questionImageDataUrl || undefined,
        studentText: paperCheckerState.studentText,
        studentImageDataUrl: paperCheckerState.studentImageDataUrl || undefined,
      }),
    });
    paperCheckerState.busy = false;
    if (res.ok && res.data?.ok) {
      paperCheckerState.result = res.data;
    } else {
      paperCheckerState.error = res.data?.error || 'Paper check could not run. Please verify inputs and retry.';
    }
    opts.rerender();
  };

  document.getElementById('pc-publish-btn')?.addEventListener('click', async () => {
    if (!paperCheckerState.result) return;
    if (!paperCheckerState.studentId) {
      opts.toast('Select a student from the dropdown above first.');
      return;
    }
    const res = await opts.api('/api/exams/results/submit', {
      method: 'POST',
      body: JSON.stringify({
        examId: `CHECK-${Date.now().toString(36).toUpperCase()}`,
        examTitle: paperCheckerState.title || 'Checked Paper',
        className: paperCheckerState.className,
        subjectName: paperCheckerState.subjectName,
        maxMarks: paperCheckerState.maxMarks,
        rows: [
          {
            studentId: paperCheckerState.studentId,
            studentName: paperCheckerState.studentId,
            className: paperCheckerState.className,
            obtainedMarks: paperCheckerState.result.suggestedMarks,
            maxMarks: paperCheckerState.maxMarks,
            grade:
              paperCheckerState.result.suggestedMarks / paperCheckerState.maxMarks >= 0.8
                ? 'A+'
                : paperCheckerState.result.suggestedMarks / paperCheckerState.maxMarks >= 0.6
                  ? 'B'
                  : 'C',
          },
        ],
      }),
    });
    if (res.ok) {
      paperCheckerState.publishedMsg = `Result sent for ${paperCheckerState.studentId} (${paperCheckerState.result.suggestedMarks}/${paperCheckerState.maxMarks})!`;
      await opts.reload();
      opts.toast('Result saved & visible in Student Performance!');
      opts.rerender();
    } else {
      opts.toast(res.data?.error || 'Could not publish result.');
    }
  });
}

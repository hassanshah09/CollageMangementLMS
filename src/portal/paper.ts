import type { PortalState } from './renderViews';
import { triggerXlsxDownload } from '../utils/xlsxExport';

export type Question = {
  text: string;
  options: string[];
  highlighted?: boolean;
  section?: string;
};

export type Paper = {
  title: string;
  teacherName: string;
  className: string;
  subjectName: string;
  maxMarks: number;
  durationMinutes?: number;
  instructions?: string;
  questions: Question[];
  image?: string;
  examDate?: string;
};

export type ExamFontKey =
  | 'times'
  | 'arial'
  | 'calibri'
  | 'cambria'
  | 'georgia'
  | 'verdana';

const FONT_FAMILIES: Record<ExamFontKey, { label: string; css: string; wordFont: string }> = {
  times: {
    label: 'Times New Roman (Default)',
    css: '"Times New Roman", Times, Georgia, serif',
    wordFont: 'Times New Roman',
  },
  arial: {
    label: 'Arial',
    css: 'Arial, Helvetica, sans-serif',
    wordFont: 'Arial',
  },
  calibri: {
    label: 'Calibri',
    css: 'Calibri, "Segoe UI", Arial, sans-serif',
    wordFont: 'Calibri',
  },
  cambria: {
    label: 'Cambria',
    css: 'Cambria, Georgia, "Times New Roman", serif',
    wordFont: 'Cambria',
  },
  georgia: {
    label: 'Georgia',
    css: 'Georgia, "Times New Roman", serif',
    wordFont: 'Georgia',
  },
  verdana: {
    label: 'Verdana',
    css: 'Verdana, Geneva, sans-serif',
    wordFont: 'Verdana',
  },
};

function stripMarkdownNoise(line: string): string {
  return line
    .replace(/^#{1,6}\s+/, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s*\((?:correct|ans(?:wer)?\s*[:=]?[^)]*)\)\s*$/i, '')
    .replace(/\s*\[(?:correct|ans(?:wer)?\s*[:=]?[^\]]*)\]\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isJunkLine(line: string): boolean {
  if (!line) return true;
  if (/^[-=_*~•·.|]{2,}$/.test(line)) return true;
  if (/^page\s*\d+(?:\s*(?:of|\/)\s*\d+)?$/i.test(line)) return true;
  if (/^(?:answer(?:\s*key)?|correct(?:\s*option|\s*ans(?:wer)?)?|ans(?:wer)?|solution|explanation|hint|rubric)\s*[:\-–]/i.test(line)) {
    return true;
  }
  if (/^(?:end of (?:paper|exam|test)|best of luck|good luck)[.!]*$/i.test(line)) return true;
  return false;
}

export function parseQuestions(raw: string): Question[] {
  const result: Question[] = [];
  let current: Question | undefined;
  let activeSection = '';

  const lines = raw
    .replace(/\r/g, '')
    .replace(/[ \t]+(?=(?:Q(?:uestion)?\.?\s*\d+[:.)]|[A-Fa-f][.)]|\([A-Fa-f1-6]\)|[1-6]\)\s))/g, '\n')
    .replace(/([?؟])\s+(?=1[.)]\s)/g, '$1\n')
    .split('\n')
    .map((s) => stripMarkdownNoise(s))
    .filter((s) => !isJunkLine(s));

  let numeric = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || isJunkLine(line)) continue;

    // Detect teacher-written section headings (e.g. "Section A: MCQs", "Short Questions", "Objective Part")
    const isExplicitSection =
      (
        /^(?:section|part|unit)\s+[a-z0-9]+(?:\s*[:\-–(].*)?$/i.test(line) ||
        /^(?:objective|subjective|short(?:\s+answer)?|long(?:\s+answer)?|essay|descriptive|mcq(?:s)?|fill\s+in\s+the\s+blanks?|true\s*[\/&]\s*false|matching)\s*(?:part|section|questions?)?(?:\s*[:\-–(].*)?$/i.test(line)
      ) &&
      line.length <= 95 &&
      !/\?\s*$/.test(line);

    if (isExplicitSection) {
      activeSection = line.replace(/\s*[:\-–]\s*$/, '');
      continue;
    }

    const option = line.match(/^\(?([A-Fa-f1-6])[.):]\s*(.+)$/);
    if (current && option) {
      const n = Number(option[1]);
      const expected = current.options.length + 1;
      if (
        (!n && option[1].toUpperCase().charCodeAt(0) - 64 === expected) ||
        (n === expected &&
          (numeric || (n === 1 && (/^\(/.test(line) || /^\s*\(?2[).]/.test(lines[i + 1] || '')))))
      ) {
        numeric = !!n;
        const cleanOpt = stripMarkdownNoise(option[2]);
        if (cleanOpt && !isJunkLine(cleanOpt)) {
          current.options.push(cleanOpt);
        }
        continue;
      }
    }

    numeric = false;
    const cleanQuestionText = stripMarkdownNoise(
      line
        .replace(/^(?:Q(?:uestion)?\.?\s*)?\d+[.):]\s*/i, '')
        .replace(/\s+(?:Answer|Ans)\s*:.*/i, '')
    );
    if (!cleanQuestionText || isJunkLine(cleanQuestionText)) continue;
    current = {
      text: cleanQuestionText,
      options: [],
      section: activeSection || undefined,
    };
    activeSection = '';
    result.push(current);
  }
  return result;
}

function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.download = name;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

async function load(src?: string): Promise<HTMLImageElement | undefined> {
  if (!src) return;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
  try {
    await img.decode();
    return img;
  } catch {
    return;
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const FBISE_STORAGE_KEY = 'markit_exam_show_fbise_logo';

export async function preview(s: PortalState, initialPaper: Paper) {
  const school = s.currentUser.schoolName || s.currentUser.campusName || 'School Campus';
  const schoolLogoSrc = s.schoolLogo || s.currentUser.schoolLogo || '/assets/markit-logo.jpg';
  const fbiseLogoSrc = '/assets/fbise-logo.svg';

  const [logo, fbiseLogo, photo] = await Promise.all([
    load(schoolLogoSrc),
    load(fbiseLogoSrc),
    load(initialPaper.image),
  ]);

  const p: Paper = {
    ...initialPaper,
    examDate: initialPaper.examDate || new Date().toISOString().slice(0, 10),
    questions: initialPaper.questions.map((q) => ({
      text: q.text,
      options: [...q.options],
      highlighted: Boolean(q.highlighted),
      section: q.section,
    })),
  };

  let pages: HTMLCanvasElement[] = [];
  let qFontSize = 11; // Crisp Times New Roman default, ~25-32 MCQs on 1 A4 page
  let fontKey: ExamFontKey = 'times';
  let colPref: 'auto' | 1 | 2 | 3 = 'auto';
  let styleTheme: 'classic' | 'navy' | 'ink' = 'classic';
  let removeBg = true; // Pure crisp white board-paper look by default (zero green tint)
  let highlightAll = false;
  let showFbiseLogo = localStorage.getItem(FBISE_STORAGE_KEY) !== 'false';

  const dialog = document.createElement('dialog');
  dialog.className = 'm-auto w-[97vw] max-w-5xl rounded-2xl bg-slate-200 dark:bg-slate-900 text-slate-900 p-3 shadow-2xl';
  dialog.id = 'paper-preview';

  const bar = document.createElement('div');
  bar.className = 'sticky top-0 z-20 bg-white/95 backdrop-blur border border-slate-300 rounded-xl p-2.5 shadow-md space-y-2 no-print';
  dialog.append(bar);

  const editPanel = document.createElement('div');
  editPanel.className = 'hidden bg-white rounded-xl p-4 mt-3 space-y-3 border border-slate-300 shadow-sm no-print';
  dialog.append(editPanel);

  const pagesHost = document.createElement('div');
  pagesHost.className = 'space-y-3 mt-2';
  dialog.append(pagesHost);

  const palette = () => {
    if (styleTheme === 'navy') {
      return {
        ink: '#0f172a',
        accent: '#0a2463',
        muted: '#334155',
        rule: '#0a2463',
        bandBg: removeBg ? 'transparent' : '#f1f5f9',
        bandBorder: '#94a3b8',
      };
    }
    if (styleTheme === 'ink') {
      return {
        ink: '#000000',
        accent: '#000000',
        muted: '#1f2937',
        rule: '#000000',
        bandBg: 'transparent',
        bandBorder: '#111827',
      };
    }
    // Classic Academic Black-on-White Board Paper
    return {
      ink: '#111827',
      accent: '#111827',
      muted: '#374151',
      rule: '#1f2937',
      bandBg: removeBg ? 'transparent' : '#f8fafc',
      bandBorder: '#cbd5e1',
    };
  };

  let statusChip: HTMLSpanElement | null = null;
  let sizeValueChip: HTMLSpanElement | null = null;

  const renderCanvasPages = () => {
    pages = [];
    pagesHost.innerHTML = '';
    const pal = palette();
    const PAGE_W = 794;
    const PAGE_H = 1123;
    const MARGIN_X = 36;
    const CONTENT_W = PAGE_W - MARGIN_X * 2; // 722
    const FOOTER_Y = 1094;
    const MAX_Y = 1066;

    const familyStr = FONT_FAMILIES[fontKey].css;

    let c!: CanvasRenderingContext2D;
    let bodyTopY = 178;
    let curCol = 0;
    let y = bodyTopY;

    const setFont = (size: number, bold = false, italic = false) => {
      c.font = `${italic ? 'italic ' : ''}${bold ? '700 ' : '400 '}${size}px ${familyStr}`;
    };

    const write = (v: string, x: number, top: number, max = 690, align: CanvasTextAlign = 'left') => {
      c.textAlign = align;
      c.fillText(v, x, top, max);
    };

    const wrapLines = (text: string, width: number): string[] => {
      const out: string[] = [];
      let line = '';
      for (const word of text.split(/\s+/)) {
        if (!word) continue;
        if (line && c.measureText(line + ' ' + word).width > width) {
          out.push(line);
          line = '';
        }
        line += (line ? ' ' : '') + word;
      }
      if (line) out.push(line);
      return out.length ? out : [''];
    };

    const nextPage = () => {
      const page = document.createElement('canvas');
      // 3x high-DPI scale for razor-sharp board-paper print & PDF output
      page.width = PAGE_W * 3;
      page.height = PAGE_H * 3;
      pages.push(page);
      c = page.getContext('2d')!;
      c.scale(3, 3);
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, PAGE_W, PAGE_H);

      const isFirst = pages.length === 1;

      if (isFirst) {
        // Classic Academic Double-Rule Top Border
        c.fillStyle = pal.rule;
        c.fillRect(MARGIN_X, 20, CONTENT_W, 2);
        c.fillRect(MARGIN_X, 24, CONTENT_W, 0.7);

        // Top-Left: School Logo
        if (logo) {
          c.save();
          drawRoundedRect(c, MARGIN_X + 2, 30, 52, 52, 6);
          c.clip();
          c.drawImage(logo, MARGIN_X + 2, 30, 52, 52);
          c.restore();
        }

        // Top-Right: Optional FBISE Islamabad Logo + Label
        if (showFbiseLogo && fbiseLogo) {
          c.drawImage(fbiseLogo, PAGE_W - MARGIN_X - 54, 28, 52, 52);
          c.fillStyle = pal.muted;
          setFont(7.2, true);
          write('FBISE · ISLAMABAD', PAGE_W - MARGIN_X - 28, 86, 68, 'center');
        }

        // Top-Center: School Name & Exam Heading
        const centerMaxW = CONTENT_W - (logo ? 70 : 0) - (showFbiseLogo && fbiseLogo ? 70 : 0);
        c.fillStyle = pal.accent;
        setFont(16, true);
        write(school.toUpperCase(), PAGE_W / 2, 46, centerMaxW, 'center');

        c.fillStyle = pal.ink;
        setFont(12.5, true);
        write(p.title || 'Examination Question Paper', PAGE_W / 2, 64, centerMaxW, 'center');

        if (showFbiseLogo) {
          c.fillStyle = pal.muted;
          setFont(8.5, false, true);
          write('Federal Board Pattern Assessment', PAGE_W / 2, 78, centerMaxW, 'center');
        }

        // Metadata line
        c.fillStyle = pal.rule;
        c.fillRect(MARGIN_X, 91, CONTENT_W, 0.9);
        c.fillStyle = pal.ink;
        setFont(9.5, true);
        write(`Class: ${p.className || '—'}   |   Subject: ${p.subjectName || '—'}`, MARGIN_X, 105, 290, 'left');
        setFont(9.2, false);
        write(
          `Date: ${p.examDate || ''}   |   Time: ${p.durationMinutes || 60} Mins`,
          PAGE_W / 2,
          105,
          240,
          'center'
        );
        setFont(9.5, true);
        write(`Max Marks: ${p.maxMarks}   |   Teacher: ${p.teacherName || ''}`, PAGE_W - MARGIN_X, 105, 260, 'right');

        // Student Name + Student ID boxes row
        c.fillStyle = pal.ink;
        setFont(9.5, true);
        write('Name: _________________________________', MARGIN_X, 126, 240, 'left');
        write('Roll / ID:', 296, 126, 70, 'left');
        const boxCount = Math.min(
          10,
          Math.max(
            5,
            ...s.classes
              .filter((cl) => cl.gradeLabel === p.className)
              .flatMap((cl) => cl.students.map((u) => u.id.length))
          )
        );
        const boxSpan = 165;
        const boxW = boxSpan / boxCount;
        c.strokeStyle = pal.rule;
        c.lineWidth = 0.85;
        for (let n = 0; n < boxCount; n++) {
          c.strokeRect(354 + n * boxW, 113, boxW, 17);
        }
        write(`Marks Obt: ______ / ${p.maxMarks}`, PAGE_W - MARGIN_X, 126, 165, 'right');

        c.fillStyle = pal.rule;
        c.fillRect(MARGIN_X, 136, CONTENT_W, 1.5);
        c.fillRect(MARGIN_X, 139, CONTENT_W, 0.5);

        // Concise Instructions
        let iy = 152;
        const instr = (p.instructions || 'Attempt all questions carefully.').trim();
        if (instr) {
          c.fillStyle = pal.muted;
          setFont(9, false, true);
          for (const il of wrapLines('General Instructions: ' + instr, CONTENT_W).slice(0, 2)) {
            write(il, MARGIN_X, iy, CONTENT_W, 'left');
            iy += 12;
          }
        }
        c.fillStyle = pal.ink;
        bodyTopY = iy + 6;
      } else {
        c.fillStyle = pal.rule;
        c.fillRect(MARGIN_X, 20, CONTENT_W, 1.2);
        c.fillStyle = pal.muted;
        setFont(9.5, true);
        write(`${school}  ·  ${p.title}`, MARGIN_X, 36, 440, 'left');
        write(`${p.className}  /  ${p.subjectName}`, PAGE_W - MARGIN_X, 36, 260, 'right');
        c.fillStyle = pal.rule;
        c.fillRect(MARGIN_X, 42, CONTENT_W, 0.8);
        c.fillStyle = pal.ink;
        bodyTopY = 58;
      }

      curCol = 0;
      y = bodyTopY;
    };

    nextPage();

    const advanceColumnOrPage = (neededH: number, activeCols: number) => {
      if (y + neededH <= MAX_Y) return;
      if (activeCols > 1 && curCol + 1 < activeCols) {
        curCol++;
        y = bodyTopY;
        if (y + neededH <= MAX_Y) return;
      }
      nextPage();
    };

    // Group purely by teacher-written sections (or layout split only if teacher mixes MCQs with long written items)
    // ZERO automatic "PART A / PART B" banners!
    type QEntry = { q: Question; num: number };
    const groups: Array<{ sectionHeading?: string; isMcq: boolean; items: QEntry[] }> = [];
    p.questions.forEach((q, idx) => {
      const isMcq = q.options.length > 0;
      const last = groups[groups.length - 1];
      if (last && !q.section && last.isMcq === isMcq) {
        last.items.push({ q, num: idx + 1 });
      } else {
        groups.push({ sectionHeading: q.section, isMcq, items: [{ q, num: idx + 1 }] });
      }
    });

    const qSize = qFontSize;
    const optSize = Math.max(7.5, qFontSize - 1);
    const qLineH = Math.max(10.5, qSize * 1.28);
    const optLineH = Math.max(9.5, optSize * 1.26);

    const drawOrnamentalSectionDivider = (headingText: string, centerY: number) => {
      const title = headingText.toUpperCase();
      setFont(Math.max(9.5, Math.min(15, qSize + 0.5)), true);
      const textW = Math.min(CONTENT_W - 140, c.measureText(title).width);
      const pillW = textW + 40;
      const pillH = Math.max(20, qSize + 9);
      const pillX = PAGE_W / 2 - pillW / 2;
      const pillY = centerY - pillH / 2;

      // Double horizontal rule flanking left & right up to decorative bubbles
      const gapFromPill = 20;
      const leftLineEnd = pillX - gapFromPill;
      const rightLineStart = pillX + pillW + gapFromPill;

      c.strokeStyle = pal.rule;
      c.lineWidth = 0.85;
      if (leftLineEnd > MARGIN_X + 10) {
        c.beginPath();
        c.moveTo(MARGIN_X, centerY - 1.8);
        c.lineTo(leftLineEnd, centerY - 1.8);
        c.moveTo(MARGIN_X, centerY + 1.8);
        c.lineTo(leftLineEnd, centerY + 1.8);
        c.stroke();
      }
      if (rightLineStart < PAGE_W - MARGIN_X - 10) {
        c.beginPath();
        c.moveTo(rightLineStart, centerY - 1.8);
        c.lineTo(PAGE_W - MARGIN_X, centerY - 1.8);
        c.moveTo(rightLineStart, centerY + 1.8);
        c.lineTo(PAGE_W - MARGIN_X, centerY + 1.8);
        c.stroke();
      }

      // Small decorative double bubbles flanking both sides
      c.fillStyle = pal.accent;
      c.beginPath();
      c.arc(pillX - 14, centerY, 2.1, 0, Math.PI * 2);
      c.arc(pillX + pillW + 14, centerY, 2.1, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = pal.accent;
      c.lineWidth = 0.9;
      c.beginPath();
      c.arc(pillX - 7, centerY, 2.8, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(pillX + pillW + 7, centerY, 2.8, 0, Math.PI * 2);
      c.stroke();

      // Double rounded-bracket / ornamental capsule centered around the section heading
      c.strokeStyle = pal.accent;
      c.lineWidth = 1.25;
      drawRoundedRect(c, pillX, pillY, pillW, pillH, pillH / 2);
      c.stroke();
      c.lineWidth = 0.7;
      drawRoundedRect(c, pillX + 2.5, pillY + 2.5, pillW - 5, pillH - 5, (pillH - 5) / 2);
      c.stroke();

      c.fillStyle = pal.accent;
      write(title, PAGE_W / 2, centerY + (qSize * 0.34), textW + 12, 'center');
      c.fillStyle = pal.ink;
    };

    groups.forEach((grp, gIdx) => {
      const desiredCols =
        colPref === 'auto'
          ? grp.isMcq
            ? 2
            : 1
          : grp.isMcq
          ? colPref
          : colPref === 3
          ? 2
          : colPref;

      const colGap = desiredCols === 3 ? 14 : 20;
      const colW = (CONTENT_W - colGap * (desiredCols - 1)) / desiredCols;

      if (gIdx > 0) {
        if (y > MAX_Y - 75) {
          nextPage();
        } else {
          y += 8;
        }
      }
      curCol = 0;

      // Render centered ornamental double-bracket + bubble divider ONLY when teacher supplied a section title
      if (grp.sectionHeading) {
        const dividerCenterY = y + 2;
        drawOrnamentalSectionDivider(grp.sectionHeading, dividerCenterY);
        y += Math.max(22, qSize + 13);
      } else if (gIdx > 0) {
        c.strokeStyle = '#cbd5e1';
        c.lineWidth = 0.7;
        c.beginPath();
        c.moveTo(MARGIN_X, y - 4);
        c.lineTo(MARGIN_X + CONTENT_W, y - 4);
        c.stroke();
        y += 6;
      }

      bodyTopY = Math.max(bodyTopY, y);

      // Clean faint center divider line between multi-columns
      if (desiredCols > 1 && !removeBg) {
        c.strokeStyle = '#e5e7eb';
        c.lineWidth = 0.6;
        for (let d = 1; d < desiredCols; d++) {
          const dx = MARGIN_X + d * colW + (d - 0.5) * colGap;
          c.beginPath();
          c.moveTo(dx, y - 4);
          c.lineTo(dx, MAX_Y - 8);
          c.stroke();
        }
      }

      for (const { q, num } of grp.items) {
        const numPrefix = `Q${num}. `;
        setFont(qSize, true);
        const numW = c.measureText(numPrefix).width + 1;
        const qLines = wrapLines(q.text, colW - numW - 4);

        setFont(optSize, false);
        const formattedOpts = q.options.map(
          (o, oi) => `(${String.fromCharCode(65 + oi)}) ${o.replace(/^[A-Fa-f1-6][.)]\s*/i, '')}`
        );
        const optWidths = formattedOpts.map((txt) => c.measureText(txt).width + 8);
        const maxOptW = Math.max(0, ...optWidths);
        const totalInlineW = optWidths.reduce((a, b) => a + b, 0);

        type OptLayout =
          | { mode: 'inline'; items: string[] }
          | { mode: 'grid2'; rows: string[][] }
          | { mode: 'stack'; wrapped: string[][] };

        let optLayout: OptLayout;
        if (formattedOpts.length === 0) {
          optLayout = { mode: 'stack', wrapped: [] };
        } else if (formattedOpts.length <= 4 && totalInlineW <= colW - 14) {
          optLayout = { mode: 'inline', items: formattedOpts };
        } else if (maxOptW <= (colW - 16) / 2) {
          const gridRows: string[][] = [];
          for (let oi = 0; oi < formattedOpts.length; oi += 2) {
            gridRows.push(formattedOpts.slice(oi, oi + 2));
          }
          optLayout = { mode: 'grid2', rows: gridRows };
        } else {
          optLayout = {
            mode: 'stack',
            wrapped: formattedOpts.map((txt) => wrapLines(txt, colW - 14)),
          };
        }

        const optHeight =
          optLayout.mode === 'inline'
            ? optLineH + 2
            : optLayout.mode === 'grid2'
            ? optLayout.rows.length * optLineH + 2
            : optLayout.wrapped.reduce((sum, wl) => sum + wl.length * optLineH, 0) + (formattedOpts.length ? 2 : 0);

        const qBlockH = qLines.length * qLineH + optHeight + (grp.isMcq ? 5 : 9);
        advanceColumnOrPage(Math.min(700, qBlockH), desiredCols);

        if (pages.length > 1 && curCol === 0 && y === 58) {
          bodyTopY = 58;
        }

        const colX = MARGIN_X + curCol * (colW + colGap);

        if (highlightAll || q.highlighted) {
          c.fillStyle = '#fef08a';
          drawRoundedRect(c, colX - 2, y - qSize + 0.5, colW + 2, qLines.length * qLineH + 1, 2);
          c.fill();
        }

        c.fillStyle = pal.ink;
        qLines.forEach((line, li) => {
          setFont(qSize, true);
          if (li === 0) {
            write(numPrefix, colX, y, numW + 2, 'left');
          }
          setFont(qSize, li === 0 || qLines.length === 1);
          write(line, colX + numW, y, colW - numW - 2, 'left');
          y += qLineH;
        });

        if (formattedOpts.length > 0) {
          setFont(optSize, false);
          c.fillStyle = pal.ink;
          if (optLayout.mode === 'inline') {
            const slotW = (colW - 10) / optLayout.items.length;
            optLayout.items.forEach((txt, oi) => {
              write(txt, colX + 8 + oi * slotW, y, slotW - 4, 'left');
            });
            y += optLineH + 2;
          } else if (optLayout.mode === 'grid2') {
            const halfW = (colW - 14) / 2;
            for (const row of optLayout.rows) {
              row.forEach((txt, ci) => {
                write(txt, colX + 8 + ci * (halfW + 4), y, halfW, 'left');
              });
              y += optLineH;
            }
            y += 1;
          } else {
            for (const wLines of optLayout.wrapped) {
              for (const wl of wLines) {
                write(wl, colX + 10, y, colW - 12, 'left');
                y += optLineH;
              }
            }
            y += 1;
          }
        }
        y += grp.isMcq ? 5 : 9;
      }

      if (desiredCols > 1 && curCol > 0) {
        y = Math.max(y, bodyTopY + 12);
      }
      bodyTopY = Math.max(bodyTopY, y + 6);
    });

    if (photo) {
      const maxPhotoW = CONTENT_W - 20;
      const scale = Math.min(maxPhotoW / photo.width, 620 / photo.height, 1);
      if (y + photo.height * scale > MAX_Y) {
        nextPage();
      }
      c.drawImage(photo, MARGIN_X + 10, y + 4, photo.width * scale, photo.height * scale);
    }

    pages.forEach((page, i) => {
      c = page.getContext('2d')!;
      c.fillStyle = pal.rule;
      c.fillRect(MARGIN_X, FOOTER_Y - 12, CONTENT_W, 0.7);
      c.fillStyle = pal.muted;
      setFont(8.5, false);
      write(`${school}  ·  ${p.subjectName} (${p.className})`, MARGIN_X, FOOTER_Y, 500, 'left');
      write(`Page ${i + 1} of ${pages.length}`, PAGE_W - MARGIN_X, FOOTER_Y, 120, 'right');
      page.className = 'w-full h-auto my-2 rounded shadow-lg border border-slate-300 bg-white';
      pagesHost.append(page);
    });

    if (statusChip) {
      statusChip.textContent = `${p.questions.length} Qs · ${pages.length} Page${pages.length === 1 ? '' : 's'} (A4)`;
    }
    if (sizeValueChip) {
      sizeValueChip.textContent = `${qFontSize.toFixed(1).replace(/\.0$/, '')}px`;
    }
  };

  const buildEditPanel = () => {
    editPanel.innerHTML = '';
    const hdr = document.createElement('div');
    hdr.className = 'flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2';
    const hTitle = document.createElement('h4');
    hTitle.className = 'font-bold text-sm text-slate-900';
    hTitle.textContent = 'Inline Paper Editor (Edit, Highlight, or Clean Junk Lines)';
    hdr.append(hTitle);

    const btnGroup = document.createElement('div');
    btnGroup.className = 'flex flex-wrap items-center gap-2';

    const cleanBtn = document.createElement('button');
    cleanBtn.type = 'button';
    cleanBtn.className = 'rounded-lg border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-800 px-2.5 py-1.5 text-xs font-semibold cursor-pointer';
    cleanBtn.textContent = 'Clean Junk Lines';
    cleanBtn.onclick = () => {
      p.questions = p.questions
        .map((q) => ({
          ...q,
          text: stripMarkdownNoise(q.text),
          options: q.options.map((o) => stripMarkdownNoise(o)).filter((o) => o && !isJunkLine(o)),
        }))
        .filter((q) => q.text && !isJunkLine(q.text));
      buildEditPanel();
      renderCanvasPages();
    };

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 px-2.5 py-1.5 text-xs font-semibold cursor-pointer';
    addBtn.textContent = '+ Add Question';
    addBtn.onclick = () => {
      p.questions.push({ text: 'New Question', options: ['Option A', 'Option B', 'Option C', 'Option D'] });
      buildEditPanel();
      renderCanvasPages();
    };

    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-bold cursor-pointer';
    applyBtn.textContent = 'Refresh Preview';
    applyBtn.onclick = () => renderCanvasPages();

    btnGroup.append(cleanBtn, addBtn, applyBtn);
    hdr.append(btnGroup);
    editPanel.append(hdr);

    const metaGrid = document.createElement('div');
    metaGrid.className = 'grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs';
    const makeInput = (val: string, placeholder: string, onChange: (v: string) => void) => {
      const inp = document.createElement('input');
      inp.className = 'w-full h-8 px-2.5 rounded-lg border border-slate-300 text-xs font-medium';
      inp.value = val;
      inp.placeholder = placeholder;
      inp.oninput = () => onChange(inp.value);
      return inp;
    };
    metaGrid.append(
      makeInput(p.title, 'Paper Title', (v) => { p.title = v; }),
      makeInput(p.teacherName, 'Teacher Name', (v) => { p.teacherName = v; }),
      makeInput(String(p.maxMarks), 'Max Marks', (v) => { p.maxMarks = Math.max(1, Number(v) || 100); }),
      makeInput(p.className, 'Class', (v) => { p.className = v; }),
      makeInput(p.subjectName, 'Subject', (v) => { p.subjectName = v; }),
      makeInput(p.instructions || '', 'Instructions', (v) => { p.instructions = v; })
    );
    editPanel.append(metaGrid);

    const qList = document.createElement('div');
    qList.className = 'space-y-2 max-h-64 overflow-y-auto pr-1';
    p.questions.forEach((q, idx) => {
      const box = document.createElement('div');
      box.className = `p-2.5 rounded-lg border space-y-1.5 text-xs ${
        q.highlighted ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200'
      }`;
      const rowTop = document.createElement('div');
      rowTop.className = 'flex items-center gap-1.5';

      const qInp = document.createElement('input');
      qInp.className = 'flex-1 h-8 px-2 rounded border border-slate-300 bg-white text-xs font-semibold';
      qInp.value = q.text;
      qInp.placeholder = `Question ${idx + 1}`;
      qInp.oninput = () => {
        q.text = qInp.value;
      };

      const hlBtn = document.createElement('button');
      hlBtn.type = 'button';
      hlBtn.className = `h-8 px-2 rounded border text-[11px] font-bold cursor-pointer ${
        q.highlighted ? 'bg-amber-300 border-amber-500 text-slate-900' : 'bg-white border-slate-300 text-slate-600'
      }`;
      hlBtn.textContent = q.highlighted ? 'Highlighted' : 'Highlight';
      hlBtn.onclick = () => {
        q.highlighted = !q.highlighted;
        buildEditPanel();
        renderCanvasPages();
      };

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'h-8 px-2 rounded border border-red-200 bg-white hover:bg-red-50 text-red-600 text-xs font-bold cursor-pointer';
      delBtn.textContent = '×';
      delBtn.title = 'Remove Question';
      delBtn.onclick = () => {
        p.questions.splice(idx, 1);
        buildEditPanel();
        renderCanvasPages();
      };

      rowTop.append(qInp, hlBtn, delBtn);
      box.append(rowTop);

      if (q.options.length > 0) {
        const optGrid = document.createElement('div');
        optGrid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-1.5';
        q.options.forEach((opt, oIdx) => {
          const oInp = document.createElement('input');
          oInp.className = 'w-full h-7 px-2 rounded border border-slate-300 bg-white text-[11px]';
          oInp.value = opt;
          oInp.placeholder = `Option ${String.fromCharCode(65 + oIdx)}`;
          oInp.oninput = () => {
            q.options[oIdx] = oInp.value;
          };
          optGrid.append(oInp);
        });
        box.append(optGrid);
      }
      qList.append(box);
    });
    editPanel.append(qList);
  };

  // Row 1: Word-Style Formatting, Font Family & FBISE Crest Controls
  const controlsRow = document.createElement('div');
  controlsRow.className = 'flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200';

  const leftControls = document.createElement('div');
  leftControls.className = 'flex flex-wrap items-center gap-1.5';

  statusChip = document.createElement('span');
  statusChip.className = 'px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold tabular-nums';
  leftControls.append(statusChip);

  const fontSelect = document.createElement('select');
  fontSelect.className = 'h-7 px-2 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold cursor-pointer';
  fontSelect.title = 'Exam Paper Font Family';
  fontSelect.innerHTML = (Object.entries(FONT_FAMILIES) as Array<[ExamFontKey, { label: string }]>)
    .map(([k, v]) => `<option value="${k}" ${k === fontKey ? 'selected' : ''}>${v.label}</option>`)
    .join('');
  fontSelect.onchange = () => {
    fontKey = fontSelect.value as ExamFontKey;
    renderCanvasPages();
  };
  leftControls.append(fontSelect);

  const fontGroup = document.createElement('div');
  fontGroup.className = 'inline-flex items-center rounded-lg border border-slate-300 bg-slate-50 overflow-hidden';
  const makeMiniBtn = (label: string, onClick: () => void, cls = 'px-2 py-1 text-xs font-bold hover:bg-slate-200 cursor-pointer') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = label;
    b.onclick = onClick;
    return b;
  };
  sizeValueChip = document.createElement('span');
  sizeValueChip.className = 'px-2 text-[11px] font-mono font-bold text-slate-800';
  const sizeRange = document.createElement('input');
  sizeRange.type = 'range';
  sizeRange.min = '8';
  sizeRange.max = '20';
  sizeRange.step = '0.5';
  sizeRange.value = String(qFontSize);
  sizeRange.className = 'w-16 accent-[#0a2463] cursor-pointer mx-1';
  sizeRange.title = 'Adjust Question Font Size (8px - 20px)';
  sizeRange.oninput = () => {
    qFontSize = Number(sizeRange.value) || 11;
    renderCanvasPages();
  };
  fontGroup.append(
    makeMiniBtn('A−', () => {
      qFontSize = Math.max(8, Math.round((qFontSize - 0.5) * 2) / 2);
      sizeRange.value = String(qFontSize);
      renderCanvasPages();
    }),
    sizeValueChip,
    sizeRange,
    makeMiniBtn('A+', () => {
      qFontSize = Math.min(20, Math.round((qFontSize + 0.5) * 2) / 2);
      sizeRange.value = String(qFontSize);
      renderCanvasPages();
    })
  );
  leftControls.append(fontGroup);

  const presetSelect = document.createElement('select');
  presetSelect.className = 'h-7 px-2 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold cursor-pointer';
  presetSelect.innerHTML = `
    <option value="9.5">Ultra-Dense (35+ Qs/pg)</option>
    <option value="11" selected>Academic Crisp (11px)</option>
    <option value="13">Standard (13px)</option>
    <option value="16">Large Print (16px)</option>
  `;
  presetSelect.onchange = () => {
    qFontSize = Number(presetSelect.value) || 11;
    sizeRange.value = String(qFontSize);
    renderCanvasPages();
  };
  leftControls.append(presetSelect);

  const colSelect = document.createElement('select');
  colSelect.className = 'h-7 px-2 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold cursor-pointer';
  colSelect.innerHTML = `
    <option value="auto" selected>Auto 2-Col MCQs</option>
    <option value="1">1 Column</option>
    <option value="2">2 Columns</option>
    <option value="3">3 Columns (Dense)</option>
  `;
  colSelect.onchange = () => {
    const val = colSelect.value;
    colPref = val === 'auto' ? 'auto' : (Number(val) as 1 | 2 | 3);
    renderCanvasPages();
  };
  leftControls.append(colSelect);

  const themeSelect = document.createElement('select');
  themeSelect.className = 'h-7 px-2 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold cursor-pointer';
  themeSelect.innerHTML = `
    <option value="classic" selected>Classic Board Paper</option>
    <option value="navy">Royal Navy Header</option>
    <option value="ink">Pure Black Ink-Saver</option>
  `;
  themeSelect.onchange = () => {
    styleTheme = themeSelect.value as 'classic' | 'navy' | 'ink';
    if (styleTheme === 'ink') removeBg = true;
    renderCanvasPages();
  };
  leftControls.append(themeSelect);

  // Teacher toggle checkbox: Show / Hide FBISE Islamabad Logo in top-right header
  const fbiseLabel = document.createElement('label');
  fbiseLabel.className = 'h-7 px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer select-none';
  const fbiseCheckbox = document.createElement('input');
  fbiseCheckbox.type = 'checkbox';
  fbiseCheckbox.checked = showFbiseLogo;
  fbiseCheckbox.className = 'rounded border-slate-400 text-[#0a2463] cursor-pointer';
  fbiseCheckbox.onchange = () => {
    showFbiseLogo = fbiseCheckbox.checked;
    localStorage.setItem(FBISE_STORAGE_KEY, showFbiseLogo ? 'true' : 'false');
    renderCanvasPages();
  };
  const fbiseSpan = document.createElement('span');
  fbiseSpan.textContent = 'FBISE Logo';
  fbiseLabel.append(fbiseCheckbox, fbiseSpan);
  leftControls.append(fbiseLabel);

  const hlAllBtn = makeMiniBtn('Highlight', () => {
    highlightAll = !highlightAll;
    hlAllBtn.className = `h-7 px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
      highlightAll ? 'bg-amber-300 text-slate-950 border-amber-500' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
    }`;
    renderCanvasPages();
  }, 'h-7 px-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-[11px] font-bold cursor-pointer');
  leftControls.append(hlAllBtn);

  controlsRow.append(leftControls);
  bar.append(controlsRow);

  // Row 2: Export & Editor Action Buttons
  const actionsRow = document.createElement('div');
  actionsRow.className = 'flex flex-wrap items-center gap-1.5';
  bar.append(actionsRow);

  renderCanvasPages();
  buildEditPanel();

  const fileSafeName = () => (p.title || 'Paper').replace(/[\\/:*?"<>|]/g, '-');
  function button(title: string, act: () => unknown, extraClass = 'bg-[#0a2463] hover:bg-[#13368a] text-white') {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `rounded-lg px-3 py-1.5 cursor-pointer text-xs font-bold transition-colors ${extraClass}`;
    el.textContent = title;
    el.onclick = async () => {
      el.disabled = true;
      try {
        await act();
      } catch (err) {
        alert(String(err));
      } finally {
        el.disabled = false;
      }
    };
    actionsRow.append(el);
  }

  button('Edit Paper', () => {
    editPanel.classList.toggle('hidden');
  }, 'bg-amber-400 hover:bg-amber-500 text-slate-950');

  button('Print', () => window.print());

  button('PDF', async () => {
    const { PDFDocument } = await import('pdf-lib');
    const pdf = await PDFDocument.create();
    for (const page of pages) {
      const pngBytes = await new Promise<ArrayBuffer>((resolve) =>
        page.toBlob((b) => resolve(b!.arrayBuffer()), 'image/png')
      );
      const img = await pdf.embedPng(pngBytes);
      pdf.addPage([595, 842]).drawImage(img, { x: 0, y: 0, width: 595, height: 842 });
    }
    download(new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' }), fileSafeName() + '.pdf');
  });

  button('PNG', async () => {
    const files: Record<string, Uint8Array> = {};
    for (const [i, page] of pages.entries()) {
      const blob = await new Promise<Blob>((resolve) => page.toBlob((b) => resolve(b!)));
      if (pages.length === 1) return download(blob, fileSafeName() + '.png');
      files['page-' + (i + 1) + '.png'] = new Uint8Array(await blob.arrayBuffer());
    }
    const { zipSync } = await import('fflate');
    download(new Blob([new Uint8Array(zipSync(files, { level: 0 }))]), fileSafeName() + '.zip');
  }, 'bg-slate-800 hover:bg-slate-900 text-white');

  button('Word (.doc)', () => {
    const escHtml = (v: string) =>
      String(v || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const resolvedSchoolLogo = schoolLogoSrc.startsWith('/') ? `${window.location.origin}${schoolLogoSrc}` : schoolLogoSrc;
    const resolvedFbiseLogo = `${window.location.origin}${fbiseLogoSrc}`;
    const wordFont = FONT_FAMILIES[fontKey].wordFont;
    const logoImg = resolvedSchoolLogo
      ? `<img src="${resolvedSchoolLogo}" width="52" height="52" style="border-radius:6px;vertical-align:middle;" />`
      : '';
    const fbiseCell = showFbiseLogo
      ? `<img src="${resolvedFbiseLogo}" width="52" height="52" style="vertical-align:middle;" /><div style="font-size:6.5pt;font-weight:bold;color:#374151;">FBISE ISLAMABAD</div>`
      : '';
    const qHtml = p.questions
      .map((q, idx) => {
        const bg = highlightAll || q.highlighted ? 'background:#fef08a;' : '';
        const secBanner = q.section
          ? `<div style="text-align:center;margin:10px 0 6px 0;border-bottom:1.5px double #111827;line-height:0.1em;"><span style="background:#ffffff;padding:2px 12px;border:1.5px double #111827;border-radius:999px;font-weight:bold;font-size:${qFontSize}pt;text-transform:uppercase;">&#9675; &#9679; (${escHtml(q.section)}) &#9679; &#9675;</span></div>`
          : '';
        const opts = q.options.length
          ? `<div style="margin:2px 0 0 14px;font-size:${Math.max(8, qFontSize - 0.5)}pt;line-height:1.28;">${q.options
              .map((o, oi) => `<span style="display:inline-block;margin-right:12px;">(${String.fromCharCode(65 + oi)}) ${escHtml(o.replace(/^[A-Fa-f1-6][.)]\s*/i, ''))}</span>`)
              .join('')}</div>`
          : '';
        return `${secBanner}<div style="margin-bottom:6px;break-inside:avoid;"><p style="margin:0;font-size:${qFontSize}pt;line-height:1.28;${bg}"><strong>Q${idx + 1}.</strong> ${escHtml(q.text)}</p>${opts}</div>`;
      })
      .join('');
    const useCols = colPref === 3 ? 3 : colPref === 1 ? 1 : 2;
    const docHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escHtml(p.title)}</title>
<style>@page{size:A4;margin:10mm;}body{font-family:"${wordFont}",serif;color:#111827;margin:0;}.cols{column-count:${useCols};column-gap:18px;}</style></head>
<body>
<table width="100%" cellspacing="0" cellpadding="4" style="border-top:2px solid #111827;border-bottom:1.5px solid #111827;margin-bottom:6px;">
<tr>
<td width="64" align="left">${logoImg}</td>
<td align="center"><div style="font-size:15pt;font-weight:bold;">${escHtml(school.toUpperCase())}</div><div style="font-size:11.5pt;font-weight:bold;">${escHtml(p.title)}</div>${showFbiseLogo ? '<div style="font-size:8pt;font-style:italic;color:#374151;">Federal Board Pattern Assessment</div>' : ''}</td>
<td width="64" align="center">${fbiseCell}</td>
</tr>
</table>
<table width="100%" cellspacing="0" cellpadding="3" style="font-size:9pt;border-bottom:1px solid #9ca3af;margin-bottom:6px;">
<tr><td><strong>Class:</strong> ${escHtml(p.className)} &nbsp;|&nbsp; <strong>Subject:</strong> ${escHtml(p.subjectName)}</td><td align="right"><strong>Teacher:</strong> ${escHtml(p.teacherName)} &nbsp;|&nbsp; <strong>Time:</strong> ${p.durationMinutes || 60} mins &nbsp;|&nbsp; <strong>Max Marks:</strong> ${p.maxMarks}</td></tr>
<tr><td><strong>Student Name:</strong> _______________________</td><td align="right"><strong>Roll / ID:</strong> ______________ &nbsp;|&nbsp; <strong>Obt:</strong> _____ / ${p.maxMarks}</td></tr>
</table>
${p.instructions ? `<p style="font-size:8.5pt;color:#374151;font-style:italic;margin:0 0 8px 0;">General Instructions: ${escHtml(p.instructions)}</p>` : ''}
<div class="cols">${qHtml}</div>
</body></html>`;
    download(new Blob([docHtml], { type: 'application/msword' }), fileSafeName() + '.doc');
  }, 'bg-indigo-700 hover:bg-indigo-800 text-white');

  button('Excel', () =>
    triggerXlsxDownload({
      fileName: fileSafeName() + '.xlsx',
      sheetName: 'Questions',
      title: school + ' · ' + p.title,
      subtitle: [p.className, p.subjectName, p.teacherName, p.maxMarks + ' marks'].join(' / '),
      headers: ['No.', 'Question', 'A', 'B', 'C', 'D', 'E', 'F'],
      rows: p.questions.map((q, i) => [i + 1, q.text, ...q.options]),
    }),
    'bg-emerald-700 hover:bg-emerald-800 text-white'
  );

  button('Close', () => dialog.close(), 'bg-slate-600 hover:bg-slate-700 text-white ml-auto');

  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}

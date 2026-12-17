import type { PortalState } from './renderViews';
import { triggerXlsxDownload } from '../utils/xlsxExport';
export type Question = { text: string; options: string[] };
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
};

export function parseQuestions(raw: string) {
  const result: Question[] = [];
  let current: Question | undefined;
  const lines = raw
    .replace(/\r/g, '')
    .replace(/[ \t]+(?=(?:Q(?:uestion)?\.?\s*\d+[:.)]|[A-Fa-f][.)]|\([A-Fa-f1-6]\)|[1-6]\)\s))/g, '\n')
    .replace(/([?؟])\s+(?=1[.)]\s)/g, '$1\n')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  let numeric = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || /^(?:answer(?: key)?|correct option|solution)\s*[:\-]/i.test(line)) continue;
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
        current.options.push(option[2]);
        continue;
      }
    }
    numeric = false;
    current = {
      text: line.replace(/^(?:Q(?:uestion)?\.?\s*)?\d+[.):]\s*/i, '').replace(/\s+(?:Answer|Ans)\s*:.*/i, ''),
      options: [],
    };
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
async function load(src?: string) {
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

export async function preview(s: PortalState, initialPaper: Paper) {
  const school = s.currentUser.schoolName || s.currentUser.campusName || 'School';
  const logo = await load(s.schoolLogo || s.currentUser.schoolLogo);
  const photo = await load(initialPaper.image);
  const p: Paper = {
    ...initialPaper,
    questions: initialPaper.questions.map((q) => ({ text: q.text, options: [...q.options] })),
  };
  let pages: HTMLCanvasElement[] = [];

  const dialog = document.createElement('dialog');
  dialog.className = 'm-auto w-[96vw] max-w-4xl rounded-xl bg-slate-200 text-slate-900 p-3';
  const bar = document.createElement('div');
  bar.className = 'sticky top-0 z-10 bg-white flex flex-wrap gap-2 rounded-xl p-3 shadow-sm';
  dialog.append(bar);

  const editPanel = document.createElement('div');
  editPanel.className = 'hidden bg-white rounded-xl p-4 mt-3 space-y-3 border border-slate-300 shadow-sm no-print';
  dialog.append(editPanel);

  const pagesHost = document.createElement('div');
  pagesHost.className = 'space-y-2';
  dialog.append(pagesHost);

  const renderCanvasPages = () => {
    pages = [];
    pagesHost.innerHTML = '';
    const navy = '#102c47',
      teal = '#086962';
    let c: CanvasRenderingContext2D,
      y = 0;
    const font = (size = 17, bold = false) => {
      c.font = (bold ? 'bold ' : '') + size + 'px Georgia, serif';
    };
    const write = (v: string, x: number, top: number, max = 690, align: CanvasTextAlign = 'left') => {
      c.textAlign = align;
      c.fillText(v, x, top, max);
    };
    const rule = (top: number) => {
      c.fillStyle = teal;
      c.fillRect(48, top, 698, 1.4);
      c.fillStyle = navy;
    };
    const next = () => {
      const page = document.createElement('canvas');
      page.width = 1588;
      page.height = 2246;
      pages.push(page);
      c = page.getContext('2d')!;
      c.scale(2, 2);
      c.fillStyle = 'white';
      c.fillRect(0, 0, 794, 1123);
      rule(36);
      font(21, true);
      if (logo) c.drawImage(logo, 50, 45, 58, 58);
      write(school, 397, 68, 555, 'center');
      font(17, true);
      write(p.title, 397, 94, 555, 'center');
      font(14, true);
      write(p.className + '   /   ' + p.subjectName, 48, 129, 335);
      write('Teacher   ' + p.teacherName, 746, 129, 330, 'right');
      font(14);
      write(
        (p.durationMinutes ? p.durationMinutes + ' minutes   •   ' : '') + p.questions.length + ' questions',
        48,
        151,
      );
      write('Maximum marks   ' + p.maxMarks, 746, 151, 260, 'right');
      rule(162);
      y = 196;
    };
    next();
    font(15, true);
    write('Name  _______________________________', 48, y, 350);
    write('Student ID', 429, y);
    c!.strokeStyle = navy;
    const count = Math.min(
      12,
      Math.max(
        5,
        ...s.classes
          .filter((cl) => cl.gradeLabel === p.className)
          .flatMap((cl) => cl.students.map((u) => u.id.length)),
      ),
    );
    for (let n = 0; n < count; n++) c!.strokeRect(520 + n * (225 / count), y - 20, 225 / count, 28);
    y += 36;
    function lines(text: string, width: number) {
      const out: string[] = [];
      let line = '';
      for (const word of text.split(/\s+/)) {
        if (line && c.measureText(line + ' ' + word).width > width) {
          out.push(line);
          line = '';
        }
        line += (line ? ' ' : '') + word;
      }
      if (line) out.push(line);
      return out;
    }
    function ensure(h: number) {
      if (y + h > 1050) next();
    }
    font(14);
    for (const line of lines(
      p.instructions || 'Attempt all questions. Choose one option for each multiple-choice question.',
      680,
    )) {
      ensure(22);
      write(line, 48, y);
      y += 20;
    }
    let last = '',
      part = 0;
    p.questions.forEach((q, i) => {
      const label = q.options.length ? 'Multiple choice' : 'Written response';
      font(16, true);
      const body = lines(q.text, 648);
      font(15);
      const cols = q.options.some((o) => c.measureText(o).width > 290) ? 1 : 2;
      const options = q.options.map((v, j) =>
        lines(String.fromCharCode(65 + j) + '.  ' + v.replace(/^[A-F][.)]\s*/i, ''), cols === 1 ? 620 : 290),
      );
      ensure(Math.min(800, body.length * 22 + options.reduce((a, b) => a + b.length * 21, 0) + 65));
      if (label !== last) {
        c.fillStyle = '#e5f2f0';
        c.fillRect(48, y - 14, 698, 32);
        c.fillStyle = teal;
        font(15, true);
        write(
          'PART ' + String.fromCharCode(65 + part++) + '    /    ' + label.toUpperCase(),
          397,
          y + 7,
          660,
          'center',
        );
        c.fillStyle = navy;
        y += 45;
        last = label;
      }
      body.forEach((line, j) => {
        ensure(22);
        font(16, true);
        if (!j) write(i + 1 + '.', 49, y);
        write(line, 85, y, 650);
        y += 22;
      });
      for (let j = 0; j < options.length; j += cols) {
        const row = options.slice(j, j + cols);
        for (let k = 0; k < Math.max(...row.map((o) => o.length)); k++) {
          ensure(21);
          font(15);
          row.forEach((o, z) => write(o[k] || '', 101 + z * 320, y, cols === 1 ? 620 : 290));
          y += 21;
        }
      }
      y += 14;
    });
    if (photo) {
      const scale = Math.min(680 / photo.width, 780 / photo.height);
      ensure(photo.height * scale + 10);
      c!.drawImage(photo, 55, y, photo.width * scale, photo.height * scale);
    }
    pages.forEach((page, i) => {
      c = page.getContext('2d')!;
      rule(1070);
      font(13);
      write(school + '   /   ' + p.subjectName, 48, 1091, 550);
      write('Page ' + (i + 1) + ' of ' + pages.length, 746, 1091, 120, 'right');
      page.className = 'w-full h-auto my-3 shadow';
      pagesHost.append(page);
    });
  };

  const buildEditPanel = () => {
    editPanel.innerHTML = '';
    const hdr = document.createElement('div');
    hdr.className = 'flex items-center justify-between gap-2 border-b border-slate-200 pb-2';
    const hTitle = document.createElement('h4');
    hTitle.className = 'font-bold text-sm text-slate-900';
    hTitle.textContent = 'Inline Paper Editor (Edits update print & PDF live)';
    hdr.append(hTitle);
    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-bold cursor-pointer';
    applyBtn.textContent = 'Refresh Preview';
    applyBtn.onclick = () => {
      renderCanvasPages();
    };
    hdr.append(applyBtn);
    editPanel.append(hdr);

    const metaGrid = document.createElement('div');
    metaGrid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs';
    const titleInput = document.createElement('input');
    titleInput.className = 'w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold';
    titleInput.value = p.title;
    titleInput.placeholder = 'Paper Title';
    titleInput.oninput = () => {
      p.title = titleInput.value;
    };
    const instrInput = document.createElement('input');
    instrInput.className = 'w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs';
    instrInput.value = p.instructions || '';
    instrInput.placeholder = 'Instructions';
    instrInput.oninput = () => {
      p.instructions = instrInput.value;
    };
    metaGrid.append(titleInput, instrInput);
    editPanel.append(metaGrid);

    const qList = document.createElement('div');
    qList.className = 'space-y-2 max-h-60 overflow-y-auto pr-1';
    p.questions.forEach((q, idx) => {
      const box = document.createElement('div');
      box.className = 'p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs';
      const qInp = document.createElement('input');
      qInp.className = 'w-full h-8 px-2 rounded border border-slate-300 bg-white text-xs font-semibold';
      qInp.value = q.text;
      qInp.placeholder = `Question ${idx + 1}`;
      qInp.oninput = () => {
        q.text = qInp.value;
      };
      box.append(qInp);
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

  renderCanvasPages();
  buildEditPanel();

  const fileSafeName = () => (p.title || 'Paper').replace(/[\\/:*?"<>|]/g, '-');
  function button(title: string, act: () => unknown, extraClass = 'bg-blue-900 text-white') {
    const el = document.createElement('button');
    el.className = `rounded-lg px-3 py-2 cursor-pointer text-sm font-semibold ${extraClass}`;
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
    bar.append(el);
  }
  button('Edit Paper', () => {
    editPanel.classList.toggle('hidden');
  }, 'bg-amber-500 text-slate-950');
  button('Print', () => window.print());
  button('PDF', async () => {
    const { PDFDocument } = await import('pdf-lib');
    const pdf = await PDFDocument.create();
    for (const page of pages) {
      const jpeg = await pdf.embedJpg(page.toDataURL('image/jpeg', 0.96));
      pdf.addPage([595, 842]).drawImage(jpeg, { x: 0, y: 0, width: 595, height: 842 });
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
  });
  button('Word', () => {
    const html = pages
      .map(
        (page) =>
          '<img style="page-break-after:always" width="670" src="' +
          page.toDataURL('image/jpeg', 0.96) +
          '">',
      )
      .join('');
    download(
      new Blob(['<html><body>' + html + '</body></html>'], { type: 'application/msword' }),
      fileSafeName() + '.doc',
    );
  });
  button('Excel', () =>
    triggerXlsxDownload({
      fileName: fileSafeName() + '.xlsx',
      sheetName: 'Questions',
      title: school + ' · ' + p.title,
      subtitle: [p.className, p.subjectName, p.teacherName, p.maxMarks + ' marks'].join(' / '),
      headers: ['No.', 'Question', 'A', 'B', 'C', 'D', 'E', 'F'],
      rows: p.questions.map((q, i) => [i + 1, q.text, ...q.options]),
    }),
  );
  button('Close', () => dialog.close(), 'bg-slate-700 text-white');
  dialog.onclose = () => dialog.remove();
  dialog.id = 'paper-preview';
  document.body.append(dialog);
  dialog.showModal();
}

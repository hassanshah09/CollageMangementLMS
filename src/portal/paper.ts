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
    .replace(/^[\s=_*─—-]{4,}$/gm,'')
    .replace(/^\s*[\[(]?(?:each question carries|each question has)\s+[\d.]+\s*marks?[\])]?\s*$/gim,'')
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
      const isList=/\b(meanings?|opposites?|synonyms?|antonyms?|translate|define the following)\b/i.test(current.text)&&!/[?؟]/.test(current.text);
      if(isList&&(!/^\d/.test(line)||!/^\d+[.)]\s*(write|find|list|define|describe|explain)/i.test(line))){current.text+='\n'+line;continue;}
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

export async function preview(s: PortalState, p: Paper) {
  const school = s.currentUser.schoolName || s.currentUser.campusName || 'School';
  const logo = await load(s.schoolLogo || s.currentUser.schoolLogo) || await load('/assets/markit-logo.jpg');
  const photo = await load(p.image);
  const pages: HTMLCanvasElement[] = [];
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
    c.fillStyle='#102c47';c.fillRect(48,38,698,65);c.fillStyle='#ffffff';
    c.fillRect(55,43,55,55);
    if(logo)c.drawImage(logo,57,45,51,51);
    font(18,true);write(school,123,76,200);
    font(19,true);write(p.title,442,77,220,'center');
    font(11,true);write('EXAMINATION',732,75,120,'right');
    c.fillStyle=navy;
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
    font(12,true);
    const body=lines(q.text,656);
    font(11);
    const longest=Math.max(0,...q.options.map(t=>c.measureText(t).width));
    const cols=longest<129?4:longest<290?2:1;
    const width=656/cols;
    const options=q.options.map((t,j)=>lines(String.fromCharCode(65+j)+'. '+t,width-8));
    const rows:string[][]=[];
    for(let j=0;j<options.length;j+=cols){
      const row=options.slice(j,j+cols);
      for(let k=0;k<Math.max(...row.map(o=>o.length));k++)rows.push(row.map(o=>o[k]||''))
    }
    ensure(Math.min(800,body.length*13+rows.length*11+2+(last!==label?26:0)));
    if(last!==label){
      c.fillStyle='#d9edf1';c.fillRect(48,y-12,698,19);c.fillStyle=teal;font(11,true);
      write('PART '+String.fromCharCode(65+part++)+'    /    '+label.toUpperCase(),397,y+1,660,'center');y+=24;last=label;
    }
    c.fillStyle=navy;
    body.forEach((line,j)=>{ensure(13);font(12,true);if(!j)write((i+1)+'.',50,y);write(line,80,y,656);y+=13});
    for(const row of rows){ensure(11);font(11);row.forEach((v,z)=>write(v,84+z*width,y,width-8));y+=11}
    y+=2;
  });
  if (photo) {
    const scale = Math.min(680 / photo.width, 780 / photo.height);
    ensure(photo.height * scale + 10);
    c!.drawImage(photo, 55, y, photo.width * scale, photo.height * scale);
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'm-auto w-[96vw] max-w-4xl rounded-xl bg-slate-200 text-slate-900 p-3';
  const bar = document.createElement('div');
  bar.className = 'sticky top-0 bg-white flex flex-wrap gap-2 rounded-xl p-3';
  dialog.append(bar);
  pages.forEach((page, i) => {
    c = page.getContext('2d')!;
    rule(1070);
    font(13);
    write(school + '   /   ' + p.subjectName, 48, 1091, 550);
    write('Page ' + (i + 1) + ' of ' + pages.length, 746, 1091, 120, 'right');
    page.className = 'w-full h-auto my-3 shadow';
    dialog.append(page);
  });
  const name = p.title.replace(/[\\/:*?"<>|]/g, '-');
  function button(title: string, act: () => unknown) {
    const el = document.createElement('button');
    el.className = 'rounded-lg bg-blue-900 text-white px-3 py-2 cursor-pointer text-sm';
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
  button('Print', () => window.print());
  button('PDF', async () => {
    const { PDFDocument } = await import('pdf-lib');
    const pdf = await PDFDocument.create();
    for (const page of pages) {
      const jpeg = await pdf.embedJpg(page.toDataURL('image/jpeg', 0.96));
      pdf.addPage([595, 842]).drawImage(jpeg, { x: 0, y: 0, width: 595, height: 842 });
    }
    download(new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' }), name + '.pdf');
  });
  button('PNG', async () => {
    const files: Record<string, Uint8Array> = {};
    for (const [i, page] of pages.entries()) {
      const blob = await new Promise<Blob>((resolve) => page.toBlob((b) => resolve(b!)));
      if (pages.length === 1) return download(blob, name + '.png');
      files['page-' + (i + 1) + '.png'] = new Uint8Array(await blob.arrayBuffer());
    }
    const { zipSync } = await import('fflate');
    download(new Blob([new Uint8Array(zipSync(files, { level: 0 }))]), name + '.zip');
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
      name + '.doc',
    );
  });
  button('Excel', () =>
    triggerXlsxDownload({
      fileName: name + '.xlsx',
      sheetName: 'Questions',
      title: school + ' · ' + p.title,
      subtitle: [p.className, p.subjectName, p.teacherName, p.maxMarks + ' marks'].join(' / '),
      headers: ['No.', 'Question', 'A', 'B', 'C', 'D', 'E', 'F'],
      rows: p.questions.map((q, i) => [i + 1, q.text, ...q.options]),
    }),
  );
  button('Close', () => dialog.close());
  dialog.onclose = () => dialog.remove();
  dialog.id = 'paper-preview';
  document.body.append(dialog);
  dialog.showModal();
}

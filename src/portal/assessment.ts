import { compressPhotoSilently } from './photos';
import type { HxAITeacherQuizResult } from '../types/markit';
import type { PortalState } from './renderViews';
import { parseQuestions, preview } from './paper';
export const examCheckView = `<details class="assessment-panel card-surface"><summary>Check an exam · Answer key</summary>
<p>Compare one student's numbered answers against your key. No plagiarism scan. Review the transcription before marking.</p>
<div class="assessment-grid"><label>Teacher key<textarea data-key rows="5" placeholder="1. A&#10;2. C&#10;3. B"></textarea></label>
<label>Student responses<textarea data-responses rows="5" placeholder="Paste or scan numbered choices"></textarea></label></div>
<label>Scan a printed answer list<input type="file" accept="image/*" data-response-photo></label>
<img hidden alt="Original answer sheet" style="max-height:400px;object-fit:contain" data-original>
<label>Marks per answer<input data-each type="number" value="1" step="0.5" min="0.5" max="100"></label>
<button type="button" data-compare>Check answers</button>
<output aria-live="polite" style="display:block;white-space:pre-wrap"></output></details>`;
export const quizFields = `<div class="assessment-panel">
<div class="assessment-grid"><label>Difficulty<select name="level"><option>Standard</option><option>Easy</option><option>Hard</option></select></label>
<label>Minutes<input type="number" name="minutes" min="1" max="360" value="30"></label></div>
<details><summary>Use a book or reference</summary>
<p>Choose one source. For a PDF, select up to 20 pages. Only the selected text is sent for generation. Protected links may require a file upload.</p>
<label>Book, notes or photo<input name="referenceFile" type="file" accept=".pdf,.txt,.docx,image/*"></label>
<label>Public HTTPS reference<input type="url" name="referenceUrl" placeholder="https://…"></label>
<div class="assessment-grid"><label>First PDF page<input type="number" name="firstPage" min="1" value="1"></label><label>Last PDF page<input type="number" name="lastPage" min="1" value="8"></label></div>
<label>Or paste a chapter<textarea name="chapterText" rows="4" maxlength="30000"></textarea></label></details>
<details><summary>Add questions manually</summary>
<label>One question per line. Use A) to D) for choices.<textarea rows="6" name="manualQuestions" placeholder="1. Which planet is closest to the Sun? A) Mars B) Mercury C) Earth D) Venus"></textarea></label>
<button type="button" data-add-question>+ Add question</button>
<button type="submit" name="manual" value="yes">Format my quiz</button></details>
</div>`;
function readChoices(text: string, strict: boolean) {
  const map = new Map<number, string>();
  for (const line of text.trim().split(/[\n,;]+/)) {
    if (!line.trim()) continue;
    const m = line.trim().match(/^Q?\s*(\d{1,3})[.:\s)\-]+[(]?([A-F])[.)]?$/i);
    if (!m || !Number(m[1])) throw Error('Review this line before checking: ' + line.slice(0, 80));
    if (map.has(+m[1])) throw Error('Repeated answer for Q' + m[1]);
    map.set(+m[1], m[2].toUpperCase());
  }
  if (strict && !map.size) throw Error('Enter the numbered answer key.');
  return map;
}
export function checkChoices(key: string, answers: string, each: number) {
  const keys = readChoices(key, true),
    student = readChoices(answers, false);
  if (!Number.isFinite(each) || each <= 0 || each > 100 || !Number.isInteger(each * 2))
    throw Error('Use whole or half marks.');
  for (const n of student.keys()) if (!keys.has(n)) throw Error('Q' + n + ' is missing in your key.');
  let correct = 0;
  const rows: string[] = [];
  for (const [n, k] of keys) {
    const a = student.get(n);
    if (a === k) correct++;
    rows.push(
      'Q' +
        n +
        '   ' +
        (!a ? 'Review missing response' : a === k ? a + '   Correct' : a + '   Expected ' + k),
    );
  }
  return [
    keys.size === student.size
      ? 'Draft score   ' + correct * each + ' / ' + keys.size * each
      : 'Review required · ' + (keys.size - student.size) + ' missing. No total yet.',
    ...rows,
  ].join('\n');
}
export function bindAssessments() {
  const box = document.querySelector<HTMLDetailsElement>('details.assessment-panel');
  const add = document.querySelector<HTMLButtonElement>('[data-add-question]');
  if (add)
    add.onclick = () => {
      const text = document.querySelector<HTMLTextAreaElement>('[name=manualQuestions]')!;
      text.value =
        text.value.trimEnd() +
        (text.value.trim() ? '\n' : '') +
        (parseQuestions(text.value).length + 1) +
        '. ';
      text.focus({ preventScroll: true });
    };
  if (!box) return;
  const input = (sel: string) => box.querySelector<HTMLInputElement>('[' + sel + ']')!;
  const out = box.querySelector('output')!;
  const btn = input('data-compare');
  box.oninput = () => (out.textContent = '');
  btn.onclick = () => {
    try {
      out.textContent = checkChoices(
        input('data-key').value,
        input('data-responses').value,
        input('data-each').valueAsNumber,
      );
    } catch (e) {
      out.textContent = (e as Error).message;
    }
  };
  const photo = input('data-response-photo');
  photo.onchange = async () => {
    const f = photo.files?.[0];
    if (!f) return;
    photo.value = '';
    if (f.size > 100 * 1024 * 1024) {
      out.textContent = 'Maximum photo size is 100 MB.';
      return;
    }
    const img = box.querySelector<HTMLImageElement>('[data-original]')!;
    img.hidden = true;
    img.removeAttribute('src');
    btn.disabled = photo.disabled = true;
    input('data-responses').value = '';
    out.textContent = 'Reading on this device…';
    try {
      const url = (await compressPhotoSilently(f, 100 * 1024 * 1024, 900000)).dataUrl;
      img.src = url;
      img.hidden = false;
      input('data-responses').value = await (await import('./ocr')).readPhoto(url);
      out.textContent = 'Compare with the original, correct any differences and click Check answers.';
    } catch {
      out.textContent = 'Unclear image. Enter the responses or retake the photo.';
    } finally {
      btn.disabled = photo.disabled = false;
    }
  };
}
export function manualQuiz(s: PortalState, id: string, raw: string): HxAITeacherQuizResult {
  const sub = s.subjectClasses.find((x) => x.id === id);
  if (!sub) throw Error('Select your assigned subject.');
  const questions = parseQuestions(raw).map((q, i) => ({
    number: i + 1,
    type: q.options.length ? ('MCQ' as const) : ('Short Answer' as const),
    question: q.text,
    options: q.options,
    marks: 1,
    answer: '',
  }));
  if (!questions.length) throw Error('Enter your questions first.');
  const title = sub.subjectName + ' Quiz';
  return {
    title,
    className: sub.className,
    subjectName: sub.subjectName,
    questions,
    totalMarks: questions.length,
    coveredTopicsSummary: 'Teacher questions',
    outlineAlignment: '',
    documentExport: {
      title,
      sections: questions.map((q) => ({ heading: q.number + '. ' + q.question, bullets: q.options })),
    },
  };
}
export function openQuiz(s: PortalState) {
  const q = s.hxaiQuizResult;
  if (!q?.questions.length) return;
  return preview(s, {
    ...q,
    teacherName: s.currentUser.name,
    maxMarks: q.totalMarks,
    durationMinutes: q.durationMinutes || 30,
    questions: q.questions.map((item) => ({
      text: item.question + '  [' + item.marks + ']',
      options: item.options || [],
    })),
  });
}
export async function readReference(source: File | string, first = 1, last = 8) {
  let f: File;
  if (typeof source === 'string') {
    const url = new URL(source);
    if (url.protocol !== 'https:' || url.username || url.password)
      throw Error('Use a public HTTPS reference.');
    const response = await fetch(url, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    }).catch(() => null);
    if (!response?.ok || !response.body)
      throw Error('This link cannot be read directly. Upload the reference or paste its text.');
    const reader = response.body.getReader(),
      parts: BlobPart[] = [];
    let bytes = 0;
    for (;;) {
      const r = await reader.read();
      if (r.done) break;
      bytes += r.value.length;
      if (bytes > 32 * 1024 * 1024) {
        await reader.cancel();
        throw Error('Select a reference under 32 MB.');
      }
      parts.push(new Uint8Array(r.value));
    }
    const type = response.headers.get('content-type')?.split(';')[0] || '';
    f = new File(
      parts,
      type === 'application/pdf' ? 'book.pdf' : type === 'text/plain' ? 'notes.txt' : url.pathname,
      { type },
    );
    if (type === 'text/html') {
      const tpl = document.createElement('template');
      tpl.innerHTML = await f.text();
      tpl.content.querySelectorAll('script,style,nav,header,footer,noscript,form').forEach((n) => n.remove());
      const body = tpl.content.querySelector('article,main') || tpl.content;
      return Array.from(body.querySelectorAll('p,li,h1,h2,h3'))
        .map((p) => p.textContent)
        .join('\n')
        .trim();
    }
  } else f = source;
  if (f.type.startsWith('image/'))
    return (await import('./ocr')).readPhoto(
      (await compressPhotoSilently(f, 100 * 1024 * 1024, 900000)).dataUrl,
    );
  if (f.size > 32 * 1024 * 1024) throw Error('Maximum document size is 32 MB.');
  if (!/\.(txt|pdf|docx)$/i.test(f.name)) throw Error('Choose PDF, DOCX, TXT or a photo.');
  return (await (await import('./cv')).extract(f, first, last)).trim();
}

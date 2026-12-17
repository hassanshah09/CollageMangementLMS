import type { PortalState } from './renderViews';
import { parseQuestions, preview } from './paper';
import { unpack } from './uploads';

export function selectLessons(s: Pick<PortalState, 'courseMaterials'>, request: string) {
  const clean = ' ' + request.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ';
  const mentions = (v: string) =>
    !!v &&
    clean.includes(
      ' ' +
        v
          .toLowerCase()
          .replace(/[^\p{L}\p{N}]+/gu, ' ')
          .trim() +
        ' ',
    );
  let list = s.courseMaterials.filter((m) => !m.isAssignment && m.materialType !== 'assignment');
  const classMatch = clean.match(/\b(?:pg|prep|nursery|class \d+)\b/i)?.[0];
  if (classMatch) list = list.filter((m) => m.className.toLowerCase() === classMatch);
  for (const key of ['className', 'subjectName', 'chapterOrTopic', 'title'] as const) {
    const matches = list.filter((m) => mentions(m[key] || ''));
    if (matches.length) list = matches;
  }
  return list;
}

export function bindTeachers(
  s: PortalState,
  api: (url: string, init?: RequestInit) => Promise<any>,
  reload: () => Promise<void>,
  toast: (msg: string) => void,
  getBlob: (id: string) => Promise<Blob>,
  reset: () => void,
) {
  const paper = document.querySelector<HTMLFormElement>('#teacher-exam-paper-form');
  const assignment = document.querySelector<HTMLFormElement>('#teacher-create-assignment-form');
  const bind = (attr: string, fn: (id: string) => unknown) =>
    document.querySelectorAll<HTMLElement>('[data-' + attr + ']').forEach(
      (el) =>
        (el.onclick = async () => {
          try {
            await fn(el.getAttribute('data-' + attr) || '');
          } catch (err) {
            alert(String(err));
          }
        }),
    );
  const fill = (form: HTMLFormElement, obj: object) => {
    for (const [key, val] of Object.entries(obj)) {
      const input = form.elements.namedItem(key) as HTMLInputElement;
      if (key==='visibility'||!input || input.type === 'file') continue;
      if (input.type === 'checkbox') input.checked = !!val;
      else input.value = val ?? '';
    }
    form.dataset.editId = (obj as { id: string }).id;
    form.querySelector('button[type=submit]')!.textContent = 'Save changes';
    form.scrollIntoView({ behavior: 'smooth' });
  };
  bind('edit-assignment', (id) => {
    const m = s.courseMaterials.find((m) => m.id === id)!;
    reset();
    assignment!.reset();
    fill(assignment!, {
      ...m,
      assignmentDeadline: m.assignmentDeadline?.slice(0, 16),
      similarityLimit: m.similarityLimit ?? 20,
      aiLimit: m.aiLimit ?? 30,
    });
    assignment!.querySelector<HTMLElement>('[data-replace]')!.hidden = false;
  });
  document.querySelectorAll<HTMLButtonElement>('[data-outline]').forEach(b=>b.onclick=async()=>{
    const res=await api('/api/teacher/outline',{method:'POST',body:JSON.stringify({id:b.dataset.outline,outline:b.parentElement!.querySelector('textarea')!.value})});
    if(res.ok)await reload();else toast(res.data?.error||'Could not save')
  });
  bind('edit-paper', (id) => {
    const p = s.examPapers.find((p) => p.id === id)!;
    paper!.querySelectorAll<HTMLInputElement>('[name=visibility]').forEach(input=>input.checked=!!p.visibility?.includes(input.value));
    fill(paper!, { ...p, visibility:undefined, questionsText: p.sections.map((x) => x.questionText).join('\n\n') });
  });
  bind('cancel-edit', () => {
    (paper || assignment)?.setAttribute('data-discard', 'true');
    reset();
    void reload();
  });
  bind('remove-paper', async (id) => {
    if (!confirm('Delete this saved paper permanently?')) return;
    const res = await api('/api/exams/papers/' + encodeURIComponent(id), { method: 'DELETE' });
    if (res.ok) await reload();
    else toast(res.data?.error || 'Unable to remove paper');
  });
  bind('paper', (id) => {
    const p = s.examPapers.find((x) => x.id === id)!;
    return preview(s, { ...p, questions: parseQuestions(p.sections.map((x) => x.questionText).join('\n')) });
  });
  bind('preview-draft', () => {
    const val = (name: string) => String(new FormData(paper!).get(name) || '');
    return preview(s, {
      title: val('title') || 'Examination',
      teacherName: s.currentUser.name,
      className: val('className'),
      subjectName: val('subjectName'),
      maxMarks: Number(val('maxMarks')),
      durationMinutes: Number(val('durationMinutes')),
      instructions: val('instructions'),
      questions: parseQuestions(val('questionsText')),
    });
  });
  const upload = document.querySelector<HTMLInputElement>('#import-paper');
  if (upload)
    upload.onchange = async () => {
      const file = upload.files?.[0];
      if (!file) return;
      try {
        const text = await (await import('./cv')).extract(file);
        if (!text.trim()) throw Error('No readable text. Paste your questions below.');
        (paper!.elements.namedItem('questionsText') as HTMLTextAreaElement).value = text;
        document.querySelector<HTMLButtonElement>('[data-preview-draft]')?.click();
      } catch (e) {
        alert(String(e));
      }
    };
  bind('assignment-print', async (id) => {
    const m = s.courseMaterials.find((x) => x.id === id)!;
    let image: string | undefined;
    if (m.hasPdf && m.attachmentMimeType?.startsWith('image/')) {
      image = URL.createObjectURL(await unpack(await getBlob(id), m.pdfFileName || ''));
    }
    try {
      await preview(s, {
        ...m,
        image,
        maxMarks: m.maxMarks || 10,
        questions: parseQuestions(
          [m.description, m.textContent].filter(Boolean).join('\n') || (!image ? m.title : ''),
        ),
      });
    } finally {
      if (image) URL.revokeObjectURL(image);
    }
  });
  bind('quiz-print', () => {
    const q = s.hxaiQuizResult!;
    return preview(s, {
      ...q,
      teacherName: s.currentUser.name,
      maxMarks: q.totalMarks,
      questions: q.questions.map((item) => ({
        text: item.question + '  [' + item.marks + ']',
        options: item.options || [],
      })),
    });
  });
  bind('save-quiz', async () => {
    const q = s.hxaiQuizResult!;
    const res = await api('/api/exams/papers', {
      method: 'POST',
      body: JSON.stringify({
        examId: 'custom',
        title: q.title,
        subjectName: q.subjectName,
        className: q.className,
        maxMarks: q.totalMarks,
        durationMinutes: 30,
        sections: [
          {
            heading: 'Quiz',
            marks: q.totalMarks,
            questionText: q.questions
              .map((v, i) =>
                [
                  i + 1 + '. ' + v.question + ' [' + v.marks + ']',
                  ...(v.options || []).map(
                    (o, j) => String.fromCharCode(65 + j) + ') ' + o.replace(/^[A-F][.)]\s*/i, ''),
                  ),
                ].join('\n'),
              )
              .join('\n'),
          },
        ],
      }),
    });
    if (res.ok) await reload();
    toast(res.ok ? 'Quiz saved under Exam Papers' : res.data?.error || 'Could not save quiz');
  });
}

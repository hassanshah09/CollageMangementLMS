import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MarkItStore } from './store';
import { runTeacherAssignmentAnalysis, runTeacherQuizBuilder } from './hxaiService';
import { parseQuestions } from '../src/portal/paper';
import { selectLessons } from '../src/portal/teachers';
import { compare } from './review';

function setup() {
  const store = new MarkItStore();
  const sc = store.getSubjectClasses().find((c) => c.className === 'PG')!;
  const teacher = store.getUserById(sc.teacherId)!;
  const other = store.getUsers().find((u) => u.id !== teacher.id && u.role === 'teacher')!;
  const base = { actorId: teacher.id, isAdmin: false, subjectClassId: sc.id };
  return { store, teacher, other, base };
}

test('PG chat uses lesson facts, not the assignment summary', async () => {
  const { store, teacher, base } = setup();
  const lesson = store.uploadCourseMaterial({
    ...base,
    materialType: 'notes',
    title: 'Fruit class',
    textContent: 'Apples grow on trees. Bananas are yellow. Oranges have seeds.',
  });
  assert.ok('item' in lesson);
  store.uploadCourseMaterial({
    ...base,
    materialType: 'assignment',
    title: 'Homework',
    description: 'Count red balls.',
  });
  const materials = selectLessons(
    { courseMaterials: store.getWorkspaceForUser(teacher).courseMaterials || [] },
    'PG course se quiz banao',
  );
  assert.deepEqual(
    materials.map((m) => m.id),
    [lesson.item.id],
  );
  const config = {
    store,
    teacher,
    engineMode: 'builtin_only' as const,
    subjectId: base.subjectClassId,
    materialIds: materials.map((m) => m.id),
  };
  const quiz = await runTeacherQuizBuilder({ ...config, instruction: 'make 3 MCQs only' });
  assert.match(JSON.stringify(quiz.questions), /Apples/);
  assert.doesNotMatch(JSON.stringify(quiz.questions), /Count red balls/);
  const outline = await runTeacherQuizBuilder({ ...config, instruction: 'create an outline' });
  assert.match(outline.outlineAlignment, /Bananas/);
});

test('assignment edits keep work, compare exact passages and protect ownership', async () => {
  const { store, teacher, other, base } = setup();
  const input = {
    ...base,
    materialType: 'assignment' as const,
    title: 'Plants',
    description: 'Explain leaf structure',
    maxMarks: 10,
    similarityLimit: 10,
  };
  const created = store.uploadCourseMaterial(input);
  assert.ok('item' in created);
  const id = created.item.id;
  for (const studentId of ['a', 'b'])
    store.submitAssignmentWork({
      materialId: id,
      studentId,
      studentName: studentId,
      submissionText: 'A leaf makes food using sunlight and water.',
    });
  assert.ok('error' in store.uploadCourseMaterial({ ...input, editId: id, actorId: other.id }));
  const updated = store.uploadCourseMaterial({ ...input, editId: id, title: 'Plants and leaves' });
  assert.ok('item' in updated);
  assert.equal(updated.item.submissions?.length, 2);
  const config = { store, teacher, materialId: id, studentId: 'a', engineMode: 'builtin_only' as const };
  const report = await runTeacherAssignmentAnalysis({ ...config, mode: 'assignment_check' });
  assert.match(report.findings[0].title, /100%.*10%/);
  assert.match(report.highlightedPassages[0].sourceRef || '', /b$/);
  assert.equal(report.findings.length, 5);
  assert.equal((await runTeacherAssignmentAnalysis({ ...config, mode: 'plagiarism_check' })).scoreValue, 100);
  assert.ok('error' in store.deleteCourseMaterial(id, other.id, false));
  assert.ok('ok' in store.deleteCourseMaterial(id, teacher.id, false));
});

test('paper edit and deletion belong to the author', () => {
  const { store, teacher, other } = setup();
  const p = store.upsertExamPaper({
    examId: 'example',
    title: 'Quiz',
    teacherId: teacher.id,
    teacherName: teacher.name,
    subjectName: 'Science',
    className: 'PG',
    instructions: 'Answer all',
    durationMinutes: 20,
    maxMarks: 10,
    sections: [],
  });
  assert.throws(() => store.upsertExamPaper({ ...p, teacherId: other.id }));
  store.upsertExamPaper({ ...p, title: 'Edited' });
  assert.equal(store.getExamPapers()[0].title, 'Edited');
  assert.equal(store.removePaper(p.id, other), false);
  assert.ok(store.removePaper(p.id, teacher));
});

test('A/B, numeric choices and written questions', () => {
  const result = parseQuestions(
    '1. Colour? A) Red B) Blue C) Green D) Pink\n2. Count?\n1) One\n2) Two\n3) Three\n4) Four\n3. Describe a tree.',
  );
  assert.deepEqual(
    result.map((q) => q.options.length),
    [4, 4, 0],
  );
  assert.equal(compare('not enough', []).percent, null);
});

import { splitLesson, computeExamGrade } from '../src/types/lesson';
import { convertVoiceTranscriptToBullets } from './hxaiService';

test('Voice commands and pauses retain decimals, order and Urdu points', async () => {
  const bullets = splitLesson('• Read 1.25 next Read the next chapter dot Practice\nReview');
  assert.deepEqual(bullets, ['Read 1.25', 'Read the next chapter', 'Practice', 'Review']);
  assert.deepEqual(splitLesson('سبق پڑھیں ڈاٹ سوال لکھیں'), ['سبق پڑھیں', 'سوال لکھیں']);
  const local = await convertVoiceTranscriptToBullets({
    transcript: bullets.join('\n'),
    engineMode: 'builtin_only',
  });
  assert.deepEqual(local.bullets, bullets);
  assert.equal(local.usedAi, false);
});

test('Add Result submits a PG row for review and publishes the same marks', () => {
  const { store, teacher } = setup();
  const grade = computeExamGrade(45, 50);
  assert.equal(grade, 'A+');
  const result = store.submitExamResult({
    examId: 'sample',
    examTitle: 'Final',
    teacherId: teacher.id,
    teacherName: teacher.name,
    className: 'PG',
    subjectName: 'English',
    maxMarks: 50,
    rows: [
      { className: 'PG', studentId: 'OS001', studentName: 'Sample', maxMarks: 50, obtainedMarks: 45, grade },
    ],
  });
  assert.equal(result.status, 'pending_approval');
  const approved = store.approveOrRejectExamResult({
    submissionId: result.id,
    action: 'approve',
    actorId: 'admin',
  });
  assert.ok(approved && 'status' in approved);
  assert.equal(approved.status, 'approved');
  assert.equal(approved.rows[0].obtainedMarks, 45);
});

test('Course audio retrieval preserves MP3 attachment bytes', () => {
  const { store, teacher, base } = setup();
  const bytes = Buffer.from('ID3 audio test');
  const upload = store.uploadCourseMaterial({
    ...base,
    materialType: 'photo',
    title: 'Reading aloud',
    pdfFileName: 'story.mp3',
    pdfDataUrl: 'data:audio/mpeg;base64,' + bytes.toString('base64'),
  });
  assert.ok('item' in upload);
  const file = store.getCourseMaterialFile(upload.item.id, teacher, true);
  assert.ok('buffer' in file);
  assert.equal(file.mimeType, 'audio/mpeg');
  assert.deepEqual(file.buffer, bytes);
});

test('Voice chooses an available Gemini text model and keeps separate translated points', async () => {
  const before = process.env.GEMINI_API_KEY;
  const model = process.env.HXAI_TEACHER_MODEL;
  const fetchBefore = globalThis.fetch;
  const urls: string[] = [];
  try {
    process.env.GEMINI_API_KEY = 'local-test-only';
    delete process.env.HXAI_TEACHER_MODEL;
    globalThis.fetch = async (input) => {
      const url = String(input instanceof Request ? input.url : input);
      urls.push(url);
      if (!url.includes('generateContent'))
        return Response.json({
          models: [{ name: 'models/gemini-9.0-flash', supportedGenerationMethods: ['generateContent'] }],
        });
      const text = JSON.stringify({
        chapterOrTopic: 'Reading',
        title: 'Reading practice',
        bullets: ['Read the book.', 'Answer the questions.'],
      });
      return Response.json({
        candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' }],
      });
    };
    const result = await convertVoiceTranscriptToBullets({
      transcript: 'کتاب پڑھیں\nسوالوں کے جواب دیں',
      lang: 'en-US',
    });
    assert.equal(result.usedAi, true);
    assert.deepEqual(result.bullets, ['Read the book.', 'Answer the questions.']);
    assert.ok(urls.some((url) => url.includes('gemini-9.0-flash:generateContent')));
  } finally {
    globalThis.fetch = fetchBefore;
    if (before === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = before;
    if (model !== undefined) process.env.HXAI_TEACHER_MODEL = model;
  }
});

import { lessonPoints } from '../src/portal/lesson';
import { extractMarksFromSheetImageOrText } from './hxaiService';
import { getTodayDateKey } from '../src/types/markit';
import { MarkItMultiTenantManager } from './multiTenant';

test('bilingual diary keeps the order and does not invent unknown topics', () => {
  const speech = [
    'Aaj humne padha hai ki multiplication kaise karte hain subtraction kaise karte hain aur addition vagaira kaise karte hain theek hai',
  ];
  assert.deepEqual(lessonPoints(speech, true), [
    'Today we learned about multiplication.',
    'Today we learned about subtraction.',
    'Today we learned about addition.',
  ]);
  assert.equal(lessonPoints(speech, false)?.length, 3);
  assert.equal(lessonPoints(['aaj multiplication exercise 4.5 karna'], true), null);
});
test('marks match exact names and leave ambiguous names for review', async () => {
  const rosterStudents = [
    { id: 'S001', name: 'Ali Raza' },
    { id: 'S002', name: 'Hamza Ali' },
    { id: 'S003', name: 'Hamza Khan' },
  ];
  const { rows } = await extractMarksFromSheetImageOrText({
    className: 'PG',
    subjectName: 'Maths',
    maxMarks: 100,
    rosterStudents,
    rawText: 'Ali Raza - 84.5\nHamza - 65\nS003 Hamza Khan 87',
  });
  assert.deepEqual(
    rows.map((r) => r.studentId),
    ['S001', 'ROW-2', 'S003'],
  );
  assert.equal(rows[0].obtainedMarks, 84.5);
});
test('approval marks attendance and retry does not repeat the decision', () => {
  const { store, teacher } = setup();
  const student = store.getUsers().find((u) => u.role === 'student' && u.className === 'PG')!;
  const today = getTodayDateKey();
  const res = store.submitStudentLeave(student, {
    type: 'Sick',
    fromDate: today,
    toDate: today,
    reason: 'Medical appointment',
  });
  assert.ok('leaveRequest' in res);
  const id = res.leaveRequest.id;
  assert.equal(store.updateLeaveStatus(id, 'Approved', teacher.id)?.status, 'Approved');
  assert.equal(store.updateLeaveStatus(id, 'Approved', teacher.id)?.status, 'Approved');
  assert.equal(store.updateLeaveStatus(id, 'Rejected', teacher.id), null);
  assert.equal(
    store
      .getClassesForDate(today)
      .flatMap((c) => c.students)
      .find((s) => s.id === student.id)?.status,
    'L',
  );
});
test('storage caps use bytes and survive reload', () => {
  const db = new Map<string, string>();
  const options = {
    persistence: {
      loadRaw: () => null,
      saveRaw: () => {},
      loadKey: (k: string) => db.get(k) ?? null,
      saveKey: (k: string, v: string) => db.set(k, v),
    },
  };
  const mgr = new MarkItMultiTenantManager(options);
  assert.ok(mgr.setStorageLimit('total', 12));
  assert.equal(new MarkItMultiTenantManager(options).storageOverview().capacity, 12 * 1048576);
  assert.throws(
    () => mgr['writeSchool']('example', 'blob:example:1', 'x'.repeat(13 * 1048576)),
    /Storage limit/,
  );
  assert.ok(!db.has('blob:example:1'));
});
import { checkChoices } from '../src/portal/assessment';
import { translateDiary } from './translation';
test('exam key refuses unreadable choices, duplicates and gaps', () => {
  assert.match(checkChoices('1. A\n2. C', '1. A\n2. B', 1.5), /1.5 \/ 3/);
  assert.match(checkChoices('1. A\n2. C', '1. A', 1), /No total/);
  assert.throws(() => checkChoices('1 A', '1 A\n1 B', 1));
  assert.throws(() => checkChoices('1 A', '1 ? ', 1));
});
test('teacher response uses IDs only after approval and never saves the marks sheet', async () => {
  const { store, teacher } = setup();
  const student = store.getUsers().find((u) => u.role === 'student' && u.className === 'PG')!;
  const rosterStudents = [{ id: student.id, name: student.name, nickname: 'Sunny' }];
  const options = { className: 'PG', subjectName: 'English', maxMarks: 100, rosterStudents };
  for (const rawText of ['Sunny - 90', student.id + ' - 90']) {
    const { rows } = await extractMarksFromSheetImageOrText({ ...options, rawText });
    assert.equal(rows[0].studentId, student.id);
  }
  const { rows } = await extractMarksFromSheetImageOrText({ ...options, rawText: 'Sunny - 90' });
  const submission = store.submitExamResult({
    ...options,
    examId: 'custom',
    examTitle: 'English test',
    teacherId: teacher.id,
    teacherName: teacher.name,
    rows,
    ocrSourceImageUrl: 'discard',
  });
  assert.equal(submission.ocrSourceImageUrl, undefined);
  assert.equal(store.getApprovedResultsForStudent(student).length, 0);
  store.approveOrRejectExamResult({ submissionId: submission.id, action: 'approve', actorId: 'admin' });
  assert.equal(store.getApprovedResultsForStudent(student)[0].rows[0].obtainedMarks, 90);
  assert.equal(store.getApprovedResultsForStudent({ ...student, id: 'another' }).length, 0);
});
test('reference-only quiz does not borrow unrelated school material', async () => {
  const { store, teacher, base } = setup();
  const q = await runTeacherQuizBuilder({
    store,
    teacher,
    subjectId: base.subjectClassId,
    instruction: '2 hard MCQs',
    referenceText: 'Water freezes at zero degrees. Water boils at one hundred degrees.',
    engineMode: 'builtin_only',
  });
  assert.equal(q.questions.length, 2);
  assert.match(JSON.stringify(q.questions), /freezes/);
});
test('translation checks number preservation and output script', async () => {
  const call = (response: string) =>
    translateDiary(async () => ({ response }), 'آج ہم نے سبق 4 پڑھایا', false);
  assert.equal((await call('["Today we studied lesson 4."]'))?.[0], 'Today we studied lesson 4.');
  assert.equal(await call('["Aaj humne lesson 4 parhaya."]'), undefined);
  assert.equal(await call('["Today we studied lesson 5."]'), undefined);
});

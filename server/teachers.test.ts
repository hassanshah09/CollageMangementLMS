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

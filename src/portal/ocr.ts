import type { ExamMarkRow } from '../types/markit';

export async function readPhoto(src: string) {
  const { createWorker } = await import('tesseract.js');
  const root = location.origin + '/ocr/';
  const worker = await createWorker(['eng', 'urd'], 1, {
    workerPath: root + 'worker.min.js',
    corePath: root + 'tesseract-core-lstm.wasm.js',
    langPath: root,
    workerBlobURL: false,
  });
  try {
    let { data } = await worker.recognize(src);
    if (data.confidence < 65 || !data.text.trim()) {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement('canvas');
      const scale = Math.min(2, 2200 / Math.max(img.width, img.height));
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.filter = 'grayscale(100%) contrast(155%)';
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const second = (await worker.recognize(canvas)).data;
      if (second.text.trim() && second.confidence > data.confidence) data = second;
    }
    if (!data.text.trim() || data.confidence < 45)
      throw Error('Unclear text. Try a sharper image or enter the text manually.');
    return data.text.trim();
  } finally {
    await worker.terminate();
  }
}
export function downloadMarks(rows: ExamMarkRow[], school: string, title: string) {
  const table = document.createElement('table');
  table.border = '1';
  const add = (values: (string | number)[]) => {
    const row = table.insertRow();
    for (const v of values) row.insertCell().textContent = String(v);
  };
  add([school, title, 'Draft', 'Check names and IDs']);
  add(['Class', 'Student ID', 'Name', 'Marks', 'Maximum', 'Grade']);
  for (const r of rows) add([r.className, r.studentId, r.studentName, r.obtainedMarks, r.maxMarks, r.grade]);
  const a = document.createElement('a');
  a.download = 'MarkIt-marks.doc';
  a.href = URL.createObjectURL(
    new Blob(
      [
        '<html><meta charset="utf-8"><style>table{border-collapse:collapse;font:11pt Arial}td{padding:8px}tr:first-child{background:#17306e;color:white}</style>' +
          table.outerHTML +
          '</html>',
      ],
      { type: 'application/msword' },
    ),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}

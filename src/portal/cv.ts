export async function extract(file: File, first=1,last=8) {
  if (/\.txt$/i.test(file.name)) return file.text();
  const data = new Uint8Array(await file.arrayBuffer());
  if (/\.docx$/i.test(file.name)) {
    const { unzipSync, strFromU8 } = await import('fflate');
    const xml = unzipSync(data, {
      filter: (f) => f.name === 'word/document.xml' && f.originalSize < 4000000,
    })['word/document.xml'];
    const doc = new DOMParser().parseFromString(strFromU8(xml), 'application/xml');
    return Array.from(doc.getElementsByTagNameNS('*', 'p'), (p) => p.textContent).join('\n');
  }
  const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdf.GlobalWorkerOptions.workerSrc = (
    await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')
  ).default;
  const task = pdf.getDocument({ data, isEvalSupported: false });
  try {
    const doc = await task.promise;
    let text = '';
    if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last<first||first>doc.numPages||last-first>=20)throw Error('Choose a valid range of up to 20 pages.');
    for (let i = first; i <= Math.min(last, doc.numPages); i++) {
      const page = await doc.getPage(i);
      for (const item of (await page.getTextContent()).items)
        if ('str' in item) text += item.str + (item.hasEOL ? '\n' : ' ');
      text += '\n';
    }
    return text;
  } finally {
    await task.destroy();
  }
}
export function detect(raw: string) {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const dob = raw.match(/(?:date of birth|dob|birth date)\s*[:\-]?\s*(\d{1,4})[./-](\d\d?)[./-](\d{1,4})/i);
  const pick = (re: RegExp) =>
    lines
      .filter((l) => re.test(l))
      .slice(0, 8)
      .join('\n');
  return {
    qualification: pick(
      /\b(Ph\.?D|M\.?Phil|M\.?Sc|B\.?Sc|B\.?Ed|M\.?Ed|MBA|BS|MS|MA|BA|BBA|Bachelor|Master|Diploma|Matric|FSc|Intermediate|Qualifications?)\b/i,
    ).slice(0, 1200),
    history: pick(/\b(university|college|institute|school|academy)\b/i).slice(0, 2000),
    city: raw.match(/\bcity\s*:\s*([^\n,]+)/i)?.[1],
    address: raw.match(/\baddress\s*:\s*([^\n]+)/i)?.[1],
    dob: dob
      ? [
          dob[1].length === 4 ? dob[1] : dob[3],
          dob[2].padStart(2, '0'),
          (dob[1].length === 4 ? dob[3] : dob[1]).padStart(2, '0'),
        ].join('-')
      : '',
  };
}
export async function readCV(file: File) {
  return detect(await extract(file));
}

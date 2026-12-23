export function splitLesson(raw: string) {
  return raw
    .replace(
      /\b(?:next(?!\s+(?:week|day|chapter|lesson|class|time|page|month|year))|dot)\b|نیکسٹ|ڈاٹ|اگلا نکتہ/gi,
      '\n',
    )
    .replace(
      /(?:^|\s)(?:point\s*(?:number|no\.?)?\s*\d+|(?:نکتہ|پوائنٹ)\s*نمبر\s*[\d۰-۹]+)\s*[:.\-]?\s*/gi,
      '\n',
    )
    .split(/[\n;•۔]+|(?<=[.!?])\s+(?=[A-Z])/)
    .map((line) => line.replace(/^\s*[-*•]?\s*/, '').trim())
    .filter((line) => line && !/^[.,!?]+$/.test(line));
}

export function computeExamGrade(obtained: number, maxMarks: number) {
  const pct = (100 * Math.max(0, obtained)) / Math.max(1, maxMarks);
  return ['A+', 'A', 'B', 'C', 'D', 'E', 'F'][[90, 80, 70, 60, 50, 40, 0].findIndex((n) => pct >= n)] || 'F';
}

// Offline vocabulary is deliberately limited to unambiguous lesson summaries.
const terms: [RegExp, string, string][] = [
  [/multiplication|multiply|ضرب|ملٹی پل[ائی]+کیشن/gi, 'multiplication', 'ضرب'],
  [/subtraction|subtract|تفریق|سبٹریکشن/gi, 'subtraction', 'تفریق'],
  [/addition|جمع|ایڈیشن/gi, 'addition', 'جمع'],
  [/division|divide|تقسیم|ڈویژن/gi, 'division', 'تقسیم'],
  [/fractions?|کسور/gi, 'fractions', 'کسور'],
  [/photosynthesis|ضیائی تالیف/gi, 'photosynthesis', 'ضیائی تالیف'],
  [/nouns?|اسم/gi, 'nouns', 'اسم'],
  [/verbs?|فعل/gi, 'verbs', 'فعل'],
  [/algebra|الجبرا/gi, 'algebra', 'الجبرا'],
];
export function lessonPoints(lines: string[], english: boolean) {
  const out: string[] = [];
  for (const line of lines) {
    const matches = terms
      .flatMap(([re, en, ur]) => Array.from(line.matchAll(re), (m) => ({ at: m.index!, en, ur })))
      .sort((a, b) => a.at - b.at);
    const extra = terms
      .reduce((s, [re]) => s.replace(re, ' '), line)
      .split(/[\s,،.!؟۔•]+/)
      .filter(Boolean);
    if (
      matches.length &&
      extra.every((w) =>
        /^(aaj|aj|hum|ham|ne|humne|hamne|padha|parha|padhaya|parhaya|padhaya|padaya|hai|hain|ki|ka|ke|aur|or|kaise|kesay|karte|karty|karna|vagaira|waghera|seekha|theek|today|students|we|studied|learned|and|about|طلبہ|کے|بارے|میں|آج|ہم|نے|پڑھایا|پڑھا|ہے|ہیں|کہ|کا|کی|اور|کیسے|کرتے|وغیرہ|ٹھیک|کرنا|سیکھا)$/i.test(
          w,
        ),
      )
    ) {
      for (const m of matches)
        out.push(
          english ? 'Today we learned about ' + m.en + '.' : 'طلبہ نے ' + m.ur + ' کے بارے میں سیکھا۔',
        );
    } else if (
      english &&
      /^[a-z]/i.test(line) &&
      !/[^\x00-\x7f]|\b(aaj|padhaya|parhaya|hum|humne|kal|mein|hai|hain|karna|kaise|kiya|parha|aur|ne|ki|ko|ka|ke|karo|karen|bachon)\b/i.test(
        line,
      )
    )
      out.push(line[0].toUpperCase() + line.slice(1));
    else if (!english && /[\u0600-\u06ff]/.test(line) && !/[a-z\u0900-\u097f]/i.test(line)) out.push(line);
    else return null;
  }
  return out.length <= 20 ? out : null;
}
export async function translateLesson(lines: string[], english: boolean) {
  const local = lessonPoints(lines, english);
  if (local) return local;
  const api = (globalThis as any).Translator;
  if (!api || lines.some((l) => /[\u0900-\u097f]/.test(l))) return null;
  const opts = { sourceLanguage: english ? 'ur' : 'en', targetLanguage: english ? 'en' : 'ur' };
  if (lines.some((l) => english !== /[\u0600-\u06ff]/.test(l))) return null;
  try {
    if ((await api.availability(opts)) === 'unavailable') return null;
    const translator = await api.create(opts);
    try {
      const result: string[] = [];
      for (const line of lines) result.push(await translator.translate(line));
      return result.every(
        (l) => l.trim() && !/[\u0900-\u097f]/.test(l) && english !== /[\u0600-\u06ff]/.test(l),
      )
        ? result
        : null;
    } finally {
      translator.destroy();
    }
  } catch {
    return null;
  }
}

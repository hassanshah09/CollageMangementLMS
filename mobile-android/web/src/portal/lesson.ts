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
        /^(aaj|aj|hum|ham|ne|humne|hamne|padha|parha|padhaya|parhaya|padaya|hai|hain|ki|ka|ke|aur|or|kaise|kesay|karte|karty|karna|vagaira|waghera|seekha|theek|today|students|we|studied|learned|and|about|طلبہ|کے|بارے|میں|آج|ہم|نے|پڑھایا|پڑھا|ہے|ہیں|کہ|کا|کی|اور|کیسے|کرتے|وغیرہ|ٹھیک|کرنا|سیکھا)$/i.test(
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

export interface ExtractedDiaryResult {
  hasDiary: boolean;
  diaryBullets: string[];
  diaryText: string;
  lessonBullets: string[];
  lessonText: string;
  isPureDiary: boolean;
}

const DIARY_INLINE_CUE_RE =
  /(?:^|[\s،,.!؟۔\-•:])(?:today['’]?s?\s+diar(?:y|ies)|todays\s+diar(?:y|ies)|daily\s+diar(?:y|ies)|class\s+diar(?:y|ies)|diar(?:y|ies)\s+(?:for|of)\s+today|home\s*work|hw|diar(?:y|ies)|aaj\s+ki\s+diar(?:y|ies)|aj\s+ki\s+diar(?:y|ies)|aaj\s+ka\s+kaam|aj\s+ka\s+kaam|ghar\s+ka\s+kaam|آج\s+کی\s+ڈائری(?:ز)?|ڈائری(?:ز)?|آج\s+کا\s+کام|ہوم\s+ورک|گھر\s+کا\s+کام)\b\s*[:\-–،.]*\s*/i;

const DIARY_MARKER_LINE_RE =
  /^(?:today['’]?s?\s+diar(?:y|ies)|todays\s+diar(?:y|ies)|daily\s+diar(?:y|ies)|class\s+diar(?:y|ies)|diar(?:y|ies)\s+(?:for|of)\s+today|home\s*work|hw|diar(?:y|ies)|aaj\s+ki\s+diar(?:y|ies)|aj\s+ki\s+diar(?:y|ies)|aaj\s+ka\s+kaam|aj\s+ka\s+kaam|ghar\s+ka\s+kaam|آج\s+کی\s+ڈائری(?:ز)?|ڈائری(?:ز)?|آج\s+کا\s+کام|ہوم\s+ورک|گھر\s+کا\s+کام)\s*[:\-–،.]*\s*(.*)$/i;

const LESSON_TAUGHT_LEAD_RE =
  /^(?:aaj\s+hum(?:ne)?\s+(?:parh|padh|parha|padha|parhaya|padhaya)|today\s+we\s+(?:studied|learned|covered|taught)|آج\s+ہم\s+نے\s+(?:پڑھا|پڑھایا|سیکھا))/i;

const TASK_VERB_HINT_RE =
  /\b(?:learn|memorize|write|revise|complete|solve|do|practice|read|draw|bring|prepare|page\s*\d+|ex(?:ercise)?\s*\d+|q\s*\d+|yaad|likh|kar(?:na|ni|ne|o|en)|parhna|حل|یاد|لکھ|تیار|صفحہ|مشق|سوال)\b/i;

export function extractDiaryFromLessonContent(
  text?: string,
  bullets?: string[],
  explicitDiaryMode = false
): ExtractedDiaryResult {
  const cleanBullets = Array.isArray(bullets)
    ? bullets.map((b) => String(b || '').trim().replace(/^[•\-\*]\s*/, '')).filter(Boolean)
    : [];
  const rawLines =
    cleanBullets.length > 0
      ? cleanBullets
      : String(text || '')
          .split(/\r?\n|[۔]+/)
          .map((l) => l.trim().replace(/^[•\-\*\d.)]+\s*/, ''))
          .filter(Boolean);

  if (rawLines.length === 0) {
    return {
      hasDiary: false,
      diaryBullets: [],
      diaryText: '',
      lessonBullets: [],
      lessonText: '',
      isPureDiary: false,
    };
  }

  const diaryBullets: string[] = [];
  const lessonBullets: string[] = [];
  let inDiarySection = explicitDiaryMode;

  for (const line of rawLines) {
    const markerMatch = DIARY_MARKER_LINE_RE.exec(line);
    if (markerMatch) {
      inDiarySection = true;
      const tail = (markerMatch[1] || '').trim();
      if (tail) diaryBullets.push(tail);
      continue;
    }

    const cueMatch = DIARY_INLINE_CUE_RE.exec(line);
    if (cueMatch && typeof cueMatch.index === 'number') {
      inDiarySection = true;
      const before = line
        .slice(0, cueMatch.index)
        .trim()
        .replace(/[،,;:\-–]+$/, '')
        .replace(/\b(?:and|aur|or|phir|plus|that|is)\s*$/i, '')
        .replace(/(?:اور|پھر)\s*$/, '')
        .trim();
      const after = line.slice(cueMatch.index + cueMatch[0].length).trim();
      if (before && LESSON_TAUGHT_LEAD_RE.test(before)) {
        lessonBullets.push(before);
      } else if (before && !explicitDiaryMode) {
        lessonBullets.push(before);
      }
      if (after) diaryBullets.push(after);
      continue;
    }

    if (inDiarySection) {
      diaryBullets.push(line);
    } else if (TASK_VERB_HINT_RE.test(line) && LESSON_TAUGHT_LEAD_RE.test(rawLines.join(' '))) {
      diaryBullets.push(line);
    } else {
      lessonBullets.push(line);
    }
  }

  if (explicitDiaryMode && diaryBullets.length === 0 && lessonBullets.length > 0) {
    diaryBullets.push(...lessonBullets.splice(0, lessonBullets.length));
  }

  const hasDiary = diaryBullets.length > 0;
  const isPureDiary = hasDiary && lessonBullets.length === 0;

  return {
    hasDiary,
    diaryBullets,
    diaryText: diaryBullets.map((b) => `• ${b}`).join('\n'),
    lessonBullets,
    lessonText: lessonBullets.map((b) => `• ${b}`).join('\n'),
    isPureDiary,
  };
}

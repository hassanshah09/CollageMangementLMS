import type { ProvisionedUser } from '../types/markit';

const URDU_DIGIT_MAP: Record<string, string> = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};

const SPOKEN_NUMBER_WORDS: Record<string, string> = {
  zero: '0', oh: '0', o: '0', sifar: '0',
  one: '1', ek: '1', aik: '1',
  two: '2', do: '2',
  three: '3', teen: '3',
  four: '4', char: '4',
  five: '5', paanch: '5', panch: '5',
  six: '6', che: '6', chhe: '6',
  seven: '7', saat: '7',
  eight: '8', aath: '8',
  nine: '9', no: '9', nau: '9',
};

// Lightweight phonetic Urdu->Latin transliteration so spoken Urdu names like "حمزہ علی" match "Hamza Ali"
const URDU_CHAR_MAP: Record<string, string> = {
  'ا': 'a', 'آ': 'aa', 'ب': 'b', 'پ': 'p', 'ت': 't', 'ٹ': 't', 'ث': 's',
  'ج': 'j', 'چ': 'ch', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ڈ': 'd', 'ذ': 'z',
  'ر': 'r', 'ڑ': 'r', 'ز': 'z', 'ژ': 'zh', 'س': 's', 'ش': 'sh', 'ص': 's',
  'ض': 'z', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q',
  'ک': 'k', 'ك': 'k', 'گ': 'g', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ں': 'n',
  'و': 'o', 'ہ': 'h', 'ھ': 'h', 'ة': 'h', 'ۂ': 'h', 'ء': '', 'ی': 'i',
  'ي': 'i', 'ے': 'e', 'ئ': 'i', 'ؤ': 'o', 'ً': '', 'ٌ': '', 'ٍ': '',
  'َ': '', 'ُ': '', 'ِ': '', 'ّ': '', 'ْ': '', 'ٰ': 'a',
};

export function normalizeDigits(input: string): string {
  return String(input || '').replace(/[۰-۹٠-٩]/g, (ch) => URDU_DIGIT_MAP[ch] ?? ch);
}

export function transliterateUrduToLatin(input: string): string {
  if (!/[\u0600-\u06FF]/.test(input)) return input;
  let out = '';
  for (const ch of input) {
    out += ch in URDU_CHAR_MAP ? URDU_CHAR_MAP[ch] : ch;
  }
  return out;
}

function normalizeText(s: string): string {
  return transliterateUrduToLatin(normalizeDigits(s))
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Collapse spoken school ID codes like "S O S zero zero one" or "A S 3 0 1" → "SOS001" / "AS301" */
export function extractSpokenUserId(raw: string): string | null {
  const cleaned = normalizeDigits(raw)
    .replace(/\b(marks?|number|numbers|score|out\s+of|id|roll|student|teacher|نمبر|مارکس|آئی ڈی)\b/gi, ' ')
    .trim();

  // Direct attached/hyphenated ID pattern like AS001, SOS301, PS-104, MS12
  const attached = cleaned.match(/\b([a-zA-Z]{1,4})-?(\d{1,5})\b/);
  if (attached) return `${attached[1]}${attached[2]}`.toUpperCase();

  // Spaced single letters + spoken/numeric digits: "s o s zero zero one" or "a s 3 0 1"
  const tokens = cleaned.toLowerCase().split(/\s+/).filter(Boolean);
  let letters = '';
  let digits = '';
  for (const tok of tokens) {
    if (!digits && /^[a-z]$/.test(tok)) {
      letters += tok;
    } else if (letters && /^\d+$/.test(tok)) {
      digits += tok;
    } else if (letters && tok in SPOKEN_NUMBER_WORDS) {
      digits += SPOKEN_NUMBER_WORDS[tok];
    } else if (letters && digits) {
      break;
    }
  }
  if (letters.length >= 2 && letters.length <= 4 && digits.length >= 1) {
    return `${letters}${digits}`.toUpperCase();
  }
  return null;
}

function consonantSkeleton(s: string): string {
  return s.replace(/[aeiouy]+/g, '').replace(/h\b/g, '').replace(/(.)\1+/g, '$1').trim();
}

function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (b.includes(a) || a.includes(b)) return Math.min(0.92, Math.min(a.length, b.length) / Math.max(a.length, b.length) + 0.25);
  // Token overlap + vowel-less skeleton match (essential for Urdu script -> English names like حمزہ علی <-> Hamza Ali)
  const at = a.split(' ').filter(Boolean);
  const bt = b.split(' ').filter(Boolean);
  const atSk = at.map(consonantSkeleton);
  const btSk = bt.map(consonantSkeleton);
  let hits = 0;
  for (let i = 0; i < at.length; i++) {
    const t = at[i];
    const sk = atSk[i];
    if (
      bt.some((x, j) =>
        x === t ||
        (t.length >= 3 && (x.startsWith(t) || t.startsWith(x))) ||
        (sk.length >= 2 && (btSk[j] === sk || btSk[j].startsWith(sk) || sk.startsWith(btSk[j])))
      )
    ) {
      hits++;
    }
  }
  if (hits > 0) return Math.max(0.7, hits / Math.max(at.length, bt.length));
  // Simple edit-distance fallback for close phonetic spelling (e.g. hmza vs hamza)
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  const maxLen = Math.max(a.length, b.length);
  return maxLen ? Math.max(0, 1 - dp[a.length][b.length] / maxLen) : 0;
}

export interface VoiceMarkCandidate {
  student: ProvisionedUser;
  score: number;
  reason: string;
}

export interface ParsedVoiceMarkEntry {
  raw: string;
  query: string;
  marks: number | null;
  bestMatch: ProvisionedUser | null;
  candidates: VoiceMarkCandidate[];
  error?: string;
}

export function matchStudentsInClass(
  query: string,
  students: ProvisionedUser[],
  className?: string
): VoiceMarkCandidate[] {
  const cleanClass = String(className || '').trim().toLowerCase();
  const inClass = cleanClass
    ? students.filter((u) => u.role === 'student' && (u.className || '').toLowerCase() === cleanClass)
    : students.filter((u) => u.role === 'student');
  const pool = inClass.length ? inClass : students.filter((u) => u.role === 'student');

  const spokenId = extractSpokenUserId(query);
  const normQuery = normalizeText(query);
  const normQueryTight = normQuery.replace(/\s+/g, '');

  const scored: VoiceMarkCandidate[] = [];
  for (const stu of pool) {
    const idLower = stu.id.toLowerCase();
    const idDigits = idLower.replace(/\D+/g, '');
    let score = 0;
    let reason = '';

    if (spokenId && idLower === spokenId.toLowerCase()) {
      score = 1.0;
      reason = 'Exact Login ID';
    } else if (normQueryTight && idLower === normQueryTight) {
      score = 1.0;
      reason = 'Exact Login ID';
    } else if (spokenId && idDigits && spokenId.replace(/\D+/g, '') === idDigits && spokenId.replace(/\D+/g, '').length >= 1) {
      score = 0.88;
      reason = 'Matching ID number';
    } else {
      const nameNorm = normalizeText(stu.name || '');
      const nickNorm = normalizeText(stu.nickname || '');
      const nameScore = similarity(normQuery, nameNorm);
      const nickScore = nickNorm ? similarity(normQuery, nickNorm) : 0;
      const best = Math.max(nameScore, nickScore);
      if (best >= 0.42) {
        score = best;
        reason = nickScore > nameScore ? 'Nickname match' : 'Name match';
      }
    }
    if (score > 0) scored.push({ student: stu, score, reason });
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, 5);
}

/** Parse one or multiple spoken segments such as "Hamza Ali 30 marks, AS301 28, حمزہ علی ۲۵" */
export function parseVoiceMarksSpeech(
  rawSpeech: string,
  directory: ProvisionedUser[],
  className: string,
  maxMarks: number
): ParsedVoiceMarkEntry[] {
  const normalized = normalizeDigits(rawSpeech)
    .replace(/\b(aur|and|next|agla|پھر|اور|اگلا)\b/gi, ',')
    .trim();
  if (!normalized) return [];

  const segments = normalized
    .split(/[,;\n۔]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const results: ParsedVoiceMarkEntry[] = [];
  for (const seg of segments) {
    // Extract trailing number as marks (after stripping trailing "marks"/"number"/"نمبر")
    const stripped = seg
      .replace(/\b(marks?|number|numbers|score|points?|got|obtained|نمبر|مارکس)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const numMatch = stripped.match(/^(.*?)(\d+(?:\.\d+)?)$/);
    let query = stripped;
    let marks: number | null = null;
    if (numMatch) {
      query = numMatch[1].replace(/[-:–—=]+$/g, '').trim();
      marks = Number(numMatch[2]);
    } else {
      // Fallback: check leading number followed by name
      const lead = stripped.match(/^(\d+(?:\.\d+)?)\s+(.*)$/);
      if (lead) {
        marks = Number(lead[1]);
        query = lead[2].trim();
      }
    }
    const candidates = query ? matchStudentsInClass(query, directory, className) : [];
    const bestMatch = candidates.length > 0 && candidates[0].score >= 0.65 ? candidates[0].student : null;
    let error: string | undefined;
    if (marks === null || !Number.isFinite(marks)) {
      error = 'Marks number not heard.';
    } else if (marks < 0 || marks > maxMarks) {
      error = `Marks (${marks}) out of range 0–${maxMarks}.`;
    } else if (!bestMatch && candidates.length === 0) {
      error = `No student matched "${query}" in ${className || 'class'}.`;
    }
    results.push({ raw: seg, query, marks, bestMatch, candidates, error });
  }
  return results;
}

export function renderVoiceMarksPanelHtml(className: string): string {
  return `<div class="rounded-2xl border-2 border-[#081A42]/20 dark:border-[#FFBA05]/40 bg-[#081A42]/5 dark:bg-[#0B1F4B]/50 p-4 space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h4 class="font-display text-sm font-extrabold text-[#081A42] dark:text-[#FFBA05]">Voice Marks Entry (English &amp; Urdu)</h4>
        <p class="text-[11px] text-slate-600 dark:text-slate-300">Speak student Name, Nickname, or ID + Marks — e.g. <strong>&ldquo;Hamza Ali 30 marks&rdquo;</strong>, <strong>&ldquo;AS301 28&rdquo;</strong>, or <strong>&ldquo;حمزہ علی 30&rdquo;</strong>. Automatically finds the matching ID in ${className ? className.replace(/</g, '&lt;') : 'this class'}.</p>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <select id="voice-marks-lang" class="h-9 px-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold">
          <option value="en-US">English Mic</option>
          <option value="ur-PK">Urdu Mic (اردو)</option>
        </select>
        <button type="button" id="voice-marks-btn" class="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm">
          🎙️ Speak Marks
        </button>
      </div>
    </div>
    <div class="flex flex-wrap gap-2">
      <input id="voice-marks-input" type="text" placeholder='Or type / edit spoken line: "Hamza Ali 30, SOS001 28, حمزہ علی 25"' class="flex-1 min-w-[200px] h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs">
      <button type="button" id="voice-marks-match-btn" class="h-10 px-4 rounded-xl bg-[#081A42] hover:bg-[#0B1F4B] text-white text-xs font-bold cursor-pointer">Find &amp; Add to List</button>
    </div>
    <div id="voice-marks-results" class="space-y-2 text-xs"></div>
  </div>`;
}

import type { HxAITeacherAnalysisResult as Review } from '../src/types/markit';

type Source = { label: string; text: string };
const tokens = (s: string) => Array.from(s.matchAll(/[\p{L}\p{M}\p{N}]+/gu));
const norm = (s: string) => s.normalize('NFKC').toLowerCase();
export function compare(text: string, sources: Source[]) {
  const original = tokens(text);
  const words = original.map((t) => norm(t[0]));
  const width = 5;
  const index = new Map<string, number[]>();
  for (let i = 0; i <= words.length - width; i++) {
    const key = words.slice(i, i + width).join(' ');
    const positions = index.get(key) || [];
    positions.push(i);
    index.set(key, positions);
  }
  const hits = new Set<number>();
  const passages: Review['highlightedPassages'] = [];
  let checked = 0;
  for (const source of sources) {
    const other = tokens(source.text).map((t) => norm(t[0]));
    if (other.length < width) continue;
    checked++;
    const matches = new Set<number>();
    for (let i = 0; i <= other.length - width; i++) {
      const key = other.slice(i, i + width).join(' ');
      for (const pos of index.get(key) || []) {
        for (let j = pos; j < pos + width; j++) {
          hits.add(j);
          matches.add(j);
        }
      }
      index.delete(key);
    }
    for (let i = 0; i < words.length && passages.length < 12; i++) {
      if (!matches.has(i)) continue;
      const start = i;
      while (matches.has(i + 1)) i++;
      passages.push({
        excerpt: text.slice(original[start].index, original[i].index! + original[i][0].length).slice(0, 450),
        sourceRef: source.label,
        note: 'Matching wording. Check quotation and attribution.',
      });
    }
  }
  return {
    percent: checked && words.length >= width ? Math.round((100 * hits.size) / words.length) : null,
    passages,
    checked,
  };
}

export function explain(
  report: Review,
  text: string,
  topic: string,
  sources: Source[],
  limit: number,
  aiLimit: number,
  missing: number,
) {
  const { percent, checked, passages } = compare(text, sources);
  const words = tokens(text).map((t) => norm(t[0]));
  const unique = new Set(words);
  const keywords = [
    ...new Set(
      tokens(topic)
        .map((t) => norm(t[0]))
        .filter(
          (w) =>
            w.length >= 3 &&
            !/^(the|and|for|how|what|with|from|this|your|write|explain|about|assignment|describe|give|using|are|class|chapter|کیوں|اور)$/.test(
              w,
            ),
        ),
    ),
  ].slice(0, 12);
  const absent = keywords.filter((k) => !unique.has(k));
  const signals = text
    .split(/(?<=[.!?۔])\s+|\n+/)
    .filter((s) =>
      /\b(as an ai|as a language model|delve into|in conclusion|it is important to note|it is worth noting|furthermore|moreover|crucial|tapestry|streamline|key takeaways|plays a vital role)\b/i.test(
        s,
      ),
    );
  const flags: Review['findings'] = [
    {
      title:
        percent === null
          ? 'Peer Overlap: No matching sequences'
          : `Peer Overlap: ${percent}% (${limit}% limit)`,
      detail:
        `${checked} class source(s) checked. ` +
        (percent === null
          ? 'No multi-word peer overlap detected.'
          : percent > limit
            ? 'Above similarity limit — review highlighted passages.'
            : 'Within acceptable similarity limit.') +
        (missing ? ` (${missing} unread attachment excluded.)` : ''),
      severity: percent !== null && percent > limit ? 'warning' : 'info',
    },
  ];

  // Preserve Gemini Vision or already-detailed structured AI analysis instead of wiping it out
  const hasRichReport = Boolean(report.usedGeminiVision) || (report.findings && report.findings.length >= 2);

  if (report.mode === 'assignment_check' && !hasRichReport) {
    const evidence =
      text.match(
        /\b(for example|because|therefore|such as|according to|evidence|example|thus)\b|مثال|کیونکہ|[=±×]|https?:\/\//gi,
      ) || [];
    const sentences = text.split(/[.!?؟۔\n]+/).filter((s) => s.trim());
    const rows: [string, number, number, string][] = [
      [
        'Topic coverage',
        35,
        keywords.length ? Math.round(35 * (1 - absent.length / keywords.length)) : 28,
        keywords.length
          ? 'Terms matched: ' +
            (keywords.filter((k) => unique.has(k)).join(', ') || 'general context') +
            (absent.length ? '. Missing focus terms: ' + absent.join(', ') : '. Strong topic alignment.')
          : 'General assignment evaluation.',
      ],
      [
        'Content & Accuracy',
        30,
        Math.min(30, Math.round(words.length / 3)),
        words.length + ' words analyzed for depth and explanation.',
      ],
      [
        'Evidence & Examples',
        20,
        Math.min(20, evidence.length * 8 + (words.length >= 30 ? 8 : 0)),
        evidence.length + ' supporting example/reasoning marker(s) found.',
      ],
      [
        'Clarity & Presentation',
        15,
        Math.min(15, 5 * sentences.length),
        sentences.length + ' structured sentence/line unit(s).',
      ],
    ];
    report.scoreLabel = 'Quality & Relevance Score';
    report.scoreValue = rows.reduce((n, r) => n + r[2], 0);
    report.summary =
      report.summary ||
      'Evaluated submission against topic "' +
        (topic || 'Assignment').slice(0, 140) +
        '". Review strengths and deduction reasons below before confirming marks.';
    report.findings = rows.map(([name, max, points, detail]) => ({
      title: `${name}: ${points}/${max}`,
      detail,
      severity: points < max * 0.6 ? 'warning' : 'info',
    }));
    report.wheelMetrics = rows.map(([label, max, earned], i) => ({
      label,
      earned,
      max,
      color: ['#2563eb', '#10b981', '#8b5cf6', '#f59e0b'][i],
    }));
  } else if (report.mode === 'plagiarism_check' && !report.usedGeminiVision) {
    const basePct = typeof percent === 'number' ? percent : report.scoreValue ?? 0;
    report.scoreLabel = 'Similarity Index';
    report.scoreValue = Math.max(report.scoreValue || 0, basePct);
    report.unavailable = false;
  }

  if (report.mode === 'ai_detection') {
    flags.push({
      title: 'AI Style Threshold · ' + aiLimit + '%',
      detail:
        report.scoreValue > aiLimit
          ? 'Review the highlighted writing patterns. These do not establish authorship.'
          : 'Below the review threshold. Authorship cannot be established from style.',
      severity: report.scoreValue > aiLimit ? 'warning' : 'info',
    });
  }

  report.findings = [...flags, ...(report.findings || [])].slice(0, 10);
  report.highlightedPassages = [
    ...passages,
    ...signals
      .slice(0, 4)
      .map((s) => ({ excerpt: s.slice(0, 350), note: 'Formulaic/AI-style phrasing detected' })),
    ...(report.highlightedPassages || []),
  ].slice(0, 10);
  report.disclaimer =
    report.disclaimer ||
    'AI insights and OCR extraction support teacher judgment. Confirm or adjust final marks with one click below.';
  return report;
}

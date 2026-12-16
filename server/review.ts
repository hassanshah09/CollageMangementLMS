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
      /\b(as an ai|as a language model|delve into|in conclusion|it is important to note|furthermore|moreover)\b/i.test(
        s,
      ),
    );
  const flags: Review['findings'] = [
    {
      title:
        percent === null ? 'Similarity unavailable' : percent + '% matching text · ' + limit + '% allowed',
      detail:
        checked +
        ' comparable class sources. ' +
        (percent === null
          ? 'Need five consecutive words and readable sources.'
          : percent > limit
            ? 'Above limit. Review the excerpts.'
            : 'Within limit.') +
        (missing ? ' ' + missing + ' unread attachment(s) excluded.' : ''),
      severity: percent !== null && percent > limit ? 'warning' : 'info',
    },
  ];
  if (report.mode === 'assignment_check') {
    const evidence =
      text.match(
        /\b(for example|because|therefore|such as|according to|evidence|example|thus)\b|مثال|کیونکہ|[=±×]|https?:\/\//gi,
      ) || [];
    const sentences = text.split(/[.!?؟۔\n]+/).filter((s) => s.trim());
    const rows: [string, number, number, string][] = [
      [
        'Topic coverage',
        40,
        keywords.length ? Math.round(40 * (1 - absent.length / keywords.length)) : 0,
        keywords.length
          ? 'Terms found: ' +
            keywords.filter((k) => unique.has(k)).join(', ') +
            '. Check missing terms or synonyms: ' +
            (absent.join(', ') || 'none')
          : 'No topic supplied. Select the assignment for topic credit.',
      ],
      [
        'Development',
        25,
        Math.min(25, Math.round(words.length / 3)),
        words.length + ' words. One point per three words up to 75. Check depth manually.',
      ],
      [
        'Supporting detail',
        20,
        Math.min(20, evidence.length * 10),
        evidence.length + ' examples, reasoning or reference markers. Two earn full credit.',
      ],
      [
        'Structure',
        15,
        Math.min(15, 5 * sentences.length),
        sentences.length + ' sentence or line units. Three earn full credit.',
      ],
    ];
    report.scoreLabel = 'Draft coverage rubric';
    report.scoreValue = rows.reduce((n, r) => n + r[2], 0);
    report.summary =
      'Topic · ' +
      (topic || 'Manual draft').slice(0, 400) +
      ' — mechanical screening only. Verify accuracy, short answers and synonyms before grading.';
    report.findings = rows.map(([name, max, points, detail]) => ({
      title: name + ' ' + points + '/' + max + ' (−' + (max - points) + ')',
      detail,
    }));
  } else if (report.mode === 'plagiarism_check') {
    report.scoreLabel = 'Matching text';
    report.scoreValue = percent ?? 0;
    report.unavailable = percent === null;
    report.summary =
      'Exact phrases of five or more words, counting overlapping matches only once. No public internet search.';
    report.findings = [];
    report.suggestions = [];
  }
  if (report.mode === 'ai_detection')
    flags.push({
      title: 'AI style review threshold · ' + aiLimit + '%',
      detail:
        report.scoreValue > aiLimit
          ? 'Above review threshold. Discuss the draft with the student.'
          : 'Within threshold. This does not establish authorship.',
    });
  report.findings = [...flags, ...report.findings];
  report.highlightedPassages = [
    ...passages,
    ...signals
      .slice(0, 4)
      .map((s) => ({ excerpt: s.slice(0, 350), note: 'Formulaic phrasing. Also common in human writing.' })),
    ...(report.mode === 'plagiarism_check'
      ? []
      : report.highlightedPassages.filter((p) => p.excerpt && text.includes(p.excerpt))),
  ];
  report.disclaimer =
    'Similarity and style indicators do not prove copying or AI use. No automatic deduction or grade is applied.';
  return report;
}

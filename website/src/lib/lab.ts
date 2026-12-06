// Server-side: turns the canonical runs into the small objects the experiment laboratory needs.
// Nothing is re-scored. Every verdict comes from the run's saved fields through buildScoreCase.
import { COMPARABLE, QIDS, QUESTION_SHORT, metrics, parseAnswer } from './data';
import { runs } from './runs';
import { buildScoreCase, type ScoreCase } from './scorecase';
import type { ExpId, Run } from './types';

export interface LabValue { label: string; value: number | null; unit: string; basis: string; status: string | null }
export interface LabRun {
  id: string;
  exp: ExpId;
  qid: string;
  repeat: number;
  outcome: string;
  answerable: boolean | null;
  answerText: string;
  values: LabValue[];
  evidence: { source: string; quote: string }[];
  quotesFound: number | null;
  quotesTotal: number | null;
  inputTokens: number | null;
  cachedTokens: number | null;
  outputTokens: number | null;
  thinkingTokens: number | null;
  latencyMs: number | null;
  cost: number | null;
  score: ScoreCase | null;
}
/** An E2 run, shown only as execution reliability: did the API return an answer, and if not, why. */
export interface LabAttempt { repeat: number; completed: boolean; http: string; attempts: number; error: string }
export interface LabQuestion {
  qid: string;
  short: string;
  question: string;
  category: string;
  answerable: boolean;
  expected: { label: string; value: number; unit: string; basis: string; company: string; period: string }[];
  keyPoints: string[];
  runs: Record<string, LabRun[]>;
  e2: LabAttempt[];
}

const MAX_QUOTE = 260;
const clip = (s: string) => (s.length > MAX_QUOTE ? `${s.slice(0, MAX_QUOTE).trimEnd()} …` : s);

function labRun(r: Run): LabRun {
  const a = parseAnswer(r);
  const q = metrics.questions[r.qid];
  const statuses = Object.values(JSON.parse(r.components_json || '{}') as Record<string, string>);
  return {
    id: `${r.experiment_id}-${r.qid}-r${r.run_number}`,
    exp: r.experiment_id,
    qid: r.qid,
    repeat: r.run_number,
    outcome: r.final_outcome,
    answerable: a?.answerable ?? null,
    answerText: a?.answer_text ?? '',
    values: (a?.values ?? []).map((v, i) => ({ label: v.label, value: v.value, unit: v.unit ?? '', basis: v.basis ?? '', status: statuses[i] ?? null })),
    evidence: (a?.evidence ?? []).map((e) => ({ source: e.source, quote: clip(e.quote) })),
    quotesFound: r.quotes_found,
    quotesTotal: r.quotes_total,
    inputTokens: r.input_tokens,
    cachedTokens: r.cached_input_tokens,
    outputTokens: r.output_tokens,
    thinkingTokens: r.thinking_tokens,
    latencyMs: r.latency_ms,
    cost: r.est_cost_usd,
    score: q ? buildScoreCase(r, q) : null,
  };
}

/** Every question with its recorded runs for E0, E1, E3 and E4, and E2's completion record. */
export function labQuestions(): LabQuestion[] {
  return QIDS.map((qid) => {
    const q = metrics.questions[qid]!;
    const mine = runs.filter((r) => r.qid === qid).sort((a, b) => a.run_number - b.run_number);
    return {
      qid,
      short: QUESTION_SHORT[qid] ?? qid,
      question: q.question,
      category: q.category,
      answerable: q.answerable,
      expected: q.expected.map((e) => ({ label: e.label, value: e.value, unit: e.unit, basis: e.basis, company: e.company, period: e.period })),
      keyPoints: q.key_points ?? [],
      runs: Object.fromEntries(COMPARABLE.map((e) => [e, mine.filter((r) => r.experiment_id === e).map(labRun)])),
      e2: mine
        .filter((r) => r.experiment_id === 'E2')
        .map((r) => ({ repeat: r.run_number, completed: r.exec_status !== 'HTTP_ERROR', http: r.http_code, attempts: r.attempts, error: r.error.split('. Please')[0] ?? r.error })),
    };
  });
}

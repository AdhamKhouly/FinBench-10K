// Recomputes slice metrics from the canonical runs with the same definitions as
// tools/build_final_results.py. Used by the dashboard when filters are combined.
// tests/unit/aggregate.test.ts checks every published slice in metrics.json against this code.
import type { Run } from './types.ts';

const CORRECT = new Set(['CORRECT', 'CORRECT_ABSTAIN']);

const mean = (a: number[]): number | null => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
function sd(a: number[]): number | null {
  if (a.length < 2) return null;
  const m = mean(a) ?? 0;
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
}
function quantile(a: number[], q: number): number | null {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.min(lo + 1, s.length - 1);
  return (s[lo] ?? 0) + ((s[hi] ?? 0) - (s[lo] ?? 0)) * (pos - lo);
}
function rnd(v: number | null, d = 4): number | null {
  if (v == null) return null;
  return Math.floor(v * 10 ** d + 0.5) / 10 ** d;
}
const share = <T,>(rows: T[], test: (r: T) => boolean): number | null => (rows.length ? rows.filter(test).length / rows.length : null);

function valuesSig(r: Run): string {
  try {
    const a = JSON.parse(r.model_answer || '{}') as { values?: Record<string, unknown>[] };
    return JSON.stringify((a.values ?? []).map((v) => ['company', 'period', 'unit', 'basis', 'value'].map((k) => String(v[k])).join('|')).sort());
  } catch {
    return '[]';
  }
}

export interface Aggregate {
  n_planned: number;
  n_completed: number;
  n_api_failed: number;
  n_correct: number;
  accuracy: number | null;
  accuracy_sd_across_repeats: number | null;
  numeric_accuracy: number | null;
  n_answerable_completed: number;
  confident_error_rate: number | null;
  abstention_accuracy: number | null;
  evidence_answers_with_quotes: number;
  evidence_answers_without_quotes: number;
  evidence_accuracy: number | null;
  evidence_all_verbatim: number;
  schema_compliance: number | null;
  consistency: number | null;
  consistency_questions: number;
  consistent_questions: number;
  mean_input_tokens: number | null;
  mean_cached_input_tokens: number | null;
  mean_output_tokens: number | null;
  mean_thinking_tokens: number | null;
  latency_median_ms: number | null;
  latency_p90_ms: number | null;
  est_cost_per_call_usd: number | null;
  est_cost_per_correct_usd: number | null;
  est_cost_per_call_usd_no_cache: number | null;
  est_cost_per_correct_usd_no_cache: number | null;
  outcomes: Record<string, number>;
  tags: Record<string, number>;
}

export function aggregate(rows: Run[]): Aggregate {
  const completed = rows.filter((r) => r.exec_status !== 'HTTP_ERROR');
  const parsed = rows.filter((r) => r.exec_status === 'OK');
  const cited = parsed.filter((r) => (r.quotes_total ?? 0) > 0);
  const answerable = completed.filter((r) => r.key_answerable);
  const runNumbers = [...new Set(rows.map((r) => r.run_number))].sort();
  const perRun = runNumbers
    .map((n) => share(completed.filter((r) => r.run_number === n), (r) => CORRECT.has(r.final_outcome)))
    .filter((v): v is number => v != null);
  const byQ = new Map<string, Run[]>();
  for (const r of completed) byQ.set(r.qid, [...(byQ.get(r.qid) ?? []), r]);
  const repeated = [...byQ.values()].filter((g) => g.length >= 2);
  const consistent = repeated.filter((g) => g.every((r) => r.final_outcome === g[0]?.final_outcome && valuesSig(r) === valuesSig(g[0] as Run)));
  const nums = (f: keyof Run): number[] => rows.map((r) => r[f]).filter((v): v is number => typeof v === 'number');
  const costs = nums('est_cost_usd');
  const costsNc = nums('est_cost_usd_no_cache');
  const nCorrect = completed.filter((r) => CORRECT.has(r.final_outcome)).length;
  const lat = parsed.map((r) => r.latency_ms).filter((v): v is number => typeof v === 'number');
  const sum = (a: number[]): number => a.reduce((s, x) => s + x, 0);
  const outcomes: Record<string, number> = {};
  const tags: Record<string, number> = {};
  for (const r of rows) {
    outcomes[r.final_outcome] = (outcomes[r.final_outcome] ?? 0) + 1;
    for (const t of r.error_tags.split(';').map((s) => s.trim()).filter(Boolean)) tags[t] = (tags[t] ?? 0) + 1;
  }
  return {
    n_planned: rows.length,
    n_completed: completed.length,
    n_api_failed: rows.length - completed.length,
    n_correct: nCorrect,
    accuracy: rnd(mean(perRun)),
    accuracy_sd_across_repeats: rnd(sd(perRun)),
    numeric_accuracy: rnd(share(answerable, (r) => Number(r.numeric_case_score || 0) === 1 && r.l2_entity_period_ok === true)),
    n_answerable_completed: answerable.length,
    confident_error_rate: rnd(share(completed, (r) => r.final_outcome === 'CONFIDENT_ERROR')),
    abstention_accuracy: rnd(share(parsed, (r) => r.l7_abstain_match === true)),
    evidence_answers_with_quotes: cited.length,
    evidence_answers_without_quotes: parsed.length - cited.length,
    evidence_accuracy: rnd(share(cited, (r) => r.quotes_found === r.quotes_total)),
    evidence_all_verbatim: cited.filter((r) => r.quotes_found === r.quotes_total).length,
    schema_compliance: rnd(share(completed, (r) => r.schema_valid === true)),
    consistency: repeated.length ? rnd(consistent.length / repeated.length) : null,
    consistency_questions: repeated.length,
    consistent_questions: consistent.length,
    mean_input_tokens: rnd(mean(nums('input_tokens')), 0),
    mean_cached_input_tokens: rnd(mean(nums('cached_input_tokens')), 0),
    mean_output_tokens: rnd(mean(nums('output_tokens')), 0),
    mean_thinking_tokens: rnd(mean(nums('thinking_tokens')), 0),
    latency_median_ms: rnd(quantile(lat, 0.5), 0),
    latency_p90_ms: rnd(quantile(lat, 0.9), 0),
    est_cost_per_call_usd: rnd(mean(costs), 6),
    est_cost_per_correct_usd: nCorrect && costs.length ? rnd(sum(costs) / nCorrect, 6) : null,
    est_cost_per_call_usd_no_cache: rnd(mean(costsNc), 6),
    est_cost_per_correct_usd_no_cache: nCorrect && costsNc.length ? rnd(sum(costsNc) / nCorrect, 6) : null,
    outcomes,
    tags,
  };
}

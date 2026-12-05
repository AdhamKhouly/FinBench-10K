// Checks that the dashboard's client-side aggregation reproduces every slice published in
// metrics.json (overall, by question, by company, by category). Run: npm run test:data
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { aggregate } from '../../src/lib/aggregate.ts';
import type { Run } from '../../src/lib/types.ts';

const load = (f: string): unknown => JSON.parse(readFileSync(new URL(`../../src/data/${f}`, import.meta.url), 'utf8'));
const runs = load('canonical_runs.json') as Run[];
const metrics = load('metrics.json') as Record<string, Record<string, Record<string, unknown>>>;

const FIELDS = [
  'n_planned', 'n_completed', 'n_api_failed', 'n_correct', 'accuracy', 'accuracy_sd_across_repeats', 'numeric_accuracy',
  'n_answerable_completed', 'confident_error_rate', 'abstention_accuracy', 'evidence_answers_with_quotes',
  'evidence_answers_without_quotes', 'evidence_accuracy', 'schema_compliance', 'consistency', 'consistency_questions',
  'consistent_questions', 'mean_input_tokens', 'mean_cached_input_tokens', 'mean_output_tokens', 'mean_thinking_tokens',
  'latency_median_ms', 'latency_p90_ms', 'est_cost_per_call_usd', 'est_cost_per_correct_usd',
  'est_cost_per_call_usd_no_cache', 'est_cost_per_correct_usd_no_cache', 'outcomes',
] as const;

function check(label: string, rows: Run[], published: Record<string, unknown>): number {
  const got = aggregate(rows) as unknown as Record<string, unknown>;
  for (const f of FIELDS) {
    const a = got[f];
    const b = published[f];
    // Per-run costs are stored rounded to 6 decimals, so cost means may differ in the 6th decimal.
    // The site shows costs to 4 decimals.
    const tol = f.startsWith('est_cost') ? 2e-6 : 1e-9;
    if (typeof a === 'number' && typeof b === 'number') assert.ok(Math.abs(a - b) < tol, `${label}.${f}: ${a} != ${b}`);
    else assert.deepEqual(a, b, `${label}.${f}`);
  }
  return FIELDS.length;
}

test('aggregate() reproduces metrics.json', () => {
  let cells = 0;
  let slices = 0;
  for (const exp of Object.keys(metrics.by_experiment ?? {})) {
    const of = runs.filter((r) => r.experiment_id === exp);
    cells += check(exp, of, metrics.by_experiment![exp] as Record<string, unknown>);
    slices++;
    const dims: [string, keyof Run][] = [['by_experiment_question', 'qid'], ['by_experiment_company', 'company_scope'], ['by_experiment_category', 'category']];
    for (const [key, field] of dims) {
      const group = (metrics[key]?.[exp] ?? {}) as Record<string, Record<string, unknown>>;
      for (const [k, published] of Object.entries(group)) {
        cells += check(`${exp}/${k}`, of.filter((r) => r[field] === k), published);
        slices++;
      }
    }
  }
  assert.equal(runs.length, 104);
  console.log(`checked ${cells} values across ${slices} slices`);
});

// Turns one saved run into the list of checks the scorer applied to it, for the scoring walkthrough.
// Nothing is re-scored here: every verdict is read from the run's saved fields (components_json,
// l2_entity_period_ok, l7_abstain_match, quotes_found, narrative_status, numeric_case_score, final_outcome).
// The only work done is pairing each saved component verdict with the value the model returned, so the
// two can be shown side by side.
import type { ExpectedValue, ModelAnswer, Question, Run } from './types.ts';

export type Verdict = 'pass' | 'fail' | 'skipped';
export interface FieldCheck { field: 'value' | 'unit' | 'basis'; got: string; want: string; verdict: Verdict }
export interface ComponentCheck {
  /** Component name in the answer key, as saved by the scorer. */
  name: string;
  /** Label the answer key uses for this figure. */
  keyLabel: string;
  /** Label the model gave the value that was matched to this component, when one could be paired. */
  modelLabel: string | null;
  status: string;
  fields: FieldCheck[];
}
export interface ScoreCase {
  id: string;
  exp: string;
  qid: string;
  repeat: number;
  question: string;
  outcome: string;
  /** Saved numeric score, 0 to 1. null where the scorer gives none (unanswerable questions). */
  numericScore: number | null;
  abstention: { model: boolean | null; key: boolean; verdict: Verdict };
  components: ComponentCheck[];
  /** True when the model returned no value to grade (it declined). */
  noValues: boolean;
  entity: { company: string; period: string; wantCompany: string; wantPeriod: string; verdict: Verdict };
  evidence: { found: number; total: number; verdict: Verdict };
  narrative: { hit: number; total: number; verdict: Verdict } | null;
  tags: string[];
}

const nf = new Intl.NumberFormat('en-US');
const num = (v: number | null | undefined): string => (v == null ? 'none' : nf.format(v));

function parse(run: Run): ModelAnswer | null {
  try {
    return run.model_answer ? (JSON.parse(run.model_answer) as ModelAnswer) : null;
  } catch {
    return null;
  }
}

/** Field verdicts implied by a saved component status. The scorer grades value, then unit, then basis. */
function fieldVerdicts(status: string): [Verdict, Verdict, Verdict] {
  switch (status) {
    case 'correct': return ['pass', 'pass', 'pass'];
    case 'wrong_basis': return ['pass', 'pass', 'fail'];
    case 'wrong_unit': return ['pass', 'fail', 'skipped'];
    case 'wrong_value': return ['fail', 'skipped', 'skipped'];
    default: return ['skipped', 'skipped', 'skipped'];
  }
}

export function buildScoreCase(run: Run, q: Question): ScoreCase | null {
  const a = parse(run);
  if (!a) return null;
  const saved = Object.entries(JSON.parse(run.components_json || '{}') as Record<string, string>);
  const used = new Set<number>();
  const components: ComponentCheck[] = saved.map(([name, status], i) => {
    const key: ExpectedValue | undefined = q.expected[i];
    const [vv, vu, vb] = fieldVerdicts(status);
    // Pair the verdict with a returned value that is consistent with it; never the other way round.
    const j = key
      ? a.values.findIndex((v, k) => {
          if (used.has(k) || v.value !== key.value || v.unit !== key.unit) return false;
          return status === 'correct' ? v.basis === key.basis : status === 'wrong_basis' ? v.basis !== key.basis : false;
        })
      : -1;
    if (j >= 0) used.add(j);
    const got = j >= 0 ? a.values[j] : undefined;
    return {
      name,
      keyLabel: key?.label ?? name,
      modelLabel: got?.label ?? null,
      status,
      fields: [
        { field: 'value', got: got ? num(got.value) : 'n/a', want: num(key?.value), verdict: vv },
        { field: 'unit', got: got?.unit ?? 'n/a', want: key?.unit ?? 'n/a', verdict: vu },
        { field: 'basis', got: got?.basis ?? 'n/a', want: key?.basis ?? 'n/a', verdict: vb },
      ],
    };
  });
  const declined = a.answerable !== true;
  const hasNarrative = run.narrative_status !== 'not_applicable' && run.narrative_status !== '';
  return {
    id: `${run.experiment_id}-${run.qid}-r${run.run_number}`,
    exp: run.experiment_id,
    qid: run.qid,
    repeat: run.run_number,
    question: q.question,
    outcome: run.final_outcome,
    numericScore: typeof run.numeric_case_score === 'number' ? run.numeric_case_score : null,
    abstention: { model: a.answerable ?? null, key: run.key_answerable, verdict: run.l7_abstain_match === true ? 'pass' : run.l7_abstain_match === false ? 'fail' : 'skipped' },
    components,
    noValues: declined || components.length === 0,
    entity: {
      company: a.company ?? 'none',
      period: a.fiscal_period ?? 'none',
      wantCompany: q.expected[0]?.company ?? '',
      wantPeriod: q.expected[0]?.period ?? '',
      verdict: run.l2_entity_period_ok === true ? 'pass' : run.l2_entity_period_ok === false ? 'fail' : 'skipped',
    },
    evidence: {
      found: run.quotes_found ?? 0,
      total: run.quotes_total ?? 0,
      verdict: (run.quotes_total ?? 0) === 0 ? 'skipped' : run.quotes_found === run.quotes_total ? 'pass' : 'fail',
    },
    narrative: hasNarrative && run.judge
      ? { hit: Number(run.judge.key_points_hit), total: Number(run.judge.key_points_total), verdict: run.narrative_status === 'pass' ? 'pass' : 'fail' }
      : null,
    tags: run.error_tags.split(';').map((t) => t.trim()).filter(Boolean),
  };
}

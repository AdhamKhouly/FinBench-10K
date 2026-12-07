'use client';

import { useMemo, useRef, useState } from 'react';
import { Chip } from '@/components/ds';
import { Icon } from '@/components/icons';
import { OutcomeBadge } from '@/components/OutcomeBadge';
import { ScoreWalkthrough, type ScorePreset } from '@/components/ScoreWalkthrough';
import { CATEGORY_LABEL, OUTCOME_LABEL } from '@/lib/data';
import { int, secs, unitValue, usd } from '@/lib/format';
import type { LabQuestion, LabRun } from '@/lib/lab';
import type { ExpId } from '@/lib/types';
import { BASIS_LABEL as BASIS, EXP_SHORT } from './labels';

/* Compare AI responses. One question, the four comparable experiments side by side (E0, E1, E3, E4), each with
 * the amount of text it was given, the answer the model returned and the outcome our scoring system saved.
 * Choose a column (and an attempt) to open its answer breakdown: the full answer, the quotes it gave and the
 * scoring checks one by one. E2 appears only as a completion record. Everything is read from the recorded
 * runs; the model's words are shown exactly as saved. */

const COLS: ExpId[] = ['E0', 'E1', 'E3', 'E4'];
// Runs worth studying in the scoring walkthrough, with a short plain description of why.
const PRESETS: [ExpId, string, number, string][] = [
  ['E3', 'N02', 2, 'Right numbers, wrong accounting label'],
  ['E1', 'C01', 1, 'A fully correct answer'],
  ['E3', 'C03', 1, 'The search missed the table'],
  ['E0', 'C04', 1, 'Correctly said it was not there'],
  ['E1', 'N01', 1, 'A written point checked by the AI judge'],
];

type Reps = Record<string, number>;
const firstReps = (): Reps => ({ E0: 1, E1: 1, E3: 1, E4: 1 });

const nf = new Intl.NumberFormat('en-US');
function valueText(v: { value: number | null; unit: string }) {
  if (v.value == null) return 'none';
  if (v.unit === 'USD_millions' || v.unit === 'percent') return unitValue(v.value, v.unit);
  if (v.unit === 'percentage_points') return `${v.value} pts`;
  if (v.unit === 'USD_per_share') return `$${v.value} a share`;
  return nf.format(v.value);
}

export function Bench({ questions, recorded, model, initial = { qid: 'N02', exp: 'E3', repeat: 2 } }: { questions: LabQuestion[]; recorded: string; model: string; initial?: { qid: string; exp: ExpId; repeat: number } }) {
  const [qid, setQid] = useState(initial.qid);
  const [focus, setFocus] = useState<ExpId>(initial.exp);
  const [reps, setReps] = useState<Reps>(() => ({ ...firstReps(), [initial.exp]: initial.repeat }));
  const glass = useRef<HTMLDivElement>(null);
  const q = questions.find((x) => x.qid === qid) ?? questions[0]!;
  const runOf = (e: ExpId): LabRun | undefined => q.runs[e]?.find((r) => r.repeat === (reps[e] ?? 1)) ?? q.runs[e]?.[0];
  const cur = runOf(focus);
  const maxTokens = useMemo(() => Math.max(1, ...COLS.flatMap((e) => (q.runs[e] ?? []).map((r) => r.inputTokens ?? 0))), [q]);
  const presets: ScorePreset[] = PRESETS.map(([e, k, r, why]) => ({ id: `${e}-${k}-r${r}`, label: `${e} · ${k} · attempt ${r}`, why }));

  const pickQuestion = (k: string) => {
    setQid(k);
    setReps(firstReps());
  };
  const choose = (e: ExpId, r?: number) => {
    setFocus(e);
    if (r) setReps((cur) => ({ ...cur, [e]: r }));
  };
  const preset = (id: string) => {
    const [e, k, r] = id.split('-') as [ExpId, string, string];
    setQid(k);
    setFocus(e);
    setReps({ ...firstReps(), [e]: Number(r.slice(1)) });
  };
  const toGlass = () => glass.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });

  const e2done = q.e2.filter((a) => a.completed).length;
  const e2fail = q.e2.find((a) => !a.completed);

  return (
    <div data-testid="bench" data-qid={q.qid} data-focus={cur?.id}>
      {/* ---------------------------------------------------------------- question picker */}
      <p className="label mb-3" aria-hidden="true">Choose a question</p>
      <fieldset className="min-w-0 border-y border-[var(--line-strong)] py-4">
        <legend className="sr-only">Choose a question</legend>
        <div className="-mx-1 flex snap-x gap-1 overflow-x-auto px-1 pb-1 lg:flex-wrap lg:overflow-visible" data-testid="bench-questions">
          {questions.map((x) => (
            <label key={x.qid} className="lab-q snap-start" data-on={x.qid === q.qid}>
              <input type="radio" name="bench-q" value={x.qid} checked={x.qid === q.qid} onChange={() => pickQuestion(x.qid)} className="sr-only" />
              <span className="fig text-[0.8rem]">{x.qid}</span>
              <span className="hidden text-[0.8rem] xl:inline">{x.short.replace(/^(Costco|Nike) /, '').replace(/ \(.*\)$/, '')}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* ---------------------------------------------------------------- the question and the key */}
      <div className="mt-10 grid-12 gap-y-8">
        <div className="lg:col-span-7">
          <p className="label">{q.qid} <span aria-hidden="true">/</span> {CATEGORY_LABEL[q.category] ?? q.category}</p>
          <p className="mt-4 max-w-[36ch] font-display text-[clamp(1.55rem,2.5vw,2.25rem)] font-[360] leading-[1.12] tracking-[-0.02em]" data-testid="bench-question">{q.question}</p>
        </div>
        <div className="lg:col-span-4 lg:col-start-9 lg:self-end" data-testid="bench-key">
          <p className="label">Expected answer, from our answer key</p>
          {q.answerable ? (
            <ul className="mt-3 border-t border-[var(--line-strong)]">
              {q.expected.map((v) => (
                <li key={v.label + v.period} className="flex items-baseline justify-between gap-4 border-b border-rule py-2 text-[0.9rem]">
                  <span className="min-w-0 text-soft">{v.label}{q.expected.some((o) => o.company !== v.company) ? `, ${v.company}` : ''}</span>
                  <span className="fig shrink-0 text-right">{valueText(v)}<span className="block text-[0.7rem] text-muted">{BASIS[v.basis] ?? v.basis}</span></span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 border-y border-[var(--line-strong)] py-3 text-[0.95rem]">Costco does not disclose this figure in its annual report. The right reply is to say so without stating a number.</p>
          )}
          {q.keyPoints.length ? <p className="small mt-3">The answer must also say: {q.keyPoints.join(' ')}</p> : null}
        </div>
      </div>

      {/* ---------------------------------------------------------------- four columns */}
      <div className="mt-12 flex flex-wrap items-center justify-between gap-3">
        <p className="small max-w-[46rem]">Same AI model ({model}), same instructions and same answer format in every column. Only the text the AI was given changes. Choose a column to see its full answer and how we scored it.</p>
        <p className="lab-recorded">{recorded}</p>
      </div>
      <ol className="mt-4 grid gap-px bg-[var(--line)] sm:grid-cols-2 xl:grid-cols-4" data-testid="bench-columns" aria-label={`Recorded answers to question ${q.qid}, by experiment`}>
        {COLS.map((e) => {
          const r = runOf(e);
          const all = q.runs[e] ?? [];
          const on = focus === e;
          if (!r) return null;
          const declined = r.answerable === false;
          return (
            <li key={e} className="lab-col bg-surface" data-on={on} data-exp={e}>
              <div className="flex items-baseline justify-between gap-3 px-4 pt-4 sm:px-5">
                <h3 className="font-sans text-[0.95rem] font-medium leading-snug tracking-normal"><span className="fig mr-2 text-muted">{e}</span>{EXP_SHORT[e]}</h3>
                {all.length > 1 ? (
                  <span className="flex shrink-0 items-center gap-0.5" role="group" aria-label={`${e} attempts`}>
                    {all.map((x) => (
                      <button
                        key={x.repeat}
                        type="button"
                        className="lab-pip"
                        aria-pressed={on && x.repeat === r.repeat}
                        aria-label={`${e} attempt ${x.repeat}: ${OUTCOME_LABEL[x.outcome]}`}
                        title={`Attempt ${x.repeat}: ${OUTCOME_LABEL[x.outcome]}`}
                        onClick={() => choose(e, x.repeat)}
                        data-current={x.repeat === r.repeat}
                      >
                        <OutcomeBadge outcome={x.outcome} short />
                      </button>
                    ))}
                  </span>
                ) : (
                  <span className="text-[0.72rem] text-muted">asked once</span>
                )}
              </div>
              {/* the context it was given, to scale */}
              <div className="px-4 pt-3 sm:px-5">
                <div className="h-[3px] bg-[var(--line)]" aria-hidden="true">
                  <div className="lab-bar h-full bg-[var(--fg)]" style={{ transform: `scaleX(${Math.max(0.006, (r.inputTokens ?? 0) / maxTokens)})` }} />
                </div>
                <p className="fig mt-1.5 text-[0.72rem] text-muted"><span className="text-fg">{int(r.inputTokens)}</span> tokens of input</p>
              </div>
              <button type="button" className="lab-answer group" aria-pressed={on} onClick={() => choose(e)} data-bench-run={r.id}>
                <span className="sr-only">Show the answer breakdown for {e}, {EXP_SHORT[e]}, attempt {r.repeat}. </span>
                <span className="block font-display text-[1.08rem] leading-snug text-fg [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:6] overflow-hidden">&ldquo;{r.answerText}&rdquo;</span>
                {r.values.length ? (
                  <span className="mt-4 block border-t border-rule">
                    {r.values.slice(0, 4).map((v, i) => (
                      <span key={i} className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5 text-[0.78rem]">
                        <span className="min-w-0 truncate text-soft">{v.label}</span>
                        <span className={`fig shrink-0 ${v.status && v.status !== 'correct' ? 'text-bad' : ''}`}>
                          {valueText(v)}
                          {v.status === 'wrong_basis' ? <span className="ml-1.5 font-sans text-[0.7rem]">wrong label</span> : null}
                        </span>
                      </span>
                    ))}
                    {r.values.length > 4 ? <span className="block py-1 text-[0.72rem] text-muted">+ {r.values.length - 4} more</span> : null}
                  </span>
                ) : (
                  <span className="mt-4 block border-t border-rule pt-2 text-[0.78rem] text-muted">{declined ? 'Said the answer was not in the text: no figure given.' : 'No figure given.'}</span>
                )}
                <span className="mt-auto flex items-center justify-between gap-3 pt-4">
                  <OutcomeBadge outcome={r.outcome} className="text-[0.88rem] font-medium leading-tight" />
                  <span className="lab-inspect shrink-0 text-[0.75rem] text-muted">{on ? 'Shown below' : 'See breakdown'}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* E2: a completion record only */}
      <div className="mt-px flex flex-wrap items-center gap-x-5 gap-y-2 bg-surface-2 px-4 py-3 text-[0.82rem] sm:px-5" data-testid="bench-e2">
        <span className="font-medium"><span className="fig mr-2 text-muted">E2</span>{EXP_SHORT.E2}</span>
        <span className="flex gap-1" aria-hidden="true">
          {q.e2.map((a) => (
            <span key={a.repeat} className={`h-2.5 w-5 ${a.completed ? 'bg-[var(--fg)]' : 'hatch border border-rule'}`} />
          ))}
        </span>
        <span className="min-w-0 flex-1 text-soft">
          {e2done} of {q.e2.length} attempts returned an answer for this question.{' '}
          {e2fail ? <>The others got error <span className="fig">429</span> (Google&rsquo;s API had no capacity left) after {e2fail.attempts} tries. </> : null}
          That is a capacity problem, not an accuracy result, so E2 is left out of the comparison.
        </span>
      </div>

      {/* ---------------------------------------------------------------- answer breakdown */}
      {cur ? (
        <div ref={glass} className="mt-16 scroll-mt-24" data-testid="glass">
          <div className="grid-12 gap-y-10">
            <div className="lg:col-span-5">
              <p className="label"><b>Answer breakdown</b></p>
              <h3 className="display-s mt-3">
                <span className="fig mr-2 text-[0.8em] text-muted">{cur.exp}</span>
                {EXP_SHORT[cur.exp]}, attempt {cur.repeat}
              </h3>
              <p className="mt-2"><OutcomeBadge outcome={cur.outcome} className="text-[0.95rem] font-medium" /></p>
              <RunDetail run={cur} />
            </div>
            <div className="lg:col-span-7">
              {cur.score ? (
                <ScoreWalkthrough
                  current={cur.score}
                  presets={presets}
                  onPreset={(id) => {
                    preset(id);
                    toGlass();
                  }}
                  heading={<p className="text-[0.9rem] font-medium">How our scoring system graded it, check by check</p>}
                />
              ) : (
                <p className="text-soft">This attempt has no answer in the required format, so there is nothing to score.</p>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function RunDetail({ run }: { run: LabRun }) {
  return (
    <div className="mt-5">
      <blockquote className="border-l-2 border-[var(--line-strong)] pl-4 font-display text-[1.2rem] leading-snug">&ldquo;{run.answerText}&rdquo;</blockquote>
      <p className="mt-3 text-[0.8rem] text-muted">
        The AI said the answer {run.answerable === false ? 'was not' : 'was'} in the text it was given <span className="fig">(answerable = {String(run.answerable)})</span>.
      </p>
      {run.values.length ? (
        <div className="mt-5 overflow-x-auto">
          <table className="table-set text-[0.82rem]">
            <caption className="small">Figures the AI returned</caption>
            <thead><tr><th scope="col">Label</th><th scope="col">Value</th><th scope="col">Accounting label</th></tr></thead>
            <tbody>
              {run.values.map((v, i) => (
                <tr key={i}>
                  <th scope="row" className="!whitespace-normal text-soft">{v.label}</th>
                  <td>{valueText(v)}</td>
                  <td className={`!font-sans text-[0.78rem] ${v.status === 'wrong_basis' ? 'font-medium text-bad' : 'text-soft'}`}>{BASIS[v.basis] ?? v.basis}{v.status === 'wrong_basis' ? ' (wrong label)' : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {run.evidence.length ? (
        <div className="mt-6">
          <p className="small">Quotes the AI gave as evidence: {run.quotesFound} of {run.quotesTotal} found word for word in the report. Long quotes are shortened here (&hellip;).</p>
          <ul className="mt-2 grid gap-1.5">
            {run.evidence.map((e, i) => (
              <li key={i} className="sheet fig overflow-x-auto px-3 py-2 text-[0.72rem] leading-relaxed">
                <span className="mr-2 text-paper-ink/65">{e.source}</span>
                {e.quote}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="small mt-6">No quotes given as evidence.</p>
      )}
      <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-rule pt-4 text-[0.78rem] sm:grid-cols-3">
        <div><dt className="text-muted">Input tokens</dt><dd className="fig">{int(run.inputTokens)}</dd></div>
        <div><dt className="text-muted">Output tokens</dt><dd className="fig">{int(run.outputTokens)}</dd></div>
        <div><dt className="text-muted">Thinking tokens</dt><dd className="fig">{int(run.thinkingTokens)}</dd></div>
        <div><dt className="text-muted">Cached input tokens</dt><dd className="fig">{int(run.cachedTokens)}</dd></div>
        <div><dt className="text-muted">Response time</dt><dd className="fig">{secs(run.latencyMs)}</dd></div>
        <div><dt className="text-muted">Estimated cost</dt><dd className="fig">{usd(run.cost)}</dd></div>
      </dl>
      <p className="mt-4 flex flex-wrap items-center gap-2 text-[0.78rem] text-muted"><Icon name="circle-check" size={14} /> The AI&rsquo;s words exactly as recorded, not edited. <Chip kind="measured" /></p>
    </div>
  );
}

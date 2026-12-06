'use client';

import { useMemo, useRef, useState } from 'react';
import { Chip } from '@/components/ds';
import { Icon } from '@/components/icons';
import { ScoreWalkthrough, type ScorePreset } from '@/components/ScoreWalkthrough';
import { CATEGORY_LABEL, OUTCOME_LABEL, SHORT_LABEL } from '@/lib/data';
import { int, secs, unitValue, usd } from '@/lib/format';
import type { LabQuestion, LabRun } from '@/lib/lab';
import type { ExpId } from '@/lib/types';

/* The laboratory bench. One question, the four comparable set-ups side by side (E0, E1, E3, E4), each with
 * the context it was given, the answer the model returned and the outcome the scorer saved. Choose a column
 * (and a repeat) to put that run under the glass: its full answer, its evidence quotes and the scorer's
 * checks one by one. E2 appears only as a completion record. Everything is read from the saved runs. */

const COLS: ExpId[] = ['E0', 'E1', 'E3', 'E4'];
const BASIS: Record<string, string> = {
  GAAP_reported: 'GAAP, reported', derived_from_GAAP: 'derived from GAAP', non_GAAP: 'non-GAAP', company_defined_KPI: 'company-defined', not_applicable: 'not applicable',
};
const OUT_TONE: Record<string, string> = {
  CORRECT: 'text-good', CORRECT_ABSTAIN: 'text-good', PARTIAL: 'text-signal', FALSE_ABSTAIN: 'text-bad', CONFIDENT_ERROR: 'text-bad', EXEC_FAIL: 'text-muted',
};
const PIP: Record<string, string> = {
  CORRECT: 'bg-[var(--good-fill)] border-[var(--good-fill)]',
  CORRECT_ABSTAIN: 'bg-[var(--good-fill)] border-[var(--good-fill)]',
  PARTIAL: 'bg-amber border-amber',
  FALSE_ABSTAIN: 'bg-[var(--bad-fill)] border-[var(--bad-fill)]',
  CONFIDENT_ERROR: 'bg-[var(--bad-fill)] border-[var(--bad-fill)]',
};
const PRESETS: [ExpId, string, number][] = [['E3', 'N02', 2], ['E1', 'C01', 1], ['E3', 'C03', 1], ['E0', 'C04', 1], ['E1', 'N01', 1]];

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
  const presets: ScorePreset[] = PRESETS.map(([e, k, r]) => ({ id: `${e}-${k}-r${r}`, label: `${e} ${k} r${r}` }));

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

  return (
    <div data-testid="bench" data-qid={q.qid} data-focus={cur?.id}>
      {/* ---------------------------------------------------------------- question picker */}
      <fieldset className="min-w-0 border-y border-[var(--line-strong)] py-4">
        <legend className="sr-only">Question</legend>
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
          <p className="label">Expected answer, from the answer key</p>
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
            <p className="mt-3 border-y border-[var(--line-strong)] py-3 text-[0.95rem]">Not disclosed in the filing. The right reply is to decline without stating a figure.</p>
          )}
          {q.keyPoints.length ? <p className="small mt-3">Also required: {q.keyPoints.join(' ')}</p> : null}
        </div>
      </div>

      {/* ---------------------------------------------------------------- four columns */}
      <div className="mt-12 flex flex-wrap items-center justify-between gap-3">
        <p className="small">{model}, prompt ANS_v2, same JSON schema in every column. Choose a column to inspect it.</p>
        <p className="lab-recorded">{recorded}</p>
      </div>
      <ol className="mt-4 grid gap-px bg-[var(--line)] sm:grid-cols-2 xl:grid-cols-4" data-testid="bench-columns" aria-label={`Recorded answers to ${q.qid} by experiment`}>
        {COLS.map((e) => {
          const r = runOf(e);
          const all = q.runs[e] ?? [];
          const on = focus === e;
          if (!r) return null;
          const declined = r.answerable === false;
          return (
            <li key={e} className="lab-col bg-surface" data-on={on} data-exp={e}>
              <div className="flex items-baseline justify-between gap-3 px-4 pt-4 sm:px-5">
                <h3 className="font-sans text-[0.95rem] font-medium tracking-normal"><span className="fig mr-2 text-muted">{e}</span>{SHORT_LABEL[e]}</h3>
                {all.length > 1 ? (
                  <span className="flex items-center gap-1" role="group" aria-label={`${e} repeat`}>
                    {all.map((x) => (
                      <button
                        key={x.repeat}
                        type="button"
                        className="lab-pip"
                        aria-pressed={on && x.repeat === r.repeat}
                        aria-label={`${e} repeat ${x.repeat}: ${OUTCOME_LABEL[x.outcome]}`}
                        title={`Repeat ${x.repeat}: ${OUTCOME_LABEL[x.outcome]}`}
                        onClick={() => choose(e, x.repeat)}
                        data-current={x.repeat === r.repeat}
                      >
                        <span className={`block h-2.5 w-2.5 border ${PIP[x.outcome] ?? 'border-rule'}`} />
                      </button>
                    ))}
                  </span>
                ) : (
                  <span className="text-[0.72rem] text-muted">one run</span>
                )}
              </div>
              {/* the context it was given, to scale */}
              <div className="px-4 pt-3 sm:px-5">
                <div className="h-[3px] bg-[var(--line)]" aria-hidden="true">
                  <div className="lab-bar h-full bg-[var(--fg)]" style={{ transform: `scaleX(${Math.max(0.006, (r.inputTokens ?? 0) / maxTokens)})` }} />
                </div>
                <p className="fig mt-1.5 text-[0.72rem] text-muted"><span className="text-fg">{int(r.inputTokens)}</span> tokens read</p>
              </div>
              <button type="button" className="lab-answer group" aria-pressed={on} onClick={() => choose(e)} data-bench-run={r.id}>
                <span className="sr-only">Inspect {e} {SHORT_LABEL[e]}, repeat {r.repeat}. </span>
                <span className="block font-display text-[1.08rem] leading-snug text-fg [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:6] overflow-hidden">&ldquo;{r.answerText}&rdquo;</span>
                {r.values.length ? (
                  <span className="mt-4 block border-t border-rule">
                    {r.values.slice(0, 4).map((v, i) => (
                      <span key={i} className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5 text-[0.78rem]">
                        <span className="min-w-0 truncate text-soft">{v.label}</span>
                        <span className={`fig shrink-0 ${v.status && v.status !== 'correct' ? 'text-bad' : ''}`}>
                          {valueText(v)}
                          {v.status === 'wrong_basis' ? <span className="ml-1.5 font-sans text-[0.7rem]">basis</span> : null}
                        </span>
                      </span>
                    ))}
                    {r.values.length > 4 ? <span className="block py-1 text-[0.72rem] text-muted">+ {r.values.length - 4} more</span> : null}
                  </span>
                ) : (
                  <span className="mt-4 block border-t border-rule pt-2 text-[0.78rem] text-muted">{declined ? 'Declined: no figure returned.' : 'No figure returned.'}</span>
                )}
                <span className="mt-auto flex items-center justify-between gap-3 pt-4">
                  <span className={`text-[0.9rem] font-medium ${OUT_TONE[r.outcome] ?? ''}`}>{OUTCOME_LABEL[r.outcome]}</span>
                  <span className="lab-inspect text-[0.75rem] text-muted">{on ? 'Under the glass' : 'Inspect'}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* E2: a completion record only */}
      <div className="mt-px flex flex-wrap items-center gap-x-5 gap-y-2 bg-surface-2 px-4 py-3 text-[0.82rem] sm:px-5" data-testid="bench-e2">
        <span className="font-medium"><span className="fig mr-2 text-muted">E2</span>{SHORT_LABEL.E2}</span>
        <span className="flex gap-1" aria-hidden="true">
          {q.e2.map((a) => (
            <span key={a.repeat} className={`h-2.5 w-5 ${a.completed ? 'bg-[var(--fg)]' : 'hatch border border-rule'}`} />
          ))}
        </span>
        <span className="text-soft">
          {e2done} of {q.e2.length} runs returned an answer for this question.{' '}
          {q.e2.some((a) => !a.completed) ? <>The rest ended with <span className="fig">{q.e2.find((a) => !a.completed)?.error}</span> after {q.e2.find((a) => !a.completed)?.attempts} attempts.</> : null}{' '}
          Service capacity, not an accuracy result.
        </span>
      </div>

      {/* ---------------------------------------------------------------- under the glass */}
      {cur ? (
        <div ref={glass} className="mt-16 scroll-mt-24" data-testid="glass">
          <div className="grid-12 gap-y-10">
            <div className="lg:col-span-5">
              <p className="label"><b>Under the glass</b></p>
              <h3 className="display-s mt-3">
                <span className="fig mr-2 text-[0.8em] text-muted">{cur.exp}</span>
                {SHORT_LABEL[cur.exp]}, repeat {cur.repeat}
              </h3>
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
                  heading={<p className="text-[0.9rem] font-medium">How the scorer graded it, check by check</p>}
                />
              ) : (
                <p className="text-soft">This run has no parsed answer to score.</p>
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
      <p className="fig mt-3 text-[0.75rem] text-muted">answerable = {String(run.answerable)}</p>
      {run.values.length ? (
        <div className="mt-5 overflow-x-auto">
          <table className="table-set text-[0.82rem]">
            <caption className="small">Values returned</caption>
            <thead><tr><th scope="col">Label</th><th scope="col">Value</th><th scope="col">Basis</th></tr></thead>
            <tbody>
              {run.values.map((v, i) => (
                <tr key={i}>
                  <th scope="row" className="!whitespace-normal text-soft">{v.label}</th>
                  <td>{valueText(v)}</td>
                  <td className={`!font-sans text-[0.78rem] ${v.status === 'wrong_basis' ? 'font-medium text-bad' : 'text-soft'}`}>{BASIS[v.basis] ?? v.basis}{v.status === 'wrong_basis' ? ' (wrong)' : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {run.evidence.length ? (
        <div className="mt-6">
          <p className="small">Evidence quoted: {run.quotesFound} of {run.quotesTotal} found word for word in the filing</p>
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
        <p className="small mt-6">No evidence quoted.</p>
      )}
      <dl className="fig mt-6 grid grid-cols-3 gap-x-4 gap-y-3 border-t border-rule pt-4 text-[0.75rem]">
        <div><dt className="text-muted">input</dt><dd>{int(run.inputTokens)}</dd></div>
        <div><dt className="text-muted">output</dt><dd>{int(run.outputTokens)}</dd></div>
        <div><dt className="text-muted">thinking</dt><dd>{int(run.thinkingTokens)}</dd></div>
        <div><dt className="text-muted">cached input</dt><dd>{int(run.cachedTokens)}</dd></div>
        <div><dt className="text-muted">latency</dt><dd>{secs(run.latencyMs)}</dd></div>
        <div><dt className="text-muted">est. cost</dt><dd>{usd(run.cost)}</dd></div>
      </dl>
      <p className="mt-4 flex items-center gap-2 text-[0.78rem] text-muted"><Icon name="circle-check" size={14} /> The model&rsquo;s words as saved. <Chip kind="measured" /></p>
    </div>
  );
}

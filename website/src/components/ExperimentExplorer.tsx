'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { AnswerCard } from '@/components/AnswerCard';
import { Chip } from '@/components/ds';
import { Icon } from '@/components/icons';
import { EXP_NAME, EXP_QUESTION, EXP_SHORT } from '@/components/lab/labels';
import { OutcomeBadge } from '@/components/OutcomeBadge';
import { Term } from '@/components/Term';
import { EXP_IDS, MODEL_LABEL, QIDS, QUESTION_SHORT, metrics } from '@/lib/data';
import { frac, int, pct, secs, usd } from '@/lib/format';
import type { ExpId, Run } from '@/lib/types';

export interface Example { run: Run; question: string; note: string }

const isExp = (v: string | null): v is ExpId => v != null && (EXP_IDS as string[]).includes(v);

function FromUrl({ examples }: { examples: Record<ExpId, Example[]> }) {
  const router = useRouter();
  const param = useSearchParams().get('e');
  return <Explorer examples={examples} selected={isExp(param) ? param : 'E0'} onSelect={(e) => router.replace(`/experiments?e=${e}`, { scroll: false })} />;
}

export function ExperimentExplorer({ examples, selected }: { examples: Record<ExpId, Example[]>; selected?: ExpId }) {
  return selected ? <Explorer examples={examples} selected={selected} onSelect={() => {}} /> : <FromUrl examples={examples} />;
}

const SAY: Record<ExpId, string> = {
  E0: 'Only the question, with our instructions and the answer format. No report text at all, so a right answer would have to come from what the model already knew, or from saying it could not answer.',
  E1: 'The whole annual report with every question. For the question that compares the two companies, both reports.',
  E2: 'The same request as E1, sent to a larger model. Almost none of the requests came back.',
  E3: 'The eight pieces of each report that a search ranked closest to the question. We ran the search once and saved its results before any test, so every attempt got the same text.',
  E4: 'A short section of the report that we picked ourselves, knowing where the answer was. An ideal-case comparison, not something that could run on its own.',
};

const CONTEXT: Record<ExpId, string> = {
  E0: 'Only the question. No report text.',
  E1: 'The whole annual report (both reports for the question comparing the two companies).',
  E2: 'The same request as E1, sent to the larger model.',
  E3: (() => {
    const r = Object.values(metrics.retrieval)[0];
    return r ? `The ${r.top_k} closest chunks per company from a saved embedding search (${r.method.split(':')[1] ?? r.method}, ${int(r.chunk_size)}-character chunks overlapping by ${int(r.chunk_overlap)}).` : metrics.experiments.E3.context;
  })(),
  E4: 'A section of the report we picked by hand that contains the answer.',
};

function Measure({ label, value, note, tone, testId }: { label: React.ReactNode; value: React.ReactNode; note?: React.ReactNode; tone?: 'good' | 'bad'; testId?: string }) {
  return (
    <div className="border-t border-rule pt-3">
      <dt className="text-[0.82rem] text-muted">{label}</dt>
      <dd className={`numeral mt-2 text-[clamp(1.9rem,3vw,2.6rem)] ${tone === 'good' ? 'text-good' : tone === 'bad' ? 'text-bad' : ''}`} data-testid={testId}>{value}</dd>
      {note ? <dd className="mt-1.5 text-[0.82rem] text-soft">{note}</dd> : null}
    </div>
  );
}

function Explorer({ examples, selected, onSelect }: { examples: Record<ExpId, Example[]>; selected: ExpId; onSelect: (e: ExpId) => void }) {
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const m = metrics.by_experiment[selected];
  const exp = metrics.experiments[selected];
  const rel = metrics.reliability[selected];
  const isE2 = selected === 'E2';
  const slivers = Math.max(1, Math.round((m.mean_input_tokens ?? 0) / 1000));

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? EXP_IDS.length - 1 : (i + d + EXP_IDS.length) % EXP_IDS.length;
    if (!d && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const next = EXP_IDS[j];
    if (next) onSelect(next);
    tabs.current[j]?.focus();
  };

  return (
    <div>
      <div role="tablist" aria-label="Experiment" className="grid grid-cols-5 border-b border-[var(--line-strong)]">
        {EXP_IDS.map((e, i) => (
          <button
            key={e}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            role="tab"
            type="button"
            id={`tab-${e}`}
            aria-selected={selected === e}
            aria-controls="exp-panel"
            tabIndex={selected === e ? 0 : -1}
            onClick={() => onSelect(e)}
            onKeyDown={(ev) => onKey(ev, i)}
            className="lab-tab"
          >
            <span className="fig text-[0.95rem]">{e}</span>
            <span className="hidden text-[0.8rem] leading-snug sm:block">{EXP_SHORT[e]}</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" id="exp-panel" aria-labelledby={`tab-${selected}`} tabIndex={0} className="pt-10 outline-none" data-testid="exp-panel" data-exp={selected}>
        <div className="grid-12 gap-y-12">
          {/* what it reads */}
          <div className="lg:col-span-5">
            <p className="numeral text-[clamp(4.5rem,9vw,8rem)] text-soft" aria-hidden="true">{selected}</p>
            <h3 className="display-m mt-2">{EXP_NAME[selected]}</h3>
            <p className="mt-4 max-w-[30rem] text-[1.05rem]">{EXP_QUESTION[selected]}</p>
            <p className="mt-3 max-w-[30rem] text-soft">{SAY[selected]}</p>
            <p className="small mt-3">{MODEL_LABEL[exp.model] ?? exp.model}. {exp.repeats === 1 ? 'Asked once' : `${exp.repeats} attempts`} per question.</p>

            <div className="mt-8 border-t border-[var(--line-strong)] pt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="label">How much text the AI read</p>
                <Chip kind="measured" />
              </div>
              <p className="mt-3 flex flex-wrap items-baseline gap-x-3" data-testid="exp-input-tokens">
                <span className="numeral text-[clamp(2.6rem,5vw,3.8rem)]">{int(m.mean_input_tokens)}</span>
                <span className="text-[0.9rem] text-soft">{isE2 ? 'input tokens, in the one request that came back' : 'input tokens per test, on average'}</span>
              </p>
              <div className="lab-slivers mt-4" role="img" aria-label={`About ${slivers} thousand input tokens`}>
                {Array.from({ length: slivers }, (_, i) => <span key={i} />)}
              </div>
              <p className="small mt-2">One sliver is about 1,000 <Term k="token">tokens</Term>. The question, instructions and answer format alone are about {int(metrics.by_experiment.E0.mean_input_tokens)} (E0).</p>
            </div>
          </div>

          {/* what was measured */}
          <div className="lg:col-span-6 lg:col-start-7">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="display-s">{isE2 ? 'Why it could not be completed' : 'What we measured'}</h3>
              <Chip kind="measured" />
            </div>
            {isE2 ? (
              <div className="mt-6">
                <p className="flex gap-3 border-l-2 border-amber pl-4 text-[0.98rem]">
                  <span>
                    <span className="inline-flex items-center gap-1.5 font-medium"><Icon name="circle-slash" size={16} />Not completed.</span>{' '}
                    {frac(m.n_completed, m.n_planned)} planned tests returned an answer; {m.n_api_failed} ended with error 429 (<Term k="capacity-limit">Google&rsquo;s API ran out of capacity</Term>, shown in the log as HTTP 429 RESOURCE_EXHAUSTED).
                    E2 is excluded from every accuracy and efficiency comparison; we show it here only as a record of what happened.
                  </span>
                </p>
                <ul className="mt-6 grid grid-cols-12 gap-1" aria-label={`${rel.completed_runs} of ${rel.planned_runs} planned tests completed`}>
                  {Array.from({ length: rel.planned_runs }, (_, i) => (
                    <li key={i} className={`aspect-square ${i < rel.completed_runs ? 'bg-[var(--fg)]' : 'hatch border border-rule'}`} />
                  ))}
                </ul>
                <p className="mt-3 text-soft">
                  <span className="fig text-lg text-fg" data-testid="e2-completed">{frac(rel.completed_runs, rel.planned_runs)} completed</span>. Each square is one planned test; filled means an answer came back, striped means it did not.
                </p>
                <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5">
                  <Measure label="Requests sent to the API, including retries" value={rel.attempts} />
                  {Object.entries(rel.attempts_by_result).map(([k, v]) => (
                    <Measure key={k} label={k === 'OK' ? 'Requests that returned an answer' : `Requests ending in ${k}`} value={v} />
                  ))}
                  <Measure label="Tests left without an answer" value={rel.unresolved_runs} note={Object.keys(rel.final_error_of_unresolved_runs).map((k) => `Last error: ${k}`).join(', ')} />
                </dl>
                <p className="mt-6 max-w-[36rem] text-[0.92rem] text-soft">
                  The HTTP 401 errors were our expired access token, which we fixed by refreshing it. The 429 errors were Google&rsquo;s capacity limit for the larger model.
                  We did not keep retrying, swap in another model or buy extra capacity, so the planned comparison between E2 and E1 could not be made. The one
                  answer that did come back is not a sample and says nothing about whether a larger model is better.
                </p>
              </div>
            ) : (
              <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-7">
                <Measure label="Accuracy" value={pct(m.accuracy)} note={`${frac(m.n_correct, m.n_completed)} tests correct, including correctly saying the answer wasn't there`} tone={selected === 'E0' ? 'bad' : undefined} />
                <Measure label="Numbers right" value={pct(m.numeric_accuracy)} note={`on the ${m.n_answerable_completed} tests whose question has an answer in the report`} />
                <Measure label="Failed to answer an answerable question" value={m.outcomes.FALSE_ABSTAIN ?? 0} note="tests where the AI said it could not answer, but the report has the answer" tone={(m.outcomes.FALSE_ABSTAIN ?? 0) > 0 ? 'bad' : undefined} />
                <Measure
                  label="Confident errors"
                  value={pct(m.confident_error_rate)}
                  note={<>a wrong figure (or wrong company or year) stated as fact. Partially correct answers are counted separately: <span className="fig">{m.outcomes.PARTIAL ?? 0}</span> here.</>}
                />
                <Measure label="Answers that quote the report" value={frac(m.evidence_answers_with_quotes, m.n_completed)} note={m.evidence_accuracy == null ? 'no quotes to check' : `${pct(m.evidence_accuracy)} of those with every quote found word for word`} />
                <Measure label="Same result on every attempt" value={m.consistency == null ? 'n/a' : frac(m.consistent_questions, m.consistency_questions)} note={m.consistency == null ? 'asked once per question' : 'questions with the same result and figures each time'} />
                <Measure label={<>Response time, <Term k="median">median</Term> / <Term k="p90">p90</Term></>} value={<>{secs(m.latency_median_ms)}<span className="text-muted"> / </span>{secs(m.latency_p90_ms)}</>} />
                <Measure label="Estimated cost per response" value={usd(m.est_cost_per_call_usd)} note={`${usd(m.est_cost_per_correct_usd)} per correct answer`} />
              </dl>
            )}
          </div>
        </div>

        {selected === 'E3' ? <RetrievalInspector /> : null}

        {/* example responses */}
        <div className="mt-20 flex flex-wrap items-center gap-3 border-t border-[var(--line-strong)] pt-6">
          <h3 className="display-s">Example responses from our recorded tests</h3>
          <Chip kind="measured" />
        </div>
        <p className="mt-3 max-w-[44rem] text-[0.92rem] text-soft">We picked these because each shows something typical or instructive. The AI&rsquo;s words are shown exactly as recorded; the note above each is ours.</p>
        <div className="mt-6 grid gap-px bg-[var(--line)] xl:grid-cols-2">
          {examples[selected].map((x) => (
            <AnswerCard key={x.run.run_id} run={x.run} question={x.question} note={x.note} />
          ))}
        </div>

        {/* configuration */}
        <div className="mt-20 overflow-x-auto" tabIndex={0} role="region" aria-label="How the experiments differ, table">
          <table className="table-set min-w-[40rem]">
            <caption className="display-s pb-4 text-fg">How the experiments differ</caption>
            <thead>
              <tr>
                <th scope="col">Experiment</th>
                <th scope="col" className="!text-left">Text given to the AI</th>
                <th scope="col" className="!text-left">Model</th>
                <th scope="col">Attempts</th>
                <th scope="col">Planned</th>
                <th scope="col">Completed</th>
                <th scope="col">Mean input tokens</th>
              </tr>
            </thead>
            <tbody>
              {EXP_IDS.map((e) => {
                const s = metrics.by_experiment[e];
                return (
                  <tr key={e} className={e === selected ? 'bg-surface-2' : ''} aria-current={e === selected ? 'true' : undefined}>
                    <th scope="row"><span className="fig mr-2 text-muted">{e}</span>{EXP_SHORT[e]}</th>
                    <td className="!whitespace-normal !text-left !font-sans text-soft">{CONTEXT[e]}</td>
                    <td className="!text-left !font-sans text-soft">{MODEL_LABEL[metrics.experiments[e].model]}</td>
                    <td>{metrics.experiments[e].repeats}</td>
                    <td>{s.n_planned}</td>
                    <td className={s.n_completed < s.n_planned ? 'text-bad' : ''}>{s.n_completed}</td>
                    <td>{e === 'E2' ? 'n/a' : int(s.mean_input_tokens)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="small mt-3">The same in every experiment: prompt ANS_v2, answer format ANSWER_SCHEMA_v2, default temperature, thinking level MEDIUM, 8,192 maximum output tokens (settings ID <span className="fig">{metrics.official_settings}</span>). Attempts is per question.</p>
      </div>
    </div>
  );
}

function RetrievalInspector() {
  const [qid, setQid] = useState('C03');
  const r = metrics.retrieval[qid];
  if (!r) return null;
  const missing = r.key_quotes.filter((k) => !k.in_retrieved_context).length;
  return (
    <section aria-labelledby="ri-h" className="mt-20 border-t border-[var(--line-strong)] pt-6" data-testid="retrieval-inspector">
      <div className="grid-12 gap-y-8">
        <div className="lg:col-span-4">
          <div className="flex flex-wrap items-center gap-3">
            <h3 id="ri-h" className="display-s">Which sections the search picked</h3>
            <Chip kind="measured" />
          </div>
          <p className="mt-3 text-[0.92rem] text-soft">
            The top {r.top_k} <Term k="chunk">chunks</Term> of {int(r.chunk_size)} characters per company, ranked by how close their <Term k="embedding">embedding</Term> is to the question&rsquo;s
            (model <span className="fig">{r.method.split(':')[1] ?? r.method}</span>). Saved before the tests, so all three attempts got the same text.
          </p>
          <label className="label mt-6 block" htmlFor="ri-q">Question</label>
          <select id="ri-q" value={qid} onChange={(e) => setQid(e.target.value)} className="btn mt-2 w-full !justify-start">
            {QIDS.map((q) => (
              <option key={q} value={q}>{q} {QUESTION_SHORT[q]}</option>
            ))}
          </select>
          <p className="mt-6 text-[0.92rem]">
            {r.key_quotes.length === 0 ? (
              'The report has no answer to this question, so there was nothing to find.'
            ) : missing ? (
              <span className="inline-flex items-start gap-1.5 text-bad"><Icon name="x" size={16} className="mt-0.5 shrink-0" /><span><b className="font-medium">{missing} of {r.key_quotes.length}</b> passages needed for the answer were not among the sections picked.</span></span>
            ) : (
              <span className="inline-flex items-start gap-1.5 text-good"><Icon name="check" size={16} className="mt-0.5 shrink-0" /><span><b className="font-medium">All {r.key_quotes.length}</b> passages needed for the answer were among the sections picked.</span></span>
            )}
          </p>
          <p className="small mt-4">Results of the three attempts:</p>
          <ul className="mt-1 grid gap-1 text-[0.85rem]">
            {r.e3_outcomes.map((o, i) => (
              <li key={i} className="flex items-baseline gap-2"><span className="fig text-[0.75rem] text-muted">{i + 1}</span><OutcomeBadge outcome={o} /></li>
            ))}
          </ul>
        </div>
        <div className="lg:col-span-4 lg:col-start-6">
          <h4 className="label">Sections picked, {int(r.context_chars)} characters in all</h4>
          <ol className="mt-3 border-t border-rule">
            {r.chunks.map((c) => (
              <li key={c.id} className="grid grid-cols-[1.5rem_minmax(0,1fr)_3rem] items-baseline gap-2 border-b border-rule py-1.5 text-[0.8rem]">
                <span className="fig text-muted">{c.rank}</span>
                <span className="min-w-0"><span className="fig block text-[0.7rem] text-muted">{c.id}</span><span className="block truncate text-soft">{c.preview}&hellip;</span></span>
                <span className="fig text-right text-[0.72rem] text-muted" title="Similarity score: higher means closer to the question">{c.score.toFixed(3)}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="lg:col-span-3 lg:col-start-10">
          <h4 className="label">Passages the answer needs, from our answer key</h4>
          {r.key_quotes.length ? (
            <ul className="mt-3 grid gap-2">
              {r.key_quotes.map((k) => (
                <li key={k.quote} className={`border-l-2 pl-3 ${k.in_retrieved_context ? 'border-good' : 'border-bad'}`}>
                  <p className={`flex items-center gap-1 text-[0.75rem] font-medium ${k.in_retrieved_context ? 'text-good' : 'text-bad'}`}><Icon name={k.in_retrieved_context ? 'check' : 'x'} size={13} />{k.in_retrieved_context ? 'Among the sections picked' : 'Not among the sections picked'}</p>
                  <p className="fig mt-1 break-words text-[0.72rem] text-soft">{k.quote}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[0.85rem] text-soft">None. This question has no answer in the report.</p>
          )}
        </div>
      </div>
    </section>
  );
}

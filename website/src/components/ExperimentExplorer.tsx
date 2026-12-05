'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { AnswerCard } from '@/components/AnswerCard';
import { Provenance, Stat } from '@/components/ui';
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

function Explorer({ examples, selected, onSelect }: { examples: Record<ExpId, Example[]>; selected: ExpId; onSelect: (e: ExpId) => void }) {
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const m = metrics.by_experiment[selected];
  const exp = metrics.experiments[selected];
  const rel = metrics.reliability[selected];
  const isE2 = selected === 'E2';
  const squares = Math.max(1, Math.round((m.mean_input_tokens ?? 0) / 1000));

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
    <div className="wrap pb-10">
      <div role="tablist" aria-label="Experiment" className="grid grid-cols-5 gap-1.5 sm:gap-2">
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
            className="btn flex-col !items-start !gap-0 !px-2 !py-2 text-left sm:!px-4 sm:!py-3"
          >
            <span className="fig text-base sm:text-lg">{e}</span>
            <span className="hidden text-xs font-normal opacity-80 sm:block">{metrics.experiments[e].label}</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" id="exp-panel" aria-labelledby={`tab-${selected}`} tabIndex={0} className="mt-8 outline-none" data-testid="exp-panel" data-exp={selected}>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <p className="fig text-ledger">{selected}</p>
            <h2 className="mt-1 text-[clamp(1.9rem,4vw,3rem)]">{exp.label}</h2>
            <p className="mt-2 text-sm text-muted">Model: {MODEL_LABEL[exp.model] ?? exp.model}. {exp.repeats === 1 ? 'One run' : `${exp.repeats} repeats`} per question.</p>
            <h3 className="mt-7 font-sans text-sm font-medium tracking-normal text-muted">What the model receives</h3>
            <p className="mt-1 text-lg text-paper">{exp.context}</p>
            {isE2 ? (
              <p className="mt-4 rounded-sm border border-amber/50 bg-amber/10 px-4 py-3 text-[0.95rem]">
                Not completed. {frac(m.n_completed, m.n_planned)} planned runs returned an answer; {m.n_api_failed} ended with HTTP 429
                RESOURCE_EXHAUSTED. E2 is excluded from every accuracy and efficiency comparison and appears here only as a record of execution
                reliability.
              </p>
            ) : null}
          </div>

          <div className="panel p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-sans text-sm font-medium tracking-normal text-muted">Size of the request</h3>
              <Provenance kind="measured" />
            </div>
            <p className="fig mt-2 text-[clamp(2rem,5vw,3rem)] leading-none text-paper" data-testid="exp-input-tokens">
              {int(m.mean_input_tokens)}
              <span className="ml-2 text-base text-muted">{isE2 ? 'input tokens, the one completed call' : 'input tokens per call, mean'}</span>
            </p>
            <div className="mt-4 flex flex-wrap gap-[3px]" role="img" aria-label={`About ${squares} thousand input tokens`}>
              {Array.from({ length: squares }, (_, i) => (
                <span key={i} className="h-2.5 w-2.5 rounded-[1px] bg-paper" />
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">One square is about 1,000 input tokens. The prompt and schema alone are about {int(metrics.by_experiment.E0.mean_input_tokens)} tokens (E0).</p>
            {!isE2 ? (
              <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
                <div><dt className="text-muted">Cached input</dt><dd className="fig text-paper">{int(m.mean_cached_input_tokens)}</dd></div>
                <div><dt className="text-muted">Output</dt><dd className="fig text-paper">{int(m.mean_output_tokens)}</dd></div>
                <div><dt className="text-muted">Thinking</dt><dd className="fig text-paper">{int(m.mean_thinking_tokens)}</dd></div>
              </dl>
            ) : null}
          </div>
        </div>

        {/* configuration */}
        <h3 className="mt-12 text-2xl">How the setups differ</h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse text-sm">
            <caption className="sr-only">Configuration of the five experiments</caption>
            <thead>
              <tr className="border-b border-rule text-left text-muted">
                <th scope="col" className="py-2 pr-4 font-normal">ID</th>
                <th scope="col" className="py-2 pr-4 font-normal">Context</th>
                <th scope="col" className="py-2 pr-4 font-normal">Model</th>
                <th scope="col" className="py-2 pr-4 text-right font-normal">Repeats</th>
                <th scope="col" className="py-2 pr-4 text-right font-normal">Planned</th>
                <th scope="col" className="py-2 pr-4 text-right font-normal">Completed</th>
                <th scope="col" className="py-2 text-right font-normal">Mean input tokens</th>
              </tr>
            </thead>
            <tbody>
              {EXP_IDS.map((e) => {
                const s = metrics.by_experiment[e];
                return (
                  <tr key={e} className={`border-b border-rule/60 ${e === selected ? 'bg-ink-3 text-paper' : 'text-soft'}`} aria-current={e === selected ? 'true' : undefined}>
                    <th scope="row" className="fig py-2 pl-2 pr-4 text-left font-medium text-ledger">{e}</th>
                    <td className="py-2 pr-4">{metrics.experiments[e].label}</td>
                    <td className="py-2 pr-4">{MODEL_LABEL[metrics.experiments[e].model]}</td>
                    <td className="fig py-2 pr-4 text-right">{metrics.experiments[e].repeats}</td>
                    <td className="fig py-2 pr-4 text-right">{s.n_planned}</td>
                    <td className={`fig py-2 pr-4 text-right ${s.n_completed < s.n_planned ? 'text-amber' : ''}`}>{s.n_completed}</td>
                    <td className="fig py-2 pr-2 text-right">{e === 'E2' ? 'n/a' : int(s.mean_input_tokens)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-muted">
          Held constant: prompt ANS_v2, answer schema v2, default temperature, medium thinking level, 8,192 maximum output tokens ({metrics.official_settings}).
        </p>

        {/* measured */}
        <div className="mt-12 flex flex-wrap items-center gap-3">
          <h3 className="text-2xl">{isE2 ? 'Execution reliability' : 'What was measured'}</h3>
          <Provenance kind="measured" />
        </div>
        {isE2 ? (
          <div className="mt-5 grid gap-8 lg:grid-cols-2">
            <div>
              <ul className="grid grid-cols-8 gap-1.5" aria-label={`${rel.completed_runs} of ${rel.planned_runs} planned runs completed`}>
                {Array.from({ length: rel.planned_runs }, (_, i) => (
                  <li key={i} className={`aspect-square rounded-sm ${i < rel.completed_runs ? 'bg-ledger' : 'hatch border border-rule'}`} />
                ))}
              </ul>
              <p className="mt-3 text-soft">
                <span className="fig text-xl text-paper" data-testid="e2-completed">{frac(rel.completed_runs, rel.planned_runs)} completed</span>. Each square is one planned run.
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
              <Stat label="API attempts made" value={rel.attempts} />
              {Object.entries(rel.attempts_by_result).map(([k, v]) => (
                <Stat key={k} label={k === 'OK' ? 'Attempts that returned an answer' : `Attempts ending in ${k}`} value={v} tone={k === 'OK' ? 'ledger' : 'amber'} />
              ))}
              <Stat label="Runs left unresolved" value={rel.unresolved_runs} note={Object.keys(rel.final_error_of_unresolved_runs).map((k) => `Final error: ${k}`).join(', ')} tone="amber" />
            </dl>
            <p className="prose-fb lg:col-span-2">
              The HTTP 401 attempts were an expired access token, fixed by refreshing it. The 429 responses are a capacity limit on the larger model. No
              further requests were sent, no other model or provider was substituted, and no capacity was purchased. The planned comparison between E2
              and E1 could not be made.
            </p>
          </div>
        ) : (
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-4">
            <Stat label="Accuracy" value={pct(m.accuracy)} note={`${frac(m.n_correct, m.n_completed)} completed runs`} tone={selected === 'E0' ? 'amber' : 'ledger'} />
            <Stat label="Numeric accuracy" value={pct(m.numeric_accuracy)} note={`${m.n_answerable_completed} runs on answerable questions`} />
            <Stat label="Confident errors" value={pct(m.confident_error_rate)} note="Wrong answer stated as fact" />
            <Stat label="Wrongly declined" value={m.outcomes.FALSE_ABSTAIN ?? 0} note="Runs declining an answerable question" tone={(m.outcomes.FALSE_ABSTAIN ?? 0) > 0 ? 'amber' : 'paper'} />
            <Stat label="Answers that quote evidence" value={frac(m.evidence_answers_with_quotes, m.n_completed)} note={m.evidence_accuracy == null ? 'No quotes to check' : `${pct(m.evidence_accuracy)} of those with every quote verbatim`} />
            <Stat label="Consistent across repeats" value={m.consistency == null ? 'n/a' : `${frac(m.consistent_questions, m.consistency_questions)}`} note={m.consistency == null ? 'Ran once per question' : 'Questions with the same outcome and values each time'} />
            <Stat label="Latency, median / p90" value={`${secs(m.latency_median_ms)} / ${secs(m.latency_p90_ms)}`} />
            <Stat label="Est. cost per call" value={usd(m.est_cost_per_call_usd)} note={`${usd(m.est_cost_per_correct_usd)} per correct answer`} />
          </dl>
        )}

        {selected === 'E3' ? <RetrievalInspector /> : null}

        {/* examples */}
        <div className="mt-12 flex flex-wrap items-center gap-3">
          <h3 className="text-2xl">Answers from the saved runs</h3>
          <Provenance kind="measured" />
        </div>
        <div className="mt-5 grid gap-5 xl:grid-cols-2">
          {examples[selected].map((x) => (
            <AnswerCard key={x.run.run_id} run={x.run} question={x.question} note={x.note} />
          ))}
        </div>
      </div>
    </div>
  );
}

function RetrievalInspector() {
  const [qid, setQid] = useState('C03');
  const r = metrics.retrieval[qid];
  if (!r) return null;
  return (
    <section aria-labelledby="ri-h" className="mt-12">
      <div className="flex flex-wrap items-center gap-3">
        <h3 id="ri-h" className="text-2xl">What retrieval selected</h3>
        <Provenance kind="measured" />
      </div>
      <p className="prose-fb mt-2">
        Method {r.method}, top {r.top_k} per company, {int(r.chunk_size)}-character chunks with {r.chunk_overlap} overlap. The context was frozen before the
        model runs.
      </p>
      <label className="mt-4 block text-sm text-muted" htmlFor="ri-q">Question</label>
      <select id="ri-q" value={qid} onChange={(e) => setQid(e.target.value)} className="btn mt-1 w-full max-w-xl !justify-start">
        {QIDS.map((q) => (
          <option key={q} value={q}>{q} {QUESTION_SHORT[q]}</option>
        ))}
      </select>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div>
          <h4 className="text-sm font-medium text-muted">Retrieved chunks ({int(r.context_chars)} characters in total)</h4>
          <ol className="mt-2 divide-y divide-rule/60 border-y border-rule/60">
            {r.chunks.map((c) => (
              <li key={c.id} className="grid grid-cols-[2rem_6.5rem_1fr_3.2rem] items-baseline gap-2 py-1.5 text-sm">
                <span className="fig text-muted">{c.rank}</span>
                <span className="fig text-soft">{c.id}</span>
                <span className="truncate text-soft">{c.preview}&hellip;</span>
                <span className="fig text-right text-muted" title="Similarity score">{c.score.toFixed(3)}</span>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h4 className="text-sm font-medium text-muted">Key evidence passages from the answer key</h4>
          {r.key_quotes.length ? (
            <ul className="mt-2 space-y-2">
              {r.key_quotes.map((k) => (
                <li key={k.quote} className="rounded-sm bg-ink-3 px-3 py-2">
                  <p className={`text-xs font-semibold ${k.in_retrieved_context ? 'text-ledger' : 'text-amber'}`}>
                    {k.in_retrieved_context ? 'In the retrieved context' : 'Not in the retrieved context'}
                  </p>
                  <p className="fig mt-1 break-words text-[0.78rem] text-soft">{k.quote}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-soft">None. This question has no answer in the filing, so there is no passage to retrieve.</p>
          )}
          <p className="mt-3 text-sm text-muted">
            Outcomes of the three repeats: <span className="fig text-soft">{r.e3_outcomes.join(', ')}</span>
          </p>
        </div>
      </div>
    </section>
  );
}

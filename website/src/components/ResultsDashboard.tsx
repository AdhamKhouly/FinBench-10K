'use client';

import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { BarRows, ChartDefs, ChartFrame, DataTable, Dumbbell, Legend, StackRows, type BarRow, type StackRow } from '@/components/charts';
import { Chip, Label } from '@/components/ds';
import { Ticker } from '@/components/Ticker';
import { aggregate, type Aggregate } from '@/lib/aggregate';
import { CATEGORY_LABEL, COMPARABLE, EXP_IDS, OUTCOME_LABEL, QIDS, QUESTION_SHORT, SHORT_LABEL, TAG_LABEL, metrics } from '@/lib/data';
import { frac, int, pct, points, secs, usd } from '@/lib/format';
import { runs } from '@/lib/runs';
import type { ExpId, Run } from '@/lib/types';

const COMPANIES = [['all', 'All companies'], ['costco', 'Costco'], ['nike', 'Nike'], ['both', 'Both filings']] as const;
const CATEGORIES = Object.keys(CATEGORY_LABEL);
const OUTCOME_ORDER = ['CORRECT', 'CORRECT_ABSTAIN', 'PARTIAL', 'FALSE_ABSTAIN', 'CONFIDENT_ERROR', 'EXEC_FAIL'];
const OUTCOME_TONE: Record<string, StackRow['segments'][number]['tone']> = { CORRECT: 'good', CORRECT_ABSTAIN: 'ink', PARTIAL: 'signal', FALSE_ABSTAIN: 'bad', CONFIDENT_ERROR: 'bad', EXEC_FAIL: 'hatch' };
const CELL: Record<string, string> = {
  CORRECT: 'bg-[var(--good-fill)]', CORRECT_ABSTAIN: 'bg-[var(--fg)]', PARTIAL: 'bg-amber', FALSE_ABSTAIN: 'bg-[var(--bad-fill)]', CONFIDENT_ERROR: 'bg-[var(--bad-fill)]', EXEC_FAIL: 'hatch border border-rule',
};
const expLabel = (e: ExpId) => (
  <>
    <span className="fig mr-1.5 text-muted">{e}</span>
    {SHORT_LABEL[e]}
  </>
);
const nice = (v: number) => {
  const p = 10 ** Math.floor(Math.log10(v));
  const m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
};

/** A section of the results page: one surface, a finding as the headline, then its charts. */
function Part({ id, surface, n, label, title, lede, children }: { id: string; surface: 'paper' | 'night'; n: string; label: string; title: string; lede?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={`${surface} section-pad scroll-mt-32`}>
      <div className="wrap">
        <div className="grid-12 gap-y-5">
          <div className="lg:col-span-7">
            <Label n={n}>{label}</Label>
            <h2 id={`${id}-h`} className="display-m mt-4">{title}</h2>
          </div>
          {lede ? <div className="lede lg:col-span-4 lg:col-start-9 lg:self-end">{lede}</div> : null}
        </div>
        <div className="mt-12">{children}</div>
      </div>
    </section>
  );
}

export function ResultsDashboard() {
  const [exps, setExps] = useState<ExpId[]>(COMPARABLE);
  const [company, setCompany] = useState<string>('all');
  const [category, setCategory] = useState<string>('all');
  const [qid, setQid] = useState<string>('all');
  const [noCache, setNoCache] = useState(false);

  const filtered = useMemo(
    () => runs.filter((r) => (company === 'all' || r.company_scope === company) && (category === 'all' || r.category === category) && (qid === 'all' || r.qid === qid)),
    [company, category, qid],
  );
  const agg = useMemo(() => {
    const out = {} as Record<ExpId, Aggregate>;
    for (const e of EXP_IDS) out[e] = aggregate(filtered.filter((r) => r.experiment_id === e));
    return out;
  }, [filtered]);

  const shown = COMPARABLE.filter((e) => exps.includes(e));
  const questions = QIDS.filter((q) => filtered.some((r) => r.qid === q));
  const anyFilter = company !== 'all' || category !== 'all' || qid !== 'all' || exps.length !== COMPARABLE.length;
  const reset = () => {
    setExps(COMPARABLE);
    setCompany('all');
    setCategory('all');
    setQid('all');
  };
  const toggle = (e: ExpId) => setExps((cur) => (cur.includes(e) ? (cur.length > 1 ? cur.filter((x) => x !== e) : cur) : COMPARABLE.filter((x) => x === e || cur.includes(x))));
  const shownRuns = filtered.filter((r) => r.experiment_id !== 'E2' && exps.includes(r.experiment_id)).length;
  const empty = questions.length === 0;
  const e2 = agg.E2;
  const e2Placeholder = `${frac(e2.n_completed, e2.n_planned)} completed. Not comparable.`;
  const maxOf = (f: (a: Aggregate) => number | null) => Math.max(1e-9, ...shown.map((e) => f(agg[e]) ?? 0));
  const tone = (e: ExpId): BarRow['tone'] => (e === 'E0' ? 'bad' : 'ink');
  const cmp = metrics.comparisons;

  /* ---------------------------------------------------------------- quality */
  const accuracyRows: BarRow[] = [
    ...shown.map((e): BarRow => ({
      key: e, name: `${e} ${SHORT_LABEL[e]}`, label: expLabel(e), share: agg[e].accuracy, tone: tone(e),
      display: `${pct(agg[e].accuracy)} (${agg[e].n_correct}/${agg[e].n_completed})`,
      tip: `${pct(agg[e].accuracy)} accuracy: ${frac(agg[e].n_correct, agg[e].n_completed)} completed runs correct or correctly declined. SD across repeats ${points(agg[e].accuracy_sd_across_repeats)}.`,
    })),
    { key: 'E2', label: expLabel('E2'), share: null, display: '', placeholder: e2Placeholder },
  ];
  const numericRows = shown.map((e): BarRow => ({
    key: e, name: `${e} ${SHORT_LABEL[e]}`, label: expLabel(e), share: agg[e].numeric_accuracy, tone: 'ink',
    display: agg[e].n_answerable_completed ? `${pct(agg[e].numeric_accuracy)} of ${agg[e].n_answerable_completed}` : 'no answerable runs',
    tip: `${pct(agg[e].numeric_accuracy)} of ${agg[e].n_answerable_completed} runs on answerable questions had every figure right in value, unit and basis. Confident errors ${pct(agg[e].confident_error_rate)}.`,
  }));
  const evidenceRows = shown.map((e): StackRow => {
    const a = agg[e];
    const bad = a.evidence_answers_with_quotes - a.evidence_all_verbatim;
    return {
      key: e, name: `${e} ${SHORT_LABEL[e]}`, label: expLabel(e), total: a.n_completed,
      segments: [
        { key: 'verbatim', value: a.evidence_all_verbatim, tone: 'good', label: 'every quote verbatim' },
        { key: 'unsupported', value: bad, tone: 'bad', label: 'a quote not found' },
        { key: 'none', value: a.evidence_answers_without_quotes, tone: 'hatch', label: 'no quote' },
      ],
      display: `${a.evidence_answers_with_quotes} of ${a.n_completed} quoted`,
      tip: `${a.evidence_all_verbatim} answers with every quote verbatim, ${bad} with a quote not found in the filing, ${a.evidence_answers_without_quotes} with no quote, of ${a.n_completed} completed.`,
    };
  });

  /* ---------------------------------------------------------------- cost */
  const costKey = (a: Aggregate) => (noCache ? a.est_cost_per_call_usd_no_cache : a.est_cost_per_call_usd) ?? 0;
  const maxCost = maxOf((a) => a.est_cost_per_call_usd_no_cache);
  const maxPer = maxOf((a) => a.est_cost_per_correct_usd_no_cache);

  /* ---------------------------------------------------------------- tokens and time */
  const maxIn = maxOf((a) => a.mean_input_tokens);
  const maxOut = maxOf((a) => (a.mean_output_tokens ?? 0) + (a.mean_thinking_tokens ?? 0));
  const maxLat = maxOf((a) => a.latency_p90_ms);
  const inputRows = shown.map((e): StackRow => {
    const a = agg[e];
    const cached = a.mean_cached_input_tokens ?? 0;
    return {
      key: e, name: `${e} ${SHORT_LABEL[e]}`, label: expLabel(e), total: a.mean_input_tokens ?? 0,
      segments: [
        { key: 'fresh', value: Math.max(0, (a.mean_input_tokens ?? 0) - cached), tone: 'ink', label: 'input' },
        { key: 'cached', value: cached, tone: 'hatch', label: 'cached input' },
      ],
      display: int(a.mean_input_tokens),
      tip: `${int(a.mean_input_tokens)} input tokens per call on average, of which ${int(cached)} were read from the implicit cache.`,
    };
  });
  const outRows = shown.map((e): StackRow => {
    const a = agg[e];
    return {
      key: e, name: `${e} ${SHORT_LABEL[e]}`, label: expLabel(e), total: (a.mean_output_tokens ?? 0) + (a.mean_thinking_tokens ?? 0),
      segments: [
        { key: 'output', value: a.mean_output_tokens ?? 0, tone: 'ink', label: 'output' },
        { key: 'thinking', value: a.mean_thinking_tokens ?? 0, tone: 'muted', label: 'thinking' },
      ],
      display: `${int(a.mean_output_tokens)} / ${int(a.mean_thinking_tokens)}`,
      tip: `${int(a.mean_output_tokens)} output and ${int(a.mean_thinking_tokens)} thinking tokens per call on average. Both are billed as output.`,
    };
  });
  const latencyRows = shown.map((e): BarRow => ({
    key: e, name: `${e} ${SHORT_LABEL[e]}`, label: expLabel(e), share: (agg[e].latency_median_ms ?? 0) / maxLat, mark: (agg[e].latency_p90_ms ?? 0) / maxLat, tone: 'ink',
    display: `${secs(agg[e].latency_median_ms)} / ${secs(agg[e].latency_p90_ms)}`,
    tip: `Median ${secs(agg[e].latency_median_ms)}; nine in ten calls finished within ${secs(agg[e].latency_p90_ms)}.`,
  }));

  /* ---------------------------------------------------------------- outcomes and reliability */
  const outcomeRows = shown.map((e): StackRow => {
    const a = agg[e];
    return {
      key: e, name: `${e} ${SHORT_LABEL[e]}`, label: expLabel(e), total: a.n_planned,
      segments: OUTCOME_ORDER.map((o) => ({ key: o, value: a.outcomes[o] ?? 0, tone: OUTCOME_TONE[o] ?? 'muted', label: OUTCOME_LABEL[o] ?? o })),
      display: `${a.n_planned} runs`,
      tip: OUTCOME_ORDER.filter((o) => a.outcomes[o]).map((o) => `${OUTCOME_LABEL[o]} ${a.outcomes[o]}`).join(', '),
    };
  });
  const maxAttempts = Math.max(...EXP_IDS.map((e) => metrics.reliability[e].attempts));
  const reliabilityRows = EXP_IDS.map((e): StackRow => {
    const r = metrics.reliability[e];
    const by = r.attempts_by_result;
    return {
      key: e, name: `${e} ${SHORT_LABEL[e]}`, label: expLabel(e), total: r.attempts,
      segments: [
        { key: 'ok', value: by.OK ?? 0, tone: 'ink', label: 'answer returned' },
        { key: '401', value: by['HTTP 401'] ?? 0, tone: 'hatch', label: 'HTTP 401' },
        { key: '429', value: by['HTTP 429'] ?? 0, tone: 'bad', label: 'HTTP 429' },
        { key: '503', value: by['HTTP 503'] ?? 0, tone: 'line', label: 'HTTP 503' },
      ],
      display: `${frac(r.completed_runs, r.planned_runs)} runs`,
      tip: `${r.attempts} attempts: ${by.OK ?? 0} returned an answer, ${by['HTTP 401'] ?? 0} HTTP 401, ${by['HTTP 429'] ?? 0} HTTP 429, ${by['HTTP 503'] ?? 0} HTTP 503. ${frac(r.completed_runs, r.planned_runs)} planned runs completed.`,
    };
  });

  const T = (caption: string, head: string[], rows: (string | number)[][]) => <DataTable caption={caption} head={head} rows={rows} />;
  const row = (e: ExpId) => `${e} ${SHORT_LABEL[e]}`;

  return (
    <div className="results">
      <ChartDefs />
      {/* ------------------------------------------------------------ filters */}
      <form className="night z-30 border-y border-rule bg-night-2/95 backdrop-blur md:sticky md:top-14" aria-label="Filters" onSubmit={(e) => e.preventDefault()}>
        <div className="wrap py-3">
          <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
            <fieldset>
              <legend className="label">Experiment</legend>
              <div className="mt-1.5 flex gap-1">
                {COMPARABLE.map((e) => (
                  <button key={e} type="button" className="btn fig !min-h-10 !px-3" aria-pressed={exps.includes(e)} onClick={() => toggle(e)} title={SHORT_LABEL[e]}>
                    {e}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="label">
              Company
              <select className="btn mt-1.5 block !min-h-10 !justify-start font-sans normal-case tracking-normal" value={company} onChange={(e) => setCompany(e.target.value)} data-testid="filter-company">
                {COMPANIES.map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </label>
            <label className="label">
              Category
              <select className="btn mt-1.5 block !min-h-10 !justify-start font-sans normal-case tracking-normal" value={category} onChange={(e) => setCategory(e.target.value)} data-testid="filter-category">
                <option value="all">All categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>
                ))}
              </select>
            </label>
            <label className="label min-w-0">
              Question
              <select className="btn mt-1.5 block !min-h-10 max-w-[78vw] !justify-start font-sans normal-case tracking-normal sm:max-w-xs" value={qid} onChange={(e) => setQid(e.target.value)} data-testid="filter-question">
                <option value="all">All questions</option>
                {QIDS.map((q) => (
                  <option key={q} value={q}>{q} {QUESTION_SHORT[q]}</option>
                ))}
              </select>
            </label>
            <button type="button" className="btn !min-h-10" onClick={reset} disabled={!anyFilter}>Reset</button>
          </div>
          <p className="mt-2 text-[0.85rem] text-soft" role="status" aria-live="polite" data-testid="filter-status">
            Showing {shownRuns} completed or planned runs on {questions.length} {questions.length === 1 ? 'question' : 'questions'} in {shown.join(', ')}.
          </p>
        </div>
      </form>

      {empty ? (
        <section className="paper section-pad">
          <div className="wrap text-center" data-testid="empty">
            <p className="display-s">No runs match these filters.</p>
            <p className="mt-2 text-soft">The company, category and question you picked do not overlap.</p>
            <button type="button" className="btn btn-primary mt-6" onClick={reset}>Reset filters</button>
          </div>
        </section>
      ) : (
        <>
          {/* ============================================================ 01 accuracy */}
          <Part id="accuracy-part" surface="paper" n="01" label="Accuracy" title="With the right page in front of it, the model got every run right." lede={<p>The headline is about all runs. The charts follow your filters. E2 never gets a bar: one completed run is not a sample.</p>}>
            <ul className="grid grid-cols-2 gap-y-10 border-t border-[var(--line-strong)] sm:grid-cols-3 lg:grid-cols-5" data-testid="kpis">
              {shown.map((e, i) => {
                const a = agg[e];
                return (
                  <li key={e} className={`pt-5 sm:pr-6 ${i ? 'lg:border-l lg:border-rule lg:pl-6' : ''}`} data-kpi={e}>
                    <p className="text-[0.9rem] font-medium">{expLabel(e)}</p>
                    <p className={`numeral numeral-l mt-3 ${e === 'E0' ? 'text-bad' : ''}`}>
                      <Ticker text={pct(a.accuracy)} />
                    </p>
                    <p className="fig mt-2 text-[0.78rem] text-muted">{frac(a.n_correct, a.n_completed)} correct</p>
                  </li>
                );
              })}
              <li className="pt-5 lg:border-l lg:border-rule lg:pl-6" data-kpi="E2">
                <p className="text-[0.9rem] font-medium">{expLabel('E2')}</p>
                <p className="hatch mt-3 flex min-h-[clamp(2.4rem,5vw,4.6rem)] items-center border border-rule px-3 text-[0.85rem] text-soft">Not comparable</p>
                <p className="fig mt-2 text-[0.8rem] text-muted">{frac(e2.n_completed, e2.n_planned)} completed</p>
              </li>
            </ul>

            <div className="mt-16 grid gap-x-14 gap-y-14 lg:grid-cols-2">
              <ChartFrame
                id="accuracy"
                title="Accuracy: completed runs scored correct or correctly declined"
                note="E2 has no bar. One completed run is not a sample, so it is shown as a completion count only."
                table={T('Accuracy by experiment', ['Experiment', 'Accuracy', 'Correct', 'Completed', 'SD across repeats'], shown.map((e) => [row(e), pct(agg[e].accuracy), agg[e].n_correct, agg[e].n_completed, points(agg[e].accuracy_sd_across_repeats)]))}
              >
                <BarRows rows={accuracyRows} label="Accuracy by experiment" />
              </ChartFrame>
              <ChartFrame
                id="numeric"
                title="Numeric accuracy: every figure right in value, unit and basis, answerable questions only"
                note={`Confident errors: ${shown.map((e) => `${e} ${pct(agg[e].confident_error_rate)}`).join(', ')}. When the model was not right it declined.`}
                table={T('Numeric accuracy by experiment', ['Experiment', 'Numeric accuracy', 'Answerable runs', 'Abstention accuracy', 'Schema-valid'], shown.map((e) => [row(e), pct(agg[e].numeric_accuracy), agg[e].n_answerable_completed, pct(agg[e].abstention_accuracy), pct(agg[e].schema_compliance)]))}
              >
                <BarRows rows={numericRows} label="Numeric accuracy by experiment" />
              </ChartFrame>
            </div>
          </Part>

          {/* ============================================================ 02 evidence */}
          <Part id="evidence-part" surface="night" n="02" label="Evidence and consistency" title="Most quotes were word for word, and repeats mostly agreed." lede={<p>A quote counts only if it is found word for word in the filing it names. That shows it exists, not that it supports the answer.</p>}>
            <div className="grid gap-x-14 gap-y-14 lg:grid-cols-2">
              <ChartFrame
                id="evidence"
                title="Answers that quote the filing, and whether every quote is verbatim"
                note="Answers with no quote are counted separately, not as good citations. E1's unsupported quotes are all on question C02."
                table={T('Evidence by experiment', ['Experiment', 'Every quote verbatim', 'A quote not verbatim', 'No quote', 'Completed'], shown.map((e) => [row(e), agg[e].evidence_all_verbatim, agg[e].evidence_answers_with_quotes - agg[e].evidence_all_verbatim, agg[e].evidence_answers_without_quotes, agg[e].n_completed]))}
              >
                <StackRows rows={evidenceRows} label="Evidence by experiment" />
                <Legend items={[{ label: 'Every quote verbatim', tone: 'good' }, { label: 'A quote not found', tone: 'bad' }, { label: 'No quote', tone: 'hatch' }]} />
              </ChartFrame>
              <ChartFrame
                id="consistency"
                title="Consistency: questions with the same outcome and the same values in every repeat"
                note="E0 ran once per question, so it has no consistency figure."
                table={T('Consistency by experiment', ['Experiment', 'Consistent questions', 'Questions repeated'], shown.map((e) => [row(e), agg[e].consistent_questions, agg[e].consistency_questions]))}
              >
                <ul className="grid gap-1" aria-label="Consistency by experiment" style={{ '--lw': '9.5rem' } as React.CSSProperties}>
                  {shown.map((e) => {
                    const a = agg[e];
                    return (
                      <li key={e} className="chart-row" data-row={e} tabIndex={0} aria-label={`${e} ${SHORT_LABEL[e]}: ${a.consistency_questions ? `${frac(a.consistent_questions, a.consistency_questions)} questions consistent` : 'not repeated'}`}>
                        <span className="chart-label">{expLabel(e)}</span>
                        {a.consistency_questions ? (
                          <>
                            <span className="chart-track !flex h-[22px] items-center gap-1" aria-hidden="true">
                              {Array.from({ length: a.consistency_questions }, (_, i) => (
                                <span key={i} className={`h-4 max-w-9 flex-1 transition-colors duration-500 ${i < a.consistent_questions ? 'bg-[var(--fg)]' : 'bg-[var(--bad-fill)]'}`} />
                              ))}
                            </span>
                            <span className="chart-value fig">{frac(a.consistent_questions, a.consistency_questions)}</span>
                          </>
                        ) : (
                          <span className="chart-ph text-[0.82rem] text-muted">Not repeated</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <Legend items={[{ label: 'Same outcome and values each repeat', tone: 'ink' }, { label: 'Changed between repeats', tone: 'bad' }]} />
              </ChartFrame>
            </div>
          </Part>

          {/* ============================================================ 03 cost */}
          <Part
            id="cost-part"
            surface="paper"
            n="03"
            label="Accuracy and cost"
            title="Retrieval kept most of the accuracy for a fraction of the cost."
            lede={<p>Estimated cost is token counts times list prices, not an invoice. Judge and embedding calls are not included.</p>}
          >
            <div className="grid-12 gap-y-12">
              <div className="lg:col-span-8">
                <ChartFrame
                  id="frontier"
                  title="Accuracy against estimated cost per call"
                  note="E4 is drawn hollow: a person chose its excerpt knowing where the answer was, so it is a bound, not a deployable set-up."
                  table={T('Accuracy and estimated cost per call', ['Experiment', 'Accuracy', 'Cost per call', 'Without cache'], shown.map((e) => [row(e), pct(agg[e].accuracy), usd(agg[e].est_cost_per_call_usd), usd(agg[e].est_cost_per_call_usd_no_cache)]))}
                >
                  <div className="mb-2 flex flex-wrap items-center gap-2" role="group" aria-label="Cost basis">
                    <button type="button" className="btn !min-h-9 !px-3 text-[0.82rem]" aria-pressed={!noCache} onClick={() => setNoCache(false)} data-testid="cost-cache">With implicit caching</button>
                    <button type="button" className="btn !min-h-9 !px-3 text-[0.82rem]" aria-pressed={noCache} onClick={() => setNoCache(true)} data-testid="cost-nocache">Without caching</button>
                  </div>
                  <Scatter points={shown.map((e) => ({ id: e, name: SHORT_LABEL[e], x: costKey(agg[e]), y: agg[e].accuracy ?? 0, bound: e === 'E4', detail: [`${frac(agg[e].n_correct, agg[e].n_completed)} correct`, `${int(agg[e].mean_input_tokens)} input tokens a call`, `median ${secs(agg[e].latency_median_ms)}`] }))} xMax={nice(maxCost * 1.08)} />
                </ChartFrame>
              </div>
              <aside className="lg:col-span-4 lg:pl-4" aria-labelledby="vs-h">
                <p id="vs-h" className="label">Retrieval against the whole filing, all runs</p>
                <dl className="mt-4 border-t border-[var(--line-strong)]">
                  {[
                    [pct(cmp.e3_vs_e1_input_token_reduction, 0), 'fewer input tokens'],
                    [pct(cmp.e3_vs_e1_cost_per_call_reduction, 0), 'lower cost per call'],
                    [pct(cmp.e3_vs_e1_cost_per_call_reduction_no_cache, 0), 'lower without caching'],
                    [pct(cmp.e3_vs_e1_cost_per_correct_reduction, 0), 'lower cost per correct answer'],
                    [pct(cmp.e3_vs_e1_median_latency_reduction, 0), 'lower median latency'],
                  ].map(([v, l]) => (
                    <div key={l} className="grid grid-cols-[5.5rem_1fr] items-baseline gap-x-4 border-b border-rule py-3">
                      <dt className="numeral text-[2.1rem]">{v}</dt>
                      <dd className="text-[0.88rem] text-soft">{l}</dd>
                    </div>
                  ))}
                  <div className="grid grid-cols-[5.5rem_1fr] items-baseline gap-x-4 py-3">
                    <dt className="numeral text-[2.1rem] text-bad">{points((metrics.by_experiment.E1.accuracy ?? 0) - (metrics.by_experiment.E3.accuracy ?? 0)).replace(' pts', '')}</dt>
                    <dd className="text-[0.88rem] text-soft">points of accuracy given up</dd>
                  </div>
                </dl>
                <p className="small mt-3">Fixed figures from the published metrics; they do not follow the filters.</p>
              </aside>
            </div>

            <div className="mt-16 grid gap-x-14 gap-y-14 lg:grid-cols-2">
              <ChartFrame
                id="cost"
                title="Estimated cost per call: with caching (dot) and without (ring)"
                note="Implicit caching was recorded on 15 of 24 E1 calls and 1 of 24 E3 calls, which is why E1 moves most."
                table={T('Cost per call by experiment', ['Experiment', 'With cache', 'Without cache'], shown.map((e) => [row(e), usd(agg[e].est_cost_per_call_usd), usd(agg[e].est_cost_per_call_usd_no_cache)]))}
              >
                <Dumbbell
                  label="Estimated cost per call by experiment"
                  max={maxCost}
                  rows={shown.map((e) => ({ key: e, name: row(e), label: expLabel(e), a: agg[e].est_cost_per_call_usd, b: agg[e].est_cost_per_call_usd_no_cache, display: `${usd(agg[e].est_cost_per_call_usd)} / ${usd(agg[e].est_cost_per_call_usd_no_cache)}`, tip: `${usd(agg[e].est_cost_per_call_usd)} per call with caching, ${usd(agg[e].est_cost_per_call_usd_no_cache)} without.` }))}
                />
                <Legend items={[{ label: 'With implicit caching', tone: 'ink' }, { label: 'Without caching', tone: 'ring' }]} />
              </ChartFrame>
              <ChartFrame
                id="cost-correct"
                title="Estimated cost per correct answer: with caching (dot) and without (ring)"
                note="Total estimated cost of the runs divided by the number of correct answers."
                table={T('Cost per correct answer by experiment', ['Experiment', 'With cache', 'Without cache'], shown.map((e) => [row(e), usd(agg[e].est_cost_per_correct_usd), usd(agg[e].est_cost_per_correct_usd_no_cache)]))}
              >
                <Dumbbell
                  label="Estimated cost per correct answer by experiment"
                  max={maxPer}
                  rows={shown.map((e) => ({ key: e, name: row(e), label: expLabel(e), a: agg[e].est_cost_per_correct_usd, b: agg[e].est_cost_per_correct_usd_no_cache, display: agg[e].est_cost_per_correct_usd == null ? 'no correct answers' : `${usd(agg[e].est_cost_per_correct_usd)} / ${usd(agg[e].est_cost_per_correct_usd_no_cache)}`, tip: agg[e].est_cost_per_correct_usd == null ? 'No correct answers in this selection.' : `${usd(agg[e].est_cost_per_correct_usd)} per correct answer with caching, ${usd(agg[e].est_cost_per_correct_usd_no_cache)} without.` }))}
                />
              </ChartFrame>
            </div>
          </Part>

          {/* ============================================================ 04 tokens and time */}
          <Part id="tokens-part" surface="night" n="04" label="Tokens and time" title="The whole filing is twenty times the reading of retrieval, and slower." lede={<p>A model reads, and is billed, in tokens: roughly four characters each. p90 means nine in ten calls were faster.</p>}>
            <div className="grid gap-x-14 gap-y-14 lg:grid-cols-2">
              <ChartFrame
                id="tokens"
                title="Tokens per call: what the model read, and what it wrote and thought"
                table={T('Tokens by experiment', ['Experiment', 'Input', 'Cached input', 'Output', 'Thinking'], shown.map((e) => [row(e), int(agg[e].mean_input_tokens), int(agg[e].mean_cached_input_tokens), int(agg[e].mean_output_tokens), int(agg[e].mean_thinking_tokens)]))}
                note="The two panels have their own scales: output and thinking are a few hundred tokens against tens of thousands read."
              >
                <p className="label mb-2">Input, mean per call</p>
                <StackRows rows={inputRows} label="Mean input tokens by experiment" max={maxIn} />
                <Legend items={[{ label: 'Input', tone: 'ink' }, { label: 'Read from the implicit cache', tone: 'hatch' }]} />
                <p className="label mb-2 mt-8">Output / thinking, mean per call</p>
                <StackRows rows={outRows} label="Mean output and thinking tokens by experiment" max={maxOut} rowAttr="data-row-out" />
                <Legend items={[{ label: 'Output', tone: 'ink' }, { label: 'Thinking', tone: 'muted' }]} />
              </ChartFrame>
              <ChartFrame
                id="latency"
                title="Latency: median (bar) and p90 (amber tick)"
                table={T('Latency by experiment', ['Experiment', 'Median', 'p90'], shown.map((e) => [row(e), secs(agg[e].latency_median_ms), secs(agg[e].latency_p90_ms)]))}
              >
                <BarRows rows={latencyRows} label="Latency by experiment" />
              </ChartFrame>
            </div>
          </Part>

          {/* ============================================================ 05 question by question */}
          <Part id="grid-part" surface="paper" n="05" label="Question by question" title="Retrieval&rsquo;s four misses sit on two questions." lede={<p>Each square is one run. Use the arrow keys to move through the grid. E2&rsquo;s hatched squares are API failures, not wrong answers.</p>}>
            <QuestionGrid filtered={filtered} questions={questions} shown={shown} />
            <div className="mt-16 grid gap-x-14 gap-y-14 lg:grid-cols-2">
              <ChartFrame
                id="outcomes"
                title="Outcome classes: every run ends in exactly one"
                table={T('Outcome classes by experiment', ['Outcome', ...shown], OUTCOME_ORDER.map((o) => [OUTCOME_LABEL[o] ?? o, ...shown.map((e) => agg[e].outcomes[o] ?? 0)]))}
              >
                <StackRows rows={outcomeRows} label="Outcome classes by experiment" />
                <Legend items={OUTCOME_ORDER.filter((o) => o !== 'CONFIDENT_ERROR' && o !== 'EXEC_FAIL').map((o) => ({ label: OUTCOME_LABEL[o] ?? o, tone: OUTCOME_TONE[o] ?? 'muted' }))} />
              </ChartFrame>
              <ChartFrame id="tags" title="Error tags, number of runs" note="A run can carry more than one tag. Tags describe a run; they do not change its outcome class.">
                <div className="overflow-x-auto">
                  {T('Error tags by experiment', ['Tag', ...shown], Object.keys(TAG_LABEL).filter((t) => t !== 'exec_fail').map((t) => [TAG_LABEL[t] ?? t, ...shown.map((e) => agg[e].tags[t] ?? 0)]))}
                </div>
              </ChartFrame>
            </div>
          </Part>
        </>
      )}

      {/* ============================================================ 06 reliability */}
      <Part id="reliability-part" surface="night" n="06" label="Execution reliability" title={`The larger model answered ${metrics.reliability.E2.completed_runs} of ${metrics.reliability.E2.planned_runs} planned runs.`} lede={<p>Every API attempt, by result. An HTTP error is an execution failure, not a wrong answer. These counts cover all questions and do not follow the filters.</p>}>
        <div data-testid="reliability">
          <ChartFrame
            id="reliability"
            title="API attempts by result, and planned runs that completed"
            table={T('API attempts and completed runs by experiment', ['Experiment', 'Runs completed', 'Attempts', 'OK', 'HTTP 401', 'HTTP 429', 'HTTP 503'], EXP_IDS.map((e) => { const r = metrics.reliability[e]; return [row(e), frac(r.completed_runs, r.planned_runs), r.attempts, r.attempts_by_result.OK ?? 0, r.attempts_by_result['HTTP 401'] ?? 0, r.attempts_by_result['HTTP 429'] ?? 0, r.attempts_by_result['HTTP 503'] ?? 0]; }))}
          >
            <StackRows rows={reliabilityRows} label="API attempts by result" max={maxAttempts} rowAttr="data-exp" labelWidth="10.5rem" />
            <Legend items={[{ label: 'Returned an answer', tone: 'ink' }, { label: 'HTTP 401, expired token', tone: 'hatch' }, { label: 'HTTP 429, capacity', tone: 'bad' }, { label: 'HTTP 503', tone: 'line' }]} />
          </ChartFrame>
          <p className="mt-6 max-w-[44rem] text-soft">
            HTTP 401 was an expired temporary access token, fixed by refreshing it. HTTP 429 RESOURCE_EXHAUSTED came only from the larger model: E2 finished{' '}
            <strong className="fig font-medium text-fg" data-testid="e2-status">{frac(metrics.reliability.E2.completed_runs, metrics.reliability.E2.planned_runs)} completed</strong> and is excluded from every comparison.
          </p>
        </div>
      </Part>

      {/* ============================================================ limits */}
      <section aria-labelledby="limits-h" className="paper section-pad">
        <div className="wrap grid-12 gap-y-10">
          <div className="lg:col-span-4">
            <Label>Limits</Label>
            <h2 id="limits-h" className="display-m mt-4">What these numbers do not show.</h2>
          </div>
          <ol className="lg:col-span-7 lg:col-start-6">
            {[
              `${metrics.counts.questions} questions on ${metrics.counts.companies} companies. Repeats are not independent questions.`,
              `The answer key has not been verified by a second person. Status: ${metrics.answer_key_status.split(' ')[0]?.replace('_', ' ').toLowerCase()}.`,
              `The LLM judge (${metrics.pricing.judge_calls} calls on two questions) has not been validated against human labels.`,
              'E2 is missing, so nothing can be said about whether a larger model helps.',
              'One model, one day, one retrieval setting. A different k or chunk size could change the C03 result.',
              `The assignment asked for 20 to 30 cases; the benchmark has ${metrics.counts.questions} pilot cases.`,
              `Costs are estimates from list prices. Total for all ${metrics.counts.completed_runs} completed calls: about ${usd(metrics.pricing.benchmark_est_cost_total_usd, 2)}.`,
            ].map((t, i) => (
              <li key={t} className="grid grid-cols-[2.5rem_1fr] gap-x-4 border-t border-rule py-4 first:border-t-[var(--line-strong)]">
                <span className="fig pt-0.5 text-sm text-muted">{String(i + 1).padStart(2, '0')}</span>
                <p className="text-soft">{t}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}

/* ---------------------------------------------------------------- accuracy against cost */
interface ScatterPoint { id: string; name: string; x: number; y: number; bound?: boolean; detail: string[] }
const SM = { l: 56, r: 30, t: 44, b: 48 };

/** Drawn at the width it is shown at (measured), so the labels stay at their real size on a phone. */
function Scatter({ points, xMax }: { points: ScatterPoint[]; xMax: number }) {
  const [on, setOn] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [SW, setSW] = useState(760);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSW(Math.max(300, Math.round(e?.contentRect.width ?? 760))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const SH = SW < 560 ? 330 : 400;
  const x = (v: number) => SM.l + (v / xMax) * (SW - SM.l - SM.r);
  const y = (v: number) => SH - SM.b - v * (SH - SM.t - SM.b);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((k) => k * xMax);
  const line = points.filter((p) => !p.bound).sort((a, b) => a.x - b.x);
  const cur = points.find((p) => p.id === on);
  return (
    <div ref={box} className="relative" onPointerLeave={() => setOn(null)} data-testid="frontier">
      <svg viewBox={`0 0 ${SW} ${SH}`} className="block h-auto w-full" role="img" aria-label={`Accuracy against estimated cost per call. ${points.map((p) => `${p.id} ${p.name}: ${pct(p.y)} at ${usd(p.x)}.`).join(' ')}`}>
        {[0, 0.25, 0.5, 0.75, 1].map((a) => (
          <g key={a}>
            <line x1={SM.l} x2={SW - SM.r} y1={y(a)} y2={y(a)} stroke="var(--line)" strokeDasharray={a ? '2 4' : undefined} />
            <text x={SM.l - 10} y={y(a) + 4} textAnchor="end" className="fill-[var(--fg-muted)] font-mono text-[11px]">{a * 100}%</text>
          </g>
        ))}
        <line x1={SM.l} x2={SW - SM.r} y1={y(0)} y2={y(0)} stroke="var(--line-strong)" />
        {ticks.filter((_, i) => SW >= 560 || i % 2 === 0).map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={y(0)} y2={y(0) + 5} stroke="var(--line-strong)" />
            <text x={x(t)} y={y(0) + 20} textAnchor="middle" className="fill-[var(--fg-muted)] font-mono text-[11px]">${t.toFixed(t && t < 0.01 ? 4 : 3)}</text>
          </g>
        ))}
        <text x={SW - SM.r} y={SH - 6} textAnchor="end" className="fill-[var(--fg-muted)] font-sans text-[11px]">estimated cost per call</text>
        <text x={SM.l - 10} y={16} textAnchor="end" className="fill-[var(--fg-muted)] font-sans text-[11px]">accuracy</text>
        <polyline points={line.map((p) => `${x(p.x)},${y(p.y)}`).join(' ')} fill="none" stroke="var(--fg-muted)" strokeWidth="1" className="chart-line" />
        {points.map((p) => {
          const active = on === p.id;
          const right = x(p.x) > SW * 0.72;
          return (
            <g key={p.id} className="chart-point" style={{ transform: `translate(${x(p.x)}px, ${y(p.y)}px)` }} data-point={p.id}>
              {active ? <line x1="0" x2="0" y1="0" y2={y(0) - y(p.y)} stroke="var(--fg)" strokeDasharray="2 3" /> : null}
              <circle r={active ? 9 : 7} fill={p.bound ? 'var(--surface)' : active ? 'var(--color-amber)' : 'var(--fg)'} stroke="var(--fg)" strokeWidth="1.5" />
              <text x={right ? -14 : 14} y={p.bound ? -10 : 16} textAnchor={right ? 'end' : 'start'} className="fill-[var(--fg)] font-sans text-[13px] font-medium">
                <tspan className="fill-[var(--fg-muted)] font-mono">{p.id} </tspan>
                {p.name}
              </text>
            </g>
          );
        })}
      </svg>
      {points.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-label={`${p.id} ${p.name}: ${pct(p.y)} accuracy at ${usd(p.x)} per call`}
          className="chart-hit absolute h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ left: `${(x(p.x) / SW) * 100}%`, top: `${(y(p.y) / SH) * 100}%` }}
          onPointerEnter={() => setOn(p.id)}
          onFocus={() => setOn(p.id)}
          onBlur={() => setOn(null)}
          onClick={() => setOn(p.id)}
        />
      ))}
      {cur ? (
        <div
          role="tooltip"
          className="chart-float"
          style={{ left: `${(x(cur.x) / SW) * 100}%`, top: `${(y(cur.y) / SH) * 100}%`, transform: `translate(${x(cur.x) > SW * 0.55 ? 'calc(-100% - 1rem)' : '1rem'}, ${cur.y > 0.6 ? '1rem' : 'calc(-100% - 1rem)'})` }}
        >
          <p className="font-medium"><span className="fig mr-1.5 opacity-70">{cur.id}</span>{cur.name}</p>
          <p className="fig mt-1 text-[0.95rem]">{pct(cur.y)} at {usd(cur.x)}</p>
          <ul className="mt-1 space-y-0.5 opacity-80">{cur.detail.map((d) => <li key={d}>{d}</li>)}</ul>
        </div>
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------------- the question grid */
function QuestionGrid({ filtered, questions, shown }: { filtered: Run[]; questions: string[]; shown: ExpId[] }) {
  const cols: ExpId[] = [...shown, 'E2'];
  const [at, setAt] = useState<[number, number]>([0, 0]);
  const cells = useRef<Map<string, HTMLTableCellElement>>(new Map());
  const r0 = Math.min(at[0], questions.length - 1);
  const c0 = Math.min(at[1], cols.length - 1);
  const move = (e: React.KeyboardEvent, r: number, c: number) => {
    const d: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const k = d[e.key];
    let nr = r;
    let nc = c;
    if (k) [nr, nc] = [Math.max(0, Math.min(questions.length - 1, r + k[0])), Math.max(0, Math.min(cols.length - 1, c + k[1]))];
    else if (e.key === 'Home') nc = 0;
    else if (e.key === 'End') nc = cols.length - 1;
    else return;
    e.preventDefault();
    setAt([nr, nc]);
    cells.current.get(`${nr}-${nc}`)?.focus();
  };
  return (
    <div data-testid="question-grid-wrap">
      <p className="fig mb-2 text-[0.7rem] text-muted sm:hidden">The grid is wider than the screen: scroll it sideways <span aria-hidden="true">&rarr;</span></p>
      <div className="overflow-x-auto">
      <table className="qgrid w-full min-w-[40rem] border-collapse text-[0.88rem]" data-testid="question-grid">
        <caption className="sr-only">Outcome of every run, by question and experiment. Arrow keys move between cells.</caption>
        <thead>
          <tr className="border-y border-[var(--line-strong)]">
            <th scope="col" className="label py-2.5 pr-3 text-left font-normal">Question</th>
            {cols.map((e) => (
              <th key={e} scope="col" className="label py-2.5 pr-3 text-left font-normal">{e} <span className="hidden normal-case tracking-normal xl:inline">{SHORT_LABEL[e]}</span></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {questions.map((q, r) => (
            <tr key={q} className="border-b border-rule" data-qid={q}>
              <th scope="row" className="py-3 pr-4 text-left font-normal">
                <span className="fig mr-2 text-muted">{q}</span>
                <span>{QUESTION_SHORT[q]}</span>
                <span className="block text-[0.75rem] text-muted">{CATEGORY_LABEL[metrics.questions[q]?.category ?? '']}</span>
              </th>
              {cols.map((e, c) => {
                const cell = filtered.filter((x) => x.experiment_id === e && x.qid === q).sort((a, b) => a.run_number - b.run_number);
                const ok = cell.filter((x) => x.final_outcome === 'CORRECT' || x.final_outcome === 'CORRECT_ABSTAIN').length;
                const done = cell.filter((x) => x.final_outcome !== 'EXEC_FAIL').length;
                // E2 is a completion record only: a completed run is not shown as right or wrong.
                const text = cell.map((x) => `Repeat ${x.run_number}: ${e === 'E2' ? (x.final_outcome === 'EXEC_FAIL' ? 'no answer (API error)' : 'returned an answer') : OUTCOME_LABEL[x.final_outcome]}`).join('. ');
                return (
                  <td
                    key={e}
                    ref={(el) => {
                      if (el) cells.current.set(`${r}-${c}`, el);
                    }}
                    tabIndex={r === r0 && c === c0 ? 0 : -1}
                    onKeyDown={(ev) => move(ev, r, c)}
                    onFocus={() => setAt([r, c])}
                    className="qcell relative py-3 pr-3"
                    aria-label={`${q}, ${e} ${SHORT_LABEL[e]}: ${text}`}
                  >
                    <span className="flex items-center gap-1">
                      {cell.map((x) => (
                        <span key={x.run_id} className={`h-4 w-4 ${e === 'E2' ? (x.final_outcome === 'EXEC_FAIL' ? CELL.EXEC_FAIL : 'border-[1.5px] border-[var(--fg)]') : CELL[x.final_outcome] ?? ''}`} aria-hidden="true" />
                      ))}
                      <span className="fig ml-1.5 text-[0.75rem] text-muted">{e === 'E2' ? `${done} done` : `${ok}/${done}`}</span>
                    </span>
                    <span role="tooltip" className="chart-tip qtip">{q} / {e}. {text}.</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <Legend items={[{ label: OUTCOME_LABEL.CORRECT ?? '', tone: 'good' }, { label: OUTCOME_LABEL.CORRECT_ABSTAIN ?? '', tone: 'ink' }, { label: OUTCOME_LABEL.PARTIAL ?? '', tone: 'signal' }, { label: OUTCOME_LABEL.FALSE_ABSTAIN ?? '', tone: 'bad' }, { label: OUTCOME_LABEL.EXEC_FAIL ?? '', tone: 'hatch' }, { label: 'E2: returned an answer (not scored here)', tone: 'ring' }]} />
      <p className="mt-2"><Chip kind="measured" /></p>
    </div>
  );
}

'use client';

import { useMemo, useState } from 'react';
import { BarRows, ChartFrame, DataTable, type BarRow } from '@/components/charts';
import { Ticker } from '@/components/Ticker';
import { Provenance, outcomeClass } from '@/components/ui';
import { aggregate, type Aggregate } from '@/lib/aggregate';
import { CATEGORY_LABEL, COMPARABLE, EXP_IDS, OUTCOME_LABEL, QIDS, QUESTION_SHORT, SHORT_LABEL, TAG_LABEL, metrics } from '@/lib/data';
import { frac, int, pct, points, secs, usd } from '@/lib/format';
import { runs } from '@/lib/runs';
import type { ExpId } from '@/lib/types';

const COMPANIES = [['all', 'All companies'], ['costco', 'Costco'], ['nike', 'Nike'], ['both', 'Both filings']] as const;
const CATEGORIES = Object.keys(CATEGORY_LABEL);
const OUTCOME_ORDER = ['CORRECT', 'CORRECT_ABSTAIN', 'PARTIAL', 'FALSE_ABSTAIN', 'CONFIDENT_ERROR', 'EXEC_FAIL'];
const expLabel = (e: ExpId) => (
  <>
    <span className="fig text-ledger">{e}</span> {SHORT_LABEL[e]}
  </>
);

export function ResultsDashboard() {
  const [exps, setExps] = useState<ExpId[]>(COMPARABLE);
  const [company, setCompany] = useState<string>('all');
  const [category, setCategory] = useState<string>('all');
  const [qid, setQid] = useState<string>('all');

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

  const withE2 = (rows: BarRow[]): BarRow[] => [...rows, { key: 'E2', label: expLabel('E2'), share: null, display: '', placeholder: e2Placeholder }];

  const accuracyRows = withE2(shown.map((e) => ({ key: e, label: expLabel(e), share: agg[e].accuracy, display: `${pct(agg[e].accuracy)} (${agg[e].n_correct}/${agg[e].n_completed})`, tone: e === 'E0' ? 'amber' : 'ledger' })));
  const numericRows = shown.map((e): BarRow => ({ key: e, label: expLabel(e), share: agg[e].numeric_accuracy, display: agg[e].n_answerable_completed ? `${pct(agg[e].numeric_accuracy)} of ${agg[e].n_answerable_completed}` : 'no answerable runs', tone: 'paper' }));
  const maxIn = maxOf((a) => a.mean_input_tokens);
  const tokenRows = shown.map((e): BarRow => ({ key: e, label: expLabel(e), share: (agg[e].mean_input_tokens ?? 0) / maxIn, display: `${int(agg[e].mean_input_tokens)} tokens`, tone: 'paper' }));
  const maxLat = maxOf((a) => a.latency_p90_ms);
  const latencyRows = shown.map((e): BarRow => ({ key: e, label: expLabel(e), share: (agg[e].latency_median_ms ?? 0) / maxLat, mark: (agg[e].latency_p90_ms ?? 0) / maxLat, display: `${secs(agg[e].latency_median_ms)} / ${secs(agg[e].latency_p90_ms)}`, tone: 'paper' }));
  const maxCost = maxOf((a) => a.est_cost_per_call_usd_no_cache);
  const costRows = shown.map((e): BarRow => ({ key: e, label: expLabel(e), share: (agg[e].est_cost_per_call_usd ?? 0) / maxCost, mark: (agg[e].est_cost_per_call_usd_no_cache ?? 0) / maxCost, display: `${usd(agg[e].est_cost_per_call_usd)} / ${usd(agg[e].est_cost_per_call_usd_no_cache)}`, tone: 'paper' }));
  const maxPer = maxOf((a) => a.est_cost_per_correct_usd_no_cache);
  const perCorrectRows = shown.map((e): BarRow => ({ key: e, label: expLabel(e), share: agg[e].est_cost_per_correct_usd == null ? null : agg[e].est_cost_per_correct_usd / maxPer, mark: agg[e].est_cost_per_correct_usd_no_cache == null ? null : agg[e].est_cost_per_correct_usd_no_cache / maxPer, display: agg[e].est_cost_per_correct_usd == null ? 'no correct answers' : `${usd(agg[e].est_cost_per_correct_usd)} / ${usd(agg[e].est_cost_per_correct_usd_no_cache)}`, tone: 'paper' }));

  return (
    <div className="wrap pb-10">
      <p className="max-w-3xl rounded-sm border border-amber/50 bg-amber/10 px-4 py-3 text-[0.97rem]" data-testid="caveat">
        <strong className="font-medium">{metrics.counts.questions} questions, not {metrics.counts.completed_flash_runs} independent questions.</strong> The{' '}
        {metrics.counts.completed_flash_runs} completed runs are repeats of the same {metrics.counts.questions} questions on {metrics.counts.companies} filings. One question
        moves a percentage by {points(1 / metrics.counts.questions)}, and no significance test is reported. Scores are provisional until the answer key has human sign-off.
      </p>

      {/* ------------------------------------------------------------ filters */}
      <form className="sticky top-14 z-30 -mx-2 mt-6 border-y border-rule bg-ink/95 px-2 py-3 backdrop-blur" aria-label="Filters" onSubmit={(e) => e.preventDefault()}>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <fieldset>
            <legend className="text-xs text-muted">Experiment</legend>
            <div className="mt-1 flex gap-1.5">
              {COMPARABLE.map((e) => (
                <button key={e} type="button" className="btn fig !min-h-10 !px-3" aria-pressed={exps.includes(e)} onClick={() => toggle(e)} title={SHORT_LABEL[e]}>
                  {e}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="text-xs text-muted">
            Company
            <select className="btn mt-1 block !min-h-10 !justify-start" value={company} onChange={(e) => setCompany(e.target.value)} data-testid="filter-company">
              {COMPANIES.map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-muted">
            Category
            <select className="btn mt-1 block !min-h-10 !justify-start" value={category} onChange={(e) => setCategory(e.target.value)} data-testid="filter-category">
              <option value="all">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>
              ))}
            </select>
          </label>
          <label className="min-w-0 text-xs text-muted">
            Question
            <select className="btn mt-1 block !min-h-10 max-w-[70vw] !justify-start sm:max-w-xs" value={qid} onChange={(e) => setQid(e.target.value)} data-testid="filter-question">
              <option value="all">All questions</option>
              {QIDS.map((q) => (
                <option key={q} value={q}>{q} {QUESTION_SHORT[q]}</option>
              ))}
            </select>
          </label>
          <button type="button" className="btn !min-h-10" onClick={reset} disabled={!anyFilter}>Reset</button>
        </div>
        <p className="mt-2 text-sm text-soft" role="status" aria-live="polite" data-testid="filter-status">
          Showing {shownRuns} completed or planned runs on {questions.length} {questions.length === 1 ? 'question' : 'questions'} in {shown.join(', ')}.
        </p>
      </form>

      {empty ? (
        <div className="panel mt-8 p-8 text-center" data-testid="empty">
          <p className="font-display text-2xl">No runs match these filters.</p>
          <p className="mt-2 text-soft">The company, category and question you picked do not overlap.</p>
          <button type="button" className="btn btn-primary mt-5" onClick={reset}>Reset filters</button>
        </div>
      ) : (
        <>
          {/* ------------------------------------------------------------ at a glance */}
          <section aria-labelledby="glance-h" className="mt-10" data-testid="kpis">
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="glance-h" className="text-[clamp(1.6rem,3vw,2.2rem)]">At a glance</h2>
              <Provenance kind="measured" />
            </div>
            <ul className="mt-5 grid grid-cols-2 gap-x-5 gap-y-8 lg:grid-cols-5">
              {shown.map((e) => {
                const a = agg[e];
                return (
                  <li key={e} className="kpi pt-3" data-kpi={e} data-tone={e === 'E0' ? 'amber' : 'ledger'}>
                    <p className="text-sm text-soft">{expLabel(e)}</p>
                    <p className="fig mt-2 text-[clamp(2rem,4.4vw,3.1rem)] leading-none text-paper">
                      <Ticker text={pct(a.accuracy)} />
                    </p>
                    <p className="mt-2 text-sm text-muted">accuracy, {frac(a.n_correct, a.n_completed)} correct</p>
                    <dl className="fig mt-3 grid gap-1 border-t border-rule/70 pt-3 text-xs text-soft">
                      <div className="flex justify-between gap-2"><dt className="font-sans text-muted">input tokens</dt><dd>{int(a.mean_input_tokens)}</dd></div>
                      <div className="flex justify-between gap-2"><dt className="font-sans text-muted">est. cost per call</dt><dd>{usd(a.est_cost_per_call_usd)}</dd></div>
                      <div className="flex justify-between gap-2"><dt className="font-sans text-muted">median latency</dt><dd>{secs(a.latency_median_ms)}</dd></div>
                    </dl>
                  </li>
                );
              })}
              <li className="kpi pt-3" data-kpi="E2" data-tone="none">
                <p className="text-sm text-soft">{expLabel('E2')}</p>
                <p className="hatch mt-2 flex min-h-[clamp(2rem,4.4vw,3.1rem)] items-center rounded-sm border border-rule px-2 text-sm text-soft">Not comparable</p>
                <p className="mt-2 text-sm text-muted">{frac(e2.n_completed, e2.n_planned)} completed</p>
                <p className="mt-3 border-t border-rule/70 pt-3 text-xs text-muted">A service-capacity limit (HTTP 429), not a result about the model.</p>
              </li>
            </ul>
          </section>

          {/* ------------------------------------------------------------ quality */}
          <h2 className="mt-12 text-[clamp(1.6rem,3vw,2.2rem)]">Answer quality</h2>
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <ChartFrame
              id="accuracy"
              title="Accuracy: share of completed runs that are correct or correctly declined"
              note="E2 has no bar. One completed run is not a sample, so it is shown as a completion count only."
              table={<DataTable caption="Accuracy by experiment" head={['Experiment', 'Accuracy', 'Correct', 'Completed', 'SD across repeats']} rows={shown.map((e) => [`${e} ${SHORT_LABEL[e]}`, pct(agg[e].accuracy), agg[e].n_correct, agg[e].n_completed, points(agg[e].accuracy_sd_across_repeats)])} />}
            >
              <BarRows rows={accuracyRows} label="Accuracy by experiment" />
            </ChartFrame>
            <ChartFrame
              id="numeric"
              title="Numeric accuracy: every figure right in value, unit and basis (answerable questions)"
              note={`Confident errors: ${shown.map((e) => `${e} ${pct(agg[e].confident_error_rate)}`).join(', ')}.`}
              table={<DataTable caption="Numeric accuracy by experiment" head={['Experiment', 'Numeric accuracy', 'Answerable runs', 'Abstention accuracy', 'Schema-valid']} rows={shown.map((e) => [`${e} ${SHORT_LABEL[e]}`, pct(agg[e].numeric_accuracy), agg[e].n_answerable_completed, pct(agg[e].abstention_accuracy), pct(agg[e].schema_compliance)])} />}
            >
              <BarRows rows={numericRows} label="Numeric accuracy by experiment" />
            </ChartFrame>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <ChartFrame
              id="evidence"
              title="Evidence: answers that quote the filing, and whether every quote is verbatim"
              note="This checks that quotes exist in the filing, not that they support the answer. Answers with no quote are counted separately, not as good citations."
              table={<DataTable caption="Evidence by experiment" head={['Experiment', 'Every quote verbatim', 'A quote not verbatim', 'No quote', 'Completed']} rows={shown.map((e) => [`${e} ${SHORT_LABEL[e]}`, agg[e].evidence_all_verbatim, agg[e].evidence_answers_with_quotes - agg[e].evidence_all_verbatim, agg[e].evidence_answers_without_quotes, agg[e].n_completed])} />}
            >
              <ul className="grid gap-3" aria-label="Evidence by experiment">
                {shown.map((e) => {
                  const a = agg[e];
                  const n = Math.max(1, a.n_completed);
                  const bad = a.evidence_answers_with_quotes - a.evidence_all_verbatim;
                  return (
                    <li key={e} className="grid gap-1 sm:grid-cols-[9.5rem_1fr] sm:items-center sm:gap-3">
                      <span className="text-sm text-soft">{expLabel(e)}</span>
                      <div>
                        <div className="flex h-3.5 overflow-hidden rounded-sm bg-ink-3" aria-hidden="true">
                          <span className="bg-ledger" style={{ width: `${(a.evidence_all_verbatim / n) * 100}%` }} />
                          <span className="bg-amber" style={{ width: `${(bad / n) * 100}%` }} />
                          <span className="hatch" style={{ width: `${(a.evidence_answers_without_quotes / n) * 100}%` }} />
                        </div>
                        <p className="fig mt-1 text-xs text-soft">
                          {a.evidence_all_verbatim} all verbatim, {bad} with a quote not found, {a.evidence_answers_without_quotes} with no quote
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                <span><span aria-hidden="true" className="mr-1 inline-block h-2.5 w-2.5 bg-ledger" />Every quote verbatim</span>
                <span><span aria-hidden="true" className="mr-1 inline-block h-2.5 w-2.5 bg-amber" />A quote not found</span>
                <span><span aria-hidden="true" className="hatch mr-1 inline-block h-2.5 w-2.5 border border-rule" />No quote</span>
              </p>
            </ChartFrame>
            <ChartFrame
              id="consistency"
              title="Consistency: questions with the same outcome and the same values in every repeat"
              note="E0 ran once per question, so it has no consistency figure."
            >
              <ul className="grid gap-3" aria-label="Consistency by experiment">
                {shown.map((e) => {
                  const a = agg[e];
                  return (
                    <li key={e} className="grid grid-cols-[minmax(4.6rem,auto)_1fr] items-center gap-3 sm:grid-cols-[9.5rem_1fr_auto]">
                      <span className="text-sm text-soft">{expLabel(e)}</span>
                      {a.consistency_questions ? (
                        <>
                          <span className="flex gap-1" aria-hidden="true">
                            {Array.from({ length: a.consistency_questions }, (_, i) => (
                              <span key={i} className={`h-4 flex-1 max-w-8 rounded-sm ${i < a.consistent_questions ? 'bg-ledger' : 'bg-amber'}`} />
                            ))}
                          </span>
                          <span className="fig col-start-2 text-sm text-paper sm:col-start-3">{frac(a.consistent_questions, a.consistency_questions)} questions</span>
                        </>
                      ) : (
                        <span className="text-sm text-muted">Not repeated</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </ChartFrame>
          </div>

          {/* ------------------------------------------------------------ grid */}
          <h2 className="mt-14 text-[clamp(1.6rem,3vw,2.2rem)]">Question by question</h2>
          <p className="prose-fb mt-2">Each square is one run. E2 is shown for completeness: all but one of its squares are API failures, not wrong answers.</p>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[40rem] border-collapse text-sm" data-testid="question-grid">
              <caption className="sr-only">Outcome of every run, by question and experiment</caption>
              <thead>
                <tr className="border-b border-rule text-left text-muted">
                  <th scope="col" className="py-2 pr-3 font-normal">Question</th>
                  <th scope="col" className="py-2 pr-3 font-normal">Category</th>
                  {[...shown, 'E2' as ExpId].map((e) => (
                    <th key={e} scope="col" className="fig py-2 pr-3 font-normal text-ledger">{e}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {questions.map((q) => (
                  <tr key={q} className="border-b border-rule/60" data-qid={q}>
                    <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                      <span className="fig mr-2 text-ledger">{q}</span>
                      <span className="text-soft">{QUESTION_SHORT[q]}</span>
                    </th>
                    <td className="py-2.5 pr-3 text-muted">{CATEGORY_LABEL[metrics.questions[q]?.category ?? '']}</td>
                    {[...shown, 'E2' as ExpId].map((e) => {
                      const cell = filtered.filter((r) => r.experiment_id === e && r.qid === q).sort((a, b) => a.run_number - b.run_number);
                      const ok = cell.filter((r) => r.final_outcome === 'CORRECT' || r.final_outcome === 'CORRECT_ABSTAIN').length;
                      const done = cell.filter((r) => r.final_outcome !== 'EXEC_FAIL').length;
                      return (
                        <td key={e} className="py-2.5 pr-3">
                          <span className="flex items-center gap-1">
                            {cell.map((r) => (
                              <span key={r.run_id} className={`h-4 w-4 rounded-[2px] ${outcomeClass(r.final_outcome)}`} title={`Repeat ${r.run_number}: ${OUTCOME_LABEL[r.final_outcome]}`} aria-hidden="true" />
                            ))}
                            <span className="fig ml-1 text-xs text-muted">{e === 'E2' ? `${done} done` : `${ok}/${done}`}</span>
                          </span>
                          <span className="sr-only">{cell.map((r) => `Repeat ${r.run_number}: ${OUTCOME_LABEL[r.final_outcome]}`).join('. ')}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-soft" aria-label="Legend">
            {OUTCOME_ORDER.filter((o) => o !== 'CONFIDENT_ERROR').map((o) => (
              <li key={o} className="flex items-center gap-1.5">
                <span aria-hidden="true" className={`h-3 w-3 rounded-[2px] ${outcomeClass(o)}`} />
                {OUTCOME_LABEL[o]}
              </li>
            ))}
            <li><Provenance kind="measured" /></li>
          </ul>

          {/* ------------------------------------------------------------ outcomes */}
          <div className="mt-10 grid gap-5 lg:grid-cols-2">
            <ChartFrame id="outcomes" title="Outcome classes, number of runs">
              <div className="overflow-x-auto">
                <DataTable
                  caption="Outcome classes by experiment"
                  head={['Outcome', ...shown, 'E2']}
                  rows={OUTCOME_ORDER.map((o) => [OUTCOME_LABEL[o] ?? o, ...[...shown, 'E2' as ExpId].map((e) => agg[e].outcomes[o] ?? 0)])}
                />
              </div>
            </ChartFrame>
            <ChartFrame id="tags" title="Error tags, number of runs" note="A run can carry more than one tag. Tags describe a run; they do not change its outcome class.">
              <div className="overflow-x-auto">
                <DataTable
                  caption="Error tags by experiment"
                  head={['Tag', ...shown, 'E2']}
                  rows={Object.keys(TAG_LABEL).map((t) => [TAG_LABEL[t] ?? t, ...[...shown, 'E2' as ExpId].map((e) => agg[e].tags[t] ?? 0)])}
                />
              </div>
            </ChartFrame>
          </div>

          {/* ------------------------------------------------------------ efficiency */}
          <h2 className="mt-14 text-[clamp(1.6rem,3vw,2.2rem)]">Tokens, time and cost</h2>
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <ChartFrame
              id="tokens"
              title="Mean input tokens per call"
              table={<DataTable caption="Tokens by experiment" head={['Experiment', 'Input', 'Cached input', 'Output', 'Thinking']} rows={shown.map((e) => [`${e} ${SHORT_LABEL[e]}`, int(agg[e].mean_input_tokens), int(agg[e].mean_cached_input_tokens), int(agg[e].mean_output_tokens), int(agg[e].mean_thinking_tokens)])} />}
              note={`Mean output / thinking tokens: ${shown.map((e) => `${e} ${int(agg[e].mean_output_tokens)} / ${int(agg[e].mean_thinking_tokens)}`).join(', ')}.`}
            >
              <BarRows rows={tokenRows} label="Mean input tokens by experiment" />
            </ChartFrame>
            <ChartFrame
              id="latency"
              title="Latency: median (bar) and p90 (amber mark)"
              note="p90 means nine in ten calls were faster than this."
              table={<DataTable caption="Latency by experiment" head={['Experiment', 'Median', 'p90']} rows={shown.map((e) => [`${e} ${SHORT_LABEL[e]}`, secs(agg[e].latency_median_ms), secs(agg[e].latency_p90_ms)])} />}
            >
              <BarRows rows={latencyRows} label="Latency by experiment" />
            </ChartFrame>
            <ChartFrame
              id="cost"
              title="Estimated cost per call: with implicit caching (bar) and without (amber mark)"
              note="Token counts multiplied by list prices. Estimates, not invoices. Judge and embedding calls are not included."
              table={<DataTable caption="Cost per call by experiment" head={['Experiment', 'With cache', 'Without cache']} rows={shown.map((e) => [`${e} ${SHORT_LABEL[e]}`, usd(agg[e].est_cost_per_call_usd), usd(agg[e].est_cost_per_call_usd_no_cache)])} />}
            >
              <BarRows rows={costRows} label="Estimated cost per call by experiment" />
            </ChartFrame>
            <ChartFrame
              id="cost-correct"
              title="Estimated cost per correct answer: with caching (bar) and without (amber mark)"
              note="Total estimated cost of the runs divided by the number of correct answers."
              table={<DataTable caption="Cost per correct answer by experiment" head={['Experiment', 'With cache', 'Without cache']} rows={shown.map((e) => [`${e} ${SHORT_LABEL[e]}`, usd(agg[e].est_cost_per_correct_usd), usd(agg[e].est_cost_per_correct_usd_no_cache)])} />}
            >
              <BarRows rows={perCorrectRows} label="Estimated cost per correct answer by experiment" />
            </ChartFrame>
          </div>
        </>
      )}

      {/* ------------------------------------------------------------ reliability */}
      <h2 className="mt-14 text-[clamp(1.6rem,3vw,2.2rem)]">Execution reliability</h2>
      <p className="prose-fb mt-2">
        Every API attempt, by result. An HTTP error is an execution failure, not a wrong answer, and is left out of the quality figures above. These
        counts cover all questions and do not change with the filters.
      </p>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[42rem] border-collapse text-sm" data-testid="reliability">
          <caption className="sr-only">API attempts and completed runs by experiment</caption>
          <thead>
            <tr className="border-b border-rule text-left text-muted">
              <th scope="col" className="py-2 pr-3 font-normal">Experiment</th>
              <th scope="col" className="py-2 pr-3 font-normal">Runs completed</th>
              <th scope="col" className="py-2 pr-3 text-right font-normal">Attempts</th>
              <th scope="col" className="py-2 pr-3 text-right font-normal">OK</th>
              <th scope="col" className="py-2 pr-3 text-right font-normal">HTTP 401</th>
              <th scope="col" className="py-2 pr-3 text-right font-normal">HTTP 429</th>
              <th scope="col" className="py-2 text-right font-normal">HTTP 503</th>
            </tr>
          </thead>
          <tbody>
            {EXP_IDS.map((e) => {
              const r = metrics.reliability[e];
              return (
                <tr key={e} className="border-b border-rule/60" data-exp={e}>
                  <th scope="row" className="py-2.5 pr-3 text-left font-normal text-soft">{expLabel(e)}</th>
                  <td className="py-2.5 pr-3">
                    <span className="flex items-center gap-2">
                      <span className="hatch flex h-3 w-28 overflow-hidden rounded-sm border border-rule" aria-hidden="true">
                        <span className="bg-ledger" style={{ width: `${(r.completed_runs / r.planned_runs) * 100}%` }} />
                      </span>
                      <span className={`fig ${r.unresolved_runs ? 'text-amber' : 'text-paper'}`}>{frac(r.completed_runs, r.planned_runs)}</span>
                    </span>
                  </td>
                  <td className="fig py-2.5 pr-3 text-right">{r.attempts}</td>
                  {['OK', 'HTTP 401', 'HTTP 429', 'HTTP 503'].map((k) => (
                    <td key={k} className={`fig py-2.5 pr-3 text-right ${k !== 'OK' && r.attempts_by_result[k] ? 'text-amber' : 'text-soft'}`}>{r.attempts_by_result[k] ?? 0}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="prose-fb mt-3 text-sm">
        HTTP 401 was an expired temporary access token, fixed by refreshing it. HTTP 429 RESOURCE_EXHAUSTED came only from the larger model: E2 finished{' '}
        <strong data-testid="e2-status">{frac(metrics.reliability.E2.completed_runs, metrics.reliability.E2.planned_runs)} completed</strong> and is excluded from every comparison.
      </p>

      {/* ------------------------------------------------------------ limits */}
      <section aria-labelledby="limits-h" className="mt-14 rounded-md border border-amber/40 p-5 sm:p-7">
        <h2 id="limits-h" className="text-[clamp(1.5rem,3vw,2rem)]">Limits on what these numbers mean</h2>
        <ul className="mt-4 grid gap-x-10 gap-y-3 text-soft md:grid-cols-2">
          <li>{metrics.counts.questions} questions on {metrics.counts.companies} companies. Repeats are not independent questions.</li>
          <li>The answer key has not been verified by a second person. Status: {metrics.answer_key_status.split(' ')[0]?.replace('_', ' ').toLowerCase()}.</li>
          <li>The LLM judge ({metrics.pricing.judge_calls} calls on two questions) has not been validated against human labels.</li>
          <li>E2 is missing, so nothing can be said about whether a larger model helps.</li>
          <li>One model, one day, one retrieval setting. A different k or chunk size could change the C03 result.</li>
          <li>The assignment asked for 20 to 30 cases; the benchmark has {metrics.counts.questions} pilot cases.</li>
          <li>Costs are estimates from list prices. Total for all {metrics.counts.completed_runs} completed calls: about {usd(metrics.pricing.benchmark_est_cost_total_usd, 2)}.</li>
        </ul>
      </section>
    </div>
  );
}

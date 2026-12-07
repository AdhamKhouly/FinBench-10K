'use client';

import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Advanced } from '@/components/Advanced';
import {
  BarRows, ChartDefs, ChartFrame, DataTable, DotStrip, Dumbbell, GLYPH_ORDER, GlyphLegend, Legend, RunGlyph, StackRows, UnitRows,
  type BarRow, type DotRow, type StackRow, type UnitRow,
} from '@/components/charts';
import { Chip, Go, Label } from '@/components/ds';
import { OutcomeBadge } from '@/components/OutcomeBadge';
import { Term } from '@/components/Term';
import { Ticker } from '@/components/Ticker';
import { aggregate, type Aggregate } from '@/lib/aggregate';
import { CATEGORY_LABEL, COMPARABLE, EXP_IDS, OUTCOME_LABEL, QIDS, QUESTION_SHORT, TAG_LABEL, metrics } from '@/lib/data';
import { frac, int, pct, pct0, points, secs, usd } from '@/lib/format';
import { runs } from '@/lib/runs';
import type { ExpId, Run } from '@/lib/types';

/* ---------------------------------------------------------------- names (CONTENT_GUIDE terminology) */

/** Descriptive names, used in prose and table rows. */
const NAME: Record<ExpId, string> = {
  E0: 'Without the annual report',
  E1: 'Entire annual report',
  E2: 'A larger AI model (Gemini 4 Argon)',
  E3: 'Automatically selected sections (RAG)',
  E4: 'Manually selected section',
};
/** Short names for chart labels: "E1 · Entire report". */
const SHORT: Record<ExpId, string> = { E0: 'Without report', E1: 'Entire report', E2: 'Larger model', E3: 'RAG sections', E4: 'Manual section' };
const rowName = (e: ExpId) => `${e} · ${SHORT[e]}`;
const expLabel = (e: ExpId, extra?: ReactNode) => (
  <>
    <span className="fig mr-1 text-muted">{e} ·</span>
    {SHORT[e]}
    {extra ?? (e === 'E4' ? <span className="block text-[0.75rem] text-muted">ideal case, not automatic</span> : null)}
  </>
);

const COMPANIES = [['all', 'All companies'], ['costco', 'Costco'], ['nike', 'Nike'], ['both', 'Both reports']] as const;
const CATEGORIES = Object.keys(CATEGORY_LABEL);
const OK = new Set(['CORRECT', 'CORRECT_ABSTAIN']);
const ORDER = GLYPH_ORDER as readonly string[];
/** Plain labels for the glyphs, with the two cases the scoring labels leave implicit. */
const GLYPH_LABEL: Record<string, string> = {
  ...OUTCOME_LABEL,
  CONFIDENT_ERROR: 'Confident error (none occurred)',
  EXEC_FAIL: 'No answer because the API request failed',
  RETURNED: 'Returned an answer (larger model; not scored here)',
};
const unitOf = (r: Run) => (r.experiment_id === 'E2' ? (r.final_outcome === 'EXEC_FAIL' ? 'EXEC_FAIL' : 'RETURNED') : r.final_outcome);
const units = (rs: Run[]) => rs.map(unitOf).sort((a, b) => (ORDER.indexOf(a) + 99 * +(a === 'RETURNED')) - (ORDER.indexOf(b) + 99 * +(b === 'RETURNED')));
const nice = (v: number) => {
  const p = 10 ** Math.floor(Math.log10(v));
  const m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
};
/** "a, b and c" */
const and = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const perThousand = (v: number | null) => (v == null ? 'n/a' : `$${(v * 1000).toFixed(2)}`);
const T = (caption: string, head: string[], rows: ReactNode[][]) => <DataTable caption={caption} head={head} rows={rows} />;

/* ---------------------------------------------------------------- page sections */

/** One of the three main questions: the explanation and takeaway on the left, the chart on the right. */
function Ask({ id, surface, n, title, children, chart }: { id: string; surface: 'paper' | 'night'; n: string; title: string; children: ReactNode; chart: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={`${surface} section-pad scroll-mt-20`}>
      <div className="wrap grid-12 gap-y-10">
        <div className="lg:col-span-4">
          <Label n={n}>Question {Number(n)} of 3</Label>
          <h2 id={`${id}-h`} className="display-m mt-4">{title}</h2>
          <div className="mt-6 space-y-4 text-soft">{children}</div>
        </div>
        <div className="min-w-0 lg:col-span-8 lg:col-start-5">{chart}</div>
      </div>
    </section>
  );
}

function Takeaway({ children, testId }: { children: ReactNode; testId?: string }) {
  return (
    <p className="border-l-[3px] border-accent pl-4 text-[1.02rem] text-fg" data-testid={testId}>
      <span className="label mb-1 block">Takeaway</span>
      {children}
    </p>
  );
}

export function ResultsDashboard() {
  const M = metrics.by_experiment;
  const cmp = metrics.comparisons;
  const c = metrics.counts;
  const flash = runs.filter((r) => r.experiment_id !== 'E2');
  const runsOf = (e: ExpId, from: Run[] = runs) => from.filter((r) => r.experiment_id === e);

  /* ---------------------------------------------------------------- facts for the prose, all from the data */
  const e3Misses = runsOf('E3').filter((r) => !OK.has(r.final_outcome));
  const missesBy = (o: string) => {
    const rs = e3Misses.filter((r) => r.final_outcome === o);
    return { n: rs.length, q: [...new Set(rs.map((r) => r.qid))] };
  };
  const e3Refused = missesBy('FALSE_ABSTAIN');
  const e3Partial = missesBy('PARTIAL');
  const confidentErrors = flash.filter((r) => r.final_outcome === 'CONFIDENT_ERROR').length;
  const e0Declined = (M.E0.outcomes.FALSE_ABSTAIN ?? 0) + (M.E0.outcomes.CORRECT_ABSTAIN ?? 0);
  const e0RightQ = runsOf('E0').filter((r) => OK.has(r.final_outcome)).map((r) => r.qid);
  const unanswerable = QIDS.filter((q) => metrics.questions[q]?.answerable === false);
  const pointsLost = (M.E1.accuracy ?? 0) - (M.E3.accuracy ?? 0);
  const e2 = metrics.reliability.E2;
  const e2Unresolved429 = e2.final_error_of_unresolved_runs['HTTP 429'] ?? 0;
  const rag = metrics.retrieval[QIDS[0] ?? 'C01'];
  /** Fastest and slowest response of a set-up, from the saved tests. */
  const latencies = (e: ExpId) => runsOf(e).filter((r) => r.exec_status === 'OK' && typeof r.latency_ms === 'number').map((r) => r.latency_ms ?? 0);
  const fastest = (e: ExpId) => Math.min(...latencies(e));
  const slowest = (e: ExpId) => Math.max(...latencies(e));

  return (
    <div className="results overflow-x-clip">
      <ChartDefs />

      {/* ============================================================ the short answer */}
      <section id="short-answer" aria-labelledby="short-h" className="paper section-pad">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-7">
              <Label>The short answer</Label>
              <h2 id="short-h" className="display-m mt-4">
                The entire report got {M.E1.n_correct} of {M.E1.n_completed} right. Selected sections got {M.E3.n_correct} of {M.E3.n_completed}, for much less.
              </h2>
            </div>
            <div className="lede lg:col-span-4 lg:col-start-9 lg:self-end">
              <p>
                These are the two set-ups that matter most. Giving the AI the whole annual report was the most accurate in our tests. Giving it only the sections that a search picked out (<Term k="rag">RAG</Term>) was
                cheaper and faster but missed {M.E3.n_completed - M.E3.n_correct} tests. Neither wins on everything.
              </p>
            </div>
          </div>

          <div className="mt-12 border-t border-[var(--line-strong)]" data-testid="short-answer">
            <div className="hidden grid-cols-[minmax(0,1.1fr)_repeat(3,minmax(0,1fr))] gap-x-6 border-b border-rule py-3 md:grid">
              <span />
              <span className="label">E1 · {NAME.E1}</span>
              <span className="label">E3 · {NAME.E3}</span>
              <span className="label">Difference</span>
            </div>
            {[
              {
                k: 'accuracy', what: 'Accuracy', how: 'tests answered correctly',
                a: pct(M.E1.accuracy), aSub: `${frac(M.E1.n_correct, M.E1.n_completed)}`,
                b: pct(M.E3.accuracy), bSub: `${frac(M.E3.n_correct, M.E3.n_completed)}`,
                d: `${(pointsLost * 100).toFixed(1)} points lower`, dSub: `${M.E3.n_completed - M.E3.n_correct} more misses with RAG`,
              },
              {
                k: 'cost', what: <Term k="estimated-cost">Estimated cost per response</Term>, how: 'tokens × list price, not an invoice',
                a: usd(M.E1.est_cost_per_call_usd), aSub: `${int(M.E1.mean_input_tokens)} input tokens`,
                b: usd(M.E3.est_cost_per_call_usd), bSub: `${int(M.E3.mean_input_tokens)} input tokens`,
                d: `about ${pct0(cmp.e3_vs_e1_cost_per_call_reduction)} less`, dSub: `${pct0(cmp.e3_vs_e1_input_token_reduction)} fewer input tokens`,
              },
              {
                k: 'speed', what: <>Median <Term k="response-time">response time</Term></>, how: 'half the answers came back faster',
                a: secs(M.E1.latency_median_ms), aSub: `p90 ${secs(M.E1.latency_p90_ms)}`,
                b: secs(M.E3.latency_median_ms), bSub: `p90 ${secs(M.E3.latency_p90_ms)}`,
                d: `${pct0(cmp.e3_vs_e1_median_latency_reduction)} shorter`, dSub: 'median, RAG against entire report',
              },
            ].map((m) => (
              <div key={m.k} className="grid grid-cols-3 gap-x-4 gap-y-2 border-b border-rule py-5 md:grid-cols-[minmax(0,1.1fr)_repeat(3,minmax(0,1fr))] md:gap-x-6" data-compare={m.k}>
                <div className="col-span-3 md:col-span-1">
                  <p className="font-medium text-fg">{m.what}</p>
                  <p className="small mt-0.5">{m.how}</p>
                </div>
                <div>
                  <p className="label md:hidden">E1 · Entire</p>
                  <p className="numeral mt-1 text-[clamp(1.45rem,3.4vw,2.6rem)]"><Ticker text={m.a} /></p>
                  <p className="fig mt-1 text-[0.78rem] text-muted">{m.aSub}</p>
                </div>
                <div>
                  <p className="label md:hidden">E3 · RAG</p>
                  <p className="numeral mt-1 text-[clamp(1.45rem,3.4vw,2.6rem)]"><Ticker text={m.b} /></p>
                  <p className="fig mt-1 text-[0.78rem] text-muted">{m.bSub}</p>
                </div>
                <div>
                  <p className="label md:hidden">Difference</p>
                  <p className="mt-1 text-[clamp(1rem,1.7vw,1.3rem)] font-medium text-fg md:pt-2">{m.d}</p>
                  <p className="fig mt-1 text-[0.78rem] text-muted">{m.dSub}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 grid gap-6 text-soft md:grid-cols-2">
            <p>
              <span className="font-medium text-fg">E0 · {NAME.E0}: {frac(M.E0.n_correct, M.E0.n_completed)} ({pct(M.E0.accuracy)}).</span> The AI declined {e0Declined === M.E0.n_completed ? `all ${e0Declined}` : e0Declined} questions.
              That was right only for {and(e0RightQ)}, the question the report can&rsquo;t answer. It didn&rsquo;t make up any figures.
            </p>
            <p>
              <span className="font-medium text-fg">E4 · {NAME.E4}: {frac(M.E4.n_correct, M.E4.n_completed)} ({pct(M.E4.accuracy)}).</span> The cheapest set-up, but it is an{' '}
              <Term k="ideal-case">ideal case</Term>: we picked the section ourselves, knowing where the answer was. It shows what RAG could reach if its search were perfect.
            </p>
          </div>
        </div>
      </section>

      {/* ============================================================ 1 accuracy */}
      <Ask
        id="accuracy-part"
        surface="night"
        n="01"
        title="How accurate was the AI?"
        chart={
          <ChartFrame
            id="accuracy"
            size="l"
            title="Outcome of every test, one square per test"
            summary={
              <>
                {COMPARABLE.map((e) => `${NAME[e]}: ${frac(M[e].n_correct, M[e].n_completed)} correct (${pct(M[e].accuracy)})`).join('; ')}. The larger model returned {frac(e2.completed_runs, e2.planned_runs)} answers, so it has no accuracy figure.
              </>
            }
            note={
              <>
                All {c.completed_flash_runs} Gemini 3.8 Flash tests; the filters further down do not change this chart. Scores are <Term k="provisional">provisional</Term>: the answer key is awaiting manual verification.
              </>
            }
            table={T(
              'Accuracy by experiment, all tests',
              ['Set-up', 'Correct', 'Completed', 'Accuracy', ...ORDER.map((o) => OUTCOME_LABEL[o] ?? o)],
              COMPARABLE.map((e) => [rowName(e), M[e].n_correct, M[e].n_completed, pct(M[e].accuracy), ...ORDER.map((o) => M[e].outcomes[o] ?? 0)]),
            )}
          >
            <UnitRows
              label="Outcome of every test by set-up"
              rows={[
                ...COMPARABLE.map((e): UnitRow => ({
                  key: e, name: rowName(e), label: expLabel(e), units: units(runsOf(e)),
                  display: <>{frac(M[e].n_correct, M[e].n_completed)} · <b className="font-medium text-fg">{pct(M[e].accuracy)}</b></>,
                  tip: `${frac(M[e].n_correct, M[e].n_completed)} correct (${pct(M[e].accuracy)}). ${ORDER.filter((o) => M[e].outcomes[o]).map((o) => `${OUTCOME_LABEL[o]}: ${M[e].outcomes[o]}`).join('. ')}.`,
                })),
                {
                  key: 'E2', name: rowName('E2'), label: expLabel('E2'), units: [], display: '', tip: '',
                  placeholder: <>{frac(e2.completed_runs, e2.planned_runs)} returned an answer. Not comparable (<a href="#larger-model" className="link">why</a>).</>,
                },
              ]}
            />
            <GlyphLegend
              items={ORDER.filter((o) => o !== 'EXEC_FAIL').map((o) => ({ outcome: o, label: GLYPH_LABEL[o] ?? o, count: COMPARABLE.reduce((s, e) => s + (M[e].outcomes[o] ?? 0), 0) }))}
            />
          </ChartFrame>
        }
      >
        <p>
          We counted a test as correct when every figure was right in value, unit and accounting basis, for the right company and year. For the one question the report can&rsquo;t answer ({and(unanswerable)}), the correct
          response was to say so. Each set-up ran the same {c.questions} questions, three times each ({M.E0.n_completed} single attempts without the report).
        </p>
        <Takeaway testId="takeaway-accuracy">
          With the entire report the AI got all {M.E1.n_completed} tests right. With only the selected sections it got {M.E3.n_correct} of {M.E3.n_completed}. Without the report it got {M.E0.n_correct} of {M.E0.n_completed}, and
          that one was the question with no answer in the report.
        </Takeaway>
        <div className="rounded-[8px] border border-rule p-4 text-[0.95rem]" data-testid="misses">
          <p className="font-medium text-fg">What went wrong in RAG&rsquo;s {e3Misses.length} misses</p>
          <ul className="mt-3 space-y-3">
            <li>
              <OutcomeBadge outcome="FALSE_ABSTAIN" className="font-medium" />
              <span className="mt-1 block">
                {e3Refused.n} times on {and(e3Refused.q)}: the search never returned the section with Costco&rsquo;s US segment table, so the AI said it couldn&rsquo;t find the figure and declined. It did not guess.
              </span>
            </li>
            <li>
              <OutcomeBadge outcome="PARTIAL" className="font-medium" />
              <span className="mt-1 block">
                {e3Partial.n} time on {and(e3Partial.q)}: all the numbers were right, but two lines were labelled non-<Term k="gaap">GAAP</Term> instead of GAAP. We scored it 0.6.
              </span>
            </li>
          </ul>
          {confidentErrors === 0 ? (
            <p className="mt-3 text-[0.9rem]">
              No answer stated a wrong figure: there were no <Term k="confident-error">confident errors</Term>. The partially correct answer is counted separately from them.
            </p>
          ) : null}
        </div>
      </Ask>

      {/* ============================================================ 2 cost */}
      <Ask
        id="cost-part"
        surface="paper"
        n="02"
        title="How much did it cost?"
        chart={
          <ChartFrame
            id="cost-main"
            size="l"
            title="Estimated cost per response"
            summary={
              <>
                {COMPARABLE.map((e) => `${NAME[e]}: ${usd(M[e].est_cost_per_call_usd)} per response (about ${perThousand(M[e].est_cost_per_call_usd)} per 1,000)`).join('; ')}. The whole study, {c.completed_runs} completed tests, cost an estimated{' '}
                {usd(metrics.pricing.benchmark_est_cost_total_usd, 2)}.
              </>
            }
            note={<>Average over completed tests, with the discount from <Term k="caching">automatic caching</Term> that Google applied. Without it the entire report would cost {usd(M.E1.est_cost_per_call_usd_no_cache)} per response; see the cost details below.</>}
            table={T(
              'Estimated cost per response by experiment',
              ['Set-up', 'Per response', 'Per 1,000 responses', 'Input tokens per response', 'Per correct answer'],
              COMPARABLE.map((e) => [rowName(e), usd(M[e].est_cost_per_call_usd), perThousand(M[e].est_cost_per_call_usd), int(M[e].mean_input_tokens), usd(M[e].est_cost_per_correct_usd)]),
            )}
          >
            <BarRows
              size="l"
              label="Estimated cost per response by set-up"
              labelWidth="10.5rem"
              rows={COMPARABLE.map((e): BarRow => ({
                key: e, name: rowName(e), label: expLabel(e), share: (M[e].est_cost_per_call_usd ?? 0) / Math.max(...COMPARABLE.map((x) => M[x].est_cost_per_call_usd ?? 0)),
                tone: e === 'E0' ? 'muted' : 'ink', ideal: e === 'E4',
                display: usd(M[e].est_cost_per_call_usd),
                tip: `${usd(M[e].est_cost_per_call_usd)} per response on average, about ${perThousand(M[e].est_cost_per_call_usd)} per 1,000 responses. ${int(M[e].mean_input_tokens)} input tokens per response.`,
              }))}
            />
            <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-rule pt-5 sm:grid-cols-4" data-testid="cost-compare">
              {[
                [pct0(cmp.e3_vs_e1_input_token_reduction), 'fewer input tokens with RAG'],
                [pct0(cmp.e3_vs_e1_cost_per_call_reduction), 'lower estimated cost per response'],
                [pct0(cmp.e3_vs_e1_cost_per_correct_reduction), 'lower cost per correct answer'],
                [usd(metrics.pricing.benchmark_est_cost_total_usd, 2), `for all ${c.completed_runs} completed tests`],
              ].map(([v, l]) => (
                <div key={l}>
                  <dt className="sr-only">{l}</dt>
                  <dd className="numeral text-[2rem]">{v}</dd>
                  <dd className="small mt-1">{l}</dd>
                </div>
              ))}
            </dl>
          </ChartFrame>
        }
      >
        <p>
          Google charges for every <Term k="token">token</Term> the AI reads and writes. The entire annual report is long: about {int(M.E1.mean_input_tokens)} input tokens per question. The selected sections were about{' '}
          {int(M.E3.mean_input_tokens)}.
        </p>
        <p>These are estimates: recorded token counts multiplied by Google&rsquo;s list prices. We did not check them against an invoice.</p>
        <Takeaway testId="takeaway-cost">
          RAG cut the estimated cost per response by about {pct0(cmp.e3_vs_e1_cost_per_call_reduction)}, because the AI read {pct0(cmp.e3_vs_e1_input_token_reduction)} fewer tokens. In money, both are small at our scale: the whole study
          cost about {usd(metrics.pricing.benchmark_est_cost_total_usd, 2)}.
        </Takeaway>
      </Ask>

      {/* ============================================================ 3 speed */}
      <Ask
        id="speed-part"
        surface="night"
        n="03"
        title="How fast was it?"
        chart={
          <ChartFrame
            id="speed-main"
            size="l"
            title="Response time: median (bar) and p90 (tick)"
            summary={
              <>
                {COMPARABLE.map((e) => `${NAME[e]}: median ${secs(M[e].latency_median_ms)}, p90 ${secs(M[e].latency_p90_ms)}`).join('; ')}. The slowest single response with the entire report took {secs(slowest('E1'))}.
              </>
            }
            note="Measured from sending the question to receiving the complete answer. Every response is plotted in the detailed results below."
            table={T(
              'Response time by experiment',
              ['Set-up', 'Median', 'p90', 'Fastest', 'Slowest'],
              COMPARABLE.map((e) => [rowName(e), secs(M[e].latency_median_ms), secs(M[e].latency_p90_ms), secs(fastest(e)), secs(slowest(e))]),
            )}
          >
            <BarRows
              size="l"
              label="Response time by set-up"
              labelWidth="10.5rem"
              rows={(() => {
                const max = Math.max(...COMPARABLE.map((e) => M[e].latency_p90_ms ?? 0));
                return COMPARABLE.map((e): BarRow => ({
                  key: e, name: rowName(e), label: expLabel(e), share: (M[e].latency_median_ms ?? 0) / max, mark: (M[e].latency_p90_ms ?? 0) / max,
                  tone: e === 'E0' ? 'muted' : 'ink', ideal: e === 'E4',
                  display: <>{secs(M[e].latency_median_ms)} <span className="text-muted">/ {secs(M[e].latency_p90_ms)}</span></>,
                  tip: `Median ${secs(M[e].latency_median_ms)}: half the responses were faster. p90 ${secs(M[e].latency_p90_ms)}: 90% were faster than this.`,
                }));
              })()}
            />
            <Legend items={[{ label: 'Median response time', tone: 'ink' }, { label: 'p90 (90% of responses were faster)', tone: 'tick' }, { label: 'Ideal case (manually selected)', tone: 'ideal' }]} />
          </ChartFrame>
        }
      >
        <p>
          We report the <Term k="median">median</Term>, the middle response, and the <Term k="p90">p90</Term>, which shows how slow the slower responses got. Reading a whole annual report takes the AI longer than reading a few
          pages.
        </p>
        <Takeaway testId="takeaway-speed">
          RAG answered faster: a median of {secs(M.E3.latency_median_ms)} against {secs(M.E1.latency_median_ms)}, {pct0(cmp.e3_vs_e1_median_latency_reduction)} shorter. Without the report the AI was fastest ({secs(M.E0.latency_median_ms)}),
          but it couldn&rsquo;t answer.
        </Takeaway>
      </Ask>

      {/* ============================================================ the trade-off */}
      <TradeOff />

      {/* ============================================================ why E2 is excluded */}
      <section id="larger-model" aria-labelledby="larger-h" className="night section-pad scroll-mt-20">
        <div className="wrap grid-12 gap-y-10">
          <div className="lg:col-span-6">
            <Label>The larger model</Label>
            <h2 id="larger-h" className="display-m mt-4">Why the larger AI model isn&rsquo;t in these charts</h2>
            <div className="mt-6 max-w-[40rem] space-y-4 text-soft">
              <p>
                We planned to repeat the entire-report test with a larger model, Gemini 4 Argon (E2), to see whether a bigger model changes the result. Only {frac(e2.completed_runs, e2.planned_runs)} requests returned an answer.
                The other {e2Unresolved429} ended with an <Term k="capacity-limit">API capacity limit</Term> (error 429): Google had no capacity left for our requests.
              </p>
              <p>
                One answer isn&rsquo;t a sample, so we left E2 out of every comparison. It says nothing about whether the larger model is better or worse. We didn&rsquo;t buy extra capacity or switch to another model.
              </p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-6 self-end border-t border-[var(--line-strong)] pt-6 lg:col-span-5 lg:col-start-8">
            <div>
              <dt className="small">Returned an answer</dt>
              <dd className="numeral mt-2 whitespace-nowrap text-[clamp(2.4rem,5vw,4.2rem)]" data-testid="e2-status">{frac(e2.completed_runs, e2.planned_runs)}</dd>
            </div>
            <div>
              <dt className="small">Stopped by the capacity limit</dt>
              <dd className="numeral mt-2 text-[clamp(2.4rem,5vw,4.2rem)]">{e2Unresolved429}</dd>
            </div>
            <p className="col-span-2 text-[0.9rem] text-soft">
              Every API attempt, including the failed ones, is in the reliability panel of the <a href="#reliability-panel" className="link">detailed results</a>.
            </p>
          </dl>
        </div>
      </section>

      {/* ============================================================ detailed results */}
      <Detailed />

      {/* ============================================================ limits */}
      <section aria-labelledby="limits-h" className="night section-pad">
        <div className="wrap grid-12 gap-y-10">
          <div className="lg:col-span-4">
            <Label>Limits</Label>
            <h2 id="limits-h" className="display-m mt-4">What these results can&rsquo;t tell us</h2>
          </div>
          <ol className="lg:col-span-7 lg:col-start-6">
            {[
              `${c.questions} questions about ${c.companies} companies. The ${c.completed_flash_runs} Flash tests are repeats of these questions, not ${c.completed_flash_runs} independent questions, so we report no significance test.`,
              'The answer key has not yet had manual verification by a second person (an AI-assisted check found no discrepancies). Until it does, the scores are provisional.',
              `The AI judge (${metrics.pricing.judge_calls} calls, used on two questions with written explanations) has not been checked against human labels.`,
              'The larger model could not be tested, so we can say nothing about whether a bigger model helps.',
              `One model, one day and one RAG setting (${rag?.top_k ?? ''} sections per company, ${int(rag?.chunk_size ?? null)}-character pieces). A different setting could change the C03 result.`,
              `The assignment asked for 20 to 30 cases; our benchmark has ${c.questions}.`,
              'Costs are estimates from list prices, not invoices. The Flash prices we used are introductory and double on 1 January 2027.',
            ].map((t, i) => (
              <li key={t} className="grid grid-cols-[2.5rem_1fr] gap-x-4 border-t border-rule py-4 first:border-t-[var(--line-strong)]">
                <span className="fig pt-0.5 text-sm text-muted">{String(i + 1).padStart(2, '0')}</span>
                <p className="text-soft">{t}</p>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-x-8 gap-y-3 lg:col-span-7 lg:col-start-6">
            <Go href="/experiments/">Read the recorded answers</Go>
            <Go href="/methodology/">How we scored them</Go>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ---------------------------------------------------------------- accuracy against cost */

function TradeOff() {
  const [noCache, setNoCache] = useState(false);
  const M = metrics.by_experiment;
  const cost = (e: ExpId) => (noCache ? M[e].est_cost_per_call_usd_no_cache : M[e].est_cost_per_call_usd) ?? 0;
  const xMax = nice(Math.max(...COMPARABLE.map((e) => M[e].est_cost_per_call_usd_no_cache ?? 0)) * 1.08);
  return (
    <section id="trade-off" aria-labelledby="trade-h" className="paper section-pad scroll-mt-20">
      <div className="wrap grid-12 gap-y-10">
        <div className="lg:col-span-4">
          <Label>Putting it together</Label>
          <h2 id="trade-h" className="display-m mt-4">A trade-off, not a winner</h2>
          <div className="mt-6 space-y-4 text-soft">
            <p>
              The best set-up depends on what matters more. If every answer has to be right, for example a figure going into an analyst&rsquo;s report, the entire report was the safer choice in our tests. If you need to
              answer many questions quickly and cheaply, and someone can check the answers, selected sections cost far less and were faster, but missed {M.E3.n_completed - M.E3.n_correct} of {M.E3.n_completed}.
            </p>
            <p>
              The manually selected section got everything right at the lowest cost. That suggests RAG&rsquo;s misses came from the search step, not from the AI. A better search might close the gap, but we haven&rsquo;t
              tested that.
            </p>
            <Takeaway testId="takeaway-tradeoff">
              On {metrics.counts.questions} questions, RAG gave up {(((M.E1.accuracy ?? 0) - (M.E3.accuracy ?? 0)) * 100).toFixed(1)} points of accuracy for a much lower cost and a shorter wait. A benchmark this small can&rsquo;t say
              which is better in general.
            </Takeaway>
          </div>
        </div>
        <div className="min-w-0 lg:col-span-8 lg:col-start-5">
          <ChartFrame
            id="frontier"
            size="l"
            title="Accuracy against estimated cost per response"
            summary={
              <>
                {COMPARABLE.map((e) => `${NAME[e]}: ${pct(M[e].accuracy)} accuracy at ${usd(cost(e))}`).join('; ')}. Higher and further left is better. The manually selected section is drawn hollow because it isn&rsquo;t automatic.
              </>
            }
            table={T(
              'Accuracy and estimated cost per response',
              ['Set-up', 'Accuracy', 'Correct', 'With automatic caching', 'Without caching', 'Median response time'],
              COMPARABLE.map((e) => [rowName(e), pct(M[e].accuracy), frac(M[e].n_correct, M[e].n_completed), usd(M[e].est_cost_per_call_usd), usd(M[e].est_cost_per_call_usd_no_cache), secs(M[e].latency_median_ms)]),
            )}
          >
            <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="Cost basis">
              <button type="button" className="btn !min-h-10 !px-3 text-[0.88rem]" aria-pressed={!noCache} onClick={() => setNoCache(false)} data-testid="cost-cache">With automatic caching</button>
              <button type="button" className="btn !min-h-10 !px-3 text-[0.88rem]" aria-pressed={noCache} onClick={() => setNoCache(true)} data-testid="cost-nocache">Without caching</button>
            </div>
            <Scatter
              points={COMPARABLE.map((e) => ({
                id: e, name: SHORT[e], x: cost(e), y: M[e].accuracy ?? 0, bound: e === 'E4',
                detail: [`${frac(M[e].n_correct, M[e].n_completed)} correct`, `${int(M[e].mean_input_tokens)} input tokens per response`, `median response time ${secs(M[e].latency_median_ms)}`],
              }))}
              xMax={xMax}
            />
          </ChartFrame>
        </div>
      </div>
    </section>
  );
}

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
  const cur = points.find((p) => p.id === on);
  return (
    <div ref={box} className="relative" onPointerLeave={() => setOn(null)} data-testid="frontier">
      <svg viewBox={`0 0 ${SW} ${SH}`} className="block h-auto w-full" role="img" aria-label={`Accuracy against estimated cost per response. ${points.map((p) => `${p.id} ${p.name}: ${pct(p.y)} at ${usd(p.x)}.`).join(' ')}`}>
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
        <text x={SW - SM.r} y={SH - 6} textAnchor="end" className="fill-[var(--fg-muted)] font-sans text-[11px]">estimated cost per response →</text>
        <text x={4} y={16} textAnchor="start" className="fill-[var(--fg-muted)] font-sans text-[11px]">accuracy ↑</text>
        {points.map((p) => {
          const active = on === p.id;
          const right = x(p.x) > SW * 0.62;
          return (
            <g key={p.id} className="chart-point" style={{ transform: `translate(${x(p.x)}px, ${y(p.y)}px)` }} data-point={p.id}>
              {active ? <line x1="0" x2="0" y1="0" y2={y(0) - y(p.y)} stroke="var(--fg)" strokeDasharray="2 3" /> : null}
              <circle r={active ? 9 : 7} fill={p.bound ? 'var(--surface)' : active ? 'var(--color-accent)' : 'var(--fg)'} stroke="var(--fg)" strokeWidth="1.5" />
              <text x={right ? -14 : 14} y={p.bound ? -12 : 18} textAnchor={right ? 'end' : 'start'} className="fill-[var(--fg)] font-sans text-[13px] font-medium">
                <tspan className="fill-[var(--fg-muted)] font-mono">{p.id} </tspan>
                {p.name}
                {p.bound ? <tspan className="fill-[var(--fg-muted)] font-normal"> (ideal case)</tspan> : null}
              </text>
            </g>
          );
        })}
      </svg>
      {points.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-label={`${p.id} ${p.name}: ${pct(p.y)} accuracy at ${usd(p.x)} per response`}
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

/* ---------------------------------------------------------------- detailed results, with filters */

function Detailed() {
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
  const maxOf = (f: (a: Aggregate) => number | null) => Math.max(1e-9, ...shown.map((e) => f(agg[e]) ?? 0));
  const each = (f: (e: ExpId) => string) => shown.map(f).join('; ');
  const sum = (o: string) => shown.reduce((s, e) => s + (agg[e].outcomes[o] ?? 0), 0);

  /* ---------------------------------------------------------------- scoring */
  const numericRows = shown.map((e): BarRow => ({
    key: e, name: rowName(e), label: expLabel(e, null), share: agg[e].numeric_accuracy, tone: 'ink',
    display: agg[e].n_answerable_completed ? `${pct(agg[e].numeric_accuracy)} of ${agg[e].n_answerable_completed}` : 'no answerable tests',
    tip: `${pct(agg[e].numeric_accuracy)} of ${agg[e].n_answerable_completed} tests on answerable questions had every figure right in value, unit and accounting basis.`,
  }));
  const evidenceRows = shown.map((e): StackRow => {
    const a = agg[e];
    const bad = a.evidence_answers_with_quotes - a.evidence_all_verbatim;
    return {
      key: e, name: rowName(e), label: expLabel(e, null), total: a.n_completed,
      segments: [
        { key: 'verbatim', value: a.evidence_all_verbatim, tone: 'good', label: 'every quote exact' },
        { key: 'unsupported', value: bad, tone: 'bad', label: 'a quote not found' },
        { key: 'none', value: a.evidence_answers_without_quotes, tone: 'hatch', label: 'no quote' },
      ],
      display: `${a.evidence_answers_with_quotes} of ${a.n_completed} quoted`,
      tip: `${a.evidence_all_verbatim} answers where every quote was found word for word, ${bad} with a quote not found in the report, ${a.evidence_answers_without_quotes} with no quote, of ${a.n_completed} completed.`,
    };
  });

  /* ---------------------------------------------------------------- tokens, cost, time */
  const maxCost = maxOf((a) => a.est_cost_per_call_usd_no_cache);
  const maxPer = maxOf((a) => a.est_cost_per_correct_usd_no_cache);
  const maxIn = maxOf((a) => a.mean_input_tokens);
  const maxOut = maxOf((a) => (a.mean_output_tokens ?? 0) + (a.mean_thinking_tokens ?? 0));
  const maxLat = maxOf((a) => a.latency_p90_ms);
  const inputRows = shown.map((e): StackRow => {
    const a = agg[e];
    const cached = a.mean_cached_input_tokens ?? 0;
    return {
      key: e, name: rowName(e), label: expLabel(e, null), total: a.mean_input_tokens ?? 0,
      segments: [
        { key: 'fresh', value: Math.max(0, (a.mean_input_tokens ?? 0) - cached), tone: 'ink', label: 'input' },
        { key: 'cached', value: cached, tone: 'hatch', label: 'cached input' },
      ],
      display: int(a.mean_input_tokens),
      tip: `${int(a.mean_input_tokens)} input tokens per response on average, of which ${int(cached)} were reused through automatic caching.`,
    };
  });
  const outRows = shown.map((e): StackRow => {
    const a = agg[e];
    return {
      key: e, name: rowName(e), label: expLabel(e, null), total: (a.mean_output_tokens ?? 0) + (a.mean_thinking_tokens ?? 0),
      segments: [
        { key: 'output', value: a.mean_output_tokens ?? 0, tone: 'ink', label: 'output' },
        { key: 'thinking', value: a.mean_thinking_tokens ?? 0, tone: 'muted', label: 'thinking' },
      ],
      display: `${int(a.mean_output_tokens)} / ${int(a.mean_thinking_tokens)}`,
      tip: `${int(a.mean_output_tokens)} answer tokens and ${int(a.mean_thinking_tokens)} thinking tokens per response on average. Both are billed at the output price.`,
    };
  });
  const latencyRows = shown.map((e): BarRow => ({
    key: e, name: rowName(e), label: expLabel(e, null), share: (agg[e].latency_median_ms ?? 0) / maxLat, mark: (agg[e].latency_p90_ms ?? 0) / maxLat, tone: 'ink',
    display: `${secs(agg[e].latency_median_ms)} / ${secs(agg[e].latency_p90_ms)}`,
    tip: `Median ${secs(agg[e].latency_median_ms)}; 90% of responses finished within ${secs(agg[e].latency_p90_ms)}.`,
  }));
  const times = (e: ExpId) => filtered.filter((r) => r.experiment_id === e && r.exec_status === 'OK' && typeof r.latency_ms === 'number').map((r) => (r.latency_ms ?? 0) / 1000);
  const distMax = Math.max(10, nice(maxLat / 1000 * 1.25));
  const dotRows = shown.map((e): DotRow => {
    const v = times(e);
    const over = v.filter((x) => x > distMax);
    return {
      key: e, name: rowName(e), label: expLabel(e, null), values: v, median: agg[e].latency_median_ms == null ? null : (agg[e].latency_median_ms ?? 0) / 1000, p90: agg[e].latency_p90_ms == null ? null : (agg[e].latency_p90_ms ?? 0) / 1000,
      tip: `${v.length} responses, from ${v.length ? Math.min(...v).toFixed(1) : 'n/a'} s to ${v.length ? Math.max(...v).toFixed(1) : 'n/a'} s. Median ${secs(agg[e].latency_median_ms)}, p90 ${secs(agg[e].latency_p90_ms)}.${over.length ? ` ${over.length} past the end of the scale: ${over.map((x) => `${x.toFixed(1)} s`).join(', ')}.` : ''}`,
    };
  });

  /* ---------------------------------------------------------------- reliability (all questions) */
  const maxAttempts = Math.max(...EXP_IDS.map((e) => metrics.reliability[e].attempts));
  const reliabilityRows = EXP_IDS.map((e): StackRow => {
    const r = metrics.reliability[e];
    const by = r.attempts_by_result;
    return {
      key: e, name: rowName(e), label: expLabel(e, null), total: r.attempts,
      segments: [
        { key: 'ok', value: by.OK ?? 0, tone: 'ink', label: 'answer returned' },
        { key: '401', value: by['HTTP 401'] ?? 0, tone: 'hatch', label: 'expired access token (401)' },
        { key: '429', value: by['HTTP 429'] ?? 0, tone: 'bad', label: 'capacity limit (429)' },
        { key: '503', value: by['HTTP 503'] ?? 0, tone: 'signal', label: 'service unavailable (503)' },
      ],
      display: `${frac(r.completed_runs, r.planned_runs)} tests`,
      tip: `${r.attempts} attempts: ${by.OK ?? 0} returned an answer, ${by['HTTP 401'] ?? 0} expired access token (error 401), ${by['HTTP 429'] ?? 0} capacity limit (error 429), ${by['HTTP 503'] ?? 0} service unavailable (error 503). ${frac(r.completed_runs, r.planned_runs)} planned tests completed.`,
    };
  });

  return (
    <section id="detailed" aria-labelledby="detailed-h" className="paper scroll-mt-20">
      <div className="wrap pb-8 pt-[clamp(4rem,9vw,8rem)]">
        <div className="grid-12 gap-y-6">
          <div className="lg:col-span-7">
            <Label>Detailed results</Label>
            <h2 id="detailed-h" className="display-m mt-4">Every metric, with filters</h2>
          </div>
          <div className="lede lg:col-span-4 lg:col-start-9 lg:self-end">
            <p>
              For readers who want more. Pick a company, question type, question or set-up; every figure below is recalculated from the saved tests with the same definitions. Open a panel to see one group of
              metrics.
            </p>
          </div>
        </div>
        <p className="mt-8 max-w-[52rem] text-[0.95rem] text-soft" data-testid="counts">
          <span className="font-medium text-fg">What is counted.</span> We planned {metrics.counts.planned_runs} tests and {metrics.counts.completed_runs} completed: {metrics.counts.completed_flash_runs} with Gemini 3.8 Flash and{' '}
          {metrics.counts.completed_argon_runs} with Gemini 4 Argon. The comparisons use the {metrics.counts.completed_flash_runs} Flash tests, which are repeats of {metrics.counts.questions} unique questions.
        </p>
      </div>

      {/* ------------------------------------------------------------ filters */}
      <form className="night z-30 border-y border-rule bg-night-2/95 backdrop-blur md:sticky md:top-14" aria-label="Filters for the detailed results" onSubmit={(e) => e.preventDefault()}>
        <div className="wrap py-3">
          <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
            <fieldset className="min-w-0">
              <legend className="label">Set-up</legend>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {COMPARABLE.map((e) => (
                  <button key={e} type="button" className="btn !min-h-10 !px-3 text-[0.85rem]" aria-pressed={exps.includes(e)} onClick={() => toggle(e)} data-exp-toggle={e}>
                    <span className="fig">{e}</span>
                    <span className="ml-1.5 hidden sm:inline">{SHORT[e]}</span>
                    <span className="sr-only sm:hidden"> {SHORT[e]}</span>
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
              Question type
              <select className="btn mt-1.5 block !min-h-10 !justify-start font-sans normal-case tracking-normal" value={category} onChange={(e) => setCategory(e.target.value)} data-testid="filter-category">
                <option value="all">All types</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{CATEGORY_LABEL[cat]}</option>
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
          <p className="mt-2 text-[0.88rem] text-soft" role="status" aria-live="polite" data-testid="filter-status">
            Showing {shownRuns} Gemini 3.8 Flash tests on {questions.length} {questions.length === 1 ? 'question' : 'questions'} in {shown.join(', ')}.
          </p>
        </div>
      </form>

      {empty ? (
        <div className="wrap section-pad text-center" data-testid="empty">
          <p className="display-s">No tests match these filters.</p>
          <p className="mt-2 text-soft">The company, question type and question you picked do not overlap.</p>
          <button type="button" className="btn btn-primary mt-6" onClick={reset}>Reset filters</button>
        </div>
      ) : (
        <div className="wrap pb-[clamp(4rem,9vw,8rem)] pt-12">
          <div className="grid gap-x-14 gap-y-14 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <ChartFrame
              id="accuracy-filtered"
              title="Accuracy for this selection, one square per test"
              takeaway="RAG's misses are all on two questions; use the Question filter on C03 and N02 to see them."
              summary={<>{each((e) => `${NAME[e]}: ${frac(agg[e].n_correct, agg[e].n_completed)} correct (${pct(agg[e].accuracy)})`)}. The larger model returned {frac(e2.n_completed, e2.n_planned)} answers in this selection and is not scored here.</>}
              table={T('Accuracy for this selection', ['Set-up', 'Correct', 'Completed', 'Accuracy', 'Variation between attempts'], shown.map((e) => [rowName(e), agg[e].n_correct, agg[e].n_completed, pct(agg[e].accuracy), points(agg[e].accuracy_sd_across_repeats)]))}
            >
              <UnitRows
                label="Accuracy for this selection"
                columns={Math.max(...shown.map((e) => agg[e].n_planned), 1)}
                labelWidth="9.5rem"
                rows={[
                  ...shown.map((e): UnitRow => ({
                    key: e, name: rowName(e), label: expLabel(e, null), units: units(filtered.filter((r) => r.experiment_id === e)),
                    display: `${frac(agg[e].n_correct, agg[e].n_completed)} · ${pct(agg[e].accuracy)}`,
                    tip: `${frac(agg[e].n_correct, agg[e].n_completed)} completed tests correct (${pct(agg[e].accuracy)}). Variation between attempts: ${points(agg[e].accuracy_sd_across_repeats)}.`,
                  })),
                  { key: 'E2', name: rowName('E2'), label: expLabel('E2', null), units: [], display: '', tip: '', placeholder: `${frac(e2.n_completed, e2.n_planned)} returned an answer. Not comparable.` },
                ]}
              />
            </ChartFrame>
            <div className="chart" data-chart="outcomes">
              <h3 className="border-t border-[var(--line-strong)] pt-3 font-sans text-[1rem] font-medium">Outcomes in this selection</h3>
              <table className="table-set mt-5 w-full text-[0.9rem]" data-testid="outcome-table">
                <caption className="sr-only">Number of tests with each outcome, for the selected set-ups</caption>
                <thead>
                  <tr><th scope="col">Outcome</th><th scope="col">Tests</th></tr>
                </thead>
                <tbody>
                  {ORDER.map((o) => (
                    <tr key={o} data-outcome-row={o}>
                      <th scope="row" className="py-1.5 text-left font-normal"><span className="inline-flex items-center gap-2"><RunGlyph outcome={o} className="h-4 w-4" /><OutcomeBadge outcome={o} className="!text-fg [&>svg]:hidden" /></span></th>
                      <td className="fig">{o === 'EXEC_FAIL' ? `${e2.n_api_failed} (larger model)` : sum(o)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="small mt-3">
                Confident errors: {sum('CONFIDENT_ERROR')}. Partially correct answers ({sum('PARTIAL')}) are counted separately from confident errors. API failures happened only with the larger model.
              </p>
            </div>
          </div>

          <div className="mt-16">
            <h3 className="display-s">Every test, question by question</h3>
            <p className="mt-2 max-w-[48rem] text-soft">Each square is one attempt. Use the arrow keys to move through the grid. The larger model&rsquo;s hatched squares are failed API requests, not wrong answers.</p>
            <div className="mt-6">
              <QuestionGrid filtered={filtered} questions={questions} shown={shown} />
            </div>
          </div>

          <div className="mt-16 border-b border-[var(--line)]">
            <Advanced id="scoring-panel" title="Scoring details: figures, knowing when not to answer, response format" hint="numeric accuracy · confident errors">
              <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
                <ChartFrame
                  id="numeric"
                  title="Every figure right, on answerable questions only"
                  takeaway="When the AI answered, its figures were right; the misses were declined answers and one wrong accounting label."
                  summary={<>{each((e) => `${SHORT[e]}: ${pct(agg[e].numeric_accuracy)} of ${agg[e].n_answerable_completed}`)}.</>}
                  table={T('Numeric accuracy by experiment', ['Set-up', 'Every figure right', 'Answerable tests'], shown.map((e) => [rowName(e), pct(agg[e].numeric_accuracy), agg[e].n_answerable_completed]))}
                >
                  <BarRows rows={numericRows} label="Numeric accuracy by set-up" />
                </ChartFrame>
                <div>
                  <h4 className="border-t border-[var(--line-strong)] pt-3 font-medium">Other scoring measures</h4>
                  <div className="mt-4 overflow-x-auto">
                    {T(
                      'Other scoring measures by experiment',
                      ['Set-up', 'Knowing when not to answer', 'Correct response format', 'Confident errors', 'Partially correct'],
                      shown.map((e) => [rowName(e), pct(agg[e].abstention_accuracy), pct(agg[e].schema_compliance), pct(agg[e].confident_error_rate), agg[e].outcomes.PARTIAL ?? 0]),
                    )}
                  </div>
                  <ul className="mt-4 space-y-2 text-[0.92rem] text-soft">
                    <li><b className="font-medium text-fg"><Term k="knowing-when">Knowing when not to answer</Term>:</b> did the AI&rsquo;s &ldquo;answerable&rdquo; flag match the answer key?</li>
                    <li><b className="font-medium text-fg"><Term k="response-format">Correct response format</Term>:</b> the reply was valid <Term k="json">JSON</Term> in our layout. It earns no points by itself.</li>
                    <li><b className="font-medium text-fg"><Term k="confident-error">Confident errors</Term>:</b> none in any set-up. Partially correct answers are counted separately.</li>
                  </ul>
                </div>
              </div>
            </Advanced>

            <Advanced id="quotes-panel" title="Exact quotes from the report" hint="evidence accuracy">
              <ChartFrame
                id="evidence"
                title="Answers that quote the report, and whether every quote was found word for word"
                takeaway="Quotes were almost always exact; the only quotes we couldn't find were on one question (C02) with the entire report."
                summary={<>{each((e) => `${SHORT[e]}: ${agg[e].evidence_all_verbatim} with every quote exact, ${agg[e].evidence_answers_with_quotes - agg[e].evidence_all_verbatim} with a quote not found, ${agg[e].evidence_answers_without_quotes} with no quote, of ${agg[e].n_completed}`)}.</>}
                note="Answers without a quote are counted separately, not as good citations. The check shows that a quote exists in the report, not that it supports the answer."
                table={T('Exact quotes by experiment', ['Set-up', 'Every quote exact', 'A quote not found', 'No quote', 'Completed', 'Evidence accuracy'], shown.map((e) => [rowName(e), agg[e].evidence_all_verbatim, agg[e].evidence_answers_with_quotes - agg[e].evidence_all_verbatim, agg[e].evidence_answers_without_quotes, agg[e].n_completed, pct(agg[e].evidence_accuracy)]))}
              >
                <StackRows rows={evidenceRows} label="Exact quotes by set-up" />
                <Legend items={[{ label: 'Every quote found word for word', tone: 'good' }, { label: 'A quote not found', tone: 'bad' }, { label: 'No quote', tone: 'hatch' }]} />
              </ChartFrame>
            </Advanced>

            <Advanced id="consistency-panel" title="Consistency between attempts" hint="same outcome every time">
              <ChartFrame
                id="consistency"
                title="Questions with the same outcome and the same figures in every attempt"
                takeaway="Repeating a question mostly gave the same result; the AI's answers still varied a little between attempts."
                summary={<>{each((e) => (agg[e].consistency_questions ? `${SHORT[e]}: ${frac(agg[e].consistent_questions, agg[e].consistency_questions)} questions consistent, variation between attempts ${points(agg[e].accuracy_sd_across_repeats)}` : `${SHORT[e]}: asked once, so no consistency figure`))}.</>}
                note={<>We left the model&rsquo;s <Term k="temperature">temperature</Term> at its default, so some variation was expected. Variation between attempts is the standard deviation of accuracy across the three attempts.</>}
                table={T('Consistency by experiment', ['Set-up', 'Consistent questions', 'Questions repeated', 'Variation between attempts'], shown.map((e) => [rowName(e), agg[e].consistent_questions, agg[e].consistency_questions, points(agg[e].accuracy_sd_across_repeats)]))}
              >
                <ul className="grid gap-1" aria-label="Consistency by set-up" style={{ '--lw': '9.5rem' } as CSSProperties}>
                  {shown.map((e) => {
                    const a = agg[e];
                    return (
                      <li key={e} className="chart-row" data-row={e} tabIndex={0} aria-label={`${rowName(e)}: ${a.consistency_questions ? `${frac(a.consistent_questions, a.consistency_questions)} questions consistent` : 'asked once'}`}>
                        <span className="chart-label">{expLabel(e, null)}</span>
                        {a.consistency_questions ? (
                          <>
                            <span className="chart-track !flex h-[22px] items-center gap-1" aria-hidden="true">
                              {Array.from({ length: a.consistency_questions }, (_, i) => (
                                <span key={i} className={`h-4 max-w-9 flex-1 transition-colors duration-500 ${i < a.consistent_questions ? 'bg-[var(--fg)]' : 'hatch border border-[var(--bad)]'}`} />
                              ))}
                            </span>
                            <span className="chart-value fig">{frac(a.consistent_questions, a.consistency_questions)}</span>
                          </>
                        ) : (
                          <span className="chart-ph text-[0.85rem] text-muted">Asked once, not repeated</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <Legend items={[{ label: 'Same outcome and figures every attempt', tone: 'ink' }, { label: 'Changed between attempts (hatched)', tone: 'hatch' }]} />
              </ChartFrame>
            </Advanced>

            <Advanced id="tokens-panel" title="Token usage" hint="what the AI read and wrote">
              <ChartFrame
                id="tokens"
                title="Tokens per response: what the AI read, and what it wrote and thought"
                takeaway="The entire report is roughly twenty times as much reading as the selected sections; the answers themselves are short in every set-up."
                summary={<>{each((e) => `${SHORT[e]}: ${int(agg[e].mean_input_tokens)} input tokens (${int(agg[e].mean_cached_input_tokens)} cached), ${int(agg[e].mean_output_tokens)} answer and ${int(agg[e].mean_thinking_tokens)} thinking tokens`)}.</>}
                note="The two parts have their own scales: a few hundred tokens written against tens of thousands read. Averages per response."
                table={T('Tokens by experiment', ['Set-up', 'Input', 'Cached input', 'Answer (output)', 'Thinking'], shown.map((e) => [rowName(e), int(agg[e].mean_input_tokens), int(agg[e].mean_cached_input_tokens), int(agg[e].mean_output_tokens), int(agg[e].mean_thinking_tokens)]))}
              >
                <p className="label mb-2">Input, average per response</p>
                <StackRows rows={inputRows} label="Average input tokens by set-up" max={maxIn} />
                <Legend items={[{ label: 'Input', tone: 'ink' }, { label: 'Reused through automatic caching', tone: 'hatch' }]} />
                <p className="label mb-2 mt-8">Answer / thinking, average per response</p>
                <StackRows rows={outRows} label="Average answer and thinking tokens by set-up" max={maxOut} rowAttr="data-row-out" />
                <Legend items={[{ label: 'Answer', tone: 'ink' }, { label: 'Thinking', tone: 'muted' }]} />
              </ChartFrame>
            </Advanced>

            <Advanced id="cost-panel" title="Estimated cost: automatic caching and cost per correct answer" hint="with and without caching">
              <p className="mb-8 max-w-[52rem] text-soft">
                <Term k="caching">Automatic caching</Term> lowered the price of repeated text for {runs.filter((r) => r.experiment_id === 'E1' && (r.cached_input_tokens ?? 0) > 0).length} of {metrics.by_experiment.E1.n_completed} entire-report tests and{' '}
                {runs.filter((r) => r.experiment_id === 'E3' && (r.cached_input_tokens ?? 0) > 0).length} of {metrics.by_experiment.E3.n_completed} RAG tests. It depends on timing, so a re-run would not get the same discount; the
                &ldquo;without caching&rdquo; figures are the stable comparison. Over all tests, RAG cost {pct0(metrics.comparisons.e3_vs_e1_cost_per_call_reduction_no_cache)} less per response than the entire report without
                caching, and {pct0(metrics.comparisons.e3_vs_e1_cost_per_call_reduction)} less with it.
              </p>
              <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
                <ChartFrame
                  id="cost"
                  title="Estimated cost per response: with caching (dot) and without (ring)"
                  takeaway="Caching mattered only for the entire report, which sends the same long text again and again."
                  summary={<>{each((e) => `${SHORT[e]}: ${usd(agg[e].est_cost_per_call_usd)} with caching, ${usd(agg[e].est_cost_per_call_usd_no_cache)} without`)}.</>}
                  table={T('Estimated cost per response by experiment', ['Set-up', 'With automatic caching', 'Without caching'], shown.map((e) => [rowName(e), usd(agg[e].est_cost_per_call_usd), usd(agg[e].est_cost_per_call_usd_no_cache)]))}
                >
                  <Dumbbell
                    label="Estimated cost per response by set-up"
                    max={maxCost}
                    rows={shown.map((e) => ({ key: e, name: rowName(e), label: expLabel(e, null), a: agg[e].est_cost_per_call_usd, b: agg[e].est_cost_per_call_usd_no_cache, display: `${usd(agg[e].est_cost_per_call_usd)} / ${usd(agg[e].est_cost_per_call_usd_no_cache)}`, tip: `${usd(agg[e].est_cost_per_call_usd)} per response with automatic caching, ${usd(agg[e].est_cost_per_call_usd_no_cache)} without.` }))}
                  />
                  <Legend items={[{ label: 'With automatic caching (dot)', tone: 'ink' }, { label: 'Without caching (ring)', tone: 'ring' }]} />
                </ChartFrame>
                <ChartFrame
                  id="cost-correct"
                  title="Estimated cost per correct answer: with caching (dot) and without (ring)"
                  takeaway="Because RAG missed some tests, its cost per correct answer is a little higher than its cost per response, but still far below the entire report's."
                  summary={<>{each((e) => (agg[e].est_cost_per_correct_usd == null ? `${SHORT[e]}: no correct answers` : `${SHORT[e]}: ${usd(agg[e].est_cost_per_correct_usd)} with caching, ${usd(agg[e].est_cost_per_correct_usd_no_cache)} without`))}.</>}
                  note={<><Term k="cost-per-correct">Cost per correct answer</Term> is the total estimated cost divided by the number of correct answers. AI judge calls ({metrics.pricing.judge_calls}, about {usd(metrics.pricing.judge_est_cost_total_usd, 2)}) and the one-time search set-up are not included.</>}
                  table={T('Estimated cost per correct answer by experiment', ['Set-up', 'With automatic caching', 'Without caching'], shown.map((e) => [rowName(e), usd(agg[e].est_cost_per_correct_usd), usd(agg[e].est_cost_per_correct_usd_no_cache)]))}
                >
                  <Dumbbell
                    label="Estimated cost per correct answer by set-up"
                    max={maxPer}
                    rows={shown.map((e) => ({ key: e, name: rowName(e), label: expLabel(e, null), a: agg[e].est_cost_per_correct_usd, b: agg[e].est_cost_per_correct_usd_no_cache, display: agg[e].est_cost_per_correct_usd == null ? 'no correct answers' : `${usd(agg[e].est_cost_per_correct_usd)} / ${usd(agg[e].est_cost_per_correct_usd_no_cache)}`, tip: agg[e].est_cost_per_correct_usd == null ? 'No correct answers in this selection.' : `${usd(agg[e].est_cost_per_correct_usd)} per correct answer with automatic caching, ${usd(agg[e].est_cost_per_correct_usd_no_cache)} without.` }))}
                  />
                </ChartFrame>
              </div>
            </Advanced>

            <Advanced id="time-panel" title="Response times: median, p90 and every response" hint="the full distribution">
              <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
                <ChartFrame
                  id="latency"
                  title="Median (bar) and p90 (tick)"
                  takeaway="The entire report was the slowest set-up, and its slow responses were much slower than its typical one."
                  summary={<>{each((e) => `${SHORT[e]}: median ${secs(agg[e].latency_median_ms)}, p90 ${secs(agg[e].latency_p90_ms)}`)}.</>}
                  table={T('Response time by experiment', ['Set-up', 'Median', 'p90'], shown.map((e) => [rowName(e), secs(agg[e].latency_median_ms), secs(agg[e].latency_p90_ms)]))}
                >
                  <BarRows rows={latencyRows} label="Response time by set-up" />
                  <Legend items={[{ label: 'Median', tone: 'ink' }, { label: 'p90', tone: 'tick' }]} />
                </ChartFrame>
                <ChartFrame
                  id="latency-dist"
                  title="Every response time, with the median (solid line) and p90 (dashed line)"
                  takeaway="Most responses were quick; a few slow ones stretch the entire report's p90."
                  summary={<>{shown.map((e) => `${SHORT[e]}: ${dotRows.find((d) => d.key === e)?.tip ?? ''}`).join(' ')}</>}
                  table={T('Every response time in seconds', ['Set-up', 'Response times (s), fastest first'], shown.map((e) => [rowName(e), <span key={e} className="block min-w-[16rem] whitespace-normal text-left">{[...times(e)].sort((a, b) => a - b).map((v) => v.toFixed(1)).join(', ')}</span>]))}
                >
                  <DotStrip rows={dotRows} label="Every response time by set-up" max={distMax} format={(v) => `${Math.round(v)} s`} />
                  <Legend items={[{ label: 'One response', tone: 'ring' }, { label: 'Median', tone: 'ink' }, { label: 'p90', tone: 'dash' }]} />
                </ChartFrame>
              </div>
            </Advanced>

            <Advanced id="tags-panel" title="Error tags" hint="why tests went wrong">
              <ChartFrame
                id="tags"
                title="Error tags, number of tests"
                takeaway="Over all tests the most common tag is an answer without a quote; every one of those was a declined answer, which has nothing to quote."
                note="A test can carry more than one tag. Tags describe a test; they do not change its outcome."
              >
                <div className="overflow-x-auto">
                  {T('Error tags by experiment', ['Tag', ...shown.map(rowName)], Object.keys(TAG_LABEL).filter((t) => t !== 'exec_fail').map((t) => [TAG_LABEL[t] ?? t, ...shown.map((e) => agg[e].tags[t] ?? 0)]))}
                </div>
              </ChartFrame>
            </Advanced>

            <Advanced id="reliability-panel" title="API attempts and failures" hint="all questions; ignores the filters">
              <div data-testid="reliability">
                <ChartFrame
                  id="reliability"
                  title="Every API attempt by result, and planned tests that completed"
                  takeaway="Expired access tokens caused many retries but no lost tests; the capacity limit stopped the larger model."
                  summary={<>{EXP_IDS.map((e) => { const r = metrics.reliability[e]; return `${SHORT[e]}: ${r.attempts} attempts, ${frac(r.completed_runs, r.planned_runs)} tests completed`; }).join('; ')}.</>}
                  table={T('API attempts and completed tests by experiment', ['Set-up', 'Tests completed', 'Attempts', 'Answer returned', 'Error 401', 'Error 429', 'Error 503'], EXP_IDS.map((e) => { const r = metrics.reliability[e]; return [rowName(e), frac(r.completed_runs, r.planned_runs), r.attempts, r.attempts_by_result.OK ?? 0, r.attempts_by_result['HTTP 401'] ?? 0, r.attempts_by_result['HTTP 429'] ?? 0, r.attempts_by_result['HTTP 503'] ?? 0]; }))}
                >
                  <StackRows rows={reliabilityRows} label="API attempts by result" max={maxAttempts} rowAttr="data-exp" labelWidth="10.5rem" />
                  <Legend items={[{ label: 'Returned an answer', tone: 'ink' }, { label: 'Expired access token (401)', tone: 'hatch' }, { label: 'Capacity limit (429)', tone: 'bad' }, { label: 'Service unavailable (503)', tone: 'signal' }]} />
                </ChartFrame>
                <p className="mt-6 max-w-[44rem] text-soft">
                  Error 401 meant our temporary access token had expired; we refreshed it and retried. Error 429 (RESOURCE_EXHAUSTED) came only from the larger model, which finished {frac(metrics.reliability.E2.completed_runs, metrics.reliability.E2.planned_runs)} tests.
                  Failed requests are not charged, so they have no estimated cost.
                </p>
              </div>
            </Advanced>
          </div>
        </div>
      )}
    </section>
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
      <p className="fig mb-2 text-[0.75rem] text-muted md:hidden">The grid is wider than the screen: scroll it sideways <span aria-hidden="true">&rarr;</span></p>
      <div className="overflow-x-auto" tabIndex={-1}>
        <table className="qgrid w-full min-w-[44rem] border-collapse text-[0.9rem]" data-testid="question-grid">
          <caption className="sr-only">Outcome of every test, by question and set-up. Arrow keys move between cells.</caption>
          <thead>
            <tr className="border-y border-[var(--line-strong)]">
              <th scope="col" className="label py-2.5 pr-3 text-left font-normal">Question</th>
              {cols.map((e) => (
                <th key={e} scope="col" className="label py-2.5 pr-3 text-left font-normal">{e} <span className="normal-case tracking-normal">{SHORT[e]}</span></th>
              ))}
            </tr>
          </thead>
          <tbody>
            {questions.map((q, r) => (
              <tr key={q} className="border-b border-rule" data-qid={q}>
                <th scope="row" className="py-3 pr-4 text-left font-normal">
                  <span className="fig mr-2 text-muted">{q}</span>
                  <span>{QUESTION_SHORT[q]}</span>
                  <span className="block text-[0.78rem] text-muted">{CATEGORY_LABEL[metrics.questions[q]?.category ?? '']}</span>
                </th>
                {cols.map((e, ci) => {
                  const cell = filtered.filter((x) => x.experiment_id === e && x.qid === q).sort((a, b) => a.run_number - b.run_number);
                  const ok = cell.filter((x) => OK.has(x.final_outcome)).length;
                  const done = cell.filter((x) => x.final_outcome !== 'EXEC_FAIL').length;
                  // E2 is a completion record only: a completed run is not shown as right or wrong.
                  const text = cell.map((x) => `Attempt ${x.run_number}: ${e === 'E2' ? (x.final_outcome === 'EXEC_FAIL' ? 'no answer (API request failed)' : 'returned an answer') : OUTCOME_LABEL[x.final_outcome]}`).join('. ');
                  return (
                    <td
                      key={e}
                      ref={(el) => {
                        if (el) cells.current.set(`${r}-${ci}`, el);
                      }}
                      tabIndex={r === r0 && ci === c0 ? 0 : -1}
                      onKeyDown={(ev) => move(ev, r, ci)}
                      onFocus={() => setAt([r, ci])}
                      className="qcell relative py-3 pr-3"
                      aria-label={`${q}, ${e} ${SHORT[e]}: ${text}`}
                    >
                      <span className="flex items-center gap-1">
                        {cell.map((x) => (
                          <RunGlyph key={x.run_id} outcome={unitOf(x)} className="h-[18px] w-[18px]" />
                        ))}
                        <span className="fig ml-1.5 text-[0.78rem] text-muted">{e === 'E2' ? `${done} done` : `${ok}/${done}`}</span>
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
      <GlyphLegend items={[...ORDER.filter((o) => o !== 'CONFIDENT_ERROR'), 'RETURNED'].map((o) => ({ outcome: o, label: GLYPH_LABEL[o] ?? o }))} />
      <p className="mt-3"><Chip kind="measured" /></p>
    </div>
  );
}

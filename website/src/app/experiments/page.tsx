import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Advanced } from '@/components/Advanced';
import { Chip, Label } from '@/components/ds';
import { ExperimentExplorer, type Example } from '@/components/ExperimentExplorer';
import { Icon, type IconName } from '@/components/icons';
import { Bench } from '@/components/lab/Bench';
import { ContextScale, type ScaleRow } from '@/components/lab/ContextScale';
import { EXP_NAME, EXP_QUESTION, EXP_SHORT } from '@/components/lab/labels';
import { OutcomeBadge } from '@/components/OutcomeBadge';
import { Photo } from '@/components/Photo';
import { Term } from '@/components/Term';
import { EXP_IDS, MODEL_LABEL, metrics } from '@/lib/data';
import { frac, int, longDate, pct } from '@/lib/format';
import { labQuestions } from '@/lib/lab';
import { findRun } from '@/lib/runs';
import type { ExpId } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Experiments',
  description:
    'The five experiments in FinBench-10K: Gemini answering questions about Costco’s and Nike’s annual reports with no report, the entire report, a larger model, automatically selected sections (RAG) and a manually selected section. Compare the recorded answers and see how each was scored.',
  alternates: { canonical: '/experiments' },
};

// Recorded answers shown as examples for each experiment, and why we picked them. The answers themselves are
// read from canonical_runs.json and shown exactly as recorded; only these notes are ours.
const PICKS: Record<ExpId, [string, number, string][]> = {
  E0: [
    ['C01', 1, 'Without the report, the AI says it cannot answer. The figure is in the report, so this counts as a failure to answer an answerable question.'],
    ['C04', 1, 'The one question whose answer is not in the report. Saying so is correct here, and it is the only correct result in E0.'],
  ],
  E1: [
    ['C01', 1, 'A correct answer in the required format, quoting the table row it used.'],
    ['C02', 1, 'The figure is right, but one quoted passage is not word for word in the report. Quotes like this appeared only in E1, on this question.'],
    ['N01', 1, 'A question that needs a written point: Nike’s report has no line called “operating income”. The AI judge confirms the answer says so.'],
  ],
  E2: [
    ['C01', 1, 'The only larger-model test that returned an answer. One answer is not a sample.'],
    ['C04', 1, 'What the other planned tests look like: no answer, only a capacity error from Google’s API.'],
  ],
  E3: [
    ['C03', 1, 'The search missed: Costco’s segment table was not among the sections picked, and the AI said it could not find the figure instead of guessing one.'],
    ['N02', 2, 'All four numbers are right, but two lines are labelled non-GAAP where the answer key says GAAP. Scored as partially correct (0.6).'],
    ['N02', 1, 'The same question and the same sections, one attempt earlier. Here the labels are right.'],
    ['C01', 1, 'The search working as intended: the revenue row was in the sections picked.'],
  ],
  E4: [
    ['C01', 1, 'The same answer as with the entire report, from a short section we picked by hand.'],
    ['C03', 1, 'The question the search missed. With the segment table in the section, the AI answers it.'],
    ['N01', 1, 'The written point is confirmed by the AI judge. Its note on the evidence is worth reading.'],
  ],
};

const OUTCOME_ORDER = ['CORRECT', 'CORRECT_ABSTAIN', 'PARTIAL', 'FALSE_ABSTAIN', 'CONFIDENT_ERROR', 'EXEC_FAIL'];

export default function ExperimentsPage() {
  const day = longDate(metrics.reliability.E1.first_attempt_utc.slice(0, 10));
  const recorded = `Recorded on ${day} · not a live AI request`;
  const flash = MODEL_LABEL[metrics.experiments.E1.model] ?? metrics.experiments.E1.model;
  const argon = MODEL_LABEL[metrics.experiments.E2.model] ?? metrics.experiments.E2.model;
  const be = metrics.by_experiment;
  const cmp = metrics.comparisons;
  const e2 = be.E2;
  const retr = Object.values(metrics.retrieval)[0];
  const topK = retr?.top_k ?? 0;
  const planned = EXP_IDS.reduce((n, e) => n + be[e].n_planned, 0);
  const nQuestions = Object.keys(metrics.questions).length;
  const fullTokens = be.E1.mean_input_tokens ?? 1;

  // Settings ID, e.g. "tdefault-m8192-thMEDIUM": temperature, maximum output tokens, thinking level.
  const settings = metrics.official_settings;
  const temperature = /^t([^-]+)/.exec(settings)?.[1] ?? 'default';
  const maxOut = Number(/-m(\d+)/.exec(settings)?.[1] ?? 0);
  const thinking = /-th(\w+)/.exec(settings)?.[1] ?? '';

  const examples = Object.fromEntries(
    (Object.keys(PICKS) as ExpId[]).map((e) => [
      e,
      PICKS[e].flatMap(([qid, rep, note]): Example[] => {
        const run = findRun(e, qid, rep);
        return run ? [{ run, note, question: metrics.questions[qid]?.question ?? qid }] : [];
      }),
    ]),
  ) as Record<ExpId, Example[]>;

  const scaleRows: ScaleRow[] = [
    { exp: 'E0', tokens: be.E0.mean_input_tokens, gets: 'The question, our instructions and the answer format. No report text at all.', compare: 'This is the fixed part of every request; the other experiments add report text on top of it.' },
    { exp: 'E1', tokens: be.E1.mean_input_tokens, gets: 'The whole annual report with the same instructions (both reports for the question that compares the two companies).', compare: `About ${Math.round(fullTokens / (be.E3.mean_input_tokens ?? 1))} times as much text as the sections the search picked in E3.` },
    { exp: 'E2', tokens: null, gets: `The same request as E1, sent to the larger model (${argon}).`, compare: `${e2.n_api_failed} of ${e2.n_planned} requests ended with error 429, so there is no comparable measurement.` },
    { exp: 'E3', tokens: be.E3.mean_input_tokens, gets: `The ${topK} sections (chunks) per company that the search ranked closest to the question.`, compare: `${pct(cmp.e3_vs_e1_input_token_reduction)} fewer input tokens than the entire report.` },
    { exp: 'E4', tokens: be.E4.mean_input_tokens, gets: 'A short section of the report that we picked by hand, knowing it contains the answer.', compare: `${pct(cmp.e4_vs_e1_input_token_reduction)} fewer input tokens than the entire report.` },
  ];

  const status: Partial<Record<ExpId, { icon: IconName; text: string }>> = {
    E2: { icon: 'circle-slash', text: 'Could not be completed' },
    E4: { icon: 'triangle-alert', text: 'Ideal case, not automatic' },
  };

  const detail: Record<ExpId, React.ReactNode> = {
    E0: (
      <>
        The AI gets only the question. The reports are recent enough that the model was unlikely to have seen them during training, so this shows whether it
        can answer from memory, and whether it admits when it can&rsquo;t.
      </>
    ),
    E1: <>The AI gets the whole Form 10-K with every question: on average {int(be.E1.mean_input_tokens)} <Term k="token">tokens</Term>. This is the most information it can have, and the most expensive request.</>,
    E2: (
      <>
        The same request as E1, sent to a larger model ({argon}). We could not complete it: Google&rsquo;s API ran out of capacity, so {e2.n_api_failed} of {e2.n_planned} tests got{' '}
        <Term k="capacity-limit">error 429</Term> and only {e2.n_completed} returned an answer. One answer is not a sample, so E2 is left out of every comparison.
      </>
    ),
    E3: (
      <>
        We cut each report into small pieces called <Term k="chunk">chunks</Term>, turned each one into an <Term k="embedding">embedding</Term> (numbers that capture its
        meaning), and gave the AI only the {topK} chunks per company closest to the question. This approach is called <Term k="rag">RAG</Term>.{' '}
        <a href="/methodology" className="link">See it step by step on How It Works</a>.
      </>
    ),
    E4: (
      <>
        We picked the section that contains the answer ourselves and gave the AI only that. It shows how well the model can do when it has exactly the right text.
        It is an <Term k="ideal-case">ideal-case comparison</Term>, not a practical automated solution: in real use, nobody knows in advance where the answer is.
      </>
    ),
  };

  const same: [IconName, string, React.ReactNode][] = [
    ['cpu', 'The same AI model', <>{flash}, called through Google&rsquo;s <Term k="vertex-ai">Vertex AI</Term>, for E0, E1, E3 and E4.</>],
    ['notebook-pen', 'The same instructions', <>One prompt for every question, telling the AI to answer only from the text it is given.</>],
    ['braces', 'The same answer format', <>A fixed <Term k="json">JSON</Term> layout: the answer, each figure with its unit and accounting label, and quotes from the report.</>],
    ['scale', 'The same scoring', <>Our automated scoring system compares every answer with our <Term k="answer-key">answer key</Term>, check by check.</>],
    ['rotate-ccw', 'Repeated attempts', <>E0 was asked once per question ({be.E0.n_planned} tests). The others were asked three times per question ({be.E1.n_planned} tests each): {planned} planned tests in all, repeats of {nQuestions} questions, not {planned} different ones.</>],
    ['file-text', 'What changes', <>Only the text that goes with the question: none, the entire report, selected sections, or one hand-picked section.</>],
  ];

  return (
    <>
      {/* ================================================================ night: introduction */}
      <section className="night relative overflow-hidden" aria-labelledby="exp-h">
        <div className="wrap grid-12 gap-y-10 pb-16 pt-14 lg:pb-24 lg:pt-20">
          <div className="lg:col-span-7 lg:self-center">
            <Label>Experiments</Label>
            <h1 id="exp-h" className="display-l mt-6">Five experiments: how much of the report should the AI read?</h1>
            <p className="lede mt-7">
              We asked {flash} the same {nQuestions} questions about Costco&rsquo;s and Nike&rsquo;s fiscal 2026 annual reports in five different ways. In each experiment
              we changed one thing, usually how much of the report the AI was given, from nothing at all to the whole document.
            </p>
            <p className="lab-recorded mt-8">{recorded}</p>
            <p className="mt-8 flex flex-wrap gap-x-8 gap-y-2">
              <a href="#experiments" className="go">The five experiments</a>
              <a href="#context" className="go text-soft">How much text each one sends</a>
              <a href="#compare" className="go text-soft">Compare AI responses</a>
            </p>
          </div>
          <figure className="lg:col-span-4 lg:col-start-9">
            <Photo name="report-costco-income-statement" alt="Page 37 of Costco's annual report: the consolidated statements of income for fiscal 2026, 2025 and 2024. The total revenue row, 303,154 million dollars for fiscal 2026, is highlighted." className="photo-doc" ratio={4 / 3} position="50% 30%" sizes="(min-width: 1024px) 30vw, 100vw" priority />
            <figcaption className="caption">The page behind question C01: Costco&rsquo;s income statement, from our saved copy of the report. Highlight added by us.</figcaption>
          </figure>
        </div>
      </section>

      {/* ================================================================ paper: the five experiments */}
      <section id="experiments" className="paper section-pad scroll-mt-14" aria-labelledby="experiments-h">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-7">
              <Label n="01">The five experiments</Label>
              <h2 id="experiments-h" className="display-l mt-5">What we tested, and the question behind each test.</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">Each experiment answers one practical question about using an AI model on a long financial report.</p>
          </div>

          <ol className="mt-14 border-t border-[var(--line-strong)]" data-testid="experiment-list">
            {EXP_IDS.map((e) => {
              const st = status[e];
              return (
                <li key={e} className="grid-12 gap-y-4 border-b border-rule py-8" data-experiment={e}>
                  <p className="numeral text-[clamp(2.4rem,4vw,3.4rem)] leading-none text-muted lg:col-span-1" aria-hidden="true">{e}</p>
                  <div className="lg:col-span-5">
                    <h3 className="display-s">
                      {EXP_NAME[e]} <span className="fig text-[0.7em] font-normal text-muted">({e})</span>
                    </h3>
                    <p className="mt-3 text-[1.1rem] leading-snug text-soft">
                      <span className="sr-only">Research question: </span>
                      {EXP_QUESTION[e]}
                    </p>
                    {st ? (
                      <p className={`mt-4 inline-flex items-center gap-2 rounded-[4px] border px-2.5 py-1 text-[0.85rem] font-medium ${e === 'E2' ? 'border-[var(--line-strong)] text-soft' : 'border-[var(--signal-text)] text-signal'}`}>
                        <Icon name={st.icon} size={15} />
                        {st.text}
                      </p>
                    ) : null}
                  </div>
                  <div className="lg:col-span-5 lg:col-start-8">
                    <p className="body">{detail[e]}</p>
                    <p className="small mt-3">
                      {MODEL_LABEL[metrics.experiments[e].model]} · {metrics.experiments[e].repeats === 1 ? 'asked once per question' : `${metrics.experiments[e].repeats} attempts per question`} · {frac(be[e].n_completed, be[e].n_planned)} tests completed
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>

          {/* what stays the same */}
          <div className="mt-16 grid-12 gap-y-8">
            <div className="lg:col-span-4">
              <h3 className="display-m">What stays the same</h3>
              <p className="mt-4 text-soft">To keep the comparison fair, only the text given to the AI changes from one experiment to the next. (E2 changes the model instead.)</p>
            </div>
            <ul className="grid gap-px bg-[var(--line)] sm:grid-cols-2 lg:col-span-7 lg:col-start-6" data-testid="held-constant">
              {same.map(([icon, title, body]) => (
                <li key={title} className="bg-surface p-5">
                  <p className="flex items-center gap-2 font-medium">
                    <Icon name={icon} size={17} className="shrink-0 text-signal" />
                    {title}
                  </p>
                  <p className="mt-2 text-[0.95rem] text-soft">{body}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-12 lg:ml-[41.667%]">
            <Advanced title="The model settings we used" hint="prompt, answer format, thinking level, output limit, temperature" id="settings">
              <dl className="grid gap-x-8 gap-y-4 text-[0.95rem] sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]" data-testid="settings">
                <dt className="text-muted"><Term k="prompt-version">Prompt version</Term></dt>
                <dd><span className="fig">ANS_v2</span>, the same text for every question and experiment.</dd>
                <dt className="text-muted"><Term k="response-format">Answer format</Term></dt>
                <dd><span className="fig">ANSWER_SCHEMA_v2</span>: fields for whether the question is answerable, the answer text, the company, the fiscal period, each figure with its unit and accounting basis, and evidence quotes.</dd>
                <dt className="text-muted"><Term k="thinking-level">Thinking level</Term></dt>
                <dd><span className="fig">thinkingLevel = {thinking}</span></dd>
                <dt className="text-muted"><Term k="output-limit">Maximum output tokens</Term></dt>
                <dd><span className="fig">{int(maxOut)}</span></dd>
                <dt className="text-muted"><Term k="temperature">Temperature</Term></dt>
                <dd>
                  <span className="fig">{temperature}</span>. We left it at the model&rsquo;s default on purpose. A lower temperature would make answers more repeatable, but we
                  wanted to see how much the answers vary between attempts with the settings most people would use.
                </dd>
                <dt className="text-muted">Models</dt>
                <dd><span className="fig">{metrics.experiments.E1.model}</span> for E0, E1, E3 and E4; <span className="fig">{metrics.experiments.E2.model}</span> for E2.</dd>
                <dt className="text-muted">Settings ID</dt>
                <dd><span className="fig break-all">{settings}</span>. Only tests run with exactly these settings are scored; earlier trial runs are not.</dd>
                <dt className="text-muted">When</dt>
                <dd>All tests on {day}.</dd>
              </dl>
            </Advanced>
          </div>
        </div>
      </section>

      {/* ================================================================ night: how much text */}
      <section id="context" className="night section-pad scroll-mt-14" aria-labelledby="context-h">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-7">
              <Label n="02">How much text the AI reads</Label>
              <h2 id="context-h" className="display-l mt-5">From the question alone to the entire report.</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">
              AI models measure text in <Term k="token">tokens</Term>, about three quarters of a word each. More tokens cost more and usually take longer.
            </p>
          </div>
          <div className="mt-14">
            <ContextScale rows={scaleRows} />
          </div>
          <p className="mt-12 max-w-[48rem] text-soft" data-testid="context-summary">
            On average, the entire report meant {int(be.E1.mean_input_tokens)} input tokens per test. The search in E3 cut that to {int(be.E3.mean_input_tokens)} (
            {pct(cmp.e3_vs_e1_input_token_reduction)} less), and the hand-picked section in E4 to {int(be.E4.mean_input_tokens)}. Asking without the report (E0) sent{' '}
            {int(be.E0.mean_input_tokens)} tokens: just the question, the instructions and the answer format. E2 sent the same text as E1 but did not finish.
          </p>
          <div className="mt-8 max-w-[56rem]">
            <Advanced title="The same figures as a table" hint="mean input tokens per test">
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Input tokens by experiment, table">
                <table className="table-set min-w-[34rem]">
                  <caption className="sr-only">Mean input tokens per test, by experiment</caption>
                  <thead>
                    <tr>
                      <th scope="col">Experiment</th>
                      <th scope="col" className="!text-left">What the AI was given</th>
                      <th scope="col">Mean input tokens</th>
                      <th scope="col">Share of the entire report</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scaleRows.map((r) => (
                      <tr key={r.exp}>
                        <th scope="row"><span className="fig mr-2 text-muted">{r.exp}</span>{EXP_SHORT[r.exp]}</th>
                        <td className="!whitespace-normal !text-left !font-sans text-soft">{r.gets}</td>
                        <td>{r.tokens == null ? 'not completed' : int(r.tokens)}</td>
                        <td>{r.tokens == null ? 'same request as E1' : pct(r.tokens / fullTokens)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="small mt-3 flex flex-wrap items-center gap-2">Source: <span className="fig">metrics.json</span>, the mean of the recorded input token counts per completed test. <Chip kind="measured" /></p>
            </Advanced>
          </div>
        </div>
      </section>

      {/* ================================================================ paper: compare AI responses */}
      <section id="compare" className="paper section-pad scroll-mt-14" aria-labelledby="compare-h">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-7">
              <Label n="03">Compare AI responses</Label>
              <h2 id="compare-h" className="display-l mt-5">One question, four amounts of text.</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">
              Pick a question and compare what the AI answered in each experiment. Every answer here was recorded during our test runs on {day}; nothing is sent to an AI
              when you click.
            </p>
          </div>

          <div className="mt-10 border-y border-rule py-4" data-testid="outcome-legend">
            <p className="label">How each answer was scored</p>
            <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-[0.9rem]">
              {OUTCOME_ORDER.map((o) => (
                <li key={o}>
                  <OutcomeBadge outcome={o} />
                  {o === 'CONFIDENT_ERROR' ? <span className="ml-1.5 text-[0.8rem] text-muted">(none occurred)</span> : null}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-12">
            <Bench questions={labQuestions()} recorded={recorded} model={flash} />
          </div>
        </div>
      </section>

      {/* ================================================================ night: each experiment in detail */}
      <section id="details" className="night section-pad scroll-mt-14" aria-labelledby="details-h">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-7">
              <Label n="04">Each experiment in detail</Label>
              <h2 id="details-h" className="display-l mt-5">What we measured, with example responses.</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">
              Choose an experiment to see its measurements and a few recorded answers. E2 appears only as a record of what happened: {e2.n_completed} of {e2.n_planned} tests
              came back.
            </p>
          </div>
          <div className="mt-12">
            <Suspense fallback={<ExperimentExplorer examples={examples} selected="E0" />}>
              <ExperimentExplorer examples={examples} />
            </Suspense>
          </div>
        </div>
      </section>

      {/* ================================================================ paper: next */}
      <section className="paper py-16" aria-labelledby="next-h">
        <div className="wrap grid-12 gap-y-6">
          <h2 id="next-h" className="display-s lg:col-span-4">Where to go next</h2>
          <ul className="grid gap-6 sm:grid-cols-3 lg:col-span-8">
            <li><a href="/results" className="go">The results</a><p className="small mt-2">Accuracy, cost and response time for every experiment, side by side.</p></li>
            <li><a href="/methodology" className="go">How it works</a><p className="small mt-2">The workflows, the RAG search step by step, and how the scoring works.</p></li>
            <li><a href="/filings" className="go">Our data</a><p className="small mt-2">The two annual reports and the {nQuestions} questions we asked.</p></li>
          </ul>
        </div>
      </section>
    </>
  );
}

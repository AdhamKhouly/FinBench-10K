import Link from 'next/link';
import { FilingSheet } from '@/components/FilingSheet';
import { PipelineStory, type StoryStep } from '@/components/story/PipelineStory';
import type { SceneFacts } from '@/components/story/sceneTextures';
import { Icon } from '@/components/icons';
import { Spotlight } from '@/components/Spotlight';
import { Ticker } from '@/components/Ticker';
import { Provenance, Section, outcomeClass } from '@/components/ui';
import { COMPARABLE, MODEL_LABEL, filingExcerpt, OUTCOME_LABEL, QIDS, QUESTION_SHORT, SHORT_LABEL, filings, metrics, parseAnswer } from '@/lib/data';
import { frac, int, longDate, pct, pct0, points, secs, usd } from '@/lib/format';
import { findRun } from '@/lib/runs';

const b = metrics.by_experiment;
const cmp = metrics.comparisons;
const counts = metrics.counts;
// The no-break space keeps "fiscal 2026?" on one line.
const HERO_QUESTION = 'What was Costco’s total revenue in fiscal 2026?';

export default function HomePage() {
  const e0 = findRun('E0', 'C01', 1);
  const e1 = findRun('E1', 'C01', 1);
  const e0Answer = e0 ? parseAnswer(e0) : null;
  const e1Answer = e1 ? parseAnswer(e1) : null;
  const revenue = metrics.questions.C01?.expected[0]?.value ?? 0;
  const [costco, nike] = filings;
  const r = metrics.retrieval.C01;
  const indexed = Object.fromEntries((r?.chunks_indexed ?? '').split(';').map((s) => s.trim().split(':'))) as Record<string, string>;
  const flash = MODEL_LABEL[metrics.experiments.E3.model] ?? metrics.experiments.E3.model;
  const c03 = metrics.retrieval.C03;
  const c03Missing = c03?.key_quotes.find((q) => !q.in_retrieved_context)?.quote ?? '';
  const n02r2 = findRun('E3', 'N02', 2);
  const n02Components = n02r2 ? (JSON.parse(n02r2.components_json) as Record<string, string>) : {};
  const wrongBasis = Object.values(n02Components).filter((v) => v === 'wrong_basis').length;
  const strictHits = Object.values(metrics.retrieval).filter((q) => q.all_key_quotes_retrieved === true).length;
  const strictTotal = Object.values(metrics.retrieval).filter((q) => q.all_key_quotes_retrieved !== null).length;

  // What the pipeline drawing shows: the revenue question as retrieval answered it, and the C03 miss.
  const c01 = metrics.questions.C01?.expected[0];
  const e3c01 = findRun('E3', 'C01', 1);
  const quoteCells = (r?.key_quotes[0]?.quote ?? '').split('|').map((c) => c.trim()).filter(Boolean);
  const facts: SceneFacts = {
    heading: filingExcerpt.heading.charAt(0) + filingExcerpt.heading.slice(1).toLowerCase(),
    source: filingExcerpt.source,
    rows: filingExcerpt.rows,
    target: quoteCells[0] ?? '',
    query: QUESTION_SHORT.C01 ?? '',
    value: c01?.value ?? 0,
    unit: c01?.unit ?? '',
    basis: c01?.basis ?? '',
    evidence: `| ${quoteCells.slice(0, 2).join(' | ')} | …`,
    outcome: e3c01?.final_outcome ?? '',
    missedQid: 'C03',
  };

  const steps: StoryStep[] = [
    {
      title: 'Start with the filing',
      body: `A 10-K is the annual report a US public company files with the SEC: the business, its risks, and the audited financial statements with their notes. The benchmark uses a frozen plain-text copy so the text never changes between runs.`,
      fact: `Costco: ${int(costco?.text_chars)} characters, ${costco?.text_tables} tables, about ${int(costco?.approx_tokens)} tokens`,
    },
    {
      title: 'Cut it into chunks',
      body: `For the retrieval experiment, each filing is cut into pieces of ${int(r?.chunk_size)} characters that overlap by ${r?.chunk_overlap}, and every piece gets an embedding.`,
      fact: `${indexed.costco} chunks for Costco, ${indexed.nike} for Nike`,
    },
    {
      title: 'Keep the closest few',
      body: `An embedding search scores every chunk against the question and keeps the top ${r?.top_k} per company. The selection is frozen before any model call, so all three repeats see the same passages.`,
      fact: `Top ${r?.top_k} of ${indexed.costco} chunks, about ${int(r?.context_chars)} characters for the revenue question`,
    },
    {
      title: 'Ask the model',
      body: `The selected text, the question and one fixed prompt go to ${flash} on Vertex AI. Nothing else changes between experiments.`,
      fact: `Mean input: ${int(b.E3.mean_input_tokens)} tokens with retrieval, ${int(b.E1.mean_input_tokens)} with the full filing`,
    },
    {
      title: 'Get a structured answer',
      body: 'The model must reply in a fixed JSON format: whether the question is answerable, each value with its unit and accounting basis, a short text, and the passages it relied on.',
      fact: `Schema-valid JSON in ${pct(b.E3.schema_compliance)} of completed runs`,
    },
    {
      title: 'Score it',
      body: 'A deterministic scorer checks each value, unit and basis against the answer key, checks the company and period, and tests whether each quoted passage appears word for word in the filing.',
      fact: `Retrieval: ${frac(b.E3.n_correct, b.E3.n_completed)} correct, ${b.E3.evidence_quotes_verbatim} of ${b.E3.evidence_quotes_total} quotes verbatim`,
    },
  ];

  return (
    <>
      {/* ------------------------------------------------------------------ hero */}
      <section aria-labelledby="hero-h" className="hero-grid wrap grid gap-10 pb-16 pt-10 md:pt-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14">
        <div>
          <h1 id="hero-h" className="font-sans text-base font-medium tracking-normal text-ledger">
            FinBench-10K: from financial filings to financial intelligence
          </h1>
          <p className="mt-6 font-display text-[clamp(2.5rem,7.2vw,5.6rem)] leading-[0.98] tracking-[-0.02em]">
            <span aria-hidden="true" className="text-muted">&ldquo;</span>
            {HERO_QUESTION.split(' ').map((w, i, all) => (
              <span key={i}>
                <span className="reveal-word" style={{ '--i': i } as React.CSSProperties}>{w}</span>
                {i < all.length - 1 ? ' ' : ''}
              </span>
            ))}
            <span aria-hidden="true" className="text-muted">&rdquo;</span>
          </p>
          <p className="prose-fb mt-7 text-lg">
            The answer is printed on one line of Costco&rsquo;s annual report: <strong className="fig">${int(revenue)} million</strong>. We asked a language
            model the same question four ways, changing only how much of the filing it was given, and scored every reply.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/results" className="btn btn-primary">See the results<Icon name="arrow-right" size={17} /></Link>
            <Link href="/presentation" className="btn"><Icon name="play" size={15} />Open the presentation</Link>
          </div>
        </div>
        <div className="lg:pt-10">
          <FilingSheet animate />
        </div>
      </section>

      {/* ------------------------------------------------------------------ two replies */}
      <section aria-labelledby="replies-h" className="border-y border-rule bg-ink-2">
        <div className="wrap grid gap-8 py-12 md:grid-cols-2 md:gap-12">
          <h2 id="replies-h" className="sr-only">The same question, asked without and with the filing</h2>
          <figure>
            <figcaption className="flex flex-wrap items-center gap-2 text-sm text-muted">
              Asked with no filing <Provenance kind="measured" />
            </figcaption>
            <blockquote className="mt-3 border-l-2 border-amber pl-4 font-display text-[1.45rem] leading-snug text-paper">
              {e0Answer?.answer_text}
            </blockquote>
            <p className="mt-3 text-sm text-muted">
              {flash}, experiment E0. Scored as <span className="text-amber">{OUTCOME_LABEL[e0?.final_outcome ?? '']?.toLowerCase()}</span>: the
              figure exists, the model just had no way to see it.
            </p>
          </figure>
          <figure>
            <figcaption className="flex flex-wrap items-center gap-2 text-sm text-muted">
              Asked with the full filing <Provenance kind="measured" />
            </figcaption>
            <blockquote className="mt-3 border-l-2 border-ledger pl-4 font-display text-[1.45rem] leading-snug text-paper">
              {e1Answer?.answer_text}
            </blockquote>
            <p className="mt-3 text-sm text-muted">
              {flash}, experiment E1. Scored as <span className="text-ledger">{OUTCOME_LABEL[e1?.final_outcome ?? '']?.toLowerCase()}</span>, with the
              table row quoted as evidence.
            </p>
          </figure>
        </div>
      </section>

      {/* ------------------------------------------------------------------ why hard */}
      <Section
        id="without-source"
        title="Without the source, the model had nothing to go on"
        lead={
          <p>
            Costco filed this report on {longDate(costco?.filing_date ?? '')} and Nike filed its own on {longDate(nike?.filing_date ?? '')}, after the
            model&rsquo;s training data ends. A model cannot recall a number it has never read, so the only honest options are to decline or to guess.
          </p>
        }
      >
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <ul className="grid grid-cols-4 gap-2 sm:grid-cols-8" aria-label="E0 outcome for each of the eight questions">
              {QIDS.map((q) => {
                const o = Object.keys(metrics.by_experiment_question.E0[q]?.outcomes ?? {})[0] ?? '';
                return (
                  <li key={q} className={`rounded-sm px-1 py-3 text-center ${outcomeClass(o)}`} title={`${q}: ${OUTCOME_LABEL[o]}`}>
                    <span className="fig block text-sm font-medium">{q}</span>
                    <span className="sr-only">{OUTCOME_LABEL[o]}</span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              <span><span aria-hidden="true" className="mr-1.5 inline-block h-2.5 w-2.5 bg-amber" />Wrongly declined</span>
              <span><span aria-hidden="true" className="mr-1.5 inline-block h-2.5 w-2.5 bg-ledger/25 ring-1 ring-inset ring-ledger" />Correctly declined</span>
              <Provenance kind="measured" />
            </p>
          </div>
          <div className="prose-fb space-y-4">
            <p>
              With no filing, the model declined all {b.E0.n_completed} questions. That is right for the one question that has no answer (Costco does not
              disclose e-commerce operating income) and wrong for the other {b.E0.n_answerable_completed}.
            </p>
            <p>
              So accuracy is <strong>{frac(b.E0.n_correct, b.E0.n_completed)}, or {pct(b.E0.accuracy)}</strong>. That figure is a floor produced by one
              correct refusal, not by knowledge. The more useful number is the confident-error rate: <strong>{pct(b.E0.confident_error_rate)}</strong>.
              It invented nothing.
            </p>
          </div>
        </div>
      </Section>

      {/* ------------------------------------------------------------------ what is a 10-K */}
      <Section
        id="the-filing"
        title="A 10-K is long, and the answer is one row of one table"
        lead={
          <p>
            Models read and are billed in tokens, pieces of about four characters. Sending a whole filing with every question works, and it is the most
            expensive way to ask.
          </p>
        }
      >
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {filings.map((f) => {
            const max = Math.max(...filings.map((x) => x.text_chars));
            return (
              <Spotlight as="article" key={f.ticker} className="panel p-5">
                <h3 className="text-2xl">{f.company}</h3>
                <p className="mt-1 text-sm text-muted">
                  Form {f.form}, fiscal {f.fiscal_year}. Year ended {longDate(f.period_end)}, filed {longDate(f.filing_date)}.
                </p>
                <div className="mt-5 h-3 rounded-sm bg-ink-3" role="img" aria-label={`${int(f.text_chars)} characters, relative to the longer filing`}>
                  <div className="bar-grow h-full rounded-sm bg-paper" style={{ width: `${(f.text_chars / max) * 100}%` }} />
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
                  <div><dt className="text-muted">Characters</dt><dd className="fig text-lg">{int(f.text_chars)}</dd></div>
                  <div><dt className="text-muted">Tables</dt><dd className="fig text-lg">{f.text_tables}</dd></div>
                  <div><dt className="text-muted">Tokens, approx.</dt><dd className="fig text-lg">{int(f.approx_tokens)}</dd></div>
                </dl>
                <p className="mt-4 text-sm">
                  <a className="link inline-flex items-center gap-1.5" href={f.source_url} rel="noopener noreferrer">Read the filing on SEC EDGAR<Icon name="external-link" size={14} /></a>
                </p>
              </Spotlight>
            );
          })}
        </div>
        <p className="mt-3"><Provenance kind="measured" /> <span className="ml-1 text-sm text-muted">Token counts here are characters divided by four; the per-call token figures elsewhere are what the API reported.</span></p>
      </Section>

      {/* ------------------------------------------------------------------ pipeline */}
      <section id="pipeline" aria-labelledby="pipeline-h" className="wrap py-10">
        <h2 id="pipeline-h" className="section-rule max-w-3xl text-[clamp(1.6rem,3.2vw,2.4rem)]">From document to scored answer, in six steps</h2>
        <p className="prose-fb mt-3">
          The drawing follows the revenue question through the retrieval experiment. The number of pages and chunks drawn is not to scale, and which
          chunks light up is illustrative; the figures under each step, the answer and its score are measured. The amber chunk marks the one real
          retrieval miss, on question C03.
        </p>
        <div className="mt-6">
          <PipelineStory steps={steps} topK={r?.top_k ?? 8} facts={facts} />
        </div>
      </section>

      {/* ------------------------------------------------------------------ strategies */}
      <Section
        id="strategies"
        title="Four ways to hand over the filing"
        lead={<p>Same model, same prompt, same answer format. Only the context changes. One square is about 1,000 input tokens per call.</p>}
      >
        <ul className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {COMPARABLE.map((e) => {
            const squares = Math.max(1, Math.round((b[e].mean_input_tokens ?? 0) / 1000));
            return (
              <Spotlight as="li" key={e} className="panel flex flex-col p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-2xl"><span className="fig mr-2 text-base text-ledger">{e}</span>{metrics.experiments[e].label}</h3>
                  <span className="fig text-sm text-muted">{int(b[e].mean_input_tokens)} tokens</span>
                </div>
                <p className="mt-2 text-soft">{metrics.experiments[e].context}</p>
                <div className="mt-4 flex flex-wrap gap-[3px]" role="img" aria-label={`About ${squares} thousand input tokens per call`}>
                  {Array.from({ length: squares }, (_, i) => (
                    <span key={i} className="h-2.5 w-2.5 rounded-[1px] bg-paper" />
                  ))}
                </div>
                <p className="mt-auto pt-4 text-sm text-muted">
                  Accuracy <span className="fig text-paper">{pct(b[e].accuracy)}</span> ({frac(b[e].n_correct, b[e].n_completed)})
                </p>
              </Spotlight>
            );
          })}
        </ul>
        <p className="mt-3"><Provenance kind="measured" /></p>
      </Section>

      {/* ------------------------------------------------------------------ findings */}
      <section id="findings" aria-labelledby="findings-h" className="mt-6 border-y border-rule bg-ink-2">
        <div className="wrap py-14">
          <h2 id="findings-h" className="section-rule max-w-3xl text-[clamp(1.6rem,3.2vw,2.4rem)]">What the runs showed</h2>
          <p className="mt-3 max-w-2xl rounded-sm border border-amber/50 bg-amber/10 px-4 py-3 text-[0.95rem] text-paper">
            Read these as {counts.questions} questions asked repeatedly, not {counts.completed_flash_runs} independent questions. One question moves a
            percentage by {points(1 / counts.questions)}.
          </p>
          <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
            {COMPARABLE.map((e) => (
              <div key={e} className="border-t-2 pt-4" style={{ borderColor: e === 'E0' ? 'var(--color-amber)' : 'var(--color-ledger)' }}>
                <dt className="text-sm text-soft"><span className="fig text-ledger">{e}</span> {SHORT_LABEL[e]}</dt>
                <dd className="fig mt-2 text-[clamp(2.4rem,6vw,4.2rem)] leading-none" data-testid={`headline-${e}`}><Ticker text={pct(b[e].accuracy)} /></dd>
                <dd className="mt-2 text-sm text-muted">{frac(b[e].n_correct, b[e].n_completed)} correct</dd>
              </div>
            ))}
          </dl>
          <div className="mt-12 grid gap-8 lg:grid-cols-3">
            <div>
              <h3 className="text-2xl">Retrieval against the full filing</h3>
              <ul className="mt-4 space-y-3 text-soft">
                <li><Ticker className="fig text-xl text-ledger" text={pct0(cmp.e3_vs_e1_input_token_reduction)} /> fewer input tokens</li>
                <li><Ticker className="fig text-xl text-ledger" text={pct0(cmp.e3_vs_e1_cost_per_call_reduction)} /> lower estimated cost per call</li>
                <li><Ticker className="fig text-xl text-ledger" text={pct0(cmp.e3_vs_e1_median_latency_reduction)} /> lower median latency ({secs(b.E3.latency_median_ms)} against {secs(b.E1.latency_median_ms)})</li>
                <li><Ticker className="fig text-xl text-amber" text={points((b.E1.accuracy ?? 0) - (b.E3.accuracy ?? 0))} /> of accuracy given up</li>
              </ul>
            </div>
            <div>
              <h3 className="text-2xl">No confident errors</h3>
              <p className="mt-4 text-soft">
                Across all {counts.completed_flash_runs} completed {flash} runs the model never stated a wrong figure as fact. When it was not right it
                declined ({(b.E0.outcomes.FALSE_ABSTAIN ?? 0) + (b.E3.outcomes.FALSE_ABSTAIN ?? 0)} runs) or, once, mislabelled an accounting basis.
              </p>
              <p className="mt-3 text-soft">Estimated cost per call: {usd(b.E1.est_cost_per_call_usd)} full filing, {usd(b.E3.est_cost_per_call_usd)} retrieval, {usd(b.E4.est_cost_per_call_usd)} oracle excerpt.</p>
            </div>
            <div className="rounded-md border border-rule p-5">
              <h3 className="text-2xl">E2 was not completed</h3>
              <div className="hatch mt-4 flex h-9 items-center rounded-sm border border-rule" role="img" aria-label={`${b.E2.n_completed} of ${b.E2.n_planned} planned runs completed`}>
                <div className="h-full bg-ledger" style={{ width: `${(b.E2.n_completed / b.E2.n_planned) * 100}%` }} />
              </div>
              <p className="mt-3 text-soft">
                <strong className="fig">{frac(b.E2.n_completed, b.E2.n_planned)}</strong> planned runs on the larger model returned an answer. The other{' '}
                {b.E2.n_api_failed} ended with HTTP 429 RESOURCE_EXHAUSTED. One answer is not a sample, so E2 is left out of every comparison.
              </p>
            </div>
          </div>
          <p className="mt-8 flex flex-wrap items-center gap-3">
            <Provenance kind="measured" />
            <Link href="/results" className="link inline-flex items-center gap-1.5">Open the full results dashboard<Icon name="arrow-right" size={15} /></Link>
          </p>
        </div>
      </section>

      {/* ------------------------------------------------------------------ where retrieval lost */}
      <Section
        id="misses"
        title="Retrieval lost points on two questions, and never by guessing"
        lead={<p>All four misses in the retrieval experiment trace to two questions. They failed for different reasons.</p>}
      >
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Spotlight as="article" className="panel p-5">
            <h3 className="text-2xl"><span className="fig mr-2 text-base text-amber">C03</span>The passage was never retrieved</h3>
            <p className="mt-1 text-sm text-muted">{QUESTION_SHORT.C03}. {frac(metrics.by_experiment_question.E3.C03?.n_correct ?? 0, metrics.by_experiment_question.E3.C03?.n_completed ?? 0)} correct.</p>
            <p className="mt-4 text-soft">
              The {c03?.top_k} retrieved chunks held consolidated total revenue but not the segment table. This row was missing from the context:
            </p>
            <p className="fig mt-3 overflow-x-auto whitespace-nowrap rounded-sm bg-ink-3 px-3 py-2 text-sm text-amber">{c03Missing}</p>
            <p className="mt-4 text-soft">In all three repeats the model said the context did not contain segment revenue and declined. It did not guess.</p>
          </Spotlight>
          <Spotlight as="article" className="panel p-5">
            <h3 className="text-2xl"><span className="fig mr-2 text-base text-amber">N02</span>Right numbers, wrong label, once</h3>
            <p className="mt-1 text-sm text-muted">{QUESTION_SHORT.N02}. {frac(metrics.by_experiment_question.E3.N02?.n_correct ?? 0, metrics.by_experiment_question.E3.N02?.n_completed ?? 0)} correct.</p>
            <p className="mt-4 text-soft">
              Every figure was right in every repeat. In repeat 2 the model labelled {wrongBasis} adjustment lines as non-GAAP instead of GAAP, so the
              case scored {n02r2?.numeric_case_score} and counts as partially correct. The other two repeats, given the same context, labelled them
              correctly.
            </p>
            <ul className="mt-4 grid gap-1.5 text-sm">
              {Object.entries(n02Components).map(([k, v]) => (
                <li key={k} className="flex items-center justify-between gap-3 rounded-sm bg-ink-3 px-3 py-1.5">
                  <span className="fig text-soft">{k}</span>
                  <span className={v === 'correct' ? 'text-ledger' : 'text-amber'}>{v.replace('_', ' ')}</span>
                </li>
              ))}
            </ul>
          </Spotlight>
        </div>
        <p className="prose-fb mt-6">
          Under a strict test (every key evidence passage present in the retrieved context) retrieval hit on {frac(strictHits, strictTotal)} answerable
          questions. Two of the strict misses were still answered correctly every time, because the chunks held enough of the table.{' '}
          <Link href="/experiments?e=E3" className="link inline-flex items-center gap-1">See the retrieved chunks<Icon name="arrow-right" size={15} /></Link>
        </p>
      </Section>

      {/* ------------------------------------------------------------------ limits */}
      <Section id="limits" title="What these numbers do not show">
        <ol className="grid gap-x-10 gap-y-5 md:grid-cols-2">
          {[
            [`${counts.questions} questions, ${counts.companies} companies`, `The ${counts.completed_flash_runs} completed ${flash} runs are repeats of ${counts.questions} questions. No significance test is reported because none would mean much at this size.`],
            ['The answer key has no human sign-off yet', 'It was drafted with AI assistance and passed an AI-assisted audit. Until a person verifies it, scores are provisional.'],
            ['The LLM judge is not validated', `It decided the narrative points on two questions (${metrics.pricing.judge_calls} judge calls, all passed). No agreement figure against human labels is claimed.`],
            ['E2 is missing', 'Nothing here says whether a larger model helps.'],
            ['One model, one day, one retrieval setting', `Retrieval used k = ${r?.top_k} and ${int(r?.chunk_size)}-character chunks. A different setting could change the C03 result.`],
            ['Fewer cases than planned', `The assignment asked for 20 to 30 cases. The benchmark has ${counts.questions} pilot cases.`],
            ['Costs are estimates', 'They are token counts multiplied by list prices, not invoices.'],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-4 border-t border-rule pt-4">
              <span className="fig text-sm text-amber">{i + 1}</span>
              <div>
                <h3 className="font-sans text-base font-medium tracking-normal text-paper">{t}</h3>
                <p className="mt-1 text-soft">{d}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/experiments" className="btn">Explore each experiment</Link>
          <Link href="/methodology" className="btn">Read the methodology</Link>
          <Link href="/resources" className="btn">Report, data and code</Link>
        </div>
      </Section>
    </>
  );
}

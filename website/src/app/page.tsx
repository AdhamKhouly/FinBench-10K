import { Chip, Label } from '@/components/ds';
import { FilingSheet } from '@/components/FilingSheet';
import { HeroStage } from '@/components/home/HeroStage';
import { OurData, type QuestionGroup } from '@/components/home/OurData';
import { PlausibleNumbers, type Candidate } from '@/components/home/PlausibleNumbers';
import { TestGrid, type GridCell, type GridColumn } from '@/components/home/TestGrid';
import { Icon } from '@/components/icons';
import { OutcomeBadge } from '@/components/OutcomeBadge';
import { Photo } from '@/components/Photo';
import { Reveal } from '@/components/Reveal';
import { PipelineStory, type StoryStep } from '@/components/story/PipelineStory';
import type { SceneFacts } from '@/components/story/sceneTextures';
import { Term } from '@/components/Term';
import { Ticker } from '@/components/Ticker';
import { CATEGORY_LABEL, COMPARABLE, EXP_IDS, MODEL_LABEL, QUESTION_SHORT, filingExcerpt, filings, metrics, parseAnswer, workflows } from '@/lib/data';
import { cellsOf, explorer, lineOf, retrievalChunks } from '@/lib/explorer';
import { frac, int, pct, pct0, points, secs, usd } from '@/lib/format';
import { PHOTOS } from '@/lib/photos';
import { findRun, runs } from '@/lib/runs';
import type { ExpId } from '@/lib/types';

const b = metrics.by_experiment;
const cmp = metrics.comparisons;
const counts = metrics.counts;
const QUESTION = 'What was Costco’s total revenue in fiscal 2026?';

/** Plain experiment names (CONTENT_GUIDE.md): descriptive name first, the ID beside it. */
const NAME: Record<ExpId, string> = {
  E0: 'Without the annual report',
  E1: 'Entire annual report',
  E2: 'A larger AI model',
  E3: 'Automatically selected sections (RAG)',
  E4: 'Manually selected section',
};
const SHORT: Record<ExpId, string> = { E0: 'Without the report', E1: 'Entire report', E2: 'Larger model', E3: 'Selected sections (RAG)', E4: 'Manual section' };

/** Photographs by role. The first name the registry holds is used; with none, the frame stays empty. */
const pick = (...names: string[]) => names.find((n) => PHOTOS[n]) ?? names[0] ?? '';
const PHOTO = {
  covers: pick('report-covers'),
  costco: pick('costco-warehouse'),
  nike: pick('running-shoes-wall'),
  segment: pick('report-costco-segment-note'),
  n8n: pick('n8n-benchmark-runner'),
};

export default function HomePage() {
  const flash = MODEL_LABEL[metrics.experiments.E3.model] ?? metrics.experiments.E3.model;
  const argon = MODEL_LABEL[metrics.experiments.E2.model] ?? metrics.experiments.E2.model;
  const [costco, nike] = filings;
  const r = metrics.retrieval.C01;
  const c03 = metrics.retrieval.C03;
  const indexed = Object.fromEntries((r?.chunks_indexed ?? '').split(';').map((s) => s.trim().split(':'))) as Record<string, string>;
  const c01 = metrics.questions.C01?.expected[0];
  const quote = r?.key_quotes[0]?.quote ?? '';
  const quoteCells = cellsOf(quote);
  const qs = Object.entries(metrics.questions);
  const scope = (s: string) => qs.filter(([, q]) => q.company_scope === s).length;

  /* ---------------------------------------------------------------- hero facts, shared with the pipeline */
  const e3c01 = findRun('E3', 'C01', 1);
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

  /* ---------------------------------------------------------------- 02: the figures that look like revenue */
  const c01w = explorer.questions.C01?.windows ?? [];
  const statementAll = c01w.find((w) => w.lines.some((l) => l.evidence))?.lines ?? [];
  const segmentAll = c01w.find((w) => !w.lines.some((l) => l.evidence))?.lines ?? [];
  const cut = (lines: typeof statementAll, from: RegExp, to: RegExp) => {
    const a = Math.max(0, lines.findIndex((l) => from.test(l.text)));
    const z = lines.findIndex((l, i) => i > a && to.test(l.text));
    return lines.slice(a, z < 0 ? undefined : z + 1);
  };
  const statement = cut(statementAll, /52 Weeks Ended/, /^\| Operating income/);
  const segment = cut(segmentAll, /^\[TABLE\]/, /^\| Operating income/);
  const valueAt = (key: string) => {
    const row = explorer.find.rows.find((x) => x.key === key);
    const l = row ? lineOf('C01', row.source, row.n) : undefined;
    return { n: row?.n ?? 0, cells: cellsOf(l?.text ?? '') };
  };
  const ns = valueAt('net_sales');
  const tr = valueAt('total_revenue');
  const us = valueAt('us_segment');
  const feeLine = statement.find((l) => /^\| Membership fees/.test(l.text));
  const fees = cellsOf(feeLine?.text ?? '');
  const candidates: Candidate[] = [
    { key: 'net_sales', label: ns.cells[0] ?? '', where: 'income statement', value: ns.cells[1] ?? '', line: ns.n, right: false, note: `Sales of merchandise only. It leaves out the ${fees[1] ?? ''} of membership fees, which are revenue too.` },
    ...(feeLine ? [{ key: 'membership_fees', label: fees[0] ?? '', where: 'income statement', value: fees[1] ?? '', line: feeLine.n, right: false, note: 'The annual fees members pay to shop at Costco. Part of revenue, but only a small part of it.' }] : []),
    { key: 'total_revenue', label: tr.cells[0] ?? '', where: 'income statement', value: tr.cells[1] ?? '', line: tr.n, right: true, note: 'Net sales plus membership fees, for the whole company. This is the row our answer key cites.' },
    { key: 'us_segment', label: us.cells[0] ?? '', where: 'segment note, United States', value: us.cells[1] ?? '', line: us.n, right: false, note: 'The same label, “Total revenue”, but in the segment note further back: the United States alone.' },
  ];
  const e0Run = findRun('E0', 'C01', 1);
  const e0 = e0Run ? parseAnswer(e0Run) : null;
  const e1Run = findRun('E1', 'C01', 1);
  const e1 = e1Run ? parseAnswer(e1Run) : null;

  /* ---------------------------------------------------------------- 03: the questions */
  const groupOf = (s: string, title: string): QuestionGroup => ({
    title,
    questions: qs.filter(([, q]) => q.company_scope === s).map(([qid, q]) => ({ qid, label: QUESTION_SHORT[qid] ?? qid, category: CATEGORY_LABEL[q.category] ?? q.category, answerable: q.answerable })),
  });
  const groups = [groupOf('costco', 'Costco'), groupOf('nike', 'Nike'), groupOf('both', 'Both companies')];

  /* ---------------------------------------------------------------- 04: the experiments and the test grid */
  const maxTokens = b.E1.mean_input_tokens ?? 1;
  const gets: Record<ExpId, React.ReactNode> = {
    E0: <>Only the question. Can it answer from what it learned in training?</>,
    E1: <>The whole report (both reports for the question about both companies) with every question.</>,
    E2: <>The same request as E1, sent to a larger model, {argon}.</>,
    E3: <>Only the {r?.top_k} passages that a search ranks closest to the question. This is called <Term k="rag">RAG</Term>.</>,
    E4: <>A short section that we picked by hand, knowing where the answer was. An <Term k="ideal-case">ideal case</Term>, not something you could automate.</>,
  };
  const columns: GridColumn[] = EXP_IDS.map((e) => ({ id: e, name: SHORT[e], repeats: metrics.experiments[e].repeats }));
  const cells: Record<string, GridCell> = {};
  for (const run of runs) cells[`${run.experiment_id}|${run.qid}|${run.run_number}`] = run.final_outcome === 'EXEC_FAIL' ? 'failed' : 'done';
  const once = EXP_IDS.filter((e) => metrics.experiments[e].repeats === 1);
  const thrice = EXP_IDS.filter((e) => metrics.experiments[e].repeats > 1);
  const repeats = metrics.experiments.E1.repeats;
  const plannedOnce = once.reduce((n, e) => n + counts.planned_by_experiment[e], 0);
  const plannedThrice = thrice.reduce((n, e) => n + counts.planned_by_experiment[e], 0);

  /* ---------------------------------------------------------------- 05: pipeline */
  const steps: StoryStep[] = [
    { title: 'Start with the annual report', body: 'A saved plain-text copy of the 10-K, so the text never changes between tests.', fact: `Costco: ${int(costco?.text_chars)} characters, ${costco?.text_tables} tables` },
    { title: 'Cut it into chunks', body: `Pieces of ${int(r?.chunk_size)} characters that overlap by ${r?.chunk_overlap}. Each piece gets an embedding: a list of numbers that stands for its meaning.`, fact: `${indexed.costco} chunks for Costco, ${indexed.nike} for Nike` },
    { title: 'Keep the closest few', body: `A search compares every chunk with the question and keeps the ${r?.top_k} closest. Click one to read it.`, fact: `${r?.top_k} of ${indexed.costco} chunks, about ${int(r?.context_chars)} characters` },
    { title: 'Ask Gemini', body: `Those chunks, the question and the same instructions every time go to ${flash}.`, fact: `${int(b.E3.mean_input_tokens)} tokens read per question on average, against ${int(b.E1.mean_input_tokens)} for the entire report` },
    { title: 'Get a structured answer', body: 'A fixed JSON layout: can the question be answered, each value with its unit and accounting basis, and exact quotes from the report.', fact: `Correct response format in ${pct0(b.E3.schema_compliance)} of completed tests` },
    { title: 'Score it', body: 'Our automated scoring system checks the value, unit, accounting basis, company and year, and that each quote appears word for word in the report.', fact: `${frac(b.E3.n_correct, b.E3.n_completed)} correct; ${b.E3.evidence_quotes_verbatim} of ${b.E3.evidence_quotes_total} quotes found word for word` },
  ];
  const missed = retrievalChunks.missed;

  /* ---------------------------------------------------------------- 06: findings */
  const meaning: Record<string, React.ReactNode> = {
    E0: <>Declined all {b.E0.n_completed}. The one it got right is the question with no answer in the report. It made up no figures.</>,
    E1: <>Every test right, but it read {int(b.E1.mean_input_tokens)} tokens each time.</>,
    E3: <>{b.E3.n_completed - b.E3.n_correct} misses on two questions, reading about a twentieth as much text.</>,
    E4: <>Every test right from a hand-picked section. The ideal case, not an automatic method.</>,
  };
  const tradeoff: [string, string, string][] = [
    [pct0(cmp.e3_vs_e1_input_token_reduction), 'less text read', `${int(b.E3.mean_input_tokens)} tokens against ${int(b.E1.mean_input_tokens)}, on average`],
    [pct0(cmp.e3_vs_e1_cost_per_call_reduction), 'lower estimated cost per response', `${usd(b.E3.est_cost_per_call_usd)} against ${usd(b.E1.est_cost_per_call_usd)}`],
    [pct0(cmp.e3_vs_e1_median_latency_reduction), 'faster typical response', `median ${secs(b.E3.latency_median_ms)} against ${secs(b.E1.latency_median_ms)}`],
  ];

  /* ---------------------------------------------------------------- 07: what went wrong */
  const bq = metrics.by_experiment_question.E3;
  const n02r2 = findRun('E3', 'N02', 2);
  const n02Components = n02r2 ? (JSON.parse(n02r2.components_json) as Record<string, string>) : {};
  const n02Answer = n02r2 ? parseAnswer(n02r2) : null;
  const wrongBasis = Object.values(n02Components).filter((v) => v === 'wrong_basis').length;
  const limits: [string, React.ReactNode][] = [
    [`A small dataset`, <>{counts.questions} questions on {counts.companies} companies. One question moves an accuracy figure by {points(1 / counts.questions).replace(' pts', ' points')}, so treat the percentages as rough. The assignment asked for 20 to 30 questions.</>],
    ['Costs are estimates', <>Recorded token counts times Google&rsquo;s list prices, not invoices. The whole study came to about {usd(metrics.pricing.benchmark_est_cost_total_usd, 2)}.</>],
    ['The answer key is provisional', <>It hasn&rsquo;t had <Term k="provisional">manual verification</Term> by a second person yet, and the <Term k="ai-judge">AI judge</Term> we used for {metrics.pricing.judge_calls} written-explanation checks hasn&rsquo;t been compared with human labels.</>],
    ['One model, one day, one search setting', <>All tests ran on one day with {flash}, {r?.top_k} chunks of {int(r?.chunk_size)} characters. Another setting could change the C03 result.</>],
  ];

  return (
    <>
      {/* ================================================================ hero (night) */}
      <section aria-labelledby="hero-h" className="night relative isolate overflow-hidden" id="top">
        <div className="relative flex flex-col lg:block lg:h-[calc(100svh-3.5rem)] lg:min-h-[44rem]">
          <div className="wrap pointer-events-none relative z-10 pb-2 pt-10 sm:pt-14 lg:flex lg:h-full lg:flex-col lg:justify-center lg:py-14">
            <div className="max-w-[40rem] lg:max-w-[min(48%,42rem)]">
              <p className="label text-soft">Graduate student research project · Boston University</p>
              <h1 id="hero-h" className="display-xl mt-5 [text-wrap:balance] lg:text-[clamp(3rem,4.9vw,5rem)]">Can AI reliably answer financial questions?</h1>
              <p className="lede mt-7 max-w-[33rem]">
                We wanted to find out how accurately AI can answer questions using real company annual reports, and whether giving AI less information could make it
                faster and cheaper without sacrificing too much accuracy.
              </p>
              <p className="mt-6 max-w-[33rem] text-[0.95rem] text-soft">
                <b className="font-medium text-fg">BA808 Generative AI for Business Analytics</b>, Fall 2026. Adham Elkhouly, Ashwin Pillanda Ravindra, Sanjay Kumar and
                Xiaoquan Dai.
              </p>
              <p className="pointer-events-auto mt-7 flex flex-wrap gap-x-7 gap-y-2 sm:mt-9">
                <a href="#project" className="go">Read the overview</a>
                <a href="#findings" className="go text-soft">Jump to what we found</a>
              </p>
              <p className="small mt-8 max-w-[30rem] border-l border-[var(--line-strong)] pl-3 lg:mt-10" data-testid="hero-question">
                In the picture: one of our {counts.questions} questions, &ldquo;{QUESTION}&rdquo; The answer is a single highlighted row of the report,{' '}
                <span className="fig text-fg">${int(c01?.value)} million</span>.
              </p>
            </div>
          </div>
          <HeroStage
            facts={facts}
            className="mt-4 h-[max(52svh,34rem)] lg:absolute lg:inset-0 lg:mt-0 lg:h-auto"
            fallback={
              <div className="relative h-full w-full" data-testid="hero-fallback">
                <div className="wrap relative flex h-full items-start justify-center pt-4 lg:items-center lg:justify-end lg:pt-0">
                  <FilingSheet animate className="w-full max-w-[30rem] rotate-[-1.2deg] lg:mr-[4%] lg:w-[38%]" />
                </div>
              </div>
            }
          />
        </div>
      </section>

      {/* ================================================================ 01 what the project is (paper) */}
      <section aria-labelledby="project-h" id="project" className="paper section-pad overflow-x-clip">
        <div className="wrap">
          <div className="grid-12 gap-y-8">
            <div className="lg:col-span-7">
              <Label n="01">Our project</Label>
              <h2 id="project-h" className="display-l mt-5">We tested how well Gemini answers questions from company annual reports</h2>
            </div>
            <div className="space-y-4 text-[1.05rem] text-soft lg:col-span-4 lg:col-start-9 lg:self-end">
              <p>
                Every year, each US public company files a <Term k="10-K">Form 10-K</Term> annual report with the <Term k="sec">SEC</Term>. It holds the audited
                financial statements plus long sections on the business, its risks and its accounting.
              </p>
              <p>
                We took Costco&rsquo;s and Nike&rsquo;s reports for fiscal 2026, wrote questions whose answers are in them, and asked Google&rsquo;s Gemini to answer
                each one in several set-ups. An automated scoring system checked every answer against our answer key.
              </p>
            </div>
          </div>

          <Reveal className="mt-16">
            <dl className="grid grid-cols-2 border-t border-[var(--line-strong)] sm:grid-cols-3 lg:grid-cols-5" data-testid="counts">
              {[
                [counts.companies, 'companies', 'Costco and Nike, one annual report each'],
                [counts.questions, 'unique questions', `${scope('costco')} on Costco, ${scope('nike')} on Nike, ${scope('both')} needing both`],
                [EXP_IDS.length, 'experiments', 'Different amounts of the report given to the AI'],
                [counts.planned_runs, 'planned tests', `The ${counts.questions} questions asked again and again, not ${counts.planned_runs} different questions`],
                [counts.completed_runs, 'completed tests', `${counts.completed_flash_runs} used in the main comparison, plus ${counts.completed_argon_runs} from the larger model`],
              ].map(([n, label, note], i) => (
                <div key={String(label)} className={`pb-2 pr-4 pt-6 ${i ? 'lg:border-l lg:border-rule lg:pl-6' : ''} ${i === 4 ? 'col-span-2 sm:col-span-1' : ''}`}>
                  <dt className="sr-only">{label}</dt>
                  <dd className="numeral numeral-l">{n}</dd>
                  <dd className="mt-2 font-medium text-fg">{label}</dd>
                  <dd className="small mt-1 max-w-[15rem]">{note}</dd>
                </div>
              ))}
            </dl>
          </Reveal>

          <figure className="mt-10" aria-labelledby="run-bar-cap">
            <div className="flex h-7 gap-[2px]" role="img" aria-label={`${counts.planned_runs} planned tests: ${counts.completed_flash_runs} completed with ${flash}, ${counts.completed_argon_runs} completed with ${argon}, ${counts.unresolved_api_failures} without an answer because of an API capacity limit.`}>
              {Array.from({ length: counts.planned_runs }, (_, i) => {
                const kind = i < counts.completed_flash_runs ? 'flash' : i < counts.completed_runs ? 'argon' : 'failed';
                return <span key={i} className={`min-w-0 flex-1 rounded-[1px] ${kind === 'flash' ? 'bg-[var(--fg)]' : kind === 'argon' ? 'bg-accent-deep' : 'hatch border border-[var(--line-strong)]'}`} />;
              })}
            </div>
            <figcaption id="run-bar-cap" className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-[0.9rem] text-soft">
              <span className="inline-flex items-center gap-2"><span className="inline-block size-3 rounded-[1px] bg-[var(--fg)]" aria-hidden="true" />{counts.completed_flash_runs} completed, {flash} (the main comparison)</span>
              <span className="inline-flex items-center gap-2"><span className="inline-block size-3 rounded-[1px] bg-accent-deep" aria-hidden="true" />{counts.completed_argon_runs} completed, {argon}</span>
              <span className="inline-flex items-center gap-2"><span className="hatch inline-block size-3 rounded-[1px] border border-[var(--line-strong)]" aria-hidden="true" />{counts.unresolved_api_failures} no answer: <Term k="capacity-limit">API capacity limit</Term></span>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* ================================================================ 02 why this problem (night) */}
      <section aria-labelledby="why-h" id="why" className="night section-pad overflow-x-clip">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-7">
              <Label n="02">Why we chose this problem</Label>
              <h2 id="why-h" className="display-l mt-5">Annual reports are long, and many of their numbers look alike</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">
              Analysts, investors and students look up figures in these reports all the time. AI could do it in seconds, but only if it finds the right figure.
            </p>
          </div>

          <div className="mt-14 grid gap-x-12 gap-y-10 md:grid-cols-2">
            <div className="border-t border-[var(--line-strong)] pt-5">
              <h3 className="display-s">Sending the whole report is expensive</h3>
              <p className="mt-3 text-soft">
                Costco&rsquo;s report is {int(costco?.text_chars)} characters, roughly {int(costco?.approx_tokens)} <Term k="token">tokens</Term>; Nike&rsquo;s is about{' '}
                {int(nike?.approx_tokens)}. AI services charge per token, so sending the entire report with every question adds up. Could we send only the parts that
                matter?
              </p>
            </div>
            <div className="border-t border-[var(--line-strong)] pt-5">
              <h3 className="display-s">Several figures look like the answer</h3>
              <p className="mt-3 text-soft">
                Ask &ldquo;{QUESTION}&rdquo; and the report offers at least four figures that sound right: net sales, membership fees, total revenue, and a second
                &ldquo;Total revenue&rdquo; line in a <Term k="segment">segment</Term> note that covers only the United States. An AI that takes the first line with
                &ldquo;revenue&rdquo; in it, or the right label in the wrong table, gives a wrong answer that looks right.
              </p>
            </div>
          </div>

          <div className="mt-20">
            <h3 className="display-m">Try it: which figure answers the question?</h3>
            <p className="small mt-2">Pick one of the four. Its row lights up on the page of the report where it appears.</p>
            <div className="mt-8">
              <PlausibleNumbers question={QUESTION} title={`${costco?.company ?? 'Costco'}, Form 10-K, fiscal 2026`} totalLines={explorer.total_lines.costco} candidates={candidates} statement={statement} segment={segment} />
            </div>
          </div>

          <div className="mt-24 grid-12 gap-y-10" data-testid="answers">
            <div className="lg:col-span-3">
              <h3 className="display-s">What Gemini said, with and without the report</h3>
              <p className="small mt-3">{flash}, the same question, first attempt. Recorded answers from our test runs, not live requests.</p>
              <p className="mt-4"><Chip kind="measured" /></p>
            </div>
            <figure className="border-t border-[var(--line-strong)] pt-5 lg:col-span-4 lg:col-start-5">
              <figcaption className="label">E0 · Without the report</figcaption>
              <blockquote className="mt-4 text-[clamp(1.2rem,1.8vw,1.5rem)] leading-snug">&ldquo;{e0?.answer_text}&rdquo;</blockquote>
              <p className="mt-4 text-[0.92rem]"><OutcomeBadge outcome={e0Run?.final_outcome ?? ''} /></p>
              <p className="small mt-1">The figure is in the report; without it, the model had no way to know it, and it said so instead of guessing.</p>
            </figure>
            <figure className="border-t border-[var(--line-strong)] pt-5 lg:col-span-4 lg:col-start-9">
              <figcaption className="label">E1 · Entire report</figcaption>
              <blockquote className="mt-4 text-[clamp(1.2rem,1.8vw,1.5rem)] leading-snug">&ldquo;{e1?.answer_text}&rdquo;</blockquote>
              <p className="mt-4 text-[0.92rem]"><OutcomeBadge outcome={e1Run?.final_outcome ?? ''} /></p>
              <p className="small mt-1">It quoted the table row from the report as evidence.</p>
            </figure>
          </div>
        </div>
      </section>

      {/* ================================================================ 03 our data (paper) */}
      <OurData filings={filings} groups={groups} coverPhoto={PHOTO.covers} thumbs={{ COST: PHOTO.costco, NKE: PHOTO.nike }} />

      {/* ================================================================ 04 what we tested (paper, second tone) */}
      <section aria-labelledby="tested-h" id="tested" className="paper section-pad overflow-x-clip" style={{ background: 'var(--surface-2)' }}>
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-7">
              <Label n="04">What we tested</Label>
              <h2 id="tested-h" className="display-l mt-5">Five ways of giving Gemini the report</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">
              Same questions, same instructions, same model ({flash}). The only thing we changed was how much of the report the AI could read, plus one try with a
              larger model.
            </p>
          </div>

          <ol className="mt-14 border-t border-[var(--line-strong)]" data-testid="experiments">
            {EXP_IDS.map((e) => {
              const tokens = b[e].mean_input_tokens ?? 0;
              const e2 = e === 'E2';
              return (
                <li key={e} className="grid gap-x-8 gap-y-3 border-b border-rule py-6 md:grid-cols-[3rem_minmax(0,1.1fr)_minmax(0,1fr)]">
                  <span className="fig text-sm text-signal">{e}</span>
                  <div>
                    <h3 className="text-[1.15rem] font-medium leading-snug text-fg">{NAME[e]}</h3>
                    <p className="mt-1 text-[0.97rem] text-soft">{gets[e]}</p>
                    {e2 ? <p className="mt-2 inline-flex items-center gap-1.5 text-[0.9rem] text-fg"><Icon name="triangle-alert" size={15} aria-hidden="true" />Not completed: {b.E2.n_completed} of {b.E2.n_planned} tests returned an answer</p> : null}
                  </div>
                  <div className="self-center">
                    {e2 ? (
                      <p className="small">Would have read the same text as E1</p>
                    ) : (
                      <>
                        <div className="h-2 rounded-full bg-surface-3" aria-hidden="true">
                          <div className="bar-grow h-full rounded-full bg-accent-deep" style={{ width: `${Math.max(0.8, (tokens / maxTokens) * 100)}%` }} />
                        </div>
                        <p className="mt-2 text-[0.9rem] text-soft"><span className="fig text-fg">{int(tokens)}</span> tokens read per question, on average</p>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1"><Chip kind="measured" /><span className="small">Bars drawn to scale: the entire report is about {Math.round(maxTokens / (b.E3.mean_input_tokens ?? 1))} times the text of the selected sections.</span></p>

          <div className="mt-24 grid-12 gap-y-10">
            <div className="lg:col-span-4">
              <h3 className="display-m">Each test is one of the {counts.questions} questions, asked again</h3>
              <p className="mt-5 text-soft">
                AI answers can change from one attempt to the next (we left the <Term k="temperature">temperature</Term> setting at its default on purpose), so we
                asked each question {repeats} times in E1 to E4 and once in E0.
              </p>
              <p className="fig mt-6 border-t border-rule pt-4 text-[0.9rem] leading-relaxed text-fg">
                {counts.questions} questions × 1 attempt ({once.join(', ')}) = {plannedOnce}<br />
                {counts.questions} questions × {repeats} attempts × {thrice.length} experiments = {plannedThrice}<br />
                <b className="font-medium">Total = {counts.planned_runs} planned tests</b>
              </p>
              <p className="mt-8"><a href="/experiments/" className="go">Compare the recorded answers in each experiment</a></p>
            </div>
            <div className="min-w-0 lg:col-span-7 lg:col-start-6">
              <TestGrid columns={columns} rows={qs.map(([qid]) => ({ qid, label: QUESTION_SHORT[qid] ?? qid }))} cells={cells} failedLabel="no answer (API capacity limit)" />
              <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[0.9rem] text-soft">
                <span className="inline-flex items-center gap-2"><span className="inline-block size-3.5 rounded-[2px] bg-[var(--fg)]" aria-hidden="true" />Completed ({counts.completed_runs})</span>
                <span className="inline-flex items-center gap-2"><span className="hatch inline-block size-3.5 rounded-[2px] border border-[var(--line-strong)]" aria-hidden="true" />No answer: API capacity limit ({counts.unresolved_api_failures})</span>
              </p>
              <p className="small mt-2">One row per question (IDs as in the list above), one square per attempt.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ 05 how we built it (night) */}
      <section aria-labelledby="pipeline-h" id="pipeline" className="night section-pad overflow-x-clip">
        <div className="wrap">
          <div className="grid-12 gap-y-10">
            <div className="lg:col-span-6">
              <Label n="05">How we built it</Label>
              <h2 id="pipeline-h" className="display-l mt-5">An automated pipeline, from report to scored answer</h2>
              <p className="lede mt-6">
                We built the benchmark as {workflows.length} <Term k="n8n">n8n</Term> workflows. They send every question to Gemini through Google&rsquo;s{' '}
                <Term k="vertex-ai">Vertex AI</Term>, save each answer to a Google Sheet, and score it automatically.
              </p>
              <ol className="mt-8 border-t border-rule">
                {workflows.map((w) => (
                  <li key={w.id} className="flex items-baseline justify-between gap-4 border-b border-rule py-3">
                    <span><span className="fig mr-3 text-xs text-signal">{w.id}</span>{w.name.replace(`${w.id} `, '')}</span>
                    <span className="fig text-xs text-muted">{w.node_count} nodes</span>
                  </li>
                ))}
              </ol>
            </div>
            <figure className="lg:col-span-5 lg:col-start-8 lg:self-end">
              <Photo name={PHOTO.n8n} alt="Screenshot of our benchmark runner workflow in n8n: a row of connected boxes that read each planned test, call Gemini on Vertex AI, check the response and write the result to Google Sheets." className="photo-contain overflow-hidden rounded-[6px] bg-white" sizes="(min-width: 1024px) 40vw, 100vw" />
              <figcaption className="caption">Our benchmark runner workflow (WF-B) in n8n. Screenshot from our project.</figcaption>
            </figure>
          </div>

          <div className="mt-20 max-w-2xl">
            <h3 className="display-m">The RAG experiment, step by step</h3>
            <p className="mt-4 text-soft">
              Follow our revenue question through E3. The drawing is an illustration; the chunk text and figures come from our recorded runs. An{' '}
              <Term k="embedding">embedding</Term> is what lets the search measure which chunks are &ldquo;close&rdquo; to the question.
            </p>
          </div>
          <div className="mt-10">
            <PipelineStory
              steps={steps}
              topK={r?.top_k ?? 8}
              facts={facts}
              chunks={retrievalChunks.chunks.C01 ?? []}
              missed={{ qid: 'C03', lines: `${missed.start}-${missed.end}`, text: missed.text, note: `The segment rows question C03 needed. None of the ${c03?.top_k} chunks the search returned for C03 contained them.` }}
              quote={quote}
            />
          </div>
          <p className="mt-10"><a href="/methodology/" className="go">See how the whole system works</a></p>
        </div>
      </section>

      {/* ================================================================ 06 what we found (paper) */}
      <section aria-labelledby="findings-h" id="findings" className="paper section-pad overflow-x-clip">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-8">
              <Label n="06">What we discovered</Label>
              <h2 id="findings-h" className="display-l mt-5">A trade-off between accuracy and cost, not a clear winner</h2>
            </div>
          </div>
          <div className="mt-8 max-w-3xl space-y-4 text-[1.1rem] leading-relaxed text-soft">
            <p>
              With the <b className="font-medium text-fg">entire annual report</b>, Gemini got <b className="font-medium text-fg">{frac(b.E1.n_correct, b.E1.n_completed)}</b> tests
              right. With only <b className="font-medium text-fg">automatically selected sections (RAG)</b> it got <b className="font-medium text-fg">{frac(b.E3.n_correct, b.E3.n_completed)}</b>,
              at about {pct0(cmp.e3_vs_e1_cost_per_call_reduction)} lower <Term k="estimated-cost">estimated cost</Term> per response. <b className="font-medium text-fg">Without the report</b> it got{' '}
              <b className="font-medium text-fg">{frac(b.E0.n_correct, b.E0.n_completed)}</b>. With a <b className="font-medium text-fg">manually selected section</b> it got{' '}
              <b className="font-medium text-fg">{frac(b.E4.n_correct, b.E4.n_completed)}</b>, but that is the ideal case: we already knew where the answer was.
            </p>
            <p>So RAG isn&rsquo;t &ldquo;better&rdquo;. It was much cheaper and faster for a small loss of accuracy, in a small test of {counts.questions} questions.</p>
          </div>

          <dl className="mt-14 grid grid-cols-1 gap-y-10 border-t border-[var(--line-strong)] sm:grid-cols-2 lg:grid-cols-4">
            {COMPARABLE.map((e, i) => (
              <Reveal key={e} delay={i * 90} className={`pt-6 sm:pr-8 ${i ? 'lg:border-l lg:border-rule lg:pl-8' : ''}`}>
                <dt className="flex items-baseline gap-2 text-[0.95rem] font-medium"><span className="fig text-xs text-signal">{e}</span>{NAME[e]}</dt>
                <dd className="numeral numeral-l mt-4" data-testid={`headline-${e}`}><Ticker text={pct(b[e].accuracy)} /></dd>
                <dd className="fig mt-2 text-sm text-fg">{frac(b[e].n_correct, b[e].n_completed)} correct</dd>
                <dd className="mt-3 max-w-[16rem] text-[0.92rem] text-soft">{meaning[e]}</dd>
              </Reveal>
            ))}
          </dl>

          <div className="mt-20 grid-12 gap-y-12">
            <div className="lg:col-span-5">
              <h3 className="display-m">RAG against the entire report</h3>
              <p className="mt-3 text-soft">What sending only the selected sections saved, and what it cost in accuracy.</p>
            </div>
            <dl className="lg:col-span-7 lg:col-start-6">
              {tradeoff.map(([v, l, d]) => (
                <div key={l} className="grid grid-cols-[minmax(6rem,auto)_1fr] items-baseline gap-x-6 border-b border-rule py-5 first:border-t first:border-t-[var(--line-strong)]">
                  <dt className="numeral text-[clamp(2.4rem,4.2vw,3.6rem)]"><Ticker text={v ?? ''} /></dt>
                  <dd><span className="block font-medium text-fg">{l}</span><span className="fig text-sm text-muted">{d}</span></dd>
                </div>
              ))}
              <div className="grid grid-cols-[minmax(6rem,auto)_1fr] items-baseline gap-x-6 py-5">
                <dt className="numeral text-[clamp(2.4rem,4.2vw,3.6rem)] text-bad">−{b.E1.n_correct - b.E3.n_correct}</dt>
                <dd><span className="block font-medium text-fg">fewer correct answers</span><span className="fig text-sm text-muted">{frac(b.E3.n_correct, b.E3.n_completed)} instead of {frac(b.E1.n_correct, b.E1.n_completed)} ({points((b.E1.accuracy ?? 0) - (b.E3.accuracy ?? 0)).replace(' pts', ' points')})</span></dd>
              </div>
            </dl>
          </div>

          <div className="mt-12 max-w-3xl space-y-3 border-l-2 border-[var(--line-strong)] pl-5 text-[0.98rem] text-soft">
            <p>
              <b className="font-medium text-fg">No answer stated a wrong figure.</b> The misses were three refusals (C03) and one answer with the right numbers but the
              wrong accounting label (N02), which we scored as partially correct. Our <Term k="confident-error">confident error</Term> count was 0 in every experiment;
              partially correct answers are counted separately.
            </p>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Chip kind="measured" />
              <span className="small">Costs are estimates (tokens × list price). All results are <Term k="provisional">provisional</Term>.</span>
            </p>
          </div>
          <p className="mt-10"><a href="/results/" className="go">See all the results, by question and company</a></p>
        </div>
      </section>

      {/* ================================================================ 07 what went wrong (night) */}
      <section aria-labelledby="misses-h" id="misses" className="night section-pad overflow-x-clip">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-8">
              <Label n="07">What went wrong</Label>
              <h2 id="misses-h" className="display-l mt-5">A capacity limit, a search miss and a labelling slip</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">Three things didn&rsquo;t work as planned, and the study itself has limits.</p>
          </div>

          <div className="mt-14 grid gap-x-12 gap-y-16 lg:grid-cols-2">
            <article className="border-t border-[var(--line-strong)] pt-6" aria-labelledby="c03-h" data-case="C03">
              <p className="fig text-xs text-signal">C03 · E3</p>
              <h3 id="c03-h" className="display-s mt-2">The search missed Costco&rsquo;s segment table</h3>
              <p className="mt-2 text-[0.92rem] text-muted">{metrics.questions.C03?.question}</p>
              <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="fig text-lg text-fg">{frac(bq.C03?.n_correct ?? 0, bq.C03?.n_completed ?? 0)}</span>
                <span className="text-[0.92rem] text-soft">correct with RAG</span>
              </p>
              <p className="mt-1 text-[0.92rem]"><OutcomeBadge outcome="FALSE_ABSTAIN" /> <span className="text-soft">(all three attempts)</span></p>
              <p className="mt-4 text-soft">
                None of the {c03?.top_k} chunks the search returned contained the table below. Gemini said it couldn&rsquo;t find the figure and declined. That&rsquo;s a sensible
                reaction to missing information, but the question was answerable. With the entire report it got all three right.
              </p>
              <figure className="mt-6">
                <Photo name={PHOTO.segment} alt="Page 63 of Costco's annual report: Note 11, Segment Reporting, a table of revenue, costs and operating income for the United States, Canada and Other International segments. The United States total revenue row, 219,823, is highlighted." className="photo-doc overflow-hidden rounded-[6px]" ratio={16 / 10} sizes="(min-width: 1024px) 40vw, 100vw" position="50% 80%" />
                <figcaption className="caption">The table the search never returned: Costco&rsquo;s segment note, page 63 of our saved copy. Highlight added by us.</figcaption>
              </figure>
            </article>

            <article className="border-t border-[var(--line-strong)] pt-6" aria-labelledby="n02-h" data-case="N02">
              <p className="fig text-xs text-signal">N02 · E3</p>
              <h3 id="n02-h" className="display-s mt-2">Right numbers, wrong label, once</h3>
              <p className="mt-2 text-[0.92rem] text-muted">{metrics.questions.N02?.question}</p>
              <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="fig text-lg text-fg">{frac(bq.N02?.n_correct ?? 0, bq.N02?.n_completed ?? 0)}</span>
                <span className="text-[0.92rem] text-soft">correct with RAG</span>
              </p>
              <p className="mt-1 text-[0.92rem]"><span className="text-soft">Attempt 2:</span> <OutcomeBadge outcome="PARTIAL" /> <span className="fig text-[0.85rem] text-muted">(score {n02r2?.numeric_case_score})</span></p>
              <p className="mt-4 text-soft">
                Every number was right in every attempt. In attempt 2, {['no', 'one', 'two', 'three', 'four'][wrongBasis] ?? wrongBasis} lines were labelled <Term k="non-gaap">non-GAAP</Term> instead of{' '}
                <Term k="gaap">GAAP</Term>. Same text, other attempts: labelled correctly.
              </p>
              <div className="mt-6 overflow-x-auto">
                <table className="table-set min-w-[20rem]">
                  <caption className="small">E3, question N02, attempt 2: each value and how it was scored</caption>
                  <thead><tr><th scope="col">Line</th><th scope="col">Value</th><th scope="col">Label given</th><th scope="col">Scored</th></tr></thead>
                  <tbody>
                    {(n02Answer?.values ?? []).map((v, i) => {
                      const verdict = Object.values(n02Components)[i] ?? '';
                      const ok = verdict === 'correct';
                      return (
                        <tr key={v.label}>
                          <th scope="row" className="text-[0.85rem] font-normal">{v.label}</th>
                          <td>{int(v.value)}</td>
                          <td className="!font-sans text-[0.8rem]">{(v.basis ?? '').replace('_', ' ')}</td>
                          <td className={`!font-sans text-[0.8rem] ${ok ? 'text-good' : 'font-medium text-bad'}`}>
                            <span className="inline-flex items-center gap-1"><Icon name={ok ? 'check' : 'x'} size={13} aria-hidden="true" />{ok ? 'correct' : 'wrong label'}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </article>
          </div>

          <div className="mt-20 grid-12 gap-y-6 border-t border-[var(--line-strong)] pt-8" data-testid="e2-note">
            <div className="lg:col-span-4">
              <p className="fig text-xs text-signal">E2</p>
              <h3 className="display-s mt-2">The larger model (E2) was not completed</h3>
              <p className="small mt-2">{argon}, same request as E1.</p>
            </div>
            <div className="lg:col-span-8">
              <div className="flex gap-[3px]" role="img" aria-label={`${b.E2.n_completed} of ${b.E2.n_planned} planned tests returned an answer`}>
                {Array.from({ length: b.E2.n_planned }, (_, i) => (
                  <span key={i} className={`h-8 flex-1 rounded-[2px] ${i < b.E2.n_completed ? 'bg-[var(--fg)]' : 'hatch border border-rule'}`} />
                ))}
              </div>
              <p className="mt-4 max-w-[40rem] text-soft">
                <strong className="fig font-medium text-fg">{frac(b.E2.n_completed, b.E2.n_planned)}</strong> planned tests returned an answer. The other {b.E2.n_api_failed} hit
                Google&rsquo;s <Term k="capacity-limit">API capacity limit</Term> (error 429). One answer isn&rsquo;t a sample, so E2 is left out of every comparison. It
                tells us nothing about whether a larger model is better.
              </p>
            </div>
          </div>

          <div className="mt-20">
            <h3 className="display-s">Limits of the study</h3>
            <ul className="mt-6 grid gap-x-10 md:grid-cols-2">
              {limits.map(([t, d]) => (
                <li key={t} className="border-t border-rule py-5">
                  <h4 className="font-medium text-fg">{t}</h4>
                  <p className="mt-1 text-[0.97rem] text-soft">{d}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ================================================================ 08 next steps (paper) */}
      <section aria-labelledby="next-h" id="next" className="paper section-pad overflow-x-clip">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-7">
              <Label n="08">Next steps</Label>
              <h2 id="next-h" className="display-l mt-5">What we would improve next</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">These are proposals. We haven&rsquo;t done them yet.</p>
          </div>
          <ol className="mt-14 grid gap-x-10 gap-y-2 md:grid-cols-2">
            {[
              ['A bigger dataset', `More questions (at least the 20 to 30 the assignment asked for), more companies and more years, so a single question no longer moves accuracy by ${points(1 / counts.questions).replace(' pts', ' points')}.`],
              ['Better search for tables', 'C03 showed the search can miss a table. We would try keeping each table whole as one chunk, mixing keyword search with embeddings, or returning more chunks, and measure the cost of each.'],
              ['More models', 'Run the larger model again when capacity allows, and compare models from other providers on the same questions.'],
              ['Manual answer-key verification', 'Have a second person check every answer in the key, and compare the AI judge with human labels before calling any result final.'],
            ].map(([t, d], i) => (
              <li key={t} className="grid grid-cols-[2.5rem_1fr] gap-x-3 border-t border-[var(--line-strong)] py-6">
                <span className="fig pt-1 text-sm text-signal">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <h3 className="display-s">{t}</h3>
                  <p className="mt-2 text-soft">{d}</p>
                </div>
              </li>
            ))}
          </ol>

          <nav aria-label="Explore the rest of the project" className="mt-24">
            <h2 className="display-m">Explore the rest of the project</h2>
            <ul className="mt-8 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ['/filings/', 'Our Data', 'The two reports, the 8 questions, and where each answer is'],
                ['/experiments/', 'Experiments', 'The five set-ups and the recorded answers side by side'],
                ['/results/', 'Results', 'Accuracy, cost and speed, by question and company'],
                ['/methodology/', 'How It Works', 'The n8n workflows, RAG and the scoring system'],
                ['/presentation/', 'Presentation', 'Our narrated slides, with captions'],
                ['/resources/', 'Project Files', 'Report, slides, workflow exports and data'],
              ].map(([href, t, d]) => (
                <li key={href} className="border-t border-[var(--line-strong)]">
                  <a href={href} className="group flex h-full items-start justify-between gap-4 py-5">
                    <span>
                      <span className="display-s block">{t}</span>
                      <span className="mt-1 block text-[0.95rem] text-soft">{d}</span>
                    </span>
                    <Icon name="arrow-right" size={20} className="mt-1 shrink-0 text-signal transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>
    </>
  );
}

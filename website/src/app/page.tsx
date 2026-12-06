import { Chip, Label } from '@/components/ds';
import { FilingSheet } from '@/components/FilingSheet';
import { CaseFiles, MissedRows, type CaseFile } from '@/components/home/CaseFiles';
import { Frontier, type FrontierPoint } from '@/components/home/Frontier';
import { Handover, type HandoverStep } from '@/components/home/Handover';
import { HeroStage } from '@/components/home/HeroStage';
import { PlausibleNumbers, type Candidate } from '@/components/home/PlausibleNumbers';
import { TenK } from '@/components/home/TenK';
import { Photo } from '@/components/Photo';
import { Reveal } from '@/components/Reveal';
import { PipelineStory, type StoryStep } from '@/components/story/PipelineStory';
import type { SceneFacts } from '@/components/story/sceneTextures';
import { Ticker } from '@/components/Ticker';
import { COMPARABLE, MODEL_LABEL, OUTCOME_LABEL, QUESTION_SHORT, SHORT_LABEL, filingExcerpt, filings, metrics, parseAnswer } from '@/lib/data';
import { cellsOf, explorer, lineOf, retrievalChunks } from '@/lib/explorer';
import { frac, int, pct, pct0, points, secs, usd } from '@/lib/format';
import { PHOTOS } from '@/lib/photos';
import { findRun } from '@/lib/runs';

const b = metrics.by_experiment;
const cmp = metrics.comparisons;
const counts = metrics.counts;
const QUESTION = 'What was Costco’s total revenue in fiscal 2026?';

/** Photographs by role. The first name the registry holds is used; with none, the frame stays an empty grade. */
const pick = (...names: string[]) => names.find((n) => PHOTOS[n]) ?? names[0] ?? '';
const PHOTO = {
  hero: pick('desk-lamp-night'),
  tenk: pick('printed-accounts-1895', 'archive-aisle'),
  costco: pick('warehouse-racking'),
  nike: pick('running-track'),
  chunks: pick('card-catalogue'),
  limits: pick('hand-turning-page', 'glasses-on-page'),
};

export default function HomePage() {
  const flash = MODEL_LABEL[metrics.experiments.E3.model] ?? metrics.experiments.E3.model;
  const [costco] = filings;
  const r = metrics.retrieval.C01;
  const indexed = Object.fromEntries((r?.chunks_indexed ?? '').split(';').map((s) => s.trim().split(':'))) as Record<string, string>;
  const c01 = metrics.questions.C01?.expected[0];
  const quote = r?.key_quotes[0]?.quote ?? '';
  const quoteCells = cellsOf(quote);

  /* ---------------------------------------------------------------- (a) hero facts, shared with the pipeline */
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

  /* ---------------------------------------------------------------- (b) the plausible numbers */
  const c01w = explorer.questions.C01?.windows ?? [];
  // Trimmed to the rows that matter: the statement from its column heads to operating income, the segment
  // note from its table to the United States operating income.
  const statementAll = c01w.find((w) => w.lines.some((l) => l.evidence))?.lines ?? [];
  const segmentAll = c01w.find((w) => !w.lines.some((l) => l.evidence))?.lines ?? [];
  const cut = (lines: typeof statementAll, from: RegExp, to: RegExp) => {
    const a = Math.max(0, lines.findIndex((l) => from.test(l.text)));
    const z = lines.findIndex((l, i) => i > a && to.test(l.text));
    return lines.slice(a, z < 0 ? undefined : z + 1);
  };
  const statement = cut(statementAll, /52 Weeks Ended/, /^\| Operating income/);
  const segment = cut(segmentAll, /^\[TABLE\]/, /^\| Operating income/);
  const rowOf = (key: string) => explorer.find.rows.find((x) => x.key === key);
  const valueAt = (key: string) => {
    const row = rowOf(key);
    const l = row ? lineOf('C01', row.source, row.n) : undefined;
    return { n: row?.n ?? 0, cells: cellsOf(l?.text ?? '') };
  };
  const ns = valueAt('net_sales');
  const tr = valueAt('total_revenue');
  const us = valueAt('us_segment');
  const fees = cellsOf(statement.find((l) => /^\| Membership fees/.test(l.text))?.text ?? '')[1] ?? '';
  const candidates: Candidate[] = [
    { key: 'net_sales', label: ns.cells[0] ?? '', where: 'income statement', value: ns.cells[1] ?? '', line: ns.n, right: false, note: `Merchandise sales only. It leaves out ${fees} of membership fees, which are revenue too.` },
    { key: 'total_revenue', label: tr.cells[0] ?? '', where: 'income statement', value: tr.cells[1] ?? '', line: tr.n, right: true, note: 'Net sales plus membership fees, for the whole company. This is the row the answer key cites.' },
    { key: 'us_segment', label: us.cells[0] ?? '', where: 'segment note, United States', value: us.cells[1] ?? '', line: us.n, right: false, note: 'The same label, but in the segment note: the United States alone.' },
  ];
  const e0 = parseAnswer(findRun('E0', 'C01', 1) ?? { model_answer: '' });
  const e1Run = findRun('E1', 'C01', 1);
  const e1 = e1Run ? parseAnswer(e1Run) : null;
  const e0Run = findRun('E0', 'C01', 1);

  /* ---------------------------------------------------------------- (d) four ways to hand over the filing */
  const maxTokens = Math.max(...COMPARABLE.map((e) => b[e].mean_input_tokens ?? 0));
  const handBody: Record<string, string> = {
    E0: 'Only the question. No filing at all.',
    E1: 'The whole filing, every page, with every question.',
    E3: `The ${r?.top_k} passages an embedding search ranks closest to the question.`,
    E4: 'A short excerpt a person picked, knowing where the answer is.',
  };
  const steps4: HandoverStep[] = COMPARABLE.map((e) => ({
    id: e,
    name: metrics.experiments[e].label,
    body: handBody[e] ?? metrics.experiments[e].context,
    tokens: int(b[e].mean_input_tokens),
    share: (b[e].mean_input_tokens ?? 0) / maxTokens,
  }));

  /* ---------------------------------------------------------------- (e) pipeline */
  const steps: StoryStep[] = [
    { title: 'Start with the filing', body: 'A frozen plain-text copy of the 10-K, so the text never changes between runs.', fact: `Costco: ${int(costco?.text_chars)} characters, ${costco?.text_tables} tables` },
    { title: 'Cut it into chunks', body: `Pieces of ${int(r?.chunk_size)} characters that overlap by ${r?.chunk_overlap}. Each gets an embedding.`, fact: `${indexed.costco} chunks for Costco, ${indexed.nike} for Nike` },
    { title: 'Keep the closest few', body: `A search scores every chunk against the question and keeps the top ${r?.top_k}. Click one to read it.`, fact: `Top ${r?.top_k} of ${indexed.costco}, about ${int(r?.context_chars)} characters` },
    { title: 'Ask the model', body: `Those passages, the question and one fixed prompt go to ${flash}.`, fact: `${int(b.E3.mean_input_tokens)} input tokens a call, against ${int(b.E1.mean_input_tokens)} for the whole filing` },
    { title: 'Get a structured answer', body: 'A fixed JSON format: answerable or not, each value with unit and accounting basis, and the quoted evidence.', fact: `Valid JSON in ${pct(b.E3.schema_compliance)} of completed runs` },
    { title: 'Score it', body: 'A deterministic scorer checks value, unit, basis, company and period, and that each quote is in the filing word for word.', fact: `${frac(b.E3.n_correct, b.E3.n_completed)} correct, ${b.E3.evidence_quotes_verbatim} of ${b.E3.evidence_quotes_total} quotes verbatim` },
  ];
  const missed = retrievalChunks.missed;
  const c03 = metrics.retrieval.C03;

  /* ---------------------------------------------------------------- (f) frontier */
  const frontier: FrontierPoint[] = COMPARABLE.map((e) => ({
    id: e,
    name: SHORT_LABEL[e],
    cost: b[e].est_cost_per_call_usd ?? 0,
    accuracy: b[e].accuracy ?? 0,
    costLabel: usd(b[e].est_cost_per_call_usd),
    accuracyLabel: pct(b[e].accuracy),
    detail: [`${frac(b[e].n_correct, b[e].n_completed)} correct`, `${int(b[e].mean_input_tokens)} input tokens a call`, `median ${secs(b[e].latency_median_ms)}`],
    bound: e === 'E4',
  }));
  const frontierTable = (
    <table className="table-set">
      <caption className="small">Estimated cost per call and accuracy, {flash}</caption>
      <thead><tr><th scope="col">Experiment</th><th scope="col">Accuracy</th><th scope="col">Cost per call</th><th scope="col">Input tokens</th><th scope="col">Median latency</th></tr></thead>
      <tbody>
        {COMPARABLE.map((e) => (
          <tr key={e}><th scope="row"><span className="fig mr-2 text-muted">{e}</span>{SHORT_LABEL[e]}</th><td>{pct(b[e].accuracy)}</td><td>{usd(b[e].est_cost_per_call_usd)}</td><td>{int(b[e].mean_input_tokens)}</td><td>{secs(b[e].latency_median_ms)}</td></tr>
        ))}
      </tbody>
    </table>
  );
  const meaning: Record<string, string> = {
    E0: 'Declined all eight. Right only on the one question that has no answer.',
    E1: `Every run right, reading ${int(b.E1.mean_input_tokens)} tokens each time.`,
    E3: `Four misses on two questions, at a twentieth of the tokens.`,
    E4: 'Every run right from a hand-picked excerpt. An upper bound, not a product.',
  };

  /* ---------------------------------------------------------------- (g) case files */
  const c03w = explorer.questions.C03?.windows.find((w) => w.lines.some((l) => l.evidence && /219,823/.test(l.text)));
  const n02r2 = findRun('E3', 'N02', 2);
  const n02Components = n02r2 ? (JSON.parse(n02r2.components_json) as Record<string, string>) : {};
  const n02Answer = n02r2 ? parseAnswer(n02r2) : null;
  const wrongBasis = Object.values(n02Components).filter((v) => v === 'wrong_basis').length;
  const bq = metrics.by_experiment_question.E3;
  const files: CaseFile[] = [
    {
      qid: 'C03',
      tab: 'retrieval miss',
      title: 'The table was never retrieved',
      question: metrics.questions.C03?.question ?? '',
      score: frac(bq.C03?.n_correct ?? 0, bq.C03?.n_completed ?? 0),
      verdict: `correct with retrieval. ${OUTCOME_LABEL.FALSE_ABSTAIN} in all three repeats.`,
      body: (
        <p>
          The {c03?.top_k} retrieved chunks held total revenue but not the segment note. The model said the context did not contain the figure and
          declined. It did not guess.
        </p>
      ),
      exhibit: c03w ? <MissedRows lines={c03w.lines.filter((l) => l.n >= missed.start && l.n <= missed.end)} total={explorer.total_lines.costco} missed={c03w.lines.find((l) => l.evidence)?.n ?? 0} /> : null,
      links: [{ href: '/filings/?q=C03', label: 'Open it in the filing' }, { href: '/experiments/?e=E3', label: 'See the retrieved chunks' }],
    },
    {
      qid: 'N02',
      tab: 'basis label',
      title: 'Right numbers, wrong label, once',
      question: metrics.questions.N02?.question ?? '',
      score: frac(bq.N02?.n_correct ?? 0, bq.N02?.n_completed ?? 0),
      verdict: `correct with retrieval. Repeat 2 scored ${n02r2?.numeric_case_score}: ${OUTCOME_LABEL.PARTIAL?.toLowerCase()}.`,
      body: (
        <p>
          Every figure was right in every repeat. In repeat 2 the model called {wrongBasis} adjustment lines non-GAAP instead of GAAP. Same context,
          other repeats: labelled correctly.
        </p>
      ),
      exhibit: (
        <div className="overflow-x-auto"><table className="table-set min-w-[20rem] text-paper-ink [--fg-muted:#665e52] [--line-strong:#14110f] [--line:#cfc6b4]">
          <caption className="sr-only">E3, question N02, repeat 2: each value and how it was scored</caption>
          <thead><tr><th scope="col">Line</th><th scope="col">Value</th><th scope="col">Basis given</th><th scope="col">Scored</th></tr></thead>
          <tbody>
            {(n02Answer?.values ?? []).map((v, i) => {
              const verdict = Object.values(n02Components)[i] ?? '';
              return (
                <tr key={v.label}>
                  <th scope="row" className="text-[0.85rem]">{v.label}</th>
                  <td>{int(v.value)}</td>
                  <td className="!font-sans text-[0.8rem]">{(v.basis ?? '').replace('_', ' ')}</td>
                  <td className={`!font-sans text-[0.8rem] ${verdict === 'correct' ? 'text-[#256b4c]' : 'font-medium text-[#b03a22]'}`}>{verdict.replace('_', ' ')}</td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      ),
      links: [{ href: '/filings/?q=N02', label: 'Open it in the filing' }, { href: '/experiments/?e=E3', label: 'See the scoring' }],
    },
  ];

  const limits: [string, string][] = [
    [`${counts.questions} questions, ${counts.companies} companies`, `The ${counts.completed_flash_runs} completed runs are repeats of ${counts.questions} questions. One question moves a percentage by ${points(1 / counts.questions)}.`],
    ['The answer key has no human sign-off yet', 'Drafted with AI assistance, audited with AI assistance. Scores are provisional.'],
    ['The judge is not validated', `It decided the narrative points on two questions (${metrics.pricing.judge_calls} calls). No agreement figure is claimed.`],
    ['E2 is missing', 'Nothing here says whether a larger model helps.'],
    ['One model, one day, one retrieval setting', `k = ${r?.top_k}, ${int(r?.chunk_size)}-character chunks. Another setting could change C03.`],
    ['Fewer cases than planned', `The assignment asked for 20 to 30. There are ${counts.questions}.`],
    ['Costs are estimates', 'Token counts times list prices, not invoices.'],
  ];

  return (
    <>
      {/* ================================================================ (a) night: the question, on the desk */}
      <section aria-labelledby="hero-h" className="night relative isolate overflow-hidden" id="top">
        <div className="relative flex flex-col lg:block lg:h-[calc(100svh-3.5rem)] lg:min-h-[40rem]">
          <div className="wrap pointer-events-none relative z-10 pb-2 pt-8 sm:pt-14 lg:flex lg:h-full lg:flex-col lg:justify-center lg:py-16">
            <div className="max-w-[40rem] lg:max-w-[min(44%,38rem)]">
              <h1 id="hero-h" className="label text-soft">FinBench-10K: from financial filings to financial intelligence</h1>
              <p className="display-xl mt-6 [text-wrap:balance]" data-testid="hero-question">
                {QUESTION.split(' ').map((w, i, all) => (
                  <span key={i}>
                    <span className="reveal-word" style={{ '--i': i } as React.CSSProperties}>{w}</span>
                    {i < all.length - 1 ? ' ' : ''}
                  </span>
                ))}
              </p>
              <p className="lede mt-7 max-w-[30rem]">
                The answer is one row of Costco&rsquo;s annual report: <span className="fig text-fg">${int(c01?.value)} million</span>. We asked a language model
                {' '}{counts.questions} questions like it, changing only how much of the filing it could read, and scored every reply.
              </p>
              <p className="pointer-events-auto mt-6 flex flex-wrap gap-x-6 gap-y-1 sm:mt-8 sm:gap-x-8">
                <a href="#problem" className="go">Start reading</a>
                <a href="/filings/" className="go text-soft">Open the filings</a>
              </p>
            </div>
          </div>
          <HeroStage
            facts={facts}
            className="h-[56svh] min-h-[20rem] lg:absolute lg:inset-0 lg:h-auto"
            fallback={
              <div className="relative h-full w-full" data-testid="hero-fallback">
                <Photo name={PHOTO.hero} alt="" fill grade="low" priority sizes="100vw" position="62% 40%" />
                <div className="absolute inset-0 bg-[radial-gradient(80%_70%_at_68%_50%,transparent_20%,rgb(12_11_10/0.85)_100%)] lg:bg-[linear-gradient(90deg,rgb(12_11_10/0.92)_0%,rgb(12_11_10/0.75)_38%,transparent_62%)]" aria-hidden="true" />
                <div className="wrap relative flex h-full items-center justify-center lg:justify-end">
                  <FilingSheet animate className="w-full max-w-[30rem] rotate-[-1.2deg] lg:mr-[4%] lg:w-[38%]" />
                </div>
              </div>
            }
          />
        </div>
      </section>

      {/* ================================================================ (b) paper: several plausible numbers */}
      <section aria-labelledby="problem-h" id="problem" className="paper section-pad">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-7">
              <Label n="02">The problem</Label>
              <h2 id="problem-h" className="display-l mt-5">One filing, three numbers that look like revenue.</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">Pick one. Only one is what the question asks for.</p>
          </div>
          <div className="mt-14">
            <PlausibleNumbers title={`${costco?.company ?? 'Costco'}, Form 10-K, fiscal 2026`} totalLines={explorer.total_lines.costco} candidates={candidates} statement={statement} segment={segment} />
          </div>

          <div className="mt-28 grid-12 gap-y-12" data-testid="answers">
            <div className="lg:col-span-3">
              <h3 className="display-s">Then we asked the model.</h3>
              <p className="small mt-3">{flash}, question C01, first repeat. The model&rsquo;s own words.</p>
              <p className="mt-4"><Chip kind="measured" /></p>
            </div>
            <figure className="border-t border-[var(--line-strong)] pt-5 lg:col-span-4 lg:col-start-5">
              <figcaption className="label">E0 / Without the filing</figcaption>
              <blockquote className="mt-4 font-display text-[clamp(1.35rem,2vw,1.7rem)] leading-snug">&ldquo;{e0?.answer_text}&rdquo;</blockquote>
              <p className="mt-4 text-[0.9rem] text-bad">{OUTCOME_LABEL[e0Run?.final_outcome ?? '']}: the figure exists; the model had no way to see it.</p>
            </figure>
            <figure className="border-t border-[var(--line-strong)] pt-5 lg:col-span-4 lg:col-start-9">
              <figcaption className="label">E1 / With the whole filing</figcaption>
              <blockquote className="mt-4 font-display text-[clamp(1.35rem,2vw,1.7rem)] leading-snug">&ldquo;{e1?.answer_text}&rdquo;</blockquote>
              <p className="mt-4 text-[0.9rem] text-good">{OUTCOME_LABEL[e1Run?.final_outcome ?? '']}, with the table row quoted as evidence.</p>
            </figure>
          </div>
        </div>
      </section>

      {/* ================================================================ (c) photograph: what a 10-K is */}
      <TenK filings={filings} photo={PHOTO.tenk} thumbs={{ COST: PHOTO.costco, NKE: PHOTO.nike }} />

      {/* ================================================================ (d) paper: four ways to hand over the filing */}
      <section aria-labelledby="strategies-h" id="strategies" className="paper pt-[clamp(4rem,10vh,8rem)]">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-8">
              <Label n="04">Four ways to hand it over</Label>
              <h2 id="strategies-h" className="display-l mt-5">Same model, same question. Only what it can read changes.</h2>
            </div>
          </div>
          <div className="mt-8">
            <Handover steps={steps4} row={{ label: facts.target, value: quoteCells[1] ?? '' }} />
          </div>
        </div>
      </section>

      {/* ================================================================ (e) night: the pipeline */}
      <section aria-labelledby="pipeline-h" id="pipeline" className="night section-pad">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-7">
              <Label n="05">Inside retrieval</Label>
              <h2 id="pipeline-h" className="display-l mt-5">From filing to scored answer, in six steps.</h2>
            </div>
            <figure className="lg:col-span-5 lg:col-start-8 lg:row-span-2">
              <Photo name={PHOTO.chunks} alt="Rows of small wooden drawers with brass pulls in a library card catalogue." grade="low" ratio={16 / 10} sizes="(min-width: 1024px) 40vw, 100vw" position="50% 45%" />
              <figcaption className="caption">A card catalogue (Boston Public Library; Sanwal Deen, CC0). Retrieval is the same idea: an index says which few drawers to open.</figcaption>
            </figure>
            <p className="lede lg:col-span-6">
              The revenue question, followed through the retrieval experiment. The drawing is an illustration; the chunk text and figures are measured.
            </p>
          </div>
          <div className="mt-10">
            <PipelineStory
              steps={steps}
              topK={r?.top_k ?? 8}
              facts={facts}
              chunks={retrievalChunks.chunks.C01 ?? []}
              missed={{ qid: 'C03', lines: `${missed.start}-${missed.end}`, text: missed.text, note: `The segment rows question C03 needed. None of the ${c03?.top_k} chunks retrieved for C03 contained them.` }}
              quote={quote}
            />
          </div>
        </div>
      </section>

      {/* ================================================================ (f) paper: findings */}
      <section aria-labelledby="findings-h" id="findings" className="paper section-pad">
        <div className="wrap">
          <div className="grid-12 gap-y-6">
            <div className="lg:col-span-7">
              <Label n="06">What the runs showed</Label>
              <h2 id="findings-h" className="display-l mt-5">Give it the right page and it gets it right.</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">
              Accuracy of {flash}, {counts.completed_flash_runs} completed runs. Read these as {counts.questions} questions asked again and again, not {counts.completed_flash_runs} independent ones.
            </p>
          </div>

          <dl className="mt-16 grid grid-cols-1 gap-y-12 border-t border-[var(--line-strong)] sm:grid-cols-2 lg:grid-cols-4">
            {COMPARABLE.map((e, i) => (
              <Reveal key={e} delay={i * 90} className={`pt-6 sm:pr-8 ${i ? 'lg:border-l lg:border-rule lg:pl-8' : ''}`}>
                <dt className="flex items-baseline gap-2 text-[0.95rem] font-medium"><span className="fig text-xs text-muted">{e}</span>{SHORT_LABEL[e]}</dt>
                <dd className={`numeral numeral-l mt-4 ${e === 'E0' ? 'text-bad' : ''}`} data-testid={`headline-${e}`}><Ticker text={pct(b[e].accuracy)} /></dd>
                <dd className="fig mt-2 text-sm text-muted">{frac(b[e].n_correct, b[e].n_completed)} correct</dd>
                <dd className="mt-3 max-w-[16rem] text-[0.92rem] text-soft">{meaning[e]}</dd>
              </Reveal>
            ))}
          </dl>
          <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1"><Chip kind="measured" /><span className="small">No confident errors in any run: when the model was not right it declined, or once mislabelled a basis.</span></p>

          <div className="mt-28 grid-12 gap-y-14">
            <div className="lg:col-span-5">
              <h3 className="display-m">Retrieval against the whole filing</h3>
              <dl className="mt-8 space-y-7">
                {[
                  [pct0(cmp.e3_vs_e1_input_token_reduction), 'fewer input tokens', `${int(b.E3.mean_input_tokens)} against ${int(b.E1.mean_input_tokens)}`],
                  [pct0(cmp.e3_vs_e1_cost_per_call_reduction), 'lower estimated cost per call', `${usd(b.E3.est_cost_per_call_usd)} against ${usd(b.E1.est_cost_per_call_usd)}`],
                  [pct0(cmp.e3_vs_e1_median_latency_reduction), 'lower median latency', `${secs(b.E3.latency_median_ms)} against ${secs(b.E1.latency_median_ms)}`],
                ].map(([v, l, d]) => (
                  <div key={l} className="grid grid-cols-[minmax(6.5rem,auto)_1fr] items-baseline gap-x-6 border-b border-rule pb-5">
                    <dt className="numeral text-[clamp(2.6rem,4.6vw,4rem)]"><Ticker text={v ?? ''} /></dt>
                    <dd><span className="block font-medium">{l}</span><span className="fig text-sm text-muted">{d}</span></dd>
                  </div>
                ))}
                <div className="grid grid-cols-[minmax(6.5rem,auto)_1fr] items-baseline gap-x-6 pb-1">
                  <dt className="numeral text-[clamp(2.6rem,4.6vw,4rem)] text-bad">{points((b.E1.accuracy ?? 0) - (b.E3.accuracy ?? 0)).replace(' pts', '')}</dt>
                  <dd><span className="block font-medium">points of accuracy given up</span><span className="fig text-sm text-muted">{frac(b.E3.n_correct, b.E3.n_completed)} instead of {frac(b.E1.n_correct, b.E1.n_completed)}</span></dd>
                </div>
              </dl>
            </div>
            <div className="lg:col-span-7 lg:col-start-6 lg:pl-8">
              <h3 className="display-s">Accuracy against estimated cost per call</h3>
              <p className="small mt-2">Point at a dot. E4 is drawn hollow: a person chose its excerpt, so it is a bound.</p>
              <div className="mt-6">
                <Frontier points={frontier} xMax={0.04} xTicks={[0, 0.01, 0.02, 0.03, 0.04].map((v) => ({ v, label: `$${v.toFixed(2)}` }))} table={frontierTable} />
              </div>
              <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1"><Chip kind="measured" /><span className="small">Costs are token counts times list prices, not invoices.</span></p>
            </div>
          </div>

          <div className="mt-24 grid-12 gap-y-6 border-t border-[var(--line-strong)] pt-8" data-testid="e2-note">
            <div className="lg:col-span-4">
              <h3 className="display-s">E2 was not completed</h3>
              <p className="small mt-2">The larger model, {MODEL_LABEL[metrics.experiments.E2.model] ?? metrics.experiments.E2.model}.</p>
            </div>
            <div className="lg:col-span-8">
              <div className="flex gap-[3px]" role="img" aria-label={`${b.E2.n_completed} of ${b.E2.n_planned} planned runs returned an answer`}>
                {Array.from({ length: b.E2.n_planned }, (_, i) => (
                  <span key={i} className={`h-8 flex-1 ${i < b.E2.n_completed ? 'bg-[var(--fg)]' : 'hatch border border-rule'}`} />
                ))}
              </div>
              <p className="mt-4 max-w-[38rem] text-soft">
                <strong className="fig font-medium text-fg">{frac(b.E2.n_completed, b.E2.n_planned)}</strong> planned runs returned an answer. The other {b.E2.n_api_failed} ended
                with HTTP 429 RESOURCE_EXHAUSTED: a service-capacity limit, not a result about the model. One answer is not a sample, so E2 is in no comparison.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ (g) night: two case files */}
      <CaseFiles files={files} />

      {/* ================================================================ (h) paper: limits, then onward */}
      <section aria-labelledby="limits-h" id="limits" className="paper section-pad">
        <div className="wrap grid-12 gap-y-12">
          <div className="lg:col-span-4">
            <Label n="08">Limits</Label>
            <h2 id="limits-h" className="display-l mt-5">What these numbers do not show.</h2>
            {PHOTOS[PHOTO.limits] ? <Photo name={PHOTO.limits} alt="" grade="duotone" ratio={4 / 5} className="mt-10 hidden max-w-[22rem] lg:block" sizes="22rem" /> : null}
          </div>
          <ol className="lg:col-span-7 lg:col-start-6">
            {limits.map(([t, d], i) => (
              <li key={t} className="grid grid-cols-[2.5rem_1fr] gap-x-4 border-t border-rule py-5 first:border-t-[var(--line-strong)]">
                <span className="fig pt-1 text-sm text-muted">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <h3 className="font-sans text-[1.05rem] font-medium tracking-normal">{t}</h3>
                  <p className="mt-1 text-soft">{d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <nav aria-label="Where to go next" className="wrap mt-24">
          <p className="label">Go further</p>
          <ul className="mt-4 border-t border-[var(--line-strong)]">
            {[
              ['/filings/', 'The filings', 'Every question, on its page of the 10-K'],
              ['/experiments/', 'The experiments', 'Each run, its answer and its score'],
              ['/results/', 'The results', 'Filter by company, question and category'],
              ['/methodology/', 'The method', 'Workflows, scoring and definitions'],
              ['/presentation/', 'The presentation', 'Narrated slides with captions'],
              ['/resources/', 'Report, data and code', 'Downloads and how to reproduce'],
            ].map(([href, t, d]) => (
              <li key={href} className="border-b border-rule">
                <a href={href} className="group grid grid-cols-1 items-baseline gap-x-8 py-5 sm:grid-cols-[1fr_auto]">
                  <span className="display-m transition-transform duration-500 ease-[var(--ease-out)] group-hover:translate-x-2">{t}</span>
                  <span className="text-soft">{d}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </section>
    </>
  );
}

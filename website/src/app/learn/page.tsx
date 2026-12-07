import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Chip, Go, Label } from '@/components/ds';
import { RagWalkthrough } from '@/components/how/RagWalkthrough';
import { RunWorkflows } from '@/components/how/RunWorkflows';
import { ChunkDemo } from '@/components/learn/ChunkDemo';
import { CosineDemo } from '@/components/learn/CosineDemo';
import { DryRunSim } from '@/components/learn/DryRunSim';
import { EmbeddingDemo } from '@/components/learn/EmbeddingDemo';
import { ExperimentPicker, type ExpCard } from '@/components/learn/ExperimentPicker';
import { MetricExplorer, type MetricDef, type MetricRow } from '@/components/learn/MetricExplorer';
import { ScoringDemo } from '@/components/learn/ScoringDemo';
import { Term } from '@/components/Term';
import { CATEGORY_LABEL, MODEL_LABEL, OUTCOME_LABEL, QUESTION_SHORT, filings, metrics, parseAnswer } from '@/lib/data';
import { cellsOf, explorer, lineOf } from '@/lib/explorer';
import { int, longDate, pct, unitValue, usd } from '@/lib/format';
import { MAIN_RUN_SKIPPED, buildRagData, buildRunCards, chunkCounts, chunkTexts } from '@/lib/howData';
import { findRun } from '@/lib/runs';
import { REPO_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Learn the Project',
  description: 'FinBench-10K from start to finish, in plain English: the problem, the data, the five experiments, RAG, embeddings and cosine similarity, how we ran and scored the tests, what went wrong, what we found and what it means for a business.',
  alternates: { canonical: '/learn' },
};

const CHAPTERS = [
  ['problem', 'The problem'],
  ['ten-k', 'Understanding a 10-K'],
  ['questions', 'Our financial questions'],
  ['design', 'Experimental design'],
  ['tools', 'The tools we used'],
  ['documents', 'Preparing the documents'],
  ['rag', 'Understanding RAG'],
  ['embeddings', 'Embeddings and cosine similarity'],
  ['running', 'Running the experiment'],
  ['dry-runs', 'Dry runs and retries'],
  ['evaluating', 'Evaluating the answers'],
  ['problems', 'Problems we ran into'],
  ['results', 'Understanding the results'],
  ['business', 'Business implications'],
  ['limitations', 'Limitations'],
] as const;

function Chapter({ n, id, title, lead, children }: { n: number; id: string; title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-rule py-14 first:border-t-0 first:pt-0" aria-labelledby={`${id}-h`} data-chapter={id}>
      <Label n={String(n).padStart(2, '0')}>Chapter</Label>
      <h2 id={`${id}-h`} className="display-m mt-3">{title}</h2>
      {lead ? <p className="lede mt-4 max-w-[46rem]">{lead}</p> : null}
      <div className="mt-8 space-y-5">{children}</div>
    </section>
  );
}
const P = ({ children }: { children: ReactNode }) => <p className="max-w-[46rem] text-soft">{children}</p>;
const B = ({ children }: { children: ReactNode }) => <b className="font-medium text-fg">{children}</b>;

export default function LearnPage() {
  const c = metrics.counts;
  const e = metrics.by_experiment;
  const cmp = metrics.comparisons;
  const flash = MODEL_LABEL['gemini-3.8-flash'] ?? 'gemini-3.8-flash';
  const argon = MODEL_LABEL['gemini-4-argon'] ?? 'gemini-4-argon';
  const rC01 = metrics.retrieval.C01!;
  const embed = rC01.method.split(':')[1] ?? '';
  const counts = chunkCounts();
  const meta = metrics as unknown as { git_commit_of_inputs: string };
  const costco = filings.find((f) => f.ticker === 'COST');
  const nike = filings.find((f) => f.ticker === 'NKE');
  const rows = (['net_sales', 'total_revenue'] as const).map((k) => {
    const row = explorer.find.rows.find((x) => x.key === k);
    return row ? cellsOf(lineOf('C01', row.source, row.n)?.text ?? '') : [];
  });
  const feeRow = cellsOf(lineOf('C01', 'costco', (explorer.find.rows.find((x) => x.key === 'net_sales')?.n ?? 0) + 1)?.text ?? '');
  const [netSales, total] = [rows[0]?.[1] ?? '', rows[1]?.[1] ?? ''];
  const fees = feeRow[1] ?? '';

  /* attempts by result, over all experiments */
  const attempts: Record<string, number> = {};
  for (const x of Object.values(metrics.reliability)) for (const [k, v] of Object.entries(x.attempts_by_result)) attempts[k] = (attempts[k] ?? 0) + v;

  /* experiment picker: what the model got for C01, with the recorded input tokens of attempt 1 */
  const tok = (exp: 'E0' | 'E1' | 'E2' | 'E3' | 'E4') => findRun(exp, 'C01', 1)?.input_tokens ?? null;
  const c01Chunks = chunkTexts.chunks.C01 ?? [];
  const incomeWindow = explorer.questions.C01?.windows[0];
  const pre = (t: string) => <span className="whitespace-pre-wrap">{t}</span>;
  const expCards: ExpCard[] = [
    { id: 'E0', name: 'No report', exam: 'A closed-book exam', gets: 'Only the question. The context says [NO CONTEXT PROVIDED]. This tells us what the model can do from memory.', model: flash, tokens: tok('E0'), preview: pre('[NO CONTEXT PROVIDED]\n\nQUESTION (C01): What was Costco’s total revenue for fiscal 2026, in millions of U.S. dollars?') },
    { id: 'E1', name: 'Entire report', exam: 'Open book: the whole textbook', gets: <>The entire saved annual report, about {int(costco?.approx_tokens)} <Term k="token">tokens</Term> for Costco. The answer is in there somewhere; the model has to find it.</>, model: flash, tokens: tok('E1'), preview: pre(`[the whole Costco 10-K: ${int(costco?.text_chars)} characters, ${int(costco?.text_tables)} tables]\n\n…\n${incomeWindow?.lines.map((l) => l.text).join('\n') ?? ''}\n…`) },
    { id: 'E2', name: 'Entire report, larger model', exam: 'Same open book, a different student', gets: <>Exactly what E1 gets, but sent to the larger {argon}. Only the model changes, so any difference would be the model&rsquo;s.</>, model: argon, tokens: tok('E2'), preview: pre('[the same whole report as E1]') },
    { id: 'E3', name: 'Search-selected sections (RAG)', exam: 'Open book, but someone hands you 8 pages a search picked', gets: <>The {rC01.top_k} passages our search judged most related to the question (<Term k="rag">RAG</Term>), about {int(rC01.context_chars)} characters. The search doesn&rsquo;t know the answer.</>, model: flash, tokens: tok('E3'), preview: pre(c01Chunks.map((x) => `[${x.id}, rank ${x.rank}]\n${x.text.slice(0, 160)}…`).join('\n\n[...]\n\n')) },
    { id: 'E4', name: 'Hand-picked section', exam: 'Open book, and a tutor points at the right page', gets: <>The exact section with the answer, picked by us because we already knew where it was. This is called the <Term k="ideal-case">oracle context</Term>. It is not another AI model; it&rsquo;s the best case, which nobody gets in real life.</>, model: flash, tokens: tok('E4'), preview: pre(`COSTCO WHOLESALE CORPORATION\nCONSOLIDATED STATEMENTS OF INCOME\n(amounts in millions, except per share data)\n\n${incomeWindow?.lines.map((l) => l.text).join('\n') ?? ''}\n… (the excerpt continues to the end of the statement)`) },
  ];
  const maxTokens = Math.max(...expCards.map((x) => x.tokens ?? 0));

  /* question types */
  const qByCat = Object.entries(metrics.questions).map(([qid, q]) => ({ qid, cat: CATEGORY_LABEL[q.category] ?? q.category, short: QUESTION_SHORT[qid] ?? qid }));

  /* chunk demo text: the start of a real retrieved chunk */
  const demoText = (c01Chunks.find((x) => x.id === 'costco-0122') ?? c01Chunks[0])?.text.replace(/\s+/g, ' ').slice(0, 640) ?? '';

  /* results explorer */
  const comparable = ['E0', 'E1', 'E3', 'E4'] as const;
  const NAMES: Record<string, string> = { E0: 'No report', E1: 'Entire report', E3: 'RAG sections', E4: 'Hand-picked section' };
  const metricRows: MetricRow[] = comparable.map((id) => ({
    id, name: NAMES[id]!,
    values: { accuracy: e[id]!.accuracy ?? 0, tokens: e[id]!.mean_input_tokens ?? 0, latency: e[id]!.latency_median_ms ?? 0, cost: e[id]!.est_cost_per_call_usd ?? 0, costCorrect: e[id]!.est_cost_per_correct_usd ?? 0 },
  }));
  const metricDefs: MetricDef[] = [
    { key: 'accuracy', label: 'Accuracy', format: 'pct', better: 'high', explain: 'The share of completed tests our scorer marked correct, including correctly saying "this isn’t in the report" for the one question with no answer.' },
    { key: 'tokens', label: 'Input tokens', format: 'int', better: 'low', explain: 'How much text the model had to read per test, on average. A token is about three quarters of a word. More tokens means more cost and usually more waiting.' },
    { key: 'latency', label: 'Response time', format: 'sec', better: 'low', explain: 'The middle (median) time from sending a request to getting the full answer back: half the answers were faster than this.' },
    { key: 'cost', label: 'Cost per test', format: 'usd', better: 'low', explain: 'Our estimate: recorded tokens multiplied by Google’s published prices. It is not an invoice.' },
    { key: 'costCorrect', label: 'Cost per correct answer', format: 'usd', better: 'low', explain: 'Total estimated cost divided by the number of correct answers. Wrong answers still cost money, so this goes up when accuracy goes down.' },
  ];

  /* N02 label slip */
  const n02Run = findRun('E3', 'N02', 2);
  const n02Answer = n02Run ? parseAnswer(n02Run) : null;
  const n02Status = Object.values((n02Run?.components_json ? JSON.parse(n02Run.components_json) : {}) as Record<string, string>);
  const n02Rows = (n02Answer?.values ?? []).map((v, k) => ({ label: v.label, value: unitValue(v.value, v.unit), basis: v.basis ?? '', ok: n02Status[k] === 'correct' }));
  const missedRows = chunkTexts.missed.text.split('\n');

  const QA: [string, ReactNode][] = [
    ['What question did the project try to answer?', `Whether giving an AI model the annual report improves its answers to financial questions, and whether giving it only the relevant parts (RAG) is a good, cheaper alternative to giving it the whole report.`],
    ['Why Costco and Nike?', 'Two large companies with different businesses, different fiscal year-ends and different reporting habits: Nike relies on a non-GAAP measure (EBIT) and has no line called “operating income”. Their fiscal 2026 reports came out after the model was trained, so it couldn’t just remember them.'],
    ['How many questions, and how many runs?', `${c.questions} questions. E0 asked each once (8 runs) and E1 to E4 asked each three times (4 × 24 = 96 runs): ${c.planned_runs} planned runs in total. ${c.completed_runs} returned an answer.`],
    ['Why repeat each question three times?', 'The model can answer the same question differently each time. Repeating shows whether a result is stable. N02 is the example: two attempts were fully right, one had a labelling slip.'],
    ['Why only once for E0?', 'Without the report, the model has nothing to read, so we expected (and got) refusals. One attempt per question was enough to show that.'],
    ['What is the oracle context (E4)?', 'The section with the answer, picked by us because we knew where it was. It is not a model. It shows the best case: how the model does when it gets exactly the right evidence.'],
    ['What is RAG?', 'Retrieval-augmented generation: search the document first, then give the AI only the parts the search picked, plus the question.'],
    ['What is an embedding?', `A list of numbers (768 for ${embed}) that stands for the meaning of a piece of text. Texts about similar things get similar lists.`],
    ['What is cosine similarity?', 'A score for how much two embeddings point the same way. 1 means the same direction (very similar meaning), 0 means unrelated. We used it to rank passages against the question.'],
    ['How were the eight passages picked?', `Each report was cut into ${int(rC01.chunk_size)}-character chunks overlapping by ${rC01.chunk_overlap}. Every chunk and the question got an embedding, every chunk got a cosine similarity score, and the ${rC01.top_k} highest per company were kept. X01 needs both companies, so it got 16.`],
    ['Why exactly eight?', 'It was a practical setting we chose before the run: room for a few tables while still being a small part of the report. We didn’t test other numbers, so it isn’t proven to be the best.'],
    ['Were the passages the same in every repeat?', 'Yes. WF-A picked them once and saved them, so all three attempts at a question read exactly the same text.'],
    ['What do the three workflows do?', 'WF-A prepares the documents and picks the RAG passages. WF-B asks the AI and saves every answer to Google Sheets. WF-C checks the answers against our answer key and builds the summary tables.'],
    ['What is a dry run?', 'With dry_run = true, WF-B shows every request it would make but sends nothing to Gemini, so it costs nothing. With dry_run = false it really sends them.'],
    ['What do skip_completed and max_model_calls do?', 'skip_completed skips any run that already has a successful row, so a restart only sends what is left. max_model_calls is a cost limit: if the plan needs more calls, WF-B stops before the first one.'],
    ['How did you decide if an answer was right?', 'Every answer came as JSON with each figure’s label, company, year, value, unit and accounting basis. Our scorer matched each figure to the answer key by label, company and year, then checked the value (within a small tolerance), the unit and the basis.'],
    ['Why isn’t correct JSON enough?', 'JSON only means the answer is in the right shape. A perfectly formatted answer can still give net sales instead of total revenue.'],
    ['What did the AI judge do?', `A second AI call checked written points that code can’t check, on N01 and X01 only: ${metrics.pricing.judge_calls} calls. It never changed a number’s score. A judge like this is useful, but its decisions should be compared with people’s labels before relying on it at a larger scale.`],
    ['What went wrong during the run?', `The temporary access token expired, so ${int(attempts['HTTP 401'])} requests failed with HTTP 401; we refreshed it and re-ran, and only unfinished runs were sent. The larger model was out of capacity: ${int(attempts['HTTP 429'])} requests ended with HTTP 429.`],
    ['Why is E2 (Argon) not in the comparison?', `Only 1 of 24 Argon requests got an answer. One answer can’t show how often a model is right, so we report E2 as not completed. Failed requests are not wrong answers.`],
    ['How did 259 rows become 104 results?', `Every try is a row, so retries add rows. We kept one record per planned run: the successful try if there was one (${c.completed_runs}), otherwise the last failure (${c.unresolved_api_failures}). ${c.superseded_failed_attempts} earlier failed tries stay as history, and 2 early test rows were left out by rule. Nothing was deleted.`],
    ['What were the main results?', `No report: ${e.E0!.n_correct} of ${e.E0!.n_completed} (the only “correct” was declining the unanswerable question). Entire report: ${e.E1!.n_correct} of ${e.E1!.n_completed}. RAG: ${e.E3!.n_correct} of ${e.E3!.n_completed}. Hand-picked section: ${e.E4!.n_correct} of ${e.E4!.n_completed}.`],
    ['How much cheaper was RAG?', `About ${Math.round((cmp.e3_vs_e1_input_token_reduction ?? 0) * 100)}% fewer input tokens and an estimated ${Math.round((cmp.e3_vs_e1_cost_per_call_reduction ?? 0) * 100)}% lower cost per test than the entire report, and its median response was ${Math.round((cmp.e3_vs_e1_median_latency_reduction ?? 0) * 100)}% faster.`],
    ['Why did RAG miss C03?', 'The search returned the income statement but not the Note 11 segment table with the United States figure. Without that table the model said it couldn’t find the number. With the whole report or the hand-picked section it got it right every time.'],
    ['What happened with N02?', 'A different problem: the search found every needed row and all the numbers were right, but in one attempt the model labelled two GAAP lines as non-GAAP. That is an interpretation slip, not a search miss.'],
    ['Did the model ever make up a number?', 'No completed answer stated a wrong figure as if it were right. Without the report it declined; the RAG misses were refusals (C03) and one labelling slip (N02).'],
    ['What should a business take from this?', 'Use the whole report (or more passages) when a wrong figure is expensive; use RAG to save money only after testing that its search finds the right tables; ask for evidence quotes; and send refusals or doubtful answers to a person. These are recommendations based on our results, not things we tested.'],
    ['What are the main limitations?', `Only ${c.questions} questions on ${c.companies} companies, one model on one day, one retrieval setting, an incomplete larger-model comparison, and estimated rather than billed costs.`],
  ];

  return (
    <>
      <section className="night relative isolate overflow-hidden" aria-labelledby="learn-h">
        <div className="wrap pb-16 pt-14 lg:pb-20 lg:pt-24">
          <Label>Learn the Project</Label>
          <h1 id="learn-h" className="display-l mt-6 max-w-[46rem]">FinBench-10K, from start to finish</h1>
          <p className="lede mt-7 max-w-[44rem]">
            Fifteen short chapters that explain the whole project with no background needed: the problem, the data, the experiments, how the search works, how we ran and checked everything, what went wrong and what we found. Try the small demos as you go. At the end there are {QA.length} study questions.
          </p>
          <p className="mt-8 flex flex-wrap gap-6"><Go href="#problem">Start with chapter 1</Go><Go href="#study">Jump to the study questions</Go></p>
        </div>
      </section>

      <div className="paper">
        <div className="wrap grid gap-10 py-14 lg:grid-cols-[14rem_minmax(0,1fr)] lg:py-20">
          <nav aria-label="Chapters" className="lg:sticky lg:top-20 lg:self-start" data-testid="learn-index">
            <details className="lg:hidden rounded-md border border-rule px-4 py-3">
              <summary className="cursor-pointer font-medium">Jump to a chapter</summary>
              <ol className="mt-3 grid gap-1.5 text-[0.9rem]">
                {CHAPTERS.map(([id, t], i) => <li key={id}><a className="text-soft hover:text-fg" href={`#${id}`}><span className="fig mr-2 text-muted">{String(i + 1).padStart(2, '0')}</span>{t}</a></li>)}
                <li><a className="text-soft hover:text-fg" href="#study"><span className="fig mr-2 text-muted">Q&amp;A</span>Study questions</a></li>
              </ol>
            </details>
            <ol className="hidden gap-1 text-[0.85rem] lg:grid">
              {CHAPTERS.map(([id, t], i) => <li key={id}><a className="block rounded-[3px] px-2 py-1 text-soft hover:bg-surface-2 hover:text-fg" href={`#${id}`}><span className="fig mr-2 text-muted">{String(i + 1).padStart(2, '0')}</span>{t}</a></li>)}
              <li><a className="block rounded-[3px] px-2 py-1 text-soft hover:bg-surface-2 hover:text-fg" href="#study"><span className="fig mr-2 text-muted">Q&amp;A</span>Study questions</a></li>
            </ol>
          </nav>

          <div className="min-w-0">
            <Chapter n={1} id="problem" title="The problem" lead={<>&ldquo;What was Costco&rsquo;s total revenue in fiscal 2026?&rdquo; It sounds like a one-line lookup. For an AI model it isn&rsquo;t.</>}>
              <P>An annual report has several numbers that look like the answer. Costco reports <B>net sales</B> and <B>total revenue</B> on neighbouring lines, in <B>millions</B> of dollars. An AI that picks the wrong line, or writes millions as billions, gives an answer that looks confident and is wrong. An analyst who copies it into a model or a memo would never know.</P>
              <P>So we asked two things. <B>Does giving the AI the report improve its answers?</B> And <B>can giving it only the relevant parts work as well as giving it the whole report, for less money and time?</B> The second question matters because a whole report is long: every extra page the model reads costs money and makes the answer slower.</P>
            </Chapter>

            <Chapter n={2} id="ten-k" title="Understanding a 10-K" lead={<>A <Term k="10-K">Form 10-K</Term> is the annual report every US public company files with the <Term k="sec">SEC</Term>. It holds the financial statements plus long sections of text and notes.</>}>
              <P>We used Costco&rsquo;s report for the year that ended {longDate(costco?.period_end ?? '')} and Nike&rsquo;s for the year that ended {longDate(nike?.period_end ?? '')}. Here are three real rows from Costco&rsquo;s income statement (in millions of US dollars):</P>
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Costco income statement rows">
                <table className="table-set max-w-[30rem] text-[0.9rem]" data-testid="revenue-rows">
                  <caption className="sr-only">Costco fiscal 2026, millions of US dollars</caption>
                  <tbody>
                    <tr><th scope="row" className="!text-left font-normal">Net sales</th><td className="fig">{netSales}</td></tr>
                    <tr><th scope="row" className="!text-left font-normal">+ Membership fees</th><td className="fig">{fees}</td></tr>
                    <tr className="hl"><th scope="row" className="!text-left font-medium">= Total revenue</th><td className="fig font-medium">{total}</td></tr>
                  </tbody>
                </table>
              </div>
              <p className="caption !max-w-none">From our saved copy of Costco&rsquo;s 10-K. <Chip kind="measured" className="ml-1" /></p>
              <P>If the AI answers {netSales}, it has given a number that really is in the report, but it isn&rsquo;t total revenue: it leaves out {fees} million of membership fees. That is why we check not just &ldquo;is the number in the report&rdquo; but &ldquo;is it the right number, with the right label and unit&rdquo;.</P>
            </Chapter>

            <Chapter n={3} id="questions" title="Our financial questions" lead="We wrote eight questions, each designed to test a different way an AI can go wrong.">
              <ul className="grid gap-px overflow-hidden rounded-md border border-rule bg-[var(--line)] sm:grid-cols-2" data-testid="question-list">
                {qByCat.map((q) => (
                  <li key={q.qid} className="bg-surface p-4"><span className="fig text-signal">{q.qid}</span> <span className="label ml-2">{q.cat}</span><p className="mt-1 text-[0.92rem] text-fg">{q.short}</p></li>
                ))}
              </ul>
              <P>Some are simple look-ups (C01). Some need a company&rsquo;s own definition (C02, Costco&rsquo;s gross margin). Some need a figure hidden in the notes (C03). One has <B>no answer in the report</B> on purpose (C04): we wanted to see whether the model would say so instead of inventing a number. N01 asks for &ldquo;operating income&rdquo;, a line Nike doesn&rsquo;t report, and X01 compares both companies.</P>
              <P>For every question we wrote a <Term k="answer-key">reference answer</Term>: each expected figure with its value, unit, accounting basis (<Term k="gaap">GAAP</Term> or <Term k="non-gaap">non-GAAP</Term>) and the exact lines of the report that prove it.</P>
            </Chapter>

            <Chapter n={4} id="design" title="Experimental design" lead="Think of an open-book exam. We gave the same student the same eight questions, but changed what they were allowed to bring.">
              <ExperimentPicker cards={expCards} maxTokens={maxTokens} />
              <P>Only one thing changes from one set-up to the next, either the text the model sees or (for E2) the model, so we can tell what caused a difference. That is also why every set-up uses the same eight questions, the same instructions and the same answer format.</P>
              <div className="panel p-5">
                <p className="label">8 questions, {c.planned_runs} planned runs</p>
                <p className="fig mt-2 text-[1.05rem] text-fg">E0: 8 × 1 = 8 &nbsp;+&nbsp; E1, E2, E3, E4: 4 × (8 × 3) = 96 &nbsp;=&nbsp; {c.planned_runs}</p>
                <p className="mt-2 text-soft">A &ldquo;run&rdquo; is one question sent once in one set-up. We repeated E1 to E4 three times because the model can answer differently each time; E0 once, because without the report there is nothing to read.</p>
              </div>
            </Chapter>

            <Chapter n={5} id="tools" title="The tools we used" lead="We kept the set-up small. Each tool had one job.">
              <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                {[
                  ['SEC EDGAR', <>The SEC&rsquo;s free website of company filings. We downloaded both 10-Ks there.</>],
                  ['Python', 'Turned the reports from HTML into plain text, checked our answer key, and rebuilt the final results from the exported spreadsheet.'],
                  ['GitHub', <>Holds every file. The workflows load their files from one fixed version (commit {meta.git_commit_of_inputs}), so every test read the same text.</>],
                  ['n8n', <>A tool for building automated workflows by connecting boxes on a canvas. All three of our workflows are n8n workflows.</>],
                  ['Google Cloud Vertex AI', 'Google’s service for calling its AI models. n8n sent every request through it.'],
                  [flash, 'The main model we tested, in E0, E1, E3 and E4. Also used as the AI judge.'],
                  [argon, 'A larger model for E2. Google ran out of capacity for it, so E2 is incomplete.'],
                  [`Embedding model (${embed})`, 'Turns text into embeddings so the search can compare meanings (chapter 8).'],
                  ['Google Sheets', 'One shared spreadsheet that records every request and score, so anyone on the team can check any row.'],
                ].map(([t, d]) => (
                  <div key={String(t)} className="border-t border-rule pt-3"><dt className="font-medium">{t}</dt><dd className="mt-1 text-[0.92rem] text-soft">{d}</dd></div>
                ))}
              </dl>
            </Chapter>

            <Chapter n={6} id="documents" title="Preparing the documents" lead="We made one fixed copy of each report and used only that copy, for every test.">
              <P>We converted each report from the SEC&rsquo;s HTML into plain text, writing every table row on one line so tables still read as tables. Costco&rsquo;s text is {int(costco?.text_chars)} characters with {int(costco?.text_tables)} tables; Nike&rsquo;s is {int(nike?.text_chars)} characters with {int(nike?.text_tables)} tables.</P>
              <P>&ldquo;Fixed&rdquo; means nobody changes the files afterwards. To prove it, we saved a <Term k="fingerprint">fingerprint</Term> of each file. Before doing anything, WF-A recalculates the fingerprints and stops if even one character is different. If the text could change between tests, we couldn&rsquo;t tell whether a different answer came from the model or from the document.</P>
            </Chapter>

            <Chapter n={7} id="rag" title="Understanding RAG" lead={<><Term k="rag">RAG</Term> means: search first, then answer. Instead of reading the whole report, the model gets only the passages a search picked.</>}>
              <P>Like a student with a 200-page textbook who uses a smart index to find the eight sections that seem most related to the question, and reads only those. Step 1 is cutting the report into small passages, called <Term k="chunk">chunks</Term>, that overlap so nothing is lost at a cut:</P>
              <ChunkDemo text={demoText} />
              <P>That gave {counts.map((x) => `${int(x.n)} ${x.company}`).join(' and ')} chunks. Below is the full search on real data: pick any of our questions and step through how its passages were chosen, with the real saved scores. Pick <B>C03</B> and go to the last step to see the miss.</P>
              <RagWalkthrough data={buildRagData('C01')} />
              <div className="grid gap-6 lg:grid-cols-2" data-testid="rag-failures">
                <article className="panel p-5">
                  <p className="label">C03 &middot; a search miss</p>
                  <p className="mt-2 text-soft">The answer needs Costco&rsquo;s United States revenue from the segment table in Note 11. None of the 8 passages contained it:</p>
                  <div className="sheet fig mt-3 overflow-x-auto border-2 border-dashed border-[var(--bad-fill)] px-3 py-2 text-[0.7rem]" tabIndex={0}>
                    {missedRows.map((r, k) => <div key={k} className={r.includes('219,823') ? 'hl whitespace-pre' : 'whitespace-pre'}>{r}</div>)}
                  </div>
                  <p className="mt-3 text-soft">So the model said it couldn&rsquo;t find the figure, all three times. With the whole report or the hand-picked section it answered correctly every time.</p>
                </article>
                <article className="panel p-5">
                  <p className="label">N02 &middot; a labelling slip</p>
                  <p className="mt-2 text-soft">The search found every row of Nike&rsquo;s EBIT reconciliation. In attempt 2 every number was right, but two lines got the wrong accounting label:</p>
                  <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="N02 attempt 2">
                    <table className="table-set w-full text-[0.78rem]">
                      <caption className="sr-only">N02 attempt 2: figures and labels</caption>
                      <thead><tr><th scope="col" className="!text-left">Line</th><th scope="col">Figure</th><th scope="col">Label given</th></tr></thead>
                      <tbody>{n02Rows.map((r) => <tr key={r.label}><th scope="row" className="!whitespace-normal !text-left font-normal">{r.label}</th><td>{r.value.replace(' million', '')}</td><td className={r.ok ? 'text-good' : 'text-bad'}>{r.basis}{r.ok ? '' : ' (wrong)'}</td></tr>)}</tbody>
                    </table>
                  </div>
                  <p className="mt-3 text-soft">The search did its job; the model misread the accounting. That&rsquo;s a different problem with a different fix.</p>
                </article>
              </div>
            </Chapter>

            <Chapter n={8} id="embeddings" title="Embeddings and cosine similarity" lead={<>How does a computer decide that a passage &ldquo;looks related&rdquo; to a question? It turns both into numbers and compares the numbers.</>}>
              <P>An <Term k="embedding">embedding</Term> is a list of numbers that stands for what a piece of text means. Sentences about similar things get similar lists, even with different words. Try it with made-up three-number lists:</P>
              <EmbeddingDemo />
              <P>To compare two lists we used <Term k="cosine">cosine similarity</Term>. Picture each list as an arrow. If the arrows point the same way, the score is close to 1; at right angles it is 0. Turn the arrow and watch the score:</P>
              <CosineDemo />
              <P>Our search scored every chunk this way against the question, ranked them and kept the {rC01.top_k} highest per company. The scores of the kept chunks were close together (for C01, {rC01.chunks[0]?.score.toFixed(4)} down to {rC01.chunks[rC01.chunks.length - 1]?.score.toFixed(4)}). A high score means the passage <em>looks</em> related; it doesn&rsquo;t guarantee it contains the answer. For the maths, a similarity is <span className="fig">(q · c) / (|q| × |c|)</span>: multiply the two lists number by number, add up, and divide by their lengths.</P>
            </Chapter>

            <Chapter n={9} id="running" title="Running the experiment" lead="Three n8n workflows ran everything, one after the other. Each one does one job and passes its result to the next through Google Sheets.">
              <RunWorkflows cards={buildRunCards()} preview={{ fullPlan: c.planned_runs, mainRunCalls: c.planned_runs - MAIN_RUN_SKIPPED, skipped: MAIN_RUN_SKIPPED }} />
              <P>On 5 December 2026 we ran WF-A once, tested WF-B with one question (C01), then ran the full plan, and finally WF-C. The exact settings and the timeline are in <a className="link" href={`${REPO_URL}/blob/main/docs/EXPERIMENT_GUIDE.md`}>our experiment guide</a>.</P>
            </Chapter>

            <Chapter n={10} id="dry-runs" title="Dry runs and retries" lead="Three settings in WF-B kept the run safe and cheap to restart.">
              <ul className="grid max-w-[46rem] gap-3 text-soft">
                <li><B>dry_run</B>: when true, WF-B shows which requests it would make without sending them to Gemini. When false, it really sends them and records the answers.</li>
                <li><B>skip_completed</B>: when true, any run that already has a successful row is skipped, so restarting after a failure only sends what&rsquo;s left.</li>
                <li><B>max_model_calls</B>: a <Term k="cost-limit">cost limit</Term>. If the plan needs more calls than this, WF-B stops before the first one.</li>
                <li>The <Term k="access-token">access token</Term> is a temporary pass that lasts about an hour. When it expired mid-run, requests failed, so we pasted a new one and ran WF-B again.</li>
              </ul>
              <DryRunSim planned={c.planned_runs} mainRunDone={MAIN_RUN_SKIPPED} />
            </Chapter>

            <Chapter n={11} id="evaluating" title="Evaluating the answers" lead="Every answer had to come back in the same JSON format, so a program could check it figure by figure.">
              <P>Our scorer matches each figure to the reference answer by its <B>label, company and year</B> (never by the number, so a model can&rsquo;t get credit for the right number under the wrong name). Then it checks the <B>value</B> (within a small tolerance), the <B>unit</B> and the <B>accounting basis</B>. It also checks the model&rsquo;s decision to answer or not, and whether its quotes appear word for word in the report. Pick an answer:</P>
              <ScoringDemo outcomeLabels={OUTCOME_LABEL} />
              <P>For two questions (N01, X01) part of the answer is a written point, which code can&rsquo;t check. There, a second AI call, the <Term k="ai-judge">AI judge</Term>, compared the explanation with the points in our answer key: {metrics.pricing.judge_calls} calls in all. It never changed a number&rsquo;s score. A judge like this is useful, but before relying on it at a larger scale you&rsquo;d compare its decisions with people&rsquo;s labels.</P>
            </Chapter>

            <Chapter n={12} id="problems" title="Problems we ran into" lead="Things went wrong during the run. We kept a record of all of it.">
              <ul className="grid max-w-[46rem] gap-3 text-soft">
                <li><B>HTTP 401, expired token ({int(attempts['HTTP 401'])} requests).</B> The access token ran out in the middle of the run. We pasted a fresh one and ran WF-B again; finished runs were skipped.</li>
                <li><B>HTTP 429, no capacity ({int(attempts['HTTP 429'])} requests) and one HTTP 503.</B> Google had no capacity left for {argon}. We didn&rsquo;t switch models or pay for capacity, so E2 finished only 1 of 24 runs.</li>
                <li><B>Several tries for one run.</B> Every try is saved as a row, so one planned run could have several rows.</li>
                <li><B>Early test rows.</B> One row from our first pilot workflow had no run ID, and one test used different settings. Both were left out by rule.</li>
              </ul>
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="From sheet rows to final results">
                <table className="table-set max-w-[40rem] text-[0.88rem]" data-testid="cleanup-table">
                  <caption className="small mb-2 text-left">From {int(c.sheet_rows)} rows to one record per planned run</caption>
                  <tbody>
                    <tr><th scope="row" className="!whitespace-normal !text-left font-normal">Successful answers to planned runs (kept, scored)</th><td>{int(c.completed_runs)}</td></tr>
                    <tr><th scope="row" className="!whitespace-normal !text-left font-normal">Argon runs that never got an answer (kept as failed requests, not wrong answers)</th><td>{int(c.unresolved_api_failures)}</td></tr>
                    <tr><th scope="row" className="!whitespace-normal !text-left font-normal">Earlier failed tries of runs that later worked (kept as history)</th><td>{int(c.superseded_failed_attempts)}</td></tr>
                    <tr><th scope="row" className="!whitespace-normal !text-left font-normal">Early test rows (left out)</th><td>{int(c.excluded_legacy_no_run_id + c.excluded_pilot_settings)}</td></tr>
                    <tr className="hl"><th scope="row" className="!text-left font-medium">Rows in the sheet</th><td className="font-medium">{int(c.sheet_rows)}</td></tr>
                  </tbody>
                </table>
              </div>
              <P>So {c.completed_runs} + {c.unresolved_api_failures} = {c.canonical_runs} planned runs. Nothing was deleted, and a failed request is never counted as a wrong answer.</P>
            </Chapter>

            <Chapter n={13} id="results" title="Understanding the results" lead="Pick a measure. Each one is explained before the bars.">
              <MetricExplorer rows={metricRows} defs={metricDefs} />
              <ul className="grid max-w-[46rem] gap-3 text-soft">
                <li><B>No report (E0): {e.E0!.n_correct} of {e.E0!.n_completed}.</B> Without the report the model said it didn&rsquo;t know, instead of making numbers up. Its one &ldquo;correct&rdquo; was declining C04, the question with no answer.</li>
                <li><B>Entire report (E1): {e.E1!.n_correct} of {e.E1!.n_completed}.</B> With everything in front of it, the model found every answer, but it read about {int(e.E1!.mean_input_tokens)} tokens per test.</li>
                <li><B>RAG (E3): {e.E3!.n_correct} of {e.E3!.n_completed} ({pct(e.E3!.accuracy)}).</B> About {Math.round((cmp.e3_vs_e1_input_token_reduction ?? 0) * 100)}% fewer input tokens and an estimated {Math.round((cmp.e3_vs_e1_cost_per_call_reduction ?? 0) * 100)}% cheaper per test than E1, but it missed C03 three times and slipped once on N02.</li>
                <li><B>Hand-picked section (E4): {e.E4!.n_correct} of {e.E4!.n_completed}.</B> Perfect and cheapest, but only because we already knew where the answer was. It shows what a perfect search would achieve.</li>
              </ul>
              <p><Go href="/results/">See every result in detail</Go></p>
            </Chapter>

            <Chapter n={14} id="business" title="Business implications" lead="What a team using AI on financial reports could take from this. These are recommendations based on our results, not strategies we tested.">
              <ul className="grid gap-px overflow-hidden rounded-md border border-rule bg-[var(--line)] sm:grid-cols-2">
                {[
                  ['When a wrong figure is costly', 'Give the model the whole report, or many more passages. In our test that was right every time, at about ' + usd(e.E1!.est_cost_per_call_usd, 3) + ' per question.'],
                  ['When volume is high', 'RAG can cut cost and waiting time a lot, but test first that the search finds the tables your questions need. A missed table can cost more than the tokens saved.'],
                  ['Always ask for evidence', 'Make the model quote the lines it used, so a person can check the number in seconds.'],
                  ['Treat “I can’t find it” as a signal', 'A refusal is safer than a guess. Send it to a person, or retry with the whole report.'],
                  ['Check the accounting label', 'The right number with the wrong label (GAAP or non-GAAP) can still mislead a comparison.'],
                  ['Keep a person in the loop', 'For figures that feed a decision, a person should review the answer and its evidence.'],
                ].map(([t, d]) => <li key={t} className="bg-surface p-5"><p className="font-medium">{t}</p><p className="mt-2 text-[0.92rem] text-soft">{d}</p></li>)}
              </ul>
            </Chapter>

            <Chapter n={15} id="limitations" title="Limitations" lead="What our results can and can’t tell you.">
              <ul className="grid max-w-[46rem] list-disc gap-2 pl-5 text-soft">
                <li><B>Eight questions, two companies.</B> One question moves an accuracy figure by 12.5 points, so treat the percentages as rough.</li>
                <li><B>The larger-model comparison is incomplete.</B> {argon} finished 1 of 24 runs, so we can&rsquo;t say whether a bigger model helps.</li>
                <li><B>One search setting.</B> {int(rC01.chunk_size)}-character chunks and the top {rC01.top_k}. Other settings could change the C03 result.</li>
                <li><B>One model on one day.</B> Results could differ with other models or later versions.</li>
                <li><B>Costs are estimates</B> from token counts and Google&rsquo;s list prices, not invoices.</li>
              </ul>
            </Chapter>

            <section id="study" className="scroll-mt-20 border-t border-rule pt-14" aria-labelledby="study-h" data-testid="study">
              <Label>Study mode</Label>
              <h2 id="study-h" className="display-m mt-3">{QA.length} questions to test yourself</h2>
              <p className="lede mt-4 max-w-[46rem]">Try to answer each one out loud, then open it to check.</p>
              <ol className="mt-8 grid gap-2">
                {QA.map(([q, a], i) => (
                  <li key={q}>
                    <details className="group rounded-md border border-rule px-4 py-3 open:bg-surface-2" data-testid="qa-item">
                      <summary className="flex cursor-pointer items-start gap-3 font-medium"><span className="fig text-[0.8rem] text-signal">{String(i + 1).padStart(2, '0')}</span><span>{q}</span></summary>
                      <p className="mt-3 pl-8 text-soft">{a}</p>
                    </details>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}

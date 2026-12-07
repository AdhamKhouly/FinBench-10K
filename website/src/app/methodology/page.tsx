import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import artifactsJson from '@/data/artifacts.json';
import retrievalChunks from '@/data/retrieval_chunks.json';
import { Advanced } from '@/components/Advanced';
import { ArchitectureExplorer, type ArchEdge, type ArchNode, type ArchStep } from '@/components/ArchitectureExplorer';
import { Chip, Go, Label } from '@/components/ds';
import { GUIDE_URL, ProjectSteps, STEPS_DOC_URL, type ProjectStep } from '@/components/how/ProjectSteps';
import { RagWalkthrough, type RagData, type RagQuestion } from '@/components/how/RagWalkthrough';
import { RunWorkflows, type RunCard } from '@/components/how/RunWorkflows';
import workflowSettings from '@/data/workflow_settings.json';
import { BrandMark, Icon, type IconName } from '@/components/icons';
import { OutcomeBadge } from '@/components/OutcomeBadge';
import { Photo } from '@/components/Photo';
import { PipelineStepper, type Band, type Stage } from '@/components/PipelineStepper';
import { Term } from '@/components/Term';
import { CATEGORY_LABEL, MODEL_LABEL, OUTCOME_LABEL, QUESTION_SHORT, SOURCE_KEY, downloads, filings, metrics, parseAnswer, workflowDiagrams, workflows } from '@/lib/data';
import { int, longDate, unitValue, usd } from '@/lib/format';
import { findRun } from '@/lib/runs';

export const metadata: Metadata = {
  title: 'How it works',
  description: 'How we built the FinBench-10K benchmark: saved copies of two annual reports, three n8n workflows, Gemini on Google Vertex AI, a shared Google Sheets log, retrieval (RAG) step by step, and the automated scoring system.',
  alternates: { canonical: '/methodology' },
};

interface Field { name: string; type: string; required: boolean; enum: string[] | null; nullable: boolean; description: string | null }
interface Artifacts {
  answer_prompt?: { version: string; file: string; system: string[]; user: string[] };
  judge_prompt?: { version: string; file: string; opening: string[]; sections: string[] };
  answer_schema?: { version: string; file: string; fields: Field[] };
  judge_schema?: { file: string; fields: Field[] };
  rebuild?: { file: string; doc: string[] } | null;
}
const artifacts = artifactsJson as Artifacts;
interface ChunkText { rank: number; id: string; lines: string; score: number; text: string }
const chunkTexts = retrievalChunks as unknown as { chunks: Record<string, ChunkText[]>; missed: { source: string; start: number; end: number; text: string } };

const TYPE_LABEL: Record<string, string> = {
  manualTrigger: 'start button', set: 'settings', httpRequest: 'web request', code: 'code', googleSheets: 'spreadsheet',
  filter: 'filter', splitInBatches: 'loop', wait: 'wait', convertToFile: 'file', if: 'condition', merge: 'merge',
};

/* ---------------------------------------------------------------- small pieces for the inspector */
function Facts({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl className="border-t border-rule">
      {rows.map(([k, v], i) => (
        <div key={i} className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-x-4 border-b border-rule py-2 text-[0.82rem]">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 break-words text-fg">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
function Excerpt({ title, lines, file }: { title: string; lines: string[]; file?: string }) {
  return (
    <figure className="mt-5">
      <figcaption className="label flex flex-wrap justify-between gap-2"><span>{title}</span>{file ? <span className="normal-case tracking-normal">{file}</span> : null}</figcaption>
      <pre className="sheet fig mt-2 max-h-72 overflow-auto whitespace-pre-wrap px-3.5 py-3 text-[0.7rem] leading-relaxed" tabIndex={0}>{lines.join('\n')}</pre>
    </figure>
  );
}
function Para({ children }: { children: ReactNode }) {
  return <p className="mb-4 text-[0.9rem] text-soft">{children}</p>;
}
function H({ children }: { children: ReactNode }) {
  return <h4 className="label mb-2 mt-6">{children}</h4>;
}
function Path({ children }: { children: ReactNode }) {
  return <code className="fig break-words text-[0.8em] text-soft">{children}</code>;
}

export default function MethodologyPage() {
  const r = metrics.retrieval.C01;
  const c = metrics.counts;
  const prices = metrics.pricing.prices;
  const flash = MODEL_LABEL['gemini-3.8-flash'] ?? 'gemini-3.8-flash';
  const argon = MODEL_LABEL['gemini-4-argon'] ?? 'gemini-4-argon';
  const embed = r?.method.split(':')[1] ?? '';
  const judgeModel = MODEL_LABEL[(metrics.judge.match(/\(([^,)]+)/) ?? [])[1] ?? ''] ?? flash;
  const judgeVersion = metrics.judge.split(' ')[0] ?? '';
  const promptVersion = artifacts.answer_prompt?.version ?? 'ANS_v2';
  const schemaVersion = artifacts.answer_schema?.version ?? 'ANSWER_SCHEMA_v2';
  const settings = metrics.official_settings;
  const maxOut = Number((settings.match(/m(\d+)/) ?? [])[1] ?? 0);
  const thinking = (settings.match(/th([A-Z]+)/) ?? [])[1] ?? '';
  const wf = (id: string) => workflows.find((w) => w.id === id);
  const named = (id: string, ...names: string[]) => names.filter((n) => wf(id)?.nodes.some((x) => x.name === n));
  const attempts: Record<string, number> = {};
  for (const e of Object.values(metrics.reliability)) for (const [k, v] of Object.entries(e.attempts_by_result)) attempts[k] = (attempts[k] ?? 0) + v;
  const failedAttempts = Object.entries(attempts).filter(([k]) => k !== 'OK').reduce((s, [, v]) => s + v, 0);
  const totalOutcome = (k: string) => Object.values(metrics.by_experiment).reduce((s, e) => s + (e.outcomes[k] ?? 0), 0);
  const sheetSaves = workflows.flatMap((w) => w.nodes.filter((n) => n.type === 'googleSheets' && /^Save /.test(n.name)).map((n) => `${w.id}: ${n.name.replace(/^Save /, '')}`));
  const answerable = Object.values(metrics.questions).filter((q) => q.answerable).length;
  const counts = (r?.chunks_indexed ?? '').split(';').map((p) => p.trim().split(':')).map(([co, n]) => ({ company: co === 'costco' ? 'Costco' : co === 'nike' ? 'Nike' : (co ?? ''), n: Number(n) }));
  const nodeTotal = workflows.reduce((s, w) => s + w.node_count, 0);
  const meta = metrics as unknown as { git_commit_of_inputs: string; generated_from: string };

  /* ---------------------------------------------------------------- the RAG example (C03) and the N02 contrast */
  const rc = metrics.retrieval.C03!;
  const qC03 = metrics.questions.C03!;
  const c03Outcomes = rc.e3_outcomes;
  const n02 = metrics.retrieval.N02!;
  const n02Run = findRun('E3', 'N02', 2);
  const n02Answer = n02Run ? parseAnswer(n02Run) : null;
  const n02Status = (n02Run?.components_json ? JSON.parse(n02Run.components_json) : {}) as Record<string, string>;
  const n02StatusList = Object.values(n02Status);
  const missedRows = chunkTexts.missed.text.split('\n');
  const keyQuoteLabel = (q: string) => (q.includes('219,823') ? 'United States segment total revenue (Note 11)' : q.includes('303,154') ? 'Consolidated total revenue (income statement)' : q);
  const usValue = qC03.expected[0]?.value;
  const verdictFor = (qid: string, outcomes: string[], allFound: boolean | null): ReactNode => {
    if (qid === 'C03') return <p>The kept chunks had Costco&rsquo;s consolidated total revenue (on the income statement) but not the Note 11 segment table with the United States figure. The model said it couldn&rsquo;t find the figure and gave no number, all three times. It didn&rsquo;t guess. Because the report does contain the answer, declining counts as a miss: the search, not the model, was the weak link. With the whole report (E1) and with the hand-picked section (E4) the same model got it right in all three attempts.</p>;
    if (qid === 'N02') return <p>The search found every row of Nike&rsquo;s EBIT reconciliation, and every number was right in all three attempts. In attempt 2 the model labelled two GAAP lines as non-GAAP, so it was scored partially correct. That is a labelling slip, not a search miss.</p>;
    if (outcomes.every((o) => o === 'CORRECT_ABSTAIN')) return <p>The report doesn&rsquo;t disclose this figure, so there was nothing to find. The model said so in all three attempts, which is the right answer.</p>;
    if (outcomes.every((o) => o === 'CORRECT') && allFound === false) return <p>Not every line in our answer key was among the kept chunks, but they still held enough for a correct answer in all three attempts.</p>;
    if (outcomes.every((o) => o === 'CORRECT')) return <p>Every line the answer needs was among the kept chunks, and the model answered correctly in all three attempts.</p>;
    return <p>Outcomes of the three attempts are below.</p>;
  };
  const ragQuestions: RagQuestion[] = Object.keys(metrics.retrieval).map((qid) => {
    const rq = metrics.retrieval[qid]!;
    const qq = metrics.questions[qid]!;
    const e3 = findRun('E3', qid, 1);
    const e1 = findRun('E1', qid, 1);
    const scope = qq.company_scope === 'both' ? ['costco', 'nike'] : [qq.company_scope];
    return {
      qid,
      short: QUESTION_SHORT[qid] ?? qid,
      question: qq.question,
      companies: scope,
      ranked: (chunkTexts.chunks[qid] ?? []).map((x) => ({ rank: x.rank, id: x.id, lines: x.lines, score: x.score, text: x.text })),
      contextChars: rq.context_chars,
      tokens: { selected: e3?.input_tokens ?? 0, entire: e1?.input_tokens ?? 0 },
      keyQuotes: rq.key_quotes.map((k) => ({ label: qid === 'C03' ? keyQuoteLabel(k.quote) : 'Line from our answer key', quote: k.quote, found: k.in_retrieved_context })),
      outcomes: rq.e3_outcomes,
      outcomeLabels: OUTCOME_LABEL,
      answerText: (e3 ? parseAnswer(e3)?.answer_text : '') ?? '',
      verdict: verdictFor(qid, rq.e3_outcomes, rq.all_key_quotes_retrieved),
      missed: qid === 'C03' ? { label: 'Never retrieved: Note 11 segment table', start: chunkTexts.missed.start, end: chunkTexts.missed.end, rows: missedRows, highlight: usValue != null ? int(usValue) : '' } : undefined,
    };
  });
  const rag: RagData = {
    model: flash,
    embedModel: embed,
    chunkSize: rc.chunk_size,
    overlap: rc.chunk_overlap,
    topK: rc.top_k,
    counts: counts.map((x) => {
      const key = x.company.toLowerCase();
      const f = filings.find((y) => SOURCE_KEY[y.ticker] === key);
      return { key, company: x.company, n: x.n, chars: f?.text_chars ?? 0, tables: f?.text_tables ?? 0 };
    }),
    questions: ragQuestions,
    initial: 'C01',
  };
  const c03MaxLine = Math.max(...rc.chunks.map((x) => Number(x.lines.split('-')[1])));

  /* ---------------------------------------------------------------- how we ran it: the three workflow cards */
  const ws = workflowSettings as unknown as Record<string, { node: string; items: { name: string; type: string; value: string | number | boolean }[] }>;
  const runCards: RunCard[] = [
    {
      id: 'WF-A', title: 'Prepare the documents', icon: 'layers',
      input: <>The two saved reports, the {c.questions} questions and the file <Term k="fingerprint">fingerprints</Term>, loaded from GitHub at commit {meta.git_commit_of_inputs} (a fixed, saved version of our files).</>,
      inside: ['Check every file against its fingerprint; stop if anything changed', <>Cut the reports into {int(r?.chunk_size)}-character <Term key="c" k="chunk">chunks</Term></>, <>Turn every chunk and question into an <Term key="e" k="embedding">embedding</Term> ({embed})</>, <>Give every chunk a <Term key="s" k="cosine">cosine similarity</Term> score and keep the {r?.top_k} highest per company</>],
      output: 'The Retrieval Contexts tab in Google Sheets: one row per question with its chunks, scores and a fingerprint.',
      configured: `Embedding search with ${embed}, chunks of ${int(r?.chunk_size)} characters overlapping by ${r?.chunk_overlap}, top ${r?.top_k}. Run once, on 5 December 2026.`,
      next: 'WF-B reads the saved chunks for every E3 test, so all repeats see the same text.',
      node: ws['WF-A']?.node ?? '', settings: ws['WF-A']?.items ?? [],
    },
    {
      id: 'WF-B', title: 'Ask the AI', icon: 'sparkles',
      input: 'The questions, our instructions, the answer format and the context for each experiment. Never the answer key.',
      inside: [<>Build the plan: every experiment × question × repeat gets a <Term key="r" k="run-id">run ID</Term></>, <>Stop if the plan is bigger than the <Term key="l" k="cost-limit">cost limit</Term></>, `Send one request at a time to ${flash} (or ${argon} for E2)`, <>Check the reply is valid <Term key="j" k="json">JSON</Term> and save it as a row</>],
      output: <>The Benchmark Results tab: one row per request, with the answer, status, <Term k="token">tokens</Term> and response time ({c.sheet_rows} rows by the end).</>,
      configured: <>All five experiments on all {c.questions} questions, 3 repeats (1 for E0), <Term k="thinking-level">thinking level</Term> {thinking}, up to {int(maxOut)} output tokens. We tested one question first.</>,
      next: 'When every run has a row, WF-C scores them.',
      node: ws['WF-B']?.node ?? '', settings: ws['WF-B']?.items ?? [],
      used: { experiments: 'ALL', question_filter: 'ALL', dry_run: 'false for the live runs', max_model_calls: 'raised to cover the plan', pilot_mode: 'not recorded (no effect)' },
    },
    {
      id: 'WF-C', title: 'Check the answers', icon: 'list-checks',
      input: 'Every saved row, the answer key (only this workflow reads it), the reports and the earlier judge results.',
      inside: ['Keep one result per run ID: the successful try, or the last failure', 'Score every figure by code: value, unit, basis, company and year', <>Call the <Term key="aj" k="ai-judge">AI judge</Term> only for written points ({metrics.pricing.judge_calls} calls)</>, 'Work out accuracy, tokens, response time and estimated cost'],
      output: 'The Scored Results and Summary tabs, plus a Markdown report of the tables.',
      configured: `judge_mode = required, judge ${judgeModel}, at most 60 judge calls. Re-scoring later reuses the saved judge results, so it costs nothing.`,
      next: `We exported the sheet and rebuilt the ${c.canonical_runs} final records offline, with no API calls.`,
      node: ws['WF-C']?.node ?? '', settings: ws['WF-C']?.items ?? [],
    },
  ];
  // E1 C01 ×3 and E2 C01 repeat 1 were done before the main run (results/final/attempt_history.csv).
  const mainRunSkipped = 4;

  /* ---------------------------------------------------------------- the seven steps */
  const stages: Stage[] = [
    {
      title: 'Annual reports', short: 'Two Form 10-Ks from the SEC', who: 'Saved files', icon: 'file-text',
      body: (
        <>
          <p>We downloaded Costco&rsquo;s and Nike&rsquo;s fiscal 2026 <Term k="10-K">Form 10-K annual reports</Term> from the SEC&rsquo;s EDGAR database, converted them to plain text once and saved those copies. Every workflow reads exactly these files, so all {c.planned_runs} planned tests worked from the same text.</p>
        </>
      ),
    },
    {
      title: 'Prepare the data', short: 'Check the files, cut into chunks', who: 'WF-A in n8n', icon: 'layers',
      body: <p>Our first workflow checks that the saved reports and our {c.questions} questions haven&rsquo;t changed (using a fingerprint of each file), then cuts each report into {int(r?.chunk_size)}-character <Term k="chunk">chunks</Term> for the search step.</p>,
    },
    {
      title: 'Select information', short: `Pick the ${r?.top_k} closest chunks`, who: 'WF-A, with Vertex AI', icon: 'scan-search',
      body: <p>For the experiment that uses <Term k="rag">RAG</Term> (E3), the same workflow asks Google&rsquo;s embedding model which chunks are closest in meaning to each question and keeps the top {r?.top_k} per company. The other experiments send no text, the entire report, or a section we picked by hand. Below there is a full walkthrough of this step.</p>,
    },
    {
      title: 'Ask the AI', short: `One request per test to ${flash}`, who: 'WF-B in n8n, with Vertex AI', icon: 'sparkles',
      body: <p>The benchmark runner sends each test to {flash} through <Term k="vertex-ai">Vertex AI</Term>: the selected text, the question and the same fixed instructions every time. The model must reply in a fixed <Term k="json">JSON</Term> layout so a program can check it.</p>,
    },
    {
      title: 'Save responses', short: 'One row per request in the sheet', who: 'WF-B, into Google Sheets', icon: 'table-2',
      body: <p>Every request, whether it worked or not, is written as one row in our shared Google Sheet: the response, the time it took, the token counts and any error. A failed request is saved as a failure and retried later; it is never mistaken for a wrong answer.</p>,
    },
    {
      title: 'Check answers', short: 'Score against our answer key', who: 'WF-C in n8n', icon: 'list-checks',
      body: <p>The evaluation workflow reads the saved rows and our automated scoring system compares each figure with the <Term k="answer-key">answer key</Term>. For two questions that need a written explanation, an <Term k="ai-judge">AI judge</Term> checks the narrative points.</p>,
    },
    {
      title: 'Analyze results', short: 'Tables, charts and this site', who: 'WF-C and a rebuild script', icon: 'scale',
      body: <p>WF-C writes summary tables back to the sheet. We then exported the sheet and a Python script rebuilt every figure from that export without calling any model. The report, the slides and this website all read from that one results file.</p>,
    },
  ];
  const bands: Band[] = [
    { id: 'WF-A', name: 'Data preparation', from: 1, to: 2 },
    { id: 'WF-B', name: 'Benchmark runner', from: 3, to: 4 },
    { id: 'WF-C', name: 'Evaluation and analysis', from: 5, to: 6 },
  ];

  /* ---------------------------------------------------------------- the architecture explorer */
  const wfBody = (id: string, plain: string, does: string[], extra?: ReactNode) => {
    const w = wf(id);
    const diagram = workflowDiagrams.find((d) => d.id === id);
    const byType = Object.entries((w?.nodes ?? []).reduce<Record<string, number>>((acc, n) => ({ ...acc, [n.type]: (acc[n.type] ?? 0) + 1 }), {}));
    return (
      <>
        <Para>{plain}</Para>
        <ul className="grid gap-2 text-[0.86rem]">
          {does.map((d) => <li key={d} className="border-l-2 border-rule pl-3 text-soft">{d}</li>)}
        </ul>
        {extra}
        <H>{w?.node_count} nodes in {w?.file}</H>
        <p className="mb-2 text-[0.78rem] text-muted">{byType.map(([t, n]) => `${n} ${TYPE_LABEL[t] ?? t}`).join(', ')}</p>
        <ol className="border-t border-rule">
          {(w?.nodes ?? []).map((n, i) => (
            <li key={`${n.name}-${i}`} className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5 text-[0.8rem]">
              <span className="min-w-0 text-soft">{n.name}</span>
              <span className="fig shrink-0 text-[0.7rem] text-muted">{TYPE_LABEL[n.type] ?? n.type}</span>
            </li>
          ))}
        </ol>
        {diagram ? <p className="mt-4 text-[0.82rem]"><a className="link" href={diagram.href}>Every node and connection, as a picture</a> <span className="text-muted">(PNG drawn from the workflow file)</span></p> : null}
      </>
    );
  };

  const layers: [string, string, string][] = [
    ['Figures', 'automated', 'Each figure in the response is matched to the answer key by company, year, kind of unit and label, never by the number itself. Then it must have the right value (within a small tolerance), the right unit and the right accounting basis. A right number with the wrong basis does not count as correct.'],
    ['Company and period', 'automated', 'The answer must name the expected company and fiscal year. If not, it is a confident error whatever the numbers say.'],
    ['Knowing when not to answer', 'automated', 'On the question the report cannot answer, the model must decline and state no figure. On an answerable question, declining is a miss.'],
    ['Exact quotes', 'automated, reported separately', 'Each quote the model gives is searched for word for word in the report it names. This shows the quote exists, not that it supports the answer, and it does not change the outcome.'],
    ['Narrative points', 'AI judge', 'Two questions also need a statement (for example, that Nike reports no line called operating income). The judge checks for it; it never changes the score for the figures.'],
  ];
  const outcomeRules: [string, string][] = [
    ['CORRECT', 'Every expected figure right in value, unit and accounting basis; right company and period; narrative points confirmed where required.'],
    ['CORRECT_ABSTAIN', 'The question the report cannot answer: the model declined and stated no figure.'],
    ['PARTIAL', 'Some but not all expected figures fully right.'],
    ['FALSE_ABSTAIN', 'The report has the answer, but the model said it could not answer.'],
    ['CONFIDENT_ERROR', 'Stated wrong figures (or the wrong company or year) as if they were right, or answered the unanswerable question.'],
    ['EXEC_FAIL', 'The API request failed, so there is no answer to score. Not counted as a wrong answer.'],
  ];

  const nodes: ArchNode[] = [
    {
      id: 'filings', kind: 'Input', title: 'Saved annual reports', sub: `${filings.length} Form 10-Ks as plain text, with fingerprints`,
      body: (
        <>
          <Para>Two annual reports from SEC EDGAR, converted once to plain text and saved. Every workflow loads these exact files.</Para>
          {filings.map((f) => (
            <div key={f.ticker} className="mb-5">
              <p className="mb-2 font-medium">{f.company}</p>
              <Facts rows={[
                ['Fiscal year', `${f.fiscal_year}, ended ${longDate(f.period_end)}`],
                ['Filed', longDate(f.filing_date)],
                ['Text', `${int(f.text_chars)} characters, ${f.text_tables} tables, about ${int(f.approx_tokens)} tokens`],
                ['SHA-256 fingerprint', <span key="h" className="fig text-[0.72rem]">{f.text_sha256.slice(0, 16)}&hellip;</span>],
                ['Source', <a key="s" className="link" href={f.source_url} rel="noopener noreferrer">SEC EDGAR</a>],
              ]} />
            </div>
          ))}
          <Para>A manifest file (frozen/MANIFEST.json) records each file&rsquo;s fingerprint. WF-A checks the text it loads against it before cutting chunks.</Para>
          <Chip kind="measured" />
        </>
      ),
    },
    {
      id: 'questions', kind: 'Input', title: 'Questions and answer key', sub: `${c.questions} questions; the key never goes into a prompt`,
      body: (
        <>
          <Para>{c.questions} questions, {answerable} answerable from the report. One asks for a figure Costco doesn&rsquo;t disclose, so the right reply is to decline.</Para>
          <ol className="border-t border-rule">
            {Object.entries(metrics.questions).map(([q, v]) => (
              <li key={q} className="grid grid-cols-[2.4rem_minmax(0,1fr)] gap-x-2 border-b border-rule py-1.5 text-[0.8rem]">
                <span className="fig text-muted">{q}</span>
                <span className="text-soft">{QUESTION_SHORT[q]} <span className="text-muted">/ {CATEGORY_LABEL[v.category]}</span></span>
              </li>
            ))}
          </ol>
          <H>The answer key</H>
          <Para>For each question: the expected figures with unit and accounting basis, the lines of the report that support them, and any narrative points. Only WF-C reads it, so nothing from it can leak into the AI&rsquo;s prompt.</Para>
          <Facts rows={[['Checked by', 'tools/check_dataset.py and an audit against the reports and XBRL data'], ['Files', <span key="f" className="fig text-[0.72rem]">data/questions.csv, data/answer_key.csv</span>]]} />
          <p className="mt-4 text-[0.82rem]"><a className="link" href="/filings/">See each question on its page of the report</a></p>
        </>
      ),
    },
    {
      id: 'prompts', kind: 'Input', title: 'Instructions and response format', sub: `${promptVersion}, ${artifacts.judge_prompt?.version ?? 'JUDGE_v2'}, ${schemaVersion}`,
      body: (
        <>
          <Para>Versioned text files. The same instructions and response format go out with every test of every experiment; only the report text changes.</Para>
          {artifacts.answer_prompt ? (
            <>
              <Excerpt title={`${artifacts.answer_prompt.version}, system`} lines={artifacts.answer_prompt.system} file={artifacts.answer_prompt.file} />
              <Excerpt title={`${artifacts.answer_prompt.version}, user`} lines={artifacts.answer_prompt.user} />
            </>
          ) : null}
          {artifacts.answer_schema ? (
            <>
              <H>{artifacts.answer_schema.version}: the JSON layout every answer must follow</H>
              <ul className="border-t border-rule">
                {artifacts.answer_schema.fields.map((f) => (
                  <li key={f.name} className="border-b border-rule py-1.5 text-[0.78rem]">
                    <span className="fig text-fg">{f.name}</span> <span className="text-muted">{f.type}{f.nullable ? ', may be null' : ''}</span>
                    {f.enum ? <span className="fig mt-0.5 block break-words text-[0.68rem] text-soft">{f.enum.join(' | ')}</span> : null}
                  </li>
                ))}
              </ul>
              <Para><span className="mt-3 block">Sent with the request as the response schema, so the reply always has these fields. A reply in the correct response format earns nothing by itself.</span></Para>
            </>
          ) : null}
          {artifacts.judge_prompt ? (
            <>
              <Excerpt title={`${artifacts.judge_prompt.version}, opening`} lines={artifacts.judge_prompt.opening} file={artifacts.judge_prompt.file} />
              <p className="mt-2 text-[0.78rem] text-muted">The judge fills in: <span className="fig text-soft">{artifacts.judge_prompt.sections.join(', ')}</span>. Used only for the narrative points on two questions (and for refusals whose text holds a figure, which never happened).</p>
            </>
          ) : null}
        </>
      ),
    },
    {
      id: 'WF-A', kind: 'n8n workflow', title: 'WF-A Data preparation', sub: 'Checks the inputs, saves the selected sections for RAG', count: wf('WF-A')?.node_count, mark: 'n8n',
      body: wfBody('WF-A', 'Checks the inputs and saves what the search step will hand to the AI. We ran it once.', [
        'Loads the manifest, the questions and both reports, and checks each against its fingerprint.',
        `Cuts the reports into ${int(r?.chunk_size)}-character chunks with ${r?.chunk_overlap} characters of overlap (${counts.map((x) => `${x.company} ${int(x.n)}`).join(', ')}) and asks Vertex AI for an embedding of each chunk and question (${embed}).`,
        `Ranks the chunks, keeps the top ${r?.top_k} per company and saves that text to the sheet with a fingerprint. All three attempts at a question see the same text.`,
      ]),
    },
    {
      id: 'WF-B', kind: 'n8n workflow', title: 'WF-B Benchmark runner', sub: 'One AI request per test', count: wf('WF-B')?.node_count, mark: 'n8n',
      body: wfBody('WF-B', 'Runs any mix of experiments, questions and repeats, one request at a time. One runner covers every experiment through its settings; there is no copy per experiment.', [
        `Builds the plan from one settings node: ${c.planned_runs} tests (E0 once per question, E1 to E4 three times each).`,
        'Skips tests that already have an answer, so running it again retries only the failures. A dry run lists the plan without calling the AI.',
        'Calls Vertex AI, times the call, checks the reply has the correct response format and adds one row per request to the sheet.',
      ]),
    },
    {
      id: 'WF-C', kind: 'n8n workflow', title: 'WF-C Evaluation and analysis', sub: 'Scoring, then an AI judge for two questions', count: wf('WF-C')?.node_count, mark: 'n8n',
      body: wfBody(
        'WF-C',
        `Scores every saved response with the automated scoring system (${metrics.scorer}), calls the AI judge only where it must, gives each test one outcome and writes the summary tables.`,
        [
          'Scoring is separate from running, so the same saved answers can be scored again if the key or the rules change, without asking the AI again.',
          `The judge (${judgeVersion}) made ${metrics.pricing.judge_calls} calls on two questions.`,
        ],
        <>
          <H>What the scoring system checks</H>
          <ol className="border-t border-rule">
            {layers.map(([name, how, text]) => (
              <li key={name} className="border-b border-rule py-2 text-[0.8rem]">
                <p className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-medium text-fg">{name}</span><span className={`text-[0.72rem] ${how.startsWith('AI') ? 'text-signal' : 'text-muted'}`}>{how}</span></p>
                <p className="mt-0.5 text-soft">{text}</p>
              </li>
            ))}
          </ol>
          <H>Outcomes, all {c.canonical_runs} official test runs</H>
          <table className="table-set text-[0.78rem]">
            <caption className="sr-only">Outcomes, their rule and how many tests received each</caption>
            <thead><tr><th scope="col">Outcome</th><th scope="col">Tests</th></tr></thead>
            <tbody>
              {outcomeRules.map(([k, rule]) => (
                <tr key={k}>
                  <th scope="row" className="!whitespace-normal"><span className="font-medium">{OUTCOME_LABEL[k]}</span><span className="mt-0.5 block text-[0.72rem] text-muted">{rule}</span></th>
                  <td className="align-top">{totalOutcome(k)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[0.82rem]"><a className="link" href="/experiments/#bench">Watch a saved answer go through the checks</a></p>
        </>,
      ),
    },
    {
      id: 'vertex', kind: 'Google Cloud service', title: 'Vertex AI', sub: `${flash}; ${argon} for E2; ${embed}`, mark: 'googlecloud',
      body: (
        <>
          <Para>Google Cloud&rsquo;s service for calling AI models, used over the web by all three workflows. Nothing on this website calls it: every answer shown was recorded on {longDate(metrics.reliability.E1.first_attempt_utc.slice(0, 10))}.</Para>
          <Facts rows={[
            ['E0, E1, E3, E4', flash],
            ['E2', `${argon} (WF-B)`],
            ['Embeddings', `${embed} (WF-A, once)`],
            ['AI judge', `${judgeModel} (WF-C)`],
            ['Settings', `default temperature, up to ${int(maxOut)} output tokens, thinking level ${thinking}`],
          ]} />
          <H>Requests</H>
          <Facts rows={[
            ['Tests that returned an answer', `${c.completed_runs} (${c.completed_flash_runs} ${flash}, ${c.completed_argon_runs} ${argon})`],
            ['AI judge calls', metrics.pricing.judge_calls],
            ...Object.entries(attempts).map(([k, v]): [string, number] => [k === 'OK' ? 'Attempts that returned an answer' : `Attempts ending in ${k}`, v]),
          ]} />
          <Para><span className="mt-3 block">HTTP 401 meant our temporary access token had expired; we refreshed it and retried. Every HTTP 429 was a {argon} request: Google&rsquo;s <Term k="capacity-limit">capacity limit</Term>, not something we could fix.</span></Para>
          <H>List prices used for estimates, per million tokens</H>
          <Facts rows={Object.entries(prices).map(([m, p]): [string, string] => [MODEL_LABEL[m] ?? m, `$${p.input_per_mtok} input, $${p.cached_input_per_mtok} cached, $${p.output_per_mtok} output`])} />
          <p className="mt-3"><Chip kind="measured" /></p>
        </>
      ),
    },
    {
      id: 'sheet', kind: 'Google service', title: 'Google Sheets log', sub: `${c.sheet_rows} rows when exported; one row per request`, mark: 'googlesheets',
      body: (
        <>
          <Para>Where one workflow hands work to the next. Every request, successful or not, is added as one row with its status, token counts and response time.</Para>
          <H>Tabs the workflows write</H>
          <ul className="border-t border-rule">
            {sheetSaves.map((t) => <li key={t} className="fig border-b border-rule py-1.5 text-[0.76rem] text-soft">{t}</li>)}
          </ul>
          <H>From {c.sheet_rows} rows to {c.canonical_runs} official test runs</H>
          <Facts rows={[
            [c.completed_runs, 'Successful attempts of planned tests: the one row we score for each test.'],
            [c.unresolved_api_failures, 'Last failed attempt of the larger-model tests that never succeeded: kept as failed requests.'],
            [c.superseded_failed_attempts, 'Earlier failed attempts of tests that were retried: kept in the history, not scored.'],
            [c.excluded_legacy_no_run_id, 'Early trial row with no run ID: left out.'],
            [c.excluded_pilot_settings, 'Early trial with different settings: left out.'],
          ].map(([n, t]): [ReactNode, ReactNode] => [<span key="n" className="numeral text-[1.4rem] text-fg">{n}</span>, t])} />
          <Para><span className="mt-3 block">We exported the sheet before changing anything. The site never links to the live sheet.</span></Para>
        </>
      ),
    },
    {
      id: 'rebuild', kind: 'Offline', title: 'Rebuild script', sub: artifacts.rebuild?.file ?? 'tools/build_final_results.py',
      body: (
        <>
          <Para>Rebuilds every published number from the saved export of the sheet. No network call, no AI call.</Para>
          {artifacts.rebuild ? <Excerpt title="What the script says it does" lines={artifacts.rebuild.doc} file={artifacts.rebuild.file} /> : null}
          <H>Run it</H>
          <pre className="sheet fig overflow-x-auto px-3.5 py-2.5 text-[0.75rem]" tabIndex={0}><code>python3 tools/build_final_results.py</code></pre>
          <p className="mt-3 text-[0.82rem]"><a className="link" href="/resources/#reproduce">All the commands to reproduce our results</a></p>
        </>
      ),
    },
    {
      id: 'outputs', kind: 'Output', title: 'Results files', sub: 'metrics.json, report, memo, slides, this site',
      body: (
        <>
          <Para>One file, results/final/metrics.json, holds every headline figure. The report, the decision memo, the slides and this website all read from it.</Para>
          <Facts rows={[
            ['Planned tests', c.planned_runs],
            ['Completed', `${c.completed_runs} of ${c.planned_runs}`],
            ['Estimated cost, benchmark requests', `about ${usd(metrics.pricing.benchmark_est_cost_total_usd, 2)}`],
            ['Estimated cost, AI judge', `about ${usd(metrics.pricing.judge_est_cost_total_usd, 2)}`],
          ]} />
          {downloads.length ? (
            <>
              <H>Documents</H>
              <ul className="border-t border-rule">
                {downloads.map((d) => <li key={d.key} className="border-b border-rule py-1.5 text-[0.82rem]"><a className="link" href={d.href} download>{d.label}</a></li>)}
              </ul>
            </>
          ) : null}
          <p className="mt-4 text-[0.82rem]"><a className="link" href="/results/">Read the results</a></p>
        </>
      ),
    },
  ];

  const e = (id: string, from: ArchEdge['from'], to: ArchEdge['to'], label: string, beam = false): ArchEdge => ({ id, from, to, label, beam });
  const edges: ArchEdge[] = [
    e('f-A', 'filings', 'WF-A', 'report text'), e('f-B', 'filings', 'WF-B', 'report text'), e('f-C', 'filings', 'WF-C', 'report text, to check quotes'),
    e('q-A', 'questions', 'WF-A', 'questions'), e('q-B', 'questions', 'WF-B', 'questions'), e('q-C', 'questions', 'WF-C', 'answer key'),
    e('p-B', 'prompts', 'WF-B', `${promptVersion} and the response format`), e('p-C', 'prompts', 'WF-C', 'judge instructions and format'),
    e('A-v', 'WF-A', 'vertex', 'chunks and questions to embed', true), e('v-A', 'vertex', 'WF-A', 'embeddings', true),
    e('B-v', 'WF-B', 'vertex', 'one request per test', true), e('v-B', 'vertex', 'WF-B', 'the response', true),
    e('C-v', 'WF-C', 'vertex', 'judge requests', true), e('v-C', 'vertex', 'WF-C', 'judge verdicts', true),
    e('A-s', 'WF-A', 'sheet', 'selected chunks per question', true), e('s-B', 'sheet', 'WF-B', 'selected chunks and finished tests', true), e('B-s', 'WF-B', 'sheet', 'one row per request', true),
    e('s-C', 'sheet', 'WF-C', 'saved responses', true), e('C-s', 'WF-C', 'sheet', 'scores and summary tables', true),
    e('s-R', 'sheet', 'rebuild', 'exported copy of the sheet'), e('R-o', 'rebuild', 'outputs', 'metrics.json'),
  ];
  const steps: ArchStep[] = [
    {
      title: 'Prepare the data', workflow: 'WF-A', edges: ['f-A', 'q-A', 'A-v', 'v-A', 'A-s'],
      text: `WF-A checks the saved reports against their fingerprints, cuts them into chunks and asks Vertex AI for an embedding of every chunk and question. It keeps the top ${r?.top_k} chunks per company and saves them to the sheet. It runs once.`,
      nodes: named('WF-A', 'Verify Inputs & Chunk Filings', 'Embed Texts (Vertex AI)', 'Rank & Freeze Retrieval Contexts', 'Save Retrieval Contexts'),
    },
    {
      title: 'Plan the tests', workflow: 'WF-B', edges: ['q-B', 's-B'],
      text: `WF-B reads the saved chunks and the results already in the sheet, then builds the plan: ${c.planned_runs} tests in all. A test that already has an answer is skipped, so running it again retries only the failures.`,
      nodes: named('WF-B', 'Read Retrieval Contexts', 'Read Existing Results', 'Build Run Plan'),
    },
    {
      title: 'Ask the AI', workflow: 'WF-B', edges: ['f-B', 'p-B', 'B-v', 'v-B'],
      text: `One request per test goes to Vertex AI with the report text, the question and the fixed instructions. The call is timed and the reply is checked for the correct response format. ${c.completed_runs} of the ${c.planned_runs} planned tests returned an answer.`,
      nodes: named('WF-B', 'Loop Over Runs', 'Start Timer', 'Call Vertex AI', 'Parse & Validate Response'),
    },
    {
      title: 'Save responses', workflow: 'WF-B', edges: ['B-s'],
      text: 'Every request, successful or not, is added to the sheet as one row with its status, token counts and response time. A failed request is saved as a failure, never as a wrong answer.',
      nodes: named('WF-B', 'Save Benchmark Results', 'Wait', 'Run Summary'),
    },
    {
      title: 'Check answers', workflow: 'WF-C', edges: ['f-C', 'q-C', 'p-C', 's-C', 'C-v', 'v-C'],
      text: `WF-C reads the saved rows and scores each one against the answer key. It calls the AI judge only where the key lists narrative points (${metrics.pricing.judge_calls} calls).`,
      nodes: named('WF-C', 'Read Benchmark Results', 'Score Runs', 'Call Judge (Vertex AI)'),
    },
    {
      title: 'Analyze results', workflow: 'WF-C, then the rebuild script', edges: ['C-s', 's-R', 'R-o'],
      text: 'WF-C writes the scores and summary tables back to the sheet. We exported the sheet, and the rebuild script recomputed every figure from that copy into metrics.json, which the report, the slides and this site read.',
      nodes: named('WF-C', 'Save Scored Results', 'Save Summary'),
    },
  ];

  const defs: [string, ReactNode][] = [
    ['Completed test', 'The API returned a response. A failed request is not a wrong answer and is left out of the quality measures.'],
    ['Accuracy', 'Share of completed tests scored correct, including correctly saying the answer wasn\'t in the report.'],
    ['Numeric accuracy', 'Share of completed tests on answerable questions where every expected figure was right.'],
    ['Confident error', 'The model said the question was answerable and got the figures (or company or year) wrong, or answered the question that has no answer. Partially correct answers are counted separately.'],
    ['Knowing when not to answer', 'Share of answers whose "can this be answered?" flag matched the answer key.'],
    ['Exact quotes', 'Among answers that quote the report at least once, the share whose every quote is found word for word in the report it names. Answers with no quote are counted separately.'],
    ['Correct response format', 'Share of completed tests whose reply had every required JSON field. Measured, but it earns no credit on its own.'],
    ['Consistency', 'Share of questions with two or more completed attempts that got the same outcome and the same figures every time.'],
    ['Response time', 'From sending the request to receiving the full reply, as timed by WF-B. We report the median and the 90th percentile.'],
    ['Estimated cost per response', `Tokens times Google's list price; thinking tokens billed as output. ${flash}: $${prices['gemini-3.8-flash']?.input_per_mtok} input, $${prices['gemini-3.8-flash']?.cached_input_per_mtok} cached input, $${prices['gemini-3.8-flash']?.output_per_mtok} output per million tokens. Estimates, not invoices.`],
    ['Retrieval hit (strict)', 'Every line of the report the answer key cites for a question is among the selected chunks.'],
  ];

  const tools: { mark: 'n8n' | 'googlecloud' | 'googlesheets'; name: ReactNode; role: string; body: ReactNode; facts: [string, ReactNode][] }[] = [
    {
      mark: 'n8n', name: <Term k="n8n">n8n</Term>, role: 'Runs every step',
      body: <>An open-source tool where you build an automated process by connecting boxes (called nodes) on a canvas. We built the whole benchmark as three n8n workflows, so every step runs the same way each time and anyone on the team can open it and see what happens.</>,
      facts: workflows.map((w): [string, ReactNode] => [w.id, <>{w.name.replace(`${w.id} `, '')} <span className="fig text-muted">/ {w.node_count} nodes</span></>]),
    },
    {
      mark: 'googlecloud', name: <Term k="vertex-ai">Vertex AI</Term>, role: 'Calls the AI models',
      body: <>Google Cloud&rsquo;s service for using AI models. Our workflows send it requests over the web. It ran {flash} (the model we tested and the AI judge) and Google&rsquo;s embedding model, {embed}, which turns text into numbers for the search step.</>,
      facts: [['Model under test', flash], ['Search (embeddings)', embed], ['Larger model (E2)', `${argon}, not completed`]],
    },
    {
      mark: 'googlesheets', name: <Term k="google-sheets">Google Sheets</Term>, role: 'The shared log',
      body: <>One spreadsheet that every workflow writes to and reads from. WF-B adds a row for every request, WF-C reads those rows and writes its scores next to them. We chose it because the whole team could open it, filter it and check any single answer without special software.</>,
      facts: [['Rows when exported', int(c.sheet_rows)], ['Tabs written', `${sheetSaves.length}`], ['Official test runs', `${c.canonical_runs}`]],
    },
  ];

  const checks: { icon: IconName; title: string; text: ReactNode }[] = [
    { icon: 'hash', title: 'Value', text: 'The number matches the answer key, within a small tolerance for rounding.' },
    { icon: 'ruler', title: 'Unit', text: 'Millions of dollars, a percentage, and so on, exactly as expected.' },
    { icon: 'tag', title: 'Accounting basis', text: <><Term k="gaap">GAAP</Term>, non-GAAP or the company&rsquo;s own measure, as the report labels it.</> },
    { icon: 'building-2', title: 'Company and period', text: 'The right company and the right fiscal year.' },
  ];
  const n02Rows = (n02Answer?.values ?? []).map((v, k) => ({ label: v.label, value: unitValue(v.value, v.unit), basis: v.basis ?? '', status: n02StatusList[k] ?? '' }));
  const sources: [string, string][] = [
    ['Workflow exports (sanitised)', 'workflows/WF-A-data-preparation.json, WF-B-benchmark-runner.json, WF-C-evaluation-analysis.json'],
    ['Code inside the workflows', 'workflows/src/*.js (scorer.js, c_score.js, c_finalize.js)'],
    ['Answer instructions', artifacts.answer_prompt?.file ?? 'prompts/answer_v2.txt'],
    ['Response format', artifacts.answer_schema?.file ?? 'schema/answer_schema_v2.json'],
    ['AI judge instructions', artifacts.judge_prompt?.file ?? 'prompts/judge_v2.txt'],
    ['Scoring rules', 'planning/scoring_spec.md, tools/reference_scorer.py'],
    ['Saved reports and fingerprints', 'frozen/MANIFEST.json'],
    ['Questions and answer key', 'data/questions.csv, data/answer_key.csv'],
    ['Sheet export and attempt history', `${meta.generated_from.split(' ')[0]}, results/final/attempt_history.csv`],
    ['Rebuild script', artifacts.rebuild?.file ?? 'tools/build_final_results.py'],
  ];

  /* ---------------------------------------------------------------- the whole project, in order */
  const costco = filings.find((f) => /costco/i.test(f.company));
  const nike = filings.find((f) => /nike/i.test(f.company));
  const projectSteps: ProjectStep[] = [
    { title: 'Plan the study', when: 'November 2026', tool: 'Planning document', output: 'Research question, experiments, scoring plan',
      body: <>We fixed the question, the five experiments, the metrics and the rules for scoring before building anything, so the results could not shape the rules.</> },
    { title: 'Test the idea on a small scale', when: '16 November', tool: 'Python, n8n', output: 'workflows/WF-B-pilot-working.json',
      body: <>A first download and text conversion of both reports, a first JSON response format and a single-question n8n workflow.</> },
    { title: 'Download the two annual reports', when: '2 December', tool: 'SEC EDGAR (sec.gov)', output: 'frozen/*.htm, frozen/*_facts.json',
      body: <>The original HTML of the fiscal 2026 <Term k="10-K">Form 10-K</Term> of Costco{costco ? ` (filed ${longDate(costco.filing_date)})` : ''} and Nike{nike ? ` (filed ${longDate(nike.filing_date)})` : ''}, plus the SEC&rsquo;s structured figures for cross-checking.</> },
    { title: 'Convert them to text and fingerprint them', when: '2 December', tool: 'Python (prep_filings.py)', output: 'frozen/*.txt, frozen/MANIFEST.json',
      body: <>Tables become one line per row so the AI can read them. A <Term k="sha-256">SHA-256</Term> fingerprint of every file lets each workflow confirm it reads exactly the same text.</> },
    { title: 'Write the questions and the answer key', when: '2 December', tool: 'The reports, Python checks', output: 'data/questions.csv, data/answer_key.csv',
      body: <>{c.questions} questions, one of them unanswerable on purpose. For every expected figure: value, unit, accounting basis, tolerance and the exact quote that proves it.</> },
    { title: 'Fix the scoring rules and pin the inputs', when: '2 December', tool: 'Python, GitHub', output: `planning/scoring_spec.md, commit ${meta.git_commit_of_inputs}`,
      body: <>Instructions, JSON response format and scoring rules, tested on 55 hand-written answers. Every input is pinned to one git commit that the workflows download from.</> },
    { title: 'Set up Google Cloud, Sheets and n8n', tool: 'Vertex AI, Google Sheets, n8n', output: 'Two n8n credentials, one results spreadsheet',
      body: <>Access to Gemini and the embedding model on <Term k="vertex-ai">Vertex AI</Term>, and one shared spreadsheet as the record of every request.</> },
    { title: 'Build WF-A: data preparation and RAG', tool: `n8n, ${wf('WF-A')?.node_count ?? ''} nodes`, output: 'workflows/WF-A-data-preparation.json',
      body: <>Checks the reports against their fingerprints, cuts them into <Term k="chunk">chunks</Term>, finds the most similar ones for each question and freezes them for E3.</> },
    { title: 'Build WF-B: the benchmark runner', tool: `n8n, ${wf('WF-B')?.node_count ?? ''} nodes`, output: 'workflows/WF-B-benchmark-runner.json',
      body: <>One settings node chooses experiments, questions and repeats. A dry-run preview and a cost limit come first; then one request at a time, each saved as a row.</> },
    { title: 'Run the tests', when: longDate('2026-12-05'), tool: 'n8n + Gemini on Vertex AI', output: `${c.sheet_rows} spreadsheet rows`,
      body: <>{c.planned_runs} planned tests, {c.completed_runs} completed. An expired access token was refreshed and the failed requests retried; the larger model hit Google&rsquo;s capacity limit, and we stopped there.</> },
    { title: 'Build WF-C: scoring and analysis', tool: `n8n, ${wf('WF-C')?.node_count ?? ''} nodes`, output: 'workflows/WF-C-evaluation-analysis.json',
      body: <>The only workflow that reads the answer key. Code scores every answer; an <Term k="ai-judge">AI judge</Term> checks the written explanations on two questions; summary tables follow.</> },
    { title: 'Export, clean, analyse and publish', tool: 'Python, Next.js', output: 'results/final/, report/, presentation/, this site',
      body: <>The spreadsheet export is rebuilt offline into {c.canonical_runs} official test runs, then analysed into the report, the memo, the slides and this website.</> },
  ];

  return (
    <>
      {/* ================================================================ night: intro */}
      <section className="night relative isolate overflow-hidden" aria-labelledby="method-h">
        <div className="absolute inset-y-0 right-0 -z-10 hidden w-[46%] lg:block" aria-hidden="true">
          <Photo name="n8n-benchmark-runner" alt="" fill className="photo-contain !rounded-none !bg-[#171717]" sizes="46vw" priority />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--color-night)_0%,transparent_16%)]" />
        </div>
        <div className="wrap grid-12 gap-y-8 pb-16 pt-14 lg:min-h-[34rem] lg:pb-24 lg:pt-24">
          <div className="lg:col-span-6 lg:self-center">
            <Label>How it works</Label>
            <h1 id="method-h" className="display-l mt-6">How we built the benchmark</h1>
            <p className="lede mt-7">
              We built the whole test as three automated workflows in <Term k="n8n">n8n</Term>. They send each question to Gemini through Google&rsquo;s <Term k="vertex-ai">Vertex AI</Term>, save every response in a shared Google Sheet, and score the answers against our answer key. This page walks through each step.
            </p>
            <p className="caption mt-10 hidden lg:block">Right: part of our benchmark runner workflow in n8n (a screenshot of our own editor). Each test goes through Start Timer, Call Vertex AI, Parse &amp; Validate Response and Save Benchmark Results.</p>
          </div>
          <figure className="lg:hidden">
            <Photo name="n8n-benchmark-runner" alt="Part of our benchmark runner workflow in the n8n editor: a loop that runs one request at a time through Start Timer, Call Vertex AI, Parse and Validate Response, Save Benchmark Results and Wait." ratio={1160 / 440} sizes="100vw" />
            <figcaption className="caption">Part of our benchmark runner workflow in n8n (a screenshot of our own editor).</figcaption>
          </figure>
        </div>
      </section>

      {/* ================================================================ night: the project step by step */}
      <section id="project-steps" className="night border-t border-rule section-pad" aria-labelledby="steps-h">
        <div className="wrap">
          <div className="grid-12 gap-y-5">
            <div className="lg:col-span-7">
              <Label n="01">The project</Label>
              <h2 id="steps-h" className="display-m mt-4">How we did the project, step by step</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">From choosing the question to publishing the results, in the order we did it. Dates come from our files.</p>
          </div>
          <div className="mt-12">
            <ProjectSteps steps={projectSteps} />
          </div>
          <p className="small mt-6">
            The full walkthrough, with what each step produced and how we checked it, is in{' '}
            <a className="underline underline-offset-4" href={STEPS_DOC_URL}>docs/HOW_WE_DID_IT.md</a> in our repository.
          </p>
        </div>
      </section>

      {/* ================================================================ paper: how we ran it */}
      <section id="how-we-ran-it" className="paper section-pad" aria-labelledby="ran-h">
        <div className="wrap">
          <div className="grid-12 gap-y-5">
            <div className="lg:col-span-7">
              <Label n="02">How we ran it</Label>
              <h2 id="ran-h" className="display-m mt-4">How We Ran It: three workflows, in order</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">Each workflow does one job and hands its result to the next through Google Sheets. Open a card to see the real settings from our exported files.</p>
          </div>
          <div className="mt-12">
            <RunWorkflows cards={runCards} preview={{ fullPlan: c.planned_runs, mainRunCalls: c.planned_runs - mainRunSkipped, skipped: mainRunSkipped }} />
          </div>
          <p className="small mt-6 max-w-[48rem]">
            This page describes the experiment we already ran; it doesn&rsquo;t run any model or hold any credential. The settings, example configurations and the run timeline are in{' '}
            <a className="underline underline-offset-4" href={GUIDE_URL}>docs/EXPERIMENT_GUIDE.md</a>.
          </p>
        </div>
      </section>

      {/* ================================================================ paper: the seven steps */}
      <section id="pipeline" className="paper border-t border-rule section-pad" aria-labelledby="pipe-h">
        <div className="wrap">
          <div className="grid-12 gap-y-5">
            <div className="lg:col-span-7">
              <Label n="03">The pipeline</Label>
              <h2 id="pipe-h" className="display-m mt-4">Seven steps from annual report to result</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">Every test went through the same seven steps. Pick a step, or let it play, to see what happens and which part of our setup does it.</p>
          </div>
          <div className="mt-12">
            <PipelineStepper stages={stages} bands={bands} />
          </div>
        </div>
      </section>

      {/* ================================================================ night: the three tools */}
      <section id="tools" className="night section-pad" aria-labelledby="tools-h">
        <div className="wrap">
          <div className="grid-12 gap-y-5">
            <div className="lg:col-span-7">
              <Label n="04">The tools</Label>
              <h2 id="tools-h" className="display-m mt-4">What n8n, Vertex AI and Google Sheets each do</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">We kept the setup small: one tool to run the steps, one service for the AI models, one spreadsheet as the shared record.</p>
          </div>
          <ul className="mt-12 grid gap-x-8 gap-y-10 md:grid-cols-3">
            {tools.map((t) => (
              <li key={t.mark} className="flex flex-col border-t border-[var(--line-strong)] pt-5">
                <p className="flex items-center gap-3">
                  <BrandMark name={t.mark} size={22} decorative className="text-soft" />
                  <span className="display-s">{t.name}</span>
                </p>
                <p className="label mt-3">{t.role}</p>
                <p className="mt-3 text-soft">{t.body}</p>
                <dl className="mt-5 border-t border-rule">
                  {t.facts.map(([k, v]) => (
                    <div key={k} className="flex items-baseline justify-between gap-3 border-b border-rule py-2 text-[0.85rem]">
                      <dt className="fig text-muted">{k}</dt>
                      <dd className="text-right text-fg">{v}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
          <p className="small mt-8">n8n, Google Cloud and Google Sheets are trademarks of their owners; the logos only name the tools we used.</p>
        </div>
      </section>

      {/* ================================================================ night: the architecture */}
      <section id="architecture" className="night border-t border-rule pb-24 pt-14 lg:pt-20" aria-labelledby="arch-h">
        <div className="wrap">
          <div className="grid-12 gap-y-5">
            <div className="lg:col-span-7">
              <Label n="05">How data moves</Label>
              <h2 id="arch-h" className="display-m mt-4">How the workflows pass data between the systems</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">Choose a step to watch the data travel along each hand-off. Click any box to open the real file or settings behind it.</p>
          </div>
          <div className="mt-10">
            <ArchitectureExplorer
              nodes={nodes}
              edges={edges}
              steps={steps}
              note={<>Node counts, node names, instructions and response format fields are read from our files. The layout and the moving dot are drawn for this page; this is not a screenshot of the n8n editor.</>}
            />
          </div>
        </div>
      </section>

      {/* ================================================================ paper: RAG */}
      <section id="rag" className="paper section-pad" aria-labelledby="rag-h">
        <div className="wrap">
          <div className="grid-12 gap-y-5">
            <div className="lg:col-span-7">
              <Label n="06">Retrieval</Label>
              <h2 id="rag-h" className="display-m mt-4">How RAG picks the parts of the report the AI sees</h2>
            </div>
            <div className="lg:col-span-4 lg:col-start-9 lg:self-end">
              <p className="lede">
                In one experiment (E3) the AI didn&rsquo;t get the whole report, only the passages a search picked out: this is <Term k="rag">RAG</Term>. Here is how the search chose them, step by step, with our saved results. Start with <b className="font-medium text-fg">C01</b>, a hit, then pick <b className="font-medium text-fg">C03</b> to see the miss.
              </p>
            </div>
          </div>
          <div className="mt-12">
            <RagWalkthrough data={rag} />
          </div>

          <Advanced title="All nine steps as text" hint="The same walkthrough without the visuals" className="mt-12">
            <ol className="grid max-w-[46rem] list-decimal gap-3 pl-5 text-soft">
              <li>We start from our saved plain-text copies of the two annual reports.</li>
              <li>Each report is cut into chunks of at most {int(rc.chunk_size)} characters that overlap by up to {rc.chunk_overlap}, cutting only between lines: {counts.map((x) => `${int(x.n)} for ${x.company}`).join(' and ')}.</li>
              <li>{embed} on Vertex AI turns every chunk into an embedding, a list of 768 numbers that stands for its meaning.</li>
              <li>The question is turned into an embedding the same way. The search never sees the answer key.</li>
              <li>The question&rsquo;s embedding is compared with every chunk&rsquo;s using cosine similarity (scale both to length 1, multiply number by number, add up).</li>
              <li>The chunks are ranked from the highest score to the lowest, separately in each report.</li>
              <li>The top {rc.top_k} per company are kept ({rc.top_k} was a practical setting, not a tuned one). For C01 the scores ran from {r?.chunks[0]?.score.toFixed(4)} to {r?.chunks[r.chunks.length - 1]?.score.toFixed(4)}, and the income statement with the answer ranked 4th.</li>
              <li>The kept chunks are joined and sent to {flash} with the question and our fixed instructions. They were saved once, so all three attempts saw the same text.</li>
              <li>For C03 the {rc.top_k} chunks (scores {rc.chunks[0]?.score.toFixed(4)} to {rc.chunks[rc.chunks.length - 1]?.score.toFixed(4)}, lines {Math.min(...rc.chunks.map((x) => Number(x.lines.split('-')[0])))} to {int(c03MaxLine)}) missed Costco&rsquo;s segment table at lines {int(chunkTexts.missed.start)} to {int(chunkTexts.missed.end)}. In all three attempts the model said it couldn&rsquo;t find the figure; each was scored &ldquo;{OUTCOME_LABEL.FALSE_ABSTAIN}&rdquo;.</li>
            </ol>
          </Advanced>

          {/* ---------------------------------------------------------------- C03 vs N02 */}
          <div className="mt-20 grid-12 gap-y-5">
            <div className="lg:col-span-7">
              <h3 className="display-s">Two misses with different causes</h3>
              <p className="mt-3 max-w-[40rem] text-soft">
                RAG missed {metrics.by_experiment.E3.n_completed - metrics.by_experiment.E3.n_correct} of {metrics.by_experiment.E3.n_completed} tests. They look alike in a results table, but they went wrong in different places. No answer stated a wrong figure.
              </p>
            </div>
          </div>
          <div className="mt-8 grid gap-8 lg:grid-cols-2">
            <article className="panel p-5 sm:p-6" aria-labelledby="miss-c03">
              <p className="label">C03 / {QUESTION_SHORT.C03}</p>
              <h4 id="miss-c03" className="mt-2 text-[1.2rem] font-medium">The search missed the table</h4>
              <ul className="mt-4 grid gap-2 text-[0.9rem]">
                {rc.key_quotes.map((k) => (
                  <li key={k.quote} className="flex items-start gap-2.5">
                    <Icon name={k.in_retrieved_context ? 'circle-check' : 'x'} size={17} className={`mt-0.5 shrink-0 ${k.in_retrieved_context ? 'text-good' : 'text-bad'}`} />
                    <span>{k.in_retrieved_context ? 'Retrieved' : 'Not retrieved'}: {keyQuoteLabel(k.quote)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-soft">The {rc.top_k} chunks had Costco&rsquo;s total revenue but not the Note 11 segment table with the United States figure. The model said it couldn&rsquo;t find the figure and declined, all three times. It didn&rsquo;t guess.</p>
              <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[0.85rem]" aria-label="Outcomes of the three attempts">
                {c03Outcomes.map((o, k) => <li key={k} className="flex items-center gap-1.5"><span className="fig text-[0.72rem] text-muted">{k + 1}</span><OutcomeBadge outcome={o} /></li>)}
              </ul>
            </article>
            <article className="panel p-5 sm:p-6" aria-labelledby="miss-n02">
              <p className="label">N02 / {QUESTION_SHORT.N02}</p>
              <h4 id="miss-n02" className="mt-2 text-[1.2rem] font-medium">The search worked; one label slipped</h4>
              <p className="mt-4 text-soft">
                All {n02.key_quotes.length} rows of the reconciliation table were among the selected chunks, and every number was right in all three attempts. In attempt 2 the model labelled two GAAP lines as non-GAAP. That cost it part of the score: partially correct, {n02Run?.numeric_case_score}. A labelling slip, not a search miss.
              </p>
              <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="N02 attempt 2, figure by figure">
              <table className="table-set w-full text-[0.8rem]">
                <caption className="sr-only">Attempt 2 of N02: each figure, the accounting label the model gave and the result</caption>
                <thead><tr><th scope="col">Line</th><th scope="col">Figure</th><th scope="col" className="hidden sm:table-cell">Model&rsquo;s label</th><th scope="col">Result</th></tr></thead>
                <tbody>
                  {n02Rows.map((row) => (
                    <tr key={row.label}>
                      <th scope="row" className="!whitespace-normal font-normal">{row.label}<span className="fig mt-0.5 block text-[0.7rem] text-muted sm:hidden">labelled {row.basis}</span></th>
                      <td>{row.value.replace(' million', '')}</td>
                      <td className="fig hidden sm:table-cell">{row.basis}</td>
                      <td>
                        <span className={`inline-flex items-center gap-1 ${row.status === 'correct' ? 'text-good' : 'text-bad'}`}>
                          <Icon name={row.status === 'correct' ? 'check' : 'x'} size={14} />{row.status === 'correct' ? 'right' : 'wrong label'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
              <p className="caption">Figures in millions of US dollars, from the recorded response. Attempts 1 and 3 saw the same chunks and labelled every line correctly.</p>
              <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[0.85rem]" aria-label="Outcomes of the three attempts">
                {n02.e3_outcomes.map((o, k) => <li key={k} className="flex items-center gap-1.5"><span className="fig text-[0.72rem] text-muted">{k + 1}</span><OutcomeBadge outcome={o} /></li>)}
              </ul>
            </article>
          </div>
          <p className="mt-8 max-w-[44rem] text-soft">
            So the misses were three refusals on C03 and one answer on N02 with the right numbers but the wrong accounting label, which we scored as partially correct. The search found every needed row for {Object.values(metrics.retrieval).filter((x) => x.all_key_quotes_retrieved === true).length} of {answerable} answerable questions; the walkthrough above shows the one case where that cost the answer.
          </p>
        </div>
      </section>

      {/* ================================================================ night: scoring */}
      <section id="scoring" className="night section-pad" aria-labelledby="score-h">
        <div className="wrap">
          <div className="grid-12 gap-y-5">
            <div className="lg:col-span-7">
              <Label n="07">Checking answers</Label>
              <h2 id="score-h" className="display-m mt-4">How we checked every answer</h2>
            </div>
            <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">A program, not a person, scored each response against our answer key, using the same rules for every test.</p>
          </div>

          <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="space-y-4 text-soft">
              <p>Because every response came back in the same <Term k="json">JSON</Term> layout, our automated scoring system could read each figure the model gave and check four things about it against the <Term k="answer-key">answer key</Term>.</p>
              <p>A figure counts only if all four are right. That is why N02&rsquo;s attempt 2 lost points: the numbers were right, the accounting label wasn&rsquo;t.</p>
              <p>It matches a figure to the key by its label, company and year, never by the number, so a model can&rsquo;t get credit by listing the right numbers under the wrong names.</p>
            </div>
            <ol className="grid gap-px overflow-hidden rounded-md border border-rule bg-[var(--line)] sm:grid-cols-2" aria-label="The four checks on every figure">
              {checks.map((k, n) => (
                <li key={k.title} className="bg-surface p-5">
                  <p className="flex items-center gap-2.5"><span className="fig text-[0.75rem] text-muted">{n + 1}</span><Icon name={k.icon} size={18} className="text-signal" /><span className="font-medium">{k.title}</span></p>
                  <p className="mt-2 text-[0.92rem] text-soft">{k.text}</p>
                </li>
              ))}
            </ol>
          </div>

          <ul className="mt-12 grid gap-x-8 gap-y-6 border-t border-rule pt-8 md:grid-cols-2 xl:grid-cols-4">
            <li>
              <p className="flex items-start gap-2 font-medium"><Icon name="quote" size={17} className="mt-1 shrink-0 text-signal" />Exact quotes, checked separately</p>
              <p className="mt-2 text-[0.92rem] text-soft">The model had to quote the lines it used. We check each quote appears <Term k="exact-quotes">word for word</Term> in the report. It&rsquo;s reported on its own and doesn&rsquo;t change the outcome.</p>
            </li>
            <li>
              <p className="flex items-center gap-2 font-medium"><Icon name="braces" size={17} className="text-signal" />Correct response format</p>
              <p className="mt-2 text-[0.92rem] text-soft">We measured whether each reply had every required field, but a well-formed reply earns nothing by itself: a tidy wrong answer is still wrong.</p>
            </li>
            <li>
              <p className="flex items-center gap-2 font-medium"><Icon name="message-square-text" size={17} className="text-signal" />An AI judge for two questions</p>
              <p className="mt-2 text-[0.92rem] text-soft">N01 and X01 also need a written point (for example, that Nike reports no &ldquo;operating income&rdquo; line). A second AI call checked those points: {metrics.pricing.judge_calls} calls in all.</p>
            </li>
            <li>
              <p className="flex items-center gap-2 font-medium"><Icon name="notebook-pen" size={17} className="text-signal" />An audited answer key</p>
              <p className="mt-2 text-[0.92rem] text-soft">Every figure in our key was checked against the report text, the SEC&rsquo;s original HTML and its structured XBRL data, and every quote must appear word for word in the report.</p>
            </li>
          </ul>

          {/* outcomes */}
          <div className="mt-16">
            <h3 className="display-s">Six possible outcomes for each test</h3>
            <p className="mt-3 max-w-[44rem] text-soft">Every test ends in exactly one of these. The counts cover all {c.canonical_runs} planned tests, including the larger-model tests that never got an answer.</p>
            <ul className="mt-8 grid gap-px overflow-hidden rounded-md border border-rule bg-[var(--line)] sm:grid-cols-2 lg:grid-cols-3" data-testid="outcome-classes">
              {outcomeRules.map(([k, rule]) => (
                <li key={k} className="flex flex-col bg-surface p-5" data-outcome-class={k}>
                  <div className="flex items-start justify-between gap-3">
                    <OutcomeBadge outcome={k} className="font-medium" />
                    <span className="numeral text-[1.8rem] leading-none text-fg">{totalOutcome(k)}</span>
                  </div>
                  <p className="mt-3 text-[0.9rem] text-soft">{rule}</p>
                  {k === 'CONFIDENT_ERROR' ? <p className="mt-2 text-[0.85rem] text-muted">None occurred. Partially correct answers are counted separately.</p> : null}
                </li>
              ))}
            </ul>
            <div className="mt-8 max-w-[46rem] border-l-2 border-[var(--signal-text)] pl-4">
              <p className="font-medium">What &ldquo;no confident errors&rdquo; does and doesn&rsquo;t mean</p>
              <p className="mt-2 text-soft">
                A <Term k="confident-error">confident error</Term> is the most dangerous kind of mistake: a wrong figure stated as if it were right. We had none. That doesn&rsquo;t mean the model was never wrong. The misses were three refusals (C03) and one answer with the right numbers but the wrong accounting label (N02), which we scored as partially correct.
              </p>
            </div>
            <p className="mt-8"><Go href="/experiments/#bench">Watch a recorded answer go through the checks</Go></p>
          </div>

          <Advanced title="Scoring definitions" hint={`${metrics.scorer}, ${judgeVersion}`} className="mt-12">
            <dl className="grid gap-x-10 sm:grid-cols-2">
              {defs.map(([t, d]) => (
                <div key={t} className="border-t border-rule py-4">
                  <dt className="font-medium">{t}</dt>
                  <dd className="mt-1 text-[0.92rem] text-soft">{d}</dd>
                </div>
              ))}
            </dl>
            <table className="table-set mt-6 text-[0.82rem]">
              <caption className="small mb-2 text-left">Outcome codes as stored in our data</caption>
              <thead><tr><th scope="col">Code</th><th scope="col">Plain label</th><th scope="col">Tests</th></tr></thead>
              <tbody>
                {outcomeRules.map(([k]) => <tr key={k}><td className="fig !text-left">{k}</td><td className="!text-left">{OUTCOME_LABEL[k]}</td><td>{totalOutcome(k)}</td></tr>)}
              </tbody>
            </table>
          </Advanced>
        </div>
      </section>

      {/* ================================================================ paper: implementation details */}
      <section id="details" className="paper section-pad" aria-labelledby="details-h">
        <div className="wrap grid-12 gap-y-10">
          <div className="lg:col-span-4">
            <Label n="08">Implementation details</Label>
            <h2 id="details-h" className="display-m mt-4">Settings, versions and files</h2>
            <p className="lede mt-5">For anyone who wants to check our work: the exact versions, settings and file paths, and what happened along the way.</p>
          </div>
          <div className="lg:col-span-8">
            <Advanced title="Versions of the instructions, response format and scoring" hint={`${promptVersion}, ${schemaVersion}`}>
              <Facts rows={[
                ['Answer instructions', <><span className="fig">{promptVersion}</span> <Path>{artifacts.answer_prompt?.file}</Path></>],
                ['Response format (JSON schema)', <><span className="fig">{schemaVersion}</span> <Path>{artifacts.answer_schema?.file}</Path></>],
                ['Automated scoring system', <span key="s" className="fig">{metrics.scorer}</span>],
                ['AI judge', <span key="j" className="fig">{metrics.judge}</span>],
                ['Inputs fetched from GitHub at commit', <span key="c" className="fig">{meta.git_commit_of_inputs}</span>],
                ['Settings string in every run ID', <span key="t" className="fig">{settings}</span>],
              ]} />
              <p className="mt-4 text-[0.9rem] text-soft">Each test has a run ID that records the experiment, model, question, attempt number, instruction and format versions, settings and commit, for example:</p>
              <pre className="sheet fig mt-2 overflow-x-auto px-3.5 py-2.5 text-[0.72rem]" tabIndex={0}><code>{n02Run?.run_id}</code></pre>
            </Advanced>
            <Advanced title="Model settings, and why" hint={`${thinking} thinking, ${int(maxOut)} output tokens`}>
              <Facts rows={[
                [<Term key="t" k="temperature">Temperature</Term>, 'Not sent, so the model default applied. We wanted to see how much the answers vary between attempts, so we didn’t force them to be identical.'],
                [<Term key="th" k="thinking-level">Thinking level</Term>, thinking],
                [<Term key="o" k="output-limit">Maximum output tokens</Term>, int(maxOut)],
                ['Seed', 'Not set, for the same reason as temperature.'],
                ['Tools', 'None: no web search or other tool was enabled.'],
                ['Same in every experiment', 'Yes. Only the report text (or, for E2, the model) changed.'],
                ['AI judge', `${judgeModel}, temperature 0`],
              ]} />
            </Advanced>
            <Advanced title="The three workflows, node by node" hint={`${nodeTotal} nodes in all`}>
              <table className="table-set text-[0.85rem]">
                <caption className="sr-only">The three n8n workflows with their files and node counts</caption>
                <thead><tr><th scope="col">Workflow</th><th scope="col">File</th><th scope="col">Nodes</th></tr></thead>
                <tbody>
                  {workflows.map((w) => <tr key={w.id}><th scope="row" className="!whitespace-normal">{w.name}</th><td className="fig !whitespace-normal !text-left text-[0.75rem]">{w.file}</td><td>{w.node_count}</td></tr>)}
                </tbody>
              </table>
              <p className="mt-4 text-[0.9rem] text-soft">Open WF-A, WF-B or WF-C in the diagram above for the full list of node names. The exports are sanitised: credentials, the spreadsheet ID and the Google Cloud project are replaced by placeholders.</p>
            </Advanced>
            <Advanced title="Failed requests and retries" hint={`${int(failedAttempts)} failed attempts`}>
              <Facts rows={Object.entries(attempts).sort((a, b) => b[1] - a[1]).map(([k, v]): [ReactNode, ReactNode] => [k === 'OK' ? 'Returned an answer' : k, int(v)])} />
              <p className="mt-4 text-[0.9rem] text-soft">
                Our Vertex AI access used a temporary token, pasted into n8n before each session. It expired several times during the runs, so {int(attempts['HTTP 401'] ?? 0)} attempts failed with HTTP 401. Each failure was saved as a row with its error. After refreshing the token we ran WF-B again, and because it skips tests that already have an answer, it sent only the failed ones. For example, N02 attempt 2 succeeded on try {n02Run?.attempts}.
              </p>
              <p className="mt-3 text-[0.9rem] text-soft">Every HTTP 429 came from {argon} (E2): Google had no capacity left. We didn&rsquo;t switch to another model or buy capacity, so E2 stayed incomplete and is left out of every comparison.</p>
            </Advanced>
            <Advanced title="Data cleaning: from sheet rows to official test runs" hint={`${c.sheet_rows} rows, ${c.canonical_runs} runs`}>
              <Facts rows={[
                ['Rows in the sheet when exported', int(c.sheet_rows)],
                ['Successful attempt of each planned test (scored)', int(c.completed_runs)],
                ['Tests that never succeeded (scored as failed requests)', int(c.unresolved_api_failures)],
                ['Earlier failed attempts of retried tests (history only)', int(c.superseded_failed_attempts)],
                ['Early trial row without a run ID (left out)', int(c.excluded_legacy_no_run_id)],
                ['Early trial with other settings (left out)', int(c.excluded_pilot_settings)],
                ['Official test runs', int(c.canonical_runs)],
              ]} />
              <p className="mt-4 text-[0.9rem] text-soft">Nothing was deleted or edited. Rows are matched by run ID and settings, never by row number, and no answer was dropped for being wrong, slow or expensive.</p>
            </Advanced>
            <Advanced title="Source files" hint="Paths in the project repository">
              <Facts rows={sources.map(([k, v]): [ReactNode, ReactNode] => [k, <Path key={k}>{v}</Path>])} />
            </Advanced>
          </div>
        </div>
      </section>

      {/* ================================================================ night: onward */}
      <section className="night border-t border-rule py-16" aria-label="Where to go next">
        <div className="wrap flex flex-wrap items-baseline justify-between gap-6">
          <p className="display-s max-w-[36rem]">That&rsquo;s how each test was run and scored. Next: what we found.</p>
          <div className="flex flex-wrap gap-6">
            <Go href="/results/">See the results</Go>
            <Go href="/experiments/">Compare the five experiments</Go>
            <Go href="/resources/">Download the workflows</Go>
          </div>
        </div>
      </section>
    </>
  );
}

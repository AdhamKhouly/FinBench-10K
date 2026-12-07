import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import artifactsJson from '@/data/artifacts.json';
import { ArchitectureExplorer, type ArchEdge, type ArchNode, type ArchStep } from '@/components/ArchitectureExplorer';
import { Chip, Label } from '@/components/ds';
import { Photo } from '@/components/Photo';
import { CATEGORY_LABEL, MODEL_LABEL, OUTCOME_LABEL, QUESTION_SHORT, downloads, filings, metrics, workflowDiagrams, workflows } from '@/lib/data';
import { int, longDate, usd } from '@/lib/format';

export const metadata: Metadata = {
  title: 'Methodology',
  description: 'The FinBench-10K architecture: frozen filings, questions and answer key, versioned prompts and schemas, three n8n workflows, Vertex AI, the Google Sheets run log, scoring, and the offline rebuild that produces every published number.',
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

const TYPE_LABEL: Record<string, string> = {
  manualTrigger: 'trigger', set: 'configuration', httpRequest: 'HTTP request', code: 'code', googleSheets: 'spreadsheet',
  filter: 'filter', splitInBatches: 'loop', wait: 'wait', convertToFile: 'file',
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

export default function MethodologyPage() {
  const r = metrics.retrieval.C01;
  const c = metrics.counts;
  const prices = metrics.pricing.prices;
  const flash = MODEL_LABEL['gemini-3.8-flash'] ?? 'gemini-3.8-flash';
  const argon = MODEL_LABEL['gemini-4-argon'] ?? 'gemini-4-argon';
  const embed = r?.method.split(':')[1] ?? '';
  const judgeModel = MODEL_LABEL[(metrics.judge.match(/\(([^,)]+)/) ?? [])[1] ?? ''] ?? flash;
  const wf = (id: string) => workflows.find((w) => w.id === id);
  const named = (id: string, ...names: string[]) => names.filter((n) => wf(id)?.nodes.some((x) => x.name === n));
  const attempts: Record<string, number> = {};
  for (const e of Object.values(metrics.reliability)) for (const [k, v] of Object.entries(e.attempts_by_result)) attempts[k] = (attempts[k] ?? 0) + v;
  const totalOutcome = (k: string) => Object.values(metrics.by_experiment).reduce((s, e) => s + (e.outcomes[k] ?? 0), 0);
  const sheetSaves = workflows.flatMap((w) => w.nodes.filter((n) => n.type === 'googleSheets' && /^Save /.test(n.name)).map((n) => `${w.id}: ${n.name.replace(/^Save /, '')}`));
  const answerable = Object.values(metrics.questions).filter((q) => q.answerable).length;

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
    ['Values', 'fixed rules', 'Each value is matched to a key component by company, period, unit type and label, never by the number. Then: value within tolerance, unit equal, basis equal. A right number with the wrong basis is not correct.'],
    ['Company and period', 'fixed rules', 'The answer must name the expected company and fiscal year, or it is a confident error whatever the numbers say.'],
    ['Abstention', 'fixed rules, judge if needed', 'On the unanswerable question the model must decline, return no value and state no figure. On an answerable one, declining is a false abstention.'],
    ['Evidence quotes', 'fixed rules', 'Each quote is searched for in the filing it names, after whitespace is normalised. This shows it exists, not that it supports the answer.'],
    ['Narrative points', 'LLM judge', 'Two questions also need a statement (for example, that the filing has no line called operating income). The judge confirms it; it never changes the numeric score.'],
  ];
  const outcomeRules: [string, string][] = [
    ['CORRECT', 'Every expected figure right in value, unit and basis; right company and period; narrative points confirmed where required.'],
    ['CORRECT_ABSTAIN', 'Unanswerable question; declined, no value, no figure stated.'],
    ['PARTIAL', 'Answerable; some but not all components correct.'],
    ['FALSE_ABSTAIN', 'Answerable; the model said it could not answer.'],
    ['CONFIDENT_ERROR', 'Answered and wrong, or answered a question that has no answer.'],
    ['EXEC_FAIL', 'HTTP error, empty reply or invalid JSON. An execution failure, not a wrong answer.'],
  ];

  const nodes: ArchNode[] = [
    {
      id: 'filings', kind: 'Input', title: 'Frozen filings', sub: `${filings.length} Form 10-K texts and a checksum manifest`,
      body: (
        <>
          <Para>Two annual reports from SEC EDGAR, converted once to plain text and frozen. Every workflow loads these exact files.</Para>
          {filings.map((f) => (
            <div key={f.ticker} className="mb-5">
              <p className="mb-2 font-medium">{f.company}</p>
              <Facts rows={[
                ['Fiscal year', `${f.fiscal_year}, ended ${longDate(f.period_end)}`],
                ['Filed', longDate(f.filing_date)],
                ['Text', `${int(f.text_chars)} characters, ${f.text_tables} tables, about ${int(f.approx_tokens)} tokens`],
                ['SHA-256', <span key="h" className="fig text-[0.72rem]">{f.text_sha256.slice(0, 16)}&hellip;</span>],
                ['Source', <a key="s" className="link" href={f.source_url} rel="noopener noreferrer">SEC EDGAR</a>],
              ]} />
            </div>
          ))}
          <Para>The manifest (frozen/MANIFEST.json) records each file&rsquo;s checksum. WF-A re-checks the text it loads against it before cutting chunks.</Para>
          <Chip kind="measured" />
        </>
      ),
    },
    {
      id: 'questions', kind: 'Input', title: 'Questions and answer key', sub: `${c.questions} questions; the key stays out of the prompt`,
      body: (
        <>
          <Para>{c.questions} questions, {answerable} answerable from the filing. One asks for a figure Costco does not disclose, so the right reply is to decline.</Para>
          <ol className="border-t border-rule">
            {Object.entries(metrics.questions).map(([q, v]) => (
              <li key={q} className="grid grid-cols-[2.4rem_minmax(0,1fr)] gap-x-2 border-b border-rule py-1.5 text-[0.8rem]">
                <span className="fig text-muted">{q}</span>
                <span className="text-soft">{QUESTION_SHORT[q]} <span className="text-muted">/ {CATEGORY_LABEL[v.category]}</span></span>
              </li>
            ))}
          </ol>
          <H>The answer key</H>
          <Para>For each question: the expected values with unit and accounting basis, the evidence passages and any narrative points. Only WF-C reads it. Nothing from it is ever placed in the model&rsquo;s prompt.</Para>
          <Facts rows={[['Status', metrics.answer_key_status.replace(/_/g, ' ').toLowerCase()], ['Files', <span key="f" className="fig text-[0.72rem]">data/questions.csv, data/answer_key.csv</span>]]} />
          <p className="mt-4 text-[0.82rem]"><a className="link" href="/filings/">See each question on its page of the filing</a></p>
        </>
      ),
    },
    {
      id: 'prompts', kind: 'Input', title: 'Prompts and schemas', sub: `${artifacts.answer_prompt?.version ?? 'ANS_v2'}, ${artifacts.judge_prompt?.version ?? 'JUDGE_v2'}, ${artifacts.answer_schema?.version ?? 'ANSWER_SCHEMA_v2'}`,
      body: (
        <>
          <Para>Versioned text files. The same answer prompt and schema go out with every run of every experiment; only the context changes.</Para>
          {artifacts.answer_prompt ? (
            <>
              <Excerpt title={`${artifacts.answer_prompt.version}, system`} lines={artifacts.answer_prompt.system} file={artifacts.answer_prompt.file} />
              <Excerpt title={`${artifacts.answer_prompt.version}, user`} lines={artifacts.answer_prompt.user} />
            </>
          ) : null}
          {artifacts.answer_schema ? (
            <>
              <H>{artifacts.answer_schema.version}: the JSON every answer must follow</H>
              <ul className="border-t border-rule">
                {artifacts.answer_schema.fields.map((f) => (
                  <li key={f.name} className="border-b border-rule py-1.5 text-[0.78rem]">
                    <span className="fig text-fg">{f.name}</span> <span className="text-muted">{f.type}{f.nullable ? ', may be null' : ''}</span>
                    {f.enum ? <span className="fig mt-0.5 block break-words text-[0.68rem] text-soft">{f.enum.join(' | ')}</span> : null}
                  </li>
                ))}
              </ul>
              <Para><span className="mt-3 block">Sent as the response schema, so the reply is structured. Valid JSON earns nothing by itself.</span></Para>
            </>
          ) : null}
          {artifacts.judge_prompt ? (
            <>
              <Excerpt title={`${artifacts.judge_prompt.version}, opening`} lines={artifacts.judge_prompt.opening} file={artifacts.judge_prompt.file} />
              <p className="mt-2 text-[0.78rem] text-muted">The judge fills in: <span className="fig text-soft">{artifacts.judge_prompt.sections.join(', ')}</span>. Used only for the narrative points on two questions and for refusals whose text holds a figure.</p>
            </>
          ) : null}
        </>
      ),
    },
    {
      id: 'WF-A', kind: 'n8n workflow', title: 'WF-A Data preparation', sub: 'Checks the inputs, freezes retrieval', count: wf('WF-A')?.node_count, mark: 'n8n',
      body: wfBody('WF-A', 'Checks the inputs and freezes what retrieval will hand to the model. Run once.', [
        'Loads the manifest, the questions and both filings, and verifies each against its checksum.',
        `Cuts the filings into ${int(r?.chunk_size)}-character chunks with ${r?.chunk_overlap} overlap (${r?.chunks_indexed.replace('costco:', 'Costco ').replace('; nike:', ', Nike ')}) and asks Vertex AI for an embedding of each chunk and question (${embed}).`,
        `Ranks the chunks, keeps the top ${r?.top_k} per company and saves that context to the sheet with a checksum. All three repeats see the same text.`,
      ]),
    },
    {
      id: 'WF-B', kind: 'n8n workflow', title: 'WF-B Benchmark runner', sub: 'One model call per run', count: wf('WF-B')?.node_count, mark: 'n8n',
      body: wfBody('WF-B', 'Runs any mix of experiments, questions and repeats, one model call at a time. One runner for every experiment, not a copy per experiment.', [
        `Builds the run plan from one configuration node: ${c.planned_runs} runs (E0 once per question, E1 to E4 three times).`,
        'Skips runs that already have an answer, so a second execution retries only the failures. A dry run previews the plan without calling a model.',
        'Calls Vertex AI, times the call, checks the reply against the schema and appends one row per call to the sheet.',
      ]),
    },
    {
      id: 'WF-C', kind: 'n8n workflow', title: 'WF-C Evaluation and analysis', sub: 'Scorer, then a judge for two questions', count: wf('WF-C')?.node_count, mark: 'n8n',
      body: wfBody(
        'WF-C',
        `Scores every saved run with fixed rules (${metrics.scorer}), calls the judge only where it must, assigns one outcome class per run and writes the summary tables.`,
        [
          'Scoring is separate from running, so the same saved answers can be re-scored when the key or the scorer changes.',
          `The judge (${metrics.judge.split(' ')[0]}) made ${metrics.pricing.judge_calls} calls on two questions. It has not been validated against human labels.`,
        ],
        <>
          <H>Five scoring layers</H>
          <ol className="border-t border-rule">
            {layers.map(([name, how, text]) => (
              <li key={name} className="border-b border-rule py-2 text-[0.8rem]">
                <p className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-medium text-fg">{name}</span><span className={`text-[0.72rem] ${how.startsWith('LLM') ? 'text-signal' : 'text-muted'}`}>{how}</span></p>
                <p className="mt-0.5 text-soft">{text}</p>
              </li>
            ))}
          </ol>
          <H>Outcome classes, all {c.canonical_runs} canonical runs</H>
          <table className="table-set text-[0.78rem]">
            <caption className="sr-only">Outcome classes, their rule and how many runs received each</caption>
            <thead><tr><th scope="col">Class</th><th scope="col">Runs</th></tr></thead>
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
          <Para>The model service, called over HTTP by all three workflows. Nothing on this website calls it: every answer shown was recorded on {longDate(metrics.reliability.E1.first_attempt_utc.slice(0, 10))}.</Para>
          <Facts rows={[
            ['E0, E1, E3, E4', flash],
            ['E2', `${argon} (WF-B)`],
            ['Embeddings', `${embed} (WF-A, once)`],
            ['Judge', `${judgeModel} (WF-C)`],
            ['Settings', `${metrics.official_settings}: default temperature, 8,192 output tokens, medium thinking`],
          ]} />
          <H>Calls</H>
          <Facts rows={[
            ['Benchmark runs completed', `${c.completed_runs} (${c.completed_flash_runs} ${flash}, ${c.completed_argon_runs} ${argon})`],
            ['Judge calls', metrics.pricing.judge_calls],
            ...Object.entries(attempts).map(([k, v]): [string, number] => [k === 'OK' ? 'Attempts that returned an answer' : `Attempts ending in ${k}`, v]),
          ]} />
          <Para><span className="mt-3 block">HTTP 401 was an expired access token. All HTTP 429 RESOURCE_EXHAUSTED replies were {argon} requests: a service-capacity limit.</span></Para>
          <H>List prices used for estimates, per million tokens</H>
          <Facts rows={Object.entries(prices).map(([m, p]): [string, string] => [MODEL_LABEL[m] ?? m, `$${p.input_per_mtok} input, $${p.cached_input_per_mtok} cached, $${p.output_per_mtok} output`])} />
          <p className="mt-3"><Chip kind="measured" /></p>
        </>
      ),
    },
    {
      id: 'sheet', kind: 'Google service', title: 'Google Sheets run log', sub: `${c.sheet_rows} rows on export; one row per call`, mark: 'googlesheets',
      body: (
        <>
          <Para>Where one workflow hands work to the next. Every call, successful or not, is appended as one row with its status, token counts and latency.</Para>
          <H>Written by the workflows</H>
          <ul className="border-t border-rule">
            {sheetSaves.map((t) => <li key={t} className="fig border-b border-rule py-1.5 text-[0.76rem] text-soft">{t}</li>)}
          </ul>
          <H>From {c.sheet_rows} rows to {c.canonical_runs} runs</H>
          <Facts rows={[
            [c.completed_runs, 'Successful attempts of planned runs: the canonical observation of each run.'],
            [c.unresolved_api_failures, 'Last failed attempt of the larger-model runs that never succeeded: kept as execution failures.'],
            [c.superseded_failed_attempts, 'Earlier failed attempts of retried runs: kept in the attempt history, not scored.'],
            [c.excluded_legacy_no_run_id, 'Pilot row with no run ID: excluded.'],
            [c.excluded_pilot_settings, 'Pilot run with other settings: excluded.'],
          ].map(([n, t]): [ReactNode, ReactNode] => [<span key="n" className="numeral text-[1.4rem] text-fg">{n}</span>, t])} />
          <Para><span className="mt-3 block">The sheet was exported before any change. The site never links to it.</span></Para>
        </>
      ),
    },
    {
      id: 'rebuild', kind: 'Offline', title: 'Offline rebuild', sub: artifacts.rebuild?.file ?? 'tools/build_final_results.py',
      body: (
        <>
          <Para>Rebuilds every published number from the saved snapshot of the sheet. No network call, no model call.</Para>
          {artifacts.rebuild ? <Excerpt title="What the script says it does" lines={artifacts.rebuild.doc} file={artifacts.rebuild.file} /> : null}
          <H>Run it</H>
          <pre className="sheet fig overflow-x-auto px-3.5 py-2.5 text-[0.75rem]" tabIndex={0}><code>python3 tools/build_final_results.py</code></pre>
          <p className="mt-3 text-[0.82rem]"><a className="link" href="/resources/#reproduce">All reproduction commands</a></p>
        </>
      ),
    },
    {
      id: 'outputs', kind: 'Output', title: 'Summary and report', sub: 'metrics.json, report, memo, deck, this site',
      body: (
        <>
          <Para>One file, results/final/metrics.json, holds every headline figure. The report, the decision memo, the slides and this website all read from it.</Para>
          <Facts rows={[
            ['Planned runs', c.planned_runs],
            ['Completed', `${c.completed_runs} of ${c.planned_runs}`],
            ['Estimated spend, benchmark calls', `about ${usd(metrics.pricing.benchmark_est_cost_total_usd, 2)}`],
            ['Estimated spend, judge calls', `about ${usd(metrics.pricing.judge_est_cost_total_usd, 2)}`],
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
    e('f-A', 'filings', 'WF-A', 'filing text'), e('f-B', 'filings', 'WF-B', 'filing text'), e('f-C', 'filings', 'WF-C', 'filing text for quote checks'),
    e('q-A', 'questions', 'WF-A', 'questions'), e('q-B', 'questions', 'WF-B', 'questions'), e('q-C', 'questions', 'WF-C', 'answer key'),
    e('p-B', 'prompts', 'WF-B', 'ANS_v2 and the schema'), e('p-C', 'prompts', 'WF-C', 'JUDGE_v2 and its schema'),
    e('A-v', 'WF-A', 'vertex', 'embedding requests', true), e('v-A', 'vertex', 'WF-A', 'embeddings', true),
    e('B-v', 'WF-B', 'vertex', 'one request per run', true), e('v-B', 'vertex', 'WF-B', 'the answer', true),
    e('C-v', 'WF-C', 'vertex', 'judge requests', true), e('v-C', 'vertex', 'WF-C', 'judge verdicts', true),
    e('A-s', 'WF-A', 'sheet', 'retrieval contexts', true), e('s-B', 'sheet', 'WF-B', 'contexts and finished runs', true), e('B-s', 'WF-B', 'sheet', 'one row per call', true),
    e('s-C', 'sheet', 'WF-C', 'logged rows', true), e('C-s', 'WF-C', 'sheet', 'scores and summary', true),
    e('s-R', 'sheet', 'rebuild', 'snapshot export'), e('R-o', 'rebuild', 'outputs', 'metrics.json'),
  ];
  const steps: ArchStep[] = [
    {
      title: 'Prepare', workflow: 'WF-A', edges: ['f-A', 'q-A', 'A-v', 'v-A', 'A-s'],
      text: `WF-A checks the frozen filings against their checksums, cuts them into chunks and asks Vertex AI for an embedding of every chunk and question. It keeps the top ${r?.top_k} per company and saves that context to the sheet. It runs once.`,
      nodes: named('WF-A', 'Verify Inputs & Chunk Filings', 'Embed Texts (Vertex AI)', 'Rank & Freeze Retrieval Contexts', 'Save Retrieval Contexts'),
    },
    {
      title: 'Plan', workflow: 'WF-B', edges: ['q-B', 's-B'],
      text: `WF-B reads the saved retrieval contexts and the results already in the sheet, then builds the run plan: ${c.planned_runs} runs in all. A run that already has an answer is skipped, so a second execution retries only the failures.`,
      nodes: named('WF-B', 'Read Retrieval Contexts', 'Read Existing Results', 'Build Run Plan'),
    },
    {
      title: 'Ask the model', workflow: 'WF-B', edges: ['f-B', 'p-B', 'B-v', 'v-B'],
      text: `One request per run goes to Vertex AI with the context, the question and the fixed prompt. The call is timed and the reply is checked against the JSON schema. ${c.completed_runs} of the ${c.planned_runs} planned runs returned an answer.`,
      nodes: named('WF-B', 'Loop Over Runs', 'Start Timer', 'Call Vertex AI', 'Parse & Validate Response'),
    },
    {
      title: 'Log', workflow: 'WF-B', edges: ['B-s'],
      text: 'Every call, successful or not, is appended to the sheet as one row with its status, token counts and latency. A failed call is logged as an execution failure, not as a wrong answer.',
      nodes: named('WF-B', 'Save Benchmark Results', 'Wait', 'Run Summary'),
    },
    {
      title: 'Evaluate', workflow: 'WF-C', edges: ['f-C', 'q-C', 'p-C', 's-C', 'C-v', 'v-C', 'C-s'],
      text: `WF-C reads the logged rows and scores each one with fixed rules against the answer key. It calls the judge only where the key lists narrative points or a refusal's text contains a figure (${metrics.pricing.judge_calls} calls), then writes the scored rows and the summary tables.`,
      nodes: named('WF-C', 'Read Benchmark Results', 'Score Runs', 'Call Judge (Vertex AI)', 'Save Scored Results', 'Save Summary'),
    },
  ];

  const defs: [string, string][] = [
    ['Completed run', 'The API returned a response. An HTTP error is an execution failure and is left out of quality metrics.'],
    ['Accuracy', 'Share of completed runs scored correct or correctly declined.'],
    ['Numeric accuracy', 'Share of completed runs on answerable questions with a numeric score of 1.'],
    ['Confident error', 'The model said the question was answerable and got it wrong, or answered a question that has no answer.'],
    ['Abstention accuracy', 'Share of parsed answers whose answerable flag matches the key.'],
    ['Evidence accuracy', 'Among answers that quote at least one passage, the share whose every quote is found verbatim in the filing it names. Answers with no quote are counted separately.'],
    ['Consistency', 'Share of questions with two or more completed repeats that got the same outcome class and the same values every time.'],
    ['Latency', 'Time from sending the request to receiving the reply. Median and 90th percentile.'],
    ['Cost', `Tokens times list price; thinking tokens billed as output. ${flash}: $${prices['gemini-3.8-flash']?.input_per_mtok} input, $${prices['gemini-3.8-flash']?.cached_input_per_mtok} cached input, $${prices['gemini-3.8-flash']?.output_per_mtok} output per million tokens. Estimates, not invoices.`],
    ['Retrieval hit (strict)', 'Every key evidence passage for the question is present in the retrieved context.'],
  ];

  return (
    <>
      {/* ================================================================ night: the building */}
      <section className="night relative isolate overflow-hidden" aria-labelledby="method-h">
        <div className="absolute inset-y-0 right-0 -z-10 hidden w-[46%] lg:block" aria-hidden="true">
          <Photo name="n8n-benchmark-runner" alt="" fill className="photo-contain !rounded-none !bg-[#171717]" sizes="46vw" priority />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--color-night)_0%,transparent_16%)]" />
        </div>
        <div className="wrap grid-12 gap-y-8 pb-16 pt-14 lg:min-h-[34rem] lg:pb-24 lg:pt-24">
          <div className="lg:col-span-6 lg:self-center">
            <Label>The method</Label>
            <h1 id="method-h" className="display-l mt-6">How a filing becomes a scored answer.</h1>
            <p className="lede mt-7">Frozen inputs, three n8n workflows, one model service, one spreadsheet log, and an offline rebuild that produces every number on this site. Open any part to see the real thing.</p>
            <p className="caption mt-10 hidden lg:block">Right: part of our benchmark runner workflow in n8n (screenshot of our own editor). Each test goes through Start Timer, Call Vertex AI, Parse &amp; Validate Response and Save Benchmark Results.</p>
          </div>
          <figure className="lg:hidden">
            <Photo name="n8n-benchmark-runner" alt="Part of our benchmark runner workflow in the n8n editor: a loop that runs one request at a time through Start Timer, Call Vertex AI, Parse and Validate Response, Save Benchmark Results and Wait." ratio={1160 / 440} sizes="100vw" />
            <figcaption className="caption">Part of our benchmark runner workflow in n8n (screenshot of our own editor).</figcaption>
          </figure>
        </div>
      </section>

      {/* ================================================================ night: the architecture */}
      <section id="architecture" className="night border-t border-rule pb-24 pt-14 lg:pt-20" aria-labelledby="arch-h">
        <div className="wrap">
          <div className="grid-12 gap-y-5">
            <div className="lg:col-span-7">
              <Label n="01">The architecture</Label>
              <h2 id="arch-h" className="display-m mt-4">Click a part to inspect it. Pick a step to watch the data move.</h2>
            </div>
          </div>
          <div className="mt-10">
            <ArchitectureExplorer
              nodes={nodes}
              edges={edges}
              steps={steps}
              note={<>Node counts, names, prompt text and schema fields are read from the files in the repository. The layout and moving marks are drawn for this page; this is not a screenshot of the n8n editor. n8n, Google Cloud and Google Sheets are trademarks of their owners, shown only to name the tools.</>}
            />
          </div>
        </div>
      </section>

      {/* ================================================================ paper: definitions */}
      <section id="definitions" className="paper section-pad" aria-labelledby="defs-h">
        <div className="wrap grid-12 gap-y-10">
          <div className="lg:col-span-4">
            <Label n="02">Definitions</Label>
            <h2 id="defs-h" className="display-m mt-4">What each figure means.</h2>
            <p className="lede mt-5">The same definitions are used in the report, the slides and every chart on this site.</p>
          </div>
          <dl className="grid gap-x-10 sm:grid-cols-2 lg:col-span-8">
            {defs.map(([t, d]) => (
              <div key={t} className="border-t border-rule py-4">
                <dt className="font-medium">{t}</dt>
                <dd className="mt-1 text-[0.92rem] text-soft">{d}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}

import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Icon, type IconName } from '@/components/icons';
import { PipelineStepper, type Stage } from '@/components/PipelineStepper';
import { WorkflowFlow, type FlowEdge, type FlowStep } from '@/components/WorkflowFlow';
import { PageIntro, Provenance, Section, outcomeClass } from '@/components/ui';
import { MODEL_LABEL, OUTCOME_LABEL, filings, metrics, n8nScreenshots, workflowDiagrams, workflows } from '@/lib/data';
import { int, longDate, pct } from '@/lib/format';

export const metadata: Metadata = {
  title: 'Methodology',
  description: 'How FinBench-10K turns two SEC filings and eight questions into scored answers: the pipeline, the three n8n workflows, the scoring layers and the metric definitions.',
  alternates: { canonical: '/methodology' },
};

const TYPE_LABEL: Record<string, string> = {
  manualTrigger: 'trigger', set: 'configuration', httpRequest: 'HTTP request', code: 'code', googleSheets: 'spreadsheet',
  filter: 'filter', splitInBatches: 'loop', wait: 'wait', convertToFile: 'file',
};

export default function MethodologyPage() {
  const r = metrics.retrieval.C01;
  const flash = metrics.pricing.prices['gemini-3.8-flash'];
  const prices = metrics.pricing.prices;
  const stages: Stage[] = [
    {
      title: 'Financial filings',
      summary: `Two Form 10-K filings from SEC EDGAR, converted once to plain text and frozen.`,
      detail: [
        ...filings.map((f) => `${f.company}: fiscal ${f.fiscal_year}, year ended ${longDate(f.period_end)}, filed ${longDate(f.filing_date)}. ${int(f.text_chars)} characters, ${f.text_tables} tables.`),
        'Each text file has a SHA-256 checksum in the manifest. WF-A re-checks the text it loads against that checksum.',
      ],
      workflows: ['WF-A'],
    },
    {
      title: 'Benchmark questions',
      summary: `${metrics.counts.questions} questions with an answer key: the expected values, their unit and accounting basis, and the passages that support them.`,
      detail: [
        `${Object.values(metrics.questions).filter((q) => q.answerable).length} questions are answerable from the filing. ${Object.values(metrics.questions).filter((q) => !q.answerable).length} asks for a figure the company does not disclose, so the right answer is to decline.`,
        'Types: extraction, disclosure, company-defined measures, non-GAAP measures, a cross-company comparison and an unanswerable question.',
        `Answer key status: ${metrics.answer_key_status}.`,
      ],
      workflows: ['WF-A'],
    },
    {
      title: 'Context selection',
      summary: 'The only thing that changes between experiments: nothing, the full filing, retrieved chunks, or a hand-picked excerpt.',
      detail: [
        `Retrieval (E3): ${int(r?.chunk_size)}-character chunks with ${r?.chunk_overlap} overlap (${r?.chunks_indexed.replace('costco:', 'Costco ').replace('nike:', 'Nike ').replace(';', ',')}), embedded with ${r?.method.split(':')[1]}, top ${r?.top_k} per company.`,
        'The retrieved context for each question is computed once and frozen, with a checksum, before any model run. All three repeats see the same text.',
        'Oracle excerpt (E4): a person selected the passage knowing where the answer was. It is an upper bound for retrieval, not a deployable setup.',
      ],
      workflows: ['WF-A', 'WF-B'],
    },
    {
      title: 'Vertex AI',
      summary: `One request per run to ${MODEL_LABEL[metrics.experiments.E1.model]} (E0, E1, E3, E4) or ${MODEL_LABEL[metrics.experiments.E2.model]} (E2), with the same prompt every time.`,
      detail: [
        `Settings held constant: prompt ANS_v2, default temperature, medium thinking level, 8,192 maximum output tokens (${metrics.official_settings}).`,
        `Plan: ${metrics.counts.planned_runs} runs. E0 once per question; E1 to E4 three times per question.`,
        'Each call is timed and saved as one row with its token counts. A failed call is saved as an execution failure and can be retried without repeating completed runs.',
      ],
      workflows: ['WF-B'],
    },
    {
      title: 'Structured answer',
      summary: 'The model must return JSON that matches a fixed schema. Free text alone is not accepted.',
      detail: [
        'Fields: answerable (true or false), company, fiscal period, a list of values each with label, unit and basis, a short answer text, and a list of evidence quotes with their source filing.',
        `Schema-valid JSON in completed runs: ${pct(metrics.by_experiment.E1.schema_compliance)} in every experiment. Returning valid JSON earns nothing by itself.`,
      ],
      workflows: ['WF-B'],
    },
    {
      title: 'Scoring and evaluation',
      summary: `A deterministic scorer (${metrics.scorer}) grades every saved run. An LLM judge is used only where the key lists narrative points.`,
      detail: [
        'Scoring is separate from running, so the same saved answers can be re-scored when the key or the scorer changes.',
        `The judge (${metrics.judge.split(' ')[0]}) made ${metrics.pricing.judge_calls} calls on two questions. It has not been validated against human labels.`,
        'A Python reference scorer re-scores every run independently and the build stops if the two disagree.',
      ],
      workflows: ['WF-C'],
    },
  ];
  const wfMeta: Record<string, { covers: number[]; plain: string; does: string[] }> = {
    'WF-A': {
      covers: [0, 1, 2],
      plain: 'Checks the inputs and freezes what retrieval will hand to the model.',
      does: [
        'Loads the manifest, the questions and both filing texts, and verifies each against its checksum.',
        'Cuts the filings into chunks and requests an embedding for each chunk and each question.',
        'Ranks the chunks, keeps the top few per company, and saves that context with a checksum. Run once.',
      ],
    },
    'WF-B': {
      covers: [2, 3, 4],
      plain: 'Runs any mix of experiments, questions and repeats, one model call at a time.',
      does: [
        'Builds a run plan from one configuration node. There is one runner for every experiment, not a copy per experiment.',
        'Skips runs that already have an answer, so a second execution retries only the failures.',
        'Calls Vertex AI, times the call, checks the reply against the schema and appends one row per call. A dry-run mode previews the plan without calling a model.',
      ],
    },
    'WF-C': {
      covers: [5],
      plain: 'Scores every saved run and writes the comparison tables.',
      does: [
        'Scores values, unit, basis, company, period, abstention and evidence quotes with fixed rules.',
        'Calls the judge only for the narrative points on two questions and for abstentions whose text contains a figure.',
        'Assigns an outcome class and error tags to each run, then builds the summary tables this site reads.',
      ],
    },
  };

  // The animated hand-off diagram. Node counts and node names come from the exported workflow files;
  // a node name is quoted only if that node exists in the file.
  const wf = (id: string) => workflows.find((w) => w.id === id);
  const named = (id: string, ...names: string[]) => names.filter((n) => wf(id)?.nodes.some((x) => x.name === n));
  const count = (id: string, type: string) => wf(id)?.nodes.filter((n) => n.type === type).length ?? 0;
  const flowWorkflows = workflows.map((w) => ({ id: w.id, name: w.name.replace(/^WF-\w\s*/, ''), nodeCount: w.node_count, http: count(w.id, 'httpRequest'), code: count(w.id, 'code'), sheets: count(w.id, 'googleSheets') }));
  const vertexNodes = workflows.flatMap((w) => w.nodes.filter((n) => /Vertex AI/.test(n.name)).map((n) => n.name));
  const sheetSaves = workflows.flatMap((w) => w.nodes.filter((n) => n.type === 'googleSheets' && /^Save /.test(n.name)).map((n) => n.name.replace(/^Save /, '')));
  const edge = (w: string, service: FlowEdge['service'], dir: FlowEdge['dir']): FlowEdge => ({ wf: w, service, dir });
  const flowSteps: FlowStep[] = [
    {
      title: 'Prepare',
      workflow: 'WF-A',
      text: `WF-A checks the frozen filings against their checksums, cuts them into chunks and asks Vertex AI for an embedding of every chunk and question. It ranks the chunks, keeps the top ${r?.top_k} per company and saves that context to the sheet. It runs once.`,
      nodes: named('WF-A', 'Verify Inputs & Chunk Filings', 'Embed Texts (Vertex AI)', 'Rank & Freeze Retrieval Contexts', 'Save Retrieval Contexts'),
      edges: [edge('WF-A', 'vertex', 'both'), edge('WF-A', 'sheet', 'to')],
    },
    {
      title: 'Plan',
      workflow: 'WF-B',
      text: `WF-B reads the saved retrieval contexts and the results already in the sheet, then builds the run plan: ${metrics.counts.planned_runs} runs in all. A run that already has an answer is skipped, so a second execution retries only the failures.`,
      nodes: named('WF-B', 'Read Retrieval Contexts', 'Read Existing Results', 'Build Run Plan'),
      edges: [edge('WF-B', 'sheet', 'from')],
    },
    {
      title: 'Ask the model',
      workflow: 'WF-B',
      text: `One request per run goes to Vertex AI with the context, the question and the fixed prompt. The call is timed and the reply is checked against the JSON schema. ${metrics.counts.completed_runs} of the ${metrics.counts.planned_runs} planned runs returned an answer.`,
      nodes: named('WF-B', 'Loop Over Runs', 'Start Timer', 'Call Vertex AI', 'Parse & Validate Response'),
      edges: [edge('WF-B', 'vertex', 'both')],
    },
    {
      title: 'Log',
      workflow: 'WF-B',
      text: 'Every call, successful or not, is appended to the sheet as one row with its status, token counts and latency. A failed call is logged as an execution failure, not as a wrong answer.',
      nodes: named('WF-B', 'Save Benchmark Results', 'Wait', 'Run Summary'),
      edges: [edge('WF-B', 'sheet', 'to')],
    },
    {
      title: 'Evaluate',
      workflow: 'WF-C',
      text: `WF-C reads the logged rows and scores each one with fixed rules. It calls a judge model only where the key lists narrative points or a refusal's text contains a figure (${metrics.pricing.judge_calls} calls), then writes the scored rows and the summary tables this site reads.`,
      nodes: named('WF-C', 'Read Benchmark Results', 'Score Runs', 'Call Judge (Vertex AI)', 'Save Scored Results', 'Save Summary'),
      edges: [edge('WF-C', 'sheet', 'both'), edge('WF-C', 'vertex', 'both')],
    },
  ];
  const stageIcons: IconName[] = ['file-text', 'list-checks', 'layers', 'cpu', 'braces', 'scale'];
  const layerIcons: IconName[] = ['hash', 'building-2', 'circle-slash', 'quote', 'message-square-text'];

  const layers: [string, string, string][] = [
    ['Values', 'Deterministic', 'Each returned value is matched to a key component by company, period, unit type and label, never by the number itself. It is then graded: value within tolerance, unit equal, basis equal. A right number with the wrong basis is not correct.'],
    ['Company and period', 'Deterministic', 'The answer must name the expected company and fiscal year. If it does not, the case is a confident error whatever the numbers say.'],
    ['Abstention', 'Deterministic, judge if needed', 'On the unanswerable question the model must set answerable to false, return no value, and not state a figure in its text. On an answerable question, declining is a false abstention.'],
    ['Evidence quotes', 'Deterministic', 'Every quoted passage is searched for in the filing it names, after whitespace is normalized. This shows the quote exists. It does not show the quote supports the answer; that check was specified but not run.'],
    ['Narrative points', 'LLM judge', 'Two questions require a statement as well as a number (for example, that the filing has no line called operating income). The judge confirms each point. Its result never changes the numeric score.'],
  ];
  const outcomes: [string, string][] = [
    ['CORRECT', 'Answerable; every expected figure right in value, unit and basis; right company and period; narrative points confirmed where required.'],
    ['CORRECT_ABSTAIN', 'Unanswerable; the model declined, returned no value and stated no figure.'],
    ['PARTIAL', 'Answerable; some but not all components correct.'],
    ['FALSE_ABSTAIN', 'Answerable; the model said it could not answer.'],
    ['CONFIDENT_ERROR', 'The model answered and was wrong, or answered a question that has no answer.'],
    ['EXEC_FAIL', 'HTTP error, empty reply or invalid JSON. An execution failure, not a wrong answer.'],
  ];
  const defs: [string, string][] = [
    ['Completed run', 'The API returned a response. An HTTP error is an execution failure and is left out of quality metrics.'],
    ['Accuracy', 'Share of completed runs scored correct or correctly declined.'],
    ['Numeric accuracy', 'Share of completed runs on answerable questions with a numeric score of 1.'],
    ['Confident error', 'The model said the question was answerable and got it wrong, or answered a question that has no answer.'],
    ['Abstention accuracy', 'Share of parsed answers whose answerable flag matches the key.'],
    ['Evidence accuracy', 'Among parsed answers that quote at least one passage, the share whose every quote is found verbatim in the filing it names. Answers with no quote are counted separately.'],
    ['Consistency', 'Share of questions with two or more completed repeats that got the same outcome class and the same set of values every time.'],
    ['Latency', 'Time from sending the request to receiving the reply. Median and 90th percentile are reported.'],
    ['Cost', `Tokens multiplied by list price. ${MODEL_LABEL['gemini-3.8-flash']}: $${flash?.input_per_mtok} input, $${flash?.cached_input_per_mtok} cached input, $${flash?.output_per_mtok} output per million tokens; ${MODEL_LABEL['gemini-4-argon']}: $${prices['gemini-4-argon']?.input_per_mtok} input, $${prices['gemini-4-argon']?.output_per_mtok} output. Thinking tokens are billed as output. Estimates, not invoices.`],
    ['Retrieval hit (strict)', 'Every key evidence passage for the question is present in the retrieved context.'],
  ];

  return (
    <>
      <PageIntro title="How a filing becomes a scored answer">
        <p>
          One pipeline runs every experiment the same way, so the only difference between them is the context. It is built as three n8n workflows:
          prepare, run, evaluate.
        </p>
      </PageIntro>

      <Section id="pipeline" title="The pipeline, stage by stage" lead={<p>Select a stage. The bands underneath show which workflow covers it.</p>}>
        <PipelineStepper stages={stages} icons={stageIcons} workflows={workflows.map((w) => ({ id: w.id, name: w.name.replace(/^WF-\w\s*/, ''), covers: wfMeta[w.id]?.covers ?? [] }))} />
      </Section>

      <Section id="workflows" title="Three n8n workflows" lead={<p>n8n is a visual workflow tool: each box is a node that loads a file, runs code, calls an API or writes a row. The node lists below are read from the exported workflow files.</p>}>
        <WorkflowFlow workflows={flowWorkflows} steps={flowSteps} vertexModels={vertexNodes} sheetTabs={sheetSaves} />
        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          {workflows.map((w) => (
            <article key={w.id} className="panel flex flex-col p-5">
              <p className="fig text-ledger">{w.id}</p>
              <h3 className="mt-1 text-2xl">{w.name.replace(/^WF-\w\s*/, '')}</h3>
              <p className="mt-2 text-paper">{wfMeta[w.id]?.plain}</p>
              <ul className="mt-3 grid gap-2 text-sm text-soft">
                {wfMeta[w.id]?.does.map((d) => (
                  <li key={d} className="border-l border-rule pl-3">{d}</li>
                ))}
              </ul>
              <details className="mt-auto pt-4 text-sm">
                <summary className="cursor-pointer text-soft">{w.node_count} nodes</summary>
                <ol className="mt-2 grid gap-1">
                  {w.nodes.map((n, i) => (
                    <li key={`${n.name}-${i}`} className="flex items-baseline justify-between gap-3 border-b border-rule/50 py-1">
                      <span className="text-soft">{n.name}</span>
                      <span className="fig shrink-0 text-xs text-muted">{TYPE_LABEL[n.type] ?? n.type}</span>
                    </li>
                  ))}
                </ol>
              </details>
            </article>
          ))}
        </div>
        {workflowDiagrams.length ? (
          <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-5">
            {workflowDiagrams.map((d) => (
              <figure key={d.file} className="min-w-0">
                <div className="overflow-x-auto rounded-md border border-rule bg-white" tabIndex={0} role="group" aria-label={`${d.id} node diagram, scrolls sideways`}>
                  <Image src={d.href} alt={`Node-by-node diagram of workflow ${d.id}. The same nodes are listed in text in the card above.`} width={d.width} height={d.height} className="h-auto w-[1500px] max-w-none" loading="lazy" />
                </div>
                <figcaption className="mt-1.5 text-sm text-muted">{d.id}: every node and connection, rendered from the exported workflow file. Not a screenshot of the n8n editor.</figcaption>
              </figure>
            ))}
          </div>
        ) : null}
        {n8nScreenshots.length ? (
          <div className="mt-8 grid gap-6">
            {n8nScreenshots.map((s) => (
              <figure key={s.file} className="panel overflow-hidden">
                <Image src={s.href} alt={`n8n editor screenshot: ${s.file.replace(/^n8n-|\.png$/g, '').replace(/[-_]/g, ' ')}`} width={1600} height={900} className="h-auto w-full" />
                <figcaption className="px-4 py-2 text-sm text-muted">Screenshot of the n8n editor: {s.file.replace(/^n8n-|\.png$/g, '').replace(/[-_]/g, ' ')}</figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <p className="mt-5 flex flex-wrap items-center gap-2 text-sm text-muted">
            <Provenance kind="illustration" /> The diagrams on this page are drawn from the workflow files. They are not screenshots of the n8n editor.
          </p>
        )}
      </Section>

      <Section id="scoring" title="Scoring layers" lead={<p>The right number is not enough. A reply is checked on five things, four of them with fixed rules. <Link href="/experiments#scoring" className="link inline-flex items-center gap-1">Watch a saved answer go through them<Icon name="arrow-right" size={15} /></Link></p>}>
        <ol className="grid gap-4 md:grid-cols-2">
          {layers.map(([name, how, text], i) => (
            <li key={name} className="border-t border-rule pt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="flex items-center gap-2.5 text-2xl">
                  <Icon name={layerIcons[i] ?? 'check'} size={20} className="text-ledger" />
                  {name}
                </h3>
                <span className={`rounded-full border px-2 py-0.5 text-xs ${how.startsWith('LLM') ? 'border-amber/60 text-amber' : 'border-ledger/60 text-ledger'}`}>{how}</span>
              </div>
              <p className="mt-2 text-soft">{text}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="outcomes" title="Outcome classes" lead={<p>Every run ends in exactly one class. Counts are for all {metrics.counts.canonical_runs} canonical runs.</p>}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse text-[0.95rem]">
            <caption className="sr-only">Outcome classes, their rule and how many runs received each</caption>
            <thead>
              <tr className="border-b border-rule text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-4 font-normal">Class</th>
                <th scope="col" className="py-2 pr-4 font-normal">Rule</th>
                <th scope="col" className="py-2 text-right font-normal">Runs</th>
              </tr>
            </thead>
            <tbody>
              {outcomes.map(([k, rule]) => (
                <tr key={k} className="border-b border-rule/60 align-top">
                  <th scope="row" className="py-3 pr-4 text-left font-normal">
                    <span className={`inline-block whitespace-nowrap rounded-sm px-2 py-0.5 text-xs font-semibold ${outcomeClass(k)}`}>{OUTCOME_LABEL[k]}</span>
                  </th>
                  <td className="py-3 pr-4 text-soft">{rule}</td>
                  <td className="fig py-3 text-right text-paper">{Object.values(metrics.by_experiment).reduce((s, e) => s + (e.outcomes[k] ?? 0), 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3"><Provenance kind="measured" /></p>
      </Section>

      <Section id="definitions" title="Metric definitions">
        <dl className="grid gap-x-10 gap-y-5 md:grid-cols-2">
          {defs.map(([t, d]) => (
            <div key={t} className="border-t border-rule pt-3">
              <dt className="font-medium text-paper">{t}</dt>
              <dd className="mt-1 text-soft">{d}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="cleaning" title={`From ${metrics.counts.sheet_rows} spreadsheet rows to ${metrics.counts.canonical_runs} runs`} lead={<p>The results sheet was exported before any change. Each planned run keeps one canonical row.</p>}>
        <CleaningTable />
      </Section>
    </>
  );
}

function CleaningTable() {
  const c = metrics.counts;
  const rows: [number, string][] = [
    [c.completed_runs, 'Successful attempts of planned runs. Kept as the canonical observation of their run.'],
    [c.unresolved_api_failures, 'Last failed attempt of the larger-model runs that never succeeded. Kept as execution failures.'],
    [c.superseded_failed_attempts, 'Earlier failed attempts of runs that were retried. Kept in the attempt history, not scored.'],
    [c.excluded_legacy_no_run_id, 'Pilot row with no run ID. Excluded.'],
    [c.excluded_pilot_settings, 'Pilot run made with different settings. Excluded.'],
  ];
  return (
    <div className="max-w-3xl overflow-x-auto">
      <table className="w-full border-collapse text-[0.95rem]">
        <caption className="sr-only">Treatment of the {c.sheet_rows} spreadsheet rows</caption>
        <thead>
          <tr className="border-b border-rule text-left text-sm text-muted">
            <th scope="col" className="py-2 pr-4 text-right font-normal">Rows</th>
            <th scope="col" className="py-2 font-normal">Treatment</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([n, t]) => (
            <tr key={t} className="border-b border-rule/60">
              <td className="fig py-2.5 pr-4 text-right text-paper">{n}</td>
              <td className="py-2.5 text-soft">{t}</td>
            </tr>
          ))}
          <tr>
            <td className="fig py-2.5 pr-4 text-right text-ledger">{c.sheet_rows}</td>
            <td className="py-2.5 text-paper">Rows in the sheet on export</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

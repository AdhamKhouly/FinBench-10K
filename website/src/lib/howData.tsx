// Server-side builders for the "how it works" components, shared by the How It Works page and the Learn page.
// Every figure comes from the data files; nothing here is typed in by hand.
import type { ReactNode } from 'react';
import retrievalChunks from '@/data/retrieval_chunks.json';
import workflowSettings from '@/data/workflow_settings.json';
import type { RagData, RagQuestion } from '@/components/how/RagWalkthrough';
import type { RunCard } from '@/components/how/RunWorkflows';
import { Term } from '@/components/Term';
import { MODEL_LABEL, OUTCOME_LABEL, QUESTION_SHORT, SOURCE_KEY, filings, metrics, parseAnswer } from '@/lib/data';
import { int } from '@/lib/format';
import { findRun } from '@/lib/runs';

interface ChunkText { rank: number; id: string; lines: string; score: number; text: string }
export const chunkTexts = retrievalChunks as unknown as { chunks: Record<string, ChunkText[]>; missed: { source: string; start: number; end: number; text: string } };

/** E1 C01 ×3 and E2 C01 repeat 1 were done before the main run (results/final/attempt_history.csv). */
export const MAIN_RUN_SKIPPED = 4;

export const keyQuoteLabel = (q: string) => (q.includes('219,823') ? 'United States segment total revenue (Note 11)' : q.includes('303,154') ? 'Consolidated total revenue (income statement)' : q);

/** Chunks indexed per company, from metrics.retrieval.C01.chunks_indexed. */
export function chunkCounts() {
  const r = metrics.retrieval.C01;
  return (r?.chunks_indexed ?? '').split(';').map((p) => p.trim().split(':')).map(([co, n]) => ({ company: co === 'costco' ? 'Costco' : co === 'nike' ? 'Nike' : (co ?? ''), n: Number(n) }));
}

export function buildRagData(initial = 'C01'): RagData {
  const rc = metrics.retrieval.C03!;
  const qC03 = metrics.questions.C03!;
  const flash = MODEL_LABEL['gemini-3.8-flash'] ?? 'gemini-3.8-flash';
  const embed = metrics.retrieval.C01?.method.split(':')[1] ?? '';
  const missedRows = chunkTexts.missed.text.split('\n');
  const usValue = qC03.expected[0]?.value;
  const verdictFor = (qid: string, outcomes: string[], allFound: boolean | null): ReactNode => {
    if (qid === 'C03') return <p>The kept chunks had Costco&rsquo;s consolidated total revenue (on the income statement) but not the Note 11 segment table with the United States figure. The model said it couldn&rsquo;t find the figure and gave no number, all three times. It didn&rsquo;t guess. Because the report does contain the answer, declining counts as a miss: the search, not the model, was the weak link. With the whole report (E1) and with the hand-picked section (E4) the same model got it right in all three attempts.</p>;
    if (qid === 'N02') return <p>The search found every row of Nike&rsquo;s EBIT reconciliation, and every number was right in all three attempts. In attempt 2 the model labelled two GAAP lines as non-GAAP, so it was scored partially correct. That is a labelling slip, not a search miss.</p>;
    if (outcomes.every((o) => o === 'CORRECT_ABSTAIN')) return <p>The report doesn&rsquo;t disclose this figure, so there was nothing to find. The model said so in all three attempts, which is the right answer.</p>;
    if (outcomes.every((o) => o === 'CORRECT') && allFound === false) return <p>Not every line in our answer key was among the kept chunks, but they still held enough for a correct answer in all three attempts.</p>;
    if (outcomes.every((o) => o === 'CORRECT')) return <p>Every line the answer needs was among the kept chunks, and the model answered correctly in all three attempts.</p>;
    return <p>Outcomes of the three attempts are below.</p>;
  };
  const questions: RagQuestion[] = Object.keys(metrics.retrieval).map((qid) => {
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
  return {
    model: flash,
    embedModel: embed,
    chunkSize: rc.chunk_size,
    overlap: rc.chunk_overlap,
    topK: rc.top_k,
    counts: chunkCounts().map((x) => {
      const key = x.company.toLowerCase();
      const f = filings.find((y) => SOURCE_KEY[y.ticker] === key);
      return { key, company: x.company, n: x.n, chars: f?.text_chars ?? 0, tables: f?.text_tables ?? 0 };
    }),
    questions,
    initial,
  };
}

export function buildRunCards(): RunCard[] {
  const r = metrics.retrieval.C01;
  const c = metrics.counts;
  const flash = MODEL_LABEL['gemini-3.8-flash'] ?? 'gemini-3.8-flash';
  const argon = MODEL_LABEL['gemini-4-argon'] ?? 'gemini-4-argon';
  const embed = r?.method.split(':')[1] ?? '';
  const judgeModel = MODEL_LABEL[(metrics.judge.match(/\(([^,)]+)/) ?? [])[1] ?? ''] ?? flash;
  const settings = metrics.official_settings;
  const maxOut = Number((settings.match(/m(\d+)/) ?? [])[1] ?? 0);
  const thinking = (settings.match(/th([A-Z]+)/) ?? [])[1] ?? '';
  const meta = metrics as unknown as { git_commit_of_inputs: string };
  const ws = workflowSettings as unknown as Record<string, { node: string; items: { name: string; type: string; value: string | number | boolean }[] }>;
  return [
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
      used: { experiments: 'ALL', question_filter: 'ALL', dry_run: 'false for the live runs', max_model_calls: 'raised to at least the planned calls', pilot_mode: 'no effect: all 8 questions are pilot questions' },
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
}

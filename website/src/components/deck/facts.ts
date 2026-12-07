/* Everything the web deck draws that is not in deck.json, read on the server from src/data/ and passed to
 * the client as one small object. No number on a slide is typed by hand: it comes from here or deck.json. */
import { filingExcerpt, filings, metrics } from '@/lib/data';
import { explorer, lineOf, retrievalChunks } from '@/lib/explorer';
import deckJson from '@/data/deck.json';

export type ExpKey = 'E0' | 'E1' | 'E3' | 'E4';
export interface ExpFacts {
  id: ExpKey;
  label: string;
  completed: number;
  correct: number;
  accuracy: number;
  tokens: number;
  cost: number;
  median: number;
  p90: number;
  confident: number;
  /** Answerable questions the model declined, and answers scored partly right. */
  declined: number;
  partial: number;
}
export interface Chunk { rank: number; id: string; index: number; lines: string; from: number; to: number; score: number; text?: string }
export interface DeckFacts {
  /** The question the deck follows (slide 1). */
  question: string;
  statement: { heading: string; note: string; source: string; columns: string[]; rows: string[][]; line: number; totalLines: number; target: string };
  /** The three plausible figures of slide 2, as lines of the filing. */
  plausible: { key: string; n: number; label: string; value: string }[];
  filings: { company: string; short: 'costco' | 'nike'; tokens: number; chars: number; lines: number; chunks: number }[];
  /** C01: the eight chunks retrieval returned (with their text); C03: the eight it returned and the table it missed. */
  c01: Chunk[];
  c03: Chunk[];
  answerLine: number;
  missed: { from: number; to: number; text: string };
  chunkChars: number;
  topK: number;
  exps: ExpFacts[];
  e2: { planned: number; completed: number; failed: number; code: string };
  grid: { qid: string; cells: Record<ExpKey, { correct: number; completed: number }> }[];
  reductions: { tokens: number; cost: number; latency: number; tokensOracle: number; points: number };
  completedFlash: number;
  /** Planned tests per experiment (E0 to E4) and in total. */
  planned: Record<string, number>;
  plannedTotal: number;
  /** HTTP 401 attempts (expired access token) across all experiments. */
  expired: number;
  confidentErrors: number;
  /** The answer key for N02, the example on the scoring slide and the RAG-misses slide. */
  n02: { label: string; value: number; basis: string; company: string; period: string; unit: string }[];
  n02Answerable: boolean;
  /** The answer key for C01, drawn on the answer form in the 3D scene. */
  c01Key: { label: string; value: number; basis: string; company: string; period: string; unit: string } | null;
}

const LABEL: Record<ExpKey, string> = { E0: 'Without the report', E1: 'Entire report', E3: 'Relevant sections (RAG)', E4: 'Manually selected section' };
const COLS: ExpKey[] = ['E0', 'E1', 'E3', 'E4'];

function chunk(c: { rank: number; id: string; lines: string; score: number; text?: string }, withText: boolean): Chunk {
  const [from, to] = c.lines.split('-').map(Number);
  return { rank: c.rank, id: c.id, index: Number(c.id.split('-')[1]), lines: c.lines, from: from ?? 0, to: to ?? from ?? 0, score: c.score, ...(withText && c.text ? { text: c.text } : {}) };
}

export function deckFacts(): DeckFacts {
  const r01 = metrics.retrieval.C01!;
  const ch01 = retrievalChunks.chunks.C01 ?? [];
  const ch03 = retrievalChunks.chunks.C03 ?? [];
  const qN02 = metrics.questions.N02!;
  const qC01 = metrics.questions.C01!;
  const counts = Object.fromEntries(
    r01.chunks_indexed.split(';').map((p) => {
      const [k, v] = p.split(':').map((s) => s.trim());
      return [k, Number(v)];
    }),
  ) as Record<string, number>;
  const cellText = (t: string) => t.split('|').map((x) => x.trim()).filter(Boolean);
  const plausible = explorer.find.rows.map((r) => {
    const l = lineOf('C01', r.source, r.n) ?? lineOf('C03', r.source, r.n);
    const cells = cellText(l?.text ?? '');
    return { key: r.key, n: r.n, label: cells[0] ?? r.key, value: cells[1] ?? '' };
  });
  const b = metrics.by_experiment;
  const exps = COLS.map((id) => ({
    id,
    label: LABEL[id],
    completed: b[id].n_completed,
    correct: b[id].n_correct,
    accuracy: b[id].accuracy ?? 0,
    tokens: b[id].mean_input_tokens ?? 0,
    cost: b[id].est_cost_per_call_usd ?? 0,
    median: (b[id].latency_median_ms ?? 0) / 1000,
    p90: (b[id].latency_p90_ms ?? 0) / 1000,
    confident: Math.round((b[id].confident_error_rate ?? 0) * b[id].n_completed),
    declined: b[id].outcomes.FALSE_ABSTAIN ?? 0,
    partial: b[id].outcomes.PARTIAL ?? 0,
  }));
  const rel = metrics.reliability.E2;
  const finalErr = Object.entries(rel.final_error_of_unresolved_runs)[0];
  const c = metrics.comparisons;
  const answer = ch01.find((k) => {
    const [f, t] = k.lines.split('-').map(Number);
    return filingExcerpt.line_number >= (f ?? 0) && filingExcerpt.line_number <= (t ?? 0);
  });
  const first = (deckJson as { slides: { visual?: { question?: string } }[] }).slides[0];
  return {
    question: first?.visual?.question ?? '',
    statement: {
      heading: filingExcerpt.heading,
      note: filingExcerpt.note,
      source: filingExcerpt.source,
      columns: filingExcerpt.columns,
      rows: filingExcerpt.rows,
      line: filingExcerpt.line_number,
      totalLines: filingExcerpt.total_lines,
      target: cellText(filingExcerpt.highlight)[0] ?? 'Total revenue',
    },
    plausible,
    filings: filings.map((f) => {
      const short = f.ticker === 'COST' ? 'costco' : 'nike';
      return { company: f.company, short, tokens: f.approx_tokens, chars: f.text_chars, lines: explorer.total_lines[short], chunks: counts[short] ?? 0 };
    }),
    c01: ch01.map((k) => chunk(k, true)),
    c03: ch03.map((k) => chunk(k, false)),
    answerLine: answer ? filingExcerpt.line_number : 0,
    missed: { from: retrievalChunks.missed.start, to: retrievalChunks.missed.end, text: retrievalChunks.missed.text },
    chunkChars: r01.chunk_size,
    topK: r01.top_k,
    exps,
    e2: { planned: rel.planned_runs, completed: rel.completed_runs, failed: rel.unresolved_runs, code: (finalErr?.[0] ?? '').replace('HTTP ', '') },
    grid: Object.keys(metrics.questions).map((qid) => ({
      qid,
      cells: Object.fromEntries(COLS.map((e) => {
        const s = metrics.by_experiment_question[e][qid];
        return [e, { correct: s?.n_correct ?? 0, completed: s?.n_completed ?? 0 }];
      })) as Record<ExpKey, { correct: number; completed: number }>,
    })),
    reductions: {
      tokens: c.e3_vs_e1_input_token_reduction ?? 0,
      cost: c.e3_vs_e1_cost_per_call_reduction ?? 0,
      latency: c.e3_vs_e1_median_latency_reduction ?? 0,
      tokensOracle: c.e4_vs_e1_input_token_reduction ?? 0,
      points: Math.round(((b.E1.accuracy ?? 0) - (b.E3.accuracy ?? 0)) * 1000) / 10,
    },
    completedFlash: metrics.counts.completed_flash_runs,
    planned: { ...metrics.counts.planned_by_experiment },
    plannedTotal: metrics.counts.planned_runs,
    expired: Object.values(metrics.reliability).reduce((n, r) => n + ((r.attempts_by_result as Record<string, number>)['HTTP 401'] ?? 0), 0),
    confidentErrors: exps.reduce((s, e) => s + e.confident, 0),
    n02: qN02.expected.map((e) => ({ label: e.label, value: e.value, basis: e.basis, company: e.company, period: e.period, unit: e.unit })),
    n02Answerable: qN02.answerable,
    c01Key: qC01.expected[0] ? { ...qC01.expected[0] } : null,
  };
}

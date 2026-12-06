import explorerJson from '@/data/filing_explorer.json';
import chunksJson from '@/data/retrieval_chunks.json';

export type Source = 'costco' | 'nike';
export interface ExplorerLine { n: number; text: string; evidence?: boolean }
export interface ExplorerWindow { source: Source; start: number; end: number; lines: ExplorerLine[] }
export interface ExplorerQuestion { location: string; calculation: string | null; formulas: { label: string; formula: string }[]; windows: ExplorerWindow[] }
export interface Explorer {
  total_lines: Record<Source, number>;
  find: { qid: string; rows: { key: string; source: Source; n: number }[] };
  questions: Record<string, ExplorerQuestion>;
}
/** Filing text around each question's evidence, cut from the frozen filings by scripts/sync-data.mjs. */
export const explorer = explorerJson as Explorer;

export interface ChunkText { rank: number; id: string; lines: string; score: number; text: string }
/** The text of the chunks retrieval returned for two questions, and the segment rows it missed for C03. */
export const retrievalChunks = chunksJson as { chunks: Record<string, ChunkText[]>; missed: { source: Source; start: number; end: number; text: string } };

/** A line of the explorer data by its number, searching every window of a question. */
export function lineOf(qid: string, source: Source, n: number): ExplorerLine | undefined {
  for (const w of explorer.questions[qid]?.windows ?? []) {
    if (w.source !== source) continue;
    const l = w.lines.find((x) => x.n === n);
    if (l) return l;
  }
  return undefined;
}
/** Cells of a table row in the filing text: "| Total revenue | 303,154 |" gives ["Total revenue", "303,154"]. */
export const cellsOf = (text: string): string[] => text.split('|').map((c) => c.trim()).filter(Boolean);

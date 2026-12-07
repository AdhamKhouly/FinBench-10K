import metricsJson from '@/data/metrics.json';
import filingsJson from '@/data/filings.json';
import downloadsJson from '@/data/downloads.json';
import workflowsJson from '@/data/workflows.json';
import shotsJson from '@/data/n8n_screenshots.json';
import excerptJson from '@/data/filing_excerpt.json';
import diagramsJson from '@/data/workflow_diagrams.json';
import type { Download, ExpId, Filing, Metrics, ModelAnswer, Run, Workflow } from './types';

export const metrics = metricsJson as unknown as Metrics;
export const filings = filingsJson as Filing[];
export const downloads = (downloadsJson as Download[]).filter((d) => d.exists);
export const workflows = workflowsJson as Workflow[];
export const workflowDiagrams = diagramsJson as { id: string; file: string; href: string; width: number; height: number }[];
export const n8nScreenshots = shotsJson as { file: string; href: string }[];

export const filingExcerpt = excerptJson as { source: string; heading: string; note: string; line_number: number; total_lines: number; highlight: string; columns: string[]; rows: string[][] };

export const EXP_IDS: ExpId[] = ['E0', 'E1', 'E2', 'E3', 'E4'];
/** Experiments with enough completed runs to compare. E2 is excluded from every quality comparison. */
export const COMPARABLE: ExpId[] = ['E0', 'E1', 'E3', 'E4'];
export const QIDS = Object.keys(metrics.questions);

export const MODEL_LABEL: Record<string, string> = { 'gemini-3.8-flash': 'Gemini 3.8 Flash', 'gemini-4-argon': 'Gemini 4 Argon' };
export const SHORT_LABEL: Record<ExpId, string> = {
  E0: 'Without the report', E1: 'Entire report', E2: 'Larger model', E3: 'Selected sections (RAG)', E4: 'Manually selected',
};
export const QUESTION_SHORT: Record<string, string> = {
  C01: 'Costco total revenue',
  C02: 'Costco gross margin %, as Costco defines it',
  C03: 'Costco US segment revenue and share',
  C04: 'Costco e-commerce operating income (not disclosed)',
  N01: 'Nike "operating income" (not reported; EBIT)',
  N02: 'Nike EBIT reconciliation from net income',
  N03: 'Nike Greater China revenue and % change',
  X01: 'Costco vs Nike revenue growth and year-ends',
};
export const CATEGORY_LABEL: Record<string, string> = {
  A_extract: 'Extraction', B_disclosure: 'Disclosure', D_definition: 'Definition',
  E_nongaap: 'Non-GAAP', F_cross: 'Cross-company', G_unanswerable: 'Unanswerable',
};
export const OUTCOME_LABEL: Record<string, string> = {
  CORRECT: 'Correct', CORRECT_ABSTAIN: 'Correctly said the answer wasn\'t in the report', FALSE_ABSTAIN: 'Failed to answer an answerable question',
  PARTIAL: 'Partially correct', CONFIDENT_ERROR: 'Confident error', EXEC_FAIL: 'No answer (API request failed)',
};
export const TAG_LABEL: Record<string, string> = {
  false_abstain: 'Declined an answerable question', no_evidence: 'No evidence quote',
  unsupported_citation: 'A quote not found word for word in the report', exec_fail: 'API failure',
  retrieval_miss: 'The search missed the needed section', basis_mislabel: 'Right number, wrong accounting label',
};

export function parseAnswer(run: Pick<Run, 'model_answer'>): ModelAnswer | null {
  if (!run.model_answer) return null;
  try {
    return JSON.parse(run.model_answer) as ModelAnswer;
  } catch {
    return null;
  }
}

/** Company names as written in prose, keyed the way the data files key the two filings. */
export const SOURCE_KEY: Record<string, 'costco' | 'nike'> = { COST: 'costco', NKE: 'nike' };
export const filingBySource = (source: 'costco' | 'nike') => filings.find((f) => SOURCE_KEY[f.ticker] === source);

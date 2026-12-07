// Visible names for the five experiments on /experiments (CONTENT_GUIDE.md, "Experiment names"). Presentation
// only: the IDs, JSON fields and outcome codes are never renamed. Safe to import from client components.
import type { ExpId } from '@/lib/types';

/** Full descriptive name, shown first, with the ID second. */
export const EXP_NAME: Record<ExpId, string> = {
  E0: 'Ask AI without the annual report',
  E1: 'Give AI the entire annual report',
  E2: 'Try a larger AI model',
  E3: 'Give AI only relevant sections (RAG)',
  E4: 'Give AI a manually selected section',
};

/** Short form for columns, tabs and chart rows. */
export const EXP_SHORT: Record<ExpId, string> = {
  E0: 'Without the report',
  E1: 'Entire report',
  E2: 'Larger model',
  E3: 'Relevant sections (RAG)',
  E4: 'Manually selected section',
};

/** The research question each experiment answers. */
export const EXP_QUESTION: Record<ExpId, string> = {
  E0: 'Can the AI answer without the source document?',
  E1: 'What happens when it has the complete document?',
  E2: 'Would a larger model do better with the same information?',
  E3: 'Can we automatically find the relevant information and cut the text the AI has to read?',
  E4: 'How well does it do when we already know where the answer is?',
};

/** Plain names for the accounting-basis codes in the answer schema. */
export const BASIS_LABEL: Record<string, string> = {
  GAAP_reported: 'GAAP, reported',
  derived_from_GAAP: 'derived from GAAP',
  non_GAAP: 'non-GAAP',
  company_defined_KPI: 'company-defined',
  not_applicable: 'not applicable',
};

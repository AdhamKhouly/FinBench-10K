export type ExpId = 'E0' | 'E1' | 'E2' | 'E3' | 'E4';
export type CompanyScope = 'costco' | 'nike' | 'both';

export interface Run {
  run_id: string;
  experiment_id: ExpId;
  model: string;
  run_number: number;
  qid: string;
  category: string;
  company_scope: CompanyScope;
  key_answerable: boolean;
  exec_status: string;
  http_code: string;
  error: string;
  attempts: number;
  timestamp: string;
  context_mode: string;
  final_outcome: string;
  numeric_case_score: number | '';
  narrative_status: string;
  l2_entity_period_ok: boolean | '';
  l7_abstain_match: boolean | '';
  components_json: string;
  error_tags: string;
  model_answerable: boolean | null;
  schema_valid: boolean | null;
  quotes_total: number | null;
  quotes_found: number | null;
  retrieval_hit: boolean | null;
  input_tokens: number | null;
  cached_input_tokens: number | null;
  output_tokens: number | null;
  thinking_tokens: number | null;
  latency_ms: number | null;
  est_cost_usd: number | null;
  est_cost_usd_no_cache: number | null;
  model_answer: string;
  judge: null | { mode: string; key_points_hit: number; key_points_total: number; contradiction_found: boolean; reasoning: string };
}

export interface Slice {
  n_planned: number;
  n_completed: number;
  n_api_failed: number;
  repeats: number;
  n_correct: number;
  accuracy: number | null;
  accuracy_sd_across_repeats: number | null;
  accuracy_per_repeat: number[];
  numeric_accuracy: number | null;
  n_answerable_completed: number;
  n_unanswerable_completed: number;
  confident_error_rate: number | null;
  abstention_accuracy: number | null;
  false_abstain_rate_answerable: number | null;
  evidence_answers_with_quotes: number;
  evidence_answers_without_quotes: number;
  evidence_accuracy: number | null;
  evidence_quotes_total: number;
  evidence_quotes_verbatim: number;
  schema_compliance: number | null;
  exec_fail_rate: number | null;
  consistency: number | null;
  consistency_questions: number;
  consistent_questions: number;
  mean_input_tokens: number | null;
  mean_cached_input_tokens: number | null;
  mean_output_tokens: number | null;
  mean_thinking_tokens: number | null;
  latency_median_ms: number | null;
  latency_p90_ms: number | null;
  est_cost_per_call_usd: number | null;
  est_cost_total_usd: number | null;
  est_cost_per_correct_usd: number | null;
  est_cost_per_call_usd_no_cache: number | null;
  est_cost_per_correct_usd_no_cache: number | null;
  retrieval_hit_rate: number | null;
  outcomes: Record<string, number>;
}

export interface ExpectedValue { label: string; company: string; period: string; value: number; unit: string; basis: string }
export interface Question {
  category: string;
  company_scope: CompanyScope;
  question: string;
  answerable: boolean;
  expected: ExpectedValue[];
  key_points: string[];
}
export interface RetrievalInfo {
  method: string;
  top_k: number;
  chunk_size: number;
  chunk_overlap: number;
  chunks_indexed: string;
  context_chars: number;
  key_quotes: { quote: string; in_retrieved_context: boolean }[];
  all_key_quotes_retrieved: boolean | null;
  e3_outcomes: string[];
  chunks: { rank: number; id: string; lines: string; score: number; preview: string }[];
}
export interface Reliability {
  model: string;
  planned_runs: number;
  attempts: number;
  completed_runs: number;
  unresolved_runs: number;
  attempts_by_result: Record<string, number>;
  final_error_of_unresolved_runs: Record<string, number>;
  first_attempt_utc: string;
  last_attempt_utc: string;
}
export interface Metrics {
  scorer: string;
  judge: string;
  official_settings: string;
  answer_key_status: string;
  counts: {
    sheet_rows: number; planned_runs: number; canonical_runs: number; completed_runs: number; completed_flash_runs: number;
    completed_argon_runs: number; unresolved_api_failures: number; superseded_failed_attempts: number;
    excluded_legacy_no_run_id: number; excluded_pilot_settings: number; questions: number; companies: number;
    judge_results_reused: number; planned_by_experiment: Record<ExpId, number>;
  };
  experiments: Record<ExpId, { label: string; model: string; context: string; repeats: number }>;
  by_experiment: Record<ExpId, Slice>;
  by_experiment_question: Record<ExpId, Record<string, Slice>>;
  by_experiment_category: Record<ExpId, Record<string, Slice>>;
  by_experiment_company: Record<ExpId, Record<CompanyScope, Slice>>;
  comparisons: Record<string, number>;
  reliability: Record<ExpId, Reliability>;
  retrieval: Record<string, RetrievalInfo>;
  error_tags: Record<string, number>;
  questions: Record<string, Question>;
  pricing: {
    prices: Record<string, { input_per_mtok: number; cached_input_per_mtok: number; output_per_mtok: number }>;
    formula: string;
    note: string;
    judge_calls: number;
    judge_est_cost_total_usd: number;
    benchmark_est_cost_total_usd: number;
  };
}

export interface ModelAnswer {
  answerable: boolean;
  company?: string;
  fiscal_period?: string;
  values: { label: string; company?: string; period?: string; value: number | null; unit?: string; basis?: string }[];
  answer_text: string;
  evidence: { source: string; quote: string }[];
}

export interface Filing {
  company: string; ticker: string; form: string; fiscal_year: number; period_end: string; filing_date: string;
  accession_number: string; source_url: string; text_chars: number; text_tables: number; text_sha256: string; approx_tokens: number;
}
export interface Download { key: string; label: string; file: string; href: string; exists: boolean; bytes: number }
export interface Workflow { id: string; file: string; name: string; node_count: number; nodes: { name: string; type: string }[] }

export interface DeckVisual { type: string; [k: string]: unknown }
export interface DeckSlide {
  n: number; id: string; chapter?: string; title: string; kicker?: string; body?: string[];
  visual?: DeckVisual; reveal?: unknown[]; notes?: string; narration?: string; glossary?: { term: string; plain: string }[];
  /** Backup slide for questions: shown after the narrated deck, never narrated or auto-played. */
  appendix?: boolean;
}
export interface Deck { slides: DeckSlide[]; [k: string]: unknown }
export interface NarrationEntry {
  slide: number; id: string; title: string; audio: string | null; captions: string | null;
  cues: { start: number; end: number; text: string }[]; transcript: string; duration_seconds: number | null;
}

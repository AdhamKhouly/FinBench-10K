# `results/final/`: data dictionary

The canonical results of the benchmark. Every file except this README is written by
`python3 tools/build_final_results.py` from the saved spreadsheet export in
`results/raw/sheet_snapshot_2026-12-05/`. The build makes no network call and calls no model. Do not edit
these files by hand; change the inputs or the code and rebuild.

`metrics.json` is the single source of the numbers in the report, the deck and the website.
`docs/FINDINGS.md` restates them with their definitions.

| File | Rows | What it is |
|---|---:|---|
| `metrics.json` | | All headline metrics, counts, comparisons, retrieval diagnostics and pricing |
| `canonical_runs.csv` | 104 | One row per planned run: outcome, scores, tokens, latency, cost and the model's answer |
| `canonical_runs.json` | 104 | The same rows as JSON, plus the full judge record where a judge call was made |
| `attempt_history.csv` | 259 | Every row of the results spreadsheet with its disposition (the retry history) |
| `scored_results.csv` | 104 | The `Scored Results` tab as the corrected WF-C produces it |
| `summary.csv` | 75 | The `Summary` tab as the corrected WF-C produces it |
| `finbench_report.md` | | The Markdown report returned by the last WF-C node |
| `price_sheet.json` | | List prices used for the cost estimates |
| `verification.json` | | Checks the build ran on its own output |

Conventions: timestamps are UTC, ISO 8601. Latency is in milliseconds. Costs are in US dollars and are
list-price estimates (`docs/COSTS.md`). Rates are fractions from 0 to 1. An empty cell or `null` means "not
applicable" or "not available", never zero.

## Run ID

```
<experiment>|<model>|<question>|r<repeat>|ANS_<prompt version>|SCH_<schema version>|<settings>|<commit>
```

## `canonical_runs.csv` and `canonical_runs.json`

| Column | Meaning |
|---|---|
| `run_id` | Unique ID of the planned run |
| `experiment_id` | `E0` to `E4` |
| `model` | `gemini-3.8-flash` or `gemini-4-argon` |
| `run_number` | Repeat number, 1 to 3 (1 only for E0) |
| `qid` | Question ID: `C01` to `C04`, `N01` to `N03`, `X01` |
| `category` | `A_extract`, `B_disclosure`, `D_definition`, `E_nongaap`, `F_cross`, `G_unanswerable` |
| `company_scope` | `costco`, `nike` or `both` |
| `key_answerable` | Whether the answer key says the question can be answered from the filing |
| `exec_status` | `OK` if the call returned a parsed answer; `HTTP_ERROR` if the run never got a response |
| `http_code` | HTTP status of the canonical attempt when it failed (429 for the 23 unresolved runs) |
| `error` | Error text of the canonical attempt when it failed |
| `attempts` | Number of attempts made for this run ID, including failed ones |
| `timestamp` | Time of the canonical attempt |
| `context_mode` | `none`, `full_filing`, `retrieval:embedding:text-embedding-005` or `oracle` |
| `final_outcome` | Outcome class after the judge: `CORRECT`, `CORRECT_ABSTAIN`, `PARTIAL`, `FALSE_ABSTAIN`, `EXEC_FAIL` (and, unused here, `INCOMPLETE_NARRATIVE`, `CONFIDENT_ERROR`, `CONTRADICTORY_ABSTAIN`, `PENDING_JUDGE`) |
| `deterministic_outcome` | Outcome from the numeric score, the company and period check and the abstention flag alone, before any judge result. Equal to `final_outcome` in all 104 rows, because the judge passed every case it was asked about |
| `numeric_case_score` | Sum of the weights of the correct components, 0 to 1. Empty for an unanswerable question and for failed runs |
| `abstention_status` | `not_applicable`, `not_abstained`, `pass`, `fail_values`, `fail_text`, `pending_judge` |
| `narrative_status` | `not_applicable`, `pass`, `fail`, `pending_judge`. Applies to N01 and X01 |
| `l2_entity_period_ok` | Whether the answer's company and fiscal period match the key |
| `l7_abstain_match` | Whether the model's `answerable` flag matches the key |
| `components_json` | Status of each expected component: `correct`, `wrong_value`, `wrong_unit`, `wrong_basis`, `missing` |
| `error_tags` | Tags separated by `; `. See `docs/EVALUATION.md` section 3 |
| `model_answerable` | The model's `answerable` flag |
| `schema_valid` | Whether the answer validates against `ANSWER_SCHEMA_v2` |
| `quotes_total` | Number of evidence quotes in the answer |
| `quotes_found` | Number of those found verbatim (whitespace-normalized) in the filing they name |
| `retrieval_hit` | E3 only: whether every key evidence quote is in the retrieved context. Empty for the unanswerable question and for other experiments |
| `judge_mode` | `L6` where the judge checked narrative key points; empty otherwise |
| `judge_key_points_hit`, `judge_key_points_total` | The judge's count of key points met, and the number required |
| `input_tokens` | Prompt tokens, including cached ones |
| `cached_input_tokens` | Prompt tokens served from the implicit cache |
| `output_tokens` | Answer tokens |
| `thinking_tokens` | Thinking tokens. Not reported for the Argon run |
| `latency_ms` | Time from request to response, measured in n8n |
| `est_cost_usd` | Estimated cost of the call, with the cache discount |
| `est_cost_usd_no_cache` | Estimated cost with every input token at the full input price |
| `model_answer` | The model's answer as a JSON string (`answerable`, `company`, `fiscal_period`, `values`, `answer_text`, `evidence`) |
| `judge` (JSON file only) | The judge record: `ok`, `error`, `mode`, `version`, `model`, `latency_ms`, token counts, `quote_supports_answer`, `key_points_hit`, `key_points_total`, `contradiction_found`, `reasoning`. `null` where no judge call was made. `quote_supports_answer` is returned by the schema but not used in `L6` mode |

## `attempt_history.csv`

One row per row of the `Benchmark Results` tab, in sheet order.

| Column | Meaning |
|---|---|
| `sheet_row` | Row number in the exported tab (the header is row 1). For reference only; no rule uses it |
| `disposition` | `canonical_success` (81), `canonical_unresolved_failure` (23), `superseded_failed_attempt` (153), `excluded_legacy_no_run_id` (1), `excluded_pilot_settings` (1). See `docs/DATA_CLEANING.md` |
| `experiment_id`, `model`, `qid`, `run_number`, `run_id` | As above. `run_id` is empty for the legacy pilot row |
| `settings` | Generation settings string. `tdefault-m8192-thMEDIUM` for planned runs; `t0-m4096` for the excluded pilot run |
| `attempt_number` | Position of this attempt among the attempts of its run ID, in time order. Empty for the two excluded pilot rows |
| `attempts_for_run` | Total attempts for that run ID. Empty for the two excluded pilot rows |
| `status` | `OK` or `HTTP_ERROR` as written by WF-B. Empty for the legacy pilot row |
| `http_code` | 401, 429 or 503 for failed attempts |
| `error` | Error text returned by the API |
| `timestamp` | Time of the attempt |
| `latency_ms`, `input_tokens`, `output_tokens`, `thinking_tokens` | As above. Empty for failed attempts |
| `context_mode` | As above |
| `git_commit` | Commit the inputs were fetched from (`d4db9b4`) |

## `scored_results.csv`

The `Scored Results` tab: one row per run, in the 26-column layout WF-C writes to Google Sheets.

| Column | Meaning |
|---|---|
| `run_id`, `experiment_id`, `model`, `run_number`, `qid`, `category` | As above |
| `exec_status`, `schema_valid` | As above |
| `final_outcome`, `deterministic_outcome`, `numeric_case_score`, `abstention_status`, `narrative_status`, `l2_entity_period_ok`, `l7_abstain_match`, `components_json`, `error_tags` | As above |
| `quotes_found`, `quotes_total` | As above |
| `l4_quote_found` | True when the answer has at least one quote and every quote is verbatim. False when a quote is not found or there is no quote. Empty for failed runs |
| `input_tokens`, `output_tokens`, `thinking_tokens`, `latency_ms`, `est_cost_usd` | As above |
| `details_json` | Extra detail as JSON: `scorer_version`, `hints`, `extra_values`, `attempts`, `exec_error`, `settings`, `timestamp`, `total_tokens`, `cached_tokens`, `quotes_wrong_source`, `retrieval_hit`, and the `judge` record where there is one |

## `summary.csv`

The `Summary` tab: 5 rows by configuration, 30 by configuration and category, 40 by configuration and
question.

| Column | Meaning |
|---|---|
| `table` | `by_config`, `by_config_category` or `by_config_question` |
| `experiment_id`, `model` | The configuration |
| `group` | `ALL`, a category, or a question ID |
| `n_cases` | Planned runs in the group |
| `runs` | Number of repeats |
| `accuracy` | Share of completed runs that are `CORRECT` or `CORRECT_ABSTAIN` (mean of the per-repeat shares) |
| `accuracy_sd` | Standard deviation of the per-repeat accuracy. Empty with fewer than 2 repeats |
| `numeric_accuracy` | Share of completed answerable runs with numeric score 1 and the right company and period |
| `mean_numeric_score` | Mean numeric score over completed answerable runs |
| `confident_error_rate` | Share of completed runs that are `CONFIDENT_ERROR` |
| `abstention_accuracy` | Share of parsed answers whose `answerable` flag matches the key |
| `evidence_accuracy` | Among parsed answers with at least one quote, the share whose every quote is verbatim |
| `schema_compliance` | Share of completed runs with a schema-valid answer |
| `exec_fail_rate` | Share of planned runs without a parsed answer |
| `pending_judge` | Number of runs still waiting for a judge result (0 everywhere) |
| `mean_input_tokens`, `mean_output_tokens`, `mean_thinking_tokens` | Means over runs with token data |
| `n_completed` | Planned runs for which the API returned a response. Replaced `mean_total_tokens` on 5 December 2026 to stay within the 26-column limit |
| `latency_median_ms`, `latency_p90_ms` | Median and 90th percentile latency of parsed answers |
| `cost_per_call_usd` | Mean estimated cost per completed call |
| `cost_per_correct_usd` | Total estimated cost divided by the number of correct answers. Empty when there is none |
| `consistency` | Share of questions with 2 or more completed repeats that got the same outcome class and the same values each time |
| `retrieval_hit_rate` | E3 only: share of answerable-question runs whose retrieved context holds every key evidence quote |

## `metrics.json`

| Key | Content |
|---|---|
| `generated_from`, `git_commit_of_inputs`, `scorer`, `judge`, `official_settings`, `answer_key_status` | Provenance |
| `counts` | Sheet rows (259), planned and canonical runs (104), completed runs (81: 80 Flash, 1 Argon), unresolved API failures (23), superseded failed attempts (153), the two excluded pilot rows, planned runs by experiment, questions (8), companies (2), judge results reused (18) |
| `experiments` | Label, model, context description and repeats for E0 to E4 |
| `by_experiment` | Per experiment: `n_planned`, `n_completed`, `n_api_failed`, `repeats`, `n_correct`, `accuracy`, `accuracy_sd_across_repeats`, `accuracy_per_repeat`, `numeric_accuracy`, `mean_numeric_score`, `n_answerable_completed`, `n_unanswerable_completed`, `confident_error_rate`, `abstention_accuracy`, `false_abstain_rate_answerable`, `correct_abstain_rate_unanswerable`, `evidence_answers_with_quotes`, `evidence_answers_without_quotes`, `evidence_accuracy`, `evidence_quotes_total`, `evidence_quotes_verbatim`, `schema_compliance`, `exec_fail_rate`, `consistency`, `consistency_questions`, `consistent_questions`, mean and total token counts (input, cached input, output, thinking), `latency_median_ms`, `latency_p90_ms`, `latency_min_ms`, `latency_max_ms`, `est_cost_per_call_usd`, `est_cost_total_usd`, `est_cost_per_correct_usd`, the two `_no_cache` cost variants, `retrieval_hit_rate`, `outcomes` (count per outcome class) |
| `by_experiment_question`, `by_experiment_category`, `by_experiment_company` | The same fields for each question, category and company scope within each experiment |
| `comparisons` | E3 and E4 against E1: reduction in input tokens, cost per call (with and without caching), cost per correct answer (E3) and median latency |
| `reliability` | Per experiment: planned runs, attempts, completed and unresolved runs, attempts by result (`OK`, `HTTP 401`, `HTTP 429`, `HTTP 503`), final error of unresolved runs, first and last attempt time |
| `retrieval` | Per question: method, `top_k`, chunk size and overlap, chunks indexed, context length and SHA-256, each key quote and whether it was retrieved, the E3 outcomes, and the retrieved chunks (rank, ID, line range, similarity score, preview) |
| `error_tags` | Count of runs per error tag |
| `questions` | Per question: category, company scope, question text, answerable flag, expected components, key points |
| `pricing` | Prices, the cost formula, number and estimated total cost of judge calls, estimated total cost of benchmark calls |

Note: E2's fields in `by_experiment` describe one completed run. They are kept for completeness and must not
be compared with the other configurations.

## `price_sheet.json`

`unit` (USD per 1 million tokens), `basis` (list prices, standard tier), and for each model
`input_per_mtok`, `cached_input_per_mtok`, `output_per_mtok`. The values match the official Vertex AI list
prices for the global endpoint, read on 5 December 2026. Sources and what was verified: `docs/COSTS.md`.

## `verification.json`

| Key | Meaning | Value |
|---|---|---|
| `planned_runs_104` | The plan has 104 runs | true |
| `canonical_runs_104_unique_run_ids` | 104 canonical rows, all run IDs distinct | true |
| `per_experiment_counts`, `per_experiment_counts_as_planned` | 8, 24, 24, 24, 24 | true |
| `pilot_rows_excluded` | One row with no run ID, one with `t0-m4096` settings; none in the canonical set | 1, 1, true |
| `every_successful_attempt_is_canonical` | All 81 successful attempts of planned runs are canonical | true |
| `failure_history_rows_kept` | Failed attempts kept in the history | 176 |
| `history_rows_equal_sheet_rows` | 259 history rows for 259 sheet rows | true |
| `reference_scorer_agrees_on_all_canonical_runs` | The Python reference scorer gives the same result as WF-C on every run | true |
| `wf_c_summary_cells_matching_python` | Summary cells that equal the independent Python recomputation | 1,500 |
| `judge_calls_made_during_build`, `model_calls_made_during_build` | Calls made by the build | 0, 0 |

## `finbench_report.md`

The tables WF-C returns as Markdown: quality, tokens, latency and cost by configuration; outcome classes;
accuracy by category and by question; error tags; notes. Its `generated` timestamp changes on every build;
nothing else does.

## Caveats

- The answer key is `PENDING_VERIFICATION`. Scores are provisional (`docs/ANSWER_KEY_AUDIT.md`).
- The judge is not validated against human labels (`labels/`).
- Costs are estimates (token counts times verified list prices), not billing data.

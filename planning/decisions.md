# Decision log

Dated decisions that changed what was run, how it was scored or what is reported. The log is limited to
decisions for which the repository holds evidence; it was compiled on 5 December 2026 from the files named in
the last column, not from meeting notes. It does not record who took each decision. Decisions the team took
elsewhere should be added by the team.

Add new entries at the bottom. An entry that changes a key value, a tolerance, a question or a scoring rule
must also say which runs were re-scored.

## Decisions

| # | Date | Decision | Reason | Effect on results | Evidence |
|---:|---|---|---|---|---|
| 1 | 2 Dec 2026 | Match answer components by identity (company, fiscal year, unit dimension, label phrases), not by nearest value | Nearest-value matching gave full marks to swapped figures in the test cases | Defines every numeric score (`SCORER_SPEC_v2`) | `planning/scoring_spec.md` sections 2 and 9; `planning/data_validation.md` section 4 |
| 2 | 2 Dec 2026 | Use answer schema v2 and prompt `ANS_v2`: evidence as a list of sourced quotes; each value carries its own company and year; an abstention must not state a figure | Needed for identity matching and for checking quotes per filing | Version 1 was never run, so nothing was re-scored | `planning/data_validation.md` section 4; `prompts/answer_v2.txt` |
| 3 | 2 Dec 2026 | N01: only EBIT earns numeric credit; the row is answerable, so declining is a false abstention | The filing reports no operating income line; a derived 3,797 is not a reported figure | Defines the N01 score | `planning/data_validation.md` sections 4 and 5 |
| 4 | 2 Dec 2026 | C04: a correct abstention needs `answerable = false`, no values, and no figure for the item in the text | An answer that declines and still estimates a figure is not a clean refusal | Adds the `CONTRADICTORY_ABSTAIN` class. No run fell in it | `planning/scoring_spec.md` section 4 |
| 5 | 2 Dec 2026 | Report the numeric score and the narrative result separately; a missing key point gives `INCOMPLETE_NARRATIVE`, not a lower numeric score | Keeps deterministic results apart from judge-dependent ones | No run fell in the class | `planning/scoring_spec.md` sections 5 and 6 |
| 6 | 2 Dec 2026 | Tolerances: 0.005 on X01 growth rates (not 0.1); 0.5 on N03 percentage changes | At 0.1 the scorer would accept Costco's net-sales growth (10.13%) for total-revenue growth (10.14%). N03's changes are printed as whole percentages | Defines the X01 and N03 scores. **Still needs team agreement** | `planning/data_validation.md` section 5 |
| 7 | 2 Dec 2026 | Keep all key rows at `PENDING_VERIFICATION` until a member other than the author verifies them | The rows were drafted with AI assistance by one author | All scores are provisional | `data/answer_key.csv`; `planning/data_validation.md` |
| 8 | By 5 Dec 2026 | Run the benchmark on the 8 pilot questions, not the planned 26 | The planned 26 were not completed (`docs/FINDINGS.md`). The reason is not recorded | Sample of 8. Short of the 20 to 30 cases the assignment asks for; reported as a limitation | `data/questions.csv`; `docs/FINDINGS.md` |
| 9 | By 5 Dec 2026 | Three workflows instead of the runbook's WF-B, WF-J and WF-R: the judge runs inside WF-C, and embedding retrieval runs inside WF-A, which also re-verifies the frozen inputs | One runner covers all experiments by configuration; scoring and judging share inputs, and judge results can be reused | None on scores | `workflows/README.md`; `tools/build_workflows.py` |
| 10 | By 5 Dec 2026 | E3 uses embedding retrieval: `text-embedding-005`, 1,000-character chunks, 200 overlap, top 8 per company, contexts frozen before the runs | A single fixed configuration that can be reproduced | One retrieval setting only; reported as a limitation | `results/raw/sheet_snapshot_2026-12-05/retrieval_contexts.csv` |
| 11 | 5 Dec 2026 | Run the judge in `required` mode only (narrative key points, and abstentions whose text contains a figure). L5, whether the quotes support the answer, was not run | Limits judge calls to where the scoring specification needs them | 18 judge calls. Evidence accuracy checks that quotes exist, not that they support the answer | `results/final/metrics.json`; `workflows/README.md` |
| 12 | 5 Dec 2026 | Stop E2 after the HTTP 429 errors. No further requests, no substitute model or provider, no purchased capacity | Reason not recorded beyond the outcome. `docs/FINDINGS.md` notes that one answer is not a sample | E2 reported as 1 of 24 completed and excluded from all comparisons. The model-effect comparison was not made | `results/final/attempt_history.csv`; `docs/FINDINGS.md` |
| 13 | 5 Dec 2026 | Export the spreadsheet before any change and build the final results from that snapshot | Keeps a raw record and makes the results reproducible without API calls | None on scores | `results/raw/sheet_snapshot_2026-12-05/`; `tools/build_final_results.py` |
| 14 | 5 Dec 2026 | Exclude the two pilot rows: one with no run ID, one E1 / C01 run with settings `t0-m4096`. WF-C gets an `official_settings` setting (default `tdefault-m8192-thMEDIUM`) and ignores other settings | They are not runs of the plan. The second was being counted as a 25th E1 case | 105 cases became 104. E1 accuracy unchanged (the pilot answer was correct) | `docs/DATA_CLEANING.md`; `workflows/src/c_score.js` |
| 15 | 5 Dec 2026 | Keep one observation per run ID: the successful attempt if there is one, otherwise the last failed attempt. Identify rows by run ID and settings, never by row number | A retry is not a new run | 153 failed attempts kept as history, not scored | `docs/DATA_CLEANING.md` |
| 16 | 5 Dec 2026 | Quality metrics use completed runs only. An HTTP error is an execution failure, reported as the exec-fail rate. `n_completed` replaces `mean_total_tokens` in the Summary tab | An API failure says nothing about answer quality. The column swap keeps the tab within 26 columns | E2's 23 failures no longer count as wrong answers | `workflows/src/c_summary.js` |
| 17 | 5 Dec 2026 | Tag answers with no quote as `no_evidence`, not `unsupported_citation`, and leave them out of evidence accuracy | Quoting nothing is not the same failure as quoting something that is not in the filing | 20 declined answers are outside evidence accuracy. E1 evidence accuracy is 18 of 21 | `workflows/src/c_finalize.js` |
| 18 | 5 Dec 2026 | Count `CORRECT_ABSTAIN` as correct in accuracy | A correct refusal is the right answer to C04 | E0's 12.5% is one correct refusal. The scoring specification asked the team to confirm this choice | `planning/scoring_spec.md` section 6; `workflows/src/c_summary.js` |
| 19 | 5 Dec 2026 | Publish sanitized workflow JSON: no credential IDs, spreadsheet ID, n8n instance ID or GCP project. Importable private copies stay in git-ignored `workflows/private/` | So that the submitted files contain no account identifiers | None on scores. Anyone importing must set credentials, project and spreadsheet | `tools/build_workflows.py` (`sanitize`); `.gitignore` |
| 20 | 5 Dec 2026 | Correct the Argon cached-input price in the price sheet from $0.40 to $0.20 per million tokens | The pricing page lists $0.20 | None: the one Argon run had no cached tokens | `results/final/price_sheet.json`; `docs/COSTS.md` |
| 21 | 5 Dec 2026 | Do not use the `WRONG_FLAGGED` outcome class; do the hedging check by keyword search and reading | `SCORER_SPEC_v2` does not implement the class, and no completed answer was a confident error | None | `docs/EVALUATION.md` section 6 |
| 22 | 5 Dec 2026 | Prepare the judge-validation and scorer-audit sheets with all human columns empty; fixed seed 808 | Human labels must come from people. The seed makes the sample reproducible | None until the sheets are filled | `labels/`; `tools/make_label_sheets.py` |
| 23 | 5 Dec 2026 | Record the price sheet as verified against the official Vertex AI pricing page (global endpoint), read directly on 5 December 2026. The embedding price ($0.000025 per 1,000 characters) and the rule that only requests returning 200 are charged were read on the same page | The earlier documents relied on the Gemini Developer API price list alone, because the Vertex AI page had not yet been read | None: no price changed. Costs remain estimates; billing was not checked. The one-time E3 embedding cost is now estimated at about $0.02, outside the per-call figures | `docs/COSTS.md` section 3; `results/final/price_sheet.json` |
| 24 | 5 Dec 2026 | Add one review workbook for all human checks, with all human cells empty and no judge or scorer verdicts; `labels/agreement.py` reads it as well as the CSV sheets | To make human verification quicker. The items and their order are the same as in the CSV sheets | None until the workbook is filled | `labels/FinBench-10K_Human_Review.xlsx`; `tools/make_label_sheets.py`; `docs/HUMAN_VERIFICATION_GUIDE.md` |

## Open decisions

These are not settled. They are listed so that they are not mistaken for agreed positions.

| Topic | What needs deciding | Where |
|---|---|---|
| Answer key | Independent verification of all 8 rows; second search for C04 | `docs/ANSWER_KEY_AUDIT.md` |
| N01 and X01 wording, N02 weights, C02 basis labels, tolerances (entry 6) | Team agreement | `planning/data_validation.md` section 10 |
| Correct abstentions in accuracy (entry 18) | Team confirmation | `planning/scoring_spec.md` section 6 |
| Case count | Keep 8 cases as a disclosed pilot, or add 12 verified questions to reach the brief's 20 (about 120 Flash calls, an estimated $1.7 to $2.7). No new run has been made; the owner must approve. Ask the instructor whether 20 is mandatory | `docs/ASSIGNMENT_COMPLIANCE.md` |
| E2 | Leave as documented, or retry before 15 December 2026, when the model ID starts routing to a different model | `docs/REPRODUCIBILITY.md` |
| Presentation length; AI-generated slides and synthetic narration | Not specified in the announcement. Ask the instructor | `docs/RUBRIC_CHECKLIST.md` |

## Errata

None logged. An erratum is any change to a question, an expected value, a tolerance or a scoring rule after
results were reported. Record the date, the change, the reason and the runs re-scored.

| Date | Change | Reason | Runs re-scored |
|---|---|---|---|
| | | | |

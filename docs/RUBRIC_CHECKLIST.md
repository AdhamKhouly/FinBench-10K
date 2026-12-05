# Compliance checklist

Two lists: what the BA808 project announcement asks for, and the runbook's final submission checklist (§14).
Status values: **Done**, **Partial**, **Not done**, **Needs human**.

The 20 to 30 cases requirement (row 3) is analysed in `docs/ASSIGNMENT_COMPLIANCE.md`, with the cost of closing
the gap. The human checks are walked through in `docs/HUMAN_VERIFICATION_GUIDE.md`.

Paths under `report/`, `presentation/` and `website/` are produced separately from this documentation.
Confirm they exist and are final before submitting.

## 1. Assignment (project announcement)

| # | Requirement | Status | Evidence | Note |
|---|---|---|---|---|
| 1 | A real business problem, framed as a data team would meet it | Needs human | Memo in `report/`; `docs/METHODOLOGY.md` section 1 | The framing is drafted. The team must confirm it is the problem they want to present |
| 2 | A golden dataset built by the team, with known correct answers | Partial | `data/questions.csv`, `data/answer_key.csv`, `docs/ANSWER_KEY_AUDIT.md` | 8 rows exist. All are `PENDING_VERIFICATION`: drafted with AI and audited with AI, not verified by a second person |
| 3 | 20 to 30 cases | Partial | `data/questions.csv` | **8 of 20 to 30.** The planned 26 were not completed. Stated in `docs/LIMITATIONS.md`. Reading of the brief and the smallest fix: `docs/ASSIGNMENT_COMPLIANCE.md` |
| 4 | Easy cases, hard cases, and "cannot determine" cases | Partial | `docs/METHODOLOGY.md` section 3 | Six categories and one unanswerable question (C04), but one or two questions per category |
| 5 | Several configurations: model, prompt, tools or retrieval | Partial | `docs/EXPERIMENT_CONFIG.md` | Four context configurations completed on one model. The second model (E2) is incomplete. Prompt was not varied |
| 6 | Repeated runs with mean and variance | Done | `results/final/metrics.json`, `docs/FINDINGS.md` | 3 repeats for E1, E3, E4; SD of accuracy and a consistency measure reported. E0 has 1 repeat by design |
| 7 | Accuracy, latency and cost per configuration | Done | `docs/FINDINGS.md`, `results/final/summary.csv` | Costs are estimates at verified list prices, not billing (`docs/COSTS.md`) |
| 8 | Trade-off frontier | Partial | `docs/FINDINGS.md` (headline table and comparisons); chart in `report/` or `presentation/` | Four Flash points. Without E2 the frontier has no model dimension |
| 9 | A recommendation memo, 2 to 3 pages, for a business audience | Needs human | `report/` | Drafted with AI. The team must review it against `docs/FINDINGS.md` and own the recommendation |
| 10 | "Is your judge any good?": evidence that the dataset and scoring are sufficient | Partial | `docs/EVALUATION.md`, `docs/LIMITATIONS.md`, `labels/` | The weaknesses are documented honestly. The judge itself is **not validated** (row 11) |
| 11 | Judge validation against human labels | Not done | `labels/FinBench-10K_Human_Review.xlsx`, `labels/judge_validation_sheet.csv`, `labels/labeling_guide.md`, `labels/agreement.py` | Materials prepared, no labels entered. Only 18 judge decisions exist, all passes |
| 12 | Scorer checked by hand | Not done | `labels/scorer_audit_sheet.csv` | Materials prepared. The automated parity with the reference scorer (104 of 104) is **not** a human audit |
| 13 | Benchmark not too easy: show where it fails | Partial | `docs/FINDINGS.md` ("What each experiment showed") | Real failures exist in E0 and E3 (C03 retrieval miss, N02 basis mislabel). E1 and E4 are at 100%, so the questions do not stress the full-filing configuration |
| 14 | Final review in Session 7 (7 to 9 December 2026) with the slide deck | Needs human | `presentation/` | Deck drafted with AI. The team must review, rehearse and present |
| 15 | Submit the n8n workflows so results can be re-run | Done | `workflows/*.json`, `workflows/README.md`, `docs/REPRODUCIBILITY.md` | Sanitized exports: credentials, spreadsheet and project must be set after import. Not yet imported into a fresh workspace by a second person |
| 16 | Everything needed to re-run and verify results | Partial | `docs/REPRODUCIBILITY.md`, `results/raw/`, `results/final/` | Offline rebuild from the snapshot is complete and deterministic. A live re-run cannot reproduce exact figures, and E2 may fail again |
| 17 | Plus/delta check-in notes (encouraged) | Needs human | `planning/plus_delta_TEMPLATE.md` | Empty template only. No notes were written on the team's behalf. If no check-ins were held, say so |
| 18 | GRPI (due Session 5) and the link to the ES711 team contract | Needs human | Not in this repository | Confirm it was submitted. Decide whether to include a copy in the submission |
| 19 | Presentation length | Needs human | | **Not specified in the announcement or the syllabus.** Confirm with the instructor |
| 20 | Policy on AI-generated slides or narration | Needs human | `docs/AI_DISCLOSURE.md` | **Not specified in the announcement.** The syllabus AI policy says "The default is: use it" for the final project and "Verification is always your responsibility"; it also points to the Academic Conduct Code. Neither document mentions AI-generated slides or narration. Confirm with the instructor before using the synthetic narration |
| 21 | Anything else useful | Done | `docs/`, `tests/`, `tools/`, `website/` | |

## 2. Runbook §14 final submission checklist

| # | Item | Status | Evidence | Note |
|---|---|---|---|---|
| 1 | `data/questions.csv`, `data/answer_key.csv` | Partial | `data/` | Present, 8 rows. Not verified by a second person |
| 2 | Tag `golden-v1.0` | Not done | `git tag` returns nothing | Tag only after the key is verified |
| 3 | `data/disagreements.md` | Not done | | No verification has taken place, so no disagreement has been recorded. Create it if one arises |
| 4 | `frozen/` HTML, text and `MANIFEST.json` | Done | `frozen/` | HTML hash differs from the 16 November values; documented in `planning/data_validation.md` |
| 5 | `tools/prep_filings.py`, `tools/check_dataset.py` | Done | `tools/` | `check_dataset.py` passes: 18 checks, 2 known warnings |
| 6 | Schema and prompts | Done | `schema/answer_schema_v2.json`, `prompts/answer_v2.txt`, `prompts/judge_v2.txt` | Version 2, with different file names from the runbook |
| 7 | Workflows WF-B, WF-J, WF-R with no secrets | Done | `workflows/WF-A`, `WF-B`, `WF-C` JSON | Structure changed: judge inside WF-C, retrieval inside WF-A. Exports are sanitized; private copies are git-ignored |
| 8 | Frozen retrieved context and retrieval settings | Done | `results/raw/sheet_snapshot_2026-12-05/retrieval_contexts.csv`, `docs/EXPERIMENT_CONFIG.md` | Stored in the snapshot, not in `data/retrieved_context.csv` |
| 9 | `results/raw/*.csv` | Done | `results/raw/sheet_snapshot_2026-12-05/`, `results/raw/README.md` | |
| 10 | `results/judged/*.csv` | Partial | `results/final/scored_results.csv`, `canonical_runs.json` | `results/judged/` is empty. Scored and judged results are in `results/final/` |
| 11 | `results/RUNLOG.md` | Done | `results/RUNLOG.md` | Built from the attempt history. No operator notes were available |
| 12 | `results/price_sheet.json` | Done | `results/final/price_sheet.json`, `docs/COSTS.md` | Matches the official Vertex AI list prices (global endpoint), read on 5 December 2026. Costs remain estimates; billing not checked |
| 13 | `labels/` human judge labels and agreement calculations | Not done | `labels/` | Workbook, CSV sheets, guides and agreement script prepared. No labels |
| 14 | E2 − E1 model-effect comparison | Not done | `docs/FINDINGS.md`, `planning/decisions.md` | E2 incomplete: 23 of 24 runs ended on HTTP 429. Documented, no substitution |
| 15 | `analysis/filing_desk_results.xlsx` | Not done | `results/final/metrics.json`, `summary.csv` | `analysis/` is empty. The analysis is in scripts and CSV/JSON, not a workbook |
| 16 | Memo (PDF, 2 to 3 pages) | Needs human | `report/` | Drafted with AI; team review needed |
| 17 | Session 7 deck (runbook planned 10 to 12 slides) | Needs human | `presentation/` | Drafted with AI; team review and rehearsal needed |
| 18 | `planning/plus_delta.md` | Needs human | `planning/plus_delta_TEMPLATE.md` | Template only |
| 19 | `planning/decisions.md` | Done | `planning/decisions.md` | Limited to decisions evidenced in the repository |
| 20 | `REPRODUCE.md` | Done | `docs/REPRODUCE.md`, `docs/REPRODUCIBILITY.md` | In `docs/`, not at the repository root. The runbook's check by a teammate in a fresh workspace has not been done |
| 21 | Final scan: no private key in the repository | Done | Recursive search for `private_key`, `BEGIN PRIVATE` and access-token patterns on 5 December 2026 | Only match: the test that asserts their absence (`tests/test_workflows.py`). `workflows/private/` and `.venv/` are git-ignored and were not scanned. Repeat with `git grep -i "private_key"` after the final commit |
| 22 | Independent verification of every key row (runbook §6.7) | Not done | `docs/ANSWER_KEY_AUDIT.md` | AI-assisted audit only |
| 23 | Hedging check for `WRONG_FLAGGED` (runbook §8.2) | Done | `docs/EVALUATION.md` section 6 | Keyword search and reading of matches. No member of the class found |
| 24 | Failure exhibits (runbook Step 7.4) | Partial | `docs/FINDINGS.md`, `docs/EVALUATION.md` section 4 | Two failure types observed and documented (retrieval miss, basis mislabel) plus unsupported quotes. Other planned types did not occur |


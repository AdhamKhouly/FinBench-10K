# Human review to-do

**Start here:** `docs/HUMAN_VERIFICATION_GUIDE.md` is a one-page walkthrough of tasks 1, 2, 5 and 6, which are
all done in one Excel file, `labels/FinBench-10K_Human_Review.xlsx`. The case-count question (8 cases against
the brief's 20 to 30) is analysed in `docs/ASSIGNMENT_COMPLIANCE.md`.

Things only the team can do, in priority order. Time estimates are rough and per person.

The first four decide whether the headline numbers can be presented without a "provisional" label.

| # | Task | File to use | Who | Time |
|---:|---|---|---|---|
| 1 | **Verify the answer key.** Answer each of the 8 questions from the frozen text without looking at the key, compare, then fill `verifier`, `verified_on`, `status = VERIFIED` | Tab "1 Answer key" of `labels/FinBench-10K_Human_Review.xlsx`; `docs/ANSWER_KEY_AUDIT.md` (procedure), `data/answer_key.csv`, `frozen/*.txt` | A member who is not the row's author | 1.5 to 2 h |
| 2 | **C04 second search.** Search the Costco text independently for an e-commerce profit figure and read Note 11 and the MD&A overview. Record the search terms | Bottom row of tab "1 Answer key"; `docs/ANSWER_KEY_AUDIT.md` section 3, `frozen/costco_fy2026.txt` | A second member | 30 to 45 min |
| 3 | **Review the memo, the deck and the website against the verified figures.** Every number must match `docs/FINDINGS.md`. Remove any claim about E2, significance or judge reliability | `report/`, `presentation/`, `website/`, `docs/FINDINGS.md` | All; one owner per deliverable | 1 to 2 h each |
| 4 | **Ask the instructor** three things: whether 20 cases is mandatory (the brief says "Aim for 20–30 cases"; we have 8), the presentation time limit, and whether AI-generated slides and a synthetic narration voice are acceptable. Neither the announcement nor the syllabus states the last two | `docs/ASSIGNMENT_COMPLIANCE.md`, `docs/AI_DISCLOSURE.md` | One member | 10 min |
| 5 | **Label the judge decisions.** Two labellers, independently, 18 items each. Then run the agreement script | Tab "2 Judge check" of the workbook (or `labels/judge_validation_sheet.csv`), `labels/labeling_guide.md`, `labels/agreement.py` | Two members | 30 to 45 min each |
| 6 | **Hand-score 40 runs** and reconcile every mismatch with the scorer | Tab "3 Scorer check" of the workbook (or `labels/scorer_audit_sheet.csv`), `labels/labeling_guide.md`, `labels/agreement.py` | One or two members | About 2 h each |
| 7 | **Rehearse and present.** Prepare answers to "show me where this fails": C03 in E3 (retrieval miss), N02 in E3 (basis mislabel), E2 (no capacity), 8 questions only | `presentation/`, `docs/FINDINGS.md`, `docs/LIMITATIONS.md` | All | 2 h plus rehearsal |
| 8 | **Write the plus/delta notes** from the team's real check-ins. If none were held, say so | `planning/plus_delta_TEMPLATE.md` (copy to `planning/plus_delta.md`) | All | 15 min per check-in |
| 9 | **Rewrite "What people did"** so that it states each member's actual contribution | `docs/AI_DISCLOSURE.md` section 3 | All | 15 min |
| 10 | **Confirm the team decisions still open in the key**: N01 and X01 wording, tolerances on N03 and X01, whether `GAAP_reported` is accepted for C02, weights on N02 | `planning/data_validation.md` section 10 | All | 30 min |
| 11 | **Check the cost estimate against billing.** Open the Google Cloud billing report for 5 December 2026 and compare with about $1.34 + $0.08 (plus about $0.02 for embeddings). The list prices are already verified on the Vertex AI pricing page; only the billing comparison is left | `docs/COSTS.md` section 7 | The project owner | 20 min |
| 12 | **Fresh-workspace import.** A member who did not build the workflows imports the sanitized JSON, sets credentials, runs the dry run and one small live test | `docs/REPRODUCIBILITY.md` part B | One member | About 1 h; a few cents |
| 14 | **Tag the golden dataset.** Everything is committed and pushed. Tag `golden-v1.0` only after task 1 | `git tag golden-v1.0 && git push --tags` | The repository owner | 5 min |
| 15 | **Confirm GRPI was submitted** and decide whether to include it and the ES711 contract in the submission | Outside the repository | One member | 10 min |
| 16 | **Decide on E2.** Either leave it as documented, or retry before 15 December 2026 (after that date the model ID routes to a different model). A full retry is roughly $8 at list prices and may fail again | `docs/REPRODUCIBILITY.md`, `planning/decisions.md` | All | 10 min to decide |
| 18 | **Decide on the case count.** Either keep 8 cases as a disclosed pilot, or add 12 verified questions to reach 20 (about 120 Flash calls, an estimated $1.7 to $2.7, and roughly 11 to 13 person-hours). No new run has been made; it needs the owner's approval | `docs/ASSIGNMENT_COMPLIANCE.md` | All; the project owner approves | 15 min to decide |
| 17 | **Manual check of 20 random table cells** in the frozen text against the SEC HTML (runbook Gate 1, still pending) | `planning/data_validation.md` section 11, `frozen/` | One member | 30 min |

## After tasks 1, 2, 5 and 6

```bash
python3 tools/check_dataset.py          # the key still validates
python3 tools/build_final_results.py    # the "not yet verified" note updates
python3 labels/agreement.py --workbook labels/FinBench-10K_Human_Review.xlsx
                                        # prints agreement, and the key rows that can be set to VERIFIED,
                                        # only when the entries are complete (without --workbook: the CSV sheets)
```

Then update, by hand:

- limitation 2 and 3 in `docs/FINDINGS.md` and the matching rows in `docs/LIMITATIONS.md`,
  `docs/RUBRIC_CHECKLIST.md` and `docs/ANSWER_KEY_AUDIT.md`;
- the memo, deck and website, if they say "provisional" or "not validated";
- `planning/decisions.md`, with any change to a key value, tolerance or question, and re-score.

If verification changes any expected value, every affected number changes. Do not present the old figures.

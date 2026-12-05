# Evaluation: how a run is scored

Scoring is done by WF-C (`workflows/src/c_score.js`, `scorer.js`, `c_finalize.js`, `c_summary.js`), which is a
port of `tools/reference_scorer.py`. The rules are in `planning/scoring_spec.md` (`SCORER_SPEC_v2`). Scoring is
deterministic except for the judge step, and judge results are stored and reused.

## 1. From spreadsheet row to outcome

1. **Select the rows.** Only rows with a run ID, the pinned commit and the official generation settings
   (`tdefault-m8192-thMEDIUM`) are scored. Pilot rows are ignored and counted in a report note.
2. **One row per run.** Attempts are grouped by run ID. The successful attempt is used, even if failed
   attempts come before or after it. A run with only failed attempts stays `EXEC_FAIL`.
3. **L0, execution.** If the call failed or the answer is not valid JSON, the outcome is `EXEC_FAIL`. An HTTP
   error is not a wrong answer: it is left out of quality metrics and reported in the exec-fail rate.
4. **L7, abstention.** The model's `answerable` flag is compared with the key.
5. **L2, company and period.** The answer's top-level `company` and `fiscal_period` must match the key. If
   not, the case is a `CONFIDENT_ERROR` whatever the numbers.
6. **Component matching.** Each expected component is matched to at most one returned value by identity:
   same company, same fiscal year, same unit dimension, and a label that contains the required phrases and
   none of the excluded ones. The number plays no part in matching, so a swapped figure cannot earn credit.
7. **Grading (L1, L3).** A matched value is `correct` if the value is within tolerance, the unit is equal and
   the basis is equal (or it meets a listed alternative). Otherwise it is `wrong_value`, `wrong_unit` or
   `wrong_basis`. An unmatched component is `missing`.
8. **Numeric score.** The sum of the weights of the correct components, from 0 to 1. Not defined for an
   unanswerable question.
9. **Narrative (L6).** For N01 and X01 the judge counts how many key points the answer states and whether it
   contradicts the key. Pass requires all key points and no contradiction. The narrative result never changes
   the numeric score.
10. **Evidence (L4).** Each quote must be a substring of the named filing after whitespace normalization.
    This is a secondary flag. It does not change the outcome class.
11. **Outcome class, error tags, cost.** See below.

## 2. Outcome classes

| Outcome | Rule | Counts as correct |
|---|---|---|
| `CORRECT` | Answerable; numeric score 1; company and period right; narrative pass or not applicable | Yes |
| `CORRECT_ABSTAIN` | Unanswerable; `answerable = false`; no value returned; no figure for the item in the text | Yes |
| `INCOMPLETE_NARRATIVE` | Numeric score 1, but a required key point is missing or contradicted | No |
| `PARTIAL` | Answerable; numeric score between 0 and 1 | No |
| `CONFIDENT_ERROR` | Answerable and (numeric score 0 or wrong company or period); or the model answered an unanswerable question | No |
| `FALSE_ABSTAIN` | Answerable, but the model set `answerable = false` | No |
| `CONTRADICTORY_ABSTAIN` | Unanswerable; `answerable = false`, but a value was returned or the text states a figure for the item | No |
| `PENDING_JUDGE` | Temporary: a judge result is needed and does not exist yet | No |
| `EXEC_FAIL` | HTTP error, empty candidate or invalid JSON | Excluded from quality metrics |

Observed in the 104 canonical runs: 60 `CORRECT`, 10 `CORRECT_ABSTAIN`, 1 `PARTIAL`, 10 `FALSE_ABSTAIN`,
23 `EXEC_FAIL`. No `CONFIDENT_ERROR`, `INCOMPLETE_NARRATIVE`, `CONTRADICTORY_ABSTAIN` or `PENDING_JUDGE`.

## 3. Error tags

Tags are assigned by code from deterministic signals. A run can carry several.

| Tag | Assigned when | Cases |
|---|---|---:|
| `exec_fail` | Outcome is `EXEC_FAIL` | 23 |
| `no_evidence` | The answer parsed but quotes nothing | 20 |
| `false_abstain` | Outcome is `FALSE_ABSTAIN` | 10 |
| `unsupported_citation` | At least one quote is not verbatim in the named filing | 3 |
| `retrieval_miss` | E3, a key evidence quote is not in the retrieved context, and the outcome is not correct | 3 |
| `basis_mislabel` | A component has the right value and unit but the wrong basis | 1 |
| `sign_error`, `unit_or_scale_error`, `pp_vs_percent`, `swap_suspected`, `period_or_company_error`, `schema_invalid`, `review_label_unmatched`, `judge_failed` | See `workflows/src/c_finalize.js` | 0 |

Notes on the counts:

- The 20 `no_evidence` answers are the 10 false abstentions and the 10 correct abstentions: an answer that
  declines has nothing to quote. They are left out of evidence accuracy, not counted as good or bad citations.
- The 3 `unsupported_citation` cases are the three E1 answers to C02 (3 of 4, 3 of 4 and 2 of 4 quotes
  verbatim). The figure was right in all three.
- `review_label_unmatched` (a component is missing while the answer contains unused values) never fired, so
  no answer lost credit because of an unanticipated label.
- The runbook's tags that need judgement (`component_confusion`, `definition_error`, `arithmetic_error`,
  `fabrication`) are not assigned by code. With no confident error in the data, none was needed.

## 4. Worked example: E3, N02, repeat 2, score 0.6

Run ID: `E3|gemini-3.8-flash|N02|r2|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|d4db9b4`
(in `results/final/canonical_runs.csv`).

**Question.** Show how Nike's fiscal 2026 EBIT is reconciled from net income, with each adjustment exactly as
the filing presents it.

**Model answer** (`values`):

| Label | Company | Period | Value | Unit | Basis |
|---|---|---|---:|---|---|
| Net income | Nike | FY2026 | 3,108 | USD_millions | GAAP_reported |
| Add: Interest (income) expense, net | Nike | FY2026 | −50 | USD_millions | **non_GAAP** |
| Add: Income tax expense | Nike | FY2026 | 792 | USD_millions | **non_GAAP** |
| EBIT | Nike | FY2026 | 3,850 | USD_millions | non_GAAP |

**Scoring.**

| Step | Result |
|---|---|
| L0 execution | `OK` on the third attempt (two earlier attempts failed with HTTP 401). Valid JSON, schema-valid |
| L7 abstention | Model `answerable = true`, key `TRUE`. Match |
| L2 company and period | Nike, FY2026. Pass |
| Matching | All four components matched by label, company, period and unit dimension |

| Component | Key basis | Model basis | Status | Weight | Credit |
|---|---|---|---|---:|---:|
| Net income | GAAP_reported | GAAP_reported | correct | 0.2 | 0.2 |
| Interest (income) expense, net | GAAP_reported | non_GAAP | wrong_basis | 0.2 | 0 |
| Income tax expense | GAAP_reported | non_GAAP | wrong_basis | 0.2 | 0 |
| EBIT | non_GAAP | non_GAAP | correct | 0.4 | 0.4 |

| Step | Result |
|---|---|
| Numeric score | 0.2 + 0.4 = **0.6** |
| Narrative | Not applicable (N02 has no key points), so no judge call |
| Outcome | `PARTIAL` (deterministic outcome and final outcome are the same) |
| L4 evidence | 4 quotes, 4 found verbatim in the Nike text |
| Retrieval hit | True: all key evidence quotes were in the retrieved context |
| Error tag | `basis_mislabel` |
| Tokens and latency | 4,037 input, 594 output, 1,043 thinking; 38.1 s (the slowest E3 call) |
| Estimated cost | (4,037 × 0.75 + (594 + 1,043) × 3.75) / 1,000,000 = $0.009166 |

All four figures were right. The answer lost 0.4 because it labelled the two adjustment lines, which are GAAP
income-statement amounts, as non-GAAP. Repeats 1 and 3 used the same retrieved context and labelled them
correctly. The case shows run-to-run variation in accounting classification, not a retrieval failure.

## 5. The judge in these results

| Item | Value |
|---|---|
| Judge calls | 18, all in key-point mode (L6): N01 and X01 in E1, E3 and E4, three repeats each |
| Verdicts | 18 of 18 pass: every key point counted as met, no contradiction found |
| Abstention mode | Not triggered. No abstention text contained a figure |
| L5 (do the quotes support the answer) | Not run (`judge_mode = required`) |

The judge schema always returns a `quote_supports_answer` field. In key-point mode that field is not used
for scoring. For the record, the judge set it to false in 7 of the 18 calls, each time because a quoted table
row did not include the column headers that identify the fiscal year. Because L5 was not run and the judge is not validated, nothing is
concluded from this, but it suggests an L5 pass would not have been uniformly positive.

The judge has not been compared with human labels. The sheets for doing so are in `labels/`.

## 6. Hedging check (the runbook's `WRONG_FLAGGED` class)

The runbook defined `WRONG_FLAGGED` as a zero-score answer whose text hedges, found by a keyword list and then
checked by hand. `SCORER_SPEC_v2` does not use this class, and the reference scorer does not implement it. The
check was therefore done directly on the data.

**Method.** The `answer_text` of all 81 completed answers in `results/final/canonical_runs.json` was searched,
whole words, case-insensitive, for: approximately, approx, about, roughly, around, estimate(d/s), likely,
unlikely, probably, possibly, perhaps, may, might, could, appear(s), seem(s), unclear, uncertain, not certain,
not sure, assume(d), assuming, assumption, suggests, presumably, believe, I think, cannot confirm, cannot
determine, cannot be determined, not possible to, it is possible, potentially, in the range, between. Every
match was then read.

**Result.**

| Word | Matches | What they are |
|---|---:|---|
| approximately | 6 | All six are C03 answers scored `CORRECT` (E1 repeats 1 to 3, E4 repeats 1 to 3): "represented approximately 72.51% of consolidated total revenue". The word qualifies a rounded percentage that is correct (219,823 / 303,154 = 72.512%) |
| may | 10 | All ten are the month: "May 31, 2026", Nike's fiscal year-end (nine X01 answers and one N02 answer) |
| about | 1 | A preposition: "does not contain information about Nike's fiscal 2026 financial results" (E0, N01) |
| every other term | 0 | |

**Reading.**

- No completed answer hedges on a figure it got wrong. The only real hedging word, "approximately", appears
  on six answers that are correct, where it marks rounding.
- No completed answer scored zero while claiming to be answerable. Of the 81 completed answers, none is a
  `CONFIDENT_ERROR`. The ten zero-score answers on answerable questions are all `FALSE_ABSTAIN`: the model set
  `answerable = false` and stated no figure, in plain declarative wording such as "The provided context does
  not contain ...".
- So a `WRONG_FLAGGED` class would have had no members in this data set. This is a statement about these 81
  answers, not about the model in general.

A keyword list is a weak instrument: it would miss hedging phrased in other words. With 81 short answers the
texts can also be read in full in `results/final/canonical_runs.csv` (`model_answer` column).

## 7. What has and has not been checked about the scorer

| Check | Status |
|---|---|
| WF-C scorer equals the Python reference scorer on 55 hand-written cases and on randomly mutated answers | Done (`tests/test_workflows.py`) |
| Reference scorer agrees with WF-C on all 104 canonical runs | Done (`results/final/verification.json`) |
| Summary metrics recomputed independently in Python | Done: 1,500 cells match |
| Human hand-scoring of 40 rows | **Not done.** Sheet prepared in `labels/scorer_audit_sheet.csv` |
| Judge validated against two human labellers | **Not done.** Sheet prepared in `labels/judge_validation_sheet.csv` |

Agreement between two implementations written in the same AI-assisted process shows that the code matches the
specification. It does not show that the specification is right. That needs the human audit.

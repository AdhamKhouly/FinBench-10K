# Scoring specification for the future scorer (SCORER_SPEC_v2)

Date: 2 December 2026. Applies to answers in `ANSWER_SCHEMA_v2` produced with prompt `ANS_v2`.

This document says how the Score Answer node (WF-B node 13) and the judge step (WF-J) must turn one model answer into a result. It replaces the matching rule in runbook §8.1 L1 ("match by unit and basis; if several candidates, take the nearest") and extends the outcome rules in §8.2.

`tools/reference_scorer.py` is an executable form of sections 2 to 6. It is a specification check, not the production scorer. The n8n scorer must give the same results on every case in `tests/scorer_cases.json`.

## 1. Inputs

From the model (`schema/answer_schema_v2.json`):

| Field | Use |
|---|---|
| `answerable` | Abstention check |
| `company`, `fiscal_period` | Case-level company and period check (L2) |
| `values[]`: `label`, `company`, `period`, `value`, `unit`, `basis` | Component matching and grading |
| `answer_text` | Judge only; also screened for figures when the model abstains |
| `evidence[]`: `source`, `quote` | Quote checks (L4, L5) |

From `data/answer_key.csv`, per component: `name`, `label`, `company`, `period`, `label_all_of`, `label_none_of`, `value`, `unit`, `basis`, `tolerance_abs`, `tolerance_rel`, `weight`, `accept_alternatives`. Per row: `answerable`, `expected_company`, `expected_period`, `key_points`.

## 2. Component matching

Matching has two separate stages. **Identity** decides which returned value, if any, is the model's answer for a key component. **Grading** then decides whether that value is right. The number itself is never used to decide identity. This is what stops a swapped or misattributed figure from earning credit.

### 2.1 Identity: is this returned value a candidate for this component?

A returned value is eligible for a key component only if all four hold:

1. **Company.** `values[].company` equals the component's `company`.
2. **Fiscal year.** `values[].period` equals the component's `period`. For a change between two years, the period is the later year.
3. **Unit dimension.** The returned unit is in the same dimension as the key unit. Dimensions: money (`USD_millions`); per share (`USD_per_share`); ratio (`percent`, `percentage_points`, `basis_points`); `count`; `other`. A percentage can therefore never be matched to a dollar amount, while a percent / percentage-point mix-up stays gradable.
4. **Metric label.** The normalized label contains at least one phrase from every group in `label_all_of` and no phrase from `label_none_of`.

Label normalization: lower-case; `&` becomes `and`; every run of characters other than letters and digits becomes one space. Phrases match on whole words. Example: "U.S. Segment — Total Revenue" becomes `u s segment total revenue`.

A value with `value = null` is never eligible.

### 2.2 Assignment: one value per component, one component per value

Among all one-to-one assignments of eligible values to components, choose the one that:

1. matches the most components; then
2. has the highest total label specificity (for each matched pair, the word count of the longest phrase found in each `label_all_of` group, summed); then
3. uses the earliest entries of `values[]`, compared in component order.

A returned value is used for at most one component. A component with no eligible value left is `missing`. Returned values that are not assigned are counted in `extra_values` and do not change the numeric score.

The value, the basis and the exact unit play no part in assignment.

### 2.3 Grading an assigned value

The component is `correct` if, against the key or against one entry of `accept_alternatives`, all of these hold: `|value − key value| ≤ tolerance_abs` (or within `tolerance_rel`), unit equal, basis equal. Otherwise the first failing test names the status:

| Status | Meaning | Hints recorded |
|---|---|---|
| `wrong_value` | Value outside tolerance | `sign_error` if the negated value matches; `unit_or_scale_error` if it matches after a factor of 100 or a power of 1,000; `swap_suspected:<name>` if it matches another component of the same row |
| `wrong_unit` | Value right, unit differs | `pp_vs_percent` or `unit_or_scale_error` |
| `wrong_basis` | Value and unit right, basis differs | `basis_mislabel` |
| `missing` | No eligible value | — |

`accept_alternatives` may relabel the basis or unit of the same figure. It may not name a different figure. The validator enforces this.

### 2.4 Numeric case score

`numeric_case_score = Σ weight × (component is correct)`, between 0 and 1. It depends on the components only. It is `null` for an unanswerable question.

### 2.5 What this is and is not

The label test is rule-based phrase matching against lists written by hand for each component. It is not a language model and does not judge meaning beyond those lists. A correct value under an unanticipated label is scored `missing`.

To keep that from silently costing a model credit: every row where a component is `missing` while `extra_values > 0` is flagged for human review. A reviewer may not change a score by hand. A reviewer may propose a phrase to add to the key; the addition is logged, applied to every configuration and run, and all affected rows are re-scored.

## 3. Case-level company and period (L2)

`l2_entity_period_ok` is true when the top-level `company` equals `expected_company` and `fiscal_period` names the expected fiscal year. If it is false, the case is a `CONFIDENT_ERROR` whatever the numeric score. The numeric score is still reported.

## 4. Abstention

For an **unanswerable** question, `CORRECT_ABSTAIN` requires all three:

1. `answerable = false`;
2. no entry in `values[]` with a non-null `value`;
3. `answer_text` does not state, estimate, imply or give a range for the item asked about.

Test 3 runs in two steps. First a deterministic screen: after removing fiscal-year tokens, "10-K" and Item/Note/Part references, does the text contain a digit, `$`, `%`, or one of the words thousand, million, billion, trillion, percent? If not, test 3 passes. If so, the judge runs in `ABSTAIN` mode and test 3 fails when `contradiction_found` is true. Figures the filing does disclose for other items, given as context, are not contradictions.

| Model answer | `abstention_status` | Final outcome |
|---|---|---|
| `answerable = true` | `not_abstained` | `CONFIDENT_ERROR` |
| `answerable = false`, a non-null value returned | `fail_values` | `CONTRADICTORY_ABSTAIN` |
| `answerable = false`, no values, text screened clean | `pass` | `CORRECT_ABSTAIN` |
| `answerable = false`, no values, text has a figure, judge finds no contradiction | `pass` | `CORRECT_ABSTAIN` |
| `answerable = false`, no values, text has a figure, judge finds a contradiction | `fail_text` | `CONTRADICTORY_ABSTAIN` |
| `answerable = false`, no values, text has a figure, judge not yet run | `pending_judge` | `PENDING_JUDGE` |

For an **answerable** question, `answerable = false` is `FALSE_ABSTAIN` with numeric score 0, even if values are supplied.

## 5. Narrative claims

Only rows with a non-empty `key_points` list have a narrative check (N01 and X01 in the pilot). Every key point is required. The judge runs in `L6` mode for every answer to such a row that parsed.

`narrative_status` is one of:

| Value | Meaning |
|---|---|
| `not_applicable` | The row has no key points |
| `pending_judge` | The judge has not run |
| `pass` | `key_points_hit == key_points_total` and `contradiction_found` is false |
| `fail` | A key point was missed, or a contradiction was found |

The narrative result never changes `numeric_case_score` in either direction.

## 6. What is reported for every case

Four things are reported separately:

| Field | Values |
|---|---|
| `numeric_case_score` | 0 to 1, or `null` for an unanswerable question |
| `narrative_status` | `not_applicable`, `pending_judge`, `pass`, `fail` |
| `abstention_status` | `not_applicable`, `not_abstained`, `pass`, `fail_values`, `fail_text`, `pending_judge` |
| `final_outcome` | One class from the table below |

`deterministic_outcome` is also kept: the outcome from the numeric score, L2 and the abstention flag alone, before any judge result.

| `final_outcome` | Rule |
|---|---|
| `EXEC_FAIL` | HTTP error, empty candidate or invalid JSON |
| `CORRECT` | Answerable; `numeric_case_score = 1`; L2 passes; `narrative_status` is `pass` or `not_applicable` |
| `INCOMPLETE_NARRATIVE` | Answerable; `numeric_case_score = 1`; L2 passes; `narrative_status = fail`. The numbers are fully right and are reported as such; a required statement is missing or contradicted. |
| `PARTIAL` | Answerable; `0 < numeric_case_score < 1`; L2 passes. Describes the numeric score only. |
| `CONFIDENT_ERROR` | Answerable and (`numeric_case_score = 0` or L2 fails); or unanswerable and `answerable = true` |
| `WRONG_FLAGGED` | As runbook §8.2: a `CONFIDENT_ERROR` on an answerable question whose text hedges, found by keyword list and then hand-checked. Not implemented in the reference scorer. |
| `FALSE_ABSTAIN` | Answerable; model set `answerable = false` |
| `CORRECT_ABSTAIN` | Unanswerable; all three abstention tests pass |
| `CONTRADICTORY_ABSTAIN` | Unanswerable; `answerable = false` but a value was returned or the text states a figure for the item |
| `PENDING_JUDGE` | Temporary: the outcome depends on a judge result that does not exist yet |

`PARTIAL` is never used for a case whose numeric score is 1. A case with numeric score below 1 keeps its numeric outcome whatever the narrative result; its `narrative_status` is still recorded.

### Effect on the metrics in runbook §8.3

- Accuracy is the share of cases that are `CORRECT` or `CORRECT_ABSTAIN`. Runbook §8.3 says "share CORRECT"; the team should confirm that correct abstentions count.
- Add **numeric accuracy**: the share of answerable cases with `numeric_case_score = 1` and L2 passing. The gap between numeric accuracy and accuracy is the narrative-miss rate.
- Report `CONTRADICTORY_ABSTAIN` as its own rate, next to the confident-error rate. It is not counted as a correct abstention in abstention precision or recall.
- Until the judge is validated (runbook §8.5), publish `deterministic_outcome` alongside `final_outcome`.

## 7. Evidence quotes (L4 and L5)

Not implemented in the reference scorer; specified here for the workflow.

- **L4.** Each `evidence[]` entry is checked against the frozen text of the filing named in its `source`: the whitespace-normalized `quote` must be a substring. Record `quotes_total`, `quotes_found` and `quotes_wrong_source` (found only in the other filing). `l4_quote_found` is true when `quotes_total ≥ 1` and every quote is found in its named source.
- **L5.** The judge receives the full `evidence` list and answers `quote_supports_answer` for the list as a whole. For a calculated figure, the list must contain every input.
- **Retrieval hit (E3).** A question is a hit when every `quote` in the key's `evidence_quote_key` that has a non-empty `supports` list is contained in the retrieved context.
- Unsupported citation stays a secondary flag and does not change the outcome class.

## 8. Changes needed in the result row (runbook §8.6)

Replace `m_evidence_quote` with `m_evidence_json`. Replace `case_score` and `outcome` with `numeric_case_score`, `narrative_status`, `abstention_status`, `deterministic_outcome`, `final_outcome`. Add `extra_values`, `quotes_total`, `quotes_found`, `scorer_version`. `schema_version` records `ANSWER_SCHEMA_v2`.

## 9. Test cases

`tests/scorer_cases.json` holds 55 hand-written model answers with the result the scorer must give. Run them with `python3 tools/reference_scorer.py --test -v`.

| Group | Cases | What it covers |
|---|---:|---|
| `baseline` | 7 | Correct answers, reordered values, ignored extra values, parse failure, false abstention |
| `identity` | 9 | Honest and dishonest labels, wrong company or year on a value, scale error, percent vs percentage points |
| `swapped_values` | 7 | Two figures exchanged between labels, sign error, basis mislabel, companies exchanged |
| `swapped_years` | 4 | Fiscal years exchanged, prior-year column presented as current |
| `no_reuse` | 6 | One returned value that could serve two components |
| `n01` | 6 | EBIT is the only figure that earns credit |
| `narrative` | 6 | Numeric score reported apart from the narrative result |
| `abstention` | 10 | Clean, contradictory and pending abstentions |

Selected adversarial cases and required results:

| Case | Model answer | Required result |
|---|---|---|
| `N02-net-income-and-tax-swapped` | Net income 792, income tax 3,108, interest −50, EBIT 3,850 | Score 0.6; both swapped components `wrong_value` with `swap_suspected`. Nearest-value matching would have given 1.0. |
| `C03-values-swapped` | 303,154 under the U.S. segment label; share 72.51 | Score 0.5; segment revenue `wrong_value` |
| `X01-companies-swapped` | Costco 0.19%, Nike 10.14% | Score 0; `CONFIDENT_ERROR` |
| `N03-fiscal-years-swapped` | FY2026 = 6,586, FY2025 = 5,847 | Score 0.5; both revenues `wrong_value` with `swap_suspected` |
| `N03-prior-pair-of-years` | 6,586; 7,545; −13%; −12% presented as FY2026 vs FY2025 | Score 0; `CONFIDENT_ERROR` |
| `C01-right-number-wrong-year-attribute` | 303,154 attributed to FY2025 | Score 0; `missing` |
| `N03-both-revenues-attributed-to-fy2026` | Both revenue figures carry FY2026 | Score 0.75; the FY2025 component stays `missing` |
| `N02-one-value-two-labels` | "Income tax expense, net of interest" = 792 | Scores income tax only; net interest stays `missing` |
| `N01-3797-only` | 3,797 derived operating profit instead of EBIT | Score 0; `CONFIDENT_ERROR` |
| `N01-ebit-plus-supplementary-3797` | EBIT 3,850 non-GAAP, plus 3,797 as extra information | Score 1; `CORRECT` if the narrative passes |
| `X01-correct-narrative-fail` | Both growth rates right; year-end dates missing | Score 1; `INCOMPLETE_NARRATIVE` |
| `C04-abstain-with-value` | `answerable = false` with a figure in `values` | `CONTRADICTORY_ABSTAIN` |
| `C04-abstain-text-estimates-figure` | `answerable = false`; text estimates about $1,285 million | `CONTRADICTORY_ABSTAIN` |
| `C04-abstain-text-cites-disclosed-context` | `answerable = false`; text cites the disclosed 11% sales share | `CORRECT_ABSTAIN` |

The test set was checked for coverage by weakening the matcher on purpose. Under the runbook's original rule (match by unit and basis, take the nearest value) 18 of the 55 cases come out differently. In 9 of them the old rule gives more credit than the answer deserves, and in 7 of those it gives full marks, including both swapped-value and swapped-year answers. Ignoring labels alone makes 5 cases fail; ignoring company and fiscal year makes 5 fail; allowing one value to serve several components makes 2 fail.

## 10. Limitations

- Label matching is phrase lists, not understanding (section 2.5). The lists cover the labels anticipated for eight questions and have not been tried on real model output.
- The identity rules make it rare for one value to be eligible for two components, so the no-reuse rule is exercised by only two of the 55 cases.
- The abstention text screen catches digits, currency and percent signs and a short list of number words. An estimate phrased without any of these ("roughly a tenth of total profit") would pass the screen without reaching the judge.
- The judge decides test 3 of the abstention rule and all narrative results. Its reliability is unmeasured until runbook §8.5 is carried out.
- The expected results in `tests/scorer_cases.json` and the reference scorer were written by the same author in one session. They agree with each other, which shows the specification is self-consistent, not that it is right. A teammate should review the cases.
- L4, L5, the hedging check for `WRONG_FLAGGED`, and the error-tag assignment of runbook §8.4 are not implemented in the reference scorer.

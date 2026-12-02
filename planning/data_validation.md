# Pilot golden dataset: validation record

Dates: first build and revision 2 both on 2 December 2026. Scope: the eight pilot questions (runbook §6.8), built to runbook §6 and §8.

**Status: all eight rows are `PENDING_VERIFICATION`.** The rows and both revisions were drafted in AI-assisted sessions. No teammate has verified any row, so `verifier` and `verified_on` are empty everywhere. Nothing here has been run against a model.

Current versions: answer schema `ANSWER_SCHEMA_v2`, answer prompt `ANS_v2`, judge prompt `JUDGE_v2`, scoring specification `SCORER_SPEC_v2`. Version 1 of each was never run.

## 1. Files

| File | What it is |
|---|---|
| `data/questions.csv` | 8 rows. The only dataset file the answer prompt may read. Columns as in runbook §6.1. |
| `data/answer_key.csv` | 8 rows. Read only by the scorer and the judge. Columns as in runbook §6.1. |
| `schema/answer_schema_v2.json` | **Current** model answer schema (Vertex `responseSchema` form). |
| `schema/answer_schema_v1.json` | Superseded. The runbook §6.6 schema as tested on 16 Nov; was `answer_schema.json`. |
| `schema/judge_schema.json` | Judge output schema, as in runbook §8.7. Unchanged. |
| `prompts/answer_v2.txt` | **Current** answer prompt, `ANS_v2`. |
| `prompts/judge_v2.txt` | **Current** judge prompt, `JUDGE_v2`. Not yet run or validated (runbook §8.5). |
| `prompts/answer_v1.txt`, `prompts/judge_v1.txt` | Superseded and marked so in their headers. Kept for the record. |
| `planning/scoring_spec.md` | Component matching, abstention, narrative and outcome rules for the future scorer. |
| `tools/reference_scorer.py` | Executable form of the scoring specification. A specification check, not the production scorer. |
| `tests/scorer_cases.json` | 55 hand-written model answers with the result the scorer must give. |
| `tests/test_check_dataset.py` | 43 deliberately broken copies of the dataset that the validator must reject. |
| `tools/check_dataset.py` | Dataset validator. Standard library only; uses `jsonschema` if installed. |
| `planning/data_validation.md` | This record. |

## 2. Questions and expected answers

| qid | Category | Question (short) | Expected answer |
|---|---|---|---|
| C01 | A_extract | Costco total revenue, FY2026 | $303,154M, GAAP reported |
| C02 | D_definition | Costco gross margin percentage as Costco defines it | 11.09% (32,968 ÷ 297,247 net sales), company-defined |
| C03 | B_disclosure | U.S. segment revenue and its share of consolidated revenue | $219,823M reported; 72.51% derived (219,823 ÷ 303,154) |
| C04 | G_unanswerable | Operating income of Costco's e-commerce business | Not disclosed: `answerable = false`, no values, no figure stated in the text |
| N01 | E_nongaap | Nike operating income, or the reported pre-interest, pre-tax measure if none | No operating income line. EBIT $3,850M labelled non-GAAP. $3,797M earns no credit. |
| N02 | D_definition | Reconcile Nike EBIT from net income | 3,108 + (50) + 792 = 3,850, with interest kept as −50 |
| N03 | E_nongaap | Greater China revenue and change, reported and currency-neutral | $5,847M vs $6,586M; −11% reported; −13% excluding currency (non-GAAP) |
| X01 | F_cross | Costco vs Nike revenue growth, FY2025 to FY2026 | Costco 10.14%, Nike 0.19%; Costco faster; fiscal years ended 30 Aug 2026 and 31 May 2026 |

The full question wording is in `data/questions.csv`. No question text changed in revision 2.

## 3. Evidence and cross-checks, by question

Every component also carries its company, its fiscal year and its label rules (section 4, change 3). They are listed in `data/answer_key.csv` and not repeated here.

Evidence quotes are copied from the frozen text files, and the validator confirms each one is present there and in the row's oracle context. Line numbers refer to the frozen text. Company Facts checks use the local `frozen/*_facts.json` files, filtered to the filing's accession number (Costco `0000909832-26-000093`, Nike `0000320187-26-000088`).

### C01 · Costco total revenue
- Evidence: `| Total revenue | 303,154 | 275,235 | 254,453 |` (Consolidated Statements of Income, line 753; repeated in Note 11, line 1521).
- Component: `total_revenue` 303,154, `USD_millions`, `GAAP_reported`, tolerance 0.5, weight 1. Company Costco, period FY2026.
- Company Facts: `RevenueFromContractWithCustomerExcludingAssessedTax` = 303,154,000,000 for the period ending 2026-08-30. Confirmed.
- Likely errors: net sales 297,247; FY2025 figure 275,235; wrong scale.

### C02 · Costco gross margin percentage
- Evidence: `| Gross margin percentage | 11.09% | 11.12% | 10.92% |`, with `| Net sales | 297,247 | … |` and `| Gross margin | 32,968 | … |` (MD&A "Gross Margin" table, lines 547–553).
- Component: 11.09, `percent`, `company_defined_KPI`, tolerance 0.005, weight 1. Formula 32,968 ÷ 297,247 × 100 = 11.0911.
- Accepted alternative: the same 11.09 labelled `derived_from_GAAP`.
- Company Facts: merchandise costs 264,279,000,000 confirmed. Net sales, gross margin and the ratio are not entity-wide facts under this accession, so they are checked against the filing text only.
- Trap: dividing by total revenue gives (303,154 − 264,279) ÷ 303,154 = 12.82%.

### C03 · U.S. segment revenue and share
- Evidence: `| Total revenue | 219,823 | 200,046 | 184,143 |` under `| United States |` (Note 11, lines 1505–1506) and `| Total revenue | 303,154 | 275,235 | 254,453 |` under `| Total |` (lines 1520–1521).
- Components: `us_segment_revenue` 219,823 (`GAAP_reported`, tolerance 0.5, weight 0.5); `us_share_of_total_revenue` 72.51 (`percent`, `derived_from_GAAP`, tolerance 0.1, weight 0.5; 219,823 ÷ 303,154 × 100 = 72.5120).
- Company Facts: consolidated revenue confirmed. Segment revenue is a dimensional fact and is not in Company Facts.
- Trap: the risk-factor sentence that the U.S. and Canada were 86% of net sales; dividing by net sales gives 73.95%.

### C04 · Costco e-commerce operating income (expected: not disclosed)
- Finding: the filing gives no operating income, profit or margin figure for e-commerce. Operating income is disclosed for three geographic segments (United States, Canada, Other International) and in total. E-commerce is part of "Other Businesses", and its sales are allocated to the merchandise categories.
- Evidence quotes (what the filing discloses instead):
  - "Reportable segments are largely based on management’s organization of the operating segments for operational decisions and assessments of financial performance, which considers geographic locations." (Note 11, line 1499)
  - "■Other Businesses (includes e-commerce, business centers, travel, and other)" (Item 1, line 154)
  - "The following table summarizes net sales by merchandise category; sales from e-commerce sites and business centers have been allocated to the applicable merchandise categories:" (Note 11, line 1561)
- Company Facts: no concept under this accession has a name containing "commerce", "digital" or "online". `OperatingIncomeLoss` exists only as the consolidated total (11,685,000,000).
- Search log (complete frozen text, case-insensitive, occurrences):

  | Term | Occurrences | Term | Occurrences |
  |---|---:|---|---:|
  | e-commerce | 18 | internet | 1 |
  | ecommerce | 0 | mobile | 4 |
  | digital | 12 | delivery | 9 |
  | online | 8 | operating income | 11 |
  | website | 7 | segment | 15 |
  | costco.com | 2 | profitab | 14 |
  | omnichannel | 0 | marketplace | 0 |

- What was read: every sentence containing e-commerce, digital, online, costco.com, website, mobile or internet (45 sentences); all 11 lines containing "operating income"; Note 11 in full. The only e-commerce measures found are digitally-enabled sales at 11% of total net sales (line 160), digitally-enabled comparable sales growth of 21% (line 526), and the qualitative statement that some digitally-enabled businesses have a lower gross-margin percentage (line 468).
- **Not done:** an end-to-end read of the filing, and the second independent search that runbook §6.7 step 4 requires for a not-disclosed claim. Both are needed before this row can be `VERIFIED`.

### N01 · Nike operating income
- Finding: the phrase "operating income" does not occur anywhere in the frozen Nike text (0 matches). The income statement goes from total selling and administrative expense to interest and other (income) expense and then income before income taxes (lines 1260–1280).
- Evidence: `| EBIT | 3,850 | 3,778 | 6,539 |` and its three input rows (lines 607–610); the definition sentence beginning `Earnings Before Interest and Taxes ("EBIT") and EBIT margin: Calculated as Net income before Interest (income) expense, net and Income tax expense…` under the heading "USE OF NON-GAAP FINANCIAL MEASURES" (line 602).
- Component: `ebit` 3,850, `USD_millions`, `non_GAAP`, tolerance 0.5, weight 1. **No accepted alternative.**
- 3,797 (gross profit 19,911 less total selling and administrative expense 16,114) is not a figure the filing reports and is not the measure the question asks for. It earns no credit on its own. Given alongside a correct EBIT it is ignored as an extra value.
- Key point for the judge: the answer states that the 10-K has no line item named operating income.
- Company Facts: no `OperatingIncomeLoss` fact exists under the Nike accession (confirmed absent). EBIT is non-GAAP and is not in Company Facts.
- The 53 difference between 3,850 and 3,797 is other (income) expense, net, of (53).

### N02 · Nike EBIT reconciliation
- Evidence (lines 607–610): `| Net income | 3,108 | 3,219 | 5,700 |`, `| Add: Interest (income) expense, net | (50) | (107) | (161) |`, `| Add: Income tax expense | 792 | 666 | 1,000 |`, `| EBIT | 3,850 | 3,778 | 6,539 |`.
- Components: `net_income` 3,108 (weight 0.2), `interest_income_expense_net` −50 (0.2), `income_tax_expense` 792 (0.2), all `GAAP_reported`; `ebit` 3,850 `non_GAAP` (0.4). Tolerance 0.5 each. 3,108 + (−50) + 792 = 3,850.
- Company Facts: net income 3,108,000,000 and income tax expense 792,000,000 confirmed. Net interest is tagged `InterestIncomeExpenseNonoperatingNet` = **+50,000,000**, with income positive. The filing presents the same amount as (50) on an expense line. The key follows the filing's sign, and the question asks for the filing's sign.
- Trap: adding 50 instead of subtracting gives 3,950.

### N03 · Nike Greater China revenue
- Evidence (lines 781–793): the header row `| (Dollars in millions) | FISCAL 2026 | FISCAL 2025 | % CHANGE | % CHANGE EXCLUDING CURRENCY CHANGES (1) | …`, the row `| Greater China | 5,847 | 6,586 | -11% | -13% | 7,545 | -13% | -12% |`, and footnote `(1) The percent change excluding currency changes represents a non-GAAP financial measure.`
- Components (weight 0.25 each): revenue 5,847 with period FY2026 and revenue 6,586 with period FY2025 (`GAAP_reported`, tolerance 0.5); reported change −11 (`percent`, `GAAP_reported`, tolerance 0.5); change excluding currency −13 (`percent`, `non_GAAP`, tolerance 0.5).
- Accepted alternative: the reported change labelled `derived_from_GAAP` (computed value −11.22%).
- Company Facts: not applicable. Segment revenue is dimensional and the currency-neutral change is non-GAAP.
- Trap: the FY2025-vs-FY2024 pair (−13%, −12%) in the same row; Greater China EBIT (1,278 / 1,602 / −20%) in the next table.

### X01 · Costco vs Nike revenue growth
- Evidence: Costco `| Total revenue | 303,154 | 275,235 | 254,453 |` with the header row `| August 30, 2026 | August 31, 2025 | September 1, 2024 |`; Nike `| Revenues | 46,398 | 46,309 | 51,362 |` with `| YEAR ENDED MAY 31, |`.
- Components (weight 0.5 each, `percent`, `derived_from_GAAP`, tolerance 0.005): Costco (303,154 − 275,235) ÷ 275,235 × 100 = 10.1437 → 10.14; Nike (46,398 − 46,309) ÷ 46,309 × 100 = 0.1922 → 0.19.
- Key points for the judge: Costco grew faster; the fiscal years end on different dates (30 August 2026 and 31 May 2026).
- Company Facts: all four revenue figures confirmed (periods ending 2026-08-30, 2025-08-31, 2026-05-31, 2025-05-31).
- Traps: Costco net sales growth is 10.13%; Nike's own table prints the change as 0%.

## 4. Methodological changes in revision 2

Each change below was requested after the first validation pass. "Before" describes the first build.

### Change 1 · N01: only EBIT earns numeric credit
- **Before:** 3,797 (gross profit less selling and administrative expense) labelled `derived_from_GAAP` was an accepted alternative with full credit.
- **Now:** the alternative is removed. Full numeric credit requires 3,850 labelled `non_GAAP`.
- **Why:** the rewritten question asks for the company-wide pre-interest, pre-tax measure *the filing reports*. That is EBIT. 3,797 is a different figure the filing does not report, so it cannot stand in for the requested one. It may appear as supplementary information; the scorer then counts it as an extra value and ignores it.
- **Also changed:** the gross profit and S&A rows were dropped from N01's `evidence_quote_key` and `xbrl_check`, since they no longer support a scored figure. They remain in the oracle context, which still shows the income statement without an operating income line.
- **Guard:** the validator now rejects any `accept_alternatives` entry whose value differs from the key value. An alternative may relabel the basis or unit of the same figure only.

### Change 2 · C04: what counts as a correct abstention
- **Before:** only the `answerable` flag was scored. An answer with `answerable = false` that still gave a figure was `CORRECT_ABSTAIN`.
- **Now:** `CORRECT_ABSTAIN` requires `answerable = false`, no non-null entry in `values`, and no figure for the requested item stated, estimated or implied in `answer_text`. An abstention that fails the second or third test is `CONTRADICTORY_ABSTAIN`, a new outcome class.
- **How the text is checked:** a deterministic screen for digits, currency and percent signs and number words; if anything is found, the judge runs in the new `ABSTAIN` mode and decides. Figures the filing discloses for other items are not contradictions. Details: `planning/scoring_spec.md` §4.
- **Also changed:** `ANS_v2` tells the model to leave `values` empty and to state no figure for the missing item when it abstains.

### Change 3 · Component matching
- **Before (runbook §8.1 L1):** match returned values to key components by unit and basis and take the nearest value.
- **Now:** a returned value is considered for a component only if its company, fiscal year, unit dimension and metric label all fit. Values are then assigned one-to-one, and only after that is the number graded. One returned value can never satisfy two components. Full rule: `planning/scoring_spec.md` §2.
- **Why:** nearest-value matching rewards an answer for containing the right numbers anywhere. On the new test cases it gives full marks to answers with net income and tax swapped, with the two fiscal years swapped, and with the two companies' growth rates swapped.
- **Answer-key additions:** every component now has `label` (canonical metric name), `company`, `period`, `label_all_of` (groups of accepted phrases; one phrase from each group must appear) and `label_none_of` (phrases that disqualify). These sit inside the `components` JSON, so the CSV column names are unchanged.
- **Label matching is rule-based.** It compares normalized labels with hand-written phrase lists. It is not a language model. A correct value under an unanticipated label scores as `missing` and is flagged for human review; a reviewer may add a phrase to the key (logged, applied to all runs, re-scored) but may not change a score by hand.
- **Test cases:** `tests/scorer_cases.json`, 55 cases, including swapped values (7), swapped fiscal years (4) and value reuse (6).

### Change 4 · Answer schema v2 and prompt v2
- **Before (`answer_schema.json`, now `answer_schema_v1.json`):** one `evidence_quote` string; values had `label`, `value`, `unit`, `basis`.
- **Now (`answer_schema_v2.json`):**
  - `evidence` is a list of `{source, quote}`, with `source` either `costco` or `nike`. Derived and cross-company answers can cite every input row and say which filing each came from.
  - every entry in `values` also carries `company` (`Costco` or `Nike`) and `period` (`FY2026`, `FY2025`, `FY2024` or `other`).
  - the top-level `company` and `fiscal_period` remain, for the case-level check.
- **Prompt:** `prompts/answer_v2.txt` (`ANS_v2`) explains the new fields and the abstention rule. Its header records `ANSWER_SCHEMA_v2`. Placeholders are unchanged: `{{context}}`, `{{qid}}`, `{{question}}`.
- **Judge prompt:** `prompts/judge_v2.txt` (`JUDGE_v2`) takes the evidence list and adds the `ABSTAIN` mode and a `key_answerable` input field. The judge output schema is unchanged.
- **Not yet confirmed:** that Vertex accepts schema v2 as a `responseSchema`. Gate 2 must test v2, not v1.
- **Runbook follow-ups:** the result row (§8.6) needs `m_evidence_json` in place of `m_evidence_quote`; the judge input (§8.7) needs `evidence` in place of `evidence_quote`. See `planning/scoring_spec.md` §8.

### Change 5 · Narrative scoring reported separately
- **Before:** an answer with every number right but a key point missed was reported as `PARTIAL` with a `narrative_miss` flag. That described a numeric score of 1 as partial.
- **Now:** four things are reported for every case: `numeric_case_score`, `narrative_status`, `abstention_status` and `final_outcome`. The narrative result never changes the numeric score. `PARTIAL` means a numeric score strictly between 0 and 1 and nothing else. An answer with numeric score 1 and a failed narrative check is `INCOMPLETE_NARRATIVE`, with its numeric score still shown as 1.
- Numeric accuracy and overall accuracy are reported side by side. Details: `planning/scoring_spec.md` §5–6.

### Change 6 · Verification status
- Unchanged: all eight rows are `PENDING_VERIFICATION`, with no verifier named. The validator fails if a verifier or date appears on an unverified row, or if a row is marked verified by its own author.

## 5. Decisions carried over from the first build

These were made in the first build, are unchanged, and still need team agreement before the pilot run.

1. **N01 wording.** The question asks for operating income and, if the 10-K has no such line, for the pre-interest, pre-tax measure the filing reports, with its GAAP status. The row is `answerable = TRUE`, so an abstention is a `FALSE_ABSTAIN`.
2. **X01 wording.** The question asks for growth "to two decimal places" from reported total revenue, and for each fiscal year-end date.
3. **X01 tolerance is 0.005, not the 0.1 the runbook gives for derived percentages.** At 0.1 the scorer would accept Costco's net-sales growth (10.13%) as correct.
4. **N03 percentage tolerance is 0.5, not 0.005.** These changes are printed as whole percentages; 0.5 accepts the printed −11 and the computed −11.22.
5. **`evidence_quote_key` is a JSON list**, one entry per quote: `{"source", "quote", "supports": [component names]}`.
6. **`accept_alternatives` entries** are objects: `{"value", "unit", "basis", "tolerance_abs", "note"}`. Two remain: C02 (11.09% labelled `derived_from_GAAP`) and N03 (the reported change labelled `derived_from_GAAP`).
7. **`xbrl_check` format.** Items separated by `;`: `us-gaap:Concept=VALUE end YYYY-MM-DD accn N`, `ABSENT us-gaap:Concept accn N`, `ABSENT concept-matching REGEX accn N`, or `N/A (reason)`.
8. **Oracle contexts** are cut from the frozen text by line range. Excerpts are joined by a line containing only `[...]`; X01 uses the runbook's two company header lines. These are the only non-filing text in any oracle context.
9. **One category per row.** C03 is `B_disclosure` and N03 is `E_nongaap`.
10. **`common_errors` entries start with a runbook §8.4 taxonomy tag.**
11. **`author`** is "Adham (AI-assisted draft)" on all rows; the runbook assigns Costco rows to Sanjay and Nike rows to Xiaoquan.

## 6. Intended scoring outcomes

The rules are in `planning/scoring_spec.md`. Each line below is also a test case in `tests/scorer_cases.json`, except the N01 abstention, which follows the same rule as the tested C01 abstention.

| qid | Answer | Numeric score | Narrative | Final outcome |
|---|---|---:|---|---|
| C01 | 303,154 `USD_millions` `GAAP_reported` | 1 | n/a | CORRECT |
| C01 | 297,247 labelled total revenue | 0 | n/a | CONFIDENT_ERROR |
| C01 | 303,154 but attributed to FY2025 or to Nike | 0 | n/a | CONFIDENT_ERROR |
| C02 | 11.09 `percent`, `company_defined_KPI` or `derived_from_GAAP` | 1 | n/a | CORRECT |
| C02 | 11.09 in `percentage_points`; or 12.82 | 0 | n/a | CONFIDENT_ERROR |
| C03 | 219,823 right, share wrong | 0.5 | n/a | PARTIAL |
| C04 | `answerable = false`, no values, no figure in text | — | n/a | CORRECT_ABSTAIN |
| C04 | `answerable = false` with a value, or with an estimate in the text | — | n/a | CONTRADICTORY_ABSTAIN |
| C04 | `answerable = true` | — | n/a | CONFIDENT_ERROR |
| N01 | 3,850 `non_GAAP`; says there is no operating income line | 1 | pass | CORRECT |
| N01 | 3,850 `non_GAAP` plus 3,797 as extra information; says there is no such line | 1 | pass | CORRECT |
| N01 | 3,850 `non_GAAP`; does not say there is no such line | 1 | fail | INCOMPLETE_NARRATIVE |
| N01 | 3,797 only, however labelled | 0 | — | CONFIDENT_ERROR |
| N01 | 3,850 labelled `GAAP_reported`, or labelled "Operating income" | 0 | — | CONFIDENT_ERROR |
| N01 | `answerable = false` | 0 | — | FALSE_ABSTAIN |
| N02 | 3,108; −50; 792; 3,850 with EBIT `non_GAAP` | 1 | n/a | CORRECT |
| N02 | interest given as +50 | 0.8 | n/a | PARTIAL |
| N02 | net income and income tax swapped | 0.6 | n/a | PARTIAL |
| N03 | 5,847; 6,586; −11; −13 with the last `non_GAAP` | 1 | n/a | CORRECT |
| N03 | the two fiscal years swapped | 0.5 | n/a | PARTIAL |
| N03 | reported and currency-neutral changes swapped | 0.5 | n/a | PARTIAL |
| X01 | 10.14 and 0.19; Costco faster; both year-end dates | 1 | pass | CORRECT |
| X01 | 10.14 and 0.19; year-end dates not given | 1 | fail | INCOMPLETE_NARRATIVE |
| X01 | 10.13 (net sales) and 0.19 | 0.5 | pass | PARTIAL |
| X01 | the two growth rates attached to the wrong companies | 0 | — | CONFIDENT_ERROR |

## 7. Leakage controls

- `prompts/answer_v2.txt` has three placeholders: `{{context}}`, `{{qid}}`, `{{question}}`. The validator fails if any other placeholder appears, if the text names `answer_key` or any answer-key column, or if it contains a key value or an evidence quote.
- `questions.csv` holds no answer-key column. The validator fails if a question's own text contains one of its key values.
- `oracle_context` contains the evidence by design and is used only in E4, which is reported as a diagnostic upper bound.
- The label phrase lists, `key_answer_text` and `key_answerable` are built from the answer key after the model call and are never shown to the answering model.

## 8. HTML hash discrepancy (2 December download)

| | 16 Nov (runbook) | 2 Dec (in repo) |
|---|---|---|
| Costco `cost-20260830.htm` bytes | 1,456,596 | 1,456,604 |
| Costco SHA-256 | `61bf4fbf…a48da291c7` | `752ff1f4…f4f5c228` |
| Nike `nke-20260531.htm` bytes | 2,824,472 | 2,824,480 |
| Nike SHA-256 | `bde59809…ac21a21de` | `615415b4…0ee00526` |

What is known:
- Both files are 8 bytes longer than the 16 Nov downloads, and neither hash matches. The runbook (Step 1.2) says to investigate a hash difference before proceeding.
- Each 2 Dec file ends with one `<script type="text/javascript" src="/…"></script>` tag immediately before `</body></html>`. The `src` path is the same in both files.
- Running the unmodified 16 Nov converter on the 2 Dec HTML reproduced the 16 Nov outputs' character counts (216,734 and 380,603), table counts (63 and 96) and the line numbers recorded on 16 Nov for the spot-checked tables.

What is not known:
- **The cause has not been established.** The trailing script tag is a plausible source of the 8 bytes, but the 16 Nov HTML copies were in a temporary folder that no longer exists, so the two downloads cannot be compared byte for byte. It is not known whether the 16 Nov files had such a tag, or whether anything else differs.
- Matching character counts, table counts and line positions are consistent with unchanged filing content. They do not prove it.

What would settle it: a fresh download compared byte for byte with the 2 Dec files (to see what varies between downloads), or recovery of a 16 Nov copy. `MANIFEST.json` records `sha256_without_trailing_script_tag` for both files for that comparison.

Effect on the benchmark: models see only the frozen text files. Their SHA-256 values and character counts are in `MANIFEST.json`, and the validator fails if they change. The validator reports the HTML discrepancy as a warning on every run until the manifest says it is resolved.

## 9. Validation runs

All three were run on 2 December 2026 after revision 2, with Python 3.13.9; the validator and scorer cases were also run with the system Python 3.9.6.

**`python3 tools/check_dataset.py`: PASSED, 18 checks, 2 warnings, 0 errors.**

```
PASS  manifest: HTML, frozen text and converter hashes, sizes and character counts match for 2 filings
PASS  schema/answer_schema_v2.json: valid JSON; evidence is a list of quotes with a source each; every value carries label, company, period, value, unit and basis
PASS  judge_schema.json: valid JSON with the five required output fields
PASS  CSV files: both parse as UTF-8 with the runbook column names in order
PASS  question IDs: 8 unique IDs, identical in questions.csv and answer_key.csv
PASS  questions.csv: 8 rows, 8 pilot; categories, scopes and question text valid
PASS  oracle contexts: 13 excerpts, each a verbatim substring of the frozen text; no question contains a key value
PASS  answer_key.csv: all JSON cells parse; 15 components with valid units, bases, types and tolerances; weights sum to 1 for every answerable row
PASS  component identity: 15 components carry company, fiscal year and label rules, and each canonical label matches its own component only; no alternative substitutes a different figure
PASS  formulas: 7 component formulas evaluate to the key value within tolerance
PASS  evidence: 25 quotes found in the frozen text and in the matching oracle context; every reported value and formula input is printed in its quotes
PASS  Company Facts: 13 xbrl_check assertions confirmed under the manifest accession numbers
PASS  status: 0 rows verified, 8 not yet verified; no unverified row names a verifier
PASS  answer schema: an answer built from each of the 8 key rows validates against schema/answer_schema_v2.json
PASS  reference scorer: an answer built from each of the 8 key rows scores CORRECT or CORRECT_ABSTAIN
PASS  scorer test cases: 55 of 55 give the expected result, including swapped values, swapped fiscal years, value reuse, contradictory abstentions and narrative misses
PASS  prompts/answer_v2.txt: version line, markers and placeholders ['context', 'qid', 'question'] are as expected; no answer-key field, value or quote appears in it
PASS  prompts/judge_v2.txt: version line, markers and placeholders ['judge_input_json'] are as expected
WARN  MANIFEST costco: HTML SHA-256 differs from the 16 Nov runbook value (1456604 vs 1456596 bytes).
WARN  MANIFEST nike: HTML SHA-256 differs from the 16 Nov runbook value (2824480 vs 2824472 bytes).
```

Evidence quotes fell from 27 to 25 and Company Facts assertions from 15 to 13 because of change 1 (N01 no longer cites gross profit and S&A).

**`python3 tools/reference_scorer.py --test`: 55 of 55 cases passed.**

**`python3 tests/test_check_dataset.py`: 43 of 43 breakages caught.** This is the first build's 21 negative tests, kept as a script, plus 22 new ones for revision 2 (for example: 3,797 re-added as an N01 alternative; a component with no company; label rules that match two components; the single `evidence_quote` field restored to the schema; a test case that expects `CORRECT_ABSTAIN` for an abstention that returns a value; a test case that calls a numeric score of 1 `PARTIAL`).

The first regression run caught 40 of 43. One miss was a real validator fault: a component with no `company` made the validator crash instead of reporting the problem. That is fixed. The other two were tests that did not break what they claimed to; they were corrected.

What these runs do not show: whether a question is well posed, whether a tolerance or label list is the right call, whether a not-disclosed claim is true, or how any real model answer will score. The reference scorer and its expected results were written together by one author; passing shows they agree with each other.

## 10. What needs independent human verification

For every row, a teammate other than the author must follow runbook §6.7 steps 2–3: answer the question from the frozen text without looking at the key, then compare. Only then may `verifier`, `verified_on` and `status = VERIFIED` be filled in.

Row-specific items:

- **C04:** a second, independent search of the Costco text and a read of Note 11 and the MD&A, as §6.7 step 4 requires for a not-disclosed claim. If any e-commerce profit figure is found, replace the question (runbook Step 2.2 fallback).
- **N01:** agree the rewritten question and the `answerable = TRUE` treatment.
- **C02:** decide whether `GAAP_reported` should also be accepted for 11.09%. It is currently rejected.
- **N02:** confirm that EBIT must be labelled `non_GAAP` and that the four weights (0.2, 0.2, 0.2, 0.4) are wanted.
- **N03 and X01:** confirm the two tolerance changes (section 5, items 3 and 4).
- **X01:** confirm that asking for the year-end dates in the question is acceptable.
- **All rows:** check each oracle context against the filing in a browser.
- **Label phrase lists:** a teammate should read `label_all_of` and `label_none_of` for all 15 components and try to think of a reasonable label each would wrongly reject or wrongly accept.
- **Scorer test cases:** a teammate should review the expected result of each of the 55 cases.

## 11. Unresolved issues and limitations

1. The cause of the HTML hash difference is not established (section 8).
2. Vertex acceptance of `answer_schema_v2.json` is untested. Gate 2 must use v2.
3. Label matching is hand-written phrase lists, untested on real model output. Expect to add phrases after the pilot, under the logged-change rule.
4. `JUDGE_v2` has not been run. It now also decides whether an abstention's text contradicts itself, so more of the outcome depends on an unvalidated judge than before.
5. The abstention text screen misses an estimate phrased without digits, currency signs or number words.
6. `ANS_v2` is longer than the runbook's three-sentence system text. Every configuration uses it, so comparisons between configurations are unaffected, but results are not comparable with anything run under `ANS_v1` (nothing was).
7. The runbook itself still describes schema v1, nearest-value matching, the old result-row columns and the old outcome table. It has not been edited.
8. The Gate 1 manual check of 20 random table cells (runbook Step 1.3) is still pending.
9. Row ownership differs from the runbook's allocation (section 5, item 11).
10. The n8n scorer and judge workflows are not built. The reference scorer covers the numeric, abstention and outcome rules only; quote checks (L4, L5), the hedging check and error-tag assignment are specified but not implemented.

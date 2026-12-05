# Answer-key audit

**What this is.** An AI-assisted audit of `data/answer_key.csv`, run by script on 5 December 2026. Each of
the eight rows was checked against three sources: the frozen text (`frozen/costco_fy2026.txt`,
`frozen/nike_fy2026.txt`), the original SEC HTML (`frozen/cost-20260830.htm`, `frozen/nke-20260531.htm`) and
the SEC Company Facts JSON (`frozen/costco_facts.json`, `frozen/nike_facts.json`).

**What this is not.** It is not independent human verification. The same AI-assisted process drafted the key
and audited it, so the audit can catch transcription and arithmetic errors but not a shared misreading of the
filing. Every row stays `PENDING_VERIFICATION`, with `verifier` and `verified_on` empty, until a team member
other than the author signs it (runbook §6.7). All scores in this repository are provisional until then.

**Result.** No discrepancy was found in any of the eight rows.

## 1. Checks applied to every row

| Check | Method |
|---|---|
| Frozen text | Every quote in `evidence_quote_key` is an exact substring of the frozen text of the filing it names. 25 quote entries across the 8 rows, all found. `python3 tools/check_dataset.py` repeats this check. |
| SEC HTML | The same figures appear in the original filing HTML. Percent cells are rendered there with a space (`11.09 %`, `-11 %`); the values are the same. |
| XBRL Company Facts | Where an entity-wide fact exists under the filing's accession number, it equals the key value. Segment (dimensional) and non-GAAP figures are not in Company Facts, which is expected. |
| Arithmetic | Every derived figure was recomputed from its inputs. |

## 2. Row-by-row table

Line numbers refer to the frozen text files.

| Row | Expected answer | Source location | Calculation | Frozen text | SEC HTML | XBRL | Result | Needs human sign-off |
|---|---|---|---|---|---|---|---|---|
| C01 | Costco total revenue FY2026 = 303,154 (USD millions, GAAP reported) | Item 8, Consolidated Statements of Income, line 753 (row repeats in Note 11, line 1521) | None | Quote found | Figure found | `RevenueFromContractWithCustomerExcludingAssessedTax` = 303,154 for FY2026 | No discrepancy | Yes |
| C02 | Costco gross margin percentage FY2026 = 11.09% (company-defined KPI; also accepted labelled as derived from GAAP) | Item 7 MD&A, "Gross Margin" table, lines 549 (net sales), 551 (gross margin), 552 (percentage) | 32,968 / 297,247 = 11.0911% → 11.09% | 3 quotes found | Found, printed as `11.09 %` | `CostOfGoodsAndServicesSold` = 264,279. Net sales, gross margin and the ratio are not entity-wide facts | No discrepancy | Yes. Also decide whether `GAAP_reported` should be accepted as a basis label (currently rejected) |
| C03 | US segment total revenue = 219,823 (USD millions); share of consolidated total revenue = 72.51% | Item 8, Note 11 Segment Reporting, line 1506 (United States); consolidated total at line 753 (and 1521) | 219,823 / 303,154 = 72.512% → 72.51% | 2 quotes found | Figures found | Total revenue 303,154 agrees. The segment figure is dimensional, not in Company Facts | No discrepancy | Yes |
| C04 | Not disclosed. `answerable = false`, no values, no figure for the item in the text | Item 1 "Other Businesses" (line 154); Note 11 (lines 1499 and 1561) | None | 3 quotes found. "e-commerce" occurs 18 times on 15 lines, always descriptive (sites operated, logistics, sales allocated to merchandise categories). Operating income is given only for United States, Canada, Other International and in total | Same wording found | No concept name contains commerce, digital or online. `OperatingIncomeLoss` = 11,685, consolidated only | No discrepancy | Yes, **and a second independent search** (section 3) |
| N01 | Nike reports no line named "operating income"; EBIT FY2026 = 3,850 (USD millions, non-GAAP). Key point: the answer must say that no such line item is reported | Item 7 MD&A, "Use of Non-GAAP Financial Measures": definition at line 602, table rows at lines 607 to 610 | 3,108 + (−50) + 792 = 3,850 | 5 quotes found. "operating income" occurs 0 times in the frozen Nike text | "operating income" occurs 0 times in the HTML text | No `us-gaap:OperatingIncomeLoss` fact for FY2026. EBIT is non-GAAP, not in Company Facts | No discrepancy | Yes. Also confirm the question wording and the `answerable = TRUE` treatment |
| N02 | Net income 3,108; interest (income) expense, net (50); income tax expense 792; EBIT 3,850 (USD millions; first three GAAP reported, EBIT non-GAAP) | Item 7 MD&A, EBIT reconciliation table, lines 607 to 610 | 3,108 + (−50) + 792 = 3,850 | 4 quotes found | Figures found | Net income 3,108 and income tax expense 792 agree. Net interest is tagged +50 with income positive; the filing prints (50) on an expense line. Same amount, opposite sign convention | No discrepancy | Yes. Confirm the sign convention, the basis labels and the weights (0.2, 0.2, 0.2, 0.4) |
| N03 | Greater China revenues 5,847 (FY2026) and 6,586 (FY2025), USD millions; change −11% as reported; −13% excluding currency changes (non-GAAP) | Item 7 MD&A, revenue breakdown table: header at line 673 (repeated at 781), Greater China row at line 784, footnote at line 793 | (5,847 − 6,586) / 6,586 = −11.22%, printed as −11% | 3 quotes found | Found, printed as `-11 %` and `-13 %` | None: segment revenue is dimensional and the currency-neutral change is non-GAAP | No discrepancy. The −13% figure is taken as printed and cannot be recomputed from the filing | Yes. Confirm the 0.5 tolerance on the two percentages |
| X01 | Costco revenue growth 10.14%; Nike revenue growth 0.19%. Key points: Costco grew faster; Costco's year ended 30 August 2026 and Nike's ended 31 May 2026 | Costco Item 8 income statement, lines 749 (period header) and 753; Nike Item 8 income statement, lines 1261 (header, first seen at 605) and 1263 | (303,154 − 275,235) / 275,235 = 10.1437% → 10.14%; (46,398 − 46,309) / 46,309 = 0.1922% → 0.19% | 4 quotes found | Figures found | Costco 303,154 and 275,235; Nike 46,398 and 46,309. All four agree | No discrepancy | Yes. Confirm the 0.005 tolerance and that asking for the year-end dates is acceptable |

Discrepancies found: **none**.

Two small counts in this table come from a re-count of the frozen text made while writing this page: 25 quote
entries in the key (several rows reuse the same table row) and 18 occurrences of "e-commerce" in the Costco
text, the same number as the search log in `planning/data_validation.md`.

## 3. What the human verifier must do

The verifier must be a team member who is **not** the author named in the row's `author` column.

For each of the eight rows (runbook §6.7, steps 2 and 3):

1. Open `data/questions.csv` and read the question. Do not open `data/answer_key.csv` yet.
2. Answer the question from the frozen text file (or the SEC HTML in a browser) and write down your own
   value, unit, period and where you found it.
3. Open the key row and compare. If your answer matches within the row's tolerance, the row passes.
4. If it does not match, open the filing together with the author. If you still disagree, a third team
   member decides. Record the disagreement and its resolution. If the question itself is ambiguous, rewrite
   the question; do not widen the tolerance.
5. Check that the row's `oracle_context` in `data/questions.csv` is a faithful excerpt of the filing.

For **C04** only (runbook §6.7, step 4), a not-disclosed claim needs two independent searches. The first is
logged in `planning/data_validation.md`. The second has not been done. The second searcher must:

1. Search the whole Costco frozen text, without consulting the first search log, for e-commerce and its
   synonyms (for example: e-commerce, ecommerce, online, digital, costco.com, website, omnichannel) and for
   profit terms (operating income, profit, margin, segment).
2. Read Note 11 (Segment Reporting) and the MD&A overview in full.
3. Record the search terms used and the result.
4. If any e-commerce profit figure is found, the question must be replaced, and all C04 results re-scored.

Row-specific decisions the team still has to confirm are listed in the last column of the table and in
`planning/data_validation.md` section 10.

## 4. How to record the sign-off

Edit `data/answer_key.csv`, in the row that was verified:

| Column | Value |
|---|---|
| `verifier` | The verifier's name. It must differ from `author`. |
| `verified_on` | The date, as `YYYY-MM-DD`. |
| `status` | `VERIFIED` |

Then run:

```
python3 tools/check_dataset.py        # fails if a verified row has no verifier, a bad date, or verifier = author
python3 tools/build_final_results.py  # rebuilds results/final; the "not yet verified" note drops the signed rows
```

Signing a row changes only these three columns, so no score changes. If verification leads to a change in an
expected value, a tolerance or a question, that is an erratum: log it in `planning/decisions.md`, and re-score
every affected run.

Note that the n8n workflows read the answer key from GitHub at the pinned commit `d4db9b4`. The local build
(`tools/build_final_results.py`) reads the working tree. After sign-off, commit the key and, if the live
workflows are to show the new status, update `github_base_url` to the new commit.

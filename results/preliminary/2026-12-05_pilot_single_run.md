# FinBench-10K results

Commit `d4db9b4` · scorer SCORER_SPEC_v2 · judge JUDGE_v2 (gemini-3.8-flash, mode required) · 1 scored runs · generated 2026-12-05T16:09:58.530Z

## 1. Quality by configuration

| Configuration | Cases | Runs | Accuracy | SD across runs | Numeric accuracy | Mean numeric score | Confident-error rate | Abstention accuracy | Evidence accuracy (L4) | Schema compliance | Exec-fail rate | Consistency |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| E1 (gemini-3.8-flash) | 1 | 1 | 100.0% | — | 100.0% | 1.000 | 0.0% | 100.0% | 100.0% | 100.0% | 0.0% | — |

## 2. Tokens, latency and cost by configuration

| Configuration | Mean input tokens | Mean output tokens | Mean thinking tokens | Mean total tokens | Median latency (ms) | p90 latency (ms) | Est. cost per call (USD) | Est. cost per correct answer (USD) | Retrieval hit rate |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| E1 (gemini-3.8-flash) | 52,026 | 222 | 435 | 52,683 | 5,424 | 5,424 | 0.0084 | 0.0084 | — |

## 3. Outcome classes by configuration (number of cases)

| Configuration | CORRECT | CORRECT_ABSTAIN | INCOMPLETE_NARRATIVE | PARTIAL | CONFIDENT_ERROR | FALSE_ABSTAIN | CONTRADICTORY_ABSTAIN | PENDING_JUDGE | EXEC_FAIL |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| E1 (gemini-3.8-flash) | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

## 4. Accuracy by category

| Configuration | A_extract |
|---|---:|
| E1 (gemini-3.8-flash) | 100.0% |

## 5. Accuracy by question

| Configuration | C01 |
|---|---:|
| E1 (gemini-3.8-flash) | 100.0% |

## 6. Error tags (all configurations)

None.

## Notes

- Answer-key rows not yet independently verified (status is not VERIFIED): C01. Scores against these rows are provisional.
- 1 sheet row(s) without a run_id (written by the old pilot workflow) were ignored.
- E1 (gemini-3.8-flash) has 1 run; SD across runs and consistency need at least 2.
- Accuracy = share of cases that are CORRECT or CORRECT_ABSTAIN. Numeric accuracy = share of answerable cases with numeric score 1 and the right company and period. Abstention accuracy = share of parsed answers whose answerable flag matches the key. Evidence accuracy (L4) = share of parsed answers whose every quote is found verbatim in the filing it names. Costs use price_sheet_json from the Evaluation Configuration node, not billing data.

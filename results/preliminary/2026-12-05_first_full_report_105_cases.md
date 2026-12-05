# FinBench-10K results

Commit `d4db9b4` · scorer SCORER_SPEC_v2 · judge JUDGE_v2 (gemini-3.8-flash, mode required) · 105 scored runs · generated 2026-12-05T17:52:50.700Z

## 1. Quality by configuration

| Configuration | Cases | Runs | Accuracy | SD across runs | Numeric accuracy | Mean numeric score | Confident-error rate | Abstention accuracy | Evidence accuracy (L4) | Schema compliance | Exec-fail rate | Consistency |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| E0 (gemini-3.8-flash) | 8 | 1 | 12.5% | — | 0.0% | 0.000 | 0.0% | 12.5% | 0.0% | 100.0% | 0.0% | — |
| E1 (gemini-3.8-flash) | 25 | 3 | 100.0% | 0.0% | 100.0% | 1.000 | 0.0% | 100.0% | 76.0% | 100.0% | 0.0% | 87.5% |
| E2 (gemini-4-argon) | 24 | 3 | 4.2% | 7.2% | 4.8% | 0.048 | 0.0% | 100.0% | 100.0% | 4.2% | 95.8% | 87.5% |
| E3 (gemini-3.8-flash) | 24 | 3 | 83.3% | 7.2% | 81.0% | 0.838 | 0.0% | 87.5% | 75.0% | 100.0% | 0.0% | 87.5% |
| E4 (gemini-3.8-flash) | 24 | 3 | 100.0% | 0.0% | 100.0% | 1.000 | 0.0% | 100.0% | 87.5% | 100.0% | 0.0% | 100.0% |

## 2. Tokens, latency and cost by configuration

| Configuration | Mean input tokens | Mean output tokens | Mean thinking tokens | Mean total tokens | Median latency (ms) | p90 latency (ms) | Est. cost per call (USD) | Est. cost per correct answer (USD) | Retrieval hit rate |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| E0 (gemini-3.8-flash) | 1,006 | 68 | 176 | 1,250 | 2,952 | 3,858 | 0.0017 | 0.0134 | — |
| E1 (gemini-3.8-flash) | 76,423 | 462 | 885 | 77,770 | 12,335 | 28,604 | 0.0339 | 0.0339 | — |
| E2 (gemini-4-argon) | 51,884 | 355 | — | 52,239 | 7,768 | 7,768 | 0.2146 | 0.2146 | — |
| E3 (gemini-3.8-flash) | 3,902 | 372 | 650 | 4,924 | 8,024 | 18,745 | 0.0066 | 0.0080 | 57.1% |
| E4 (gemini-3.8-flash) | 1,885 | 413 | 474 | 2,771 | 6,931 | 9,663 | 0.0047 | 0.0047 | — |

## 3. Outcome classes by configuration (number of cases)

| Configuration | CORRECT | CORRECT_ABSTAIN | INCOMPLETE_NARRATIVE | PARTIAL | CONFIDENT_ERROR | FALSE_ABSTAIN | CONTRADICTORY_ABSTAIN | PENDING_JUDGE | EXEC_FAIL |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| E0 (gemini-3.8-flash) | 0 | 1 | 0 | 0 | 0 | 7 | 0 | 0 | 0 |
| E1 (gemini-3.8-flash) | 22 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| E2 (gemini-4-argon) | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 23 |
| E3 (gemini-3.8-flash) | 17 | 3 | 0 | 1 | 0 | 3 | 0 | 0 | 0 |
| E4 (gemini-3.8-flash) | 21 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

## 4. Accuracy by category

| Configuration | A_extract | B_disclosure | D_definition | E_nongaap | F_cross | G_unanswerable |
|---|---:|---:|---:|---:|---:|---:|
| E0 (gemini-3.8-flash) | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 100.0% |
| E1 (gemini-3.8-flash) | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% |
| E2 (gemini-4-argon) | 33.3% | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% |
| E3 (gemini-3.8-flash) | 100.0% | 0.0% | 83.3% | 100.0% | 100.0% | 100.0% |
| E4 (gemini-3.8-flash) | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% |

## 5. Accuracy by question

| Configuration | C01 | C02 | C03 | C04 | N01 | N02 | N03 | X01 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| E0 (gemini-3.8-flash) | 0.0% | 0.0% | 0.0% | 100.0% | 0.0% | 0.0% | 0.0% | 0.0% |
| E1 (gemini-3.8-flash) | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% |
| E2 (gemini-4-argon) | 33.3% | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% |
| E3 (gemini-3.8-flash) | 100.0% | 100.0% | 0.0% | 100.0% | 100.0% | 66.7% | 100.0% | 100.0% |
| E4 (gemini-3.8-flash) | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% |

## 6. Error tags (all configurations)

| Tag | Cases |
|---|---:|
| unsupported_citation | 23 |
| exec_fail | 23 |
| false_abstain | 10 |
| retrieval_miss | 3 |
| basis_mislabel | 1 |

## Notes

- 23 run(s) failed to execute or parse and are counted as EXEC_FAIL: E2|gemini-4-argon|C02|r1|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|d4db9b4, E2|gemini-4-argon|C03|r1|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|d4db9b4, E2|gemini-4-argon|C04|r1|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|d4db9b4, E2|gemini-4-argon|N01|r1|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|d4db9b4, E2|gemini-4-argon|N02|r1|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|d4db9b4, E2|gemini-4-argon|N03|r1|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|d4db9b4, E2|gemini-4-argon|X01|r1|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|d4db9b4, E2|gemini-4-argon|C01|r2|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|d4db9b4, E2|gemini-4-argon|C02|r2|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|d4db9b4, E2|gemini-4-argon|C03|r2|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|d4db9b4, …. Re-run WF-B with skip_completed = true to retry them.
- Answer-key rows not yet independently verified (status is not VERIFIED): C01, C02, C03, C04, N01, N02, N03, X01. Scores against these rows are provisional.
- 1 sheet row(s) without a run_id (written by the old pilot workflow) were ignored.
- 153 earlier attempt(s) were superseded by a later attempt of the same run.
- Judge results used: 18 (0 reused from the previous run, 0 failed). Judge tokens are not included in the cost columns.
- E0 (gemini-3.8-flash) has 1 run; SD across runs and consistency need at least 2.
- E1 (gemini-3.8-flash) mixes generation settings (t0-m4096, tdefault-m8192-thMEDIUM); compare with care.
- Accuracy = share of cases that are CORRECT or CORRECT_ABSTAIN. Numeric accuracy = share of answerable cases with numeric score 1 and the right company and period. Abstention accuracy = share of parsed answers whose answerable flag matches the key. Evidence accuracy (L4) = share of parsed answers whose every quote is found verbatim in the filing it names. Costs use price_sheet_json from the Evaluation Configuration node, not billing data.

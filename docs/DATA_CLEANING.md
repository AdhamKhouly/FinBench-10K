# Data cleaning: the 259-row audit

The results spreadsheet held 259 rows in its `Benchmark Results` tab on 5 December 2026. WF-B appends one row
per attempt, so the tab mixes successful calls, failed calls, retries and pilot rows. This page records how
those 259 rows became 104 canonical runs.

Nothing was deleted or edited. The tab was exported first; every row is kept and labelled.

## 1. Where things are

| What | Where |
|---|---|
| Raw export, taken before any change | `results/raw/sheet_snapshot_2026-12-05/` |
| Checksums of the export | `results/raw/sheet_snapshot_2026-12-05/SHA256SUMS` |
| All 259 rows with their disposition (the retry history) | `results/final/attempt_history.csv` |
| The 104 canonical runs | `results/final/canonical_runs.csv` and `.json` |
| The code that does the cleaning | `tools/build_final_results.py`; the same rules run in WF-C (`workflows/src/c_score.js`) |
| Machine-checked counts | `results/final/verification.json` |

## 2. Dispositions

| Disposition in `attempt_history.csv` | Rows | Meaning | Scored |
|---|---:|---|---|
| `canonical_success` | 81 | The successful attempt of a planned run. Kept as the canonical observation of its run ID | Yes |
| `canonical_unresolved_failure` | 23 | The last failed attempt of a planned run that never succeeded. All 23 are E2 (Argon) runs ending on HTTP 429 | As `EXEC_FAIL` |
| `superseded_failed_attempt` | 153 | An earlier failed attempt of a run that was retried | No. Kept as history |
| `excluded_legacy_no_run_id` | 1 | A pilot row with no run ID, written by the first pilot workflow (sheet row 2: E1, C01) | No |
| `excluded_pilot_settings` | 1 | A pilot run of E1 / C01 with settings `t0-m4096` (temperature 0, 4,096 output tokens; sheet row 3) | No |
| **Total** | **259** | | |

81 + 23 = 104 canonical runs. 153 + 23 = 176 failed attempts.

Failed attempts by error:

| Error | Attempts | Cause |
|---|---:|---|
| HTTP 401 UNAUTHENTICATED | 151 | The temporary access token had expired. Fixed by refreshing it and re-executing WF-B |
| HTTP 429 RESOURCE_EXHAUSTED | 24 | All Argon (E2) requests |
| HTTP 503 | 1 | One Argon request |

## 3. Rules

1. **Rows are identified by run ID and settings, never by row number.** Row numbers are recorded in
   `attempt_history.csv` (`sheet_row`) only so that a reader can find the row in the export.
2. **A run is planned** if its run ID matches the plan: experiment, model, question, repeat, prompt `ANS_v2`,
   schema `SCH_v2`, settings `tdefault-m8192-thMEDIUM`, commit `d4db9b4`.
3. **A row with no run ID is excluded.** It cannot be tied to a planned run.
4. **A row with other generation settings is excluded.** It is a different experiment condition.
5. **One observation per run ID.** If a run has a successful attempt, that attempt is the observation,
   whether failed attempts come before or after it. If it has only failed attempts, the last one is kept and
   the run is an execution failure.
6. **A failed attempt is never a wrong answer.** HTTP errors are execution failures. They are reported as
   the exec-fail rate and left out of accuracy and the other quality metrics.
7. **No answer is dropped for being wrong, slow or expensive.** Exclusion depends only on rules 3 and 4.
8. **No run was added.** After the E2 failures no further requests were sent, and no other model or provider
   was substituted.

The duplicate handling in WF-C was checked against these rules: one row per run ID; the successful attempt is
used even if failed attempts surround it; a run with only failed attempts stays `EXEC_FAIL`.

No run ID had more than one successful attempt, so there was never a choice between two answers.

## 4. Why 105 became 104

The preliminary report counted 105 cases. The extra case was the `t0-m4096` pilot run of E1 / C01. It has a
valid run ID, but the settings segment of that ID differs from the official one, so it was counted as a 25th
E1 case:

```
E1|gemini-3.8-flash|C01|r1|ANS_v2|SCH_v2|t0-m4096|d4db9b4                  pilot, excluded
E1|gemini-3.8-flash|C01|r1|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|d4db9b4   planned run, kept
```

On 5 December 2026 WF-C was given an `official_settings` setting (default `tdefault-m8192-thMEDIUM`). Rows
with other settings are now ignored and counted in a note in the report. The plan was always 104:
8 for E0 plus 4 × 24 for E1 to E4.

The pilot answer itself was correct, so excluding it did not remove an error. E1 is 24 of 24 either way.

## 5. Other corrections made the same day

These changed how metrics are computed, not which rows are kept. They are recorded in
`planning/decisions.md`.

| Correction | Effect |
|---|---|
| Quality metrics use completed runs only | E2's 23 API failures no longer count as wrong answers. They are reported as the exec-fail rate (95.8%) |
| `n_completed` column added to the Summary tab, replacing `mean_total_tokens` | Keeps the tab within the 26-column sheet limit |
| Answers with no quote are tagged `no_evidence`, not `unsupported_citation`, and left out of evidence accuracy | 20 declined answers are no longer counted as bad citations |

The snapshot's `scored_results.csv` (105 rows) and `summary.csv` are the WF-C outputs from before these
corrections. They are kept as exported. The corrected versions are in `results/final/`.

## 6. How to check

```bash
python3 tools/build_final_results.py        # stops if any count below is not met
cat results/final/verification.json
```

`verification.json` records: 104 planned runs; 104 canonical runs with unique run IDs; per-experiment counts
of 8, 24, 24, 24, 24; both pilot rows excluded and none in the canonical set; every successful attempt of a
planned run is canonical; 176 failure rows kept; 259 history rows for 259 sheet rows.

To count dispositions by hand:

```bash
python3 -c "import csv,collections; print(collections.Counter(r['disposition'] for r in csv.DictReader(open('results/final/attempt_history.csv'))))"
```

# Bringing the live spreadsheet and n8n in line with the repository

**Status on 5 December 2026: not done.** The repository's final results were rebuilt from a saved export of
the spreadsheet (`results/raw/sheet_snapshot_2026-12-05/`). The live spreadsheet and the WF-C workflow inside
n8n still hold the earlier state (105 scored cases, old metric definitions), because the browser session
needed to edit them was not available. Nothing in the report depends on these steps; they make the live
system show the same numbers as the repository.

Nothing below calls the answering model. Step 4 makes no judge call either, because the 18 saved judge results
are reused; step 3 adds a guard that stops the run if that were ever not the case.

## 1. Back up and keep the full history (Google Sheets, about 3 minutes)

1. Open the results spreadsheet. Right-click the **Benchmark Results** tab, choose **Duplicate**, and rename
   the copy `Attempt History 2026-12-05 (raw, do not edit)`. This tab keeps all 259 rows, including the
   two pilot rows and all 176 failed attempts.
2. Duplicate **Scored Results** and **Summary** the same way, renaming them `Scored Results (preliminary, 105)`
   and `Summary (preliminary, 105)`.

## 2. Remove the two pilot rows from the active tab (about 2 minutes)

In **Benchmark Results** only, delete these two rows. Find them by content, not by row number:

| How to find it | Why it goes |
|---|---|
| `run_id` is empty (experiment E1, question C01, timestamp `2026-12-05T14:53:37`) | Written by the first pilot workflow, before run IDs existed |
| `run_id` contains `t0-m4096` (experiment E1, question C01) | Pilot run with temperature 0 and 4,096 output tokens, not the official settings |

Use **Data > Create a filter** on the `run_id` column to find them (filter for blanks, then for "contains
t0-m4096"). The tab should then hold 257 rows plus the header: 81 with status `OK` and 176 with `HTTP_ERROR`.
Leave the failed attempts in place. WF-C needs the 23 unresolved Gemini 4 Argon failures to report them, and
it ignores the rest.

Deleting the two rows is optional for correctness, because the corrected WF-C ignores both of them anyway.
It only makes the active tab match the official dataset.

## 3. Import the corrected WF-C into n8n (about 5 minutes)

1. Open the existing **WF-C Evaluation and Analysis** workflow in n8n.
2. Menu (three dots) > **Import from file** > `workflows/private/WF-C-evaluation-analysis.json`. This is the
   private build with the team's credential references and spreadsheet ID. If n8n adds the imported nodes
   beside the old ones instead of replacing them, cancel, create a new workflow and import there. If you only
   have the public repository, import `workflows/WF-C-evaluation-analysis.json` instead and select the two
   credentials and the spreadsheet by hand (`workflows/README.md`).
3. Open the first Set node, **Evaluation Configuration**, and set `max_judge_calls` to `0`. With this value the
   workflow stops before any call if a judge result is missing, so the run cannot cost anything.
4. Check that `official_settings` is `tdefault-m8192-thMEDIUM` and `judge_mode` is `required`. Save.

## 4. Run it and check the output (about 2 minutes)

Click **Execute workflow**. Then check:

| Where | Expected |
|---|---|
| **Scored Results** tab | 104 rows plus the header, 104 distinct `run_id` values |
| **Summary** tab, `by_config` rows | `n_cases` 8, 24, 24, 24, 24 and `n_completed` 8, 24, 1, 24, 24 for E0 to E4 |
| Same rows, `accuracy` | 0.125, 1, 1 (one run only), 0.8333, 1 |
| **Analysis Report** node output | "104 scored runs"; a note that 1 row with other settings and 1 row without a run ID were ignored (0 and 0 if you deleted them in step 2); "Judge results used: 18 (18 reused ...)" |

If the run stops with a message about `max_judge_calls`, do not raise the limit. It means the saved judge
results no longer match the rows (for example a timestamp cell was reformatted). Restore **Scored Results**
from the preliminary copy made in step 1 and run again.

To compare the live output with the repository, download **Benchmark Results** and **Scored Results** as CSV
and run `python3 tools/verify_scores.py <benchmark.csv> <scored.csv>`; it should report agreement on 104 of 104.

## 5. Screenshots for the README

In n8n, for each of WF-A, WF-B and WF-C: fit the canvas to the window (press `1`), hide the side panel, and
capture the full canvas. For the execution output, open **Executions**, select the successful run, and capture
the canvas with the green ticks, plus the output panel of **Run Summary** (WF-B), **Analysis Report** (WF-C)
and the retrieval report node (WF-A). Save them as `docs/screenshots/n8n-WF-A.png`, `n8n-WF-B.png`,
`n8n-WF-C.png` and `n8n-WF-C-execution.png`. Before committing, check that no screenshot shows the instance
URL, an email address, a credential ID or the spreadsheet link; crop the browser address bar out.

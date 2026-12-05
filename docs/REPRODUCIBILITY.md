# Reproducibility

There are two levels of reproduction.

| Level | What it reproduces | Cost | Deterministic |
|---|---|---|---|
| A. Rebuild from the saved snapshot | Every number in `results/final/` and `docs/FINDINGS.md`, from the saved model answers | None. No network call | Yes |
| B. Re-run the benchmark live in n8n | New model answers for the same questions and settings | About $1.34 for the 81 calls that completed, at list prices | No |

## What is deterministic and what is not

| Step | Deterministic | Why |
|---|---|---|
| Filing conversion (`tools/prep_filings.py`) | Yes, for the same HTML and library versions | Versions are in `frozen/MANIFEST.json` |
| Dataset validation, tests | Yes | Local files only |
| Workflow build (`tools/build_workflows.py`) | Yes | Generated from `workflows/src/*.js` |
| Deterministic scoring (numeric, abstention, evidence, tags) | Yes | Rule-based code |
| Final results build (`tools/build_final_results.py`) | Yes, given the snapshot | Re-scores saved answers and reuses the saved judge results. Only the `generated` timestamp in `finbench_report.md` changes |
| Label sheets (`tools/make_label_sheets.py`) | Yes | Fixed seed 808 |
| Model answers (WF-B) | **No** | Default temperature, no seed. A re-run can give different answers, token counts and latencies |
| Judge verdicts (WF-C) | **No**, if called again | Temperature 0 reduces but does not remove variation. The build reuses the 18 saved verdicts and calls nothing |
| Implicit caching, latency, HTTP errors | **No** | Depend on the service at the time |
| Retrieval (WF-A) | Frozen | The contexts used are saved with their SHA-256. Re-running WF-A calls the embedding model again and should, but is not guaranteed to, return the same chunks |

A live re-run should therefore be compared with these results on the pattern (which questions fail in which
configuration), not on exact figures.

## A. Rebuild from the snapshot (no API cost)

Requirements: Python 3 (3.13.9 was used), Node.js (v26.14.0 was used; needed only by the workflow tests and
the final build, which execute the workflow code locally), and git. No Google Cloud account.

```bash
git clone https://github.com/AdhamKhouly/FinBench-10K.git
cd FinBench-10K
python3 --version                      # 3.13.9 was used
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt        # beautifulsoup4, lxml, pandas, jsonschema, openpyxl
node --version                         # needed for steps 2 and 4
```

1. Validate the dataset against the frozen filings.

   ```bash
   python3 tools/check_dataset.py
   ```
   Expected: `RESULT: PASSED  (18 checks passed, 2 warnings, 0 errors)`. The two warnings are the known HTML
   hash difference described in `planning/data_validation.md` section 8.

2. Run the tests.

   ```bash
   python3 tests/test_check_dataset.py          # expected: 43 of 43 breakages caught
   python3 tools/reference_scorer.py --test     # expected: 55 of 55 passed
   python3 tests/test_workflows.py              # expected: 301 of 301 checks passed
   ```

3. Rebuild the workflow JSON from source (optional; the committed files are already current, and the tests in
   step 2 fail if they are not).

   ```bash
   python3 tools/build_workflows.py
   ```

4. Rebuild the final results from the snapshot.

   ```bash
   python3 tools/build_final_results.py
   ```
   Expected: it rewrites `results/final/` and prints the checks in `verification.json`, all true: 104
   canonical runs with unique run IDs, the reference scorer agreeing on all of them, 1,500 summary cells
   matching the independent Python recomputation, and 0 model or judge calls made. The script stops with an
   error if the workflow code and the Python recomputation disagree, or if a judge call would be needed.

5. Verify the scores of any exported pair of tabs against the reference scorer (optional).

   ```bash
   python3 tools/verify_scores.py results/raw/sheet_snapshot_2026-12-05/benchmark_results.csv results/final/scored_results.csv
   ```

6. Check the snapshot has not changed.

   ```bash
   cd results/raw/sheet_snapshot_2026-12-05 && shasum -a 256 -c SHA256SUMS
   ```

7. Regenerate the human-validation sheets (optional). The script refuses to overwrite sheets that already
   contain labels.

   ```bash
   python3 tools/make_label_sheets.py
   ```

Expected outputs of level A are the files described in `results/final/README.md`. To confirm that the rebuild
changes nothing, copy `results/final` aside before step 4 and run `diff -r` afterwards: the only difference
should be the `generated` timestamp in `finbench_report.md`. This was checked on 5 December 2026 by running
the build in a separate copy of the repository.

## B. Re-run the benchmark live in n8n

Requirements: an n8n instance, a Google Cloud project with Vertex AI enabled and access to
`gemini-3.8-flash`, `gemini-4-argon` and `text-embedding-005`, the `gcloud` CLI, and a Google Sheets
spreadsheet. Full setup notes are in `workflows/README.md`.

The public workflow files are sanitized: credential IDs read `REPLACE_AFTER_IMPORT`, the spreadsheet ID reads
`YOUR_GOOGLE_SHEET_ID` and the project reads `YOUR_GCP_PROJECT_ID`. They contain no secret.

1. **Import.** In n8n, create a workflow and import each of `workflows/WF-A-data-preparation.json`,
   `workflows/WF-B-benchmark-runner.json` and `workflows/WF-C-evaluation-analysis.json`. Do not import
   `WF-B-pilot-working.json`.
2. **Set the two credentials.**

   | Credential | Type | Used by |
   |---|---|---|
   | Vertex AI token (named `FinBench-10K Temporary Token` in the files) | Bearer Auth. Value: the output of `gcloud auth print-access-token` | WF-B `Call Vertex AI`, WF-C `Call Judge (Vertex AI)`, WF-A `Embed Texts (Vertex AI)` |
   | Google Sheets (named `Google Sheets account 10` in the files) | Google Sheets OAuth2 | Every Google Sheets node |

   Open each node that shows a credential warning and select your credential.
3. **Set `project_id`.** In the first Set node of each workflow (`Data Prep Configuration`,
   `Experiment Configuration`, `Evaluation Configuration`), replace `YOUR_GCP_PROJECT_ID`.
4. **Set the spreadsheet.** Create a spreadsheet with a tab named `Benchmark Results`. In every Google Sheets
   node, select it in place of `YOUR_GOOGLE_SHEET_ID` (or replace the placeholder in the JSON before
   importing). The workflows create the `Retrieval Contexts`, `Scored Results` and `Summary` tabs.
5. **Check the pin.** `github_base_url` must end in `d4db9b4`. The workflows fetch the questions, prompt,
   schema and filings from GitHub at that commit, so the repository must be readable from the n8n instance.
6. **Dry run.** In WF-B set `experiments = ALL`, `question_filter = ALL`, `runs = 3`, `dry_run = true` and
   execute. The preview must list the planned calls with `full_plan=104`. No model call is made. E3 rows need
   step 7 first.
7. **Retrieval (E3 only).** Execute WF-A once. It makes about 40 small embedding requests. To reuse the exact
   contexts of this study instead, paste `results/raw/sheet_snapshot_2026-12-05/retrieval_contexts.csv` into
   the `Retrieval Contexts` tab.
8. **Small live test.** Leave the defaults (`experiments = E1`, `question_filter = C01`, `runs = 3`,
   `max_model_calls = 10`) and execute WF-B: three calls.
9. **Full run.** Set `dry_run = false` and raise the cost guard `max_model_calls` to at least 104. WF-B stops
   before the first call if the plan is larger than the guard, and never sends more calls than the guard.
10. **Token refresh.** The access token is temporary (about one hour by default). If it expires, the affected
    calls are saved as `HTTP_ERROR` rows. Paste a new token into the credential and execute WF-B again: with
    `skip_completed = true` only runs without an `OK` row are sent. On 5 December 2026 this is what produced
    the 151 HTTP 401 rows.
11. **Score.** Execute WF-C. It writes `Scored Results` and `Summary` and returns the report as Markdown.
    `max_judge_calls` (default 60) is its cost guard; 18 judge calls were needed.
12. **Save and rebuild.** Export the tabs as CSV into a new dated folder under `results/raw/`, point
    `SNAPSHOT` in `tools/build_final_results.py` at it, and run the build. The row counts and assertions in
    that script are written for the 5 December snapshot and will need adjusting for a new one.

### Expected cost

| Part | Estimate at list prices | Basis |
|---|---:|---|
| E0, E1, E3, E4 (80 Flash calls) | about $1.13 | Measured on 5 December 2026 |
| E2, the one call that completed | about $0.21 | Measured |
| **81 completed calls** | **about $1.34** | |
| Judge, 18 calls | about $0.08 | Measured |
| E2 in full (24 Argon calls), if capacity is available | roughly $8 | **Not measured.** Extrapolated from E1's input tokens (1.86 million × $4.00 per million ≈ $7.43) plus output |
| Embeddings (WF-A) | about $0.02, estimated | One-time. See `docs/COSTS.md` section 6 |

Prices: see `docs/COSTS.md`. Flash list prices double on 1 January 2027.

### Expected outputs

- `Benchmark Results`: one row per attempt, including failed attempts.
- `Scored Results`: one row per run ID with the official settings (104 if all experiments are planned).
- `Summary`: 75 rows (5 by configuration, 30 by configuration and category, 40 by configuration and question).
- Expected pattern, if the model behaves as on 5 December: E0 declines everything; E1 and E4 answer all eight
  questions correctly; E3 fails C03 because the segment table is not retrieved.

### Known obstacles to an exact re-run

- **E2.** On 5 December 2026 Vertex AI returned HTTP 429 RESOURCE_EXHAUSTED for 23 of 24 Argon runs. A re-run
  may or may not get capacity. From 15 December 2026, requests to `gemini-4-argon` route to Gemini 4 Carbon,
  so a later E2 run would test a different model.
- **Model versions.** The model IDs are aliases. The serving version on a later date may differ.
- **Fresh-workspace import.** The runbook asked for a teammate who did not build the workflows to import
  them into a fresh workspace and reproduce a small run. This has not been done.

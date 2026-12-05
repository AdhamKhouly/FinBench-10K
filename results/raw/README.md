# `results/raw/`: the spreadsheet snapshot

## What it is

`sheet_snapshot_2026-12-05/` is an export of the live results spreadsheet ("FinBench-10K Results") taken on
5 December 2026, **before** any cleaning or correction. It is the raw record of the benchmark: every attempt
WF-B made, including failed calls and pilot rows, exactly as written to Google Sheets.

Everything in `results/final/` is rebuilt from these files by `tools/build_final_results.py`. Nothing in this
folder is edited after export.

## Files

| File | Rows | Spreadsheet tab | Content |
|---|---:|---|---|
| `benchmark_results.csv` | 259 | `Benchmark Results` (written by WF-B) | One row per model call attempt: question, raw and parsed answer, status and error, tokens, latency, schema validity, prompt, schema and commit versions, metadata |
| `retrieval_contexts.csv` | 8 | `Retrieval Contexts` (written by WF-A) | The frozen E3 context for each question, with method, settings, chunk previews and SHA-256. Created 2026-12-05T16:04:50Z |
| `scored_results.csv` | 105 | `Scored Results` (written by WF-C) | WF-C output **before** the corrections of 5 December. It includes the pilot run as a 105th case. Kept because it holds the 18 saved judge results, which the build reuses |
| `summary.csv` | 75 | `Summary` (written by WF-C) | WF-C summary **before** the corrections. It still has the `mean_total_tokens` column |
| `pilot_backup.csv` | 4 | Not recorded (a backup copy of early rows) | Four early successful rows with the official settings (E1 / C01 repeats 1 to 3 and E2 / C01 repeat 1). The same four rows are in `benchmark_results.csv`. Not used by the build |
| `finbench_results_backup.xlsx` | | Whole workbook | The spreadsheet as an Excel file. Not used by the build |
| `SHA256SUMS` | | | SHA-256 of each file above |

For the corrected scores and summary, use `results/final/`, not the two pre-correction files here.

Columns of `benchmark_results.csv`: `experiment_id`, `run_number`, `model`, `qid`, `category`, `question`,
`model_answer`, `raw_answer`, `answer_key`, `parse_success`, `schema_valid`, `input_tokens`, `output_tokens`,
`thinking_tokens`, `total_tokens`, `timestamp`, `run_id`, `status`, `error`, `latency_ms`, `schema_errors`,
`context_mode`, `prompt_version`, `schema_version`, `git_commit`, `metadata_json`. The first 16 are the
pilot's layout; WF-B added the rest. `metadata_json` holds the settings string and the cached-token count.

## How it was taken

Each tab was saved as CSV and the workbook as XLSX, into this folder, at about 18:14 UTC on 5 December 2026
(the files' modification time), after the last run (17:31 UTC) and before the WF-C corrections. The export
method (manual download or script) is not recorded in the repository. The CSV cells are the values as Google
Sheets returns them: booleans as `TRUE` / `FALSE`, numbers as text.

## Checksums

```
e710a28467bddf4005c2e5dfef6ae2812c5f0e413c41c1a4377667241e34901e  benchmark_results.csv
fed190679d1a4761aebd09ba0aa68f19434c62549c22752d3969f309d5b41abd  finbench_results_backup.xlsx
6c50844fc036ff77bdaee0b522935602504c5f43db4f414aca42fee7518a7aa0  pilot_backup.csv
1f1700a69c2fab8b4bc69d9dac5160d74171123d4e6ab9772bf7dc25b8041523  retrieval_contexts.csv
50d5eb94ae50339a0d42d74fb79c6798ca9915e0116a2e7289e306587024f185  scored_results.csv
85860bb0de76e1f542558260f7e5d02d4e38afc83012ac84a9ee17cbfd85b22c  summary.csv
```

To check:

```bash
cd results/raw/sheet_snapshot_2026-12-05 && shasum -a 256 -c SHA256SUMS
```

All six files matched on 5 December 2026.

Two things to know about these checksums:

- They were computed locally after the export. They show the files have not changed since, not that the
  export equals what the spreadsheet held.
- `tools/build_final_results.py` rewrites `SHA256SUMS` from the files on every build. The protection against
  silent change is therefore the committed copy: once this folder is committed, `git diff` on `SHA256SUMS`
  after a build shows whether any file changed.

## No credentials

The snapshot contains no secret. The spreadsheet rows hold questions, model answers, token counts, error
messages and run metadata. On 5 December 2026 the CSV files were searched for access-token patterns
(`ya29.`, `Bearer ...`), `private_key`, `client_secret`, spreadsheet URLs and `gmail.com` or `bu.edu` addresses: no match. The
HTTP 401 error texts say that a credential was invalid; they do not contain it. The XLSX file is a binary
copy of the same tabs and was not searched as text.

The spreadsheet ID, the n8n credential IDs and the GCP project ID are not in this folder. They exist only in
the git-ignored `workflows/private/`.

## What the snapshot is not

- It is not a log from Vertex AI. Latency and token counts are as recorded by n8n from each response.
- It is not billing data.
- It does not include the embedding vectors, only the retrieved text.

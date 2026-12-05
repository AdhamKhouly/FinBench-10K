# FinBench-10K workflows: setup guide

Three workflows replace the single-question pilot. One runner covers every experiment through
configuration; there is no copy per experiment.

| File to import | What it does | Calls Vertex AI |
|---|---|---|
| `WF-A-data-preparation.json` | Re-checks the frozen filings and questions against `MANIFEST.json`, then builds and freezes the retrieval contexts for E3. Run once, only if you want E3. | Embeddings only (or none with `bm25`) |
| `WF-B-benchmark-runner.json` | Runs any mix of E0–E4 × questions × repeated runs and appends one row per call to the results sheet. | Yes |
| `WF-C-evaluation-analysis.json` | Scores every saved run, calls the judge where the scoring spec needs it, and writes the comparison tables. | Judge only |

`WF-B-pilot-working.json` is the pilot export, kept for reference. Do not import it again.

The JSON files in this folder are **sanitized**: credential IDs, the spreadsheet ID, the n8n instance ID and
the Google Cloud project are replaced by placeholders (`REPLACE_AFTER_IMPORT`, `YOUR_GOOGLE_SHEET_ID`,
`YOUR_GCP_PROJECT_ID`). After importing, pick your own credentials on the nodes, choose your spreadsheet in
the Google Sheets nodes and set `project_id` in the first Set node. Team members who have the git-ignored
`workflows/private/` folder get importable copies with the original references when they run
`python3 tools/build_workflows.py`.

![WF-B](../docs/diagrams/WF-B-benchmark-runner.png)
![WF-C](../docs/diagrams/WF-C-evaluation-analysis.png)
![WF-A](../docs/diagrams/WF-A-data-preparation.png)

Diagrams are rendered from the exports by `tools/draw_workflows.py`.

## 1. Import

In n8n: **Create workflow → ⋯ → Import from file**, once per file above.

## 2. Credentials

Create these two credentials in your n8n instance (any names work; the exports refer to these) and
select them on the nodes after import:

| Credential | Type | Nodes |
|---|---|---|
| `FinBench-10K Temporary Token` | Bearer Auth | WF-B `Call Vertex AI` · WF-C `Call Judge (Vertex AI)` · WF-A `Embed Texts (Vertex AI)` |
| `Google Sheets account 10` | Google Sheets OAuth2 | every Google Sheets node in the three workflows |

The bearer token is temporary. Paste a fresh one into the credential before a session
(`gcloud auth print-access-token`). If it expires mid-batch, the affected calls are saved as
`HTTP_ERROR` rows; refresh the token and execute WF-B again to retry only those.

Nothing else needs setting up. The workflows create the tabs `Retrieval Contexts`,
`Scored Results` and `Summary` in the existing **FinBench-10K Results** spreadsheet themselves, and
WF-B keeps appending to the existing `Benchmark Results` tab (it adds its new columns to the header;
the tab must still have its default 26 columns).

## 3. Run

Everything is controlled from the first Set node of each workflow.

**First test.** Execute WF-B as imported: `experiments = E1`, `question_filter = C01`, `runs = 3`
(three calls; set `runs = 1` for a single call). Then execute WF-C and look at the `Scored Results`
and `Summary` tabs.

**Preview the full benchmark for free.** In WF-B set `experiments = ALL`, `question_filter = ALL`,
`runs = 3`, `dry_run = true`. The `Dry Run Preview` node lists every planned call with its context
size and the start and end of its prompt. No model call is made. (E3 rows need step WF-A first.)
Every item carries `plan_index`, `planned_calls` and a `plan_summary` line with the arithmetic
(`full_plan=104; skipped_completed=…; planned_calls=…`). The preview must contain exactly
`planned_calls` items with distinct `run_id`s; if it ever receives anything else it stops with an
error instead of showing it, and the live loop refuses any item that is not the next one in the plan.

**E3 only: run WF-A once.** It uses Vertex AI `text-embedding-005` (about 40 small requests). If
that call is rejected, set `retrieval_method = bm25`: lexical retrieval, no API call, recorded as
`bm25` on every E3 row.

**Full benchmark.** In WF-B set `dry_run = false` and raise `max_model_calls` to at least the
planned number (104 for E0 × 1 run and E1–E4 × 3 runs on the 8 questions). Execute. Execute again
if the `Run Summary` node reports failures: with `skip_completed = true` only runs without an `OK`
row are sent. Then execute WF-C.

### WF-B `Experiment Configuration`

| Field | Default | Meaning |
|---|---|---|
| `experiments` | `E1` | `E0`…`E4`, a comma list, or `ALL` |
| `question_filter` | `C01` | question IDs, a comma list, or `ALL` |
| `model_id` / `large_model_id` | `gemini-3.8-flash` / `gemini-4-argon` | small model for E0, E1, E3, E4; large model for E2 |
| `runs` / `e0_runs` / `first_run_number` | 3 / 1 / 1 | repeats per experiment (E0 separately), as in the runbook; run numbers start at `first_run_number` |
| `temperature`, `max_output_tokens`, `thinking_level` | empty, 8192, `MEDIUM` | runbook §5.1 / §7.4 values; empty means "do not send", i.e. the model default. If a model rejects `thinkingLevel`, clear it for every experiment |
| `github_base_url` | pinned to commit `d4db9b4` | source of questions, prompt, schema and filings; must end in a commit SHA |
| `prompt_version` / `schema_version` | `v2` / `v2` | selects `prompts/answer_v2.txt` and `schema/answer_schema_v2.json` |
| `dry_run` | false | plan and preview only |
| `max_model_calls` | 10 | cost guard: a larger plan stops before the first call, and the loop never sends more than this |
| `skip_completed` | true | skip runs already saved with status `OK` |
| `wait_seconds` | 2 | pause between calls |

Experiment definitions (unchanged): E0 no context · E1 full filing(s) · E2 full filing(s), large
model · E3 frozen top-k retrieval · E4 `oracle_context`. One prompt and one schema for all.
Cross-company questions get both filings under the two `=== … 10-K FY2026 ===` headers.

### WF-C `Evaluation Configuration`

`judge_mode`: `required` (narrative key points and abstentions whose text contains a figure),
`all` (also asks whether the quotes support the answer), or `off` (no call; those cases stay
`PENDING_JUDGE`). `max_judge_calls` is the cost guard. `official_settings` (default `tdefault-m8192-thMEDIUM`) names the
generation settings of the official runs: rows made with other settings, such as the `t0-m4096` pilot run,
are ignored and counted in a report note; leave it empty to score every settings group. `price_sheet_json` holds the per-token
prices used for the cost columns; edit it if prices change. WF-C can be re-run at any time: it
never changes `Benchmark Results`, and judge results from the previous run are reused.

## 4. What ends up in the spreadsheet

| Tab | Written by | Content |
|---|---|---|
| `Benchmark Results` | WF-B (append) | one row per model call: raw and parsed answer, status and error, latency, input / output / thinking tokens, schema compliance, prompt, schema and commit versions |
| `Retrieval Contexts` | WF-A (replace) | frozen E3 context per question with method, settings and hash |
| `Scored Results` | WF-C (replace) | one row per run: outcome class, numeric score, abstention, narrative, evidence quotes, error tags, tokens, latency, estimated cost |
| `Summary` | WF-C (replace) | comparison tables by configuration, by category and by question (planned and completed runs, accuracy with SD across repeats, numeric / evidence / abstention accuracy, schema compliance, tokens, latency, cost per call and per correct answer) |

Quality metrics use completed runs only. A run whose every attempt ended in an HTTP error has no answer to
grade; it is reported in `exec_fail_rate` and in the report notes, not counted as a wrong answer. If a run
was attempted several times, WF-C scores it once, from its successful attempt.

The last WF-C node also returns the tables as Markdown (`finbench_report.md`) for the memo and deck.

A failed request is never dropped: it is saved with `status` `HTTP_ERROR`, `NO_CANDIDATE`,
`EMPTY_RESPONSE` or `PARSE_ERROR` and its error text, and counts as `EXEC_FAIL` until a retry
succeeds. The answer key is loaded only by WF-C; WF-A and WF-B never fetch it.

## 5. Checking and changing the workflows

```
python3 tests/test_workflows.py     # 301 checks, local fakes only: no network, no cost
python3 tools/build_workflows.py    # rebuild the three JSON files from workflows/src/*.js
python3 tools/verify_scores.py <Benchmark Results.csv> <Scored Results.csv>
python3 tools/build_final_results.py   # rebuild results/final/ from the saved sheet snapshot (no API call)
```

The Code-node sources live in `workflows/src/`; edit there and rebuild rather than editing the
JSON. `tools/verify_scores.py` re-scores exported tabs with `tools/reference_scorer.py`, which
stays the reference: the scorer inside WF-C is a line-for-line port and the tests hold it to the
same result on all 55 scorer cases and on 600 randomly mutated answers.

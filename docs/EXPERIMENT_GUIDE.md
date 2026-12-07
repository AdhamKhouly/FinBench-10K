# How we ran the experiment

This guide shows exactly how we ran FinBench-10K, from getting the annual reports to the final results. Our
three n8n workflows are WF-A, WF-B and WF-C, and this guide gives the settings we used in each one. Every
setting below was copied from the workflow files in [`workflows/`](../workflows/). The dates and counts come
from our saved spreadsheet export in
[`results/raw/sheet_snapshot_2026-12-05/`](../results/raw/sheet_snapshot_2026-12-05/).

Technical terms are explained where they first appear and collected in [GLOSSARY.md](GLOSSARY.md).

If you want the story of the whole project (planning, writing the report, building the website), read
[HOW_WE_DID_IT.md](HOW_WE_DID_IT.md). This guide covers only running the experiment.

**Contents**

1. [Prepare the financial filings and questions](#step-1--prepare-the-financial-filings-and-questions)
2. [Connect the tools](#step-2--connect-the-tools)
3. [Run WF-A: data preparation](#step-3--run-wf-a-data-preparation)
4. [Run WF-B: the benchmark runner](#step-4--run-wf-b-the-benchmark-runner)
5. [Run WF-C: evaluation and analysis](#step-5--run-wf-c-evaluation-and-analysis)
6. [Review and interpret the results](#step-6--review-and-interpret-the-results)
7. [How our RAG picks the eight passages](#how-our-rag-picks-the-eight-passages)

```mermaid
flowchart LR
  A["Step 1<br/>Filings + 8 questions<br/>(GitHub, commit d4db9b4)"] --> B["WF-A<br/>Prepare the documents"]
  B -->|"Retrieval Contexts tab"| C["WF-B<br/>Ask the AI"]
  A --> C
  C -->|"Benchmark Results tab"| D["WF-C<br/>Check the answers"]
  D -->|"Scored Results + Summary tabs"| E["Step 6<br/>Export and review"]
```

---

## Step 1 — Prepare the financial filings and questions

**Where the filings came from.** We downloaded the fiscal 2026 annual reports (Form 10-K) of Costco and Nike
from the SEC's public EDGAR website (sec.gov) on 2 December 2026, as the original HTML files:

| Company | Fiscal year ended | Accession number | Saved as |
|---|---|---|---|
| Costco Wholesale | 30 August 2026 | 0000909832-26-000093 | `frozen/cost-20260830.htm` |
| NIKE, Inc. | 31 May 2026 | 0000320187-26-000088 | `frozen/nke-20260531.htm` |

**Why these two companies.** Costco is a retailer and Nike is a consumer brand. They end their fiscal years
in different months, and they report differently: Nike relies on non-GAAP measures such as EBIT and has no
line called "operating income". Both reports came out after the model was trained, so it could not simply
remember the numbers. Experiment E0 (no report at all) checks exactly that.

**Turning HTML into plain text.** [`tools/prep_filings.py`](../tools/prep_filings.py) removes the page code
and the hidden XBRL data (machine-readable tags that label each number in the filing). It writes every table row as one line with `|` between cells, so a table still
reads as a table. The results are `frozen/costco_fy2026.txt` (216,482 characters, 63 tables) and
`frozen/nike_fy2026.txt` (380,138 characters, 96 tables).

**The eight questions.** We wrote each question to test a different way an AI can go wrong. They range from
reading one number (C01) to a question the report cannot answer (C04) and a calculation across both
companies (X01). They are in [`data/questions.csv`](../data/questions.csv). That file has no answer column,
so an answer can never leak into a prompt.

**The reference answers.** [`data/answer_key.csv`](../data/answer_key.csv) holds, for every expected figure,
the value, unit, accounting basis (GAAP or non-GAAP) and allowed tolerance. It also holds the exact lines of
the report that prove the figure. [`tools/check_dataset.py`](../tools/check_dataset.py) checks that every
quote appears word for word in the saved text and that every value matches the SEC's XBRL data, the same numbers in machine-readable form.
We drafted the key with help from an AI and then audited it against the report text, the SEC HTML and the
XBRL data ([ANSWER_KEY_AUDIT.md](ANSWER_KEY_AUDIT.md)).

**Why the documents never change.** If the text changed between experiments, we could not tell whether a
different answer came from the model or from the document. So we:

- saved a SHA-256 fingerprint of every file (a 64-character code calculated from the file; change one
  character and the code changes completely) in [`frozen/MANIFEST.json`](../frozen/MANIFEST.json), and
- pushed everything to GitHub and pinned it to commit **`d4db9b4`** (a commit is a saved version of the
  repository with a fixed ID, so the files at that ID never change).

All three workflows download their inputs from GitHub *at that commit*. WF-A also re-checks the fingerprints
and stops if anything differs.

## Step 2 — Connect the tools

| Tool | What we used it for |
|---|---|
| **n8n** | Runs the three workflows: loads the files, sends the requests, saves the rows |
| **Google Cloud Vertex AI** | Gives access to Gemini 3.8 Flash, Gemini 4 Argon and the `text-embedding-005` embedding model |
| **Google Sheets** | One spreadsheet holds every answer, so the whole team can see and check each row |
| **GitHub** | Holds the filings, questions, prompts and answer format; the workflows read them from a fixed commit |

**Connections in n8n.** After you import the three workflow files (n8n saves workflows as JSON, a structured text format), create two credentials and select them on the
nodes that need them:

| Credential (our name) | n8n type | Used by |
|---|---|---|
| `FinBench-10K Temporary Token` | Bearer Auth (sends an access token with every request) | `Embed Texts (Vertex AI)` in WF-A, `Call Vertex AI` in WF-B, `Call Judge (Vertex AI)` in WF-C |
| `Google Sheets account` | Google Sheets OAuth2 | every Google Sheets node |

Then, in the first settings node of each workflow, set `project_id` to your own Google Cloud project and
pick your own spreadsheet in the Google Sheets nodes. The files in this repository contain placeholders
(`YOUR_GCP_PROJECT_ID`, `YOUR_GOOGLE_SHEET_ID`, `REPLACE_AFTER_IMPORT`) instead of our project, sheet and
credential IDs.

**Getting an access token.** An access token is a temporary pass that proves to Google who is making a
request. Open Google Cloud Shell (a terminal in the browser, inside the Google Cloud console) (or any terminal signed in with `gcloud`) and run:

```bash
gcloud auth print-access-token
```

Copy the long string it prints. In n8n, open **Credentials → FinBench-10K Temporary Token** and paste it into
the **Bearer Token** field. Never paste it into a workflow node or commit it to a file.

**Why it expires.** This is a short-lived token that normally lasts about one hour. When it expires, Vertex
AI rejects requests with **HTTP 401 UNAUTHENTICATED** (an error code meaning "I don't accept your pass"). To refresh it, run the same command again and paste
the new token over the old one. Do this before every session and before any long run. This happened to us
during the run (see [Step 4](#what-actually-happened-on-5-december-2026)).

## Step 3 — Run WF-A: data preparation

![WF-A in n8n](images/n8n-WF-A.png)
*Our WF-A in the n8n editor (screenshot of a successful run).*

**What it does.** WF-A gets the documents ready for experiment E3 (RAG):

1. loads the manifest, the questions and both reports from GitHub at commit `d4db9b4`;
2. checks the character counts, SHA-256 fingerprints and table counts against `MANIFEST.json`, and stops
   if anything differs;
3. splits each report into overlapping passages called chunks (at most 1,000 characters, about a paragraph);
4. turns every chunk and every question into an embedding with Vertex AI (a list of 768 numbers that stands
   for the meaning of the text, so a computer can compare meanings);
5. gives every chunk a similarity score against each question (cosine similarity, explained
   [below](#how-our-rag-picks-the-eight-passages)), ranks them and keeps the 8 most similar per company;
6. saves the result in the **Retrieval Contexts** tab of the spreadsheet.

**Why it runs first.** WF-B's E3 runs read their passages from that tab. If the tab is empty, WF-B stops with
"Run WF-A once first".

**When to run it again.** Only if something it depends on changes: the filings, the questions, the commit or
one of the settings below. Running it again replaces the saved passages. We ran it **once**, on 5 December
2026 at 16:04 UTC, before any E3 test. All 24 E3 runs therefore used the same passages.

**Settings we used** (node `Data Prep Configuration`):

| Parameter | Our value | What it means |
|---|---|---|
| `project_id` | *(our project, not published)* | Your Google Cloud project |
| `embed_location` | `us-central1` | The Google region that runs the embedding model |
| `github_base_url` | `https://raw.githubusercontent.com/AdhamKhouly/FinBench-10K/d4db9b4` | Where the files are loaded from; it must end in a commit ID |
| `retrieval_method` | `embedding` | Search by meaning. The other option, `bm25`, is a keyword search (it scores chunks by how often they contain the question's words) with no API call. We did not use it |
| `embedding_model` | `text-embedding-005` | Google's model that turns text into numbers |
| `embedding_dimensions` | `0` | 0 means "use the model's default length" (768 numbers for this model) |
| `embed_batch_size` | `20` | Texts sent per embedding request. 785 chunks + 8 questions = 793 texts, ÷ 20 = 40 requests |
| `chunk_size` | `1000` | Maximum characters per chunk, about a paragraph |
| `chunk_overlap` | `200` | Up to 200 characters at the end of one chunk are repeated at the start of the next |
| `top_k` | `8` | How many of the highest-scoring chunks to keep, **per company**, for each question |

**What happens when you click Execute Workflow.** n8n loads the four files, runs the checks, cuts 281 Costco
and 504 Nike chunks, and sends 40 embedding requests. It then ranks the chunks, clears the Retrieval Contexts
tab and writes one row per question. The last node, `Data Preparation Report`, lists every check with
PASS or FAIL.

**Expected output.** Eight rows in **Retrieval Contexts**, one per question, with these columns:

| Column | Example (C01) |
|---|---|
| `qid` | `C01` |
| `retrieval_method` | `embedding:text-embedding-005` |
| `top_k`, `chunk_size`, `chunk_overlap` | `8`, `1000`, `200` |
| `chunks_indexed` | `costco:281; nike:504` |
| `context_chars` | `7438` |
| `context_sha256` | `317cc06c…35dc58` (fingerprint of the saved passages) |
| `chunk_previews` | rank, chunk ID, line numbers, **similarity score** and first 60 characters of each chunk |
| `retrieved_context` | the full text of the 8 passages, joined by `[...]` |

The exported tab is `results/raw/sheet_snapshot_2026-12-05/retrieval_contexts.csv`.

## Step 4 — Run WF-B: the benchmark runner

![WF-B in n8n](images/n8n-WF-B.png)
*Our WF-B in the n8n editor (screenshot of a successful run).*

WF-B asks the questions. A single workflow runs all five experiments; you choose which ones in its settings
node. It never loads the answer key.

**Settings** (node `Experiment Configuration`). The "used for the main run" column shows what we set on
5 December 2026. The default is what the file in this repository contains.

| Parameter | Type | Default in the file | Used for the main run | What it means |
|---|---|---|---|---|
| `experiments` | text | `E1` | `ALL` | `E0`…`E4`, a comma list such as `E0,E1,E3,E4`, or `ALL` |
| `question_filter` | text | `C01` | `ALL` | Question IDs, a comma list, or `ALL` |
| `pilot_mode` | true/false | `true` | not recorded (no effect) | Use only questions marked `pilot = Y` in `questions.csv`. All 8 are marked Y, so it removes none either way |
| `runs` | number | `3` | `3` | Repeats of each question in E1–E4 |
| `e0_runs` | number | `1` | `1` | Repeats in E0 (no report, so one is enough) |
| `first_run_number` | number | `1` | `1` | Number of the first repeat; use 4 to add repeats 4, 5, 6 later |
| `dry_run` | true/false | `false` | `true` for the preview, then `false` | `true` builds and shows the plan but **sends nothing to the model** |
| `skip_completed` | true/false | `true` | `true` | Skip any run that already has a row with status `OK` |
| `max_model_calls` | number | `10` | Raised to cover the plan (exact value not saved) | Cost limit: if the plan needs more calls, WF-B stops before the first one |
| `model_id` | text | `gemini-3.8-flash` | same | Model for E0, E1, E3, E4 |
| `large_model_id` | text | `gemini-4-argon` | same | Model for E2 |
| `location` | text | `global` | same | Vertex AI location for the models |
| `thinking_level` | text | `MEDIUM` | same | How much step-by-step reasoning the model may do before answering |
| `max_output_tokens` | number | `8192` | same | Longest answer allowed, in tokens (a token is a small piece of text, about three quarters of a word) |
| `temperature` | text | empty | empty | How much answers vary between attempts. Empty means not sent, so the model's default applies |
| `wait_seconds` | number | `2` | `2` | Pause between two requests |
| `prompt_version` / `schema_version` | text | `v2` / `v2` | same | Selects `prompts/answer_v2.txt` and `schema/answer_schema_v2.json` |
| `github_base_url` | text | pinned to `d4db9b4` | same | Where questions, prompt, answer format and filings are loaded from |
| `project_id` | text | placeholder | *(not published)* | Your Google Cloud project |

**What each experiment sends as context.** There is no separate setting for this; it is fixed in
`Build Run Plan`:

| Experiment | Model | Context |
|---|---|---|
| E0 | `model_id` | The text `[NO CONTEXT PROVIDED]` |
| E1 | `model_id` | The whole report (both reports for X01) |
| E2 | `large_model_id` | The whole report, larger model |
| E3 | `model_id` | The saved passages from WF-A |
| E4 | `model_id` | The hand-picked excerpt in `questions.csv` (`oracle_context`) |

### Example settings

Only the lines you change are shown; everything else stays as in the table above.

<details>
<summary><b>A. Single-question test</b> (one experiment, one question, one call)</summary>

```text
experiments      = E1
question_filter  = C01
runs             = 1
dry_run          = false
max_model_calls  = 1
```
</details>

<details>
<summary><b>B. Full benchmark, dry run</b> (preview only, free)</summary>

```text
experiments      = ALL
question_filter  = ALL
runs             = 3
e0_runs          = 1
dry_run          = true
```
The `Dry Run Preview` node lists every planned request with its context size and the start and end of its
prompt. Its summary line should read `full_plan=104`.
</details>

<details>
<summary><b>C. The actual full benchmark</b></summary>

```text
experiments      = ALL
question_filter  = ALL
runs             = 3
e0_runs          = 1
dry_run          = false
skip_completed   = true
max_model_calls  = 104    (example: any value at least as large as planned_calls)
```
</details>

<details>
<summary><b>D. Retrying unfinished runs</b></summary>

Refresh the access token first, then execute WF-B again with **the same settings as C**. Because
`skip_completed = true`, only runs without an `OK` row are sent. `max_model_calls` only needs to cover the
runs that are left.
</details>

<details>
<summary><b>E. Only the four Flash experiments</b> (leave out E2)</summary>

```text
experiments      = E0,E1,E3,E4
question_filter  = ALL
runs             = 3
e0_runs          = 1
dry_run          = false
max_model_calls  = 80    (8 + 24 + 24 + 24)
```
</details>

### How to run it, step by step

1. **Run a small test first.** Use example A. Check that one new row appears in **Benchmark Results** with
   `status = OK`.
2. **Set `dry_run = true`** and use the full settings (example B). Execute. No model is called and nothing
   is written to the sheet.
3. **Check the planned number.** In `Dry Run Preview`, the summary line shows `full_plan`,
   `skipped_completed` and `planned_calls`. For the full benchmark, `full_plan` must be 104:

   | Experiment | Questions | Repeats | Runs |
   |---|---:|---:|---:|
   | E0 | 8 | 1 | 8 |
   | E1 | 8 | 3 | 24 |
   | E2 | 8 | 3 | 24 |
   | E3 | 8 | 3 | 24 |
   | E4 | 8 | 3 | 24 |
   | **Total** | | | **104** |

   `planned_calls` is `full_plan` minus the runs that already succeeded.
4. **Refresh the access token** (Step 2), because a long run can outlast it.
5. **Set `dry_run = false`** and raise `max_model_calls` to at least `planned_calls`.
6. **Execute the workflow.** WF-B sends one request at a time and waits `wait_seconds` between them.
7. **Check Google Sheets.** Every request adds one row to **Benchmark Results**. The row has the run ID,
   experiment, question, status, the raw and parsed answer, input, output and thinking tokens, and the
   response time.
8. **Find failed requests.** Rows with `status` other than `OK` (`HTTP_ERROR`, `NO_CANDIDATE`,
   `EMPTY_RESPONSE` or `PARSE_ERROR`) failed. The `error` column says why, for example `HTTP 401` or
   `HTTP 429`. The `Run Summary` node also counts them. A failed request is saved, never dropped.
9. **Resume without repeating anything.** Fix the cause (usually a fresh token), then execute again with the
   same settings (example D). Every run has a unique run ID (a name that records the experiment, model, question, repeat,
   versions, settings and commit) such as
   `E3|gemini-3.8-flash|C03|r2|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|d4db9b4`, so WF-B can tell which runs
   are finished and sends only the others.

A dry run only previews requests. It never calls the model, so it costs nothing and writes no rows. That
also means we have **no saved record of our own preview**; only the live runs are in the sheet.

### What actually happened on 5 December 2026

All times are UTC and come from the timestamps in the sheet export.

| Time | What we did | Result |
|---|---|---|
| 14:53 | One request from our earlier single-question pilot workflow | 1 row with no run ID; left out later |
| 16:04 | Ran WF-A | 8 rows in Retrieval Contexts |
| 16:08 | Single-question test: E1, C01, with test settings (temperature 0, 4,096 output tokens) | 1 `OK` row; left out later because its settings differ |
| 16:28 | E1, C01, 3 repeats with the final settings | 3 `OK` rows |
| 16:39–16:43 | E2, C01, repeat 1 (the larger model) | First try HTTP 429, second try `OK`. This was the only Argon answer we ever got |
| 16:54 | **Main run**: all experiments, all questions | E0 done (8), then 16 E1 runs |
| 17:04 | The access token expired in the middle of E1 | The rest of the main run failed with HTTP 401 |
| 17:11 | Executed WF-B again, still with the expired token | Every remaining request failed with HTTP 401 again |
| 17:18–17:31 | Pasted a fresh token and executed again | E1 finished (5), E3 (24) and E4 (24) done; all 23 remaining E2 requests failed with HTTP 429 |

The main run needed 100 calls, not 104, because 4 runs (E1 C01 ×3 and E2 C01 repeat 1) were already finished
and were skipped. Over the day, 151 requests failed with HTTP 401 (expired token), 24 with HTTP 429 (no
capacity) and 1 with HTTP 503. Every failure is a row in the sheet.

**Planned against completed.** We planned 104 runs and 81 returned an answer:

| Experiment | Planned | Completed |
|---|---:|---:|
| E0 | 8 | 8 |
| E1 | 24 | 24 |
| E2 (Argon) | 24 | 1 |
| E3 | 24 | 24 |
| E4 | 24 | 24 |
| **Total** | **104** | **81** |

HTTP 429 `RESOURCE_EXHAUSTED` means Google had no capacity left for Gemini 4 Argon, which has nothing to do
with our account limits or our code. We decided not to keep retrying, not to switch to another model or
provider, and not to buy reserved capacity. So E2 stays incomplete and is reported separately.

## Step 5 — Run WF-C: evaluation and analysis

![WF-C in n8n](images/n8n-WF-C.png)
*Our WF-C in the n8n editor (screenshot of a successful run).*

WF-C checks the answers. It is the **only** workflow that loads the answer key.

**Settings** (node `Evaluation Configuration`):

| Parameter | Our value | What it means |
|---|---|---|
| `experiments` | `ALL` | Which experiments to score |
| `judge_mode` | `required` | When to call the AI judge (a second AI call that checks written explanations against our answer key): `required` = only where code cannot decide; `all` = also check that quotes support the answer; `off` = never (those cases stay `PENDING_JUDGE`) |
| `judge_model_id` | `gemini-3.8-flash` | Model used as the judge |
| `judge_version` | `v2` | Selects `prompts/judge_v2.txt` |
| `judge_temperature` | `0` | Makes the judge as consistent as possible |
| `judge_max_output_tokens` | `4096` | Longest judge reply |
| `max_judge_calls` | `60` | Cost limit for judge calls (we needed 18) |
| `wait_seconds` | `1` | Pause between judge calls |
| `official_settings` | `tdefault-m8192-thMEDIUM` | Score only runs made with these model settings, which leaves out the test run with other settings |
| `include_legacy_rows` | `false` | Ignore old rows that have no run ID |
| `price_sheet_json` | Flash $0.75 / $3.75, Argon $4.00 / $20.00 per million input / output tokens | List prices used to estimate cost (same as `results/final/price_sheet.json`) |
| `location`, `project_id`, `github_base_url` | as in WF-B | |

**WF-C has no dry-run setting.** Its safety controls are `max_judge_calls`, `judge_mode` and the reuse of
earlier judge results. WF-C also never changes the Benchmark Results tab.

**Original evaluation and free re-scoring.** For the original evaluation we used the table above. WF-C
called the judge 18 times, for the written points in N01 and X01. To regenerate the results later without
paying for anything, we used two routes:

- **In n8n:** run WF-C again with `max_judge_calls = 0`. It reads the judge results already saved in Scored
  Results and reuses them, so 0 calls are needed and everything is re-scored for free. If some answer still
  needed a new judge decision, WF-C would **stop with an error before making any call** ("N judge calls are
  needed, more than max_judge_calls = 0"). You would then decide whether to approve those calls.
- **Offline:** `python3 tools/build_final_results.py` rebuilds every final number from the exported sheet
  with no API call at all. This is how `results/final/` was produced, and it reused the same 18 judge
  results.

**How an answer is compared with the reference answer.** Every model reply is JSON with `answerable`,
`values` (each with company, period, value, unit, basis), `answer_text` and `evidence`. The rule-based
scorer (`workflows/src/scorer.js`, a copy of `tools/reference_scorer.py`) checks:

1. the reply follows the JSON format;
2. each expected figure is present and **matched by its label, company and year** (never by the number), its
   value is within tolerance, and its unit and accounting basis are right;
3. the model's "answerable or not" decision matches the key;
4. every quote appears word for word in the report (reported separately; it does not change the outcome).

**When the AI judge is used.** Only for things code cannot check: the written key points in N01 (that Nike
reports no "operating income" line) and X01 (which company grew faster). The judge sees the answer key; the
answering model never did.

**Duplicate attempts.** WF-B adds a row for every try, so one run can have several rows. WF-C keeps **one
result per run ID**: the successful attempt if there is one, otherwise the last failed attempt.

**API failures are not wrong answers.** A run whose every attempt failed (for example HTTP 429) has no answer
to grade. It is counted in the execution-failure rate and left out of accuracy.

**How the metrics are calculated.**

- **Accuracy** = correct answers ÷ completed runs, per experiment.
- **Tokens** = input, output and thinking tokens as reported by Vertex AI for each request.
- **Response time** = time from sending the request to getting the reply (the `Start Timer` node), median and
  90th percentile.
- **Estimated cost** = (input tokens × input price + (output + thinking tokens) × output price) ÷ 1,000,000,
  using `price_sheet_json`. **Cost per correct answer** = total cost ÷ number of correct answers.

**Where the results appear.** WF-C creates and fills two tabs in the same spreadsheet:

- **Scored Results**: one row per run with the outcome, score, abstention, quotes found, tokens, response
  time and estimated cost;
- **Summary**: tables by experiment, by category and by question.

Its last node, `Report File`, also produces `finbench_report.md`, the same tables in Markdown. That is the
evaluation report we used for the memo and slides.

## Step 6 — Review and interpret the results

**Export first.** Before changing anything we downloaded every tab to
`results/raw/sheet_snapshot_2026-12-05/` and saved checksums (`SHA256SUMS`).

**Cleaning.** The Benchmark Results tab had 259 rows, because every try is a row.
`tools/build_final_results.py` turns them into **the final cleaned results, with one record for each planned
test** (104 records, in `results/final/canonical_runs.csv`):

| Rows | What they are | What we did |
|---:|---|---|
| 81 | Successful answers to planned tests | Kept and scored |
| 23 | Argon tests that never got an answer | Kept as failed requests, not as wrong answers |
| 153 | Earlier failed tries of tests that later succeeded | Kept in `attempt_history.csv` as history, not scored |
| 1 | The old pilot row with no run ID (14:53) | Left out |
| 1 | The single-question test with different settings (16:08) | Left out. Its answer was correct, so this removed no error |

Nothing was deleted from the sheet. The full rules are in [DATA_CLEANING.md](DATA_CLEANING.md), and
`results/final/verification.json` records that every count checks out.

**The numbers people mix up:**

| Number | What it counts |
|---:|---|
| **8** | Different financial questions |
| **104** | Planned model runs (8 + 4 × 24) |
| **81** | Runs that returned an answer |
| **80** | Of those, answers from Gemini 3.8 Flash (E0, E1, E3, E4) |
| **1** | The single answer from Gemini 4 Argon (E2) |
| **23** | Argon requests that never got an answer (HTTP 429) |

**Why Argon is not in the main comparison.** E2 has one answer out of 24. One answer cannot show how often a
model is right, so we report E2 as "not completed" and compare only the four Flash experiments.

**Results** (Flash only):

| | E0 no report | E1 whole report | E3 RAG passages | E4 hand-picked excerpt |
|---|---:|---:|---:|---:|
| Correct | 1 of 8 | 24 of 24 | 20 of 24 (83.3%) | 24 of 24 |

---

## How our RAG picks the eight passages

**The idea in one sentence.** Imagine a student answering a question from a 200-page textbook. Instead of
reading every page, they use a smart index to find the eight sections that seem most related to the
question, and read only those. Our RAG search is that index.

```mermaid
flowchart LR
  F["Annual report<br/>(216,482 characters)"] --> P["281 small passages<br/>(chunks)"]
  P --> E["An embedding<br/>for every passage"]
  Q["The question"] --> QE["An embedding<br/>for the question"]
  E --> S["Similarity score<br/>for every passage"]
  QE --> S
  S --> T["Top 8 passages"]
  T --> G["Gemini 3.8 Flash"]
  G --> A["Answer"]
```

We follow question **C01**, *"What was Costco's total revenue for fiscal 2026, in millions of U.S.
dollars?"*, through each step. The code is in [`workflows/src/a_verify.js`](../workflows/src/a_verify.js)
(splitting), [`a_batches.js`](../workflows/src/a_batches.js) (embedding requests) and
[`a_rank.js`](../workflows/src/a_rank.js) (ranking).

1. **Split the report into chunks.** The Costco text is cut into pieces of at most **1,000 characters**,
   which gave **281 chunks** (Nike: 504). We cut only between lines, so a table row is never split in half.
   1,000 characters is about one paragraph or one small table: small enough that a passage is about one
   thing, big enough to keep a table row together with its heading.
2. **Overlap by 200 characters.** When a new chunk starts, it repeats up to the last 200 characters (whole
   lines) of the previous one. Without this, a sentence or a table heading that falls on a cut would be split
   between two chunks and might not make sense in either.
3. **What an embedding is.** An embedding is a list of numbers that represents what a piece of text means.
   Texts about similar things get similar lists, even when they use different words. "Total revenue" and
   "net sales plus membership fees" end up close together.
4. **The embedding model.** Google's `text-embedding-005` on Vertex AI. Each text becomes a list of 768
   numbers (the model's default length).
5. **The question becomes an embedding too.** The chunks are sent as `RETRIEVAL_DOCUMENT` and the question as
   `RETRIEVAL_QUERY`. These are two modes of the same model, made for matching questions to passages. Only the
   question text is used, never the answer.
6. **Compare the question with every chunk.** WF-A compares the question's list of numbers with each of the
   281 chunk lists.
7. **The similarity calculation is cosine similarity.** `a_rank.js` first scales every list to length 1 and
   then multiplies the two lists number by number and adds the results. For lists of length 1 that sum *is*
   the cosine similarity. The closer to 1, the more similar in meaning.
8. **Rank the chunks.** All 281 Costco chunks are sorted from the highest score to the lowest. If two scores
   were exactly equal, the chunk ID would decide the order.
9. **Keep the top 8.** We chose 8 (`top_k = 8`) as a practical setting before the run: about 7,000 characters,
   enough room for a few tables while still being a small part of the report. **We did not test other values,
   so 8 is not proven to be the best number.**
10. **Combine and send.** The 8 chunks are joined in rank order with `[...]` between them and placed in the
    prompt under `CONTEXT:`, after the fixed instructions and before the question. For C01 that is 7,438
    characters instead of the whole report.
11. **Saved once, reused every time.** The passages are saved in Retrieval Contexts with a fingerprint. All
    three repeats of every E3 question used exactly the same passages. The search ran once, not once per run.

**Questions about both companies.** The search runs **separately in each report**. It keeps 8 passages **per
company**, not 8 in total. Only X01 uses both reports, so it gets 16 passages: Costco's 8 under the heading
`=== COSTCO 10-K FY2026 ===` and Nike's 8 under `=== NIKE 10-K FY2026 ===`.

**The search does not know the answer.** It never sees the answer key. It only finds passages whose meaning
*looks* close to the question. Usually that is where the answer is, but not always (see C03 below).

### The real scores for C01

These are the measured similarity scores saved by WF-A (`chunk_previews`; also in
`results/final/metrics.json`). Only the 8 kept chunks have saved scores; the scores of the other 273 chunks
were not stored.

| Rank | Chunk | Lines of the report | Similarity | Starts with |
|---:|---|---|---:|---|
| 1 | costco-0164 | 770–806 | 0.7437 | "The accompanying notes are an integral part…" (statement of comprehensive income) |
| 2 | costco-0116 | 481–486 | 0.7363 | "Our fiscal year ends on the Sunday closest to August 31…" |
| 3 | costco-0122 | 527–542 | 0.7343 | "Sales increased $17,136 or 8% in core merchandise…" |
| 4 | **costco-0162** | 734–755 | 0.7340 | the **income statement**, with `Total revenue \| 303,154` |
| 5 | costco-0169 | 869–894 | 0.7257 | a row of the equity statement |
| 6 | costco-0174 | 942–946 | 0.7187 | "Basis of Presentation…" |
| 7 | costco-0098 | 377–394 | 0.7141 | "Item 2—Properties…" |
| 8 | costco-0173 | 936–941 | 0.7130 | "NOTES TO CONSOLIDATED FINANCIAL STATEMENTS…" |

The scores are very close together (0.7437 to 0.7130). The chunk with the answer came 4th, not 1st, but it
was in the top 8, so the model answered correctly in all three repeats.

For comparison, here is a **made-up example** (not measured) of how ranking works with five chunks:

| Chunk (illustration) | Similarity (illustration) | Kept with top 3? |
|---|---:|---|
| Income statement | 0.74 | Yes, rank 1 |
| Revenue discussion | 0.73 | Yes, rank 2 |
| Fiscal-year note | 0.71 | Yes, rank 3 |
| Store locations | 0.62 | No |
| Legal proceedings | 0.41 | No |

### When the search misses: C03

**The question.** *"What was total revenue for Costco's United States segment in fiscal 2026, in millions of
U.S. dollars, and what percentage of Costco's consolidated total revenue did that represent?"*

**What is needed.** Two numbers: United States total revenue, **$219,823 million**, from the segment table in
Note 11 (lines 1,503–1,509 of our saved text), and consolidated total revenue, **$303,154 million**, from the income
statement. 219,823 ÷ 303,154 = **72.5%**.

**What the search returned.** The 8 chunks scored between 0.7102 and 0.6828, and all came from lines 176 to
946. They included the income statement (so $303,154 million was there) but **not** the Note 11 segment
table. The word "segment" alone did not make that table look closer in meaning than discussions of sales and
revenue.

**What the model did.** In all three repeats it said the context did not contain the United States figure
and gave no number: *"The provided context does not contain … segment reporting regarding the total revenue
of Costco's United States segment."* It did not guess. Because the answer *is* in the report, declining
counts as a miss (`FALSE_ABSTAIN`).

**How the other experiments solved it.** With the whole report (E1) and with the hand-picked excerpt (E4),
the model found $219,823 million and computed 72.51% in every repeat. So the model could do the task; the
search just did not hand it the right table.

**Why RAG got 83.3% and not 100%.** E3 got 20 of 24 right. Three of the four misses are C03. The fourth is
**not** a search problem: in N02 the search found every row of Nike's EBIT reconciliation, and every number
was right in all three repeats. In repeat 2, however, the model labelled two GAAP lines as non-GAAP, so it
was scored as partially correct. That makes three search misses (C03) and one labelling slip (N02).

<details>
<summary><b>Optional: the maths behind the similarity score</b></summary>

For a question embedding **q** and a chunk embedding **c** (each 768 numbers):

```text
cosine(q, c) = (q · c) / (|q| × |c|)
```

`q · c` multiplies the two lists number by number and adds up the results. `|q|` is the length of the list,
√(q₁² + q₂² + …). `a_rank.js` divides every embedding by its length when it receives it, so the score is
simply the sum of the products. The result runs from −1 to 1; for text it is usually between 0 and 1, and a
higher value means closer in meaning.

The workflow also has a keyword option (`retrieval_method = bm25`), which needs no embedding call. We did not
use it in the experiment; all E3 runs were recorded as `embedding:text-embedding-005`.
</details>

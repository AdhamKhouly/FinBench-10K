# How we did the project, step by step

This page walks through FinBench-10K in the order we did it, from choosing the question to publishing the
results. Each step says what we did, which tool we used, what it produced, and how we checked it. Dates come
from our files (the git history, `frozen/MANIFEST.json` and `results/RUNLOG.md`).

Technical terms (embedding, cosine similarity, token, JSON and so on) are explained in
[GLOSSARY.md](GLOSSARY.md).

If you only want to re-run or check our numbers, go to [REPRODUCE.md](REPRODUCE.md) (offline, free) or
[REPRODUCIBILITY.md](REPRODUCIBILITY.md) (live re-run in n8n).

| # | Step | Main tool | Output |
|---:|---|---|---|
| 1 | Choose the business problem and plan the study | Planning document | Research question, 5 experiments, scoring plan |
| 2 | Test that the idea works (feasibility pilot) | n8n, Vertex AI, Python | `workflows/WF-B-pilot-working.json`, schema v1 |
| 3 | Download the Costco and Nike 10-Ks from SEC EDGAR as HTML | sec.gov | `frozen/*.htm`, `frozen/*_facts.json` |
| 4 | Convert the HTML to plain text and fingerprint it | Python (`tools/prep_filings.py`) | `frozen/*.txt`, `frozen/MANIFEST.json` |
| 5 | Write the questions and the answer key (golden dataset) | Reports + spreadsheet + Python checks | `data/questions.csv`, `data/answer_key.csv` |
| 6 | Decide how answers are scored | Python reference scorer | `planning/scoring_spec.md`, `prompts/`, `schema/` |
| 7 | Pin every input to one git commit | GitHub | Commit `d4db9b4` |
| 8 | Set up Google Cloud, Google Sheets and n8n | Vertex AI, Google Sheets, n8n | Credentials, results spreadsheet |
| 9 | Build WF-A, data preparation and RAG search | n8n | `workflows/WF-A-data-preparation.json` |
| 10 | Build WF-B, the benchmark runner | n8n | `workflows/WF-B-benchmark-runner.json` |
| 11 | Run the experiments | n8n + Vertex AI | 259 rows in the `Benchmark Results` tab |
| 12 | Build WF-C, scoring and analysis | n8n | `workflows/WF-C-evaluation-analysis.json` |
| 13 | Export the results and clean them into official test runs | Python (`tools/build_final_results.py`) | `results/raw/`, `results/final/` |
| 14 | Analyse the results and find where the AI fails | Python, charts | `docs/FINDINGS.md`, `report/figures/` |
| 15 | Write the report and memo, build the slides and the website | Python, Next.js, Vercel | `report/`, `presentation/`, `website/` |
| 16 | Test everything and prepare the manual checks | Python and Playwright tests | `tests/`, `labels/` |

---

## Step 1. Choose the business problem and plan the study

**The problem.** Analysts and finance teams increasingly ask AI models questions about company annual reports
(Form 10-Ks). A 10-K is long: Nike's is about 95,000 tokens of text. The practical question a data team faces
is: **how much of the report do you have to give the AI to get figures you can trust, and what does each
option cost in money and time?**

**The plan.** We wrote a planning document (the "runbook") before building anything. It fixed:

- five experiments that change only one thing, the context the model sees (E0 none, E1 the whole report,
  E3 RAG-selected sections, E4 a hand-picked section) or the model (E2 a larger model);
- the metrics: accuracy, cost, response time, plus knowing when not to answer, evidence quotes, and
  variation between attempts;
- repeats: every question three times per experiment (once for E0), because AI answers vary;
- a target of 26 questions in seven categories, from simple look-ups to a question with no answer in the
  report.

## Step 2. Test that the idea works (feasibility pilot, around 16 November 2026)

Before writing the full dataset we checked the risky technical parts on a small scale:

- downloaded both filings a first time and converted them with a prototype converter (`html_to_text.py`,
  the starting point of `tools/prep_filings.py`), recording character counts, table counts and checksums;
- tested the first JSON response format (answer schema v1, kept as `schema/answer_schema_v1.json`);
- recorded the Vertex AI list prices we would use for cost estimates.

Our first single-question n8n workflow is kept for reference as `workflows/WF-B-pilot-working.json`. It was
later replaced by the three workflows below.

## Step 3. Download the Costco and Nike annual reports from SEC EDGAR (2 December 2026)

We downloaded the original inline-XBRL **HTML** of both fiscal 2026 10-Ks from the SEC's public EDGAR site:

| Company | Fiscal year end | Filed | Accession number | Source |
|---|---|---|---|---|
| Costco Wholesale | 30 Aug 2026 | 7 Oct 2026 | 0000909832-26-000093 | `sec.gov/Archives/edgar/data/909832/000090983226000093/cost-20260830.htm` |
| NIKE, Inc. | 31 May 2026 | 15 Jul 2026 | 0000320187-26-000088 | `sec.gov/Archives/edgar/data/320187/000032018726000088/nke-20260531.htm` |

**Why these two:** a retailer and a consumer-brand company with different fiscal year-ends and different
reporting habits (Nike leans on non-GAAP measures such as EBIT), and reports recent enough that the model was
unlikely to have seen them in training. E0 tests that directly.

This was our second download (the first was for the pilot). Each new HTML file was 8 bytes longer than the
16 November copy; we checked that the converted text was unaffected and recorded the difference in
`planning/data_validation.md`.

We also saved each company's SEC **Company Facts** JSON (`frozen/costco_facts.json`, `frozen/nike_facts.json`)
so every figure in our answer key could be cross-checked against the structured XBRL data.

## Step 4. Convert the HTML to plain text and fingerprint it (2 December 2026)

`tools/prep_filings.py` (Python, BeautifulSoup + lxml) turns each filing into plain text:

- removes scripts, styles and the hidden XBRL header;
- writes every table row as one pipe-delimited line inside `[TABLE]…[/TABLE]`, so the model can read tables;
- fixes signs split across HTML tags, such as `( 1,207 )` → `(1,207)`.

| Saved text | Characters | Tables | About tokens |
|---|---:|---:|---:|
| `frozen/costco_fy2026.txt` | 216,482 | 63 | 54,000 |
| `frozen/nike_fy2026.txt` | 380,138 | 96 | 95,000 |

`frozen/MANIFEST.json` records the source URL, download time, byte counts, table counts and a **SHA-256
fingerprint** of every file. Every workflow later re-checks the text against these fingerprints, so all
experiments are guaranteed to read exactly the same report.

## Step 5. Write the questions and the answer key: the golden dataset (2 December 2026)

We wrote 8 questions, each designed to test a different way the AI could go wrong:

| ID | Category | What it tests |
|---|---|---|
| C01 | Extraction | Read one reported figure (Costco total revenue) |
| C02 | Definition | Use the company's own definition (Costco gross margin %) |
| C03 | Disclosure | Find a segment figure in the notes and compute its share |
| C04 | Unanswerable | Decline, because Costco does not disclose e-commerce operating income |
| N01 | Non-GAAP | Say Nike reports no "operating income" line and give EBIT instead |
| N02 | Definition | Reproduce Nike's EBIT reconciliation with the filing's signs |
| N03 | Non-GAAP | Give reported and currency-neutral changes, each with the right basis |
| X01 | Cross-company | Compute revenue growth for two companies with different year-ends |

For each question the answer key (`data/answer_key.csv`) records every expected figure with its **value,
unit, accounting basis (GAAP or non-GAAP), tolerance and weight**, the exact quotes from the report that prove
it, an XBRL cross-check, and the mistakes we expected. Each question also has a **hand-picked excerpt**
(`oracle_context`, used in E4).

Checks:

- `python3 tools/check_dataset.py` validates the dataset against the saved reports (18 checks: every quote is
  found word for word, every value matches the XBRL facts, and so on).
- `tests/test_check_dataset.py` feeds the validator 43 deliberately broken copies and confirms it rejects
  each one.
- The questions file has no answer column, so nothing from the key can leak into a prompt.

The key was drafted with AI assistance and audited against the report text, the SEC HTML and the XBRL facts
(`docs/ANSWER_KEY_AUDIT.md`).

## Step 6. Decide how answers are scored (2 December 2026)

We fixed the scoring rules **before** running anything, so the results could not influence them:

- **Instructions** (`prompts/answer_v2.txt`, `ANS_v2`): answer only from the context given, use the company's
  own definitions, say "not answerable" when the information is missing, label every figure, and quote the
  report lines used.
- **Response format** (`schema/answer_schema_v2.json`): a fixed JSON layout with `answerable`, `values[]`
  (each with company, period, value, unit, basis), `answer_text` and `evidence[]` quotes.
- **Scoring specification** (`planning/scoring_spec.md`, `SCORER_SPEC_v2`): checks by code for format,
  each figure (value within tolerance, unit, basis), company and year, whether quotes are word for word in
  the report, and whether the "answerable" decision matches the key. An **AI judge** (`prompts/judge_v2.txt`)
  is used only for written explanations that code cannot check (N01, X01).
- **Reference scorer** (`tools/reference_scorer.py`): the rules as Python, tested against 55 hand-written
  answers (`tests/scorer_cases.json`) with known correct results.

One example of a rule that changed during this step: matching figures by "nearest value" gave full marks to
answers that swapped two figures, so we switched to matching by identity (company, year, unit, label). Every
such decision is in `planning/decisions.md`.

## Step 7. Pin every input to one git commit (2 December 2026)

We pushed the reports, questions, instructions and response format to GitHub and recorded commit
**`d4db9b4`**. The n8n workflows download their inputs from GitHub *at that commit*, so every test used the
same version of every file, and anyone can re-run with the same inputs.

## Step 8. Set up Google Cloud, Google Sheets and n8n

- **Vertex AI** (Google Cloud): enabled the API for Gemini 3.8 Flash, Gemini 4 Argon and
  `text-embedding-005`. n8n calls it over HTTP with a temporary access token from
  `gcloud auth print-access-token` (stored as an n8n Bearer credential, never in our files).
- **Google Sheets**: one spreadsheet, "FinBench-10K Results", as the shared record. The whole team can open
  it and check any row.
- **n8n**: two credentials (the Vertex AI token and Google Sheets OAuth2). The exported workflows in this
  repository have every credential, project and spreadsheet ID replaced by placeholders.

## Step 9. Build WF-A: data preparation and RAG search (19 nodes)

![WF-A in n8n](images/n8n-WF-A.png)

1. **Load** the manifest, questions and both reports from GitHub at the pinned commit.
2. **Verify inputs**: character counts, SHA-256 fingerprints and table counts must match the manifest, or the
   workflow stops.
3. **Chunk** each report into pieces of 1,000 characters overlapping by 200.
4. **Embed** every chunk and every question with Vertex AI `text-embedding-005`: each text becomes an
   embedding, a list of 768 numbers that stands for its meaning (40 small requests).
5. **Rank** chunks by cosine similarity to the question (a score of how close two embeddings are in
   meaning: 1 means the same direction, 0 unrelated) and keep the **top 8 per company**.
6. **Freeze** the selected sections, with their own SHA-256, in the `Retrieval Contexts` tab, so all three
   attempts of an E3 test see exactly the same text.

We ran WF-A once, on 5 December 2026 at 16:04 UTC.

## Step 10. Build WF-B: the benchmark runner (25 nodes)

![WF-B in n8n](images/n8n-WF-B.png)

One workflow runs every experiment; the experiment is a setting, not a copy of the workflow.

1. **Experiment Configuration**: which experiments, which questions, how many repeats, the model, and two
   safety settings: `dry_run` (preview without calling the model) and `max_model_calls` (a cost limit).
2. **Load** the questions, instructions, response format and reports at the pinned commit.
3. **Assemble contexts** for each experiment: nothing (E0), the whole report (E1, E2), the frozen RAG
   sections (E3) or the hand-picked excerpt (E4).
4. **Build Run Plan**: every planned test gets a unique run ID, for example
   `E3|gemini-3.8-flash|C03|r2|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|d4db9b4`. Runs that already have a
   successful row are skipped, so a re-run only retries failures.
5. **Loop**, one request at a time: start a timer, **call Vertex AI** with the instructions and the JSON
   response format, **parse and validate** the answer, and **save one row** to `Benchmark Results` with the
   raw answer, status, response time and token counts. A failed request is saved too, never dropped.

Before the main run we tested with one question: a single E1 call on C01 at 16:08 UTC, then E1 on C01 three
times at 16:28. The dry-run preview checks that the full plan is exactly 104 tests; it writes nothing to the
sheet, so there is no saved record of it. The exact settings and the order we ran things in are in
[EXPERIMENT_GUIDE.md](EXPERIMENT_GUIDE.md).

## Step 11. Run the experiments (5 December 2026, 16:28 to 17:31 UTC)

| Experiment | What the model got | Planned | Completed |
|---|---|---:|---:|
| E0 | Only the question | 8 (once each) | 8 |
| E1 | The entire report | 24 (3 × 8) | 24 |
| E2 | The entire report, larger model (Gemini 4 Argon) | 24 | 1 |
| E3 | 8 RAG-selected sections per company | 24 | 24 |
| E4 | A hand-picked section | 24 | 24 |
| **Total** | | **104** | **81** |

Two things went wrong while running, and both are recorded rather than hidden:

- **The access token expired** after about an hour: 151 requests failed with HTTP 401. We pasted a fresh
  token and executed WF-B again; because finished runs are skipped, only the failed ones were retried.
- **Google had no capacity for the larger model**: 23 of 24 E2 requests ended with HTTP 429. We stopped
  there. We did not switch to another model or provider or buy capacity, so E2 is reported as not completed
  and left out of every comparison.

## Step 12. Build WF-C: scoring and analysis (34 nodes)

![WF-C in n8n](images/n8n-WF-C.png)

1. **Load the answer key.** This is the only workflow that reads it.
2. **Read all result rows** and keep one observation per run ID (the successful attempt if there is one).
3. **Score Runs** by code: format, each figure, company and year, quotes, and the "answerable" decision.
4. **AI judge**, only where code cannot decide: 18 calls, for the written explanations in N01 and X01.
5. **Write** the `Scored Results` tab (one row per test) and the `Summary` tab (tables by experiment,
   category and question: accuracy, variation between attempts, tokens, response time, estimated cost), plus
   a Markdown report.

WF-C never changes the raw results and reuses earlier judge decisions, so re-scoring is free.

## Step 13. Export the results and clean them into official test runs (5 December 2026)

- Exported every tab of the spreadsheet to `results/raw/sheet_snapshot_2026-12-05/` with checksums
  (`SHA256SUMS`), before changing anything.
- `tools/build_final_results.py` rebuilds all final results from that export, with **no API calls**: 259 rows
  → 104 official test runs (81 with an answer, 23 E2 capacity failures), 153 earlier failed attempts kept as
  history, 2 pilot rows excluded by rule. The rules are in `docs/DATA_CLEANING.md`, and
  `results/final/verification.json` records that every count checks out.
- `tools/verify_scores.py` confirms the scorer inside n8n gives the same result as the Python reference
  scorer on every run.

## Step 14. Analyse the results and find where the AI fails

From `results/final/metrics.json` (80 Gemini 3.8 Flash runs; E2 excluded):

| | E0 no report | E1 entire report | E3 RAG sections | E4 hand-picked |
|---|---:|---:|---:|---:|
| Correct | 1 of 8 | 24 of 24 | 20 of 24 | 24 of 24 |
| Input tokens per test | 1,006 | 77,439 | 3,902 | 1,885 |

- **Trade-off:** RAG used 95% fewer input tokens than the entire report, at about 81% lower estimated cost
  per response and 35% lower median response time, but gave up 4 of 24 answers.
- **Where it failed:** C03 three times (the search never retrieved Costco's segment table, so the model said
  it could not find the figure) and N02 once (right numbers, two lines labelled non-GAAP instead of GAAP;
  scored partially correct). No answer stated a wrong figure.
- **Without the report** the model declined all 8 questions instead of inventing figures; only C04, where
  declining is right, scored as correct.
- **Variation between attempts** is reported per experiment, and the cost of every configuration is an
  estimate from token counts and Google's list prices (`docs/COSTS.md`), about $1.34 for all 81 answers.

Charts are produced by `report/make_figures.py` into `report/figures/` (accuracy, accuracy against cost,
tokens, response time, the question-by-question grid). Full analysis: `docs/FINDINGS.md`,
`docs/LIMITATIONS.md`.

## Step 15. Write the report and memo, build the slides and the website

- **Report and memo** (`report/`): the full write-up and a 3-page recommendation memo for a business
  reader, built from Markdown into Word and PDF by `report/build_docs.py`.
- **Slides** (`presentation/`): a 16-slide deck with speaker notes, captions and narration, generated from
  `presentation/deck.json` by `build_deck.py`, which also checks that every number on a slide matches our
  results.
- **Website** ([finbench-10k.vercel.app](https://finbench-10k.vercel.app), `website/`): Next.js on Vercel.
  Every number on the site is read from the same result files, and every model answer shown is a recorded
  one, not a live request.

## Step 16. Test everything and prepare the manual checks

- `python3 tests/test_workflows.py`: 301 checks on the three workflows with local fakes (no network, no
  cost), including that the answer key never reaches a prompt and the n8n scorer matches the reference
  scorer on 55 cases and 600 randomly changed answers.
- Website: unit and browser tests (Playwright) on desktop and mobile, run against the live site.
- Review sheets for labelling judge and scorer decisions are in `labels/`, with instructions in
  `docs/HUMAN_VERIFICATION_GUIDE.md`.

---

## Reusing the benchmark for a new model or setting

The workflows were built so the next test is a settings change, not a rebuild:

1. Change `model_id` (or `large_model_id`) in WF-B's `Experiment Configuration`, or change the retrieval
   settings (chunk size, overlap, top-k) in WF-A.
2. Run WF-B with `dry_run = true` to check the plan and the cost limit, then for real.
3. Run WF-C. The new runs get their own run IDs, so they sit next to the old ones in the same tables.

To add questions: add rows to `data/questions.csv` and `data/answer_key.csv`, run
`tools/check_dataset.py`, commit, and point `github_base_url` at the new commit.

## Where everything is

| What | Where |
|---|---|
| Golden dataset | `data/questions.csv`, `data/answer_key.csv`, `frozen/` |
| n8n workflows | `workflows/` (setup: `workflows/README.md`) |
| Raw and final results | `results/raw/`, `results/final/`, `results/RUNLOG.md` |
| Memo and report | `report/FinBench-10K_Memo.pdf`, `report/FinBench-10K_Report.pdf` |
| Slides | `presentation/FinBench-10K.pptx` |
| Decisions and changes to the plan | `planning/decisions.md` |
| Team check-in notes | `planning/` |

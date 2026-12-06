# FinBench-10K

**Does a language model answer questions about a company's annual report better when you hand it the whole
filing, a few retrieved passages, or nothing at all, and what does each choice cost?**

![Python](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-n8n%20Code%20nodes-F7DF1E?logo=javascript&logoColor=black)
![n8n](https://img.shields.io/badge/n8n-workflows-EA4B71?logo=n8n&logoColor=white)
![Vertex AI](https://img.shields.io/badge/Google%20Cloud-Vertex%20AI-4285F4?logo=googlecloud&logoColor=white)
![Gemini](https://img.shields.io/badge/Model-Gemini%203.8%20Flash-8E75B2?logo=googlegemini&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-website-000000?logo=nextdotjs&logoColor=white)
[![Website](https://img.shields.io/badge/Website-finbench--10k.vercel.app-000000?logo=vercel&logoColor=white)](https://finbench-10k.vercel.app)
![SEC EDGAR](https://img.shields.io/badge/Data-SEC%20EDGAR%2010--K-0B1F3A)
![License: MIT](https://img.shields.io/badge/License-MIT-green)

FinBench-10K is a small benchmark built for BA808 (Generative AI for Business Analytics, Boston University
Questrom School of Business). It asks eight questions about the fiscal 2026 annual reports of Costco and
Nike, changes only the context the model is given, and scores each answer on the figure, its unit, its
accounting basis, the evidence quoted and whether the model declines when the filing has no answer. Every
call is logged with tokens and latency so accuracy can be set against cost.

| | |
|---|---|
| Report | [PDF](report/FinBench-10K_Report.pdf) · [Word](report/FinBench-10K_Report.docx) · [Markdown](report/FinBench-10K_Report.md) |
| Recommendation memo (2 to 3 pages) | [PDF](report/FinBench-10K_Memo.pdf) · [Word](report/FinBench-10K_Memo.docx) |
| Presentation (18 slides, 11 min 16 s narration) | [PowerPoint](presentation/FinBench-10K.pptx) · [PDF](presentation/FinBench-10K.pdf) · [narration audio](presentation/audio/) · [web version](https://finbench-10k.vercel.app/presentation/) |
| Website | **[finbench-10k.vercel.app](https://finbench-10k.vercel.app)** · source in [`website/`](website/) |
| Verified numbers | [`docs/FINDINGS.md`](docs/FINDINGS.md) · [`results/final/metrics.json`](results/final/metrics.json) |

## What is a 10-K?

A 10-K is the annual report a US public company files with the Securities and Exchange Commission. It holds
the audited financial statements, the notes that explain them and management's discussion of the year.
Costco's fiscal 2026 10-K is about 216,000 characters of text (roughly 54,000 tokens); Nike's is about
380,000 (roughly 95,000 tokens). The answer to a question is often one row of one table among dozens, and the
filing's own vocabulary matters: Nike's 10-K, for example, has no line called "operating income" and reports
EBIT as a non-GAAP measure instead.

## The five experiments

One prompt, one answer schema and one scorer are used throughout. Only the context, or in E2 the model, changes.

| ID | What the model is given | Model | Planned runs | Completed |
|---|---|---|---:|---:|
| E0 | The question only | Gemini 3.8 Flash | 8 | 8 |
| E1 | The full filing text | Gemini 3.8 Flash | 24 | 24 |
| E2 | The full filing text | Gemini 4 Argon | 24 | 1 |
| E3 | Retrieved passages (top 8 chunks per company, embedding search) | Gemini 3.8 Flash | 24 | 24 |
| E4 | A hand-selected excerpt that contains the evidence ("oracle") | Gemini 3.8 Flash | 24 | 24 |

E1 to E4 run each question three times; E0 runs once. That is 104 planned runs.

## Key findings

| | E0 no context | E1 full filing | E3 retrieval | E4 oracle |
|---|---:|---:|---:|---:|
| Accuracy | 12.5% (1/8) | 100% (24/24) | 83.3% (20/24) | 100% (24/24) |
| Confident errors | 0 | 0 | 0 | 0 |
| Mean input tokens | 1,006 | 77,439 | 3,902 | 1,885 |
| Median latency | 3.0 s | 12.4 s | 8.0 s | 6.9 s |
| Est. cost per call | $0.0017 | $0.0350 | $0.0066 | $0.0047 |
| Est. cost per correct answer | $0.0134 | $0.0350 | $0.0080 | $0.0047 |

- **Context is what makes the answer possible.** With no filing, the model declined all eight questions. It
  did not invent figures, but it was right only on the one question that has no answer.
- **The full filing was fully accurate here, and the most expensive.** 24 of 24 correct at about 77,000
  input tokens per call.
- **Retrieval cut input tokens by 95% and cost per call by 81%, and lost 4 of 24 answers.** Three were one
  question (Costco's US segment revenue) where the segment table was not among the retrieved chunks; the
  model said so and declined. The fourth was a correct Nike EBIT reconciliation in which two adjustment lines
  were labelled non-GAAP in one of three repeats.
- **A hand-picked excerpt matched the full filing at about one seventh of the cost.** It is an upper bound for
  retrieval, not something that can be deployed: a person chose the passage knowing the answer.
- **The larger-model comparison could not be run.** 23 of 24 Gemini 4 Argon requests ended in HTTP 429
  (resource exhausted): the service had no capacity for the requests. That is an availability limit, not
  evidence about the model's financial reasoning, so E2 is left out of every comparison.

![Accuracy against estimated cost per call](report/figures/fig2_accuracy_cost_frontier.png)

![Correct answers by question and configuration](report/figures/fig5_question_grid.png)

**Read these numbers with care.** The benchmark has eight questions on two companies; the 80 completed Flash
runs are repeats of those eight, not 80 independent questions. The answer key and the LLM judge have not yet
been checked by a second person. Costs are estimates (token counts at Vertex AI list prices), not invoices;
judge and embedding calls are outside the per-call figures. The assignment aims for 20 to 30 cases and this
benchmark has 8 ([compliance analysis](docs/ASSIGNMENT_COMPLIANCE.md)). Details:
[`docs/LIMITATIONS.md`](docs/LIMITATIONS.md).

## How it works

```mermaid
flowchart LR
    A[SEC EDGAR 10-K filings<br/>Costco FY2026, Nike FY2026] -->|tools/prep_filings.py| B[Frozen text + SHA-256 manifest]
    Q[8 questions<br/>data/questions.csv] --> R
    B --> P[WF-A  Data preparation<br/>chunk, embed, freeze top-8 contexts]
    B --> R[WF-B  Benchmark runner<br/>choose context for E0-E4]
    P --> R
    R -->|one request per run| V[Vertex AI<br/>Gemini 3.8 Flash / 4 Argon]
    V -->|JSON answer, tokens, latency| S[(Google Sheets run log)]
    S --> C[WF-C  Evaluation<br/>deterministic scorer + LLM judge]
    K[Answer key<br/>data/answer_key.csv] --> C
    C --> O[Scored runs, summary tables, report]
    S -.snapshot.-> F[tools/build_final_results.py<br/>results/final/]
```

The three workflows run in n8n. The answer key is read only by WF-C; the answering model never sees it.

![WF-B benchmark runner](docs/diagrams/WF-B-benchmark-runner.png)
![WF-C evaluation and analysis](docs/diagrams/WF-C-evaluation-analysis.png)

These diagrams are rendered from the exported workflow JSON by `tools/draw_workflows.py`. They are not
screenshots of the n8n editor; editor and execution screenshots still have to be captured by a team member
with access to the n8n instance ([steps](docs/LIVE_UPDATE_STEPS.md)).

## Website

Live at **[finbench-10k.vercel.app](https://finbench-10k.vercel.app)**: a static Next.js site in a "reading room"
identity (real paper and an analyst's desk under a lamp, editorial type, one amber accent). Seven pages:

- **Story**: a 3D desk still life with Costco's real income statement, then the problem, the four ways of
  handing over the filing, the pipeline, the findings and the limits.
- **Filings**: the real evidence passages for all eight questions, with a "find the number" exercise.
- **Experiments**: a lab that sets the recorded E0, E1, E3 and E4 answers side by side and replays the scoring
  check by check. Recorded on 5 December 2026; there is no live model call on the site.
- **Results**: interactive charts recomputed in the browser from the canonical runs, with filters and table fallbacks.
- **Methodology**: an architecture explorer that opens the real prompts, schemas and n8n workflow node lists.
- **Presentation**: the 18-slide narrated talk as an interactive deck built around one shared 3D scene, with
  captions, transcript, speaker notes, keyboard and touch control, fullscreen and continuous play.
- **Resources**: report, memo, deck, reproduction commands, AI disclosure and licences.

| Story | Filings |
|---|---|
| ![Home page](docs/screenshots/readme-home.png) | ![Filing explorer](docs/screenshots/readme-filings.png) |
| **Experiment lab** | **Results** |
| ![Experiment lab](docs/screenshots/readme-experiments.png) | ![Results](docs/screenshots/readme-results.png) |
| **Architecture explorer** | **Presentation** |
| ![Architecture explorer](docs/screenshots/readme-methodology.png) | ![Presentation](docs/screenshots/readme-presentation.png) |

Before and after the December 2026 redesign:

![Home before and after](docs/screenshots/before-after-home.png)
![Presentation before and after](docs/screenshots/before-after-presentation.png)

Screenshots were captured from the production site. 3D scenes are illustrations of the method; every figure
printed on the site comes from `results/final/`. Photographs and 3D models are free, licensed assets (mostly
CC0 from Poly Haven and Wikimedia Commons), credited in [`website/ASSET_CREDITS.md`](website/ASSET_CREDITS.md).
Run it locally with `cd website && npm install && npm run dev`; design notes in
[`website/DESIGN_DIRECTION.md`](website/DESIGN_DIRECTION.md) and [`website/DESIGN_SYSTEM.md`](website/DESIGN_SYSTEM.md),
test record in [`website/QA.md`](website/QA.md).

## Reproduce

Nothing below calls a model or costs anything.

```bash
git clone https://github.com/AdhamKhouly/FinBench-10K.git && cd FinBench-10K
python3 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt

python3 tools/check_dataset.py          # questions, answer key, frozen filings, manifest
python3 tests/test_workflows.py         # 301 checks on the n8n workflows, local fakes (needs Node.js)
python3 tests/test_check_dataset.py     # 43 validator regression tests
python3 tools/build_final_results.py    # rebuild results/final/ from the saved sheet snapshot
```

To run the benchmark live, import the three workflows into n8n and follow
[`workflows/README.md`](workflows/README.md). Full instructions, expected cost and what is and is not
deterministic: [`docs/REPRODUCIBILITY.md`](docs/REPRODUCIBILITY.md).

## Repository structure

```
data/            questions and answer key (8 pilot cases)
frozen/          the two filings as downloaded (HTML), as converted (text), XBRL facts, MANIFEST.json
prompts/ schema/ answer and judge prompts, JSON schemas
workflows/       n8n workflows (sanitized exports), Code-node sources in src/, setup guide
tools/           filing converter, dataset validator, reference scorer, workflow builder, final-results builder
tests/           workflow simulator and regression tests, scorer cases
results/raw/     spreadsheet snapshot of 5 December 2026 (all 259 attempts) with checksums
results/final/   canonical 104 runs, attempt history, scored rows, summary, metrics.json, report
labels/          review sheets for human validation of the judge and the scorer (not yet filled in)
docs/            findings, methodology, evaluation, costs, limitations, audit and disclosure documents
report/          report and memo (Markdown, Word, PDF) and figures
presentation/    deck (PowerPoint, PDF), narration audio, transcripts, captions
website/         Next.js site: research story, experiment explorer, dashboard, presentation mode
planning/        scoring specification, data validation notes, decisions
```

## Documentation

[Findings](docs/FINDINGS.md) · [Methodology](docs/METHODOLOGY.md) · [Experiment configuration](docs/EXPERIMENT_CONFIG.md) ·
[Evaluation and scoring](docs/EVALUATION.md) · [Data cleaning](docs/DATA_CLEANING.md) ·
[Answer-key audit](docs/ANSWER_KEY_AUDIT.md) · [Costs](docs/COSTS.md) · [Testing](docs/TESTING.md) ·
[Limitations](docs/LIMITATIONS.md) · [Reproducibility](docs/REPRODUCIBILITY.md) ·
[Assignment checklist](docs/RUBRIC_CHECKLIST.md) · [Assignment compliance](docs/ASSIGNMENT_COMPLIANCE.md) ·
[Human verification guide](docs/HUMAN_VERIFICATION_GUIDE.md) · [Open human-review items](docs/HUMAN_REVIEW_TODO.md) ·
[Live spreadsheet and n8n update steps](docs/LIVE_UPDATE_STEPS.md) ·
[Assets and licences](docs/ASSETS_AND_LICENSES.md) · [AI assistance disclosure](docs/AI_DISCLOSURE.md)

## Team

Adham Elkhouly · Ashwin Pillanda Ravindra · Sanjay Kumar · Xiaoquan Dai

BA808, Generative AI for Business Analytics, Boston University Questrom School of Business, Fall 2026.

AI tools were used throughout this project; see the [disclosure](docs/AI_DISCLOSURE.md). The filings are
public documents from SEC EDGAR. Code is released under the MIT licence. Nothing here is investment advice.

# FinBench-10K: Reading the Annual Report

![FinBench-10K banner](docs/images/banner.png)

Ask a language model what Costco's total revenue was in fiscal 2026 and it will either refuse or guess. The
answer, $303,154 million, sits in one row of a 216,000-character annual report. A company that wants a model to
answer questions like this has three choices: give the model the whole filing, give it a few passages that a
search step picked out, or give it nothing. This project asks how accurate each choice is and what it costs.
We wrote eight questions about the fiscal 2026 10-K filings of Costco and Nike, changed only the context the
model received, and scored every answer.

Team: Adham Elkhouly, Ashwin Pillanda Ravindra, Sanjay Kumar and Xiaoquan Dai (BA808, Generative AI for
Business Analytics, Boston University Questrom School of Business, Fall 2026).

Website: **[finbench-10k.vercel.app](https://finbench-10k.vercel.app)**. Report: [PDF](report/FinBench-10K_Report.pdf).
Memo: [PDF](report/FinBench-10K_Memo.pdf). Presentation: [PowerPoint](presentation/FinBench-10K.pptx).

## Research questions

1. How accurate is a model on 10-K questions with no context, the full filing, retrieved passages, or a
   hand-picked excerpt?
2. Does it decline when the filing does not contain the answer, or does it make a figure up?
3. What does each choice cost in input tokens, time and money per correct answer?

## Data

- **The filings.** Costco's and Nike's fiscal 2026 10-K reports, downloaded from SEC EDGAR and frozen as
  text with SHA-256 checksums (`frozen/`). Costco's runs to about 54,000 tokens, Nike's to about 95,000.
- **The questions.** Eight questions (`data/questions.csv`): a reported total, a margin as the company
  defines it, two segment figures, a line item Nike does not report under that name, an EBIT
  reconciliation, a cross-company growth comparison, and one question the filing cannot answer.
- **The answer key.** The expected figure, unit and basis for each question, tied to a verbatim quote from
  the filing (`data/answer_key.csv`). The answering model never sees it.
- **The run log.** Every model call written to a Google Sheet with its answer, tokens and latency. The
  snapshot of 5 December 2026 (259 attempts) is saved in `results/raw/`; the 104 official runs built from it
  are in `results/final/`.

## The workflows

The benchmark runs as three n8n workflows. Each one is controlled from its first Set node, and each has a
cost guard that stops it before it can send more calls than allowed.

| Workflow | What it does | Reads | Writes | Calls Vertex AI |
|---|---|---|---|---|
| [WF-A Data preparation](workflows/WF-A-data-preparation.json) | Checks the frozen filings and questions against their checksums, cuts each filing into chunks, embeds them and freezes the top 8 chunks per question as the retrieval context for E3. Run once. | Filings, questions, manifest | `Retrieval Contexts` tab | Embeddings only (none with the `bm25` option) |
| [WF-B Benchmark runner](workflows/WF-B-benchmark-runner.json) | Builds the run plan (experiment × question × repeat), assembles the context for each run, sends one request per run, validates the JSON answer and logs it. Skips runs already completed, so a rerun retries only failures. Has a free dry-run mode. | Filings, questions, prompt, schema, retrieval contexts | `Benchmark Results` tab, one row per call | Yes: Gemini 3.8 Flash, and Gemini 4 Argon for E2 |
| [WF-C Evaluation and analysis](workflows/WF-C-evaluation-analysis.json) | Scores every completed run on figure, unit, basis, evidence and abstention, calls an LLM judge only where a written explanation has to be graded, and builds the comparison tables. Never changes the run log. | Run log, answer key, filings, judge prompt | `Scored Results` and `Summary` tabs, Markdown report | Judge calls only (saved results are reused) |
| [WF-B pilot](workflows/WF-B-pilot-working.json) | The first single-question version, kept for reference. Not part of the benchmark. | | | |

![WF-B benchmark runner](docs/diagrams/WF-B-benchmark-runner.png)

*WF-B, drawn from the exported workflow. Diagrams of WF-A and WF-C are in [docs/diagrams/](docs/diagrams/).*

Setup, credentials and every configuration field are explained in [workflows/README.md](workflows/README.md).
The JavaScript inside the Code nodes lives in [workflows/src/](workflows/src/) and is tested outside n8n.

## The experiments

One prompt, one answer schema and one scorer throughout. Only the context, or in E2 the model, changes.

| ID | What the model is given | Model | Runs |
|---|---|---|---:|
| E0 | The question only | Gemini 3.8 Flash | 8 |
| E1 | The full filing | Gemini 3.8 Flash | 24 |
| E2 | The full filing | Gemini 4 Argon | 24 planned, 1 completed |
| E3 | The 8 retrieved chunks | Gemini 3.8 Flash | 24 |
| E4 | A hand-picked excerpt that contains the answer | Gemini 3.8 Flash | 24 |

E1 to E4 ask each question three times; E0 asks once. That makes 104 runs.

## Main findings

| | E0 no context | E1 full filing | E3 retrieval | E4 excerpt |
|---|---:|---:|---:|---:|
| Accuracy | 12.5% (1/8) | 100% (24/24) | 83.3% (20/24) | 100% (24/24) |
| Confident wrong answers | 0 | 0 | 0 | 0 |
| Input tokens per call | 1,006 | 77,439 | 3,902 | 1,885 |
| Median latency | 3.0 s | 12.4 s | 8.0 s | 6.9 s |
| Estimated cost per correct answer | $0.0134 | $0.0350 | $0.0080 | $0.0047 |

**Without the filing, the model declines.** With no context it declined all eight questions. It made no
figure up, but it was right only on the one question that has no answer.

**The full filing got everything right, at the highest price.** 24 of 24 correct, at about 77,000 input
tokens per call.

**Retrieval cut cost per call by 81% and lost 4 answers.** Three were the same question, Costco's US segment
revenue: the segment table was not among the retrieved chunks, and the model said so and declined. The fourth
was a Nike EBIT answer that labelled two adjustment lines as non-GAAP in one of three repeats.

![Accuracy against estimated cost per call](report/figures/fig2_accuracy_cost_frontier.png)

*Accuracy against estimated cost per call. Retrieval comes close to the full filing on accuracy at a fraction
of the cost; the hand-picked excerpt shows how good retrieval could be if it always found the right passage.*

![Correct answers by question and configuration](report/figures/fig5_question_grid.png)

*Each question under each configuration. Three of the four retrieval misses are one question, which points at
the search step rather than the model.*

**The larger-model comparison could not be run.** 23 of 24 Gemini 4 Argon requests were refused with HTTP 429
(the service had no capacity). That says nothing about the model's reasoning, so E2 is left out of every
comparison.

**What we recommend.** Give the model the full filing when accuracy matters and the volume of questions is
low. Treat retrieval as the cheaper option, but test the retrieval step on its own before relying on it.

## The website

[finbench-10k.vercel.app](https://finbench-10k.vercel.app) tells the project as a story. It has a 3D desk with
Costco's real income statement, the evidence passages for all eight questions, a lab that replays the recorded
answers and their scoring, interactive results, an architecture explorer that opens the real prompts and
workflows, and the narrated presentation. Every figure on the site comes from `results/final/`.

| Story | Results |
|---|---|
| ![Home page](docs/screenshots/readme-home.png) | ![Results](docs/screenshots/readme-results.png) |
| **Experiment lab** | **Presentation** |
| ![Experiment lab](docs/screenshots/readme-experiments.png) | ![Presentation](docs/screenshots/readme-presentation.png) |

The source is in [website/](website/). Run it with `cd website && npm install && npm run dev`.

## Reproducing the results

Nothing below calls a model or costs anything.

```bash
git clone https://github.com/AdhamKhouly/FinBench-10K.git && cd FinBench-10K
python3 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt

python3 tools/check_dataset.py          # questions, answer key, frozen filings, checksums
python3 tests/test_workflows.py         # 301 checks on the n8n workflows with local fakes (needs Node.js)
python3 tools/build_final_results.py    # rebuild results/final/ from the saved spreadsheet snapshot
```

To run the benchmark live, import the three workflows into n8n and follow
[workflows/README.md](workflows/README.md). Expected cost and what is and is not deterministic are in
[docs/REPRODUCIBILITY.md](docs/REPRODUCIBILITY.md).

## Limitations

The benchmark has eight questions on two companies; the 80 completed runs are repeats of those eight, not 80
independent cases. The answer key and the LLM judge have not yet been checked by a second person, so the
scores are provisional. Costs are estimates from token counts at Vertex AI list prices, not invoices. The
larger-model comparison is missing because the service refused the requests. More in
[docs/LIMITATIONS.md](docs/LIMITATIONS.md); the full methodology is in [docs/METHODOLOGY.md](docs/METHODOLOGY.md)
and every verified number in [docs/FINDINGS.md](docs/FINDINGS.md).

The filings are public documents from SEC EDGAR. Code is released under the MIT licence. Nothing here is
investment advice.

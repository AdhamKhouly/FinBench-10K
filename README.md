# FinBench-10K

![FinBench-10K banner](docs/images/banner.png)

![n8n](https://img.shields.io/badge/n8n-workflows-EA4B71?logo=n8n&logoColor=white)
![Vertex AI](https://img.shields.io/badge/Google%20Cloud-Vertex%20AI-4285F4?logo=googlecloud&logoColor=white)
![Gemini](https://img.shields.io/badge/Model-Gemini%203.8%20Flash-8E75B2?logo=googlegemini&logoColor=white)
![Google Sheets](https://img.shields.io/badge/Results-Google%20Sheets-34A853?logo=googlesheets&logoColor=white)
![SEC EDGAR](https://img.shields.io/badge/Data-SEC%20EDGAR%2010--K-0B1F3A)
[![Website](https://img.shields.io/badge/Website-finbench--10k.vercel.app-000000?logo=vercel&logoColor=white)](https://finbench-10k.vercel.app)

Companies publish a long annual report every year, the 10-K. If you ask an AI model a question about one,
like "what was Costco's total revenue in 2026?", how much of the report do you need to give it? The whole
thing, a few relevant pages, or nothing? We tested this with eight questions about the 2026 reports of Costco
and Nike, and compared how often the model got the answer right and how much each option cost.

Team: Adham Elkhouly, Ashwin Pillanda Ravindra, Sanjay Kumar and Xiaoquan Dai. BA808, Generative AI for
Business Analytics, Boston University, Fall 2026.

**[Website](https://finbench-10k.vercel.app)** · **[Report](report/FinBench-10K_Report.pdf)** ·
**[Memo](report/FinBench-10K_Memo.pdf)** · **[Slides](presentation/FinBench-10K.pptx)**

## What we tested

We asked the same eight questions in four ways:

| Test | What the model got |
|---|---|
| E0 | Only the question |
| E1 | The whole 10-K |
| E3 | The 8 most relevant passages, found by a search step |
| E4 | The exact excerpt with the answer, picked by us |

We planned a fifth test (E2) with a larger model, Gemini 4 Argon, but Google refused 23 of the 24 requests
because the service was out of capacity, so we left it out of the results.

Each question was asked three times (once for E0), which gives 104 runs.

New to some of the terms? Each one is explained where it first appears, and all of them are collected in
**[docs/GLOSSARY.md](docs/GLOSSARY.md)**.

## How We Ran the Experiment

1. **Prepared the filings and questions.** We downloaded the Costco and Nike fiscal 2026 10-Ks from SEC EDGAR
   (sec.gov) as HTML and converted them to plain text. Then we wrote 8 questions with an answer key (our list of correct answers)
   and pinned every file to git commit `d4db9b4` (a saved version of the repository with a fixed ID), so every
   test read exactly the same text.
2. **Connected the tools:** n8n (a tool for building automated workflows from connected boxes) to run the
   steps, Vertex AI (Google Cloud's service for calling AI models) for Gemini and embeddings, Google Sheets for
   the results, GitHub for the files.
3. **Ran WF-A once** to split the reports into passages and save the 8 most relevant per question for RAG.
4. **Tested WF-B with one question** (C01), then ran the full plan of 104 runs on 5 December 2026. WF-B has
   a free `dry_run` preview (it shows the plan without calling the model) and a cost limit, so the plan can be
   checked before any paid call. 81 runs returned an answer. The larger model (Argon) was out of capacity for
   23 runs.
5. **Ran WF-C** to score every answer against the answer key and build the summary tables.
6. **Exported the sheet and cleaned it** into one record per planned test, with no extra API calls.

The full guide, with the real settings of every workflow, the run timeline and what went wrong:
**[docs/EXPERIMENT_GUIDE.md](docs/EXPERIMENT_GUIDE.md)**. The story of the whole project, from planning to
the website, is in [docs/HOW_WE_DID_IT.md](docs/HOW_WE_DID_IT.md).

## How it works

We built everything in n8n. There are three workflows:

| Workflow | What it does |
|---|---|
| **WF-A Data preparation** | Loads the two 10-Ks, checks they have not changed, splits them into chunks and picks the 8 most relevant chunks for each question. These are the passages used in E3. |
| **WF-B Benchmark runner** | Sends each question to Gemini on Vertex AI with the right context for the test, checks the answer is valid JSON (a fixed, structured text format a program can read), and saves every answer to Google Sheets with its tokens (small pieces of text, about three quarters of a word; models charge per token) and time. |
| **WF-C Evaluation and analysis** | Compares every answer with our answer key, uses a second AI call as a judge for written explanations that code cannot check, and builds the summary tables. |

**WF-A Data preparation**

![WF-A in n8n](docs/images/n8n-WF-A.png)

**WF-B Benchmark runner**

![WF-B in n8n](docs/images/n8n-WF-B.png)

**WF-C Evaluation and analysis**

![WF-C in n8n](docs/images/n8n-WF-C.png)

*Successful runs of the three workflows in n8n.*

The workflow files are in [workflows/](workflows/), with setup steps in
[workflows/README.md](workflows/README.md).

## How Our RAG Works

In experiment E3 the model does not get the whole report, only the passages a search picks out. That is RAG
(retrieval-augmented generation).

```mermaid
flowchart LR
  F[Financial filing] --> P[Small passages] --> E[Embeddings] --> S[Similarity ranking] --> T[Top 8 passages] --> G[Gemini] --> A[Answer]
```

1. We split each report into passages of up to 1,000 characters that overlap by 200, so a sentence that
   falls on a cut is still whole somewhere. That gave 281 Costco and 504 Nike passages.
2. Google's `text-embedding-005` turns every passage, and the question, into an **embedding**: a list of
   numbers that stands for the meaning of the text. Texts about similar things get similar numbers.
3. We give every passage a **similarity score**: how close its embedding is to the question's embedding,
   where 1 means the same meaning. We use **cosine similarity** for this: picture each list of numbers as an
   arrow, and the score says how much the two arrows point the same way. We rank the passages by score and
   keep the **8 highest per company** (`top_k = 8`). X01, which needs both companies, gets 16.
4. Those passages go to Gemini with the question. They were chosen once and saved, so all three repeats saw
   the same text.

The search never sees the answer; it only finds text that *looks* related. For C03 (Costco's United States
revenue) it missed the segment table, so the model correctly said it could not find the figure. That is why
RAG scored 20 of 24 and not 24 of 24.

<details>
<summary>Technical details</summary>

- Similarity: **cosine similarity**, the cosine of the angle between the two embeddings (1 = same direction,
  0 = unrelated). In code, each embedding is scaled to length 1, then the two lists are multiplied number by
  number and summed (`workflows/src/a_rank.js`).
- Chunks are embedded as `RETRIEVAL_DOCUMENT` and questions as `RETRIEVAL_QUERY`, two modes of the same
  model made for matching questions to passages; 768 numbers each; 40 requests of up to 20 texts each.
- Chunks are cut only between lines, so table rows stay whole.
- `top_k` (how many top-ranked passages to keep) = 8 was a practical setting chosen before the run, not tuned.
- Real scores for C01, ranks 1 to 8: 0.7437 down to 0.7130. The chunk with the answer ranked 4th.
- Walkthrough with C01 and C03: [docs/EXPERIMENT_GUIDE.md](docs/EXPERIMENT_GUIDE.md#how-our-rag-picks-the-eight-passages).
</details>

## Results

| | E0 question only | E1 whole 10-K | E3 search passages | E4 exact excerpt |
|---|---:|---:|---:|---:|
| Correct | 1 of 8 | 24 of 24 | 20 of 24 | 24 of 24 |
| Tokens sent per question (input) | 1,006 | 77,439 | 3,902 | 1,885 |
| Cost per correct answer | $0.013 | $0.035 | $0.008 | $0.005 |

- **With no report, the model said it did not know.** It did not make numbers up.
- **With the whole report, it got everything right**, but this was the most expensive option.
- **With the search passages, it got 20 of 24 right for about a fifth of the cost.** Most of the misses
  were one question, where the search did not find the right table.
- **The exact excerpt was perfect and cheap**, but in real life nobody knows the exact page in advance.

![Accuracy against cost](report/figures/fig2_accuracy_cost_frontier.png)

Our recommendation: give the model the whole report when accuracy matters, and use search passages to save
money only after testing that the search finds the right pages.

## Reproduce Our Experiment

1. **Prepare the filings and questions:** they are already in [`frozen/`](frozen/) and [`data/`](data/), pinned
   to commit `d4db9b4`.
2. **Configure the connections:** import the three files in [`workflows/`](workflows/) into n8n, add a Bearer
   Auth credential with an access token (a temporary pass, valid about an hour, that proves to Google who is
   calling) from `gcloud auth print-access-token` and a Google Sheets credential, and set
   your own `project_id` and spreadsheet.
3. **Run WF-A** once to save the RAG passages.
4. **Preview WF-B** with `dry_run = true` and check that the plan has 104 runs.
5. **Execute WF-B** with `dry_run = false` and `max_model_calls` of at least the planned number. If requests
   fail, refresh the token and execute again; finished runs are skipped.
6. **Run WF-C** to score the answers and build the Summary tab.
7. **Review the results** in the sheet, or rebuild ours offline with `python3 tools/build_final_results.py`
   (no API calls).

<details>
<summary>Main settings we used</summary>

| Workflow | Setting | Value |
|---|---|---|
| WF-A | `embedding_model`, `chunk_size`, `chunk_overlap`, `top_k` | `text-embedding-005`, 1000, 200, 8 |
| WF-B | `experiments`, `question_filter`, `runs`, `e0_runs` | `ALL`, `ALL`, 3, 1 |
| WF-B | `model_id`, `large_model_id` | `gemini-3.8-flash`, `gemini-4-argon` |
| WF-B | `thinking_level`, `max_output_tokens`, `temperature` | `MEDIUM`, 8192, not sent |
| WF-B | `skip_completed`, `wait_seconds` | `true`, 2 |
| WF-C | `judge_mode`, `judge_model_id`, `max_judge_calls` | `required`, `gemini-3.8-flash`, 60 (18 used) |

Every setting, with example configurations for a one-question test, a dry run, the full run, a retry and a
Flash-only run, is in [docs/EXPERIMENT_GUIDE.md](docs/EXPERIMENT_GUIDE.md).
</details>

## Website

We also built a website that explains the project step by step:
**[finbench-10k.vercel.app](https://finbench-10k.vercel.app)**

![Website](docs/screenshots/readme-home.png)

## Limitations

This is a small study: eight questions on two companies. 

The filings are public documents from SEC EDGAR. MIT licence.

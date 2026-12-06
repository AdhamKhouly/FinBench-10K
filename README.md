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

## How it works

We built everything in n8n. There are three workflows:

| Workflow | What it does |
|---|---|
| **WF-A Data preparation** | Loads the two 10-Ks, checks they have not changed, splits them into chunks and picks the 8 most relevant chunks for each question. These are the passages used in E3. |
| **WF-B Benchmark runner** | Sends each question to Gemini on Vertex AI with the right context for the test, checks the answer is valid JSON, and saves every answer to Google Sheets with its tokens and time. |
| **WF-C Evaluation and analysis** | Compares every answer with our answer key, uses a second model as a judge for written explanations, and builds the summary tables. |

**WF-A Data preparation**

![WF-A in n8n](docs/images/n8n-WF-A.png)

**WF-B Benchmark runner**

![WF-B in n8n](docs/images/n8n-WF-B.png)

**WF-C Evaluation and analysis**

![WF-C in n8n](docs/images/n8n-WF-C.png)

*Successful runs of the three workflows in n8n.*

The workflow files are in [workflows/](workflows/), with setup steps in
[workflows/README.md](workflows/README.md).

## Results

| | E0 question only | E1 whole 10-K | E3 search passages | E4 exact excerpt |
|---|---:|---:|---:|---:|
| Correct | 1 of 8 | 24 of 24 | 20 of 24 | 24 of 24 |
| Tokens sent per question | 1,006 | 77,439 | 3,902 | 1,885 |
| Cost per correct answer | $0.013 | $0.035 | $0.008 | $0.005 |

- **With no report, the model said it did not know.** It did not make numbers up.
- **With the whole report, it got everything right**, but this was the most expensive option.
- **With the search passages, it got 20 of 24 right for about a fifth of the cost.** Most of the misses
  were one question, where the search did not find the right table.
- **The exact excerpt was perfect and cheap**, but in real life nobody knows the exact page in advance.

![Accuracy against cost](report/figures/fig2_accuracy_cost_frontier.png)

Our recommendation: give the model the whole report when accuracy matters, and use search passages to save
money only after testing that the search finds the right pages.

## Website

We also built a website that explains the project step by step:
**[finbench-10k.vercel.app](https://finbench-10k.vercel.app)**

![Website](docs/screenshots/readme-home.png)

## Limitations

This is a small study: eight questions on two companies. The answer key still needs to be checked by a
second team member, and the costs are estimates from Google's price list, not real bills. More detail is in
the [report](report/FinBench-10K_Report.pdf).

The filings are public documents from SEC EDGAR. MIT licence.

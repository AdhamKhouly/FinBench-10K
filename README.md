# FinBench-10K

![FinBench-10K banner](docs/images/banner.png)

![n8n](https://img.shields.io/badge/n8n-workflows-EA4B71?logo=n8n&logoColor=white)
![Vertex AI](https://img.shields.io/badge/Google%20Cloud-Vertex%20AI-4285F4?logo=googlecloud&logoColor=white)
![Gemini](https://img.shields.io/badge/Model-Gemini%203.8%20Flash-8E75B2?logo=googlegemini&logoColor=white)
![Google Sheets](https://img.shields.io/badge/Results-Google%20Sheets-34A853?logo=googlesheets&logoColor=white)
![SEC EDGAR](https://img.shields.io/badge/Data-SEC%20EDGAR%2010--K-0B1F3A)
[![Website](https://img.shields.io/badge/Website-finbench--10k.vercel.app-000000?logo=vercel&logoColor=white)](https://finbench-10k.vercel.app)

**How much of an annual report does an AI need to see to answer a financial question correctly, and what
does each option cost?**

Team: Adham Elkhouly, Ashwin Pillanda Ravindra, Sanjay Kumar and Xiaoquan Dai. BA808, Generative AI for
Business Analytics, Boston University, Fall 2026.

**[Website](https://finbench-10k.vercel.app)** · **[Learn the project](https://finbench-10k.vercel.app/learn/)** ·
**[Report](report/FinBench-10K_Report.pdf)** · **[Memo](report/FinBench-10K_Memo.pdf)** ·
**[Slides](presentation/FinBench-10K.pptx)** · **[Glossary](docs/GLOSSARY.md)**

---

## 1. What problem are we solving?

Start with a simple question:

> **What was Costco's total revenue in fiscal 2026?**

It sounds easy, and the answer is in Costco's annual report. But the report also contains other numbers that
look like the answer:

| Line in Costco's income statement | Fiscal 2026, $ millions |
|---|---:|
| Net sales | 297,247 |
| Membership fees | 5,907 |
| **Total revenue** | **303,154** |

An AI that answers "$297,247 million" has found a real number in the real report, and it is still wrong:
that is net sales, not total revenue. An AI that answers "303,154" but reads it as dollars instead of
millions of dollars is off by a factor of a million. In finance, small slips like these change decisions.

So two things matter at once:

- **Accuracy.** The figure, the unit and the accounting meaning must all be right.
- **Efficiency.** A 10-K can be over 90,000 tokens long (a token is a small piece of text, about three quarters
  of a word). AI models charge per token and take longer on long inputs.

**Our research question:** does giving an AI the report improve its answers, and can giving it *only the
relevant parts* be nearly as accurate while costing much less?

## 2. What data did we use?

**A 10-K** is the annual report every US public company files with the SEC (the US markets regulator). It
holds the financial statements, the notes and long sections of text.

We downloaded the fiscal 2026 10-Ks of **Costco** and **Nike** from SEC EDGAR (sec.gov), the SEC's free public
website. We picked these two because they are different kinds of business (a retailer and a brand), end their
fiscal years in different months, and report differently: Nike relies on a non-GAAP measure (one it calculates
its own way, outside the official accounting rules) called EBIT, and has no line called "operating income".
Both reports came out after the model was trained, so it could not simply remember the numbers.

**Fixed copies.** We converted each report from HTML to plain text once, saved it, and recorded a fingerprint
of each file (a SHA-256 code that changes completely if a single character changes). Every test read exactly
the same saved text, so differences between answers come from the experiment, not from the document.

**Eight questions with reference answers.** We wrote 8 questions, each testing a different way an AI can go
wrong, and an answer key with the correct value, unit, accounting basis and the exact lines of the report that
prove it.

| Type | Example | What it tests |
|---|---|---|
| Read one figure | C01: Costco's total revenue | Picking total revenue, not net sales |
| Company's own definition | C02: Costco's gross margin % | Using Costco's definition, not a textbook one |
| Find it in the notes | C03: Costco's US segment revenue and its share | Finding a table deep in the notes |
| No answer exists | C04: Costco's e-commerce operating income | Saying "not disclosed" instead of guessing |
| Missing line item | N01: Nike's operating income | Noticing that Nike reports EBIT instead |
| Reconciliation | N02: Nike's EBIT from net income | Keeping signs and GAAP / non-GAAP labels right |
| Reported vs currency-neutral | N03: Nike Greater China growth | Two different growth figures, each labelled |
| Across two companies | X01: Costco vs Nike revenue growth | Two reports with different year-ends |

The questions are in [`data/questions.csv`](data/questions.csv) and the answers in
[`data/answer_key.csv`](data/answer_key.csv).

## 3. How did we design the experiment?

Think of it as an **open-book exam**. The questions stay the same; only the book the AI may use changes.

| Test | Exam analogy | What the AI got |
|---|---|---|
| **E0** | No textbook | Only the question |
| **E1** | The entire textbook | The whole 10-K |
| **E2** | The entire textbook, a different student | The whole 10-K, given to a larger model (Gemini 4 Argon) |
| **E3** | Someone searches the textbook and hands you the pages that look relevant | 8 passages per company, picked automatically (this is RAG) |
| **E4** | Someone who already knows where the answer is hands you that page | A hand-picked excerpt containing the answer |

E4 is called **oracle context**. It is not another AI model. It is the best case: it shows what the AI can do
when it is handed exactly the right text.

- **Same questions everywhere**, so differences come from the information given, not from easier questions.
- **Three repeats** of each question in E1–E4, because an AI can answer the same question differently each
  time. E0 was asked once each.
- **8 questions, 104 planned runs.** 8 × 1 (E0) + 8 × 3 × 4 (E1 to E4) = 8 + 96 = **104**. A *run* is one
  request to the AI: 8 is how many different questions we have, 104 is how many times we planned to ask.

## 4. What tools did we use, and why?

| Tool | Why we used it |
|---|---|
| **SEC EDGAR** | The free, official source of the annual reports |
| **Python** | Converting the reports to text, checking the answer key, rebuilding the final results |
| **GitHub** | Storing every file; our workflows load their inputs from one fixed version (commit `d4db9b4`) |
| **n8n** | A tool for building automated workflows by connecting boxes on a screen, so every step runs the same way each time |
| **Google Cloud Vertex AI** | Google's service for calling its AI models |
| **Gemini 3.8 Flash** | The main model we tested (E0, E1, E3, E4), and the AI judge |
| **Gemini 4 Argon** | The larger model for E2 |
| **`text-embedding-005`** | Google's embedding model, used to find relevant passages for E3 |
| **Google Sheets** | One shared spreadsheet recording every request and score, so the whole team could check any row |

## 5. How did we actually run the experiment?

We built three workflows in n8n. Each does one job and passes its result to the next through Google Sheets.

| Workflow | Goes in | What happens | Comes out |
|---|---|---|---|
| **WF-A: prepare the information** | The two saved reports and the questions | Checks the files are unchanged, splits the reports into passages, picks the 8 most relevant per question | A *Retrieval Contexts* tab with the chosen passages |
| **WF-B: ask the AI** | Questions, instructions and the right context for each test | Plans every run, sends one request at a time to Gemini, saves each reply | A *Benchmark Results* tab, one row per request |
| **WF-C: check the answers** | Every saved row and the answer key | Scores each answer, calls an AI judge only where code can't decide, builds summary tables | *Scored Results* and *Summary* tabs |

![WF-B in n8n](docs/images/n8n-WF-B.png)
*Our WF-B in the n8n editor. Screenshots of the other two: [WF-A](docs/images/n8n-WF-A.png),
[WF-C](docs/images/n8n-WF-C.png).*

Three safety settings in WF-B, in plain words:

- **`dry_run`**: when `true`, the workflow shows which requests it *would* make without sending them to
  Gemini, so it costs nothing. When `false`, it actually sends them and records the answers.
- **`skip_completed`**: a run that already has a successful answer in the sheet is skipped. That let us
  restart after failures without asking (and paying) twice.
- **`max_model_calls`**: a cost limit. If the plan needs more calls than this number, the workflow stops
  before sending anything.

To call Vertex AI, n8n needs a **temporary access token** (a pass that proves to Google who is asking), made
with the command `gcloud auth print-access-token`. It lasts about an hour, so it has to be refreshed before
long runs, and ours ran out once in the middle of the experiment.

**What we actually did on 5 December 2026 (UTC):** ran WF-A once (16:04); tested WF-B with one question (a
single call at 16:08, then C01 three times at 16:28); started the full run (16:54); the token expired at
17:04; after refreshing it we ran WF-B again, and it sent only the unfinished runs (17:18–17:31); then we ran
WF-C to score everything, exported the sheet and cleaned it.

<details>
<summary><b>Exact settings and step-by-step instructions</b></summary>

| Workflow | Setting | Value |
|---|---|---|
| WF-A | `embedding_model`, `chunk_size`, `chunk_overlap`, `top_k` | `text-embedding-005`, 1000, 200, 8 |
| WF-B | `experiments`, `question_filter`, `runs`, `e0_runs` | `ALL`, `ALL`, 3, 1 |
| WF-B | `model_id`, `large_model_id` | `gemini-3.8-flash`, `gemini-4-argon` |
| WF-B | `thinking_level`, `max_output_tokens`, `temperature` | `MEDIUM`, 8192, not sent (model default) |
| WF-B | `skip_completed`, `wait_seconds` | `true`, 2 |
| WF-C | `judge_mode`, `judge_model_id`, `max_judge_calls` | `required`, `gemini-3.8-flash`, 60 (18 used) |

Every setting with its meaning, five example configurations and the full run timeline are in
**[docs/EXPERIMENT_GUIDE.md](docs/EXPERIMENT_GUIDE.md)**. Import instructions:
[workflows/README.md](workflows/README.md).
</details>

## 6. How does our RAG system work?

**RAG** (retrieval-augmented generation) means: search the report first, then give the AI only what the
search found. This is exactly what our WF-A does ([`workflows/src/a_verify.js`](workflows/src/a_verify.js),
[`a_rank.js`](workflows/src/a_rank.js)):

```mermaid
flowchart LR
  F[Annual report] --> P[Passages] --> E[Embeddings] --> S[Similarity scores] --> T[Top 8] --> G[Gemini] --> A[Answer]
```

1. **Split** each report into passages of up to 1,000 characters (about a paragraph): 281 for Costco, 504
   for Nike. We cut only between lines, so a table row is never split.
2. **Overlap**: each passage repeats up to the last 200 characters of the one before, so a sentence that falls
   on a cut is still whole in one of them.
3. **Turn each passage into an embedding**: a list of 768 numbers that stands for its meaning.
4. **Turn the question into an embedding** the same way.
5. **Compare** the question with every passage using **cosine similarity** (explained below).
6. **Rank** the passages by that score.
7. **Keep the top 8 per company.** X01 needs both reports, so it gets 8 from each: 16.
8. **Send** those passages to Gemini with the question and our fixed instructions.

**Embeddings, with a made-up example.** Imagine each text became just three numbers:

| Text | Embedding (invented numbers, for illustration) |
|---|---|
| "Total revenue" | [0.9, 0.1, 0.2] |
| "Net sales plus membership fees" | [0.8, 0.2, 0.3] |
| "Warehouse locations" | [0.1, 0.9, 0.1] |

Texts about similar things get similar numbers. Real embeddings have 768 numbers, not 3.

**Cosine similarity, as a picture.** Treat each embedding as an arrow. If two arrows point almost the same way,
the texts are about similar things and the score is close to 1. If they point in unrelated directions, the
score is close to 0. In the made-up example, "total revenue" and "net sales plus membership fees" point almost
the same way (0.98), while "total revenue" and "warehouse locations" do not (0.24).

<details>
<summary>The formula</summary>

```text
cosine(q, p) = (q · p) / (|q| × |p|)
```

`q · p` multiplies the two lists number by number and adds up the results; `|q|` is the length of a list. Our
code scales every embedding to length 1 first, so the score is simply that sum.
</details>

Things to keep in mind:

- **A high score means "looks relevant", not "is correct".** The search never sees the answer key.
- **8 was a setting we chose** before the run, not a number we proved to be best.
- **The passages were chosen once and saved**, so all three repeats of a question saw exactly the same text.
- **Real scores for C01**: the top 8 ranged from 0.7437 down to 0.7130, and the passage with the answer (the
  income statement) ranked 4th. Full walkthrough with C01 and C03:
  [docs/EXPERIMENT_GUIDE.md](docs/EXPERIMENT_GUIDE.md#how-our-rag-picks-the-eight-passages).

## 7. How did we decide whether an answer was correct?

Every answer had to come back as **JSON**, a fixed structured format a program can read: is the question
answerable, which figures (each with company, year, value, unit and accounting basis), a short explanation,
and the exact quotes used.

A **rule-based scorer** (code, not AI) compares each figure with the answer key. For C01:

| The AI says | Result |
|---|---|
| 303,154, USD millions | **Correct** |
| 297,247, USD millions (that's net sales) | **Wrong value**: a real number from the report, but not total revenue |
| 303.154, USD millions (billions written as millions) | **Wrong value**, flagged as a likely scale error |
| "The report doesn't contain this" | **Declined an answerable question**: a miss |

For C04, where the report really does not disclose the figure, **"not disclosed" is the correct answer**.

A tidy JSON reply is not automatically right; the format only lets the code read the answer. Figures are
matched to the key by their label, company and year, never by the number, so listing the right numbers under
the wrong names earns nothing.

For the two questions with a written point (N01 and X01), an **AI judge** (a second Gemini call) checks the
explanation against the key's points: 18 calls in all. A judge is useful where code can't read meaning, but
its decisions are worth checking against people's labels before relying on it at a larger scale. Details:
[docs/EVALUATION.md](docs/EVALUATION.md).

## 8. What went wrong?

| Problem | What it means | What we did |
|---|---|---|
| **HTTP 401** (151 requests) | Our temporary access token had expired | Refreshed it and ran WF-B again; finished runs were skipped |
| **HTTP 429** (24 requests) | Google had no capacity left for Gemini 4 Argon | Stopped. We didn't swap in another model or buy capacity |
| **HTTP 503** (1 request) | The service was briefly unavailable | Recorded as a failed try |
| **Several attempts for one run** | Every retry adds a row | Kept every row, scored one per run |
| **Old pilot rows** | One row with no run ID, one test with different settings | Left out by rule (the pilot answer was correct anyway) |
| **Argon incomplete** | 1 answer out of 24 | Reported separately, not compared |

**A failed request is not a wrong answer.** A request that never got a reply has nothing to grade, so it is
counted as an execution failure, never as an incorrect financial answer.

**From 259 rows to 104 results.** The sheet had 259 rows: 81 successful answers, 23 Argon runs that never got
an answer, 153 earlier failed tries of runs that were retried, and 2 pilot rows. We kept the full history in
[`results/final/attempt_history.csv`](results/final/attempt_history.csv) and one record per planned run in
[`results/final/canonical_runs.csv`](results/final/canonical_runs.csv): 81 + 23 = **104**. The rules are in
[docs/DATA_CLEANING.md](docs/DATA_CLEANING.md).

## 9. What did we discover?

| | E0 no report | E1 whole report | E3 RAG passages | E4 hand-picked excerpt |
|---|---:|---:|---:|---:|
| Correct | 1 of 8 | 24 of 24 | 20 of 24 (83%) | 24 of 24 |
| Input tokens per question | 1,006 | 77,439 | 3,902 | 1,885 |
| Median response time | 3.0 s | 12.4 s | 8.0 s | 6.9 s |
| Cost per correct answer | $0.013 | $0.035 | $0.008 | $0.005 |

![Accuracy against cost](report/figures/fig2_accuracy_cost_frontier.png)

- **Without the report, the AI mostly declined.** It said it didn't have the information 7 times out of 8
  and never made a number up. Its one correct result is C04, where "not disclosed" is the right answer.
- **With the whole report, it got all 24 right**, but read about 77,000 tokens per question and was the
  slowest option and the most expensive per correct answer.
- **With RAG, it got 20 of 24 right** while reading **95% fewer input tokens**, at about **81% lower estimated
  cost per call** and a 35% faster median response.
- **With the hand-picked excerpt, it got all 24 right and was cheapest.** But someone had to know where the
  answer was, which is the hard part in real life.

Gemini 4 Argon (E2) answered 1 of 24 requests before Google ran out of capacity, so it is left out of the
comparison: one answer says nothing about a model.

Costs are estimates from token counts and Google's list prices, not invoices. The whole benchmark came to
about $1.34.

## 10. Why did RAG miss four answers?

Two different things went wrong, and they should not be confused.

**C03: the search missed the table (3 misses).** The question asks for Costco's United States revenue
($219,823 million) and its share of total revenue (72.5%). That figure is in a segment table in Note 11. The 8
passages the search picked contained total revenue but not that table. In all three repeats the AI said it
couldn't find the figure and gave no number. With the whole report or the excerpt, it answered correctly every
time. **The model could read the table; the search never handed it over.**

**N02: right numbers, wrong label (1 partial).** The search found every row of Nike's EBIT reconciliation, and
every number was right in all three repeats. In one repeat the AI labelled two GAAP lines as non-GAAP, so it
was scored partially correct. **That is a reading slip, not a search miss.**

## 11. Why do the results matter for businesses?

These are recommendations based on our results, not strategies we tested:

- **Use the whole report** for high-stakes or complex questions, where a wrong figure costs more than tokens.
- **Use RAG** to save money on high-volume lookups, but only after testing that the search finds the tables
  your questions need.
- **Hand-picked evidence** works best, but only when someone already knows where to look.
- **Ask for the supporting quote** with every figure, so a person can check it quickly.
- **Treat "I can't find it" as a signal**: send the question to the whole report or to a person instead of
  accepting the gap.
- **Keep a person checking** the accounting label of figures that feed decisions.

A missing piece of evidence can cost a business far more than the tokens RAG saves. Our study is small, so
these are pointers, not proven business outcomes.

## 12. Limitations

- **Eight questions on two companies.** One question moves an accuracy figure by 12.5 points.
- **The larger-model comparison (E2) is incomplete** because of Google's capacity limit.
- **One retrieval setting** (1,000-character passages, 200 overlap, top 8). Other settings might find C03's
  table.
- **One model, one day.** We didn't fix a random seed, so answers can vary between attempts.
- **Costs are estimates** from list prices, not billed amounts.

More: [docs/LIMITATIONS.md](docs/LIMITATIONS.md).

## Learn more

| If you want to… | Go to |
|---|---|
| Learn the whole project with interactive demos and a Q&A study mode | [finbench-10k.vercel.app/learn](https://finbench-10k.vercel.app/learn/) |
| Re-run the experiment with our exact settings | [docs/EXPERIMENT_GUIDE.md](docs/EXPERIMENT_GUIDE.md) |
| See the project from planning to publishing | [docs/HOW_WE_DID_IT.md](docs/HOW_WE_DID_IT.md) |
| Rebuild our results offline, for free | [docs/REPRODUCE.md](docs/REPRODUCE.md) |
| Look up a term | [docs/GLOSSARY.md](docs/GLOSSARY.md) |
| Read the full analysis | [report/FinBench-10K_Report.pdf](report/FinBench-10K_Report.pdf) |

![Website](docs/screenshots/readme-home.png)

The filings are public documents from SEC EDGAR. MIT licence.

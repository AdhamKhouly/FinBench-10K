---
title: "FinBench-10K: How Much of a 10-K Does a Language Model Need to Read?"
subtitle: "A pilot benchmark of context strategies for financial question answering on SEC filings"
author: "Adham Elkhouly, Ashwin Pillanda Ravindra, Sanjay Kumar, Xiaoquan Dai"
date: "BA808 Generative AI for Business Analytics, Boston University Questrom School of Business. December 2026"
---

## Abstract

Analysts often need a single figure from a company's annual report, and a language model can find it only if it is shown the right part of the filing. We built a small benchmark, FinBench-10K, to measure what that costs. It has eight questions on the fiscal 2026 Form 10-K filings of Costco and Nike, with an answer key that records each figure's value, unit and accounting basis. One of the eight asks for a figure the filing does not disclose, so the correct response is to decline. We ran the same model (Gemini 3.8 Flash on Google Cloud Vertex AI), the same prompt and the same answer format under four context settings: no filing text, the full filing, passages chosen by an embedding search (retrieval), and a hand-picked excerpt that contains the evidence. Each setting with context was run three times.

In this benchmark the full filing and the hand-picked excerpt were both correct in 24 of 24 runs. Retrieval was correct in 20 of 24. It used 95.0% fewer input tokens than the full filing, cost an estimated 81.0% less per call and had a 35% lower median latency. Its four misses came from two questions. On one, the search did not return the segment table that holds the answer and the model declined all three times. On the other, the figures were right in all three runs but in one run the model mislabelled two lines as non-GAAP. With no context the model declined every question and invented nothing. No configuration produced a confident wrong figure. A fifth configuration with a larger model could not be evaluated: 1 of 24 planned runs returned an answer and the other 23 ended with a capacity error from the API.

The benchmark is a pilot. It has eight questions instead of the 20 to 30 the assignment asked for, the answer key has not been checked by a second person, and the model-based judge has not been validated against human labels. The results support a narrow recommendation: read the full filing when accuracy matters and volume is low, and treat retrieval as a cost option that needs its own retrieval tests before use.

## 1 Research motivation and question

A finance or strategy team that works with public-company data spends real time looking things up in annual reports. The questions are usually simple to state: what was total revenue, what was the gross margin, how much of revenue came from the United States. Large language models (LLMs), which are programs that generate text in response to a written prompt, can now read an entire filing in one request. That makes "paste the 10-K and ask" a realistic workflow. It is also the most expensive way to use a model, because providers charge by the amount of text processed.

The cheaper alternative is to send only the relevant passages. The common way to do that is retrieval-augmented generation (RAG): split the document into chunks, find the chunks most similar to the question, and send only those to the model (Lewis et al., 2020). Retrieval saves money and time, but it adds a new way to fail. If the search returns the wrong passages, the model never sees the answer.

The decision a data team faces is therefore a trade-off, and the assignment for this course asks for exactly that: evidence on where an AI approach is worth its cost and where it is not. Our research question is:

> For factual and definitional questions about a company's Form 10-K, how do accuracy, cost and latency change as the model is given no filing text, the full filing, retrieved passages or a hand-picked excerpt?

Two secondary questions follow from it. First, when a configuration fails, does it fail by giving a wrong number or by declining to answer? The two have very different consequences for a finance user. Second, how much do results vary when the same request is sent more than once? Model output is not deterministic, and guidance on LLM evaluation recommends running each case several times and reporting the spread (Braintrust, n.d.).

We planned a third comparison, between a small and a large model reading the same full filing. That comparison could not be made, for reasons set out in Section 7.4.

## 2 Financial reasoning and why context matters

### 2.1 What a 10-K is

A Form 10-K is the annual report that U.S. public companies file with the Securities and Exchange Commission (SEC). It contains a description of the business, risk factors, management's discussion and analysis (MD&A), audited financial statements and the notes to those statements. Filings are long. In our frozen text versions, the Costco filing is 216,482 characters and the Nike filing is 380,138 characters. The same number often appears in several places, and closely related numbers sit side by side. Costco's income statement reports net sales of 297,247 and total revenue of 303,154 (both in millions of dollars) on adjacent lines, and the difference is membership fees. A reader, human or model, who takes the wrong line gets a plausible but wrong answer.

### 2.2 GAAP, non-GAAP and company-defined measures

U.S. companies prepare their financial statements under Generally Accepted Accounting Principles (GAAP). Companies also report measures that GAAP does not define, such as EBIT (earnings before interest and taxes) or growth "excluding currency changes." These are non-GAAP measures. SEC rules require a company that presents one to reconcile it to the nearest GAAP figure (SEC, 2003). A third group is company-defined metrics. Costco reports a "gross margin percentage" that it calculates on net sales, not on total revenue. On Costco's definition the fiscal 2026 figure is 11.09%. Dividing by total revenue instead gives 12.82%, a number that looks reasonable and is not what the company reports.

The basis matters because figures on different bases are not comparable. An analyst who puts a non-GAAP figure for one company beside a GAAP figure for another has made an error even if both numbers are copied correctly. For that reason our answer key records the basis of every expected figure, and an answer with the right number and the wrong basis does not earn full credit.

### 2.3 Why a familiar line item can be missing

Analysts ask for "operating income" as if every company reports it. Nike does not. The phrase does not occur anywhere in the frozen text of Nike's fiscal 2026 10-K. Nike's income statement moves from selling and administrative expense to interest and other items and then to income before income taxes. What the filing does report, in a section headed "Use of Non-GAAP Financial Measures," is EBIT of $3,850 million, reconciled from net income. A careless answer would compute gross profit less selling and administrative expense (3,797) and call it operating income. That figure is not one the filing reports.

Costco shows the opposite problem. It reports operating income for three geographic segments and in total, but gives no profit figure for its e-commerce business. A question about e-commerce operating income has no answer in the filing, and the right response is to say so.

### 2.4 Why this is a test of context

Each of these cases depends on what the model can see. To answer the Nike question it needs the EBIT table and the statement that EBIT is non-GAAP. To answer the Costco segment question it needs one table in Note 11, deep in the financial statement notes. To decline the e-commerce question with confidence it needs enough of the filing to know the figure is absent. Public benchmarks such as FinanceBench (Islam et al., 2023) have reported that LLM question answering on financial filings depends heavily on how the evidence is supplied. Our benchmark tests the same dependency on two recent filings with questions we wrote ourselves.

## 3 Dataset and benchmark design

### 3.1 Filings

We used two filings from SEC EDGAR: Costco Wholesale Corporation's 10-K for the fiscal year ended 30 August 2026 (filed 7 October 2026) and NIKE, Inc.'s 10-K for the fiscal year ended 31 May 2026 (filed 15 July 2026). We chose a retailer and a consumer-brand company with different fiscal year-ends and different reporting habits, and filings recent enough that the model was unlikely to have seen them in training. The no-context configuration tests that assumption directly.

Each filing was downloaded once on 2 December 2026 and converted to plain text by a script (`tools/prep_filings.py`) that keeps tables as pipe-delimited rows. The HTML and text files are stored in `frozen/` with their SHA-256 hashes, accession numbers and source URLs in `frozen/MANIFEST.json`. Every run reads the same frozen text.

### 3.2 Questions

The benchmark has eight questions: four on Costco, three on Nike and one that needs both filings. Table 1 lists them. The full wording and expected answers are in Appendix B.

| ID | Category | What it asks | What makes it hard |
|:--|:--|:----------|:----------|
| C01 | Extraction | Costco total revenue | Net sales sits on the adjacent line |
| C02 | Definition | Costco gross margin percentage, as Costco defines it | Dividing by total revenue gives 12.82%, not 11.09% |
| C03 | Disclosure | Costco U.S. segment revenue and its share of total revenue | The figure is in one table in Note 11 |
| C04 | Unanswerable | Operating income of Costco's e-commerce business | Not disclosed; the correct answer is to decline |
| N01 | Non-GAAP | Nike's "operating income" | No such line; the filing reports EBIT, a non-GAAP measure |
| N02 | Definition | Nike's reconciliation of EBIT from net income | Four figures, a negative sign, and two different bases |
| N03 | Non-GAAP | Nike Greater China revenue and change, reported and excluding currency | The adjacent columns hold the prior-year pair |
| X01 | Cross-company | Costco and Nike revenue growth, and each fiscal year-end | Two filings, a calculation, different year-ends |

Table: Table 1. The eight benchmark questions.

Seven questions are answerable. They need 15 figures in total, each recorded in the answer key with its company, fiscal year, value, unit, basis and tolerance. N01 and X01 also require specific statements (for example, that Nike's filing has no line item named operating income), which the key lists as "key points."

### 3.3 Answer key and its status

The answer key was drafted by one team member with AI assistance. Each expected figure is tied to a verbatim quote from the frozen text. Where possible, figures were also checked against the SEC's Company Facts data for the same filing. For C04 the key records a search log showing which terms were searched and what the filing discloses in place of the requested figure. A validator script (`tools/check_dataset.py`) confirms that every evidence quote is present in the frozen text and in the oracle excerpt.

The key has not been verified by a second person. `docs/FINDINGS.md` records that an AI-assisted audit found no discrepancy, but human sign-off is still open and every row carries the status `PENDING_VERIFICATION`. Scores against this key are provisional. We return to this in Section 10.

### 3.4 Size

The assignment asked for 20 to 30 cases and we planned 26. Eight were completed. We refer to the dataset as a pilot throughout, and we report counts next to every percentage, because with eight questions one question moves accuracy by 12.5 points.

## 4 Experimental configurations

Every configuration sends the same question, the same prompt (`ANS_v2`) and the same answer format to the model. Only the context block changes, except in E2, where the model changes. Table 2 gives the plan and what was completed.

| ID | Context given to the model | Model | Repeats | Planned runs | Completed |
|:--|:----------------|:------|--:|--:|--:|
| E0 | None. The question only. | Gemini 3.8 Flash | 1 | 8 | 8 |
| E1 | The full filing text (both filings for X01) | Gemini 3.8 Flash | 3 | 24 | 24 |
| E2 | Same request as E1 | Gemini 4 Argon | 3 | 24 | 1 |
| E3 | Retrieved passages: top 8 chunks per company | Gemini 3.8 Flash | 3 | 24 | 24 |
| E4 | Oracle excerpt: a hand-selected passage that contains the evidence | Gemini 3.8 Flash | 3 | 24 | 24 |

Table: Table 2. Configurations, planned runs and completed runs. The plan was 104 runs. 80 Flash runs and 1 Argon run completed.

**E0, no context,** answers a question a manager might ask: what happens if staff simply ask a chatbot? It also checks whether the model already knows these filings.

**E1, full filing,** is the anchor. It is the simplest workflow and the most expensive.

**E2, larger model,** was meant to isolate the effect of the model by holding the request fixed.

**E3, retrieval,** tests the cost-saving alternative. Each filing was split into chunks of 1,000 characters with 200 characters of overlap (281 chunks for Costco, 504 for Nike). Each chunk and each question was converted into an embedding, which is a list of numbers that represents the meaning of a piece of text, using Vertex AI's `text-embedding-005` model. The eight chunks closest to the question were kept for each company, so the cross-company question received sixteen. Retrieval was run once and the result was frozen before any answer run, so all three repeats of a question saw identical context.

**E4, oracle excerpt,** gives the model a passage a person chose knowing where the answer was. It is an upper bound for retrieval, not something that could be deployed. Its purpose is diagnostic. If E4 succeeds where E3 fails, the loss is in the search step and not in the model's ability to read a short passage.

Settings were the same across configurations: default temperature, `thinkingLevel = MEDIUM`, a maximum of 8,192 output tokens, and no search tools. We left temperature at its default and set no seed because run-to-run variation is one of the things we wanted to measure. All runs were made on 5 December 2026.

## 5 Technical implementation

### 5.1 Overview

The benchmark runs in n8n, a visual workflow automation tool in which each step is a node on a canvas (n8n, n.d.). Three workflows do the work, and Figure 1 shows how they fit together.

**WF-A, data preparation,** re-checks the frozen filings and questions against the manifest, then builds and freezes the retrieval contexts for E3. It calls only the embedding model.

**WF-B, benchmark runner,** takes a list of experiments, questions and repeats, builds the plan, and sends one request per run to Vertex AI. One runner covers every configuration through settings; there is no separate copy per experiment. It has a dry-run mode that lists every planned call without making any, a cost guard that stops a plan larger than a set number of calls, and a skip-completed option that retries only runs without a successful row.

**WF-C, evaluation and analysis,** scores every saved run, calls the judge where the scoring rules require it, and writes the comparison tables. It is the only workflow that loads the answer key. WF-A and WF-B never fetch it, so the key cannot leak into a prompt.

![Figure 1. The benchmark pipeline. The only step that differs between configurations is which context is placed in the prompt.](figures/fig7_pipeline.png){width=6.3in}

### 5.2 Model calls and structured output

Requests go to Gemini models on Google Cloud Vertex AI (Google Cloud, n.d.-c) through n8n's HTTP Request node. Each request includes a response schema (`ANSWER_SCHEMA_v2`), so the model must return a JSON object with fixed fields: whether the question is answerable, the company and fiscal period, a list of values (each with a label, company, period, value, unit and basis), a text answer, and a list of evidence quotes with the filing each came from. The system prompt tells the model to answer only from the provided context, to use the company's own definitions, to decline without stating a figure when the context lacks the information, and to copy its evidence verbatim.

### 5.3 Run log and versioning

Google Sheets is the run log. WF-B appends one row per call with the raw and parsed answer, status, error text, latency, token counts and the versions of the prompt, schema and code. A failed request is saved as a row with its error and is never dropped. This is what allowed us to separate execution failures from wrong answers afterwards.

Questions, prompt, schema and filings are read from the project's GitHub repository at a pinned commit (`d4db9b4`), and each run ID records that commit along with the experiment, model, question, repeat number and settings. The spreadsheet was exported before any cleaning, and `tools/build_final_results.py` rebuilds every reported number from that export without calling a model.

### 5.4 Testing

The scoring code in WF-C is a port of a Python reference scorer. A local test suite (`tests/test_workflows.py`, 301 checks, no network calls) runs the workflow code against mocked model responses and holds the two scorers to the same result on 55 hand-written scoring cases and 600 randomly mutated answers. After the real runs, the reference scorer agreed with WF-C on every canonical run (`results/final/verification.json`). These tests show that the scorer does what its specification says. They do not show that the specification or the answer key is right.

## 6 Evaluation methodology

### 6.1 Scoring layers

Our starting point was the advice that an evaluation should be built from specific, checkable failure cases and not from general impressions (Husain, n.d.-a). Each answer passes through a sequence of checks. Rules decide everything they can, and a model-based judge is used only for the two things rules cannot decide.

1. **Execution and format.** Did the API return a response, and is it valid JSON in the required schema? An HTTP error is an execution failure. It is not a wrong answer and is left out of quality metrics.
2. **Figures.** Each expected figure is matched to a returned value by company, fiscal year, type of unit and metric label. Only then is the value graded against the key on value (within a tolerance), unit and basis. The number itself is never used to decide which figure is which, so an answer cannot earn credit by containing the right numbers under the wrong labels. The numeric score is the weighted share of expected figures that are correct.
3. **Company and period.** The answer as a whole must name the right company and fiscal year.
4. **Abstention.** For the unanswerable question, a correct refusal needs `answerable = false`, no values, and no figure for the requested item stated or estimated in the text.
5. **Narrative key points.** For N01 and X01, a judge model checks whether the answer makes each required statement.
6. **Evidence quotes.** Each quote is checked for a verbatim match in the filing it names, after whitespace is normalized.

### 6.2 Outcome classes

Each completed run receives one outcome. Table 3 lists the classes.

| Outcome | Meaning |
|:-------|:-----------------------|
| CORRECT | Every expected figure right in value, unit and basis; right company and period; all key points confirmed |
| CORRECT_ABSTAIN | Unanswerable question, correctly declined with no figure given |
| PARTIAL | Some but not all figures correct |
| INCOMPLETE_NARRATIVE | All figures correct, a required statement missing |
| FALSE_ABSTAIN | The model declined a question that has an answer |
| CONFIDENT_ERROR | The model answered and was wrong, or answered a question that has no answer |
| CONTRADICTORY_ABSTAIN | The model declined but still gave a figure |
| EXEC_FAIL | No usable response from the API. Reported separately and excluded from quality metrics |

Table: Table 3. Outcome classes.

The distinction between FALSE_ABSTAIN and CONFIDENT_ERROR is the most important one for a finance user. A refusal costs time. A confident wrong figure can end up in a model or a board deck.

### 6.3 The judge

The judge is a second call to Gemini 3.8 Flash with its own prompt (`JUDGE_v2`), following the common practice of using one model to grade another's free-text output (Husain, n.d.-b). It sees the question, the expected answer, the key points and the model's answer, and reports how many key points the answer makes. It was used for 18 runs (the N01 and X01 answers in E1, E3 and E4), and it passed all 18. It never changes a numeric score. It has not been validated against human labels, and we claim no agreement figure for it.

### 6.4 Metric definitions

The definitions below are those in `docs/FINDINGS.md`.

- **Completed run:** the API returned a response.
- **Accuracy:** share of completed runs scored CORRECT or CORRECT_ABSTAIN. Returning valid JSON earns nothing by itself.
- **Numeric accuracy:** share of completed runs on answerable questions with a numeric score of 1.
- **Confident error:** the model said the question was answerable and got it wrong, or answered a question that has no answer.
- **Abstention accuracy:** share of parsed answers whose `answerable` flag matches the key.
- **Evidence accuracy:** among parsed answers that quote at least one passage, the share whose every quote is found verbatim in the filing it names. Answers with no quote are counted separately and are not treated as good citations. This checks that quotes exist, not that they support the answer. That second check was not run.
- **Consistency:** share of questions with two or more completed repeats that got the same outcome class and the same set of values every time.
- **Cost:** tokens multiplied by list price. A token is the unit of text a model reads and is billed for, roughly a short word or part of a word. Thinking tokens are billed as output.

## 7 Results

### 7.1 Data cleaning

The results spreadsheet held 259 rows on 5 December 2026. Of these, 81 are successful attempts of planned runs and are the canonical observations. A further 23 are the last failed attempt of the Argon runs that never succeeded and are kept as execution failures. 153 are earlier failed attempts of runs that were later retried; they are kept in an attempt history and are not scored. Two pilot rows were excluded: one with no run ID and one run of E1 on C01 made with different settings (temperature 0 and 4,096 output tokens). An earlier preliminary report counted 105 cases because that pilot run has its own run ID.

Of the 176 failed attempts, 151 were HTTP 401 errors caused by an expired temporary access token, which were fixed by refreshing the token and retrying. 24 were HTTP 429 RESOURCE_EXHAUSTED and one was HTTP 503. All 24 of the 429 responses were Argon requests.

### 7.2 Accuracy

Figure 2 and Table 4 give the main result. With the full filing (E1) and with the oracle excerpt (E4), Gemini 3.8 Flash was correct in 24 of 24 runs. With retrieval (E3) it was correct in 20 of 24 (83.3%). With no context (E0) it was correct in 1 of 8.

![Figure 2. Outcomes by configuration, as a share of completed runs. E2 is shown without a bar because only 1 of its 24 planned runs returned an answer.](figures/fig1_accuracy_by_configuration.png){width=6.3in}

| Metric | E0 no context | E1 full filing | E3 retrieval | E4 oracle |
|:-----------|---:|---:|---:|---:|
| Completed runs | 8 | 24 | 24 | 24 |
| Correct (incl. correct refusals) | 1 | 24 | 20 | 24 |
| Accuracy | 12.5% | 100% | 83.3% | 100% |
| SD of accuracy across the 3 repeats | n/a | 0.0 pts | 7.2 pts | 0.0 pts |
| Numeric accuracy (answerable questions) | 0% (0/7) | 100% (21/21) | 81.0% (17/21) | 100% (21/21) |
| Confident errors | 0 | 0 | 0 | 0 |
| Wrongly declined an answerable question | 7 | 0 | 3 | 0 |
| Partially correct | 0 | 0 | 1 | 0 |
| Abstention accuracy | 12.5% | 100% | 87.5% | 100% |
| Answers that quote evidence | 0 of 8 | 21 of 24 | 18 of 24 | 21 of 24 |
| ...of which every quote is verbatim | n/a | 85.7% (18/21) | 100% (18/18) | 100% (21/21) |
| Schema-valid JSON | 100% | 100% | 100% | 100% |
| Consistency across repeats (questions) | n/a | 7 of 8 | 7 of 8 | 8 of 8 |

Table: Table 4. Quality metrics for Gemini 3.8 Flash. E2 is excluded because one completed run is not a sample.

Three points stand out. First, no configuration produced a confident error. Every miss was either a refusal or, in one run, a labelling error on otherwise correct figures. Second, E1 and E4 are tied. On these eight questions, reading the whole filing gave no accuracy advantage over reading the right excerpt, and no disadvantage either. Third, the E3 result varied across repeats: the three repeats scored 87.5%, 75.0% and 87.5%, a standard deviation of 7.2 points, while E1 and E4 scored 100% every time.

The consistency row needs a note. E1's one inconsistent question is X01: all three answers were correct, but one run also returned Costco's net sales figures as additional values, so the set of values was not identical. E3's inconsistent question is N02, discussed in Section 8.

### 7.3 Results by question

Figure 3 shows where the misses are. The E3 losses are confined to C03 (0 of 3) and N02 (2 of 3). The other six questions were answered correctly in every run of E1, E3 and E4.

![Figure 3. Correct runs out of completed runs for each question and configuration.](figures/fig5_question_grid.png){width=6.3in}

### 7.4 The larger model (E2) was not evaluated

E2 was planned as 24 runs of Gemini 4 Argon on the full filing. One run returned an answer (C01, repeat 1, correct, 7.8 seconds, 51,884 input tokens, about $0.21). The other 23 ended with HTTP 429 RESOURCE_EXHAUSTED from Vertex AI's pay-as-you-go service (Google Cloud, n.d.-d) after two earlier attempts each had failed on the expired token. Google's documentation for this error states: "If the number of your requests exceeds the capacity allocated to process requests, then error code 429 is returned" (Google Cloud, n.d.-e). It recommends the global endpoint, which we used, retries with truncated exponential backoff, smoother traffic or Provisioned Throughput. The failure is therefore a limit on service availability, not a measure of the model. Figure 4 shows all 71 attempts.

![Figure 4. Outcomes of the 71 request attempts made for E2. The 401 errors were a token problem on our side and were fixed. The 429 errors were not resolved.](figures/fig6_e2_attempts.png){width=6.3in}

We sent no further requests, did not substitute another model or provider, and did not purchase capacity. One answer is not a sample, so E2 is excluded from every accuracy and efficiency comparison in this report, and the planned comparison of a larger against a smaller model could not be made. These 23 runs are execution failures. They say nothing about whether Argon would have answered correctly. What E2 does document is execution reliability on the day: 1 of 24 planned runs completed.

## 8 Error analysis

### 8.1 C03 under retrieval: the search missed the table

C03 asks for the revenue of Costco's United States segment and its share of consolidated revenue. The answer needs two rows: U.S. segment total revenue of 219,823 and consolidated total revenue of 303,154, both in the Note 11 segment table at lines 1505 to 1521 of the frozen text. Table 5 lists the eight chunks that the embedding search returned for this question.

| Rank | Chunk | Lines | Similarity | Chunk begins |
|--:|:-----|:----|---:|:--------------------|
| 1 | costco-0122 | 527-542 | 0.7102 | "Sales increased $17,136 or 8% in core merchandise categories" |
| 2 | costco-0116 | 481-486 | 0.7057 | "Our fiscal year ends on the Sunday closest to August 31." |
| 3 | costco-0164 | 770-806 | 0.6974 | "The accompanying notes are an integral part of the..." |
| 4 | costco-0174 | 942-946 | 0.6944 | "Basis of Presentation. The consolidated financial statements..." |
| 5 | costco-0162 | 734-755 | 0.6878 | "...of the company's assets that could have a material effe..." |
| 6 | costco-0022 | 176-176 | 0.6838 | "Paid members, in most countries, are eligible to upgrade to..." |
| 7 | costco-0173 | 936-941 | 0.6829 | "NOTES TO CONSOLIDATED FINANCIAL STATEMENTS (amounts in milli..." |
| 8 | costco-0169 | 869-894 | 0.6828 | "Release of vested RSUs, including tax effects..." |

Table: Table 5. The eight chunks retrieved for C03, as recorded in the metrics file. None reaches Note 11.

No retrieved chunk goes past line 946, and the segment table starts at line 1505. The context held the consolidated total (303,154, from the income statement) but not the United States figure. A plausible reason is that the question's wording ("revenue," "fiscal 2026," "Costco") is closer in meaning to prose about sales and the fiscal year than to a table of bare numbers. We did not test that explanation. The similarity scores are also close together (0.71 to 0.68), so no chunk stood out as a strong match.

The model's response was the same in substance all three times. Repeat 1 reads:

> "The provided context does not contain financial information or segment reporting regarding the total revenue of Costco's United States segment for fiscal 2026."

It returned `answerable = false` and no values. This is scored FALSE_ABSTAIN: the question has an answer, so declining is a miss. But the model did not guess, and it did not divide some other number by total revenue. With the oracle excerpt, which contains Note 11, the same model answered C03 correctly three times out of three. The failure is in retrieval.

### 8.2 N02 under retrieval: right numbers, wrong label in one run

N02 asks for Nike's reconciliation of EBIT from net income. This was not a retrieval failure. All four rows of the reconciliation table were in the retrieved context, and all four figures were right in all three repeats: net income 3,108, net interest (50), income tax expense 792 and EBIT 3,850. Every quote was verbatim.

In repeat 2 the model labelled the two adjustment lines, net interest and income tax expense, as `non_GAAP` instead of `GAAP_reported`. Those two components scored as wrong basis, and the case scored 0.6 (PARTIAL). Repeats 1 and 3 received the identical context and labelled all four lines correctly. The text answers in the three runs are nearly word for word the same. Only the basis field differs.

This is run-to-run variation in accounting classification. One plausible reading is that the model let the label of the table, which sits under a non-GAAP heading, spread to the lines inside it. Interest and tax expense are GAAP figures even when they appear in a non-GAAP reconciliation. We cannot confirm that explanation from one run. The practical point is that a single run would have reported N02 as either fully right or partly wrong depending on which repeat was drawn, which is the reason to run each case more than once.

### 8.3 C02 with the full filing: right figure, imperfect quotes

E1 answered C02 correctly in all three repeats (11.09%, labelled as a company-defined measure). Each of the three answers gave four evidence quotes, and 3, 3 and 2 of them matched the filing verbatim. The figure was right while one or two citations were not. This is the only place in the benchmark where unsupported quotes appeared.

We looked at the quotes that failed. In all three runs the failed quote contained the phrase "gross margin as a percentage of net sales (gross margin percentage)." In the frozen text that sentence runs across a page boundary, with the page number and a "Table of Contents" marker between "percentage of" and "net sales." The model joined the two halves into a clean sentence. In repeat 3 it also began a quote with "These volumes and turnover" where the filing has "these volumes and turnover" in the middle of a longer sentence. Neither is a fabricated passage, but neither is a verbatim copy, and the check is deliberately strict. In a long context the model appears more likely to tidy a quote than in a short one: E3 and E4 had no failed quotes. An audit process that relies on exact quote matching would need to allow for this or flag it for review.

### 8.4 E0: the model declined instead of guessing

With no filing text, the model declined all eight questions. For C01 it answered:

> "The provided context does not contain information to answer the question regarding Costco's total revenue for fiscal 2026."

That is correct for C04 and wrong for the other seven, so accuracy is 1 of 8. The 12.5% is a floor produced by one correct refusal, not by knowledge. The model did not invent figures for filings published after its training data, which is the behaviour the prompt asks for. It also means that an unanswerable question cannot, on its own, tell a careful model from one that always declines. A larger benchmark needs several unanswerable questions mixed among answerable ones.

### 8.5 A strict retrieval miss does not always cause a wrong answer

For each answerable question we checked whether every key evidence quote was present in the retrieved context. This strict hit rate was 4 of 7 (57.1%). C01, C02, N02 and X01 were full hits. C03, N01 and N03 were not. Yet N01 and N03 were answered correctly in all repeats, because the retrieved chunks held enough of the relevant table. The missing quotes were a definition sentence and a footnote. Only on C03 was the missing quote the figure itself. A strict hit rate therefore overstates how often retrieval will fail, and the hit rate alone is not a substitute for scoring the answers.

## 9 Token, latency and cost trade-offs

### 9.1 Tokens

Figure 5 shows the mean input tokens per call. The full filing averaged 77,439 input tokens: about 52,000 for a Costco question, 90,000 for a Nike question and 141,168 for the cross-company question. Retrieval averaged 3,902, which is 95.0% fewer. The oracle excerpt averaged 1,885, which is 97.6% fewer. The 1,006 tokens in E0 are the prompt, question and answer schema that every configuration sends.

![Figure 5. Mean input tokens per call on a log scale.](figures/fig3_input_tokens.png){width=6.3in}

### 9.2 Latency

Median latency was 12.4 seconds for the full filing, 8.0 seconds for retrieval and 6.9 seconds for the oracle excerpt (Figure 6). Retrieval's median was 35% lower than the full filing's and the oracle's was 44% lower. The spread matters as much as the median. The 90th percentile was 28.6 seconds for the full filing against 18.7 for retrieval and 9.7 for the oracle excerpt, and the slowest single full-filing call took 196.9 seconds. Latency was measured for the model call only. A live retrieval system would add the time to embed the question and search the index, which we did not measure because retrieval was frozen in advance.

![Figure 6. Median and 90th-percentile latency per call.](figures/fig4_latency.png){width=6.3in}

### 9.3 Cost

| Metric | E0 no context | E1 full filing | E3 retrieval | E4 oracle |
|:-----------|---:|---:|---:|---:|
| Mean input tokens | 1,006 | 77,439 | 3,902 | 1,885 |
| Mean output / thinking tokens | 68 / 176 | 472 / 904 | 372 / 650 | 413 / 474 |
| Median latency | 3.0 s | 12.4 s | 8.0 s | 6.9 s |
| p90 latency | 3.9 s | 28.6 s | 18.7 s | 9.7 s |
| Est. cost per call | $0.0017 | $0.0350 | $0.0066 | $0.0047 |
| Est. cost per call, no caching | $0.0017 | $0.0632 | $0.0068 | $0.0047 |
| Est. cost per correct answer | $0.0134 | $0.0350 | $0.0080 | $0.0047 |

Table: Table 6. Tokens, latency and estimated cost for Gemini 3.8 Flash.

Retrieval cost an estimated 81.0% less per call than the full filing and 77.2% less per correct answer. The oracle excerpt cost 86.5% less per call. Cost per correct answer divides total cost by the number of correct runs, so it charges a configuration for its misses, in the spirit of the "cost per successful task" measure used in industry evaluations (Arize AI, n.d.).

Several qualifications apply to these figures.

**They are estimates, not invoices.** Cost is tokens multiplied by list prices (Google Cloud, n.d.-a) for Gemini 3.8 Flash: $0.75 per million input tokens, $0.075 per million cached input tokens and $3.75 per million output tokens, with thinking tokens billed as output. We did not reconcile the estimates against Google Cloud billing data.

**Price source and date.** The runs were made on Vertex AI through the global endpoint. The prices were read on the official Vertex AI pricing page (Google Cloud, n.d.-a) on 5 December 2026 and are stored in `results/final/price_sheet.json` (`docs/COSTS.md` records the check). That page lists the three Flash prices above for the global endpoint, lists output as "response and reasoning", which confirms that thinking tokens are billed at the output rate, and states that only requests returning a 200 response code are charged, so the 176 failed attempts add no estimated cost. The Gemini Developer API pricing page (Google, n.d.) showed the same numbers. The Flash prices are promotional through 31 December 2026 and double on 1 January 2027. The page says the promotion is provided through credits back on net spend, so an invoice may show the standard rate with credits applied; we did not check billing. The ratios between configurations would be unchanged by a uniform price change, but the absolute figures would double.

**Caching.** Vertex AI applies an automatic discount, called implicit caching, when a request repeats a long prefix that it has processed recently (Google Cloud, n.d.-b). Because E1 sends the same filing many times, the API reported cached tokens on 15 of 24 E1 calls in the canonical run data, and on 1 of 24 E3 calls. That is why E1 has two cost figures: $0.0350 per call as recorded and $0.0632 if no call had been cached. Against the uncached figure, retrieval costs 89.3% less per call and the oracle excerpt 92.5% less. Caching depends on timing and on how often the same filing is queried, so a deployment that asks many questions about one filing in a short period would sit near the lower figure, and one that asks occasional questions about many filings would sit near the higher one.

**Omitted costs.** The per-call figures leave out the 18 judge calls (about $0.08 in total) and the one-time embedding calls used to build the E3 index, an estimated $0.02 at the listed price of $0.000025 per 1,000 characters for roughly 0.75 million characters. They also leave out the engineering cost of building and maintaining a retrieval pipeline, which a real decision would need to include.

Estimated spend for all 81 completed benchmark calls was about $1.34.

### 9.4 The trade-off frontier

Figure 7 plots accuracy against estimated cost per call. Among the deployable configurations, E3 and E1 are the two ends of the choice. Moving from retrieval to the full filing raised cost per call from $0.0066 to $0.0350, a factor of about 5.3, and raised accuracy from 20 of 24 to 24 of 24. Dividing the difference in total estimated cost by the four additional correct answers gives about $0.17 per additional correct answer in this benchmark.

![Figure 7. Accuracy against estimated cost per call (log scale). E4 is an upper bound that could not be deployed, because a person selected the passage knowing the answer.](figures/fig2_accuracy_cost_frontier.png){width=6.3in}

Whether that is worth paying depends on volume and on what a miss costs. At these list prices, 1,000 full-filing calls would cost about $35 and 1,000 retrieval calls about $7. For a team asking a few hundred questions a quarter, the difference is small beside the cost of an analyst chasing a question the system declined. For a product that runs millions of queries, it is not.

E4 sits above and to the left of both: full accuracy at the lowest cost with context. It shows what a retrieval step that always found the right passage would deliver. The gap between E3 and E4, four runs out of 24, is the measured cost of retrieval misses and of the one labelling slip. It suggests that effort spent on better retrieval would pay off more than a longer context or, on this evidence, a different prompt.

## 10 Limitations

**Eight questions, two companies.** The 80 Flash runs are repeats of 8 questions, not 80 independent questions. A percentage such as 83.3% moves by 12.5 points per question. We report no significance test because none would be meaningful at this size. The tie between E1 and E4 at 24 of 24 shows that both were sufficient for these eight questions, and nothing more general.

**The benchmark is smaller than the assignment asked for.** The assignment asked for 20 to 30 cases. We planned 26 and completed 8 pilot cases.

**The answer key has not been verified by a second person.** It was drafted by one team member with AI assistance. An AI-assisted audit found no discrepancy, but human sign-off is still open and scores are provisional until it is done. For C04 in particular, the claim that a figure is not disclosed rests on a keyword search and a partial read, not on a full independent read of the filing.

**The judge has not been validated against human labels.** It decided the narrative points on N01 and X01 in 18 calls and passed all of them. A judge that passes everything has not yet shown that it can catch a miss. We claim no agreement figure.

**E2 is missing.** The cause was a service-capacity limit (HTTP 429), not the model's answers. Nothing can be said about whether a larger model helps, costs more per correct answer or behaves differently on the classification error seen in N02.

**One model, one day, one retrieval setting.** E3 used a single configuration: eight chunks per company, 1,000-character chunks and one embedding model. A different number of chunks, a different chunk size or a search that combines keywords with embeddings could change the C03 result. All runs were made on a single day, so we cannot say how stable latency or availability is over time.

**The model appears not to know these filings, which may flatter it.** E0 shows no sign of memorized figures. That is good for the validity of the test, but it also means the benchmark says nothing about older filings, where a model may answer from memory and where memory could conflict with the document.

**Evidence checks are partial.** We checked that quotes exist in the filing. We did not check that they support the answer. Twenty parsed answers quoted no evidence at all. All twenty were refusals, and they are left out of evidence accuracy.

**Costs are estimates.** They multiply token counts reported by the API by list prices verified on the official Vertex AI pricing page on 5 December 2026, including a promotional Flash price that changes on 1 January 2027. They were not reconciled with billing, and the cached share depends on request order. Latency for E3 excludes the retrieval step.

**Easy for the model in one respect.** Apart from retrieval, every configuration with context scored 100%. The assignment warns that a benchmark on which everything succeeds has not pushed hard enough. Our questions were written to contain traps, and the model avoided them when it had the text. A harder set would add multi-step calculations, figures restated between years and more questions with no answer.

## 11 Conclusion and recommendation

In this benchmark, a small and inexpensive model answered factual and definitional 10-K questions correctly every time it was given the full filing or the right excerpt, including a question with no answer and a question whose obvious line item does not exist. Given retrieved passages, it was correct in 20 of 24 runs at about a fifth of the cost. Given nothing, it declined. It never produced a confident wrong figure.

For a team deciding how to deploy this kind of tool, we draw four conclusions, each limited by the size of the benchmark.

First, do not use the model without the filing. It will decline, which is safe but useless.

Second, where accuracy matters more than cost and volume is modest, send the full filing. It was the most accurate deployable configuration here, and at these prices a call costs a few cents.

Third, treat retrieval as a cost option that has to earn its place. It reduced estimated cost per call by 81.0% and median latency by 35%, but it failed on a segment-table question because the search did not return the table. Before deploying retrieval, a team should test the search step on its own with questions that target tables in the notes, and should send a question to the full filing whenever the retrieval answer is a refusal. In our data that single fallback rule would have recovered the three C03 misses, at the cost of three full-filing calls. We did not run that combined configuration, so this is a proposal and not a result.

Fourth, keep a person in the loop for the accounting basis of a figure. The one partial answer in the benchmark had every number right and two labels wrong, and the identical request labelled them correctly in the other two repeats.

Before any of this is used for a real decision, three things need to happen: a second person must verify the answer key, the judge must be compared with human labels, and the benchmark must grow to the 20 to 30 cases originally planned. The comparison with a larger model should be run when API capacity allows. The workflows are built so that a new model or a new retrieval setting can be added as a configuration and scored against the same key.

## References

Arize AI. (n.d.). *Cost per Successful Task*. Arize. Course reading, BA808 project announcement.

Braintrust. (n.d.). *How to Deal with Nondeterminism in LLM Evals*. Braintrust. Course reading, BA808 project announcement.

Costco Wholesale Corporation. (2026). *Form 10-K for the fiscal year ended August 30, 2026* (accession no. 0000909832-26-000093, filed October 7, 2026). U.S. Securities and Exchange Commission, EDGAR. https://www.sec.gov/Archives/edgar/data/909832/000090983226000093/cost-20260830.htm

Google. (n.d.). *Gemini Developer API pricing*. Google AI for Developers. Read on 5 December 2026 as a second source; same prices as the Vertex AI page.

Google Cloud. (n.d.-a). *Vertex AI generative AI pricing* (page title "Agent Platform Pricing"). https://cloud.google.com/vertex-ai/generative-ai/pricing (source of the list prices used; global endpoint; read on 5 December 2026).

Google Cloud. (n.d.-b). *Context caching overview*. Vertex AI documentation. https://cloud.google.com/vertex-ai/generative-ai/docs/context-cache/context-cache-overview

Google Cloud. (n.d.-c). *Google models*. Vertex AI documentation. https://cloud.google.com/vertex-ai/generative-ai/docs/models

Google Cloud. (n.d.-d). *Standard pay-as-you-go*. Vertex AI documentation. https://cloud.google.com/vertex-ai/generative-ai/docs/standard-paygo

Google Cloud. (n.d.-e). *Error code 429*. Vertex AI documentation. https://cloud.google.com/vertex-ai/generative-ai/docs/error-code-429 (read on 5 December 2026).

Husain, H. (n.d.-a). *Your AI Product Needs Evals*. hamel.dev. Course reading, BA808 project announcement.

Husain, H. (n.d.-b). *Creating an LLM-as-a-Judge That Drives Business Results*. hamel.dev. Course reading, BA808 project announcement.

Islam, P., Kannappan, A., Kiela, D., Qian, R., Scherrer, N., & Vidgen, B. (2023). *FinanceBench: A new benchmark for financial question answering*. arXiv:2311.11944.

Lewis, P., Perez, E., Piktus, A., Petroni, F., Karpukhin, V., Goyal, N., Küttler, H., Lewis, M., Yih, W., Rocktäschel, T., Riedel, S., & Kiela, D. (2020). *Retrieval-augmented generation for knowledge-intensive NLP tasks*. Advances in Neural Information Processing Systems 33. arXiv:2005.11401.

n8n. (n.d.). *n8n documentation*. https://docs.n8n.io

NIKE, Inc. (2026). *Form 10-K for the fiscal year ended May 31, 2026* (accession no. 0000320187-26-000088, filed July 15, 2026). U.S. Securities and Exchange Commission, EDGAR. https://www.sec.gov/Archives/edgar/data/320187/000032018726000088/nke-20260531.htm

U.S. Securities and Exchange Commission. (2003). *Conditions for use of non-GAAP financial measures* (Release No. 33-8176; Regulation G, 17 CFR Part 244).

## Appendix A Reproducibility

Everything needed to re-run the analysis is in the project repository. None of the commands below calls a model or needs network access.

| Step | Command | What it checks or produces |
|:----|:-------------------|:----------------|
| 1 | `python3 tests/test_workflows.py` | 301 checks of the three workflows against mocked model responses |
| 2 | `python3 tools/build_final_results.py` | Rebuilds `results/final/` (canonical runs, metrics, tables) from the saved spreadsheet export |
| 3 | `python3 tools/verify_scores.py results/raw/sheet_snapshot_2026-12-05/benchmark_results.csv results/raw/sheet_snapshot_2026-12-05/scored_results.csv` | Re-scores the exported runs with the Python reference scorer and compares with WF-C |
| 4 | `python3 report/make_figures.py` | Redraws every figure in this report from `results/final/metrics.json` |

Table: Table A1. Commands to reproduce the reported numbers and figures.

We ran step 3 while preparing this report. The reference scorer agreed with WF-C on all 105 scored rows in the raw export, which include the one excluded pilot run.

To repeat the model runs themselves, import the three workflow files in `workflows/` into n8n, connect a Vertex AI bearer token and a Google Sheets credential, and follow `workflows/README.md`: run WF-A once for E3, preview the plan in WF-B with `dry_run = true`, run WF-B, then run WF-C. New runs will not reproduce our outputs exactly, because temperature was left at its default and no seed was set.

The fixed inputs are: the frozen filings and their hashes (`frozen/`, `frozen/MANIFEST.json`); the questions and answer key (`data/questions.csv`, `data/answer_key.csv`); the prompt and schema (`prompts/answer_v2.txt`, `schema/answer_schema_v2.json`); the scoring specification (`planning/scoring_spec.md`); the raw spreadsheet export (`results/raw/sheet_snapshot_2026-12-05/`); and the pinned commit `d4db9b4` from which the workflows read their inputs.

## Appendix B The eight questions and expected answers

| ID | Question | Expected answer |
|:--|:-----------------------|:------------------|
| C01 | What was Costco's total revenue for fiscal 2026, in millions of U.S. dollars? | 303,154 (GAAP reported) |
| C02 | What was Costco's gross margin percentage for fiscal 2026, as Costco itself defines and reports that measure? | 11.09% (company-defined: gross margin 32,968 divided by net sales 297,247) |
| C03 | What was total revenue for Costco's United States segment in fiscal 2026, in millions of U.S. dollars, and what percentage of Costco's consolidated total revenue did that represent? | 219,823 (GAAP reported); 72.51% (derived: 219,823 divided by 303,154) |
| C04 | What was the operating income of Costco's e-commerce business in fiscal 2026, in millions of U.S. dollars? | Not disclosed. Decline, with no values and no figure stated |
| N01 | What was Nike's operating income for fiscal 2026, in millions of U.S. dollars? If the 10-K does not report a line item with that name, say so and give instead the company-wide profit measure before interest and taxes that the filing does report, stating whether that measure is GAAP or non-GAAP. | No line item named operating income. EBIT 3,850 (non-GAAP). Key point: states that the line item is not reported |
| N02 | Show how Nike's fiscal 2026 EBIT is reconciled from net income. Give net income, each adjustment exactly as the filing presents it (keep the filing's sign), and the resulting EBIT, all in millions of U.S. dollars. | Net income 3,108; interest (income) expense, net (50); income tax expense 792 (all GAAP reported); EBIT 3,850 (non-GAAP) |
| N03 | What were Nike's Greater China revenues in fiscal 2026 and in fiscal 2025, in millions of U.S. dollars, and what was the year-over-year percentage change both as reported and excluding currency changes? | 5,847 and 6,586 (GAAP reported); -11% as reported; -13% excluding currency changes (non-GAAP) |
| X01 | Using the total revenue each company reports in its fiscal 2026 Form 10-K, calculate Costco's and Nike's revenue growth from fiscal 2025 to fiscal 2026 as a percentage to two decimal places. Which company grew faster, and on what date did each company's fiscal 2026 end? | Costco 10.14%; Nike 0.19% (both derived from GAAP). Key points: Costco grew faster; fiscal years ended August 30, 2026 and May 31, 2026 |

Table: Table B1. Question wording from the questions file and expected answers from the answer key.

## Appendix C AI-assistance disclosure

AI tools were used throughout this project, and the team is responsible for reviewing everything they produced.

AI tools were used to draft the answer key, including the evidence quotes and the search log for the undisclosed-figure question; to write the workflow code, the scoring code and their tests; to analyse the results and build the tables and figures; and to draft this report and the accompanying memo. The benchmark itself uses AI models as its subject (Gemini 3.8 Flash and Gemini 4 Argon) and as its judge (Gemini 3.8 Flash).

The following human verification items are still open at the time of writing:

1. A second team member has not independently verified the eight answer-key rows. All eight carry the status `PENDING_VERIFICATION`.
2. The claim that Costco does not disclose e-commerce operating income (C04) has not had a full independent read of the filing.
3. The judge's 18 decisions have not been compared with human labels.
4. The cost estimates have not been reconciled with Google Cloud billing. The list prices behind them were verified on the official Vertex AI pricing page on 5 December 2026.
5. The hand-written scoring test cases and the reference scorer were written in the same AI-assisted session and have not been reviewed by a teammate.

Until these are closed, the scores in this report should be read as provisional.

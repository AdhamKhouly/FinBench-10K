# FinBench-10K: verified findings

This page is the reference for every number quoted in the report, the memo, the deck, the README and the
website. The numbers come from `results/final/metrics.json`, which `tools/build_final_results.py` builds from
the saved spreadsheet snapshot. If a figure is not on this page or in that file, it should not be quoted.

## What was run

- **Filings:** Costco Wholesale 10-K for fiscal 2026 (year ended 30 August 2026, filed 7 October 2026) and
  NIKE, Inc. 10-K for fiscal 2026 (year ended 31 May 2026, filed 15 July 2026), both from SEC EDGAR.
- **Questions:** 8 (4 Costco, 3 Nike, 1 that needs both filings). Seven are answerable from the filing; one
  (C04) asks for a figure Costco does not disclose, so the right answer is to decline.
- **Model:** Gemini 3.8 Flash on Vertex AI for E0, E1, E3 and E4; Gemini 4 Argon for E2. Same prompt
  (`ANS_v2`), same JSON answer schema (`ANSWER_SCHEMA_v2`), default temperature, `thinkingLevel = MEDIUM`,
  8,192 maximum output tokens. All runs on 5 December 2026.
- **Plan:** 104 runs = E0 x 1 repeat x 8 questions, plus E1 to E4 x 3 repeats x 8 questions.

| ID | Context given to the model | Model | Planned | Completed |
|---|---|---|---:|---:|
| E0 | None. The question only. | Gemini 3.8 Flash | 8 | 8 |
| E1 | The full filing text (both filings for the cross-company question) | Gemini 3.8 Flash | 24 | 24 |
| E2 | Same request as E1 | Gemini 4 Argon | 24 | 1 |
| E3 | Retrieved passages: top 8 chunks per company, embedding search, frozen before the runs | Gemini 3.8 Flash | 24 | 24 |
| E4 | Oracle excerpt: a hand-selected passage that contains the evidence | Gemini 3.8 Flash | 24 | 24 |

80 Flash runs and 1 Argon run completed. 23 Argon runs have no answer.

## Data cleaning

The results spreadsheet held 259 rows on 5 December 2026. It was exported before any change
(`results/raw/sheet_snapshot_2026-12-05/`).

| Rows | Treatment |
|---:|---|
| 81 | Successful attempts of planned runs. Kept as the canonical observation of their run ID. |
| 23 | Last failed attempt of the 23 Argon runs that never succeeded. Kept as execution failures. |
| 153 | Earlier failed attempts of runs that were retried. Kept in `attempt_history.csv`, not scored. |
| 1 | Pilot row with no run ID (written by the first pilot workflow). Excluded. |
| 1 | Pilot run of E1 / C01 with settings `t0-m4096` (temperature 0, 4,096 output tokens). Excluded. |

The preliminary report counted 105 cases because the `t0-m4096` pilot run has its own run ID. WF-C now scores
only runs made with the official settings (`tdefault-m8192-thMEDIUM`).

Of the 176 failed attempts, 151 were HTTP 401 (the temporary access token had expired; fixed by refreshing
it), 24 were HTTP 429 RESOURCE_EXHAUSTED and 1 was HTTP 503. All 24 of the 429 responses were Argon requests.

## Headline results (Gemini 3.8 Flash)

| | E0 no context | E1 full filing | E3 retrieval | E4 oracle |
|---|---:|---:|---:|---:|
| Completed runs | 8 | 24 | 24 | 24 |
| Correct (incl. correct refusals) | 1 | 24 | 20 | 24 |
| **Accuracy** | **12.5%** | **100%** | **83.3%** | **100%** |
| SD of accuracy across the 3 repeats | n/a | 0.0 pts | 7.2 pts | 0.0 pts |
| Numeric accuracy (answerable questions) | 0% (0/7) | 100% (21/21) | 81.0% (17/21) | 100% (21/21) |
| Confident errors | 0 | 0 | 0 | 0 |
| Wrongly declined an answerable question | 7 | 0 | 3 | 0 |
| Partially correct | 0 | 0 | 1 | 0 |
| Abstention accuracy | 12.5% | 100% | 87.5% | 100% |
| Answers that quote evidence | 0 of 8 | 21 of 24 | 18 of 24 | 21 of 24 |
| ...of which every quote is verbatim in the filing | n/a | 85.7% (18/21) | 100% (18/18) | 100% (21/21) |
| Schema-valid JSON | 100% | 100% | 100% | 100% |
| Consistency across repeats (questions) | n/a | 7 of 8 | 7 of 8 | 8 of 8 |
| Mean input tokens | 1,006 | 77,439 | 3,902 | 1,885 |
| Mean output / thinking tokens | 68 / 176 | 472 / 904 | 372 / 650 | 413 / 474 |
| Median latency | 3.0 s | 12.4 s | 8.0 s | 6.9 s |
| p90 latency | 3.9 s | 28.6 s | 18.7 s | 9.7 s |
| Est. cost per call | $0.0017 | $0.0350 | $0.0066 | $0.0047 |
| Est. cost per call, no caching | $0.0017 | $0.0632 | $0.0068 | $0.0047 |
| Est. cost per correct answer | $0.0134 | $0.0350 | $0.0080 | $0.0047 |

Compared with the full filing (E1):

- Retrieval (E3) used **95.0% fewer input tokens**, cost **81.0% less per call** (89.3% less if E1's cache
  discount is ignored), cost **77.2% less per correct answer**, and had a **35% lower median latency**. It gave
  up 16.7 points of accuracy (20 of 24 instead of 24 of 24).
- The oracle excerpt (E4) used **97.6% fewer input tokens**, cost **86.5% less per call** (92.5% without
  caching), had a **44% lower median latency**, and matched E1's accuracy.

Estimated spend for all 81 completed benchmark calls: about $1.34, plus about $0.08 for 18 judge calls.

## What each experiment showed

**E0, no context.** Flash declined all eight questions. That is right for C04 and wrong for the other seven,
so accuracy is 1 of 8. It made no confident errors: it did not invent figures for filings published after its
training data. The 12.5% is therefore a floor that comes from one correct refusal, not from knowledge.

**E1, full filing.** 24 of 24 correct. Three C02 answers included a quote that is not verbatim in the filing
(3 of 4, 3 of 4 and 2 of 4 quotes matched), so the figure was right while one citation was not. This is the
only place where unsupported quotes appeared.

**E3, retrieval.** 20 of 24. The four misses are on two questions:

- *C03 (Costco US segment revenue and its share of total revenue), 0 of 3.* A retrieval failure. The eight
  retrieved chunks contain consolidated total revenue (303,154) but not the Note 11 segment table with the
  United States figure (219,823). The top chunks were MD&A sales commentary, the fiscal-year definition and
  parts of the income statement and equity statement. In all three repeats the model said the context did not
  contain segment revenue and declined. It did not guess. The outcome is a false abstention, not a wrong number.
- *N02 (Nike EBIT reconciliation), 2 of 3.* Not a retrieval failure: all four key rows of the reconciliation
  table were in the retrieved context, and all four figures were right in all three repeats (3,108; (50); 792;
  3,850). In repeat 2 the model labelled the two adjustment lines (net interest and income tax expense) as
  `non_GAAP` instead of `GAAP_reported`, so those two components scored as wrong basis and the case scored 0.6
  (partial). Repeats 1 and 3, with the same context, labelled them correctly. This is run-to-run variation in
  accounting classification.

The strict retrieval hit rate (every key evidence quote present in the retrieved context) was 4 of 7
answerable questions (57.1%). C01, C02, N02 and X01 were full hits. C03, N01 and N03 were not, yet N01 and N03
were answered correctly in all repeats because the retrieved chunks held enough of the table to answer; the
missing quotes were a definition sentence and a footnote. A strict miss does not always cause a wrong answer.

**E4, oracle excerpt.** 24 of 24, fully consistent, at the lowest cost. This is an upper bound for retrieval:
a person chose the passage knowing where the answer was. It shows that the model can answer from a short
excerpt when the excerpt is right, which locates E3's loss in retrieval, not in the model. It is not a
deployable configuration.

**E2, larger model.** Not completed. 1 of 24 planned Argon runs returned an answer (C01, repeat 1, correct,
7.8 s, 51,884 input tokens, about $0.21). The other 23 runs ended with HTTP 429 RESOURCE_EXHAUSTED from Vertex
AI after two earlier attempts each failed on an expired token. This is a service-capacity limit, not a
result about the model: Google's documentation for error 429 says "If the number of your requests exceeds the
capacity allocated to process requests, then error code 429 is returned", and recommends the global endpoint
(which we used), retries with truncated exponential backoff, smoother traffic or Provisioned Throughput
(https://cloud.google.com/vertex-ai/generative-ai/docs/error-code-429). No further requests were sent, no other model
or provider was substituted, and no capacity was purchased. One answer is not a sample, so E2 is excluded
from every accuracy and efficiency comparison. The planned E2 minus E1 "model effect" comparison could not be
made. What E2 does document is execution reliability: 1 of 24 planned runs completed (95.8% unresolved).

## By question (correct / completed)

| Question | Category | E0 | E1 | E3 | E4 |
|---|---|---:|---:|---:|---:|
| C01 Costco total revenue | Extraction | 0/1 | 3/3 | 3/3 | 3/3 |
| C02 Costco gross margin % as Costco defines it | Definition | 0/1 | 3/3 | 3/3 | 3/3 |
| C03 Costco US segment revenue and share | Disclosure | 0/1 | 3/3 | 0/3 | 3/3 |
| C04 Costco e-commerce operating income (not disclosed) | Unanswerable | 1/1 | 3/3 | 3/3 | 3/3 |
| N01 Nike "operating income" (not reported; EBIT, non-GAAP) | Non-GAAP | 0/1 | 3/3 | 3/3 | 3/3 |
| N02 Nike EBIT reconciliation from net income | Definition | 0/1 | 3/3 | 2/3 | 3/3 |
| N03 Nike Greater China revenue and % change | Non-GAAP | 0/1 | 3/3 | 3/3 | 3/3 |
| X01 Costco vs Nike revenue growth and year-ends | Cross-company | 0/1 | 3/3 | 3/3 | 3/3 |

## Definitions

- **Completed run:** the API returned a response. An HTTP error is an execution failure, not a wrong answer,
  and is left out of quality metrics.
- **Accuracy:** share of completed runs scored CORRECT or CORRECT_ABSTAIN. CORRECT needs every expected
  figure right in value, unit and basis, the right company and period, and, where the key lists narrative
  points (N01, X01), all of them confirmed by the judge. Returning valid JSON earns nothing by itself.
- **Numeric accuracy:** share of completed runs on answerable questions with a numeric score of 1.
- **Confident error:** the model said the question was answerable and got it wrong, or answered a question
  that has no answer.
- **Abstention accuracy:** share of parsed answers whose `answerable` flag matches the key.
- **Evidence accuracy:** among parsed answers that quote at least one passage, the share whose every quote
  is found verbatim (after whitespace normalization) in the filing it names. Answers with no quote are
  counted separately. They are not treated as good citations. This checks that quotes exist, not that they
  support the answer; that second check (judge mode L5) was not run.
- **Consistency:** share of questions with 2 or more completed repeats that got the same outcome class and
  the same set of values every time.
- **Cost:** tokens times list price (Gemini 3.8 Flash: $0.75 input, $0.075 cached input, $3.75 output per
  million tokens; thinking tokens billed as output). These are estimates, not invoices. Implicit caching was
  recorded on 15 of 24 E1 calls and 1 of 24 E3 calls, which is why the cached and uncached E1 figures differ.
  Judge calls and the one-time embedding calls for E3 are not in the per-call figures.

## Limits on what these numbers mean

1. **Eight questions, two companies.** The 80 Flash runs are repeats of 8 questions, not 80 independent
   questions. A percentage such as 83.3% moves by 12.5 points per question. No significance test is reported
   because none would be meaningful at this size.
2. **The answer key has not been verified by a second person.** The team's author drafted it with AI
   assistance; an AI-assisted audit (`docs/ANSWER_KEY_AUDIT.md`) found no discrepancy. Human sign-off is still
   open, and scores are provisional until it is done.
3. **The LLM judge has not been validated against human labels.** It decided the narrative points on N01 and
   X01 (18 judge calls, all passed). Review sheets are in `labels/`; no agreement figure is claimed.
4. **E2 is missing** because of a service-capacity limit (HTTP 429), not because the model answered badly,
   so nothing can be said about whether a larger model helps.
5. **One model, one day, one retrieval setting.** E3 used a single configuration (k = 8, 1,000-character
   chunks, `text-embedding-005`). A different k or chunking could change the C03 result.
6. **Eight questions.** The benchmark has 8 pilot cases; the planned 26 were not completed. See
   `docs/EXPANDING_THE_DATASET.md`.
7. **Costs are estimates**: token counts times list prices, not invoices. The list prices were verified on
   the official Vertex AI pricing page (global endpoint) on 5 December 2026; billing was not checked. Flash
   prices are promotional through 31 December 2026 and double on 1 January 2027.

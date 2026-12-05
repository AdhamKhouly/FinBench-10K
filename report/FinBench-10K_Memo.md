---
title: "Memo: Answering 10-K questions with a language model"
---

**To:** Head of Financial Planning and Analysis, and the data team\
**From:** FinBench-10K project team, BA808 (Elkhouly, Pillanda Ravindra, Kumar, Dai)\
**Date:** December 2026\
**Subject:** Where this approach works, where it fails, and when we would deploy it

## Recommendation

Use the model with the full filing in the prompt for low-volume, analyst-reviewed lookups. In our pilot it answered all 24 runs correctly at about 3.5 cents a call. Do not deploy the cheaper retrieval version yet. It was correct in 20 of 24 runs and missed a segment-table question every time. Do not let staff ask the model without the filing: it declined every question. These findings rest on eight questions and an answer key that has not been checked by a second person, so treat this as a go-ahead for a supervised pilot and not for unattended use.

## What we tested

- **Task:** eight questions on the fiscal 2026 10-K filings of Costco and Nike, including one whose correct answer is "not disclosed."
- **Model:** Gemini 3.8 Flash on Google Cloud, same prompt and answer format in every run, on 5 December 2026.
- **What varied:** the filing text the model was shown: none, the full filing, passages found by an automated search ("retrieval"), or an excerpt hand-picked by a person.
- **Repeats:** each setting with context was run three times, because model output varies from run to run.

## Results

| | No filing text | Full filing | Retrieval | Hand-picked excerpt |
|:---------|---:|---:|---:|---:|
| Correct runs | 1 of 8 | 24 of 24 | 20 of 24 | 24 of 24 |
| Accuracy | 12.5% | 100% | 83.3% | 100% |
| Confident wrong figures | 0 | 0 | 0 | 0 |
| Declined a question that has an answer | 7 | 0 | 3 | 0 |
| Median response time | 3.0 s | 12.4 s | 8.0 s | 6.9 s |
| Est. cost per call | $0.0017 | $0.0350 | $0.0066 | $0.0047 |
| Est. cost per correct answer | $0.0134 | $0.0350 | $0.0080 | $0.0047 |

Table: Table 1. Results by configuration (Gemini 3.8 Flash). A correct run has every figure right in value, unit and accounting basis. Declining the undisclosed question counts as correct.

![Figure 1. Accuracy against estimated cost per call. The hand-picked excerpt is an upper bound, not a deployable option, because a person chose the passage knowing the answer.](figures/fig2_accuracy_cost_frontier.png){width=5.6in}

Retrieval cost 81% less per call than the full filing and its median response was 35% faster. The price of that saving was four runs out of 24. Moving from retrieval to the full filing cost about $0.17 per additional correct answer in this test. At list prices, 1,000 full-filing calls cost about $35 and 1,000 retrieval calls about $7.

## Where it works

With the filing text in front of it, the model handled the cases we expected to be hard. It used Costco's own definition of gross margin percentage (11.09%, on net sales) and did not divide by total revenue. It reported that Nike's filing has no "operating income" line and gave EBIT of $3,850 million, labelled as non-GAAP. It declined to give Costco's e-commerce operating income, which the filing does not disclose. No configuration produced a confident wrong number in any of the 80 completed runs.

## Where it fails

- **Retrieval missed a table.** Asked for Costco's U.S. segment revenue, the search returned sales commentary and parts of the income statement, but not the segment table in Note 11. The model said the context did not contain segment revenue and declined, three times out of three. It did not guess.
- **Accounting labels varied between runs.** On Nike's EBIT reconciliation, retrieval gave all four figures correctly in all three runs. In one run the model labelled interest and tax expense as non-GAAP. They are GAAP figures. The same request labelled them correctly the other two times.
- **Quotes were not always exact.** With the full filing, the Costco gross margin answer was right three times, but each time at least one supporting quote was not word for word from the filing.
- **The larger model could not be tested.** Only 1 of 24 planned runs on Gemini 4 Argon returned an answer. The other 23 ended with a capacity error (HTTP 429) from the provider, which Google's documentation describes as requests exceeding the capacity allocated to process them. These are failed requests, not wrong answers, and we make no claim about that model.

## Conditions for deployment

We would deploy the full-filing configuration if all of the following hold:

1. **A person reviews the answer before it is used**, and checks the basis (GAAP, non-GAAP or company-defined) of any figure that feeds a comparison.
2. **Refusals are routed, not ignored.** A "not in the context" answer goes to an analyst, since the model cannot yet tell us whether the figure is truly undisclosed.
3. **Volume is modest.** At a few cents a call the full filing is affordable for hundreds or thousands of questions. The promotional price doubles on 1 January 2027.
4. **The answer key is verified and the test set is enlarged first** (see Limitations).

We would move to retrieval only after it passes a test built from table-in-the-notes questions like the one it failed, and with a rule that sends any retrieval refusal to the full filing. We have not tested that combined setup.

## Limitations

- **Eight questions, two companies.** The 80 runs are repeats of 8 questions. One question moves accuracy by 12.5 points. The assignment asked for 20 to 30 cases; we completed 8.
- **The answer key has not been verified by a second person**, and the model-based judge used for two questions has not been validated against human labels. Scores are provisional.
- **One model, one day, one retrieval setting.** A different search configuration could change the retrieval result.
- **Costs are estimates** from Google's official Vertex AI list prices as read on 5 December 2026, not invoices. They exclude judge calls, the one-time indexing for retrieval, and engineering time.

## Reproducibility

The filings are frozen with file hashes, the questions and answer key are in `data/`, and the three n8n workflows are in `workflows/`. Every reported number can be rebuilt from the saved run log, without calling a model, by running `python3 tools/build_final_results.py`. The full report gives the method, the error analysis and the references (SEC EDGAR filings for Costco and Nike; Google's Vertex AI pricing page).

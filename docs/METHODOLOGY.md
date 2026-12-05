# Methodology

All figures on this page come from `docs/FINDINGS.md` and `results/final/metrics.json`.

## 1. Research question

A finance team wants to ask questions of a company's 10-K and get figures it can rely on. How should the
filing be given to the model? Specifically: compared with pasting the whole filing into the prompt, what
happens to accuracy, latency and cost when the model receives no context, retrieved passages, or a
hand-picked excerpt, and does a larger model help?

## 2. Design

One prompt, one answer schema, one scorer and one judge version are used in every configuration. Only the
context block, or the model, changes.

| ID | Model | Context | Repeats | Planned runs |
|---|---|---|---:|---:|
| E0 | Gemini 3.8 Flash | None. The question only | 1 | 8 |
| E1 | Gemini 3.8 Flash | Full filing text (both filings for the cross-company question) | 3 | 24 |
| E2 | Gemini 4 Argon | Same request as E1 | 3 | 24 |
| E3 | Gemini 3.8 Flash | Retrieved passages: top 8 chunks per company, frozen before the runs | 3 | 24 |
| E4 | Gemini 3.8 Flash | Oracle excerpt: a hand-selected passage that contains the evidence | 3 | 24 |

Total: 104 planned runs on 8 questions.

### What each comparison isolates

| Comparison | What changes | What it is meant to show | Status |
|---|---|---|---|
| E3 vs E1 | Context only (retrieved passages instead of the whole filing). Model, prompt, schema and settings are the same | The cost and accuracy effect of retrieval | Made |
| E4 vs E3 | Context only (the right passage instead of the retrieved ones) | How much of E3's loss is due to retrieval misses | Made |
| E4 vs E1 | Context only (short correct excerpt instead of the whole filing) | Whether long context itself costs accuracy | Made |
| E2 vs E1 | Model only. The request body is otherwise identical | The effect of a larger model | **Not made.** 1 of 24 E2 runs completed |
| E0 | No context. This changes the task, so E0 is a baseline, not an isolated factor | Whether the model answers from memory or invents figures | Made (1 repeat) |

### Controls

- **Same request.** Prompt `ANS_v2`, schema `ANSWER_SCHEMA_v2`, default temperature, `thinkingLevel = MEDIUM`,
  8,192 maximum output tokens in every configuration. No search tool is enabled.
- **Pinned inputs.** Questions, prompt, schema and filings are fetched from GitHub at commit `d4db9b4`. WF-A
  re-checks the filings against `frozen/MANIFEST.json` (character counts, SHA-256, table counts).
- **Frozen retrieval.** E3 contexts were retrieved once and stored with their SHA-256, so all three repeats
  of a question saw the same passages.
- **No leakage.** The answer key is loaded only by the scoring workflow. `data/questions.csv` has no answer
  column, and the tests check that no key value or quote appears in a prompt.
- **Repeats.** Three repeats for E1 to E4, with no seed set, so run-to-run variation is observed and
  reported, not suppressed.
- **Every request recorded.** A failed call is saved with its status and error and is retried by run ID.

### Threats to validity

| Threat | Where it stands |
|---|---|
| Small sample | 8 questions, 2 companies. The 80 Flash runs are repeats, not independent questions. One question moves accuracy by 12.5 points |
| Answer key not independently verified | AI-assisted draft and AI-assisted audit only. See `docs/ANSWER_KEY_AUDIT.md` |
| Judge not validated | 18 judge decisions, none checked against human labels. See `labels/` |
| Oracle excerpt is not deployable | E4 was chosen by someone who knew where the answer was. It is an upper bound for retrieval |
| Model memory | Filings date from July and October 2026. E0 measures memory directly: Flash declined all eight questions |
| Same model as judge and as system under test | Gemini 3.8 Flash judged Gemini 3.8 Flash answers. Self-preference bias was not measured |
| Model defaults differ | E1 and E2 share a request, not internal behaviour. Moot here because E2 is incomplete |
| One day, one retrieval setting | All runs on 5 December 2026. E3 used k = 8 and 1,000-character chunks only |
| Implicit caching | Recorded on some E1 calls, which lowers E1's cost. Costs are reported with and without the discount |

## 3. Dataset

- **Filings.** Costco Wholesale 10-K for fiscal 2026 (year ended 30 August 2026, filed 7 October 2026) and
  NIKE, Inc. 10-K for fiscal 2026 (year ended 31 May 2026, filed 15 July 2026), both from SEC EDGAR. The HTML
  was converted to text with `tools/prep_filings.py`, which keeps table rows as pipe-delimited lines.
  Sources, accession numbers and hashes are in `frozen/MANIFEST.json`.
- **Questions.** 8 (`data/questions.csv`): 4 Costco, 3 Nike, 1 that needs both filings.

| Question | Category | Tests |
|---|---|---|
| C01 | Extraction | Reading one reported figure |
| C02 | Definition | Using the company's own definition of a measure |
| C03 | Disclosure | Finding a segment figure in the notes and deriving a share |
| C04 | Unanswerable | Declining when the filing does not disclose the item |
| N01 | Non-GAAP | Saying a line item does not exist and giving the reported alternative with its basis |
| N02 | Definition | Reproducing a reconciliation with the filing's signs |
| N03 | Non-GAAP | Reported and currency-neutral changes, with the right basis for each |
| X01 | Cross-company | Calculating growth for two companies with different year-ends |

- **Answer key.** `data/answer_key.csv` holds, per question, the expected components (value, unit, basis,
  tolerance, weight, label phrases), narrative key points where needed (N01, X01), evidence quotes, an XBRL
  cross-check and anticipated errors. All rows are `PENDING_VERIFICATION`.
- **Validation.** `python3 tools/check_dataset.py` checks the dataset against the frozen files (18 checks).

## 4. Prompt and schema

- **Prompt** (`prompts/answer_v2.txt`, `ANS_v2`). The system text tells the model to answer only from the
  context, to use the company's own definitions, to set `answerable = false` and state no figure when the
  context lacks the information, to label every figure with company, year, unit and basis, and to copy
  verbatim the passages it relied on.
- **Schema** (`schema/answer_schema_v2.json`, sent as `responseSchema`). Fields: `answerable`, `company`,
  `fiscal_period`, `values[]` (label, company, period, value, unit, basis), `answer_text`, `evidence[]`
  (source, quote). Unit and basis are enumerations, so a basis mislabel is a gradable error.

## 5. Scoring

Full detail and a worked example are in `docs/EVALUATION.md`. The specification is
`planning/scoring_spec.md` (`SCORER_SPEC_v2`).

| Layer | Check | Done by |
|---|---|---|
| L0 | The call returned and the answer parsed | Code |
| L1, L3 | Each expected component: value within tolerance, unit equal, basis equal | Code |
| L2 | Company and fiscal period of the answer | Code |
| L4 | Every evidence quote is verbatim in the filing it names | Code |
| L5 | The quotes support the answer | Judge. **Not run** |
| L6 | The answer makes the required narrative key points (N01, X01) | Judge |
| L7 | The `answerable` flag matches the key | Code |

Outcome classes: `CORRECT`, `CORRECT_ABSTAIN`, `INCOMPLETE_NARRATIVE`, `PARTIAL`, `CONFIDENT_ERROR`,
`FALSE_ABSTAIN`, `CONTRADICTORY_ABSTAIN`, `PENDING_JUDGE`, `EXEC_FAIL`.

## 6. Judge

The judge (`prompts/judge_v2.txt`, `JUDGE_v2`, Gemini 3.8 Flash, temperature 0) is called only where the
specification needs it (`judge_mode = required`): the narrative key points on N01 and X01, and abstentions
whose text contains a figure. It made 18 decisions, all in key-point mode, and passed all 18. No abstention
needed the judge. The judge has not been validated against human labels, so no reliability figure is claimed.
The deterministic outcome (before any judge result) is stored next to the final outcome for every run.

## 7. Metrics

Definitions are those of `docs/FINDINGS.md`.

| Metric | Definition |
|---|---|
| Completed run | The API returned a response. An HTTP error is an execution failure, not a wrong answer, and is left out of quality metrics |
| Accuracy | Share of completed runs scored `CORRECT` or `CORRECT_ABSTAIN`. `CORRECT` needs every expected figure right in value, unit and basis, the right company and period, and, where the key lists narrative points, all of them confirmed by the judge. Valid JSON earns nothing by itself |
| SD of accuracy | Standard deviation of the per-repeat accuracy across the 3 repeats |
| Numeric accuracy | Share of completed runs on answerable questions with a numeric score of 1 |
| Confident error | The model said the question was answerable and got it wrong, or answered a question that has no answer |
| Abstention accuracy | Share of parsed answers whose `answerable` flag matches the key |
| Evidence accuracy | Among parsed answers that quote at least one passage, the share whose every quote is found verbatim (after whitespace normalization) in the filing it names. Answers with no quote are counted separately. This checks that quotes exist, not that they support the answer |
| Schema compliance | Share of completed runs whose answer validates against the schema |
| Exec-fail rate | Share of planned runs without a parsed answer |
| Consistency | Share of questions with 2 or more completed repeats that got the same outcome class and the same set of values every time |
| Retrieval hit rate (E3) | Share of answerable questions for which every key evidence quote is in the retrieved context |
| Latency | Median and 90th percentile of the per-call latency |
| Cost per call | Tokens times list price. See `docs/COSTS.md` |
| Cost per correct answer | Total estimated cost of the configuration divided by its number of correct answers |

## 8. What changed from the runbook plan, and why

| Plan | What was done | Why |
|---|---|---|
| 26 questions in seven categories | 8 pilot questions | The remaining 18 questions were not completed. The assignment asks for 20 to 30 cases, so this is a shortfall, reported as such |
| E2 completed, giving a model-effect comparison | 1 of 24 E2 runs completed | 23 runs ended on HTTP 429 RESOURCE_EXHAUSTED from Vertex AI. No other model or provider was substituted and no capacity was bought, so E2 is reported as incomplete and excluded from comparisons |
| A separate judge workflow (WF-J) | The judge runs inside WF-C | Scoring and judging share inputs. One workflow re-scores at no cost because judge results are reused |
| A retrieval builder (WF-R), possibly section-based | Embedding retrieval inside WF-A, which also re-verifies the frozen inputs | One data-preparation workflow. Contexts are frozen in the `Retrieval Contexts` tab with their hash |
| Nearest-value matching of components | Identity-based matching (company, period, unit dimension, label phrases) | Nearest-value matching gave full marks to swapped figures. See `planning/scoring_spec.md` section 9 |
| Outcome class `WRONG_FLAGGED` | Not used. A manual hedging check was done instead | No completed answer was a confident error. See `docs/EVALUATION.md` |
| Human judge validation on about 80 decisions; 40-row hand audit of the scorer | Not done. Materials are prepared in `labels/` | Not completed. Only 18 judge decisions exist |
| Independent verification of every key row | Not done | Not completed. An AI-assisted audit was run instead and is labelled as such |
| Answer schema v1, prompt `ANS_v1` | Schema v2, prompt `ANS_v2` | Evidence became a list of quotes with sources; every value carries its own company and year. Version 1 was never run |

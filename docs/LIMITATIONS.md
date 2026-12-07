# Limitations

These are the known limits on what the results mean. The short list is in `docs/FINDINGS.md`; this page
expands it. Nothing here is offset by a result elsewhere.

## 1. Sample size and coverage

- **Eight questions, two companies, one fiscal year.** The plan was 26 questions. Eight were
  completed (`docs/EXPANDING_THE_DATASET.md`).
- **Repeats are not independent questions.** The 80 Flash runs are 8 questions repeated. A figure such as
  83.3% moves by 12.5 points per question. E3's 16.7-point gap to E1 comes from two questions (C03 three
  times, N02 once).
- **No significance test** is reported, because none would be meaningful at this size.
- **One question per category** for four of the six categories (extraction, disclosure, unanswerable,
  cross-company), and two for the others. Category results are single-question results.
- **Categories not covered.** The runbook planned seven categories; the pilot has six, and no category has
  enough questions to describe a failure rate.
- **Large-company filings.** Costco and Nike file clean, well-structured 10-Ks. Nothing is known about
  smaller filers, other forms, scanned documents or other years.

## 2. The answer key

- **Not independently verified.** All eight rows are `PENDING_VERIFICATION`. One team member drafted the key
  with AI assistance. An AI-assisted audit found no discrepancy (`docs/ANSWER_KEY_AUDIT.md`), but a draft and
  an audit from the same kind of process can share a misreading.
- **C04's not-disclosed claim** has had one logged search, not the two independent searches the runbook
  requires.
- **Design choices not yet agreed by the team:** the wording of N01 and X01, the tolerances on N03 and X01,
  the basis labels accepted for C02, and the weights on N02 (`planning/data_validation.md` section 10).
- **Strict basis labels.** The one partial score (E3, N02, repeat 2) is an answer with four correct figures
  and two basis labels the key rejects. Whether an analyst would call that answer wrong is a judgement the
  key makes on the team's behalf.
- Scores are provisional until the key is signed.

## 3. Scoring and the judge

- **The judge is not validated.** It decided the narrative key points on N01 and X01 (18 calls, all passed).
  No human has labelled those answers, so its false-pass rate is unknown. The 18 runs count as correct only
  because the judge passed them; their deterministic outcome is stored alongside.
- **Judge and model under test are the same model** (Gemini 3.8 Flash). Any tendency to favour its own
  output was not measured.
- **Only 18 judge decisions exist, all passes.** Even after human labelling, Cohen's kappa may be undefined
  and a false-pass rate would have little power.
- **Evidence is checked for existence, not support.** Evidence accuracy says the quotes are in the filing. It
  does not say they support the answer. The judge check for that (L5) was not run.
- **Declined answers quote nothing.** 20 of 81 completed answers have no quote and are outside evidence
  accuracy.
- **The scorer has not been hand-audited.** Two code implementations agree with each other on all 104 runs.
  That shows the code matches the specification, not that the specification scores answers as a careful
  person would.
- **Label matching is phrase lists.** A correct value under an unanticipated label would be scored missing.
  The flag for this (`review_label_unmatched`) never fired, which is reassuring but covers only these 81
  answers.
- **The hedging check was a keyword search** followed by reading the matches (`docs/EVALUATION.md`
  section 6). It can miss hedging phrased in other words.

## 4. Experiments

- **E2 is missing.** 1 of 24 Argon runs completed; 23 ended on HTTP 429. This is an availability limit of
  the service, not weak performance by the model: Google's documentation for error 429 says "If the number of
  your requests exceeds the capacity allocated to process requests, then error code 429 is returned", and
  recommends the global endpoint (which we used), retries with truncated exponential backoff, smoother
  traffic or Provisioned Throughput (https://cloud.google.com/vertex-ai/generative-ai/docs/error-code-429).
  Nothing can be said about whether a larger model helps, and the planned model-effect comparison was not
  made. The one completed answer is excluded from every comparison.
- **E0 has one repeat**, so it has no variance estimate.
- **One model, one day.** All runs were on 5 December 2026 with one Flash model. Results may differ on
  another day or after a model update.
- **One retrieval configuration.** k = 8, 1,000-character chunks, 200 overlap, `text-embedding-005`, the
  question as the only query. A different k, chunking or a hybrid search could change the C03 result in
  either direction. The study does not show that retrieval in general loses 16.7 points.
- **The oracle (E4) is not deployable.** A person who knew the answer chose each excerpt. E4 is an upper
  bound for retrieval, not an option to recommend.
- **Three repeats** give a rough view of run-to-run variation, not a distribution. The SD of accuracy is
  computed from three numbers.
- **Temperature and thinking** were left at one setting. Their effect was not studied.
- **E1 had ceiling results** (24 of 24). The questions may be too easy for a full-filing prompt to separate
  good from very good configurations. A benchmark on which everything succeeds has not pushed hard enough.

## 5. Cost and latency

- **Costs are estimates**: token counts multiplied by list prices, not billing data. They have not been
  compared with an invoice.
- **The list prices are verified; the bill is not.** The price sheet matches the official Vertex AI pricing
  page for the global endpoint, read on 5 December 2026 (`docs/COSTS.md` section 3). Actual billing was not
  checked.
- **Promotional prices.** Flash prices apply through 31 December 2026 and double on 1 January 2027. The
  pricing page says the promotion is provided through 50% credits back on net spend, so an invoice may show
  the standard rate with credits applied. This was not checked.
- **Implicit caching** lowered E1's estimated cost by about 45% and depends on request order and timing. The
  no-caching figures are the stable ones.
- **Judge and embedding costs** are outside the per-call figures. The one-time embedding cost for E3 is an
  estimated $0.02 at the verified list price.
- **Latency** was measured from n8n, one call at a time, on one day. It includes network time and says
  nothing about throughput or behaviour under load. E1's slowest call took 196.9 seconds.

## 6. Execution and data

- **Token expiry affected the run.** 151 attempts failed with HTTP 401 and were retried. Retried runs are
  not known to differ from first-attempt runs, but the runs were not made in a randomized order, and
  experiments ran at different times within about an hour.
- **The raw data is a spreadsheet export.** Its integrity rests on the snapshot and its checksums, which were
  computed after export. There is no independent log from Vertex AI.
- **The HTML hashes of the filings differ** from the values recorded on 16 November by 8 bytes per file. The
  likely cause is a script tag served by the SEC; this was not confirmed (`planning/data_validation.md`
  section 8). The text files used in the experiments are hashed and checked on every run.

## 7. Process

- **Heavy AI assistance.** The key, the workflow code, the tests, the data audit, the analysis and the
  written deliverables were drafted with AI tools (`docs/AI_DISCLOSURE.md`). Tests written by the same process
  as the code they test can share its blind spots.
- **Local tests use fakes.** `tests/n8n_sim.js` is not n8n. See `docs/TESTING.md` for what was and was not
  verified on the live system.
- **No fresh-workspace reproduction** by a second person has been done.

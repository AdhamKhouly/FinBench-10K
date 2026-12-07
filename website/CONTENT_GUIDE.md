# FinBench-10K website and presentation: content and visual guide

Everyone editing the site or the presentation follows this file. It replaces the "reading room" direction in
`DESIGN_DIRECTION.md` wherever the two disagree.

## Who is talking, to whom

FinBench-10K is a **graduate student project** (BA808 Generative AI for Business Analytics, Boston University,
Fall 2026; Adham Elkhouly, Ashwin Pillanda Ravindra, Sanjay Kumar, Xiaoquan Dai). The site is the four of us
explaining our own project to our professor and classmates who have never seen it.

- First person plural where it fits: "We wanted to find out…", "We tested…", "We found…", "One thing that
  didn't work…".
- Natural, clear, academically appropriate, not stiff. Short sentences. One idea per paragraph.
- Simple, never childish. Explain a concept once, in plain English, where it first appears; then use it.
- Every heading says what the section is about. A visitor skimming only the headings should get the story.
- No drama, no marketing, no museum language. Banned: "canonical runs", "under the glass", "specimens",
  "the bench", "laboratory", "reading room", "a structure you can read", "from filings to intelligence",
  "unlock", "bridge the gap", "transformative", "revolutionary", "groundbreaking", "cutting-edge",
  "seamless", "delve", "journey", "harness", "empower", "robust", "leverage".
- Don't sound defensive about limits. State them plainly, then say what we'd do about them.

## Terminology (visible text only)

Use the plain wording by default. Keep the technical term where accuracy needs it, and explain it the first
time on each page (a tooltip/`<Term>` or a short clause).

| Avoid in visible text | Say instead |
|---|---|
| Canonical runs | Official test runs |
| No context / E0 | Without the annual report |
| Full filing / E1 | Entire annual report |
| Retrieval / E3 | Automatically selected sections (RAG) |
| Oracle excerpt / E4 | Manually selected section |
| Larger model / E2 | A larger AI model (Gemini 4 Argon) |
| Deterministic scorer | Automated scoring system |
| Abstention accuracy | Knowing when not to answer |
| Wrongly declined / false abstain | Failed to answer an answerable question |
| Correctly declined / correct abstain | Correctly said the answer wasn't in the report |
| Schema-valid | Correct response format |
| Verbatim evidence | Exact quotes from the report |
| Frozen filings | Saved copies of the annual reports |
| Latency | Response time |
| Cost per call | Estimated cost per response |
| Implicit caching | Automatic caching |
| Upper bound | Ideal-case comparison |
| SD across repeats | Variation between attempts |
| Human sign-off | Manual verification |
| HTTP 429 RESOURCE_EXHAUSTED | API usage or capacity limit (the code 429 can appear in detail panels) |
| Filing (alone) | Annual report (say "Form 10-K annual report" when introducing it) |

Experiment names: descriptive name first, ID second. "Entire annual report (E1)". Short form in charts:
"E1 · Entire report". Canonical names:

- **E0** Ask AI without the annual report
- **E1** Give AI the entire annual report
- **E2** Try a larger AI model (not completed: API capacity limit)
- **E3** Give AI only relevant sections (RAG, automatic)
- **E4** Give AI a manually selected section (ideal case, not automatic)

Never rename internal IDs, JSON fields, schema names, outcome codes, file paths or API identifiers. Outcome
codes (CORRECT, PARTIAL, FALSE_ABSTAIN…) may appear in advanced panels next to their plain label.

Standard first-use explanations (adapt freely):

- **Form 10-K / annual report:** a yearly report that US public companies must file with the SEC (the US
  markets regulator). It has the financial statements plus a lot of text: risks, business segments, notes.
- **Token:** a small piece of text an AI model reads or writes, roughly ¾ of a word. More tokens means more
  cost and usually more time.
- **RAG (retrieval-augmented generation):** first search the document for the parts that look relevant, then
  give only those parts to the AI and ask the question.
- **Embedding:** a list of numbers that represents the meaning of a piece of text, so a computer can measure
  which passages are "close" to a question.
- **Chunk:** one small piece of the report (here 1,000 characters, overlapping the next by 200).
- **JSON:** a structured text format; we asked the model to answer in a fixed JSON layout so a program could
  check it.
- **GAAP / non-GAAP:** GAAP are the official US accounting rules. A non-GAAP figure (like Nike's EBIT) is one
  the company calculates its own way, outside those rules.
- **Temperature:** a model setting for how much its answers vary. We left it at the default on purpose,
  because we wanted to see variation between attempts.
- **Caching:** when the same long text is sent again, the provider can reuse it and charge less for it.
- **Median / p90:** the middle response time, and the time 90% of responses were faster than.
- **n8n:** an open-source tool for building automated workflows by connecting boxes (nodes) on a canvas.
- **Vertex AI:** Google Cloud's service for calling AI models such as Gemini.

## The facts (source of truth: `src/data/metrics.json`, `docs/FINDINGS.md`)

Never type a computed number into a component if it can be read from `src/data/`. The values below are for
writing prose and checking; code reads the data files.

- 2 companies (Costco and Nike), their fiscal 2026 Form 10-K annual reports from SEC EDGAR.
- Why these two (documented in the report): a retailer and a consumer-brand company with different
  fiscal year-ends and different reporting habits, and reports recent enough that the model was unlikely to
  have seen them in training (E0 tests this). Do not invent other reasons.
- **8 unique questions** (4 Costco, 3 Nike, 1 needing both). 7 answerable; C04 asks for something Costco
  doesn't disclose, so the right answer is to decline.
- **5 experiments** (E0–E4). One model for E0, E1, E3, E4: Gemini 3.8 Flash on Vertex AI.
- **104 planned tests** = E0 asked once per question (8) + E1–E4 three times each (4 × 24).
  These are repeats of 8 questions, **not 104 different questions**.
- **81 completed tests overall** = 80 Gemini 3.8 Flash runs + 1 Gemini 4 Argon run. **The main comparison uses
  the 80 Flash runs.** 23 Argon runs ended with an API capacity error (no answer).
- Accuracy: E0 1/8 (12.5%) · E1 24/24 (100%) · E3 20/24 (83.3%) · E4 24/24 (100%). Always show the
  denominator next to a percentage.
- E0: declined all 8; correct only for C04. It invented no figures.
- E3 vs E1: 95% fewer input tokens, about 81% lower estimated cost per response, 35% lower median response
  time; gave up 4 of 24 (16.7 points).
- E3's 4 misses: C03 ×3 (the search never returned Costco's segment table, so the model said it couldn't
  find the figure and declined; it did not guess) and N02 ×1 (all numbers right, but in one attempt two lines
  were labelled non-GAAP instead of GAAP; scored partially correct, 0.6).
- E4 matched E1 at the lowest cost, but a person picked the passage knowing where the answer was: an
  ideal-case comparison, not something you could deploy.
- E2: 1 of 24 runs returned an answer; 23 hit Google's capacity limit. Excluded from every comparison because
  one answer isn't a sample. It says nothing about whether a larger model is better.
- Costs are **estimates** (tokens × list price), not invoices. Total ≈ $1.34 for 81 calls + ≈ $0.08 judge.
- Results are **provisional**: the answer key has not yet had manual verification by a second person, and
  the AI judge (used for 18 narrative checks) wasn't checked against human labels.

### Integrity note: "confident errors" and the N02 partial answer

Our scoring has a class `CONFIDENT_ERROR`: the model said the question was answerable and scored 0 on the
numbers (or wrong company/period), or answered an unanswerable question. **There were 0 confident errors.**
The N02 attempt is a different class, `PARTIAL` (score 0.6): right numbers, wrong accounting label on two
lines. So "no confident errors" is true under our definition, but **do not** say "the model was never wrong",
"never by guessing" or "every miss was a refusal". Say it like this: "No answer stated a wrong figure. The
misses were three refusals (C03) and one answer with the right numbers but the wrong accounting label (N02),
which we scored as partially correct." Wherever the confident-error metric is shown, add that partial
answers are counted separately.

Keep these outcomes visibly distinct everywhere (label + icon/pattern, not colour alone): correct ·
correctly said the answer wasn't there · partially correct · failed to answer an answerable question ·
confident error (none occurred) · no answer because the API request failed.

## Page purposes (routes stay the same)

| Nav label | Route | Purpose |
|---|---|---|
| Overview | `/` | The whole story in order: what, why, data, tests, how built, findings, what went wrong, next steps |
| Our Data | `/filings` | The two reports, how we prepared them, the 8 questions and categories |
| Experiments | `/experiments` | The five experiments, how much text each sends, recorded answers compared |
| Results | `/results` | "What did we find?": accuracy, cost, speed first; detailed metrics in expandable panels |
| How It Works | `/methodology` | "How we built the benchmark": pipeline, n8n, Vertex AI, Sheets, RAG, scoring |
| Presentation | `/presentation` | The narrated slide deck |
| Project Files | `/resources` | Report, memo, slides, workflow exports, data files, credits |

Each page links onward; don't paste large blocks of another page's content.

## Visual direction: a modern university AI and financial-analytics project

Move away from antique ledgers, archives, libraries, lamplight and museum framing.

- **Feel:** a well-made research project site from a good analytics programme: clean, calm, confident,
  data-forward. Not a SaaS landing page, not a startup pitch, not a museum.
- **Colour:** cool, restrained neutrals; one accent for interaction/AI flow; amber only as a "highlighter" on
  report text; green = correct, red = wrong/missing (always paired with text/icon).
- **Type:** a modern sans for headings and body, a mono for figures/JSON. Headings in sentence case.
- **Imagery:** real, relevant, modern: report page previews rendered from our saved reports, company context
  (Costco warehouse retail, Nike/sportswear) without suggesting endorsement, finance/analytics settings,
  data flows. No robots, glowing brains, handshakes, or people pointing at screens. No filler images.
- **3D/animation:** only where it explains something (document stack → chunks → embeddings → model →
  answer). Respect `prefers-reduced-motion`; offer pause where something loops.
- Label illustrations as **Illustration** and recorded data as **Recorded data** / **Measured**.
- Displayed model answers come from our recorded runs, never live requests. Say so on the page.

## Accessibility checklist

Keyboard reachable controls, visible focus, contrast ≥ 4.5:1 for text, readable sizes (≥16px body), every
chart has a text summary and a table alternative, no meaning by colour alone, captions/transcripts for all
narration, reduced-motion stills, mobile layouts at 375px without sideways scroll.

## Shared components for explanations

- `<Term k="rag">RAG</Term>` (`src/components/Term.tsx`): inline tooltip with the plain-English explanation from
  `src/lib/glossary.ts` (keys: 10-K, token, rag, embedding, chunk, json, gaap, non-gaap, ebit, temperature,
  caching, median, p90, response-format, exact-quotes, answer-key, ai-judge, n8n, vertex-ai, fiscal-year,
  ideal-case, capacity-limit, provisional). Use it at a term's first appearance on a page; add new keys to
  the glossary rather than writing one-off text.
- `<Advanced title="…" hint="…">…</Advanced>` (`src/components/Advanced.tsx`): expandable panel for secondary
  metrics, implementation detail and definitions.
- `<OutcomeBadge outcome="FALSE_ABSTAIN" />` (`src/components/OutcomeBadge.tsx`): icon + plain label for a
  scoring outcome (never colour alone). Labels live in `OUTCOME_LABEL` in `src/lib/data.ts`.
- `<Chip kind="measured" | "illustration" />` (`src/components/ds.tsx`) for provenance.

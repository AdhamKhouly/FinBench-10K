# Concept audit

Test applied: could someone who has never seen a company filing, an AI model or a benchmark follow each
slide in order? For every technical term, this table records where the previous deck first **used** it,
where it first **explained** it, and what was changed. "Never" means the old deck used the term without
explaining it anywhere. Slide numbers are the same before and after (18 slides, same order).

Where an explanation lives: one short line on the slide (body, card line or footnote), and the narration.
Each slide in `deck.json` also carries an optional `glossary` list with the same plain-words definitions,
for the website or a handout. The PowerPoint does not draw that list; it draws the on-slide lines below.

## Terms

| # | Term | Old: first used | Old: first explained | Now: used / explained | Fix made |
|---|---|---|---|---|---|
| 1 | Total revenue | 1 | Never | 1 / 1 | Narration: "all the money the company took in". Slide 2 card repeats it. |
| 2 | Fiscal 2026, fiscal year | 1 | Never | 1 / 1 | Narration: "simply Costco's financial year". Source line on slide 1 gives the end date. |
| 3 | AI model, language model | 1 ("AI model"), 7 ("language model") | Never | 1 / 1 | Narration: "the kind of software behind chatbots". Slide 7 now says "AI language model". |
| 4 | 10-K | 1 (project name, "Form 10-K") | 3 | 1 / 1 (glossed), 3 (full) | Slide 1 source line now reads "annual report (Form 10-K)". Slides 1 and 2 say "annual report" until slide 3 explains the name. |
| 5 | Filing | 2 | Never | 3 / 3 | Slide 2 says "annual report". Slide 3: "file with (send to)" and "we call it the filing". |
| 6 | Net sales (versus revenue) | 2 | 2 (card only) | 2 / 2 | Narration now says it too: "revenue without the membership fees". |
| 7 | Segment | 2 | Never | Not used | Replaced by "United States only" (2), "US revenue" (8, 14) and "sales-by-region table" (14). |
| 8 | Confident wrong answer | 2 | Never | 2 / 2 | Narration: "a wrong answer given with confidence". |
| 9 | SEC | 3 | 3 (name spelled out, role not given) | 3 / 3 | "the SEC, the markets regulator"; narration gives the full name and says "the regulator". |
| 10 | Public company | 3 | Never | 3 / 3 | "Every company whose shares trade on the US stock market". |
| 11 | Token | 3 | 3 | 3 / 3 | Kept, shortened: "a piece of a word, about four characters". |
| 12 | Experiment labels E0 to E4 | 4 (kicker "E0") | 9 | 4 / 4 (self-describing), 9 (all five) | Kickers on 4, 5, 6, 15, 16 now read "Experiment E0 · No document given" and so on. Slide 9 narration: "You'll see these labels on the charts." |
| 13 | Context | 4 | Never | 4 / 4 | Body line and narration: "the text we hand the model along with the question". |
| 14 | Trained, training | 4 | Never | 4 / 4 | Narration: "a model learns from a huge pile of text, gathered up to a certain date". |
| 15 | Decline | 4 | 4 (clear from the quote) | 4 / 4 | Kept. |
| 16 | Repeat | 5 ("every repeat") | 8 | 5 / 5 | Slide 5: "8 questions, each asked 3 times". Slide 8 label: "times we asked each question". |
| 17 | Input tokens | 5 | Never | 5 / 5 | Now "tokens sent" everywhere on slides and charts. |
| 18 | Call ("per call") | 5 | Never | Not used | Now "per question" or "per question asked" on slides 5, 6, 13, 15, 17, 18 and the chart titles. |
| 19 | Mean | 5 | Never | Not used | Now "on average". |
| 20 | Median | 5 | Never | 5 / 5, again 13 | "typical wait for an answer (the median)". Slide 13 footnote: "half the answers came back faster". |
| 21 | Estimated cost | 5 | 13 (footnote) | 5 / 5 | Every cost on slides and in narration is called "estimated". Slide 13 narration: "an estimate, based on published prices". |
| 22 | Retrieval, RAG | 6 | 6 (only the expansion "retrieval-augmented generation") | 6 / 6 | Index-card picture in narration. Footnote: "look it up, then answer". |
| 23 | Chunk | 6 | 6 (partly) | 6 / 6 | "short passages of about 1,000 characters"; narration: "we call those cards chunks". |
| 24 | Embedding | 6 ("Embedding model: text-embedding-005") | Never | 6 / 6 | Narration: "turns every chunk into a list of numbers that captures what it's about. That's called an embedding." Footnote says the same. Model name removed from the slide. |
| 25 | Similarity | 6 | Never | Not used | Now "closest in meaning" (slides 6, 9, 10). |
| 26 | Evidence | 7 | 11 | 7 / 7 | Narration: "can the model quote the lines in the filing that back it up?" New caption under each of the four measures. |
| 27 | Benchmark | 8 | Never | 8 / 8 | Kicker: "our fixed set of test questions". Narration: "every setup sits the same exam". |
| 28 | GAAP, non-GAAP | 8 (table) | 11 | 8 / 8 | Definition moved to slide 8 (line under the table and narration). Slides 11 and 14 repeat it in plain words. |
| 29 | EBIT | 8 | Never | 8 / 8 | "Nike's EBIT (profit before interest and tax)" on slide 8 and in the slide 11 footnote. |
| 30 | Reconciliation | 8 | Never | Not used | Now "rebuilt step by step from net income" (8) and "step by step" (14). |
| 31 | Run | 9 | Never | 9 / 9 | Body and narration: "A run is one question asked once". |
| 32 | Prompt | 9 | Never | Not used | Now "instructions". |
| 33 | Gemini (Flash, Argon) | 9 | Never | 9 / 9 | Body line: "Google's Gemini: the fast Flash version in four experiments, the larger Argon in E2". |
| 34 | Oracle | 9 | 9 (brief) | 9 / 9, again 15 | Narration on 9 and 15 and the caveat on 15: "an open-book test with the page already bookmarked". |
| 35 | Pipeline | 10 | Never | 10 / 10 | "an assembly line of automatic steps". |
| 36 | n8n, workflow | 10 | Only in speaker notes | 10 / 10 | Body and narration: "a tool for chaining automatic steps together". |
| 37 | Vertex AI | 10 | Only in speaker notes | 10 / 10 | Box text: "Google's cloud service runs the Gemini model". Narration: "a cloud service called Vertex AI". |
| 38 | Frozen, checksummed | 10 | Never | 10 / 10 | "saved once and never changed". "Checksummed" removed. |
| 39 | Answer key | 10 | Never | 10 / 10 | "each with a right answer on file (the answer key)". |
| 40 | Structured answer, JSON | 10 | Never | 10 / 10 | "A fixed form (a format called JSON)"; narration: "so a program can read it". JSON removed from slide 11. |
| 41 | Basis | 10 | 11 | 11 / 11 | Slide 10 says "type of figure". Slide 11 card: "Basis (type of figure)". |
| 42 | Deterministic scorer | 10 | Never | Not used | Now "plain code". |
| 43 | Judge, LLM judge | 10 | 11 (narration only) | 10 / 10 | "A second AI model, the judge". "LLM judge" on slides 11 and 17 is now "AI judge". |
| 44 | Narrative points | 10 | Never | Not used | Now "points made in words". |
| 45 | Evidence quote, verbatim | 11 | 11 | 11 / 11 | Reworded: "Is the passage it quotes really in the filing, word for word?" |
| 46 | Abstention | 11 | 11 | 11 / 11 | Card title "Abstention (declining)"; narration: "That's called abstaining." |
| 47 | Confident error | 12 | Never | 12 / 12 | Body line and narration: "a wrong answer delivered as if it were right". |
| 48 | Completed run | 12 | Never | 12 / 12 | Narration: "every run that finished". Axis title reworded. |
| 49 | p90 | 13 | 13 (footnote only) | 13 / 13 | Narration: "nine in ten answers came back faster than that". Legend reads "Slow (p90)". |
| 50 | Latency | Not used on slides | n/a | Not used | The deck says "response time" and "wait". No change needed. |
| 51 | MD&A, basis of presentation | 14 (data for the website) | Never | Not used | Now "Management's sales commentary", "How the accounts are prepared". |
| 52 | Upper bound | 15 | Never | 15 / 15 | "a best case (an upper bound)"; narration: "an upper bound, a best case". |
| 53 | Deploy | 15 | Never | Not used | Now "run for real". |
| 54 | HTTP 429 | 16 | 16 | 16 / 16 | "Error 429 means too many requests: the cloud service had no capacity for us." Stated as a limit of the service, not a finding about the model. |
| 55 | Recall | 18 (reveal label) | Never | Not used | Now "check it finds the passage". |

**Fixes made: 49 of the 55 terms.** Of those, 43 were cases where the term was used before it was
explained or was never explained, and 6 were explanations that existed but were themselves jargon or were
only on the slide and not spoken (rows 6, 9, 22, 23, 34, 49). Six rows needed no change or only a trim
(11, 15, 45, 46, 50, 54).

## Left as they are, on purpose

- **Accounting names inside the question list (slide 8, slide 14):** "gross margin %", "operating income",
  "net income". These name what each question asks for. The narration tells the viewer that some questions
  "depend on accounting labels" and the speaker notes say nobody needs the terms. Explaining each would add
  three definitions to a slide that already carries a table. A viewer can follow the story without them.
- **Question types "Extraction", "Disclosure", "Cross-company":** ordinary words used as category labels.
- **"RESOURCE_EXHAUSTED"** was removed from the slide 16 text; "HTTP 429" survives only in the glossary data.
- **The model's own reply on slide 4** uses the word "context". It is a quotation, and the same slide
  defines the word.

## Narration rules checked

| Slide | Words | Numbers spoken |
|---|---|---|
| 1 | 89 | fiscal 2026; 303 billion dollars |
| 2 | 88 | none |
| 3 | 97 | four characters; 54 thousand tokens |
| 4 | 102 | eight questions |
| 5 | 91 | three times; 77 thousand tokens; three and a half cents |
| 6 | 99 | eight chunks; a twentieth |
| 7 | 86 | four ways; four things |
| 8 | 108 | two filings; eight questions; three times |
| 9 | 91 | eight chunks; 104 runs |
| 10 | 103 | none |
| 11 | 103 | six things |
| 12 | 80 | one in eight; 83 percent |
| 13 | 92 | 95 percent; a fifth; nine in ten |
| 14 | 96 | two questions; three times |
| 15 | 95 | 24 out of 24 |
| 16 | 101 | 24 runs; one; 23 |
| 17 | 91 | a fifth; eight; eighty |
| 18 | 76 | five times |

All 18 narrations are between 55 and 120 words and speak at most three quantities. Experiment labels
(E0 to E4), the error code 429, "10-K" and "p90" are names, not counted as quantities. The exact figures
stay on the slides.

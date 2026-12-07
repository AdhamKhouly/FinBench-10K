# Concept audit

Test applied: could someone who has never seen an annual report, an AI evaluation or RAG follow the deck in
order? For each technical term, this table records the slide where it is first used and where it is first
explained (in the visible slide text, the narration, or both), using the plain wording from
`../website/CONTENT_GUIDE.md`. Revision of 6 December 2026: the deck was rewritten from 18 to 15 slides in a
new order, so this table replaces the earlier one rather than comparing with it. A 16th slide, "How we did
the project, step by step", was then added as slide 7; later slide numbers below moved up by one.

Where an explanation lives: one short line on the slide (body, card line or note) and the narration. Slides
1 to 13 also carry a `glossary` list in `deck.json` with the same definitions; the website shows it under
the slide. The PowerPoint draws the on-slide lines, not the glossary.

| # | Term | First used | First explained | How |
|---|---|---|---|---|
| 1 | Annual report / Form 10-K | 1 | 1 (glossary), 3 (slide and narration) | "The yearly report a US public company must file with the SEC" |
| 2 | Total revenue | 1 | 1 | Glossary; slide 2 card: "Everything Costco took in" |
| 3 | Fiscal 2026 | 1 | 1 | Glossary: the company's own financial year; slide 1 gives the end date |
| 4 | AI model | 1 | 1 | Glossary: the software behind chatbots; Gemini named |
| 5 | Net sales | 2 | 2 | "Leaves out membership fees", on the card and in the narration |
| 6 | GAAP / non-GAAP | 2 | 2 | Narration: "outside the official accounting rules, GAAP"; glossary |
| 7 | EBIT | 2 | 2 | "Earnings before interest and taxes", a figure Nike calculates its own way |
| 8 | SEC | 3 | 3 | "the markets regulator" |
| 9 | Token | 3 | 3 | "roughly three quarters of a word"; on-slide note and narration |
| 10 | Training (model memory) | 3 | 3 | "unlikely to have seen them in training"; glossary |
| 11 | Answer key | 4 | 4 | Glossary; slide 8: "the answer key is kept apart" |
| 12 | Test / repeat | 4 | 4 | "104 planned tests are repeats of these 8 questions"; unit chart |
| 13 | Unanswerable question (decline) | 4 | 4 | "C04 doesn't: the right answer is to say so" |
| 14 | Context | 5 | 5 | "the text we give the AI along with the question" |
| 15 | E0 to E4 | 5 | 5 | Descriptive name first, ID second, on every slide |
| 16 | Gemini Flash / Argon | 5 | 5 | Glossary: the faster model we used; a larger one |
| 17 | Ideal case (manually selected section) | 5 | 5 | "a person picked the passage knowing where the answer was" |
| 18 | RAG | 5 | 6 | Slide 5 says "we'll explain it next"; slide 6: "search first, then answer" |
| 19 | Chunk | 6 | 6 | "small pieces, about a thousand characters each" |
| 20 | Embedding | 6 | 6 | "a list of numbers that captures its meaning" |
| 20a | SEC EDGAR | 7 | 7 | Glossary: the SEC's public website for company reports |
| 20b | Fingerprint (SHA-256) | 7 | 7 | Narration: "a fingerprint that proves the text never changed"; glossary |
| 20c | Git commit | 7 | 7 | Glossary: a saved, labelled snapshot of the project's files |
| 21 | n8n | 7 | 8 | Named in step 6 on slide 7; slide 8: "a tool where you build automated workflows by connecting boxes on a canvas" |
| 22 | Vertex AI | 8 | 8 | "Google Cloud's AI service" |
| 23 | JSON / correct format | 8 | 8, 9 | Glossary on 8; slide 9: "valid JSON that code can read" |
| 24 | Google Sheets row | 8 | 8 | "one row per answer, with its tokens and response time" |
| 25 | Automated scoring system | 9 | 9 | "plain code" that compares each field with the answer key |
| 26 | Accounting basis | 9 | 9 | "does the figure follow the official rules, GAAP, or is it the company's own measure?" |
| 27 | Exact quotes | 9 | 9 | "quotes really appear in the report, word for word" |
| 28 | AI judge | 9 | 9 | "a second AI, as a judge, for 18 checks of points made in words" |
| 29 | Accuracy | 10 | 10 | Glossary; "correct includes correctly saying the answer isn't in the report" |
| 30 | Confident error | 10 | 10 | Shown as "answers stated a wrong figure"; glossary gives our definition |
| 31 | Partially correct | 10 | 10, 12 | "right numbers, wrong label", counted separately (0.6) |
| 32 | Estimated cost | 11 | 11 | "estimates, from Google's list prices, not invoices" |
| 33 | Median / p90 | 11 | 11 | Glossary and panel note: the middle time; the time 90% of responses beat |
| 34 | Caching | 11 | 11 | Glossary; speaker notes mention E1's cache discount |
| 35 | Retrieval miss | 12 | 12 | "none of them held the table broken down by region" |
| 36 | Failed to answer an answerable question | 10 | 12 | Accuracy slide legend; slide 12 explains the C03 refusals |
| 37 | API capacity limit (429) | 5 | 13 | Slide 5: "capacity limit"; slide 13: "the service had no room for our requests" |
| 38 | Access token (401) | 13 | 13 | "a kind of short-lived password", not a text token |
| 39 | Manual verification / provisional | 10 (footer) | 15 | "hasn't had manual verification by a second person yet" |

Terms deliberately not used in visible text: "canonical", "oracle", "frozen filings", "abstention",
"latency", "schema-valid", "deterministic scorer", "upper bound". The internal IDs (E0 to E4, C01 to X01,
WF-A to WF-C) stay because the charts and files use them, always next to a plain name.

Known gaps: the accounting names inside the question list on slide 4 (gross margin, net income) are not
defined. The "What makes it tricky" column says why each question is hard instead.

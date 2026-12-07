# Concept audit

Test applied: could someone who has never seen an annual report, an AI evaluation or RAG follow the 13-slide
talk in order? For each technical term, this table records the main slide where it is first used and where
it is first explained (on the slide, in the narration, or both). Revision of 7 December 2026, for the
13 main slides; it replaces the earlier tables. Technical terms that appear only on backup slides (n8n,
embedding, cosine similarity, chunk, JSON, settings names) are explained on those slides and in
`docs/GLOSSARY.md`.

| # | Term | First used | First explained | How |
|---|---|---|---|---|
| 1 | Annual report / Form 10-K | 1 | 1, 3 | Slide 1: "Costco's annual report (Form 10-K)"; slide 3: from the SEC's public website |
| 2 | Total revenue vs net sales | 1 | 1 | Narration: net sales "leaves out membership fees"; slide 2 cards |
| 3 | Fiscal 2026 | 1 | 1 | Slide 1 gives the year-end date |
| 4 | Operating income / EBIT | 2 | 2 | Card: "Earnings before interest and taxes" |
| 5 | GAAP / non-GAAP | 2 | 2 | Card: "non-GAAP: Nike's own measure"; speaker notes explain GAAP as the official accounting rules |
| 6 | Reference answer (answer key) | 3 | 3 | "For every question we wrote down the correct answer, its unit and its accounting label" |
| 7 | Test / repeat | 3 | 3 | "104 planned tests are repeats of these 8 questions"; unit chart |
| 8 | Unanswerable question | 3 | 3 | "the right answer is to say it isn't there" |
| 9 | Context | 4 | 4 | Open-book exam: "what changes is the book" |
| 10 | E0 to E4 | 4 | 4 | One plain name per card: no book, whole book, bigger model, someone searches for you, someone hands you the page |
| 11 | RAG | 4 | 4 | "someone searches the book for you"; "short for retrieval-augmented generation" |
| 12 | Oracle / hand-picked section | 4 | 4 | "That isn't another AI model. It's us, picking the right section by hand" |
| 13 | Gemini 3.8 Flash / Gemini 4 Argon | 4 | 4 | The model under test and "a larger model" |
| 14 | Accounting basis / label | 5 | 5 | Check card: official rules or the company's own measure |
| 15 | AI judge | 5 | 5 | "a second AI call acted as a judge" for written explanations |
| 16 | Declined / refusal | 6 | 6 | "it simply declined. It didn't make numbers up" |
| 17 | Confident error | 6 | 6 | "no answer stated a wrong figure with confidence" |
| 18 | Search miss vs reading error | 7 | 7 | "That's a search problem" / "That's a reading problem" |
| 19 | Capacity limit (error 429) | 8 | 8 | "the service was simply full"; "a failed request isn't a wrong answer" |
| 20 | Token | 9 | 9 | Slide and narration: "the small pieces of text that AI models read, and charge for" |
| 21 | Estimated cost | 9 | 9 | "estimates from Google's list prices, not bills" |
| 22 | Median response time / p90 | 9 | 9 | Narration: "the typical wait"; notes: middle value and the slower answers |
| 23 | Trade-off / cost per test | 10 | 10 | Three cards side by side; "the cheapest option isn't automatically the best one" |
| 24 | Search setting (passages) | 12 | 12 | "8 passages of 1,000 characters" |

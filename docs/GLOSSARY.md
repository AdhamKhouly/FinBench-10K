# Glossary

Plain-English explanations of the technical terms used in this project. Each document also explains a term
the first time it uses it; this page collects them in one place.

## AI and search terms

| Term | What it means |
|---|---|
| **RAG (retrieval-augmented generation)** | First search a document for the parts that look relevant, then give only those parts to the AI with the question. Our experiment E3. |
| **Chunk (passage)** | One small piece of a report. We cut each report into pieces of at most 1,000 characters, about a paragraph. |
| **Overlap** | The end of one chunk is repeated at the start of the next (up to 200 characters), so a sentence that falls on a cut is still whole in one chunk. |
| **Embedding** | A list of numbers (768 for our model) that represents what a piece of text means. Texts about similar things get similar lists, even if they use different words. |
| **Embedding model** | The AI model that turns text into an embedding. We used Google's `text-embedding-005`. |
| **Cosine similarity** | A score for how close two embeddings are in meaning. Think of each list of numbers as an arrow: the score measures whether the two arrows point the same way. 1 means the same direction (very similar meaning), 0 means unrelated. To compute it, scale both lists to length 1, multiply them number by number and add up the results. |
| **Similarity score** | The cosine similarity between a question and one chunk. The saved scores of our kept chunks range from 0.63 to 0.81. |
| **Ranking** | Sorting all chunks from the highest similarity score to the lowest. |
| **top_k** | How many of the highest-ranked chunks we keep. We used 8 per company. |
| **BM25** | A keyword search that scores chunks by how often they contain the question's words. Our WF-A can use it instead of embeddings, but we did not. |
| **Token** | A small piece of text an AI model reads or writes, about three quarters of a word. Models charge per token. |
| **Input / output / thinking tokens** | Tokens the model reads (the prompt), writes (the answer) and uses for its step-by-step reasoning before answering. |
| **Prompt** | Everything sent to the model in one request: our fixed instructions, the context (report text) and the question. |
| **Context** | The report text included in the prompt: none (E0), the whole report (E1, E2), the RAG chunks (E3) or a hand-picked excerpt (E4). |
| **Oracle context (hand-picked excerpt)** | The exact section with the answer, chosen by us. Used in E4 to show the best possible case. |
| **Temperature** | A model setting for how much answers vary between attempts. We did not send one, so the model's default applied. |
| **Thinking level** | How much step-by-step reasoning Gemini may do before answering. We used `MEDIUM`. |
| **AI judge** | A second AI call that checks written explanations against the points in our answer key. Used only for N01 and X01. |
| **Abstain / decline** | The model says the answer is not in the text instead of giving a number. Correct for C04; a miss for questions that do have an answer. |

## Data and finance terms

| Term | What it means |
|---|---|
| **10-K** | The annual report every US public company files with the SEC. |
| **SEC / EDGAR** | The SEC is the US markets regulator; EDGAR is its free public website of company filings. |
| **Accession number** | The unique ID the SEC gives each filing, so anyone can find the exact same document. |
| **XBRL** | Machine-readable tags inside a filing that label each reported number. We used the SEC's XBRL data to double-check our answer key. |
| **GAAP / non-GAAP** | GAAP are the official US accounting rules. A non-GAAP figure is calculated the company's own way, such as Nike's EBIT. |
| **EBIT** | Earnings before interest and taxes. |
| **Segment** | A part of a business reported separately, such as Costco's United States operations. |
| **Answer key** | Our list of correct answers: value, unit, accounting basis and the exact lines of the report that prove it. |

## Tool and workflow terms

| Term | What it means |
|---|---|
| **n8n** | An open-source tool for building automated workflows by connecting boxes (nodes) on a canvas. |
| **Node** | One box in an n8n workflow that does one job, such as loading a file or calling Vertex AI. |
| **Vertex AI** | Google Cloud's service for calling AI models such as Gemini. |
| **API** | The way one program sends requests to another over the internet. n8n calls Vertex AI's API. |
| **Access token / bearer token** | A temporary password-like string that proves to Google who is making a request. Ours came from `gcloud auth print-access-token` and lasted about an hour. |
| **HTTP 401 / 429 / 503** | Error codes from a web service. 401: the token was not accepted (ours had expired). 429: the service had no capacity left. 503: the service was briefly unavailable. |
| **JSON** | A structured text format that programs can read. Every answer had to follow a fixed JSON layout so our code could check it. |
| **Schema** | The rules for that JSON layout: which fields must be present and what type each one is. |
| **Run ID** | The unique name of one planned test, for example `E3\|gemini-3.8-flash\|C03\|r2\|…`. It records the experiment, model, question, repeat, versions, settings and commit. |
| **Dry run** | A preview: WF-B builds and shows the plan but sends nothing to the model, so it costs nothing. |
| **Git commit / pinned commit** | A saved version of the repository with a unique ID. Our workflows load their files from commit `d4db9b4`, so every test used exactly the same files. |
| **SHA-256 fingerprint (hash)** | A 64-character code calculated from a file. Change one character and the code changes completely, so matching codes prove two copies are identical. |
| **Canonical run** | Our final cleaned results keep one record per planned test; these are called canonical runs in the data files. |

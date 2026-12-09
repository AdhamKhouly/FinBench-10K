# How the team worked, and where AI tools helped

This project studies AI models, and the team also used an AI coding assistant while building it. This page
separates the two and states what the team did.

## 1. What the team did

- Chose the project, the two companies and the research question, and agreed the experimental design: five
  context setups, eight question types, three repeats.
- Set up the Google Cloud project, the n8n instance, the credentials and the shared results spreadsheet.
- Ran the three workflows on the live system on 5 December 2026, including refreshing the access token after
  it expired mid-run and restarting so that only unfinished runs were repeated.
- Decided to stop the larger-model arm (E2) after the HTTP 429 errors instead of substituting another model,
  and to report it separately.
- Directed the AI assistant throughout and decided what to keep, change or discard.

## 2. AI as the subject of the study

| System | Role |
|---|---|
| Gemini 3.8 Flash (Vertex AI) | Model under test in E0, E1, E3 and E4 |
| Gemini 4 Argon (Vertex AI) | Model under test in E2 (1 of 24 runs completed) |
| Gemini 3.8 Flash (Vertex AI) | LLM judge for the narrative key points on N01 and X01 (18 calls) |
| `text-embedding-005` (Vertex AI) | Embedding model for retrieval in E3 |

These models produced the answers and verdicts that the benchmark measures. Their outputs are data, saved
unedited in `results/raw/`.

## 3. AI as an assistant to the team

The team used Claude (Anthropic) through Claude Code as a drafting and coding assistant, working to the
team's design and instructions. It helped draft the planning documents, the questions and answer key, the
prompts and schemas, the workflow code, the tools and tests, the analysis scripts, the documentation, the
report, the slides and the website. The pricing check of 5 December 2026 was made through an automated fetch
of the public pricing pages.

Two details worth knowing:

- The answer key was drafted from the frozen filings and then audited by script against the filing text, the
  SEC HTML and the XBRL facts ([ANSWER_KEY_AUDIT.md](ANSWER_KEY_AUDIT.md)).
- The presentation narration is a synthetic text-to-speech voice, not a recording of a team member.

## 4. Safeguards and known risks

- **Independent checks.** The n8n scorer is compared with a separate Python reference scorer on 55 cases and
  on all 104 scored runs, and every figure we quote is taken from `results/final/metrics.json`.
- **Shared blind spots.** The key, the scorer and the tests were produced in the same way of working, so a
  misreading of a filing could pass the cross-checks. The human-validation kit in `labels/` exists for that
  reason and has not been filled in yet.
- **Nothing fabricated on behalf of people.** No human label, signature or operator detail in this repository
  was written by an AI tool.

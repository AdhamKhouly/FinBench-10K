# Chat assistant

The "Ask about the study" box on every page except the presentation.

## How a message is answered

1. **Deterministic layer first** (`src/lib/chat/engine.ts`). It recognises questions about the study (accuracy,
   cost, tokens or speed of an experiment, comparisons, the eight questions and their expected answers, Argon,
   the workflows, scoring, limitations, the team) and answers from `src/data/metrics.json` with fixed templates.
   It also refuses investment advice and attempts to change its instructions. This runs in the browser, and
   again on the server.
2. **AI fallback** (`src/app/api/chat/route.ts`). Only a message the first layer cannot place goes to
   OpenRouter, with a fact sheet built from `metrics.json`, temperature 0 and at most 400 output tokens.
3. **Deterministic check of the AI's reply.** Every figure in it must appear in the fact sheet or in the
   question. If one does not, the reply is withheld.

Each answer is labelled: "From the study data", "AI answer, figures checked", or why there was no answer.

## Setup

Set `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` as environment variables (see `.env.example`). The key stays
on the server. Without them the deterministic layer still works and the box says the AI fallback is off.

Limits: 8 AI calls per minute and 40 per day per visitor, 300 per day in total (per server instance, so
best effort). Set a credit limit on the OpenRouter key as the real spending cap. Messages are not stored.

## Tests

`npm run test:data` (deterministic layer and reply check) and `tests/e2e/chat.spec.ts` (the box in five
browsers, with the API mocked: the tests never call OpenRouter).

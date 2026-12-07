# Chat assistant

The "Ask about the study" box on every page except the presentation.

## How a message is answered

1. **Deterministic layer first** (`src/lib/chat/engine.ts`). It recognises questions about the study (accuracy,
   cost, tokens or speed of an experiment, comparisons, the eight questions and their expected answers, Argon,
   the workflows, scoring, limitations, the team) and answers from `src/data/metrics.json` with fixed templates.
   It also refuses investment advice and attempts to change its instructions. This runs in the browser, and
   again on the server.
2. **AI fallback, free models only** (`src/app/api/chat/route.ts`, `src/lib/chat/models.ts`). Only a message
   the first layer cannot place goes to OpenRouter, with a fact sheet built from `metrics.json`, temperature 0
   and a short answer. Models are tried in this order, moving on when one is rate-limited,
   unavailable or slow (a rate-limited model is skipped for a minute, and the free
   router gets a second try):
   1. `google/gemma-4-31b-it:free`
   2. `google/gemma-4-26b-a4b-it:free`
   3. `openrouter/free`

   Paid models are blocked four ways: the id must end in `:free` (or be `openrouter/free`); OpenRouter's
   public model list must show every price as zero; each request sets `max_price` to zero so OpenRouter
   cannot route it to a paid endpoint; and the model that actually answered must also be free, or the reply
   is dropped. If no free model answers, the box stays in offline mode and keeps answering from the data.
3. **Deterministic check of the AI's reply.** Every figure in it must appear in the fact sheet or in the
   question. If one does not, the reply is withheld.

Each answer is labelled: "From the study data", "AI answer, figures checked", or why there was no answer.

## Setup

Set `OPENROUTER_API_KEY` as an environment variable (see `.env.example`). The key stays on the server.
`OPENROUTER_MODELS` can replace the model list; non-free ids are ignored. Without a key the deterministic
layer still works and the box says the AI fallback is off.

Limits: 8 AI calls per minute and 40 per day per visitor, 300 per day in total (per server instance, so
best effort). Only free models are used; a zero credit limit on the key is a further safeguard. Messages are not stored.

## Tests

`npm run test:data` (deterministic layer and reply check) and `tests/e2e/chat.spec.ts` (the box in five
browsers, with the API mocked: the tests never call OpenRouter).

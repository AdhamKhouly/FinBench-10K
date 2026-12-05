# Costs

All cost figures in this repository are **estimates**: recorded token counts multiplied by list prices. They
are not invoices. The team has not compared them with a Google Cloud billing report.

The list prices themselves are verified: the price sheet matches the official Vertex AI pricing page for the
global endpoint, read on 5 December 2026 (section 3).

## 1. Price sheet

`results/final/price_sheet.json`, USD per 1 million tokens, standard tier, global endpoint:

| Model | Input | Cached input | Output (including thinking tokens) |
|---|---:|---:|---:|
| `gemini-3.8-flash` | 0.75 | 0.075 | 3.75 |
| `gemini-4-argon` | 4.00 | 0.20 | 20.00 |

## 2. Formula

```
cost per call = ( (input − cached) × input price
                + cached × cached-input price
                + (output + thinking) × output price ) / 1,000,000
```

- Cost per call for a configuration is the mean over its completed calls.
- Cost per correct answer is the configuration's total estimated cost divided by its number of correct
  answers.
- The "no caching" figures price every input token at the full input price.

Example (E3, N02, repeat 2): (4,037 × 0.75 + (594 + 1,043) × 3.75) / 1,000,000 = $0.009166.

## 3. Sources and dates

| Item | Source | Checked | Status |
|---|---|---|---|
| Gemini 3.8 Flash, global endpoint: $0.75 input, $0.075 cached input, $3.75 "Text output (response and reasoning)"; same price below and above 200K input tokens | Official Vertex AI pricing page, https://cloud.google.com/vertex-ai/generative-ai/pricing (now titled "Agent Platform Pricing") | 5 December 2026 | **Verified.** The page was downloaded and read directly. Listed "through December 31, 2026"; from 1 January 2027 the page lists $1.50 / $0.15 / $7.50 |
| Gemini 4 Argon, global endpoint: $4.00 input, $0.20 cached input, $20.00 output (response and reasoning) | Same page | 5 December 2026 | **Verified.** Listed as "Starting December 1, 2026". $2.00 / $0.10 / $10.00 applied through 30 November 2026 |
| Thinking tokens billed at the output rate | Same page: the output line reads "Output (response and reasoning)" | 5 December 2026 | **Verified** |
| Requests that fail are not charged | Same page: "You're charged only for requests that return a 200 response code" | 5 December 2026 | **Verified** as a stated rule. Not checked against billing |
| `text-embedding-005`: $0.000025 per 1,000 characters, online | Same page, "Embeddings for Text (price/1,000 chars) (Excluding Gemini Embedding)" | 5 December 2026 | **Verified.** Used only for the one-time estimate in section 6 |
| Gemini Developer API list prices | Google's Gemini Developer API pricing page | 5 December 2026 | Read as a second source. It showed the same numbers as the Vertex AI page |
| Notice that from 15 December 2026 requests to `gemini-4-argon` route to Gemini 4 Carbon at the same rates | Gemini Developer API pricing page | 5 December 2026 | Read on that page |
| Implicit caching discount of 90% (Gemini 3 and 2.5) and 95% (Gemini 4 and later); 6,144-token minimum for 3.8 Flash | Vertex AI context-caching documentation | 5 December 2026 | Verified in that document |

Other points:

- The runs used the global endpoint. Non-global endpoints are listed higher for Flash ($0.825 / $0.0825 /
  $4.125) and do not apply here.
- The price sheet's Argon cached-input price was corrected from $0.40 to $0.20 on 5 December 2026. The
  Vertex AI page confirms $0.20. This has no effect on any result: the single completed Argon run had no
  cached tokens.
- The runbook mentioned an Argon price change on 1 December. The Vertex AI page confirms it: the $4.00 /
  $0.20 / $20.00 prices start on 1 December 2026, before the runs.
- The Flash prices are introductory. The page header says these models "are offered with introductory
  pricing of $0.75 / $3.75 per 1M tokens input / output through December 31, 2026", and a footnote says
  "Promotional pricing provided through 50% credits back on net spend on select models within a given
  period". An invoice may therefore show the standard rate with credits applied. We did not check billing.

## 4. Estimated cost by configuration

From `results/final/metrics.json`.

| | E0 | E1 | E2 | E3 | E4 |
|---|---:|---:|---:|---:|---:|
| Completed calls | 8 | 24 | 1 | 24 | 24 |
| Mean input tokens | 1,006 | 77,439 | 51,884 | 3,902 | 1,885 |
| Est. cost per call | $0.0017 | $0.0350 | $0.2146 | $0.0066 | $0.0047 |
| Est. cost per call, no caching | $0.0017 | $0.0632 | $0.2146 | $0.0068 | $0.0047 |
| Est. cost per correct answer | $0.0134 | $0.0350 | n/a (one run) | $0.0080 | $0.0047 |
| Est. total | $0.0134 | $0.8390 | $0.2146 | $0.1595 | $0.1137 |

Estimated spend for all 81 completed benchmark calls: about **$1.34**. The 18 judge calls add about **$0.08**.

The E2 figure is one call and is not a basis for comparison.

## 5. Caching

Vertex AI applies implicit caching automatically when a request repeats a long prefix. No explicit cache was
created. Cached tokens were read from the usage metadata of each response.

- In `results/final/canonical_runs.json`, cached input tokens are greater than zero on 15 of the 24 E1 calls
  and on 1 of the 24 E3 calls (16 calls in total).
- E1's mean cached input is 41,899 of 77,439 tokens. That is why E1 costs $0.0350 per call with the discount
  and $0.0632 without.
- Caching depends on request order and timing, so a re-run will not reproduce the same cached share. The
  no-caching figures are the stable comparison: E3 costs 89.3% less per call than E1 without caching, and
  81.0% less with E1's observed discount.
- The Flash cached price in the sheet ($0.075) is 10% of the input price, consistent with the 90% discount
  in the Vertex documentation.

## 6. What is left out of the per-call figures

| Cost | Size | Treatment |
|---|---|---|
| Judge calls | 18 calls, about $0.084 in total at Flash list prices | Reported separately. Not in cost per call or cost per correct answer |
| Embedding calls for E3 | One-time: 785 chunks (281 Costco + 504 Nike) of up to 1,000 characters with 200 overlap, from 596,620 characters of filing text, and 8 questions, in about 40 requests. Roughly 0.75 million characters | **Estimated at about $0.02** (0.75 million characters × $0.000025 per 1,000 characters). Kept outside the per-call figures. This understates the cost of E3 by that small one-time amount |
| Failed attempts | 176 failed attempts (HTTP 401, 429, 503) | **No estimated cost.** The Vertex AI pricing page states that only requests returning a 200 response code are charged. Not checked against billing |
| Pilot calls | 2 excluded pilot rows | Not in any total |
| n8n, Google Sheets, GitHub | | Not costed |

## 7. Estimate versus billing

- These are estimates: recorded token counts multiplied by the verified list prices. They are not invoices.
- What is verified: the list prices for the global endpoint, the billing of thinking tokens as output, the
  embedding price and the rule that failed requests are not charged, all on the official Vertex AI pricing
  page on 5 December 2026.
- What is still an estimate or an assumption: the dollar figures themselves; the cached share, which depends
  on request order and timing; how the 50%-credits-back promotion appears on an invoice; billing rounding and
  any free-tier or other credit. Actual billing was not checked.
- To check: open the Google Cloud billing report for the project, filter to Vertex AI on 5 December 2026,
  and compare with $1.34 + $0.08, plus about $0.02 for the embedding calls and the two pilot calls.
- The Flash prices used here are promotional. From 1 January 2027 the same token counts would cost twice as
  much for Flash. Ratios between Flash configurations would not change.

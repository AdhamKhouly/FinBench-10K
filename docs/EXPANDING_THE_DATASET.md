# Expanding the dataset beyond the 8 pilot questions

We planned 26 questions and completed 8. With 8 questions, one question moves accuracy by 12.5 points, and
E1 and E4 both scored 100%, so the benchmark cannot separate good from very good configurations. This page
sets out what it would take to grow it.

**No new inference has been run for this plan. Any new run needs the project owner's approval.**

## 1. Plan: 12 new questions, to reach 20

The runbook planned 26 questions (18 more) with fixed quotas per category (runbook §6.3). Today's coverage,
using the category of each row in `data/questions.csv`:

| Category | Planned (26) | Today (8) | Gap to 26 | Suggested for 20 (+12) |
|---|---:|---:|---:|---:|
| A Statement extraction | 5 | 1 | 4 | +1 |
| B Disclosure or segment | 5 | 1 | 4 | +2 |
| C Derived calculation | 5 | 0 | 5 | +4 |
| D Definition and convention | 4 | 2 | 2 | +2 |
| E GAAP vs non-GAAP | 3 | 2 | 1 | +1 |
| F Cross-company | 2 | 1 | 1 | +1 |
| G Unanswerable | 2 | 1 | 1 | +1 |
| **Total** | **26** | **8** | **18** | **+12** |

Every category is thin: none has more than two questions and C has none of its own (C03 includes one derived
share). The suggested split is ours, not the runbook's. It follows the runbook's difficulty rule (§6.8): when
the full-filing pilot gets every case right, shift the remaining quota toward C, D and E.

**Each new case needs** (runbook §6.2 to §6.7):

1. the question, written from the template or the filing, in a planned category;
2. an answer-key row: components with value, unit, basis, tolerance and weight, and verbatim evidence quotes
   from the frozen text;
3. an oracle excerpt copied from the frozen text, with no hints;
4. verification by a second person who answers without seeing the key; for an unanswerable question, two
   independent searches;
5. `python3 tools/check_dataset.py`, then a commit, because the workflows read the key at a pinned commit;
6. WF-A to build and freeze the retrieval context for the new question;
7. WF-B: E0 once, and E1, E3 and E4 three times each. **10 Flash calls per question.** E2 stays excluded;
8. WF-C to score, then a new snapshot and a rebuild of `results/final/` and of every deliverable that quotes
   a number.

**Estimated model cost.** These are estimates at the verified list prices (`docs/COSTS.md`), from the measured
mean cost per call on the 8 pilot questions. New questions may be longer or shorter.

| | E0 | E1 | E3 | E4 |
|---|---:|---:|---:|---:|
| Est. cost per call, observed caching | $0.0017 | $0.0350 | $0.0066 | $0.0047 |
| Est. cost per call, no caching | $0.0017 | $0.0632 | $0.0068 | $0.0047 |
| Calls per new question | 1 | 3 | 3 | 3 |

- Per question, observed caching: 0.0017 + 3 × (0.0350 + 0.0066 + 0.0047) = 0.0017 + 3 × 0.0463 = **$0.14**
  (0.1406).
- Per question, no caching: 0.0017 + 3 × (0.0632 + 0.0068 + 0.0047) = 0.0017 + 3 × 0.0747 = **$0.23**
  (0.2258).

| Option | New questions | Flash calls | Est. cost, observed caching | Est. cost, no caching |
|---|---:|---:|---:|---:|
| Reach 20 | 12 | 12 × 10 = 120 | 12 × 0.1406 = **$1.69** | 12 × 0.2258 = **$2.71** |
| Reach 26 | 18 | 18 × 10 = 180 | 18 × 0.1406 = **$2.53** | 18 × 0.2258 = **$4.06** |

Small additions, also estimates:

- Judge calls, only for questions whose key lists narrative points: the 18 pilot judge calls cost about
  $0.084, or about $0.005 each. A new narrative question would need about 9 (about $0.04).
- Embedding the new questions: a few thousand characters at $0.000025 per 1,000, well under one cent. If WF-A
  re-embeds both filings, about $0.02 more.

**The binding cost is human time, not money.** The runbook's own estimate for 18 rows (Phase 2b) is 8 to 10
hours to author, 6 to 8 hours to verify independently and 2 hours for oracle excerpts: 16 to 20 person-hours,
or roughly 53 to 67 minutes per case for author and verifier together. For 12 questions that is roughly 11 to
13 person-hours, plus the time to re-run, re-score and update the report, memo, deck and website.

**What would have to be disclosed.**

- The existing 80 Flash runs stay valid and are **not** re-run. The new runs would be made on a later date
  than 5 December 2026. Results for the old and new questions would come from different days.
- The Flash list price is unchanged until 31 December 2026, so cost figures stay comparable until then.
- The new key rows need the same independent verification as the first eight. Unverified new rows would add
  cases without adding trust.

## 2. Alternative with no new inference

Keep the 8 cases, present them explicitly as a pilot, and state the limitation prominently. This is the
current state of the repository. It costs nothing and changes no number, but it leaves the dataset small.


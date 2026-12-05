# Assignment compliance: the 20 to 30 cases

Written on 5 December 2026 after re-reading the BA808 project announcement and the course syllabus. The two
documents are not copied into this repository; only short phrases are quoted. The full requirement-by-requirement
list is in `docs/RUBRIC_CHECKLIST.md`.

**No new inference has been run for this analysis. Any new run needs the project owner's approval.**

## 1. What the brief says

- The sentence is in "What You Need to Produce", item 2 (the golden dataset): "Aim for 20–30 cases — enough to
  see patterns and failure cases."
- **A case is a unique test case**, a task with a known correct answer. Item 2 calls them "the test cases
  (i.e. tasks)". Item 3 deals with repeats separately: "run the same configuration more than once". Repeats
  are therefore not cases.
- **Our count is 8 cases.** The 104 planned runs (81 completed) are 8 unique questions run under five
  configurations with repeats. Repeats do not count toward 20 to 30.
- **Grading.** The announcement gives no rubric beyond the grade split: 60% instructor evaluation, 25% team
  evaluation, 15% peer assessment. It adds that catching a benchmark that is "too easy, too narrow, or badly
  labeled" is "part of the grade".
- **The syllabus adds no rubric, no case count and no presentation length.** Its project section describes the
  deliverable as "an evidence-based assessment — not a demo". It states a different split for the project
  grade (peer evaluation 30%, instructor 40%, teammates 30%); the team should ask which split applies.
- **AI use (syllabus).** "The default is: use it." The final project assumes AI is part of the workflow. The
  condition is "Verification is always your responsibility." Only the knowledge checks are closed to AI.
  Neither document mentions AI-generated slides or a synthetic narration voice.

## 2. How to read it

- "Aim for" is worded as a target, not as a hard requirement. It is still the instructor's stated expectation.
- The brief also warns that a narrow benchmark "will mislead you", and says that if every case was easy "you
  didn't push hard enough". With 8 questions, one question moves accuracy by 12.5 points, and E1 and E4 scored
  100%.
- **Conclusion.** Eight cases is a real shortfall against the stated target and a grading risk. It is
  disclosed, not hidden: `docs/FINDINGS.md` limit 6, `docs/LIMITATIONS.md` section 1, the report and the memo
  all state it.
- **Only the instructor can say whether 20 is mandatory.** Recommendation: ask before the Session 7
  presentation (7 to 9 December 2026), together with the two open questions in `docs/HUMAN_REVIEW_TODO.md`
  task 4.

## 3. Smallest academically valid fix: 12 new questions, to reach 20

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

## 4. Alternative with no new inference

Keep the 8 cases, present them explicitly as a pilot, and state the limitation prominently. This is the
current state of the repository. It costs nothing and changes no number, but it leaves the shortfall against
the stated target in place.

## 5. Other requirements of the brief

Status is consistent with `docs/RUBRIC_CHECKLIST.md`, which has the evidence for each row.

| Brief requirement | Status | Note |
|---|---|---|
| Business problem, framed as a data team would meet it | Needs human | Drafted in the memo and `docs/METHODOLOGY.md`. The team must confirm it |
| Golden dataset with known correct answers | Partial | 8 rows, including one "cannot determine" case. All `PENDING_VERIFICATION` |
| 20 to 30 cases | Partial | 8 of 20 to 30. This page |
| Configurations, with repeats and variance | Partial | Four context configurations on one model, 3 repeats for E1, E3, E4, SD reported. E2 incomplete because of a service-capacity limit (HTTP 429) |
| Results and trade-off frontier | Partial | Accuracy, latency and estimated cost per configuration. Four Flash points, no model dimension |
| Recommendation memo, 2 to 3 pages | Needs human | `report/FinBench-10K_Memo.pdf`, 3 pages. Team review needed |
| Final review deck (Session 7) | Needs human | `presentation/`. Team review and rehearsal. Length not specified in either document |
| Plus/delta notes (encouraged, "if used") | Needs human | Template only. Nothing was written on the team's behalf |
| "Is your judge any good?" | Partial | Weaknesses documented. Judge not validated against human labels; materials in `labels/` and `docs/HUMAN_VERIFICATION_GUIDE.md` |
| n8n workflows, and everything needed to re-run | Done / Partial | Sanitized workflows submitted. Offline rebuild is deterministic; a live re-run cannot reproduce exact figures |

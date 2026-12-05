# Human verification: the one-page guide

Everything a person has to check is in **one Excel file**: `labels/FinBench-10K_Human_Review.xlsx`.
Nothing in it is pre-filled. It contains no judge verdict and no scorer result.

Full rules, for hard cases only: `labels/labeling_guide.md`. Background on the answer key:
`docs/ANSWER_KEY_AUDIT.md`.

## Do NOT open these before you finish

They contain the verdicts you are checking.

- `labels/judge_validation_key.csv` and `labels/scorer_audit_key.csv`
- anything in `results/final/`
- `docs/FINDINGS.md`, the report, the memo, the deck and the website

## What to do, in order

| Step | Tab | Who | Time | What to type |
|---:|---|---|---|---|
| 0 | START HERE | Everyone | 5 min | Nothing. Read it |
| 1 | 1 Answer key | One member who did **not** write the key | 1.5 to 2 h | For each of the 8 questions: open the frozen filing text at the line shown and find the answer yourself. Then unhide column D (click the **+** above the columns) and compare. Choose **Yes** or **No**. If No, type your figure. Type your name and the date |
| 1b | 1 Answer key, bottom row | A second member | 30 to 45 min | Search the Costco text for an e-commerce profit figure. Type the search terms you used, choose Yes or No, type your name and the date |
| 2 | 2 Judge check | Two members, each alone, each in their own copy of the file | 30 to 45 min each | For each of the 18 items: choose how many key points the answer clearly states, and choose Yes or No for contradiction. Labeller 1 uses the "Labeller 1" columns, labeller 2 the "Labeller 2" columns |
| 3 | 3 Scorer check | One member (two is better) | About 2 h | For each of the 40 items: choose the outcome, type the score (0 to 1, or NA for the question with no answer), choose whether every quote is word for word in the filing |
| 4 | 4 Sign-off | Everyone who filled a tab | 2 min | Name and date |

The frozen filing texts are `frozen/costco_fy2026.txt` and `frozen/nike_fy2026.txt`. Open them in a text
editor that shows line numbers.

Rules: work alone; fill only the yellow cells; do not add, delete or sort rows; if unsure, decide and explain
in Notes.

## What happens after

Save the file, then run one command from the repository folder:

```bash
python3 labels/agreement.py --workbook labels/FinBench-10K_Human_Review.xlsx
```

If the two judge labellers worked in separate copies, name both and nobody has to paste anything:

```bash
python3 labels/agreement.py --workbook labeller1.xlsx --labeller2 labeller2.xlsx
```

- While a required cell is empty, the script prints what is missing and **no figure**.
- If the two labellers disagree on an item, it names the item. Discuss it, choose Yes or No in the
  "Consensus pass" column, and run the command again. Do not change the original two answers.
- When everything is complete it prints: the agreement figures; every case where a person and the scorer
  differ; which answer-key rows can be set to `VERIFIED`; and the commands that rebuild the results.
- To see one part alone, add `key`, `judge` or `scorer` after `agreement.py`. The answer key (step 1) is the
  most important part and can be finished first: `python3 labels/agreement.py key --workbook <file>`.

Then:

1. In `data/answer_key.csv`, fill `verifier`, `verified_on` and `status = VERIFIED` for the rows the script
   lists. Nothing else in that file changes.
2. Run the commands the script printed (`tools/check_dataset.py`, `tools/build_final_results.py`).
3. Only now open the two `_key.csv` files and look into every mismatch the script listed.
4. Update the "not verified" statements listed at the end of `docs/HUMAN_REVIEW_TODO.md`.

If a person and the answer key disagree on a figure, do not sign that row. Open the filing with the author
and settle it first (`docs/ANSWER_KEY_AUDIT.md` section 3).

The workbook is produced by `python3 tools/make_label_sheets.py`, which refuses to overwrite a workbook that
already holds entries. The CSV sheets in `labels/` hold the same items and still work.

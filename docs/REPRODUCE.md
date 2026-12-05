# Reproduce in six commands

The full instructions, including the live n8n re-run, are in [REPRODUCIBILITY.md](REPRODUCIBILITY.md).

This rebuilds every reported number from the saved model answers. It makes no network call and costs nothing.
It needs Python 3 and Node.js.

```bash
pip install -r requirements.txt
python3 tools/check_dataset.py          # RESULT: PASSED (18 checks, 2 known warnings)
python3 tests/test_workflows.py         # 301 of 301 checks passed
cp -r results/final /tmp/final_before
python3 tools/build_final_results.py    # rewrites results/final/; all checks in verification.json true
diff -r /tmp/final_before results/final # only the timestamp line of finbench_report.md should differ
```

Scoring and the final build are deterministic. Model answers are not: a live re-run (about $1.34 at list
prices for the 81 calls that completed) will not reproduce the figures exactly.

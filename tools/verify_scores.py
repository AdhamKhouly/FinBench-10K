#!/usr/bin/env python3
"""Re-score exported benchmark results with the Python reference scorer and compare.

WF-C scores runs inside n8n with a JavaScript port of tools/reference_scorer.py. This script is the
audit: it takes the two tabs exported as CSV (File > Download > CSV in Google Sheets) and checks
that the Python reference gives the same result for every scored run.

    python3 tools/verify_scores.py results/raw/benchmark_results.csv results/judged/scored_results.csv

Exit code 0 if every run agrees, 1 otherwise. Standard library only. Makes no network calls.
"""
import csv
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import reference_scorer  # noqa: E402

FIELDS = ['final_outcome', 'deterministic_outcome', 'numeric_case_score', 'abstention_status', 'narrative_status',
          'l2_entity_period_ok', 'l7_abstain_match']


def cell(value):
    """Normalize a spreadsheet cell or a Python value for comparison."""
    if value is None or value == '':
        return ''
    if isinstance(value, bool) or str(value).upper() in ('TRUE', 'FALSE'):
        return str(value).upper()
    try:
        return repr(round(float(str(value).replace(',', '')), 6))
    except ValueError:
        return str(value)


def verify(results_rows, scored_rows, root):
    key = reference_scorer.load_key(root)
    attempts = {}
    for r in results_rows:
        if r.get('run_id'):
            attempts.setdefault(r['run_id'], []).append(r)
    mismatches = []
    for s in scored_rows:
        rows = attempts.get(s['run_id'])
        if not rows:
            mismatches.append(f"{s['run_id']}: not found in the benchmark results export")
            continue
        ok = [r for r in rows if r.get('status') == 'OK']
        row = ok[-1] if ok else rows[-1]
        response = None
        if row.get('status') == 'OK':
            try:
                response = json.loads(row['model_answer'])
            except (ValueError, KeyError):
                response = None
        details = json.loads(s.get('details_json') or '{}')
        judge = details.get('judge') if (details.get('judge') or {}).get('ok') else None
        want = reference_scorer.score_case(key[s['qid']], response, judge)
        for f in FIELDS:
            if cell(want[f]) != cell(s.get(f)):
                mismatches.append(f"{s['run_id']}: {f} is {s.get(f)!r} in the sheet, reference scorer gives {want[f]!r}")
        components = json.loads(s.get('components_json') or '{}')
        if components != want['components']:
            mismatches.append(f"{s['run_id']}: components {components} in the sheet, reference scorer gives {want['components']}")
    return mismatches


def main():
    if len(sys.argv) != 3:
        print(__doc__)
        return 2
    read = lambda p: list(csv.DictReader(open(p, encoding='utf-8-sig', newline='')))
    scored = read(sys.argv[2])
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
    mismatches = verify(read(sys.argv[1]), scored, root)
    for m in mismatches:
        print('  MISMATCH ' + m)
    print(f'reference scorer agrees on {len(scored) - len({m.split(": ")[0] for m in mismatches})} of {len(scored)} scored runs'
          + ('' if not mismatches else '  -> FAILED'))
    return 1 if mismatches else 0


if __name__ == '__main__':
    sys.exit(main())

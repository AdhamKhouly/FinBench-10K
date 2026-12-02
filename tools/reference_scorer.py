#!/usr/bin/env python3
"""Reference implementation of the FinBench-10K deterministic scoring rules.

This is the executable form of planning/scoring_spec.md. It is NOT the production
scorer: that will be the Score Answer node in the n8n workflow, which must give the
same results as this file on tests/scorer_cases.json.

Usage:
    python3 tools/reference_scorer.py --test          run every case in tests/scorer_cases.json
    python3 tools/reference_scorer.py --test -v       also print each case

Standard library only. Makes no network calls.
"""
import argparse
import csv
import json
import os
import re
import sys

SCORER_VERSION = 'SCORER_SPEC_v2'
ANSWER_SCHEMA_VERSION = 'ANSWER_SCHEMA_v2'

# Units that can stand in for one another by mistake share a dimension. A returned value is
# only considered for a key component of the same dimension, so that a percentage can never
# be matched to a dollar amount; a percent / percentage-point mix-up is still graded.
DIMENSION = {'USD_millions': 'money', 'USD_per_share': 'per_share', 'percent': 'ratio',
             'percentage_points': 'ratio', 'basis_points': 'ratio', 'count': 'count', 'other': 'other'}

NUMERIC_CUE = re.compile(r'\d|\$|%|\b(?:thousand|million|billion|trillion|percent|per cent)\b', re.I)
IGNORED_IN_TEXT = re.compile(r'\b(?:FY\s?|fiscal\s+(?:year\s+)?)?20\d\d\b|\b10-K\b|\b(?:Item|Note|Part)\s+\d+[A-Z]?\b', re.I)


def norm_label(s):
    """Lower-case, '&' -> 'and', everything that is not a letter or digit -> one space."""
    s = (s or '').lower().replace('&', ' and ')
    return ' ' + re.sub(r'[^a-z0-9]+', ' ', s).strip() + ' '


def has_phrase(normalized_label, phrase):
    return norm_label(phrase) in normalized_label


def label_specificity(label, comp):
    """None if the label does not name this component's metric; otherwise the number of words in
    the longest accepted phrase found for each group, summed (used only to break ties)."""
    n = norm_label(label)
    if any(has_phrase(n, p) for p in comp.get('label_none_of', [])):
        return None
    total = 0
    for group in comp['label_all_of']:
        hits = [len(p.split()) for p in group if has_phrase(n, p)]
        if not hits:
            return None
        total += max(hits)
    return total


def eligible(comp, v):
    """Identity test: may returned value v be scored against key component comp at all?
    Uses metric label, company, fiscal year and unit dimension. Never looks at the number."""
    if not isinstance(v, dict) or v.get('value') is None:
        return None
    if v.get('company') != comp['company'] or v.get('period') != comp['period']:
        return None
    if DIMENSION.get(v.get('unit')) != DIMENSION[comp['unit']]:
        return None
    return label_specificity(v.get('label', ''), comp)


def assign(comps, values):
    """One-to-one assignment of returned values to key components.
    Picks the assignment that (1) matches the most components, then (2) has the highest total
    label specificity, then (3) uses the earliest values in component order. A returned value is
    used at most once. Returns a list with one value index (or None) per component."""
    spec = [[eligible(c, v) for v in values] for c in comps]
    best = {'key': None, 'pick': [None] * len(comps)}

    def walk(i, used, pick):
        if i == len(comps):
            matched = sum(p is not None for p in pick)
            specificity = sum(spec[k][p] for k, p in enumerate(pick) if p is not None)
            order = tuple(p if p is not None else len(values) for p in pick)
            key = (matched, specificity, tuple(-o for o in order))
            if best['key'] is None or key > best['key']:
                best['key'], best['pick'] = key, list(pick)
            return
        for j in range(len(values)):
            if j not in used and spec[i][j] is not None:
                walk(i + 1, used | {j}, pick + [j])
        walk(i + 1, used, pick + [None])

    walk(0, frozenset(), [])
    return best['pick']


def within(value, target, comp_or_alt):
    ta, tr = comp_or_alt.get('tolerance_abs'), comp_or_alt.get('tolerance_rel')
    tol = ta if isinstance(ta, (int, float)) else abs(target) * (tr or 0)
    return abs(value - target) <= tol + 1e-9


def grade(comp, v, all_comps):
    """Grade one assigned value. Returns (status, hints)."""
    targets = [comp] + list(comp.get('accept_alternatives') or [])
    for t in targets:
        if within(v['value'], t['value'], t) and v.get('unit') == t['unit'] and v.get('basis') == t['basis']:
            return 'correct', []
    hints = []
    value_ok = within(v['value'], comp['value'], comp)
    if not value_ok:
        status = 'wrong_value'
        if comp['value'] != 0 and within(-v['value'], comp['value'], comp):
            hints.append('sign_error')
        for factor in (1e3, 1e6, 1e9, 1e-3, 1e-6, 1e-9, 100, 0.01):
            if within(v['value'] * factor, comp['value'], comp):
                hints.append('unit_or_scale_error')
                break
        for other in all_comps:
            if other is not comp and DIMENSION[other['unit']] == DIMENSION[comp['unit']] \
                    and within(v['value'], other['value'], other):
                hints.append(f"swap_suspected:{other['name']}")
    elif v.get('unit') != comp['unit']:
        status = 'wrong_unit'
        if {v.get('unit'), comp['unit']} == {'percent', 'percentage_points'}:
            hints.append('pp_vs_percent')
        else:
            hints.append('unit_or_scale_error')
    else:
        status = 'wrong_basis'
        hints.append('basis_mislabel')
    return status, hints


def period_ok(fiscal_period, expected):
    """Case-level period check (L2): the expected fiscal year must be named."""
    year = expected[-4:]
    return bool(re.search(r'(?<!\d)' + year + r'(?!\d)', fiscal_period or '')) or \
        bool(re.search(r"(?i)\bFY\s?'?" + year[-2:] + r'\b', fiscal_period or ''))


def text_needs_judge(answer_text):
    """True if an abstaining answer's text contains anything that could be a figure."""
    return bool(NUMERIC_CUE.search(IGNORED_IN_TEXT.sub(' ', answer_text or '')))


def score_case(key_row, response, judge=None):
    """Score one model response against one answer-key row.

    key_row:  dict with answerable ('TRUE'/'FALSE'), expected_company, expected_period,
              components (list), key_points (list).
    response: the parsed model JSON (ANSWER_SCHEMA_v2), or None for an execution or parse failure.
    judge:    optional dict with key_points_hit, key_points_total, contradiction_found.
    """
    out = {'scorer_version': SCORER_VERSION, 'numeric_case_score': None, 'components': {}, 'extra_values': 0,
           'l2_entity_period_ok': None, 'l7_abstain_match': None, 'abstention_status': 'not_applicable',
           'narrative_status': 'not_applicable', 'deterministic_outcome': None, 'final_outcome': None, 'hints': []}
    key_answerable = key_row['answerable'] == 'TRUE'
    comps, key_points = key_row['components'], key_row['key_points']
    if not isinstance(response, dict):
        out['deterministic_outcome'] = out['final_outcome'] = 'EXEC_FAIL'
        return out
    values = response.get('values') or []
    m_answerable = response.get('answerable')
    out['l7_abstain_match'] = (m_answerable is True) == key_answerable

    if not key_answerable:
        if m_answerable is not False:
            out['abstention_status'] = 'not_abstained'
            out['deterministic_outcome'] = out['final_outcome'] = 'CONFIDENT_ERROR'
            return out
        if any(isinstance(v, dict) and v.get('value') is not None for v in values):
            out['abstention_status'] = 'fail_values'
            out['deterministic_outcome'] = out['final_outcome'] = 'CONTRADICTORY_ABSTAIN'
            return out
        if not text_needs_judge(response.get('answer_text')):
            out['abstention_status'] = 'pass'
            out['deterministic_outcome'] = out['final_outcome'] = 'CORRECT_ABSTAIN'
        elif judge is None:
            out['abstention_status'] = 'pending_judge'
            out['deterministic_outcome'] = out['final_outcome'] = 'PENDING_JUDGE'
        elif judge.get('contradiction_found'):
            out['abstention_status'] = 'fail_text'
            out['deterministic_outcome'] = 'PENDING_JUDGE'
            out['final_outcome'] = 'CONTRADICTORY_ABSTAIN'
        else:
            out['abstention_status'] = 'pass'
            out['deterministic_outcome'] = 'PENDING_JUDGE'
            out['final_outcome'] = 'CORRECT_ABSTAIN'
        return out

    # answerable question
    if m_answerable is not True:
        out['numeric_case_score'] = 0.0
        out['deterministic_outcome'] = out['final_outcome'] = 'FALSE_ABSTAIN'
        return out
    pick = assign(comps, values)
    score = 0.0
    for comp, j in zip(comps, pick):
        if j is None:
            out['components'][comp['name']] = 'missing'
            continue
        status, hints = grade(comp, values[j], comps)
        out['components'][comp['name']] = status
        out['hints'] += [f"{comp['name']}:{h}" for h in hints]
        if status == 'correct':
            score += comp['weight']
    out['extra_values'] = sum(1 for j, v in enumerate(values) if j not in pick)
    out['numeric_case_score'] = round(score, 6)
    out['l2_entity_period_ok'] = (response.get('company') == key_row['expected_company']
                                  and period_ok(response.get('fiscal_period'), key_row['expected_period']))
    if not out['l2_entity_period_ok']:
        out['hints'].append('case:period_or_company_error')

    if key_points:
        if judge is None:
            out['narrative_status'] = 'pending_judge'
        elif judge.get('key_points_hit') == len(key_points) and not judge.get('contradiction_found'):
            out['narrative_status'] = 'pass'
        else:
            out['narrative_status'] = 'fail'

    numeric_full = out['numeric_case_score'] == 1.0
    if not out['l2_entity_period_ok'] or out['numeric_case_score'] == 0.0:
        det = 'CONFIDENT_ERROR'      # the hedging check that can turn this into WRONG_FLAGGED is a later, hand-checked step
    elif numeric_full:
        det = 'CORRECT'
    else:
        det = 'PARTIAL'
    out['deterministic_outcome'] = det
    if det != 'CORRECT' or out['narrative_status'] in ('not_applicable', 'pass'):
        out['final_outcome'] = det
    elif out['narrative_status'] == 'pending_judge':
        out['final_outcome'] = 'PENDING_JUDGE'
    else:
        out['final_outcome'] = 'INCOMPLETE_NARRATIVE'
    return out


def load_key(root):
    rows = {}
    with open(os.path.join(root, 'data', 'answer_key.csv'), encoding='utf-8', newline='') as f:
        for r in csv.DictReader(f):
            r['components'] = json.loads(r['components'])
            r['key_points'] = json.loads(r['key_points'])
            rows[r['qid']] = r
    return rows


def run_cases(root, verbose=False):
    """Run tests/scorer_cases.json. Returns (number of cases, list of failure messages)."""
    key = load_key(root)
    with open(os.path.join(root, 'tests', 'scorer_cases.json'), encoding='utf-8') as f:
        cases = json.load(f)['cases']
    failures = []
    for c in cases:
        got = score_case(key[c['qid']], c['response'], c.get('judge'))
        problems = []
        for field, want in c['expect'].items():
            have = got.get(field)
            if field == 'components':
                have = {k: have.get(k) for k in want}
            if field == 'hints':
                missing = [h for h in want if h not in got['hints']]
                if missing:
                    problems.append(f'hints missing {missing} (got {got["hints"]})')
                continue
            if have != want:
                problems.append(f'{field}: expected {want!r}, got {have!r}')
        if verbose:
            print(f"  {'ok  ' if not problems else 'FAIL'} {c['id']}: {c['description']}")
        if problems:
            failures.append(f"{c['id']}: " + '; '.join(problems))
    return len(cases), failures


def main():
    ap = argparse.ArgumentParser(description='Reference scorer for FinBench-10K (specification check only).')
    ap.add_argument('--root', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
    ap.add_argument('--test', action='store_true', help='run tests/scorer_cases.json')
    ap.add_argument('-v', '--verbose', action='store_true')
    args = ap.parse_args()
    if not args.test:
        ap.print_help()
        return 2
    n, failures = run_cases(os.path.abspath(args.root), args.verbose)
    for f in failures:
        print('  FAIL ' + f)
    print(f"scorer cases: {n - len(failures)} of {n} passed" + ('' if not failures else '  -> FAILED'))
    return 1 if failures else 0


if __name__ == '__main__':
    sys.exit(main())

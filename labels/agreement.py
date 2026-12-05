#!/usr/bin/env python3
"""Agreement statistics for the human-validation sheets. Standard library only.

    python3 labels/agreement.py            both sheets
    python3 labels/agreement.py judge      judge validation only
    python3 labels/agreement.py scorer     scorer audit only
    python3 labels/agreement.py scorer --sheet labels/scorer_audit_sheet_auditor2.csv

The script reports NOTHING while a required human cell is empty or invalid. It lists what is
missing and exits with code 2. It never fills in or guesses a label.

Judge validation (labels/judge_validation_sheet.csv + judge_validation_key.csv)
  A labeller's verdict for an item is "pass" when points_met equals key_points_total and
  contradiction is "no"; otherwise "fail". Reported: labeller-labeller percent agreement and
  Cohen's kappa; judge-versus-human-consensus confusion matrix; false-pass and false-fail rates.
  Consensus = the shared verdict where the two labellers agree, otherwise the consensus_pass cell.

Scorer audit (labels/scorer_audit_sheet.csv + scorer_audit_key.csv)
  Reported: percent agreement and Cohen's kappa between the human outcome class and the scorer's
  final outcome; agreement on the numeric score and on the verbatim-quote check; every mismatch.
"""
import collections
import csv
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
csv.field_size_limit(10 ** 9)

OUTCOMES = ['CORRECT', 'INCOMPLETE_NARRATIVE', 'PARTIAL', 'CONFIDENT_ERROR', 'FALSE_ABSTAIN', 'CORRECT_ABSTAIN', 'CONTRADICTORY_ABSTAIN']
YES_NO = {'yes': True, 'y': True, 'true': True, 'no': False, 'n': False, 'false': False}


class Incomplete(Exception):
    pass


def read(path):
    with open(path, encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


def cell(row, column):
    return (row.get(column) or '').strip()


def kappa(pairs):
    """Cohen's kappa for a list of (rater A label, rater B label). Returns (observed, expected, kappa or None)."""
    n = len(pairs)
    observed = sum(1 for a, b in pairs if a == b) / n
    count_a = collections.Counter(a for a, _ in pairs)
    count_b = collections.Counter(b for _, b in pairs)
    expected = sum(count_a[c] * count_b[c] for c in set(count_a) | set(count_b)) / (n * n)
    if abs(1 - expected) < 1e-12:
        return observed, expected, None          # both raters used one and the same label for every item
    return observed, expected, (observed - expected) / (1 - expected)


def show_kappa(label, pairs):
    observed, expected, k = kappa(pairs)
    print(f'  {label}: percent agreement {observed:.1%} ({sum(1 for a, b in pairs if a == b)} of {len(pairs)}); '
          f'chance agreement {expected:.1%}; Cohen\'s kappa '
          + ('undefined (neither rater varied, so agreement cannot be separated from chance)' if k is None else f'{k:.3f}'))


def rate(numerator, denominator):
    return f'{numerator} of {denominator}' + (f' ({numerator / denominator:.1%})' if denominator else ' (undefined: no such items)')


def join_key(sheet, key, sheet_name):
    by_item = {cell(r, 'item_id'): r for r in key}
    ids = [cell(r, 'item_id') for r in sheet]
    if sorted(ids) != sorted(by_item):
        raise Incomplete(f'{sheet_name}: item_id values do not match the key file. Rows must not be added, removed or renumbered.')
    return by_item


# ------------------------------------------------------------------------------------------------ judge
def judge(sheet_path):
    sheet = read(sheet_path)
    key = join_key(sheet, read(os.path.join(HERE, 'judge_validation_key.csv')), os.path.basename(sheet_path))
    problems = []
    parsed = []
    for r in sheet:
        item, total = cell(r, 'item_id'), int(cell(r, 'key_points_total'))
        verdicts = []
        for who in ('labeler_1', 'labeler_2'):
            met, contradiction = cell(r, who + '_points_met'), cell(r, who + '_contradiction').lower()
            if met == '' or contradiction == '':
                problems.append(f'{item}: {who} cells empty')
                continue
            if not met.isdigit() or int(met) > total:
                problems.append(f'{item}: {who}_points_met must be a whole number from 0 to {total}, found "{met}"')
                continue
            if contradiction not in YES_NO:
                problems.append(f'{item}: {who}_contradiction must be yes or no, found "{contradiction}"')
                continue
            verdicts.append((int(met), YES_NO[contradiction], 'pass' if int(met) == total and not YES_NO[contradiction] else 'fail'))
        if len(verdicts) == 2:
            parsed.append((item, r, verdicts[0], verdicts[1]))
    if problems:
        raise Incomplete(f'{os.path.basename(sheet_path)}: {len(problems)} label cell(s) empty or invalid, for example:\n    '
                         + '\n    '.join(problems[:6]))

    consensus, unresolved = {}, []
    for item, r, a, b in parsed:
        if a[2] == b[2]:
            consensus[item] = a[2]
        else:
            c = cell(r, 'consensus_pass').lower()
            if c in YES_NO:
                consensus[item] = 'pass' if YES_NO[c] else 'fail'
            else:
                unresolved.append(item)
    if unresolved:
        raise Incomplete(f'{os.path.basename(sheet_path)}: the labellers disagree on {len(unresolved)} item(s) ({", ".join(unresolved)}) '
                         'and consensus_pass is empty for them. Discuss each one, write yes or no in consensus_pass, and leave the two '
                         'labeller columns as they were.')

    n = len(parsed)
    print(f'JUDGE VALIDATION  ({n} items from {os.path.basename(sheet_path)})')
    print(' Labeller 1 versus labeller 2')
    show_kappa('verdict (pass / fail)', [(a[2], b[2]) for _, _, a, b in parsed])
    show_kappa('key points met (count)', [(a[0], b[0]) for _, _, a, b in parsed])
    show_kappa('contradiction (yes / no)', [(a[1], b[1]) for _, _, a, b in parsed])
    disagreements = [item for item, _, a, b in parsed if a[2] != b[2]]
    print(f'  items settled by consensus_pass after a disagreement: {len(disagreements)}' + (f' ({", ".join(disagreements)})' if disagreements else ''))

    matrix = collections.Counter((key[item]['judge_verdict'], consensus[item]) for item, _, _, _ in parsed)
    print(' Judge versus human consensus')
    print('                      human pass   human fail')
    for jv in ('pass', 'fail'):
        print(f'    judge {jv}        {matrix[(jv, "pass")]:>8}     {matrix[(jv, "fail")]:>8}')
    show_kappa('judge versus consensus', [(key[item]['judge_verdict'], consensus[item]) for item, _, _, _ in parsed])
    human_fail = matrix[('pass', 'fail')] + matrix[('fail', 'fail')]
    human_pass = matrix[('pass', 'pass')] + matrix[('fail', 'pass')]
    judge_pass = matrix[('pass', 'pass')] + matrix[('pass', 'fail')]
    print(f'  false-pass rate (judge passed, humans failed), as a share of human-fail items: {rate(matrix[("pass", "fail")], human_fail)}')
    print(f'  false passes as a share of all judge passes: {rate(matrix[("pass", "fail")], judge_pass)}')
    print(f'  false-fail rate (judge failed, humans passed), as a share of human-pass items: {rate(matrix[("fail", "pass")], human_pass)}')
    wrong = [f'{item} ({key[item]["run_id"]})' for item, _, _, _ in parsed if key[item]['judge_verdict'] != consensus[item]]
    print('  items where the judge and the consensus differ: ' + ('; '.join(wrong) if wrong else 'none'))
    if n < 30:
        print(f'  Caution: {n} items is a small sample. If the humans failed few or no items, the false-pass rate has little or no power.')
    print()


# ------------------------------------------------------------------------------------------------ scorer
def scorer(sheet_path):
    sheet = read(sheet_path)
    key = join_key(sheet, read(os.path.join(HERE, 'scorer_audit_key.csv')), os.path.basename(sheet_path))
    problems, parsed = [], []
    for r in sheet:
        item = cell(r, 'item_id')
        outcome, score, quotes = cell(r, 'human_outcome').upper(), cell(r, 'human_numeric_score').upper(), cell(r, 'quotes_verbatim').lower()
        if not outcome or not score or not quotes:
            problems.append(f'{item}: human cell(s) empty')
            continue
        if outcome not in OUTCOMES:
            problems.append(f'{item}: human_outcome "{outcome}" is not one of {", ".join(OUTCOMES)}')
            continue
        if score != 'NA':
            try:
                value = float(score)
                if not 0 <= value <= 1:
                    raise ValueError
            except ValueError:
                problems.append(f'{item}: human_numeric_score must be a number from 0 to 1, or NA for an unanswerable question; found "{score}"')
                continue
        if quotes not in ('yes', 'no', 'no_quotes'):
            problems.append(f'{item}: quotes_verbatim must be yes, no or no_quotes; found "{quotes}"')
            continue
        parsed.append((item, outcome, score, quotes))
    if problems:
        raise Incomplete(f'{os.path.basename(sheet_path)}: {len(problems)} row(s) with empty or invalid human cells, for example:\n    '
                         + '\n    '.join(problems[:6]))

    def same_score(human, machine):
        if human == 'NA' or machine == 'NA':
            return human == machine
        return abs(float(human) - float(machine)) < 0.0005

    n = len(parsed)
    print(f'SCORER AUDIT  ({n} items from {os.path.basename(sheet_path)})')
    show_kappa('outcome class, human versus scorer', [(o, key[item]['scorer_final_outcome']) for item, o, _, _ in parsed])
    score_ok = sum(1 for item, _, s, _ in parsed if same_score(s, key[item]['scorer_numeric_case_score']))
    quote_ok = sum(1 for item, _, _, q in parsed if q == key[item]['scorer_quotes_verbatim'])
    print(f'  numeric score identical: {rate(score_ok, n)}')
    print(f'  verbatim-quote check identical: {rate(quote_ok, n)}')
    mismatches = 0
    for item, o, s, q in parsed:
        k = key[item]
        diffs = []
        if o != k['scorer_final_outcome']:
            diffs.append(f'outcome human {o} / scorer {k["scorer_final_outcome"]}')
        if not same_score(s, k['scorer_numeric_case_score']):
            diffs.append(f'score human {s} / scorer {k["scorer_numeric_case_score"]}')
        if q != k['scorer_quotes_verbatim']:
            diffs.append(f'quotes human {q} / scorer {k["scorer_quotes_verbatim"]}')
        if diffs:
            mismatches += 1
            print(f'  MISMATCH {item}  {k["run_id"]}: ' + '; '.join(diffs))
    print(f'  rows with any mismatch: {mismatches} of {n}. Each one must be investigated (is the human or the scorer wrong?) and the cause recorded.')
    print()


def main():
    args = sys.argv[1:]
    sheet_override = None
    if '--sheet' in args:
        i = args.index('--sheet')
        sheet_override = args[i + 1]
        del args[i:i + 2]
    which = args[0] if args else 'all'
    if which not in ('all', 'judge', 'scorer') or (sheet_override and which == 'all'):
        sys.exit(__doc__)
    jobs = []
    if which in ('all', 'judge'):
        jobs.append((judge, sheet_override or os.path.join(HERE, 'judge_validation_sheet.csv')))
    if which in ('all', 'scorer'):
        jobs.append((scorer, sheet_override or os.path.join(HERE, 'scorer_audit_sheet.csv')))

    # Validate everything first, so that nothing is printed for one sheet while another is incomplete.
    import contextlib
    import io
    outputs, errors = [], []
    for fn, path in jobs:
        buffer = io.StringIO()
        try:
            with contextlib.redirect_stdout(buffer):
                fn(path)
            outputs.append(buffer.getvalue())
        except Incomplete as e:
            errors.append(str(e))
    if errors:
        print('NOT REPORTED: human labels are incomplete. No agreement figure exists yet.\n')
        for e in errors:
            print('  ' + e)
        if which == 'all' and outputs:
            print('\n  One sheet is complete. Run "python3 labels/agreement.py judge" or "... scorer" to see it alone.')
        sys.exit(2)
    print(''.join(outputs), end='')


if __name__ == '__main__':
    main()

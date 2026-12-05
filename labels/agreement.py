#!/usr/bin/env python3
"""Agreement statistics for the human-validation sheets.

From the CSV sheets (standard library only):
    python3 labels/agreement.py            both sheets
    python3 labels/agreement.py judge      judge validation only
    python3 labels/agreement.py scorer     scorer audit only
    python3 labels/agreement.py scorer --sheet labels/scorer_audit_sheet_auditor2.csv

From the review workbook (needs openpyxl, which is in requirements.txt):
    python3 labels/agreement.py --workbook labels/FinBench-10K_Human_Review.xlsx          tabs 1, 2 and 3
    python3 labels/agreement.py judge  --workbook <file.xlsx>                             tab "2 Judge check"
    python3 labels/agreement.py scorer --workbook <file.xlsx>                             tab "3 Scorer check"
    python3 labels/agreement.py key    --workbook <file.xlsx>                             tab "1 Answer key"
    python3 labels/agreement.py judge  --workbook <labeller 1 copy> --labeller2 <labeller 2 copy>
        (takes the two "Labeller 2" columns from the second file, so nobody has to paste them)

The script reports NOTHING while a required human cell is empty or invalid. It lists what is
missing and exits with code 2. It never fills in or guesses a label, and it never edits a file.
With a workbook it also prints which answer-key rows can be set to VERIFIED and the commands to
rebuild the results.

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
import datetime
import os
import re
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


# ------------------------------------------------------------------------------------------------ workbook
# Sheet names and header texts written by tools/make_label_sheets.py. Keep the two files in step.
SHEET_KEY, SHEET_JUDGE, SHEET_SCORER = '1 Answer key', '2 Judge check', '3 Scorer check'
JUDGE_COLUMNS = {
    'Item': 'item_id', 'Question ID': 'qid', 'Number of key points': 'key_points_total',
    'Labeller 1: key points met': 'labeler_1_points_met', 'Labeller 1: contradiction (Yes/No)': 'labeler_1_contradiction',
    'Labeller 2: key points met': 'labeler_2_points_met', 'Labeller 2: contradiction (Yes/No)': 'labeler_2_contradiction',
    'Consensus pass (Yes/No) - only where the two labellers disagree': 'consensus_pass', 'Notes': 'notes'}
SCORER_COLUMNS = {
    'Item': 'item_id', 'Question ID': 'qid', 'Human outcome': 'human_outcome',
    'Human numeric score (0 to 1, or NA)': 'human_numeric_score',
    'Quotes verbatim (Yes / No / No quotes)': 'quotes_verbatim', 'Notes': 'notes'}
KEY_COLUMNS = {
    'Question ID': 'qid', 'I found this answer myself (Yes/No)': 'found', 'My figure if different': 'my_figure',
    'Verifier name': 'name', 'Date (YYYY-MM-DD)': 'date', 'Notes': 'notes'}
C04_COLUMNS = {
    'Row': 'row', 'Search terms I used': 'terms', 'I found an e-commerce profit figure (Yes/No)': 'found',
    'Figure and line, if found': 'figure', 'Searcher name': 'name', 'Date (YYYY-MM-DD)': 'date', 'Notes': 'notes'}


def as_text(value):
    """A workbook cell as the text a CSV cell would hold."""
    if value is None:
        return ''
    if isinstance(value, bool):
        return 'yes' if value else 'no'
    if isinstance(value, (datetime.datetime, datetime.date)):
        return value.strftime('%Y-%m-%d')
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()


def read_workbook_tables(path, sheet, column_maps):
    """Read one tab. A tab may hold several tables; each starts at a row holding all the headers of one map.
    Returns one list of row dicts per map, with the CSV-style column names."""
    try:
        import openpyxl
    except ImportError:
        sys.exit('Reading a workbook needs openpyxl. Install it with: pip install -r requirements.txt')
    if not os.path.exists(path):
        sys.exit(f'File not found: {path}')
    wb = openpyxl.load_workbook(path, data_only=True)
    if sheet not in wb.sheetnames:
        raise Incomplete(f'{os.path.basename(path)}: no tab named "{sheet}". Use the workbook made by tools/make_label_sheets.py.')
    tables, current, positions = [[] for _ in column_maps], None, None
    for row in wb[sheet].iter_rows(values_only=True):
        texts = [as_text(v) for v in row]
        started = [i for i, m in enumerate(column_maps) if set(m) <= set(texts)]
        if started:
            current = started[0]
            positions = {column_maps[current][t]: i for i, t in enumerate(texts) if t in column_maps[current]}
            continue
        if current is None or not any(texts):
            continue
        record = {name: texts[i] for name, i in positions.items()}
        if record.get(next(iter(column_maps[current].values()))):       # rows without an id are titles or blank lines
            tables[current].append(record)
    for i, m in enumerate(column_maps):
        if not tables[i]:
            raise Incomplete(f'{os.path.basename(path)}: tab "{sheet}" does not have the expected columns or rows. '
                             'Do not rename, delete or reorder columns.')
    return tables


def judge_rows_from_workbook(path, labeller2_path=None):
    rows = read_workbook_tables(path, SHEET_JUDGE, [JUDGE_COLUMNS])[0]
    if labeller2_path:
        second = {r['item_id']: r for r in read_workbook_tables(labeller2_path, SHEET_JUDGE, [JUDGE_COLUMNS])[0]}
        if sorted(second) != sorted(r['item_id'] for r in rows):
            raise Incomplete('The two workbooks do not hold the same judge items.')
        for r in rows:
            r['labeler_2_points_met'] = second[r['item_id']]['labeler_2_points_met']
            r['labeler_2_contradiction'] = second[r['item_id']]['labeler_2_contradiction']
    return rows


def scorer_rows_from_workbook(path):
    rows = read_workbook_tables(path, SHEET_SCORER, [SCORER_COLUMNS])[0]
    for r in rows:
        if r['quotes_verbatim'].lower().replace(' ', '_') == 'no_quotes':
            r['quotes_verbatim'] = 'no_quotes'
    return rows


def answer_key_report(path):
    """Tab 1: which answer-key rows a person has verified. Prints the rows that can be set to VERIFIED."""
    rows, c04 = read_workbook_tables(path, SHEET_KEY, [KEY_COLUMNS, C04_COLUMNS])
    with open(os.path.join(HERE, '..', 'data', 'answer_key.csv'), encoding='utf-8', newline='') as f:
        authors = {r['qid']: r['author'] for r in csv.DictReader(f)}
    rows = [r for r in rows if r['qid'] in authors]              # drops the title line above the C04 table
    if sorted(r['qid'] for r in rows) != sorted(authors):
        raise Incomplete(f'{os.path.basename(path)}, tab "{SHEET_KEY}": the question rows do not match data/answer_key.csv.')

    def person_problem(name, date, qid, role):
        if not name:
            return f'{role} name is empty'
        author_first = (authors.get(qid, '').split() or [''])[0].lower()
        if author_first and author_first in name.lower().split():
            return f'{role} "{name}" is the author of this row; it must be someone else'
        if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', date):
            return f'date must be YYYY-MM-DD, found "{date}"'
        try:
            datetime.date.fromisoformat(date)
        except ValueError:
            return f'date "{date}" is not a real date'
        return None

    search = c04[0]
    search_found = search['found'].lower()
    if not search['terms'] or search_found not in YES_NO:
        search_problem = 'the C04 second-search row is not filled (search terms and Yes/No)'
    elif YES_NO[search_found]:
        search_problem = ('the second search FOUND an e-commerce profit figure. C04 must be replaced and its runs re-scored '
                          '(docs/ANSWER_KEY_AUDIT.md section 3)')
    else:
        search_problem = person_problem(search['name'], search['date'], 'C04', 'searcher')

    ready, waiting = [], []
    for r in rows:
        qid, found = r['qid'], r['found'].lower()
        if found not in YES_NO:
            problem = '"I found this answer myself" is empty' if not found else f'"I found this answer myself" must be Yes or No, found "{r["found"]}"'
        elif not YES_NO[found]:
            problem = ('the verifier did NOT reach the key answer' + (f' (their figure: {r["my_figure"]})' if r['my_figure'] else '')
                       + '. Open the filing with the author and resolve it (docs/ANSWER_KEY_AUDIT.md section 3, step 4)')
        else:
            problem = person_problem(r['name'], r['date'], qid, 'verifier')
            if not problem and qid == 'C04' and search_problem:
                problem = search_problem
        if problem:
            waiting.append((qid, problem))
        else:
            ready.append(r)
    if not ready:
        raise Incomplete(f'{os.path.basename(path)}, tab "{SHEET_KEY}": no answer-key row is fully verified yet.\n    '
                         + '\n    '.join(f'{q}: {p}' for q, p in waiting[:9]))

    print(f'ANSWER KEY  ({len(ready)} of {len(rows)} rows verified by a person, from {os.path.basename(path)})')
    print(' Rows that can be set to VERIFIED in data/answer_key.csv (edit only these three columns):')
    for r in ready:
        print(f'    {r["qid"]}: verifier = {r["name"]} ; verified_on = {r["date"]} ; status = VERIFIED')
    if waiting:
        print(' Rows that must stay PENDING_VERIFICATION:')
        for q, p in waiting:
            print(f'    {q}: {p}')
    if not search_problem:
        print(f' C04 second search: done by {search["name"]} on {search["date"]}, no figure found. Search terms: {search["terms"]}')
        print('    Record these terms in planning/data_validation.md next to the first search log.')
    print(' Then rebuild and check:')
    print('    python3 tools/check_dataset.py')
    print('    python3 tools/build_final_results.py')
    print('    python3 tests/test_workflows.py')
    print(' Signing a row changes no score. If a key VALUE had to change, log an erratum in planning/decisions.md and re-score.')
    print()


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
def judge(sheet_path, sheet=None):
    sheet = read(sheet_path) if sheet is None else sheet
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
def scorer(sheet_path, sheet=None):
    sheet = read(sheet_path) if sheet is None else sheet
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
    options = {}
    for flag in ('--sheet', '--workbook', '--labeller2'):
        if flag in args:
            i = args.index(flag)
            if i + 1 >= len(args):
                sys.exit(__doc__)
            options[flag] = args[i + 1]
            del args[i:i + 2]
    sheet_override, workbook, labeller2 = options.get('--sheet'), options.get('--workbook'), options.get('--labeller2')
    which = args[0] if args else 'all'
    if (which not in ('all', 'judge', 'scorer', 'key') or len(args) > 1 or (sheet_override and (which == 'all' or workbook))
            or (which == 'key' and not workbook) or (labeller2 and not workbook)):
        sys.exit(__doc__)
    jobs = []
    if workbook:
        if which in ('all', 'judge'):
            jobs.append((lambda p: judge(p, judge_rows_from_workbook(p, labeller2)), workbook))
        if which in ('all', 'scorer'):
            jobs.append((lambda p: scorer(p, scorer_rows_from_workbook(p)), workbook))
        if which in ('all', 'key'):
            jobs.append((answer_key_report, workbook))
    else:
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
        print('NOT REPORTED: human entries are incomplete. No agreement figure exists yet.\n')
        for e in errors:
            print('  ' + e)
        if which == 'all' and outputs:
            print('\n  One part is complete. Run "python3 labels/agreement.py judge", "... scorer" or "... key" '
                  '(with the same --workbook option, if you used one) to see it alone.')
        sys.exit(2)
    print(''.join(outputs), end='')


if __name__ == '__main__':
    main()

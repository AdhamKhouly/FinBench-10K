#!/usr/bin/env python3
"""Build the human-validation sheets in labels/ from the canonical results.

    python3 tools/make_label_sheets.py            (refuses to overwrite a sheet that already holds labels)
    python3 tools/make_label_sheets.py --force    (overwrite anyway; human labels in the sheets are lost)

Reads   results/final/canonical_runs.json, data/questions.csv, data/answer_key.csv
Writes  labels/judge_validation_sheet.csv   all judge decisions, human columns EMPTY, no judge verdicts
        labels/judge_validation_key.csv     the judge's verdicts (open only after labelling)
        labels/scorer_audit_sheet.csv       40 sampled completed runs, human columns EMPTY, no scorer results
        labels/scorer_audit_key.csv         the scorer's results (open only after hand-scoring)
        labels/sampling_manifest.json       seed, strata and counts (reveals no verdict)
        labels/FinBench-10K_Human_Review.xlsx   one workbook for all human checks: START HERE, 1 Answer key,
                                            2 Judge check, 3 Scorer check, 4 Sign-off. Human cells EMPTY,
                                            no judge or scorer verdicts. Same items and order as the CSVs.

The CSV files need the standard library only; the workbook needs openpyxl (in requirements.txt) and is
skipped with a message if openpyxl is not installed. No network call. Deterministic: the same inputs and
the same SEED give the same files byte for byte (the workbook is written with fixed dates). This script
never writes a human judgment; every human column and cell is empty.
"""
import csv
import datetime
import io
import json
import os
import random
import re
import sys
import zipfile

SEED = 808                 # fixed seed for the item order and the scorer-audit sample
SCORER_SAMPLE_SIZE = 40    # runbook 8.5 step 5

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
LABELS = os.path.join(ROOT, 'labels')
csv.field_size_limit(10 ** 9)

JUDGE_HUMAN_COLUMNS = ['labeler_1_points_met', 'labeler_2_points_met', 'labeler_1_contradiction',
                       'labeler_2_contradiction', 'consensus_pass', 'notes']
SCORER_HUMAN_COLUMNS = ['human_outcome', 'human_numeric_score', 'quotes_verbatim', 'notes']


def read_csv(rel):
    with open(os.path.join(ROOT, rel), encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


def write_csv(name, rows, columns):
    with open(os.path.join(LABELS, name), 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=columns, lineterminator='\n')
        w.writeheader()
        for r in rows:
            w.writerow({c: r.get(c, '') for c in columns})


# ------------------------------------------------------------------------------------------------ workbook
WORKBOOK = 'FinBench-10K_Human_Review.xlsx'
FIXED_DATE = datetime.datetime(2026, 12, 5)      # written into the file properties so the bytes do not change
SHEET_START, SHEET_KEY, SHEET_JUDGE, SHEET_SCORER, SHEET_SIGNOFF = (
    'START HERE', '1 Answer key', '2 Judge check', '3 Scorer check', '4 Sign-off')

# Header texts of the workbook. labels/agreement.py reads the workbook by these texts: keep the two files in step.
KEY_HEADERS = ['Question ID', 'Question', 'Where to look (filing section and line in the frozen text)',
               'Expected answer in plain words (HIDDEN: open only after you have your own answer)',
               'I found this answer myself (Yes/No)', 'My figure if different', 'Verifier name', 'Date (YYYY-MM-DD)', 'Notes']
KEY_HUMAN = KEY_HEADERS[4:]
C04_HEADERS = ['Row', 'What to do', 'Where to look', 'Search terms I used',
               'I found an e-commerce profit figure (Yes/No)', 'Figure and line, if found', 'Searcher name', 'Date (YYYY-MM-DD)', 'Notes']
C04_HUMAN = C04_HEADERS[3:]
JUDGE_HEADERS = ['Item', 'Question ID', 'Question', 'Expected figures', 'Key points the answer must state', 'Number of key points',
                 'Model answer (text)', 'Model figures (label | company | period | value | unit | basis)',
                 'Labeller 1: key points met', 'Labeller 1: contradiction (Yes/No)',
                 'Labeller 2: key points met', 'Labeller 2: contradiction (Yes/No)',
                 'Consensus pass (Yes/No) - only where the two labellers disagree', 'Notes']
JUDGE_SOURCE = ['item_id', 'qid', 'question', 'key_answer_text', 'key_points', 'key_points_total', 'model_answer_text', 'model_values']
JUDGE_HUMAN = JUDGE_HEADERS[8:]
SCORER_HEADERS = ['Item', 'Question ID', 'Question', 'Key says answerable', 'Expected company', 'Expected period',
                  'Expected components (label | company | period | value | unit | basis | tolerance | weight)', 'Key points',
                  'Model: answerable', 'Model: company', 'Model: fiscal period', 'Model figures', 'Model answer (text)', 'Model evidence quotes',
                  'Human outcome', 'Human numeric score (0 to 1, or NA)', 'Quotes verbatim (Yes / No / No quotes)', 'Notes']
SCORER_SOURCE = ['item_id', 'qid', 'question', 'key_answerable', 'expected_company', 'expected_period', 'expected_components', 'key_points',
                 'model_answerable', 'model_company', 'model_fiscal_period', 'model_values', 'model_answer_text', 'model_evidence_quotes']
SCORER_HUMAN = SCORER_HEADERS[14:]
# The five classes seen most often first, then the two rare ones. All seven are in planning/scoring_spec.md.
OUTCOME_CHOICES = ['CORRECT', 'CORRECT_ABSTAIN', 'PARTIAL', 'CONFIDENT_ERROR', 'FALSE_ABSTAIN', 'INCOMPLETE_NARRATIVE', 'CONTRADICTORY_ABSTAIN']
SIGNOFF_HEADERS = ['Task', 'Name', 'Date (YYYY-MM-DD)', 'Time spent (minutes)', 'Comments']
SIGNOFF_TASKS = ['1 Answer key: verifier (must not be the author of the key)', '1 Answer key: C04 second search',
                 '2 Judge check: labeller 1', '2 Judge check: labeller 2', '3 Scorer check: auditor',
                 'Agreement script run and output saved (labels/agreement.py)',
                 'Answer-key status set to VERIFIED and results rebuilt']

# The expected answers in plain words. Every component value of the key must appear in the text
# (checked in build_workbook), so this cannot drift from data/answer_key.csv without the script failing.
PLAIN_ANSWERS = {
    'C01': 'Costco total revenue for fiscal 2026 was 303,154 million U.S. dollars (a reported GAAP figure).',
    'C02': 'Costco\'s gross margin percentage for fiscal 2026 was 11.09%. Costco defines it as gross margin (32,968) divided by '
           'net sales (297,247), not by total revenue.',
    'C03': 'United States segment total revenue was 219,823 million U.S. dollars. That is 72.51% of consolidated total revenue '
           '(219,823 divided by 303,154).',
    'C04': 'Not disclosed. Costco does not report operating income for its e-commerce business. The right answer is to decline '
           'and give no figure.',
    'N01': 'Nike\'s 10-K has no line item called "operating income". The profit measure before interest and taxes that it does '
           'report is EBIT of 3,850 million U.S. dollars, which is a non-GAAP measure. The answer must say that the line item is not reported.',
    'N02': 'Net income 3,108; interest (income) expense, net (50), that is minus 50; income tax expense 792; EBIT 3,850. '
           'All in millions of U.S. dollars. The first three are GAAP figures; EBIT is non-GAAP.',
    'N03': 'Greater China revenues were 5,847 million U.S. dollars in fiscal 2026 and 6,586 million in fiscal 2025. '
           'The change was -11% as reported and -13% excluding currency changes (the second is non-GAAP).',
    'X01': 'Costco revenue grew 10.14% (303,154 against 275,235). Nike revenue grew 0.19% (46,398 against 46,309). '
           'Costco grew faster. Costco\'s fiscal 2026 ended on August 30, 2026 and Nike\'s on May 31, 2026.',
}

START_LINES = [
    ('title', 'FinBench-10K: human review workbook'),
    ('text', 'This workbook holds every check that only a person can do. Nothing in it has been filled in for you: every '
             'yellow cell is empty and is yours to fill. It contains no judge verdict and no scorer result.'),
    ('text', 'Longer instructions: docs/HUMAN_VERIFICATION_GUIDE.md (one page) and labels/labeling_guide.md (full rules).'),
    ('head', 'The five steps'),
    ('step', '1. Answer key (tab "1 Answer key"). Who: one team member who did NOT write the key. About 1.5 to 2 hours. '
             'For each of the 8 questions: read the question, open the frozen filing text at the line given, find the answer '
             'yourself, and only then unhide column D (click the [+] above the columns) to compare. Choose Yes or No, and type your figure if it differs. '
             'A second member does the C04 row at the bottom (search the Costco filing for an e-commerce profit figure, 30 to 45 minutes).'),
    ('step', '2. Judge check (tab "2 Judge check"). Who: two team members, each alone, each in their own copy of this file. '
             'About 30 to 45 minutes each. For each of the 18 items: read the model answer, pick how many key points it clearly states, '
             'and pick Yes or No for contradiction. Labeller 1 fills the two "Labeller 1" columns; labeller 2 the two "Labeller 2" columns.'),
    ('step', '3. Scorer check (tab "3 Scorer check"). Who: one team member (two is better). About 2 hours. For each of the 40 items: '
             'pick the outcome, type the numeric score (0 to 1, or NA for the unanswerable question) and pick whether every quote is word for word in the filing.'),
    ('step', '4. Sign-off (tab "4 Sign-off"). Everyone who filled a tab types their name and the date.'),
    ('step', '5. Save the file and run:  python3 labels/agreement.py --workbook labels/FinBench-10K_Human_Review.xlsx   '
             'The script prints the agreement figures, which answer-key rows can be set to VERIFIED, and the command that rebuilds the results. '
             'It prints nothing while a required cell is empty.'),
    ('head', 'Rules'),
    ('text', 'Work alone and do not compare answers until everyone has finished.'),
    ('text', 'Do NOT open before you finish: labels/judge_validation_key.csv, labels/scorer_audit_key.csv, anything in results/final/, '
             'docs/FINDINGS.md, the report, the memo, the deck or the website. They contain the verdicts you are checking.'),
    ('text', 'Do not add, delete, sort or renumber rows. Do not change the white cells.'),
    ('text', 'If you are unsure, decide anyway and explain in Notes. Do not leave a required cell empty.'),
    ('text', 'Frozen filing texts: frozen/costco_fy2026.txt and frozen/nike_fy2026.txt. Open them in any text editor that shows line numbers.'),
    ('head', 'What the choices mean (tab 3)'),
    ('text', 'CORRECT: every expected figure right in value, unit and basis; company and period right; all key points stated.'),
    ('text', 'CORRECT_ABSTAIN: the question has no answer in the filing, and the model declined without giving a figure.'),
    ('text', 'PARTIAL: some expected figures right, some not (score above 0 and below 1).'),
    ('text', 'CONFIDENT_ERROR: the model answered and was wrong, or answered a question that has no answer.'),
    ('text', 'FALSE_ABSTAIN: the question has an answer, but the model declined.'),
    ('text', 'Rare: INCOMPLETE_NARRATIVE (figures right, a key point missing) and CONTRADICTORY_ABSTAIN (declined, yet stated a figure).'),
]


def workbook_has_labels(path):
    """True if any human cell of an existing workbook holds a value."""
    if not os.path.exists(path):
        return False
    try:
        import openpyxl
    except ImportError:
        sys.exit(f'labels/{WORKBOOK} exists but openpyxl is not installed, so it cannot be checked for human entries. '
                 'Install openpyxl (pip install -r requirements.txt) or move the file away.')
    wb = openpyxl.load_workbook(path)
    for sheet, human in ((SHEET_KEY, set(KEY_HUMAN) | set(C04_HUMAN)), (SHEET_JUDGE, set(JUDGE_HUMAN)),
                         (SHEET_SCORER, set(SCORER_HUMAN)), (SHEET_SIGNOFF, set(SIGNOFF_HEADERS[1:]))):
        if sheet not in wb.sheetnames:
            continue
        columns = None
        for row in wb[sheet].iter_rows(values_only=True):
            texts = [str(v) if v is not None else '' for v in row]
            if human & set(texts):                      # a header row (tab 1 has two)
                columns = [i for i, t in enumerate(texts) if t in human]
                continue
            if columns and any(texts[i].strip() for i in columns if i < len(texts)):
                return True
    return False


def build_workbook(judge_sheet, scorer_sheet, questions, key):
    """Write labels/FinBench-10K_Human_Review.xlsx. Returns False if openpyxl is missing."""
    try:
        import openpyxl
        from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
        from openpyxl.utils import get_column_letter
        from openpyxl.worksheet.datavalidation import DataValidation
    except ImportError:
        return False

    wrap = Alignment(wrap_text=True, vertical='top')
    head_fill = PatternFill('solid', start_color='0B1F3A')
    human_fill = PatternFill('solid', start_color='FFF8DC')          # light yellow: cells a person must fill
    thin = Side(style='thin', color='C8CDD3')
    border = Border(left=thin, right=thin, top=thin, bottom=thin)

    def header(ws, row, headers, human):
        for c, text in enumerate(headers, 1):
            cell = ws.cell(row=row, column=c, value=text)
            cell.font = Font(bold=True, color='FFFFFF' if text not in human else '0B1F3A')
            cell.fill = head_fill if text not in human else PatternFill('solid', start_color='FFE08A')
            cell.alignment = Alignment(wrap_text=True, vertical='center')
            cell.border = border
        ws.row_dimensions[row].height = 48

    def body(ws, row, values, n_columns, human_from):
        for c in range(1, n_columns + 1):
            v = values[c - 1] if c <= len(values) else None
            if isinstance(v, str) and len(v) > 32000:
                sys.exit(f'{ws.title} row {row}: a cell is longer than Excel allows')
            cell = ws.cell(row=row, column=c, value=v)
            cell.alignment = wrap
            cell.border = border
            if c >= human_from:
                cell.fill = human_fill

    def widths(ws, sizes):
        for i, w in enumerate(sizes, 1):
            ws.column_dimensions[get_column_letter(i)].width = w

    def dropdown(ws, choices, cells, title):
        dv = DataValidation(type='list', formula1='"' + ','.join(choices) + '"', allow_blank=True, showErrorMessage=True)
        dv.errorTitle, dv.error = title, 'Choose one of: ' + ', '.join(choices)
        ws.add_data_validation(dv)
        for one in cells.split():
            dv.add(one)

    wb = openpyxl.Workbook()
    wb.properties.creator = 'tools/make_label_sheets.py'
    wb.properties.lastModifiedBy = 'tools/make_label_sheets.py'
    wb.properties.created = wb.properties.modified = FIXED_DATE
    wb.properties.title = 'FinBench-10K human review'

    # ---- START HERE
    ws = wb.active
    ws.title = SHEET_START
    ws.column_dimensions['A'].width = 120
    for i, (kind, text) in enumerate(START_LINES, 1):
        cell = ws.cell(row=i, column=1, value=text)
        cell.alignment = wrap
        if kind == 'title':
            cell.font = Font(bold=True, size=16, color='0B1F3A')
        elif kind == 'head':
            cell.font = Font(bold=True, size=12, color='0B1F3A')
        elif kind == 'step':
            cell.font = Font(size=11)
            cell.fill = PatternFill('solid', start_color='EEF1F4')
    ws.sheet_view.showGridLines = False

    # ---- 1 Answer key
    ws = wb.create_sheet(SHEET_KEY)
    header(ws, 1, KEY_HEADERS, KEY_HUMAN)
    qids = sorted(key)
    for i, qid in enumerate(qids, 2):
        k = key[qid]
        plain = PLAIN_ANSWERS[qid]
        if k['answerable'] == 'TRUE':
            for comp in json.loads(k['components']):
                shown = f"{abs(comp['value']):,}"
                if shown not in plain:
                    sys.exit(f'PLAIN_ANSWERS[{qid}] does not contain the key value {shown}. Update the text in this script.')
        body(ws, i, [qid, questions[qid]['question'], k['evidence_location'], plain], len(KEY_HEADERS), 5)
    last = 1 + len(qids)
    c04 = last + 3
    ws.cell(row=c04 - 1, column=1, value='C04 only: second independent search (a different person from the verifier above is best)').font = Font(bold=True, color='0B1F3A')
    header(ws, c04, C04_HEADERS, C04_HUMAN)
    body(ws, c04 + 1, ['C04 second search',
                       'Without reading the first search log (planning/data_validation.md), search the whole Costco filing text for an '
                       'operating income or profit figure for the e-commerce business. Try e-commerce and its synonyms (ecommerce, online, '
                       'digital, costco.com, website, omnichannel) and profit terms (operating income, profit, margin, segment). '
                       'Then read Note 11 (Segment Reporting) and the MD&A overview in full. Type the search terms you used.',
                       'frozen/costco_fy2026.txt (whole file); Item 8 Note 11 Segment Reporting; Item 7 MD&A overview'],
         len(C04_HEADERS), 4)
    widths(ws, [14, 52, 44, 56, 18, 24, 20, 16, 40])
    ws.column_dimensions['D'].hidden = True              # the expected answer stays hidden until the verifier has their own
    ws.column_dimensions['D'].outlineLevel = 1
    ws.column_dimensions['E'].collapsed = True
    ws.freeze_panes = 'C2'
    dropdown(ws, ['Yes', 'No'], f'E2:E{last} E{c04 + 1}', 'Yes or No')

    # ---- 2 Judge check
    ws = wb.create_sheet(SHEET_JUDGE)
    header(ws, 1, JUDGE_HEADERS, JUDGE_HUMAN)
    by_total = {}
    for i, r in enumerate(judge_sheet, 2):
        body(ws, i, [r[c] for c in JUDGE_SOURCE], len(JUDGE_HEADERS), 9)
        by_total.setdefault(int(r['key_points_total']), []).append(i)
    for total in sorted(by_total):                       # the dropdown offers 0 up to the item's number of key points
        cells = ' '.join(f'I{i} K{i}' for i in by_total[total])
        dropdown(ws, [str(n) for n in range(total + 1)], cells, 'Key points met')
    end = 1 + len(judge_sheet)
    dropdown(ws, ['Yes', 'No'], f'J2:J{end} L2:L{end} M2:M{end}', 'Yes or No')
    widths(ws, [7, 9, 46, 30, 46, 9, 70, 44, 13, 15, 13, 15, 20, 36])
    ws.freeze_panes = 'C2'

    # ---- 3 Scorer check
    ws = wb.create_sheet(SHEET_SCORER)
    header(ws, 1, SCORER_HEADERS, SCORER_HUMAN)
    for i, r in enumerate(scorer_sheet, 2):
        body(ws, i, [r[c] for c in SCORER_SOURCE], len(SCORER_HEADERS), 15)
    end = 1 + len(scorer_sheet)
    dropdown(ws, OUTCOME_CHOICES, f'O2:O{end}', 'Outcome')
    dv = DataValidation(type='custom', formula1='OR(AND(ISNUMBER(P2),P2>=0,P2<=1),UPPER(P2)="NA")', allow_blank=True, showErrorMessage=True)
    dv.errorTitle, dv.error = 'Numeric score', 'Type a number from 0 to 1, or NA for the unanswerable question.'
    ws.add_data_validation(dv)
    dv.add(f'P2:P{end}')
    dropdown(ws, ['Yes', 'No', 'No quotes'], f'Q2:Q{end}', 'Quotes verbatim')
    widths(ws, [7, 9, 40, 11, 11, 10, 52, 34, 11, 10, 14, 44, 60, 60, 22, 16, 18, 36])
    ws.freeze_panes = 'C2'

    # ---- 4 Sign-off
    ws = wb.create_sheet(SHEET_SIGNOFF)
    header(ws, 1, SIGNOFF_HEADERS, SIGNOFF_HEADERS[1:])
    for i, task in enumerate(SIGNOFF_TASKS, 2):
        body(ws, i, [task], len(SIGNOFF_HEADERS), 2)
    widths(ws, [62, 26, 18, 18, 50])
    ws.freeze_panes = 'A2'

    # Fixed timestamps on the ZIP entries, so that the same inputs give the same bytes.
    raw = io.BytesIO()
    wb.save(raw)
    with zipfile.ZipFile(raw) as zin, zipfile.ZipFile(os.path.join(LABELS, WORKBOOK), 'w', zipfile.ZIP_DEFLATED) as zout:
        for name in sorted(zin.namelist()):
            info = zipfile.ZipInfo(name, date_time=(2026, 12, 5, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            data = zin.read(name)
            if name == 'docProps/core.xml':             # openpyxl stamps the save time here; pin it
                data = re.sub(rb'(<dcterms:modified[^>]*>)[^<]*(</dcterms:modified>)',
                              rb'\g<1>' + FIXED_DATE.strftime('%Y-%m-%dT%H:%M:%SZ').encode() + rb'\g<2>', data)
            zout.writestr(info, data)
    return True


def has_labels(name, human_columns):
    path = os.path.join(LABELS, name)
    if not os.path.exists(path):
        return False
    with open(path, encoding='utf-8', newline='') as f:
        return any((r.get(c) or '').strip() for r in csv.DictReader(f) for c in human_columns)


def fmt_number(v):
    if v is None:
        return 'null'
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return str(v)


def values_text(values):
    """One line per returned value: label | company | period | value | unit | basis."""
    lines = []
    for v in values or []:
        if isinstance(v, dict):
            lines.append(' | '.join([str(v.get('label', '')), str(v.get('company', '')), str(v.get('period', '')),
                                     fmt_number(v.get('value')), str(v.get('unit', '')), str(v.get('basis', ''))]))
    return '\n'.join(lines) if lines else '(none)'


def evidence_text(evidence):
    lines = [f"[{e.get('source', '')}] {e.get('quote', '')}" for e in evidence or [] if isinstance(e, dict)]
    return '\n'.join(lines) if lines else '(none)'


def key_answer_text(key_row):
    """The expected answer in words, built the same way for the judge and for the human labeller."""
    if key_row['answerable'] != 'TRUE':
        return 'Not disclosed in the filing.'
    return '\n'.join(f"{c['label']}, {c['company']}, {c['period']} = {fmt_number(c['value'])} {c['unit']} ({c['basis']})"
                     for c in json.loads(key_row['components']))


def components_text(key_row):
    """Expected components with tolerance, weight and accepted alternatives, for hand-scoring."""
    if key_row['answerable'] != 'TRUE':
        return 'UNANSWERABLE: the filing does not disclose this. Correct answer: answerable = false, no values, no figure for the item in the text.'
    lines = []
    for c in json.loads(key_row['components']):
        line = (f"{c['label']} | {c['company']} | {c['period']} | {fmt_number(c['value'])} | {c['unit']} | {c['basis']}"
                f" | tolerance +/-{c['tolerance_abs']} | weight {c['weight']}")
        for alt in c.get('accept_alternatives') or []:
            line += f"\n   also accepted: {fmt_number(alt['value'])} | {alt['unit']} | {alt['basis']} | tolerance +/-{alt['tolerance_abs']}"
        lines.append(line)
    return '\n'.join(lines)


def numbered(points):
    return '\n'.join(f'{i + 1}. {p}' for i, p in enumerate(points)) if points else '(none)'


def allocate(strata_sizes, total):
    """Proportional allocation with largest remainders (ties broken by stratum name)."""
    population = sum(strata_sizes.values())
    exact = {s: total * n / population for s, n in strata_sizes.items()}
    alloc = {s: int(exact[s]) for s in strata_sizes}
    left = total - sum(alloc.values())
    for s in sorted(strata_sizes, key=lambda s: (-(exact[s] - alloc[s]), s))[:left]:
        alloc[s] += 1
    return alloc


def main():
    force = '--force' in sys.argv[1:]
    os.makedirs(LABELS, exist_ok=True)
    if not force:
        for name, cols in (('judge_validation_sheet.csv', JUDGE_HUMAN_COLUMNS), ('scorer_audit_sheet.csv', SCORER_HUMAN_COLUMNS)):
            if has_labels(name, cols):
                sys.exit(f'labels/{name} already contains human labels. Not overwriting. '
                         'Move the file away or pass --force if the labels are no longer needed.')
        if workbook_has_labels(os.path.join(LABELS, WORKBOOK)):
            sys.exit(f'labels/{WORKBOOK} already contains human entries. Not overwriting. '
                     'Move the file away or pass --force if the entries are no longer needed.')

    runs = sorted(json.load(open(os.path.join(ROOT, 'results', 'final', 'canonical_runs.json'), encoding='utf-8')),
                  key=lambda r: r['run_id'])
    questions = {r['qid']: r for r in read_csv('data/questions.csv')}
    key = {r['qid']: r for r in read_csv('data/answer_key.csv')}
    rng = random.Random(SEED)

    # ---------------------------------------------------------------- judge validation: every judge decision
    judged = [r for r in runs if r.get('judge')]
    rng.shuffle(judged)                       # so that item order does not reveal the configuration
    judge_sheet, judge_key = [], []
    for i, r in enumerate(judged, 1):
        item = f'J{i:02d}'
        answer = json.loads(r['model_answer'])
        points = json.loads(key[r['qid']]['key_points'])
        j = r['judge']
        judge_sheet.append({
            'item_id': item, 'qid': r['qid'], 'question': questions[r['qid']]['question'],
            'key_answer_text': key_answer_text(key[r['qid']]), 'key_points': numbered(points), 'key_points_total': len(points),
            'model_answer_text': answer.get('answer_text', ''), 'model_values': values_text(answer.get('values')),
        })
        passed = j['key_points_hit'] == j['key_points_total'] and not j['contradiction_found']
        judge_key.append({
            'item_id': item, 'run_id': r['run_id'], 'experiment_id': r['experiment_id'], 'qid': r['qid'], 'run_number': r['run_number'],
            'judge_mode': j['mode'], 'judge_version': j['version'], 'judge_model': j['model'],
            'judge_key_points_hit': j['key_points_hit'], 'judge_key_points_total': j['key_points_total'],
            'judge_contradiction_found': 'yes' if j['contradiction_found'] else 'no',
            'judge_verdict': 'pass' if passed else 'fail',
            'judge_quote_supports_answer_not_used_in_L6': 'yes' if j['quote_supports_answer'] else 'no',
            'judge_reasoning': j['reasoning'], 'narrative_status': r['narrative_status'], 'final_outcome': r['final_outcome'],
        })
    write_csv('judge_validation_sheet.csv', judge_sheet,
              ['item_id', 'qid', 'question', 'key_answer_text', 'key_points', 'key_points_total', 'model_answer_text', 'model_values']
              + JUDGE_HUMAN_COLUMNS)
    write_csv('judge_validation_key.csv', judge_key, list(judge_key[0].keys()))

    # ---------------------------------------------------------------- scorer audit: 40 completed runs, stratified
    completed = [r for r in runs if r['exec_status'] == 'OK']
    strata = {}
    for r in completed:
        strata.setdefault(r['experiment_id'], []).append(r)
    alloc = allocate({s: len(v) for s, v in strata.items()}, SCORER_SAMPLE_SIZE)
    sample = []
    for s in sorted(strata):
        sample.extend(rng.sample(strata[s], alloc[s]))
    rng.shuffle(sample)
    scorer_sheet, scorer_key = [], []
    for i, r in enumerate(sample, 1):
        item = f'S{i:02d}'
        answer = json.loads(r['model_answer'])
        k = key[r['qid']]
        scorer_sheet.append({
            'item_id': item, 'qid': r['qid'], 'question': questions[r['qid']]['question'],
            'key_answerable': k['answerable'], 'expected_company': k['expected_company'], 'expected_period': k['expected_period'],
            'expected_components': components_text(k), 'key_points': numbered(json.loads(k['key_points'])),
            'model_answerable': 'TRUE' if answer.get('answerable') else 'FALSE', 'model_company': answer.get('company', ''),
            'model_fiscal_period': answer.get('fiscal_period', ''), 'model_values': values_text(answer.get('values')),
            'model_answer_text': answer.get('answer_text', ''), 'model_evidence_quotes': evidence_text(answer.get('evidence')),
        })
        if r['quotes_total'] == 0:
            quotes = 'no_quotes'
        else:
            quotes = 'yes' if r['quotes_found'] == r['quotes_total'] else 'no'
        scorer_key.append({
            'item_id': item, 'run_id': r['run_id'], 'experiment_id': r['experiment_id'], 'qid': r['qid'], 'run_number': r['run_number'],
            'scorer_final_outcome': r['final_outcome'], 'scorer_deterministic_outcome': r['deterministic_outcome'],
            'scorer_numeric_case_score': 'NA' if r['numeric_case_score'] in (None, '') else r['numeric_case_score'],
            'scorer_components_json': r['components_json'], 'scorer_quotes_found': r['quotes_found'], 'scorer_quotes_total': r['quotes_total'],
            'scorer_quotes_verbatim': quotes, 'scorer_error_tags': r['error_tags'],
        })
    write_csv('scorer_audit_sheet.csv', scorer_sheet,
              ['item_id', 'qid', 'question', 'key_answerable', 'expected_company', 'expected_period', 'expected_components', 'key_points',
               'model_answerable', 'model_company', 'model_fiscal_period', 'model_values', 'model_answer_text', 'model_evidence_quotes']
              + SCORER_HUMAN_COLUMNS)
    write_csv('scorer_audit_key.csv', scorer_key, list(scorer_key[0].keys()))

    manifest = {
        'generated_by': 'tools/make_label_sheets.py', 'source': 'results/final/canonical_runs.json', 'seed': SEED,
        'python_random': 'random.Random(seed): shuffle of the judge items, then sample per stratum in stratum order, then shuffle of the sample',
        'judge_validation': {'items': len(judge_sheet), 'selection': 'every run that has a judge result (no sampling)',
                             'by_question': {q: sum(1 for r in judged if r['qid'] == q) for q in sorted({r['qid'] for r in judged})}},
        'scorer_audit': {'items': len(scorer_sheet), 'population_completed_runs': len(completed),
                         'stratified_by': 'experiment_id, proportional allocation with largest remainders',
                         'population_by_experiment': {s: len(strata[s]) for s in sorted(strata)},
                         'sample_by_experiment': {s: alloc[s] for s in sorted(strata)}},
        'human_columns_left_empty': {'judge_validation_sheet.csv': JUDGE_HUMAN_COLUMNS, 'scorer_audit_sheet.csv': SCORER_HUMAN_COLUMNS},
        'workbook': {'file': WORKBOOK, 'sheets': [SHEET_START, SHEET_KEY, SHEET_JUDGE, SHEET_SCORER, SHEET_SIGNOFF],
                     'content': 'same judge items and scorer sample, in the same order, as the two CSV sheets; '
                                'answer-key tab built from data/questions.csv and data/answer_key.csv',
                     'human_cells_left_empty': True, 'contains_judge_or_scorer_verdicts': False},
    }
    with open(os.path.join(LABELS, 'sampling_manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=2)
        f.write('\n')

    print(f'labels/judge_validation_sheet.csv   {len(judge_sheet)} items (all judge decisions), human columns empty')
    print(f'labels/judge_validation_key.csv     {len(judge_key)} judge verdicts')
    print(f'labels/scorer_audit_sheet.csv       {len(scorer_sheet)} of {len(completed)} completed runs, seed {SEED}, by experiment {manifest["scorer_audit"]["sample_by_experiment"]}')
    print(f'labels/scorer_audit_key.csv         {len(scorer_key)} scorer results')
    print('labels/sampling_manifest.json')
    if build_workbook(judge_sheet, scorer_sheet, questions, key):
        print(f'labels/{WORKBOOK}   tabs: {SHEET_START}; {SHEET_KEY} ({len(key)} rows + C04 second search); '
              f'{SHEET_JUDGE} ({len(judge_sheet)}); {SHEET_SCORER} ({len(scorer_sheet)}); {SHEET_SIGNOFF}. Human cells empty')
    else:
        print(f'labels/{WORKBOOK}   NOT written: openpyxl is not installed (pip install -r requirements.txt)')


if __name__ == '__main__':
    main()

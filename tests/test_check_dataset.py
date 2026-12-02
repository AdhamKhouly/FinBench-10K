#!/usr/bin/env python3
"""Regression tests for tools/check_dataset.py.

Each test copies the dataset to a temporary folder, breaks one thing, and confirms that
the validator fails. The untouched copy must pass. Nothing in the repository is changed.

Usage:  python3 tests/test_check_dataset.py
"""
import csv
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
DIRS = ('data', 'schema', 'prompts', 'tools', 'tests', 'frozen')
work = None


def fresh():
    if os.path.exists(work):
        shutil.rmtree(work)
    os.makedirs(work)
    for d in DIRS:
        shutil.copytree(os.path.join(ROOT, d), os.path.join(work, d), ignore=shutil.ignore_patterns('__pycache__'))


def rows(name):
    with open(os.path.join(work, 'data', name), encoding='utf-8', newline='') as f:
        return list(csv.reader(f))


def save(name, r):
    with open(os.path.join(work, 'data', name), 'w', encoding='utf-8', newline='') as f:
        csv.writer(f, lineterminator='\n').writerows(r)


def cell(name, qid, col, fn):
    r = rows(name)
    i = r[0].index(col)
    for x in r[1:]:
        if x[0] == qid:
            x[i] = fn(x[i])
    save(name, r)


def keycell(qid, col, fn): cell('answer_key.csv', qid, col, fn)
def qcell(qid, col, fn): cell('questions.csv', qid, col, fn)


def jmod(fn):
    def g(c):
        v = json.loads(c)
        fn(v)
        return json.dumps(v, ensure_ascii=False)
    return g


def edit_file(rel, a, b):
    p = os.path.join(work, rel)
    s = open(p, encoding='utf-8').read()
    assert a in s, f'test is out of date: {a!r} not found in {rel}'
    open(p, 'w', encoding='utf-8').write(s.replace(a, b, 1))


def edit_all(rel, a, b):
    p = os.path.join(work, rel)
    s = open(p, encoding='utf-8').read()
    assert a in s, f'test is out of date: {a!r} not found in {rel}'
    open(p, 'w', encoding='utf-8').write(s.replace(a, b))


def edit_json(rel, fn):
    p = os.path.join(work, rel)
    d = json.load(open(p, encoding='utf-8'))
    fn(d)
    json.dump(d, open(p, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)


def dup_question():
    r = rows('questions.csv')
    r.append(list(r[1]))
    save('questions.csv', r)


def drop_key_row():
    save('answer_key.csv', rows('answer_key.csv')[:-1])


def scorer_case(case_id, fn):
    def g(d):
        c = next(c for c in d['cases'] if c['id'] == case_id)
        fn(c)
    edit_json('tests/scorer_cases.json', g)


ONE_COMPONENT = ('[{"name":"x","label":"X","company":"Costco","period":"FY2026","label_all_of":[["x"]],"label_none_of":[],"value":1,'
                 '"unit":"USD_millions","basis":"GAAP_reported","type":"reported","tolerance_abs":0.5,"tolerance_rel":null,"weight":1,'
                 '"accept_alternatives":[]}]')
ALT_3797 = {'value': 3797, 'unit': 'USD_millions', 'basis': 'derived_from_GAAP', 'tolerance_abs': 0.5, 'note': 'gross profit less S&A'}

TESTS = [
    # ---- dataset structure
    ('duplicate question id', dup_question),
    ('answer-key row missing', drop_key_row),
    ('invalid JSON in components', lambda: keycell('C01', 'components', lambda c: c[:-1])),
    ('invalid unit', lambda: keycell('C01', 'components', jmod(lambda v: v[0].update(unit='USD_billions')))),
    ('invalid basis', lambda: keycell('N01', 'components', jmod(lambda v: v[0].update(basis='GAAP')))),
    ('weights sum to 0.9', lambda: keycell('C03', 'components', jmod(lambda v: v[0].update(weight=0.4)))),
    ('unanswerable row given a component', lambda: keycell('C04', 'components', lambda c: ONE_COMPONENT)),
    # ---- evidence, oracle context, cross-checks
    ('key value not in its evidence quote', lambda: keycell('C01', 'components', jmod(lambda v: v[0].update(value=303145)))),
    ('formula does not give the key value', lambda: keycell('X01', 'components', jmod(lambda v: v[0].update(value=10.13)))),
    ('evidence quote altered', lambda: keycell('N03', 'evidence_quote_key', jmod(lambda v: v[1].update(quote=v[1]['quote'].replace('-13%', '-12%', 1))))),
    ('hint added to an oracle context', lambda: qcell('C02', 'oracle_context', lambda c: c + '\nHint: divide by net sales.')),
    ('evidence row removed from an oracle context', lambda: qcell('C03', 'oracle_context', lambda c: c.replace('| Total revenue | 219,823 | 200,046 | 184,143 |\n', ''))),
    ('cross-company row with evidence from one filing only', lambda: keycell('X01', 'evidence_quote_key', jmod(lambda v: v.__delitem__(slice(2, 4))))),
    ('key value leaked into the question', lambda: qcell('C01', 'question', lambda c: c + ' (303,154?)')),
    ('wrong Company Facts value', lambda: keycell('C01', 'xbrl_check', lambda c: c.replace('303154000000', '303154000001'))),
    ('frozen text edited', lambda: edit_file('frozen/costco_fy2026.txt', '303,154', '303,155')),
    ('manifest text hash changed', lambda: edit_file('frozen/MANIFEST.json', 'f95e694c', 'f95e694d')),
    # ---- verification status
    ('verifier named while pending', lambda: keycell('C01', 'verifier', lambda c: 'Sanjay')),
    ('verified_on filled while pending', lambda: keycell('N02', 'verified_on', lambda c: '2026-12-02')),
    ('VERIFIED with no verifier', lambda: keycell('C01', 'status', lambda c: 'VERIFIED')),
    ('VERIFIED by the author', lambda: (keycell('C01', 'status', lambda c: 'VERIFIED'), keycell('C01', 'verified_on', lambda c: '2026-12-02'),
                                        keycell('C01', 'verifier', lambda c: 'Adham (AI-assisted draft)'))),
    # ---- component identity and the N01 credit rule
    ('N01: 3,797 re-added as an accepted alternative', lambda: keycell('N01', 'components', jmod(lambda v: v[0]['accept_alternatives'].append(ALT_3797)))),
    ('component without a company', lambda: keycell('N02', 'components', jmod(lambda v: v[0].pop('company')))),
    ('component attributed to the wrong company', lambda: keycell('X01', 'components', jmod(lambda v: v[1].update(company='Costco')))),
    ('component with an invalid fiscal year', lambda: keycell('N03', 'components', jmod(lambda v: v[1].update(period='2025')))),
    ('label rules that match two components', lambda: keycell('N03', 'components', jmod(lambda v: v[2].update(label_none_of=[])))),
    ('label rules that do not match the canonical label', lambda: keycell('C01', 'components', jmod(lambda v: v[0].update(label_all_of=[['turnover']])))),
    # ---- schema and prompt versions
    ('answer schema is not valid JSON', lambda: edit_file('schema/answer_schema_v2.json', '"required": ["source", "quote"]', '"required": ["source",, "quote"]')),
    ('answer schema: evidence source removed', lambda: edit_json('schema/answer_schema_v2.json', lambda d: d['properties']['evidence']['items'].update(required=['quote']))),
    ('answer schema: per-value period removed', lambda: edit_json('schema/answer_schema_v2.json', lambda d: d['properties']['values']['items']['required'].remove('period'))),
    ('answer schema: single evidence_quote field restored', lambda: edit_json('schema/answer_schema_v2.json', lambda d: d['properties'].update(evidence_quote={'type': 'string'}))),
    ('judge schema field renamed', lambda: edit_file('schema/judge_schema.json', '"contradiction_found":   {', '"contradiction":   {')),
    ('answer prompt reads the answer key', lambda: edit_file('prompts/answer_v2.txt', '{{context}}\n', '{{context}}\n{{components}}\n')),
    ('answer prompt does not record the schema version', lambda: edit_file('prompts/answer_v2.txt', 'ANSWER_SCHEMA_v2', 'the answer schema')),
    ('answer prompt contains a key value', lambda: edit_file('prompts/answer_v2.txt', "Use the company's own definitions.", "Use the company's own definitions. Costco total revenue was 303,154.")),
    ('superseded prompt not marked', lambda: edit_file('prompts/answer_v1.txt', 'SUPERSEDED', 'Replaced')),
    ('judge prompt without the ABSTAIN mode', lambda: edit_all('prompts/judge_v2.txt', 'ABSTAIN', 'L7')),
    # ---- scorer test cases
    ('scorer case expects CORRECT_ABSTAIN for an abstention that returns a value',
     lambda: scorer_case('C04-abstain-with-value', lambda c: c['expect'].update(final_outcome='CORRECT_ABSTAIN', abstention_status='pass'))),
    ('scorer case expects full credit for swapped values',
     lambda: scorer_case('N02-net-income-and-tax-swapped', lambda c: c.update(expect={'numeric_case_score': 1.0}))),
    ('scorer case expects credit for 3,797 on N01', lambda: scorer_case('N01-3797-only', lambda c: c.update(expect={'numeric_case_score': 1.0}))),
    ('scorer case calls a numeric score of 1 PARTIAL', lambda: scorer_case('X01-correct-narrative-fail', lambda c: c['expect'].update(final_outcome='PARTIAL'))),
    ('scorer case response does not follow schema v2', lambda: scorer_case('C01-correct', lambda c: c['response'].pop('evidence'))),
    ('swapped-year scorer cases removed', lambda: edit_json('tests/scorer_cases.json', lambda d: d.update(cases=[c for c in d['cases'] if c['group'] != 'swapped_years']))),
]


def run():
    p = subprocess.run([sys.executable, os.path.join(work, 'tools', 'check_dataset.py'), '--root', work], capture_output=True, text=True)
    fails = [line.strip()[6:] for line in p.stdout.splitlines() if line.strip().startswith('FAIL')]
    return p.returncode, fails, p.stdout + p.stderr


def main():
    global work
    tmp = tempfile.mkdtemp(prefix='finbench_check_')
    work = os.path.join(tmp, 'copy')
    missed = 0
    try:
        fresh()
        code, fails, out = run()
        if code != 0:
            print('The untouched copy does not pass the validator, so the tests cannot run:\n' + out)
            return 1
        print('ok      untouched copy passes')
        for name, breaker in TESTS:
            fresh()
            breaker()
            code, fails, out = run()
            caught = code == 1 and bool(fails)
            missed += not caught
            detail = fails[0][:120] if fails else out.strip().splitlines()[-1][:120] if out.strip() else 'no output'
            print(f"{'caught ' if caught else 'MISSED '} {name}: {detail}")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print(f'\nvalidator regression tests: {len(TESTS) - missed} of {len(TESTS)} breakages caught' + ('' if not missed else '  -> FAILED'))
    return 1 if missed else 0


if __name__ == '__main__':
    sys.exit(main())

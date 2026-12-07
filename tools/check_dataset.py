#!/usr/bin/env python3
"""Validate the FinBench-10K golden dataset.

Usage:  python3 tools/check_dataset.py [--root PATH] [--expect-pilot N]

Checks the two CSVs in data/, the current schemas and prompts, the scorer test
cases and frozen/MANIFEST.json against each other and against the frozen filings.
Uses only the standard library; if the optional `jsonschema` package is installed
it is used for extra schema checks. Exit code 0 means no errors (warnings do not
fail the run).

Current versions: ANSWER_SCHEMA_v2, ANS_v2, JUDGE_v2, SCORER_SPEC_v2.
"""
import argparse
import collections
import ast
import csv
import hashlib
import json
import operator
import os
import re
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import reference_scorer  # noqa: E402  (label matching and the scorer test cases)

ANSWER_SCHEMA_FILE = 'schema/answer_schema_v2.json'
ANSWER_PROMPT_FILE = 'prompts/answer_v2.txt'
JUDGE_PROMPT_FILE = 'prompts/judge_v2.txt'
SUPERSEDED_PROMPTS = ['prompts/answer_v1.txt', 'prompts/judge_v1.txt']
VALUE_FIELDS = ['basis', 'company', 'label', 'period', 'unit', 'value']
VALUE_COMPANIES = {'Costco', 'Nike'}
EVIDENCE_SOURCES = {'costco', 'nike'}

Q_COLS = ['qid', 'category', 'company_scope', 'question', 'pilot', 'oracle_context', 'author']
K_COLS = ['qid', 'answerable', 'expected_company', 'expected_period', 'components', 'key_points',
          'evidence_quote_key', 'evidence_location', 'xbrl_check', 'common_errors',
          'author', 'verifier', 'verified_on', 'status']
CATEGORIES = {'A_extract', 'B_disclosure', 'C_derived', 'D_definition', 'E_nongaap', 'F_cross', 'G_unanswerable'}
SCOPES = {'costco', 'nike', 'both'}
SCOPE_PREFIX = {'C': 'costco', 'N': 'nike', 'X': 'both'}
SCOPE_COMPANY = {'costco': 'Costco', 'nike': 'Nike', 'both': 'Both'}
PERIODS = {'FY2026', 'FY2025', 'FY2024'}
STATUSES_UNVERIFIED = {'DRAFT', 'AUTHORED', 'PENDING_VERIFICATION', 'AUDITED'}
STATUSES_VERIFIED = {'VERIFIED', 'FROZEN'}
COMPONENT_TYPES = {'reported', 'derived'}
ERROR_TAGS = {'component_confusion', 'definition_error', 'basis_mislabel', 'period_error', 'unit_or_scale_error',
              'pp_vs_percent', 'sign_error', 'arithmetic_error', 'retrieval_miss', 'fabrication', 'false_abstain',
              'exec_fail'}
ORACLE_SEP = '\n\n[...]\n\n'
ORACLE_HEADERS = {'costco': '=== COSTCO 10-K FY2026 ===', 'nike': '=== NIKE 10-K FY2026 ==='}
TEXT_FILES = {'costco': 'frozen/costco_fy2026.txt', 'nike': 'frozen/nike_fy2026.txt'}
FACTS_FILES = {'costco': 'frozen/costco_facts.json', 'nike': 'frozen/nike_facts.json'}
ANSWER_PLACEHOLDERS = {'context', 'qid', 'question'}
JUDGE_PLACEHOLDERS = {'judge_input_json'}
JUDGE_FIELDS = ['quote_supports_answer', 'key_points_hit', 'key_points_total', 'contradiction_found', 'reasoning']
ANSWER_FIELDS = ['answerable', 'company', 'fiscal_period', 'values', 'answer_text', 'evidence']

errors, warnings, passed = [], [], []


def err(msg): errors.append(msg)
def warn(msg): warnings.append(msg)
def ok(msg): passed.append(msg)
def norm(s): return re.sub(r'\s+', ' ', s).strip()
def sha256(b): return hashlib.sha256(b).hexdigest()


def read_bytes(root, rel):
    p = os.path.join(root, rel)
    if not os.path.isfile(p):
        err(f'missing file: {rel}')
        return None
    with open(p, 'rb') as f:
        return f.read()


def read_csv(root, rel, cols):
    raw = read_bytes(root, rel)
    if raw is None:
        return None
    try:
        text = raw.decode('utf-8')
    except UnicodeDecodeError as e:
        err(f'{rel}: not valid UTF-8 ({e})')
        return None
    if text.startswith('﻿'):
        err(f'{rel}: starts with a byte-order mark; save as plain UTF-8')
        text = text[1:]
    try:
        rows = list(csv.reader(text.splitlines(keepends=True), strict=True))
    except csv.Error as e:
        err(f'{rel}: CSV does not parse ({e})')
        return None
    if not rows:
        err(f'{rel}: empty file')
        return None
    if rows[0] != cols:
        err(f'{rel}: header is {rows[0]}, expected {cols}')
        return None
    out = []
    for i, r in enumerate(rows[1:], start=2):
        if len(r) != len(cols):
            err(f'{rel}: record {i} has {len(r)} fields, expected {len(cols)}')
            continue
        out.append(dict(zip(cols, r)))
    return out


def load_json_cell(qid, col, cell, kind):
    try:
        v = json.loads(cell)
    except json.JSONDecodeError as e:
        err(f'{qid}: {col} is not valid JSON ({e})')
        return None
    if not isinstance(v, kind):
        err(f'{qid}: {col} must be a JSON {kind.__name__}')
        return None
    return v


_OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv,
        ast.USub: operator.neg, ast.UAdd: operator.pos}


def eval_formula(expr):
    """Evaluate + - * / and parentheses only."""
    def ev(n):
        if isinstance(n, ast.Expression):
            return ev(n.body)
        if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)) and not isinstance(n.value, bool):
            return n.value
        if isinstance(n, ast.BinOp) and type(n.op) in _OPS:
            return _OPS[type(n.op)](ev(n.left), ev(n.right))
        if isinstance(n, ast.UnaryOp) and type(n.op) in _OPS:
            return _OPS[type(n.op)](ev(n.operand))
        raise ValueError('only numbers, + - * / and parentheses are allowed')
    return ev(ast.parse(expr, mode='eval'))


def formula_numbers(expr):
    return [n.value for n in ast.walk(ast.parse(expr, mode='eval'))
            if isinstance(n, ast.Constant) and isinstance(n.value, (int, float))]


def number_forms(v):
    """Ways a key value can be printed in the frozen text."""
    a = abs(v)
    base = set()
    if float(a).is_integer():
        base.update({f'{int(a):,}', str(int(a))})
    else:
        s = repr(float(a))
        base.update({s, f'{a:,.2f}', f'{a:,.1f}'} if '.' in s else {s})
        base.add(f'{a:,}')
    if v < 0:
        return {f'({b})' for b in base} | {f'-{b}' for b in base} | {f'−{b}' for b in base}
    return base


def contains_number(text, v):
    for form in number_forms(v):
        if re.search(r'(?<![\d,.])' + re.escape(form) + r'(?![\d,]|\.\d)', text):
            return True
    return False


def is_number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


# --------------------------------------------------------------------------- manifest

def check_manifest(root):
    raw = read_bytes(root, 'frozen/MANIFEST.json')
    if raw is None:
        return {}, {}
    try:
        man = json.loads(raw)
    except json.JSONDecodeError as e:
        err(f'frozen/MANIFEST.json is not valid JSON ({e})')
        return {}, {}
    texts, accn = {}, {}
    n_err = len(errors)
    for f in man.get('filings', []):
        key = {'COST': 'costco', 'NKE': 'nike'}.get(f.get('ticker'))
        if key is None:
            err(f"MANIFEST: unexpected ticker {f.get('ticker')!r}")
            continue
        accn[key] = f.get('accession_number')
        for field in ('accession_number', 'source_url', 'download_date', 'filing_date'):
            if not f.get(field):
                err(f'MANIFEST {key}: missing {field}')
        if f.get('accession_number', '').replace('-', '') not in f.get('source_url', ''):
            err(f'MANIFEST {key}: source_url does not contain the accession number')
        h = f.get('html', {})
        hb = read_bytes(root, h.get('file', ''))
        if hb is not None:
            if sha256(hb) != h.get('sha256'):
                err(f"MANIFEST {key}: {h['file']} SHA-256 differs from the manifest (the HTML has changed)")
            if len(hb) != h.get('bytes'):
                err(f"MANIFEST {key}: {h['file']} is {len(hb)} bytes, manifest says {h.get('bytes')}")
            if h.get('matches_runbook_sha256') is False:
                warn(f"MANIFEST {key}: HTML SHA-256 differs from the 16 Nov runbook value "
                     f"({h.get('bytes')} vs {h.get('runbook_16nov_bytes')} bytes). Known and unexplained; "
                     f"see planning/data_validation.md.")
        t = f.get('text', {})
        tb = read_bytes(root, t.get('file', ''))
        if tb is not None:
            if t.get('file') != TEXT_FILES[key]:
                err(f"MANIFEST {key}: text file is {t.get('file')}, expected {TEXT_FILES[key]}")
            if sha256(tb) != t.get('sha256'):
                err(f"MANIFEST {key}: {t['file']} SHA-256 differs from the manifest (the frozen text has changed)")
            text = tb.decode('utf-8')
            if len(text) != t.get('chars'):
                err(f"MANIFEST {key}: {t['file']} has {len(text)} chars, manifest says {t.get('chars')}")
            if text.count('[TABLE]') != t.get('tables'):
                err(f"MANIFEST {key}: {t['file']} has {text.count('[TABLE]')} tables, manifest says {t.get('tables')}")
            texts[key] = text
    for key in TEXT_FILES:
        if key not in accn:
            err(f'MANIFEST: no filing entry for {key}')
    conv = man.get('converter', {})
    cb = read_bytes(root, conv.get('script', 'tools/prep_filings.py'))
    if cb is not None and sha256(cb) != conv.get('sha256'):
        err('MANIFEST: tools/prep_filings.py SHA-256 differs from the manifest (the converter has changed since the texts were frozen)')
    if len(errors) == n_err:
        ok(f'manifest: HTML, frozen text and converter hashes, sizes and character counts match for {len(texts)} filings')
    return texts, accn


def load_facts(root, accn):
    """{company: {concept: {end_date: [values]}}} restricted to the filing's accession number."""
    out = {}
    for key, rel in FACTS_FILES.items():
        raw = read_bytes(root, rel)
        if raw is None:
            continue
        try:
            d = json.loads(raw)
        except json.JSONDecodeError as e:
            err(f'{rel} is not valid JSON ({e})')
            continue
        idx = {}
        for tax, concepts in d.get('facts', {}).items():
            for name, c in concepts.items():
                for unit_rows in c.get('units', {}).values():
                    for x in unit_rows:
                        if x.get('accn') == accn.get(key):
                            idx.setdefault(f'{tax}:{name}', {}).setdefault(x.get('end'), []).append(x.get('val'))
        if not idx:
            err(f'{rel}: no facts found under accession {accn.get(key)}')
        out[key] = idx
    return out


# --------------------------------------------------------------------------- schemas and prompts

def check_schemas(root):
    enums = {'unit': set(), 'basis': set(), 'company': set(), 'period': set()}
    raw = read_bytes(root, ANSWER_SCHEMA_FILE)
    answer_schema = None
    if raw is not None:
        try:
            answer_schema = json.loads(raw)
        except json.JSONDecodeError as e:
            err(f'{ANSWER_SCHEMA_FILE} is not valid JSON ({e})')
    if answer_schema:
        try:
            props = answer_schema['properties']
            item = props['values']['items']
            enums['unit'] = set(item['properties']['unit']['enum'])
            enums['basis'] = set(item['properties']['basis']['enum'])
            enums['company'] = set(props['company']['enum'])
            if sorted(answer_schema['required']) != sorted(ANSWER_FIELDS):
                err(f"answer_schema: required fields are {answer_schema['required']}, expected {ANSWER_FIELDS}")
            enums['period'] = set(item['properties']['period']['enum'])
            n_err = len(errors)
            if sorted(item['required']) != VALUE_FIELDS:
                err(f'answer_schema: each value must require {VALUE_FIELDS}')
            if set(item['properties']['company']['enum']) != VALUE_COMPANIES:
                err(f'answer_schema: values[].company enum must be {sorted(VALUE_COMPANIES)}')
            if not {'FY2026', 'FY2025', 'FY2024'} <= enums['period']:
                err('answer_schema: values[].period enum must include FY2026, FY2025 and FY2024')
            if item['properties']['value'].get('nullable') is not True:
                err('answer_schema: values[].value must be {"type": "number", "nullable": true} (Vertex responseSchema form)')
            if 'evidence_quote' in props:
                err('answer_schema: the single evidence_quote field belongs to v1; v2 uses the evidence list')
            ev = props['evidence']
            if ev.get('type') != 'array' or sorted(ev['items']['required']) != ['quote', 'source'] \
                    or set(ev['items']['properties']['source']['enum']) != EVIDENCE_SOURCES:
                err(f'answer_schema: evidence must be a list of {{source, quote}} with source in {sorted(EVIDENCE_SOURCES)}')
            if len(errors) == n_err:
                ok(f'{ANSWER_SCHEMA_FILE}: valid JSON; evidence is a list of quotes with a source each; every value carries '
                   f'label, company, period, value, unit and basis')
        except (KeyError, TypeError) as e:
            err(f'{ANSWER_SCHEMA_FILE}: unexpected structure ({e!r})')
    raw = read_bytes(root, 'schema/judge_schema.json')
    if raw is not None:
        try:
            js = json.loads(raw)
            types = {k: v.get('type') for k, v in js['properties'].items()}
            want = {'quote_supports_answer': 'boolean', 'key_points_hit': 'integer', 'key_points_total': 'integer',
                    'contradiction_found': 'boolean', 'reasoning': 'string'}
            if types != want:
                err(f'judge_schema: properties are {types}, expected {want}')
            elif sorted(js['required']) != sorted(JUDGE_FIELDS):
                err(f"judge_schema: required fields are {js['required']}, expected {JUDGE_FIELDS}")
            else:
                ok('judge_schema.json: valid JSON with the five required output fields')
        except json.JSONDecodeError as e:
            err(f'schema/judge_schema.json is not valid JSON ({e})')
        except (KeyError, TypeError, AttributeError) as e:
            err(f'judge_schema.json: unexpected structure ({e!r})')
    return answer_schema, enums


def check_prompts(root, key_rows):
    for rel in SUPERSEDED_PROMPTS:
        p = os.path.join(root, rel)
        if os.path.isfile(p) and 'SUPERSEDED' not in open(p, encoding='utf-8').read().split('=== SYSTEM ===')[0]:
            err(f'{rel}: an old prompt version must be marked SUPERSEDED in its header')
    for rel, allowed, version in ((ANSWER_PROMPT_FILE, ANSWER_PLACEHOLDERS, 'ANS_v2'),
                                  (JUDGE_PROMPT_FILE, JUDGE_PLACEHOLDERS, 'JUDGE_v2')):
        raw = read_bytes(root, rel)
        if raw is None:
            continue
        text = raw.decode('utf-8')
        n_err = len(errors)
        if version not in text.split('\n', 1)[0]:
            err(f'{rel}: first line must name the version {version}')
        if text.count('=== SYSTEM ===') != 1 or text.count('=== USER ===') != 1 \
                or text.index('=== SYSTEM ===') > text.index('=== USER ==='):
            err(f'{rel}: needs exactly one "=== SYSTEM ===" marker followed by one "=== USER ===" marker')
            continue
        sent = text[text.index('=== SYSTEM ==='):]
        found = set(re.findall(r'\{\{\s*([A-Za-z_][\w.]*)\s*\}\}', sent))
        if found != allowed:
            err(f'{rel}: placeholders are {sorted(found)}, expected exactly {sorted(allowed)}')
        if rel == ANSWER_PROMPT_FILE:
            if 'ANSWER_SCHEMA_v2' not in text[:text.index('=== SYSTEM ===')]:
                err(f'{rel}: the header must record the schema version ANSWER_SCHEMA_v2')
            for word in ('evidence', 'source', 'company', 'fiscal year', 'answerable=false'):
                if word not in sent:
                    err(f'{rel}: the instructions do not mention "{word}", which schema v2 needs')
            if not sent.rstrip().endswith('QUESTION ({{qid}}): {{question}}') or sent.index('{{context}}') > sent.index('{{question}}'):
                err(f'{rel}: the context must come first and the question last')
            low = sent.lower()
            for banned in ['answer_key'] + [c for c in K_COLS if c not in Q_COLS and c not in ('answerable',)]:
                if banned.lower() in low:
                    err(f'{rel}: the text sent to the model mentions "{banned}", an answer-key field')
            # no key value or evidence quote may be baked into the prompt
            for r in key_rows or []:
                for c in r.get('_components', []):
                    if is_number(c.get('value')) and abs(c['value']) >= 100 and contains_number(sent, c['value']):
                        err(f"{rel}: contains the {r['qid']} key value {c['value']}")
                for e in r.get('_evidence', []):
                    if norm(e.get('quote', '')) and norm(e['quote']) in norm(sent):
                        err(f"{rel}: contains a {r['qid']} evidence quote")
        else:
            for field in JUDGE_FIELDS + ['ABSTAIN', 'key_answerable']:
                if field not in sent:
                    err(f'{rel}: does not explain {field}')
        if len(errors) == n_err:
            ok(f'{rel}: version line, markers and placeholders {sorted(allowed)} are as expected'
               + ('; no answer-key field, value or quote appears in it' if rel == ANSWER_PROMPT_FILE else ''))


# --------------------------------------------------------------------------- rows

def split_oracle(qid, scope, oracle):
    """Return [(company, excerpt)] or None after logging errors."""
    parts = []
    if scope == 'both':
        pos = {k: oracle.find(h) for k, h in ORACLE_HEADERS.items()}
        if pos['costco'] != 0 or pos['nike'] <= 0 or any(oracle.count(h) != 1 for h in ORACLE_HEADERS.values()):
            err(f'{qid}: a cross-company oracle_context must start with "{ORACLE_HEADERS["costco"]}" '
                f'and contain "{ORACLE_HEADERS["nike"]}" once, in that order')
            return None
        blocks = {'costco': oracle[len(ORACLE_HEADERS['costco']):pos['nike']],
                  'nike': oracle[pos['nike'] + len(ORACLE_HEADERS['nike']):]}
    else:
        if any(h in oracle for h in ORACLE_HEADERS.values()):
            err(f'{qid}: single-company oracle_context must not contain a company header line')
            return None
        blocks = {scope: oracle}
    for company, block in blocks.items():
        for ex in block.split(ORACLE_SEP):
            ex = ex.strip('\n')
            if not ex.strip():
                err(f'{qid}: oracle_context has an empty excerpt for {company}')
                return None
            parts.append((company, ex))
    return parts


def check_xbrl(qid, cell, scope, facts, accn):
    items = [x.strip() for x in cell.split(';') if x.strip()]
    if not items:
        err(f'{qid}: xbrl_check is empty; give a fact or "N/A (reason)"')
        return 0
    n_facts = 0
    by_accn = {v: k for k, v in accn.items()}
    for it in items:
        if re.fullmatch(r'N/A \(.+\)', it, re.S):
            continue
        m = re.fullmatch(r'ABSENT (concept-matching \S+|\S+) accn (\d{10}-\d{2}-\d{6})', it)
        if m:
            target, a = m.groups()
            co = by_accn.get(a)
            if co is None:
                err(f'{qid}: xbrl_check accession {a} is not in the manifest')
                continue
            m2 = re.fullmatch(r'concept-matching (.+)', target)
            names = facts.get(co, {})
            hits = [n for n in names if re.search(m2.group(1), n, re.I)] if m2 else ([target] if target in names else [])
            if hits:
                err(f'{qid}: xbrl_check says {target} is absent under {a}, but Company Facts has {hits[:3]}')
            else:
                n_facts += 1
            continue
        m = re.fullmatch(r'([a-z-]+:\w+)=(-?\d+(?:\.\d+)?) end (\d{4}-\d{2}-\d{2}) accn (\d{10}-\d{2}-\d{6})', it)
        if not m:
            err(f'{qid}: xbrl_check item not understood: "{it[:90]}". Use "taxonomy:Concept=VALUE end YYYY-MM-DD accn N", '
                f'"ABSENT taxonomy:Concept accn N", "ABSENT concept-matching REGEX accn N" or "N/A (reason)". Items are separated by ";"')
            continue
        concept, val, end, a = m.groups()
        co = by_accn.get(a)
        if co is None:
            err(f'{qid}: xbrl_check accession {a} is not in the manifest')
            continue
        if scope != 'both' and co != scope:
            err(f'{qid}: xbrl_check cites the {co} filing but the question is about {scope}')
        vals = facts.get(co, {}).get(concept, {}).get(end)
        if vals is None:
            err(f'{qid}: Company Facts has no {concept} ending {end} under accession {a}')
        elif float(val) not in [float(v) for v in vals]:
            err(f'{qid}: Company Facts {concept} ending {end} is {sorted(set(vals))}, the key says {val}')
        else:
            n_facts += 1
    return n_facts


def check_alternative(qid, cname, alt, enums, comp):
    if not isinstance(alt, dict):
        err(f'{qid}/{cname}: each accept_alternatives entry must be an object')
        return
    for f in ('value', 'unit', 'basis', 'tolerance_abs', 'note'):
        if f not in alt:
            err(f'{qid}/{cname}: accept_alternatives entry is missing "{f}"')
    if 'value' in alt and not is_number(alt['value']):
        err(f'{qid}/{cname}: alternative value must be a number')
    if alt.get('unit') not in enums['unit']:
        err(f"{qid}/{cname}: alternative unit {alt.get('unit')!r} is not in the schema enum")
    if alt.get('basis') not in enums['basis']:
        err(f"{qid}/{cname}: alternative basis {alt.get('basis')!r} is not in the schema enum")
    if 'formula' in alt and is_number(alt.get('value')):
        check_formula(qid, f'{cname} (alternative)', alt['formula'], alt['value'], alt.get('tolerance_abs') or 0)
    if is_number(alt.get('value')) and is_number(comp.get('value')):
        room = max(alt.get('tolerance_abs') or 0, comp.get('tolerance_abs') or 0)
        if abs(alt['value'] - comp['value']) > room + 1e-9:
            err(f"{qid}/{cname}: alternative value {alt['value']} is a different figure from the key value {comp['value']}. "
                f"An alternative may relabel the basis or unit of the same figure; a different metric is not a valid substitute")
        if alt.get('unit') == comp.get('unit') and alt.get('basis') == comp.get('basis'):
            err(f'{qid}/{cname}: alternative repeats the key unit and basis, so it adds nothing')


def check_formula(qid, cname, formula, value, tol):
    try:
        got = eval_formula(formula)
    except (ValueError, SyntaxError, ZeroDivisionError) as e:
        err(f'{qid}/{cname}: formula "{formula}" cannot be evaluated ({e})')
        return False
    if abs(got - value) > tol + 1e-9:
        err(f'{qid}/{cname}: formula "{formula}" gives {got:.6g}, key value is {value} (tolerance {tol})')
        return False
    return True


def check_rows(questions, key, texts, facts, accn, enums, answer_schema, expect_pilot):
    qids = [r['qid'] for r in questions]
    kids = [r['qid'] for r in key]
    n_err = len(errors)
    for name, ids in (('questions.csv', qids), ('answer_key.csv', kids)):
        dup = sorted({q for q in ids if ids.count(q) > 1})
        if dup:
            err(f'{name}: duplicate qid {dup}')
        bad = [q for q in ids if not re.fullmatch(r'[CNX]\d{2}', q)]
        if bad:
            err(f'{name}: qid {bad} does not match C##, N## or X##')
    if set(qids) - set(kids):
        err(f'questions without an answer-key row: {sorted(set(qids) - set(kids))}')
    if set(kids) - set(qids):
        err(f'answer-key rows without a question: {sorted(set(kids) - set(qids))}')
    if qids != kids and set(qids) == set(kids):
        warn('questions.csv and answer_key.csv list the qids in a different order')
    if len(errors) == n_err:
        ok(f'question IDs: {len(qids)} unique IDs, identical in questions.csv and answer_key.csv')

    n_err = len(errors)
    pilot = [r['qid'] for r in questions if r['pilot'] == 'Y']
    if expect_pilot is not None and len(pilot) != expect_pilot:
        err(f'{len(pilot)} rows have pilot = Y, expected {expect_pilot}')
    kmap = {r['qid']: r for r in key}
    all_quotes_ok = True
    stats = {'components': 0, 'quotes': 0, 'excerpts': 0, 'facts': 0, 'formulas': 0, 'identity': 0}

    for q in questions:
        qid = q['qid']
        if q['category'] not in CATEGORIES:
            err(f"{qid}: category {q['category']!r} is not one of {sorted(CATEGORIES)}")
        scope = q['company_scope']
        if scope not in SCOPES:
            err(f'{qid}: company_scope {scope!r} is not costco, nike or both')
            continue
        if SCOPE_PREFIX.get(qid[:1]) != scope:
            err(f'{qid}: qid prefix does not match company_scope {scope}')
        if q['pilot'] not in ('Y', 'N'):
            err(f"{qid}: pilot must be Y or N, got {q['pilot']!r}")
        if len(q['question'].strip()) < 15 or q['question'] != q['question'].strip():
            err(f'{qid}: question is empty, too short, or has leading/trailing spaces')
        if not q['author'].strip():
            err(f'{qid}: author is empty')
        if (q['category'] == 'G_unanswerable') != (kmap.get(qid, {}).get('answerable') == 'FALSE') and qid in kmap:
            err(f'{qid}: category G_unanswerable and answerable = FALSE must go together')
        # oracle context: verbatim source text only
        parts = split_oracle(qid, scope, q['oracle_context']) if q['oracle_context'].strip() else None
        if not q['oracle_context'].strip():
            err(f'{qid}: oracle_context is empty')
        for company, ex in parts or []:
            if company not in texts:
                continue
            if ex not in texts[company]:
                err(f'{qid}: an oracle_context excerpt is not a verbatim substring of {TEXT_FILES[company]} '
                    f'(starts "{ex[:60]!r}")')
            else:
                stats['excerpts'] += 1
        q['_parts'] = parts or []

    for r in key:
        qid = r['qid']
        q = next((x for x in questions if x['qid'] == qid), None)
        scope = q['company_scope'] if q and q['company_scope'] in SCOPES else None
        if r['answerable'] not in ('TRUE', 'FALSE'):
            err(f"{qid}: answerable must be TRUE or FALSE, got {r['answerable']!r}")
        answerable = r['answerable'] == 'TRUE'
        if r['expected_company'] not in enums['company'] - {'Unknown'}:
            err(f"{qid}: expected_company {r['expected_company']!r} is not Costco, Nike or Both")
        elif scope and SCOPE_COMPANY[scope] != r['expected_company']:
            err(f"{qid}: expected_company {r['expected_company']} does not match company_scope {scope}")
        if r['expected_period'] not in PERIODS:
            err(f"{qid}: expected_period {r['expected_period']!r} is not a normalized token such as FY2026")

        comps = load_json_cell(qid, 'components', r['components'], list) or []
        key_points = load_json_cell(qid, 'key_points', r['key_points'], list)
        evidence = load_json_cell(qid, 'evidence_quote_key', r['evidence_quote_key'], list) or []
        common = load_json_cell(qid, 'common_errors', r['common_errors'], list)
        r['_components'], r['_evidence'] = comps, evidence

        if key_points is not None and not all(isinstance(k, str) and k.strip() for k in key_points):
            err(f'{qid}: key_points must be a list of non-empty strings')
        if common is not None:
            if not common:
                err(f'{qid}: common_errors is empty')
            for c in common:
                tag = c.split(':', 1)[0].strip() if isinstance(c, str) else None
                if tag not in ERROR_TAGS:
                    err(f'{qid}: common_errors entry {c!r} must start with an error-taxonomy tag {sorted(ERROR_TAGS)}')
        if not r['evidence_location'].strip():
            err(f'{qid}: evidence_location is empty')

        # components
        names = [c.get('name') for c in comps if isinstance(c, dict)]
        if len(names) != len(set(names)):
            err(f'{qid}: component names are not unique')
        if answerable and not comps:
            err(f'{qid}: an answerable question needs at least one component')
        if not answerable and comps:
            err(f'{qid}: an unanswerable question must have components = []')
        weight = 0.0
        for c in comps:
            if not isinstance(c, dict):
                err(f'{qid}: each component must be an object')
                continue
            cname = c.get('name', '?')
            stats['components'] += 1
            for f in ('name', 'label', 'company', 'period', 'label_all_of', 'label_none_of', 'value', 'unit', 'basis', 'type',
                      'tolerance_abs', 'tolerance_rel', 'weight', 'accept_alternatives'):
                if f not in c:
                    err(f'{qid}/{cname}: missing "{f}"')
            if not is_number(c.get('value')):
                err(f'{qid}/{cname}: value must be a number')
                continue
            if c.get('unit') not in enums['unit']:
                err(f"{qid}/{cname}: unit {c.get('unit')!r} is not in the schema enum {sorted(enums['unit'])}")
            if c.get('basis') not in enums['basis']:
                err(f"{qid}/{cname}: basis {c.get('basis')!r} is not in the schema enum {sorted(enums['basis'])}")
            if c.get('company') not in VALUE_COMPANIES or (scope in ('costco', 'nike') and c.get('company') != SCOPE_COMPANY[scope]):
                err(f"{qid}/{cname}: component company {c.get('company')!r} must be Costco or Nike and fit company_scope {scope}")
            if c.get('period') not in enums['period'] - {'other'}:
                err(f"{qid}/{cname}: component period {c.get('period')!r} is not a fiscal year from the schema enum")
            groups, none_of = c.get('label_all_of'), c.get('label_none_of')
            if not (isinstance(groups, list) and groups and all(isinstance(g, list) and g and all(isinstance(x, str) and x.strip() for x in g) for g in groups)):
                err(f'{qid}/{cname}: label_all_of must be a non-empty list of non-empty lists of phrases')
                c['_bad_labels'] = True
            if not (isinstance(none_of, list) and all(isinstance(x, str) and x.strip() for x in none_of)):
                err(f'{qid}/{cname}: label_none_of must be a list of phrases')
                c['_bad_labels'] = True
            if not isinstance(c.get('label'), str) or not c.get('label', '').strip():
                err(f'{qid}/{cname}: label (the canonical metric name) is empty')
                c['_bad_labels'] = True
            if c.get('type') not in COMPONENT_TYPES:
                err(f"{qid}/{cname}: type must be reported or derived, got {c.get('type')!r}")
            ta, tr = c.get('tolerance_abs'), c.get('tolerance_rel')
            if not ((is_number(ta) and ta >= 0) or (is_number(tr) and tr >= 0)):
                err(f'{qid}/{cname}: needs a non-negative tolerance_abs or tolerance_rel')
            if not is_number(c.get('weight')) or not 0 < c['weight'] <= 1:
                err(f'{qid}/{cname}: weight must be a number in (0, 1]')
            else:
                weight += c['weight']
            if c.get('type') == 'derived' and not c.get('formula'):
                err(f'{qid}/{cname}: a derived component needs a formula')
            if c.get('type') == 'derived' and c.get('basis') == 'GAAP_reported':
                err(f'{qid}/{cname}: a derived component cannot have basis GAAP_reported')
            tol = ta if is_number(ta) else abs(c['value']) * (tr or 0)
            if c.get('formula'):
                if check_formula(qid, cname, c['formula'], c['value'], tol):
                    stats['formulas'] += 1
            alts = c.get('accept_alternatives')
            if not isinstance(alts, list):
                err(f'{qid}/{cname}: accept_alternatives must be a list')
            else:
                for alt in alts:
                    check_alternative(qid, cname, alt, enums, c)
        if comps and abs(weight - 1.0) > 1e-9:
            err(f'{qid}: component weights sum to {weight:g}, not 1')
        if scope == 'both' and {c.get('company') for c in comps if isinstance(c, dict)} != VALUE_COMPANIES:
            err(f'{qid}: a cross-company question needs at least one component for each company')
        # identity rules must be unambiguous: each canonical label is eligible for its own component and no other
        good = [c for c in comps if isinstance(c, dict) and not c.get('_bad_labels') and is_number(c.get('value'))
                and c.get('unit') in enums['unit'] and c.get('company') in VALUE_COMPANIES and c.get('period') in enums['period']]
        if len(good) == len(comps):
            for c in good:
                canon = {'label': c['label'], 'company': c['company'], 'period': c['period'], 'value': c['value'], 'unit': c['unit']}
                hits = [o['name'] for o in good if reference_scorer.eligible(o, canon) is not None]
                if hits != [c['name']]:
                    err(f"{qid}/{c['name']}: canonical label \"{c['label']}\" should match this component only, but the label rules match {hits}")
                else:
                    stats['identity'] += 1

        # evidence quotes
        if not evidence:
            err(f'{qid}: evidence_quote_key is empty')
        supported = {}
        for e in evidence:
            if not isinstance(e, dict) or not {'source', 'quote', 'supports'} <= set(e):
                err(f'{qid}: each evidence_quote_key entry needs "source", "quote" and "supports"')
                all_quotes_ok = False
                continue
            src, quote = e['source'], e['quote']
            if src not in TEXT_FILES or (scope and scope != 'both' and src != scope):
                err(f'{qid}: evidence source {src!r} does not fit company_scope {scope}')
                all_quotes_ok = False
                continue
            if not isinstance(quote, str) or len(norm(quote)) < 8:
                err(f'{qid}: evidence quote is empty or too short to be checked')
                all_quotes_ok = False
                continue
            if src in texts and norm(quote) not in norm(texts[src]):
                err(f'{qid}: evidence quote not found in {TEXT_FILES[src]}: "{quote[:80]}"')
                all_quotes_ok = False
                continue
            stats['quotes'] += 1
            if q and not any(co == src and norm(quote) in norm(ex) for co, ex in q.get('_parts', [])):
                err(f'{qid}: evidence quote is missing from the oracle_context: "{quote[:80]}"')
            if not isinstance(e['supports'], list) or any(s not in names for s in e['supports']):
                err(f"{qid}: evidence 'supports' {e['supports']} must list component names from {names}")
                continue
            for s in e['supports']:
                supported.setdefault(s, []).append(norm(quote))
        if scope == 'both' and {e.get('source') for e in evidence if isinstance(e, dict)} != {'costco', 'nike'}:
            err(f'{qid}: a cross-company question needs evidence quotes from both filings')
        for c in comps:
            if not isinstance(c, dict) or not is_number(c.get('value')):
                continue
            cname, quotes = c.get('name'), supported.get(c.get('name'), [])
            if not quotes:
                err(f'{qid}/{cname}: no evidence quote lists this component in "supports"')
                continue
            joined = ' \n '.join(quotes)
            if c.get('type') == 'reported' and not contains_number(joined, c['value']):
                err(f"{qid}/{cname}: reported value {c['value']} is not printed in its evidence quotes")
            if c.get('type') == 'derived' and c.get('formula'):
                try:
                    nums = formula_numbers(c['formula'])
                except SyntaxError:
                    nums = []
                for n in nums:
                    if n not in (1, 100) and not contains_number(joined, n):
                        err(f'{qid}/{cname}: formula input {n} is not printed in the evidence quotes for this component')
            for alt in c.get('accept_alternatives') or []:
                if isinstance(alt, dict) and alt.get('formula'):
                    try:
                        nums = formula_numbers(alt['formula'])
                    except SyntaxError:
                        nums = []
                    for n in nums:
                        if n not in (1, 100) and not contains_number(joined, n):
                            err(f'{qid}/{cname}: alternative formula input {n} is not printed in the evidence quotes')

        # leakage: the question must not contain a key value, and questions.csv must not carry key columns
        if q:
            for c in comps:
                if isinstance(c, dict) and is_number(c.get('value')) and abs(c['value']) >= 100 \
                        and contains_number(q['question'], c['value']):
                    err(f"{qid}: the question text contains the key value {c['value']}")

        if facts and scope:
            stats['facts'] += check_xbrl(qid, r['xbrl_check'], scope, facts, accn)

        # status and verification
        status = r['status']
        if not r['author'].strip():
            err(f'{qid}: answer-key author is empty')
        if status in STATUSES_UNVERIFIED:
            if r['verifier'].strip() or r['verified_on'].strip():
                err(f'{qid}: status {status} but verifier / verified_on are filled in; leave them empty until a teammate has verified the row')
        elif status in STATUSES_VERIFIED:
            if not r['verifier'].strip() or norm(r['verifier']).lower() == norm(r['author']).lower():
                err(f'{qid}: status {status} needs a verifier who is not the author')
            if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', r['verified_on'].strip()):
                err(f'{qid}: status {status} needs verified_on as YYYY-MM-DD')
        else:
            err(f'{qid}: status {status!r} is not one of {sorted(STATUSES_UNVERIFIED | STATUSES_VERIFIED)}')

        # a perfect answer built from the key must satisfy the answer schema
        if answer_schema and comps and all(isinstance(c, dict) for c in comps):
            r['_perfect'] = {'answerable': answerable, 'company': r['expected_company'], 'fiscal_period': r['expected_period'],
                             'values': [{'label': c.get('label'), 'company': c.get('company'), 'period': c.get('period'),
                                         'value': c.get('value'), 'unit': c.get('unit'), 'basis': c.get('basis')} for c in comps],
                             'answer_text': 'x',
                             'evidence': [{'source': e.get('source'), 'quote': e.get('quote')} for e in evidence if isinstance(e, dict)]}

    if len(errors) == n_err:
        ok(f'questions.csv: {len(questions)} rows, {len(pilot)} pilot; categories, scopes and question text valid')
        ok(f"oracle contexts: {stats['excerpts']} excerpts, each a verbatim substring of the frozen text; no question contains a key value")
        ok(f"answer_key.csv: all JSON cells parse; {stats['components']} components with valid units, bases, types and tolerances; "
           f"weights sum to 1 for every answerable row")
        ok(f"component identity: {stats['identity']} components carry company, fiscal year and label rules, and each canonical label "
           f"matches its own component only; no alternative substitutes a different figure")
        ok(f"formulas: {stats['formulas']} component formulas evaluate to the key value within tolerance")
        ok(f"evidence: {stats['quotes']} quotes found in the frozen text and in the matching oracle context; "
           f"every reported value and formula input is printed in its quotes")
        ok(f"Company Facts: {stats['facts']} xbrl_check assertions confirmed under the manifest accession numbers")
        unverified = [r['qid'] for r in key if r['status'] in STATUSES_UNVERIFIED]
        ok(f'status: ' + ', '.join(f'{n} {s}' for s, n in sorted(collections.Counter(r['status'] for r in key).items()))
           + '; verifier fields are consistent with each status')
    return stats


def check_with_jsonschema(answer_schema, key):
    try:
        import jsonschema
    except ImportError:
        warn(f'jsonschema is not installed; skipped validating model-shaped answers against {ANSWER_SCHEMA_FILE}')
        return None
    s = json.loads(json.dumps(answer_schema))
    s['properties']['values']['items']['properties']['value'] = {'type': ['number', 'null']}
    try:
        jsonschema.Draft7Validator.check_schema(s)
    except jsonschema.SchemaError as e:
        err(f'{ANSWER_SCHEMA_FILE} is not a valid JSON Schema ({e.message})')
        return None
    v = jsonschema.Draft7Validator(s)
    n = 0
    for r in key:
        doc = r.get('_perfect') or {'answerable': False, 'company': r['expected_company'], 'fiscal_period': r['expected_period'],
                                    'values': [], 'answer_text': 'Not disclosed.', 'evidence': []}
        problems = [e.message for e in v.iter_errors(doc)]
        if problems:
            err(f"{r['qid']}: an answer built from the key does not satisfy {ANSWER_SCHEMA_FILE} ({problems[0]})")
        else:
            n += 1
    ok(f'answer schema: an answer built from each of the {n} key rows validates against {ANSWER_SCHEMA_FILE}')
    return v


def check_scorer(root, key, schema_validator):
    """A perfect answer built from each key row must score as correct, and tests/scorer_cases.json must pass."""
    n_err = len(errors)
    for r in key:
        row = {'answerable': r['answerable'], 'expected_company': r['expected_company'], 'expected_period': r['expected_period'],
               'components': r['_components'], 'key_points': json.loads(r['key_points'])}
        doc = r.get('_perfect') or {'answerable': False, 'company': r['expected_company'], 'fiscal_period': r['expected_period'],
                                    'values': [], 'answer_text': 'Not disclosed.', 'evidence': []}
        judge = {'key_points_hit': len(row['key_points']), 'key_points_total': len(row['key_points']), 'contradiction_found': False}
        got = reference_scorer.score_case(row, doc, judge)
        want = 'CORRECT' if r['answerable'] == 'TRUE' else 'CORRECT_ABSTAIN'
        if got['final_outcome'] != want:
            err(f"{r['qid']}: an answer built from the key scores {got['final_outcome']} ({got['components']}), expected {want}")
    if len(errors) == n_err:
        ok(f'reference scorer: an answer built from each of the {len(key)} key rows scores CORRECT or CORRECT_ABSTAIN')
    rel = 'tests/scorer_cases.json'
    raw = read_bytes(root, rel)
    if raw is None:
        return
    try:
        doc = json.loads(raw)
        cases = doc['cases']
    except (json.JSONDecodeError, KeyError, TypeError) as e:
        err(f'{rel} is not valid ({e!r})')
        return
    n_err = len(errors)
    qids = {r['qid'] for r in key}
    ids = [c.get('id') for c in cases]
    if len(ids) != len(set(ids)):
        err(f'{rel}: duplicate case ids')
    for c in cases:
        if c.get('qid') not in qids:
            err(f"{rel}: case {c.get('id')} refers to unknown qid {c.get('qid')}")
        if schema_validator is not None and c.get('response') is not None:
            problems = [e.message for e in schema_validator.iter_errors(c['response'])]
            if problems:
                err(f"{rel}: case {c.get('id')} response does not satisfy {ANSWER_SCHEMA_FILE} ({problems[0]})")
    groups = {c.get('group') for c in cases}
    for need in ('swapped_values', 'swapped_years', 'no_reuse', 'abstention', 'narrative'):
        if need not in groups:
            err(f'{rel}: no test case in group "{need}"')
    if len(errors) == n_err:
        n, failures = reference_scorer.run_cases(root)
        for f in failures:
            err(f'{rel}: {f}')
        if not failures:
            ok(f'scorer test cases: {n} of {n} give the expected result, including swapped values, swapped fiscal years, '
               f'value reuse, contradictory abstentions and narrative misses')


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--root', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
    ap.add_argument('--expect-pilot', type=int, default=8, help='required number of pilot = Y rows (default 8)')
    args = ap.parse_args()
    root = os.path.abspath(args.root)

    texts, accn = check_manifest(root)
    facts = load_facts(root, accn) if accn else {}
    answer_schema, enums = check_schemas(root)
    questions = read_csv(root, 'data/questions.csv', Q_COLS)
    key = read_csv(root, 'data/answer_key.csv', K_COLS)
    if questions is not None and key is not None:
        ok('CSV files: both parse as UTF-8 with the runbook column names in order')
        if enums['unit']:
            check_rows(questions, key, texts, facts, accn, enums, answer_schema, args.expect_pilot)
            if answer_schema and not errors:
                schema_validator = check_with_jsonschema(answer_schema, key)
                if not errors:
                    check_scorer(root, key, schema_validator)
        else:
            err(f'cannot check rows: unit and basis enums could not be read from {ANSWER_SCHEMA_FILE}')
    check_prompts(root, key)

    print(f'FinBench-10K dataset check  ({root})')
    for m in passed:
        print(f'  PASS  {m}')
    for m in warnings:
        print(f'  WARN  {m}')
    for m in errors:
        print(f'  FAIL  {m}')
    print(f'\nRESULT: {"FAILED" if errors else "PASSED"}  ({len(passed)} checks passed, {len(warnings)} warnings, {len(errors)} errors)')
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main())

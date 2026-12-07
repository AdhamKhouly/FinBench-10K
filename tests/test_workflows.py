#!/usr/bin/env python3
"""Regression tests for the generated n8n workflows (WF-A, WF-B, WF-C).

    python3 tests/test_workflows.py            (needs python3 and node; no network, no cost)

The workflows are run by tests/n8n_sim.js, a small local executor in which GitHub, Vertex AI and
Google Sheets are replaced by local fakes. Model answers are scripted from tests/scorer_cases.json.
What is checked:
  - the exports are current, structurally sound and free of secrets and pinned data;
  - WF-B sends the same request as the working pilot for C01 / E1, builds the right context for
    every experiment, never puts answer-key content in a prompt, records failed requests, retries
    only failures, and stops before spending when the plan exceeds max_model_calls;
  - WF-C gives the result of tools/reference_scorer.py on all scorer cases and on randomly mutated
    answers, reuses judge results, and its summary numbers match an independent recomputation;
  - WF-A verifies the frozen inputs and freezes retrieval contexts.
"""
import collections
import csv
import io
import json
import os
import random
import re
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import build_workflows  # noqa: E402
import reference_scorer  # noqa: E402
import verify_scores  # noqa: E402

WF_A, WF_B, WF_C = 'WF-A-data-preparation.json', 'WF-B-benchmark-runner.json', 'WF-C-evaluation-analysis.json'
COMMIT = build_workflows.GITHUB_BASE.rstrip('/').split('/')[-1]
PILOT_HEADER = build_workflows.PILOT_COLUMNS
RESULTS, SCORED, SUMMARY, RETRIEVAL = 'Benchmark Results', 'Scored Results', 'Summary', 'Retrieval Contexts'
failures, passed = [], 0


def check(name, condition, detail=''):
    global passed
    if condition:
        passed += 1
    else:
        failures.append(f'{name}: {detail}' if detail else name)
        print(f'  FAIL {name} {detail}')


def read(path):
    return open(os.path.join(ROOT, path), encoding='utf-8').read()


def simulate(scenario):
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False, encoding='utf-8') as f:
        json.dump(scenario, f)
    try:
        out = subprocess.run(['node', os.path.join(ROOT, 'tests', 'n8n_sim.js'), f.name], capture_output=True, text=True)
    finally:
        os.unlink(f.name)
    if out.returncode != 0:
        raise RuntimeError('simulator crashed: ' + out.stderr[-2000:])
    return json.loads(out.stdout)


def table(sheets, title):
    tab = sheets.get(title) or {'header': [], 'rows': []}
    return [dict(zip(tab['header'], row)) for row in tab['rows']]


def empty_results_tab():
    return {'header': list(PILOT_HEADER), 'rows': []}


def wrap(answer):
    return {'answer': answer}


QUESTIONS = list(csv.DictReader(io.StringIO(read('data/questions.csv'), newline='')))
KEY_ROWS = list(csv.DictReader(io.StringIO(read('data/answer_key.csv'), newline='')))
KEY = reference_scorer.load_key(ROOT)
CASES = json.loads(read('tests/scorer_cases.json'))['cases']
FILINGS = {'costco': read('frozen/costco_fy2026.txt'), 'nike': read('frozen/nike_fy2026.txt')}
BOTH = '=== COSTCO 10-K FY2026 ===\n' + FILINGS['costco'] + '\n\n=== NIKE 10-K FY2026 ===\n' + FILINGS['nike']
C03_CORRECT = {
    'answerable': True, 'company': 'Costco', 'fiscal_period': 'FY2026',
    'values': [{'label': 'United States segment total revenue', 'company': 'Costco', 'period': 'FY2026', 'value': 219823,
                'unit': 'USD_millions', 'basis': 'GAAP_reported'},
               {'label': 'U.S. share of total revenue', 'company': 'Costco', 'period': 'FY2026', 'value': 72.51,
                'unit': 'percent', 'basis': 'derived_from_GAAP'}],
    'answer_text': 'U.S. segment revenue was 219,823 million, 72.51% of total revenue.',
    'evidence': [{'source': 'costco', 'quote': '| Total revenue | 219,823 | 200,046 | 184,143 |'},
                 {'source': 'costco', 'quote': '| Total revenue | 303,154 | 275,235 | 254,453 |'}]}
GOOD = {'C03': C03_CORRECT}
for _c in CASES:
    if _c['expect'].get('final_outcome') in ('CORRECT', 'CORRECT_ABSTAIN') and _c['qid'] not in GOOD:
        GOOD[_c['qid']] = _c['response']
PASS_JUDGE = {q: {'quote_supports_answer': True, 'key_points_hit': len(KEY[q]['key_points']),
                  'key_points_total': len(KEY[q]['key_points']), 'contradiction_found': False, 'reasoning': 'All key points hit.'}
              for q in KEY}
# Text that exists only in the answer key and must never reach the answering model.
FORBIDDEN = ['label_all_of', 'label_none_of', 'tolerance_abs', 'accept_alternatives', 'evidence_quote_key', 'key_points',
             'common_errors', 'PENDING_VERIFICATION', 'AUDITED']
for _r in KEY_ROWS:
    FORBIDDEN += json.loads(_r['key_points']) + json.loads(_r['common_errors']) + [_r['evidence_location']]


# --------------------------------------------------------------------------------------------
def test_static():
    print('static checks')
    for filename, build in build_workflows.FILES.items():
        on_disk = read('workflows/' + filename)
        fresh = build_workflows.sanitize(build().export())
        check(f'{filename} is up to date with tools/build_workflows.py', on_disk == fresh, 'run python3 tools/build_workflows.py')
    secret = re.compile(r'ya29\.|AIza[0-9A-Za-z_\-]{30}|-----BEGIN|private_key|client_secret|refresh_token|access_token'
                        r'|Bearer\s+[A-Za-z0-9._\-]{16,}|"(?:token|apiKey|password)"\s*:', re.I)
    pilot_versions = build_workflows.VERSION
    for filename in sorted(f for f in os.listdir(os.path.join(ROOT, 'workflows')) if f.endswith('.json')):
        text = read('workflows/' + filename)
        wf = json.loads(text)
        check(f'{filename}: no secrets', not secret.search(text), str(secret.findall(text)[:3]))
        private = re.findall(r'docs\.google\.com/spreadsheets/d/(?!YOUR_GOOGLE_SHEET_ID)[\w-]+|"instanceId"|"project_id",\s*"value":\s*"(?!YOUR_GCP_PROJECT_ID)[^"]*"', text)
        check(f'{filename}: public export has no spreadsheet ID, instance ID or GCP project', not private, str(private[:3]))
        check(f'{filename}: public export has no credential IDs',
              all(c['id'] == 'REPLACE_AFTER_IMPORT' for n in wf['nodes'] for c in (n.get('credentials') or {}).values()))
        check(f'{filename}: no pinned data', wf.get('pinData') in ({}, None))
        check(f'{filename}: no static data', not wf.get('staticData'))
        names = [n['name'] for n in wf['nodes']]
        check(f'{filename}: node names unique', len(names) == len(set(names)))
        for n in wf['nodes']:
            for cred in (n.get('credentials') or {}).values():
                check(f'{filename}/{n["name"]}: credential is a reference only', set(cred) == {'id', 'name'}, str(cred))
            check(f'{filename}/{n["name"]}: node version known from the pilot or the course templates',
                  pilot_versions.get(n['type']) == n['typeVersion'], f"{n['type']} {n['typeVersion']}")
        targets = {t['node'] for src in wf['connections'].values() for out in src['main'] for t in (out or [])}
        check(f'{filename}: connections name existing nodes', (targets | set(wf['connections'])) <= set(names))
        if filename in build_workflows.FILES:
            reachable = [n['name'] for n in wf['nodes'] if n['type'].endswith('manualTrigger')]
            for name in reachable:
                for out in wf['connections'].get(name, {'main': []})['main']:
                    reachable += [t['node'] for t in (out or []) if t['node'] not in reachable]
            orphans = [n['name'] for n in wf['nodes'] if not n['type'].endswith('stickyNote') and n['name'] not in reachable]
            check(f'{filename}: every node is connected', not orphans, str(orphans))
    for filename in (WF_A, WF_B):
        wf = json.loads(read('workflows/' + filename))
        urls = [n['parameters'].get('url', '') for n in wf['nodes']]
        check(f'{filename}: never loads the answer key', not any('answer_key' in u for u in urls))
        check(f'{filename}: no node reads the answer key', not any("answer_key.csv" in n['parameters'].get('jsCode', '') for n in wf['nodes']))
    b = json.loads(read('workflows/' + WF_B))
    by_name = {n['name']: n for n in b['nodes']}
    pilot = build_workflows.PILOT_NODES
    names = lambda creds: {k: v['name'] for k, v in creds.items()}
    check('WF-B keeps the pilot bearer credential', names(by_name['Call Vertex AI']['credentials']) == names(pilot['Call Vertex AI']['credentials']))
    for k in ('method', 'authentication', 'genericAuthType', 'sendHeaders', 'headerParameters', 'sendBody', 'specifyBody'):
        check(f'WF-B Call Vertex AI keeps pilot setting {k}', by_name['Call Vertex AI']['parameters'][k] == pilot['Call Vertex AI']['parameters'][k])
    check('WF-B Call Vertex AI keeps the pilot URL', by_name['Call Vertex AI']['parameters']['url'] == pilot['Call Vertex AI']['parameters']['url'])
    check('WF-B saves to the pilot spreadsheet and tab',
          by_name['Save Benchmark Results']['parameters']['documentId']['value'] == build_workflows.PLACEHOLDER_SHEET
          and by_name['Save Benchmark Results']['parameters']['sheetName']['value'] == pilot['Save Benchmark Results']['parameters']['sheetName']['value']
          and names(by_name['Save Benchmark Results']['credentials']) == names(pilot['Save Benchmark Results']['credentials']))
    config = {a['name']: a['value'] for a in by_name['Experiment Configuration']['parameters']['assignments']['assignments']}
    check('WF-B default selection is the pilot question and experiment', (config['experiments'], config['question_filter'], config['dry_run']) == ('E1', 'C01', False))
    check('WF-B default runs follow the runbook (E0 x1, E1-E4 x3)', (config['runs'], config['e0_runs'], config['first_run_number']) == (3, 1, 1))
    check('WF-B default generation settings follow the runbook (model-default temperature, MEDIUM thinking, 8192 output tokens)',
          (config['temperature'], config['thinking_level'], config['max_output_tokens']) == ('', 'MEDIUM', 8192))
    check('WF-B default cost guard is 10 calls', config['max_model_calls'] == 10)
    check('WF-B pins a commit', re.fullmatch(r'[0-9a-f]{7,40}', COMMIT) is not None, COMMIT)


def test_pilot_parity():
    print('WF-B: single C01 / E1 run sends the pilot prompt with the runbook generation settings')
    r = simulate({'sheets': {RESULTS: empty_results_tab()}, 'answers': {'C01': [wrap(GOOD['C01'])]}, 'keep_user_text': True,
                  'forbidden_in_answer_prompt': FORBIDDEN,
                  'steps': [{'workflow': WF_B, 'config': {'Experiment Configuration': {'runs': 1}}, 'capture': ['Run Summary', 'Build Run Plan']},
                            {'workflow': WF_B, 'label': 'defaults', 'capture': ['Run Summary']}]})
    step = r['steps'][0]
    check('single run succeeds', step['ok'], step.get('error', ''))
    check('exactly one model call', len(step['calls']) == 1)
    check('default configuration then makes only the 2 remaining C01 / E1 runs', r['steps'][1]['ok'] and len(r['steps'][1]['calls']) == 2,
          r['steps'][1].get('error', ''))
    call = step['calls'][0]
    prompt = read('prompts/answer_v2.txt')
    system, user = re.search(r'=== SYSTEM ===\s*([\s\S]*?)=== USER ===\s*([\s\S]*)', prompt).groups()
    q = next(x for x in QUESTIONS if x['qid'] == 'C01')
    expected_user = user.strip().replace('{{context}}', FILINGS['costco']).replace('{{qid}}', 'C01').replace('{{question}}', q['question'])
    check('user prompt is the pilot prompt', call['user_text'] == expected_user)
    check('system instruction is the pilot system instruction', call['system_chars'] == len(system.strip()))
    check('generation settings are the runbook settings (no temperature sent)', call['generation_config'] == {
        'maxOutputTokens': 8192, 'responseMimeType': 'application/json', 'responseSchema': '<schema>',
        'thinkingConfig': {'thinkingLevel': 'MEDIUM'}}, str(call['generation_config']))
    check('run_id records the settings', call['run_id'] == f'E1|gemini-3.8-flash|C01|r1|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|{COMMIT}', call['run_id'])
    check('request body has the pilot fields in the pilot order', call['body_keys'] == ['systemInstruction', 'contents', 'generationConfig'])
    check('same model, project and location as the pilot', (call['model'], call['project'], call['location']) == ('gemini-3.8-flash', build_workflows.PLACEHOLDER_PROJECT, 'global'))
    check('bearer credential attached', call['auth'] is True)
    rows = table(r['sheets'], RESULTS)
    check('one row per call saved', len(rows) == 3)
    row = rows[0]
    check('row keeps the pilot columns first', r['sheets'][RESULTS]['header'][:len(PILOT_HEADER)] == PILOT_HEADER)
    check('sheet stays within 26 columns', len(r['sheets'][RESULTS]['header']) <= 26, str(len(r['sheets'][RESULTS]['header'])))
    check('row records status, latency, tokens and versions',
          row['status'] == 'OK' and isinstance(row['latency_ms'], int) and row['input_tokens'] > 50000 and row['thinking_tokens'] == 100
          and row['prompt_version'] == 'ANS_v2' and row['schema_version'] == 'ANSWER_SCHEMA_v2' and row['git_commit'] == COMMIT, str(row)[:300])
    check('row holds raw and parsed answer', json.loads(row['model_answer']) == GOOD['C01'] and json.loads(row['raw_answer']) == GOOD['C01'])
    check('answer key is not written by WF-B', row.get('answer_key', '') == '')
    check('schema compliance recorded', row['parse_success'] is True and row['schema_valid'] is True)


def test_all_experiments():
    print('WF-B: every experiment, context selection, leakage, failures, retry')
    answers = {q: [wrap(a)] for q, a in GOOD.items()}
    answers['N02'] = [{'http': 429, 'error': 'Resource exhausted', 'status': 'RESOURCE_EXHAUSTED'}] + answers['N02']
    answers['C03'] = [{'raw': '{"answerable": tru', 'finish_reason': 'MAX_TOKENS'}] + answers['C03']
    answers['C02'] = [{'no_candidate': True}] + answers['C02']
    answers['N03'] = [{'network_error': 'ETIMEDOUT'}] + answers['N03']
    bad_schema = dict(GOOD['C01'], company='Tesco')
    answers['C01'] = [wrap(bad_schema)] + answers['C01']
    everything = {'Experiment Configuration': {'experiments': 'ALL', 'question_filter': 'ALL', 'runs': 3, 'max_model_calls': 200}}
    pilot_row = ['E1', 1, 'gemini-3.8-flash', 'C01', 'A_extract', 'old pilot row', '{}', '{}', '{}', True, True, 1, 1, 1, 3, 't']
    r = simulate({
        'sheets': {RESULTS: {'header': list(PILOT_HEADER), 'rows': [pilot_row]}}, 'answers': answers, 'keep_user_text': True,
        'forbidden_in_answer_prompt': FORBIDDEN, 'judges_by_qid': PASS_JUDGE,
        'steps': [
            {'workflow': WF_B, 'label': 'E3 before WF-A', 'config': {'Experiment Configuration': {'experiments': 'E3'}}},
            {'workflow': WF_A, 'label': 'prepare', 'config': {'Data Prep Configuration': {'retrieval_method': 'bm25'}}, 'capture': ['Data Preparation Report']},
            {'workflow': WF_B, 'label': 'over budget', 'config': {'Experiment Configuration': {'experiments': 'ALL', 'question_filter': 'ALL', 'runs': 3}}},
            {'workflow': WF_B, 'label': 'dry run', 'config': {'Experiment Configuration': dict(everything['Experiment Configuration'], dry_run=True)}, 'capture': ['Dry Run Preview']},
            {'workflow': WF_B, 'label': 'full', 'config': everything, 'capture': ['Run Summary']},
            {'workflow': WF_B, 'label': 'retry', 'config': everything, 'capture': ['Run Summary']},
            {'workflow': WF_B, 'label': 'nothing left', 'config': everything, 'capture': ['Dry Run Preview']},
            {'workflow': WF_C, 'label': 'score', 'capture': ['Analysis Report', 'Report File']},
            {'workflow': WF_C, 'label': 'score again', 'capture': ['Analysis Report']},
        ]})
    s = {step['label']: step for step in r['steps']}
    check('E3 without WF-A stops with a clear message and no call', not s['E3 before WF-A']['ok'] and 'Run WF-A' in s['E3 before WF-A']['error']
          and not s['E3 before WF-A']['calls'], s['E3 before WF-A'].get('error', ''))
    check('WF-A runs', s['prepare']['ok'], s['prepare'].get('error', ''))
    check('plan above max_model_calls stops before any call', not s['over budget']['ok'] and 'max_model_calls' in s['over budget']['error']
          and not s['over budget']['calls'], s['over budget'].get('error', ''))
    preview = s['dry run']['outputs']['Dry Run Preview']
    check('dry run makes no call and plans 104 runs (E0 x1, E1-E4 x3, 8 questions)', s['dry run']['ok'] and not s['dry run']['calls'] and len(preview) == 104, str(len(preview)))
    check('dry run plan per experiment', collections.Counter(p['experiment_id'] for p in preview) == {'E0': 8, 'E1': 24, 'E2': 24, 'E3': 24, 'E4': 24})
    check('E2 uses the large model, the others the small model',
          {(p['experiment_id'], p['model']) for p in preview} == {('E0', 'gemini-3.8-flash'), ('E1', 'gemini-3.8-flash'), ('E2', 'gemini-4-argon'),
                                                                   ('E3', 'gemini-3.8-flash'), ('E4', 'gemini-3.8-flash')})
    full = s['full']
    check('full batch runs', full['ok'], full.get('error', ''))
    calls = full['calls']
    check('104 model calls, all with the bearer credential', len(calls) == 104 and all(c['auth'] for c in calls), str(len(calls)))
    check('no answer-key text in any prompt', not any(c['leak'] for c in calls), str([c['leak'] for c in calls if c['leak']][:2]))
    retrieval = {x['qid']: x for x in table(r['sheets'], RETRIEVAL)}
    prompt_user = re.search(r'=== USER ===\s*([\s\S]*)', read('prompts/answer_v2.txt')).group(1).strip()
    wrong = []
    for c in calls:
        exp, model, qid = c['run_id'].split('|')[:3]
        q = next(x for x in QUESTIONS if x['qid'] == qid)
        context = {'E0': '[NO CONTEXT PROVIDED]', 'E1': BOTH if q['company_scope'] == 'both' else FILINGS.get(q['company_scope']),
                   'E3': retrieval[qid]['retrieved_context'], 'E4': q['oracle_context']}
        context['E2'] = context['E1']
        expected = prompt_user.replace('{{context}}', context[exp]).replace('{{qid}}', qid).replace('{{question}}', q['question'])
        if c['user_text'] != expected or c['model'] != model:
            wrong.append(c['run_id'])
    check('every experiment sends the context its definition requires', not wrong, str(wrong[:3]))
    e1 = {c['run_id'].split('|')[2] + c['run_id'].split('|')[3]: c for c in calls if c['run_id'].startswith('E1|')}
    e2 = {c['run_id'].split('|')[2] + c['run_id'].split('|')[3]: c for c in calls if c['run_id'].startswith('E2|')}
    check('E1 and E2 send the same request apart from the model',
          all(e1[k]['user_text'] == e2[k]['user_text'] and e1[k]['generation_config'] == e2[k]['generation_config'] for k in e1))
    summary = full['outputs']['Run Summary'][0]
    check('run summary counts failures', summary['calls_made'] == 104 and summary['failed'] == 4 and summary['schema_invalid'] == 1, str(summary)[:300])
    rows = table(r['sheets'], RESULTS)
    first_pass = [x for x in rows if x.get('run_id')][:104]
    statuses = collections.Counter(x['status'] for x in first_pass)
    check('every failed request is saved with its status', statuses == {'OK': 100, 'HTTP_ERROR': 2, 'PARSE_ERROR': 1, 'NO_CANDIDATE': 1}, str(statuses))
    errors = {x['status'] + ':' + x['error'] for x in first_pass if x['status'] != 'OK'}
    check('failure rows carry the error text', any('429' in e for e in errors) and any('ETIMEDOUT' in e for e in errors)
          and any('MAX_TOKENS' in e for e in errors) and any('blockReason' in e for e in errors), str(errors))
    invalid = [x for x in first_pass if x['status'] == 'OK' and x['schema_valid'] is not True]
    check('schema violation is recorded, answer kept', len(invalid) == 1 and 'enum' in invalid[0]['schema_errors'] and invalid[0]['model_answer'])
    ids = [p['run_id'] for p in preview]
    check('every run_id in the plan is unique', len(set(ids)) == 104)
    check('plan items are numbered 1..104 and say 104 planned calls', [p['plan_index'] for p in preview] == list(range(1, 105))
          and {p['planned_calls'] for p in preview} == {104})
    check('plan is every experiment x run x question of the runbook design',
          set(ids) == {f"{e}|{'gemini-4-argon' if e == 'E2' else 'gemini-3.8-flash'}|{q['qid']}|r{n}|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|{COMMIT}"
                       for e in ('E0', 'E1', 'E2', 'E3', 'E4') for n in range(1, 2 if e == 'E0' else 4) for q in QUESTIONS})
    check('plan summary states the arithmetic', 'full_plan=104; skipped_completed=0; planned_calls=104' in preview[0]['plan_summary'], preview[0]['plan_summary'])
    retry = s['retry']
    check('re-executing retries only the 4 failed runs', retry['ok'] and len(retry['calls']) == 4 and retry['outputs']['Run Summary'][0]['failed'] == 0, str(len(retry['calls'])))
    check('a third execution has nothing to do and makes no call', s['nothing left']['ok'] and not s['nothing left']['calls']
          and s['nothing left']['outputs']['Dry Run Preview'][0].get('nothing_to_do') is True)
    check('all rows fit the sheet', len(r['sheets'][RESULTS]['header']) <= 26 and len(rows) == 1 + 104 + 4)

    # ---- WF-C on that batch ----
    score = s['score']
    check('WF-C runs', score['ok'], score.get('error', ''))
    scored = table(r['sheets'], SCORED)
    check('one scored row per run; pilot row without run_id ignored', len(scored) == 104 and len({x['run_id'] for x in scored}) == 104)
    judge_calls = [c for c in score['calls'] if c['kind'] == 'judge']
    needs = sum(1 for x in scored if x['qid'] in ('N01', 'X01'))
    check('judge called only where the spec requires it', len(judge_calls) == needs == 26 and len(score['calls']) == 26, f'{len(judge_calls)} vs {needs}')
    outcomes = collections.Counter(x['final_outcome'] for x in scored)
    check('scripted correct answers score CORRECT / CORRECT_ABSTAIN', outcomes == {'CORRECT': 90, 'CORRECT_ABSTAIN': 13, 'CONFIDENT_ERROR': 1}, str(outcomes))
    check('no judge call on re-scoring (results reused)', s['score again']['ok'] and not s['score again']['calls'])
    check('re-scoring gives the same rows', table(r['sheets'], SCORED) and
          [(x['run_id'], x['final_outcome']) for x in table(r['sheets'], SCORED)] == [(x['run_id'], x['final_outcome']) for x in scored])
    check('scored and summary tabs fit 26 columns', len(r['sheets'][SCORED]['header']) <= 26 and len(r['sheets'][SUMMARY]['header']) <= 26)
    report = score['outputs']['Analysis Report'][0]['report_markdown']
    check('report has the comparison tables', all(h in report for h in ('## 1. Quality by configuration', '## 2. Tokens, latency and cost', 'E2 (gemini-4-argon)')))
    check('report has no draft-key note for the audited key', 'still marked as drafts' not in report)
    check('report file is produced', score['outputs']['Report File'][0]['binary']['data']['fileName'] == 'finbench_report.md')
    check_summary(scored, table(r['sheets'], SUMMARY), first_pass + [x for x in rows if x.get('run_id')][104:])
    # Python audit tool agrees with the sheet, and notices a tampered score.
    results_rows = [dict(x, model_answer=x['model_answer']) for x in rows]
    check('tools/verify_scores.py agrees with every scored row', verify_scores.verify(results_rows, scored, ROOT) == [])
    tampered = [dict(x) for x in scored]
    tampered[0]['final_outcome'] = 'PARTIAL'
    check('tools/verify_scores.py catches a changed score', len(verify_scores.verify(results_rows, tampered, ROOT)) == 1)
    print('    bm25 retrieval hit (key evidence found in the retrieved context): '
          + ', '.join(f"{x['group']}={x['retrieval_hit_rate']}" for x in table(r['sheets'], SUMMARY) if x['table'] == 'by_config_question' and x['experiment_id'] == 'E3'))


def check_summary(scored, summary, result_rows):
    """Recompute the headline numbers independently of the workflow code."""
    squash = lambda t: ' '.join(str(t).split())
    filings = {k: squash(v) for k, v in FILINGS.items()}
    latest = {}
    for x in result_rows:
        if x['run_id'] not in latest or x['status'] == 'OK':
            latest[x['run_id']] = x
    for cfg in [x for x in summary if x['table'] == 'by_config']:
        mine = [x for x in scored if x['experiment_id'] == cfg['experiment_id'] and x['model'] == cfg['model']]
        correct = [x for x in mine if x['final_outcome'] in ('CORRECT', 'CORRECT_ABSTAIN')]
        runs = sorted({x['run_number'] for x in mine})
        per_run = [sum(1 for x in correct if x['run_number'] == n) / sum(1 for x in mine if x['run_number'] == n) for n in runs]
        mean = sum(per_run) / len(per_run)
        check(f"summary {cfg['experiment_id']}: accuracy", abs(cfg['accuracy'] - mean) < 1e-4, f"{cfg['accuracy']} vs {mean}")
        if len(per_run) > 1:
            sd = (sum((p - mean) ** 2 for p in per_run) / (len(per_run) - 1)) ** 0.5
            check(f"summary {cfg['experiment_id']}: SD across runs", abs(cfg['accuracy_sd'] - sd) < 1e-4, f"{cfg['accuracy_sd']} vs {sd}")
        found = cited = 0
        for x in mine:
            answer = json.loads(latest[x['run_id']]['model_answer'])
            ev = answer.get('evidence') or []
            found += bool(ev) and all(squash(e['quote']) and squash(e['quote']) in filings[e['source']] for e in ev)
            cited += bool(ev)
        # Answers that quote nothing are left out of evidence accuracy, not counted as good or bad citations.
        check(f"summary {cfg['experiment_id']}: evidence accuracy", abs(cfg['evidence_accuracy'] - found / cited) < 1e-4, f"{cfg['evidence_accuracy']} vs {found / cited}")
        check(f"summary {cfg['experiment_id']}: every planned run completed", cfg['n_completed'] == cfg['n_cases'] == len(mine))
        tokens = [latest[x['run_id']]['input_tokens'] for x in mine]
        check(f"summary {cfg['experiment_id']}: mean input tokens", abs(cfg['mean_input_tokens'] - sum(tokens) / len(tokens)) <= 0.5)
        price = build_workflows.PRICE_SHEET[cfg['model']]
        cost = sum((latest[x['run_id']]['input_tokens'] * price['input_per_mtok'] + (latest[x['run_id']]['output_tokens'] + latest[x['run_id']]['thinking_tokens'])
                    * price['output_per_mtok']) / 1e6 for x in mine)
        check(f"summary {cfg['experiment_id']}: cost per call", abs(cfg['cost_per_call_usd'] - cost / len(mine)) < 2e-6, f"{cfg['cost_per_call_usd']} vs {cost / len(mine)}")
        check(f"summary {cfg['experiment_id']}: schema compliance and exec-fail rate",
              abs(cfg['schema_compliance'] - sum(1 for x in mine if x['schema_valid'] is True) / len(mine)) < 1e-4 and cfg['exec_fail_rate'] == 0)
        check(f"summary {cfg['experiment_id']}: abstention accuracy", cfg['abstention_accuracy'] == 1)


def test_plan_integrity():
    print('WF-B: plan integrity with completed runs, duplicated sheet rows and duplicated items')
    done = f'E1|gemini-3.8-flash|C01|r1|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|{COMMIT}'
    other_settings = f'E1|gemini-3.8-flash|C02|r1|ANS_v2|SCH_v2|t0-m4096|{COMMIT}'
    failed = f'E1|gemini-3.8-flash|C03|r1|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|{COMMIT}'
    header = build_workflows.RUN_COLUMNS
    def existing(run_id, status):
        return [dict(results_row(run_id, run_id.split('|')[2] if run_id else 'C01', 'E1', 1, GOOD['C01']), status=status)[h] for h in header]
    # cloud-like sheet: an old pilot row, the completed run (three times over), a run under other settings, a failed run
    rows = [existing('', ''), existing(done, 'OK'), existing(done, 'OK'), existing(done, 'OK'), existing(other_settings, 'OK'), existing(failed, 'HTTP_ERROR')]
    everything = {'experiments': 'ALL', 'question_filter': 'ALL', 'runs': 3}
    prep = {'workflow': WF_A, 'config': {'Data Prep Configuration': {'retrieval_method': 'bm25'}}}

    def base():
        return {'sheets': {RESULTS: {'header': list(header), 'rows': [list(x) for x in rows]}}, 'answers': {q: [wrap(a)] for q, a in GOOD.items()}}
    sc = base()
    sc['steps'] = [prep,
                   {'workflow': WF_B, 'label': 'dry', 'config': {'Experiment Configuration': dict(everything, dry_run=True)}, 'capture': ['Dry Run Preview']},
                   {'workflow': WF_B, 'label': 'guard', 'config': {'Experiment Configuration': dict(everything, max_model_calls=102)}},
                   {'workflow': WF_B, 'label': 'strings', 'config': {'Experiment Configuration': {'experiments': ' e0 , E1;E1 all ', 'question_filter': 'ALL', 'runs': '3', 'e0_runs': '1',
                                                                                                    'first_run_number': '1', 'dry_run': 'true', 'max_model_calls': '10'}}, 'capture': ['Dry Run Preview']}]
    r = simulate(sc)
    # the Retrieval Contexts tab holding every row twice must not change the plan either
    sc2 = base()
    sc2['steps'] = [prep]
    doubled = simulate(sc2)['sheets']
    doubled[RETRIEVAL]['rows'] = doubled[RETRIEVAL]['rows'] * 2
    r2 = simulate({'sheets': doubled, 'answers': sc['answers'], 'steps': [
        {'workflow': WF_B, 'label': 'dry', 'config': {'Experiment Configuration': dict(everything, dry_run=True)}, 'capture': ['Dry Run Preview']}]})
    for label, step in (('cloud-like sheet', r['steps'][1]), ('duplicated retrieval rows', r2['steps'][0]), ('configuration typed as text', r['steps'][3])):
        preview = step['outputs']['Dry Run Preview'] if step['ok'] else []
        check(f'{label}: dry run is 103 unique runs (104 minus the one completed) and no call', step['ok'] and len(preview) == 103
              and len({p['run_id'] for p in preview}) == 103 and done not in {p['run_id'] for p in preview} and not step['calls'], step.get('error', str(len(preview))))
    preview = r['steps'][1]['outputs']['Dry Run Preview']
    check('a failed run and a run completed under other settings are planned again', {failed, other_settings.replace('t0-m4096', 'tdefault-m8192-thMEDIUM')} <= {p['run_id'] for p in preview})
    check('guard stops a 103-call plan at max_model_calls = 102 before any call', not r['steps'][2]['ok'] and '103 model calls' in r['steps'][2]['error'] and not r['steps'][2]['calls'], r['steps'][2].get('error', ''))
    # fault injection: n8n delivering the plan items several times must never turn into extra calls
    for node, mode in (('Build Run Plan', True), ('Dry Run', True), ('Build Run Plan', False), ('Live Runs', False)):
        sc3 = base()
        sc3['duplicate_output_of'] = {node: 15}
        sc3['steps'] = [prep, {'workflow': WF_B, 'config': {'Experiment Configuration': dict(everything, dry_run=mode, max_model_calls=200)}, 'capture': ['Dry Run Preview']}]
        step = simulate(sc3)['steps'][1]
        if mode:
            check(f'dry run: items duplicated after "{node}" are reported, not shown as a plan', not step['ok'] and '1545 item(s)' in step['error'] and not step['calls'], step.get('error', 'no error'))
        else:
            check(f'live run: items duplicated after "{node}" stop the loop after the 103 planned calls', not step['ok'] and 'not in the plan' in step['error']
                  and len(step['calls']) == 103 and len({c['run_id'] for c in step['calls']}) == 103, step.get('error', 'no error') + f" calls={len(step['calls'])}")


def results_row(run_id, qid, experiment, run_number, response, status='OK'):
    q = next(x for x in QUESTIONS if x['qid'] == qid)
    ok = response is not None and status == 'OK'
    return {'experiment_id': experiment, 'run_number': run_number, 'model': 'gemini-3.8-flash', 'qid': qid, 'category': q['category'],
            'question': q['question'], 'model_answer': json.dumps(response) if ok else '', 'raw_answer': json.dumps(response) if ok else 'not json',
            'answer_key': '', 'parse_success': ok, 'schema_valid': ok, 'input_tokens': 1000, 'output_tokens': 100, 'thinking_tokens': 50,
            'total_tokens': 1150, 'timestamp': '2026-12-05T00:00:00Z', 'run_id': run_id, 'status': status if ok or status != 'OK' else 'PARSE_ERROR',
            'error': '', 'latency_ms': 1200, 'schema_errors': '', 'context_mode': 'full_filing', 'prompt_version': 'ANS_v2',
            'schema_version': 'ANSWER_SCHEMA_v2', 'git_commit': COMMIT, 'metadata_json': '{"settings":"tdefault-m8192-thMEDIUM","cached_tokens":null}'}


def score_in_workflow(entries, extra_config=None):
    """entries: list of (run_id, qid, response, judge or None). Returns (scored rows by run_id, sim result)."""
    rows = [results_row(run_id, qid, 'E1', i + 1, response) for i, (run_id, qid, response, _) in enumerate(entries)]
    header = build_workflows.RUN_COLUMNS
    judges = {run_id: dict(judge, quote_supports_answer=True, reasoning='scripted', key_points_total=judge.get('key_points_total', 0),
                           key_points_hit=judge.get('key_points_hit', 0), contradiction_found=bool(judge.get('contradiction_found')))
              for run_id, _, _, judge in entries if judge is not None}
    config = {'Evaluation Configuration': dict({'max_judge_calls': 100000}, **(extra_config or {}))}
    r = simulate({'sheets': {RESULTS: {'header': header, 'rows': [[x[h] for h in header] for x in rows]}}, 'judges': judges,
                  'steps': [{'workflow': WF_C, 'config': config, 'capture': ['Build Judge Requests']}]})
    return {x['run_id']: x for x in table(r['sheets'], SCORED)}, r


def compare(name, got, want):
    """Compare one scored sheet row with a reference_scorer.score_case result."""
    details = json.loads(got['details_json'])
    have = {'final_outcome': got['final_outcome'], 'deterministic_outcome': got['deterministic_outcome'],
            'numeric_case_score': None if got['numeric_case_score'] == '' else got['numeric_case_score'],
            'abstention_status': got['abstention_status'], 'narrative_status': got['narrative_status'],
            'l2_entity_period_ok': None if got['l2_entity_period_ok'] == '' else got['l2_entity_period_ok'],
            'l7_abstain_match': None if got['l7_abstain_match'] == '' else got['l7_abstain_match'],
            'components': json.loads(got['components_json']), 'extra_values': details['extra_values'], 'hints': details['hints']}
    return [f'{name}: {k} workflow={have[k]!r} reference={want[k]!r}' for k in have if have[k] != want[k]]


def test_scorer_cases():
    print('WF-C: scorer cases and parity with tools/reference_scorer.py')
    entries = [(f"case|{c['id']}", c['qid'], c['response'], c.get('judge')) for c in CASES]
    scored, r = score_in_workflow(entries)
    check('WF-C scores all scorer cases', r['steps'][0]['ok'] and len(scored) == len(CASES), r['steps'][0].get('error', ''))
    wrong = []
    for c in CASES:
        got = scored.get(f"case|{c['id']}")
        if not got:
            wrong.append(c['id'] + ': missing')
            continue
        details = json.loads(got['details_json'])
        flat = dict(got, components=json.loads(got['components_json']), extra_values=details['extra_values'], hints=details['hints'],
                    numeric_case_score=None if got['numeric_case_score'] == '' else got['numeric_case_score'],
                    l2_entity_period_ok=None if got['l2_entity_period_ok'] == '' else got['l2_entity_period_ok'])
        for field, want in c['expect'].items():
            have = flat.get(field)
            if field == 'components':
                have = {k: have.get(k) for k in want}
            if field == 'hints':
                if [h for h in want if h not in have]:
                    wrong.append(f"{c['id']}: hints {have}")
                continue
            if have != want:
                wrong.append(f"{c['id']}: {field} expected {want!r}, got {have!r}")
        wrong += compare(c['id'], got, reference_scorer.score_case(KEY[c['qid']], c['response'], c.get('judge')))
    check(f'all {len(CASES)} cases in tests/scorer_cases.json give the expected result in WF-C', not wrong, '; '.join(wrong[:5]))

    # ---- randomly mutated answers: the workflow must agree with the Python reference on every one ----
    rng = random.Random(808)
    labels = sorted({c['label'] for k in KEY.values() for c in k['components']} | {p for k in KEY.values() for c in k['components'] for g in c['label_all_of'] for p in g}
                    | {'Net sales', 'Operating income', 'EBIT margin', 'Revenue growth excluding currency changes', 'Total revenue growth', 'Something else'})
    units = list(reference_scorer.DIMENSION)
    bases = ['GAAP_reported', 'derived_from_GAAP', 'non_GAAP', 'company_defined_KPI', 'not_applicable']
    texts = ['Not disclosed.', 'It was about $1,285 million.', 'Fiscal 2026 figure per Item 8 of the 10-K.', 'Roughly eleven percent of sales.', '']
    entries = []
    for i in range(600):
        qid = rng.choice(list(KEY))
        k = KEY[qid]
        base = json.loads(json.dumps(GOOD[qid]))
        values = base.get('values') or [{'label': c['label'], 'company': c['company'], 'period': c['period'], 'value': c['value'],
                                         'unit': c['unit'], 'basis': c['basis']} for c in k['components']]
        if rng.random() < 0.3:
            values = [{'label': c['label'], 'company': c['company'], 'period': c['period'], 'value': c['value'], 'unit': c['unit'], 'basis': c['basis']}
                      for c in rng.choice(list(KEY.values()))['components']] + values
        for v in values:
            roll = rng.random()
            if roll < 0.12: v['value'] = rng.choice([-v['value'] if isinstance(v['value'], (int, float)) else 1, 0, None, 3797, 297247, (v['value'] or 1) * 1000, (v['value'] or 1) / 100, 10.13])
            elif roll < 0.22: v['unit'] = rng.choice(units)
            elif roll < 0.32: v['basis'] = rng.choice(bases)
            elif roll < 0.44: v['label'] = rng.choice(labels) + rng.choice(['', ' (FY2026)', ' & other', ', net'])
            elif roll < 0.50: v['company'] = rng.choice(['Costco', 'Nike'])
            elif roll < 0.56: v['period'] = rng.choice(['FY2026', 'FY2025', 'FY2024', 'other'])
        rng.shuffle(values)
        if rng.random() < 0.15 and values: values = values[:-1]
        if rng.random() < 0.1 and len(values) > 1: values[0], values[1] = dict(values[0], value=values[1]['value']), dict(values[1], value=values[0]['value'])
        base['values'] = values
        if rng.random() < 0.2: base['answerable'] = rng.choice([True, False, None])
        if rng.random() < 0.1: base['company'] = rng.choice(['Costco', 'Nike', 'Both', 'Unknown'])
        if rng.random() < 0.15: base['fiscal_period'] = rng.choice(['FY2025', "FY'26", 'fiscal 2026 (52 weeks ended 2026-08-30)', '2025-2026', 'FY26', ''])
        if rng.random() < 0.4: base['answer_text'] = rng.choice(texts)
        if qid == 'C04' and rng.random() < 0.6: base['answerable'], base['values'] = False, ([] if rng.random() < 0.7 else values)
        response = None if rng.random() < 0.03 else base
        judge = None if rng.random() < 0.3 else {'key_points_hit': rng.randint(0, len(k['key_points'])), 'key_points_total': len(k['key_points']),
                                                  'contradiction_found': rng.random() < 0.3}
        entries.append((f'fuzz|{i}', qid, response, judge))
    scored, r = score_in_workflow(entries)
    check('WF-C scores all mutated answers', r['steps'][0]['ok'] and len(scored) == len(entries), r['steps'][0].get('error', ''))
    wrong, used_judge = [], 0
    judged = {x['run_id'] for x in (r['steps'][0]['outputs']['Build Judge Requests'] or []) if x.get('kind') == 'judge'}
    for run_id, qid, response, judge in entries:
        applied = judge if run_id in judged else None      # the workflow asks the judge only when the spec needs it
        used_judge += applied is not None
        if run_id in scored:
            wrong += compare(run_id, scored[run_id], reference_scorer.score_case(KEY[qid], response, applied))
    check(f'workflow scorer equals the Python reference on {len(entries)} mutated answers ({used_judge} judged)', not wrong, '; '.join(wrong[:5]))
    outcomes = collections.Counter(x['final_outcome'] for x in scored.values())
    check('mutated answers exercise every outcome class', len(outcomes) >= 8, str(dict(outcomes)))
    print('    outcome mix of mutated answers: ' + ', '.join(f'{k}={v}' for k, v in sorted(outcomes.items())))


def test_judge_controls():
    print('WF-C: judge controls, ignored rows')
    entries = [('j|1', 'X01', GOOD['X01'], None), ('j|2', 'C04', dict(GOOD['C04'], answer_text='Not disclosed; perhaps $1,285 million.'), None),
               ('j|3', 'C01', GOOD['C01'], None)]
    scored, r = score_in_workflow(entries, {'judge_mode': 'off'})
    check('judge_mode off makes no call and leaves judge cases pending', r['steps'][0]['ok'] and not r['steps'][0]['calls']
          and [scored[k]['final_outcome'] for k in ('j|1', 'j|2', 'j|3')] == ['PENDING_JUDGE', 'PENDING_JUDGE', 'CORRECT'], str(r['steps'][0].get('error')))
    scored, r = score_in_workflow(entries, {'max_judge_calls': 1})
    check('judge calls above max_judge_calls stop before any call', not r['steps'][0]['ok'] and 'max_judge_calls' in r['steps'][0]['error'] and not r['steps'][0]['calls'])
    scored, r = score_in_workflow(entries)   # no scripted judge -> the fake returns HTTP 500
    check('a failed judge call is recorded, not dropped', r['steps'][0]['ok'] and scored['j|1']['final_outcome'] == 'PENDING_JUDGE'
          and 'judge_failed' in scored['j|1']['error_tags'] and json.loads(scored['j|1']['details_json'])['judge']['ok'] is False)
    scored, r = score_in_workflow(entries, {'judge_mode': 'all'})
    check('judge_mode all also judges quote support (L5)', len([c for c in r['steps'][0]['calls'] if c['kind'] == 'judge']) == 3)
    header = build_workflows.RUN_COLUMNS
    rows = [results_row('a|1', 'C01', 'E1', 1, GOOD['C01']), dict(results_row('', 'C01', 'E1', 1, GOOD['C01'])),
            dict(results_row('a|3', 'C01', 'E1', 2, GOOD['C01']), git_commit='0000000'),
            results_row('a|4', 'C02', 'E1', 1, None, status='HTTP_ERROR'), results_row('a|4', 'C02', 'E1', 1, GOOD['C02'])]
    r = simulate({'sheets': {RESULTS: {'header': header, 'rows': [[x[h] for h in header] for x in rows]}},
                  'steps': [{'workflow': WF_C, 'capture': ['Analysis Report']}]})
    scored = table(r['sheets'], SCORED)
    check('rows without run_id or from another commit are ignored; a retried run is scored once from its successful attempt',
          r['steps'][0]['ok'] and sorted((x['run_id'], x['final_outcome']) for x in scored) == [('a|1', 'CORRECT'), ('a|4', 'CORRECT')], str(scored)[:300])
    # Duplicates, pilot settings and API failures (the situation of the real 5 December sheet).
    official = 'x|m|C01|r%d|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|' + COMMIT
    pilot_run = dict(results_row('x|m|C01|r1|ANS_v2|SCH_v2|t0-m4096|' + COMMIT, 'C01', 'E1', 1, GOOD['C01']), metadata_json='{"settings":"t0-m4096"}')
    wrong = dict(GOOD['C01'], values=[dict(GOOD['C01']['values'][0], value=1)])
    rows = [pilot_run,
            results_row(official % 1, 'C01', 'E1', 1, None, status='HTTP_ERROR'), results_row(official % 1, 'C01', 'E1', 1, GOOD['C01']),
            results_row(official % 1, 'C01', 'E1', 1, None, status='HTTP_ERROR'),          # a later failed attempt must not replace the success
            results_row(official % 2, 'C01', 'E1', 2, None, status='HTTP_ERROR'), results_row(official % 2, 'C01', 'E1', 2, None, status='HTTP_ERROR'),
            results_row(official % 3, 'C01', 'E1', 3, wrong)]
    r = simulate({'sheets': {RESULTS: {'header': header, 'rows': [[x[h] for h in header] for x in rows]}},
                  'steps': [{'workflow': WF_C, 'capture': ['Analysis Report']}]})
    scored = {x['run_id']: x for x in table(r['sheets'], SCORED)}
    check('a pilot run with other generation settings is not scored', r['steps'][0]['ok'] and sorted(scored) == [official % 1, official % 2, official % 3], str(sorted(scored)))
    check('one row per run_id; a success is kept over earlier and later failed attempts; an unresolved failure stays EXEC_FAIL',
          [scored[official % n]['final_outcome'] for n in (1, 2, 3)] == ['CORRECT', 'EXEC_FAIL', 'CONFIDENT_ERROR'], str([x['final_outcome'] for x in scored.values()]))
    cfg = next(x for x in table(r['sheets'], SUMMARY) if x['table'] == 'by_config')
    check('API failures are excluded from accuracy and reported as exec-fail rate',
          (cfg['n_cases'], cfg['n_completed']) == (3, 2) and abs(cfg['accuracy'] - 0.5) < 1e-9 and abs(cfg['exec_fail_rate'] - 0.3333) < 1e-3
          and abs(cfg['confident_error_rate'] - 0.5) < 1e-9 and cfg['schema_compliance'] == 1, str(cfg))
    report = r['steps'][0]['outputs']['Analysis Report'][0]['report_markdown']
    check('report explains ignored pilot settings and incomplete configurations',
          'generation settings other than tdefault-m8192-thMEDIUM' in report and '1 of 3 planned runs got no response from the API' in report, report[-900:])
    r = simulate({'sheets': {RESULTS: {'header': header, 'rows': [[x[h] for h in header] for x in rows]}},
                  'steps': [{'workflow': WF_C, 'config': {'Evaluation Configuration': {'official_settings': ''}}}]})
    check('official_settings empty scores every settings group', r['steps'][0]['ok'] and len(table(r['sheets'], SCORED)) == 4)
    r = simulate({'sheets': {RESULTS: empty_results_tab()}, 'steps': [{'workflow': WF_C}]})
    check('WF-C with nothing to score says so', not r['steps'][0]['ok'] and 'Run WF-B first' in r['steps'][0]['error'])


def test_data_preparation():
    print('WF-A: frozen input checks and retrieval')
    r = simulate({'steps': [
        {'workflow': WF_A, 'label': 'bm25', 'config': {'Data Prep Configuration': {'retrieval_method': 'bm25'}}, 'capture': ['Data Preparation Report']},
        {'workflow': WF_A, 'label': 'embedding', 'capture': ['Data Preparation Report', 'Build Embedding Batches']}]})
    bm25, emb = r['steps']
    check('bm25 retrieval makes no API call', bm25['ok'] and not bm25['calls'], bm25.get('error', ''))
    report = bm25['outputs']['Data Preparation Report'][0]
    check('all frozen-input checks pass (characters, SHA-256, tables, oracle excerpts)', len(report['checks']) >= 9 and all(c['result'] == 'PASS' for c in report['checks']))
    check('embedding retrieval runs and replaces the frozen rows', emb['ok'] and len(table(r['sheets'], RETRIEVAL)) == 8, emb.get('error', ''))
    batches = emb['outputs']['Build Embedding Batches']
    check('embedding requests carry the bearer credential and at most 20 texts', all(c['auth'] and c['texts'] <= 20 for c in emb['calls']) and len(emb['calls']) == len(batches))
    rows = table(r['sheets'], RETRIEVAL)
    check('retrieval rows record method, settings and commit', all(x['retrieval_method'] == 'embedding:text-embedding-005' and x['top_k'] == 8 and x['git_commit'] == COMMIT for x in rows))
    x01 = next(x for x in rows if x['qid'] == 'X01')
    check('cross-company question retrieves 8 chunks per company under the two headers',
          x01['retrieved_context'].startswith('=== COSTCO 10-K FY2026 ===\n') and '\n\n=== NIKE 10-K FY2026 ===\n' in x01['retrieved_context']
          and len(json.loads(x01['chunk_previews'])) == 16)
    for x in rows:
        chunks = [c for part in re.split(r'=== [A-Z]+ 10-K FY2026 ===\n', x['retrieved_context']) for c in part.split('\n\n[...]\n\n') if c.strip()]
        ok = all(c.strip() in FILINGS['costco'] or c.strip() in FILINGS['nike'] for c in chunks)
        check(f"{x['qid']}: every retrieved chunk is verbatim filing text", ok and len(chunks) == (16 if x['company_scope'] == 'both' else 8), str(len(chunks)))
    check('retrieval contexts fit a sheet cell', all(x['context_chars'] < 45000 for x in rows))
    r = simulate({'embedding_error': 'Publisher model not found', 'steps': [{'workflow': WF_A}]})
    check('a rejected embedding call stops with a clear message', not r['steps'][0]['ok'] and 'bm25' in r['steps'][0]['error'], r['steps'][0].get('error', ''))


def main():
    test_static()
    test_pilot_parity()
    test_all_experiments()
    test_plan_integrity()
    test_scorer_cases()
    test_judge_controls()
    test_data_preparation()
    print(f"\nworkflow tests: {passed} of {passed + len(failures)} checks passed" + ('' if not failures else '  -> FAILED'))
    return 1 if failures else 0


if __name__ == '__main__':
    sys.exit(main())

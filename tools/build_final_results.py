#!/usr/bin/env python3
"""Build the final, canonical FinBench-10K results from the saved spreadsheet snapshot.

    python3 tools/build_final_results.py

Reads   results/raw/sheet_snapshot_2026-12-05/*.csv   (export of the live results spreadsheet)
Writes  results/final/                                 (see results/final/README.md)

No network call is made and no model is called. WF-C is executed locally with tests/n8n_sim.js on
the saved rows; judge results stored in the snapshot's Scored Results tab are reused. If a judge
call would be needed, the build stops instead of calling anything.

The script then recomputes every headline metric in Python, independently of the workflow code,
and stops if the two disagree. results/final/metrics.json is the single source of the numbers
used in the report, the deck and the website.
"""
import collections
import csv
import hashlib
import json
import math
import os
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import build_workflows  # noqa: E402
import reference_scorer  # noqa: E402
import verify_scores  # noqa: E402

SNAPSHOT = os.path.join(ROOT, 'results', 'raw', 'sheet_snapshot_2026-12-05')
FINAL = os.path.join(ROOT, 'results', 'final')
OFFICIAL_SETTINGS = 'tdefault-m8192-thMEDIUM'
PLAN = {'E0': 1, 'E1': 3, 'E2': 3, 'E3': 3, 'E4': 3}          # repeats per experiment (runbook 7.1)
MODELS = {'E0': 'gemini-3.8-flash', 'E1': 'gemini-3.8-flash', 'E2': 'gemini-4-argon', 'E3': 'gemini-3.8-flash', 'E4': 'gemini-3.8-flash'}
CORRECT = ('CORRECT', 'CORRECT_ABSTAIN')
csv.field_size_limit(10 ** 9)


def read_csv(path):
    with open(path, encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


def write_csv(name, rows, columns):
    with open(os.path.join(FINAL, name), 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=columns, extrasaction='ignore', lineterminator='\n')
        w.writeheader()
        for r in rows:
            w.writerow({c: ('' if r.get(c) is None else r.get(c)) for c in columns})


def write_json(name, obj):
    with open(os.path.join(FINAL, name), 'w', encoding='utf-8') as f:
        json.dump(obj, f, indent=2, ensure_ascii=False)
        f.write('\n')


def num(v):
    if v in ('', None):
        return None
    return float(v)


def mean(a):
    return sum(a) / len(a) if a else None


def sd(a):
    if len(a) < 2:
        return None
    m = mean(a)
    return (sum((x - m) ** 2 for x in a) / (len(a) - 1)) ** 0.5


def quantile(a, q):
    if not a:
        return None
    s = sorted(a)
    pos = (len(s) - 1) * q
    lo, hi = int(pos), min(int(pos) + 1, len(s) - 1)
    return s[lo] + (s[hi] - s[lo]) * (pos - lo)


def share(rows, test):
    return (sum(1 for r in rows if test(r)) / len(rows)) if rows else None


def rnd(v, d=4):
    """Round half up, as JavaScript's Math.round does in the workflow code."""
    if v is None:
        return None
    x = math.floor(v * 10 ** d + 0.5) / 10 ** d
    return int(x) if d == 0 else x


def tab(rows):
    header = list(rows[0].keys()) if rows else []
    return {'header': header, 'rows': [[r[h] for h in header] for r in rows]}


def run_wf_c(results, previous_scores, retrieval):
    """Execute the WF-C export on the saved rows with the local simulator."""
    scenario = {
        'sheets': {'Benchmark Results': tab(results), 'Scored Results': tab(previous_scores), 'Retrieval Contexts': tab(retrieval)},
        'steps': [{'workflow': 'WF-C-evaluation-analysis.json', 'capture': ['Analysis Report', 'Build Judge Requests']}],
    }
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False, encoding='utf-8') as f:
        json.dump(scenario, f)
    try:
        out = subprocess.run(['node', os.path.join(ROOT, 'tests', 'n8n_sim.js'), f.name], capture_output=True, text=True)
    finally:
        os.unlink(f.name)
    if out.returncode != 0:
        raise SystemExit('simulator crashed: ' + out.stderr[-2000:])
    r = json.loads(out.stdout)
    step = r['steps'][0]
    if not step['ok']:
        raise SystemExit('WF-C failed: ' + step['error'])
    if step['calls']:
        raise SystemExit(f"WF-C wanted {len(step['calls'])} judge call(s); saved judge results do not cover the canonical runs. Nothing was called.")
    table = lambda t: [dict(zip(r['sheets'][t]['header'], row)) for row in r['sheets'][t]['rows']]
    return table('Scored Results'), table('Summary'), step['outputs']['Analysis Report'][0]['report_markdown']


def settings_of(row):
    try:
        m = json.loads(row.get('metadata_json') or '{}')
        if m.get('settings'):
            return m['settings']
    except ValueError:
        pass
    parts = (row.get('run_id') or '').split('|')
    return parts[6] if len(parts) > 6 else ''


def http_code(error):
    return error[5:8] if error.startswith('HTTP ') else ''


def main():
    os.makedirs(FINAL, exist_ok=True)
    results = read_csv(os.path.join(SNAPSHOT, 'benchmark_results.csv'))
    previous = read_csv(os.path.join(SNAPSHOT, 'scored_results.csv'))
    retrieval = read_csv(os.path.join(SNAPSHOT, 'retrieval_contexts.csv'))
    questions = {q['qid']: q for q in read_csv(os.path.join(ROOT, 'data', 'questions.csv'))}
    key = reference_scorer.load_key(ROOT)
    for k in key.values():                       # the scorer leaves the fields it does not use as JSON text
        for f in ('components', 'key_points', 'evidence_quote_key'):
            if isinstance(k.get(f), str):
                k[f] = json.loads(k[f] or '[]')
    filings = {k: ' '.join(open(os.path.join(ROOT, 'frozen', f), encoding='utf-8').read().split())
               for k, f in (('costco', 'costco_fy2026.txt'), ('nike', 'nike_fy2026.txt'))}
    prices = build_workflows.PRICE_SHEET
    commit = build_workflows.GITHUB_BASE.rstrip('/').split('/')[-1]

    # ------------------------------------------------------------------ 1. canonical selection
    planned = [f"{e}|{MODELS[e]}|{q}|r{n}|ANS_v2|SCH_v2|{OFFICIAL_SETTINGS}|{commit}"
               for e in PLAN for n in range(1, PLAN[e] + 1) for q in questions]
    assert len(planned) == len(set(planned)) == 104
    attempts = collections.defaultdict(list)
    history = []
    for i, r in enumerate(results):
        rid = (r.get('run_id') or '').strip()
        if not rid:
            disposition = 'excluded_legacy_no_run_id'
        elif settings_of(r) != OFFICIAL_SETTINGS:
            disposition = 'excluded_pilot_settings'
        elif rid not in planned:
            disposition = 'excluded_not_in_plan'
        else:
            disposition = 'pending'
            attempts[rid].append(i)
        history.append(dict(r, sheet_row=i + 2, settings=settings_of(r), http_code=http_code(r.get('error') or ''), disposition=disposition))
    canonical_index = {}
    for rid, idx in attempts.items():
        ok = [i for i in idx if results[i]['status'] == 'OK']
        assert len(ok) <= 1, f'{rid}: more than one successful attempt'
        chosen = ok[-1] if ok else idx[-1]
        canonical_index[rid] = chosen
        for n, i in enumerate(idx, 1):
            history[i]['attempt_number'] = n
            history[i]['attempts_for_run'] = len(idx)
            if i == chosen:
                history[i]['disposition'] = 'canonical_success' if ok else 'canonical_unresolved_failure'
            else:
                history[i]['disposition'] = 'superseded_failed_attempt' if results[i]['status'] != 'OK' else 'superseded'
    missing = [p for p in planned if p not in canonical_index]
    assert not missing, f'planned runs with no row in the snapshot: {missing[:3]}'
    assert not any(h['disposition'] in ('pending', 'excluded_not_in_plan', 'superseded') for h in history)

    # ------------------------------------------------------------------ 2. WF-C on the saved rows
    scored, summary, report = run_wf_c(results, previous, retrieval)
    scored_by_id = {s['run_id']: s for s in scored}
    assert sorted(scored_by_id) == sorted(planned) and len(scored) == 104, 'WF-C did not score exactly the 104 planned runs'
    mismatches = verify_scores.verify(results, scored, ROOT)
    assert not mismatches, mismatches[:3]

    # ------------------------------------------------------------------ 3. canonical run table
    runs = []
    for rid in planned:
        raw, s = results[canonical_index[rid]], scored_by_id[rid]
        details = json.loads(s['details_json'])
        meta = json.loads(raw.get('metadata_json') or '{}')
        answer = json.loads(raw['model_answer']) if raw['status'] == 'OK' else None
        evidence = (answer or {}).get('evidence') or []
        found = sum(1 for e in evidence if ' '.join(str(e.get('quote', '')).split()) and ' '.join(str(e['quote']).split()) in filings.get(str(e.get('source', '')).lower(), ''))
        inp, out_t, think = num(raw['input_tokens']), num(raw['output_tokens']), num(raw['thinking_tokens'])
        cached = meta.get('cached_tokens') or 0
        p = prices[raw['model']]
        cost = cost_nocache = None
        if inp is not None:
            gen = ((out_t or 0) + (think or 0)) * p['output_per_mtok']
            cost = round(((inp - cached) * p['input_per_mtok'] + cached * p['cached_input_per_mtok'] + gen) / 1e6, 6)
            cost_nocache = round((inp * p['input_per_mtok'] + gen) / 1e6, 6)
            assert abs(cost - float(s['est_cost_usd'])) < 1.5e-6, (rid, cost, s['est_cost_usd'])
        runs.append({
            'run_id': rid, 'experiment_id': raw['experiment_id'], 'model': raw['model'], 'run_number': int(float(raw['run_number'])),
            'qid': raw['qid'], 'category': raw['category'], 'company_scope': questions[raw['qid']]['company_scope'],
            'key_answerable': key[raw['qid']]['answerable'] == 'TRUE',
            'exec_status': raw['status'], 'http_code': http_code(raw.get('error') or ''), 'error': (raw.get('error') or '')[:200],
            'attempts': len(attempts[rid]), 'timestamp': raw['timestamp'], 'context_mode': raw.get('context_mode', ''),
            'final_outcome': s['final_outcome'], 'deterministic_outcome': s['deterministic_outcome'],
            'numeric_case_score': s['numeric_case_score'], 'abstention_status': s['abstention_status'], 'narrative_status': s['narrative_status'],
            'l2_entity_period_ok': s['l2_entity_period_ok'], 'l7_abstain_match': s['l7_abstain_match'],
            'components_json': s['components_json'], 'error_tags': s['error_tags'],
            'model_answerable': None if answer is None else answer.get('answerable'),
            'schema_valid': raw['schema_valid'] == 'TRUE' if raw['status'] == 'OK' else None,
            'quotes_total': len(evidence) if answer is not None else None, 'quotes_found': found if answer is not None else None,
            'retrieval_hit': details.get('retrieval_hit'),
            'judge_mode': (details.get('judge') or {}).get('mode'), 'judge_key_points_hit': (details.get('judge') or {}).get('key_points_hit'),
            'judge_key_points_total': (details.get('judge') or {}).get('key_points_total'),
            'input_tokens': inp, 'cached_input_tokens': cached if inp is not None else None, 'output_tokens': out_t, 'thinking_tokens': think,
            'latency_ms': num(raw['latency_ms']) if raw['status'] == 'OK' else None,
            'est_cost_usd': cost, 'est_cost_usd_no_cache': cost_nocache,
            'values_sig': json.dumps(sorted('|'.join(str(v.get(k)) for k in ('company', 'period', 'unit', 'basis', 'value')) for v in (answer or {}).get('values') or [])),
            'model_answer': raw['model_answer'] if answer is not None else '',
            'judge': details.get('judge'),
        })

    # ------------------------------------------------------------------ 4. metrics, recomputed here
    def metrics(rows):
        completed = [r for r in rows if r['exec_status'] != 'HTTP_ERROR']
        parsed = [r for r in rows if r['exec_status'] == 'OK']
        cited = [r for r in parsed if r['quotes_total']]
        answerable = [r for r in completed if r['key_answerable']]
        unanswerable = [r for r in completed if not r['key_answerable']]
        run_numbers = sorted({r['run_number'] for r in rows})
        per_run = [share([r for r in completed if r['run_number'] == n], lambda r: r['final_outcome'] in CORRECT) for n in run_numbers]
        per_run = [v for v in per_run if v is not None]
        by_q = collections.defaultdict(list)
        for r in completed:
            by_q[r['qid']].append(r)
        repeated = [g for g in by_q.values() if len(g) >= 2]
        consistent = [g for g in repeated if all(r['final_outcome'] == g[0]['final_outcome'] and r['values_sig'] == g[0]['values_sig'] for r in g)]
        costs = [r['est_cost_usd'] for r in rows if r['est_cost_usd'] is not None]
        costs_nc = [r['est_cost_usd_no_cache'] for r in rows if r['est_cost_usd_no_cache'] is not None]
        n_correct = sum(1 for r in completed if r['final_outcome'] in CORRECT)
        lat = [r['latency_ms'] for r in parsed if r['latency_ms'] is not None]
        hits = [r['retrieval_hit'] for r in rows if r['retrieval_hit'] in (True, False)]
        quotes_total = sum(r['quotes_total'] for r in parsed)
        tok = lambda f: [r[f] for r in rows if r[f] is not None]
        return {
            'n_planned': len(rows), 'n_completed': len(completed), 'n_api_failed': len(rows) - len(completed), 'repeats': len(run_numbers),
            'n_correct': n_correct,
            'accuracy': rnd(mean(per_run)), 'accuracy_sd_across_repeats': rnd(sd(per_run)), 'accuracy_per_repeat': [rnd(v) for v in per_run],
            'numeric_accuracy': rnd(share(answerable, lambda r: float(r['numeric_case_score'] or 0) == 1 and r['l2_entity_period_ok'] is True)),
            'mean_numeric_score': rnd(mean([float(r['numeric_case_score'] or 0) for r in answerable])),
            'n_answerable_completed': len(answerable), 'n_unanswerable_completed': len(unanswerable),
            'confident_error_rate': rnd(share(completed, lambda r: r['final_outcome'] == 'CONFIDENT_ERROR')),
            'abstention_accuracy': rnd(share(parsed, lambda r: r['l7_abstain_match'] is True)),
            'false_abstain_rate_answerable': rnd(share(answerable, lambda r: r['final_outcome'] == 'FALSE_ABSTAIN')),
            'correct_abstain_rate_unanswerable': rnd(share(unanswerable, lambda r: r['final_outcome'] == 'CORRECT_ABSTAIN')),
            'evidence_answers_with_quotes': len(cited), 'evidence_answers_without_quotes': len(parsed) - len(cited),
            'evidence_accuracy': rnd(share(cited, lambda r: r['quotes_found'] == r['quotes_total'])),
            'evidence_quotes_total': quotes_total, 'evidence_quotes_verbatim': sum(r['quotes_found'] for r in parsed),
            'schema_compliance': rnd(share(completed, lambda r: r['schema_valid'] is True)),
            'exec_fail_rate': rnd(share(rows, lambda r: r['exec_status'] != 'OK')),
            'consistency': rnd(len(consistent) / len(repeated)) if repeated else None,
            'consistency_questions': len(repeated), 'consistent_questions': len(consistent),
            'mean_input_tokens': rnd(mean(tok('input_tokens')), 0), 'mean_cached_input_tokens': rnd(mean(tok('cached_input_tokens')), 0),
            'mean_output_tokens': rnd(mean(tok('output_tokens')), 0), 'mean_thinking_tokens': rnd(mean(tok('thinking_tokens')), 0),
            'total_input_tokens': sum(tok('input_tokens')) or None, 'total_output_tokens': sum(tok('output_tokens')) or None,
            'total_thinking_tokens': sum(tok('thinking_tokens')) or None,
            'latency_median_ms': rnd(quantile(lat, 0.5), 0), 'latency_p90_ms': rnd(quantile(lat, 0.9), 0),
            'latency_min_ms': min(lat) if lat else None, 'latency_max_ms': max(lat) if lat else None,
            'est_cost_per_call_usd': rnd(mean(costs), 6), 'est_cost_total_usd': rnd(sum(costs), 6) if costs else None,
            'est_cost_per_correct_usd': rnd(sum(costs) / n_correct, 6) if n_correct and costs else None,
            'est_cost_per_call_usd_no_cache': rnd(mean(costs_nc), 6),
            'est_cost_per_correct_usd_no_cache': rnd(sum(costs_nc) / n_correct, 6) if n_correct and costs_nc else None,
            'retrieval_hit_rate': rnd(share(hits, bool)) if hits else None,
            'outcomes': dict(collections.Counter(r['final_outcome'] for r in rows)),
        }

    def group(rows, field):
        g = collections.defaultdict(list)
        for r in rows:
            g[r[field]].append(r)
        return {k: metrics(v) for k, v in sorted(g.items())}

    by_exp = collections.defaultdict(list)
    for r in runs:
        by_exp[r['experiment_id']].append(r)
    configs = {e: metrics(by_exp[e]) for e in PLAN}

    # ---- cross-check against the WF-C summary tab (independent implementations must agree)
    pairs = [('n_cases', 'n_planned'), ('n_completed', 'n_completed'), ('accuracy', 'accuracy'), ('accuracy_sd', 'accuracy_sd_across_repeats'),
             ('numeric_accuracy', 'numeric_accuracy'), ('mean_numeric_score', 'mean_numeric_score'), ('confident_error_rate', 'confident_error_rate'),
             ('abstention_accuracy', 'abstention_accuracy'), ('evidence_accuracy', 'evidence_accuracy'), ('schema_compliance', 'schema_compliance'),
             ('exec_fail_rate', 'exec_fail_rate'), ('mean_input_tokens', 'mean_input_tokens'), ('mean_output_tokens', 'mean_output_tokens'),
             ('mean_thinking_tokens', 'mean_thinking_tokens'), ('latency_median_ms', 'latency_median_ms'), ('latency_p90_ms', 'latency_p90_ms'),
             ('cost_per_call_usd', 'est_cost_per_call_usd'), ('cost_per_correct_usd', 'est_cost_per_correct_usd'), ('consistency', 'consistency'),
             ('retrieval_hit_rate', 'retrieval_hit_rate')]
    compared = 0
    tables = {'by_config': lambda e: configs[e], }
    for row in summary:
        rows = [r for r in by_exp[row['experiment_id']] if row['table'] == 'by_config'
                or (row['table'] == 'by_config_category' and r['category'] == row['group'])
                or (row['table'] == 'by_config_question' and r['qid'] == row['group'])]
        mine = metrics(rows)
        for theirs, ours in pairs:
            a, b = row[theirs], mine[ours]
            a = None if a == '' else float(a)
            if (a is None) != (b is None) or (a is not None and abs(a - b) > (0.51 if 'tokens' in ours or 'latency' in ours else 2e-4 if 'cost' not in ours else 2e-6)):
                raise SystemExit(f"WF-C summary and Python disagree: {row['table']} {row['experiment_id']} {row['group']} {theirs}: {a} vs {b}")
            compared += 1

    # ---- reliability (all attempts, including excluded and superseded ones)
    reliability = {}
    for e in PLAN:
        h = [x for x in history if x['experiment_id'] == e and x['disposition'].startswith(('canonical', 'superseded'))]
        final = [x for x in h if x['disposition'].startswith('canonical')]
        reliability[e] = {
            'model': MODELS[e], 'planned_runs': len(final), 'attempts': len(h),
            'completed_runs': sum(1 for x in final if x['disposition'] == 'canonical_success'),
            'unresolved_runs': sum(1 for x in final if x['disposition'] == 'canonical_unresolved_failure'),
            'attempts_by_result': dict(collections.Counter('OK' if x['status'] == 'OK' else 'HTTP ' + x['http_code'] for x in h)),
            'final_error_of_unresolved_runs': dict(collections.Counter('HTTP ' + x['http_code'] for x in final if x['status'] != 'OK')),
            'first_attempt_utc': min(x['timestamp'] for x in h), 'last_attempt_utc': max(x['timestamp'] for x in h),
        }

    # ---- retrieval diagnostics per question (E3)
    retrieval_info = {}
    for r in retrieval:
        ctx = ' '.join(r['retrieved_context'].split())
        quotes = [q for q in key[r['qid']]['evidence_quote_key'] if q.get('supports')]
        e3 = [x for x in by_exp['E3'] if x['qid'] == r['qid']]
        retrieval_info[r['qid']] = {
            'method': r['retrieval_method'], 'top_k': int(float(r['top_k'])), 'chunk_size': int(float(r['chunk_size'])),
            'chunk_overlap': int(float(r['chunk_overlap'])), 'chunks_indexed': r['chunks_indexed'], 'context_chars': int(float(r['context_chars'])),
            'context_sha256': r['context_sha256'],
            'key_quotes': [{'quote': q['quote'], 'in_retrieved_context': ' '.join(q['quote'].split()) in ctx} for q in quotes],
            'all_key_quotes_retrieved': (all(' '.join(q['quote'].split()) in ctx for q in quotes) if quotes else None),
            'e3_outcomes': [x['final_outcome'] for x in e3], 'chunks': json.loads(r['chunk_previews']),
        }

    # ---- judge and embedding costs that the per-call figures leave out
    judge_rows = [r['judge'] for r in runs if r['judge']]
    jp = prices['gemini-3.8-flash']
    judge_cost = sum(((j.get('input_tokens') or 0) * jp['input_per_mtok'] + ((j.get('output_tokens') or 0) + (j.get('thinking_tokens') or 0)) * jp['output_per_mtok']) / 1e6 for j in judge_rows)

    excluded = [x for x in history if x['disposition'].startswith('excluded')]
    by_question = {e: group(by_exp[e], 'qid') for e in PLAN}
    by_category = {e: group(by_exp[e], 'category') for e in PLAN}
    by_company = {e: group(by_exp[e], 'company_scope') for e in PLAN}
    flash = [r for r in runs if r['experiment_id'] != 'E2']
    tag_counts = collections.Counter(t for r in runs for t in r['error_tags'].split('; ') if t)
    e1, e3, e4 = configs['E1'], configs['E3'], configs['E4']
    metrics_doc = {
        'generated_from': 'results/raw/sheet_snapshot_2026-12-05 (export of the live results spreadsheet, 5 December 2026)',
        'git_commit_of_inputs': commit, 'scorer': 'SCORER_SPEC_v2', 'judge': 'JUDGE_v2 (gemini-3.8-flash, mode required)',
        'official_settings': OFFICIAL_SETTINGS,
        'answer_key_status': 'AUDITED (AI-assisted audit against the filings, SEC HTML and XBRL facts; docs/ANSWER_KEY_AUDIT.md)',
        'counts': {
            'sheet_rows': len(results), 'planned_runs': len(planned), 'canonical_runs': len(runs),
            'completed_runs': sum(1 for r in runs if r['exec_status'] == 'OK'),
            'completed_flash_runs': sum(1 for r in flash if r['exec_status'] == 'OK'),
            'completed_argon_runs': sum(1 for r in by_exp['E2'] if r['exec_status'] == 'OK'),
            'unresolved_api_failures': sum(1 for r in runs if r['exec_status'] != 'OK'),
            'superseded_failed_attempts': sum(1 for x in history if x['disposition'] == 'superseded_failed_attempt'),
            'excluded_legacy_no_run_id': sum(1 for x in excluded if x['disposition'] == 'excluded_legacy_no_run_id'),
            'excluded_pilot_settings': sum(1 for x in excluded if x['disposition'] == 'excluded_pilot_settings'),
            'planned_by_experiment': {e: len(by_exp[e]) for e in PLAN},
            'questions': len(questions), 'companies': 2, 'judge_results_reused': len(judge_rows),
        },
        'experiments': {
            'E0': {'label': 'No context', 'model': MODELS['E0'], 'context': 'Question only. No filing text.', 'repeats': 1},
            'E1': {'label': 'Full filing', 'model': MODELS['E1'], 'context': 'The whole 10-K text (both filings for the cross-company question).', 'repeats': 3},
            'E2': {'label': 'Full filing, larger model', 'model': MODELS['E2'], 'context': 'Same request as E1, sent to the larger model.', 'repeats': 3},
            'E3': {'label': 'Retrieval (RAG)', 'model': MODELS['E3'], 'context': 'Top 8 chunks per company from a frozen embedding retrieval (text-embedding-005, 1,000-character chunks, 200 overlap).', 'repeats': 3},
            'E4': {'label': 'Oracle excerpt', 'model': MODELS['E4'], 'context': 'A hand-selected excerpt of the filing that contains the evidence.', 'repeats': 3},
        },
        'by_experiment': configs, 'by_experiment_question': by_question, 'by_experiment_category': by_category, 'by_experiment_company': by_company,
        'comparisons': {
            'e3_vs_e1_input_token_reduction': rnd(1 - e3['mean_input_tokens'] / e1['mean_input_tokens']),
            'e4_vs_e1_input_token_reduction': rnd(1 - e4['mean_input_tokens'] / e1['mean_input_tokens']),
            'e3_vs_e1_cost_per_call_reduction': rnd(1 - e3['est_cost_per_call_usd'] / e1['est_cost_per_call_usd']),
            'e4_vs_e1_cost_per_call_reduction': rnd(1 - e4['est_cost_per_call_usd'] / e1['est_cost_per_call_usd']),
            'e3_vs_e1_cost_per_call_reduction_no_cache': rnd(1 - e3['est_cost_per_call_usd_no_cache'] / e1['est_cost_per_call_usd_no_cache']),
            'e4_vs_e1_cost_per_call_reduction_no_cache': rnd(1 - e4['est_cost_per_call_usd_no_cache'] / e1['est_cost_per_call_usd_no_cache']),
            'e3_vs_e1_cost_per_correct_reduction': rnd(1 - e3['est_cost_per_correct_usd'] / e1['est_cost_per_correct_usd']),
            'e3_vs_e1_median_latency_reduction': rnd(1 - e3['latency_median_ms'] / e1['latency_median_ms']),
            'e4_vs_e1_median_latency_reduction': rnd(1 - e4['latency_median_ms'] / e1['latency_median_ms']),
        },
        'reliability': reliability, 'retrieval': retrieval_info, 'error_tags': dict(tag_counts),
        'questions': {q: {'category': v['category'], 'company_scope': v['company_scope'], 'question': v['question'],
                          'answerable': key[q]['answerable'] == 'TRUE',
                          'expected': [{'label': c['label'], 'company': c['company'], 'period': c['period'], 'value': c['value'], 'unit': c['unit'], 'basis': c['basis']} for c in key[q]['components']],
                          'key_points': key[q]['key_points']} for q, v in questions.items()},
        'pricing': {
            'unit': 'USD per 1M tokens', 'prices': prices,
            'formula': '(uncached input x input price + cached input x cached price + (output + thinking) x output price) / 1e6',
            'note': 'Estimates from list prices, not billing data. Judge and embedding calls are not in the per-call figures.',
            'judge_calls': len(judge_rows), 'judge_est_cost_total_usd': rnd(judge_cost, 6),
            'benchmark_est_cost_total_usd': rnd(sum(r['est_cost_usd'] or 0 for r in runs), 6),
        },
    }

    # ------------------------------------------------------------------ 5. write
    run_cols = [c for c in runs[0] if c not in ('judge', 'values_sig')]
    write_csv('canonical_runs.csv', runs, run_cols)
    hist_cols = ['sheet_row', 'disposition', 'experiment_id', 'model', 'qid', 'run_number', 'run_id', 'settings', 'attempt_number', 'attempts_for_run',
                 'status', 'http_code', 'error', 'timestamp', 'latency_ms', 'input_tokens', 'output_tokens', 'thinking_tokens', 'context_mode', 'git_commit']
    write_csv('attempt_history.csv', history, hist_cols)
    write_csv('scored_results.csv', scored, build_workflows.SCORED_COLUMNS)
    write_csv('summary.csv', summary, build_workflows.SUMMARY_COLUMNS)
    with open(os.path.join(FINAL, 'finbench_report.md'), 'w', encoding='utf-8') as f:
        f.write(report)
    write_json('metrics.json', metrics_doc)
    write_json('canonical_runs.json', [{k: v for k, v in r.items() if k != 'values_sig'} for r in runs])
    write_json('price_sheet.json', {'unit': 'USD per 1M tokens', 'basis': 'list prices, standard tier', 'prices': prices,
                                    'see': 'docs/COSTS.md for sources, dates and what was and was not verified'})
    checks = {
        'planned_runs_104': len(planned) == 104,
        'canonical_runs_104_unique_run_ids': len(runs) == 104 and len({r['run_id'] for r in runs}) == 104,
        'per_experiment_counts': {e: len(by_exp[e]) for e in PLAN},
        'per_experiment_counts_as_planned': all(len(by_exp[e]) == PLAN[e] * 8 for e in PLAN),
        'pilot_rows_excluded': {'legacy_no_run_id': metrics_doc['counts']['excluded_legacy_no_run_id'], 'pilot_settings_t0_m4096': metrics_doc['counts']['excluded_pilot_settings'],
                                'none_in_canonical': all(OFFICIAL_SETTINGS in r['run_id'] for r in runs)},
        'every_successful_attempt_is_canonical': sum(1 for x in history if x['status'] == 'OK' and x['disposition'] == 'canonical_success')
        == sum(1 for x in history if x['status'] == 'OK' and not x['disposition'].startswith('excluded')) == 81,
        'failure_history_rows_kept': sum(1 for x in history if x['status'] not in ('OK', '')),
        'history_rows_equal_sheet_rows': len(history) == len(results) == 259,
        'reference_scorer_agrees_on_all_canonical_runs': not mismatches,
        'wf_c_summary_cells_matching_python': compared,
        'judge_calls_made_during_build': 0,
        'model_calls_made_during_build': 0,
    }
    write_json('verification.json', checks)
    sums = []
    for name in sorted(os.listdir(SNAPSHOT)):
        if name != 'SHA256SUMS':
            sums.append(f"{hashlib.sha256(open(os.path.join(SNAPSHOT, name), 'rb').read()).hexdigest()}  {name}")
    with open(os.path.join(SNAPSHOT, 'SHA256SUMS'), 'w') as f:
        f.write('\n'.join(sums) + '\n')

    print(json.dumps(checks, indent=1))
    for e in PLAN:
        c = configs[e]
        print(e, 'completed', c['n_completed'], '/', c['n_planned'], 'acc', c['accuracy'], 'num', c['numeric_accuracy'], 'evid', c['evidence_accuracy'],
              f"({c['evidence_answers_with_quotes']} cite)", 'abst', c['abstention_accuracy'], 'cons', c['consistency'], 'in', c['mean_input_tokens'],
              'med', c['latency_median_ms'], 'p90', c['latency_p90_ms'], '$', c['est_cost_per_call_usd'], '$/correct', c['est_cost_per_correct_usd'],
              'nocache', c['est_cost_per_call_usd_no_cache'])
    print(json.dumps(metrics_doc['comparisons'], indent=1))


if __name__ == '__main__':
    main()

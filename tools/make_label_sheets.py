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

Standard library only. No network call. Deterministic: the same inputs and the same SEED give the
same files byte for byte. This script never writes a human judgment; every human column is empty.
"""
import csv
import json
import os
import random
import sys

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
    }
    with open(os.path.join(LABELS, 'sampling_manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=2)
        f.write('\n')

    print(f'labels/judge_validation_sheet.csv   {len(judge_sheet)} items (all judge decisions), human columns empty')
    print(f'labels/judge_validation_key.csv     {len(judge_key)} judge verdicts')
    print(f'labels/scorer_audit_sheet.csv       {len(scorer_sheet)} of {len(completed)} completed runs, seed {SEED}, by experiment {manifest["scorer_audit"]["sample_by_experiment"]}')
    print(f'labels/scorer_audit_key.csv         {len(scorer_key)} scorer results')
    print('labels/sampling_manifest.json')


if __name__ == '__main__':
    main()

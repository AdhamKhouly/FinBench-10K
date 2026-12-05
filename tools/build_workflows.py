#!/usr/bin/env python3
"""Build the three importable n8n workflows from workflows/src/*.js.

    python3 tools/build_workflows.py

Writes workflows/WF-A-data-preparation.json, WF-B-benchmark-runner.json and
WF-C-evaluation-analysis.json. Node versions, credential references, the Google Sheets
document and the Filter / Set / HTTP parameter shapes are copied from the working pilot export
(workflows/WF-B-pilot-working.json), which is read but never modified.

Standard library only. Makes no network calls. Output is deterministic.
"""
import copy
import json
import os
import re
import uuid

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
SRC = os.path.join(ROOT, 'workflows', 'src')
# workflows/private/ (git-ignored) holds the pilot export with the real credential references and spreadsheet
# ID. When it exists, importable builds with those references are written there too. The files written to
# workflows/ are always sanitized, so a clone without the private folder still builds and tests.
PRIVATE = os.path.join(ROOT, 'workflows', 'private')
_private_pilot = os.path.join(PRIVATE, 'WF-B-pilot-working.json')
HAS_PRIVATE = os.path.exists(_private_pilot)
PILOT = json.load(open(_private_pilot if HAS_PRIVATE else os.path.join(ROOT, 'workflows', 'WF-B-pilot-working.json'), encoding='utf-8'))
PILOT_NODES = {n['name']: n for n in PILOT['nodes']}

GITHUB_BASE = next(a['value'] for a in PILOT_NODES['Experiment Configuration']['parameters']['assignments']['assignments']
                   if a['name'] == 'github_base_url')
BEARER = PILOT_NODES['Call Vertex AI']['credentials']
SHEETS = PILOT_NODES['Save Benchmark Results']['credentials']
DOCUMENT = PILOT_NODES['Save Benchmark Results']['parameters']['documentId']
RESULTS_TAB = PILOT_NODES['Save Benchmark Results']['parameters']['sheetName']
PILOT_COLUMNS = [c['id'] for c in PILOT_NODES['Save Benchmark Results']['parameters']['columns']['schema']]
VERSION = {n['type']: n['typeVersion'] for n in PILOT['nodes']}
VERSION.update({'n8n-nodes-base.splitInBatches': 3, 'n8n-nodes-base.wait': 1.1, 'n8n-nodes-base.stickyNote': 1})

RUN_COLUMNS = PILOT_COLUMNS + ['run_id', 'status', 'error', 'latency_ms', 'schema_errors', 'context_mode',
                               'prompt_version', 'schema_version', 'git_commit', 'metadata_json']
SCORED_COLUMNS = ['run_id', 'experiment_id', 'model', 'run_number', 'qid', 'category', 'exec_status', 'schema_valid',
                  'final_outcome', 'deterministic_outcome', 'numeric_case_score', 'abstention_status', 'narrative_status',
                  'l2_entity_period_ok', 'l7_abstain_match', 'components_json', 'error_tags', 'quotes_found', 'quotes_total',
                  'l4_quote_found', 'input_tokens', 'output_tokens', 'thinking_tokens', 'latency_ms', 'est_cost_usd',
                  'details_json']
SUMMARY_COLUMNS = ['table', 'experiment_id', 'model', 'group', 'n_cases', 'runs', 'accuracy', 'accuracy_sd', 'numeric_accuracy',
                   'mean_numeric_score', 'confident_error_rate', 'abstention_accuracy', 'evidence_accuracy', 'schema_compliance',
                   'exec_fail_rate', 'pending_judge', 'mean_input_tokens', 'mean_output_tokens', 'mean_thinking_tokens',
                   'n_completed', 'latency_median_ms', 'latency_p90_ms', 'cost_per_call_usd', 'cost_per_correct_usd',
                   'consistency', 'retrieval_hit_rate']
RETRIEVAL_COLUMNS = ['qid', 'company_scope', 'retrieval_method', 'top_k', 'chunk_size', 'chunk_overlap', 'chunks_indexed',
                     'context_chars', 'context_sha256', 'chunk_previews', 'retrieved_context', 'git_commit', 'created_at']
# A new Google Sheets tab has 26 columns and the node does not add more, so every tab stays within 26.
for _cols in (RUN_COLUMNS, SCORED_COLUMNS, SUMMARY_COLUMNS, RETRIEVAL_COLUMNS):
    assert len(_cols) <= 26 and len(set(_cols)) == len(_cols), _cols

# 16 Nov 2026 list prices (runbook section 3.2), USD per 1M tokens; 4-argon at its price from 1 Dec.
PRICE_SHEET = {
    'gemini-3.8-flash': {'input_per_mtok': 0.75, 'cached_input_per_mtok': 0.075, 'output_per_mtok': 3.75},
    'gemini-4-argon': {'input_per_mtok': 4.00, 'cached_input_per_mtok': 0.20, 'output_per_mtok': 20.00},
}


def uid(*parts):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, 'finbench-10k/' + '/'.join(parts)))


def source(name, **replace):
    """Read workflows/src/<name>.js and inline the //@include files."""
    text = open(os.path.join(SRC, name + '.js'), encoding='utf-8').read()
    text = re.sub(r'^//@include (\w+)\n', lambda m: open(os.path.join(SRC, m.group(1) + '.js'), encoding='utf-8').read(),
                  text, flags=re.M)
    for k, v in replace.items():
        text = text.replace(k, v)
    return text.rstrip('\n')


class Workflow:
    def __init__(self, key, name):
        self.key, self.name, self.nodes, self.connections = key, name, [], {}

    def add(self, name, type_, parameters, pos, **extra):
        node = {'parameters': parameters, 'type': type_, 'typeVersion': VERSION[type_], 'position': list(pos),
                'id': uid(self.key, name), 'name': name}
        node.update(extra)
        self.nodes.append(node)
        return name

    def link(self, src, dst, output=0):
        outs = self.connections.setdefault(src, {'main': []})['main']
        while len(outs) <= output:
            outs.append([])
        outs[output].append({'node': dst, 'type': 'main', 'index': 0})

    def chain(self, *names):
        for a, b in zip(names, names[1:]):
            self.link(a, b)

    # ---- node builders ----
    def trigger(self, pos):
        return self.add('When clicking ‘Execute workflow’', 'n8n-nodes-base.manualTrigger', {}, pos)

    def config(self, name, fields, pos):
        kinds = {str: 'string', bool: 'boolean', int: 'number', float: 'number'}
        assignments = [{'id': uid(self.key, name, k), 'name': k, 'value': v, 'type': kinds[type(v)]} for k, v in fields]
        return self.add(name, 'n8n-nodes-base.set', {'assignments': {'assignments': assignments}, 'options': {}}, pos)

    def fetch(self, name, url_expr, fmt, pos):
        params = {'url': '={{ ' + url_expr + ' }}', 'options': {'response': {'response': {'responseFormat': fmt}}}}
        return self.add(name, 'n8n-nodes-base.httpRequest', params, pos, executeOnce=True, retryOnFail=True,
                        maxTries=3, waitBetweenTries=2000)

    def code(self, name, js, pos, **extra):
        return self.add(name, 'n8n-nodes-base.code', {'jsCode': js}, pos, **extra)

    def keep_if(self, name, left_expr, right, pos):
        conditions = copy.deepcopy(PILOT_NODES['Filter Questions']['parameters']['conditions'])
        cond = conditions['conditions'][0]
        cond.update({'id': uid(self.key, name, 'condition'), 'leftValue': '={{ ' + left_expr + ' }}', 'rightValue': right})
        return self.add(name, 'n8n-nodes-base.filter', {'conditions': conditions, 'options': {}}, pos)

    def vertex(self, name, url_expr, body_expr, pos, **extra):
        params = copy.deepcopy(PILOT_NODES['Call Vertex AI']['parameters'])
        params['url'] = '={{ ' + url_expr + ' }}'
        params['jsonBody'] = '={{ ' + body_expr + ' }}'
        params['options']['response']['response'].update(extra.pop('response', {}))
        return self.add(name, 'n8n-nodes-base.httpRequest', params, pos, credentials=copy.deepcopy(BEARER), **extra)

    def loop(self, name, pos):
        return self.add(name, 'n8n-nodes-base.splitInBatches', {'options': {}}, pos)

    def wait(self, name, config_node, pos):
        params = {'amount': "={{ Number($('" + config_node + "').first().json.wait_seconds) || 0 }}", 'unit': 'seconds'}
        return self.add(name, 'n8n-nodes-base.wait', params, pos, webhookId=uid(self.key, name, 'webhook'))

    def sheet(self, name, operation, tab, pos, columns=None, **extra):
        sheet_name = RESULTS_TAB if tab is None else {'__rl': True, 'value': tab, 'mode': 'name'}
        params = {'documentId': copy.deepcopy(DOCUMENT)}
        if operation == 'create':
            params.update({'operation': 'create', 'title': tab, 'options': {}})
        elif operation == 'clear':
            params.update({'operation': 'clear', 'sheetName': copy.deepcopy(sheet_name), 'clear': 'wholeSheet'})
        elif operation == 'read':
            params.update({'sheetName': copy.deepcopy(sheet_name), 'options': {}})
        elif operation == 'append':
            schema = [{'id': c, 'displayName': c, 'required': False, 'defaultMatch': False, 'display': True, 'type': 'string',
                       'canBeUsedToMatch': True} for c in columns]
            params.update({'operation': 'append', 'sheetName': copy.deepcopy(sheet_name),
                           'columns': {'mappingMode': 'autoMapInputData', 'value': {}, 'matchingColumns': [], 'schema': schema,
                                       'attemptToConvertTypes': False, 'convertFieldsToString': False},
                           'options': {'cellFormat': 'RAW'}})
        return self.add(name, 'n8n-nodes-base.googleSheets', params, pos, credentials=copy.deepcopy(SHEETS), **extra)

    def note(self, name, content, pos, width=420, height=260, color=None):
        params = {'content': content, 'height': height, 'width': width}
        if color:
            params['color'] = color
        return self.add(name, 'n8n-nodes-base.stickyNote', params, pos)

    def export(self):
        return {'name': self.name, 'nodes': self.nodes, 'pinData': {}, 'connections': self.connections, 'active': False,
                'settings': copy.deepcopy(PILOT['settings']), 'versionId': uid(self.key, 'version'),
                'meta': copy.deepcopy(PILOT.get('meta', {})), 'tags': []}


def raw(config_node, path_expr):
    return "$('" + config_node + "').first().json.github_base_url + " + path_expr


# Tolerant of missing tabs: the node continues with an empty or error item and the next Code node decides.
OPTIONAL_READ = dict(executeOnce=True, alwaysOutputData=True, onError='continueRegularOutput')
ENSURE_TAB = dict(executeOnce=True, alwaysOutputData=True, onError='continueRegularOutput')
VERTEX_URL = ("'https://aiplatform.googleapis.com/v1/projects/' + $json.project_id + '/locations/' + $json.location + "
              "'/publishers/google/models/' + $json.model_id + ':generateContent'")
# Failures come back as data (neverError + continue on error) so that every request is recorded.
RECORD_FAILURES = dict(onError='continueRegularOutput', response={'fullResponse': True, 'neverError': True})


def build_a():
    w = Workflow('WF-A', 'FinBench-10K | WF-A Data Preparation')
    C = 'Data Prep Configuration'
    y = 0
    w.note('About WF-A', '## WF-A · Data Preparation\nRun **once**, and only if you want experiment **E3** (retrieval).\n\n'
           '1. Verifies the frozen filings and questions at the pinned commit against `MANIFEST.json` '
           '(character counts, SHA-256, table counts, verbatim oracle contexts).\n'
           '2. Chunks both filings, retrieves the top-k chunks per company for every question and freezes them in the '
           '**Retrieval Contexts** tab.\n\nNothing is rebuilt: filings, questions and the answer key stay as committed. '
           'The answer key is not loaded here.', (-460, -360), 520, 250)
    w.note('Retrieval settings', '### Retrieval method\n`retrieval_method = embedding` calls Vertex AI `text-embedding-005` '
           '(about 40 small requests, a few cents).\n\n`retrieval_method = bm25` is lexical, makes **no API call**, and is '
           'recorded as `bm25` in every E3 row. Use it if the embedding call is rejected.', (760, -360), 430, 190, 4)
    w.trigger((-420, y))
    w.config(C, [('project_id', 'finbench-10k'), ('embed_location', 'us-central1'), ('github_base_url', GITHUB_BASE),
                 ('retrieval_method', 'embedding'), ('embedding_model', 'text-embedding-005'), ('embedding_dimensions', 0),
                 ('embed_batch_size', 20), ('chunk_size', 1000), ('chunk_overlap', 200), ('top_k', 8)], (-240, y))
    w.sheet('Ensure Retrieval Tab', 'create', 'Retrieval Contexts', (-60, y), **ENSURE_TAB)
    w.fetch('Load Manifest', raw(C, "'/frozen/MANIFEST.json'"), 'json', (120, y))
    w.fetch('Load Questions', raw(C, "'/data/questions.csv'"), 'text', (300, y))
    w.fetch('Load Costco Filing', raw(C, "'/frozen/costco_fy2026.txt'"), 'text', (480, y))
    w.fetch('Load Nike Filing', raw(C, "'/frozen/nike_fy2026.txt'"), 'text', (660, y))
    w.code('Verify Inputs & Chunk Filings', source('a_verify'), (840, y))
    w.code('Build Embedding Batches', source('a_batches'), (1020, y))
    w.keep_if('Embedding Retrieval', '$json.method', 'embedding', (1200, y - 110))
    w.keep_if('Lexical Retrieval', '$json.method', 'bm25', (1200, y + 110))
    embed_url = ("'https://' + $json.embed_location + '-aiplatform.googleapis.com/v1/projects/' + $json.project_id + "
                 "'/locations/' + $json.embed_location + '/publishers/google/models/' + $json.embedding_model + ':predict'")
    # neverError: a rejected request reaches the next node, which explains what to change.
    w.vertex('Embed Texts (Vertex AI)', embed_url, '$json.request_body', (1400, y - 110), response={'neverError': True})
    w.nodes[-1]['parameters']['options']['batching'] = {'batch': {'batchSize': 1, 'batchInterval': 300}}
    w.code('Rank & Freeze Retrieval Contexts', source('a_rank'), (1620, y))
    w.sheet('Clear Retrieval Tab', 'clear', 'Retrieval Contexts', (1800, y), executeOnce=True)
    w.code('Retrieval Rows', source('c_rows', __SOURCE__='Rank & Freeze Retrieval Contexts'), (1980, y))
    w.sheet('Save Retrieval Contexts', 'append', 'Retrieval Contexts', (2160, y), RETRIEVAL_COLUMNS)
    w.code('Data Preparation Report', source('a_report'), (2340, y))
    w.chain('When clicking ‘Execute workflow’', C, 'Ensure Retrieval Tab', 'Load Manifest', 'Load Questions',
            'Load Costco Filing', 'Load Nike Filing', 'Verify Inputs & Chunk Filings', 'Build Embedding Batches')
    w.link('Build Embedding Batches', 'Embedding Retrieval')
    w.link('Build Embedding Batches', 'Lexical Retrieval')
    w.chain('Embedding Retrieval', 'Embed Texts (Vertex AI)', 'Rank & Freeze Retrieval Contexts')
    w.link('Lexical Retrieval', 'Rank & Freeze Retrieval Contexts')
    w.chain('Rank & Freeze Retrieval Contexts', 'Clear Retrieval Tab', 'Retrieval Rows', 'Save Retrieval Contexts',
            'Data Preparation Report')
    return w


def build_b():
    w = Workflow('WF-B', 'FinBench-10K | WF-B Benchmark Runner')
    C = 'Experiment Configuration'
    y = 0
    w.note('About WF-B', '## WF-B · Benchmark Runner\nEdit **Experiment Configuration**, then execute.\n\n'
           '- `experiments`: `E1`, a list such as `E0,E1,E4`, or `ALL`\n'
           '- `question_filter`: `C01`, a list, or `ALL`\n'
           '- `runs`: repeats per experiment (`e0_runs` for E0). Runbook plan: E0 x1, E1-E4 x3 = 104 calls on 8 questions\n'
           '- `temperature` empty = model default; `thinking_level` MEDIUM; `max_output_tokens` 8192 (runbook 7.4)\n'
           '- `model_id` is used by E0, E1, E3, E4; `large_model_id` by E2\n'
           '- `dry_run = true` previews the plan and prompts **without calling Vertex AI**\n'
           '- `max_model_calls` is a cost guard: a bigger plan stops before any call\n'
           '- `skip_completed = true` skips runs already saved with status OK, so re-executing retries only failures\n\n'
           'E3 needs WF-A to have been run once. The answer key is never loaded by this workflow.', (-460, -440), 560, 330)
    w.note('Contexts', '### Context per experiment\nE0 `[NO CONTEXT PROVIDED]` · E1/E2 full frozen filing(s) · '
           'E3 frozen retrieval (tab *Retrieval Contexts*) · E4 `oracle_context` from questions.csv.\n\n'
           'One prompt (`ANS_v2`) and one schema for every experiment.', (1020, -440), 420, 170, 4)
    w.note('One call per loop', '### Loop: one request at a time\nEach result row is saved as soon as its call returns. '
           'A failed request is saved too, with `status` and `error`.', (1640, -250), 420, 120, 5)
    w.trigger((-420, y))
    w.config(C, [('project_id', 'finbench-10k'), ('location', 'global'), ('experiments', 'E1'), ('question_filter', 'C01'),
                 ('model_id', 'gemini-3.8-flash'), ('large_model_id', 'gemini-4-argon'), ('runs', 3), ('e0_runs', 1),
                 ('first_run_number', 1), ('temperature', ''), ('max_output_tokens', 8192), ('thinking_level', 'MEDIUM'),
                 ('github_base_url', GITHUB_BASE), ('prompt_version', 'v2'), ('schema_version', 'v2'), ('pilot_mode', True),
                 ('dry_run', False), ('max_model_calls', 10), ('skip_completed', True), ('wait_seconds', 2)], (-240, y))
    w.fetch('Load Manifest', raw(C, "'/frozen/MANIFEST.json'"), 'json', (-60, y))
    w.fetch('Load Questions', raw(C, "'/data/questions.csv'"), 'text', (120, y))
    w.fetch('Load Answer Prompt', raw(C, "'/prompts/answer_' + $('" + C + "').first().json.prompt_version + '.txt'"),
            'text', (300, y))
    w.fetch('Load Answer Schema', raw(C, "'/schema/answer_schema_' + $('" + C + "').first().json.schema_version + '.json'"),
            'json', (480, y))
    w.fetch('Load Costco Filing', raw(C, "'/frozen/costco_fy2026.txt'"), 'text', (660, y))
    w.fetch('Load Nike Filing', raw(C, "'/frozen/nike_fy2026.txt'"), 'text', (840, y))
    w.code('Assemble Contexts', source('b_contexts'), (1020, y))
    w.sheet('Read Existing Results', 'read', None, (1200, y), executeOnce=True, alwaysOutputData=True)
    w.sheet('Read Retrieval Contexts', 'read', 'Retrieval Contexts', (1380, y), **OPTIONAL_READ)
    w.code('Build Run Plan', source('b_plan'), (1560, y))
    w.keep_if('Live Runs', 'String($json.dry_run === true)', 'false', (1760, y - 110))
    w.keep_if('Dry Run', 'String($json.dry_run === true)', 'true', (1760, y + 160))
    w.code('Dry Run Preview', source('b_dryrun'), (1960, y + 160))
    w.loop('Loop Over Runs', (1960, y - 110))
    w.code('Start Timer', source('b_timer', __TITLE__='WF-B · Start Timer', __CONFIG__=C, __CAP__='max_model_calls'), (2160, y - 20))
    body = ("({ systemInstruction: $json.system_instruction, contents: [ { role: 'user', parts: [ { text: $json.prompt_head + "
            "($json.context_key ? $('Assemble Contexts').first().json[$json.context_key] : $json.context_text) + "
            "$json.prompt_tail } ] } ], generationConfig: $json.generation_config })")
    w.vertex('Call Vertex AI', VERTEX_URL, body, (2340, y - 20), **copy.deepcopy(RECORD_FAILURES))
    w.code('Parse & Validate Response', source('b_parse'), (2520, y - 20))
    w.sheet('Save Benchmark Results', 'append', None, (2700, y - 20), RUN_COLUMNS)
    w.wait('Wait', C, (2880, y - 20))
    w.code('Run Summary', source('b_summary'), (2160, y - 240))
    w.chain('When clicking ‘Execute workflow’', C, 'Load Manifest', 'Load Questions', 'Load Answer Prompt', 'Load Answer Schema',
            'Load Costco Filing', 'Load Nike Filing', 'Assemble Contexts', 'Read Existing Results', 'Read Retrieval Contexts',
            'Build Run Plan')
    w.link('Build Run Plan', 'Live Runs')
    w.link('Build Run Plan', 'Dry Run')
    w.chain('Dry Run', 'Dry Run Preview')
    w.chain('Live Runs', 'Loop Over Runs')
    w.link('Loop Over Runs', 'Run Summary', 0)
    w.link('Loop Over Runs', 'Start Timer', 1)
    w.chain('Start Timer', 'Call Vertex AI', 'Parse & Validate Response', 'Save Benchmark Results', 'Wait', 'Loop Over Runs')
    return w


def build_c():
    w = Workflow('WF-C', 'FinBench-10K | WF-C Evaluation and Analysis')
    C = 'Evaluation Configuration'
    y = 0
    w.note('About WF-C', '## WF-C · Evaluation and Analysis\nScores every run saved by WF-B and rewrites two tabs:\n\n'
           '- **Scored Results**: one row per run (outcome, numeric score, abstention, narrative, evidence, schema, tokens, '
           'latency, estimated cost)\n- **Summary**: comparison tables by configuration, by category and by question\n\n'
           'The last node also returns the tables as Markdown (`finbench_report.md`).\n\n'
           'Safe to re-run at any time: nothing in *Benchmark Results* is changed, and judge results from the previous '
           'run are reused.', (-460, -430), 560, 320)
    w.note('Judge', '### Versioned judge (`JUDGE_v2`)\n`judge_mode = required`: only where the scoring spec needs it — '
           'narrative key points (N01, X01) and abstentions whose text contains a figure (C04).\n'
           '`all`: also asks whether the quotes support the answer (L5).\n`off`: no Vertex AI call; those cases stay '
           '`PENDING_JUDGE`.\n\n`max_judge_calls` is a cost guard.', (1800, -430), 460, 220, 4)
    w.note('Scorer', '### Deterministic scorer\nA line-for-line port of `tools/reference_scorer.py` '
           '(`SCORER_SPEC_v2`). `python3 tests/test_workflows.py` checks it against the Python reference.',
           (1240, -430), 420, 140, 5)
    w.trigger((-420, y))
    w.config(C, [('project_id', 'finbench-10k'), ('location', 'global'), ('github_base_url', GITHUB_BASE),
                 ('experiments', 'ALL'), ('judge_mode', 'required'), ('judge_model_id', 'gemini-3.8-flash'),
                 ('judge_version', 'v2'), ('judge_temperature', 0), ('judge_max_output_tokens', 4096),
                 ('max_judge_calls', 60), ('wait_seconds', 1), ('include_legacy_rows', False),
                 ('official_settings', 'tdefault-m8192-thMEDIUM'),
                 ('price_sheet_json', json.dumps(PRICE_SHEET))], (-240, y))
    w.sheet('Ensure Scored Results Tab', 'create', 'Scored Results', (-60, y), **ENSURE_TAB)
    w.sheet('Ensure Summary Tab', 'create', 'Summary', (120, y), **ENSURE_TAB)
    w.fetch('Load Answer Key', raw(C, "'/data/answer_key.csv'"), 'text', (300, y))
    w.fetch('Load Costco Filing', raw(C, "'/frozen/costco_fy2026.txt'"), 'text', (480, y))
    w.fetch('Load Nike Filing', raw(C, "'/frozen/nike_fy2026.txt'"), 'text', (660, y))
    w.fetch('Load Judge Prompt', raw(C, "'/prompts/judge_' + $('" + C + "').first().json.judge_version + '.txt'"), 'text',
            (840, y))
    w.fetch('Load Judge Schema', raw(C, "'/schema/judge_schema.json'"), 'json', (1020, y))
    w.sheet('Read Benchmark Results', 'read', None, (1200, y), executeOnce=True, alwaysOutputData=True)
    w.sheet('Read Previous Scores', 'read', 'Scored Results', (1380, y), **OPTIONAL_READ)
    w.sheet('Read Retrieval Contexts', 'read', 'Retrieval Contexts', (1560, y), **OPTIONAL_READ)
    w.code('Score Runs', source('c_score'), (1740, y))
    w.code('Build Judge Requests', source('c_judge_requests'), (1920, y))
    w.keep_if('Judge Needed', '$json.kind', 'judge', (2100, y - 110))
    w.keep_if('No Judge Needed', '$json.kind', 'none', (2100, y + 160))
    w.loop('Loop Over Judge Calls', (2300, y - 110))
    w.code('Start Judge Timer', source('c_timer'), (2500, y - 20))
    w.vertex('Call Judge (Vertex AI)', VERTEX_URL, '$json.request_body', (2680, y - 20), **copy.deepcopy(RECORD_FAILURES))
    w.code('Parse Judge Output', source('c_judge_parse'), (2860, y - 20))
    w.wait('Wait', C, (3040, y - 20))
    w.code('Finalize Scores', source('c_finalize'), (3240, y + 160))
    w.sheet('Clear Scored Results', 'clear', 'Scored Results', (3420, y + 160), executeOnce=True)
    w.code('Scored Rows', source('c_rows', __SOURCE__='Finalize Scores'), (3600, y + 160))
    w.sheet('Save Scored Results', 'append', 'Scored Results', (3780, y + 160), SCORED_COLUMNS)
    w.code('Build Summary Tables', source('c_summary'), (3960, y + 160))
    w.sheet('Clear Summary', 'clear', 'Summary', (4140, y + 160), executeOnce=True)
    w.code('Summary Rows', source('c_rows', __SOURCE__='Build Summary Tables'), (4320, y + 160))
    w.sheet('Save Summary', 'append', 'Summary', (4500, y + 160), SUMMARY_COLUMNS)
    w.code('Analysis Report', source('c_report'), (4680, y + 160))
    report = copy.deepcopy(PILOT_NODES['Questions CSV File']['parameters'])
    report.update({'sourceProperty': 'report_markdown', 'binaryPropertyName': 'data', 'options': {'fileName': 'finbench_report.md'}})
    w.add('Report File', 'n8n-nodes-base.convertToFile', report, (4860, y + 160))
    w.chain('When clicking ‘Execute workflow’', C, 'Ensure Scored Results Tab', 'Ensure Summary Tab', 'Load Answer Key',
            'Load Costco Filing', 'Load Nike Filing', 'Load Judge Prompt', 'Load Judge Schema', 'Read Benchmark Results',
            'Read Previous Scores', 'Read Retrieval Contexts', 'Score Runs', 'Build Judge Requests')
    w.link('Build Judge Requests', 'Judge Needed')
    w.link('Build Judge Requests', 'No Judge Needed')
    w.chain('Judge Needed', 'Loop Over Judge Calls')
    w.link('Loop Over Judge Calls', 'Finalize Scores', 0)
    w.link('Loop Over Judge Calls', 'Start Judge Timer', 1)
    w.chain('Start Judge Timer', 'Call Judge (Vertex AI)', 'Parse Judge Output', 'Wait', 'Loop Over Judge Calls')
    w.link('No Judge Needed', 'Finalize Scores')
    w.chain('Finalize Scores', 'Clear Scored Results', 'Scored Rows', 'Save Scored Results', 'Build Summary Tables',
            'Clear Summary', 'Summary Rows', 'Save Summary', 'Analysis Report', 'Report File')
    return w


FILES = {'WF-A-data-preparation.json': build_a, 'WF-B-benchmark-runner.json': build_b,
         'WF-C-evaluation-analysis.json': build_c}


def main():
    for filename, build in FILES.items():
        wf = build().export()
        text = json.dumps(wf, indent=2, ensure_ascii=False) + '\n'
        assert '}}' not in ''.join(  # an expression must not contain a premature "}}"
            v[3:-2] for n in wf['nodes'] for v in _strings(n['parameters']) if v.startswith('={{') and 'jsCode' not in v)
        if HAS_PRIVATE:
            with open(os.path.join(PRIVATE, filename), 'w', encoding='utf-8', newline='\n') as f:
                f.write(text)
        public = sanitize(wf)
        with open(os.path.join(ROOT, 'workflows', filename), 'w', encoding='utf-8', newline='\n') as f:
            f.write(public)
        print(f'wrote workflows/{filename}: {len(wf["nodes"])} nodes, {len(public):,} bytes (sanitized)'
              + (f'; importable copy in workflows/private/' if HAS_PRIVATE else ''))
    if HAS_PRIVATE:
        with open(os.path.join(ROOT, 'workflows', 'WF-B-pilot-working.json'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(sanitize(PILOT))


PLACEHOLDER_SHEET = 'YOUR_GOOGLE_SHEET_ID'
PLACEHOLDER_PROJECT = 'YOUR_GCP_PROJECT_ID'


def sanitize(wf):
    """Copy of a workflow export without credential IDs, the n8n instance ID, the spreadsheet ID or the GCP project."""
    wf = copy.deepcopy(wf)
    wf.pop('id', None)
    if isinstance(wf.get('meta'), dict):
        wf['meta'].pop('instanceId', None)
    sheet_id = DOCUMENT['value'] if isinstance(DOCUMENT, dict) else str(DOCUMENT)
    for node in wf['nodes']:
        for cred in (node.get('credentials') or {}).values():
            if isinstance(cred, dict) and 'id' in cred:
                cred['id'] = 'REPLACE_AFTER_IMPORT'
        for a in ((node.get('parameters') or {}).get('assignments') or {}).get('assignments') or []:
            if a.get('name') == 'project_id':
                a['value'] = PLACEHOLDER_PROJECT
    text = json.dumps(wf, indent=2, ensure_ascii=False) + '\n'
    if sheet_id and sheet_id != PLACEHOLDER_SHEET:
        text = text.replace(sheet_id, PLACEHOLDER_SHEET)
    return text


def _strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for k, v in value.items():
            if k != 'jsCode':
                yield from _strings(v)
    elif isinstance(value, list):
        for v in value:
            yield from _strings(v)


if __name__ == '__main__':
    main()

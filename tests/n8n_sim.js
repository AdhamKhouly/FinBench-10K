#!/usr/bin/env node
/* Minimal local executor for the FinBench-10K n8n workflows. Used only by tests/test_workflows.py.

   It runs the exported workflow JSON node by node with the same item semantics the workflows rely
   on (execute once, always output data, continue on error, Loop Over Items, expressions), with
   every outside system replaced by a local fake:
     - raw.githubusercontent.com  -> files from this working tree
     - Vertex AI generateContent  -> answers scripted in the scenario file (no network, no cost)
     - Vertex AI embeddings       -> a deterministic bag-of-words vector
     - Google Sheets              -> an in-memory spreadsheet with a 26-column grid per tab

   Usage: node tests/n8n_sim.js <scenario.json>   (prints one JSON document)
   It is not n8n. It checks the logic inside the workflows, not n8n itself. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const GRID_COLUMNS = 26;
let scenario, sheets, calls, cursors;
function init(sc) {
  scenario = sc;
  sheets = sc.sheets = sc.sheets || {};         // { tab title: { header: [], rows: [[...]] } }
  calls = [];                                   // every fake Vertex AI request
  cursors = {};
}

// ---------- fakes ----------
function formatted(v) {                         // what the Sheets node returns for a cell (FORMATTED_VALUE)
  if (v === true) return 'TRUE';
  if (v === false) return 'FALSE';
  if (v === null || v === undefined) return '';
  return String(v);
}
function tabTitle(params) {
  const s = params.sheetName;
  if (!s) return null;
  if (s.mode === 'name') return s.value;
  return s.cachedResultName || s.value;
}
function sheetsNode(node, items) {
  const p = node.parameters;
  const op = p.operation || 'read';
  if (op === 'create') {
    if (sheets[p.title]) return [];              // the real node skips an existing tab and returns nothing
    sheets[p.title] = { header: [], rows: [] };
    return [{ json: { title: p.title } }];
  }
  const title = tabTitle(p);
  const tab = sheets[title];
  if (!tab) throw new Error(`Sheet with name ${title} not found`);
  if (op === 'clear') { tab.header = []; tab.rows = []; return items.map(() => ({ json: { success: true } })); }
  if (op === 'read') {
    return tab.rows.map((r, i) => {
      const json = { row_number: i + 2 };
      tab.header.forEach((h, k) => { json[h] = formatted(r[k]); });
      return { json };
    });
  }
  if (op === 'append') {
    if (p.columns.mappingMode !== 'autoMapInputData') throw new Error('sim: only autoMapInputData is supported');
    if (!tab.header.length) tab.header = Object.keys(items[0].json);
    for (const it of items) for (const k of Object.keys(it.json)) if (!tab.header.includes(k)) tab.header.push(k);
    if (tab.header.length > GRID_COLUMNS) throw new Error(`Range exceeds grid limits: ${tab.header.length} columns in tab "${title}" (max ${GRID_COLUMNS})`);
    for (const it of items) {
      const row = tab.header.map(h => {
        const v = it.json[h];
        if (v !== null && typeof v === 'object') throw new Error(`sim: object written to cell ${title}.${h}`);
        if (typeof v === 'string' && v.length > 50000) throw new Error(`Cell ${title}.${h} exceeds 50000 characters`);
        return v === undefined ? '' : v;
      });
      tab.rows.push(row);
    }
    return items.map(it => ({ json: it.json }));
  }
  throw new Error('sim: unsupported Google Sheets operation ' + op);
}
function next(key, list) { const i = cursors[key] || 0; cursors[key] = i + 1; return list[Math.min(i, list.length - 1)]; }
function fakeEmbedding(text) {
  const v = new Array(64).fill(0);
  for (const w of String(text).toLowerCase().match(/[a-z0-9]+/g) || []) {
    let h = 2166136261;
    for (let i = 0; i < w.length; i++) h = Math.imul(h ^ w.charCodeAt(i), 16777619);
    v[(h >>> 0) % 64] += 1;
  }
  return v;
}
function fakeHttp(node, url, body, item) {
  const repo = url.match(/^https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/[^/]+\/(.+)$/);
  if (repo) {
    const file = path.join(ROOT, repo[1]);
    if (!fs.existsSync(file)) return { status: 404, body: '404: Not Found' };
    return { status: 200, body: fs.readFileSync(file, 'utf8') };
  }
  const hasAuth = Boolean(node.credentials && node.credentials.httpBearerAuth);
  if (/aiplatform\.googleapis\.com\/.+:predict$/.test(url)) {
    calls.push({ kind: 'embedding', url, texts: body.instances.length, auth: hasAuth });
    if (scenario.embedding_error) return { status: 404, body: { error: { code: 404, message: scenario.embedding_error, status: 'NOT_FOUND' } } };
    return { status: 200, body: { predictions: body.instances.map(i => ({ embeddings: { values: fakeEmbedding(i.content), statistics: { token_count: 1, truncated: false } } })) } };
  }
  const gen = url.match(/^https:\/\/aiplatform\.googleapis\.com\/v1\/projects\/([^/]+)\/locations\/([^/]+)\/publishers\/google\/models\/([^:]+):generateContent$/);
  if (gen) {
    const userText = body.contents[0].parts[0].text;
    const systemText = body.systemInstruction.parts[0].text;
    const isJudge = /^You are checking one answer/.test(systemText);
    const record = { kind: isJudge ? 'judge' : 'answer', project: gen[1], location: gen[2], model: gen[3], auth: hasAuth, run_id: item.run_id,
      system_chars: systemText.length, user_chars: userText.length, user_head: userText.slice(0, 160), user_tail: userText.slice(-260),
      generation_config: Object.assign({}, body.generationConfig, { responseSchema: body.generationConfig.responseSchema ? '<schema>' : undefined }),
      body_keys: Object.keys(body), leak: (scenario.forbidden_in_answer_prompt || []).filter(s => !isJudge && (userText.includes(s) || systemText.includes(s))) };
    if (scenario.keep_user_text) record.user_text = userText;
    calls.push(record);
    let spec;
    if (isJudge) {
      const judged = (userText.match(/"qid": "(\w+)"/) || [])[1];
      spec = (scenario.judges || {})[item.run_id] || (scenario.judges_by_qid || {})[judged] || scenario.default_judge;
    }
    else {
      const qid = (userText.match(/QUESTION \((\w+)\):/) || [])[1];
      const byRun = (scenario.answers_by_run || {})[item.run_id];
      spec = byRun ? next('run:' + item.run_id, byRun) : next('q:' + qid, (scenario.answers || {})[qid] || [{ http: 500, error: 'sim: no scripted answer for ' + qid }]);
    }
    if (!spec) return { status: 500, body: { error: { code: 500, message: 'sim: no scripted response', status: 'INTERNAL' } } };
    if (spec.network_error) throw new Error(spec.network_error);
    if (spec.http) return { status: spec.http, body: { error: { code: spec.http, message: spec.error || 'error', status: spec.status || 'ERROR' } } };
    if (spec.no_candidate) return { status: 200, body: { promptFeedback: { blockReason: 'OTHER' }, usageMetadata: { promptTokenCount: 10, totalTokenCount: 10 } } };
    const text = spec.raw !== undefined ? spec.raw : JSON.stringify(isJudge ? spec : spec.answer);
    const input = Math.round((systemText.length + userText.length) / 4);
    const usage = Object.assign({ promptTokenCount: input, candidatesTokenCount: Math.round(text.length / 4), thoughtsTokenCount: 100, totalTokenCount: input + Math.round(text.length / 4) + 100 }, spec.usage || {});
    return { status: 200, body: { candidates: [{ content: { role: 'model', parts: [{ text: 'thinking...', thought: true }, { text }] }, finishReason: spec.finish_reason || 'STOP' }],
      usageMetadata: usage, modelVersion: gen[3], responseId: 'sim-' + calls.length, createTime: '2026-12-05T00:00:' + String(calls.length % 60).padStart(2, '0') + 'Z' } };
  }
  throw new Error('sim: unexpected URL ' + url);
}

// ---------- engine ----------
function run(workflow, overrides) {
  const nodes = Object.fromEntries(workflow.nodes.map(n => [n.name, n]));
  const runData = {};                             // node name -> last output (array per output index)
  const context = {};                             // Loop Over Items state
  const executed = [];
  const runCount = {};                            // node name -> number of earlier runs ($runIndex)
  const accessor = name => {
    if (!nodes[name]) throw new Error(`Referenced node "${name}" does not exist`);
    const out = () => { if (!runData[name]) throw new Error(`Node "${name}" hasn't been executed`); return runData[name][0] || []; };
    return { all: () => out(), first: () => out()[0], last: () => out()[out().length - 1], get item() { return out()[0]; }, get isExecuted() { return Boolean(runData[name]); } };
  };
  const evaluate = (value, item) => {
    if (typeof value !== 'string' || !value.startsWith('=')) return value;
    const m = value.match(/^=\{\{([\s\S]*)\}\}$/);
    if (!m) throw new Error('sim: unsupported expression ' + value.slice(0, 80));
    if (m[1].includes('}}')) throw new Error('expression contains "}}" before its end: ' + value.slice(0, 80));
    return new Function('$json', '$', 'return (' + m[1] + ');')(item.json, accessor);
  };
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

  async function execute(node, input) {
    const type = node.type.split('.').pop();
    const items = node.executeOnce ? input.slice(0, 1) : input;
    switch (type) {
      case 'manualTrigger': return [[{ json: {} }]];
      case 'stickyNote': return [[]];
      case 'set': return [items.map(item => {
        const json = {};
        for (const a of node.parameters.assignments.assignments) {
          let v = evaluate(a.value, item);
          const o = overrides[node.name];
          if (o && Object.prototype.hasOwnProperty.call(o, a.name)) v = o[a.name];
          json[a.name] = v;
        }
        return { json };
      })];
      case 'code': {
        const $input = { all: () => items, first: () => items[0], last: () => items[items.length - 1], item: items[0] };
        const result = await new AsyncFunction('$input', '$', '$json', '$runIndex', node.parameters.jsCode)($input, accessor, items[0] && items[0].json, runCount[node.name] || 0);
        if (!Array.isArray(result)) throw new Error(`Code node "${node.name}" did not return an array`);
        for (const r of result) if (!r || typeof r.json !== 'object' || r.json === null) throw new Error(`Code node "${node.name}" returned an item without json`);
        return [JSON.parse(JSON.stringify(result))];   // items are plain data, as in n8n
      }
      case 'filter': return [items.filter(item => node.parameters.conditions.conditions.every(c => {
        const left = evaluate(c.leftValue, item), right = evaluate(c.rightValue, item);
        if (c.operator.type !== 'string' || c.operator.operation !== 'equals') throw new Error('sim: unsupported filter operator');
        if (typeof left !== 'string' || typeof right !== 'string') throw new Error(`Filter "${node.name}": strict type validation failed (${typeof left} vs ${typeof right})`);
        return left === right;
      }))];
      case 'splitInBatches': {
        const ctx = context[node.name] = context[node.name] || {};
        if (ctx.items === undefined || ctx.noItemsLeft) { ctx.items = items.slice(); ctx.processed = []; ctx.noItemsLeft = false; }
        else ctx.processed.push(...items);
        if (!ctx.items.length) { ctx.noItemsLeft = true; return [ctx.processed, []]; }
        return [[], ctx.items.splice(0, 1)];
      }
      case 'wait': evaluate(node.parameters.amount, items[0]); return [items];
      case 'convertToFile': return [items.map(item => ({ json: {}, binary: { data: { fileName: node.parameters.options.fileName, text: item.json[node.parameters.sourceProperty] } } }))];
      case 'googleSheets': return [sheetsNode(node, items)];
      case 'httpRequest': {
        const out = [];
        for (const item of items) {
          const p = node.parameters;
          const response = (p.options.response && p.options.response.response) || {};
          try {
            const url = evaluate(p.url, item);
            let body = p.sendBody ? evaluate(p.jsonBody, item) : undefined;
            if (typeof body === 'string') body = JSON.parse(body);
            if (body !== undefined) body = JSON.parse(JSON.stringify(body));
            const res = fakeHttp(node, url, body, item.json);
            if (res.status >= 400 && !response.neverError) throw new Error(`Request failed with status code ${res.status}`);
            let data = res.body;
            if (response.responseFormat === 'text') data = { data: typeof data === 'string' ? data : JSON.stringify(data) };
            else if (typeof data === 'string') { try { data = JSON.parse(data); } catch (e) { data = { data }; } }
            out.push({ json: response.fullResponse ? { body: res.body, headers: {}, statusCode: res.status, statusMessage: '' } : data });
          } catch (e) {
            if (node.onError !== 'continueRegularOutput') throw e;
            out.push({ json: { error: { message: e.message, name: 'NodeApiError' } } });
          }
        }
        return [out];
      }
      default: throw new Error('sim: unsupported node type ' + node.type);
    }
  }

  return (async () => {
    const start = workflow.nodes.find(n => n.type.endsWith('manualTrigger'));
    const queue = [{ name: start.name, input: [] }];
    let steps = 0;
    while (queue.length) {
      if (++steps > 20000) throw new Error('sim: too many steps (loop does not terminate?)');
      const { name, input } = queue.shift();
      const node = nodes[name];
      let outputs;
      try { outputs = await execute(node, input); }
      catch (e) {
        if (node.type.endsWith('googleSheets') && node.onError === 'continueRegularOutput') outputs = [[{ json: (input[0] && input[0].json) || {}, error: e.message }]];
        else { e.message = `[${name}] ${e.message}`; throw e; }
      }
      if (node.alwaysOutputData && !(outputs[0] || []).length && !node.type.endsWith('splitInBatches')) outputs[0] = [{ json: {} }];
      runCount[name] = (runCount[name] || 0) + 1;
      const dup = (scenario.duplicate_output_of || {})[name];    // fault injection: this node's items arrive more than once
      if (dup) outputs = outputs.map(o => Array.from({ length: dup }, () => o || []).flat());
      runData[name] = outputs;
      executed.push(name);
      const links = (workflow.connections[name] || { main: [] }).main;
      const pending = [];
      links.forEach((targets, index) => {
        const data = outputs[index] || [];
        if (!data.length) return;
        for (const t of targets || []) pending.push({ name: t.node, input: data });
      });
      queue.unshift(...pending);                  // depth first, like n8n execution order v1
    }
    return { executed, runData };
  })();
}

async function main(file) {
  init(JSON.parse(fs.readFileSync(file, 'utf8')));
  const result = { steps: [] };
  for (const step of scenario.steps) {
    const workflow = JSON.parse(fs.readFileSync(path.join(ROOT, 'workflows', step.workflow), 'utf8'));
    const entry = { workflow: step.workflow, label: step.label || '' };
    try {
      const { executed, runData } = await run(workflow, step.config || {});
      entry.ok = true;
      entry.executed = executed;
      entry.outputs = {};
      for (const name of step.capture || []) entry.outputs[name] = runData[name] ? (runData[name][0] || []).map(i => i.binary ? { json: i.json, binary: i.binary } : i.json) : null;
    } catch (e) { entry.ok = false; entry.error = e.message; }
    entry.calls = calls.splice(0);
    result.steps.push(entry);
  }
  result.sheets = sheets;
  process.stdout.write(JSON.stringify(result));
}

if (require.main === module) main(process.argv[2]).catch(e => { console.error(e); process.exit(1); });
else module.exports = { init, fakeHttp, sheetsNode, state: () => ({ sheets, calls }) };

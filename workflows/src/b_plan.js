// WF-B · Build Run Plan
// One item per (experiment x question x run). Reads questions.csv and the context only.
// The answer key is never loaded by this workflow.
//@include shared
const cfg = $('Experiment Configuration').first().json;
const ctx = $('Assemble Contexts').first().json;
const schema = asJson($('Load Answer Schema').first().json, 'Load Answer Schema');
const promptFile = asText($('Load Answer Prompt').first().json, 'Load Answer Prompt');
const questions = parseCsv(asText($('Load Questions').first().json, 'Load Questions'));
const existingRows = $('Read Existing Results').all().map(i => i.json || {});
const retrievalRows = $('Read Retrieval Contexts').all().map(i => i.json || {})
  .filter(r => r.qid && typeof r.retrieved_context === 'string' && r.retrieved_context.trim());

const gitCommit = pinnedCommit(cfg.github_base_url);
const DEFINITIONS = {
  E0: { context: 'none', model: 'small' },
  E1: { context: 'full_filing', model: 'small' },
  E2: { context: 'full_filing', model: 'large' },
  E3: { context: 'retrieval', model: 'small' },
  E4: { context: 'oracle', model: 'small' },
};

// ---- configuration ----
let experiments = listOf(cfg.experiments !== undefined ? cfg.experiments : cfg.experiment_id).map(e => e.toUpperCase());
if (experiments.includes('ALL')) experiments = Object.keys(DEFINITIONS);
experiments = [...new Set(experiments)];
if (!experiments.length) throw new Error('experiments is empty. Use e.g. "E1" or "E0,E1,E2,E3,E4" or "ALL".');
for (const e of experiments) if (!DEFINITIONS[e]) throw new Error(`Unknown experiment "${e}". Valid: E0, E1, E2, E3, E4, ALL.`);
const runs = Math.max(1, Math.floor(toNum(cfg.runs) || 1));
const e0Runs = Math.max(1, Math.floor(toNum(cfg.e0_runs) || 1));
const firstRun = Math.max(1, Math.floor(toNum(cfg.first_run_number) || 1));
const smallModel = String(cfg.model_id || '').trim();
const largeModel = String(cfg.large_model_id || '').trim();
if (!smallModel) throw new Error('model_id is empty.');
if (experiments.includes('E2') && !largeModel) throw new Error('E2 needs large_model_id.');
const promptVersion = String(cfg.prompt_version || '').trim();
const schemaVersion = String(cfg.schema_version || '').trim();

// ---- questions (questions.csv only) ----
const FORBIDDEN = ['answerable', 'components', 'key_points', 'evidence_quote_key', 'expected_company', 'expected_period', 'common_errors'];
for (const col of Object.keys(questions[0] || {})) {
  if (FORBIDDEN.includes(col)) throw new Error(`questions.csv contains the answer-key column "${col}". Refusing to build prompts.`);
}
let selected = questions.filter(q => q.qid && q.question);
if (toBool(cfg.pilot_mode)) selected = selected.filter(q => String(q.pilot).toUpperCase() === 'Y');
const wanted = listOf(cfg.question_filter);
if (wanted.length && !wanted.some(w => w.toUpperCase() === 'ALL')) {
  const known = new Set(selected.map(q => q.qid));
  const missing = wanted.filter(w => !known.has(w));
  if (missing.length) throw new Error(`question_filter names unknown question(s): ${missing.join(', ')}. Available: ${[...known].join(', ')}.`);
  selected = selected.filter(q => wanted.includes(q.qid));
}
if (!selected.length) throw new Error('No questions selected.');

// ---- prompt and schema (versioned files at the pinned commit) ----
const versionLine = (promptFile.match(/^#\s*prompt_version:\s*(\S+)/m) || [])[1] || '';
if (versionLine !== 'ANS_' + promptVersion) {
  throw new Error(`prompts/answer_${promptVersion}.txt declares prompt_version "${versionLine}", expected "ANS_${promptVersion}".`);
}
const sections = promptFile.match(/=== SYSTEM ===\s*([\s\S]*?)=== USER ===\s*([\s\S]*)/);
if (!sections) throw new Error('Invalid prompt template: SYSTEM / USER markers not found.');
const systemInstruction = sections[1].trim();
const userTemplate = sections[2].trim();
const placeholders = [...new Set((userTemplate.match(/\{\{\w+\}\}/g) || []))].sort().join(',');
if (placeholders !== '{{context}},{{qid}},{{question}}' || userTemplate.split('{{context}}').length !== 2) {
  throw new Error(`Prompt placeholders must be exactly {{context}}, {{qid}}, {{question}} (found ${placeholders}).`);
}
if (/\{\{\w+\}\}/.test(systemInstruction)) throw new Error('The system instruction must not contain placeholders.');
if (!schema.properties || !Array.isArray(schema.required)) throw new Error('Invalid answer schema.');

const generationConfig = {};
if (cfg.temperature !== '' && cfg.temperature !== null && cfg.temperature !== undefined) generationConfig.temperature = Number(cfg.temperature);
generationConfig.maxOutputTokens = Number(cfg.max_output_tokens) || 4096;
generationConfig.responseMimeType = 'application/json';
generationConfig.responseSchema = schema;
const thinkingLevel = String(cfg.thinking_level || '').trim().toUpperCase();
if (thinkingLevel) generationConfig.thinkingConfig = { thinkingLevel };
const settings = `t${generationConfig.temperature === undefined ? 'default' : generationConfig.temperature}-m${generationConfig.maxOutputTokens}` + (thinkingLevel ? `-th${thinkingLevel}` : '');

// ---- context per experiment ----
const retrievalByQid = Object.fromEntries(retrievalRows.map(r => [r.qid, r]));
function contextFor(experiment, q) {
  const kind = DEFINITIONS[experiment].context;
  if (kind === 'none') return { mode: 'none', text: '[NO CONTEXT PROVIDED]' };
  if (kind === 'full_filing') {
    if (!['costco', 'nike', 'both'].includes(q.company_scope)) throw new Error(`${q.qid}: unknown company_scope "${q.company_scope}".`);
    return { mode: 'full_filing', key: q.company_scope };
  }
  if (kind === 'oracle') {
    if (!q.oracle_context || !q.oracle_context.trim()) throw new Error(`${q.qid}: oracle_context is empty, E4 cannot run.`);
    return { mode: 'oracle', text: q.oracle_context };
  }
  const r = retrievalByQid[q.qid];
  if (!r) throw new Error(`E3 needs frozen retrieval output for ${q.qid}, but the "Retrieval Contexts" tab has none. Run WF-A once first.`);
  if (r.git_commit && String(r.git_commit) !== gitCommit) {
    throw new Error(`Retrieval context for ${q.qid} was built from commit ${r.git_commit}, not ${gitCommit}. Re-run WF-A or fix github_base_url.`);
  }
  return { mode: 'retrieval:' + (r.retrieval_method || 'unknown'), text: r.retrieved_context, retrieval_sha256: r.context_sha256 || null };
}

// ---- plan ----
const completed = new Set(existingRows.filter(r => r.run_id && String(r.status) === 'OK').map(r => String(r.run_id)));
const skipCompleted = toBool(cfg.skip_completed);
const batchId = new Date().toISOString();
const fill = (template, q) => template.replace(/\{\{(qid|question)\}\}/g, (_, k) => q[k]);
const [headTemplate, tailTemplate] = userTemplate.split('{{context}}');
const plan = [];
const seen = new Set();
let skipped = 0, expected = 0;
for (const experiment of experiments) {
  const model = DEFINITIONS[experiment].model === 'large' ? largeModel : smallModel;
  const n = experiment === 'E0' ? e0Runs : runs;
  for (let run = firstRun; run < firstRun + n; run++) {
    for (const q of selected) {
      const runId = [experiment, model, q.qid, 'r' + run, `ANS_${promptVersion}`, `SCH_${schemaVersion}`, settings, gitCommit].join('|');
      expected++;
      if (seen.has(runId)) throw new Error(`Plan error: run_id ${runId} would be planned twice.`);
      seen.add(runId);
      if (skipCompleted && completed.has(runId)) { skipped++; continue; }
      const c = contextFor(experiment, q);
      const contextChars = c.key ? ctx.chars[c.key] : c.text.length;
      const promptHead = fill(headTemplate, q);
      const promptTail = fill(tailTemplate, q);
      plan.push({ json: {
        run_id: runId, batch_id: batchId, experiment_id: experiment, run_number: run, model_id: model,
        project_id: cfg.project_id, location: cfg.location,
        qid: q.qid, category: q.category, company_scope: q.company_scope, question: q.question,
        prompt_version: 'ANS_' + promptVersion, schema_version: 'ANSWER_SCHEMA_' + schemaVersion, git_commit: gitCommit,
        settings, context_mode: c.mode, context_key: c.key || '', context_text: c.key ? '' : c.text,
        context_chars: contextChars, retrieval_sha256: c.retrieval_sha256 || null,
        est_input_tokens: Math.round((systemInstruction.length + promptHead.length + contextChars + promptTail.length) / 4),
        system_instruction: { parts: [{ text: systemInstruction }] },
        prompt_head: promptHead, prompt_tail: promptTail, generation_config: generationConfig,
        dry_run: toBool(cfg.dry_run), skipped_completed: skipped,
      } });
    }
  }
}
// The plan is exactly experiments x runs x questions, minus runs already completed. Anything else is a bug.
const runsPlanned = experiments.reduce((s, e) => s + (e === 'E0' ? e0Runs : runs), 0);
if (expected !== runsPlanned * selected.length || plan.length + skipped !== expected || new Set(plan.map(i => i.json.run_id)).size !== plan.length) {
  throw new Error(`Plan error: ${plan.length} planned + ${skipped} skipped does not equal ${runsPlanned} run(s) x ${selected.length} question(s).`);
}
const planSummary = `experiments=${experiments.join(',')}; runs=${runs}; e0_runs=${e0Runs}; first_run_number=${firstRun}; questions=${selected.length}; `
  + `full_plan=${expected}; skipped_completed=${skipped}; planned_calls=${plan.length}; settings=${settings}; `
  + `inputs: config_items=${$('Experiment Configuration').all().length}, existing_result_rows=${existingRows.filter(r => r.run_id).length}, `
  + `retrieval_rows=${retrievalRows.length}, plan_node_input_items=${$input.all().length}`;
plan.forEach((item, i) => { item.json.plan_index = i + 1; item.json.planned_calls = plan.length; item.json.skipped_completed = skipped; item.json.plan_summary = planSummary; });

// Cost guard: nothing is sent unless the plan fits the approved number of calls.
const maxCalls = toNum(cfg.max_model_calls);
if (!toBool(cfg.dry_run) && maxCalls !== null && plan.length > maxCalls) {
  throw new Error(`This plan makes ${plan.length} model calls, more than max_model_calls = ${maxCalls}. Raise max_model_calls in "Experiment Configuration" to approve it, or set dry_run = true to preview it for free.`);
}
if (!plan.length) {
  return [{ json: { dry_run: true, nothing_to_do: true, message: `Nothing to run: all ${skipped} planned run(s) already have status OK in the sheet (skip_completed = true).`, plan_summary: planSummary } }];
}
return plan;

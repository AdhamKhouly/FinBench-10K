// WF-C · Score Runs
// Deterministic scoring of every saved run (scoring_spec §2-§6), evidence quote check (L4),
// retrieval hit (E3), token cost, and the decision whether the versioned judge is needed.
//@include shared
//@include scorer
const cfg = $('Evaluation Configuration').first().json;
const gitCommit = pinnedCommit(cfg.github_base_url);
const key = loadKey(asText($('Load Answer Key').first().json, 'Load Answer Key'));
const filings = {
  costco: asText($('Load Costco Filing').first().json, 'Load Costco Filing'),
  nike: asText($('Load Nike Filing').first().json, 'Load Nike Filing'),
};
const resultRows = $('Read Benchmark Results').all().map(i => i.json || {});
const previousRows = $('Read Previous Scores').all().map(i => i.json || {}).filter(r => r.run_id && r.details_json);
const retrievalRows = $('Read Retrieval Contexts').all().map(i => i.json || {}).filter(r => r.qid && r.retrieved_context);

const squash = s => String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim();
const normFiling = { costco: squash(filings.costco), nike: squash(filings.nike) };
const judgeVersion = 'JUDGE_' + String(cfg.judge_version || 'v2').trim();
const judgeModel = String(cfg.judge_model_id || '').trim();
const judgeMode = String(cfg.judge_mode || 'required').trim().toLowerCase();
if (!['required', 'all', 'off'].includes(judgeMode)) throw new Error('judge_mode must be "required", "all" or "off".');
let prices = {};
try { prices = typeof cfg.price_sheet_json === 'string' ? JSON.parse(cfg.price_sheet_json || '{}') : (cfg.price_sheet_json || {}); }
catch (e) { throw new Error('price_sheet_json is not valid JSON: ' + e.message); }

// ---- which rows to score ----
let experiments = listOf(cfg.experiments).map(e => e.toUpperCase());
if (!experiments.length || experiments.includes('ALL')) experiments = null;
// Only runs made with the official generation settings are scored. A pilot run with other settings has
// its own run_id, so without this filter it would be counted as an extra case of the same experiment.
const officialSettings = String(cfg.official_settings === undefined || cfg.official_settings === null ? '' : cfg.official_settings).trim();
function settingsOf(r) {
  try { const m = JSON.parse(r.metadata_json || '{}'); if (m && m.settings) return String(m.settings); } catch (e) { /* fall through to the run_id */ }
  return String(r.run_id || '').split('|')[6] || '';
}
const stats = { rows_read: 0, legacy_rows_ignored: 0, other_commit_ignored: 0, other_settings_ignored: 0, unknown_qid_ignored: 0, superseded_attempts: 0, official_settings: officialSettings };
const byRun = new Map();
for (const r of resultRows) {
  if (!r.qid || !r.experiment_id) continue;
  stats.rows_read++;
  let runId = String(r.run_id || '').trim();
  if (!runId) {
    if (!toBool(cfg.include_legacy_rows)) { stats.legacy_rows_ignored++; continue; }
    runId = ['legacy', r.experiment_id, r.model, r.qid, 'r' + r.run_number, 'row' + (r.row_number || '')].join('|');
  } else if (r.git_commit && String(r.git_commit) !== gitCommit) { stats.other_commit_ignored++; continue; }
  if (experiments && !experiments.includes(String(r.experiment_id).toUpperCase())) continue;
  if (officialSettings && String(r.run_id || '').trim() && settingsOf(r) !== officialSettings) { stats.other_settings_ignored++; continue; }
  if (!key[r.qid]) { stats.unknown_qid_ignored++; continue; }
  if (!byRun.has(runId)) byRun.set(runId, []);
  byRun.get(runId).push(Object.assign({}, r, { run_id: runId }));
}

// ---- judge results from the previous WF-C run are reused, so re-scoring costs nothing ----
const judgeCache = new Map();
for (const p of previousRows) {
  try {
    const d = JSON.parse(p.details_json);
    if (d.judge && d.judge.ok) judgeCache.set([p.run_id, d.timestamp, d.judge.version, d.judge.model, d.judge.mode].join('||'), d.judge);
  } catch (e) { /* unreadable cell: judge it again */ }
}

const retrievalByQid = Object.fromEntries(retrievalRows.map(r => [r.qid, squash(r.retrieved_context)]));
function retrievalHit(qid) {
  if (!(qid in retrievalByQid)) return null;
  const quotes = (key[qid].evidence_quote_key || []).filter(q => Array.isArray(q.supports) && q.supports.length);
  if (!quotes.length) return null;
  return quotes.every(q => retrievalByQid[qid].includes(squash(q.quote)));
}
function costOf(model, input, cached, output, thinking) {
  const p = prices[model];
  if (!p || input === null) return null;
  const cachedTokens = Math.min(cached || 0, input);
  const cachedPrice = p.cached_input_per_mtok === undefined ? p.input_per_mtok : p.cached_input_per_mtok;
  const usd = ((input - cachedTokens) * p.input_per_mtok + cachedTokens * cachedPrice + ((output || 0) + (thinking || 0)) * p.output_per_mtok) / 1e6;
  return Math.round(usd * 1e6) / 1e6;
}

const out = [];
for (const [runId, attempts] of byRun) {
  const okAttempts = attempts.filter(a => String(a.status || '') === 'OK' || (!a.status && toBool(a.parse_success)));
  const r = okAttempts.length ? okAttempts[okAttempts.length - 1] : attempts[attempts.length - 1];
  stats.superseded_attempts += attempts.length - 1;
  const keyRow = key[r.qid];
  let execStatus = String(r.status || (toBool(r.parse_success) ? 'OK' : 'PARSE_ERROR'));
  let response = null;
  if (execStatus === 'OK') {
    try { response = JSON.parse(r.model_answer); } catch (e) { response = null; }
    if (!isDict(response)) { response = null; execStatus = 'PARSE_ERROR'; }
  }
  let meta = {};
  try { meta = JSON.parse(r.metadata_json || '{}') || {}; } catch (e) { meta = {}; }
  const det = scoreCase(keyRow, response, null);

  // L4: every quote must be a whitespace-normalized substring of the filing named in its source.
  const evidence = response && Array.isArray(response.evidence) ? response.evidence.filter(isDict) : [];
  let quotesFound = 0, quotesWrongSource = 0;
  for (const e of evidence) {
    const quote = squash(e.quote);
    const source = String(e.source || '').toLowerCase();
    const other = source === 'costco' ? 'nike' : 'costco';
    if (quote && normFiling[source] && normFiling[source].includes(quote)) quotesFound++;
    else if (quote && normFiling[other] && normFiling[other].includes(quote)) quotesWrongSource++;
  }
  const l4 = response ? (evidence.length >= 1 && quotesFound === evidence.length) : null;

  // Is the judge needed? ABSTAIN and L6 are required by the scoring spec; L5 only if judge_mode = all.
  let mode = '';
  if (det.abstention_status === 'pending_judge') mode = 'ABSTAIN';
  else if (det.narrative_status === 'pending_judge') mode = 'L6';
  else if (judgeMode === 'all' && response && l4 === true) mode = 'L5';
  if (judgeMode === 'off') mode = '';
  const cached = mode ? judgeCache.get([runId, String(r.timestamp || ''), judgeVersion, judgeModel, mode].join('||')) : null;

  const input = toNum(r.input_tokens), output = toNum(r.output_tokens), thinking = toNum(r.thinking_tokens);
  const values = response && Array.isArray(response.values) ? response.values.filter(isDict) : [];
  out.push({ json: {
    run_id: runId, experiment_id: String(r.experiment_id), model: String(r.model), run_number: toNum(r.run_number),
    qid: r.qid, category: r.category || '', exec_status: execStatus, schema_valid: toBool(r.schema_valid),
    quotes_found: quotesFound, quotes_total: evidence.length, l4_quote_found: l4,
    input_tokens: input, output_tokens: output, thinking_tokens: thinking, latency_ms: toNum(r.latency_ms),
    est_cost_usd: costOf(String(r.model), input, toNum(meta.cached_tokens), output, thinking),
    _question: r.question || '', _model_answer: response ? JSON.stringify(response) : '', _timestamp: String(r.timestamp || ''),
    _judge_mode: mode, _judge: cached || null, _judge_cached: Boolean(cached),
    _attempts: attempts.length, _error: String(r.error || ''), _settings: meta.settings || '',
    _quotes_wrong_source: quotesWrongSource, _retrieval_hit: String(r.experiment_id) === 'E3' ? retrievalHit(r.qid) : null,
    _total_tokens: toNum(r.total_tokens), _cached_tokens: toNum(meta.cached_tokens),
    _values_sig: JSON.stringify(values.map(v => [v.company, v.period, v.unit, v.basis, v.value].join('|')).sort()),
    _stats: stats,
  } });
}
if (!out.length) {
  throw new Error(`No runs to score. Rows read: ${stats.rows_read}; rows without run_id ignored: ${stats.legacy_rows_ignored}; rows from another commit ignored: ${stats.other_commit_ignored}. Run WF-B first (rows written by the old pilot have no run_id; set include_legacy_rows = true to score them).`);
}
return out;

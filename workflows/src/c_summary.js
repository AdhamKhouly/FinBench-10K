// WF-C · Build Summary Tables — comparison tables for the report and deck.
// One row per configuration, per configuration x category and per configuration x question.
const rows = $('Finalize Scores').all().map(i => i.json);
const num = v => (v === '' || v === null || v === undefined ? null : Number(v));
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sd = a => { if (a.length < 2) return null; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) * (x - m), 0) / (a.length - 1)); };
const quantile = (a, q) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const pos = (s.length - 1) * q; const lo = Math.floor(pos), hi = Math.ceil(pos); return s[lo] + (s[hi] - s[lo]) * (pos - lo); };
const round = (v, d) => (v === null || v === undefined || Number.isNaN(v) ? '' : Math.round(v * Math.pow(10, d)) / Math.pow(10, d));
const share = (list, test) => (list.length ? list.filter(test).length / list.length : null);
const isCorrect = r => r.final_outcome === 'CORRECT' || r.final_outcome === 'CORRECT_ABSTAIN';
const present = (list, field) => list.map(r => num(r[field])).filter(v => v !== null);

// An API failure (HTTP_ERROR: no response from the model) says nothing about the quality of an answer, so the
// quality metrics use completed runs only. Failures are reported separately as exec_fail_rate.
function metrics(list) {
  const completed = list.filter(r => r.exec_status !== 'HTTP_ERROR');
  const parsed = list.filter(r => r.exec_status === 'OK');
  const cited = parsed.filter(r => Number(r.quotes_total) > 0);
  const answerable = completed.filter(r => r._key_answerable);
  const runNumbers = [...new Set(list.map(r => r.run_number))];
  const perRun = runNumbers.map(n => share(completed.filter(r => r.run_number === n), isCorrect)).filter(v => v !== null);
  const costs = present(list, 'est_cost_usd');
  const nCorrect = completed.filter(isCorrect).length;
  // Consistency: questions completed in 2+ runs with the same outcome class and the same values every time.
  const byQuestion = {};
  for (const r of completed) (byQuestion[r.qid] = byQuestion[r.qid] || []).push(r);
  const repeated = Object.values(byQuestion).filter(g => g.length >= 2);
  const consistent = repeated.filter(g => g.every(r => r.final_outcome === g[0].final_outcome && r._values_sig === g[0]._values_sig));
  const retrieval = list.map(r => { try { return JSON.parse(r.details_json).retrieval_hit; } catch (e) { return null; } }).filter(v => v === true || v === false);
  const latency = present(parsed, 'latency_ms');
  return {
    n_cases: list.length,
    n_completed: completed.length,
    runs: runNumbers.length,
    accuracy: round(mean(perRun), 4),
    accuracy_sd: round(sd(perRun), 4),
    numeric_accuracy: round(share(answerable, r => Number(r.numeric_case_score) === 1 && r.l2_entity_period_ok === true), 4),
    mean_numeric_score: round(mean(answerable.map(r => num(r.numeric_case_score) || 0)), 4),
    confident_error_rate: round(share(completed, r => r.final_outcome === 'CONFIDENT_ERROR'), 4),
    abstention_accuracy: round(share(parsed, r => r.l7_abstain_match === true), 4),
    evidence_accuracy: round(share(cited, r => r.l4_quote_found === true), 4),
    schema_compliance: round(share(completed, r => r.schema_valid === true), 4),
    exec_fail_rate: round(share(list, r => r.exec_status !== 'OK'), 4),
    pending_judge: list.filter(r => r.final_outcome === 'PENDING_JUDGE').length,
    mean_input_tokens: round(mean(present(list, 'input_tokens')), 0),
    mean_output_tokens: round(mean(present(list, 'output_tokens')), 0),
    mean_thinking_tokens: round(mean(present(list, 'thinking_tokens')), 0),
    latency_median_ms: round(quantile(latency, 0.5), 0),
    latency_p90_ms: round(quantile(latency, 0.9), 0),
    cost_per_call_usd: round(mean(costs), 6),
    cost_per_correct_usd: nCorrect && costs.length ? round(costs.reduce((s, x) => s + x, 0) / nCorrect, 6) : '',
    consistency: round(repeated.length ? consistent.length / repeated.length : null, 4),
    retrieval_hit_rate: round(retrieval.length ? retrieval.filter(Boolean).length / retrieval.length : null, 4),
  };
}

const configs = {};
for (const r of rows) (configs[r.experiment_id + '\u0000' + r.model] = configs[r.experiment_id + '\u0000' + r.model] || []).push(r);
const out = [];
const sortedKeys = Object.keys(configs).sort();
const emit = (table, list, group) => out.push({ json: Object.assign({ table, experiment_id: list[0].experiment_id, model: list[0].model, group }, metrics(list)) });
for (const k of sortedKeys) emit('by_config', configs[k], 'ALL');
for (const field of ['category', 'qid']) {
  for (const k of sortedKeys) {
    const groups = {};
    for (const r of configs[k]) (groups[r[field]] = groups[r[field]] || []).push(r);
    for (const g of Object.keys(groups).sort()) emit(field === 'category' ? 'by_config_category' : 'by_config_question', groups[g], g);
  }
}
return out;

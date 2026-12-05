// WF-C · Finalize Scores — applies judge results (new or reused) and builds one sheet row per run.
//@include shared
//@include scorer
const key = loadKey(asText($('Load Answer Key').first().json, 'Load Answer Key'));
const scored = $('Score Runs').all().map(i => i.json);
const fresh = new Map();
for (const i of $input.all()) {
  const j = i.json || {};
  if (j.kind === 'judge_result' && j.run_id) fresh.set(j.run_id, j.judge);
}
const TAGGED_HINTS = ['sign_error', 'unit_or_scale_error', 'pp_vs_percent', 'basis_mislabel', 'swap_suspected', 'period_or_company_error'];

return scored.map(r => {
  const keyRow = key[r.qid];
  const response = r._model_answer ? JSON.parse(r._model_answer) : null;
  const judgeRecord = r._judge || fresh.get(r.run_id) || null;
  const judge = judgeRecord && judgeRecord.ok ? judgeRecord : null;
  const s = scoreCase(keyRow, response, judge);

  const tags = new Set();
  for (const h of s.hints) { const t = h.split(':')[1]; if (TAGGED_HINTS.includes(t)) tags.add(t); }
  if (s.final_outcome === 'EXEC_FAIL') tags.add('exec_fail');
  if (s.final_outcome === 'FALSE_ABSTAIN') tags.add('false_abstain');
  if (r._retrieval_hit === false && !['CORRECT', 'CORRECT_ABSTAIN'].includes(s.final_outcome)) tags.add('retrieval_miss');
  // An answer that quotes nothing is not the same failure as an answer whose quote is not in the filing.
  if (response && r.l4_quote_found === false) tags.add(r.quotes_total > 0 ? 'unsupported_citation' : 'no_evidence');
  if (response && !r.schema_valid) tags.add('schema_invalid');
  if (Object.values(s.components).includes('missing') && s.extra_values > 0) tags.add('review_label_unmatched');
  if (judgeRecord && !judgeRecord.ok) tags.add('judge_failed');

  const details = {
    scorer_version: s.scorer_version, hints: s.hints, extra_values: s.extra_values, attempts: r._attempts,
    exec_error: r._error || undefined, settings: r._settings, timestamp: r._timestamp,
    total_tokens: r._total_tokens, cached_tokens: r._cached_tokens, quotes_wrong_source: r._quotes_wrong_source,
    retrieval_hit: r._retrieval_hit, judge_reused: r._judge_cached || undefined, judge: judgeRecord || undefined,
  };
  return { json: {
    run_id: r.run_id, experiment_id: r.experiment_id, model: r.model, run_number: r.run_number, qid: r.qid, category: r.category,
    exec_status: r.exec_status, schema_valid: r.schema_valid,
    final_outcome: s.final_outcome, deterministic_outcome: s.deterministic_outcome,
    numeric_case_score: s.numeric_case_score === null ? '' : s.numeric_case_score,
    abstention_status: s.abstention_status, narrative_status: s.narrative_status,
    l2_entity_period_ok: s.l2_entity_period_ok === null ? '' : s.l2_entity_period_ok,
    l7_abstain_match: s.l7_abstain_match === null ? '' : s.l7_abstain_match,
    components_json: JSON.stringify(s.components), error_tags: [...tags].join('; '),
    quotes_found: r.quotes_found, quotes_total: r.quotes_total, l4_quote_found: r.l4_quote_found === null ? '' : r.l4_quote_found,
    input_tokens: r.input_tokens === null ? '' : r.input_tokens, output_tokens: r.output_tokens === null ? '' : r.output_tokens,
    thinking_tokens: r.thinking_tokens === null ? '' : r.thinking_tokens, latency_ms: r.latency_ms === null ? '' : r.latency_ms,
    est_cost_usd: r.est_cost_usd === null ? '' : r.est_cost_usd,
    details_json: JSON.stringify(details),
    _key_answerable: keyRow.answerable === 'TRUE', _values_sig: r._values_sig, _stats: r._stats, _key_status: keyRow.status || '',
  } };
});

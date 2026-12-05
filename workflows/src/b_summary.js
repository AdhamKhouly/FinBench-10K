// WF-B · Run Summary — what this execution did, including every failed request.
const rows = $input.all().map(i => i.json || {}).filter(r => r.run_id);
const count = (list, key) => list.reduce((acc, r) => { acc[r[key]] = (acc[r[key]] || 0) + 1; return acc; }, {});
const failed = rows.filter(r => r.status !== 'OK');
const sum = key => rows.reduce((s, r) => s + (Number(r[key]) || 0), 0);
return [{ json: {
  calls_made: rows.length,
  ok: rows.length - failed.length,
  failed: failed.length,
  schema_invalid: rows.filter(r => r.status === 'OK' && r.schema_valid !== true).length,
  by_status: count(rows, 'status'),
  by_experiment: count(rows, 'experiment_id'),
  total_input_tokens: sum('input_tokens'),
  total_output_tokens: sum('output_tokens'),
  total_thinking_tokens: sum('thinking_tokens'),
  mean_latency_ms: rows.length ? Math.round(sum('latency_ms') / rows.length) : null,
  failures: failed.map(r => ({ run_id: r.run_id, status: r.status, error: r.error })),
  next_step: failed.length
    ? 'Failed requests were saved with their error. Run this workflow again with skip_completed = true to retry only those.'
    : 'All requests succeeded. Run WF-C to score them.',
} }];

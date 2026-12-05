// __TITLE__ — latency is measured around the single Vertex AI call.
// Last check before a paid call: the loop may only ever send the planned items, once each, in plan
// order, and never more than the configured maximum.
const cap = $('__CONFIG__').first().json.__CAP__;
const maxCalls = cap === '' || cap === null || cap === undefined ? null : Number(cap);
return $input.all().map(item => {
  const j = item.json;
  if (maxCalls !== null && Number.isFinite(maxCalls) && $runIndex >= maxCalls) {
    throw new Error(`Stopped before call ${$runIndex + 1}: __CAP__ = ${maxCalls}.`);
  }
  if (j.plan_index !== $runIndex + 1 || j.plan_index > j.planned_calls) {
    throw new Error(`Stopped before a call that is not in the plan: loop iteration ${$runIndex + 1} received plan item ${j.plan_index} of ${j.planned_calls} (${j.run_id}). Items were duplicated or reordered before the loop.`);
  }
  return { json: { ...j, started_at_ms: Date.now() }, pairedItem: item.pairedItem };
});

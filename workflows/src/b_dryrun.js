// WF-B · Dry Run Preview — shows what WOULD be sent. Makes no model call.
const items = $input.all().map(i => i.json);
if (items.length === 1 && items[0].nothing_to_do) return [{ json: items[0] }];
const ids = new Set(items.map(r => r.run_id));
if (items.length !== items[0].planned_calls || ids.size !== items.length || items.some((r, i) => r.plan_index !== i + 1)) {
  throw new Error(`Dry run received ${items.length} item(s) with ${ids.size} distinct run_id(s), but the plan has ${items[0].planned_calls} call(s). Items were duplicated between "Build Run Plan" and this node. Plan: ${items[0].plan_summary}`);
}
const full = $('Assemble Contexts').first().json;
const rows = items.map(r => {
  const context = r.context_key ? full[r.context_key] : r.context_text;
  const prompt = r.prompt_head + context + r.prompt_tail;
  return { json: {
    run_id: r.run_id, experiment_id: r.experiment_id, model: r.model_id, qid: r.qid, run_number: r.run_number,
    context_mode: r.context_mode, context_chars: r.context_chars, est_input_tokens: r.est_input_tokens,
    plan_index: r.plan_index, planned_calls: r.planned_calls, skipped_completed: r.skipped_completed, plan_summary: r.plan_summary,
    total_est_input_tokens: items.reduce((s, x) => s + x.est_input_tokens, 0),
    prompt_start: prompt.slice(0, 400), prompt_end: prompt.slice(-400),
    note: 'dry_run = true: no Vertex AI call was made and nothing was written to the sheet.',
  } };
});
return rows;

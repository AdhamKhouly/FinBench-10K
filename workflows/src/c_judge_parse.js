// WF-C · Parse Judge Output — a failed judge call is kept as a failed result, not dropped.
const finishedAt = Date.now();
const requests = $('Start Judge Timer').all();
return $input.all().map((item, index) => {
  const request = (requests[index] || requests[0]).json;
  let payload = item.json || {};
  let httpStatus = null;
  if (payload.statusCode !== undefined && Object.prototype.hasOwnProperty.call(payload, 'body')) { httpStatus = Number(payload.statusCode) || null; payload = payload.body; }
  if (typeof payload === 'string') { try { payload = JSON.parse(payload); } catch (e) { payload = { error: { message: 'Non-JSON response: ' + payload.slice(0, 300) } }; } }
  payload = payload || {};
  const usage = payload.usageMetadata || {};
  const result = { ok: false, error: '', mode: request.judge_mode, version: request.judge_version, model: request.model_id,
    latency_ms: finishedAt - request.started_at_ms,
    input_tokens: usage.promptTokenCount ?? null, output_tokens: usage.candidatesTokenCount ?? null, thinking_tokens: usage.thoughtsTokenCount ?? null };
  const candidate = Array.isArray(payload.candidates) ? payload.candidates[0] : null;
  if (payload.error || (httpStatus !== null && httpStatus >= 400)) {
    const e = payload.error || payload;
    const inner = e && typeof e === 'object' ? (e.error && typeof e.error === 'object' ? e.error : e) : { message: String(e) };
    result.error = `HTTP ${httpStatus || inner.code || inner.httpCode || ''}: ${inner.message || JSON.stringify(e).slice(0, 300)}`.trim();
  } else if (!candidate) {
    result.error = 'No candidate returned by the judge';
  } else {
    const text = ((candidate.content && candidate.content.parts) || []).filter(p => typeof p.text === 'string' && !p.thought).map(p => p.text).join('\n').trim();
    try {
      const j = JSON.parse(text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim());
      const valid = j && typeof j.quote_supports_answer === 'boolean' && Number.isInteger(j.key_points_hit) && Number.isInteger(j.key_points_total)
        && typeof j.contradiction_found === 'boolean' && typeof j.reasoning === 'string';
      if (!valid) throw new Error('judge output does not follow schema/judge_schema.json');
      result.ok = true;
      result.quote_supports_answer = j.quote_supports_answer;
      result.key_points_hit = j.key_points_hit;
      result.key_points_total = j.key_points_total;
      result.contradiction_found = j.contradiction_found;
      result.reasoning = j.reasoning.slice(0, 1500);
    } catch (e) {
      result.error = `Invalid judge JSON (finishReason ${candidate.finishReason || 'unknown'}): ${e.message}`;
    }
  }
  return { json: { kind: 'judge_result', run_id: request.run_id, judge: result }, pairedItem: { item: index } };
});

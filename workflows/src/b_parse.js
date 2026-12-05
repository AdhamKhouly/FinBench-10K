// WF-B · Parse & Validate Response
// Turns one Vertex AI response (or failure) into one flat result row. A failed request
// still produces a row (status != OK); nothing is dropped.
const finishedAt = Date.now();
const responses = $input.all();
const requests = $('Start Timer').all();
const schema = (() => {
  let s = $('Load Answer Schema').first().json;
  if (s && typeof s.data === 'string') s = s.data;
  return typeof s === 'string' ? JSON.parse(s) : s;
})();
const CELL_LIMIT = 45000; // Google Sheets allows 50,000 characters per cell

function validate(value, rule, path, errors) {
  if (!rule || typeof rule !== 'object') return;
  if (value === null && rule.nullable === true) return;
  const types = {
    object: v => v !== null && typeof v === 'object' && !Array.isArray(v),
    array: v => Array.isArray(v),
    string: v => typeof v === 'string',
    boolean: v => typeof v === 'boolean',
    number: v => typeof v === 'number' && Number.isFinite(v),
    integer: v => Number.isInteger(v),
    null: v => v === null,
  };
  if (rule.type) {
    const allowed = Array.isArray(rule.type) ? rule.type : [rule.type];
    if (!allowed.some(t => types[t] && types[t](value))) { errors.push(`${path}: expected ${allowed.join(' or ')}`); return; }
  }
  if (rule.enum && !rule.enum.includes(value)) errors.push(`${path}: value outside allowed enum`);
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const field of rule.required || []) {
      if (!Object.prototype.hasOwnProperty.call(value, field)) errors.push(`${path}.${field}: required field missing`);
    }
    for (const [field, child] of Object.entries(rule.properties || {})) {
      if (Object.prototype.hasOwnProperty.call(value, field)) validate(value[field], child, `${path}.${field}`, errors);
    }
    if (rule.additionalProperties === false) {
      for (const field of Object.keys(value)) if (!(field in (rule.properties || {}))) errors.push(`${path}.${field}: unexpected field`);
    }
  }
  if (Array.isArray(value)) {
    if (rule.minItems !== undefined && value.length < rule.minItems) errors.push(`${path}: too few items`);
    if (rule.maxItems !== undefined && value.length > rule.maxItems) errors.push(`${path}: too many items`);
    if (rule.items) value.forEach((item, i) => validate(item, rule.items, `${path}[${i}]`, errors));
  }
  if (typeof value === 'number') {
    if (rule.minimum !== undefined && value < rule.minimum) errors.push(`${path}: below minimum`);
    if (rule.maximum !== undefined && value > rule.maximum) errors.push(`${path}: above maximum`);
  }
}

function describeError(err, httpStatus) {
  if (err === undefined || err === null) return { message: 'Unknown error', code: httpStatus };
  if (typeof err === 'string') return { message: err, code: httpStatus || (err.match(/\b([45]\d\d)\b/) || [])[1] || null };
  const inner = err.error && typeof err.error === 'object' ? err.error : err;
  const message = inner.message || err.message || err.description || JSON.stringify(err).slice(0, 500);
  const code = httpStatus || inner.code || err.httpCode || err.status || err.statusCode || null;
  return { message: [inner.status, message].filter(Boolean).join(': '), code };
}

return responses.map((item, index) => {
  const request = (requests[index] || requests[0]).json;
  let payload = item.json || {};
  let httpStatus = null;
  if (payload && payload.statusCode !== undefined && Object.prototype.hasOwnProperty.call(payload, 'body')) {
    httpStatus = Number(payload.statusCode) || null;
    payload = payload.body;
  }
  if (typeof payload === 'string') {
    try { payload = JSON.parse(payload); } catch (e) { payload = { error: { message: 'Non-JSON response: ' + payload.slice(0, 300) } }; }
  }
  payload = payload || {};

  let status = 'OK', error = '', rawText = '', parsed = null, parseSuccess = false, finishReason = null;
  const usage = payload.usageMetadata || {};
  const candidate = Array.isArray(payload.candidates) ? payload.candidates[0] : null;

  if (payload.error || (httpStatus !== null && httpStatus >= 400)) {
    const e = describeError(payload.error || payload, httpStatus);
    status = 'HTTP_ERROR';
    httpStatus = Number(e.code) || httpStatus;
    error = (httpStatus ? `HTTP ${httpStatus}: ` : '') + e.message;
  } else if (!candidate) {
    status = 'NO_CANDIDATE';
    const block = payload.promptFeedback && payload.promptFeedback.blockReason;
    error = 'No candidate returned by Vertex AI' + (block ? ` (blockReason ${block})` : '');
  } else {
    finishReason = candidate.finishReason || null;
    // The model's answer, excluding reasoning ("thought") parts.
    rawText = ((candidate.content && candidate.content.parts) || [])
      .filter(part => typeof part.text === 'string' && !part.thought)
      .map(part => part.text).join('\n').trim();
    if (!rawText) {
      status = 'EMPTY_RESPONSE';
      error = `Candidate has no text (finishReason ${finishReason})`;
    } else {
      try {
        const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
        parsed = JSON.parse(cleaned);
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('top level is not a JSON object');
        parseSuccess = true;
      } catch (e) {
        parsed = null;
        status = 'PARSE_ERROR';
        error = `Invalid JSON (finishReason ${finishReason}): ${e.message}`;
      }
    }
  }

  const schemaErrors = [];
  if (parseSuccess) validate(parsed, schema, '$', schemaErrors);
  else schemaErrors.push('Model response could not be parsed');

  const truncated = rawText.length > CELL_LIMIT;
  const modelAnswer = parseSuccess ? JSON.stringify(parsed) : '';
  const row = {
    // columns of the pilot sheet (answer_key is deliberately not written by this workflow)
    experiment_id: request.experiment_id,
    run_number: request.run_number,
    model: request.model_id,
    qid: request.qid,
    category: request.category,
    question: request.question,
    model_answer: modelAnswer.length > CELL_LIMIT ? '' : modelAnswer,
    raw_answer: truncated ? rawText.slice(0, CELL_LIMIT) : rawText,
    parse_success: parseSuccess,
    schema_valid: parseSuccess && schemaErrors.length === 0,
    input_tokens: usage.promptTokenCount ?? '',
    output_tokens: usage.candidatesTokenCount ?? '',
    thinking_tokens: usage.thoughtsTokenCount ?? '',
    total_tokens: usage.totalTokenCount ?? '',
    timestamp: payload.createTime || new Date(request.started_at_ms).toISOString(),
    // added for batch runs
    run_id: request.run_id,
    status,
    error: String(error).slice(0, 2000),
    latency_ms: finishedAt - request.started_at_ms,
    schema_errors: parseSuccess ? schemaErrors.join('; ').slice(0, 2000) : '',
    context_mode: request.context_mode,
    prompt_version: request.prompt_version,
    schema_version: request.schema_version,
    git_commit: request.git_commit,
    metadata_json: JSON.stringify({
      batch_id: request.batch_id, settings: request.settings, company_scope: request.company_scope,
      context_chars: request.context_chars, retrieval_sha256: request.retrieval_sha256,
      model_version: payload.modelVersion || null, finish_reason: finishReason, http_status: httpStatus,
      cached_tokens: usage.cachedContentTokenCount ?? null, response_id: payload.responseId || null,
      location: request.location, raw_answer_truncated: truncated, planned_calls: request.planned_calls,
    }),
  };
  if (modelAnswer.length > CELL_LIMIT) {
    row.status = 'PARSE_ERROR';
    row.error = `Parsed answer is ${modelAnswer.length} characters, over the ${CELL_LIMIT}-character cell limit`;
    row.parse_success = false; row.schema_valid = false;
  }
  return { json: row, pairedItem: { item: index } };
});

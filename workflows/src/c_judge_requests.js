// WF-C · Build Judge Requests
// One request per run that the scoring spec sends to the versioned judge and that has no
// reusable judge result yet. The judge sees the answer key; the answering model never did.
//@include shared
//@include scorer
const cfg = $('Evaluation Configuration').first().json;
const key = loadKey(asText($('Load Answer Key').first().json, 'Load Answer Key'));
const promptFile = asText($('Load Judge Prompt').first().json, 'Load Judge Prompt');
let judgeSchema = $('Load Judge Schema').first().json;
judgeSchema = asJson(judgeSchema, 'Load Judge Schema');
const scored = $input.all().map(i => i.json);

const judgeVersion = 'JUDGE_' + String(cfg.judge_version || 'v2').trim();
const declared = (promptFile.match(/^#\s*judge_version:\s*(\S+)/m) || [])[1] || '';
if (declared !== judgeVersion) throw new Error(`The judge prompt declares "${declared}", expected "${judgeVersion}".`);
const sections = promptFile.match(/=== SYSTEM ===\s*([\s\S]*?)=== USER ===\s*([\s\S]*)/);
if (!sections || sections[2].split('{{judge_input_json}}').length !== 2) throw new Error('Invalid judge prompt template.');
const systemInstruction = sections[1].trim();
const [head, tail] = sections[2].trim().split('{{judge_input_json}}');

const pending = scored.filter(r => r._judge_mode && !r._judge);
const maxCalls = toNum(cfg.max_judge_calls);
if (maxCalls !== null && pending.length > maxCalls) {
  throw new Error(`${pending.length} judge calls are needed, more than max_judge_calls = ${maxCalls}. Raise max_judge_calls in "Evaluation Configuration" to approve them, or set judge_mode = "off" to score without the judge.`);
}
if (!pending.length) {
  return [{ json: { kind: 'none', judge_calls: 0, reused_judge_results: scored.filter(r => r._judge).length } }];
}
const generationConfig = { maxOutputTokens: Number(cfg.judge_max_output_tokens) || 4096, responseMimeType: 'application/json', responseSchema: judgeSchema };
if (cfg.judge_temperature !== '' && cfg.judge_temperature !== null && cfg.judge_temperature !== undefined) generationConfig.temperature = Number(cfg.judge_temperature);

return pending.map(r => {
  const k = key[r.qid];
  const answer = JSON.parse(r._model_answer);
  const keyAnswerable = k.answerable === 'TRUE';
  const judgeInput = {
    qid: r.qid,
    question: r._question,
    key_answerable: keyAnswerable,
    key_answer_text: keyAnswerable
      ? k.components.map(c => `${c.label}, ${c.company}, ${c.period} = ${c.value} ${c.unit} (${c.basis})`).join('; ')
      : 'Not disclosed in the filing.',
    key_points: k.key_points,
    model_answer_text: typeof answer.answer_text === 'string' ? answer.answer_text : '',
    model_values: Array.isArray(answer.values) ? answer.values : [],
    evidence: Array.isArray(answer.evidence) ? answer.evidence : [],
    mode: r._judge_mode,
  };
  return { json: {
    kind: 'judge', run_id: r.run_id, qid: r.qid, judge_mode: r._judge_mode, judge_version: judgeVersion,
    project_id: cfg.project_id, location: cfg.location, model_id: String(cfg.judge_model_id).trim(),
    judge_calls: pending.length,
    request_body: {
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: head + JSON.stringify(judgeInput, null, 2) + tail }] }],
      generationConfig,
    },
  } };
});

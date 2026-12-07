// WF-C · Analysis Report — Markdown tables for the memo and the deck.
const cfg = $('Evaluation Configuration').first().json;
const scored = $('Finalize Scores').all().map(i => i.json);
const summary = $('Build Summary Tables').all().map(i => i.json);
const pct = v => (v === '' || v === null || v === undefined ? '—' : (Number(v) * 100).toFixed(1) + '%');
const val = (v, d) => (v === '' || v === null || v === undefined ? '—' : Number(v).toLocaleString('en-US', { maximumFractionDigits: d === undefined ? 0 : d, minimumFractionDigits: d === undefined ? 0 : d }));
const table = (head, body) => ['| ' + head.join(' | ') + ' |', '|' + head.map((_, i) => (i === 0 ? '---' : '---:')).join('|') + '|'].concat(body.map(r => '| ' + r.join(' | ') + ' |')).join('\n');
const configs = summary.filter(r => r.table === 'by_config');
const label = r => `${r.experiment_id} (${r.model})`;
const stats = scored[0]._stats || {};
const commit = String(cfg.github_base_url).replace(/\/+$/, '').split('/').pop();
const unverified = [...new Set(scored.filter(r => r._key_status && !['VERIFIED', 'AUDITED', 'FROZEN'].includes(r._key_status)).map(r => r.qid))].sort();
const OUTCOMES = ['CORRECT', 'CORRECT_ABSTAIN', 'INCOMPLETE_NARRATIVE', 'PARTIAL', 'CONFIDENT_ERROR', 'FALSE_ABSTAIN', 'CONTRADICTORY_ABSTAIN', 'PENDING_JUDGE', 'EXEC_FAIL'];
const groupAccuracy = hit => (!hit ? '—' : (Number(hit.n_completed) === 0 ? 'no response' : pct(hit.accuracy) + (Number(hit.n_completed) < Number(hit.n_cases) ? ` (${hit.n_completed} of ${hit.n_cases})` : '')));

const md = [];
md.push('# FinBench-10K results');
md.push(`Commit \`${commit}\` · scorer SCORER_SPEC_v2 · judge JUDGE_${cfg.judge_version} (${cfg.judge_model_id}, mode ${cfg.judge_mode}) · ${scored.length} scored runs · generated ${new Date().toISOString()}`);
md.push('## 1. Quality by configuration');
md.push(table(['Configuration', 'Planned runs', 'Completed', 'Repeats', 'Accuracy', 'SD across runs', 'Numeric accuracy', 'Mean numeric score', 'Confident-error rate', 'Abstention accuracy', 'Evidence accuracy (L4)', 'Schema compliance', 'Exec-fail rate', 'Consistency'],
  configs.map(r => [label(r), r.n_cases, r.n_completed, r.runs, pct(r.accuracy), pct(r.accuracy_sd), pct(r.numeric_accuracy), val(r.mean_numeric_score, 3), pct(r.confident_error_rate), pct(r.abstention_accuracy), pct(r.evidence_accuracy), pct(r.schema_compliance), pct(r.exec_fail_rate), pct(r.consistency)])));
md.push('## 2. Tokens, latency and cost by configuration');
md.push(table(['Configuration', 'Mean input tokens', 'Mean output tokens', 'Mean thinking tokens', 'Median latency (ms)', 'p90 latency (ms)', 'Est. cost per call (USD)', 'Est. cost per correct answer (USD)', 'Retrieval hit rate'],
  configs.map(r => [label(r), val(r.mean_input_tokens), val(r.mean_output_tokens), val(r.mean_thinking_tokens), val(r.latency_median_ms), val(r.latency_p90_ms), val(r.cost_per_call_usd, 4), val(r.cost_per_correct_usd, 4), pct(r.retrieval_hit_rate)])));
md.push('## 3. Outcome classes by configuration (number of cases)');
md.push(table(['Configuration'].concat(OUTCOMES), configs.map(c => [label(c)].concat(OUTCOMES.map(o => scored.filter(r => r.experiment_id === c.experiment_id && r.model === c.model && r.final_outcome === o).length)))));
for (const [title, name] of [['4. Accuracy by category', 'by_config_category'], ['5. Accuracy by question', 'by_config_question']]) {
  const part = summary.filter(r => r.table === name);
  const groups = [...new Set(part.map(r => r.group))].sort();
  md.push('## ' + title);
  md.push(table(['Configuration'].concat(groups), configs.map(c => [label(c)].concat(groups.map(g => { const hit = part.find(r => r.experiment_id === c.experiment_id && r.model === c.model && r.group === g); return groupAccuracy(hit); })))));
}
const tagCounts = {};
for (const r of scored) for (const t of String(r.error_tags || '').split('; ').filter(Boolean)) tagCounts[t] = (tagCounts[t] || 0) + 1;
md.push('## 6. Error tags (all configurations)');
md.push(Object.keys(tagCounts).length ? table(['Tag', 'Cases'], Object.entries(tagCounts).sort((a, b) => b[1] - a[1])) : 'None.');

const notes = [];
const failed = scored.filter(r => r.exec_status !== 'OK');
if (failed.length) notes.push(`${failed.length} run(s) failed to execute or parse and are counted as EXEC_FAIL: ${failed.map(r => r.run_id).slice(0, 10).join(', ')}${failed.length > 10 ? ', …' : ''}. Re-run WF-B with skip_completed = true to retry them.`);
for (const c of configs) {
  if (Number(c.n_completed) < Number(c.n_cases)) notes.push(`${label(c)}: ${c.n_cases - c.n_completed} of ${c.n_cases} planned runs got no response from the API. Its quality metrics use the ${c.n_completed} completed run(s) only and are not a fair comparison with the other configurations; an API failure is not a wrong answer.`);
}
const noEvidence = scored.filter(r => String(r.error_tags || '').split('; ').includes('no_evidence')).length;
if (noEvidence) notes.push(`${noEvidence} parsed answer(s) quote no evidence at all (tag no_evidence). They are left out of evidence accuracy rather than counted as good or bad citations.`);
const pending = scored.filter(r => r.final_outcome === 'PENDING_JUDGE');
if (pending.length) notes.push(`${pending.length} run(s) are PENDING_JUDGE (judge off, over max_judge_calls, or the judge call failed) and are not counted as correct.`);
if (unverified.length) notes.push(`Answer-key rows still marked as drafts (status ${[...new Set(scored.filter(r => unverified.includes(r.qid)).map(r => r._key_status))].join(', ')}): ${unverified.join(', ')}.`);
if (stats.legacy_rows_ignored) notes.push(`${stats.legacy_rows_ignored} sheet row(s) without a run_id (written by the old pilot workflow) were ignored.`);
if (stats.other_commit_ignored) notes.push(`${stats.other_commit_ignored} sheet row(s) from a different commit were ignored.`);
if (stats.other_settings_ignored) notes.push(`${stats.other_settings_ignored} sheet row(s) made with generation settings other than ${stats.official_settings} (pilot runs) were ignored.`);
if (stats.superseded_attempts) notes.push(`${stats.superseded_attempts} earlier attempt(s) were superseded by a later attempt of the same run.`);
const judged = scored.map(r => { try { return JSON.parse(r.details_json); } catch (e) { return {}; } }).filter(d => d.judge);
if (judged.length) notes.push(`Judge results used: ${judged.length} (${judged.filter(d => d.judge_reused).length} reused from the previous run, ${judged.filter(d => !d.judge.ok).length} failed). Judge tokens are not included in the cost columns.`);
for (const c of configs) {
  const settings = [...new Set(scored.filter(r => r.experiment_id === c.experiment_id && r.model === c.model).map(r => { try { return JSON.parse(r.details_json).settings; } catch (e) { return ''; } }))];
  if (settings.length > 1) notes.push(`${label(c)} mixes generation settings (${settings.join(', ')}); compare with care.`);
  if (c.runs < 2) notes.push(`${label(c)} has ${c.runs} run; SD across runs and consistency need at least 2.`);
}
notes.push('Completed = planned runs for which the API returned a response. Accuracy = share of completed runs that are CORRECT or CORRECT_ABSTAIN (mean of the per-repeat shares). Numeric accuracy = share of completed answerable runs with numeric score 1 and the right company and period. Confident-error rate and schema compliance are shares of completed runs. Abstention accuracy = share of parsed answers whose answerable flag matches the key. Evidence accuracy (L4) = among parsed answers that quote at least one passage, the share whose every quote is found verbatim in the filing it names. Exec-fail rate = share of planned runs without a parsed answer. Consistency = share of questions completed in 2+ repeats with the same outcome class and the same values each time. Costs are estimates from price_sheet_json in the Evaluation Configuration node, not billing data.');
md.push('## Notes');
md.push(notes.map(n => '- ' + n).join('\n'));

return [{ json: { report_markdown: md.join('\n\n') + '\n', scored_runs: scored.length, configurations: configs.length, pending_judge: pending.length, exec_fail: failed.length } }];

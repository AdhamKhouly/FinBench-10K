// WF-A · Verify Inputs & Chunk Filings
// Re-checks the frozen inputs at the pinned commit against MANIFEST.json (nothing is rebuilt:
// the filings, questions and answer key were prepared and validated locally with
// tools/prep_filings.py and tools/check_dataset.py), then cuts the frozen texts into chunks for E3.
// The answer key is not loaded here.
//@include shared
//@include sha256
const cfg = $('Data Prep Configuration').first().json;
const gitCommit = pinnedCommit(cfg.github_base_url);
const manifest = asJson($('Load Manifest').first().json, 'Load Manifest');
const questions = parseCsv(asText($('Load Questions').first().json, 'Load Questions'));
const texts = {
  costco: asText($('Load Costco Filing').first().json, 'Load Costco Filing'),
  nike: asText($('Load Nike Filing').first().json, 'Load Nike Filing'),
};

const checks = [];
const check = (name, pass, detail) => checks.push({ check: name, result: pass ? 'PASS' : 'FAIL', detail });
for (const filing of manifest.filings || []) {
  const name = String(filing.text.file).split('/').pop().split('_')[0];
  const text = texts[name];
  if (text === undefined) { check(`manifest entry ${filing.text.file}`, false, 'no matching frozen text loaded'); continue; }
  check(`${name}: character count`, text.length === filing.text.chars, `${text.length} loaded, ${filing.text.chars} in MANIFEST.json`);
  const sha = sha256Hex(text);
  check(`${name}: SHA-256`, sha === filing.text.sha256, `${sha} loaded, ${filing.text.sha256} in MANIFEST.json`);
  const tables = text.split('[TABLE]').length - 1;
  check(`${name}: table count`, tables === filing.text.tables, `${tables} loaded, ${filing.text.tables} in MANIFEST.json`);
}
check('manifest lists both filings', (manifest.filings || []).length === 2, `${(manifest.filings || []).length} filing(s)`);
const ids = questions.map(q => q.qid);
check('question IDs are unique', new Set(ids).size === ids.length && ids.every(Boolean), `${ids.length} rows: ${ids.join(', ')}`);
check('company_scope values', questions.every(q => ['costco', 'nike', 'both'].includes(q.company_scope)), [...new Set(questions.map(q => q.company_scope))].join(', '));
const KEY_COLUMNS = ['answerable', 'components', 'key_points', 'evidence_quote_key', 'expected_company', 'expected_period', 'common_errors'];
const leaked = Object.keys(questions[0] || {}).filter(c => KEY_COLUMNS.includes(c));
check('questions.csv has no answer-key column', leaked.length === 0, leaked.length ? leaked.join(', ') : Object.keys(questions[0] || {}).join(', '));
// Oracle contexts (E4) must be verbatim excerpts of the frozen text.
let excerpts = 0, badExcerpts = [];
for (const q of questions) {
  const sources = q.company_scope === 'both' ? [texts.costco, texts.nike] : [texts[q.company_scope] || ''];
  const parts = String(q.oracle_context || '').split(/\n\n\[\.\.\.\]\n\n|^=== [A-Z]+ 10-K FY\d{4} ===\n|\n\n=== [A-Z]+ 10-K FY\d{4} ===\n/m).map(p => p.trim()).filter(Boolean);
  if (!parts.length) badExcerpts.push(q.qid + ' (empty)');
  for (const p of parts) { excerpts++; if (!sources.some(s => s.includes(p))) badExcerpts.push(q.qid); }
}
check('oracle contexts are verbatim excerpts of the frozen text', badExcerpts.length === 0, badExcerpts.length ? 'not found: ' + [...new Set(badExcerpts)].join(', ') : `${excerpts} excerpts in ${questions.length} questions`);

const failed = checks.filter(c => c.result === 'FAIL');
if (failed.length) throw new Error('Frozen inputs do not match the pinned commit / MANIFEST.json: ' + failed.map(c => `${c.check} (${c.detail})`).join('; '));

// ---- chunking for E3: whole lines are kept together so table rows are never cut ----
const size = Math.max(200, Math.floor(toNum(cfg.chunk_size) || 1000));
const overlap = Math.min(Math.floor(size / 2), Math.max(0, Math.floor(toNum(cfg.chunk_overlap) === null ? 200 : toNum(cfg.chunk_overlap))));
function chunkText(text) {
  const pieces = [];
  text.split('\n').forEach((line, idx) => {
    if (line.length <= size) pieces.push({ t: line, line: idx + 1 });
    else for (let p = 0; p < line.length; p += size) pieces.push({ t: line.slice(p, p + size), line: idx + 1 });
  });
  const chunks = [];
  let cur = [], len = 0, fresh = 0;
  const flush = () => {
    const t = cur.map(p => p.t).join('\n').trim();
    if (t && fresh) chunks.push({ text: t, start_line: cur[0].line, end_line: cur[cur.length - 1].line });
  };
  for (const p of pieces) {
    if (cur.length && len + p.t.length + 1 > size) {
      flush();
      const carry = [];
      let carried = 0;
      for (let k = cur.length - 1; k >= 0; k--) {
        if (carried + cur[k].t.length + 1 > overlap) break;
        carry.unshift(cur[k]); carried += cur[k].t.length + 1;
      }
      cur = carry; len = carried; fresh = 0;
    }
    cur.push(p); len += p.t.length + 1;
    if (p.t.trim()) fresh++;
  }
  flush();
  return chunks;
}
const chunks = [];
for (const company of ['costco', 'nike']) {
  chunkText(texts[company]).forEach((c, i) => chunks.push({ id: `${company}-${String(i + 1).padStart(4, '0')}`, company, text: c.text, start_line: c.start_line, end_line: c.end_line }));
}
const method = String(cfg.retrieval_method || 'embedding').trim().toLowerCase();
if (!['embedding', 'bm25'].includes(method)) throw new Error('retrieval_method must be "embedding" or "bm25".');
return [{ json: {
  git_commit: gitCommit, checks, method, chunk_size: size, chunk_overlap: overlap,
  top_k: Math.max(1, Math.floor(toNum(cfg.top_k) || 8)),
  chunk_counts: { costco: chunks.filter(c => c.company === 'costco').length, nike: chunks.filter(c => c.company === 'nike').length },
  questions: questions.map(q => ({ qid: q.qid, company_scope: q.company_scope, question: q.question })),
  chunks,
} }];

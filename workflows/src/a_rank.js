// WF-A · Rank & Freeze Retrieval Contexts — top-k chunks per company for every question (E3).
//@include shared
//@include sha256
const cfg = $('Data Prep Configuration').first().json;
const prep = $('Verify Inputs & Chunk Filings').first().json;
const k = prep.top_k;
const HEADERS = { costco: '=== COSTCO 10-K FY2026 ===', nike: '=== NIKE 10-K FY2026 ===' };
let methodLabel, scoreFor;

if (prep.method === 'embedding') {
  const batches = $('Build Embedding Batches').all().map(i => i.json);
  const responses = $input.all().map(i => i.json || {});
  if (responses.length !== batches.length) throw new Error(`Expected ${batches.length} embedding responses, got ${responses.length}.`);
  const vectors = {};
  batches.forEach((b, i) => {
    const body = responses[i].body && responses[i].statusCode !== undefined ? responses[i].body : responses[i];
    const predictions = body && body.predictions;
    if (!Array.isArray(predictions) || predictions.length !== b.ids.length) {
      const msg = body && body.error ? (body.error.message || JSON.stringify(body.error)) : 'no predictions in the response';
      throw new Error(`Embedding batch ${i} failed: ${String(msg).slice(0, 400)}. Nothing was saved. Check the bearer token, embedding_model and embed_location and run again, or set retrieval_method = "bm25" (lexical, no API call).`);
    }
    predictions.forEach((p, j) => {
      const v = p && p.embeddings && p.embeddings.values;
      if (!Array.isArray(v) || !v.length) throw new Error(`Embedding batch ${i}: item ${j} has no vector.`);
      const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
      vectors[b.ids[j]] = v.map(x => x / norm);
    });
  });
  methodLabel = 'embedding:' + cfg.embedding_model;
  scoreFor = (q, chunk) => { const a = vectors['query-' + q.qid], b = vectors[chunk.id]; let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
} else {
  // BM25 (k1 = 1.5, b = 0.75) over each company's chunks. Lexical, deterministic, no API call.
  const STOP = new Set('a an and are as at be by did do does each for from had has have how in is it its of on or s that the their this to was were what which with'.split(' '));
  const tokens = s => (String(s).toLowerCase().match(/[a-z0-9]+/g) || []).filter(t => !STOP.has(t));
  const index = {};
  for (const company of ['costco', 'nike']) {
    const docs = prep.chunks.filter(c => c.company === company).map(c => { const tf = {}; const t = tokens(c.text); for (const w of t) tf[w] = (tf[w] || 0) + 1; return { id: c.id, tf, len: t.length }; });
    const df = {};
    for (const d of docs) for (const w of Object.keys(d.tf)) df[w] = (df[w] || 0) + 1;
    index[company] = { docs: Object.fromEntries(docs.map(d => [d.id, d])), df, n: docs.length, avg: docs.reduce((s, d) => s + d.len, 0) / (docs.length || 1) };
  }
  methodLabel = 'bm25';
  scoreFor = (q, chunk) => {
    const ix = index[chunk.company], d = ix.docs[chunk.id];
    let s = 0;
    for (const w of new Set(tokens(q.question))) {
      const f = d.tf[w];
      if (!f) continue;
      const idf = Math.log(1 + (ix.n - (ix.df[w] || 0) + 0.5) / ((ix.df[w] || 0) + 0.5));
      s += idf * (f * 2.5) / (f + 1.5 * (1 - 0.75 + 0.75 * d.len / ix.avg));
    }
    return s;
  };
}

const createdAt = new Date().toISOString();
return prep.questions.map(q => {
  const companies = q.company_scope === 'both' ? ['costco', 'nike'] : [q.company_scope];
  const previews = [];
  const sections = companies.map(company => {
    const ranked = prep.chunks.filter(c => c.company === company)
      .map(c => ({ c, score: scoreFor(q, c) }))
      .sort((x, y) => y.score - x.score || (x.c.id < y.c.id ? -1 : 1))
      .slice(0, k);
    ranked.forEach((r, i) => previews.push({ rank: i + 1, id: r.c.id, lines: `${r.c.start_line}-${r.c.end_line}`, score: Math.round(r.score * 10000) / 10000, preview: r.c.text.slice(0, 60) }));
    const body = ranked.map(r => r.c.text).join('\n\n[...]\n\n');
    return companies.length > 1 ? HEADERS[company] + '\n' + body : body;
  });
  const context = sections.join('\n\n');
  if (context.length > 45000) throw new Error(`${q.qid}: retrieved context is ${context.length} characters, over the Google Sheets cell limit. Lower top_k or chunk_size.`);
  return { json: {
    qid: q.qid, company_scope: q.company_scope, retrieval_method: methodLabel, top_k: k,
    chunk_size: prep.chunk_size, chunk_overlap: prep.chunk_overlap,
    chunks_indexed: `costco:${prep.chunk_counts.costco}; nike:${prep.chunk_counts.nike}`,
    context_chars: context.length, context_sha256: sha256Hex(context),
    chunk_previews: JSON.stringify(previews).slice(0, 45000), retrieved_context: context,
    git_commit: prep.git_commit, created_at: createdAt,
  } };
});

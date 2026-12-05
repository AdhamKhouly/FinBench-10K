// WF-A · Build Embedding Batches — one item per embeddings request (chunks first, then questions).
// With retrieval_method = bm25 no request is built and no Vertex AI call is made.
const cfg = $('Data Prep Configuration').first().json;
const prep = $input.first().json;
if (prep.method !== 'embedding') return [{ json: { method: prep.method } }];
const batchSize = Math.min(100, Math.max(1, Math.floor(Number(cfg.embed_batch_size) || 20)));
const dims = Math.floor(Number(cfg.embedding_dimensions) || 0);
const parameters = dims > 0 ? { autoTruncate: true, outputDimensionality: dims } : { autoTruncate: true };
const entries = prep.chunks.map(c => ({ id: c.id, content: c.text, task_type: 'RETRIEVAL_DOCUMENT' }))
  .concat(prep.questions.map(q => ({ id: 'query-' + q.qid, content: q.question, task_type: 'RETRIEVAL_QUERY' })));
const out = [];
for (let i = 0; i < entries.length; i += batchSize) {
  const slice = entries.slice(i, i + batchSize);
  out.push({ json: {
    method: 'embedding', batch_index: out.length, ids: slice.map(e => e.id),
    project_id: cfg.project_id, embed_location: cfg.embed_location, embedding_model: cfg.embedding_model,
    request_body: { instances: slice.map(e => ({ content: e.content, task_type: e.task_type })), parameters },
  } });
}
return out;

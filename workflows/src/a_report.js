// WF-A · Data Preparation Report
const prep = $('Verify Inputs & Chunk Filings').first().json;
const rows = $('Rank & Freeze Retrieval Contexts').all().map(i => i.json);
return [{ json: {
  status: 'Frozen inputs verified; retrieval contexts for E3 saved to the "Retrieval Contexts" tab.',
  git_commit: prep.git_commit,
  checks: prep.checks,
  chunks_indexed: prep.chunk_counts,
  retrieval: rows.map(r => ({ qid: r.qid, method: r.retrieval_method, top_k: r.top_k, context_chars: r.context_chars, context_sha256: r.context_sha256 })),
  next_step: 'Run WF-B. E3 reads these contexts; they stay frozen until WF-A is run again.',
} }];

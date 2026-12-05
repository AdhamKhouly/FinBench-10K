// ---- shared helpers (inlined into each Code node by tools/build_workflows.py) ----
function asText(json, nodeName) {
  const t = typeof json === 'string' ? json : (json && typeof json.data === 'string' ? json.data : null);
  if (t === null || !t.trim()) throw new Error(`"${nodeName}" did not return text. Check github_base_url.`);
  return t;
}
function asJson(json, nodeName) {
  let j = json;
  if (j && typeof j === 'object' && typeof j.data === 'string') j = j.data;
  if (typeof j === 'string') {
    try { j = JSON.parse(j); } catch (e) { throw new Error(`"${nodeName}" did not return valid JSON: ${e.message}`); }
  }
  if (!j || typeof j !== 'object') throw new Error(`"${nodeName}" did not return JSON. Check github_base_url.`);
  return j;
}
// RFC 4180 CSV parser: quoted fields may contain commas, quotes ("") and line breaks.
function parseCsv(text) {
  const s = String(text).replace(/^﻿/, '');
  const rows = [];
  let row = [], start = 0, i = 0, field = null;
  const n = s.length;
  while (i <= n) {
    if (s[i] === '"' && i === start) {
      let out = '', j = i + 1;
      for (;;) {
        const q = s.indexOf('"', j);
        if (q === -1) throw new Error('CSV: unterminated quoted field');
        out += s.slice(j, q);
        if (s[q + 1] === '"') { out += '"'; j = q + 2; } else { i = q + 1; break; }
      }
      field = out;
      continue;
    }
    const c = i < n ? s[i] : '\n';
    if (c === ',' || c === '\n' || c === '\r') {
      row.push(field !== null ? field : s.slice(start, i));
      field = null;
      if (c !== ',') {
        if (c === '\r' && s[i + 1] === '\n') i++;
        if (row.length > 1 || row[0] !== '') rows.push(row);
        row = [];
      }
      start = i + 1;
    }
    i++;
  }
  const header = rows.shift() || [];
  return rows.map(r => Object.fromEntries(header.map((h, k) => [h, r[k] === undefined ? '' : r[k]])));
}
function listOf(value) {
  return String(value === undefined || value === null ? '' : value).split(/[\s,;]+/).map(v => v.trim()).filter(Boolean);
}
function toBool(v) { return v === true || /^(true|1|yes|y)$/i.test(String(v).trim()); }
function toNum(v) {
  if (v === null || v === undefined || v === '') return null;
  const x = typeof v === 'number' ? v : Number(String(v).replace(/,/g, '').trim());
  return Number.isFinite(x) ? x : null;
}
function pinnedCommit(baseUrl) {
  const base = String(baseUrl || '').replace(/\/+$/, '');
  const commit = base.split('/').pop();
  if (!/^[0-9a-f]{7,40}$/.test(commit)) {
    throw new Error(`github_base_url must end with a commit SHA so the run is reproducible (got "${commit}").`);
  }
  return commit;
}
// ---- end shared helpers ----

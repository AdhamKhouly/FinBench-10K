#!/usr/bin/env node
// Copies the verified benchmark data and the presentation assets from the repository into the
// website so that it builds on its own (Vercel root directory: website/).
//
// Rule: a source that is missing never deletes or blanks an existing synced copy. The synced
// copies in src/data/ and public/ are committed, so a build without the parent repo still works.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const site = resolve(here, '..');
const repo = resolve(site, '..');
const dataDir = join(site, 'src', 'data');
const pub = join(site, 'public');
const log = (...a) => console.log('[sync]', ...a);

const ensure = (d) => mkdirSync(d, { recursive: true });
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const writeJson = (name, obj) => {
  ensure(dataDir);
  const p = join(dataDir, name);
  const next = JSON.stringify(obj, null, 1) + '\n';
  if (!existsSync(p) || readFileSync(p, 'utf8') !== next) writeFileSync(p, next);
};
const writeIfAbsent = (name, obj) => {
  if (!existsSync(join(dataDir, name))) writeJson(name, obj);
};
const copy = (from, to) => {
  ensure(dirname(to));
  copyFileSync(from, to);
};

// Things that must never reach the site: spreadsheet links, e-mail addresses, cloud project ids,
// university addresses. The run fails loudly rather than publishing one.
const FORBIDDEN = [
  [/docs\.google\.com|spreadsheets\/d\//i, 'spreadsheet link'],
  [/[\w.+-]+@[\w-]+\.[a-z]{2,}/i, 'e-mail address'],
  [/projects\/[a-z][\w-]{4,}\/locations/i, 'cloud project id'],
  [/\b[\w.-]+\.edu\b/i, 'university address'],
];
const assertClean = (label, text) => {
  for (const [re, what] of FORBIDDEN) {
    const m = text.match(re);
    if (m) throw new Error(`[sync] ${label} contains a ${what} ("${m[0]}"). Refusing to copy it.`);
  }
};

// ---------------------------------------------------------------- 1. results
const final = join(repo, 'results', 'final');
for (const f of ['metrics.json', 'canonical_runs.json']) {
  const src = join(final, f);
  if (existsSync(src)) {
    const text = readFileSync(src, 'utf8');
    assertClean(f, text);
    writeJson(f, JSON.parse(text));
    log('data', f);
  } else if (!existsSync(join(dataDir, f))) {
    throw new Error(`[sync] ${f} is missing from results/final and there is no synced copy.`);
  } else log('kept existing', f);
}

// ---------------------------------------------------------------- 2. filings (public SEC facts only)
const manifestPath = join(repo, 'frozen', 'MANIFEST.json');
if (existsSync(manifestPath)) {
  const m = readJson(manifestPath);
  writeJson(
    'filings.json',
    m.filings.map((f) => ({
      company: f.company,
      ticker: f.ticker,
      form: f.form,
      fiscal_year: f.fiscal_year,
      period_end: f.period_end,
      filing_date: f.filing_date,
      accession_number: f.accession_number,
      source_url: f.source_url,
      text_chars: f.text.chars,
      text_tables: f.text.tables,
      text_sha256: f.text.sha256,
      approx_tokens: f.text.approx_tokens_chars_div_4,
    })),
  );
  log('data filings.json');
  // Download date, original HTML size and converter: shown on the Our Data page. Public facts only.
  writeJson('filing_manifest.json', {
    converter: m.converter,
    filings: m.filings.map((f) => ({
      ticker: f.ticker,
      download_date: f.download_date,
      html: { file: f.html.file, bytes: f.html.bytes, sha256: f.html.sha256 },
      text: { file: f.text.file, bytes: f.text.bytes, sha256: f.text.sha256 },
    })),
  });
  log('data filing_manifest.json');
}


// ---------------------------------------------------------------- 2b. the income-statement rows around the Costco revenue line
const costcoText = join(repo, 'frozen', 'costco_fy2026.txt');
if (existsSync(costcoText)) {
  const lines = readFileSync(costcoText, 'utf8').split('\n');
  const needle = '| Total revenue | 303,154 |';
  const at = lines.findIndex((l) => l.startsWith(needle));
  const head = lines.lastIndexOf('CONSOLIDATED STATEMENTS OF INCOME', at);
  if (at > 0 && head > 0 && at - head < 15) {
    const cells = (l) => l.split('|').map((c) => c.trim()).filter(Boolean);
    const table = lines.slice(head, at + 5).filter((l) => l.startsWith('|')).map(cells);
    writeJson('filing_excerpt.json', {
      source: 'Costco Wholesale Corporation, Form 10-K, fiscal 2026',
      heading: lines[head],
      note: lines[head + 1],
      line_number: at + 1,
      total_lines: lines.length,
      highlight: lines[at].trim(),
      columns: table.find((r) => r.length === 3 && /\d{4}/.test(r[0])) ?? [],
      rows: table.filter((r) => !(r.length === 3 && /\d{4}/.test(r[0])) && !/Weeks Ended/.test(r[0])),
    });
    log('data filing_excerpt.json');
  }
}

// ---------------------------------------------------------------- 2c. filing explorer: the filing text around each question's evidence
// Public SEC filing text only. From the answer key this reads the question id, the evidence quotes,
// the line hints in evidence_location and the formula of a derived figure; nothing about how answers
// are matched or scored. The location and calculation wording comes from docs/ANSWER_KEY_AUDIT.md.
const frozenText = { costco: join(repo, 'frozen', 'costco_fy2026.txt'), nike: join(repo, 'frozen', 'nike_fy2026.txt') };
const keyPath = join(repo, 'data', 'answer_key.csv');
const auditPath = join(repo, 'docs', 'ANSWER_KEY_AUDIT.md');
const parseCsv = (text) => {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
};
const MAX_LINE = 300;
const clip = (text, around) => {
  if (text.length <= MAX_LINE) return text;
  if (around) {
    const at = text.indexOf(around);
    if (at >= 0) {
      const from = Math.max(0, Math.min(at - 60, text.length - MAX_LINE));
      const cut = text.slice(from, from + Math.max(MAX_LINE, around.length + 120));
      return `${from > 0 ? '… ' : ''}${cut.trim()}${from + cut.length < text.length ? ' …' : ''}`;
    }
  }
  return `${text.slice(0, MAX_LINE).trimEnd()} …`;
};
if (Object.values(frozenText).every(existsSync) && existsSync(keyPath)) {
  const text = Object.fromEntries(Object.entries(frozenText).map(([k, p]) => [k, readFileSync(p, 'utf8').split('\n')]));
  const audit = {};
  if (existsSync(auditPath)) {
    for (const l of readFileSync(auditPath, 'utf8').split('\n')) {
      const c = l.split('|').map((s) => s.trim());
      if (/^[CNX]\d\d$/.test(c[1] ?? '')) audit[c[1]] = { location: c[3], calculation: /^none$/i.test(c[4]) ? null : c[4].replace(/`/g, '') };
    }
  }
  const hintsOf = (s) => [...s.matchAll(/lines?\s+([\d,\s\-–toand]+)/gi)].flatMap((m) => (m[1].match(/\d+/g) ?? []).map(Number));
  const CONTEXT = 6;
  const questions = {};
  for (const row of parseCsv(readFileSync(keyPath, 'utf8'))) {
    const quotes = JSON.parse(row.evidence_quote_key);
    const keyHints = hintsOf(row.evidence_location);
    const hints = keyHints.length ? keyHints : hintsOf(audit[row.qid]?.location ?? '');
    // The line of each evidence quote: where a row repeats in the filing, the occurrence nearest a cited line.
    const marks = { costco: new Map(), nike: new Map() };
    for (const q of quotes) {
      const lines = text[q.source];
      const found = lines.map((l, i) => (l.includes(q.quote) ? i + 1 : 0)).filter(Boolean);
      if (!found.length) throw new Error(`[sync] ${row.qid}: evidence quote not found in the ${q.source} filing text.`);
      const dist = (n) => (hints.length ? Math.min(...hints.map((h) => Math.abs(h - n))) : n);
      marks[q.source].set(found.sort((a, b) => dist(a) - dist(b))[0], q.quote);
    }
    // The revenue question also shows the segment row that carries the same label, for the "find the number" exercise.
    const extra = { costco: [], nike: [] };
    if (row.qid === 'C01') {
      const at = text.costco.findIndex((l) => l.startsWith('| Total revenue | 219,823 |')) + 1;
      if (at > 0) extra.costco.push(at);
    }
    const windows = [];
    for (const source of ['costco', 'nike']) {
      const lines = text[source];
      const points = [...marks[source].keys(), ...extra[source]].sort((a, b) => a - b);
      const groups = [];
      for (const n of points) {
        const g = groups.at(-1);
        if (g && n - g.at(-1) <= 2 * CONTEXT) g.push(n);
        else groups.push([n]);
      }
      for (const g of groups) {
        let start = Math.max(1, g[0] - CONTEXT);
        let end = Math.min(lines.length, g.at(-1) + CONTEXT);
        // Do not open in the middle of a table when its first line is close.
        for (let n = start; n >= Math.max(1, start - 4); n--) if (lines[n - 1].trim() === '[TABLE]') start = n;
        while (end - start + 1 > 25) { if (end - g.at(-1) > g[0] - start) end--; else start++; }
        while (start < g[0] && !lines[start - 1].trim()) start++;
        while (end > g.at(-1) && !lines[end - 1].trim()) end--;
        windows.push({
          source,
          start,
          end,
          lines: lines.slice(start - 1, end).map((l, i) => {
            const n = start + i;
            const quote = marks[source].get(n);
            return { n, text: clip(l.trim(), quote), ...(quote ? { evidence: true } : {}) };
          }),
        });
      }
    }
    const formulas = JSON.parse(row.components).filter((c) => c.formula).map((c) => ({ label: c.label, formula: c.formula }));
    questions[row.qid] = { location: audit[row.qid]?.location ?? '', calculation: audit[row.qid]?.calculation ?? null, formulas, windows };
  }
  const revenueLine = text.costco.findIndex((l) => l.startsWith('| Total revenue | 303,154 |')) + 1;
  // The occurrence of a row nearest the income statement's revenue line.
  const lineOf = (needle) =>
    text.costco.map((l, i) => (l.startsWith(needle) ? i + 1 : 0)).filter(Boolean).sort((x, y) => Math.abs(x - revenueLine) - Math.abs(y - revenueLine))[0] ?? 0;
  const out = {
    total_lines: { costco: text.costco.length, nike: text.nike.length },
    // Three rows of the Costco filing that could each be taken for "revenue".
    find: {
      qid: 'C01',
      rows: [
        { key: 'net_sales', source: 'costco', n: lineOf('| Net sales | 297,247 |') },
        { key: 'total_revenue', source: 'costco', n: lineOf('| Total revenue | 303,154 |') },
        { key: 'us_segment', source: 'costco', n: text.costco.findIndex((l) => l.startsWith('| Total revenue | 219,823 |')) + 1 },
      ],
    },
    questions,
  };
  assertClean('filing_explorer.json', JSON.stringify(out));
  writeJson('filing_explorer.json', out);
  log('data filing_explorer.json', Object.keys(questions).length, 'questions');

  // ------------------------------------------------------------ 2d. the text of the chunks retrieval returned (all questions)
  const metricsPath = join(dataDir, 'metrics.json');
  if (existsSync(metricsPath)) {
    const retrieval = readJson(metricsPath).retrieval;
    const chunkText = (c) => {
      const source = c.id.split('-')[0];
      const [a, b] = c.lines.split('-').map(Number);
      const joined = text[source].slice(a - 1, b).join('\n');
      const at = joined.indexOf(c.preview);
      return joined.slice(Math.max(0, at), Math.max(0, at) + 1000).trim();
    };
    const chunks = {};
    for (const qid of Object.keys(retrieval)) chunks[qid] = retrieval[qid].chunks.map((c) => ({ rank: c.rank, id: c.id, lines: c.lines, score: c.score, text: chunkText(c) }));
    // The segment rows question C03 needed, which no retrieved chunk contained.
    const seg = out.find.rows[2].n;
    const missed = { source: 'costco', start: seg - 3, end: seg + 3, text: text.costco.slice(seg - 4, seg + 3).join('\n') };
    assertClean('retrieval_chunks.json', JSON.stringify({ chunks, missed }));
    writeJson('retrieval_chunks.json', { chunks, missed });
    log('data retrieval_chunks.json');
  }
}

// ---------------------------------------------------------------- 3. workflows (node names and types only)
const wfFiles = [
  ['WF-A', 'WF-A-data-preparation.json'],
  ['WF-B', 'WF-B-benchmark-runner.json'],
  ['WF-C', 'WF-C-evaluation-analysis.json'],
];
if (wfFiles.every(([, f]) => existsSync(join(repo, 'workflows', f)))) {
  const out = wfFiles.map(([id, f]) => {
    const w = readJson(join(repo, 'workflows', f));
    const nodes = w.nodes
      .filter((n) => !/stickyNote/.test(n.type))
      .map((n) => ({ name: n.name.replace(/[‘’]/g, "'"), type: n.type.split('.').pop() }));
    return { id, file: `workflows/${f}`, name: String(w.name || '').replace(/^.*\|\s*/, ''), node_count: nodes.length, nodes };
  });
  assertClean('workflows', JSON.stringify(out));
  writeJson('workflows.json', out);
  log('data workflows.json');

  // The settings node of each workflow (the first Set node), as exported. Cloud project and other
  // placeholders are left out: they are not settings of the experiment.
  const settings = Object.fromEntries(wfFiles.map(([id, f]) => {
    const w = readJson(join(repo, 'workflows', f));
    const node = w.nodes.find((n) => /Configuration$/.test(n.name) && /\.set$/.test(n.type));
    const items = (node?.parameters?.assignments?.assignments ?? [])
      .filter((x) => !['project_id'].includes(x.name))
      .map((x) => ({ name: x.name, type: x.type, value: x.value }));
    return [id, { node: node?.name ?? '', items }];
  }));
  assertClean('workflow_settings', JSON.stringify(settings));
  writeJson('workflow_settings.json', settings);
  log('data workflow_settings.json');
}

// ---------------------------------------------------------------- 3b. artifacts for the methodology inspector
// Short, non-secret excerpts only: the system text of the answer prompt and its user template, the opening
// and the output fields of the judge prompt, field names and allowed values of the two JSON schemas, and the
// description at the top of the offline rebuild script. Nothing from the answer key is read here.
const promptPart = (text, section) => {
  const body = text.split('\n').filter((l) => !l.startsWith('#'));
  const at = body.findIndex((l) => l.trim() === `=== ${section} ===`);
  if (at < 0) return [];
  const out = [];
  for (const l of body.slice(at + 1)) {
    if (/^=== .* ===$/.test(l.trim())) break;
    out.push(l);
  }
  while (out.length && !out.at(-1).trim()) out.pop();
  return out;
};
const versionOf = (text, key) => (text.match(new RegExp(`^# ${key}: (\\S+)`, 'm')) ?? [])[1] ?? null;
const schemaFields = (schema) => {
  const fields = [];
  const walk = (props, prefix, required) => {
    for (const [name, def] of Object.entries(props ?? {})) {
      const type = def.type === 'array' ? `array of ${def.items?.type ?? 'items'}` : def.type;
      fields.push({ name: prefix + name, type, required: (required ?? []).includes(name), enum: def.enum ?? null, nullable: def.nullable ?? false, description: def.description ?? null });
      if (def.type === 'array' && def.items?.properties) walk(def.items.properties, `${prefix}${name}[].`, def.items.required);
    }
  };
  walk(schema.properties, '', schema.required);
  return fields;
};
const promptFiles = { answer: join(repo, 'prompts', 'answer_v2.txt'), judge: join(repo, 'prompts', 'judge_v2.txt') };
const schemaFiles = { answer: join(repo, 'schema', 'answer_schema_v2.json'), judge: join(repo, 'schema', 'judge_schema.json') };
const rebuildPath = join(repo, 'tools', 'build_final_results.py');
if (Object.values(promptFiles).every(existsSync) && Object.values(schemaFiles).every(existsSync)) {
  const answer = readFileSync(promptFiles.answer, 'utf8');
  const judge = readFileSync(promptFiles.judge, 'utf8');
  const judgeSystem = promptPart(judge, 'SYSTEM');
  const artifacts = {
    answer_prompt: { version: versionOf(answer, 'prompt_version'), file: 'prompts/answer_v2.txt', system: promptPart(answer, 'SYSTEM'), user: promptPart(answer, 'USER') },
    judge_prompt: {
      version: versionOf(judge, 'judge_version'),
      file: 'prompts/judge_v2.txt',
      opening: judgeSystem.slice(0, judgeSystem.findIndex((l) => !l.trim())),
      sections: judgeSystem.filter((l) => /^[a-z_]+$/.test(l.trim())).map((l) => l.trim()),
    },
    answer_schema: { version: versionOf(answer, 'schema_version'), file: 'schema/answer_schema_v2.json', fields: schemaFields(readJson(schemaFiles.answer)) },
    judge_schema: { file: 'schema/judge_schema.json', fields: schemaFields(readJson(schemaFiles.judge)) },
    rebuild: existsSync(rebuildPath)
      ? { file: 'tools/build_final_results.py', doc: (readFileSync(rebuildPath, 'utf8').match(/"""([\s\S]*?)"""/) ?? [])[1]?.trim().split('\n').map((l) => l.trimEnd()) ?? [] }
      : null,
  };
  assertClean('artifacts.json', JSON.stringify(artifacts));
  writeJson('artifacts.json', artifacts);
  log('data artifacts.json');
} else writeIfAbsent('artifacts.json', {});

// ---------------------------------------------------------------- 4. n8n screenshots (optional)
const shotsDir = join(repo, 'docs', 'screenshots');
const shots = existsSync(shotsDir) ? readdirSync(shotsDir).filter((f) => /^n8n-.*\.png$/i.test(f)).sort() : [];
if (shots.length) {
  for (const f of shots) copy(join(shotsDir, f), join(pub, 'n8n', f));
  writeJson('n8n_screenshots.json', shots.map((f) => ({ file: f, href: `/n8n/${f}` })));
  log('n8n screenshots', shots.length);
} else writeIfAbsent('n8n_screenshots.json', []);


// ---------------------------------------------------------------- 4b. workflow diagrams rendered from the workflow files (optional)
const diagDir = join(repo, 'docs', 'diagrams');
const diags = existsSync(diagDir) ? readdirSync(diagDir).filter((f) => /^WF-[A-C].*\.png$/i.test(f)).sort() : [];
if (diags.length) {
  writeJson(
    'workflow_diagrams.json',
    diags.map((f) => {
      copy(join(diagDir, f), join(pub, 'diagrams', f));
      const head = readFileSync(join(diagDir, f)).subarray(16, 24); // PNG IHDR: width, height
      return { id: f.slice(0, 4), file: f, href: `/diagrams/${f}`, width: head.readUInt32BE(0), height: head.readUInt32BE(4) };
    }),
  );
  log('workflow diagrams', diags.length);
} else writeIfAbsent('workflow_diagrams.json', []);

// ---------------------------------------------------------------- 5. deck
const pres = join(repo, 'presentation');
const deckSrc = join(pres, 'deck.json');
if (existsSync(deckSrc)) {
  const text = readFileSync(deckSrc, 'utf8');
  assertClean('deck.json', text);
  const d = JSON.parse(text);
  writeJson('deck.json', Array.isArray(d) ? { slides: d } : d);
  log('data deck.json');
} else {
  writeIfAbsent('deck.json', { slides: [] });
  log('deck.json not found yet');
}

// ---------------------------------------------------------------- 6. narration: audio, captions, transcripts
const parseTime = (s) => {
  const p = s.trim().replace(',', '.').split(':').map(Number);
  return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
};
const parseVtt = (text) => {
  const cues = [];
  for (const block of text.replace(/\r/g, '').split(/\n{2,}/)) {
    const lines = block.split('\n').filter(Boolean);
    const i = lines.findIndex((l) => l.includes('-->'));
    if (i < 0) continue;
    const [a, b] = lines[i].split('-->');
    const body = lines.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    if (body) cues.push({ start: +parseTime(a).toFixed(3), end: +parseTime(b.trim().split(/\s+/)[0]).toFixed(3), text: body });
  }
  return cues;
};
const manifestSrc = join(pres, 'narration_manifest.json');
if (existsSync(manifestSrc)) {
  const raw = readJson(manifestSrc);
  const list = Array.isArray(raw) ? raw : raw.slides || raw.items || [];
  const resolveIn = (p) => (p ? [join(pres, p), join(repo, p), join(pres, p.replace(/^presentation\//, ''))].find((c) => existsSync(c)) : undefined);
  const out = list.map((e) => {
    const base = String(e.id || `slide-${e.slide}`);
    const audioSrc = resolveIn(e.audio);
    const vttSrc = resolveIn(e.captions);
    const txtSrc = resolveIn(e.transcript);
    let audio = null;
    let captions = null;
    let cues = [];
    let transcript = '';
    if (audioSrc && statSync(audioSrc).size > 0) {
      const name = `${String(e.slide).padStart(2, '0')}-${base}.${audioSrc.split('.').pop()}`;
      copy(audioSrc, join(pub, 'narration', 'audio', name));
      audio = `/narration/audio/${name}`;
    }
    if (vttSrc) {
      const name = `${String(e.slide).padStart(2, '0')}-${base}.vtt`;
      const text = readFileSync(vttSrc, 'utf8');
      assertClean(name, text);
      copy(vttSrc, join(pub, 'narration', 'captions', name));
      captions = `/narration/captions/${name}`;
      cues = parseVtt(text);
    }
    if (txtSrc) {
      transcript = readFileSync(txtSrc, 'utf8').trim();
      assertClean(`transcript ${base}`, transcript);
    } else if (typeof e.transcript === 'string' && !/\.txt$/.test(e.transcript)) transcript = e.transcript;
    return { slide: e.slide, id: base, title: e.title || '', audio, captions, cues, transcript, duration_seconds: e.duration_seconds ?? null };
  });
  writeJson('narration.json', out);
  const meta = Array.isArray(raw) ? {} : Object.fromEntries(Object.entries(raw).filter(([k, v]) => k !== 'slides' && typeof v !== 'object'));
  assertClean('narration meta', JSON.stringify(meta));
  writeJson('narration_meta.json', meta);
  log('narration', out.length, 'entries;', out.filter((e) => e.audio).length, 'with audio;', out.filter((e) => e.cues.length).length, 'with captions');
} else {
  writeIfAbsent('narration.json', []);
  writeIfAbsent('narration_meta.json', {});
  log('narration_manifest.json not found yet');
}

// ---------------------------------------------------------------- 7. downloads
const wanted = [
  { key: 'pptx', label: 'Slides (PowerPoint)', src: 'presentation/FinBench-10K.pptx', file: 'FinBench-10K.pptx' },
  { key: 'deck-pdf', label: 'Slides (PDF)', src: 'presentation/FinBench-10K.pdf', file: 'FinBench-10K-Slides.pdf' },
  { key: 'report', label: 'Research report (PDF)', src: 'report/FinBench-10K_Report.pdf', file: 'FinBench-10K_Report.pdf' },
  { key: 'memo', label: 'Decision memo (PDF)', src: 'report/FinBench-10K_Memo.pdf', file: 'FinBench-10K_Memo.pdf' },
];
const downloads = wanted.map((w) => {
  const src = join(repo, w.src);
  const dest = join(pub, 'downloads', w.file);
  if (existsSync(src) && statSync(src).size > 0) copy(src, dest);
  const exists = existsSync(dest);
  return { key: w.key, label: w.label, file: w.file, href: `/downloads/${w.file}`, exists, bytes: exists ? statSync(dest).size : 0 };
});
writeJson('downloads.json', downloads);
log('downloads', downloads.filter((d) => d.exists).map((d) => d.file).join(', ') || 'none yet');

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
}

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

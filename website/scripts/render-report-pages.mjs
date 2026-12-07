// Renders page previews of the two saved Form 10-K annual reports (frozen/*.htm, public SEC EDGAR documents)
// into assets-src/redesign/reports/<name>.png, one PNG per page, at 2x. The EDGAR HTML marks each printed page
// with <hr style="page-break-after:always">; a page is the stretch between two of those rules. Rows that hold
// an answer are marked with the site's amber highlighter (the caption on the site says the mark is ours). Images
// (the Nike logo, which is not in the saved file) are hidden.
// Then run scripts/optimize-report-pages.mjs and scripts/photo-index.mjs.
//
//   node scripts/render-report-pages.mjs
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const frozen = path.resolve(root, '../frozen');
const out = path.join(root, 'assets-src/redesign/reports');

/** name, file, every string the page must contain, and the rows (by first-cell text and a figure) to highlight. */
const PAGES = [
  { name: 'report-costco-cover', file: 'cost-20260830.htm', page: 0, mark: [], maxH: 1056 },
  { name: 'report-nike-cover', file: 'nke-20260531.htm', page: 0, mark: [], maxH: 1056 },
  { name: 'report-costco-income-statement', file: 'cost-20260830.htm', has: ['CONSOLIDATED STATEMENTS OF INCOME', 'Membership fees', '303,154'], mark: [['Total revenue', '303,154']] },
  { name: 'report-costco-segment-note', file: 'cost-20260830.htm', has: ['Note 11—Segment Reporting', '219,823', 'Merchandise costs'], mark: [['Total revenue', '219,823']] },
  { name: 'report-nike-ebit', file: 'nke-20260531.htm', has: ['Add: Interest', '3,850', 'EBIT margin'], mark: [['Net income', '3,108'], ['Add: Interest', '(50)'], ['Add: Income tax expense', '792'], ['EBIT', '3,850']] },
];

await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 2 });
const tab = await ctx.newPage();
let loaded = '';
for (const p of PAGES) {
  if (loaded !== p.file) {
    await tab.goto(pathToFileURL(path.join(frozen, p.file)).href, { waitUntil: 'load' });
    // Plain white page with comfortable margins, as the report prints.
    await tab.addStyleTag({ content: 'html,body{background:#fff !important} body{margin:0 auto !important; padding:0 48px !important; max-width:816px; box-sizing:border-box} img{display:none !important}' });
    loaded = p.file;
  }
  const clip = await tab.evaluate(({ has, page, mark }) => {
    document.querySelectorAll('[data-fb-mark]').forEach((el) => { el.style.background = ''; el.removeAttribute('data-fb-mark'); });
    const rules = [...document.querySelectorAll('hr')].filter((h) => /page-break-after/.test(h.getAttribute('style') ?? ''));
    const y = (el) => el.getBoundingClientRect().top + window.scrollY;
    const bounds = [0, ...rules.map((r) => y(r) + r.offsetHeight)];
    const ends = [...rules.map((r) => y(r)), document.documentElement.scrollHeight];
    let idx = page ?? -1;
    if (idx < 0) {
      for (let i = 0; i < bounds.length; i++) {
        const range = document.createRange();
        range.setStart(document.body, 0);
        // text of the page: collect text nodes whose top lies within the page
        let text = '';
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const el = n.parentElement;
          if (!el || !n.textContent?.trim()) continue;
          const t = y(el);
          if (t >= bounds[i] && t < ends[i]) text += ` ${n.textContent}`;
        }
        text = text.replace(/\s+/g, ' ');
        if (has.every((h) => text.includes(h))) { idx = i; break; }
      }
    }
    if (idx < 0) return null;
    for (const [label, fig] of mark) {
      for (const tr of document.querySelectorAll('tr')) {
        const t = y(tr);
        if (t < bounds[idx] || t >= ends[idx]) continue;
        const cells = [...tr.querySelectorAll('td')].map((td) => td.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
        if (cells[0]?.startsWith(label) && cells.join(' ').includes(fig)) {
          tr.setAttribute('data-fb-mark', '1');
          tr.querySelectorAll('td').forEach((td) => { td.setAttribute('data-fb-mark', '1'); td.style.background = 'rgba(245,184,61,0.55)'; });
          break;
        }
      }
    }
    return { x: 0, y: bounds[idx], width: 816, height: Math.max(200, ends[idx] - bounds[idx]), idx };
  }, { has: p.has ?? [], page: p.page, mark: p.mark });
  if (!clip) { console.warn(`not found: ${p.name}`); continue; }
  const { idx, ...box } = clip;
  if (p.maxH) box.height = Math.min(box.height, p.maxH);
  await tab.screenshot({ path: path.join(out, `${p.name}.png`), clip: box, fullPage: true });
  console.log(`${p.name}: page ${idx + 1} of ${p.file}, ${Math.round(box.height)} px tall`);
}
await browser.close();

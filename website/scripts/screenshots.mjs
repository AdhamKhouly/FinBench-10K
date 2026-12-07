#!/usr/bin/env node
// Captures a desktop (1440x900) and a mobile screenshot of every page into docs/screenshots/.
// Usage: npm run build && npm run start (in another terminal), then: npm run screenshots
import { chromium, devices } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = process.env.BASE_URL || 'http://localhost:4173';
const outDir = process.env.SHOT_DIR || resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'screenshots');
mkdirSync(outDir, { recursive: true });
const only = process.argv.slice(2);
const pages = [
  ['home', '/'],
  ['filings', '/filings/'],
  ['experiments', '/experiments/?e=E3'],
  ['results', '/results/'],
  ['methodology', '/methodology/'],
  ['presentation', '/presentation/?slide=10'],
  ['resources', '/resources/'],
].filter(([n]) => !only.length || only.includes(n));

const browser = await chromium.launch();
for (const [mode, opts] of [
  ['desktop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }],
  ['mobile', { ...devices['iPhone 13'] }],
]) {
  const ctx = await browser.newContext({ ...opts, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  for (const [name, path] of pages) {
    await page.goto(base + path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);
    const file = join(outDir, `website-${name}${mode === 'mobile' ? '-mobile' : ''}.png`);
    await page.screenshot({ path: file, fullPage: mode === 'desktop' ? name !== 'presentation' : false });
    if (mode === 'mobile') await page.screenshot({ path: file.replace('.png', '-full.png'), fullPage: true });
    console.log('wrote', file);
  }
  await ctx.close();
}
await browser.close();

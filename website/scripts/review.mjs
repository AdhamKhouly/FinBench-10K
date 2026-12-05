// Review helper: viewport-sized captures down a page. node scripts/review.mjs <outDir> <name> <path> [mobile] [motion]
import { chromium, devices } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const [out, name, path, mode, motion] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext(mode === 'mobile' ? { ...devices['iPhone 13'], reducedMotion: motion ? 'no-preference' : 'reduce' } : { viewport: { width: 1440, height: 900 }, reducedMotion: motion ? 'no-preference' : 'reduce' });
const page = await ctx.newPage();
page.on('console', (m) => m.type() === 'error' && console.log('console error:', m.text()));
page.on('pageerror', (e) => console.log('page error:', e.message));
await page.goto('http://localhost:4173' + path, { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
const h = await page.evaluate(() => document.documentElement.scrollHeight);
const vh = page.viewportSize().height;
let i = 0;
for (let y = 0; y < h && i < 14; y += Math.round(vh * 0.92), i++) {
  await page.evaluate((yy) => window.scrollTo(0, yy), y);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${name}-${String(i).padStart(2, '0')}.png` });
}
console.log(name, 'height', h, 'shots', i);
await browser.close();

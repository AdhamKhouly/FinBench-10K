// Targeted captures for visual review, with WebGL through the software renderer.
// node scripts/shot.mjs <out.png> <path> [--mobile] [--reduced] [--sel=<css>] [--y=<px>] [--wait=<ms>] [--full] [--click=<css>] [--step=<0..5>] [--dpr=<n>]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const [out, path, ...flags] = process.argv.slice(2);
const flag = (n) => flags.find((f) => f === `--${n}` || f.startsWith(`--${n}=`));
const val = (n) => flag(n)?.split('=').slice(1).join('=');
mkdirSync(dirname(out), { recursive: true });
const base = process.env.BASE_URL || 'http://localhost:4173';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({
  viewport: flag('mobile') ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  deviceScaleFactor: Number(val('dpr') ?? (flag('mobile') ? 2 : 1)),
  isMobile: Boolean(flag('mobile')),
  hasTouch: Boolean(flag('mobile')),
  reducedMotion: flag('reduced') ? 'reduce' : 'no-preference',
});
const page = await ctx.newPage();
page.on('console', (m) => m.type() === 'error' && console.log('console error:', m.text()));
page.on('pageerror', (e) => console.log('page error:', e.message));
await page.goto(base + path, { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
if (val('step') !== undefined) {
  // Scroll the home page's pipeline story to one of its six steps.
  await page.evaluate((k) => {
    const items = document.querySelectorAll('#pipeline ol > li');
    const el = items[Number(k)];
    if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - (window.innerHeight - el.clientHeight) / 2);
  }, val('step'));
  await page.waitForTimeout(4500);
}
if (val('sel')) await page.locator(val('sel')).first().scrollIntoViewIfNeeded();
if (val('y')) await page.evaluate((y) => window.scrollTo(0, Number(y)), val('y'));
for (const c of flags.filter((f) => f.startsWith('--click='))) {
  await page.locator(c.slice(8)).first().click();
  await page.waitForTimeout(250);
}
await page.waitForTimeout(Number(val('wait') ?? 900));
if (val('sel') && !flag('viewport')) await page.locator(val('sel')).first().screenshot({ path: out });
else await page.screenshot({ path: out, fullPage: Boolean(flag('full')) });
console.log('wrote', out);
await browser.close();

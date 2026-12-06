// Frames of a slide change, for reviewing the transition. node scripts/shot-transition.mjs <outDir> [slide] [--mobile] [--reduced]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const [out, slide = '3', ...flags] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const mobile = flags.includes('--mobile');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, reducedMotion: flags.includes('--reduced') ? 'reduce' : 'no-preference' });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('page error:', e.message));
await page.goto(`${process.env.BASE_URL || 'http://localhost:4173'}/presentation/?slide=${slide}`, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
const stage = page.getByTestId('stage');
await page.getByTestId('next').click();
for (let i = 0; i < 5; i++) {
  await stage.screenshot({ path: `${out}/frame-${slide}-${i}.png` });
  await page.waitForTimeout(60);
}
await page.waitForTimeout(900);
await stage.screenshot({ path: `${out}/frame-${slide}-rest.png` });
await browser.close();

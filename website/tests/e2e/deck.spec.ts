import { chromium, expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { ready, watchErrors } from './helpers';

/* The web deck's own behaviour: the shared 3D canvas, and the interactive slides (RAG chunks, scoring checks,
 * accuracy chart). Slide numbers are looked up by id so the deck can be reordered. */
const deck = JSON.parse(readFileSync(new URL('../../src/data/deck.json', import.meta.url), 'utf8')) as { slides: { n: number; id: string; title: string; chapter?: string }[] };
const chunks = JSON.parse(readFileSync(new URL('../../src/data/retrieval_chunks.json', import.meta.url), 'utf8')) as { chunks: Record<string, { rank: number; id: string; lines: string; text: string }[]> };
const metrics = JSON.parse(readFileSync(new URL('../../src/data/metrics.json', import.meta.url), 'utf8')) as { by_experiment: Record<string, { n_correct: number; n_completed: number }> };
const N = deck.slides.length;
const at = (id: string) => deck.slides.findIndex((s) => s.id === id) + 1;
const RAG = at('how-rag-works');
const CHECKS = at('how-we-checked');
const ACC = at('accuracy-results');
const PIPE = at('how-we-built-it');
const stage = (page: Page) => page.getByTestId('stage');

async function open(page: Page, query = '') {
  await page.goto(`/presentation/${query}`);
  await ready(page);
  await expect(page.getByTestId('player')).toHaveAttribute('data-ready', 'true');
}

test.describe('RAG slide: read a retrieved chunk', () => {
  test('a card opens the chunk text, Escape closes it, and navigation still works', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, `?slide=${RAG}`);
    const first = chunks.chunks.C01!;
    const answer = first.find((c) => c.text.includes('| Total revenue | 303,154'))!;
    const card = stage(page).locator(`[data-chunk="${answer.rank}"]`);
    await expect(card).toBeVisible({ timeout: 8000 });
    await card.click();
    const reader = page.getByTestId('chunk-reader');
    await expect(reader).toBeVisible();
    await expect(reader).toContainText(answer.id);
    await expect(reader).toContainText(`lines ${answer.lines}`);
    await expect(reader.locator('mark')).toContainText('303,154');
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    // Another card swaps the text.
    const other = first.find((c) => c.rank !== answer.rank)!;
    await stage(page).locator(`[data-chunk="${other.rank}"]`).click();
    await expect(reader).toContainText(other.id);
    await page.keyboard.press('Escape');
    await expect(reader).toHaveCount(0);
    await expect(page.getByTestId('counter')).toHaveText(`${RAG} / ${N}`);
    await page.getByTestId('next').click();
    await expect(stage(page)).toHaveAttribute('data-slide', String(RAG + 1));
    expect(errors, errors.join('\n')).toEqual([]);
  });
});

test.describe('scoring slide: step through the six checks', () => {
  test('choosing a check highlights its field on the answer form', async ({ page }) => {
    await open(page, `?slide=${CHECKS}`);
    const checks = page.getByTestId('six-checks');
    await expect(checks.locator('[data-check]')).toHaveCount(6);
    await checks.locator('[data-check="3"]').click();
    await expect(checks).toHaveAttribute('data-current', '2');
    await expect(checks.locator('[data-check="3"]')).toHaveAttribute('aria-pressed', 'true');
    const now = stage(page).locator('[data-now="true"]');
    await expect(now).toHaveCount(1);
    await expect(now).toContainText('basis');
    await checks.locator('[data-check="6"]').click();
    await expect(now).toContainText('format');
    // The choice sticks: it is not overwritten by the timed build.
    await page.waitForTimeout(2500);
    await expect(checks).toHaveAttribute('data-current', '5');
  });
});

test.describe('accuracy slide: the accuracy chart', () => {
  test('hovering or focusing a row gives its count, and E2 never gets a bar', async ({ page, isMobile }) => {
    await open(page, `?slide=${ACC}`);
    const e3 = metrics.by_experiment.E3!;
    const row = stage(page).locator('[data-exp="E3"]');
    await expect(row).toBeVisible();
    if (isMobile) await row.tap();
    else await row.hover();
    await expect(page.getByTestId('accuracy-detail')).toContainText(`${e3.n_correct} of ${e3.n_completed}`);
    await expect(stage(page).locator('[data-exp="E2"]')).toHaveCount(0);
    await expect(stage(page)).toContainText('only 1 of 24');
  });
});

test.describe('shared 3D canvas', () => {
  test('one canvas survives slide changes, and quick navigation never sticks', async ({ browserName, isMobile, baseURL }) => {
    test.skip(browserName !== 'chromium' || isMobile, 'software WebGL is set up for desktop Chromium only');
    test.setTimeout(120_000);
    // Chromium with software WebGL, so the canvas really mounts.
    const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const page = await browser.newPage({ baseURL, viewport: { width: 1100, height: 760 } });
    const errors = watchErrors(page);
    await open(page);
    await page.mouse.move(200, 200);
    await page.mouse.move(260, 240);
    const s = stage(page);
    await expect(s).toHaveAttribute('data-3d', 'mounted', { timeout: 20_000 });
    await expect(s).toHaveAttribute('data-gl', 'on', { timeout: 30_000 });
    await expect(s.locator('canvas')).toHaveCount(1);
    await s.locator('canvas').evaluate((c) => { (c as HTMLCanvasElement & { __deck?: number }).__deck = 1; });

    // Through flat slides to the RAG scene and on to the pipeline scene (past any flat slides between them),
    // without waiting for camera moves.
    for (let i = 1; i < RAG; i++) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowRight');
    for (let i = RAG; i < PIPE; i++) await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('counter')).toHaveText(`${PIPE} / ${N}`);
    await expect(s).toHaveAttribute('data-scene', 'pipeline');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('counter')).toHaveText(`${PIPE + 1} / ${N}`);
    await expect(s).toHaveAttribute('data-scene', 'none');
    await expect(s).toHaveAttribute('data-gl', 'off');
    await expect(s.locator('.slide')).toHaveCount(1, { timeout: 4000 });
    for (let i = PIPE + 1; i > RAG; i--) await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('counter')).toHaveText(`${RAG} / ${N}`);
    await expect(s).toHaveAttribute('data-scene', 'chunks');
    await expect(s).toHaveAttribute('data-gl', 'on');
    // The same canvas element, not a new one.
    await expect(s.locator('canvas')).toHaveCount(1);
    expect(await s.locator('canvas').evaluate((c) => (c as HTMLCanvasElement & { __deck?: number }).__deck)).toBe(1);
    // The chunk cards stay clickable over the canvas.
    await s.locator('[data-chunk="1"]').click();
    await expect(page.getByTestId('chunk-reader')).toBeVisible();
    await page.keyboard.press('Escape');
    const study = deck.slides.findIndex((x) => x.chapter === 'Our study') + 1;
    await page.getByRole('navigation', { name: 'Chapters' }).getByRole('button', { name: 'Our study' }).click();
    await expect(page.getByTestId('counter')).toHaveText(`${study} / ${N}`);
    await page.keyboard.press('Home');
    await expect(s).toHaveAttribute('data-scene', 'desk');
    await expect(s.locator('canvas')).toHaveCount(1);
    expect(errors, errors.join('\n')).toEqual([]);
    await browser.close();
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('no canvas is created and the slide is complete at once', async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'one engine is enough for this check');
      await open(page);
      await page.mouse.move(200, 200);
      await page.waitForTimeout(2500);
      await expect(stage(page)).toHaveAttribute('data-3d', 'off');
      await expect(stage(page).locator('canvas')).toHaveCount(0);
      await expect(stage(page)).toContainText('$303,154 million');
      await page.getByTestId('next').click();
      await expect(stage(page).locator('.slide')).toHaveCount(1, { timeout: 2000 });
    });
  });
});

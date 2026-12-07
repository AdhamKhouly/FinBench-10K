import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { ready, watchErrors } from './helpers';

interface Wf { id: string; node_count: number; nodes: { name: string }[] }
const workflows = JSON.parse(readFileSync(new URL('../../src/data/workflows.json', import.meta.url), 'utf8')) as Wf[];

test.describe('workflow diagram', () => {
  test('shows the node counts from the workflow files and steps through the hand-offs', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/methodology/');
    await ready(page);
    const flow = page.getByTestId('workflow-flow');
    await flow.scrollIntoViewIfNeeded();
    for (const w of workflows) await expect(page.getByTestId(`flow-count-${w.id}`)).toHaveText(`${w.node_count} nodes`);
    await flow.getByRole('button', { name: /Ask the AI/ }).click();
    await expect(flow).toHaveAttribute('data-step', '3');
    const detail = page.getByTestId('flow-detail');
    await expect(detail).toContainText('Step 3 of 6');
    await expect(detail).toContainText('Call Vertex AI');
    expect(workflows.find((w) => w.id === 'WF-B')?.nodes.some((n) => n.name === 'Call Vertex AI')).toBe(true);
    await expect(flow.locator('[data-node="WF-B"]')).toHaveAttribute('data-active', 'true');
    await expect(flow.locator('[data-node="vertex"]')).toHaveAttribute('data-active', 'true');
    await expect(flow.locator('[data-node="WF-A"]')).toHaveAttribute('data-active', 'false');
    await expect(flow.locator('[data-beam][data-active="true"]')).toHaveCount(2);
    // Choosing a step stops the automatic walkthrough.
    await page.waitForTimeout(4200);
    await expect(flow).toHaveAttribute('data-step', '3');
    await flow.getByRole('button', { name: /Check answers/ }).click();
    await expect(detail).toContainText('Call Judge (Vertex AI)');
    await expect(flow.locator('[data-node="sheet"]')).toHaveAttribute('data-active', 'true');
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('does not move on its own', async ({ page }) => {
      await page.goto('/methodology/');
      await ready(page);
      const flow = page.getByTestId('workflow-flow');
      await flow.scrollIntoViewIfNeeded();
      await expect(page.getByTestId('flow-auto')).toHaveCount(0);
      await page.waitForTimeout(4200);
      await expect(flow).toHaveAttribute('data-step', '1');
      await expect(flow.locator('linearGradient')).toHaveCount(0);
      await expect(flow.locator('[data-beam][data-active="true"]')).toHaveCount(3);
    });
  });
});

test.describe('scoring walkthrough', () => {
  test('replays saved runs and ends on the stored verdict', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/experiments/');
    await ready(page);
    const walk = page.getByTestId('score-walkthrough');
    await walk.scrollIntoViewIfNeeded();
    await expect(walk).toHaveAttribute('data-case', 'E3-N02-r2');
    // Seen for the first time: the checks run one after another, then the verdict appears.
    await expect(walk).toHaveAttribute('data-done', 'false');
    await expect(page.getByTestId('score-pending')).toBeVisible();
    await expect(walk.locator('[data-check][data-state="active"]')).toHaveCount(1);
    await expect(walk).toHaveAttribute('data-done', 'true', { timeout: 15_000 });
    const verdict = page.getByTestId('score-verdict');
    await expect(verdict).toContainText('Partially correct');
    await expect(page.getByTestId('score-numeric')).toContainText('0.6');
    await expect(walk.locator('[data-field="basis"][data-verdict="fail"]')).toHaveCount(2);
    await expect(walk.locator('[data-field="value"][data-verdict="fail"]')).toHaveCount(0);
    await expect(walk.locator('[data-field="value"][data-verdict="pass"]')).toHaveCount(4);
    await expect(walk).toContainText('4 of 4 quotes found word for word');

    await walk.locator('[data-case-button="E1-C01-r1"]').click();
    await expect(walk).toHaveAttribute('data-case', 'E1-C01-r1');
    if (await page.getByTestId('score-skip').count()) await page.getByTestId('score-skip').click();
    await expect(verdict).toContainText('Correct');
    await expect(page.getByTestId('score-numeric')).toContainText('1');
    await expect(walk).toContainText('303,154');

    await walk.locator('[data-case-button="E3-C03-r1"]').click();
    if (await page.getByTestId('score-skip').count()) await page.getByTestId('score-skip').click();
    await expect(verdict).toContainText('Failed to answer an answerable question');
    await expect(page.getByTestId('score-numeric')).toContainText('0');

    await walk.locator('[data-case-button="E0-C04-r1"]').click();
    if (await page.getByTestId('score-skip').count()) await page.getByTestId('score-skip').click();
    await expect(verdict).toContainText('Correctly said the answer wasn\'t in the report');
    await expect(page.getByTestId('score-numeric')).toHaveCount(0);
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('shows the finished scoring at once', async ({ page }) => {
      await page.goto('/experiments/');
      await ready(page);
      const walk = page.getByTestId('score-walkthrough');
      await walk.scrollIntoViewIfNeeded();
      await expect(walk).toHaveAttribute('data-done', 'true');
      await expect(page.getByTestId('score-pending')).toHaveCount(0);
      await walk.locator('[data-case-button="E1-C01-r1"]').click();
      await expect(walk).toHaveAttribute('data-done', 'true');
      await expect(page.getByTestId('score-verdict')).toContainText('Correct');
    });
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('figures and the scoring result are in the HTML', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('headline-E0')).toHaveText('12.5%');
    await expect(page.getByTestId('headline-E3')).toHaveText('83.3%');
    await page.goto('/results/');
    await expect(page.locator('[data-chart="accuracy"] [data-row="E3"]')).toContainText('20 of 24 · 83.3%');
    await expect(page.getByTestId('short-answer')).toContainText('$0.0066');
    await page.goto('/experiments/');
    await expect(page.getByTestId('score-verdict')).toContainText('Partially correct');
    await page.goto('/methodology/');
    await expect(page.getByTestId('flow-count-WF-A')).toHaveText(`${workflows.find((w) => w.id === 'WF-A')?.node_count} nodes`);
  });
});

test('results: the main accuracy chart covers all tests while the detailed one follows the filters', async ({ page }) => {
  await page.goto('/results/');
  await ready(page);
  const main = page.locator('[data-chart="accuracy"] [data-row="E3"]');
  const detail = page.locator('[data-chart="accuracy-filtered"] [data-row="E3"]');
  await expect(main).toContainText('20 of 24 · 83.3%');
  await expect(detail).toContainText('20 of 24 · 83.3%');
  const e2 = page.locator('[data-chart="accuracy-filtered"] [data-row="E2"]');
  await expect(e2).toContainText('1 of 24 returned an answer');
  await expect(e2).not.toContainText('%');
  await page.getByTestId('filter-company').selectOption('nike');
  await expect(detail).toContainText('8 of 9 · 88.9%');
  await expect(main).toContainText('20 of 24 · 83.3%');
  await expect(e2).not.toContainText('%');
});

test('home headline figures settle on the exact published values after counting', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await page.locator('#findings').scrollIntoViewIfNeeded();
  for (const [id, value] of [['E0', '12.5%'], ['E1', '100%'], ['E3', '83.3%'], ['E4', '100%']] as const) {
    const el = page.getByTestId(`headline-${id}`);
    await expect(el).toHaveText(value);
    await expect(el.locator('[data-ticker]')).toHaveAttribute('data-ticker', 'rest');
  }
});

test('a slide change leaves exactly one slide on the stage', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/presentation/');
  await ready(page);
  await expect(page.getByTestId('player')).toHaveAttribute('data-ready', 'true');
  const stage = page.getByTestId('stage');
  for (let i = 2; i <= 4; i++) {
    await page.getByTestId('next').click();
    await expect(stage).toHaveAttribute('data-slide', String(i));
    await expect(stage.locator('.slide')).toHaveCount(1, { timeout: 4000 });
  }
  await page.getByTestId('prev').click();
  await expect(stage.locator('.slide')).toHaveCount(1, { timeout: 4000 });
  expect(errors, errors.join('\n')).toEqual([]);
});

test('the studio light for the 3D scene is served', async ({ request }) => {
  const res = await request.get('/assets/3d/studio-small-03-256.hdr');
  expect(res.status()).toBe(200);
  expect((await res.body()).byteLength).toBeLessThan(200_000);
});

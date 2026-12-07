import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { ready, watchErrors } from './helpers';

// The "Learn the Project" page (/learn): 15 chapters, the interactive demos and the study questions.
// Figures are read from the data files, not typed in.
const metrics = JSON.parse(readFileSync(new URL('../../src/data/metrics.json', import.meta.url), 'utf8'));

test.describe('learn the project', () => {
  test('chapters, index and links', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/learn/');
    await ready(page);
    await expect(page.locator('h1')).toHaveText('FinBench-10K, from start to finish');
    await expect(page.locator('[data-chapter]')).toHaveCount(15);
    await expect(page.getByTestId('learn-index').locator('a[href="#rag"]').first()).toBeAttached();
    await expect(page.getByTestId('revenue-rows')).toContainText('303,154');
    await expect(page.getByTestId('revenue-rows')).toContainText('297,247');
    await expect(page.getByTestId('cleanup-table')).toContainText(String(metrics.counts.sheet_rows));
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('the experiment picker shows what each set-up receives', async ({ page }) => {
    await page.goto('/learn/');
    await ready(page);
    const pick = page.getByTestId('experiment-picker');
    await pick.scrollIntoViewIfNeeded();
    await pick.getByTestId('exp-E0').click();
    await expect(pick).toHaveAttribute('data-exp', 'E0');
    await expect(pick).toContainText('[NO CONTEXT PROVIDED]');
    await pick.getByTestId('exp-E4').click();
    await expect(pick).toContainText('oracle context');
    await expect(pick).toContainText('Total revenue | 303,154');
  });

  test('cosine similarity follows the angle', async ({ page }) => {
    await page.goto('/learn/');
    await ready(page);
    const demo = page.getByTestId('cosine-demo');
    await demo.scrollIntoViewIfNeeded();
    const slider = demo.getByTestId('cosine-angle');
    await slider.fill('0');
    await expect(demo.getByTestId('cosine-value')).toHaveText('1.00');
    await slider.fill('90');
    await expect(demo.getByTestId('cosine-value')).toHaveText('0.00');
    await slider.fill('60');
    await expect(demo.getByTestId('cosine-value')).toHaveText('0.50');
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(demo.getByTestId('cosine-angle')).toHaveValue('61');
  });

  test('dry-run simulator follows the workflow rules', async ({ page }) => {
    await page.goto('/learn/');
    await ready(page);
    const sim = page.getByTestId('dryrun-sim');
    await sim.scrollIntoViewIfNeeded();
    await expect(sim).toContainText('runs nothing and costs nothing');
    // Preview: the plan is built, nothing is sent.
    await expect(sim).toHaveAttribute('data-state', 'preview');
    await expect(sim.getByTestId('sim-left-to-send')).toHaveText(String(metrics.counts.planned_runs - 4));
    await expect(sim.getByTestId('sim-real-model-calls')).toHaveText('0');
    // Real run within the limit.
    await sim.getByTestId('sim-dry-false').click();
    await expect(sim).toHaveAttribute('data-state', 'run');
    await expect(sim.getByTestId('sim-real-model-calls')).toHaveText(String(metrics.counts.planned_runs - 4));
    // Over the cost limit: stops before the first call.
    await sim.getByTestId('sim-limit').fill('10');
    await expect(sim).toHaveAttribute('data-state', 'blocked');
    await expect(sim.getByTestId('sim-real-model-calls')).toHaveText('0');
    // Everything already done.
    await sim.getByTestId('sim-done').fill(String(metrics.counts.planned_runs));
    await expect(sim).toHaveAttribute('data-state', 'nothing');
  });

  test('the scoring demo grades example answers', async ({ page }) => {
    await page.goto('/learn/');
    await ready(page);
    const demo = page.getByTestId('scoring-demo');
    await demo.scrollIntoViewIfNeeded();
    await expect(demo).toHaveAttribute('data-outcome', 'CORRECT');
    await demo.getByTestId('score-net-sales').click();
    await expect(demo).toHaveAttribute('data-outcome', 'CONFIDENT_ERROR');
    await demo.getByTestId('score-scale').click();
    await expect(demo).toContainText('unit or scale error');
    await demo.getByTestId('score-refuse').click();
    await expect(demo).toHaveAttribute('data-outcome', 'FALSE_ABSTAIN');
    await demo.getByTestId('score-c04-refuse').click();
    await expect(demo).toHaveAttribute('data-outcome', 'CORRECT_ABSTAIN');
  });

  test('results explorer and study questions', async ({ page }) => {
    await page.goto('/learn/');
    await ready(page);
    const ex = page.getByTestId('metric-explorer');
    await ex.scrollIntoViewIfNeeded();
    await expect(ex).toContainText(`${(metrics.by_experiment.E3.accuracy * 100).toFixed(1)}%`);
    await ex.getByTestId('metric-tokens').click();
    await expect(ex).toContainText(new Intl.NumberFormat('en-US').format(metrics.by_experiment.E1.mean_input_tokens));
    const qa = page.getByTestId('qa-item');
    expect(await qa.count()).toBeGreaterThanOrEqual(24);
    await qa.first().locator('summary').click();
    await expect(qa.first()).toHaveAttribute('open', '');
    // The real RAG walkthrough is on this page too.
    await expect(page.getByTestId('rag-walkthrough')).toHaveAttribute('data-qid', 'C01');
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 } });
    test('has no sideways scroll', async ({ page }) => {
      await page.goto('/learn/');
      await ready(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  });
});

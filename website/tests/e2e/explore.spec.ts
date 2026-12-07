import { expect, test } from '@playwright/test';
import { ready } from './helpers';

test.describe('experiment explorer', () => {
  test('selecting an experiment changes the panel', async ({ page }) => {
    await page.goto('/experiments/');
    await ready(page);
    const panel = page.getByTestId('exp-panel');
    await expect(panel).toHaveAttribute('data-exp', 'E0');
    await expect(page.getByTestId('exp-input-tokens')).toContainText('1,006');
    await page.getByRole('tab', { name: /E1/ }).click();
    await expect(panel).toHaveAttribute('data-exp', 'E1');
    await expect(page.getByTestId('exp-input-tokens')).toContainText('77,439');
    await expect(page.locator('[data-run="E1-C01-r1"]')).toContainText('303,154');
    await page.getByRole('tab', { name: /E3/ }).click();
    await expect(page.locator('[data-run="E3-C03-r1"]')).toContainText(/does not contain/);
    await expect(page.locator('[data-run="E3-N02-r2"]')).toContainText('wrong label');
    await expect(page.getByRole('heading', { name: 'Which sections the search picked' })).toBeVisible();
  });

  test('E2 is shown as execution reliability, not as a result', async ({ page }) => {
    await page.goto('/experiments/?e=E2');
    await ready(page);
    await expect(page.getByTestId('exp-panel')).toHaveAttribute('data-exp', 'E2');
    await expect(page.getByTestId('e2-completed')).toHaveText('1 of 24 completed');
    await expect(page.getByTestId('exp-panel')).toContainText('HTTP 429');
    await expect(page.getByTestId('exp-panel')).toContainText('excluded from every accuracy and efficiency comparison');
    await expect(page.getByRole('heading', { name: 'What we measured', exact: true })).toHaveCount(0);
    await expect(page.locator('[data-run="E2-C04-r1"]')).toContainText('RESOURCE_EXHAUSTED');
  });
});

test.describe('results dashboard', () => {
  test('leads with accuracy, cost and speed; counts are explicit and E2 is never an accuracy figure', async ({ page }) => {
    await page.goto('/results/');
    await ready(page);
    await expect(page.locator('main h1')).toHaveText('What did we find?');
    const caveat = page.getByTestId('caveat');
    await expect(caveat).toContainText('8 questions, not 80 independent questions');
    await expect(caveat).toContainText('We planned 104 tests and 81 completed: 80 with Gemini 3.8 Flash and 1 with the larger Gemini 4 Argon');
    await expect(caveat).toContainText('provisional');
    const short = page.getByTestId('short-answer');
    await expect(short.locator('[data-compare="accuracy"]')).toContainText('24 of 24');
    await expect(short.locator('[data-compare="accuracy"]')).toContainText('20 of 24');
    await expect(short.locator('[data-compare="cost"]')).toContainText('about 81% less');
    await expect(short.locator('[data-compare="cost"]')).toContainText('95% fewer input tokens');
    await expect(short.locator('[data-compare="speed"]')).toContainText('35% shorter');

    const acc = page.locator('[data-chart="accuracy"]');
    await expect(acc.locator('[data-row="E3"]')).toContainText('20 of 24 · 83.3%');
    await expect(acc.locator('[data-row="E1"]')).toContainText('24 of 24 · 100%');
    await expect(acc.locator('[data-row="E0"]')).toContainText('1 of 8 · 12.5%');
    await expect(acc.locator('[data-row="E3"] [data-glyph]')).toHaveCount(24);
    await expect(acc.locator('[data-row="E3"] [data-glyph="FALSE_ABSTAIN"]')).toHaveCount(3);
    await expect(acc.locator('[data-row="E3"] [data-glyph="PARTIAL"]')).toHaveCount(1);
    await expect(acc.locator('[data-glyph="CONFIDENT_ERROR"]')).toHaveCount(1); // the legend entry only
    const e2 = acc.locator('[data-row="E2"]');
    await expect(e2.locator('[data-placeholder]')).toContainText('1 of 24 returned an answer');
    await expect(e2.locator('[data-glyph]')).toHaveCount(0);
    await expect(e2).not.toContainText('%');
    await expect(page.getByTestId('e2-status')).toHaveText('1 of 24');
    await expect(page.getByTestId('misses')).toContainText('3 times on C03');
    await expect(page.getByTestId('misses')).toContainText('1 time on N02');
    await expect(page.getByTestId('misses')).toContainText('No answer stated a wrong figure');
    await expect(page.locator('[data-chart="cost-main"] [data-row="E3"]')).toContainText('$0.0066');
    await expect(page.locator('[data-chart="speed-main"] [data-row="E1"]')).toContainText('12.4 s');
    await expect(page.locator('[data-chart="tokens"] [data-row="E1"]')).toContainText('77,439');
    await expect(page.locator('[data-chart="cost"] [data-row="E3"]')).toContainText('$0.0066');
    await expect(page.getByTestId('counts')).toContainText('We planned 104 tests and 81 completed');

    // Every chart has a table alternative; the old wording is gone, including inside closed panels.
    for (const id of ['accuracy', 'cost-main', 'speed-main', 'frontier', 'accuracy-filtered', 'numeric', 'evidence', 'consistency', 'tokens', 'cost', 'cost-correct', 'latency', 'latency-dist', 'reliability']) {
      await expect(page.locator(`[data-chart="${id}"] details.chart-table table`)).toHaveCount(1);
    }
    const text = (await page.locator('main').textContent()) ?? '';
    for (const old of ['canonical', 'atency', 'Oracle', 'Full filing', 'No context', 'Schema-valid', 'verbatim', 'mplicit caching', 'Abstention', 'SD across', 'When the model was not right it declined']) {
      expect(text, old).not.toContain(old);
    }
  });

  test('filters change the detailed results only', async ({ page }) => {
    await page.goto('/results/');
    await ready(page);
    const grid = page.getByTestId('question-grid').locator('tbody tr');
    const status = page.getByTestId('filter-status');
    const detail = page.locator('[data-chart="accuracy-filtered"]');
    await expect(grid).toHaveCount(8);
    await expect(status).toContainText('80 Gemini 3.8 Flash tests on 8 questions');

    await page.getByTestId('filter-company').selectOption('nike');
    await expect(grid).toHaveCount(3);
    await expect(status).toContainText('on 3 questions');
    await expect(detail.locator('[data-row="E3"]')).toContainText('8 of 9');
    await expect(page.locator('[data-chart="accuracy"] [data-row="E3"]')).toContainText('20 of 24 · 83.3%');

    await page.getByTestId('filter-company').selectOption('all');
    await page.getByTestId('filter-category').selectOption('B_disclosure');
    await expect(grid).toHaveCount(1);
    await expect(detail.locator('[data-row="E3"]')).toContainText('0 of 3 · 0%');

    await page.getByTestId('filter-category').selectOption('all');
    await page.getByTestId('filter-question').selectOption('N02');
    await expect(grid).toHaveCount(1);
    await expect(detail.locator('[data-row="E3"]')).toContainText('2 of 3');
    await expect(page.getByTestId('outcome-table').locator('[data-outcome-row="PARTIAL"]')).toContainText('1');

    await page.locator('[data-exp-toggle="E0"]').click();
    await expect(page.locator('[data-exp-toggle="E0"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(detail.locator('[data-row="E0"]')).toHaveCount(0);
    await expect(status).toContainText('in E1, E3, E4');

    await page.getByTestId('filter-company').selectOption('costco');
    await expect(page.getByTestId('empty')).toBeVisible();
    await page.getByRole('button', { name: 'Reset filters' }).click();
    await expect(grid).toHaveCount(8);
    await expect(detail.locator('[data-row="E0"]')).toHaveCount(1);
  });
});

test('methodology inspector moves between parts of the architecture', async ({ page }) => {
  await page.goto('/methodology/');
  await ready(page);
  const inspector = page.getByTestId('arch-inspector');
  await expect(inspector).toContainText('1 of 10');
  await expect(page.getByTestId('arch-title')).toHaveText('Saved annual reports');
  await page.locator('[data-node="vertex"]').click();
  await expect(inspector).toContainText('7 of 10');
  await expect(inspector).toContainText('WF-B');
  await expect(inspector).toContainText('Gemini 4 Argon');
  await inspector.getByRole('button', { name: 'Next part' }).click();
  await expect(page.getByTestId('arch-title')).toHaveText('Google Sheets log');
});

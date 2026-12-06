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
    await expect(page.locator('[data-run="E3-N02-r2"]')).toContainText('wrong basis');
    await expect(page.getByRole('heading', { name: 'What retrieval selected' })).toBeVisible();
  });

  test('E2 is shown as execution reliability, not as a result', async ({ page }) => {
    await page.goto('/experiments/?e=E2');
    await ready(page);
    await expect(page.getByTestId('exp-panel')).toHaveAttribute('data-exp', 'E2');
    await expect(page.getByTestId('e2-completed')).toHaveText('1 of 24 completed');
    await expect(page.getByTestId('exp-panel')).toContainText('HTTP 429');
    await expect(page.getByTestId('exp-panel')).toContainText('excluded from every accuracy and efficiency comparison');
    await expect(page.getByRole('heading', { name: 'What was measured' })).toHaveCount(0);
    await expect(page.locator('[data-run="E2-C04-r1"]')).toContainText('RESOURCE_EXHAUSTED');
  });
});

test.describe('results dashboard', () => {
  test('caveat is shown and E2 never appears as an accuracy bar', async ({ page }) => {
    await page.goto('/results/');
    await ready(page);
    await expect(page.getByTestId('caveat')).toContainText('8 questions, not 80 independent questions');
    const acc = page.locator('[data-chart="accuracy"]');
    await expect(acc.locator('[data-row="E3"]')).toContainText('83.3% (20/24)');
    await expect(acc.locator('[data-row="E0"]')).toContainText('12.5% (1/8)');
    const e2 = acc.locator('[data-row="E2"]');
    await expect(e2.locator('[data-placeholder]')).toContainText('1 of 24 completed');
    await expect(e2.locator('svg')).toHaveCount(0);
    await expect(e2).not.toContainText('%');
    await expect(page.getByTestId('e2-status')).toHaveText('1 of 24 completed');
    await expect(page.locator('[data-chart="tokens"] [data-row="E1"]')).toContainText('77,439');
    await expect(page.locator('[data-chart="cost"] [data-row="E3"]')).toContainText('$0.0066');
  });

  test('filters change what is shown', async ({ page }) => {
    await page.goto('/results/');
    await ready(page);
    const grid = page.getByTestId('question-grid').locator('tbody tr');
    const status = page.getByTestId('filter-status');
    await expect(grid).toHaveCount(8);
    await expect(status).toContainText('80 completed or planned runs on 8 questions');

    await page.getByTestId('filter-company').selectOption('nike');
    await expect(grid).toHaveCount(3);
    await expect(status).toContainText('on 3 questions');
    await expect(page.locator('[data-chart="accuracy"] [data-row="E3"]')).toContainText('(8/9)');

    await page.getByTestId('filter-company').selectOption('all');
    await page.getByTestId('filter-category').selectOption('B_disclosure');
    await expect(grid).toHaveCount(1);
    await expect(page.locator('[data-chart="accuracy"] [data-row="E3"]')).toContainText('0% (0/3)');

    await page.getByTestId('filter-category').selectOption('all');
    await page.getByTestId('filter-question').selectOption('N02');
    await expect(grid).toHaveCount(1);
    await expect(page.locator('[data-chart="accuracy"] [data-row="E3"]')).toContainText('(2/3)');

    await page.getByRole('button', { name: 'E0', exact: true }).click();
    await expect(page.locator('[data-chart="accuracy"] [data-row="E0"]')).toHaveCount(0);
    await expect(status).toContainText('in E1, E3, E4');

    await page.getByTestId('filter-company').selectOption('costco');
    await expect(page.getByTestId('empty')).toBeVisible();
    await page.getByRole('button', { name: 'Reset filters' }).click();
    await expect(grid).toHaveCount(8);
    await expect(page.locator('[data-chart="accuracy"] [data-row="E0"]')).toHaveCount(1);
  });
});

test('methodology inspector moves between parts of the architecture', async ({ page }) => {
  await page.goto('/methodology/');
  await ready(page);
  const inspector = page.getByTestId('arch-inspector');
  await expect(inspector).toContainText('1 of 10');
  await expect(page.getByTestId('arch-title')).toHaveText('Frozen filings');
  await page.locator('[data-node="vertex"]').click();
  await expect(inspector).toContainText('7 of 10');
  await expect(inspector).toContainText('WF-B');
  await expect(inspector).toContainText('Gemini 4 Argon');
  await inspector.getByRole('button', { name: 'Next part' }).click();
  await expect(page.getByTestId('arch-title')).toHaveText('Google Sheets run log');
});

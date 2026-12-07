import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { ready, watchErrors } from './helpers';

interface Line { n: number; text: string; evidence?: boolean }
interface Explorer { find: { rows: { key: string; n: number }[] }; questions: Record<string, { windows: { lines: Line[] }[]; calculation: string | null }> }
const explorer = JSON.parse(readFileSync(new URL('../../src/data/filing_explorer.json', import.meta.url), 'utf8')) as Explorer;
const row = (key: string) => explorer.find.rows.find((r) => r.key === key)!.n;
const cells = (n: number) => explorer.questions.C01!.windows.flatMap((w) => w.lines).find((l) => l.n === n)!.text.split('|').map((c) => c.trim()).filter(Boolean);

test.describe('home hero', () => {
  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('shows the typeset statement and no canvas', async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto('/');
      await ready(page);
      await expect(page.getByTestId('hero-question')).toContainText('total revenue in fiscal 2026');
      await expect(page.getByTestId('hero-fallback')).toBeVisible();
      await expect(page.getByTestId('hero-fallback').locator('[data-needle]')).toContainText('303,154');
      await expect(page.getByTestId('hero-stage')).toHaveAttribute('data-3d', 'false');
      await expect(page.locator('canvas')).toHaveCount(0);
      expect(errors, errors.join('\n')).toEqual([]);
    });
  });

  test('without WebGL the hero keeps its fallback', async ({ page }) => {
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      // @ts-expect-error -- test double: refuse every WebGL context
      HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
        if (/webgl/i.test(type)) return null;
        return (get as (...a: unknown[]) => unknown).call(this, type, ...rest);
      };
    });
    const errors = watchErrors(page);
    await page.goto('/');
    await ready(page);
    await page.evaluate(() => window.scrollBy(0, 10));
    await page.waitForTimeout(1500);
    await expect(page.getByTestId('hero-stage')).toHaveAttribute('data-3d', 'false');
    await expect(page.getByTestId('hero-fallback')).toBeVisible();
    await expect(page.locator('#top canvas')).toHaveCount(0);
    expect(errors, errors.join('\n')).toEqual([]);
  });
});

test('the problem comparison lights the chosen row and says why', async ({ page }) => {
  // Four revenue-like figures: net sales, membership fees, total revenue, the US segment.
  await page.goto('/');
  await ready(page);
  const box = page.getByTestId('plausible');
  await box.scrollIntoViewIfNeeded();
  // Starts on the answer: total revenue, marked right on the statement page.
  await expect(box).toHaveAttribute('data-chosen', 'total_revenue');
  await expect(box.locator(`[data-line="${row('total_revenue')}"]`).first()).toHaveAttribute('data-mark', 'right');
  await expect(page.getByTestId('plausible-note')).toContainText('The answer.');

  await box.locator('[data-candidate="net_sales"]').click();
  await expect(box).toHaveAttribute('data-chosen', 'net_sales');
  await expect(box.locator('[data-candidate="net_sales"]')).toContainText(cells(row('net_sales'))[1]!);
  await expect(box.locator(`[data-line="${row('net_sales')}"]`).first()).toHaveAttribute('data-mark', 'wrong');
  await expect(page.getByTestId('plausible-note')).toContainText('Not the answer.');
  await expect(page.getByTestId('plausible-note')).toContainText('membership fees');

  await box.locator('[data-candidate="us_segment"]').click();
  await expect(box.locator('[data-candidate="us_segment"]')).toContainText('219,823');
  await expect(box.locator(`[data-line="${row('us_segment')}"]`).first()).toHaveAttribute('data-mark', 'wrong');
  await expect(page.getByTestId('plausible-note')).toContainText('United States');
  await expect(box.getByRole('radio')).toHaveCount(4);
  await expect(box.getByRole('radio', { checked: true })).toHaveCount(1);

  // The two recorded answers to the same question.
  await expect(page.getByTestId('answers')).toContainText('$303,154 million');
  await expect(page.getByTestId('answers')).toContainText('Failed to answer an answerable question');
});

test.describe('pipeline chunks', () => {
  test.use({ reducedMotion: 'reduce' });
  test('show the real retrieved text and the passage retrieval missed', async ({ page }) => {
    await page.goto('/');
    await ready(page);
    const story = page.getByTestId('pipeline-reduced');
    await story.scrollIntoViewIfNeeded();
    await story.getByRole('button', { name: /Retrieved chunk 4,/ }).click();
    await expect(page.getByTestId('chunk-panel')).toContainText('Total revenue | 303,154');
    await story.getByRole('button', { name: /missed for C03/ }).click();
    await expect(page.getByTestId('chunk-panel')).toHaveAttribute('data-kind', 'miss');
    await expect(page.getByTestId('chunk-panel')).toContainText('219,823');
  });
});

test.describe('filing explorer', () => {
  test('find the number: near rows answer back, the evidence row reveals the answer', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/filings/');
    await ready(page);
    const ex = page.getByTestId('filing-explorer');
    await expect(ex).toHaveAttribute('data-q', 'C01');
    await expect(ex).toHaveAttribute('data-done', 'false');
    await expect(page.getByTestId('answer-panel')).not.toContainText('$303,154 million');

    await ex.locator(`[data-line="${row('net_sales')}"] button`).click();
    await expect(page.getByTestId('find-note')).toContainText('membership fees');
    await expect(ex.locator(`[data-line="${row('net_sales')}"]`)).toHaveAttribute('data-mark', 'wrong');
    await ex.locator(`[data-line="${row('us_segment')}"] button`).click();
    await expect(page.getByTestId('find-note')).toContainText('United States segment');

    await ex.locator(`[data-line="${row('total_revenue')}"] button`).click();
    await expect(ex).toHaveAttribute('data-done', 'true');
    await expect(page.getByTestId('expected-value')).toHaveText('$303,154 million');
    await expect(page.getByTestId('answer-panel').locator('[data-exp="E3"]')).toContainText('3 of 3');
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('a derived answer shows its calculation; C03 shows the retrieval miss in the results', async ({ page }) => {
    await page.goto('/filings/?q=C02');
    await ready(page);
    const ex = page.getByTestId('filing-explorer');
    await expect(ex).toHaveAttribute('data-q', 'C02');
    await page.getByTestId('show-answer').click();
    await expect(page.getByTestId('derivation')).toHaveText(explorer.questions.C02!.calculation!);
    await expect(page.getByTestId('expected-value')).toHaveText('11.09%');
    await ex.locator('[data-qid="C03"]').click();
    await expect(ex).toHaveAttribute('data-q', 'C03');
    await expect(page).toHaveURL(/\?q=C03$/);
    await expect(page.getByTestId('answer-panel').locator('[data-exp="E3"]')).toContainText('0 of 3');
  });

  test('the unanswerable question is explained', async ({ page }) => {
    await page.goto('/filings/?q=C04');
    await ready(page);
    await expect(page.getByTestId('filing-explorer')).toHaveAttribute('data-q', 'C04');
    await page.getByTestId('not-there').click();
    await expect(page.getByTestId('find-status')).toContainText('does not disclose');
    await expect(page.getByTestId('why-unanswerable')).toContainText('Other Businesses');
  });

  test('switching company lists that company’s questions and the cross-company one', async ({ page }) => {
    await page.goto('/filings/');
    await ready(page);
    const ex = page.getByTestId('filing-explorer');
    await ex.locator('[data-company="nike"]').click();
    await expect(ex).toHaveAttribute('data-q', 'N01');
    await expect(ex.locator('[data-qid]')).toHaveText([/Nike/, /Nike/, /Nike/, /Costco vs Nike/]);
    await expect(ex.getByRole('link', { name: 'Original Nike report on SEC EDGAR' })).toHaveAttribute('href', /sec\.gov/);
  });

  test('question browser: arrow keys move between cards, and a card opens its question in the report text', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/filings/');
    await ready(page);
    const qb = page.getByTestId('question-browser');
    await expect(qb).toHaveAttribute('data-q', 'C01');
    await expect(qb.getByRole('radio')).toHaveCount(8);
    await qb.locator('[data-card="C01"]').focus();
    await page.keyboard.press('ArrowRight');
    await expect(qb).toHaveAttribute('data-q', 'C02');
    await expect(qb.locator('[data-card="C02"]')).toBeFocused();
    await expect(page.getByTestId('question-tricky')).toContainText('12.82%');
    await qb.locator('[data-card="N01"]').click();
    await expect(page.getByTestId('question-tricky')).toContainText('3,797');
    await page.getByTestId('show-in-report').click();
    const ex = page.getByTestId('filing-explorer');
    await expect(ex).toHaveAttribute('data-q', 'N01');
    await expect(ex.locator('[data-company="nike"]')).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#find-question')).toBeFocused();
    await qb.locator('[data-card="C04"]').click();
    await expect(page.getByTestId('question-detail')).toContainText('Not in the report');
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('our data: company cards read their figures and EDGAR links from the data', async ({ page }) => {
    await page.goto('/filings/');
    await ready(page);
    await expect(page.locator('main h1')).toHaveText('Two annual reports and eight questions');
    const costco = page.locator('[data-company-card="costco"]');
    await expect(costco.locator('[data-highlight="Total revenue"]')).toContainText('$303,154');
    await expect(costco.locator('[data-highlight="Total revenue"]')).toContainText('line 753');
    await expect(costco.getByRole('link', { name: /Original Costco report on SEC EDGAR/ })).toHaveAttribute('href', /sec\.gov\/Archives/);
    await expect(page.locator('[data-company-card="nike"] [data-highlight="EBIT (non-GAAP)"]')).toContainText('$3,850');
    await expect(page.getByTestId('size-table')).toContainText('54,120');
    await expect(page.getByTestId('categories').locator('[data-category]')).toHaveCount(6);
  });
});

import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { ready, watchErrors } from './helpers';

interface Run { experiment_id: string; qid: string; run_number: number; final_outcome: string; exec_status: string }
const runs = JSON.parse(readFileSync(new URL('../../src/data/canonical_runs.json', import.meta.url), 'utf8')) as Run[];
const outcome = (e: string, q: string, r: number) => runs.find((x) => x.experiment_id === e && x.qid === q && x.run_number === r)?.final_outcome;
const e2done = (q: string) => runs.filter((x) => x.experiment_id === 'E2' && x.qid === q && x.exec_status !== 'HTTP_ERROR').length;

test.describe('compare AI responses', () => {
  test('compares one question across E0, E1, E3 and E4 from the recorded runs', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/experiments/');
    await ready(page);
    const bench = page.getByTestId('bench');
    await expect(page.getByText('Recorded on 5 December 2026 · not a live AI request').first()).toBeVisible();
    // Opens on N02 with the partially correct E3 attempt in the answer breakdown.
    await expect(bench).toHaveAttribute('data-qid', 'N02');
    await expect(bench).toHaveAttribute('data-focus', 'E3-N02-r2');
    for (const id of ['E0-N02-r1', 'E1-N02-r1', 'E3-N02-r2', 'E4-N02-r1']) await expect(bench.locator(`[data-bench-run="${id}"]`)).toHaveCount(1);
    await expect(bench.locator('[data-bench-run="E3-N02-r2"]')).toContainText('Partially correct');
    await expect(page.getByTestId('bench-key')).toContainText('$3,850 million');

    // A different question: the retrieval miss.
    await bench.getByTestId('bench-questions').getByText('C03', { exact: true }).click();
    await expect(bench).toHaveAttribute('data-qid', 'C03');
    await expect(page.getByTestId('bench-key')).toContainText('$219,823 million');
    expect(outcome('E3', 'C03', 1)).toBe('FALSE_ABSTAIN');
    await expect(bench.locator('[data-bench-run="E3-C03-r1"]')).toContainText('Failed to answer an answerable question');
    await expect(bench.locator('[data-bench-run="E1-C03-r1"]')).toContainText('Correct');
    // E2 is a completion record, never an outcome.
    const e2 = page.getByTestId('bench-e2');
    await expect(e2).toContainText(`${e2done('C03')} of 3 attempts returned an answer`);
    await expect(e2).toContainText('not an accuracy result');
    await expect(e2).not.toContainText('Correct');

    // Open the E1 column's answer breakdown: the scoring walkthrough follows it and ends on the saved verdict.
    await bench.locator('[data-bench-run="E1-C03-r1"]').click();
    await expect(bench).toHaveAttribute('data-focus', 'E1-C03-r1');
    const walk = page.getByTestId('score-walkthrough');
    await expect(walk).toHaveAttribute('data-case', 'E1-C03-r1');
    if (await page.getByTestId('score-skip').count()) await page.getByTestId('score-skip').click();
    await expect(page.getByTestId('score-verdict')).toContainText('Correct');

    // Another attempt in the same column.
    await bench.locator('[data-exp="E3"]').getByRole('button', { name: /E3 attempt 3/ }).click();
    await expect(bench).toHaveAttribute('data-focus', 'E3-C03-r3');
    await expect(walk).toHaveAttribute('data-case', 'E3-C03-r3');

    // C01: the one larger-model run that came back is still shown only as completed.
    await bench.getByTestId('bench-questions').getByText('C01', { exact: true }).click();
    await expect(e2).toContainText(`${e2done('C01')} of 3 attempts returned an answer`);
    await expect(e2).not.toContainText('Correct');
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('the token scale switches experiments by keyboard and keeps E2 as an unfinished request', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/experiments/');
    await ready(page);
    const scale = page.getByTestId('context-scale');
    await expect(scale).toHaveAttribute('data-exp', 'E3');
    await expect(page.getByTestId('scale-tokens')).toContainText('3,902');
    await expect(page.getByTestId('scale-cells')).toHaveAttribute('data-filled', '4');
    await scale.locator('[data-scale-option="E1"]').click();
    await expect(scale).toHaveAttribute('data-exp', 'E1');
    await expect(page.getByTestId('scale-tokens')).toContainText('77,439');
    await expect(page.getByTestId('scale-cells')).toHaveAttribute('data-filled', '77');
    await scale.getByRole('radio', { name: /E1/ }).focus();
    await page.keyboard.press('ArrowDown');
    await expect(scale).toHaveAttribute('data-exp', 'E2');
    await expect(page.getByTestId('scale-tokens')).toContainText('Not completed');
    await expect(page.getByTestId('scale-cells')).toHaveAttribute('data-filled', '0');
    await expect(page.getByTestId('context-summary')).toContainText('1,885');
    // The experiment list names each experiment first and keeps E2 out of the comparison.
    await expect(page.locator('[data-experiment="E2"]')).toContainText('Could not be completed');
    await expect(page.locator('[data-experiment="E4"]')).toContainText('Ideal case, not automatic');
    await expect(page.getByTestId('outcome-legend')).toContainText('Partially correct');
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('model names in tables are not spaced out by tabular figures', async ({ page }) => {
    await page.goto('/experiments/');
    await ready(page);
    const cell = page.locator('td', { hasText: 'Gemini 3.8 Flash' }).first();
    await expect(cell).toBeVisible();
    expect(await cell.evaluate((el) => getComputedStyle(el).fontVariantNumeric)).not.toContain('tabular-nums');
  });
});

test.describe('results charts', () => {
  test('tooltips, the cost basis toggle, panels and the question grid respond to keyboard and filters', async ({ page, isMobile }) => {
    const errors = watchErrors(page);
    await page.goto('/results/');
    await ready(page);
    // A focused row shows its tooltip with the same figures.
    const row = page.locator('[data-chart="accuracy"] [data-row="E3"]');
    await row.focus();
    await expect(row.getByRole('tooltip')).toBeVisible();
    await expect(row.getByRole('tooltip')).toContainText('20 of 24');

    // Cost basis: the E1 point moves to its uncached cost.
    const e1 = page.locator('[data-testid="frontier"] [data-point="E1"]');
    const before = await e1.getAttribute('style');
    await page.getByTestId('cost-nocache').click();
    await expect(page.getByRole('button', { name: /E1 Entire report: 100% accuracy at \$0\.0632 per response/ })).toHaveCount(1);
    await expect.poll(() => e1.getAttribute('style')).not.toBe(before);
    await page.getByTestId('cost-cache').click();
    await expect(page.getByRole('button', { name: /E1 Entire report: 100% accuracy at \$0\.0350 per response/ })).toHaveCount(1);

    // Secondary metrics sit in closed panels that open from the keyboard.
    const panel = page.locator('#time-panel');
    await expect(panel).not.toHaveAttribute('open', '');
    await panel.locator(':scope > summary').focus();
    await page.keyboard.press('Enter');
    await expect(panel).toHaveAttribute('open', '');
    await expect(page.locator('[data-chart="latency-dist"] [data-row="E1"]')).toBeVisible();
    await expect(page.locator('[data-chart="latency-dist"] [data-row="E1"]')).toContainText('past');

    // The grid: arrow keys move between cells; E2 cells say completed or not, never right or wrong.
    const grid = page.getByTestId('question-grid');
    const first = grid.locator('td[tabindex="0"]').first();
    if (!isMobile) {
      await first.focus();
      await expect(first).toHaveAttribute('aria-label', /C01, E0/);
      await page.keyboard.press('ArrowRight');
      await expect(page.locator(':focus')).toHaveAttribute('aria-label', /C01, E1/);
      await page.keyboard.press('ArrowDown');
      await expect(page.locator(':focus')).toHaveAttribute('aria-label', /C02, E1/);
    }
    const e2cell = grid.locator('tr[data-qid="C01"] td').last();
    await expect(e2cell).toHaveAttribute('aria-label', /E2 Larger model: Attempt 1: returned an answer/);
    await expect(e2cell).not.toHaveAttribute('aria-label', /Correct/);

    // Filters change the detailed charts; reliability does not follow them.
    await page.getByTestId('filter-company').selectOption('nike');
    await expect(page.locator('[data-chart="tokens"] [data-row="E3"]')).toHaveCount(1);
    await expect(grid.locator('tbody tr')).toHaveCount(3);
    await expect(page.locator('[data-chart="reliability"] [data-exp="E2"]')).toContainText('1 of 24 tests');
    // E2's placeholder follows the filter as a completion count only: no Nike run of E2 returned an answer.
    const e2row = page.locator('[data-chart="accuracy-filtered"] [data-row="E2"]');
    await expect(e2row.locator('[data-placeholder]')).toContainText(`${runs.filter((x) => x.experiment_id === 'E2' && x.exec_status !== 'HTTP_ERROR' && ['N01', 'N02', 'N03'].includes(x.qid)).length} of 9 returned an answer`);
    await expect(e2row).not.toContainText('%');
    expect(errors, errors.join('\n')).toEqual([]);
  });
});

test.describe('architecture explorer', () => {
  test('opens the real artifact of each part and lights the hand-offs of a step', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/methodology/');
    await ready(page);
    const flow = page.getByTestId('workflow-flow');
    const inspector = page.getByTestId('arch-inspector');
    await flow.locator('[data-node="prompts"]').click();
    await expect(flow.locator('[data-node="prompts"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(inspector).toContainText('ANS_v2');
    await expect(inspector).toContainText('You are a financial analyst assistant. Answer ONLY from the provided CONTEXT.');
    await expect(inspector).toContainText('evidence[].quote');
    await expect(inspector).toContainText('JUDGE_v2');

    await flow.locator('[data-node="WF-C"]').click();
    await expect(inspector).toContainText('What the scoring system checks');
    await expect(inspector).toContainText('Failed to answer an answerable question');
    await expect(inspector).toContainText('Call Judge (Vertex AI)');

    await flow.locator('[data-node="rebuild"]').click();
    await expect(inspector).toContainText('python3 tools/build_final_results.py');
    await expect(inspector).toContainText('No network call is made and no model is called.');

    await flow.locator('[data-node="sheet"]').click();
    await expect(inspector).toContainText('259');

    // Step 3 sends the prompt and the schema to WF-B and the request to Vertex AI.
    await flow.getByRole('button', { name: /Ask the AI/ }).click();
    await expect(flow.locator('[data-edge="p-B"]')).toHaveAttribute('data-active', 'true');
    await expect(flow.locator('[data-edge="q-C"]')).toHaveAttribute('data-active', 'false');
    await expect(flow.locator('[data-beam="B-v"]')).toHaveAttribute('data-active', 'true');
    await expect(flow.locator('[data-node="prompts"]')).toHaveAttribute('data-active', 'true');
    expect(errors, errors.join('\n')).toEqual([]);
  });
});

test.describe('filing pages on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('a wide table scrolls inside its own box with a cue, not the page', async ({ page }) => {
    await page.goto('/filings/?q=N03');
    await ready(page);
    const wide = page.locator('[data-wide-table]').first();
    await wide.scrollIntoViewIfNeeded();
    await expect(wide.locator('.table-scroll')).toHaveAttribute('data-over', 'true');
    await expect(wide.locator('.table-scroll-cue')).toBeVisible();
    await expect(wide.locator('.table-scroll-cue')).toContainText('8 columns');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    const box = wide.locator('.table-scroll-box');
    expect(await box.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  });
});

test('home: the covers of the two saved reports hang beside the filing sizes, not behind them', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const section = page.locator('#data');
  await expect(section.locator('figure picture')).toHaveAttribute('data-photo', 'report-covers');
  // No photograph is positioned behind the text any more.
  await expect(section.locator('.absolute picture')).toHaveCount(0);
});

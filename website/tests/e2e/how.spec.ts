import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { ready, watchErrors } from './helpers';

// The "How it works" page (/methodology): the project steps, the three workflow cards, the seven-step pipeline,
// the nine-step RAG walkthrough on every question, the C03 / N02
// contrast and the outcome classes. Figures are read from the data files, not typed in.
const metrics = JSON.parse(readFileSync(new URL('../../src/data/metrics.json', import.meta.url), 'utf8'));

test.describe('how it works', () => {
  test('pipeline, RAG walkthrough and outcomes', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/methodology/');
    await ready(page);
    await expect(page.locator('h1')).toHaveText('How we built the benchmark');

    // The whole project, step by step: 12 steps in order, from planning to publishing.
    const proj = page.getByTestId('project-steps');
    await expect(proj.locator('> li')).toHaveCount(12);
    await expect(proj.locator('> li').first()).toContainText('Plan the study');
    await expect(proj).toContainText('Download the two annual reports');
    await expect(proj).toContainText('Build WF-A');
    await expect(proj).toContainText(`${metrics.counts.planned_runs} planned tests`);
    await expect(page.getByRole('link', { name: 'docs/HOW_WE_DID_IT.md' })).toHaveAttribute('href', /HOW_WE_DID_IT\.md$/);

    // Seven steps, chosen by button or arrow key.
    const pipe = page.getByTestId('pipeline-overview');
    await pipe.scrollIntoViewIfNeeded();
    await pipe.getByRole('button', { name: /Check answers/ }).click();
    await expect(pipe).toHaveAttribute('data-step', '6');
    await expect(page.getByTestId('pipeline-detail')).toContainText('WF-C');
    // WebKit does not focus a clicked button, so focus it before using the keyboard.
    await pipe.getByRole('button', { name: /Check answers/ }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(pipe).toHaveAttribute('data-step', '7');

    // RAG, step by step: nine steps, any of the eight questions, real scores and the C03 miss.
    const rag = page.getByTestId('rag-walkthrough');
    await rag.scrollIntoViewIfNeeded();
    await expect(rag).toHaveAttribute('data-qid', 'C01');
    await expect(rag.getByTestId('rag-questions').getByRole('button')).toHaveCount(Object.keys(metrics.retrieval).length);
    await rag.getByRole('button', { name: 'Next step' }).click();
    const [costco] = String(metrics.retrieval.C01.chunks_indexed).split(';').map((p: string) => p.split(':')[1]);
    await expect(rag).toContainText(`${costco} Costco chunks`);
    // Step 6 lists the real top 8 with their saved scores; a click shows the chunk's text.
    await rag.getByRole('button', { name: /^6/ }).click();
    await expect(rag).toHaveAttribute('data-step', '6');
    for (const c of metrics.retrieval.C01.chunks) {
      await expect(rag.getByTestId('rag-ranked')).toContainText(c.id);
      await expect(rag.getByTestId('rag-ranked')).toContainText(c.score.toFixed(4));
    }
    await rag.getByTestId('rag-chunk-button').nth(3).click();
    await expect(rag.getByTestId('rag-chunk-text')).toContainText('303,154');
    // Switch to C03 and go to the last step: the segment table was not retrieved.
    await rag.getByRole('button', { name: /^C03/ }).click();
    await expect(rag).toHaveAttribute('data-qid', 'C03');
    await rag.getByRole('button', { name: /^9/ }).click();
    await expect(rag).toHaveAttribute('data-step', '9');
    await expect(rag).toContainText('Not retrieved');
    await expect(rag).toContainText('219,823');
    await expect(rag.locator('[data-outcome="FALSE_ABSTAIN"]')).toHaveCount(3);
    // X01 needs both reports, so it keeps 8 chunks from each.
    await rag.getByRole('button', { name: /^X01/ }).click();
    await rag.getByRole('button', { name: /^7/ }).click();
    await expect(rag).toContainText(`gets ${metrics.retrieval.X01.chunks.length}`);

    // N02 is a labelling slip, shown apart from the search miss.
    await expect(page.locator('#rag')).toContainText('The search worked; one label slipped');
    await expect(page.locator('#rag [data-outcome="PARTIAL"]')).toHaveCount(1);

    // Outcome classes: confident error shown as zero, partial answers counted separately.
    const classes = page.getByTestId('outcome-classes');
    await expect(classes.locator('[data-outcome-class]')).toHaveCount(6);
    await expect(classes.locator('[data-outcome-class="CONFIDENT_ERROR"]')).toContainText('None occurred');
    await expect(classes.locator('[data-outcome-class="CONFIDENT_ERROR"]')).toContainText('counted separately');
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('how we ran it: three workflow cards with their real settings', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/methodology/');
    await ready(page);
    const run = page.getByTestId('run-workflows');
    await run.scrollIntoViewIfNeeded();
    for (const id of ['WF-A', 'WF-B', 'WF-C']) await expect(run.getByTestId(`run-card-${id}`)).toBeVisible();
    // Preview against real run.
    const mode = run.getByTestId('run-mode');
    await expect(mode).toHaveAttribute('data-mode', 'preview');
    await expect(mode).toContainText(`${metrics.counts.planned_runs} runs`);
    await mode.getByRole('button', { name: 'dry_run = false' }).click();
    await expect(mode).toHaveAttribute('data-mode', 'real');
    await expect(mode).toContainText('max_model_calls');
    // Settings come from the exported workflow files.
    await run.getByTestId('run-settings-WF-A').click();
    await expect(run.getByTestId('run-settings-WF-A')).toHaveAttribute('aria-expanded', 'true');
    await expect(run.getByTestId('run-settings-panel')).toContainText('text-embedding-005');
    await expect(run.getByTestId('run-settings-panel')).toContainText('chunk_overlap');
    await run.getByTestId('run-settings-WF-C').click();
    await expect(run.getByTestId('run-settings-panel')).toContainText('max_judge_calls');
    await expect(page.locator('body')).not.toContainText('YOUR_GCP_PROJECT_ID');
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('the data packet can be paused and replayed', async ({ page }) => {
    await page.goto('/methodology/');
    await ready(page);
    const flow = page.getByTestId('workflow-flow');
    await flow.scrollIntoViewIfNeeded();
    await expect(flow.getByTestId('flow-packet')).toHaveCount(1);
    await flow.getByTestId('flow-auto').click();
    await expect(flow.getByTestId('flow-auto')).toHaveAccessibleName('Play the walkthrough');
    await flow.getByTestId('flow-replay').click();
    await expect(flow.getByTestId('flow-auto')).toHaveAccessibleName('Pause the walkthrough');
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 } });
    test('has no sideways scroll', async ({ page }) => {
      await page.goto('/methodology/');
      await ready(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('nothing plays by itself and steps still work', async ({ page }) => {
      await page.goto('/methodology/');
      await ready(page);
      await expect(page.getByTestId('pipeline-play')).toHaveCount(0);
      await expect(page.getByTestId('rag-play')).toHaveCount(0);
      await expect(page.getByTestId('flow-packet')).toHaveCount(0);
      const pipe = page.getByTestId('pipeline-overview');
      await pipe.scrollIntoViewIfNeeded();
      await page.waitForTimeout(3800);
      await expect(pipe).toHaveAttribute('data-step', '1');
      await page.getByTestId('rag-walkthrough').getByRole('button', { name: 'Next step' }).click();
      await expect(page.getByTestId('rag-walkthrough')).toHaveAttribute('data-step', '2');
      await expect(page.getByTestId('rag-walkthrough')).toHaveAttribute('data-qid', 'C01');
    });
  });
});

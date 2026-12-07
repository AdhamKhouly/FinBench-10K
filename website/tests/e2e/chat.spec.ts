import { expect, test } from '@playwright/test';
import { ready, watchErrors } from './helpers';

// The chat assistant. The language-model path is always mocked here: these tests never reach OpenRouter.
test.describe('chat assistant', () => {
  test('answers a data question from the deterministic layer without calling the API', async ({ page }) => {
    const errors = watchErrors(page);
    let apiCalls = 0;
    await page.route('**/api/chat/**', (r) => { apiCalls += 1; return r.fulfill({ json: { source: 'error', text: 'should not be called' } }); });
    await page.goto('/results/');
    await ready(page);
    await page.getByTestId('chat-open').click();
    const panel = page.getByRole('dialog', { name: 'Ask about the study' });
    await expect(panel).toBeVisible();
    await panel.getByRole('button', { name: 'How accurate was RAG?' }).click();
    const reply = panel.locator('[data-source="data"]').last();
    await expect(reply).toContainText('From the study data');
    await expect(reply).toContainText('20 of 24 correct (83.3%)');
    expect(apiCalls).toBe(0);
    expect(errors).toEqual([]);
  });

  test('typed questions about the eight questions get the answer key value', async ({ page }) => {
    await page.goto('/');
    await ready(page);
    await page.getByTestId('chat-open').click();
    const input = page.getByLabel('Your question');
    await input.fill("What was Costco's total revenue?");
    await input.press('Enter');
    await expect(page.locator('[data-source="data"]').last()).toContainText('$303,154 million');
  });

  test('sends unmatched questions to the API and labels the AI answer', async ({ page }) => {
    await page.route('**/api/chat/**', (r) =>
      r.fulfill({ json: { source: 'ai', text: 'Chunks overlap so a table is not cut in half.', model: 'test/model' } }));
    await page.goto('/methodology/');
    await ready(page);
    await page.getByTestId('chat-open').click();
    const input = page.getByLabel('Your question');
    await input.fill('Explain overlap like I am five');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    const reply = page.locator('[data-source="ai"]').last();
    await expect(reply).toContainText('AI answer, figures checked');
    await expect(reply).toContainText('test/model');
    await expect(reply).toContainText('table is not cut in half');
  });

  test('refuses investment advice locally', async ({ page }) => {
    await page.goto('/');
    await ready(page);
    await page.getByTestId('chat-open').click();
    const input = page.getByLabel('Your question');
    await input.fill('Should I buy Nike stock?');
    await input.press('Enter');
    await expect(page.locator('[data-source="refused"]').last()).toContainText("can't give investment advice");
  });

  test('closes with Escape and returns focus to the button', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard check on desktop');
    await page.goto('/');
    await ready(page);
    await page.getByTestId('chat-open').click();
    await expect(page.getByTestId('chat-panel')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('chat-panel')).toHaveCount(0);
    await expect(page.getByTestId('chat-open')).toBeFocused();
  });

  test('is not shown on the presentation', async ({ page }) => {
    await page.goto('/presentation/');
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('chat-open')).toHaveCount(0);
  });
});

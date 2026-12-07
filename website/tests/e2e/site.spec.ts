import { expect, test } from '@playwright/test';
import { ROUTES, ready, watchErrors } from './helpers';

test.describe('routes', () => {
  for (const route of ROUTES) {
    test(`${route} loads without console errors`, async ({ page }) => {
      const errors = watchErrors(page);
      const res = await page.goto(route);
      expect(res?.status()).toBe(200);
      await ready(page);
      await expect(page).toHaveTitle(/FinBench-10K/);
      await expect(page.locator('main h1')).toHaveCount(1);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(600);
      expect(errors, errors.join('\n')).toEqual([]);
    });
  }

  test('no page scrolls sideways', async ({ page }) => {
    for (const route of ROUTES) {
      await page.goto(route);
      await ready(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${route} overflows by ${overflow}px`).toBeLessThanOrEqual(1);
    }
  });
});

test('navigation reaches every page', async ({ page, isMobile }) => {
  await page.goto('/');
  await ready(page);
  for (const [label, path, heading] of [
    ['Our Data', '/filings/', /Two annual reports and eight questions/],
    ['Experiments', '/experiments/', /Five experiments/],
    ['Results', '/results/', /What did we find\?/],
    ['How It Works', '/methodology/', /How we built the benchmark/],
    ['Presentation', '/presentation/', /Presentation/],
    ['Project Files', '/resources/', /Our report, our data/],
    ['Overview', '/', /Can AI reliably answer financial questions\?/],
  ] as const) {
    if (isMobile) {
      await page.getByRole('button', { name: 'Menu' }).click();
      await page.getByRole('navigation', { name: 'Primary, mobile' }).getByRole('link', { name: label, exact: true }).click();
    } else {
      await page.getByRole('navigation', { name: 'Primary', exact: true }).getByRole('link', { name: label, exact: true }).click();
    }
    await expect(page).toHaveURL(new RegExp(`${path.replace(/\//g, '\\/')}$`));
    await expect(page.locator('main h1')).toHaveText(heading);
  }
});

test('skip link is the first focus stop and has landmarks', async ({ page, browserName, isMobile }) => {
  test.skip(browserName === 'webkit' || isMobile, 'Tab does not move focus to links by default in WebKit; touch devices have no Tab key');
  await page.goto('/');
  await ready(page);
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveText('Skip to content');
  await expect(page.getByRole('banner')).toBeVisible();
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.getByRole('contentinfo')).toBeVisible();
});

test('home shows the headline figures from metrics.json', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await expect(page.getByTestId('headline-E0')).toHaveText('12.5%');
  await expect(page.getByTestId('headline-E1')).toHaveText('100%');
  await expect(page.getByTestId('headline-E3')).toHaveText('83.3%');
  await expect(page.getByTestId('headline-E4')).toHaveText('100%');
  await expect(page.getByTestId('e2-note')).toContainText('The larger model (E2) was not completed');
  await expect(page.getByTestId('counts')).toContainText(/104\s*planned tests/);
  await expect(page.getByTestId('test-grid').locator('[data-cell="failed"]')).toHaveCount(23);
  await expect(page.getByTestId('test-grid').locator('[data-cell]')).toHaveCount(104);
  await expect(page.locator('[data-needle]')).toContainText('303,154');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('home renders the static pipeline drawing and no WebGL canvas', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await ready(page);
    await expect(page.getByTestId('pipeline-reduced')).toBeVisible();
    await expect(page.getByTestId('pipeline-static')).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(page.getByTestId('pipeline-reduced').getByRole('listitem')).toHaveCount(6);
    expect(errors).toEqual([]);
  });
});

test('with motion allowed, home shows the 3D scene or falls back to the drawing', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await ready(page);
  await page.locator('#pipeline').scrollIntoViewIfNeeded();
  const webgl = await page.evaluate(() => {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  });
  if (webgl) await expect(page.locator('#pipeline canvas')).toBeVisible();
  else await expect(page.getByTestId('pipeline-static')).toBeVisible();
  test.info().annotations.push({ type: 'webgl', description: String(webgl) });
  expect(errors, errors.join('\n')).toEqual([]);
});

test('internal links, downloads, audio and metadata files return 200', async ({ page, request }) => {
  const urls = new Set<string>(['/og.png', '/sitemap.xml', '/robots.txt', '/icon.svg']);
  for (const route of ROUTES) {
    await page.goto(route);
    await ready(page);
    for (const href of await page.locator('a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''))) {
      if (href.startsWith('/')) urls.add(href.split('#')[0] ?? href);
    }
    for (const src of await page.locator('img[src], audio[src], track[src]').evaluateAll((els) => els.map((e) => e.getAttribute('src') ?? ''))) {
      if (src.startsWith('/')) urls.add(src);
    }
  }
  const downloads = [...urls].filter((u) => u.startsWith('/downloads/'));
  expect(downloads.length, 'download links found').toBeGreaterThan(0);
  for (const u of urls) {
    const res = await request.get(u);
    expect(res.status(), u).toBe(200);
  }
  test.info().annotations.push({ type: 'checked', description: `${urls.size} URLs, ${downloads.length} downloads` });
});

test('no forbidden strings in any page', async ({ page }) => {
  for (const route of ROUTES) {
    await page.goto(route);
    const html = await page.content();
    expect(html, route).not.toMatch(/docs\.google\.com|spreadsheets\/d\//i);
    expect(html, route).not.toMatch(/[\w.+-]+@[\w-]+\.(com|edu|org|net)\b/i);
    expect(html, route).not.toMatch(/\b[\w-]+\.edu\b/i);
  }
});

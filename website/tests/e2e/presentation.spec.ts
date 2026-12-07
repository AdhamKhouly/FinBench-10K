import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { ready, watchErrors } from './helpers';

interface Entry { slide: number; audio: string | null; cues: { text: string }[] }
const narration = JSON.parse(readFileSync(new URL('../../src/data/narration.json', import.meta.url), 'utf8')) as Entry[];
const deck = JSON.parse(readFileSync(new URL('../../src/data/deck.json', import.meta.url), 'utf8')) as { slides: { n: number; title: string; chapter: string; appendix?: boolean }[] };
const N = deck.slides.length;
/** Narrated slides come first; backup slides for questions follow, without narration. */
const MAIN = deck.slides.filter((s) => !s.appendix).length;
const hasAudio = narration.length > 0 && narration.every((e) => e.audio);

const stage = (page: Page) => page.getByTestId('stage');
const audioState = (page: Page) =>
  page.getByTestId('audio').evaluate((a: HTMLAudioElement) => ({ paused: a.paused, t: a.currentTime, d: a.duration, src: a.currentSrc, ready: a.readyState, rate: a.playbackRate, muted: a.muted }));

async function open(page: Page, query = '') {
  await page.goto(`/presentation/${query}`);
  await ready(page);
  await expect(page.getByTestId('next')).toBeVisible();
  // Wait until the client has taken over (the URL-driven player has mounted).
  await expect(page.getByTestId('player')).toHaveAttribute('data-ready', 'true');
}

test.describe('presentation', () => {
  test('there are slides to show; every main slide has narration, captions and a transcript, and backup slides have none', () => {
    expect(N).toBeGreaterThan(0);
    expect(MAIN).toBeGreaterThan(0);
    expect(deck.slides.slice(0, MAIN).every((s) => !s.appendix)).toBe(true);
    expect(deck.slides.slice(MAIN).every((s) => s.appendix)).toBe(true);
    for (const sl of deck.slides.slice(MAIN)) expect(narration.find((x) => x.slide === sl.n), `backup slide ${sl.n}`).toBeUndefined();
    for (const sl of deck.slides.slice(0, MAIN)) {
      const e = narration.find((x) => x.slide === sl.n) as (Entry & { transcript?: string }) | undefined;
      expect(e, `slide ${sl.n} narration entry`).toBeTruthy();
      expect(e!.cues.length, `slide ${sl.n} captions`).toBeGreaterThan(0);
      expect((e!.transcript ?? '').length, `slide ${sl.n} transcript`).toBeGreaterThan(0);
    }
    expect(narration.length).toBe(MAIN);
  });

  test('next, previous, counter, progress and thumbnails', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    await expect(page.getByTestId('counter')).toHaveText(`1 / ${N}`);
    await expect(page.getByTestId('prev')).toBeDisabled();
    await expect(stage(page)).toContainText(deck.slides[0]!.title);
    await page.getByTestId('next').click();
    await expect(page.getByTestId('counter')).toHaveText(`2 / ${N}`);
    await expect(stage(page)).toHaveAttribute('data-slide', '2');
    await expect(page.getByTestId('deck-progress')).toHaveAttribute('aria-valuenow', '2');
    await expect(page).toHaveURL(/slide=2/);
    await page.getByTestId('prev').click();
    await expect(page.getByTestId('counter')).toHaveText(`1 / ${N}`);
    await page.getByTestId('thumbs').getByRole('button', { name: /^Slide 5 / }).click();
    await expect(stage(page)).toHaveAttribute('data-slide', '5');
    await page.getByRole('navigation', { name: 'Chapters' }).getByRole('button', { name: 'Results' }).click();
    await expect(stage(page)).toContainText(deck.slides.find((s) => s.chapter === 'Results')?.title ?? '');
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('keyboard control', async ({ page, isMobile }) => {
    test.skip(isMobile, 'no hardware keyboard on the mobile projects');
    await open(page);
    const counter = page.getByTestId('counter');
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('ArrowRight');
    await expect(counter).toHaveText(`2 / ${N}`);
    await page.keyboard.press('PageDown');
    await expect(counter).toHaveText(`3 / ${N}`);
    await page.keyboard.press('Space');
    await expect(counter).toHaveText(`4 / ${N}`);
    await page.keyboard.press('ArrowLeft');
    await expect(counter).toHaveText(`3 / ${N}`);
    await page.keyboard.press('PageUp');
    await expect(counter).toHaveText(`2 / ${N}`);
    await page.keyboard.press('End');
    await expect(counter).toHaveText(`${N} / ${N}`);
    await expect(page.getByTestId('next')).toBeDisabled();
    await page.keyboard.press('Home');
    await expect(counter).toHaveText(`1 / ${N}`);
    await page.keyboard.press('t');
    await expect(page.getByTestId('transcript')).toBeVisible();
    await page.keyboard.press('t');
    await expect(page.getByTestId('transcript')).toHaveCount(0);
    await page.keyboard.press('c');
    await expect(page.getByTestId('caption')).toBeVisible();
    await page.keyboard.press('n');
    await expect(page.getByTestId('presenter')).toContainText('Speaker notes');
    await page.keyboard.press('m');
    await expect(page.getByTestId('mute')).toHaveAttribute('aria-pressed', 'true');
    expect((await audioState(page)).muted).toBe(true);
  });

  test('deep link opens the requested slide', async ({ page }) => {
    await open(page, '?slide=7');
    await expect(page.getByTestId('counter')).toHaveText(`7 / ${N}`);
    await expect(stage(page)).toContainText(deck.slides[6]!.title);
  });

  test('touch swipe changes slide', async ({ page, isMobile, browserName }) => {
    test.skip(!isMobile, 'touch projects only');
    await open(page);
    const box = (await stage(page).boundingBox())!;
    const fire = (type: string, x: number) =>
      stage(page).evaluate(
        (el, a) => {
          // Touch objects cannot be constructed in every engine, so a plain event carries the touch lists.
          const t = { identifier: 1, target: el, clientX: a.x, clientY: a.y };
          const ev = new Event(a.type, { bubbles: true, cancelable: true });
          Object.defineProperty(ev, 'touches', { value: a.type === 'touchend' ? [] : [t] });
          Object.defineProperty(ev, 'changedTouches', { value: [t] });
          el.dispatchEvent(ev);
        },
        { type, x, y: box.y + box.height / 2 },
      );
    test.info().annotations.push({ type: 'engine', description: browserName });
    await fire('touchstart', box.x + box.width * 0.8);
    await fire('touchend', box.x + box.width * 0.2);
    await expect(page.getByTestId('counter')).toHaveText(`2 / ${N}`);
    await fire('touchstart', box.x + box.width * 0.2);
    await fire('touchend', box.x + box.width * 0.8);
    await expect(page.getByTestId('counter')).toHaveText(`1 / ${N}`);
  });

  test('fullscreen button and presenter view', async ({ page }) => {
    await open(page);
    await page.getByTestId('fullscreen').click();
    await expect(page.getByTestId('player')).toHaveAttribute('data-full', 'true');
    await expect(stage(page)).toBeVisible();
    await page.getByTestId('next').click();
    await expect(page.getByTestId('counter')).toHaveText(`2 / ${N}`);
    await page.getByTestId('fullscreen').click();
    await expect(page.getByTestId('player')).toHaveAttribute('data-full', 'false');
    await page.getByTestId('presenter-toggle').click();
    await expect(page.getByTestId('presenter')).toContainText('Next');
  });

  test('transcript panel shows the narration text', async ({ page }) => {
    await open(page);
    await page.getByTestId('transcript-toggle').click();
    const first = narration[0]?.cues[0]?.text;
    test.skip(!first, 'no transcript synced');
    await expect(page.getByTestId('transcript')).toContainText(first!);
  });

  test('audio does not start by itself', async ({ page }) => {
    test.skip(!hasAudio, 'narration audio not present at build time');
    await open(page);
    await page.waitForTimeout(1200);
    const s = await audioState(page);
    expect(s.paused).toBe(true);
    expect(s.t).toBe(0);
    await page.getByTestId('next').click();
    await page.waitForTimeout(800);
    expect((await audioState(page)).paused).toBe(true);
  });

  test('every slide: audio loads, plays after a click, and stops on slide change', async ({ page }) => {
    test.skip(!hasAudio, 'narration audio not present at build time');
    test.setTimeout(240_000);
    const errors = watchErrors(page);
    await open(page);
    await expect(page.locator('audio')).toHaveCount(1);
    for (let i = 1; i <= MAIN; i++) {
      await expect(stage(page)).toHaveAttribute('data-slide', String(i));
      const expected = narration.find((e) => e.slide === i)!.audio!;
      await expect.poll(async () => (await audioState(page)).src, { message: `slide ${i} src` }).toContain(expected);
      await expect.poll(async () => (await audioState(page)).d, { message: `slide ${i} duration` }).toBeGreaterThan(1);
      expect((await audioState(page)).paused, `slide ${i} silent before click`).toBe(true);
      await page.getByTestId('play').click();
      await expect.poll(async () => (await audioState(page)).t, { message: `slide ${i} currentTime advances`, timeout: 15_000 }).toBeGreaterThan(0.25);
      expect((await audioState(page)).paused).toBe(false);
      await expect(page.getByTestId('play')).toHaveText('Pause');
      await page.getByTestId('next').click();
      await expect(stage(page)).toHaveAttribute('data-slide', String(i + 1));
      const after = await audioState(page);
      expect(after.paused, `slide ${i} narration stopped on slide change`).toBe(true);
      if (i < MAIN) await expect(page.getByTestId('play')).toHaveText('Play');
    }
    // The first backup slide: no narration, and it says so.
    if (MAIN < N) {
      await expect(stage(page)).toHaveAttribute('data-appendix', 'true');
      await expect(page.getByTestId('no-audio')).toContainText('Backup slide');
      await expect(page.getByTestId('play')).toHaveCount(0);
    }
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('captions follow the narration; restart, speed and seek work', async ({ page }) => {
    test.skip(!hasAudio, 'narration audio not present at build time');
    await open(page);
    await page.getByTestId('captions-toggle').click();
    await expect(page.getByTestId('caption')).toContainText('Press play');
    await page.getByTestId('speed').selectOption('1.5');
    await page.getByTestId('play').click();
    const first = narration[0]!.cues[0]!.text;
    await expect(page.getByTestId('caption')).toContainText(first, { timeout: 15_000 });
    expect((await audioState(page)).rate).toBe(1.5);
    await page.getByTestId('play').click();
    await expect.poll(async () => (await audioState(page)).paused).toBe(true);
    await page.getByTestId('seek').fill('10');
    await expect.poll(async () => (await audioState(page)).t).toBeGreaterThan(9);
    await page.getByTestId('restart').click();
    await expect.poll(async () => (await audioState(page)).t).toBeLessThan(0.5);
    await page.getByTestId('captions-toggle').click();
    await expect(page.getByTestId('caption')).toHaveCount(0);
  });

  test('continuous play stops at the last narrated slide and never enters the backup slides', async ({ page }) => {
    test.skip(!hasAudio || MAIN >= N, 'needs narration and backup slides');
    await open(page, `?slide=${MAIN}`);
    await page.getByTestId('continuous').click();
    await page.getByTestId('play').click();
    await expect.poll(async () => (await audioState(page)).t, { timeout: 15_000 }).toBeGreaterThan(0.2);
    await page.getByTestId('audio').evaluate((a: HTMLAudioElement) => {
      a.currentTime = Math.max(0, a.duration - 0.6);
    });
    await expect.poll(async () => (await audioState(page)).paused, { timeout: 20_000 }).toBe(true);
    await page.waitForTimeout(1200);
    await expect(stage(page)).toHaveAttribute('data-slide', String(MAIN));
  });

  test('continuous play advances to the next slide and keeps a single clip playing', async ({ page }) => {
    test.skip(!hasAudio, 'narration audio not present at build time');
    await open(page);
    await page.getByTestId('continuous').click();
    await page.getByTestId('play').click();
    await expect.poll(async () => (await audioState(page)).t, { timeout: 15_000 }).toBeGreaterThan(0.2);
    // Jump close to the end of the clip instead of waiting half a minute.
    await page.getByTestId('audio').evaluate((a: HTMLAudioElement) => {
      a.currentTime = Math.max(0, a.duration - 0.6);
    });
    await expect(stage(page)).toHaveAttribute('data-slide', '2', { timeout: 20_000 });
    await expect.poll(async () => (await audioState(page)).src).toContain(narration.find((e) => e.slide === 2)!.audio!);
    await expect.poll(async () => (await audioState(page)).t, { timeout: 15_000 }).toBeGreaterThan(0.2);
    expect((await audioState(page)).paused).toBe(false);
    await expect(page.locator('audio')).toHaveCount(1);
  });
});

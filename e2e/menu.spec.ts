import { test, expect, type Page } from '@playwright/test';
import { graduate, startGame } from './helpers';

async function withSavedGame(page: Page) {
  await page.goto('/?seed=1&fast=1');
  await page.waitForSelector('body[data-ready="1"]');
  const hand = page.locator('#a11y-hand');
  await expect(hand.locator('button:not([disabled])').first()).toBeAttached({ timeout: 30_000 });
  const pond = Number(await hand.getAttribute('data-pond'));
  await hand.locator('button:not([disabled])').last().evaluate((b: HTMLButtonElement) => b.click());
  await expect.poll(async () => Number(await hand.getAttribute('data-pond'))).toBe(pond + 1);
  await page.waitForTimeout(300);
  await page.goto('/');
  await page.waitForSelector('body[data-ready="1"]');
}

test('the home screen groups Play, Learn and Lookup', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-choice="lessons"]')).toBeVisible();
  await expect(page.locator('.menu-group h3')).toHaveText(['Play', 'Learn', 'Lookup']);
  const learn = page.locator('.menu-group').nth(1), look = page.locator('.menu-group').nth(2);
  await expect(learn.locator('[data-choice="lessons"]')).toBeVisible();
  await expect(learn.locator('[data-choice="school"]')).toHaveText(/Scoring school/);
  await expect(look.locator('[data-choice="yaku"]')).toBeVisible();
  await expect(look.locator('[data-choice="calculator"]')).toBeVisible();
  await expect(page.locator('[aria-label="Options"]')).toBeVisible();
});

for (const [w, h] of [[667, 375], [932, 430]]) {
  test(`the home screen fits without scrolling, with Continue (${w}x${h})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await withSavedGame(page);
    await expect(page.locator('[data-choice="continue"]')).toBeVisible();
    for (const b of await page.locator('.menu button').all()) {
      const r = (await b.boundingBox())!;
      expect(r.x).toBeGreaterThanOrEqual(0); expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width).toBeLessThanOrEqual(w); expect(r.y + r.height).toBeLessThanOrEqual(h);
    }
    const scroll = await page.locator('.menu-panel').evaluate(el => el.scrollHeight - el.clientHeight);
    expect(scroll).toBeLessThanOrEqual(0);
  });
}

test('home group titles are centered over their buttons, and Lookup is one word', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.menu-group h3').nth(2)).toHaveText('Lookup');
  for (let i = 0; i < 3; i++) {
    const group = page.locator('.menu-group').nth(i);
    const h = (await group.locator('h3').boundingBox())!, btn = (await group.locator('.btn').first().boundingBox())!;
    const text = await group.locator('h3').evaluate(e => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return b.left + b.width / 2; });
    expect(Math.abs(text - (btn.x + btn.width / 2))).toBeLessThan(3);
    void h;
  }
});

test('tiles tumble behind the home menu, stay behind the buttons, and stop when you leave', async ({ page }) => {
  await page.goto('/');
  const tiles = page.locator('.overlay.menu canvas.menu-tiles');
  await expect(tiles).toHaveCount(1);
  await expect(tiles).toHaveAttribute('aria-hidden', 'true');
  await page.click('[data-choice="yaku"]');                 // the panel is on top and takes the tap
  await expect(page.locator('canvas.menu-tiles')).toHaveCount(0);
});

test('no tumbling tiles in test mode', async ({ page }) => {
  await page.goto('/?fast=1');
  await expect(page.locator('[data-choice="new"]')).toBeVisible();
  await expect(page.locator('canvas.menu-tiles')).toHaveCount(0);
});

test('a new game opens with the shuffle that builds the walls, then the deal', async ({ page }) => {
  test.setTimeout(60000);
  await graduate(page);
  await page.goto('/');
  await startGame(page);
  await expect(page.locator('canvas.shuffle-3d')).toHaveCount(1, { timeout: 5000 });
  await expect(page.locator('canvas.shuffle-3d')).toHaveCount(0, { timeout: 10000 });
  await expect(page.locator('#a11y-hand')).toHaveAttribute('data-count', /^(13|14)$/, { timeout: 15000 });
});

test('turning the phone during the opening shuffle ends it right away instead of leaving it out of place', async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 844, height: 390 });
  await graduate(page);
  await page.goto('/');
  await startGame(page);
  await expect(page.locator('canvas.shuffle-3d')).toHaveCount(1, { timeout: 5000 });
  await page.setViewportSize({ width: 740, height: 360 });
  await expect(page.locator('canvas.shuffle-3d')).toHaveCount(0, { timeout: 1200 });
  await expect(page.locator('#a11y-hand')).toHaveAttribute('data-count', /^(13|14)$/, { timeout: 15000 });
});

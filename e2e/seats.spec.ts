import { test, expect, type Page } from '@playwright/test';
import { graduate } from './helpers';

// These tests turn the teaching off or seat stronger players: open the whole road first.
test.beforeEach(async ({ page }) => { await graduate(page); });

const seated = (page: Page) => page.locator('.seats .seat[data-id]').evaluateAll(els => els.map(e => (e as HTMLElement).dataset.id));

test('New game opens the seat screen with twelve cards and a ready table', async ({ page }) => {
  await page.goto('/?fast=1');
  await page.click('[data-choice="new"]');
  await expect(page.locator('.seats .card')).toHaveCount(12);
  await expect(page.locator('.seats .card .radar')).toHaveCount(12);
  await expect(page.locator('.seats [data-play]')).toBeEnabled();
  const ids = await seated(page);
  expect(ids).toHaveLength(3);
  for (const id of ids) expect(['enzo', 'martina', 'paolo', 'giulia']).toContain(id);
});

test('a character can only sit once; Play needs three', async ({ page }) => {
  await page.goto('/?fast=1');
  await page.click('[data-choice="new"]');
  for (let i = 0; i < 3; i++) await page.locator('.seats .seat [data-remove]').first().click();
  await expect(page.locator('.seats [data-play]')).toBeDisabled();
  await page.locator('.seats .card[data-id="enzo"]').click();
  await page.locator('.seats .card[data-id="enzo"]').click();
  expect(await seated(page)).toEqual(['enzo']);
  await expect(page.locator('.seats [data-play]')).toBeDisabled();
  await page.locator('.seats .card[data-id="rita"]').click();
  await page.locator('.seats .card[data-id="parigi"]').click();
  await expect(page.locator('.seats [data-play]')).toBeEnabled();
  await page.locator('.seats .card[data-id="lorenzo"]').click();
  expect((await seated(page)).sort()).toEqual(['enzo', 'parigi', 'rita']);
});

test('the dice fill a random table of three different players', async ({ page }) => {
  await page.goto('/?fast=1');
  await page.click('[data-choice="new"]');
  await page.locator('.seats .seat [data-remove]').first().click();
  await page.locator('.seats [data-dice]').click();
  const ids = await seated(page);
  expect(new Set(ids).size).toBe(3);
  await expect(page.locator('.seats [data-play]')).toBeEnabled();
});

test('the chosen table plays, and is remembered next time', async ({ page }) => {
  await page.goto('/?fast=1');
  await page.click('[data-choice="new"]');
  for (let i = 0; i < 3; i++) await page.locator('.seats .seat [data-remove]').first().click();
  for (const id of ['lorenzo', 'bianca', 'parigi']) await page.locator(`.seats .card[data-id="${id}"]`).click();
  await page.locator('.seats [data-play]').click();
  for (const n of ['Lorenzo', 'Bianca', 'Parigi']) await expect(page.locator('.opp-label', { hasText: n })).toHaveCount(1, { timeout: 20000 });
  await page.goto('/?fast=1');
  await page.click('[data-choice="new"]');
  expect(await seated(page)).toEqual(['lorenzo', 'bianca', 'parigi']);
});

test('Back returns home without starting a game', async ({ page }) => {
  await page.goto('/?fast=1');
  await page.click('[data-choice="new"]');
  await page.locator('.seats [data-back]').click();
  await expect(page.locator('[data-choice="new"]')).toBeVisible();
});

test('fits a small landscape phone (667x375)', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto('/?fast=1');
  await page.click('[data-choice="new"]');
  const buttons = page.locator('.seats .table-side button:visible, .seats .seats-foot button:visible');
  await buttons.first().waitFor();          // the seat screen opens after the tap; count only once it's there (this raced before)
  const n = await buttons.count();
  expect(n).toBeGreaterThan(4);
  for (let i = 0; i < n; i++) {
    const ok = await buttons.nth(i).evaluate(b => {
      const r = b.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!top && (top === b || b.contains(top)) && r.bottom <= window.innerHeight && r.right <= window.innerWidth;
    });
    expect(ok).toBe(true);
  }
  // the first card is fully readable without scrolling sideways
  const card = await page.locator('.seats .card').first().boundingBox();
  expect(card!.width).toBeGreaterThan(120);
});

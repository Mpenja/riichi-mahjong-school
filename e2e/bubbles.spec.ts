import { test, expect, type Page } from '@playwright/test';

// In the opponentRiichi preset the dealer, Enzo (seat 1, on your right), declares riichi on his first discard.
const ENZO_RIICHI = ['Riichi! What could go wrong?', 'Riichi! I feel lucky today!', 'Riichi! No turning back now!'];
const box = (page: Page, sel: string) => page.locator(sel).first().boundingBox();
const meets = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test('a riichi shows a bubble with one of that player\'s lines, and it goes away', async ({ page }) => {
  await page.goto('/?preset=opponentRiichi&fast=1');
  const bubble = page.locator('.bubble[data-seat="1"]');
  await expect(bubble).toBeVisible({ timeout: 20000 });
  expect(ENZO_RIICHI).toContain((await bubble.textContent())!.trim());
  expect(await bubble.evaluate(b => getComputedStyle(b).pointerEvents)).toBe('none');
  await expect(bubble).toHaveCount(0, { timeout: 4000 });
});

test('bubbles never cover the call buttons, a coach card or the hand', async ({ page }) => {
  await page.goto('/?preset=opponentRiichi&fast=1');
  const bubble = page.locator('.bubble');
  await expect(bubble.first()).toBeVisible({ timeout: 20000 });
  const b = (await box(page, '.bubble'))!;
  for (const sel of ['.coach-card', '.action-bar']) {
    if (!(await page.locator(sel).count())) continue;
    const o = await box(page, sel);
    if (o && o.width > 0) expect(meets(b, o)).toBe(false);
  }
  // the hand is the bottom row of tiles
  const vh = page.viewportSize()!.height;
  expect(b.y + b.height).toBeLessThan(vh * 0.75);
});

test('bubbles can be turned off in Options', async ({ page }) => {
  await page.goto('/');
  await page.click('[data-choice="options"]');
  await page.locator('#opt-bubbles').uncheck();
  await page.locator('#opt-done').click();
  await page.goto('/?preset=opponentRiichi&fast=1');
  await expect(page.locator('.coach-card, .nudge').first()).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(800);
  await expect(page.locator('.bubble')).toHaveCount(0);
});

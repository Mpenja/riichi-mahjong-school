import { test, expect } from '@playwright/test';
import { startGame, playOutHand } from './helpers';

const toResult = async (page: import('@playwright/test').Page) => {
  await page.goto('/?fast=1');
  await startGame(page);
  await playOutHand(page);
  await expect(page.locator('.result-panel')).toBeVisible();
};

test('Review hand: step through the hand with the computer players\' reasons, jump to a moment, and go back to the results', async ({ page }) => {
  await toResult(page);
  await page.getByRole('button', { name: 'Review hand' }).click();
  const panel = page.locator('.review-panel');
  await expect(panel).toBeVisible();
  await expect(page.locator('.result-panel')).toBeHidden();
  // starts at the end of the hand
  const slider = panel.locator('input[type="range"]');
  const max = Number(await slider.getAttribute('max'));
  expect(Number(await slider.inputValue())).toBe(max);
  await panel.getByRole('button', { name: 'First move' }).click();
  expect(Number(await slider.inputValue())).toBe(0);
  // step until a computer player's move shows its reason (in quotes)
  for (let i = 0; i < 6 && !(await panel.locator('.review-text').textContent())!.includes('“'); i++) await panel.getByRole('button', { name: 'Next move' }).click();
  await expect(panel.locator('.review-text')).toContainText('“');
  await panel.getByRole('button', { name: 'Previous move' }).click();
  // a moment chip jumps there
  const chip = panel.locator('.review-moments button').last();
  await chip.click();
  expect(Number(await slider.inputValue())).toBe(max);
  // close: back to the results, and Next still works
  await panel.getByRole('button', { name: 'Back to results' }).click();
  await expect(page.locator('.review-panel')).toHaveCount(0);
  await expect(page.locator('.result-panel')).toBeVisible();
  await page.locator('.result-panel .next').click();
  await expect(page.locator('.result-panel')).toHaveCount(0);
});

test('during review all four hands are face-up on the table', async ({ page }) => {
  await toResult(page);
  await page.getByRole('button', { name: 'Review hand' }).click();
  await page.locator('.review-panel').getByRole('button', { name: 'First move' }).click();
  expect(await page.evaluate(() => (window as unknown as { __reviewRevealed?: number }).__reviewRevealed)).toBe(3);
});

test('the review fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await toResult(page);
  await page.getByRole('button', { name: 'Review hand' }).click();
  for (const b of await page.locator('.review-panel .review-controls button, .review-panel input').all()) await expect(b).toBeInViewport();
});

test('review: Escape closes it, the panel follows a resize, and moves are announced in one quiet live region', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await toResult(page);
  await page.getByRole('button', { name: 'Review hand' }).click();
  const panel = page.locator('.review-panel');
  await expect(panel.locator('.review-live[aria-live="polite"]')).toHaveCount(1);
  await expect(panel.locator('.review-body[aria-live]')).toHaveCount(0);
  await panel.getByRole('button', { name: 'Previous move' }).click();
  await expect(panel.locator('.review-live')).not.toBeEmpty();
  await page.setViewportSize({ width: 667, height: 375 });
  await expect.poll(async () => Math.round((await panel.boundingBox())!.width) - (await page.evaluate(() => (window as unknown as { __reviewPanelPx: number }).__reviewPanelPx))).toBe(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.review-panel')).toHaveCount(0);
  await expect(page.locator('.result-panel')).toBeVisible();
});

test('review on a tiny phone: the players\' names stay beside the table, clear of the panel and of each other', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await toResult(page);
  await page.getByRole('button', { name: 'Review hand' }).click();
  const panelX = (await page.locator('.review-panel').boundingBox())!.x;
  const boxes = [];
  for (const el of await page.locator('.opp-label .name').all()) boxes.push((await el.boundingBox())!);
  for (const b of boxes) expect(b.x + b.width).toBeLessThanOrEqual(panelX + 1);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    expect(a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height).toBe(false);
  }
  // and each label's text fits its space beside the table instead of spilling over the tiles
  for (const el of await page.locator('.opp-label').all()) expect(await el.evaluate(e => e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1)).toBe(true);
});

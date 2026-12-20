import { test, expect } from '@playwright/test';

test('the human can discard a tile on their turn', async ({ page }) => {
  await page.goto('/?seed=1&fast=1');
  await page.waitForSelector('body[data-ready="1"]');
  const hand = page.locator('#a11y-hand');
  await expect(hand.locator('button:not([disabled])').first()).toBeAttached({ timeout: 20_000 });
  const count = Number(await hand.getAttribute('data-count'));
  expect([13, 14]).toContain(count);
  expect(await page.locator('canvas').count()).toBe(1);
  const before = Number(await hand.getAttribute('data-pond'));
  await hand.locator('button:not([disabled])').first().evaluate((b: HTMLButtonElement) => b.click());
  await expect.poll(async () => Number(await hand.getAttribute('data-pond'))).toBe(before + 1);
});

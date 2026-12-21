import { test, expect } from '@playwright/test';

test('menu Yaku list opens on Common; All adds the yakuman; rows open cards', async ({ page }) => {
  await page.goto('/');
  await page.click('[data-choice="yaku"]');
  const list = page.locator('.yaku-list');
  await expect(list.locator('[data-yaku="tanyao"]')).toBeVisible();
  await expect(list.locator('[data-yaku="daisangen"]')).toHaveCount(0);
  await expect(list.locator('[data-yaku="tanyao"] .value')).toHaveText('1 han'); // House Rules: open tanyao allowed
  await expect(list.locator('[data-yaku="tanyao"] .mini-hand img')).toHaveCount(14);
  await list.locator('[data-common="0"]').click();
  await expect(list.locator('[data-yaku="daisangen"]')).toBeVisible();
  await list.locator('[data-yaku="honitsu"]').click();
  await expect(page.locator('.explainer .kanji')).toHaveText('混一色');
  await expect(page.locator('.explainer .value')).toHaveText('Closed 3 han · Open 2 han');
});

test('in game, 役 opens the list over the table and closing returns to the same turn', async ({ page }) => {
  await page.goto('/?seed=8&fast=1');
  await expect(page.locator('#a11y-hand button:not([disabled])').first()).toBeAttached({ timeout: 20000 });
  const pond = await page.locator('#a11y-hand').getAttribute('data-pond');
  await page.locator('.yaku-button').click();
  await expect(page.locator('.yaku-list')).toBeVisible();
  await page.waitForTimeout(500);
  await page.locator('.yaku-list [data-close]').click();
  await expect(page.locator('.yaku-list')).toHaveCount(0);
  await expect(page.locator('#a11y-hand')).toHaveAttribute('data-pond', pond!);
  await expect(page.locator('#a11y-hand button:not([disabled])').first()).toBeAttached();
});

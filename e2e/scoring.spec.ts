import { test, expect } from '@playwright/test';

test('menu reads Lessons · Yaku / Fu · Calculator · Options', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-choice="lessons"]')).toBeVisible();
  const texts = await page.locator('.menu-panel button').allTextContents();
  const i = texts.indexOf('Lessons');
  expect(texts.slice(i, i + 4)).toEqual(['Lessons', 'Yaku / Fu', 'Calculator', 'Options']);
});

test('Yaku / Fu opens on Yaku and switches tabs', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await page.click('[data-choice="yaku"]');
  const s = page.locator('.scoring');
  await expect(s.locator('[data-tab="yaku"].on')).toBeVisible();
  await expect(s.locator('.yl-row').first()).toBeVisible();
  await s.locator('[data-tab="fu"]').click();
  await expect(s).toContainText('What fu is');
  await expect(s).toContainText('When fu doesn\'t matter');
  await s.locator('[data-tab="points"]').click();
  await expect(s.locator('[data-han="3"][data-fu="30"]')).toHaveText('3,900');
});

test('points toggles switch charts and a cell shows its working', async ({ page }) => {
  await page.goto('/');
  await page.click('[data-choice="yaku"]');
  const s = page.locator('.scoring');
  await s.locator('[data-tab="points"]').click();
  await s.locator('[data-dealer="1"]').click();
  await expect(s.locator('[data-han="2"][data-fu="30"]')).toHaveText('2,900');
  await s.locator('[data-tsumo="1"]').click();
  await expect(s.locator('[data-han="2"][data-fu="30"]')).toHaveText('1,000 all');
  await s.locator('[data-han="2"][data-fu="30"]').click();
  await expect(s.locator('.pc-working')).toContainText('rounded up');
});

test('the in-game 役 button opens Yaku / Fu on the Yaku tab', async ({ page }) => {
  await page.goto('/?seed=8&fast=1');
  await expect(page.locator('#a11y-hand button:not([disabled])').first()).toBeAttached({ timeout: 20000 });
  await page.locator('.yaku-button').click();
  await expect(page.locator('.scoring [data-tab="yaku"].on')).toBeVisible();
});

test('tabs fit at 667x375', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto('/');
  await page.click('[data-choice="yaku"]');
  for (const tab of ['yaku', 'fu', 'points']) {
    await page.locator(`.scoring [data-tab="${tab}"]`).click();
    const over = await page.locator('.scoring .panel').evaluate(el => el.scrollWidth - el.clientWidth);
    expect(over, tab).toBeLessThanOrEqual(0);
  }
});

test('the points chart fits without sideways scrolling at 667x375', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto('/');
  await page.click('[data-choice="yaku"]');
  await page.locator('.scoring [data-tab="points"]').click();
  const over = await page.locator('.scoring .pc-wrap').evaluate(el => el.scrollWidth - el.clientWidth);
  expect(over).toBeLessThanOrEqual(0);
});

import { test, expect } from '@playwright/test';
import { graduate } from './helpers';

// These tests turn the teaching off or seat stronger players: open the whole road first.
test.beforeEach(async ({ page }) => { await graduate(page); });

test('after one hand, Options shows Hands played: 1', async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => localStorage.setItem('riichi-options', JSON.stringify({ v: 2, coach: false })));
  await page.goto('/?seed=12&fast=1');
  for (let i = 0; i < 600; i++) {
    if (await page.locator('.result').count()) break;
    const pass = page.locator('.action-bar [data-action="pass"]');
    if (await pass.count()) { await pass.click(); continue; }
    const b = page.locator('#a11y-hand button:not([disabled])');
    if (await b.count()) await b.last().evaluate((x: HTMLButtonElement) => x.click());
    await page.waitForTimeout(30);
  }
  await expect(page.locator('.result')).toBeVisible();
  await page.waitForTimeout(500);
  await page.goto('/');
  await page.click('[data-choice="options"]');
  await expect(page.locator('.log-summary')).toContainText('Hands played: 1');
});

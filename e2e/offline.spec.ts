import { test, expect } from '@playwright/test';

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('/');
  await page.waitForSelector('body[data-ready="1"]');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector('body[data-ready="1"]');
  await page.getByRole('button', { name: 'New game' }).click();
  await expect(page.locator('#a11y-hand button').first()).toBeAttached({ timeout: 30_000 });
  expect(Number(await page.locator('#a11y-hand').getAttribute('data-count'))).toBeGreaterThanOrEqual(13);
});

test('portrait shows the rotate-your-phone panel', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('#rotate')).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('#rotate')).toBeHidden();
});

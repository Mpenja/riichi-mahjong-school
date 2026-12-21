import { test, expect } from '@playwright/test';

const handIds = (page: import('@playwright/test').Page) =>
  page.locator('#a11y-hand button').evaluateAll(bs => bs.map(b => (b as HTMLElement).dataset.tileId).join(','));

test('closing mid-hand and reopening offers Continue and restores the hand', async ({ page }) => {
  await page.goto('/?seed=1&fast=1');
  await page.waitForSelector('body[data-ready="1"]');
  const hand = page.locator('#a11y-hand');
  let ids = '';
  for (let turn = 0; turn < 2; turn++) {
    await expect(hand.locator('button:not([disabled])').first()).toBeAttached({ timeout: 30_000 });
    if (turn === 1) { ids = await handIds(page); break; }
    const pond = Number(await hand.getAttribute('data-pond'));
    await hand.locator('button:not([disabled])').last().evaluate((b: HTMLButtonElement) => b.click());
    await expect.poll(async () => Number(await hand.getAttribute('data-pond'))).toBe(pond + 1);
  }
  await page.waitForTimeout(300); // let the save land
  await page.goto('/');
  await page.waitForSelector('body[data-ready="1"]');
  const cont = page.getByRole('button', { name: /^Continue East \d, \d+ honba$/ });
  await expect(cont).toBeVisible();
  await cont.click();
  await expect(hand.locator('button:not([disabled])').first()).toBeAttached({ timeout: 30_000 });
  expect(await handIds(page)).toBe(ids);
});

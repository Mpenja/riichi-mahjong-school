import { test, expect } from '@playwright/test';

test('Road shows the stops and the next goal', async ({ page }) => {
  await page.goto('/?fast=1');
  await expect(page.locator('[data-choice="road"]')).toContainText('0 pts');
  await page.click('[data-choice="road"]');
  await expect(page.locator('.road .stop')).toHaveCount(6);
  await expect(page.locator('.road .stop.next')).toHaveCount(1);
  await expect(page.locator('.road .stop.next')).toContainText('150');
  await expect(page.locator('.road .stop.next')).toContainText('Lessons 7–12');
  await expect(page.locator('.road [data-skip]')).toBeVisible();
  await page.locator('.road [data-back]').click();
  await expect(page.locator('[data-choice="new"]')).toBeVisible();
});

test('the road fits at 667x375', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto('/?fast=1');
  await page.click('[data-choice="road"]');
  for (const sel of ['.road [data-back]', '.road [data-skip]']) {
    const b = page.locator(sel);
    await expect(b).toBeInViewport({ ratio: 1 });
    expect(await b.evaluate(el => { const r = el.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!top && el.contains(top); })).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('finished lessons are credited on the road once', async ({ page }) => {
  await page.goto('/?fast=1');
  await page.waitForSelector('[data-choice="road"]');
  await page.evaluate(async () => {
    const req = indexedDB.open('riichi-school');
    await new Promise<void>(res => { req.onsuccess = () => { const tx = req.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put([1, 2], 'riichi-lessons'); tx.oncomplete = () => res(); }; });
  });
  await page.reload();
  await expect(page.locator('[data-choice="road"]')).toContainText('60 pts');
  await page.reload();
  await expect(page.locator('[data-choice="road"]')).toContainText('60 pts');
});

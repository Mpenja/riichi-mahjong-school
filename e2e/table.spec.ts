import { test, expect } from '@playwright/test';
import { startGame } from './helpers';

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

for (const [w, h, inset] of [[844, 390, 47], [874, 402, 62], [667, 375, 0]] as const) {
  test(`your name, seat and points stay fully on screen (${w}x${h}, notch ${inset}px)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.addInitScript(i => {
      document.addEventListener('DOMContentLoaded', () => {
        const s = document.createElement('style');
        s.textContent = `.safe-probe { padding-left: ${i}px !important; padding-right: ${i}px !important; }`;
        document.head.append(s);
      });
    }, inset);
    await page.goto('/?fast=1');
    await startGame(page);
    const label = page.locator('.player-label');
    await expect(label).toContainText(',000', { timeout: 20000 });
    const parts = await label.locator(':scope > span, :scope > span > span').evaluateAll(els => els.map(e => e.getBoundingClientRect()).filter(r => r.width > 0).map(r => [r.left, r.top, r.right, r.bottom]));
    expect(parts.length).toBeGreaterThan(0);
    for (const [l, t, r, b] of parts) {
      expect(l).toBeGreaterThanOrEqual(inset);
      expect(t).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(w - inset);
      expect(b).toBeLessThanOrEqual(h);
    }
    const hand = await page.locator('.player-label').evaluate(e => [e.scrollHeight, e.clientHeight, e.scrollWidth, e.clientWidth]);
    expect(hand[0]).toBeLessThanOrEqual(hand[1] + 1);
    expect(hand[2]).toBeLessThanOrEqual(hand[3] + 1);
  });
}

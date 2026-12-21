import { test, expect, type Page } from '@playwright/test';
import { computeTableLayout } from '../src/render/layout';

const L = computeTableLayout(844, 390);
async function start(page: Page, level: string) {
  await page.addInitScript(l => localStorage.setItem('riichi-options', JSON.stringify({ v: 2, termCards: l, coach: false, hints: false })), level);
  await page.goto('/?seed=8&fast=1');
  await expect(page.locator('#a11y-hand button:not([disabled])').first()).toBeAttached({ timeout: 20000 });
}
const tileCenter = (i: number) => ({ x: L.hand.x + i * L.handTile.w + L.handTile.w / 2, y: L.hand.y + L.handTile.h / 2 });

test('standard: tapping your seat wind label opens 自風; an opponent\'s wind opens 風牌', async ({ page }) => {
  await start(page, 'standard');
  await page.locator('.player-label [data-term="seat_wind"]').click();
  await expect(page.locator('.explainer .kanji')).toHaveText('自風');
  await page.locator('.explainer .close').click();
  await page.locator('.opp-label[data-seat="2"] [data-term="kazehai"]').click();
  await expect(page.locator('.explainer .kanji')).toHaveText('風牌');
});

test('everything: holding a hand tile opens its tile card and does not discard; a quick tap still discards', async ({ page }) => {
  await start(page, 'everything');
  const count = await page.locator('#a11y-hand').getAttribute('data-count');
  const c = tileCenter(0);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  await expect(page.locator('.explainer')).toBeVisible();
  await expect(page.locator('#a11y-hand')).toHaveAttribute('data-count', count!);
  await page.locator('.explainer .close').click();
  const pond = Number(await page.locator('#a11y-hand').getAttribute('data-pond'));
  await page.mouse.click(c.x, c.y);
  await expect(page.locator('#a11y-hand')).toHaveAttribute('data-pond', String(pond + 1));
});

test('a link inside a card opens the linked card', async ({ page }) => {
  await start(page, 'everything');
  const c = tileCenter(0);
  await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.waitForTimeout(650); await page.mouse.up();
  await page.locator('.explainer .term-link').first().click();
  await expect(page.locator('.explainer')).toHaveCount(1);
  await expect(page.locator('.explainer .english')).not.toHaveText(/\d/);
});

test('off: tapping the seat wind label does nothing', async ({ page }) => {
  await start(page, 'off');
  await expect(page.locator('.player-label [data-term]')).toHaveCount(0);
});

import { test, expect, type Page } from '@playwright/test';
import { graduate } from './helpers';

// These tests turn the teaching off or seat stronger players: open the whole road first.
test.beforeEach(async ({ page }) => { await graduate(page); });

async function open(page: Page, hints: boolean, coach = false) {
  await page.addInitScript(([h, c]) => localStorage.setItem('riichi-options', JSON.stringify({ v: 2, hints: h, coach: c })), [hints, coach]);
  await page.goto('/?preset=opponentRiichi&fast=1');
  await untilMyDiscard(page);
}
/** Skip any call offers until it's your turn to discard. */
async function untilMyDiscard(page: Page) {
  for (let i = 0; i < 100; i++) {
    if (await page.locator('#a11y-hand button:not([disabled])').count()) return;
    const card = page.locator('.coach-card .btn').first();
    if (await card.count()) { await card.click(); continue; }
    const pass = page.locator('.action-bar [data-action="pass"]');
    if (await pass.count()) await pass.click(); else await page.waitForTimeout(100);
  }
  throw new Error('never got a turn');
}

test('opponent riichi shows safety markers on your hand tiles', async ({ page }) => {
  await open(page, true);
  await expect(page.locator('#a11y-hand button[data-safety]').first()).toBeAttached();
  await expect(page.locator('#a11y-hand button[data-safety="genbutsu"]')).not.toHaveCount(0); // the riichi tile itself is safe
});

test('hints on: the how-far line shows on your turn and opens the shanten card', async ({ page }) => {
  await open(page, true);
  const line = page.locator('.hint-line');
  await expect(line).toContainText('from ready');
  await line.locator('[data-term="shanten"]').click();
  await expect(page.locator('.explainer .kanji')).toHaveText('向聴');
});

test('hints off: no line, no markers (coach off too)', async ({ page }) => {
  await open(page, false);
  await expect(page.locator('.hint-line')).not.toHaveClass(/show/);
  await expect(page.locator('#a11y-hand button[data-safety]')).toHaveCount(0);
});

test('hints off but the coach explains the riichi: markers come on for that hand', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('riichi-options', JSON.stringify({ v: 2, hints: false, coach: true })));
  await page.goto('/?preset=opponentRiichi&fast=1');
  await page.locator('.coach-card').getByRole('button', { name: 'Got it' }).click({ timeout: 20000 });
  await untilMyDiscard(page);
  await expect(page.locator('#a11y-hand button[data-safety]').first()).toBeAttached({ timeout: 10000 });
});

import { test, expect } from '@playwright/test';
import { graduate } from './helpers';

// 2027-01-04 is a Monday (a discard puzzle); a fresh player gets the beginner level
const open = async (page: import('@playwright/test').Page, today = '2027-01-04') => {
  await page.goto(`/?fast=1&today=${today}`);
  await page.click('[data-choice="daily"]');
  await expect(page.locator('.daily-panel')).toBeVisible();
};

test('the Learn column has the daily puzzle, with a dot while today\'s is unsolved', async ({ page }) => {
  await page.goto('/?fast=1&today=2027-01-04');
  const b = page.locator('[data-choice="daily"]');
  await expect(b).toContainText('Daily puzzle');
  await expect(b.locator('.dot')).toHaveCount(1);
});

test('a discard puzzle: a hint, a wrong try, then the right tile with its explanation, 5 points and a streak', async ({ page }) => {
  await open(page);
  const panel = page.locator('.daily-panel');
  await expect(panel).toContainText('What would you discard?');
  await panel.getByRole('button', { name: 'Hint' }).click();
  await expect(panel.locator('.daily-hint')).toBeVisible();
  await panel.locator('.daily-hand button:not([data-ok])').first().click();
  await expect(panel).toContainText('Not quite');
  await panel.locator('.daily-hand button[data-ok]').first().click();
  await expect(panel).toContainText('Right');
  await expect(panel).toContainText('tiles that help');
  await expect(panel).toContainText('+5');
  await expect(panel).toContainText('1-day streak');
  await panel.getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('[data-choice="daily"] .dot')).toHaveCount(0);
});

test('first try without the hint earns 10; a practice day from earlier in the week earns nothing', async ({ page }) => {
  await open(page);
  const panel = page.locator('.daily-panel');
  await panel.locator('.daily-hand button[data-ok]').first().click();
  await expect(panel).toContainText('+10');
  await panel.locator('.daily-days button').nth(1).click();          // yesterday
  await expect(panel).toContainText('Practice');
  const ok = panel.locator('.daily-hand button[data-ok], .daily-pick button[data-ok], .choices button[data-ok]');
  if (await panel.locator('.daily-pick').count()) { for (const b of await panel.locator('.daily-pick button[data-ok]').all()) await b.click(); await panel.getByRole('button', { name: 'Check' }).click(); }
  else await ok.first().click();
  await expect(panel).toContainText('Right');
  await expect(panel).not.toContainText('+5');
  await expect(panel).not.toContainText('+10');
});

test('a waits puzzle (Tuesday): tap every winning tile, then Check', async ({ page }) => {
  await open(page, '2027-01-05');
  const panel = page.locator('.daily-panel');
  await expect(panel).toContainText('What does this hand wait on?');
  for (const b of await panel.locator('.daily-pick button[data-ok]').all()) await b.click();
  await panel.getByRole('button', { name: 'Check' }).click();
  await expect(panel).toContainText('Right');
});

test('a worth puzzle (Thursday) picks from choices', async ({ page }) => {
  await open(page, '2027-01-07');
  const panel = page.locator('.daily-panel');
  await expect(panel).toContainText("What's this hand worth?");
  await panel.locator('.choices button[data-ok]').click();
  await expect(panel).toContainText('Right');
});

test('the daily puzzle fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await open(page);
  const close = page.locator('.daily-panel').getByRole('button', { name: 'Close' });
  await expect(close).toBeInViewport();
  for (const b of await page.locator('.daily-hand button').all()) await expect(b).toBeInViewport();
});

test('review: a wrong try is remembered after closing and reopening, so it earns 5, not 10', async ({ page }) => {
  await open(page);
  let panel = page.locator('.daily-panel');
  await panel.locator('.daily-hand button:not([data-ok])').first().click();
  await expect(panel).toContainText('Not quite');
  await panel.getByRole('button', { name: 'Close' }).click();
  await page.click('[data-choice="daily"]');
  panel = page.locator('.daily-panel');
  await panel.locator('.daily-hand button[data-ok]').first().click();
  await expect(panel).toContainText('+5');
});

test('review: tapping tiles in the waits picker keeps the scroll place and keyboard focus', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await open(page, '2027-01-05');
  const last = page.locator('.daily-pick button').last();
  await last.scrollIntoViewIfNeeded();
  const before = (await last.boundingBox())!.y;
  await last.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.daily-pick button').last()).toHaveAttribute('aria-pressed', 'true');
  const after = (await page.locator('.daily-pick button').last().boundingBox())!.y;
  expect(after).toBe(before);
  expect(await page.evaluate(() => document.activeElement?.getAttribute('data-kind'))).not.toBeNull();
  // the waits hand fits across without scrolling sideways
  const hand = page.locator('.daily-hand.static');
  expect(await hand.evaluate(e => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
});

test('review: the answer is announced in a live region that stays in place', async ({ page }) => {
  await open(page);
  const live = page.locator('.daily-live[aria-live="polite"]');
  await expect(live).toHaveCount(1);
  const h = await live.elementHandle();
  await page.locator('.daily-hand button:not([data-ok])').first().click();
  await expect(live).toContainText('Not quite');
  expect(await h!.evaluate(e => e.isConnected)).toBe(true);
});

test('review: left open past midnight, the menu picks up the new day', async ({ page }) => {
  await page.clock.install({ time: new Date(2027, 0, 4, 23, 58) });
  await page.goto('/?fast=1');
  await page.click('[data-choice="daily"]');
  await page.locator('.daily-hand button[data-ok]').first().click();
  await page.locator('.daily-panel').getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('[data-choice="daily"] .dot')).toHaveCount(0);
  await page.clock.fastForward('05:00');
  await page.click('[data-choice="stats"]');
  await page.getByRole('button', { name: /close|back/i }).first().click();
  await expect(page.locator('[data-choice="daily"] .dot')).toHaveCount(1);
});

test('review: the safe-tile explanation says genbutsu is safe from your discard, not that they can never win on it', async ({ page }) => {
  // 2027-01-10 is a Sunday; a graduated player has defense open
  await graduate(page);
  await page.goto('/?fast=1&today=2027-01-10');
  await page.click('[data-choice="daily"]');
  const panel = page.locator('.daily-panel');
  await expect(panel).toContainText('Which tile is safe?');
  await panel.locator('.daily-hand button[data-ok]').click();
  await expect(panel).not.toContainText('can never win');
  await expect(panel).toContainText('your discard');
});

test('when the answer is the dora, the explanation says so and why speed comes first', async ({ page }) => {
  await open(page, '2027-01-06');
  const panel = page.locator('.daily-panel');
  await panel.locator('.daily-hand button[data-ok]').first().click();
  await expect(panel.locator('.daily-dora-note')).toContainText("it's the dora");
  await expect(panel.locator('.daily-dora-note')).toContainText('fewer tiles that help');
});

test('a dora answer note does not appear on other days', async ({ page }) => {
  await open(page);
  await page.locator('.daily-hand button[data-ok]').first().click();
  await expect(page.locator('.daily-dora-note')).toHaveCount(0);
});

test('reopening a solved puzzle shows your result and explanation, with Try it again for practice', async ({ page }) => {
  await open(page);
  let panel = page.locator('.daily-panel');
  await panel.locator('.daily-hand button[data-ok]').first().click();
  await panel.getByRole('button', { name: 'Close' }).click();
  await page.click('[data-choice="daily"]');
  panel = page.locator('.daily-panel');
  await expect(panel).toContainText('Right');
  await expect(panel).toContainText('tiles that help');
  await expect(panel).toContainText('Solved');
  await expect(panel.locator('.daily-hand button[data-ok]').first()).toHaveClass(/right/);
  await panel.getByRole('button', { name: 'Try it again' }).click();
  await expect(panel).not.toContainText('tiles that help');
  await panel.locator('.daily-hand button[data-ok]').first().click();
  await expect(panel).toContainText('Right');
  await expect(panel).not.toContainText('+10');   // practice: no second award
});

test('day buttons are plain buttons that say which day is showing', async ({ page }) => {
  await open(page);
  await expect(page.locator('.daily-days [role="tab"]')).toHaveCount(0);
  await expect(page.locator('.daily-days [role="tablist"], .daily-days[role="tablist"]')).toHaveCount(0);
  await expect(page.locator('.daily-days button[aria-pressed="true"]')).toHaveCount(1);
  await expect(page.locator('.daily-days button').nth(1)).toHaveAttribute('aria-label', /^Sunday, Jan 3/);
});

test('review: no dora note when the hand holds two copies (throwing one still keeps one)', async ({ page }) => {
  await open(page, '2029-02-05');
  await page.locator('.daily-hand button[data-ok]').first().click();
  await expect(page.locator('.daily-panel')).toContainText('Right');
  await expect(page.locator('.daily-dora-note')).toHaveCount(0);
});

test('review: Try it again puts keyboard focus on the puzzle and announces it', async ({ page }) => {
  await open(page);
  await page.locator('.daily-hand button[data-ok]').first().click();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.click('[data-choice="daily"]');
  await page.getByRole('button', { name: 'Try it again' }).focus();
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => document.activeElement?.closest('.daily-hand') !== null)).toBe(true);
  await expect(page.locator('.daily-live')).toContainText('again');
});

test('review: a solved past day reopens as the same puzzle after the level changes', async ({ page }) => {
  await open(page);                                                  // beginner on 2027-01-04
  await page.locator('.daily-hand button[data-ok]').first().click();
  const solvedHand = await page.locator('.daily-hand').innerHTML();
  await page.getByRole('button', { name: 'Close' }).click();
  // now graduated (advanced level), a day later: Monday's puzzle should still be the one solved
  await page.evaluate(async () => {
    const req = indexedDB.open('riichi-school');
    await new Promise<void>(res => { req.onsuccess = () => { const tx = req.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put({ v: 1, awarded: {}, recent: [], graduated: true, placementSeed: null }, 'road'); tx.oncomplete = () => res(); }; });
  });
  await page.goto('/?fast=1&today=2027-01-05');
  await page.click('[data-choice="daily"]');
  await page.locator('.daily-days button').nth(1).click();
  await expect(page.locator('.daily-panel')).toContainText('Solved');
  expect(await page.locator('.daily-hand').innerHTML()).toBe(solvedHand);
});

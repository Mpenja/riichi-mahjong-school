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

test('while you wait, a small strip shows your winning tiles and what each pays; it opens for detail and can be tucked away', async ({ page }) => {
  await page.goto('/?preset=readyWaiting&fast=1');
  const strip = page.locator('.riichi-panel.waiting');
  await expect(strip).toBeVisible({ timeout: 15000 });
  for (const name of ['Martina', 'Giulia', 'Enzo']) await expect(page.locator('.opp-label', { hasText: name })).toBeVisible();
  const label = (await page.locator('.opp-label', { hasText: 'Giulia' }).boundingBox())!;
  const s0 = (await strip.boundingBox())!;
  expect(s0.x + s0.width <= label.x || s0.y >= label.y + label.height).toBe(true);   // doesn't cover the top player's name
  await expect(strip).toContainText('Ron 1,000–2,000');             // the 9 breaks all simples: pinfu only
  await expect(strip.locator('img')).toHaveCount(2);
  const box = (await strip.boundingBox())!;
  expect(box.height).toBeLessThan(60);                                // one line: doesn't cover the table
  await strip.locator('button.wp-more').click();
  await expect(strip).toContainText('700/1,300');
  await expect(strip).toContainText('Ron 2,000');
  await expect(strip).toContainText('Ron 1,000');
  await strip.locator('.rp-hide').click();
  await expect(page.locator('.riichi-panel.tucked')).toBeVisible();
});

test('with Hints off, the waiting strip stays away', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('riichi-options', JSON.stringify({ v: 2, coach: false, hints: false })));
  await page.goto('/?preset=readyWaiting&fast=1');
  await expect(page.locator('#a11y-hand')).toHaveAttribute('data-count', '13', { timeout: 15000 });
  await page.waitForTimeout(800);
  await expect(page.locator('.riichi-panel.waiting')).toHaveCount(0);
});

for (const [w, h] of [[667, 375], [568, 320]] as const) {
  test(`the waiting strip stays clear of the top player's name on a small phone (${w}x${h})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?preset=readyWaiting&fast=1');
    const strip = page.locator('.riichi-panel.waiting');
    await expect(strip).toBeVisible({ timeout: 15000 });
    const s0 = (await strip.boundingBox())!, label = (await page.locator('.opp-label', { hasText: 'Giulia' }).boundingBox())!;
    const yaku = await page.locator('.yaku-button').boundingBox();
    expect(s0.x + s0.width <= label.x || s0.y >= label.y + label.height).toBe(true);
    if (yaku) expect(s0.x).toBeGreaterThanOrEqual(yaku.x + yaku.width);
    expect(s0.height).toBeLessThan(80);
  });
}

test('a winning tile with no yaku for a discard is marked "tsumo only", not counted as a full way to win (owner bug report)', async ({ page }) => {
  await page.goto('/?preset=noYakuWait&fast=1');
  await page.getByRole('button', { name: 'Got it' }).click({ timeout: 15000 });   // the coach's riichi card comes first
  const panel = page.locator('.riichi-panel.show');
  await expect(panel).toContainText('these discards leave you ready', { timeout: 15000 });
  const figs = panel.locator('.rp-waits figure');
  await expect(figs).toHaveCount(2);
  await expect(figs.nth(0)).toContainText('left');
  await expect(figs.nth(0)).not.toContainText('tsumo only');
  await expect(figs.nth(1)).toContainText('tsumo only');
});

test('on the smallest phone the waiting strip stays clear of the left player\'s name (568x320)', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto('/?preset=readyWaiting&fast=1');
  const strip = page.locator('.riichi-panel.waiting');
  await expect(strip).toBeVisible({ timeout: 15000 });
  const s = (await strip.boundingBox())!;
  const left = (await page.locator('.opp-label[data-seat="3"] .name').boundingBox())!;
  const overlap = s.x < left.x + left.width && left.x < s.x + s.width && s.y < left.y + left.height && left.y < s.y + s.height;
  expect(overlap).toBe(false);
});

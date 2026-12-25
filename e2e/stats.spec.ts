import { test, expect } from '@playwright/test';
import { graduate, playOutHand } from './helpers';

async function openStats(page: import('@playwright/test').Page) {
  await page.click('[data-choice="stats"]');
  await expect(page.locator('.stats')).toBeVisible();
}
async function ronQuickMangan(page: import('@playwright/test').Page) {
  await page.goto('/?preset=quickMangan&fast=1');
  const ron = page.locator('.action-bar [data-action="ron"]');
  for (let i = 0; i < 100 && !(await ron.count()); i++) {
    const got = page.locator('.coach-card').getByRole('button', { name: 'Got it' });
    if (await got.count()) await got.first().click().catch(() => {});
    await page.waitForTimeout(150);
  }
  await ron.click();
  await page.locator('.fanfare-wrap button').click({ timeout: 20000 });
  await expect(page.locator('.result')).toBeVisible();
}

test('Stats opens on Overall with five tabs', async ({ page }) => {
  await page.goto('/?fast=1');
  await openStats(page);
  await expect(page.locator('.stats [role="tab"]')).toHaveCount(5);
  await expect(page.locator('.stats [role="tab"][aria-selected="true"]')).toHaveText('Overall');
  await expect(page.locator('.stats')).toContainText('Play 10 hands to see your chart');
  await expect(page.locator('.stats')).not.toContainText('NaN');
  await page.locator('.stats [data-back]').click();
  await expect(page.locator('[data-choice="new"]')).toBeVisible();
});

test('stats after a hand', async ({ page }) => {
  await ronQuickMangan(page);
  await page.goto('/?fast=1');
  await openStats(page);
  await page.locator('.stats [role="tab"]', { hasText: 'Wins' }).click();
  const row = (label: string) => page.locator('.stats .stat-row').filter({ has: page.locator('.lbl', { hasText: new RegExp(`^${label}$`) }) });
  await expect(row('Wins').locator('.val')).toHaveText('1');
  await expect(row('Hands played').locator('.val')).toHaveText('1');
  await page.locator('.stats [role="tab"]', { hasText: 'Hand sizes' }).click();
  await expect(row('Mangan').locator('.val')).toHaveText('1');
});

test('a graph opens, and asks for more games when there are few', async ({ page }) => {
  await page.goto('/?fast=1');
  await openStats(page);
  await page.locator('.stats [role="tab"]', { hasText: 'Payments' }).click();
  await page.locator('.stats [data-graph]').first().click();
  await expect(page.locator('.stats-graph')).toContainText('Play a few more games to see a graph');
  await page.locator('.stats-graph [data-close]').click();
  await expect(page.locator('.stats-graph')).toHaveCount(0);
});

test('Yaku pages, with explainers', async ({ page }) => {
  await page.goto('/?fast=1');
  await openStats(page);
  await page.locator('.stats [role="tab"]', { hasText: 'Yaku' }).click();
  await page.locator('.stats [data-page="2"]').click();
  const kokushi = page.locator('.stats .stat-row[data-yaku="kokushi"]');
  await expect(kokushi).toHaveClass(/dim/);
  await kokushi.click();
  await expect(page.locator('.explainer, .term-card').first()).toContainText('Thirteen Orphans');
});

test('stats fit at 667x375', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto('/?fast=1');
  await openStats(page);
  for (const tab of ['Overall', 'Wins', 'Hand sizes', 'Payments', 'Yaku']) {
    await page.locator('.stats [role="tab"]', { hasText: tab }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.locator('.stats [data-back]')).toBeInViewport({ ratio: 1 });
  }
});

test('stats with storage off', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get() { throw new Error('no storage'); } }); });
  await page.goto('/?fast=1');
  await openStats(page);
  for (const tab of ['Wins', 'Hand sizes', 'Payments', 'Yaku']) await page.locator('.stats [role="tab"]', { hasText: tab }).click();
  await expect(page.locator('.stats')).not.toContainText('NaN');
});

test('a graph with games fits a small phone, Close included', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto('/?fast=1');
  await page.waitForSelector('[data-choice="stats"]');
  await page.evaluate(async () => {
    const hands = Array.from({ length: 12 }, (_, i) => ({ at: i, gameId: 'g' + (i % 4), dealer: false, result: 'won', riichi: false, called: false, han: 1 + (i % 5), points: 1000 * (1 + (i % 5)), scoreChange: 1000 }));
    const games = Array.from({ length: 4 }, (_, i) => ({ id: 'g' + i, at: 100 + i, place: 1 + (i % 4), score: 30000, ruleset: 'house', placement: false }));
    const req = indexedDB.open('riichi-school');
    await new Promise<void>(res => { req.onsuccess = () => { const tx = req.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put({ v: 1, since: 1, hands, games }, 'stats'); tx.oncomplete = () => res(); }; });
  });
  await page.reload();
  await page.click('[data-choice="stats"]');
  await page.locator('.stats [role="tab"]', { hasText: 'Payments' }).click();
  await page.locator('.stats [data-graph]').first().click();
  await expect(page.locator('.stats-graph svg circle')).toHaveCount(4);
  await expect(page.locator('.stats-graph [data-close]')).toBeInViewport({ ratio: 1 });
});

test('the Final standings show "Your game": best hand, wins, deal-ins and how often you were ready', async ({ page }) => {
  test.setTimeout(120000);
  await graduate(page);
  await page.goto('/?fast=1&lastHand=1&seed=3');
  for (let hands = 0; hands < 8 && !(await page.locator('.panel h2', { hasText: 'Final standings' }).count()); hands++) {
    await playOutHand(page);
    await page.locator('.result .next').click();
    await page.waitForTimeout(300);
  }
  const recap = page.locator('.panel .recap');
  await expect(recap).toBeVisible();
  await expect(recap).toContainText('Your game');
  await expect(recap).toContainText(/Wins\s*\d/);
  await expect(recap).toContainText(/Ready\s*\d+ of \d+ hands?/);
  await expect(recap).toContainText(/Too few hands|After 20 hands/);   // one hand, and no earlier games: nothing to compare with
  const panel = (await page.locator('.panel.final').boundingBox())!;
  const vp = page.viewportSize()!;
  expect(panel.y + panel.height).toBeLessThanOrEqual(vp.height);       // fits without scrolling on the test phone size
  await expect(page.getByRole('button', { name: 'Back to menu' })).toBeInViewport();   // reachable without scrolling
  // the test-only game saves nothing: no stats, and the road is as graduate() left it
  const stored = await page.evaluate(() => new Promise<unknown[]>(res => { const r = indexedDB.open('riichi-school'); r.onsuccess = () => { const st = r.result.transaction('kv').objectStore('kv'); const a = st.get('stats'), b = st.get('road'); a.transaction!.oncomplete = () => res([a.result, b.result]); }; }));
  expect(stored[0]).toBeUndefined();
  expect(stored[1]).toEqual({ v: 1, awarded: {}, recent: [], graduated: true, placementSeed: null });
  await page.getByRole('button', { name: 'Back to menu' }).click();
});

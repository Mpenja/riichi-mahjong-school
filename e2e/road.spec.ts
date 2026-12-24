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

/** Plays the quickMangan preset to the result screen: ron on the dealer's first discard. */
async function ronAndResult(page: import('@playwright/test').Page, preset = 'quickMangan') {
  await page.goto(`/?preset=${preset}&fast=1`);
  const ron = page.locator('.action-bar [data-action="ron"]');
  for (let i = 0; i < 100 && !(await ron.count()); i++) {
    const got = page.locator('.coach-card').getByRole('button', { name: 'Got it' });
    if (await got.count()) await got.first().click().catch(() => {});
    await page.waitForTimeout(150);
  }
  await ron.click();
}

test('a big first win gets a fanfare once, and the result screen says what it earned', async ({ page }) => {
  await ronAndResult(page);
  const fanfare = page.locator('.fanfare');
  await expect(fanfare).toBeVisible({ timeout: 20000 });
  await expect(fanfare).toContainText('MANGAN!');
  await expect(fanfare).toContainText('Look at you, scoring like a grown-up.');
  await fanfare.getByRole('button').click();
  await expect(page.locator('.road-earned')).toContainText('+20 · First win');
  await expect(page.locator('.road-earned')).toContainText('+30');
  await ronAndResult(page);
  await expect(page.locator('.result')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.fanfare')).toHaveCount(0);
  await expect(page.locator('.road-earned')).toHaveCount(0);
  await page.goto('/?fast=1');
  await expect(page.locator('[data-choice="road"]')).toContainText('50 pts');
});

test('awards never block when saving fails', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get() { throw new Error('no storage'); } }); });
  await ronAndResult(page);
  const fanfare = page.locator('.fanfare');
  await expect(fanfare).toBeVisible({ timeout: 20000 });
  await fanfare.getByRole('button').click();
  await expect(page.locator('.result')).toBeVisible();
  await page.locator('.result').getByRole('button', { name: 'Next hand' }).click();
  await expect(page.locator('.result')).toHaveCount(0);
});

test('locked lessons show their price', async ({ page }) => {
  await page.goto('/?fast=1');
  await page.click('[data-choice="lessons"]');
  const seven = page.locator('.lessons-panel [data-lesson="7"]');
  await expect(seven).toBeDisabled();
  await expect(seven).toContainText('Unlocks at 150 points');
  await expect(page.locator('.lessons-panel [data-lesson="6"]')).toBeEnabled();
});

test('locked players can\'t be seated, even from a remembered table or the dice', async ({ page }) => {
  await page.goto('/?fast=1');
  await page.waitForSelector('body[data-ready="1"]');
  await page.evaluate(async () => {
    const req = indexedDB.open('riichi-school');
    await new Promise<void>(res => { req.onsuccess = () => { const tx = req.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(['rita', 'enzo', 'paolo'], 'riichi-table'); tx.oncomplete = () => res(); }; });
  });
  await page.reload();
  await page.click('[data-choice="new"]');
  const STAR1 = ['enzo', 'martina', 'paolo', 'giulia'];
  const seated = () => page.locator('.seats .seat[data-id]').evaluateAll(els => els.map(e => (e as HTMLElement).dataset.id!));
  for (const id of await seated()) expect(STAR1).toContain(id);
  await expect(page.locator('.seats .card[data-id="rita"]')).toHaveClass(/locked/);
  await expect(page.locator('.seats .card[data-id="rita"]')).toContainText('1,050');
  await page.locator('.seats .seat [data-remove]').first().click();
  await page.locator('.seats .card[data-id="rita"]').click();
  expect(await seated()).toHaveLength(2);
  for (let i = 0; i < 10; i++) {
    await page.locator('.seats [data-dice]').click();
    for (const id of await seated()) expect(STAR1).toContain(id);
  }
});

test('Options shows the teaching switches locked', async ({ page }) => {
  await page.goto('/?fast=1');
  await page.click('[data-choice="options"]');
  for (const id of ['#opt-coach', '#opt-hints']) { await expect(page.locator(id)).toBeDisabled(); await expect(page.locator(id)).toBeChecked(); }
  await expect(page.locator('.options-panel, .panel').first()).toContainText('unlocks at 550 road points');
});

test('graduated opens everything', async ({ page }) => {
  const { graduate } = await import('./helpers');
  await graduate(page);
  await page.reload();
  await page.click('[data-choice="lessons"]');
  await expect(page.locator('.lessons-panel [data-lesson="7"]')).toBeEnabled();
  await page.locator('.lessons-panel [data-back]').click();
  await page.click('[data-choice="new"]');
  await expect(page.locator('.seats .card.locked')).toHaveCount(0);
});

test('Skip ahead starts a full game against three ★★ players', async ({ page }) => {
  await page.goto('/?fast=1');
  await page.click('[data-choice="road"]');
  await page.locator('.road [data-skip]').click();
  await page.locator('[data-confirm]').click();
  const S2 = ['Lorenzo', 'Bianca', 'Parigi', 'Francesca'];
  await expect(page.locator('.opp-label').first()).toBeVisible({ timeout: 20000 });
  const names = await page.locator('.opp-label .who, .opp-label').evaluateAll(els => els.map(e => e.textContent ?? ''));
  expect(S2.filter(n => names.some(t => t.includes(n)))).toHaveLength(3);
});

test('with storage off, a finished lesson still earns its points', async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get() { throw new Error('no storage'); } }); });
  await page.goto('/?fast=1');
  await page.click('[data-choice="lessons"]');
  await page.locator('.lessons-panel [data-lesson="1"]').click();
  for (let i = 0; i < 20; i++) {
    const card = page.locator('.lesson-card');
    await expect(card).toBeVisible();
    if (await card.locator('[data-next]').count()) await card.locator('[data-next]').click();
    else if (await card.locator('[data-practice]').count()) { await card.locator('[data-practice]').click(); break; }
    else await page.locator('#a11y-hand button:not([disabled])').first().evaluate((x: HTMLButtonElement) => x.click());
    await page.waitForTimeout(100);
  }
  for (let i = 0; i < 600 && !(await page.locator('.result').count()); i++) {
    const coach = page.locator('.coach-card .btn').first();
    if (await coach.count()) { await coach.click(); continue; }
    const pass = page.locator('.action-bar [data-action="pass"]');
    if (await pass.count()) { await pass.click(); continue; }
    const b = page.locator('#a11y-hand button:not([disabled])');
    if (await b.count()) await b.last().evaluate((x: HTMLButtonElement) => x.click());
    await page.waitForTimeout(30);
  }
  await page.locator('.result .next').click();
  await expect(page.locator('[data-choice="road"]')).toContainText('30 pts');
});

test('a yakuman fanfare shows every time', async ({ page }) => {
  for (let run = 0; run < 2; run++) {
    await ronAndResult(page, 'quickYakuman');
    const y = page.locator('.fanfare-yakuman');
    await expect(y).toBeVisible({ timeout: 20000 });
    await expect(y).toContainText('Thirteen Orphans');
    await expect(y).toContainText('YOU DID THE THING');
    await expect(y.locator('.ff-tile')).toHaveCount(14);
    if (run === 0) await expect(y).toContainText('+100 road points');
    else await expect(y).not.toContainText('road points');
    await y.getByRole('button').click();
    await expect(page.locator('.result')).toBeVisible();
  }
});

test('the yakuman moment fits a small phone, button included', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await ronAndResult(page, 'quickYakuman');
  const y = page.locator('.fanfare-yakuman');
  await expect(y).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(4500);
  await expect(y.getByRole('button')).toBeInViewport({ ratio: 1 });
  expect(await page.locator('.ff-y').evaluate(e => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
  // room for a second yakuman name and a row of called tiles
  expect(375 - (await page.locator('.ff-y').boundingBox())!.height).toBeGreaterThan(60);
});

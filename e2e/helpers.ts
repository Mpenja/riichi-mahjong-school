import { expect, type Page } from '@playwright/test';

/** Home → New game → (seat screen) → Play with whatever table is already chosen. */
export async function startGame(page: Page) {
  await page.click('[data-choice="new"]');
  const play = page.locator('.seats [data-play]');
  await expect(play).toBeEnabled();
  await play.click();
}

/** Waits until a hand tile can be thrown, passing on any call offer (and its coach card) on the way. */
export async function untilMyTurn(page: Page, timeout = 30_000) {
  const end = Date.now() + timeout;
  const hand = page.locator('#a11y-hand button:not([disabled])');
  while (Date.now() < end) {
    if (await hand.count()) return;
    const card = page.locator('.coach-card');
    for (const name of ['Skip', 'Got it']) {
      const b = card.getByRole('button', { name });
      if (await b.count()) await b.first().click().catch(() => {});
    }
    const pass = page.locator('.action-bar [data-action="pass"]');
    if (await pass.count()) await pass.first().click().catch(() => {});
    await page.waitForTimeout(150);
  }
  await expect(hand.first()).toBeAttached({ timeout: 1 });
}

/** Writes a graduated road (everything open) straight into the app's storage; then reloads. */
export async function graduate(page: Page) {
  await page.goto('/?fast=1');
  await page.waitForSelector('body[data-ready="1"]');
  await page.evaluate(async () => {
    const req = indexedDB.open('riichi-school');
    await new Promise<void>((res, rej) => {
      req.onerror = () => rej(req.error);
      req.onsuccess = () => { const tx = req.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put({ v: 1, awarded: {}, recent: [], graduated: true, placementSeed: null }, 'road'); tx.oncomplete = () => res(); };
    });
  });
}

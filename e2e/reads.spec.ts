import { test, expect, type Page } from '@playwright/test';
import { computeTableLayout } from '../src/render/layout';
import { pondCells } from '../src/render/hitTargets';
import { untilMyTurn } from './helpers';

const L = computeTableLayout(844, 390);
const one = [{ tile: { id: 0, kind: 0, red: false }, sideways: false, called: false, afterRiichi: false, tsumogiri: false }];
const myPond0 = () => { const r = pondCells(L, 0, one)[0]; return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; };
const tileCenter = (i: number) => ({ x: L.hand.x + i * L.handTile.w + L.handTile.w / 2, y: L.hand.y + L.handTile.h / 2 });

async function start(page: Page, reads?: boolean) {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript(r => localStorage.setItem('riichi-options', JSON.stringify({ v: 2, coach: false, hints: false, ...(r === undefined ? {} : { discardReads: r }) })), reads);
  await page.goto('/?seed=8&fast=1');
  await untilMyTurn(page);
  const pond = Number(await page.locator('#a11y-hand').getAttribute('data-pond'));
  await page.mouse.click(tileCenter(0).x, tileCenter(0).y);                 // throw a tile so your pond has one
  await expect(page.locator('#a11y-hand')).toHaveAttribute('data-pond', String(pond + 1));
}

test('tapping a discard shows a small read box; the game carries on; a tap elsewhere closes it', async ({ page }) => {
  await start(page);
  await page.mouse.click(myPond0().x, myPond0().y);
  const box = page.locator('.read-box');
  await expect(box).toBeVisible();
  await expect(box).toContainText('Your pond');
  await expect(box).toContainText('hand review');
  await expect(box.locator('[role="status"], [aria-live]')).toHaveCount(0);   // no modal, no pause
  // the computer players keep playing while it's open
  await untilMyTurn(page);
  await page.mouse.click(10, L.height / 2);
  await expect(box).toHaveCount(0);
});

test('the read box closes by itself after a few seconds', async ({ page }) => {
  test.setTimeout(60_000);
  await start(page);
  await page.mouse.click(myPond0().x, myPond0().y);
  await expect(page.locator('.read-box')).toBeVisible();
  await expect(page.locator('.read-box')).toHaveCount(0, { timeout: 15000 });
});

test('Options can switch discard reads off', async ({ page }) => {
  await start(page, false);
  await page.mouse.click(myPond0().x, myPond0().y);
  await page.waitForTimeout(300);
  await expect(page.locator('.read-box')).toHaveCount(0);
});

test('review: taps go straight through the box (only its link takes taps), and it keeps clear of your hand and the buttons', async ({ page }) => {
  for (const [w, h] of [[568, 320], [844, 390]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.addInitScript(() => localStorage.setItem('riichi-options', JSON.stringify({ v: 2, coach: false, hints: false })));
    await page.goto('/?seed=8&fast=1');
    for (let i = 0; i < 6; i++) { await untilMyTurn(page); await page.locator('#a11y-hand button:not([disabled])').last().evaluate((x: HTMLButtonElement) => x.click()); await page.waitForTimeout(100); }
    await untilMyTurn(page);
    const Lw = computeTableLayout(w, h);
    const dummy = Array.from({ length: 6 }, () => ({ sideways: false }));
    for (const seat of [1, 2, 3]) {
      const r = pondCells(Lw, seat, dummy)[1];
      await page.mouse.click(r.x + r.w / 2, r.y + r.h / 2);
      const box = page.locator('.read-box');
      await expect(box).toBeVisible();
      expect(await box.evaluate(e => getComputedStyle(e).pointerEvents)).toBe('none');
      const b = (await box.boundingBox())!;
      const clear = (q: { x: number; y: number; w: number; h: number }) => b.x + b.width <= q.x || q.x + q.w <= b.x || b.y + b.height <= q.y || q.y + q.h <= b.y;
      expect(clear(Lw.hand), `${w} seat ${seat} hand`).toBe(true);
      expect(clear(Lw.actionBar), `${w} seat ${seat} buttons`).toBe(true);
      await page.mouse.click(4, h / 2);
    }
  }
});

test('screen-reader and keyboard users can reach the reads: a button per player, and the read is announced', async ({ page }) => {
  await start(page);
  const btn = page.getByRole('button', { name: /^Discard reads for/ }).first();
  await expect(btn).toHaveCount(1);
  await btn.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.read-box')).toBeVisible();
  await expect(page.locator('#a11y-status')).toContainText(/pond|discard|Nothing stands out|Others could read/);
});

test('no read buttons when discard reads are off', async ({ page }) => {
  await start(page, false);
  await expect(page.getByRole('button', { name: /^Discard reads for/ })).toHaveCount(0);
});

test('keyboard focus stays on a read button while the table updates', async ({ page }) => {
  await start(page);
  const btn = page.locator('[data-read-seat="0"]');
  await btn.focus();
  const pond = Number(await page.locator('#a11y-hand').getAttribute('data-pond'));
  await untilMyTurn(page);                                   // the computer players took their turns meanwhile
  await page.locator('#a11y-hand button:not([disabled])').last().evaluate((x: HTMLButtonElement) => x.click());
  await expect(page.locator('#a11y-hand')).toHaveAttribute('data-pond', String(pond + 1));
  await btn.focus();
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.readSeat)).toBe('0');
});

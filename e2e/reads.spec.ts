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
  await start(page);
  await page.mouse.click(myPond0().x, myPond0().y);
  await expect(page.locator('.read-box')).toBeVisible();
  await expect(page.locator('.read-box')).toHaveCount(0, { timeout: 9000 });
});

test('Options can switch discard reads off', async ({ page }) => {
  await start(page, false);
  await page.mouse.click(myPond0().x, myPond0().y);
  await page.waitForTimeout(300);
  await expect(page.locator('.read-box')).toHaveCount(0);
});

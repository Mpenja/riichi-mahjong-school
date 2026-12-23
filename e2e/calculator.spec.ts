import { test, expect, type Page } from '@playwright/test';

// Kinds: 0-8 = 1-9m, 9-17 = 1-9p, 18-26 = 1-9s, 27-33 = E S W N Wh G R
const tap = async (page: Page, kinds: number[]) => { for (const k of kinds) await page.locator(`.calc .palette button[data-kind="${k}"]:not([data-red])`).click(); };
const PT = [1, 2, 4, 5, 6, 11, 12, 13, 23, 24, 25, 10, 10];   // 23m 567m 345p 678s 22p
const open = async (page: Page) => { await page.goto('/'); await page.click('[data-choice="calculator"]'); await expect(page.locator('.calc')).toBeVisible(); };
const uncovered = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.calc button')].filter(b => {
  const r = b.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  const x = r.x + r.width / 2, y = r.y + r.height / 2;
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;   // scrolled out of view is fine
  return !b.contains(document.elementFromPoint(x, y));
}).map(b => b.textContent));

for (const [w, h] of [[667, 375], [844, 390], [932, 430]]) {
  test(`enter pinfu tanyao and get 2,000 (${w}x${h})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page);
    await tap(page, PT);
    expect(await uncovered(page)).toEqual([]);
    await tap(page, [3]);
    await page.locator('.calc [data-next]').click();
    expect(await uncovered(page)).toEqual([]);
    await page.locator('.calc [data-next]').click();
    await expect(page.locator('.calc')).toContainText('2 han 30 fu');
    await expect(page.locator('.calc')).toContainText('The player who dealt in pays 2,000.');
    expect(await uncovered(page)).toEqual([]);
  });
}

test('fifth copy is greyed out', async ({ page }) => {
  await open(page);
  await tap(page, [0, 0, 0, 0]);
  await expect(page.locator('.calc .palette button[data-kind="0"]:not([data-red])')).toBeDisabled();
});

test('red palette tiles follow the rules', async ({ page }) => {
  await open(page);
  await expect(page.locator('.calc .palette button[data-red]')).toHaveCount(3);   // House Rules: reds in all three suits
  await page.locator('.calc [data-close]').click();
  await page.click('[data-choice="options"]');
  await page.selectOption('#opt-rules', 'wrc');
  await page.click('#opt-done');
  await page.click('[data-choice="calculator"]');
  await expect(page.locator('.calc .palette button[data-red]')).toHaveCount(0);   // WRC: no red fives
});

test('riichi raises sticks; show me how opens the walk-through', async ({ page }) => {
  await open(page);
  await tap(page, [...PT, 3]);
  await page.locator('.calc [data-next]').click();
  await page.locator('.calc [data-riichi="riichi"]').click();
  await expect(page.locator('.calc [data-stepper="sticks"] .val')).toHaveText('1');
  await page.locator('.calc [data-next]').click();
  await expect(page.locator('.calc')).toContainText('You also take 1 riichi stick: +1,000.');
  await page.locator('.calc [data-show-how]').click();
  await expect(page.locator('.fu-walk')).toContainText('Start: 20');
});

test('no yaku message', async ({ page }) => {
  await open(page);
  await page.locator('.calc [data-called]').click();
  await page.locator('.calc [data-set="pon"]').click();
  await tap(page, [17]);                                   // pon of 9p
  await tap(page, [1, 2, 3, 13, 14, 15, 24, 25, 4, 4, 26]); // 234m 567p 78s 55m, win 9s
  await page.locator('.calc [data-next]').click();
  await page.locator('.calc [data-next]').click();
  await expect(page.locator('.calc')).toContainText('Complete, but no yaku, so it can\'t win.');
});

test('a pon of 5s under House Rules takes its red fives', async ({ page }) => {
  await open(page);
  await page.locator('.calc [data-called]').click();
  await page.locator('.calc [data-set="pon"]').click();
  await tap(page, [22]);                                        // plain 5s: only two plain exist, so one must be red
  await expect(page.locator('.calc .called img[alt$="(red)"]')).toHaveCount(1);
  await page.locator('.calc [data-add-red="0"]').click();
  await expect(page.locator('.calc .called img[alt$="(red)"]')).toHaveCount(2);
  await expect(page.locator('.calc [data-add-red]')).toHaveCount(0);
  await expect(page.locator('.calc .palette button[data-kind="22"][data-red]')).toBeDisabled();
});

test('a mangan walk-through opens without a "So far: 0" total', async ({ page }) => {
  await open(page);
  await tap(page, [...PT, 3]);
  await page.locator('.calc [data-next]').click();
  await page.locator('.calc [data-riichi="riichi"]').click();
  await page.locator('.calc [data-tsumo="1"]').click();
  await page.locator('.calc [data-pick="dora"]').click();
  await tap(page, [0]);                                          // indicator 1m: dora 2m
  await page.locator('.calc [data-next]').click();
  await expect(page.locator('.calc')).toContainText('5 han');
  await page.locator('.calc [data-show-how]').click();
  const walk = page.locator('.fu-walk');
  await expect(walk).toContainText('This is already mangan');
  await expect(walk.locator('.fw-total')).toHaveCount(0);
  await walk.locator('[data-next]').click();
  await expect(walk.locator('.fw-total')).toHaveText('Fu: 20');
});

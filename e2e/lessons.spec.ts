import { test, expect, type Page } from '@playwright/test';

async function playOutHand(page: Page) {
  for (let i = 0; i < 600; i++) {
    if (await page.locator('.result').count()) return;
    const card = page.locator('.coach-card .btn').first();
    if (await card.count()) { await card.click(); continue; }
    const pass = page.locator('.action-bar [data-action="pass"]');
    if (await pass.count()) { await pass.click(); continue; }
    const b = page.locator('#a11y-hand button:not([disabled])');
    if (await b.count()) await b.last().evaluate((x: HTMLButtonElement) => x.click());
    await page.waitForTimeout(30);
  }
  throw new Error('hand never ended');
}

test('Lessons menu lists lesson 1 first and highlighted', async ({ page }) => {
  await page.goto('/?fast=1');
  await page.click('[data-choice="lessons"]');
  const first = page.locator('.lessons-panel [data-lesson]').first();
  await expect(first).toContainText('This isn\'t the matching game');
  await expect(first).toHaveClass(/next/);
});

test('finishing lesson 1 marks it done', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/?fast=1');
  await page.click('[data-choice="lessons"]');
  await page.locator('.lessons-panel [data-lesson="1"]').click();
  for (let i = 0; i < 20; i++) {
    const card = page.locator('.lesson-card');
    await expect(card).toBeVisible();
    if (await card.locator('[data-next]').count()) { await card.locator('[data-next]').click(); }
    else if (await card.locator('[data-practice]').count()) { await card.locator('[data-practice]').click(); break; }
    else await page.locator('#a11y-hand button:not([disabled])').first().evaluate((x: HTMLButtonElement) => x.click());
    await page.waitForTimeout(100);
  }
  await playOutHand(page);
  await page.locator('.result .next').click();
  await page.click('[data-choice="lessons"]');
  await expect(page.locator('.lessons-panel [data-lesson="1"]')).toHaveClass(/done/);
});

test('a wrong tap in a lesson shows a hint and keeps the step', async ({ page }) => {
  await page.goto('/?fast=1');
  await page.click('[data-choice="lessons"]');
  await page.locator('.lessons-panel [data-lesson="2"]').click();
  const card = page.locator('.lesson-card');
  await expect(card).toContainText('Tap a character tile');
  // a dots tile is the wrong answer
  await page.locator('#a11y-hand button[data-kind="10"]').first().evaluate((x: HTMLButtonElement) => x.click()); // 2 of dots
  await expect(page.locator('.lesson-card .lesson-hint')).toContainText('萬');
  await expect(card).toContainText('Tap a character tile');
  await page.locator('#a11y-hand button[data-kind="0"]').first().evaluate((x: HTMLButtonElement) => x.click());
  await expect(card).toContainText('Tap a dots tile');
});

test('leaving during the practice hand returns to the menu', async ({ page }) => {
  await page.goto('/?fast=1');
  await page.click('[data-choice="lessons"]');
  await page.locator('.lessons-panel [data-lesson="1"]').click();
  for (let i = 0; i < 20; i++) {
    const card = page.locator('.lesson-card');
    if (await card.locator('[data-next]').count()) await card.locator('[data-next]').click();
    else if (await card.locator('[data-practice]').count()) { await card.locator('[data-practice]').click(); break; }
    else await page.locator('#a11y-hand button:not([disabled])').first().evaluate((x: HTMLButtonElement) => x.click());
    await page.waitForTimeout(100);
  }
  await page.locator('.lesson-leave').click();
  await expect(page.locator('[data-choice="lessons"]')).toBeVisible();
  await page.click('[data-choice="new"]');
  await expect(page.locator('#a11y-hand button').first()).toBeAttached({ timeout: 20000 });
});

test('a repeated wrong tap pulses the hint', async ({ page }) => {
  await page.goto('/?fast=1');
  await page.click('[data-choice="lessons"]');
  await page.locator('.lessons-panel [data-lesson="2"]').click();
  await page.locator('#a11y-hand button[data-kind="10"]').first().evaluate((x: HTMLButtonElement) => x.click());
  await expect(page.locator('.lesson-card .lesson-hint')).toBeVisible();
  await page.locator('#a11y-hand button[data-kind="10"]').first().evaluate((x: HTMLButtonElement) => x.click());
  await expect(page.locator('.lesson-card.pulse')).toBeVisible();
});

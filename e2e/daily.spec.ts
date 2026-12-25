import { test, expect } from '@playwright/test';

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

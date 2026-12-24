import { test, expect } from '@playwright/test';
import { startGame, graduate } from './helpers';

test('your name and custom rules are saved and used by the next new game', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-choice="new"]')).toContainText('Rules: House Rules');
  await page.click('[data-choice="options"]');
  await page.fill('#opt-name', '  Gina  ');
  await page.click('#opt-edit');
  await page.click('[data-from="classic"]');
  await page.selectOption('#rule-tableFlip', 'true');
  await page.click('#rules-save');
  await expect(page.locator('#opt-rules')).toHaveValue('custom');
  await page.click('#opt-done');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('riichi-options')!));
  expect(stored.playerName).toBe('Gina');
  expect(stored.custom.tableFlip).toBe(true);
  expect(stored.custom.startingPoints).toBe(25000);
  await expect(page.locator('[data-choice="new"]')).toContainText('Rules: Custom');
  await startGame(page);
  await expect(page.locator('.player-label')).toContainText('Gina', { timeout: 20000 });
  await expect(page.locator('.player-label')).toContainText('25,000');
});

test('Options has the teaching switches, reset coach and a play-log line', async ({ page }) => {
  await graduate(page);   // the switches unlock on the road
  await page.goto('/');
  await page.click('[data-choice="options"]');
  await expect(page.locator('#opt-coach')).toBeChecked();
  await expect(page.locator('#opt-hints')).toBeChecked();
  await expect(page.locator('#opt-cards')).toHaveValue('standard');
  await expect(page.locator('.log-summary')).toContainText('Hands played: 0');
  await page.click('#opt-reset-coach');
  await expect(page.locator('.toast')).toContainText('Coach reset');
  await page.uncheck('#opt-coach');
  await page.selectOption('#opt-cards', 'everything');
  await page.click('#opt-done');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('riichi-options')!));
  expect([stored.coach, stored.termCards]).toEqual([false, 'everything']);
});

test('the safe-tile helper can stay on with hints off', async ({ page }) => {
  await graduate(page);
  await page.goto('/');
  await page.click('[data-choice="options"]');
  await page.locator('#opt-hints').uncheck();
  await page.locator('#opt-safety').selectOption('always');
  await page.locator('#opt-done').click();
  await page.goto('/?preset=opponentRiichi&fast=1');
  for (let i = 0; i < 60 && !(await page.locator('#a11y-hand button[data-safety]').count()); i++) {
    const got = page.locator('.coach-card').getByRole('button', { name: 'Got it' });
    if (await got.count()) await got.first().click().catch(() => {});
    await page.waitForTimeout(200);
  }
  await expect(page.locator('#a11y-hand button[data-safety]').first()).toBeAttached();
});

test('with the helper Off, the coach explains a riichi without pointing to markers (final review)', async ({ page }) => {
  await graduate(page);
  await page.goto('/');
  await page.click('[data-choice="options"]');
  await page.locator('#opt-coach').check();
  await page.locator('#opt-safety').selectOption('off');
  await page.locator('#opt-done').click();
  await page.goto('/?preset=opponentRiichi&fast=1');
  const card = page.locator('.coach-card', { hasText: 'declared riichi' });
  await expect(card).toBeVisible({ timeout: 15000 });
  await expect(card).not.toContainText('🛡');
  await expect(card).toContainText('already thrown');
  await expect(page.locator('#a11y-hand button[data-safety]')).toHaveCount(0);
});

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

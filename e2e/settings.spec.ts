import { test, expect } from '@playwright/test';

test('your name and custom rules are saved and used by the next new game', async ({ page }) => {
  await page.goto('/');
  await page.click('[data-choice="options"]');
  await page.fill('#opt-name', '  Gina  ');
  await page.click('#opt-edit');
  await page.click('[data-from="classic"]');
  await page.selectOption('#rule-tableFlip', 'true');
  await page.click('#rules-copy');
  await expect(page.locator('#rules-code')).toHaveValue(/^RMS1:\{.*"tableFlip":true/);
  await page.click('#rules-save');
  await expect(page.locator('#opt-rules')).toHaveValue('house');
  await page.click('#opt-done');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('riichi-options')!));
  expect(stored.playerName).toBe('Gina');
  expect(stored.custom.tableFlip).toBe(true);
  expect(stored.custom.startingPoints).toBe(25000);
  await expect(page.locator('[data-choice="new"]')).toContainText('Rules: House Rules');
  await page.click('[data-choice="new"]');
  await expect(page.locator('.player-label')).toContainText('Gina', { timeout: 20000 });
  await expect(page.locator('.player-label')).toContainText('25,000');
});

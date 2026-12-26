import { test, expect } from '@playwright/test';
import { untilMyTurn } from './helpers';

test('voice clips load for the players at the table and play when someone calls (the clip requests are made)', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', r => { const m = r.url().match(/voices\/([a-z]+)\.mp3$/); if (m) asked.push(m[1]); });
  await page.addInitScript(() => localStorage.setItem('riichi-options', JSON.stringify({ v: 2, coach: false, hints: false })));
  await page.goto('/?seed=8&fast=1');
  await untilMyTurn(page);
  await expect.poll(() => asked.length).toBeGreaterThanOrEqual(3);
  expect(asked).toContain('you');
});

test('Options: voices, reactions and your own voice can be switched, and the voices are credited', async ({ page }) => {
  await page.goto('/?fast=1');
  await page.click('[data-choice="options"]');
  const panel = page.locator('.options');
  await expect(panel.getByLabel('Voices')).toBeChecked();
  await expect(panel.getByLabel(/Reactions/)).toBeChecked();
  await expect(panel.getByLabel(/your own calls/)).toBeChecked();
  await panel.getByLabel(/Reactions/).uncheck();
  await expect(panel).toContainText('VOICEVOX:ずんだもん');
  await expect(panel).toContainText('VOICEVOX:波音リツ');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('riichi-sound') ?? '{}'));
  expect(saved.voiceExtras.reactions).toBe(false);
});

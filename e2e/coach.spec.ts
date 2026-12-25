import { test, expect, type Page } from '@playwright/test';
import { graduate } from './helpers';

// These tests turn the teaching off or seat stronger players: open the whole road first.
test.beforeEach(async ({ page }) => { await graduate(page); });

async function open(page: Page, preset: string, coach = true) {
  await page.addInitScript(c => localStorage.setItem('riichi-options', JSON.stringify({ v: 2, coach: c, hints: false })), coach);
  await page.goto(`/?preset=${preset}&fast=1`);
}

test('no-yaku pon pauses with Skip / Pon anyway, and Skip passes', async ({ page }) => {
  await open(page, 'noYakuPon');
  const card = page.locator('.coach-card');
  await expect(card).toBeVisible({ timeout: 20000 });
  await expect(card.locator('h3')).toContainText('No yaku');
  await expect(card.getByRole('button', { name: 'Skip' })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Pon anyway' })).toBeVisible();
  await card.getByRole('button', { name: 'Skip' }).click();
  await expect(page.locator('.coach-card h3', { hasText: 'No yaku' })).toHaveCount(0); // a later moment may show its own card
  await page.waitForTimeout(500);
  await expect(page.locator('#a11y-hand')).toHaveAttribute('data-count', /^(13|14)$/); // no pon: hand not reduced
  await expect(page.locator('.action-bar [data-action="pon"]')).toHaveCount(0);
});

test('Tell me more opens the no-yaku card while the coach card stays', async ({ page }) => {
  await open(page, 'noYakuPon');
  await page.locator('.coach-card .more').click({ timeout: 20000 });
  await expect(page.locator('.explainer .kanji')).toHaveText('役なし');
  await expect(page.locator('.coach-card')).toBeVisible();
});

test('coach off: no card, the pon offer is on the table', async ({ page }) => {
  await open(page, 'noYakuPon', false);
  await expect(page.locator('.action-bar [data-action="pon"]')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.coach-card')).toHaveCount(0);
});

test('an opponent riichi stops the game once to explain it', async ({ page }) => {
  await open(page, 'opponentRiichi');
  const card = page.locator('.coach-card');
  await expect(card.locator('h3')).toHaveText('An opponent declared riichi', { timeout: 20000 });
  await card.getByRole('button', { name: 'Got it' }).click();
  await expect(page.locator('.coach-card h3', { hasText: 'An opponent declared riichi' })).toHaveCount(0);
});

test('on a small iPhone (667x375) the coach card stays on screen', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto('/?preset=opponentRiichi&fast=1');
  const card = page.locator('.coach-card');
  await expect(card).toBeVisible({ timeout: 20000 });
  const b = (await card.boundingBox())!;
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(667);
  expect(b.width).toBeGreaterThanOrEqual(260);
  await expect(card.getByRole('button', { name: 'Got it' })).toBeInViewport({ ratio: 1 });
});

test('on a larger iPhone (844x390) the coach card keeps its place beside the table', async ({ page }) => {
  await page.goto('/?preset=opponentRiichi&fast=1');
  const card = page.locator('.coach-card');
  await expect(card).toBeVisible({ timeout: 20000 });
  const { computeTableLayout } = await import('../src/render/layout');
  const L = computeTableLayout(844, 390);
  expect(Math.round((await card.boundingBox())!.x)).toBe(L.callout.x);
});

test('nine different terminals and honors: the coach explains it, the Abort hand button is there, and discarding plays on', async ({ page }) => {
  await open(page, 'nineTerminals');
  const card = page.locator('.coach-card', { hasText: 'Nine terminals and honors' });
  await expect(card).toBeVisible({ timeout: 15000 });
  await expect(card).toContainText('thirteen orphans');
  await card.getByRole('button', { name: 'Got it' }).click();
  await expect(page.locator('.action-bar [data-action="abortive"]')).toBeVisible();
  await page.locator('#a11y-hand button[data-kind="12"]').first().evaluate((x: HTMLButtonElement) => x.click()); // throw the 4 of circles
  await expect(page.locator('.action-bar [data-action="abortive"]')).toHaveCount(0);
  await expect(page.locator('.result')).toHaveCount(0);
});

test('calling the hand off with nine terminals shows why, what happens next, and a card to tap', async ({ page }) => {
  await open(page, 'nineTerminals', false);
  await page.locator('.action-bar [data-action="abortive"]').click({ timeout: 20000 });
  const result = page.locator('.result');
  await expect(result).toContainText('Abortive draw');
  await expect(result).toContainText('You drew nine or more different terminals and honors');
  await expect(result).toContainText('same dealer deals again');
  await page.screenshot({ path: 'test-results/abortive.png' });
  await result.locator('.abort-why').click();
  await expect(page.locator('.term-card, .card')).toContainText('Kyūshu kyūhai');
});

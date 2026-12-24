import { test, expect, type Page } from '@playwright/test';
import { startGame, graduate } from './helpers';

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
  await startGame(page);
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

test('lesson 7 plays through riichi, the ippatsu win with ura dora, and the locked draw', async ({ page }) => {
  test.setTimeout(120000);
  await graduate(page);
  await page.goto('/?fast=1');
  await page.click('[data-choice="lessons"]');
  await page.locator('.lessons-panel [data-lesson="7"]').click();
  const card = page.locator('.lesson-card');
  await expect(card).toContainText('Declare riichi');
  await page.locator('.action-bar [data-action="riichi"]').click();
  await page.locator('#a11y-hand button[data-kind="27"]').first().evaluate((x: HTMLButtonElement) => x.click()); // the East
  await expect(card).toContainText('Ippatsu', { timeout: 15000 });
  await page.locator('.action-bar [data-action="tsumo"]').click();
  await expect(page.locator('.result')).toContainText('Ippatsu');
  await expect(page.locator('.result .dora-row')).toHaveCount(2); // dora and ura dora rows
  await expect(page.locator('.result .stick-note')).toContainText('You also take the riichi sticks on the table: +1,000.');
  await page.locator('.result .fu-line').click();
  const walk = page.locator('.fu-walk');
  await expect(walk).toContainText('Start: 20');
  await expect(walk).toContainText('Pinfu by tsumo is always 20.');
  await walk.locator('[data-done]').click();
  await expect(walk).toHaveCount(0);
  await expect(page.locator('.result')).toBeVisible();
  await page.locator('.result .next').click();
  await expect(card).toContainText('Ura dora');
  await card.locator('[data-next]').click();
  await expect(card).toContainText('locked');
  await expect(page.locator('#a11y-hand button:not([disabled])')).toHaveCount(1); // only the drawn tile can go
});

async function toPractice(page: import('@playwright/test').Page, lesson: number) {
  await page.click('[data-choice="lessons"]');
  await page.locator(`.lessons-panel [data-lesson="${lesson}"]`).click();
  for (let i = 0; i < 20; i++) {
    const card = page.locator('.lesson-card');
    if (await card.locator('[data-next]').count()) await card.locator('[data-next]').click();
    else if (await card.locator('[data-practice]').count()) { await card.locator('[data-practice]').click(); return; }
    else await page.locator('#a11y-hand button:not([disabled])').first().evaluate((x: HTMLButtonElement) => x.click());
    await page.waitForTimeout(100);
  }
}

test('leaving right away and starting a new game at once: no errors, a clean game', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await toPractice(page, 1);
  await page.locator('.lesson-leave').click();
  await startGame(page);
  await expect(page.locator('#a11y-hand button').first()).toBeAttached({ timeout: 20000 });
  await page.waitForTimeout(3000);
  expect(errors).toEqual([]);
});

test('leaving with the yaku list open leaves no overlay behind', async ({ page }) => {
  await page.goto('/?fast=1');
  await toPractice(page, 1);
  await page.locator('.yaku-button').click();
  await page.locator('.lesson-leave').click();
  await expect(page.locator('[data-choice="lessons"]')).toBeVisible();
  await expect(page.locator('.yaku-overlay, .result-bar')).toHaveCount(0);
});

for (const [w, h] of [[844, 390], [667, 375], [932, 430]]) {
  test(`lesson card never covers the call buttons (${w}x${h})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await graduate(page);
    await page.goto('/?fast=1');
    await page.click('[data-choice="lessons"]');
    await page.locator('.lessons-panel [data-lesson="8"]').click();
    const card = page.locator('.lesson-card');
    for (let i = 0; i < 30; i++) {
      await card.waitFor();
      if ((await card.textContent())!.includes('tap Ron')) break;
      if (await card.locator('[data-next]').count()) await card.locator('[data-next]').click();
      else { const a = page.locator('.action-bar button').first(); if (await a.count()) await a.click(); }
      await page.waitForTimeout(300);
    }
    await expect(page.locator('.action-bar [data-action="ron"]')).toBeVisible();
    await page.waitForTimeout(300);
    // every call button is the top element at its own centre, i.e. nothing sits on top of it
    const covered = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.action-bar button')].filter(b => {
      const r = b.getBoundingClientRect();
      return !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }).map(b => b.textContent));
    expect(covered).toEqual([]);
    // and the card is still fully on screen
    const r = await card.boundingBox();
    expect(r!.x).toBeGreaterThanOrEqual(0);
    expect(r!.y + r!.height).toBeLessThanOrEqual(h);
    await page.locator('.action-bar [data-action="ron"]').click();
    await expect(page.locator('.result h2').first()).toHaveText('You win!');
  });
}

test('the lessons list shows an Advanced section and the Scoring school pointer, and fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await graduate(page);
  await page.goto('/?fast=1');
  await page.click('[data-choice="lessons"]');
  await expect(page.locator('.lessons-sub')).toContainText('Advanced');
  await expect(page.locator('.lessons-panel [data-lesson="13"]')).toContainText('Reading the discards');
  await page.locator('[data-fu]').scrollIntoViewIfNeeded();
  await page.locator('[data-fu]').click();
  await expect(page.locator('.panel.school')).toBeVisible();
  await page.goto('/?fast=1');
  await page.click('[data-choice="lessons"]');
  const back = page.locator('.lessons-panel [data-back]');
  await back.scrollIntoViewIfNeeded();
  await expect(back).toBeInViewport();
  await back.click();
  await expect(page.locator('.lessons-panel')).toHaveCount(0);
});

test('lesson 13 hides the markers and its one-chance puzzle takes a hint, then the right tile', async ({ page }) => {
  await graduate(page);
  await page.goto('/?fast=1');
  await page.click('[data-choice="lessons"]');
  await page.locator('.lessons-panel [data-lesson="13"]').click();
  const card = page.locator('.lesson-card');
  await expect(card).toContainText('Read it yourself');
  await card.locator('.btn').first().click();
  await expect(card).toContainText('One chance');
  await expect(page.locator('#a11y-hand button[data-safety]')).toHaveCount(0);
  await page.locator('#a11y-hand button[data-kind="4"]').first().evaluate((x: HTMLButtonElement) => x.click()); // 5 of characters
  await expect(card).toContainText('just one 8 is left');
  await page.locator('#a11y-hand button[data-kind="17"]').first().evaluate((x: HTMLButtonElement) => x.click()); // 9 of circles
  await expect(card).toContainText('No chance');
});

test('lesson 13 runs to its practice hand, seated with Eleonora, Salvatore and Lorenzo', async ({ page }) => {
  test.setTimeout(120000);
  await graduate(page);
  await page.goto('/?fast=1');
  await page.click('[data-choice="lessons"]');
  await page.locator('.lessons-panel [data-lesson="13"]').click();
  const answers: Record<string, number> = { 'One chance': 17, 'The riichi tile': 11 }; // 9 and 3 of circles
  for (let i = 0; i < 20; i++) {
    const card = page.locator('.lesson-card');
    await expect(card).toBeVisible();
    if (await card.locator('[data-next]').count()) await card.locator('[data-next]').click();
    else if (await card.locator('[data-practice]').count()) { await card.locator('[data-practice]').click(); break; }
    else {
      const text = (await card.textContent()) ?? '';
      const kind = Object.entries(answers).find(([t]) => text.includes(t))?.[1];
      expect(kind, `a puzzle card: ${text}`).toBeDefined();
      await page.locator(`#a11y-hand button[data-kind="${kind}"]`).first().evaluate((x: HTMLButtonElement) => x.click());
    }
    await page.waitForTimeout(100);
  }
  await expect(page.locator('.lesson-card')).toHaveCount(0);
  const names = await page.locator('.who .name').allTextContents();
  for (const n of ['Eleonora', 'Salvatore', 'Lorenzo']) expect(names).toContain(n);
});

for (const [lesson, steps] of [
  [16, { 'Ready, but no yaku': ['riichi', 30], 'Ready with a yaku': [8] }],
  [17, { 'A call that pays': ['pon'], 'A call that kills': ['pass'] }],
  [18, { 'Protect the lead': [19], 'A cheap win is enough': [8] }],
] as const) {
  test(`lesson ${lesson}'s puzzles can be answered on the real table and it reaches its practice`, async ({ page }) => {
    test.setTimeout(120000);
    await graduate(page);
    await page.goto('/?fast=1');
    await page.click('[data-choice="lessons"]');
    await page.locator(`.lessons-panel [data-lesson="${lesson}"]`).click();
    for (let i = 0; i < 20; i++) {
      const card = page.locator('.lesson-card');
      await expect(card).toBeVisible();
      const text = (await card.textContent()) ?? '';
      const answer = Object.entries(steps).find(([t]) => text.includes(t))?.[1];
      if (answer) {
        for (const a of answer) {
          if (typeof a === 'string') await page.locator(`.action-bar [data-action="${a}"]`).click();
          else await page.locator(`#a11y-hand button[data-kind="${a}"]`).first().evaluate((x: HTMLButtonElement) => x.click());
        }
        await expect(card).not.toContainText(text.slice(0, 30));
      } else if (await card.locator('[data-next]').count()) await card.locator('[data-next]').click();
      else if (await card.locator('[data-practice]').count()) { await card.locator('[data-practice]').click(); break; }
      await page.waitForTimeout(100);
    }
    await expect(page.locator('.lesson-card')).toHaveCount(0);
    if (lesson === 18) await expect(page.locator('.who .name').first()).toBeAttached();
  });
}

test('advanced puzzles hide the ready panel and hint line; the practice card names the table and your own settings', async ({ page }) => {
  await graduate(page);
  await page.goto('/?fast=1');
  await page.click('[data-choice="lessons"]');
  await page.locator('.lessons-panel [data-lesson="15"]').click();
  const card = page.locator('.lesson-card');
  await card.locator('[data-next]').click();
  await expect(card).toContainText('Pick the wait');
  await expect(page.locator('.riichi-panel.show')).toHaveCount(0);
  await expect(page.locator('.hint-line.show')).toHaveCount(0);
  for (let i = 0; i < 12 && !(await card.locator('[data-practice]').count()); i++) {
    if (await card.locator('[data-next]').count()) await card.locator('[data-next]').click();
    else await page.locator('#a11y-hand button[data-kind="14"]').first().evaluate((x: HTMLButtonElement) => x.click()); // 6 of circles
    await page.waitForTimeout(100);
  }
  await expect(card).toContainText('Bianca, Lorenzo and Francesca');
  await expect(card).not.toContainText('★ players');
});

for (const [w, h] of [[667, 375], [568, 320]] as const) {
  test(`the lesson card stays on screen on a small phone (${w}x${h})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?fast=1');
    await page.click('[data-choice="lessons"]');
    await page.locator('.lessons-panel [data-lesson="2"]').click();
    const box = (await page.locator('.lesson-card').boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(w);
  });
}

test('leaving an advanced lesson during its cards brings the ready panel back (final review)', async ({ page }) => {
  await graduate(page);
  await page.goto('/?fast=1');
  await page.click('[data-choice="lessons"]');
  await page.locator('.lessons-panel [data-lesson="15"]').click();
  await page.locator('.lesson-card [data-next]').click();
  await expect(page.locator('.lesson-card')).toContainText('Pick the wait');
  await page.locator('.lesson-card [data-quit]').click();
  await page.click('[data-choice="lessons"]');
  await page.locator('.lessons-panel [data-lesson="7"]').click();
  await expect(page.locator('.lesson-card')).toContainText('Declare riichi');
  await expect(page.locator('.riichi-panel.show')).toBeVisible();
});

test('lesson 18\'s practice last hand ends on the final standings, so you see your place', async ({ page }) => {
  test.setTimeout(180000);
  await graduate(page);
  await page.goto('/?fast=1');
  await page.click('[data-choice="lessons"]');
  await page.locator('.lessons-panel [data-lesson="18"]').click();
  const answers: Record<string, number> = { 'Protect the lead': 19, 'A cheap win is enough': 8 };
  const card = page.locator('.lesson-card');
  for (let i = 0; i < 20; i++) {
    await expect(card).toBeVisible();
    const text = (await card.textContent()) ?? '';
    const kind = Object.entries(answers).find(([t]) => text.includes(t))?.[1];
    if (kind !== undefined) await page.locator(`#a11y-hand button[data-kind="${kind}"]`).first().evaluate((x: HTMLButtonElement) => x.click());
    else if (await card.locator('[data-next]').count()) await card.locator('[data-next]').click();
    else { await card.locator('[data-practice]').click(); break; }
    await page.waitForTimeout(100);
  }
  for (let hands = 0; hands < 8 && !(await page.locator('.panel h2', { hasText: 'Final standings' }).count()); hands++) {
    await playOutHand(page);
    await page.locator('.result .next').click();
    await page.waitForTimeout(300);
  }
  await expect(page.locator('.panel h2', { hasText: 'Final standings' })).toBeVisible();
});

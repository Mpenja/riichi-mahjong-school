import { test, expect, type Page } from '@playwright/test';

const openSchool = async (page: Page) => {
  await page.goto('/');
  await page.locator('[data-choice="school"]').click();
  await expect(page.locator('.school')).toBeVisible();
};
const uncovered = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.school button')].filter(b => {
  const r = b.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  const x = r.x + r.width / 2, y = r.y + r.height / 2;
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
  return !b.contains(document.elementFromPoint(x, y));
}).map(b => b.textContent));

/** Plays hands until the round ends (or `stopAfter` hands are done). Hands listed in `wrong` get their first question wrong. */
async function play(page: Page, wrong: number[] = [], stopAfter = 10) {
  for (let hand = 1; hand <= stopAfter; hand++) {
    await expect(page.locator('.school .sq-head')).toContainText(`Hand ${hand} of 10`);
    let first = true;
    for (;;) {
      const choice = wrong.includes(hand) && first ? page.locator('.school .choices button:not([data-ok])').first() : page.locator('.school .choices button[data-ok="1"]');
      await choice.click();
      first = false;
      const next = page.locator('.school [data-next]');
      const label = await next.textContent();
      await next.click();
      if (label !== 'Next question') break;
    }
  }
}

test('a perfect round on level 1 earns a star and opens level 2', async ({ page }) => {
  await openSchool(page);
  await page.locator('[data-level="step:1"]').click();
  await play(page);
  const end = page.locator('.school-end');
  await expect(end).toContainText('10 of 10 right.');
  await expect(end).toContainText('Gold star!');
  await expect(end).toContainText('Step by step level 2');
  await end.locator('[data-levels]').click();
  await expect(page.locator('[data-level="step:2"]')).not.toHaveClass(/locked/);
  await expect(page.locator('[data-level="step:1"]')).toContainText('★');
  await expect(page.locator('.school .star-count')).toHaveText('★ 1 of 10');
});

test('a round with wrong answers counts them', async ({ page }) => {
  await openSchool(page);
  await page.locator('[data-level="step:1"]').click();
  await play(page, [1, 2]);
  await expect(page.locator('.school-end')).toContainText('8 of 10 right.');
  await expect(page.locator('.school-end')).not.toContainText('Gold star!');
  await page.locator('.school-end [data-levels]').click();
  await expect(page.locator('[data-level="step:2"]')).not.toHaveClass(/locked/);
});

test('locked levels say what opens them', async ({ page }) => {
  await openSchool(page);
  await page.locator('[data-level="points:1"]').click();
  await expect(page.locator('.school')).toContainText('Score 8 of 10 on Step by step level 4 to open this.');
});

test('leaving mid-round records nothing', async ({ page }) => {
  await openSchool(page);
  await page.locator('[data-level="step:1"]').click();
  await play(page, [], 5);
  await page.locator('.school [data-back]').click();
  await expect(page.locator('[data-level="step:2"]')).toHaveClass(/locked/);
  await expect(page.locator('.school .star-count')).toHaveText('★ 0 of 10');
});

test('progress persists after reload', async ({ page }) => {
  await openSchool(page);
  await page.locator('[data-level="step:1"]').click();
  await play(page);
  await page.waitForTimeout(300);
  await page.goto('/');
  await expect(page.locator('[data-choice="school"]')).toContainText('★ 1 of 10');
  await page.locator('[data-choice="school"]').click();
  await expect(page.locator('[data-level="step:2"]')).not.toHaveClass(/locked/);
});

for (const [w, h] of [[667, 375], [932, 430]]) {
  test(`an exercise fits (${w}x${h})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await openSchool(page);
    await page.locator('[data-level="step:1"]').click();
    await expect(page.locator('.school .choices button')).toHaveCount(4);
    expect(await uncovered(page)).toEqual([]);
    await page.locator('.school .choices button[data-ok="1"]').click();
    expect(await uncovered(page)).toEqual([]);
  });
}

test('Show me how opens the walk-through on fu feedback', async ({ page }) => {
  await openSchool(page);
  await page.locator('[data-level="step:1"]').click();
  await page.locator('.school .choices button[data-ok="1"]').click();
  await page.locator('.school [data-next]').click();
  await expect(page.locator('.school .sq-q')).toContainText('How many fu?');
  await page.locator('.school .choices button[data-ok="1"]').click();
  await page.locator('.school [data-show-how]').click();
  await expect(page.locator('.fu-walk')).toBeVisible();
});

async function unlockAll(page: Page) {
  await page.goto('/');
  await page.waitForSelector('body[data-ready="1"]');
  await page.evaluate(() => new Promise<void>((res, rej) => {
    const req = indexedDB.open('riichi-school');
    req.onsuccess = () => {
      const tx = req.result.transaction('kv', 'readwrite');
      tx.objectStore('kv').put({ passed: ['step:1', 'step:2', 'step:3', 'step:4', 'points:1', 'points:2', 'points:3'], stars: [] }, 'riichi-school');
      tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
    };
    req.onerror = () => rej(req.error);
  }));
  await page.reload();
  await page.waitForSelector('body[data-ready="1"]');
}

test('review 3: in Points only level 4 at 667x375, Next is on screen after every answer', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await unlockAll(page);
  await page.locator('[data-choice="school"]').click();
  await page.locator('[data-level="points:4"]').click();
  for (let hand = 1; hand <= 10; hand++) {
    await page.locator('.school .choices button[data-ok="1"]').click();
    const next = page.locator('.school [data-next]');
    const box = (await next.boundingBox())!;
    expect(box.y + box.height, `hand ${hand}`).toBeLessThanOrEqual(375);
    await next.click();
  }
  await expect(page.locator('.school-end')).toContainText('10 of 10 right.');
});

test('review 4: a perfect round on an already-starred level still celebrates', async ({ page }) => {
  await openSchool(page);
  await page.locator('[data-level="step:1"]').click();
  await play(page);
  await page.locator('.school-end [data-again]').click();
  await play(page);
  await expect(page.locator('.school-end')).toContainText('Perfect round!');
});

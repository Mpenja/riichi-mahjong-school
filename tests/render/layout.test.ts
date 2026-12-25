import { computeTableLayout, type Rect } from '../../src/render/layout';

const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inside = (r: Rect, w: number, h: number) => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;

for (const [w, h] of [[844, 390], [896, 414], [667, 375]]) {
  test(`layout at ${w}x${h}`, () => {
    const L = computeTableLayout(w, h);
    expect(L.handTile.h / h).toBeGreaterThanOrEqual(0.12);
    expect(L.handTile.h / h).toBeLessThanOrEqual(0.14);
    const zones: [string, Rect][] = [['hand', L.hand], ['center', L.center], ['callout', L.callout], ['actionBar', L.actionBar],
      ...L.ponds.map((p, i) => [`pond${i}`, p] as [string, Rect]), ...L.walls.map((p, i) => [`wall${i}`, p] as [string, Rect]),
      ...L.oppLabels.map((p, i) => [`oppLabel${i + 1}`, p] as [string, Rect]), ...L.opponents.map((o, i) => [`opp${i + 1}`, o] as [string, Rect])];
    for (let i = 0; i < zones.length; i++) for (let j = i + 1; j < zones.length; j++)
      expect(overlap(zones[i][1], zones[j][1]), `${zones[i][0]} overlaps ${zones[j][0]}`).toBe(false);
    for (const [n, r] of [...zones, ['label', L.playerLabel] as [string, Rect]])
      expect(inside(r, w, h), `${n} outside`).toBe(true);
    expect(L.callout.x).toBeGreaterThanOrEqual(Math.max(...L.walls.map(r => r.x + r.w)));
    expect(L.hand.w).toBeGreaterThanOrEqual(L.handTile.w * 14);
    // each computer player's name tag is big enough for a line of text
    for (const r of L.oppLabels) { expect(r.h).toBeGreaterThanOrEqual(24); expect(r.w).toBeGreaterThanOrEqual(110); }
  });
}

describe('notched iPhones in landscape (safe-area insets)', () => {
  const iphone13 = { W: 844, H: 390, l: 47, r: 47 };
  test('nothing is placed under the notch or the rounded corners', () => {
    const { W, H, l, r } = iphone13;
    const L = computeTableLayout(W, H, { left: l, right: r });
    const rects = [L.hand, L.playerLabel, L.callout, L.actionBar, ...L.opponents, ...L.oppLabels, ...L.ponds, ...L.walls, L.center];
    for (const x of rects) { expect(x.x).toBeGreaterThanOrEqual(l); expect(x.x + x.w).toBeLessThanOrEqual(W - r + 0.5); }
    expect(L.width).toBe(W);
  });
  test('with no insets the layout is unchanged', () => {
    expect(computeTableLayout(844, 390, { left: 0, right: 0 })).toEqual(computeTableLayout(844, 390));
  });
  test('the player label is wide enough for a short name and 30,000 on every phone we target', () => {
    for (const [W, H, i] of [[844, 390, 47], [874, 402, 62], [667, 375, 0], [932, 430, 59]]) {
      const L = computeTableLayout(W, H, { left: i, right: i });
      expect(L.playerLabel.w, `${W}x${H}`).toBeGreaterThanOrEqual(52);   // fits "東 You" and "30,000"
    }
  });
});

describe('wall tiles lie like the discards in front of them (owner: walls ran the wrong way)', async () => {
  const { wallStacks } = await import('../../src/render/wallModel');
  for (const [w, h] of [[844, 390], [896, 414], [667, 375], [932, 430]]) test(`${w}x${h}`, () => {
    const L = computeTableLayout(w, h);
    const view = { breakSide: 0 as const, breakStack: 5, liveCount: 122, doraIndicators: [] };
    for (const st of wallStacks(view, L, false)) {
      const along = st.seat === 0 || st.seat === 2 ? st.rect.w : st.rect.h;
      const across = st.seat === 0 || st.seat === 2 ? st.rect.h : st.rect.w;
      expect(along, `seat ${st.seat}`).toBeLessThan(across);                 // short side along the wall
      expect(along / across, `seat ${st.seat}`).toBeGreaterThan(0.65);       // still a tile's shape (about 3:4)
    }
  });
});

test('the walls keep a gap from your hand and from the top player\'s tiles (final review)', () => {
  for (const [w, h] of [[844, 390], [896, 414], [667, 375], [568, 320], [932, 430]]) {
    const L = computeTableLayout(w, h);
    const bottom = L.walls[0], top = L.walls[2];
    expect(L.hand.y - (bottom.y + bottom.h), `${w}x${h} bottom`).toBeGreaterThanOrEqual(4);
    expect(top.y - (L.opponents[1].y + L.opponents[1].h), `${w}x${h} top`).toBeGreaterThanOrEqual(4);
  }
});

test('review: with a side panel taking width, your hand still fits in the space left', () => {
  for (const [W, H, panel] of [[568, 320, 190], [667, 375, 213], [844, 390, 270], [1280, 800, 280]]) {
    const L = computeTableLayout(W, H, { left: 0, right: panel });
    expect(L.hand.x, `${W}x${H}`).toBeGreaterThanOrEqual(0);
    expect(L.hand.x + L.hand.w, `${W}x${H}`).toBeLessThanOrEqual(W - panel);
  }
  // and the normal game is unchanged
  expect(computeTableLayout(844, 390).handTile.w).toBe(Math.round(Math.round(0.13 * 390) * 0.75));
});

test('review: the top player\'s name goes on whichever side of their tiles has more room', () => {
  for (const [W, H, panel] of [[1024, 768, 280], [568, 320, 190], [600, 580, 0], [660, 660, 0], [844, 390, 270], [844, 390, 0]]) {
    const L = computeTableLayout(W, H, { left: 0, right: panel });
    const top = L.opponents[1];
    const room = Math.max(W - panel - top.x - top.w, top.x - L.opponents[2].x - L.opponents[2].w);
    expect(L.oppLabels[1].w, `${W}x${H}+${panel}`).toBeGreaterThanOrEqual(room - 40);
  }
});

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

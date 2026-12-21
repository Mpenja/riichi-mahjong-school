import { wallStacks } from '../../src/render/wallModel';
import { computeTableLayout } from '../../src/render/layout';

const L = computeTableLayout(844, 390);
const view = { breakSide: 0 as const, breakStack: 9, liveCount: 70, doraIndicators: [{ id: 0, kind: 0, red: false }] };

test('the dead wall stays in line with the wall, with a gap before the end of the live wall', () => {
  // dice 9 on the dealer's own wall: dead wall = stacks 2..8; the live wall ends at stack 1
  const st = wallStacks(view, L, true).filter(s => s.seat === 0);
  expect(new Set(st.map(s => s.rect.y)).size).toBe(1);            // all on one line
  const farDead = st.find(s => s.index === 2)!, lastLive = st.find(s => s.index === 1)!;
  expect(farDead.dead).toBe(true); expect(lastLive.dead).toBe(false);
  const gap = lastLive.rect.x - (farDead.rect.x + farDead.rect.w); // seat 0: j grows leftward
  expect(gap).toBeGreaterThanOrEqual(farDead.rect.w * 0.4);
  const d8 = st.find(s => s.index === 8)!, l9 = st.find(s => s.index === 9)!;
  expect(Math.abs(d8.rect.x - (l9.rect.x + l9.rect.w))).toBeLessThan(0.01); // no gap at the break itself
});
test('when the dead wall wraps a corner, the gap is on the wall where it ends', () => {
  const v = { ...view, breakStack: 4 }; // dead = stacks 14..16 of the previous wall and 0..3 of this one
  const prev = wallStacks(v, L, true).filter(s => s.seat === 1);
  const far = prev.find(s => s.index === 14)!, last = prev.find(s => s.index === 13)!;
  expect(far.dead).toBe(true); expect(last.dead).toBe(false);
  expect(far.rect.y - (last.rect.y + last.rect.h)).toBeGreaterThanOrEqual(far.rect.h * 0.4); // seat 1: j grows downward
});
test('before the break opens there is no gap', () => {
  const st = wallStacks(view, L, false).filter(s => s.seat === 0).sort((a, b) => b.rect.x - a.rect.x);
  const xs = st.map(s => s.rect.x);
  const steps = xs.slice(1).map((x, i) => xs[i] - x);
  expect(Math.max(...steps) - Math.min(...steps)).toBeLessThan(0.01);
});
test('stacks stay inside their wall', () => {
  for (const s of wallStacks(view, L, true)) {
    const w = L.walls[s.seat];
    expect(s.rect.x).toBeGreaterThanOrEqual(w.x - 0.01);
    expect(s.rect.y).toBeGreaterThanOrEqual(w.y - 0.01);
    expect(s.rect.x + s.rect.w).toBeLessThanOrEqual(w.x + w.w + 0.01);
    expect(s.rect.y + s.rect.h).toBeLessThanOrEqual(w.y + w.h + 0.01);
  }
});

import { dealTimeline, deadWallSeat } from '../../src/render/dealSequence';
import { buildWall } from '../../src/engine/wall';
import { createRng } from '../../src/engine/rng';
import { WRC } from '../../src/engine/rules';

const wall = buildWall(WRC, createRng(4), 0, [4, 5]);

test('steps run dice → walls rise → break → flip dora → deal', () => {
  const t = dealTimeline(wall, false);
  expect(t.map(s => s.step)).toEqual(['dice', 'wallsRise', 'breakWall', 'flipDora', 'dealHands']);
  for (let i = 1; i < t.length; i++) expect(t[i].at).toBeGreaterThanOrEqual(t[i - 1].at + t[i - 1].duration);
  expect(t.every(s => s.duration > 0)).toBe(true);
});
test('reduced motion: every step takes no time', () => {
  expect(dealTimeline(wall, true).every(s => s.duration === 0 && s.at === 0)).toBe(true);
});
test('the dead wall breaks and the dora flips on the broken wall', () => {
  const t = dealTimeline(wall, false);
  expect(t.find(s => s.step === 'breakWall')?.seat).toBe(wall.breakSide);
  expect(t.find(s => s.step === 'flipDora')?.seat).toBe(wall.breakSide);
  // with a dice total of 2 the dora stack wraps onto the neighbouring wall
  const w2 = buildWall(WRC, createRng(4), 0, [1, 1]);
  expect(deadWallSeat(w2.breakSide, w2.breakStack, 2)).not.toBe(w2.breakSide);
});

test('the first hand of a game opens with a shuffle that builds the walls, instead of the walls rising', () => {
  const wall = { breakSide: 0 as const, breakStack: 5 };
  const steps = dealTimeline(wall, false, { shuffle: true }).map(s => s.step);
  expect(steps).toEqual(['shuffle', 'dice', 'breakWall', 'flipDora', 'dealHands']);
  expect(dealTimeline(wall, false).map(s => s.step)).toContain('wallsRise');
  const sh = dealTimeline(wall, false, { shuffle: true })[0];
  expect(sh.duration).toBeGreaterThanOrEqual(3500);
  expect(sh.duration).toBeLessThanOrEqual(5000);
});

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

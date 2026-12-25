import { stackTopColor } from '../../src/render/table';

test('a wall stack shows a tile back on top whether two tiles are left or one (owner: the lower tile showed white)', () => {
  const gold = 0xe9b949;
  expect(stackTopColor(2, gold)).toBe(gold);
  expect(stackTopColor(1, gold)).not.toBe(0xd9d2bf);
  // the lower tile is a back too, a shade darker because it sits lower
  const c = stackTopColor(1, gold);
  expect(c >> 16).toBeLessThan(gold >> 16);
  expect(Math.abs((c >> 16) - (gold >> 16))).toBeLessThan(40);
});

import { frontBands } from '../../src/render/table';
test('a side-wall stack shows the edges of the tiles that stand above the stack in front of it', () => {
  expect(frontBands(2, null)).toBe(2);   // nothing in front: both edges show
  expect(frontBands(2, 2)).toBe(0);      // same height in front: hidden
  expect(frontBands(2, 1)).toBe(1);      // a single tile in front: the top tile's edge still shows
  expect(frontBands(1, 2)).toBe(0);
});

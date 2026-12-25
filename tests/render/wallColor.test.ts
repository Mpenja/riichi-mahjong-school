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

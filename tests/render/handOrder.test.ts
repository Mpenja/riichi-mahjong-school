import { handOrder, handSortKey } from '../../src/render/hitTargets';
import { parseTiles } from '../../src/engine/tiles';

test('hand sorts winds, dragons, characters, bamboo, dots', () => {
  const hand = parseTiles('9p1s5m7z1z4z2p5s');
  expect(handOrder({ hand, justDrew: null }).map(t => t.kind)).toEqual(
    [27, 30, 33, 4, 18, 22, 10, 17]); // E N chun · 5m · 1s 5s · 2p 9p
});
test('winds in E S W N order and dragons white, green, red', () => {
  const kinds = [30, 28, 27, 29, 33, 31, 32];
  expect(kinds.sort((a, b) => handSortKey(a) - handSortKey(b))).toEqual([27, 28, 29, 30, 31, 32, 33]);
});
test('the drawn tile stays at the right end', () => {
  const hand = parseTiles('1z5m1p');
  const drawn = hand[0];
  expect(handOrder({ hand, justDrew: drawn }).at(-1)!.id).toBe(drawn.id);
});

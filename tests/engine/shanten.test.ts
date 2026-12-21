import { shanten, waits, acceptance } from '../../src/engine/shanten';
import { parseKinds } from '../../src/engine/tiles';

test('tenpai on a honor shanpon', () => {
  const h = parseKinds('123m456p789s1122z');
  expect(shanten(h, 0)).toBe(0);
  expect(waits(h, 0)).toEqual([27, 28]);
});
test('nine-sided wait', () => {
  expect(waits(parseKinds('1112345678999m'), 0)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
});
test('two away (honors need two more tiles to pair up twice)', () => {
  expect(shanten(parseKinds('123456789m1234z'), 0)).toBe(2);
});
test('chiitoitsu tenpai', () => {
  const h = parseKinds('1122m3344p5566s7z');
  expect(shanten(h, 0)).toBe(0);
  expect(waits(h, 0)).toEqual([33]);
});
test('complete hand is -1', () => {
  expect(shanten(parseKinds('123m456p789s11122z'), 0)).toBe(-1);
});
test('kokushi one away', () => {
  expect(shanten(parseKinds('19m19p19s1234566z'), 0)).toBe(0);
});
test('works with called melds', () => {
  expect(shanten(parseKinds('123m45p11z'), 2)).toBe(0);
  expect(waits(parseKinds('123m45p11z'), 2)).toEqual([11, 14]);
});
test('a wait you hold all four of is not a wait', () => {
  expect(waits(parseKinds('123m456p789s2222z'), 0)).toEqual([]);
});
test('acceptance lists improving tiles with remaining counts', () => {
  const hand = parseKinds('123m456p789s1135z');
  expect(shanten(hand, 0)).toBe(1);
  const visible = new Array(34).fill(0);
  hand.forEach(k => visible[k]++);
  visible[27]++; // one more East seen in a discard pond
  expect(acceptance(hand, 0, visible)).toEqual([
    { kind: 27, remaining: 1 }, { kind: 29, remaining: 3 }, { kind: 31, remaining: 3 },
  ]);
});

test('a lone honor tile and a 2-3 shape in a suit do not share cached results', () => {
  // the honor pattern "one East" and the suit pattern "2 and 3" once mapped to the same cache key,
  // so a lone East was scored as a half-built run and far-off hands looked ready
  expect(shanten(parseKinds('456m23p789s111z55z'), 0)).toBe(0);
  expect(shanten(parseKinds('123m5m456p9p789s3s1z'), 0)).toBe(2);
});

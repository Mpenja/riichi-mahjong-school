import { chiOptions, ponOption, openKanOption, closedKanOptions, addedKanOptions, forbiddenDiscardsAfterCall, riichiKanAllowed, canRiichi } from '../../src/engine/calls';
import { parseTiles, parseKinds } from '../../src/engine/tiles';
import { WRC, CLASSIC } from '../../src/engine/rules';
import { waits } from '../../src/engine/shanten';

const hand = parseTiles('245m556p77s');
const disc = (s: string) => ({ ...parseTiles(s)[0], id: 200 }); // id outside hand ids is fine for option logic

test('chi only from the left', () => {
  expect(chiOptions(hand, disc('3m'), false)).toEqual([]);
  const opts = chiOptions(hand, disc('3m'), true).map(o => o.map(t => t.kind).sort());
  expect(opts).toEqual([[1, 3], [3, 4]]); // 2-4 (kanchan pair) and 4-5
});
test('pon from anyone, open kan with three', () => {
  expect(ponOption(hand, disc('5p'))?.map(t => t.kind)).toEqual([13, 13]);
  expect(ponOption(hand, disc('9p'))).toBeNull();
  expect(openKanOption(parseTiles('555p1m'), disc('5p'))?.length).toBe(3);
});
test('closed and added kan options', () => {
  expect(closedKanOptions(parseTiles('5555p123m'))).toEqual([13]);
  expect(addedKanOptions(parseTiles('5p123m'), [{ type: 'pon', kinds: [13, 13, 13], open: true, from: 1 }])).toEqual([13]);
});
test('no swap-calling after chi 4-5 on 3m', () => {
  const meld = { type: 'chi' as const, kinds: [2, 3, 4], open: true, from: 3 as const, calledId: 8 };
  expect(forbiddenDiscardsAfterCall(meld).sort()).toEqual([2, 5]);
  const pon = { type: 'pon' as const, kinds: [13, 13, 13], open: true, from: 1 as const, calledId: 52 };
  expect(forbiddenDiscardsAfterCall(pon)).toEqual([13]);
});
test('kan after riichi only if waits do not change', () => {
  const before = parseTiles('111m456p789s2345s'.slice(0, 0) + '111m456p789s23s55z');
  const w = waits(before.map(t => t.kind), 0);
  expect(riichiKanAllowed(before, parseTiles('1m')[0], w)).toBe(true);
  const b2 = parseTiles('111m23m456p789s55z'); // waits 1m 4m 5z; after kan only 1m 4m
  expect(riichiKanAllowed(b2, parseTiles('1m')[0], waits(b2.map(t => t.kind), 0))).toBe(false);
});
test('riichi legality', () => {
  const ok = { closed: true, shanten: 0, points: 1000, liveWallRemaining: 4, rules: CLASSIC };
  expect(canRiichi(ok)).toEqual({ ok: true });
  expect(canRiichi({ ...ok, liveWallRemaining: 3 })).toEqual({ ok: false, reason: 'wall' });
  expect(canRiichi({ ...ok, points: 900 })).toEqual({ ok: false, reason: 'points' });
  expect(canRiichi({ ...ok, closed: false })).toEqual({ ok: false, reason: 'open' });
  expect(canRiichi({ ...ok, shanten: 1 })).toEqual({ ok: false, reason: 'not_tenpai' });
  expect(canRiichi({ ...ok, rules: WRC, liveWallRemaining: 1 })).toEqual({ ok: true });
  expect(canRiichi({ ...ok, rules: WRC, liveWallRemaining: 0 })).toEqual({ ok: false, reason: 'wall' });
  void parseKinds;
});

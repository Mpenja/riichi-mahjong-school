import { startRound, viewFor } from '../../src/engine/round';
import { riichiPreview } from '../../src/engine/riichiPreview';
import { WRC } from '../../src/engine/rules';
import { EAST, parseKinds, type Seat } from '../../src/engine/tiles';

const base = { seed: 7, dealer: 0 as Seat, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A' as const, rules: WRC };
const others: [string, string, string] = ['111m999m111p999p5m', '666m777m888m22p34p', '222z333z444z678s8p'];
const k = (s: string) => parseKinds(s)[0];

function viewWith(draw: string) {
  const s = startRound({ ...base, preset: { hands: ['234m567p345s23s99s', ...others], live: draw, dead: '5z5z5z5z6z6z6z6z7z7z7z7z1z1z' } });
  return viewFor(s, 0);
}

test('riichi preview lists each winning tile with how many remain and its ron and tsumo value', () => {
  const v = viewWith('1z');
  const east = v.hand.find(t => t.kind === EAST)!;
  const p = riichiPreview(v, east.id);
  expect(p.waits.map(w => w.kind)).toEqual([k('1s'), k('4s')]);
  expect(p.waits.map(w => w.remaining)).toEqual([4, 3]);
  // dealer riichi + pinfu: ron 2 han 30 fu = 2,900; tsumo adds menzen tsumo: 3 han 20 fu = 1,300 all = 3,900
  expect(p.waits.map(w => [w.ron, w.tsumo])).toEqual([[2900, 3900], [2900, 3900]]);
  expect(p.furiten).toBe(false);
  expect([p.min, p.max]).toEqual([2900, 3900]);
});

test('riichi preview marks furiten when the discard is one of the winning tiles, so ron is impossible', () => {
  const v = viewWith('4s');
  const four = v.hand.filter(t => t.kind === k('4s'))[1];
  const p = riichiPreview(v, four.id);
  expect(p.furiten).toBe(true);
  expect(p.waits.every(w => w.ron === null)).toBe(true);
  expect(p.waits.find(w => w.kind === k('4s'))!.remaining).toBe(2);
  expect(p.min).toBe(3900);
});

import { discardPreview } from '../../src/engine/riichiPreview';

const othersNo9m: [string, string, string] = ['111m555m111p999p5m', '666m777m888m22p34p', '222z333z444z678s8p'];
function viewOf(hand: string, draw: string, melds: string[] = [], others = others0) {
  const s = startRound({ ...base, preset: { hands: [hand, ...others], melds: [melds, [], [], []], live: draw, dead: '5z5z5z5z6z6z6z6z7z7z7z7z1z1z' } });
  return viewFor(s, 0);
}
const others0 = others;

test('without riichi, a closed hand with no yaku can only win by tsumo (menzen tsumo)', () => {
  const v = viewOf('234m567p333s23s99s', '1z');
  const p = discardPreview(v, v.hand.find(t => t.kind === EAST)!.id, false);
  expect(p.waits.map(w => w.kind)).toEqual([k('1s'), k('4s')]);
  expect(p.waits.every(w => w.ron === null)).toBe(true);
  expect(p.waits.every(w => w.tsumo !== null)).toBe(true);
  expect(p.noYaku).toBe(false);
});

test('an open hand with no yaku is tenpai but cannot win at all', () => {
  const v = viewOf('234m567p23s99s', '1z', ['pon:999m'], othersNo9m);
  const p = discardPreview(v, v.hand.find(t => t.kind === EAST)!.id, false);
  expect(p.waits.map(w => w.kind)).toEqual([k('1s'), k('4s')]);
  expect(p.waits.every(w => w.ron === null && w.tsumo === null)).toBe(true);
  expect(p.noYaku).toBe(true);
  expect([p.min, p.max]).toEqual([null, null]);
});

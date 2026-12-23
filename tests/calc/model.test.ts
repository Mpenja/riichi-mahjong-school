import { emptyHand, addTile, addCalled, addIndicator, copiesLeft, redsLeft, slotCount, maxIndicators, handReady, removeConcealed, removeCalled, type CalcHand, type CalcTile } from '../../src/calc/model';
import { parseKinds } from '../../src/engine/tiles';
import { WRC } from '../../src/engine/rules';
import { HOUSE_DEFAULT } from '../../src/app/settings';

const R = HOUSE_DEFAULT;
const t = (kind: number, red = false): CalcTile => ({ kind, red });
const fill = (h: CalcHand, s: string) => parseKinds(s).reduce((x, k) => addTile(x, t(k), R), h);

test('taps fill 13 slots then the winning tile', () => {
  let h = fill(emptyHand(), '123m456m789m123p5p');
  expect(h.concealed).toHaveLength(13); expect(h.win).toBeNull();
  h = addTile(h, t(9 + 4), R);
  expect(h.win).toEqual(t(13)); expect(handReady(h)).toBe(true);
  expect(addTile(h, t(20), R)).toBe(h);
});
test('no fifth copy', () => {
  let h = addTile(emptyHand(), t(4, true), R);
  h = fill(h, '555m');
  expect(copiesLeft(h, 4)).toBe(0);
  expect(addTile(h, t(4), R)).toBe(h);
});
test('red fives limited by the rules', () => {
  let h = addTile(addTile(emptyHand(), t(22, true), R), t(22, true), R);
  expect(h.concealed.filter(x => x.red)).toHaveLength(R.redFives.s);
  expect(addTile(h, t(22, true), R)).toBe(h);
  expect(redsLeft(emptyHand(), 'm', WRC)).toBe(WRC.redFives.m);
  h = addTile(emptyHand(), t(4, true), WRC);
  expect(h.concealed).toHaveLength(WRC.redFives.m >= 1 ? 1 : 0);
});
test('called sets shrink the slots', () => {
  let h = addCalled(emptyHand(), { type: 'pon', first: 33, red: false }, R) as CalcHand;
  expect(slotCount(h)).toBe(10);
  expect(typeof addCalled(h, { type: 'chi', first: 7, red: false }, R)).toBe('string');
  h = addCalled(h, { type: 'chi', first: 6, red: false }, R) as CalcHand;
  expect(slotCount(h)).toBe(7);
  expect(slotCount(removeCalled(h, 0))).toBe(10);
});
test('adding a called set to a full hand is refused', () => {
  const h = fill(emptyHand(), '123m456m789m123p5p');
  expect(addCalled(h, { type: 'pon', first: 33, red: false }, R)).toBe('Remove three tiles from your hand first.');
  expect(typeof addCalled(removeConcealed(removeConcealed(removeConcealed(h, 0), 0), 0), { type: 'pon', first: 33, red: false }, R)).not.toBe('string');
});
test('indicators count against four copies and the limit grows with kans', () => {
  let h = fill(emptyHand(), '111m');
  h = addIndicator(h, 'dora', 0);
  expect(copiesLeft(h, 0)).toBe(0);
  expect(maxIndicators(h)).toBe(1);
  expect(addIndicator(h, 'dora', 5)).toBe(h);
  h = addCalled(h, { type: 'ankan', first: 33, red: false }, R) as CalcHand;
  expect(maxIndicators(h)).toBe(2);
  expect(addIndicator(h, 'dora', 5).dora).toEqual([0, 5]);
});

import { defaultSituation, setSituation, allowed, toWinContext } from '../../src/calc/model';
import { EAST, SOUTH } from '../../src/engine/tiles';

const kanHand = () => addCalled(fill(emptyHand(), '123m456m789m1p'), { type: 'ankan', first: 33, red: false }, R) as CalcHand;
test('switching to ron clears tsumo-only options', () => {
  const h = kanHand();
  let { sit } = setSituation(h, defaultSituation(), { byTsumo: true, seatWind: EAST }, R);
  ({ sit } = setSituation(h, sit, { lastTile: true, rinshan: true, tenhou: false }, R));
  expect(sit.rinshan).toBe(true);
  ({ sit } = setSituation(h, sit, { byTsumo: false }, R));
  expect(sit.rinshan).toBe(false); expect(sit.lastTile).toBe(true);
  const plain = fill(emptyHand(), '123m456m789m123p5p');
  let s2 = setSituation(plain, defaultSituation(), { byTsumo: true, seatWind: EAST, tenhou: true }, R).sit;
  expect(s2.tenhou).toBe(true);
  s2 = setSituation(plain, s2, { byTsumo: false }, R).sit;
  expect(s2.tenhou).toBe(false);
});
test('turning riichi off clears ippatsu and ura indicators', () => {
  let h = fill(emptyHand(), '123m456m789m123p5p');
  let { sit, hand } = setSituation(h, defaultSituation(), { riichi: 'riichi', ippatsu: true }, R);
  hand = addIndicator(hand, 'ura', 30);
  expect(sit.ippatsu).toBe(true); expect(hand.ura).toEqual([30]);
  ({ sit, hand } = setSituation(hand, sit, { riichi: 'none' }, R));
  expect(sit.ippatsu).toBe(false); expect(hand.ura).toEqual([]);
  expect(allowed(hand, sit, R).ura).toBe(false);
});
test('riichi raises sticks to at least 1', () => {
  const h = emptyHand();
  expect(setSituation(h, defaultSituation(), { riichi: 'riichi' }, R).sit.sticks).toBe(1);
  expect(setSituation(h, { ...defaultSituation(), sticks: 3 }, { riichi: 'double' }, R).sit.sticks).toBe(3);
});
test('open called set disables riichi; a closed kan does not', () => {
  expect(allowed(kanHand(), defaultSituation(), R).riichi).toBe(true);
  const open = addCalled(emptyHand(), { type: 'pon', first: 33, red: false }, R) as CalcHand;
  expect(allowed(open, defaultSituation(), R).riichi).toBe(false);
  expect(setSituation(open, defaultSituation(), { riichi: 'riichi' }, R).sit.riichi).toBe('none');
});
test('toWinContext maps last tile, dealer and red fives', () => {
  let h = fill(emptyHand(), '123m456m789m123p5p');
  h = addTile(h, t(13, true), R);
  const sit = setSituation(h, defaultSituation(), { byTsumo: true, lastTile: true, seatWind: EAST }, R).sit;
  const ctx = toWinContext(h, sit, R);
  expect(ctx.haitei).toBe(true); expect(ctx.houtei).toBe(false); expect(ctx.isDealer).toBe(true);
  expect(ctx.redCount).toBe(1); expect(ctx.concealed).toHaveLength(14); expect(ctx.winTile).toBe(13);
  expect(toWinContext(h, { ...sit, byTsumo: false, seatWind: SOUTH }, R)).toMatchObject({ haitei: false, houtei: true, isDealer: false });
});

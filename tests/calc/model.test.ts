import { emptyHand, addTile, addCalled, addRedToSet, addIndicator, copiesLeft, redsLeft, slotCount, maxIndicators, handReady, removeConcealed, removeCalled, type CalcHand, type CalcTile } from '../../src/calc/model';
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
  let h = addCalled(emptyHand(), { type: 'pon', first: 33, red: 0 }, R) as CalcHand;
  expect(slotCount(h)).toBe(10);
  expect(typeof addCalled(h, { type: 'chi', first: 7, red: 0 }, R)).toBe('string');
  h = addCalled(h, { type: 'chi', first: 6, red: 0 }, R) as CalcHand;
  expect(slotCount(h)).toBe(7);
  expect(slotCount(removeCalled(h, 0, R))).toBe(10);
});
test('adding a called set to a full hand is refused', () => {
  const h = fill(emptyHand(), '123m456m789m123p5p');
  expect(addCalled(h, { type: 'pon', first: 33, red: 0 }, R)).toBe('Remove three tiles from your hand first.');
  expect(typeof addCalled(removeConcealed(removeConcealed(removeConcealed(h, 0), 0), 0), { type: 'pon', first: 33, red: 0 }, R)).not.toBe('string');
});
test('indicators count against four copies and the limit grows with kans', () => {
  let h = fill(emptyHand(), '111m');
  h = addIndicator(h, 'dora', t(0), R);
  expect(copiesLeft(h, 0)).toBe(0);
  expect(maxIndicators(h, R)).toBe(1);
  expect(addIndicator(h, 'dora', t(5), R)).toBe(h);
  h = addCalled(h, { type: 'ankan', first: 33, red: 0 }, R) as CalcHand;
  expect(maxIndicators(h, R)).toBe(2);
  expect(addIndicator(h, 'dora', t(5), R).dora.map(x => x.kind)).toEqual([0, 5]);
});

import { defaultSituation, setSituation, allowed, toWinContext } from '../../src/calc/model';
import { EAST, SOUTH } from '../../src/engine/tiles';

const kanHand = () => addCalled(fill(emptyHand(), '123m456m789m1p'), { type: 'ankan', first: 33, red: 0 }, R) as CalcHand;
test('switching to ron clears tsumo-only options', () => {
  const h = kanHand();
  let { sit } = setSituation(h, defaultSituation(), { byTsumo: true, seatWind: EAST }, R);
  ({ sit } = setSituation(h, sit, { rinshan: true }, R));
  expect(sit.rinshan).toBe(true);
  ({ sit } = setSituation(h, sit, { byTsumo: false }, R));
  expect(sit.rinshan).toBe(false);

  const plain = fill(emptyHand(), '123m456m789m123p5p');
  let s2 = setSituation(plain, defaultSituation(), { byTsumo: true, seatWind: EAST, tenhou: true }, R).sit;
  expect(s2.tenhou).toBe(true);
  s2 = setSituation(plain, s2, { byTsumo: false }, R).sit;
  expect(s2.tenhou).toBe(false);
});
test('turning riichi off clears ippatsu and ura indicators', () => {
  let h = fill(emptyHand(), '123m456m789m123p5p');
  let { sit, hand } = setSituation(h, defaultSituation(), { riichi: 'riichi', ippatsu: true }, R);
  hand = addIndicator(hand, 'ura', t(30), R);
  expect(sit.ippatsu).toBe(true); expect(hand.ura.map(x => x.kind)).toEqual([30]);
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
  const open = addCalled(emptyHand(), { type: 'pon', first: 33, red: 0 }, R) as CalcHand;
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

// Final review fixes
import { CLASSIC } from '../../src/engine/rules';
const plain = () => fill(emptyHand(), '123m456m789m123p5p');
test('review 1: last tile and after-a-kan / robbing-a-kan exclude each other; the newest choice wins', () => {
  const h = kanHand();
  let sit = setSituation(h, defaultSituation(), { byTsumo: true, lastTile: true }, R).sit;
  sit = setSituation(h, sit, { rinshan: true }, R).sit;
  expect([sit.rinshan, sit.lastTile]).toEqual([true, false]);
  sit = setSituation(h, sit, { lastTile: true }, R).sit;
  expect([sit.rinshan, sit.lastTile]).toEqual([false, true]);
  let ron = setSituation(plain(), defaultSituation(), { lastTile: true }, R).sit;
  ron = setSituation(plain(), ron, { chankan: true }, R).sit;
  expect([ron.chankan, ron.lastTile]).toEqual([true, false]);
  expect(toWinContext(h, { ...sit, rinshan: true, lastTile: true }, R).haitei).toBe(false);   // engine context is safe either way
});
test('review 1: a kan (after a kan, robbing a kan) clears ippatsu', () => {
  const h = kanHand();
  let sit = setSituation(h, defaultSituation(), { byTsumo: true, riichi: 'riichi', ippatsu: true }, R).sit;
  sit = setSituation(h, sit, { rinshan: true }, R).sit;
  expect([sit.ippatsu, sit.rinshan]).toEqual([false, true]);
  let ron = setSituation(plain(), defaultSituation(), { riichi: 'riichi', ippatsu: true }, R).sit;
  ron = setSituation(plain(), ron, { chankan: true }, R).sit;
  expect(ron.ippatsu).toBe(false);
});
test('review 1: renhou is for non-dealers only', () => {
  const rules = { ...R, renhou: 'yakuman' as const };
  expect(allowed(plain(), { ...defaultSituation(), seatWind: EAST }, rules).renhou).toBe(false);
  expect(allowed(plain(), defaultSituation(), rules).renhou).toBe(true);
});
test('review 1: riichi and first-turn wins exclude each other', () => {
  const h = plain();
  let sit = setSituation(h, defaultSituation(), { byTsumo: true, seatWind: EAST, tenhou: true }, R).sit;
  sit = setSituation(h, sit, { riichi: 'riichi' }, R).sit;
  expect([sit.riichi, sit.tenhou]).toEqual(['riichi', false]);
  sit = setSituation(h, sit, { tenhou: true }, R).sit;
  expect([sit.riichi, sit.tenhou]).toEqual(['none', true]);
});
test('review 2: no kan dora indicators when the rules have kan dora off', () => {
  const noKanDora = { ...R, kanDora: false };
  const h = kanHand();
  expect(maxIndicators(h, R)).toBe(2);
  expect(maxIndicators(h, noKanDora)).toBe(1);
  expect(addIndicator(addIndicator(h, 'dora', t(5), noKanDora), 'dora', t(6), noKanDora).dora.map(x => x.kind)).toEqual([5]);
});
test('review 3: plain fives are capped by the red fives in the set', () => {
  let h = fill(emptyHand(), '555m');                       // Classic: one red 5m, so three plain
  h = parseKinds('5m').reduce((x, k) => addTile(x, t(k), CLASSIC), fill(emptyHand(), '555m'));
  expect(h.concealed.filter(x => x.kind === 4)).toHaveLength(3);
  expect(addTile(h, t(4, true), CLASSIC).concealed).toHaveLength(4);
});
test('review 3: a pon or kan of fives takes the reds it must have, and they all count', () => {
  const pon = addCalled(emptyHand(), { type: 'pon', first: 22, red: 0 }, R) as CalcHand;   // House: two red 5s, two plain
  expect(pon.called[0].red).toBe(1);
  const kan = addCalled(emptyHand(), { type: 'kan', first: 22, red: 0 }, R) as CalcHand;
  expect(kan.called[0].red).toBe(2);
  expect(toWinContext(kan, defaultSituation(), R).redCount).toBe(2);
  expect(redsLeft(kan, 's', R)).toBe(0);
});
test('review 3: a red five can be added to a called set while reds are left', () => {
  let h = addCalled(emptyHand(), { type: 'pon', first: 22, red: 0 }, R) as CalcHand;   // starts with the one red it must have
  h = addRedToSet(h, 0, R);
  expect(h.called[0].red).toBe(2);
  expect(addRedToSet(h, 0, R)).toBe(h);                                              // House has only two red 5s of bamboo
  const chi = addCalled(emptyHand(), { type: 'chi', first: 2, red: 0 }, R) as CalcHand;   // 345m: one five
  expect(addRedToSet(addRedToSet(chi, 0, R), 0, R).called[0].red).toBe(1);
});

// Owner-approved follow-ups
test('follow-up 1: switching ron/tsumo clears last tile', () => {
  const h = plain();
  let sit = setSituation(h, defaultSituation(), { byTsumo: true, lastTile: true }, R).sit;
  sit = setSituation(h, sit, { byTsumo: false }, R).sit;
  expect(sit.lastTile).toBe(false);
  sit = setSituation(h, { ...sit, lastTile: true }, { byTsumo: false }, R).sit;   // same value again: nothing switched
  expect(sit.lastTile).toBe(true);
});
test('follow-up 2: no ura picker when the rules have no ura dora', () => {
  const sit = { ...defaultSituation(), riichi: 'riichi' as const };
  expect(allowed(plain(), sit, R).ura).toBe(true);
  expect(allowed(plain(), sit, { ...R, uraDora: false }).ura).toBe(false);
});
test('follow-up 6: a red five used as an indicator counts against the red fives', () => {
  let h = addIndicator(emptyHand(), 'dora', t(4, true), R);              // House: one red 5m, now the indicator
  expect(redsLeft(h, 'm', R)).toBe(0);
  expect(addTile(h, t(4, true), R).concealed).toHaveLength(0);
  h = addIndicator(emptyHand(), 'dora', t(4), R);
  expect(toWinContext(h, defaultSituation(), R).doraIndicators).toEqual([4]);
});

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

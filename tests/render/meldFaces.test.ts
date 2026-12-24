import { meldFaces } from '../../src/render/hitTargets';
import { isRedId } from '../../src/engine/tiles';
import { WRC } from '../../src/engine/rules';
import { HOUSE_DEFAULT } from '../../src/app/settings';
import type { Meld } from '../../src/engine/agari';

const H = HOUSE_DEFAULT;   // red fives: 1 character, 1 dot, 2 bamboo
const id = (kind: number, copy: number) => kind * 4 + copy;

test('a red five in a chi keeps its red face on the table', () => {
  const chi: Meld = { type: 'chi', kinds: [3, 4, 5], open: true, tileIds: [id(3, 1), id(4, 0), id(5, 2)] };   // 4m, red 5m (copy 0), 6m
  expect(meldFaces(chi, H)).toEqual([
    { kind: 3, red: false, hidden: false }, { kind: 4, red: true, hidden: false }, { kind: 5, red: false, hidden: false },
  ]);
});
test('a pon of fives shows each red it holds', () => {
  const pon: Meld = { type: 'pon', kinds: [22, 22, 22], open: true, tileIds: [id(22, 0), id(22, 1), id(22, 3)] };   // bamboo: copies 0 and 1 are red
  expect(meldFaces(pon, H).map(f => f.red)).toEqual([true, true, false]);
});
test('no reds when the rules have none', () => {
  const pon: Meld = { type: 'pon', kinds: [4, 4, 4], open: true, tileIds: [id(4, 0), id(4, 1), id(4, 2)] };
  expect(meldFaces(pon, WRC).some(f => f.red)).toBe(false);
});
test('a closed kan hides its two end tiles', () => {
  const kan: Meld = { type: 'kan', kinds: [13, 13, 13, 13], open: false, tileIds: [id(13, 0), id(13, 1), id(13, 2), id(13, 3)] };
  expect(meldFaces(kan, H).map(f => f.hidden)).toEqual([true, false, false, true]);
});
test('isRedId matches how the wall makes red fives', () => {
  expect(isRedId(id(4, 0), H)).toBe(true);
  expect(isRedId(id(4, 1), H)).toBe(false);
  expect(isRedId(id(22, 1), H)).toBe(true);
  expect(isRedId(id(3, 0), H)).toBe(false);
});

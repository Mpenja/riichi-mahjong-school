import { decompose, type Meld } from '../../src/engine/agari';
import { parseKinds } from '../../src/engine/tiles';

const pon = (k: number): Meld => ({ type: 'pon', kinds: [k, k, k], open: true, from: 1 });

test('standard hand has one decomposition', () => {
  const d = decompose(parseKinds('123m456p789s11122z'), []);
  expect(d.length).toBe(1);
  expect(d[0].form).toBe('standard');
});
test('111222333 reads as triplets and as runs', () => {
  const d = decompose(parseKinds('111222333m11p'), [pon(31)]);
  expect(d.length).toBe(2);
  const kinds = d.map(x => x.form === 'standard' ? x.blocks.map(b => b.type).sort().join() : '').sort();
  expect(kinds).toEqual(['run,run,run', 'triplet,triplet,triplet']);
});
test('seven pairs', () => {
  const d = decompose(parseKinds('1122m3344p5566s77z'), []);
  expect(d.some(x => x.form === 'chiitoitsu')).toBe(true);
});
test('thirteen orphans', () => {
  const d = decompose(parseKinds('119m19p19s1234567z'), []);
  expect(d).toEqual([{ form: 'kokushi', pair: 0 }]);
});
test('four of a kind is not two pairs', () => {
  expect(decompose(parseKinds('1111m2233p4455s66z'), [])).toEqual([]);
});
test('incomplete hand', () => {
  expect(decompose(parseKinds('123m456p789s1112z'), [])).toEqual([]);
});
test('ryanpeikou hand is both standard and chiitoitsu', () => {
  const forms = decompose(parseKinds('112233m445566p77s'), []).map(d => d.form).sort();
  expect(forms).toEqual(['chiitoitsu', 'standard']);
});

import 'fake-indexeddb/auto';
import { loadRoad, saveRoad } from '../../src/persist/road';
import { kvSet } from '../../src/persist/save';
import { emptyRoad } from '../../src/road/road';

test('bad saved road loads empty', async () => {
  expect(await loadRoad()).toEqual(emptyRoad());
  await kvSet('road', { v: 9, junk: true });
  expect(await loadRoad()).toEqual(emptyRoad());
  await kvSet('road', { v: 1, awarded: { a: 'x', b: 20 }, recent: 'no', graduated: 'yes', placementSeed: 'z' });
  expect(await loadRoad()).toEqual({ ...emptyRoad(), awarded: { b: 20 } });
});
test('a saved road comes back, placement seed included', async () => {
  const s = { ...emptyRoad(), awarded: { 'first:win': 20 }, recent: [{ label: 'First win', pts: 20 }], placementSeed: 1234 };
  await saveRoad(s);
  expect(await loadRoad()).toEqual(s);
});

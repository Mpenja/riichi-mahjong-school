import 'fake-indexeddb/auto';
import { loadStats, saveStats } from '../../src/persist/stats';
import { kvSet } from '../../src/persist/save';
import { emptyStats } from '../../src/stats/record';

test('bad saved stats load empty', async () => {
  const fresh = await loadStats();
  expect(fresh.hands).toEqual([]);
  expect(fresh.games).toEqual([]);
  await kvSet('stats', { v: 7 });
  expect((await loadStats()).hands).toEqual([]);
  await kvSet('stats', { v: 1, since: 5, hands: 'x', games: [] });
  expect((await loadStats()).hands).toEqual([]);
});
test('saved stats come back', async () => {
  const d = { ...emptyStats(), since: 11, games: [{ id: 'a', at: 1, place: 2 as const, score: 30000, ruleset: 'wrc', placement: false }] };
  await saveStats(d);
  expect(await loadStats()).toEqual(d);
});
test('garbled saved entries are dropped', async () => {
  await kvSet('stats', { v: 1, since: 5, hands: [null, 3, { gameId: 'a', result: 'won', riichi: false, called: false, scoreChange: 0 }], games: [null, { id: 'a', place: 1, score: 1, at: 1 }, { id: 'b' }] });
  const d = await loadStats();
  expect(d.hands).toHaveLength(1);
  expect(d.games).toHaveLength(1);
});

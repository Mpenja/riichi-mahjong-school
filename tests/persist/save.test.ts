import 'fake-indexeddb/auto';
import { saveGame, loadGame, clearGame, roundLabel } from '../../src/persist/save';
import { newGame } from '../../src/engine/game';
import { legalActions, applyAction } from '../../src/engine/round';
import { WRC } from '../../src/engine/rules';
import { SOUTH, type Seat } from '../../src/engine/tiles';
import { set, createStore } from 'idb-keyval';
const testStore = () => createStore('riichi-school', 'kv');

const players = [{ seat: 0 as Seat, kind: 'human' as const }, ...[1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: 'enzo' }))];

beforeEach(async () => { await clearGame(); });

test('save and load round-trip', async () => {
  const g = newGame(WRC, 5, players);
  expect((await saveGame(g)).ok).toBe(true);
  const back = await loadGame();
  expect(back?.game).toEqual(g);
  expect(back?.version).toBe(1);
});
test('round label', () => {
  expect(roundLabel(SOUTH, 2)).toBe('South 2');
});
test('corrupt or old saves load as null', async () => {
  await set('riichi-save', { version: 0, game: {} }, testStore());
  expect(await loadGame()).toBeNull();
  await set('riichi-save', 'garbage', testStore());
  expect(await loadGame()).toBeNull();
});
test('a save taken in a claim window resumes with the same choices', async () => {
  let g = newGame(WRC, 21, players);
  let r = g.round;
  // advance until someone has a claim option
  for (let i = 0; i < 400 && r.awaiting.kind !== 'claims' && !r.result; i++) {
    const seat = (r.awaiting as { seat: Seat }).seat;
    r = applyAction(r, seat, legalActions(r, seat).find(a => a.type === 'discard')!).state;
  }
  expect(r.awaiting.kind).toBe('claims');
  g = { ...g, round: r };
  await saveGame(g);
  const back = (await loadGame())!.game;
  for (const seat of [0, 1, 2, 3] as Seat[]) expect(legalActions(back.round, seat)).toEqual(legalActions(r, seat));
});
test('a storage failure does not throw', async () => {
  const real = globalThis.indexedDB;
  // @ts-expect-error simulate a browser with storage blocked
  globalThis.indexedDB = { open() { throw new Error('blocked'); } };
  try {
    vi.resetModules();
    const fresh = await import('../../src/persist/save');
    await expect(fresh.saveGame(newGame(WRC, 1, players))).resolves.toEqual({ ok: false });
    await expect(fresh.storageAvailable()).resolves.toBe(false);
    await expect(fresh.loadGame()).resolves.toBeNull();
  } finally { globalThis.indexedDB = real; }
});

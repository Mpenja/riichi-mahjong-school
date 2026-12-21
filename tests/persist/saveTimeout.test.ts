vi.mock('idb-keyval', () => ({
  createStore: () => ({}),
  set: () => new Promise(() => {}),       // a storage layer that never answers
  get: () => new Promise(() => {}),
  del: () => new Promise(() => {}),
}));
import { saveGame, loadGame, storageAvailable, STORAGE_TIMEOUT_MS } from '../../src/persist/save';
import { newGame } from '../../src/engine/game';
import { WRC } from '../../src/engine/rules';
import type { Seat } from '../../src/engine/tiles';

const players = [0, 1, 2, 3].map(s => (s === 0 ? { seat: 0 as Seat, kind: 'human' as const } : { seat: s as Seat, kind: 'bot' as const, botId: 'enzo' }));

test('a storage call that never settles gives up instead of blocking play', async () => {
  vi.useFakeTimers();
  const g = newGame(WRC, 1, players);
  const results = Promise.all([saveGame(g), loadGame(), storageAvailable()]);
  await vi.advanceTimersByTimeAsync(STORAGE_TIMEOUT_MS + 10);
  await expect(results).resolves.toEqual([{ ok: false }, null, false]);
  vi.useRealTimers();
});

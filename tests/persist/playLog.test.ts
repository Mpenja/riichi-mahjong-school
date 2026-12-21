import 'fake-indexeddb/auto';
import { newGame, type GameState } from '../../src/engine/game';
import type { RoundResult } from '../../src/engine/round';
import { WRC } from '../../src/engine/rules';
import type { Seat } from '../../src/engine/tiles';
import { emptyCoach, recordMoment } from '../../src/teach/coach';
import { LOG_CAP, appendHand, handRecordFor, loadCoach, loadLog, logIO, pushCapped, resetCoach, saveCoach, type HandRecord } from '../../src/persist/playLog';

const players = [{ seat: 0 as Seat, kind: 'human' as const }, ...[1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: 'enzo' }))];
const g0 = () => newGame(WRC, 4, players);
const score = { han: 3, fu: 30, yaku: [], dora: 0, ura: 0, red: 0, fuParts: [], limit: null, yakumanCount: 0, basePoints: 960 };
const win = (seat: Seat, from: Seat | null): RoundResult => ({ type: 'win', wins: [{ seat, from, score, hand: [], winTile: { id: 0, kind: 0, red: false } } as never],
  payments: [{ from: from ?? ((seat + 1) % 4) as Seat, to: seat, amount: 3900 }], doraIndicators: [], uraIndicators: null });
const done = (g: GameState, result: RoundResult): GameState => ({ ...g, round: { ...g.round, result } });
const rec = (n: number): HandRecord => ({ at: n, ruleset: 'wrc', seatWind: 27, dealer: false, result: 'other', called: false, riichi: false, moments: [] });

test('pushCapped keeps the newest 5000', () => {
  let list: HandRecord[] = [];
  for (let i = 0; i < LOG_CAP + 3; i++) list = pushCapped(list, rec(i), LOG_CAP);
  expect(LOG_CAP).toBe(5000);
  expect(list).toHaveLength(5000);
  expect(list[0].at).toBe(3);
  expect(list.at(-1)!.at).toBe(5002);
});

test('handRecordFor: win by seat 0 → won with han/points; seat 0 loser → dealt_in; draw with seat 0 tenpai → draw_ready', () => {
  const g = g0();
  const r = handRecordFor(done(g, win(0, 2)), [{ id: 'first_tenpai', good: true }]);
  expect(r).toMatchObject({ result: 'won', han: 3, points: 3900, ruleset: 'wrc', moments: [{ id: 'first_tenpai', good: true }] });
  expect(handRecordFor(done(g, win(1, 0)), []).result).toBe('dealt_in');
  expect(handRecordFor(done(g, win(1, null)), []).result).toBe('tsumo_against');
  expect(handRecordFor(done(g, { type: 'exhaustive', tenpai: [0], nagashi: [], payments: [] }), []).result).toBe('draw_ready');
  expect(handRecordFor(done(g, { type: 'exhaustive', tenpai: [2], nagashi: [], payments: [] }), []).result).toBe('draw_not_ready');
});

test('log round-trips through storage', async () => {
  await appendHand(rec(1));
  await appendHand(rec(2));
  const log = await loadLog();
  expect(log.version).toBe(1);
  expect(log.hands.slice(-2).map(h => h.at)).toEqual([1, 2]);
});

test('corrupt or old-version log loads as empty', async () => {
  const realGet = logIO.get;
  logIO.get = async () => ({ version: 0, hands: 'nope' });
  expect(await loadLog()).toEqual({ version: 1, hands: [], lessons: [] });
  logIO.get = realGet;
});

test('log write failure resolves without throwing', async () => {
  const realSet = logIO.set;
  logIO.set = async () => { throw new Error('quota'); };
  await expect(appendHand(rec(9))).resolves.toBeUndefined();
  await expect(saveCoach(emptyCoach())).resolves.toBeUndefined();
  logIO.set = realSet;
});

test('coach state round-trips; resetCoach returns emptyCoach()', async () => {
  const s = recordMoment(emptyCoach(), 'furiten', true);
  await saveCoach(s);
  expect((await loadCoach()).furiten).toEqual({ shown: 1, good: 1 });
  await resetCoach();
  expect(await loadCoach()).toEqual(emptyCoach());
});

import { recordHandInBackground } from '../../src/persist/playLog';
test('recording a hand never makes the result screen wait, even if storage hangs', async () => {
  const realSet = logIO.set, realGet = logIO.get;
  logIO.get = () => new Promise(() => {}); logIO.set = () => new Promise(() => {});
  const t0 = Date.now();
  expect(recordHandInBackground(rec(1))).toBeUndefined();
  expect(Date.now() - t0).toBeLessThan(20);
  logIO.get = realGet; logIO.set = realSet;
});

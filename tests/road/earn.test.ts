import { handAwards, gameAwards } from '../../src/road/earn';
import { applyAwards, emptyRoad, total } from '../../src/road/road';
import { startRound, type RoundState } from '../../src/engine/round';
import { newGame, type GameState } from '../../src/engine/game';
import { WRC } from '../../src/engine/rules';
import { EAST, type Seat } from '../../src/engine/tiles';

const base = () => startRound({ seed: 1, dealer: 0 as Seat, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A', rules: WRC });
const score = (limit: string | null, han = 2) => ({ yaku: [], dora: 0, ura: 0, red: 0, han, fu: 30, fuParts: [], limit, yakumanCount: 0, basePoints: 2000 });
function won(o: { seat: Seat; from: Seat | null; limit?: string | null; riichi?: Seat[]; open?: Seat[] }): RoundState {
  const r = base();
  const players = r.players.map((p, i) => ({ ...p, riichi: o.riichi?.includes(i as Seat) ? 'riichi' as const : 'none' as const,
    melds: o.open?.includes(i as Seat) ? [{ type: 'pon' as const, kinds: [31, 31, 31], open: true, from: 1 as Seat }] : [] }));
  return { ...r, players, result: { type: 'win', wins: [{ seat: o.seat, from: o.from, score: score(o.limit ?? null) as never, hand: [], winTile: r.players[0].hand[0] }], payments: [], doraIndicators: [], uraIndicators: null } } as RoundState;
}
const keys = (r: RoundState) => handAwards(r).map(a => a.key);

test('a riichi tsumo mangan earns its firsts', () => {
  const a = handAwards(won({ seat: 0, from: null, limit: 'mangan', riichi: [0] }));
  expect(a.map(x => x.key)).toEqual(expect.arrayContaining(['first:win', 'first:riichi_win', 'first:tsumo', 'first:mangan']));
  expect(a.find(x => x.key === 'first:mangan')!.fanfare).toBe(true);
  expect(a.find(x => x.key === 'first:mangan')!.pts).toBe(30);
  expect(keys(won({ seat: 0, from: 2, open: [0] }))).toEqual(expect.arrayContaining(['first:win', 'first:called_win']));
  expect(keys(won({ seat: 0, from: 2, limit: 'yakuman' }))).toContain('first:yakuman');
});
test('dealing in earns nothing', () => {
  expect(handAwards(won({ seat: 1, from: 0, riichi: [1] }))).toEqual([]);
});
test('a safe fold', () => {
  expect(keys(won({ seat: 1, from: 3, riichi: [2] }))).toEqual(['first:safe_fold']);
  const draw = { ...base(), players: base().players.map((p, i) => ({ ...p, riichi: i === 1 ? 'riichi' as const : 'none' as const })),
    result: { type: 'exhaustive', tenpai: [1], nagashi: [], payments: [] } } as RoundState;
  expect(keys(draw)).toEqual(['first:safe_fold']);
});
test('no safe fold without a riichi, or when you were the one in riichi', () => {
  expect(keys(won({ seat: 1, from: 3 }))).toEqual([]);
  expect(keys(won({ seat: 1, from: 3, riichi: [0] }))).toEqual([]);
});
function finished(scores: number[], rounds: 1 | 2): GameState {
  const g = newGame({ ...WRC, rounds }, 5, [{ seat: 0, kind: 'human' }, ...[1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: 'enzo' }))]);
  return { ...g, scores, over: true };
}
test('placement points', () => {
  const second = gameAwards(finished([30000, 40000, 20000, 10000], 2), 'a');
  expect(second).toEqual([{ key: 'game:a', pts: 40, label: '2nd place' }]);
  expect(gameAwards(finished([20000, 40000, 30000, 10000], 1), 'b')[0].pts).toBe(13);
  const first = gameAwards(finished([50000, 30000, 10000, 10000], 2), 'c');
  expect(first.map(a => a.pts)).toEqual([60, 30]);
  expect(first[1].key).toBe('first:first_place');
});
test('a game pays once', () => {
  const g = finished([30000, 40000, 20000, 10000], 2);
  const s = applyAwards(applyAwards(emptyRoad(), gameAwards(g, 'x')).state, gameAwards(g, 'x')).state;
  expect(total(s)).toBe(40);
});

test('no safe fold for a triple ron on your tile or a table flip', () => {
  const withRiichi = (result: unknown) => ({ ...base(), players: base().players.map((p, i) => ({ ...p, riichi: i === 1 ? 'riichi' as const : 'none' as const })), result } as RoundState);
  expect(handAwards(withRiichi({ type: 'abortive', reason: 'sanchahou' }))).toEqual([]);
  expect(handAwards(withRiichi({ type: 'tableFlip', seat: 0, payments: [] }))).toEqual([]);
  expect(handAwards(withRiichi({ type: 'abortive', reason: 'suucha_riichi' })).map(a => a.key)).toEqual(['first:safe_fold']);
});

import { statsHandFor, statsGameFor, addHand, addGame, emptyStats } from '../../src/stats/record';
import { newGame, type GameState } from '../../src/engine/game';
import { WRC } from '../../src/engine/rules';
import type { Seat } from '../../src/engine/tiles';

const tile = (kind: number, id = 900) => ({ id, kind, red: false });
function game(): GameState {
  return newGame(WRC, 42, [{ seat: 0 as Seat, kind: 'human' as const }, ...[1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: 'enzo' }))]);
}
const disc = (kind: number, seq: number, sideways = false) => ({ tile: tile(kind, 700 + seq), sideways, called: false, afterRiichi: false, tsumogiri: false, seq });

test('a riichi tsumo win is recorded fully', () => {
  const g = game();
  const players = g.round.players.map((p, i) => (i === 0 ? { ...p, riichi: 'riichi' as const, discards: [disc(30, 1), disc(31, 5, true), disc(32, 9)] } : i === 2 ? { ...p, riichi: 'riichi' as const, discards: [disc(29, 7, true)] } : p));
  const score = { yaku: [{ id: 'riichi', han: 1, yakuman: 0 }, { id: 'menzen_tsumo', han: 1, yakuman: 0 }, { id: 'ippatsu', han: 1, yakuman: 0 }], dora: 2, ura: 1, red: 1, han: 7, fu: 30,
    fuParts: [{ id: 'wait', fu: 2 }], limit: 'haneman', yakumanCount: 0 };
  const round = { ...g.round, players, scores: [42000, 24000, 17000, 17000],
    result: { type: 'win', wins: [{ seat: 0, from: null, score, hand: [], winTile: tile(5) }], payments: [{ from: 1, to: 0, amount: 6000 }, { from: 2, to: 0, amount: 6000 }, { from: 3, to: 0, amount: 6000 }], doraIndicators: [], uraIndicators: [] } };
  const h = statsHandFor({ ...g, round } as unknown as GameState, '42', { readyTurn: 2 });
  expect(h).toMatchObject({ gameId: '42', result: 'won', byTsumo: true, han: 7, points: 18000, limit: 'haneman', dora: 2, red: 1, ura: 1, ippatsu: true, hardWait: true,
    riichi: true, riichiFirst: true, riichiTurn: 2, readyTurn: 2, winTurn: 3, called: false, scoreChange: 17000 });
  expect(h.yaku).toEqual(['riichi', 'menzen_tsumo', 'ippatsu']);
});
test('a deal-in records what you paid and to whom', () => {
  const g = game();
  const players = g.round.players.map((p, i) => (i === 1 ? { ...p, riichi: 'riichi' as const } : p));
  const score = { yaku: [{ id: 'riichi', han: 1, yakuman: 0 }, { id: 'ippatsu', han: 1, yakuman: 0 }], dora: 0, ura: 0, red: 0, han: 2, fu: 40, fuParts: [], limit: null, yakumanCount: 0 };
  const round = { ...g.round, players, dealer: 1 as Seat, scores: [22300, 37700, 20000, 20000],
    result: { type: 'win', wins: [{ seat: 1, from: 0, score, hand: [], winTile: tile(5) }], payments: [{ from: 0, to: 1, amount: 7700 }], doraIndicators: [], uraIndicators: [] } };
  const h = statsHandFor({ ...g, round } as unknown as GameState, '42', {});
  expect(h).toMatchObject({ result: 'dealt_in', paid: 7700, paidToDealer: true, paidIntoRiichi: true, paidIntoIppatsu: true, scoreChange: -7700 });
  expect(h.han).toBeUndefined();
});
test('a game is recorded once', () => {
  const g = { ...game(), scores: [40000, 30000, 20000, 10000], over: true };
  let d = addGame(emptyStats(), statsGameFor(g, false));
  d = addGame(d, statsGameFor(g, false));
  expect(d.games).toHaveLength(1);
  expect(d.games[0]).toMatchObject({ id: '42', place: 1, score: 40000, placement: false });
  expect(addHand(emptyStats(), { gameId: '1', key: 'k' } as never).hands).toHaveLength(1);
});

test('a hand seen twice (closed on the result screen, then continued) is recorded once', () => {
  const g = game();
  const h = statsHandFor(g, '42', {});
  expect(h.key).toBe(`42:${g.handIndex}`);
  const d = addHand(addHand(emptyStats(), h), statsHandFor(g, '42', {}));
  expect(d.hands).toHaveLength(1);
});
test('a table flip gives your riichi stick back', () => {
  const g = game();
  const players = g.round.players.map((p, i) => (i === 0 ? { ...p, riichi: 'riichi' as const } : p));
  const round = { ...g.round, players, result: { type: 'tableFlip', seat: 1, payments: [] } };
  expect(statsHandFor({ ...g, round } as unknown as GameState, '42', {}).scoreChange).toBe(0);
});
test('ready turn counts only when your hand really is ready after your discard', async () => {
  const { readyAfterDiscard } = await import('../../src/stats/record');
  const { parseKinds } = await import('../../src/engine/tiles');
  const g = game();
  const withHand = (s: string, discards: number) => ({ ...g.round, players: g.round.players.map((p, i) => (i === 0 ? { ...p, hand: parseKinds(s).map((kind, j) => tile(kind, 500 + j)), discards: Array.from({ length: discards }, (_, j) => disc(27, j)) } : p)) });
  expect(readyAfterDiscard(withHand('234m567p678s55s78s', 6))).toBe(6);
  expect(readyAfterDiscard(withHand('234m567p11s5s78s1z9p', 6))).toBeUndefined();
});

test('a win\'s points are the hand\'s own value, without the honba bonus; an abortive draw is marked', () => {
  const g = game();
  const score = { yaku: [{ id: 'tanyao', han: 1, yakuman: 0 }], dora: 0, ura: 0, red: 0, han: 1, fu: 30, fuParts: [], limit: null, yakumanCount: 0 };
  const round = { ...g.round, honba: 2, scores: [31600, 28400, 30000, 30000],
    result: { type: 'win', wins: [{ seat: 0, from: 1, score, hand: [], winTile: tile(5) }], payments: [{ from: 1, to: 0, amount: 1000 + 600 }], doraIndicators: [], uraIndicators: [] } };
  const h = statsHandFor({ ...g, round } as unknown as GameState, '42', {});
  expect(h.points).toBe(1000);
  expect(h.scoreChange).toBe(1600);
  const ab = statsHandFor({ ...g, round: { ...g.round, result: { type: 'abortive', reason: 'suufon', wind: 27 } } } as unknown as GameState, '42', {});
  expect(ab.abortive).toBe(true);
});

test('a second ron winner keeps the full hand value (honba goes only to the first winner)', () => {
  const g = game();
  const score = { yaku: [{ id: 'tanyao', han: 1, yakuman: 0 }], dora: 0, ura: 0, red: 0, han: 1, fu: 30, fuParts: [], limit: null, yakumanCount: 0 };
  const round = { ...g.round, honba: 4, scores: [31000, 27800, 30000, 31200],
    result: { type: 'win', wins: [{ seat: 3, from: 1, score, hand: [], winTile: tile(5) }, { seat: 0, from: 1, score, hand: [], winTile: tile(5) }],
      payments: [{ from: 1, to: 3, amount: 1000 + 1200 }, { from: 1, to: 0, amount: 1000 }], doraIndicators: [], uraIndicators: [] } };
  expect(statsHandFor({ ...g, round } as unknown as GameState, '42', {}).points).toBe(1000);
});

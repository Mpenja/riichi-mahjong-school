import { newGame, advanceAfterRound, finalStandings, type GameState } from '../../src/engine/game';
import type { RoundResult } from '../../src/engine/round';
import { WRC } from '../../src/engine/rules';
import { EAST, SOUTH, type Seat } from '../../src/engine/tiles';

const players = [{ seat: 0 as Seat, kind: 'human' as const }, ...[1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: 'enzo' }))];
const g0 = () => newGame(WRC, 11, players);
const win = (seat: Seat): RoundResult => ({ type: 'win', wins: [{ seat, from: null, score: {} as never, hand: [], winTile: { id: 0, kind: 0, red: false } }], payments: [], doraIndicators: [], uraIndicators: null });
function finish(g: GameState, result: RoundResult, scores = g.round.scores): GameState {
  return advanceAfterRound({ ...g, round: { ...g.round, result, scores, awaiting: { kind: 'done' } } });
}

test('tile sets alternate every hand', () => {
  let g = g0();
  const sets = [g.round.tileSet];
  const other = ((g.dealer + 1) % 4) as Seat;
  g = finish(g, win(other)); sets.push(g.round.tileSet);
  g = finish(g, win(((g.dealer + 1) % 4) as Seat)); sets.push(g.round.tileSet);
  expect(sets).toEqual(['A', 'B', 'A']);
});
test('dealer win keeps the deal with one honba', () => {
  let g = g0();
  const d = g.dealer;
  g = finish(g, win(d));
  expect(g.dealer).toBe(d); expect(g.honba).toBe(1); expect(g.roundNumber).toBe(1);
});
test('non-dealer win passes the deal and resets honba', () => {
  let g = g0();
  const d = g.dealer;
  g = finish(g, win(d));
  g = finish(g, win(((d + 1) % 4) as Seat));
  expect(g.dealer).toBe((d + 1) % 4); expect(g.honba).toBe(0); expect(g.roundNumber).toBe(2);
});
test('exhaustive draw: honba +1; noten dealer passes', () => {
  let g = g0();
  const d = g.dealer;
  g = finish(g, { type: 'exhaustive', tenpai: [], nagashi: [], payments: [] });
  expect(g.dealer).toBe((d + 1) % 4); expect(g.honba).toBe(1);
});
test('South 4 non-dealer win ends the game', () => {
  let g = g0();
  for (let i = 0; i < 7; i++) g = finish(g, win(((g.dealer + 1) % 4) as Seat));
  expect([g.roundWind, g.roundNumber, g.over]).toEqual([SOUTH, 4, false]);
  g = finish(g, win(((g.dealer + 1) % 4) as Seat));
  expect(g.over).toBe(true);
  void EAST;
});
test('bust ends the game only when the rule is on', () => {
  const g = g0();
  const busted = [-1000, 41000, 30000, 30000];
  expect(finish(g, win(1), busted).over).toBe(false);
  expect(finish({ ...g, rules: { ...WRC, endOnBust: true } }, win(1), busted).over).toBe(true);
});
test('WRC final standings', () => {
  const g = { ...g0(), scores: [45000, 30000, 25000, 20000], over: true };
  expect(finalStandings(g).map(r => [r.seat, r.place, r.result])).toEqual([[0, 1, 30], [1, 2, 5], [2, 3, -10], [3, 4, -25]]);
});
test('tied players split the uma under WRC', () => {
  const g = { ...g0(), scores: [35000, 35000, 25000, 25000], over: true };
  expect(finalStandings(g).map(r => r.result)).toEqual([15, 15, -15, -15]);
});
test('scores carry into the next round', () => {
  const g = finish(g0(), win(1), [26000, 38000, 26000, 30000]);
  expect(g.scores).toEqual([26000, 38000, 26000, 30000]);
  expect(g.round.scores).toEqual(g.scores);
});

import { agariYameOffered } from '../../src/engine/game';
function toLastHand(rules = { ...WRC, agariYame: true }): GameState {
  let g = { ...g0(), rules };
  for (let i = 0; i < 7; i++) g = finish(g, win(((g.dealer + 1) % 4) as Seat));
  return g;
}
const topForDealer = (g: GameState) => [0, 1, 2, 3].map(s => (s === g.dealer ? 50000 : 23000));

test('agari-yame: a leading dealer who wins the last hand is offered the choice to stop', () => {
  const g = toLastHand();
  const done = { ...g, round: { ...g.round, result: win(g.dealer), scores: topForDealer(g) } };
  expect(agariYameOffered(done)).toBe(true);
  expect(finish(g, win(g.dealer), topForDealer(g)).over).toBe(true);              // stop (the default)
  const on = advanceAfterRound({ ...done, round: { ...done.round, awaiting: { kind: 'done' } } }, { keepPlaying: true });
  expect(on.over).toBe(false);                                                       // keep playing
  expect([on.roundWind, on.roundNumber, on.honba, on.dealer]).toEqual([SOUTH, 4, 1, g.dealer]);
});

test('agari-yame is not offered when the rule is off, the dealer is not leading, or it is not the last hand', () => {
  const off = toLastHand(WRC);
  expect(agariYameOffered({ ...off, round: { ...off.round, result: win(off.dealer), scores: topForDealer(off) } })).toBe(false);
  const g = toLastHand();
  const behind = [0, 1, 2, 3].map(s => (s === g.dealer ? 20000 : 33000));
  expect(agariYameOffered({ ...g, round: { ...g.round, result: win(g.dealer), scores: behind } })).toBe(false);
  const early = { ...g0(), rules: { ...WRC, agariYame: true } };
  expect(agariYameOffered({ ...early, round: { ...early.round, result: win(early.dealer), scores: topForDealer(early) } })).toBe(false);
});

test('riichi sticks left after a wall game carry into the next hand, and pile up over several', () => {
  let g = g0();
  const draw: RoundResult = { type: 'exhaustive', tenpai: [], nagashi: [], payments: [] };
  g = advanceAfterRound({ ...g, round: { ...g.round, riichiSticks: 1, result: draw, awaiting: { kind: 'done' } } });
  expect(g.riichiSticks).toBe(1);
  expect(g.round.riichiSticks).toBe(1);
  g = advanceAfterRound({ ...g, round: { ...g.round, riichiSticks: 2, result: draw, awaiting: { kind: 'done' } } });
  expect(g.round.riichiSticks).toBe(2);
});

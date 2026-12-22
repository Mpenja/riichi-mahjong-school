import { newGame, type GameState, type PlayerSlot } from '../../src/engine/game';
import { HOUSE_DEFAULT } from '../../src/app/settings';
import type { Seat } from '../../src/engine/tiles';
import { NARRATION_TEXT, narrationAtRoundStart, type NarrationId } from '../../src/teach/narration';

const P4: PlayerSlot[] = [{ seat: 0, kind: 'human' }, ...[1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: 'enzo' }))];
const g0 = () => newGame({ ...HOUSE_DEFAULT, rounds: 1 }, 3, P4);
const at = (g: GameState, change: Partial<GameState>): GameState => ({ ...g, ...change });

test('first hand: nothing', () => {
  expect(narrationAtRoundStart(null, g0(), new Set())).toEqual([]);
});
test('dealer changed → new_dealer once', () => {
  const g = g0();
  const next = at(g, { dealer: ((g.dealer + 1) % 4) as Seat, roundNumber: 2 });
  const seen = new Set<NarrationId>();
  expect(narrationAtRoundStart(g, next, seen)).toEqual(['new_dealer']);
  seen.add('new_dealer');
  expect(narrationAtRoundStart(g, next, seen)).toEqual([]);
});
test('honba went up with same dealer → dealer_repeat once', () => {
  const g = g0();
  expect(narrationAtRoundStart(g, at(g, { honba: 1 }), new Set())).toEqual(['dealer_repeat']);
});
test('East 4 in an East-only game → last_hand', () => {
  const g = g0();
  const e4 = at(g, { dealer: ((g.firstDealer + 3) % 4) as Seat, roundNumber: 4 });
  expect(narrationAtRoundStart(at(g, { roundNumber: 3, dealer: ((g.firstDealer + 2) % 4) as Seat }), e4, new Set(['new_dealer']))).toEqual(['last_hand']);
});
test('every narration has a short title and body', () => {
  for (const t of Object.values(NARRATION_TEXT)) expect(t.body.split(/(?<=[.!?])\s+/).length).toBeLessThanOrEqual(3);
});

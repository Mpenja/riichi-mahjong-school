import type { GameState } from '../engine/game';
import { EAST } from '../engine/tiles';
import type { TermId } from '../explain/terms';

/** Big moments of a whole game, narrated once each in lesson 12. */
export type NarrationId = 'new_dealer' | 'dealer_repeat' | 'last_hand' | 'placement';

export const NARRATION_TEXT: Record<NarrationId, { title: string; body: string; more: TermId }> = {
  new_dealer: { title: 'The deal passes', body: 'The dealer didn\'t win, so the deal moves to the next player and everyone\'s seat wind shifts. Each player deals at least once per round.', more: 'dealer' },
  dealer_repeat: { title: '連荘 The dealer stays', body: 'The dealer won (or was ready at a draw), so they deal again. The repeat counter on the center screen goes up, and each counter adds 300 points to the next win.', more: 'renchan' },
  last_hand: { title: 'オーラス The last hand', body: 'This is the final hand of the game. Look at the scores: sometimes a small, fast win is all you need to move up a place.', more: 'oorasu' },
  placement: { title: 'Final placement', body: 'The game is over. Placement decides the uma: points moved from the bottom places to the top. A standard game would continue into the South round before this.', more: 'uma' },
};

const isLastHand = (g: GameState) => g.roundWind === EAST + g.rules.rounds - 1 && g.roundNumber === 4;

/** What to narrate as a new hand starts, given the previous hand's state. Each id appears once per game (`seen`). */
export function narrationAtRoundStart(prev: GameState | null, g: GameState, seen: Set<NarrationId>): NarrationId[] {
  const out: NarrationId[] = [];
  const add = (id: NarrationId) => { if (!seen.has(id)) out.push(id); };
  if (prev) {
    if (g.dealer !== prev.dealer) add('new_dealer');
    else if (g.honba > prev.honba) add('dealer_repeat');
  }
  if (isLastHand(g)) add('last_hand');
  return out;
}

import type { Action } from '../engine/round';
import type { PlayerView } from '../engine/view';
import type { Rng } from '../engine/rng';
import { shanten } from '../engine/shanten';
import type { Tile, TileKind } from '../engine/tiles';
import { visibleCounts } from './danger';
import { estimateHandValue } from './value';

export interface LookaheadCandidate { tile: Tile; action: Action; shanten: number; accept: number; danger: number }

/**
 * Plays each candidate discard forward in imagined futures and keeps the one that wins most often.
 * Futures are drawn only from tiles this seat cannot see (136 minus its hand, every discard, every call
 * and the dora indicators), so the hidden wall never leaks in. Each step the seat draws one tile and
 * sees three more from the others (a chance to win by ron); it keeps the draw only if it helps.
 */
export function lookaheadPick<C extends LookaheadCandidate>(view: PlayerView, candidates: C[], rng: Rng,
  budget: { samples: number; depth: number }): { pick: C; winShare: number } {
  const seen = visibleCounts(view);
  const pool: TileKind[] = [];
  for (let k = 0; k < 34; k++) for (let n = seen[k]; n < 4; n++) pool.push(k);
  const meldCount = view.players[view.seat].melds.length;
  // About one own draw in every four tiles left; there is no point looking past the end of the wall.
  const steps = Math.min(budget.depth, Math.floor(view.liveCount / 4));
  const threatened = view.players.some((p, i) => i !== view.seat && p.riichi !== 'none');

  let best = candidates[0], bestScore = -Infinity, bestShare = 0;
  for (const c of candidates) {
    const start = view.hand.filter(t => t.id !== c.tile.id).map(t => t.kind);
    let wins = 0;
    if (steps > 0 && pool.length >= 4) {
      for (let s = 0; s < budget.samples; s++) if (playOut(start, meldCount, pool, steps, rng)) wins++;
    }
    const share = steps > 0 ? wins / budget.samples : 0;
    // What winning would be worth, against what this tile costs if it deals in (an average hand, 5,200).
    const rest = view.hand.filter(t => t.id !== c.tile.id);
    const value = estimateHandValue(view, start, rest.filter(t => t.red).length).points;
    const score = share * value - (threatened ? c.danger * 0.3 * 5200 : 0) + c.accept;
    if (score > bestScore) { best = c; bestScore = score; bestShare = share; }
  }
  return { pick: best, winShare: bestShare };
}

function playOut(start: TileKind[], meldCount: number, pool: TileKind[], steps: number, rng: Rng): boolean {
  const hand = start.slice();
  let cur = shanten(hand, meldCount);
  // Partial shuffle: only the tiles we will look at.
  const deck = pool.slice();
  const need = Math.min(deck.length, steps * 4);
  for (let i = 0; i < need; i++) {
    const j = i + Math.floor(rng.next() * (deck.length - i));
    const t = deck[i]; deck[i] = deck[j]; deck[j] = t;
  }
  for (let step = 0; step * 4 + 3 < need; step++) {
    // Three tiles thrown by the others: any that finishes a ready hand is a ron.
    if (cur === 0) for (let o = 1; o <= 3; o++) {
      hand.push(deck[step * 4 + o]);
      const done = shanten(hand, meldCount) === -1;
      hand.pop();
      if (done) return true;
    }
    const draw = deck[step * 4];
    hand.push(draw);
    const after = shanten(hand, meldCount);
    if (after === -1) return true;
    if (after < cur) {
      // The draw helps: throw whichever tile keeps the hand closest to ready.
      let bestIdx = hand.length - 1, bestSh = 99;
      const tried = new Set<TileKind>();
      for (let i = 0; i < hand.length; i++) {
        if (tried.has(hand[i])) continue;
        tried.add(hand[i]);
        const rest = hand.slice(0, i).concat(hand.slice(i + 1));
        const sh = shanten(rest, meldCount);
        if (sh < bestSh) { bestSh = sh; bestIdx = i; }
      }
      hand.splice(bestIdx, 1);
      cur = bestSh;
    } else {
      hand.pop();
    }
  }
  return false;
}

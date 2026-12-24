import { basePoints } from '../engine/score';
import { doraFromIndicator, isTerminalOrHonor, type TileKind } from '../engine/tiles';
import type { PlayerView } from '../engine/view';

/** A rough value for the hand left after a discard: dora, red fives, value triplets, all-simples, and riichi if the hand
 *  is closed. Used by ★★★ push/fold, not for scoring. */
export function estimateHandValue(view: PlayerView, afterDiscard: TileKind[], redsKept = 0): { han: number; points: number; yakuHan: number } {
  const me = view.players[view.seat];
  const closed = me.melds.every(m => !m.open);
  const all = [...afterDiscard, ...me.melds.flatMap(m => m.kinds)];
  const count = (k: TileKind) => all.filter(x => x === k).length;
  const seatWind = 27 + ((view.seat - view.dealer + 4) % 4);
  let yakuHan = 0, bonus = redsKept;
  for (const ind of view.doraIndicators) bonus += count(doraFromIndicator(ind.kind));
  for (const k of [31, 32, 33, seatWind, view.roundWind]) if (count(k) >= 3) yakuHan++;
  if (all.every(k => !isTerminalOrHonor(k)) && (closed || view.rules.kuitan)) yakuHan++;
  // riichi (or menzen tsumo) is nearly always on offer to a closed hand
  const han = Math.max(1, yakuHan + bonus + (closed ? 1 : 0));
  const { base } = basePoints(han, 30, view.rules);
  const mult = view.seat === view.dealer ? 6 : 4;
  return { han, points: Math.ceil((base * mult) / 100) * 100, yakuHan };
}

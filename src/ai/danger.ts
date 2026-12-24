import type { PlayerView } from '../engine/view';
import { isHonor, isTerminal, type Seat, type TileKind } from '../engine/tiles';
import { genbutsuKinds } from '../teach/safety';

/** Tiles every player at the table can see (own hand included). */
export function visibleCounts(view: PlayerView): number[] {
  const c = new Array(34).fill(0);
  view.hand.forEach(t => c[t.kind]++);
  for (const p of view.players) {
    p.discards.forEach(d => { if (!d.called) c[d.tile.kind]++; });
    p.melds.forEach(m => m.kinds.forEach(k => c[k]++));
  }
  view.doraIndicators.forEach(t => c[t.kind]++);
  return c.map(n => Math.min(4, n));
}

/** Kinds that are completely safe against a riichi player (exact; see teach/safety). */
export function genbutsu(view: PlayerView, seat: number): Set<TileKind> {
  return genbutsuKinds(view, seat as Seat);
}

function sujiSafe(discards: Set<TileKind>, k: TileKind): boolean {
  if (isHonor(k)) return false;
  const r = k % 9;
  const lowOk = r - 3 >= 0 ? discards.has(k - 3) : true;
  const highOk = r + 3 <= 8 ? discards.has(k + 3) : true;
  if (r <= 2) return discards.has(k + 3);
  if (r >= 6) return discards.has(k - 3);
  return lowOk && highOk;
}

/** 0 = safe against every riichi player … 1 = very dangerous. 0 when no one is in riichi.
 *  little: knows only the riichi player's own discards are safe; basic: also suji and visible honors. */
export function tileDanger(view: PlayerView, k: TileKind, safety: 'little' | 'basic' | 'reading' = 'basic'): number {
  const visible = visibleCounts(view);
  let worst = 0;
  view.players.forEach((p, seat) => {
    if (seat === view.seat || p.riichi === 'none') return;
    const safe = genbutsu(view, seat);
    let d: number;
    if (safe.has(k)) d = 0;
    else if (safety === 'little') d = 0.7;
    else if (isHonor(k)) d = visible[k] >= 3 ? 0.1 : visible[k] === 2 ? 0.25 : 0.45;
    else if (sujiSafe(new Set(p.discards.map(x => x.tile.kind)), k)) d = 0.3;
    else d = isTerminal(k) ? 0.6 : 0.85;
    worst = Math.max(worst, d);
  });
  return worst;
}

import { isHonor, type Seat, type TileKind } from '../engine/tiles';
import type { PlayerView } from '../engine/view';

export type SafetyMark = 'genbutsu' | 'suji' | 'danger';
const RANK: Record<SafetyMark, number> = { genbutsu: 0, suji: 1, danger: 2 };

/**
 * Kinds that cannot be ronned by this riichi player: everything in their own pond, plus every tile
 * anyone discarded after their riichi declaration (they passed on it, so they are furiten for it).
 * Discards without an order number (games saved before it existed) only count from the player's own pond.
 */
export function genbutsuKinds(view: PlayerView, riichiSeat: Seat): Set<TileKind> {
  const target = view.players[riichiSeat];
  const safe = new Set<TileKind>(target.discards.map(d => d.tile.kind));
  const from = target.riichiSeq;
  if (from === undefined) return safe;
  for (const p of view.players) for (const d of p.discards) if (d.seq !== undefined && d.seq > from) safe.add(d.tile.kind);
  return safe;
}

/** Suji from the riichi player's own discards: 4 covers 1 and 7, 5 covers 2 and 8, 6 covers 3 and 9; 4-6 need both sides. */
export function sujiKinds(view: PlayerView, riichiSeat: Seat): Set<TileKind> {
  const own = new Set(view.players[riichiSeat].discards.map(d => d.tile.kind));
  const genbutsu = genbutsuKinds(view, riichiSeat);
  const out = new Set<TileKind>();
  for (let k = 0; k < 27; k++) {
    if (genbutsu.has(k)) continue;
    const r = k % 9;
    const low = r - 3 >= 0 ? own.has(k - 3) : null;
    const high = r + 3 <= 8 ? own.has(k + 3) : null;
    const ok = low === null ? !!high : high === null ? !!low : low && high;
    if (ok) out.add(k);
  }
  return out;
}

/** A marker for each of your hand tiles while any opponent is in riichi: the worst against any of them. Empty otherwise. */
export function safetyMarks(view: PlayerView): Map<number, SafetyMark> {
  const riichi = view.players.map((p, s) => ({ p, s: s as Seat })).filter(x => x.s !== view.seat && x.p.riichi !== 'none');
  const out = new Map<number, SafetyMark>();
  if (!riichi.length) return out;
  const sets = riichi.map(x => ({ g: genbutsuKinds(view, x.s), su: sujiKinds(view, x.s) }));
  for (const t of view.hand) {
    let worst: SafetyMark = 'genbutsu';
    for (const { g, su } of sets) {
      const m: SafetyMark = g.has(t.kind) ? 'genbutsu' : !isHonor(t.kind) && su.has(t.kind) ? 'suji' : 'danger';
      if (RANK[m] > RANK[worst]) worst = m;
    }
    out.set(t.id, worst);
  }
  return out;
}

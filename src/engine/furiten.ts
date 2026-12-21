import type { TileKind } from './tiles';

export interface FuritenInput {
  waits: TileKind[];
  ownDiscards: TileKind[];
  passedSinceOwnTurn: TileKind[];   // winning tiles passed since your last discard (temporary)
  passedAfterRiichi: TileKind[];    // winning tiles passed while in riichi (permanent)
  riichi: boolean;
}
export type FuritenReason = 'own_discard' | 'temporary' | 'riichi_permanent';

export function furitenState(p: FuritenInput): { furiten: boolean; reason: FuritenReason | null; tile?: TileKind } {
  const hit = (list: TileKind[]) => p.waits.find(w => list.includes(w));
  let t = hit(p.ownDiscards);
  if (t !== undefined) return { furiten: true, reason: 'own_discard', tile: t };
  if (p.riichi) {
    t = hit(p.passedAfterRiichi);
    if (t !== undefined) return { furiten: true, reason: 'riichi_permanent', tile: t };
  }
  t = hit(p.passedSinceOwnTurn);
  if (t !== undefined) return { furiten: true, reason: 'temporary', tile: t };
  return { furiten: false, reason: null };
}

import type { Meld } from './agari';
import type { Ruleset } from './rules';
import { waits } from './shanten';
import type { Tile, TileKind } from './tiles';

function uniqueByKinds(opts: Tile[][]): Tile[][] {
  const seen = new Set<string>();
  return opts.filter(o => {
    const k = o.map(t => `${t.kind}${t.red ? 'r' : ''}`).sort().join();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Pairs of hand tiles that make a run with the discard. Only from the player to the left. */
export function chiOptions(hand: Tile[], discard: Tile, fromLeft: boolean): Tile[][] {
  const k = discard.kind;
  if (!fromLeft || k >= 27) return [];
  const r = k % 9;
  const pick = (kind: number) => hand.filter(t => t.kind === kind);
  const out: Tile[][] = [];
  for (const [a, b] of [[-2, -1], [-1, 1], [1, 2]]) {
    if (r + a < 0 || r + b > 8) continue;
    for (const x of pick(k + a)) for (const y of pick(k + b)) out.push([x, y]);
  }
  return uniqueByKinds(out);
}

export function ponOption(hand: Tile[], discard: Tile): Tile[] | null {
  const same = hand.filter(t => t.kind === discard.kind);
  return same.length >= 2 ? same.slice(0, 2) : null;
}

export function openKanOption(hand: Tile[], discard: Tile): Tile[] | null {
  const same = hand.filter(t => t.kind === discard.kind);
  return same.length >= 3 ? same.slice(0, 3) : null;
}

export function closedKanOptions(hand: Tile[]): TileKind[] {
  const c = new Map<number, number>();
  hand.forEach(t => c.set(t.kind, (c.get(t.kind) ?? 0) + 1));
  return [...c].filter(([, n]) => n === 4).map(([k]) => k).sort((a, b) => a - b);
}

export function addedKanOptions(hand: Tile[], melds: Meld[]): TileKind[] {
  return melds.filter(m => m.type === 'pon' && hand.some(t => t.kind === m.kinds[0])).map(m => m.kinds[0]);
}

/** Kinds that may not be discarded right after a call (no swap-calling, WRC 8.3). */
export function forbiddenDiscardsAfterCall(call: Meld): TileKind[] {
  if (call.calledId === undefined) return [];
  const called = Math.floor(call.calledId / 4);
  if (call.type === 'pon') return [called];
  if (call.type !== 'chi') return [];
  const lo = Math.min(...call.kinds), hi = Math.max(...call.kinds);
  const out = [called];
  if (called === lo && hi % 9 < 8) out.push(hi + 1);
  if (called === hi && lo % 9 > 0) out.push(lo - 1);
  return out;
}

/** After riichi, a closed kan on the drawn tile is allowed only if the waits stay the same. */
export function riichiKanAllowed(handBefore: Tile[], drawn: Tile, waitsBefore: TileKind[]): boolean {
  const kinds = [...handBefore.map(t => t.kind), drawn.kind];
  if (kinds.filter(k => k === drawn.kind).length !== 4) return false;
  const rest = kinds.filter(k => k !== drawn.kind);
  const meldsBefore = (14 - kinds.length) / 3;
  const after = waits(rest, meldsBefore + 1);
  return after.length === waitsBefore.length && after.every((k, i) => k === waitsBefore[i]);
}

export function canRiichi(p: { closed: boolean; shanten: number; points: number; liveWallRemaining: number; rules: Ruleset }):
  { ok: boolean; reason?: 'open' | 'not_tenpai' | 'points' | 'wall' } {
  if (!p.closed) return { ok: false, reason: 'open' };
  if (p.shanten > 0) return { ok: false, reason: 'not_tenpai' };
  if (p.points < p.rules.riichiCost) return { ok: false, reason: 'points' };
  if (p.liveWallRemaining < p.rules.riichiMinWallTiles) return { ok: false, reason: 'wall' };
  return { ok: true };
}

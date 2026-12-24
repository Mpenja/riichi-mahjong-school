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
    else d = safety === 'reading' ? kabeDanger(k, visible, isTerminal(k) ? 0.6 : 0.85) : isTerminal(k) ? 0.6 : 0.85;
    worst = Math.max(worst, d);
  });
  if (safety === 'reading') worst = Math.max(worst, openThreat(view, k));
  return worst;
}

/** Kabe ("wall"): a two-sided wait through k needs both its neighbours; if every copy of one is visible, that wait can't exist. */
function kabeDanger(k: TileKind, visible: number[], plain: number): number {
  const r = k % 9;
  const sides: TileKind[][] = [];
  if (r >= 2) sides.push([k - 2, k - 1]);
  if (r <= 6) sides.push([k + 1, k + 2]);
  const open = sides.filter(side => side.every(x => visible[x] < 4)).length;
  if (open === 0) return 0.35;
  if (open < sides.length) return Math.min(plain, 0.6);
  return plain;
}

/** Danger from players who haven't declared riichi but whose calls show a hand coming: two dragon triplets, one suit, three calls, or two calls late in the hand. */
function openThreat(view: PlayerView, k: TileKind): number {
  let worst = 0;
  view.players.forEach((p, seat) => {
    if (seat === view.seat || p.riichi !== 'none' || p.melds.length < 2) return;
    const dragons = p.melds.filter(m => m.kinds[0] >= 31).length;
    const suits = new Set(p.melds.map(m => (m.kinds[0] >= 27 ? 'z' : ['m', 'p', 's'][Math.floor(m.kinds[0] / 9)])));
    let d = 0;
    if (dragons >= 2 && k >= 31 && !p.melds.some(m => m.kinds[0] === k)) d = 0.8;
    else if (suits.size === 1 && !suits.has('z') && k < 27 && ['m', 'p', 's'][Math.floor(k / 9)] === [...suits][0]) d = 0.6;
    else if (p.melds.length >= 3 && !isHonor(k)) d = 0.35;
    else if (view.liveCount < 40 && !genbutsu(view, seat).has(k)) {
      // Two calls past the middle of the hand: probably ready. Middle tiles are likeliest to hit; seen-out honors are safe.
      const visible = visibleCounts(view);
      d = isHonor(k) ? (visible[k] >= 3 ? 0 : 0.15) : isTerminal(k) ? 0.2 : 0.35;
    }
    worst = Math.max(worst, d);
  });
  return worst;
}

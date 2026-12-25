import type { PlayerView } from '../engine/view';
import type { Meld } from '../engine/agari';
import { isRedId, type Seat } from '../engine/tiles';
import type { HitTarget } from './input';
import type { Rect, TableLayout } from './layout';
import { wallStacks } from './wallModel';
import type { TermCardLevel } from '../app/settings';

export interface PlacedTarget { target: HitTarget; rect: Rect }

/** How each tile of a called set shows on the table: its kind, whether it's a red five, and whether it lies face down
 *  (the two end tiles of a closed kan). */
export function meldFaces(m: Meld, rules: { redFives: { m: number; p: number; s: number } }): { kind: number; red: boolean; hidden: boolean }[] {
  return (m.tileIds ?? []).map((id, k) => ({ kind: Math.floor(id / 4), red: isRedId(id, rules), hidden: !m.open && (k === 0 || k === 3) }));
}

/** Everything on the table a player can tap, with where it is. Pure: used by the renderer and by tests. */
export function computeHitTargets(view: PlayerView, L: TableLayout, level: TermCardLevel = 'standard', reads = false): PlacedTarget[] {
  const out: PlacedTarget[] = [];
  const { w: tw, h: th } = L.handTile;
  handOrder(view).forEach((t, i) => {
    const drawnGap = view.justDrew && t.id === view.justDrew.id ? tw * 0.5 : 0;
    out.push({ target: { kind: 'handTile', tileId: t.id }, rect: { x: L.hand.x + i * tw + drawnGap, y: L.hand.y, w: tw, h: th } });
  });
  // discard reads: every pond tile opens a read of that player (it replaces the pond tiles' term and tile cards)
  if (reads) view.players.forEach((p, seat) => pondCells(L, seat, p.discards).forEach((rect, index) => out.push({ target: { kind: 'discard', seat: seat as Seat, index, rect }, rect })));
  if (level === 'off') return out;
  const c = L.center;
  const q = c.w / 4;
  out.push({ target: { kind: 'term', termId: 'seat_wind' }, rect: { x: c.x + q, y: c.y + c.h - q, w: 2 * q, h: q } });
  out.push({ target: { kind: 'term', termId: 'round_wind' }, rect: { x: c.x + q, y: c.y + q, w: 2 * q, h: q * 0.8 } });
  out.push({ target: { kind: 'term', termId: 'honba' }, rect: { x: c.x + q, y: c.y + q * 1.8, w: q, h: q * 0.5 } });
  out.push({ target: { kind: 'term', termId: 'wall_count' }, rect: { x: c.x + 2 * q, y: c.y + q * 1.8, w: q, h: q * 0.5 } });
  out.push({ target: { kind: 'term', termId: 'riichi_stick' }, rect: { x: c.x + q, y: c.y + q * 2.3, w: 2 * q, h: q * 0.4 } });
  const ws = wallStacks(view, L);
  for (const st of ws) {
    if (st.dead) out.push({ target: { kind: 'term', termId: st.doraIndex !== null ? 'dora_indicator' : 'dead_wall' }, rect: st.rect });
  }
  view.players.forEach((p, seat) => {
    const cells = pondCells(L, seat, p.discards);
    if (!reads) p.discards.forEach((d, i) => {
      if (d.sideways) out.push({ target: { kind: 'term', termId: 'sideways_discard' }, rect: cells[i] });
      else if (level === 'everything') out.push({ target: { kind: 'tile', tileKind: d.tile.kind }, rect: cells[i] });
    });
    meldRects(view, L, seat).forEach(r => out.push({ target: { kind: 'term', termId: 'called_set' }, rect: r }));
  });
  if (level === 'everything') {
    for (const st of ws) if (!st.dead && st.tiles > 0) out.push({ target: { kind: 'term', termId: 'wall' }, rect: st.rect });
    const ds = c.w * 0.13;
    out.push({ target: { kind: 'term', termId: 'dice' }, rect: { x: c.x + c.w / 2 - ds * 1.2, y: c.y + c.h * 0.69 - ds / 2, w: ds * 2.4, h: ds } });
    L.opponents.forEach(r => out.push({ target: { kind: 'term', termId: 'tehai' }, rect: r }));
  }
  return out;
}

/** Display order: winds (E S W N), dragons (white, green, red), then characters, bamboo, dots. */
export function handSortKey(kind: number): number {
  if (kind >= 27) return kind - 27;          // honors first: 0-6
  if (kind < 9) return 7 + kind;             // characters: 7-15
  if (kind >= 18) return 16 + (kind - 18);   // bamboo: 16-24
  return 25 + (kind - 9);                    // dots: 25-33
}

/** Sorted hand with the just-drawn tile kept at the right end. */
export function handOrder(view: Pick<PlayerView, 'hand' | 'justDrew'>) {
  const drawn = view.justDrew;
  const rest = view.hand.filter(t => !drawn || t.id !== drawn.id).sort((a, b) => handSortKey(a.kind) - handSortKey(b.kind) || Number(b.red) - Number(a.red) || a.id - b.id);
  return drawn && view.hand.some(t => t.id === drawn.id) ? [...rest, drawn] : rest;
}

/**
 * Cells of a seat's discard pond: 6 per row, rows growing away from the centre (the third row keeps
 * extending). A riichi tile lies on its side, so it is wider along the row and pushes the rest along.
 */
export function pondCells(L: TableLayout, seat: number, discards: { sideways: boolean }[]): Rect[] {
  const { w, h } = L.pondTile;
  const p = L.ponds[seat];
  const out: Rect[] = [];
  let row = 0, along = 0, inRow = 0;
  for (const d of discards) {
    if (inRow === 6 && row < 2) { row++; along = 0; inRow = 0; }
    const len = d.sideways ? h : w, cross = d.sideways ? w : h;
    const yl = row * h + (h - cross);   // sideways tiles sit on the row's outer edge
    let r: Rect;
    switch (seat) {
      case 0: r = { x: p.x + along, y: p.y + yl, w: len, h: cross }; break;
      case 1: r = { x: p.x + yl, y: p.y + p.h - along - len, w: cross, h: len }; break;
      case 2: r = { x: p.x + p.w - along - len, y: p.y + p.h - yl - cross, w: len, h: cross }; break;
      default: r = { x: p.x + p.w - yl - cross, y: p.y + along, w: cross, h: len };
    }
    out.push(r);
    along += len; inRow++;
  }
  return out;
}

/** Where the discard you could claim right now sits, or null when there's nothing to claim. */
export function claimHighlightRect(view: PlayerView, L: TableLayout): Rect | null {
  if (view.awaiting.kind !== 'claims' || !view.claimTile) return null;
  const id = view.claimTile.id;
  for (let seat = 0; seat < 4; seat++) {
    const ds = view.players[seat].discards;
    if (ds.length && ds[ds.length - 1].tile.id === id) return pondCells(L, seat, ds)[ds.length - 1];
  }
  return null;
}

/** Where each called set is drawn. Human: right of the hand; others: beside their hand. */
export function meldRects(view: PlayerView, L: TableLayout, seat: number): Rect[] {
  const melds = view.players[seat].melds;
  const { w, h } = L.pondTile;
  return melds.map((m, i) => {
    const n = m.type === 'kan' ? 4 : 3;
    if (seat === 0) return { x: L.width - 6 - (i + 1) * (4 * w + 4) + (4 - n) * w, y: L.hand.y + L.hand.h - h, w: n * w, h };
    const o = L.opponents[seat - 1];
    if (seat === 2) return { x: o.x - (i + 1) * (4 * w + 4), y: o.y, w: n * w, h };
    return { x: o.x, y: o.y + o.h - (i + 1) * (4 * w + 4), w: h, h: n * w };
  });
}

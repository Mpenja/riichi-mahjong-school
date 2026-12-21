import type { PlayerView } from '../engine/view';
import type { HitTarget } from './input';
import type { Rect, TableLayout } from './layout';
import { wallStacks } from './wallModel';

export interface PlacedTarget { target: HitTarget; rect: Rect }

/** Everything on the table a player can tap, with where it is. Pure: used by the renderer and by tests. */
export function computeHitTargets(view: PlayerView, L: TableLayout): PlacedTarget[] {
  const out: PlacedTarget[] = [];
  const { w: tw, h: th } = L.handTile;
  handOrder(view).forEach((t, i) => {
    const drawnGap = view.justDrew && t.id === view.justDrew.id ? tw * 0.5 : 0;
    out.push({ target: { kind: 'handTile', tileId: t.id }, rect: { x: L.hand.x + i * tw + drawnGap, y: L.hand.y, w: tw, h: th } });
  });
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
    p.discards.forEach((d, i) => {
      if (d.sideways) out.push({ target: { kind: 'term', termId: 'sideways_discard' }, rect: pondCell(L, seat, i) });
    });
    meldRects(view, L, seat).forEach(r => out.push({ target: { kind: 'term', termId: 'called_set' }, rect: r }));
  });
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

/** Discard cell i of a seat's pond (6 per row, rows grow away from the center). Row 3+ keeps extending the last row. */
export function pondCell(L: TableLayout, seat: number, i: number): Rect {
  const { w, h } = L.pondTile;
  const row = Math.min(2, Math.floor(i / 6));
  const col = i < 18 ? i % 6 : 6 + (i - 18);
  const p = L.ponds[seat];
  switch (seat) {
    case 0: return { x: p.x + col * w, y: p.y + row * h, w, h };
    case 1: return { x: p.x + row * h, y: p.y + p.h - (col + 1) * w, w: h, h: w };
    case 2: return { x: p.x + p.w - (col + 1) * w, y: p.y + p.h - (row + 1) * h, w, h };
    default: return { x: p.x + p.w - (row + 1) * h, y: p.y + col * w, w: h, h: w };
  }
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

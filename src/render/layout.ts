export type Rect = { x: number; y: number; w: number; h: number };

export interface TableLayout {
  width: number; height: number;
  hand: Rect; handTile: { w: number; h: number };
  opponents: Rect[];            // seats 1 (right), 2 (top), 3 (left)
  oppTile: { w: number; h: number };
  ponds: Rect[];                // index = seat; 0 bottom, 1 right, 2 top, 3 left
  pondTile: { w: number; h: number };
  walls: Rect[];                // index = seat whose wall it is
  wallThickness: number;
  center: Rect;
  callout: Rect;
  actionBar: Rect;
  playerLabel: Rect;
  oppLabels: Rect[];            // name tags for seats 1 (right), 2 (top), 3 (left)
}

/** Pure landscape layout (spec 6.3). Ponds pinwheel around the center screen inside the wall square.
 *  `inset`: the screen's safe-area insets (a notched iPhone in landscape); the table is laid out between them. */
export function computeTableLayout(W: number, H: number, inset: { left: number; right: number } = { left: 0, right: 0 }): TableLayout {
  const l = Math.max(0, Math.round(inset.left)), r = Math.max(0, Math.round(inset.right));
  if (l || r) return shiftX(tableLayout(W - l - r, H), l, W);
  return tableLayout(W, H);
}

/** Moves every rect right by dx (the left inset); the layout still reports the whole screen width. */
function shiftX(L: TableLayout, dx: number, W: number): TableLayout {
  const move = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(move);
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      const isRect = typeof o.x === 'number' && typeof o.y === 'number' && typeof o.w === 'number' && typeof o.h === 'number';
      return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, isRect && k === 'x' ? (x as number) + dx : move(x)]));
    }
    return v;
  };
  return { ...(move(L) as TableLayout), width: W };
}

function tableLayout(W: number, H: number): TableLayout {
  const m = Math.round(0.012 * H);
  const g = Math.round(0.008 * H) + 1;
  // your tiles size from the height, but never wider than the space allows (the hand review's side panel narrows it)
  const th0 = Math.round(0.13 * H), tw0 = Math.round(th0 * 0.75), twFit = Math.floor((W - 2 * Math.round(0.012 * H)) / 14.5);
  const tw = Math.min(tw0, twFit), th = tw < tw0 ? Math.round(tw / 0.75) : th0;
  const oppT = Math.round(0.075 * H), oppS = Math.round(oppT * 0.75);
  const dt = Math.round(0.062 * H), ds = Math.round(dt * 0.75);
  const cs = Math.round(0.24 * H);   // a touch smaller than before, so the turned walls fit with a gap
  const pondW = 6 * ds, pondH = 3 * dt;
  // wall tiles lie like the discards: short side along the wall, long side across it (17 stacks in 18 slots)
  const base = cs / 2 + 2 * g + pondH;
  const tWanted = Math.floor((2 * base) / 12);

  const regionTop = m + oppT + m;
  const regionBottom = H - m - th - m;
  const cx = W / 2, cy = (regionTop + regionBottom) / 2;
  // never reaching into your hand or the top player's tiles: keep a small gap on both sides
  const gap = g;
  const t = Math.min(tWanted, Math.floor(H - m - th - gap - cy - base), Math.floor(cy - (m + oppT + gap) - base));
  const half = cs / 2 + 2 * g + pondH + t;

  const center: Rect = { x: cx - cs / 2, y: cy - cs / 2, w: cs, h: cs };
  const ponds: Rect[] = [
    { x: cx - cs / 2, y: cy + cs / 2 + g, w: pondW, h: pondH },
    { x: cx + cs / 2 + g, y: cy + cs / 2 - pondW, w: pondH, h: pondW },
    { x: cx + cs / 2 - pondW, y: cy - cs / 2 - g - pondH, w: pondW, h: pondH },
    { x: cx - cs / 2 - g - pondH, y: cy - cs / 2, w: pondH, h: pondW },
  ];
  const walls: Rect[] = [
    { x: cx - half, y: cy + half - t, w: 2 * half, h: t },
    { x: cx + half - t, y: cy - half + t, w: t, h: 2 * half - 2 * t },
    { x: cx - half, y: cy - half, w: 2 * half, h: t },
    { x: cx - half, y: cy - half + t, w: t, h: 2 * half - 2 * t },
  ];
  const handW = Math.round(tw * 14.5);
  const hand: Rect = { x: Math.round((W - handW) / 2), y: H - m - th, w: handW, h: th };
  const sideX = cx + half + 2 * g;
  const sideW = W - m - oppT - 2 * g - sideX;
  const barH = Math.round(0.11 * H);
  const actionBar: Rect = { x: sideX, y: regionBottom - barH, w: sideW, h: barH };
  const lh = Math.max(24, Math.round(0.1 * H));
  const callout: Rect = { x: sideX, y: regionTop + lh + g, w: sideW, h: actionBar.y - 2 * g - regionTop - lh };
  const colH = Math.min(13 * oppS, regionBottom - regionTop);
  const opponents: Rect[] = [
    { x: W - m - oppT, y: regionTop, w: oppT, h: colH },
    { x: Math.round(cx - (13 * oppS) / 2), y: m, w: 13 * oppS, h: oppT },
    { x: m, y: regionTop, w: oppT, h: colH },
  ];
  const playerLabel: Rect = { x: m, y: hand.y, w: Math.max(0, hand.x - 2 * m), h: th };
  const topEnd = opponents[1].x + opponents[1].w + 2 * g;
  const leftX = m + oppT + 2 * g;
  const oppLabels: Rect[] = [
    { x: sideX, y: regionTop, w: sideW, h: lh },
    // the top player's name goes right of their tiles, or to the left when the right is cramped and the left has more room
    (() => {
      const right = W - m - topEnd, leftStart = m + oppT + 2 * g, left = opponents[1].x - 2 * g - leftStart;
      return right >= 70 || right >= left ? { x: topEnd, y: m, w: Math.max(0, right), h: Math.max(24, oppT) } : { x: leftStart, y: m, w: Math.max(0, left), h: Math.max(24, oppT) };
    })(),
    { x: leftX, y: regionTop, w: walls[3].x - g - leftX, h: lh },
  ];
  return {
    width: W, height: H, hand, handTile: { w: tw, h: th }, opponents, oppTile: { w: oppS, h: oppT },
    ponds, pondTile: { w: ds, h: dt }, walls, wallThickness: t, center, callout, actionBar, playerLabel, oppLabels,
  };
}

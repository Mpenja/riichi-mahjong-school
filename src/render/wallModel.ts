import type { PlayerView } from '../engine/view';
import type { Rect, TableLayout } from './layout';

export interface WallStack { ring: number; seat: number; index: number; rect: Rect; tiles: 0 | 1 | 2; dead: boolean; doraIndex: number | null }

// clockwise order of walls around the table, starting from the human's wall
const RING_ORDER = [0, 3, 2, 1];

/** The 68 stacks of the four walls, with how many tiles each still holds. Pure. */
export function wallStacks(view: Pick<PlayerView, 'breakSide' | 'breakStack' | 'liveCount' | 'doraIndicators'>, L: TableLayout, deadSlide = true): WallStack[] {
  const breakRing = (RING_ORDER.indexOf(view.breakSide) * 17 + view.breakStack) % 68;
  const drawn = 122 - view.liveCount;          // tiles taken from the live end (incl. the deal)
  const kans = view.doraIndicators.length - 1;
  // The gap separates the dead wall from the END of the live wall (the start is dealt away at once).
  const farRing = (breakRing - 7 + 68) % 68;
  const gapSeat = RING_ORDER[Math.floor(farRing / 17)], gapJ = farRing % 17;
  const out: WallStack[] = [];
  for (let seat = 0; seat < 4; seat++) {
    const r = L.walls[seat];
    const horizontal = seat === 0 || seat === 2;
    const len = horizontal ? r.w : r.h;
    for (let j = 0; j < 17; j++) {
      const ring = RING_ORDER.indexOf(seat) * 17 + j;
      const fromBreak = (ring - breakRing + 68) % 68;   // 0..60 live, 61..67 dead
      const dead = fromBreak >= 61;
      let tiles: 0 | 1 | 2 = 2;
      let doraIndex: number | null = null;
      if (!dead) {
        const taken = drawn - fromBreak * 2;
        tiles = taken >= 2 ? 0 : taken === 1 ? 1 : 2;
        // each kan pulls the last live tile into the dead wall
        const fromEnd = 60 - fromBreak;
        if (kans > 0 && fromEnd * 2 < kans) tiles = 0;
      } else {
        const deadIdx = 67 - fromBreak;                 // 0 = stack next to the break
        const doraStack = deadIdx - 2;
        if (doraStack >= 0 && doraStack < view.doraIndicators.length) doraIndex = doraStack;
        if (deadIdx < 2 && kans > 0) tiles = Math.max(0, 2 - Math.max(0, kans - deadIdx * 2)) as 0 | 1 | 2;
      }
      // position along the wall (owner's right end is j = 0). Stacks take 17 of 18 slots: the spare
      // slot becomes the dead-wall gap once it opens, otherwise it's split between the two ends.
      const slot = len / 18;
      const gapHere = deadSlide && seat === gapSeat;
      const along = gapHere ? (j < gapJ ? j : j + 1) * slot : (j + 0.5) * slot;
      let x: number, y: number, w: number, h: number;
      if (seat === 0) { x = r.x + r.w - along - slot; y = r.y; w = slot; h = r.h; }
      else if (seat === 2) { x = r.x + along; y = r.y; w = slot; h = r.h; }
      else if (seat === 1) { x = r.x; y = r.y + along; w = r.w; h = slot; }
      else { x = r.x; y = r.y + r.h - along - slot; w = r.w; h = slot; }
      out.push({ ring, seat, index: j, rect: { x, y, w, h }, tiles, dead, doraIndex });
    }
  }
  return out;
}

import type { Seat, Tile, TileKind } from './tiles';
import type { Meld } from './agari';
import type { RoundResult } from './round';

/** Everything the renderer animates and the audio speaks. */
export type GameEvent =
  | { type: 'deal'; dealer: Seat; dice: [number, number]; breakSide: Seat; breakStack: number; tileSet: 'A' | 'B'; doraIndicator: Tile }
  | { type: 'draw'; seat: Seat; tile: Tile | null; rinshan: boolean }          // tile is null for other seats in views
  | { type: 'discard'; seat: Seat; tile: Tile; sideways: boolean; tsumogiri: boolean }
  | { type: 'call'; seat: Seat; from: Seat; call: 'chi' | 'pon'; meld: Meld }
  | { type: 'kan'; seat: Seat; variant: 'closed' | 'added' | 'open'; kind: TileKind; meld: Meld }
  | { type: 'doraReveal'; tile: Tile }
  | { type: 'riichi'; seat: Seat; stickPaid: boolean }
  | { type: 'win'; result: RoundResult }
  | { type: 'exhaustiveDraw'; result: RoundResult }
  | { type: 'abortiveDraw'; result: RoundResult }
  | { type: 'tableFlip'; seat: Seat; result: RoundResult };

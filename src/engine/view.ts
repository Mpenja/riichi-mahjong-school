import type { Meld } from './agari';
import type { Ruleset } from './rules';
import type { Seat, Tile, TileKind } from './tiles';
import type { Awaiting, DiscardEntry, RoundResult, RoundState } from './round';

export interface PublicPlayer {
  melds: Meld[];
  discards: DiscardEntry[];
  riichi: 'none' | 'riichi' | 'double';
  handCount: number;
  /** Table-wide order number of the discard that declared riichi. */
  riichiSeq?: number;
}

/** Exactly what one seat may see. Computer players decide from this alone. */
export interface PlayerView {
  seat: Seat;
  rules: Ruleset;
  hand: Tile[];
  justDrew: Tile | null;
  forbidden: TileKind[];
  players: PublicPlayer[];
  scores: number[];
  dealer: Seat; roundWind: TileKind; roundNumber: number; honba: number; riichiSticks: number;
  doraIndicators: Tile[];
  liveCount: number;
  dice: [number, number]; breakSide: Seat; breakStack: number;
  tileSet: 'A' | 'B';
  awaiting: Awaiting;
  claimTile: Tile | null;
  result?: RoundResult;
  /** Your own winning tiles you passed on: since your last turn, and while in riichi (for furiten). */
  passed?: { sinceTurn: TileKind[]; afterRiichi: TileKind[] };
  /** Hands shown face up once the hand is over: winners, and tenpai players at a draw. */
  revealedHands: Partial<Record<Seat, Tile[]>>;
}

export function viewFor(s: RoundState, seat: Seat): PlayerView {
  const me = s.players[seat];
  const revealHands = !!s.result; // after the hand ends, results carry winning hands already
  return {
    seat, rules: s.rules,
    hand: me.hand.map(t => ({ ...t })), justDrew: me.justDrew ? { ...me.justDrew } : null, forbidden: me.forbidden.slice(),
    players: s.players.map(p => ({ melds: structuredClone(p.melds), discards: structuredClone(p.discards), riichi: p.riichi, handCount: p.hand.length, riichiSeq: p.riichiSeq })),
    scores: s.scores.slice(), dealer: s.dealer, roundWind: s.roundWind, roundNumber: s.roundNumber,
    honba: s.honba, riichiSticks: s.riichiSticks,
    doraIndicators: s.wall.doraIndicators.map(t => ({ ...t })), liveCount: s.wall.live.length,
    dice: s.wall.dice, breakSide: s.wall.breakSide, breakStack: s.wall.breakStack, tileSet: s.tileSet,
    awaiting: s.awaiting.kind === 'claims' ? { ...s.awaiting, discard: { ...s.awaiting.discard } } : { ...s.awaiting },
    claimTile: s.awaiting.kind === 'claims' ? { ...s.awaiting.discard } : null,
    result: revealHands ? structuredClone(s.result) : undefined,
    passed: { sinceTurn: me.passedSinceOwnTurn.slice(), afterRiichi: me.passedAfterRiichi.slice() },
    revealedHands: revealedFor(s),
  };
}

function revealedFor(s: RoundState): Partial<Record<Seat, Tile[]>> {
  const r = s.result;
  const out: Partial<Record<Seat, Tile[]>> = {};
  if (!r) return out;
  if (r.type === 'win') for (const w of r.wins) out[w.seat] = w.hand.map(t => ({ ...t }));
  if (r.type === 'exhaustive') for (const seat of r.tenpai) out[seat] = s.players[seat].hand.map(t => ({ ...t }));
  return out;
}

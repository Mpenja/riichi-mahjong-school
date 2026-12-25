import type { Meld } from './agari';
import { addedKanOptions, canRiichi, chiOptions, closedKanOptions, forbiddenDiscardsAfterCall, openKanOption, ponOption, riichiKanAllowed } from './calls';
import type { GameEvent } from './events';
import { furitenState } from './furiten';
import { buildPreset, type RoundPresetSpec } from './preset';
import { createRng } from './rng';
import type { Ruleset } from './rules';
import { payments, scoreHand, type HandScore, type Payment } from './score';
import { shanten, waits } from './shanten';
import { isRedId, isTerminalOrHonor, type Seat, type Tile, type TileKind } from './tiles';
import { buildWall, dealHands, drawLive, drawRinshan, revealKanDora, type Wall } from './wall';
import type { WinContext } from './yaku';

export type Action =
  | { type: 'discard'; tileId: number; riichi?: boolean }
  | { type: 'tsumo' } | { type: 'ron' }
  | { type: 'chi'; tileIds: [number, number] } | { type: 'pon' }
  | { type: 'kan'; kind: TileKind; variant: 'closed' | 'added' | 'open' }
  | { type: 'pass' } | { type: 'tableFlip' } | { type: 'abortive' };

export type Awaiting = { kind: 'turn'; seat: Seat } | { kind: 'claims'; seats: Seat[]; discard: Tile } | { kind: 'done' };

/** `seq` orders discards across the whole table (absent in games saved before it existed). */
export interface DiscardEntry { tile: Tile; sideways: boolean; called: boolean; afterRiichi: boolean; tsumogiri: boolean; seq?: number }

export interface PlayerState {
  hand: Tile[];
  melds: Meld[];
  discards: DiscardEntry[];
  riichi: 'none' | 'riichi' | 'double';
  ippatsu: boolean;
  passedSinceOwnTurn: TileKind[];
  passedAfterRiichi: TileKind[];
  forbidden: TileKind[];
  justDrew: Tile | null;
  drewRinshan: boolean;
  discardCount: number;
  /** `seq` of the discard that declared riichi. */
  riichiSeq?: number;
  kans: number;
}

export type RoundResult =
  | { type: 'win'; wins: { seat: Seat; from: Seat | null; score: HandScore; hand: Tile[]; winTile: Tile; ctx?: WinContext; meldRedIds?: number[] }[]; payments: Payment[];
      doraIndicators: Tile[]; uraIndicators: Tile[] | null }   // ura shown only when a winner declared riichi
  | { type: 'exhaustive'; tenpai: Seat[]; nagashi: Seat[]; payments: Payment[] }
  | { type: 'abortive'; reason: 'kyuushu' | 'suufon' | 'suucha_riichi' | 'suukaikan' | 'sanchahou'; seat?: Seat; wind?: TileKind }
  | { type: 'tableFlip'; seat: Seat; payments: Payment[] };

interface PendingClaim {
  discarder: Seat;
  tile: Tile;
  kind: 'discard' | 'chankan';
  kanKind?: TileKind;
  responses: Partial<Record<Seat, Action>>;
  options: Partial<Record<Seat, Action[]>>;
}

export interface RoundState {
  rules: Ruleset;
  dealer: Seat; roundWind: TileKind; roundNumber: number;
  honba: number; riichiSticks: number; scores: number[];
  tileSet: 'A' | 'B';
  wall: Wall;
  players: PlayerState[];
  awaiting: Awaiting;
  uninterrupted: boolean;           // no calls (incl. closed kan) yet this hand
  pendingRiichi: { seat: Seat; kind: 'riichi' | 'double' } | null;
  pendingKanDora: number;
  pendingSuukaikan: boolean;
  claim: PendingClaim | null;
  riichiPaidThisRound: Seat[];
  /** Next discard's table-wide order number. */
  discardSeq?: number;
  result?: RoundResult;
}

export interface RoundInput {
  rules: Ruleset; seed: number; dealer: Seat; roundWind: TileKind; roundNumber: number;
  honba: number; riichiSticks: number; scores: number[]; tileSet: 'A' | 'B';
  preset?: RoundPresetSpec;
}

const seats: Seat[] = [0, 1, 2, 3];
const next = (s: Seat, n = 1) => ((s + n) % 4) as Seat;
const clone = <T>(x: T): T => structuredClone(x);
const kindsOf = (ts: Tile[]) => ts.map(t => t.kind);

function newPlayer(hand: Tile[], melds: Meld[] = []): PlayerState {
  return { hand, melds, discards: [], riichi: 'none', ippatsu: false, passedSinceOwnTurn: [], passedAfterRiichi: [], forbidden: [], justDrew: null, drewRinshan: false, discardCount: 0, kans: melds.filter(m => m.type === 'kan').length };
}

export function startRound(input: RoundInput): RoundState {
  const rng = createRng(input.seed);
  let wall: Wall;
  let hands: Tile[][];
  let melds: Meld[][] = [[], [], [], []];
  if (input.preset) {
    const p = buildPreset(input.preset, input.rules);
    const w = buildWall(input.rules, rng, input.dealer);
    wall = { ...w, live: p.live, dead: p.dead, doraIndicators: [p.dead[4]], uraIndicators: [p.dead[5]] };
    hands = p.hands; melds = p.melds;
  } else {
    const dealt = dealHands(buildWall(input.rules, rng, input.dealer), input.dealer);
    wall = dealt.wall; hands = dealt.hands;
  }
  let s: RoundState = {
    rules: input.rules, dealer: input.dealer, roundWind: input.roundWind, roundNumber: input.roundNumber,
    honba: input.honba, riichiSticks: input.riichiSticks, scores: input.scores.slice(), tileSet: input.tileSet,
    wall, players: hands.map((h, i) => newPlayer(h, melds[i])), awaiting: { kind: 'turn', seat: input.dealer },
    uninterrupted: melds.every(m => m.length === 0), pendingRiichi: null, pendingKanDora: 0, pendingSuukaikan: false, claim: null, riichiPaidThisRound: [],
  };
  s = drawFor(s, input.dealer, false, []).state;
  return s;
}

/** Events describing the deal, for the renderer (startRound itself returns state only). */
export function dealEvents(s: RoundState): GameEvent[] {
  return [{ type: 'deal', dealer: s.dealer, dice: s.wall.dice, breakSide: s.wall.breakSide, breakStack: s.wall.breakStack, tileSet: s.tileSet, doraIndicator: s.wall.doraIndicators[0] }];
}

function drawFor(s: RoundState, seat: Seat, rinshan: boolean, events: GameEvent[]): { state: RoundState; events: GameEvent[] } {
  let tile: Tile;
  [tile, s.wall] = rinshan ? drawRinshan(s.wall) : drawLive(s.wall);
  const p = s.players[seat];
  p.hand.push(tile);
  p.justDrew = tile;
  p.drewRinshan = rinshan;
  p.passedSinceOwnTurn = [];
  s.awaiting = { kind: 'turn', seat };
  events.push({ type: 'draw', seat, tile, rinshan });
  return { state: s, events };
}

export const seatWindOf = (s: Pick<RoundState, 'dealer'>, seat: Seat): TileKind => 27 + ((seat - s.dealer + 4) % 4);

function winContext(s: RoundState, seat: Seat, winTile: Tile, byTsumo: boolean, extra: { chankan?: boolean } = {}): WinContext {
  const p = s.players[seat];
  const hand = byTsumo ? p.hand : [...p.hand, winTile];
  const meldRed = p.melds.flatMap(m => m.tileIds ?? []).filter(id => isRedId(id, s.rules)).length;
  const first = s.uninterrupted && p.discardCount === 0;
  const liveEmpty = s.wall.live.length === 0;
  return {
    concealed: kindsOf(hand), melds: p.melds, winTile: winTile.kind, byTsumo,
    seatWind: seatWindOf(s, seat), roundWind: s.roundWind, isDealer: seat === s.dealer,
    riichi: p.riichi, ippatsu: p.ippatsu,
    haitei: byTsumo && liveEmpty && !p.drewRinshan, houtei: !byTsumo && liveEmpty && !extra.chankan,
    rinshan: byTsumo && p.drewRinshan, chankan: !!extra.chankan,
    tenhou: byTsumo && first && seat === s.dealer, chiihou: byTsumo && first && seat !== s.dealer,
    renhou: !byTsumo && first && seat !== s.dealer,
    doraIndicators: s.wall.doraIndicators.map(t => t.kind), uraIndicators: s.wall.uraIndicators.map(t => t.kind),
    redCount: hand.filter(t => t.red).length + meldRed, rules: s.rules,
  };
}

function ownWaits(p: PlayerState): TileKind[] {
  return waits(kindsOf(p.hand), p.melds.length);
}

function isFuriten(p: PlayerState): boolean {
  return furitenState({
    waits: ownWaits(p), ownDiscards: p.discards.map(d => d.tile.kind), passedSinceOwnTurn: p.passedSinceOwnTurn,
    passedAfterRiichi: p.passedAfterRiichi, riichi: p.riichi !== 'none',
  }).furiten;
}

function canRon(s: RoundState, seat: Seat, tile: Tile, chankan = false): boolean {
  const p = s.players[seat];
  if (!ownWaits(p).includes(tile.kind)) return false;
  if (isFuriten(p)) return false;
  return scoreHand(winContext(s, seat, tile, false, { chankan })) !== null;
}

function totalKans(s: RoundState) { return s.players.reduce((n, p) => n + p.kans, 0); }

function kanAllowedNow(s: RoundState): boolean {
  return s.wall.live.length > 0 && s.wall.rinshanRemaining > 0 && totalKans(s) < 4;
}

export function legalActions(s: RoundState, seat: Seat): Action[] {
  if (s.result || s.awaiting.kind === 'done') return [];
  if (s.awaiting.kind === 'claims') {
    if (!s.awaiting.seats.includes(seat) || !s.claim) return [];
    return [...(s.claim.options[seat] ?? []), { type: 'pass' }];
  }
  if (s.awaiting.seat !== seat) return [];
  const p = s.players[seat];
  const out: Action[] = [];
  const closed = p.melds.every(m => !m.open);
  if (p.justDrew && scoreHand(winContext(s, seat, p.justDrew, true))) out.push({ type: 'tsumo' });
  if (p.riichi !== 'none') {
    if (p.justDrew) out.push({ type: 'discard', tileId: p.justDrew.id });
    if (p.justDrew && kanAllowedNow(s)) {
      const before = p.hand.filter(t => t.id !== p.justDrew!.id);
      if (closedKanOptions(p.hand).includes(p.justDrew.kind) && riichiKanAllowed(before, p.justDrew, waits(kindsOf(before), p.melds.length)))
        out.push({ type: 'kan', kind: p.justDrew.kind, variant: 'closed' });
    }
  } else {
    const riichiOk = canRiichi({ closed, shanten: shanten(kindsOf(p.hand), p.melds.length), points: s.scores[seat], liveWallRemaining: s.wall.live.length, rules: s.rules }).ok;
    const riichiByKind = new Map<number, boolean>();
    for (const t of p.hand) {
      if (p.forbidden.includes(t.kind)) continue;
      out.push({ type: 'discard', tileId: t.id });
      if (riichiOk) {
        if (!riichiByKind.has(t.kind)) {
          const rest = kindsOf(p.hand.filter(x => x.id !== t.id));
          riichiByKind.set(t.kind, waits(rest, p.melds.length).length > 0);
        }
        if (riichiByKind.get(t.kind)) out.push({ type: 'discard', tileId: t.id, riichi: true });
      }
    }
    if (p.justDrew && kanAllowedNow(s)) {
      for (const k of closedKanOptions(p.hand)) out.push({ type: 'kan', kind: k, variant: 'closed' });
      for (const k of addedKanOptions(p.hand, p.melds)) out.push({ type: 'kan', kind: k, variant: 'added' });
    }
  }
  if (s.rules.abortiveDraws && s.uninterrupted && p.discardCount === 0 && p.justDrew) {
    const distinct = new Set(kindsOf(p.hand).filter(isTerminalOrHonor));
    if (distinct.size >= 9) out.push({ type: 'abortive' });
  }
  if (s.rules.tableFlip) out.push({ type: 'tableFlip' });
  return out;
}

const same = (a: Action, b: Action) => JSON.stringify(a) === JSON.stringify(b);

export function applyAction(prev: RoundState, seat: Seat, a: Action): { state: RoundState; events: GameEvent[] } {
  const legal = legalActions(prev, seat);
  if (!legal.some(l => same(l, a))) throw new Error(`illegal action for seat ${seat}: ${JSON.stringify(a)}`);
  const s = clone(prev);
  const events: GameEvent[] = [];
  if (s.awaiting.kind === 'claims') return respondClaim(s, seat, a, events);
  switch (a.type) {
    case 'discard': return doDiscard(s, seat, a, events);
    case 'tsumo': return finishWins(s, [{ seat, from: null, tile: s.players[seat].justDrew! }], events);
    case 'kan': return doKan(s, seat, a.kind, a.variant, events);
    case 'tableFlip': return doTableFlip(s, seat, events);
    case 'abortive': return endAbortive(s, 'kyuushu', events, { seat });
    default: throw new Error(`unexpected ${a.type}`);
  }
}

function doDiscard(s: RoundState, seat: Seat, a: Extract<Action, { type: 'discard' }>, events: GameEvent[]) {
  const p = s.players[seat];
  const idx = p.hand.findIndex(t => t.id === a.tileId);
  const tile = p.hand.splice(idx, 1)[0];
  const tsumogiri = !!p.justDrew && p.justDrew.id === tile.id;
  if (p.riichi !== 'none') p.ippatsu = false;
  const declaring = !!a.riichi;
  if (declaring) s.pendingRiichi = { seat, kind: s.uninterrupted && p.discardCount === 0 ? 'double' : 'riichi' };
  const seq = s.discardSeq ?? 0;
  s.discardSeq = seq + 1;
  if (declaring) p.riichiSeq = seq;
  p.discards.push({ tile, sideways: declaring, called: false, afterRiichi: p.riichi !== 'none', tsumogiri, seq });
  p.discardCount++;
  p.justDrew = null; p.drewRinshan = false; p.forbidden = [];
  events.push({ type: 'discard', seat, tile, sideways: declaring, tsumogiri });
  if (s.pendingKanDora > 0) {
    for (; s.pendingKanDora > 0; s.pendingKanDora--) { s.wall = revealKanDora(s.wall); events.push({ type: 'doraReveal', tile: s.wall.doraIndicators.at(-1)! }); }
  }
  return openClaims(s, seat, tile, 'discard', events);
}

function openClaims(s: RoundState, discarder: Seat, tile: Tile, kind: 'discard' | 'chankan', events: GameEvent[], kanKind?: TileKind) {
  const options: Partial<Record<Seat, Action[]>> = {};
  const lastTile = s.wall.live.length === 0;
  for (const other of seats) {
    if (other === discarder) continue;
    const p = s.players[other];
    const opts: Action[] = [];
    if (canRon(s, other, tile, kind === 'chankan')) opts.push({ type: 'ron' });
    if (kind === 'discard' && p.riichi === 'none' && !lastTile) {
      if (openKanOption(p.hand, tile) && kanAllowedNow(s)) opts.push({ type: 'kan', kind: tile.kind, variant: 'open' });
      const leavesDiscard = (used: Tile[], type: 'chi' | 'pon') => {
        const rest = p.hand.filter(t => !used.some(u => u.id === t.id));
        const kinds = [...used, tile].map(t => t.kind).sort((a, b) => a - b);
        const banned = forbiddenDiscardsAfterCall({ type, kinds, open: true, calledId: tile.id });
        return rest.some(t => !banned.includes(t.kind)); // WRC 8.3: no call that leaves only banned discards
      };
      const pon = ponOption(p.hand, tile);
      if (pon && leavesDiscard(pon, 'pon')) opts.push({ type: 'pon' });
      for (const pair of chiOptions(p.hand, tile, other === next(discarder)))
        if (leavesDiscard(pair, 'chi')) opts.push({ type: 'chi', tileIds: [pair[0].id, pair[1].id] });
    }
    if (opts.length) options[other] = opts;
  }
  const claimants = seats.filter(x => options[x]);
  s.claim = { discarder, tile, kind, kanKind, responses: {}, options };
  if (!claimants.length) return resolveClaims(s, events);
  s.awaiting = { kind: 'claims', seats: claimants, discard: tile };
  return { state: s, events };
}

function respondClaim(s: RoundState, seat: Seat, a: Action, events: GameEvent[]) {
  const c = s.claim!;
  c.responses[seat] = a;
  const waiting = (s.awaiting as Extract<Awaiting, { kind: 'claims' }>).seats.filter(x => x !== seat);
  if (waiting.length) { s.awaiting = { kind: 'claims', seats: waiting, discard: c.tile }; return { state: s, events }; }
  return resolveClaims(s, events);
}

function markPassed(s: RoundState, c: PendingClaim, exclude: Seat[]) {
  for (const other of seats) {
    if (other === c.discarder || exclude.includes(other)) continue;
    const p = s.players[other];
    if (ownWaits(p).includes(c.tile.kind)) {
      p.passedSinceOwnTurn.push(c.tile.kind);
      if (p.riichi !== 'none') p.passedAfterRiichi.push(c.tile.kind);
    }
  }
}

function establishRiichi(s: RoundState, events: GameEvent[]) {
  const r = s.pendingRiichi;
  if (!r) return;
  s.pendingRiichi = null;
  const p = s.players[r.seat];
  p.riichi = r.kind; p.ippatsu = true;
  s.scores[r.seat] -= s.rules.riichiCost;
  s.riichiSticks++;
  s.riichiPaidThisRound.push(r.seat);
  events.push({ type: 'riichi', seat: r.seat, stickPaid: true });
}

function resolveClaims(s: RoundState, events: GameEvent[]) {
  const c = s.claim!;
  s.claim = null;
  const order = [1, 2, 3].map(n => next(c.discarder, n));
  const rons = order.filter(x => c.responses[x]?.type === 'ron');
  if (rons.length) {
    if (rons.length === 3 && s.rules.abortiveDraws && s.rules.multipleRon === 'multiple') return endAbortive(s, 'sanchahou', events);
    const winners = s.rules.multipleRon === 'headBump' ? rons.slice(0, 1) : rons;
    s.pendingRiichi = null; // a riichi tile that is ronned is not established
    return finishWins(s, winners.map(w => ({ seat: w, from: c.discarder, tile: c.tile, chankan: c.kind === 'chankan' })), events);
  }
  markPassed(s, c, []);
  if (c.kind === 'chankan') return completeAddedKan(s, c.discarder, c.kanKind!, events);
  establishRiichi(s, events);
  if (s.rules.abortiveDraws && s.riichiPaidThisRound.length === 4 && s.players.every(p => p.riichi !== 'none')) return endAbortive(s, 'suucha_riichi', events);
  const kanCaller = order.find(x => c.responses[x]?.type === 'kan');
  const ponCaller = order.find(x => c.responses[x]?.type === 'pon');
  const chiCaller = order.find(x => c.responses[x]?.type === 'chi');
  if (kanCaller !== undefined) return callMeld(s, kanCaller, c, 'kan', events);
  if (ponCaller !== undefined) return callMeld(s, ponCaller, c, 'pon', events);
  if (chiCaller !== undefined) return callMeld(s, chiCaller, c, 'chi', events);
  return afterDiscardPassed(s, c.discarder, events);
}

function afterDiscardPassed(s: RoundState, discarder: Seat, events: GameEvent[]) {
  if (s.rules.abortiveDraws) {
    const firsts = s.players.map(p => p.discards[0]?.tile.kind);
    if (s.uninterrupted && s.players.every(p => p.discardCount === 1) && firsts[0] !== undefined && firsts[0] >= 27 && firsts[0] <= 30 && firsts.every(k => k === firsts[0]))
      return endAbortive(s, 'suufon', events, { wind: firsts[0] });
    if (s.pendingSuukaikan) return endAbortive(s, 'suukaikan', events);
  }
  if (s.wall.live.length === 0) return endExhaustive(s, events);
  return drawFor(s, next(discarder), false, events);
}

function callMeld(s: RoundState, caller: Seat, c: PendingClaim, type: 'chi' | 'pon' | 'kan', events: GameEvent[]) {
  const p = s.players[caller];
  const resp = c.responses[caller]!;
  let used: Tile[];
  if (type === 'chi') used = (resp as Extract<Action, { type: 'chi' }>).tileIds.map(id => p.hand.find(t => t.id === id)!);
  else if (type === 'pon') used = ponOption(p.hand, c.tile)!;
  else used = openKanOption(p.hand, c.tile)!;
  p.hand = p.hand.filter(t => !used.some(u => u.id === t.id));
  const tiles = [...used, c.tile];
  const meld: Meld = { type, kinds: tiles.map(t => t.kind).sort((a, b) => a - b), open: true, from: c.discarder, tileIds: tiles.map(t => t.id), calledId: c.tile.id };
  p.melds.push(meld);
  const disc = s.players[c.discarder].discards;
  disc[disc.length - 1].called = true;
  s.uninterrupted = false;
  s.players.forEach(pl => { pl.ippatsu = false; });
  p.passedSinceOwnTurn = [];
  if (type === 'kan') {
    p.kans++;
    events.push({ type: 'kan', seat: caller, variant: 'open', kind: c.tile.kind, meld });
    return kanDoraAndRinshan(s, caller, 'open', events);
  }
  p.forbidden = forbiddenDiscardsAfterCall(meld);
  p.justDrew = null;
  s.awaiting = { kind: 'turn', seat: caller };
  events.push({ type: 'call', seat: caller, from: c.discarder, call: type, meld });
  return { state: s, events };
}

function kanDoraAndRinshan(s: RoundState, seat: Seat, variant: 'closed' | 'added' | 'open', events: GameEvent[]) {
  if (s.rules.kanDora) {
    if (variant === 'closed' || s.rules.kanDoraTiming === 'immediate') {
      s.wall = revealKanDora(s.wall);
      events.push({ type: 'doraReveal', tile: s.wall.doraIndicators.at(-1)! });
    } else s.pendingKanDora++;
  }
  const kanners = new Set(s.players.flatMap((p, i) => (p.kans ? [i] : [])));
  if (totalKans(s) === 4 && kanners.size > 1) s.pendingSuukaikan = true;
  return drawFor(s, seat, true, events);
}

function doKan(s: RoundState, seat: Seat, kind: TileKind, variant: 'closed' | 'added' | 'open', events: GameEvent[]) {
  const p = s.players[seat];
  s.players.forEach(pl => { pl.ippatsu = false; });
  if (variant === 'closed') {
    const used = p.hand.filter(t => t.kind === kind);
    p.hand = p.hand.filter(t => t.kind !== kind);
    const meld: Meld = { type: 'kan', kinds: [kind, kind, kind, kind], open: false, tileIds: used.map(t => t.id) };
    p.melds.push(meld); p.kans++;
    s.uninterrupted = false;
    events.push({ type: 'kan', seat, variant, kind, meld });
    return kanDoraAndRinshan(s, seat, 'closed', events);
  }
  // added kan: others may rob it
  const tile = p.hand.find(t => t.kind === kind)!;
  return openClaims(s, seat, tile, 'chankan', events, kind);
}

function completeAddedKan(s: RoundState, seat: Seat, kind: TileKind, events: GameEvent[]) {
  const p = s.players[seat];
  const tile = p.hand.find(t => t.kind === kind)!;
  p.hand = p.hand.filter(t => t.id !== tile.id);
  const meld = p.melds.find(m => m.type === 'pon' && m.kinds[0] === kind)!;
  meld.type = 'kan'; meld.kinds = [kind, kind, kind, kind]; meld.tileIds = [...(meld.tileIds ?? []), tile.id];
  p.kans++;
  s.uninterrupted = false;
  events.push({ type: 'kan', seat, variant: 'added', kind, meld });
  return kanDoraAndRinshan(s, seat, 'added', events);
}

function applyPayments(s: RoundState, pays: Payment[]) {
  for (const x of pays) {
    if (x.from !== -1) s.scores[x.from] -= x.amount;
    s.scores[x.to] += x.amount;
  }
}

/** The red fives among a winner's called tiles, so the results screen can show them red. */
export function finishWinsRedIds(melds: Meld[], rules: { redFives: { m: number; p: number; s: number } }): number[] {
  return melds.flatMap(m => m.tileIds ?? []).filter(id => isRedId(id, rules));
}

function finishWins(s: RoundState, wins: { seat: Seat; from: Seat | null; tile: Tile; chankan?: boolean }[], events: GameEvent[]) {
  const all: Payment[] = [];
  const out: Extract<RoundResult, { type: 'win' }>['wins'] = [];
  wins.forEach((w, i) => {
    const byTsumo = w.from === null;
    const ctx = winContext(s, w.seat, w.tile, byTsumo, { chankan: w.chankan });
    const score = scoreHand(ctx)!;
    const first = i === 0;
    const pays = payments(score, w.seat, s.dealer, byTsumo, w.from, first ? s.honba : 0, first ? s.riichiSticks : 0, s.rules);
    all.push(...pays);
    const hand = byTsumo ? s.players[w.seat].hand.slice() : [...s.players[w.seat].hand, w.tile];
    out.push({ seat: w.seat, from: w.from, score, hand, winTile: w.tile, ctx, meldRedIds: finishWinsRedIds(s.players[w.seat].melds, s.rules) });
  });
  applyPayments(s, all);
  s.riichiSticks = 0;
  const showUra = s.rules.uraDora && out.some(w => s.players[w.seat].riichi !== 'none');
  s.result = { type: 'win', wins: out, payments: all, doraIndicators: s.wall.doraIndicators.slice(), uraIndicators: showUra ? s.wall.uraIndicators.slice() : null };
  s.awaiting = { kind: 'done' };
  events.push({ type: 'win', result: s.result });
  return { state: s, events };
}

function endExhaustive(s: RoundState, events: GameEvent[]) {
  const tenpai = seats.filter(x => ownWaits(s.players[x]).length > 0);
  const nagashi = s.rules.nagashiMangan
    ? seats.filter(x => { const p = s.players[x]; return p.discards.length > 0 && p.discards.every(d => isTerminalOrHonor(d.tile.kind) && !d.called); })
    : [];
  const pays: Payment[] = [];
  if (nagashi.length) {
    for (const w of nagashi) for (const o of seats) if (o !== w) pays.push({ from: o, to: w, amount: w === s.dealer || o === s.dealer ? 4000 : 2000 });
  } else if (tenpai.length > 0 && tenpai.length < 4) {
    const noten = seats.filter(x => !tenpai.includes(x));
    const total = s.rules.notenPenaltyTotal;
    for (const n of noten) for (const t of tenpai) pays.push({ from: n, to: t, amount: total / noten.length / tenpai.length });
  }
  applyPayments(s, pays);
  s.result = { type: 'exhaustive', tenpai, nagashi, payments: pays };
  s.awaiting = { kind: 'done' };
  events.push({ type: 'exhaustiveDraw', result: s.result });
  return { state: s, events };
}

function returnRiichiSticks(s: RoundState) {
  for (const x of s.riichiPaidThisRound) { s.scores[x] += s.rules.riichiCost; s.riichiSticks--; }
  s.riichiPaidThisRound = [];
}

function endAbortive(s: RoundState, reason: Extract<RoundResult, { type: 'abortive' }>['reason'], events: GameEvent[], who: { seat?: Seat; wind?: TileKind } = {}) {
  s.result = { type: 'abortive', reason, ...who };
  s.awaiting = { kind: 'done' };
  events.push({ type: 'abortiveDraw', result: s.result });
  return { state: s, events };
}

function doTableFlip(s: RoundState, seat: Seat, events: GameEvent[]) {
  returnRiichiSticks(s);
  const pays: Payment[] = seats.filter(x => x !== seat).map(x => ({ from: seat, to: x, amount: seat === s.dealer || x === s.dealer ? 4000 : 2000 }));
  applyPayments(s, pays);
  s.result = { type: 'tableFlip', seat, payments: pays };
  s.awaiting = { kind: 'done' };
  events.push({ type: 'tableFlip', seat, result: s.result });
  return { state: s, events };
}

export { viewFor, type PlayerView } from './view';

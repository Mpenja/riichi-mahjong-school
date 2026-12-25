import { furitenState, type FuritenReason } from './furiten';
import { payments, scoreHand } from './score';
import { waits } from './shanten';
import { EAST, type Seat, type TileKind } from './tiles';
import type { PlayerView } from './view';

export interface RiichiWait { kind: TileKind; remaining: number; ron: number | null; tsumo: number | null }
export interface RiichiPreview { waits: RiichiWait[]; furiten: boolean; noYaku: boolean; min: number | null; max: number | null }

/**
 * What declaring riichi with this discard would leave the player waiting on, from what they can see.
 * Values are the hand's worth with riichi alone: no ippatsu, ura dora, honba or sticks, so real wins can only be larger.
 */
export function riichiPreview(v: PlayerView, discardId: number): RiichiPreview {
  return discardPreview(v, discardId, true);
}

/**
 * What this discard would leave the player waiting on, with or without a riichi declaration.
 * Without riichi, a wait can be worth nothing: an open hand, or a closed ron, needs some other yaku.
 */
export function discardPreview(v: PlayerView, discardId: number, withRiichi: boolean): RiichiPreview {
  const me = v.players[v.seat];
  const left = v.hand.filter(t => t.id !== discardId);
  const discarded = v.hand.find(t => t.id === discardId)!;
  const ws = waits(left.map(t => t.kind), me.melds.length);
  const furiten = ws.some(w => [...me.discards.map(d => d.tile.kind), discarded.kind].includes(w));
  const pay = valuer(v, left, withRiichi ? 'riichi' : me.riichi);
  const total = (win: TileKind, byTsumo: boolean) => { const p = pay(win, byTsumo); return p && p.reduce((a, x) => a + x.amount, 0); };
  const visible = visibleCounts(v);
  const out: RiichiWait[] = ws.map(kind => ({
    kind, remaining: Math.max(0, 4 - visible[kind]),
    ron: furiten ? null : total(kind, false), tsumo: total(kind, true),
  }));
  const all = out.flatMap(w => [w.ron, w.tsumo]).filter((x): x is number => x !== null);
  const noYaku = out.length > 0 && out.every(w => w.tsumo === null && (furiten || w.ron === null));
  return { waits: out, furiten, noYaku, min: all.length ? Math.min(...all) : null, max: all.length ? Math.max(...all) : null };
}

export interface WaitingWait extends RiichiWait { tsumoSplit: string | null }
export interface WaitingPreview { waits: WaitingWait[]; live: WaitingWait[]; furiten: boolean; furitenReason: FuritenReason | null; noYaku: boolean; riichi: boolean }

/**
 * While the player waits (a ready hand, not their turn to discard): each winning tile, how many are left,
 * and what ron and tsumo pay as things stand: no ura dora, ippatsu, honba or sticks, so a real win can be larger.
 */
export function waitingPreview(v: PlayerView): WaitingPreview | null {
  if (v.result) return null;                                // the hand is over
  if (v.hand.length % 3 !== 1) return null;                 // 14 (or 11, 8...) tiles: it's a turn to discard
  const me = v.players[v.seat];
  const ws = waits(v.hand.map(t => t.kind), me.melds.length);
  if (!ws.length) return null;
  const f = furitenState({ waits: ws, ownDiscards: me.discards.map(d => d.tile.kind), passedSinceOwnTurn: v.passed?.sinceTurn ?? [],
    passedAfterRiichi: v.passed?.afterRiichi ?? [], riichi: me.riichi !== 'none' });
  const furiten = f.furiten;
  const pay = valuer(v, v.hand, me.riichi);
  const visible = visibleCounts(v);
  const isDealer = v.seat === v.dealer;
  const out: WaitingWait[] = ws.map(kind => {
    const ron = furiten ? null : pay(kind, false), tsumo = pay(kind, true);
    return {
      kind, remaining: Math.max(0, 4 - visible[kind]),
      ron: ron && ron.reduce((a, x) => a + x.amount, 0), tsumo: tsumo && tsumo.reduce((a, x) => a + x.amount, 0),
      tsumoSplit: tsumo && tsumoSplit(tsumo.map(x => x.amount), isDealer, tsumo.map(x => x.from as number).indexOf(v.dealer)),
    };
  });
  const noYaku = out.every(w => w.tsumo === null && w.ron === null);
  return { waits: out, live: out.filter(w => w.remaining > 0), furiten, furitenReason: f.reason, noYaku, riichi: me.riichi !== 'none' };
}

/** "700/1,300" (from each non-dealer / from the dealer), or "1,300 all" when the dealer wins. */
export function tsumoSplit(amounts: number[], winnerIsDealer: boolean, dealerIndex = -1): string {
  const n = (x: number) => x.toLocaleString('en-US');
  if (winnerIsDealer) return `${n(amounts[0])} all`;
  const fromDealer = dealerIndex >= 0 ? amounts[dealerIndex] : Math.max(...amounts);
  const fromOther = Math.min(...amounts);
  return `${n(fromOther)}/${n(fromDealer)}`;
}

function visibleCounts(v: PlayerView): number[] {
  const visible = new Array(34).fill(0);
  for (const t of v.hand) visible[t.kind]++;
  for (const p of v.players) {
    for (const d of p.discards) if (!d.called) visible[d.tile.kind]++;
    for (const m of p.melds) for (const kk of m.kinds) visible[kk]++;
  }
  for (const t of v.doraIndicators) visible[t.kind]++;
  return visible;
}

/** What a win on `win` would pay this player, given these concealed tiles (null: no yaku). */
function valuer(v: PlayerView, concealed: PlayerView['hand'], riichi: PlayerView['players'][number]['riichi']) {
  const me = v.players[v.seat];
  const kinds = concealed.map(t => t.kind);
  const redPer: Record<number, number> = { 4: v.rules.redFives.m, 13: v.rules.redFives.p, 22: v.rules.redFives.s };
  const meldRed = me.melds.flatMap(m => m.tileIds ?? []).filter(id => (id % 4) < (redPer[Math.floor(id / 4)] ?? 0)).length;
  const isDealer = v.seat === v.dealer;
  const seatWind = EAST + ((v.seat - v.dealer + 4) % 4);
  const other = ((v.seat + 1) % 4) as Seat;
  return (win: TileKind, byTsumo: boolean) => {
    const score = scoreHand({
      concealed: [...kinds, win], melds: me.melds, winTile: win, byTsumo,
      seatWind, roundWind: v.roundWind, isDealer, riichi, ippatsu: false,
      haitei: false, houtei: false, rinshan: false, chankan: false, tenhou: false, chiihou: false, renhou: false,
      doraIndicators: v.doraIndicators.map(t => t.kind), uraIndicators: [],
      redCount: concealed.filter(t => t.red).length + meldRed, rules: v.rules,
    });
    if (!score) return null;
    return payments(score, v.seat, v.dealer, byTsumo, byTsumo ? null : other, 0, 0, v.rules);
  };
}

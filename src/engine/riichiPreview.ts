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
  const kinds = left.map(t => t.kind);
  const ws = waits(kinds, me.melds.length);
  const discarded = v.hand.find(t => t.id === discardId)!;
  const ownDiscards = [...me.discards.map(d => d.tile.kind), discarded.kind];
  const furiten = ws.some(w => ownDiscards.includes(w));

  const visible = new Array(34).fill(0);
  for (const t of v.hand) visible[t.kind]++;
  for (const p of v.players) {
    for (const d of p.discards) if (!d.called) visible[d.tile.kind]++;
    for (const m of p.melds) for (const kk of m.kinds) visible[kk]++;
  }
  for (const t of v.doraIndicators) visible[t.kind]++;

  const redPer: Record<number, number> = { 4: v.rules.redFives.m, 13: v.rules.redFives.p, 22: v.rules.redFives.s };
  const meldRed = me.melds.flatMap(m => m.tileIds ?? []).filter(id => (id % 4) < (redPer[Math.floor(id / 4)] ?? 0)).length;
  const isDealer = v.seat === v.dealer;
  const seatWind = EAST + ((v.seat - v.dealer + 4) % 4);
  const other = ((v.seat + 1) % 4) as Seat;

  const value = (win: TileKind, byTsumo: boolean): number | null => {
    const score = scoreHand({
      concealed: [...kinds, win], melds: me.melds, winTile: win, byTsumo,
      seatWind, roundWind: v.roundWind, isDealer, riichi: withRiichi ? 'riichi' : me.riichi, ippatsu: false,
      haitei: false, houtei: false, rinshan: false, chankan: false, tenhou: false, chiihou: false, renhou: false,
      doraIndicators: v.doraIndicators.map(t => t.kind), uraIndicators: [],
      redCount: left.filter(t => t.red).length + meldRed, rules: v.rules,
    });
    if (!score) return null;
    return payments(score, v.seat, v.dealer, byTsumo, byTsumo ? null : other, 0, 0, v.rules).reduce((a, p) => a + p.amount, 0);
  };

  const out: RiichiWait[] = ws.map(kind => ({
    kind, remaining: Math.max(0, 4 - visible[kind]),
    ron: furiten ? null : value(kind, false), tsumo: value(kind, true),
  }));
  const all = out.flatMap(w => [w.ron, w.tsumo]).filter((x): x is number => x !== null);
  const noYaku = out.length > 0 && out.every(w => w.tsumo === null && (furiten || w.ron === null));
  return { waits: out, furiten, noYaku, min: all.length ? Math.min(...all) : null, max: all.length ? Math.max(...all) : null };
}

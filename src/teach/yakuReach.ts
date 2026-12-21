import type { Meld } from '../engine/agari';
import type { Action } from '../engine/round';
import type { Ruleset } from '../engine/rules';
import { basePoints } from '../engine/score';
import { EAST, doraFromIndicator, isHonor, isTerminalOrHonor, type TileKind } from '../engine/tiles';
import type { PlayerView } from '../engine/view';

/** The starter yaku a beginner plans around (design 5.3). Others (sanshoku, ittsu, chanta…) are deliberately not counted. */
export type ReachYaku = 'riichi' | 'menzen_tsumo' | 'tanyao' | 'yakuhai' | 'toitoi' | 'honitsu' | 'chinitsu';

export interface HandShape { concealed: TileKind[]; melds: Meld[]; seatWind: TileKind; roundWind: TileKind; rules: Ruleset }

const HAN: Record<ReachYaku, [closed: number, open: number]> = {
  riichi: [1, 0], menzen_tsumo: [1, 0], tanyao: [1, 1], yakuhai: [1, 1], toitoi: [2, 2], honitsu: [3, 2], chinitsu: [6, 5],
};

const count = (ks: TileKind[]) => { const c = new Array(34).fill(0); ks.forEach(k => c[k]++); return c; };
const meldTiles = (m: Meld) => m.kinds.slice(0, 3); // a quad counts as three of the fourteen

/**
 * Which starter yaku this hand can still make.
 * `pendingDiscard`: the hand holds one tile it is about to throw (after a call), so one terminal or honor can go.
 */
export function yakuInReach(h: HandShape, pendingDiscard = false): ReachYaku[] {
  const out: ReachYaku[] = [];
  const closed = h.melds.every(m => !m.open);
  if (closed) out.push('riichi', 'menzen_tsumo');

  let termHonors = h.concealed.filter(isTerminalOrHonor).length;
  if (pendingDiscard && termHonors > 0) termHonors--;
  if ((closed || h.rules.kuitan) && h.melds.every(m => m.kinds.every(k => !isTerminalOrHonor(k))) && termHonors <= 2) out.push('tanyao');

  const value = (k: TileKind) => k >= 31 || k === h.seatWind || k === h.roundWind;
  const c = count(h.concealed);
  if (h.melds.some(m => m.type !== 'chi' && value(m.kinds[0])) || c.some((n, k) => n >= 2 && value(k))) out.push('yakuhai');

  if (h.melds.every(m => m.type !== 'chi') && c.filter(n => n >= 2).length >= 3) out.push('toitoi');

  const all = [...h.concealed, ...h.melds.flatMap(meldTiles)];
  for (const suit of [0, 1, 2]) {
    const inSuit = (k: TileKind) => !isHonor(k) && Math.floor(k / 9) === suit;
    if (!h.melds.every(m => m.kinds.every(k => inSuit(k) || isHonor(k)))) continue;
    const suitN = all.filter(inSuit).length, honorN = all.filter(isHonor).length;
    if (honorN === 0 && suitN >= 10 && h.melds.every(m => m.kinds.every(inSuit))) out.push('chinitsu');
    else if (honorN > 0 && suitN + honorN >= 10) out.push('honitsu');
  }
  return out;
}

export function shapeNow(view: PlayerView): HandShape {
  return {
    concealed: view.hand.map(t => t.kind), melds: view.players[view.seat].melds,
    seatWind: EAST + ((view.seat - view.dealer + 4) % 4), roundWind: view.roundWind, rules: view.rules,
  };
}

/** The hand as it would be right after this call: the claimed discard joins a new open set. */
export function shapeAfterCall(view: PlayerView, call: Extract<Action, { type: 'chi' | 'pon' | 'kan' }>): HandShape {
  const now = shapeNow(view);
  const claim = view.claimTile!.kind;
  let used: number[];
  if (call.type === 'chi') used = call.tileIds.map(id => view.hand.find(t => t.id === id)!.kind);
  else used = new Array(call.type === 'pon' ? 2 : 3).fill(claim);
  const concealed = now.concealed.slice();
  for (const k of used) concealed.splice(concealed.indexOf(k), 1);
  const kinds = [...used, claim].sort((a, b) => a - b);
  return { ...now, concealed, melds: [...now.melds, { type: call.type, kinds, open: true }] };
}

/** A rough value for the plan: the best single listed yaku plus dora and red fives, at 30 fu, as a ron. */
export function roughValue(view: PlayerView, yaku: ReachYaku[]): { han: number; points: number } {
  if (!yaku.length) return { han: 0, points: 0 };
  const closed = view.players[view.seat].melds.every(m => !m.open);
  const best = Math.max(...yaku.map(y => HAN[y][closed ? 0 : 1]));
  const tiles = [...view.hand.map(t => t.kind), ...view.players[view.seat].melds.flatMap(m => m.kinds)];
  const dora = view.doraIndicators.reduce((n, ind) => n + tiles.filter(k => k === doraFromIndicator(ind.kind)).length, 0);
  const red = view.hand.filter(t => t.red).length;
  const han = best + dora + red;
  const { base } = basePoints(han, 30, view.rules);
  const dealer = view.seat === view.dealer;
  return { han, points: Math.ceil((base * (dealer ? 6 : 4)) / 100) * 100 };
}

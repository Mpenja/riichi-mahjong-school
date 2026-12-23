import type { Ruleset } from '../engine/rules';
import { EAST, SOUTH, suitOf, type TileKind } from '../engine/tiles';
import type { WinContext } from '../engine/yaku';
import { handSortKey } from '../render/hitTargets';

export type CalcTile = { kind: TileKind; red: boolean };
export type CalledSet = { type: 'chi' | 'pon' | 'kan' | 'ankan'; first: TileKind; red: boolean };
export interface CalcHand { concealed: CalcTile[]; win: CalcTile | null; called: CalledSet[]; dora: TileKind[]; ura: TileKind[] }

export const emptyHand = (): CalcHand => ({ concealed: [], win: null, called: [], dora: [], ura: [] });

const isFive = (k: TileKind) => k < 27 && k % 9 === 4;
const isKan = (s: CalledSet) => s.type === 'kan' || s.type === 'ankan';

/** The tile kinds a called set uses. */
export function setKinds(s: CalledSet): TileKind[] {
  if (s.type === 'chi') return [s.first, s.first + 1, s.first + 2];
  return Array(isKan(s) ? 4 : 3).fill(s.first);
}

export function slotCount(h: CalcHand): number { return 13 - 3 * h.called.length; }
export function maxIndicators(h: CalcHand): number { return 1 + h.called.filter(isKan).length; }
export function handReady(h: CalcHand): boolean { return h.concealed.length === slotCount(h) && h.win !== null; }

/** Copies of `kind` not yet used anywhere: hand, winning tile, called sets, dora and ura indicators. */
export function copiesLeft(h: CalcHand, kind: TileKind): number {
  const used = [...h.concealed.map(t => t.kind), ...(h.win ? [h.win.kind] : []), ...h.called.flatMap(setKinds), ...h.dora, ...h.ura];
  return 4 - used.filter(k => k === kind).length;
}

/** Red fives of a suit still available under these rules. */
export function redsLeft(h: CalcHand, suit: 'm' | 'p' | 's', rules: Ruleset): number {
  const used = [...h.concealed, ...(h.win ? [h.win] : [])].filter(t => t.red && suitOf(t.kind) === suit).length
    + h.called.filter(s => s.red && suitOf(s.first) === suit).length;
  return rules.redFives[suit] - used;
}

const canUse = (h: CalcHand, t: CalcTile, rules: Ruleset, copies = 1) =>
  copiesLeft(h, t.kind) >= copies && (!t.red || (isFive(t.kind) && redsLeft(h, suitOf(t.kind) as 'm' | 'p' | 's', rules) > 0));

const sorted = (ts: CalcTile[]) => [...ts].sort((a, b) => handSortKey(a.kind) - handSortKey(b.kind) || Number(a.red) - Number(b.red));

/** Fills the next concealed slot, then the winning tile. Returns `h` unchanged when no copy is left or it's full. */
export function addTile(h: CalcHand, t: CalcTile, rules: Ruleset): CalcHand {
  if (!canUse(h, t, rules)) return h;
  if (h.concealed.length < slotCount(h)) return { ...h, concealed: sorted([...h.concealed, t]) };
  if (!h.win) return { ...h, win: t };
  return h;
}
export function removeConcealed(h: CalcHand, i: number): CalcHand { return { ...h, concealed: h.concealed.filter((_, j) => j !== i) }; }
export function removeWin(h: CalcHand): CalcHand { return { ...h, win: null }; }

/** Adds a called set, or says why it can't be added. */
export function addCalled(h: CalcHand, s: CalledSet, rules: Ruleset): CalcHand | string {
  if (h.called.length >= 4) return 'A hand can have at most four called sets.';
  if (s.type === 'chi' && (s.first >= 27 || s.first % 9 > 6)) return 'A chi is a run: pick its lowest tile, 1 to 7.';
  if (h.concealed.length > slotCount(h) - 3) return 'Remove three tiles from your hand first.';
  const kinds = setKinds(s);
  for (const k of new Set(kinds)) if (copiesLeft(h, k) < kinds.filter(x => x === k).length) return 'There aren\'t enough of that tile left.';
  if (s.red) {
    const five = kinds.find(isFive);
    if (five === undefined || redsLeft(h, suitOf(five) as 'm' | 'p' | 's', rules) <= 0) return 'No red five left for that set.';
  }
  return { ...h, called: [...h.called, s] };
}
export function removeCalled(h: CalcHand, i: number): CalcHand {
  const called = h.called.filter((_, j) => j !== i);
  const next = { ...h, called };
  return { ...next, dora: next.dora.slice(0, maxIndicators(next)), ura: next.ura.slice(0, maxIndicators(next)) };
}

export function addIndicator(h: CalcHand, which: 'dora' | 'ura', k: TileKind): CalcHand {
  if (h[which].length >= maxIndicators(h) || copiesLeft(h, k) < 1) return h;
  return { ...h, [which]: [...h[which], k] };
}
export function removeIndicator(h: CalcHand, which: 'dora' | 'ura', i: number): CalcHand {
  return { ...h, [which]: h[which].filter((_, j) => j !== i) };
}

export interface CalcSituation {
  byTsumo: boolean; seatWind: TileKind; roundWind: TileKind; riichi: 'none' | 'riichi' | 'double';
  ippatsu: boolean; lastTile: boolean; rinshan: boolean; chankan: boolean; tenhou: boolean; chiihou: boolean; renhou: boolean;
  honba: number; sticks: number;
}
export const defaultSituation = (): CalcSituation => ({
  byTsumo: false, seatWind: SOUTH, roundWind: EAST, riichi: 'none', ippatsu: false, lastTile: false, rinshan: false,
  chankan: false, tenhou: false, chiihou: false, renhou: false, honba: 0, sticks: 0,
});
export type SitOption = 'riichi' | 'ippatsu' | 'lastTile' | 'rinshan' | 'chankan' | 'tenhou' | 'chiihou' | 'renhou' | 'ura';

/** Which situation options make sense for this hand and situation. */
export function allowed(h: CalcHand, s: CalcSituation, rules: Ruleset): Record<SitOption, boolean> {
  const openSet = h.called.some(c => c.type !== 'ankan');
  const noCalls = h.called.length === 0;
  const riichi = s.riichi !== 'none';
  return {
    riichi: !openSet, ippatsu: riichi, lastTile: true, ura: riichi,
    rinshan: s.byTsumo && h.called.some(isKan), chankan: !s.byTsumo,
    tenhou: s.byTsumo && s.seatWind === EAST && noCalls, chiihou: s.byTsumo && s.seatWind !== EAST && noCalls,
    renhou: !s.byTsumo && noCalls && rules.renhou !== 'off',
  };
}

/** Applies a change, then clears anything it made impossible. Turning riichi on puts the winner's own stick on the table. */
export function setSituation(h: CalcHand, s: CalcSituation, change: Partial<CalcSituation>, rules: Ruleset): { hand: CalcHand; sit: CalcSituation } {
  let sit = { ...s, ...change };
  const a = allowed(h, sit, rules);
  if (!a.riichi) sit.riichi = 'none';
  const b = allowed(h, sit, rules);
  for (const k of ['ippatsu', 'rinshan', 'chankan', 'tenhou', 'chiihou', 'renhou'] as const) if (!b[k]) sit = { ...sit, [k]: false };
  if (s.riichi === 'none' && sit.riichi !== 'none') sit.sticks = Math.max(1, sit.sticks);
  sit.honba = Math.max(0, Math.floor(sit.honba)); sit.sticks = Math.max(0, Math.floor(sit.sticks));
  return { hand: b.ura ? h : { ...h, ura: [] }, sit };
}

/** The engine's view of the hand and situation. */
export function toWinContext(h: CalcHand, s: CalcSituation, rules: Ruleset): WinContext {
  const tiles = [...h.concealed, ...(h.win ? [h.win] : [])];
  return {
    concealed: tiles.map(t => t.kind),
    melds: h.called.map(c => ({ type: isKan(c) ? 'kan' : c.type as 'chi' | 'pon', kinds: setKinds(c), open: c.type !== 'ankan' })),
    winTile: h.win ? h.win.kind : -1, byTsumo: s.byTsumo,
    seatWind: s.seatWind, roundWind: s.roundWind, isDealer: s.seatWind === EAST,
    riichi: s.riichi, ippatsu: s.ippatsu,
    haitei: s.lastTile && s.byTsumo, houtei: s.lastTile && !s.byTsumo, rinshan: s.rinshan, chankan: s.chankan,
    tenhou: s.tenhou, chiihou: s.chiihou, renhou: s.renhou,
    doraIndicators: h.dora, uraIndicators: s.riichi !== 'none' ? h.ura : [],
    redCount: tiles.filter(t => t.red).length + h.called.filter(c => c.red).length, rules,
  };
}

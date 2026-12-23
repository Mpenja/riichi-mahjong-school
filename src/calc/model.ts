import type { Ruleset } from '../engine/rules';
import { EAST, SOUTH, suitOf, type TileKind } from '../engine/tiles';
import type { WinContext } from '../engine/yaku';
import { handSortKey } from '../render/hitTargets';

export type CalcTile = { kind: TileKind; red: boolean };
/** `red` is how many of the set's fives are red. */
export type CalledSet = { type: 'chi' | 'pon' | 'kan' | 'ankan'; first: TileKind; red: number };
export interface CalcHand { concealed: CalcTile[]; win: CalcTile | null; called: CalledSet[]; dora: CalcTile[]; ura: CalcTile[] }

export const emptyHand = (): CalcHand => ({ concealed: [], win: null, called: [], dora: [], ura: [] });

const isFive = (k: TileKind) => k < 27 && k % 9 === 4;
const isKan = (s: CalledSet) => s.type === 'kan' || s.type === 'ankan';

/** The tile kinds a called set uses. */
export function setKinds(s: CalledSet): TileKind[] {
  if (s.type === 'chi') return [s.first, s.first + 1, s.first + 2];
  return Array(isKan(s) ? 4 : 3).fill(s.first);
}

export function slotCount(h: CalcHand): number { return 13 - 3 * h.called.length; }
/** One dora indicator, plus one per kan when the rules reveal kan dora. */
export function maxIndicators(h: CalcHand, rules: Ruleset): number { return 1 + (rules.kanDora ? h.called.filter(isKan).length : 0); }
export function handReady(h: CalcHand): boolean { return h.concealed.length === slotCount(h) && h.win !== null; }

/** Copies of `kind` not yet used anywhere: hand, winning tile, called sets, dora and ura indicators. */
export function copiesLeft(h: CalcHand, kind: TileKind): number {
  const used = [...h.concealed.map(t => t.kind), ...(h.win ? [h.win.kind] : []), ...h.called.flatMap(setKinds), ...h.dora.map(t => t.kind), ...h.ura.map(t => t.kind)];
  return 4 - used.filter(k => k === kind).length;
}

/** Red fives of a suit still available under these rules. */
export function redsLeft(h: CalcHand, suit: 'm' | 'p' | 's', rules: Ruleset): number {
  const used = [...h.concealed, ...(h.win ? [h.win] : []), ...h.dora, ...h.ura].filter(t => t.red && suitOf(t.kind) === suit).length
    + h.called.filter(s => suitOf(s.first) === suit).reduce((t, s) => t + s.red, 0);
  return rules.redFives[suit] - used;
}

/** Plain (not red) copies of a five still available: the set has 4 − reds of them. */
function plainFivesLeft(h: CalcHand, kind: TileKind, rules: Ruleset): number {
  const used = [...h.concealed, ...(h.win ? [h.win] : [])].filter(t => t.kind === kind && !t.red).length
    + h.called.reduce((t, s) => t + Math.max(0, setKinds(s).filter(k => k === kind).length - s.red), 0)
    + [...h.dora, ...h.ura].filter(t => t.kind === kind && !t.red).length;
  return 4 - rules.redFives[suitOf(kind) as 'm' | 'p' | 's'] - used;
}

const canUse = (h: CalcHand, t: CalcTile, rules: Ruleset) =>
  copiesLeft(h, t.kind) >= 1 && (t.red
    ? isFive(t.kind) && redsLeft(h, suitOf(t.kind) as 'm' | 'p' | 's', rules) > 0
    : !isFive(t.kind) || plainFivesLeft(h, t.kind, rules) > 0);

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
  const five = kinds.find(isFive);
  if (five === undefined) return { ...h, called: [...h.called, { ...s, red: 0 }] };
  // A set of fives holds at least as many reds as the plain fives can't cover.
  const fives = kinds.filter(isFive).length;
  const red = Math.max(s.red, fives - plainFivesLeft(h, five, rules));
  if (red > fives || red > redsLeft(h, suitOf(five) as 'm' | 'p' | 's', rules)) return 'There aren\'t enough of that tile left.';
  return { ...h, called: [...h.called, { ...s, red }] };
}
export function removeCalled(h: CalcHand, i: number, rules: Ruleset): CalcHand {
  const called = h.called.filter((_, j) => j !== i);
  const next = { ...h, called };
  return { ...next, dora: next.dora.slice(0, maxIndicators(next, rules)), ura: next.ura.slice(0, maxIndicators(next, rules)) };
}

export function addIndicator(h: CalcHand, which: 'dora' | 'ura', t: CalcTile, rules: Ruleset): CalcHand {
  if (h[which].length >= maxIndicators(h, rules) || !canUse(h, t, rules)) return h;
  return { ...h, [which]: [...h[which], t] };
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
    riichi: !openSet, ippatsu: riichi, lastTile: true, ura: riichi && rules.uraDora,
    rinshan: s.byTsumo && h.called.some(isKan), chankan: !s.byTsumo,
    tenhou: s.byTsumo && s.seatWind === EAST && noCalls, chiihou: s.byTsumo && s.seatWind !== EAST && noCalls,
    renhou: !s.byTsumo && noCalls && s.seatWind !== EAST && rules.renhou !== 'off',
  };
}

/** Applies a change, then clears anything it made impossible. Turning riichi on puts the winner's own stick on the table. */
export function setSituation(h: CalcHand, s: CalcSituation, change: Partial<CalcSituation>, rules: Ruleset): { hand: CalcHand; sit: CalcSituation } {
  let sit = { ...s, ...change };
  // Last tile drawn and last discard are different events: switching how you won clears it.
  if ('byTsumo' in change && change.byTsumo !== s.byTsumo && !('lastTile' in change)) sit.lastTile = false;
  // Riichi can't be declared before a first-turn win.
  if (sit.riichi !== 'none' && (sit.tenhou || sit.chiihou || sit.renhou)) {
    if ('riichi' in change) sit = { ...sit, tenhou: false, chiihou: false, renhou: false };
    else sit = { ...sit, riichi: 'none' };
  }
  // A kan replacement tile is never the last tile, a robbed kan is never the last discard, and any kan ends ippatsu.
  for (const [x, y] of [['lastTile', 'rinshan'], ['lastTile', 'chankan'], ['ippatsu', 'rinshan'], ['ippatsu', 'chankan']] as const)
    if (sit[x] && sit[y]) sit = { ...sit, [x in change ? y : x]: false };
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
    riichi: s.riichi, ippatsu: s.ippatsu && !s.rinshan && !s.chankan,
    haitei: s.lastTile && s.byTsumo && !s.rinshan, houtei: s.lastTile && !s.byTsumo && !s.chankan, rinshan: s.rinshan, chankan: s.chankan,
    tenhou: s.tenhou, chiihou: s.chiihou, renhou: s.renhou && s.seatWind !== EAST,
    doraIndicators: h.dora.map(t => t.kind), uraIndicators: s.riichi !== 'none' ? h.ura.map(t => t.kind) : [],
    redCount: tiles.filter(t => t.red).length + h.called.reduce((t, c) => t + c.red, 0), rules,
  };
}

/** Marks one more of a called set's fives as red, when the set has a plain five and the rules have a red left. */
export function addRedToSet(h: CalcHand, i: number, rules: Ruleset): CalcHand {
  const s = h.called[i];
  const fives = setKinds(s).filter(isFive).length;
  if (!s || s.red >= fives || redsLeft(h, suitOf(s.first) as 'm' | 'p' | 's', rules) <= 0) return h;
  return { ...h, called: h.called.map((c, j) => (j === i ? { ...c, red: c.red + 1 } : c)) };
}

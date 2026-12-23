import type { Ruleset } from '../engine/rules';
import { suitOf, type TileKind } from '../engine/tiles';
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

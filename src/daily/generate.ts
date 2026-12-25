import { createRng, type Rng } from '../engine/rng';
import type { Ruleset } from '../engine/rules';
import { acceptance, shanten, shantenParts, waits } from '../engine/shanten';
import type { TileKind } from '../engine/tiles';
import { buildExerciseSafe, type Exercise } from '../school/builder';
import { choicesFor, type Choices } from '../school/choices';

/** The daily puzzle (design: docs/superpowers/specs/2026-12-25-daily-puzzle-design.md): made from the date, checked by the engine. */
export type PuzzleType = 'discard' | 'waits' | 'worth' | 'safe';
export type Level = 'beginner' | 'advanced';
interface Base { date: string; level: Level; hint: string }
export type Puzzle =
  | Base & { type: 'discard'; hand: TileKind[]; doraIndicator: TileKind; answer: TileKind[] }
  | Base & { type: 'waits'; hand: TileKind[]; answer: TileKind[] }
  | Base & { type: 'safe'; hand: TileKind[]; riichiDiscards: TileKind[]; riichiHand: TileKind[]; answer: TileKind[] }
  | Base & { type: 'worth'; ex: Exercise; choices: Choices };

// Sun..Sat (getUTCDay: Sun = 0)
const WEEK: PuzzleType[] = ['safe', 'discard', 'waits', 'discard', 'worth', 'discard', 'waits'];
/** Which kind of puzzle a date gets. Sunday's safe-tile puzzle waits until defense (lesson 10) is open. */
export function puzzleTypeFor(date: string, defenseOpen: boolean): PuzzleType {
  const t = WEEK[new Date(`${date}T00:00:00Z`).getUTCDay()];
  return t === 'safe' && !defenseOpen ? 'discard' : t;
}

const seedOf = (s: string) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const isHonor = (k: TileKind) => k >= 27;
const suitOf = (k: TileKind) => Math.floor(k / 9);

/** Each discard from a 14-tile hand: steps to ready after it, and how many live tiles would then help. Best first. */
export function discardOptions(hand: TileKind[], doraIndicator: TileKind) {
  const visible = new Array(34).fill(0);
  for (const k of hand) visible[k]++;
  visible[doraIndicator]++;
  return [...new Set(hand)].map(kind => {
    const rest = [...hand]; rest.splice(rest.indexOf(kind), 1);
    const accepts = acceptance(rest, 0, visible);
    return { kind, shanten: shanten(rest, 0), live: accepts.reduce((a, x) => a + x.remaining, 0), accepts };
  }).sort((a, b) => a.shanten - b.shanten || b.live - a.live || a.kind - b.kind);
}

/** A bag of tiles to draw from without ever using a fifth copy. */
class Bag {
  counts = new Array(34).fill(4);
  constructor(private rng: Rng) {}
  take(k: TileKind) { if (this.counts[k] <= 0) return false; this.counts[k]--; return true; }
  takeAll(ks: TileKind[]) { const c = [...this.counts]; for (const k of ks) if (!this.take(k)) { this.counts = c; return false; } return true; }
  random(filter: (k: TileKind) => boolean = () => true): TileKind | null {
    const pool: TileKind[] = [];
    this.counts.forEach((n, k) => { if (n > 0 && filter(k)) pool.push(k); });
    if (!pool.length) return null;
    const k = pool[this.rng.int(pool.length)]; this.take(k); return k;
  }
}

/** A run or a triplet; `suits` narrows which suits (several sets in one suit make richer shapes). */
function randomSet(rng: Rng, bag: Bag, suits: number[], honors: boolean): TileKind[] | null {
  for (let i = 0; i < 20; i++) {
    if (honors && rng.next() < 0.15) { const k = 27 + rng.int(7); if (bag.takeAll([k, k, k])) return [k, k, k]; continue; }
    const s = suits[rng.int(suits.length)];
    if (rng.next() < 0.75) { const st = s * 9 + rng.int(7); if (bag.takeAll([st, st + 1, st + 2])) return [st, st + 1, st + 2]; }
    else { const k = s * 9 + rng.int(9); if (bag.takeAll([k, k, k])) return [k, k, k]; }
  }
  return null;
}
function randomPair(rng: Rng, bag: Bag, suits: number[], honors: boolean): TileKind[] | null {
  for (let i = 0; i < 20; i++) {
    const k = honors && rng.next() < 0.25 ? 27 + rng.int(7) : suits[rng.int(suits.length)] * 9 + rng.int(9);
    if (bag.takeAll([k, k])) return [k, k];
  }
  return null;
}
/** Two tiles one draw from a set: two-sided, edge, middle, or a pair. */
function randomPartial(rng: Rng, bag: Bag, suits: number[]): TileKind[] | null {
  for (let i = 0; i < 20; i++) {
    const s = suits[rng.int(suits.length)] * 9, r = rng.next();
    const pair: TileKind[] = r < 0.45 ? (() => { const a = s + 1 + rng.int(6); return [a, a + 1]; })()   // 2-3 .. 7-8
      : r < 0.6 ? (rng.next() < 0.5 ? [s, s + 1] : [s + 7, s + 8])                                    // edge
      : r < 0.85 ? (() => { const a = s + rng.int(7); return [a, a + 2]; })()                          // middle
      : (() => { const a = s + rng.int(9); return [a, a]; })();
    if (bag.takeAll(pair)) return pair;
  }
  return null;
}

const sorted = (ks: TileKind[]) => [...ks].sort((a, b) => a - b);
/** Fisher-Yates: the same draws on every browser (sort() with a random comparator differs between engines). */
function shuffled<T>(rng: Rng, xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = rng.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** True if seven pairs or thirteen orphans is as close as a normal hand after some discard: those puzzles teach the wrong thing. */
const specialShapesMatter = (hand: TileKind[]) => [...new Set(hand)].some(k => {
  const rest = [...hand]; rest.splice(rest.indexOf(k), 1);
  const s = shantenParts(rest);
  return Math.min(s.chiitoi, s.kokushi) <= s.standard;
});
const countsOf = (ks: TileKind[]) => { const c = new Array(34).fill(0); for (const k of ks) c[k]++; return c; };

function discardPuzzle(rng: Rng, level: Level): { hand: TileKind[]; doraIndicator: TileKind; answer: TileKind[] } | null {
  for (let i = 0; i < 400; i++) {
    const bag = new Bag(rng);
    const suits = shuffled(rng, [0, 1, 2]).slice(0, level === 'beginner' ? 2 : 3);
    const parts = [randomSet(rng, bag, suits, true), randomSet(rng, bag, suits, true), randomPair(rng, bag, suits, true),
      randomPartial(rng, bag, suits), randomPartial(rng, bag, suits)];
    if (parts.some(p => !p)) continue;
    const floats = [bag.random(k => level === 'beginner' ? true : !isHonor(k)), bag.random()];
    const dora = bag.random();
    if (floats.some(f => f === null) || dora === null) continue;
    const hand = sorted([...parts.flat() as TileKind[], ...(floats as TileKind[])]);
    if (shanten(hand, 0) !== 1 || specialShapesMatter(hand)) continue;
    const opts = discardOptions(hand, dora);
    const best = opts[0], next = opts.find(o => o.kind !== best.kind && o.shanten === best.shanten);
    if (best.shanten !== 1 || (next && best.live - next.live < 4)) continue;
    if (level === 'advanced' && isolated(hand, best.kind)) continue;     // advanced: a choice between shapes, not "throw the lone tile"
    return { hand, doraIndicator: dora, answer: [best.kind] };
  }
  return null;
}

/** Four sets and a pair, less one tile: always ready. */
function readyHand(rng: Rng, bag: Bag, suits: number[], honors: boolean): TileKind[] | null {
  const parts = [randomSet(rng, bag, suits, honors), randomSet(rng, bag, suits, honors), randomSet(rng, bag, suits, honors), randomSet(rng, bag, suits, honors), randomPair(rng, bag, suits, honors)];
  if (parts.some(p => !p)) return null;
  const full = parts.flat() as TileKind[];
  const drop = full.splice(rng.int(full.length), 1)[0];
  bag.counts[drop]++;
  return sorted(full);
}

function waitsPuzzle(rng: Rng, level: Level): { hand: TileKind[]; answer: TileKind[] } | null {
  for (let i = 0; i < 2000; i++) {
    const bag = new Bag(rng);
    const suits = level === 'beginner' ? [rng.int(3), rng.int(3)] : [rng.int(3)];   // one suit makes many-sided waits
    const hand = readyHand(rng, bag, suits, level === 'beginner');
    if (!hand || countsOf(hand).some(n => n === 4)) continue;   // four of a tile without a kan is unrealistic
    const w = waits(hand, 0);
    if (level === 'beginner' ? w.length === 2 : w.length >= 3) return { hand, answer: w };
  }
  return null;
}

function safePuzzle(rng: Rng): { hand: TileKind[]; riichiDiscards: TileKind[]; riichiHand: TileKind[]; answer: TileKind[] } | null {
  for (let i = 0; i < 400; i++) {
    const bag = new Bag(rng);
    const riichiHand = readyHand(rng, bag, [0, 1, 2], true);
    if (!riichiHand) continue;
    const w = new Set(waits(riichiHand, 0));
    if (!w.size) continue;
    const thrown: TileKind[] = [];
    for (let t = 0; t < 8 && thrown.length < 7; t++) { const k = bag.random(k2 => !w.has(k2) && !thrown.includes(k2)); if (k !== null) thrown.push(k); }
    if (thrown.length < 6) continue;
    const safe = thrown[2 + rng.int(thrown.length - 2)];              // not the very first discards, which say least
    if (!bag.take(safe)) continue;
    const thrownSet = new Set(thrown);
    const rest: TileKind[] = [];
    for (let t = 0; t < 60 && rest.length < 13; t++) { const k = bag.random(k2 => !thrownSet.has(k2)); if (k !== null) rest.push(k); }
    if (rest.length < 13) continue;
    const hand = sorted([safe, ...rest]);
    const seen = countsOf([...hand, ...thrown]);
    if (hand.some(k => k !== safe && seen[k] === 4)) continue;                 // all four visible: a second certain tile
    const all = countsOf([...hand, ...thrown, ...riichiHand]);
    if (![...w].some(k => all[k] < 4)) continue;                                 // their winning tiles all used up
    return { hand, riichiDiscards: thrown, riichiHand, answer: [safe] };
  }
  return null;
}

const isolated = (hand: TileKind[], k: TileKind) => hand.filter(x => x === k).length === 1
  && !hand.some(x => x !== k && !isHonor(x) && !isHonor(k) && suitOf(x) === suitOf(k) && Math.abs(x - k) <= 2);

function discardHint(hand: TileKind[], k: TileKind): string {
  const lone = [...new Set(hand)].filter(x => isolated(hand, x)).length;
  if (isolated(hand, k) && lone === 1) return 'One tile here doesn\'t connect to anything around it.';
  if (isolated(hand, k)) return 'Some tiles here don\'t connect to anything. Compare them: which could grow into a set more ways?';
  return 'Find your weakest shape: an edge (1-2 or 8-9), a middle wait (like 4-6), or a spare tile, and compare how many tiles each keeps live.';
}

/** Today's puzzle for this date and level. `defenseOpen`: lesson 10 is open, so Sunday can be a safe-tile puzzle. */
export function dailyPuzzle(date: string, level: Level, rules: Ruleset, opts: { defenseOpen?: boolean } = {}): Puzzle {
  const seed = seedOf(`${date}:${level}`);
  const rng = createRng(seed);
  const type = puzzleTypeFor(date, !!opts.defenseOpen);
  const base = { date, level };
  if (type === 'worth') {
    const ex = buildExerciseSafe(level === 'beginner' ? 2 : 'mix', rules, seed % 1e6);
    if (ex) return { ...base, type, ex, choices: choicesFor(ex, 'points', seed % 1e6), hint: 'Count the han first: each yaku, then dora. Then the fu: closed ron, tsumo, sets of honors and terminals.' };
  }
  if (type === 'waits') {
    const p = waitsPuzzle(rng, level);
    if (p) return { ...base, type, ...p, hint: p.answer.length >= 3 ? 'More than two tiles win here: try every way of splitting the hand into sets and a pair.' : 'Find the unfinished shape, then each tile that would complete it.' };
  }
  if (type === 'safe') {
    const p = safePuzzle(rng);
    if (p) return { ...base, type, ...p, hint: 'A riichi hand can\'t change. Look at the tiles that player has already thrown.' };
  }
  const d = discardPuzzle(rng, level);
  if (!d) throw new Error(`no discard puzzle for ${date}`);
  return { ...base, type: 'discard', ...d, hint: discardHint(d.hand, d.answer[0]) };
}

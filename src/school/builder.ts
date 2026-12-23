import { calculate, type CalcAnswer } from '../calc/answer';
import {
  addCalled, addIndicator, addTile, defaultSituation, emptyHand, handReady, maxIndicators, setSituation,
  type CalcHand, type CalcSituation, type CalledSet,
} from '../calc/model';
import { createRng, type Rng } from '../engine/rng';
import { scoreReadings } from '../engine/score';
import type { Ruleset } from '../engine/rules';
import { EAST, NORTH, SOUTH, WEST, doraFromIndicator, type TileKind } from '../engine/tiles';
import type { Tier } from './levels';

type Level = Exclude<Tier, 'mix'>;
export interface Exercise { tier: Level; hand: CalcHand; sit: CalcSituation; answer: Extract<CalcAnswer, { kind: 'score' }> }

type Block = { type: 'run' | 'triplet'; first: TileKind };
const MAX_TRIES = 2000;
const isFive = (k: TileKind) => k < 27 && k % 9 === 4;
const pick = <T>(rng: Rng, xs: readonly T[]): T => xs[rng.int(xs.length)];
const chance = (rng: Rng, p: number) => rng.next() < p;
const blockTiles = (b: Block): TileKind[] => b.type === 'run' ? [b.first, b.first + 1, b.first + 2] : [b.first, b.first, b.first];

function randomBlock(rng: Rng, tier: Level): Block {
  if (chance(rng, tier === 4 ? 0.3 : 0.12)) {
    // Triplets lean on honors so value-tile yaku turn up.
    const first = chance(rng, 0.5) ? 27 + rng.int(7) : rng.int(27);
    return { type: 'triplet', first };
  }
  const suit = rng.int(3);
  return { type: 'run', first: suit * 9 + rng.int(7) };
}

/** Builds one attempt; null when the tiles don't work out (a fifth copy, a red the rules don't have). */
function attempt(rng: Rng, tier: Level, rules: Ruleset): { hand: CalcHand; sit: CalcSituation } | null {
  const reds = tier >= 2;
  // Red only where the rules have red fives of that suit, so no attempt is wasted on a red that can't exist.
  const tile = (kind: TileKind) => ({ kind, red: reds && isFive(kind) && rules.redFives[(['m', 'p', 's'] as const)[Math.floor(kind / 9)]] > 0 && chance(rng, 0.35) });
  let hand = emptyHand();
  let concealed: TileKind[];

  if (tier === 4 && chance(rng, 0.12)) {
    // Seven pairs: seven different kinds, two of each.
    const kinds = new Set<TileKind>();
    while (kinds.size < 7) kinds.add(rng.int(34));
    concealed = [...kinds].flatMap(k => [k, k]);
  } else {
    const blocks = Array.from({ length: 4 }, () => randomBlock(rng, tier));
    const pair = chance(rng, 0.25) ? 27 + rng.int(7) : rng.int(27);
    const calls = tier === 4 ? pick(rng, [0, 0, 0, 1, 1, 1, 1, 2, 2, 3]) : 0;
    for (let i = 0; i < calls; i++) {
      const b = blocks.shift()!;
      const type: CalledSet['type'] = b.type === 'run' ? 'chi' : chance(rng, 0.3) ? (chance(rng, 0.5) ? 'kan' : 'ankan') : 'pon';
      const r = addCalled(hand, { type, first: b.first, red: 0 }, rules);
      if (typeof r === 'string') return null;
      hand = r;
    }
    if (tier === 4 && blocks.length && blocks[0].type === 'triplet' && chance(rng, 0.2)) {
      const r = addCalled(hand, { type: 'ankan', first: blocks.shift()!.first, red: 0 }, rules);
      if (typeof r === 'string') return null;
      hand = r;
    }
    concealed = [...blocks.flatMap(blockTiles), pair, pair];
  }

  const win = concealed.splice(rng.int(concealed.length), 1)[0];
  for (const k of concealed) {
    const next = addTile(hand, tile(k), rules);
    if (next === hand) return null;
    hand = next;
  }
  const withWin = addTile(hand, tile(win), rules);
  if (withWin === hand || !handReady(withWin)) return null;
  hand = withWin;

  const closed = hand.called.every(c => c.type === 'ankan');
  const seat = tier >= 3 && chance(rng, 0.3) ? EAST : pick(rng, [SOUTH, WEST, NORTH]);
  let { hand: h, sit } = setSituation(hand, defaultSituation(), {
    byTsumo: tier >= 2 && chance(rng, 0.4),
    seatWind: seat,
    roundWind: tier === 4 && chance(rng, 0.3) ? SOUTH : EAST,
    riichi: closed && chance(rng, 0.5) ? 'riichi' : 'none',
    honba: tier >= 3 && chance(rng, 0.6) ? 1 + rng.int(3) : 0,
  }, rules);
  sit = { ...sit, sticks: 0 };

  // Dora indicators: level 1 shows one that misses the hand; later levels let them land.
  const inHand = new Set([...h.concealed, ...(h.win ? [h.win] : [])].map(t => t.kind).concat(h.called.flatMap(c => c.type === 'chi' ? [c.first, c.first + 1, c.first + 2] : [c.first])));
  const addInd = (which: 'dora' | 'ura') => {
    for (let n = 0; n < 30; n++) {
      const k = rng.int(34);
      if (tier === 1 && inHand.has(doraFromIndicator(k))) continue;
      const next = addIndicator(h, which, { kind: k, red: false }, rules);
      if (next !== h) { h = next; return true; }
    }
    return false;
  };
  for (let i = 0; i < maxIndicators(h, rules); i++) if (!addInd('dora')) return null;
  if (sit.riichi !== 'none' && rules.uraDora) for (let i = 0; i < maxIndicators(h, rules); i++) if (!addInd('ura')) return null;
  return { hand: h, sit };
}

/** True when the exercise matches its level's recipe (spec: "The levels"). */
export function fitsLevel(ex: Exercise, tier: Level, rules: Ruleset): boolean {
  const { hand, sit } = ex, s = ex.answer.score;
  if (s.yakumanCount || s.limit === 'yakuman' || !handReady(hand) || sit.sticks) return false;
  if ([sit.lastTile, sit.rinshan, sit.chankan, sit.tenhou, sit.chiihou, sit.renhou].some(Boolean) || sit.riichi === 'double') return false;
  if (sit.honba > 3) return false;
  if (s.red > 0 && !(rules.redFives.m + rules.redFives.p + rules.redFives.s)) return false;
  if (tier <= 3 && (hand.called.length || s.fuParts.some(p => p.id === 'chiitoitsu') || sit.roundWind !== EAST)) return false;
  if (tier <= 2 && (sit.seatWind === EAST || sit.honba)) return false;
  if (tier === 1 && (sit.byTsumo || s.dora + s.red + s.ura > 0 || s.limit !== null || ex.answer.bestReading)) return false;
  // A reading that pays the same but counts differently would make a "wrong" choice just as right.
  if (scoreReadings(ex.answer.ctx).some(r => r.basePoints === s.basePoints && (r.han !== s.han || r.fu !== s.fu))) return false;
  return true;
}

/** A fresh exercise for the level, the same every time for the same seed. Mixed bag picks a level 1–4. */
export function buildExercise(tier: Tier, rules: Ruleset, seed: number): Exercise {
  const rng = createRng(seed * 7919 + 17);
  const level: Level = tier === 'mix' ? ((1 + rng.int(4)) as Level) : tier;
  for (let i = 0; i < MAX_TRIES; i++) {
    const built = attempt(rng, level, rules);
    if (!built) continue;
    const answer = calculate(built.hand, built.sit, rules);
    if (answer.kind !== 'score') continue;
    const ex: Exercise = { tier: level, hand: built.hand, sit: built.sit, answer };
    if (fitsLevel(ex, level, rules)) return ex;
  }
  throw new Error(`could not build a level ${level} hand`);
}

/** Like buildExercise, but tries a few seeds and returns null instead of throwing, so a screen can never freeze. */
export function buildExerciseSafe(tier: Tier, rules: Ruleset, seed: number): Exercise | null {
  for (let i = 0; i < 5; i++) { try { return buildExercise(tier, rules, seed + i * 104729); } catch { /* try the next seed */ } }
  return null;
}

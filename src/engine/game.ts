import { createRng } from './rng';
import { startRound, type RoundState } from './round';
import type { RoundPresetSpec } from './preset';
import type { Ruleset } from './rules';
import { EAST, type Seat, type TileKind } from './tiles';

export type PlayerSlot = { seat: Seat; kind: 'human' } | { seat: Seat; kind: 'bot'; botId: string };

export interface GameState {
  rules: Ruleset; seed: number; players: PlayerSlot[];
  firstDealer: Seat;
  scores: number[];
  dealer: Seat; roundWind: TileKind; roundNumber: number; honba: number; riichiSticks: number;
  handIndex: number;
  round: RoundState;
  over: boolean;
}

const handSeed = (seed: number, handIndex: number) => (seed * 2654435761 + handIndex * 40503 + 1) >>> 0;

function beginRound(g: Omit<GameState, 'round'>): RoundState {
  return startRound({
    rules: g.rules, seed: handSeed(g.seed, g.handIndex), dealer: g.dealer, roundWind: g.roundWind,
    roundNumber: g.roundNumber, honba: g.honba, riichiSticks: g.riichiSticks, scores: g.scores,
    tileSet: g.handIndex % 2 === 0 ? 'A' : 'B',
  });
}

export function newGame(rules: Ruleset, seed: number, players: PlayerSlot[]): GameState {
  const firstDealer = createRng(seed ^ 0x9e3779b9).int(4) as Seat;
  const base = {
    rules, seed, players, firstDealer, scores: [0, 1, 2, 3].map(() => rules.startingPoints),
    dealer: firstDealer, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, handIndex: 0, over: false,
  };
  return { ...base, round: beginRound(base) };
}

/** True when the dealer has just won the last hand while in first place and the rules let them stop there (agari-yame). */
export function agariYameOffered(g: GameState): boolean {
  const res = g.round.result;
  if (!g.rules.agariYame || !res || res.type !== 'win' || !res.wins.some(w => w.seat === g.dealer)) return false;
  const isLastHand = g.roundWind === EAST + g.rules.rounds - 1 && g.roundNumber === 4;
  const scores = g.round.scores;
  return isLastHand && scores[g.dealer] === Math.max(...scores);
}

/** Moves to the next hand, or ends the game. `keepPlaying`: the dealer turned down agari-yame and plays on. */
export function advanceAfterRound(g: GameState, choice: { keepPlaying?: boolean } = {}): GameState {
  const r = g.round;
  if (!r.result) throw new Error('round not finished');
  const res = r.result;
  let { dealer, roundWind, roundNumber, honba } = g;
  let keepDealer = false;
  switch (res.type) {
    case 'win': keepDealer = res.wins.some(w => w.seat === dealer); honba = keepDealer ? honba + 1 : 0; break;
    case 'exhaustive': keepDealer = res.tenpai.includes(dealer); honba += 1; break;
    case 'abortive': keepDealer = true; honba += 1; break;
    case 'tableFlip': keepDealer = true; break;
  }
  const scores = r.scores.slice();
  const lastWind = EAST + g.rules.rounds - 1;
  const isLastHand = roundWind === lastWind && roundNumber === 4;
  let over = false;
  if (g.rules.endOnBust && scores.some(x => x < 0)) over = true;
  if (!keepDealer) {
    if (isLastHand) over = true;
    else {
      dealer = ((dealer + 1) % 4) as Seat;
      if (dealer === g.firstDealer) { roundWind += 1; roundNumber = 1; } else roundNumber += 1;
    }
  } else if (agariYameOffered(g) && !choice.keepPlaying) {
    over = true;
  }
  const nextBase = { ...g, scores, dealer, roundWind, roundNumber, honba, riichiSticks: r.riichiSticks, handIndex: g.handIndex + 1, over };
  if (over) return { ...nextBase, round: r };
  return { ...nextBase, round: beginRound(nextBase) };
}

export function finalStandings(g: GameState): { seat: Seat; points: number; place: 1 | 2 | 3 | 4; result: number }[] {
  const scores = g.scores.slice();
  const fromFirst = (s: number) => (s - g.firstDealer + 4) % 4;
  const order = ([0, 1, 2, 3] as Seat[]).sort((a, b) => scores[b] - scores[a] || fromFirst(a) - fromFirst(b));
  if (g.rules.leftoverRiichiSticks === 'firstPlace' && g.riichiSticks) scores[order[0]] += g.riichiSticks * g.rules.riichiCost;
  const oka = ((g.rules.returnPoints - g.rules.startingPoints) * 4) / 1000;
  const uma = g.rules.uma;
  const out = order.map((seat, i) => ({ seat, points: scores[seat], place: (i + 1) as 1 | 2 | 3 | 4, result: 0 }));
  for (let i = 0; i < 4;) {
    let j = i;
    if (g.rules.placementTies === 'splitUma') while (j + 1 < 4 && scores[order[j + 1]] === scores[order[i]]) j++;
    const share = uma.slice(i, j + 1).reduce((a, b) => a + b, 0) / (j - i + 1);
    const okaShare = i === 0 ? oka / (j - i + 1) : 0;
    for (let k = i; k <= j; k++) {
      out[k].place = (i + 1) as 1 | 2 | 3 | 4;
      out[k].result = Math.round(((scores[order[k]] - g.rules.returnPoints) / 1000 + share + okaShare) * 10) / 10;
    }
    i = j + 1;
  }
  return out;
}

/** A new game whose first hand is a hand-built deal (lessons, coach checks). The preset decides who deals. */
export function newGameWithPreset(rules: Ruleset, seed: number, players: PlayerSlot[], preset: RoundPresetSpec, dealer: Seat): GameState {
  const g = newGame(rules, seed, players);
  const base = { ...g, firstDealer: dealer, dealer };
  return { ...base, round: startRound({
    rules, seed, dealer, roundWind: base.roundWind, roundNumber: 1, honba: 0, riichiSticks: 0, scores: base.scores, tileSet: 'A', preset,
  }) };
}

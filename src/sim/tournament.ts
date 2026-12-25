import { decide } from '../ai/basicBot';
import { personalityById } from '../ai/personality';
import { advanceAfterRound, finalStandings, newGame, type GameState } from '../engine/game';
import { createRng } from '../engine/rng';
import { applyAction, legalActions, viewFor, type RoundState } from '../engine/round';
import { WRC, type Ruleset } from '../engine/rules';
import { shanten } from '../engine/shanten';
import type { Seat } from '../engine/tiles';

export interface CharStats {
  id: string; games: number; avgPlacement: number; hands: number; winRate: number; dealInRate: number;
  avgWin: number; avgFirstTenpai: number; tenpaiHands: number; earlyTenpaiRate: number; riichiRate: number; damaWinShare: number; hardWaitWinShare: number;
  /** Share of hands ready by the seat's 9th discard. */
  readyBy9Rate: number;
  /** Average number of own discards made before a win. */
  avgWinTurn: number;
  /** Kans declared or called. */
  kans: number;
  seatsPlayed: number[];
}
export interface TournamentOptions { tables: string[][]; gamesPerTable: number; seed: number; rules?: Ruleset }

/** WRC with the East round only: faster games for tournaments. */
export const EAST_ONLY: Ruleset = { ...WRC, rounds: 1 };

interface Acc { games: number; placeSum: number; hands: number; wins: number; dealIns: number; winPoints: number; tenpaiSum: number; tenpaiHands: number; early: number; riichis: number; damaWins: number; hardWins: number; ready9: number; winTurns: number; kans: number; seats: Set<number> }

/** Plays one hand to its end, recording each seat's first-tenpai discard and riichi. */
function playHand(r: RoundState, ids: string[], rng: ReturnType<typeof createRng>, accs: Acc[]): RoundState {
  const firstTenpai = [-1, -1, -1, -1];
  let guard = 0;
  while (!r.result) {
    const seat: Seat = r.awaiting.kind === 'turn' ? r.awaiting.seat : (r.awaiting as { seats: Seat[] }).seats[0];
    const legal = legalActions(r, seat);
    const act = decide(viewFor(r, seat), legal, personalityById(ids[seat]), rng).action;
    if (act.type === 'kan') accs[seat].kans++;
    r = applyAction(r, seat, act).state;
    for (let s = 0; s < 4; s++) {
      const p = r.players[s];
      if (firstTenpai[s] < 0 && p.hand.length % 3 === 1 && shanten(p.hand.map(t => t.kind), p.melds.length) === 0) firstTenpai[s] = p.discards.length;
    }
    if (++guard > 5000) throw new Error('runaway hand');
  }
  const res = r.result;
  for (let s = 0; s < 4; s++) {
    const a = accs[s];
    a.hands++;
    if (firstTenpai[s] >= 0) { a.tenpaiSum += firstTenpai[s]; a.tenpaiHands++; if (firstTenpai[s] <= 6) a.early++; if (firstTenpai[s] <= 9) a.ready9++; }
    if (r.players[s].riichi !== 'none') a.riichis++;
  }
  if (res.type === 'win') for (const w of res.wins) {
    const a = accs[w.seat];
    a.wins++;
    a.winTurns += r.players[w.seat].discards.length;
    a.winPoints += res.payments.filter(p => p.to === w.seat && p.from !== -1).reduce((t, p) => t + p.amount, 0);
    // A quiet win: closed hand, no riichi — nothing on the table gave it away.
    if (r.players[w.seat].riichi === 'none' && !r.players[w.seat].melds.some(m => m.open)) a.damaWins++;
    if (w.score.fuParts.some(p => p.id === 'wait')) a.hardWins++;
    if (w.from !== null) accs[w.from].dealIns++;
  }
  return r;
}

/** Plays every table `gamesPerTable` times, rotating seats each game, and reports per-character stats. Seeded. */
export function runTournament(o: TournamentOptions): Record<string, CharStats> {
  const rules = o.rules ?? EAST_ONLY;
  const acc: Record<string, Acc> = {};
  const get = (id: string) => (acc[id] ??= { games: 0, placeSum: 0, hands: 0, wins: 0, dealIns: 0, winPoints: 0, tenpaiSum: 0, tenpaiHands: 0, early: 0, riichis: 0, damaWins: 0, hardWins: 0, ready9: 0, winTurns: 0, kans: 0, seats: new Set() });
  o.tables.forEach((table, ti) => {
    for (let g = 0; g < o.gamesPerTable; g++) {
      const seed = o.seed * 100003 + ti * 1009 + g;
      const ids = [0, 1, 2, 3].map(s => table[(s + g) % 4]);
      const rng = createRng(seed);
      let game: GameState = newGame(rules, seed, ids.map((id, s) => ({ seat: s as Seat, kind: 'bot' as const, botId: id })));
      const accs = ids.map(get);
      ids.forEach((_, s) => accs[s].seats.add(s));
      while (!game.over) {
        const r = playHand(game.round, ids, rng, accs);
        game = advanceAfterRound({ ...game, round: r });
      }
      for (const st of finalStandings(game)) { accs[st.seat].games++; accs[st.seat].placeSum += st.place; }
    }
  });
  const out: Record<string, CharStats> = {};
  for (const [id, a] of Object.entries(acc)) out[id] = {
    id, games: a.games, avgPlacement: a.placeSum / a.games, hands: a.hands,
    winRate: a.wins / a.hands, dealInRate: a.dealIns / a.hands, avgWin: a.wins ? a.winPoints / a.wins : 0,
    avgFirstTenpai: a.tenpaiHands ? a.tenpaiSum / a.tenpaiHands : 0, tenpaiHands: a.tenpaiHands, earlyTenpaiRate: a.early / a.hands,
    kans: a.kans, riichiRate: a.riichis / a.hands, damaWinShare: a.wins ? a.damaWins / a.wins : 0, hardWaitWinShare: a.wins ? a.hardWins / a.wins : 0,
    readyBy9Rate: a.ready9 / a.hands, avgWinTurn: a.wins ? a.winTurns / a.wins : 0,
    seatsPlayed: [...a.seats].sort(),
  };
  return out;
}

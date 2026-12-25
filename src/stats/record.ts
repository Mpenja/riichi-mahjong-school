import { finalStandings, type GameState } from '../engine/game';
import type { Limit } from '../engine/score';
import type { YakuId } from '../engine/yaku';
import type { RoundState } from '../engine/round';
import { shanten } from '../engine/shanten';

/**
 * What the Stats page knows about one of your hands. Fields that don't apply (or weren't known) are left out,
 * never zero, so averages skip them.
 */
export interface StatsHand {
  /** Game seed and hand number: the same hand seen twice (closed on the result screen, then continued) is one hand. */
  key?: string;
  at: number; gameId: string; dealer: boolean;
  result: 'won' | 'dealt_in' | 'tsumo_against' | 'draw_ready' | 'draw_not_ready' | 'other';
  byTsumo?: boolean; han?: number; points?: number; limit?: Limit; yaku?: YakuId[];
  dora?: number; red?: number; ura?: number; ippatsu?: boolean; hardWait?: boolean;
  paid?: number; paidToDealer?: boolean; paidIntoRiichi?: boolean; paidIntoIppatsu?: boolean;
  riichi: boolean; riichiFirst?: boolean; called: boolean;
  readyTurn?: number; riichiTurn?: number; winTurn?: number;
  /** The hand was called off (an abortive draw): nobody really played it. */
  abortive?: boolean;
  scoreChange: number;
}
export interface StatsGame { id: string; at: number; place: 1 | 2 | 3 | 4; score: number; ruleset: string; placement: boolean }
export interface StatsData { v: 1; since: number; hands: StatsHand[]; games: StatsGame[] }

export const HAND_CAP = 5000, GAME_CAP = 2000;
export const emptyStats = (): StatsData => ({ v: 1, since: Date.now(), hands: [], games: [] });

export const addHand = (d: StatsData, h: StatsHand): StatsData =>
  h.key && d.hands.some(x => x.key === h.key) ? d : { ...d, hands: [...d.hands, h].slice(-HAND_CAP) };
export const addGame = (d: StatsData, g: StatsGame): StatsData =>
  d.games.some(x => x.id === g.id) ? d : { ...d, games: [...d.games, g].slice(-GAME_CAP) };

/** Your (seat 0) hand that just finished. `track` holds what main saw during the hand. */
export function statsHandFor(g: GameState, gameId: string, track: { readyTurn?: number }): StatsHand {
  const r = g.round, res = r.result, me = r.players[0];
  const riichiIdx = me.discards.findIndex(d => d.sideways);
  const mySeq = riichiIdx >= 0 ? me.discards[riichiIdx].seq ?? Infinity : Infinity;
  const othersFirst = r.players.some((p, i) => i !== 0 && p.discards.some(d => d.sideways && (d.seq ?? Infinity) < mySeq));
  const h: StatsHand = {
    key: `${gameId}:${g.handIndex}`, at: Date.now(), gameId, dealer: r.dealer === 0, result: 'other',
    riichi: me.riichi !== 'none', called: me.melds.some(m => m.open), scoreChange: 0,
  };
  // From the hand's own payments (works for a game resumed mid-hand too): what you got, less what you paid and your riichi stick.
  const pays = res && 'payments' in res ? res.payments : [];
  h.scoreChange = pays.filter(p => p.to === 0).reduce((a, p) => a + p.amount, 0) - pays.filter(p => p.from === 0).reduce((a, p) => a + p.amount, 0) - (h.riichi && res?.type !== 'tableFlip' ? g.rules.riichiCost : 0);   // a table flip gives the stick back
  if (h.riichi) { h.riichiFirst = !othersFirst; h.riichiTurn = riichiIdx + 1; }
  if (track.readyTurn !== undefined) h.readyTurn = track.readyTurn;
  if (res?.type === 'win') {
    const mine = res.wins.find(w => w.seat === 0);
    if (mine) {
      const s = mine.score;
      Object.assign(h, {
        result: 'won', byTsumo: mine.from === null, han: s.han, limit: s.limit, yaku: s.yaku.map(y => y.id),
        dora: s.dora, red: s.red, ippatsu: s.yaku.some(y => y.id === 'ippatsu'), hardWait: s.fuParts.some(p => p.id === 'wait'),
        // the hand's own value: what the others paid, less the honba (repeat-counter) bonus on top
        // (the honba bonus goes only to the first winner of a multiple ron)
        points: res.payments.filter(p => p.to === 0 && p.from !== -1).reduce((a, p) => a + p.amount, 0) - (res.wins[0].seat === 0 ? r.honba * (g.rules.honbaRon ?? 300) : 0),
        winTurn: me.discards.length,
      });
      if (h.riichi) h.ura = s.ura;
    } else {
      const into = res.wins.find(w => w.from === 0);
      if (into) {
        const winner = r.players[into.seat];
        Object.assign(h, {
          result: 'dealt_in', paid: res.payments.filter(p => p.from === 0).reduce((a, p) => a + p.amount, 0),
          paidToDealer: into.seat === r.dealer, paidIntoRiichi: winner.riichi !== 'none', paidIntoIppatsu: into.score.yaku.some(y => y.id === 'ippatsu'),
        });
      } else if (res.wins.some(w => w.from === null)) h.result = 'tsumo_against';
    }
  } else if (res?.type === 'exhaustive') h.result = res.tenpai.includes(0) ? 'draw_ready' : 'draw_not_ready';
  else if (res?.type === 'abortive') h.abortive = true;
  return h;
}

/** A finished game, by its seed (so a resumed game is still the same game). */
export function statsGameFor(g: GameState, placement: boolean): StatsGame {
  const me = finalStandings(g).find(s => s.seat === 0)!;
  return { id: String(g.seed), at: Date.now(), place: me.place, score: me.points, ruleset: g.rules.id, placement };
}

/** After one of your discards: your discard count if your hand is now ready (tenpai), else undefined. */
export function readyAfterDiscard(r: RoundState): number | undefined {
  const me = r.players[0];
  return shanten(me.hand.map(t => t.kind), me.melds.length) === 0 ? me.discards.length : undefined;
}

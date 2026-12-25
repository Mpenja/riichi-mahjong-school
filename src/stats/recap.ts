import type { Limit } from '../engine/score';
import type { YakuId } from '../engine/yaku';
import type { StatsData, StatsHand } from './record';

/** "Your game" on the Final standings screen: built from the Stats page's own records of this game's hands. */
export type Mark = 'better' | 'same' | 'worse';
export interface Recap {
  hands: number;
  best: { points: number; han: number; limit?: Limit; byTsumo: boolean; yaku: YakuId[]; dora: number } | null;
  wins: number;
  dealIns: { count: number; paid: number };
  ready: { hands: number; of: number };
  /** Compared with your earlier hands; null until there are enough of them to be fair. */
  usual: { wins: Mark; dealIns: Mark; ready: Mark; rates: { wins: number; dealIns: number; ready: number } } | null;
  tip: string | null;
  /** Too few hands this game (under GAME_MIN_HANDS) to compare with your usual. */
  tooShort?: boolean;
}

export const USUAL_MIN_HANDS = 20, GAME_MIN_HANDS = 4;

const played = (hs: StatsHand[]) => hs.filter(h => !h.abortive);   // hands called off weren't really played
const rates = (hs: StatsHand[]) => ({
  wins: hs.filter(h => h.result === 'won').length / hs.length,
  dealIns: hs.filter(h => h.result === 'dealt_in').length / hs.length,
  ready: hs.filter(h => h.readyTurn !== undefined).length / Math.max(1, played(hs).length),
});

/** Better or worse only when the difference is bigger than a game this short swings by chance
 *  (1.5 standard errors of your usual rate over this game's n hands), and at least 5 points. */
function mark(now: number, usual: number, higherIsBetter: boolean, n: number): Mark {
  const d = now - usual;
  const noise = 1.5 * Math.sqrt(Math.max(usual * (1 - usual), 0.01) / n);
  if (Math.abs(d) < 0.05 || Math.abs(d) <= noise) return 'same';
  return (d > 0) === higherIsBetter ? 'better' : 'worse';
}

/** `lessons`: the lesson numbers that are open, so a tip only points to one you can take. */
export function gameRecap(d: StatsData, gameId: string, opts: { lessons: number[] }): Recap {
  const hs = d.hands.filter(h => h.gameId === gameId);
  const wins = hs.filter(h => h.result === 'won');
  const top = wins.reduce<StatsHand | null>((b, h) => (!b || (h.points ?? 0) > (b.points ?? 0) ? h : b), null);
  const dealt = hs.filter(h => h.result === 'dealt_in');
  const ready = hs.filter(h => h.readyTurn !== undefined).length;
  const playedN = played(hs).length;
  const earlier = d.hands.filter(h => h.gameId !== gameId);
  let usual: Recap['usual'] = null;
  const tooShort = hs.length > 0 && hs.length < GAME_MIN_HANDS;
  if (!tooShort && hs.length && earlier.length >= USUAL_MIN_HANDS) {
    const now = rates(hs), before = rates(earlier);
    usual = { wins: mark(now.wins, before.wins, true, hs.length), dealIns: mark(now.dealIns, before.dealIns, false, hs.length), ready: mark(now.ready, before.ready, true, hs.length), rates: before };
  }
  const paid = dealt.reduce((a, h) => a + (h.paid ?? 0), 0);
  const open = (n: number) => opts.lessons.includes(n);
  let tip: string | null = null;
  const intoRiichi = dealt.some(h => h.paidIntoRiichi);
  if (dealt.length >= 3) tip = `${dealt.length} deal-ins cost you ${paid.toLocaleString('en-US')}.${open(14) ? ' Push or fold (lesson 14) is all about when to stop.' : intoRiichi ? ' Against a riichi, folding a cheap hand early saves a lot.' : ' Before a risky discard, check what that player has already thrown.'}`;
  else if (playedN >= 6 && ready / playedN < 0.3) tip = `Ready in only ${ready} of ${playedN} hands.${open(15) ? ' Better shapes (lesson 15) helps a hand get ready sooner.' : ' Keeping two-sided shapes helps a hand get ready sooner.'}`;
  return {
    hands: hs.length,
    best: top ? { points: top.points ?? 0, han: top.han ?? 0, ...(top.limit ? { limit: top.limit } : {}), byTsumo: !!top.byTsumo, yaku: top.yaku ?? [], dora: (top.dora ?? 0) + (top.red ?? 0) + (top.ura ?? 0) } : null,
    wins: wins.length,
    dealIns: { count: dealt.length, paid },
    ready: { hands: ready, of: playedN },
    usual,
    tip,
    ...(tooShort ? { tooShort } : {}),
  };
}

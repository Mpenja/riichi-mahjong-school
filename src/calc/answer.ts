import { isComplete } from '../engine/agari';
import type { Ruleset } from '../engine/rules';
import { payments, scoreHand, scoreReadings, type HandScore } from '../engine/score';
import { shanten } from '../engine/shanten';
import { EAST, type Seat } from '../engine/tiles';
import type { WinContext } from '../engine/yaku';
import { toWinContext, type CalcHand, type CalcSituation } from './model';

export type CalcAnswer =
  | { kind: 'incomplete'; shanten: number; message: string }
  | { kind: 'noYaku'; message: string }
  | { kind: 'score'; ctx: WinContext; score: HandScore; lines: string[]; total: number; bestReading: boolean };

const n = (x: number) => x.toLocaleString('en-US');

/** Scores the hand, or says plainly why it can't win. */
export function calculate(h: CalcHand, s: CalcSituation, rules: Ruleset): CalcAnswer {
  const ctx = toWinContext(h, s, rules);
  if (!isComplete(ctx.concealed, ctx.melds)) {
    const away = shanten(h.concealed.map(t => t.kind), h.called.length) + 1;
    return { kind: 'incomplete', shanten: away - 1,
      message: `Not a complete hand: it needs four sets and a pair (or seven pairs, or the thirteen orphans). It's ${away} tile${away === 1 ? '' : 's'} away.` };
  }
  const score = scoreHand(ctx);
  if (!score) return { kind: 'noYaku', message: 'Complete, but no yaku, so it can\'t win.' };

  // Seats: the winner is 0. Who the dealer and the discarder are only changes who pays, not how much.
  const winner: Seat = 0;
  const dealer = (s.seatWind === EAST ? 0 : (EAST - s.seatWind + 4) % 4) as Seat;
  const loser: Seat | null = s.byTsumo ? null : 1;
  const pays = payments(score, winner, dealer, s.byTsumo, loser, s.honba, s.sticks, rules);
  const fromPlayers = pays.filter(p => p.from !== -1);
  const lines: string[] = [];
  if (!s.byTsumo) {
    const honba = s.honba * rules.honbaRon;
    lines.push(`The player who dealt in pays ${n(fromPlayers[0].amount - honba)}${honba ? ` (+${n(honba)} honba)` : ''}.`);
  } else {
    const note = s.honba ? ' (honba included)' : '';
    if (dealer === winner) lines.push(`Everyone pays ${n(fromPlayers[0].amount)}${note}.`);
    else {
      const d = fromPlayers.find(p => p.from === dealer)!.amount, o = fromPlayers.find(p => p.from !== dealer)!.amount;
      lines.push(`The dealer pays ${n(d)}, the others pay ${n(o)} each${note}.`);
    }
  }
  if (s.sticks) lines.push(`You also take ${s.sticks} riichi stick${s.sticks === 1 ? '' : 's'}: +${n(s.sticks * rules.riichiCost)}.`);
  return { kind: 'score', ctx, score, lines, total: pays.reduce((t, p) => t + p.amount, 0),
    bestReading: new Set(scoreReadings(ctx).map(r => `${r.han}/${r.fu}/${r.basePoints}`)).size > 1 };
}

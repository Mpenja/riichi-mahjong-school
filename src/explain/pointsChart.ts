import { basePoints, payments, type HandScore, type Limit } from '../engine/score';
import type { Ruleset } from '../engine/rules';
import type { Seat } from '../engine/tiles';

export const CHART_FU = [20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110] as const;
export type ChartCell = { text: string; base: number | null; limit: Limit | null };
export interface PointsChart {
  fus: readonly number[];
  rows: { han: 1 | 2 | 3 | 4; cells: ChartCell[] }[];
  limits: { name: string; hans: string; text: string }[];
  honbaNote: string;
}

const n = (x: number) => x.toLocaleString('en-US');

/** What a hand with these base points pays, written the way the chart shows it. */
function payText(base: number, rules: Ruleset, dealer: boolean, tsumo: boolean): string {
  const score = { basePoints: base } as HandScore;
  const winner: Seat = 0, dealerSeat: Seat = dealer ? 0 : 1;
  const p = payments(score, winner, dealerSeat, tsumo, tsumo ? null : 2, 0, 0, rules);
  if (!tsumo) return n(p[0].amount);
  if (dealer) return `${n(p[0].amount)} all`;
  const fromDealer = p.find(x => x.from === dealerSeat)!.amount, fromOther = p.find(x => x.from !== dealerSeat)!.amount;
  return `${n(fromOther)} / ${n(fromDealer)}`;
}

/** 20 fu only exists for tsumo (pinfu tsumo, 2+ han); 25 fu is seven pairs (2+ han, 3+ by tsumo); 1 han 110 fu is rare. */
function possible(han: number, fu: number, tsumo: boolean, rules: Ruleset): boolean {
  // 1 han 110 fu needs a 4-fu double-wind pair, and never comes by tsumo.
  if (han === 1 && fu === 110) return !tsumo && rules.doubleWindPairFu === 4;
  if (fu === 20) return tsumo && han >= 2;
  if (fu === 25) return han >= (tsumo ? 3 : 2);
  return true;
}

/** The han × fu payment chart for these rules, from the engine. */
export function pointsChart(rules: Ruleset, dealer: boolean, tsumo: boolean): PointsChart {
  const rows = ([1, 2, 3, 4] as const).map(han => ({
    han,
    cells: CHART_FU.map((fu): ChartCell => {
      if (!possible(han, fu, tsumo, rules)) return { text: '—', base: null, limit: null };
      const { base, limit } = basePoints(han, fu, rules);
      return { text: limit ? 'mangan' : payText(base, rules, dealer, tsumo), base, limit };
    }),
  }));
  const limit = (name: string, hans: string, base: number) => ({ name, hans, text: payText(base, rules, dealer, tsumo) });
  const top = rules.kazoe === 'sanbaiman' ? '11+ han' : '11–12 han';
  const yakumanHans = rules.kazoe === 'sanbaiman' ? 'Yakuman hands' : rules.kazoe === 'yakuman' ? '13+ han, or a yakuman hand' : '13+ han (counted), or a yakuman hand';
  const third = Math.round(rules.honbaRon / 3);
  return {
    fus: CHART_FU,
    rows,
    limits: [
      limit('Mangan', '5 han', 2000), limit('Haneman', '6–7 han', 3000), limit('Baiman', '8–10 han', 4000),
      limit('Sanbaiman', top, 6000), limit('Yakuman', yakumanHans, 8000),
    ],
    honbaNote: `Each honba adds ${n(rules.honbaRon)} to the total (${n(third)} from each player on a tsumo).`,
  };
}

const SUP: Record<string, string> = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const pay = (base: number, mult: number) => {
  const raw = base * mult, up = Math.ceil(raw / 100) * 100;
  return up === raw ? `${n(base)} × ${mult} = ${n(raw)}` : `${n(base)} × ${mult}${mult > 1 && raw !== base ? ` = ${n(raw)}` : ''}, rounded up to ${n(up)}`;
};

/** How one chart cell is worked out, in a sentence or two. */
export function cellWorking(han: number, fu: number, rules: Ruleset, dealer: boolean, tsumo: boolean): string {
  const raw = fu * 2 ** (han + 2);
  const head = `${han} han ${fu} fu: base ${fu} × 2${SUP[han + 2]} = ${n(raw)}`;
  const { base, limit } = basePoints(han, fu, rules);
  if (limit) return raw >= 2000 ? `${head}, over 2,000, so it is mangan.` : `${head}. These rules round it up to mangan.`;
  if (!tsumo) return `${head}. Ron, ${dealer ? 'dealer' : 'non-dealer'} winner: ${pay(base, dealer ? 6 : 4)}.`;
  if (dealer) return `${head}. Dealer tsumo: everyone pays ${pay(base, 2)}.`;
  return `${head}. Tsumo: the others pay ${pay(base, 1)}; the dealer pays ${pay(base, 2)}.`;
}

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

/** 20 fu only exists for tsumo (pinfu tsumo, 2+ han); 25 fu is seven pairs (2+ han, 3+ by tsumo). */
function possible(han: number, fu: number, tsumo: boolean): boolean {
  if (fu === 20) return tsumo && han >= 2;
  if (fu === 25) return han >= (tsumo ? 3 : 2);
  return true;
}

/** The han × fu payment chart for these rules, from the engine. */
export function pointsChart(rules: Ruleset, dealer: boolean, tsumo: boolean): PointsChart {
  const rows = ([1, 2, 3, 4] as const).map(han => ({
    han,
    cells: CHART_FU.map((fu): ChartCell => {
      if (!possible(han, fu, tsumo)) return { text: '—', base: null, limit: null };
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

import type { StatsData, StatsHand } from './record';
import type { RadarStats } from '../render/radar';
import { GLOSSARY } from '../explain/glossary';
import type { TermId } from '../explain/terms';
import type { YakuId } from '../engine/yaku';

/** One box on the Stats page: a title and its rows. `id` opens an explainer; `dim` greys a yaku never won. */
export interface Row { label: string; value: string; share?: string; extra?: string; id?: YakuId; dim?: boolean }
export interface Panel { title: string; rows: Row[]; graph?: SeriesId; note?: string }
export type SeriesId = 'han' | 'readyTurn' | 'winScore' | 'scoreChange' | 'dealIn';

const int = (n: number) => Math.round(n).toLocaleString('en-US');
const pct = (n: number, of: number) => (of ? `${((100 * n) / of).toFixed(1)}%` : '–');
const avg = (xs: (number | undefined)[]) => { const v = xs.filter((x): x is number => typeof x === 'number'); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const dec = (n: number | null) => (n === null ? '–' : n.toFixed(2));
const pts = (n: number | null) => (n === null ? '–' : int(n));
const count = (label: string, n: number, of: number): Row => ({ label, value: int(n), share: pct(n, of) });

const wins = (d: StatsData) => d.hands.filter(h => h.result === 'won');
const tierOf = (h: StatsHand) => (h.limit === 'yonbaiman' ? 'sanbaiman' : h.limit ?? 'normal');

function longest(places: number[], ok: (p: number) => boolean): number {
  let best = 0, run = 0;
  for (const p of places) { run = ok(p) ? run + 1 : 0; best = Math.max(best, run); }
  return best;
}

export function overall(d: StatsData): Panel[] {
  const g = d.games, n = g.length, places = g.map(x => x.place);
  const handPts = wins(d).map(h => h.points ?? 0);
  const perGame = new Map<string, number>();
  for (const h of wins(d)) perGame.set(h.gameId, (perGame.get(h.gameId) ?? 0) + (h.points ?? 0));
  return [
    { title: 'Games', rows: [
      { label: 'Games played', value: int(n) },
      ...([1, 2, 3, 4] as const).map(p => count(`${['1st', '2nd', '3rd', '4th'][p - 1]} places`, places.filter(x => x === p).length, n)),
      { label: 'Average place', value: dec(avg(places)) },
      { label: 'Longest top-two streak', value: int(longest(places, p => p <= 2)) },
      { label: 'Longest streak without a 4th', value: int(longest(places, p => p < 4)) },
    ] },
    { title: 'Highscores', rows: [
      { label: 'Best final score', value: n ? int(Math.max(...g.map(x => x.score))) : '–' },
      { label: 'Biggest hand won', value: handPts.length ? int(Math.max(...handPts)) : '–' },
      { label: 'Most points won in one game', value: perGame.size ? int(Math.max(...perGame.values())) : '–' },
    ] },
  ];
}

export function winsTab(d: StatsData): Panel[] {
  const all = d.hands.length, w = wins(d);
  const riichiHands = d.hands.filter(h => h.riichi), calledHands = d.hands.filter(h => h.called);
  return [
    { title: 'Winning hands', rows: [
      { label: 'Hands played', value: int(all) },
      count('Wins', w.length, all), count('Tsumo', w.filter(h => h.byTsumo).length, all), count('Ron', w.filter(h => h.byTsumo === false).length, all),
      count('Riichi wins', w.filter(h => h.riichi).length, all), count('Ippatsu', w.filter(h => h.ippatsu).length, all),
      count('Quiet (dama) wins', w.filter(h => !h.riichi && !h.called).length, all), count('Called-hand wins', w.filter(h => h.called).length, all),
      count('Yakuman', w.filter(h => h.limit === 'yakuman').length, all),
    ] },
    { title: 'Riichi and calls', rows: [
      count('Riichi hands', riichiHands.length, all), count('First to riichi', riichiHands.filter(h => h.riichiFirst).length, all),
      count('Chasing riichi', riichiHands.filter(h => h.riichiFirst === false).length, all), count('Hands with calls', calledHands.length, all),
      { label: 'Win chance after riichi', value: pct(riichiHands.filter(h => h.result === 'won').length, riichiHands.length) },
      { label: 'Win chance after calling', value: pct(calledHands.filter(h => h.result === 'won').length, calledHands.length) },
    ] },
  ];
}

export function handSizesTab(d: StatsData): Panel[] {
  const w = wins(d), n = w.length;
  const tiers: [string, string][] = [['normal', 'Normal'], ['mangan', 'Mangan'], ['haneman', 'Haneman'], ['baiman', 'Baiman'], ['sanbaiman', 'Sanbaiman'], ['yakuman', 'Yakuman']];
  return [
    { title: 'Hand tiers', rows: tiers.map(([k, label]) => count(label, w.filter(h => tierOf(h) === k).length, n)) },
    { title: 'Yaku and dora', graph: 'han', rows: [
      { label: 'Average yaku', value: dec(avg(w.map(h => h.yaku?.length))) },
      { label: 'Average dora', value: dec(avg(w.map(h => (h.dora === undefined ? undefined : h.dora + (h.red ?? 0))))) },
      { label: 'Average ura dora', value: dec(avg(w.map(h => h.ura))) },
      { label: 'Average han', value: dec(avg(w.map(h => h.han))) },
    ] },
    { title: 'Speed', graph: 'readyTurn', rows: [
      { label: 'Average turn ready', value: dec(avg(d.hands.map(h => h.readyTurn))) },
      { label: 'Average turn of riichi', value: dec(avg(d.hands.map(h => h.riichiTurn))) },
      { label: 'Average turn of a win', value: dec(avg(w.map(h => h.winTurn))) },
    ] },
  ];
}

export function paymentsTab(d: StatsData): Panel[] {
  const w = wins(d), all = d.hands.length, ins = d.hands.filter(h => h.result === 'dealt_in');
  const draws = d.hands.filter(h => h.result === 'draw_ready' || h.result === 'draw_not_ready');
  const sub = (label: string, xs: StatsHand[]): Row => ({ label, value: int(xs.length), share: pct(xs.length, all), extra: xs.length ? `avg ${pts(avg(xs.map(h => h.paid)))}` : undefined });
  return [
    { title: 'Winning hand score', graph: 'winScore', rows: [
      { label: 'Average winning score', value: pts(avg(w.map(h => h.points))) },
      { label: 'Tsumo', value: pts(avg(w.filter(h => h.byTsumo).map(h => h.points))) },
      { label: 'Ron', value: pts(avg(w.filter(h => h.byTsumo === false).map(h => h.points))) },
      { label: 'Riichi', value: pts(avg(w.filter(h => h.riichi).map(h => h.points))) },
      { label: 'Ippatsu', value: pts(avg(w.filter(h => h.ippatsu).map(h => h.points))) },
      { label: 'Quiet (dama)', value: pts(avg(w.filter(h => !h.riichi && !h.called).map(h => h.points))) },
      { label: 'Called hand', value: pts(avg(w.filter(h => h.called).map(h => h.points))) },
    ] },
    { title: 'Deal-ins', graph: 'dealIn', rows: [
      sub('Deal-ins', ins), sub('To the dealer', ins.filter(h => h.paidToDealer)), sub('Into a riichi', ins.filter(h => h.paidIntoRiichi)), sub('Into ippatsu', ins.filter(h => h.paidIntoIppatsu)),
    ] },
    { title: 'Draws and the bottom line', graph: 'scoreChange', rows: [
      count('Ready at a draw', draws.filter(h => h.result === 'draw_ready').length, draws.length),
      count('Not ready at a draw', draws.filter(h => h.result === 'draw_not_ready').length, draws.length),
      { label: 'Average score change per hand', value: all ? (avg(d.hands.map(h => h.scoreChange))! >= 0 ? '+' : '') + int(avg(d.hands.map(h => h.scoreChange))!) : '–' },
    ] },
  ];
}

const COMMON: YakuId[] = ['riichi', 'double_riichi', 'ippatsu', 'menzen_tsumo', 'pinfu', 'tanyao', 'iipeikou', 'yakuhai_haku', 'yakuhai_hatsu', 'yakuhai_chun', 'yakuhai_seat', 'yakuhai_round', 'haitei', 'houtei', 'rinshan', 'chankan'];
const RARER: YakuId[] = ['chanta', 'ittsu', 'sanshoku', 'sanshoku_doukou', 'toitoi', 'sanankou', 'sankantsu', 'chiitoitsu', 'honroutou', 'shousangen', 'honitsu', 'junchan', 'ryanpeikou', 'chinitsu', 'renhou'];
const YAKUMAN: YakuId[] = ['kokushi', 'kokushi_13', 'suuankou', 'suuankou_tanki', 'daisangen', 'shousuushii', 'daisuushii', 'tsuuiisou', 'chinroutou', 'ryuuiisou', 'chuuren', 'chuuren_9', 'suukantsu', 'tenhou', 'chiihou'];

/** Every yaku with how many of your wins had it, on three pages; never-won ones are dimmed. */
export function yakuTab(d: StatsData): { name: string; panels: Panel[] }[] {
  const counts = new Map<string, number>();
  for (const h of wins(d)) for (const y of h.yaku ?? []) counts.set(y, (counts.get(y) ?? 0) + 1);
  const rows = (ids: YakuId[]): Row[] => ids.map(id => { const n = counts.get(id) ?? 0; return { label: GLOSSARY[id as TermId]?.romaji ?? id, value: int(n), id, dim: n === 0 }; });
  const two = (ids: YakuId[]): Panel[] => { const half = Math.ceil(ids.length / 2); return [{ title: '', rows: rows(ids.slice(0, half)) }, { title: '', rows: rows(ids.slice(half)) }]; };
  return [{ name: 'Common', panels: two(COMMON) }, { name: 'Rarer', panels: two(RARER) }, { name: 'Yakuman', panels: two(YAKUMAN) }];
}

/** One point per finished game that has data for the measure, oldest first. */
export function series(d: StatsData, id: SeriesId): { gameAt: number; value: number }[] {
  const out: { gameAt: number; value: number }[] = [];
  const byGame = new Map<string, StatsHand[]>();
  for (const h of d.hands) { const l = byGame.get(h.gameId); if (l) l.push(h); else byGame.set(h.gameId, [h]); }
  for (const g of [...d.games].sort((a, b) => a.at - b.at)) {
    const hs = byGame.get(g.id) ?? [], w = hs.filter(h => h.result === 'won');
    const v = id === 'han' ? avg(w.map(h => h.han)) : id === 'readyTurn' ? avg(hs.map(h => h.readyTurn)) : id === 'winScore' ? avg(w.map(h => h.points))
      : id === 'scoreChange' ? avg(hs.map(h => h.scoreChange)) : hs.length ? hs.filter(h => h.result === 'dealt_in').length / hs.length : null;
    if (v !== null) out.push({ gameAt: g.at, value: v });
  }
  return out;
}

interface RawStats { avgWin: number; dealInRate: number; winRate: number; readyBy9Rate: number; damaWinShare: number; hardWaitWinShare: number }

/** Your five numbers on the opponents' scale (their measured raw values), clamped 1–5. Needs 10 hands. */
export function powerChart(d: StatsData, raw: Record<string, RawStats>): RadarStats | null {
  const hs = d.hands, n = hs.length;
  if (n < 10) return null;
  const w = hs.filter(h => h.result === 'won');
  const mine: Record<keyof RadarStats, number> = {
    handSize: avg(w.map(h => h.points)) ?? 0,
    defense: -(hs.filter(h => h.result === 'dealt_in').length / n),
    winRate: w.length / n,
    speed: hs.filter(h => h.readyTurn !== undefined && h.readyTurn <= 9).length / n,
    stealth: w.length ? 0.5 * (w.filter(h => !h.riichi && !h.called).length / w.length) + 0.5 * (w.filter(h => h.hardWait).length / w.length) : 0,
  };
  const theirs = (r: RawStats): Record<keyof RadarStats, number> => ({ handSize: r.avgWin, defense: -r.dealInRate, winRate: r.winRate, speed: r.readyBy9Rate, stealth: 0.5 * r.damaWinShare + 0.5 * r.hardWaitWinShare });
  const all = Object.values(raw).map(theirs);
  const out = {} as RadarStats;
  for (const k of Object.keys(mine) as (keyof RadarStats)[]) {
    const lo = Math.min(...all.map(a => a[k])), hi = Math.max(...all.map(a => a[k]));
    const v = 1 + (4 * (mine[k] - lo)) / (hi - lo || 1);
    out[k] = Math.round(Math.max(1, Math.min(5, v)) * 10) / 10;
  }
  return out;
}

/** The character whose chart is nearest yours. */
export function mostLike(chart: RadarStats, cast: Record<string, RadarStats>): string {
  let best = '', bestD = Infinity;
  for (const [id, c] of Object.entries(cast)) {
    const dist = (Object.keys(chart) as (keyof RadarStats)[]).reduce((t, k) => t + (chart[k] - c[k]) ** 2, 0);
    if (dist < bestD) { bestD = dist; best = id; }
  }
  return best;
}

import { overall, winsTab, handSizesTab, paymentsTab, yakuTab, series, powerChart, mostLike, type Panel } from '../../src/stats/summary';
import { emptyStats, type StatsData, type StatsHand, type StatsGame } from '../../src/stats/record';
import raw from '../../scripts/cast-stats.raw.json';
import { CAST_STATS } from '../../src/ai/castStats';

const H = (o: Partial<StatsHand>): StatsHand => ({ at: 1, gameId: 'g1', dealer: false, result: 'other', riichi: false, called: false, scoreChange: 0, ...o });
const G = (id: string, place: 1 | 2 | 3 | 4, score = 30000, at = 1): StatsGame => ({ id, at, place, score, ruleset: 'wrc', placement: false });
const D = (hands: StatsHand[], games: StatsGame[] = []): StatsData => ({ ...emptyStats(), hands, games });
const row = (panels: Panel[], label: string) => panels.flatMap(p => p.rows).find(r => r.label === label)!;

test('places and shares', () => {
  const p = overall(D([], [G('a', 1), G('b', 1), G('c', 2), G('d', 4)]));
  expect(row(p, 'Games played').value).toBe('4');
  expect(row(p, '1st places')).toMatchObject({ value: '2', share: '50.0%' });
  expect(row(p, 'Average place').value).toBe('2.00');
});
test('streaks', () => {
  const p = overall(D([], [G('a', 1), G('b', 2), G('c', 1), G('d', 3), G('e', 2), G('f', 4), G('g', 1)]));
  expect(row(p, 'Longest top-two streak').value).toBe('3');
  expect(row(p, 'Longest streak without a 4th').value).toBe('5');
});
test('hand tiers', () => {
  const p = handSizesTab(D([H({ result: 'won', han: 2, limit: null }), H({ result: 'won', han: 5, limit: 'mangan' }), H({ result: 'won', han: 6, limit: 'haneman' }), H({ result: 'won', han: 13, limit: 'yonbaiman' })]));
  expect(row(p, 'Normal')).toMatchObject({ value: '1', share: '25.0%' });
  expect(row(p, 'Mangan').value).toBe('1');
  expect(row(p, 'Sanbaiman').value).toBe('1');
});
test('averages skip missing fields', () => {
  const p = handSizesTab(D([H({ result: 'won', han: 2, dora: 2, readyTurn: 8 }), H({ result: 'won', han: 4 }), H({ result: 'dealt_in' })]));
  expect(row(p, 'Average dora').value).toBe('2.00');
  expect(row(p, 'Average han').value).toBe('3.00');
  expect(row(p, 'Average turn ready').value).toBe('8.00');
});
test('wins and payments', () => {
  const d = D([H({ result: 'won', byTsumo: true, riichi: true, points: 8000 }), H({ result: 'won', byTsumo: false, called: true, points: 2000 }), H({ result: 'dealt_in', paid: 3900, paidToDealer: true }), H({ result: 'draw_ready' })]);
  expect(row(winsTab(d), 'Wins')).toMatchObject({ value: '2', share: '50.0%' });
  expect(row(winsTab(d), 'Tsumo').value).toBe('1');
  expect(row(paymentsTab(d), 'Average winning score').value).toBe('5,000');
  expect(row(paymentsTab(d), 'Deal-ins')).toMatchObject({ value: '1', share: '25.0%' });
});
test('empty stats have no NaN', () => {
  for (const panels of [overall(D([])), winsTab(D([])), handSizesTab(D([])), paymentsTab(D([])), ...yakuTab(D([])).map(p => p.panels)]) {
    for (const r of panels.flatMap(p => p.rows)) expect(`${r.value} ${r.share ?? ''}`).not.toMatch(/NaN|Infinity|undefined/);
  }
});
test('yaku pages', () => {
  const pages = yakuTab(D([H({ result: 'won', yaku: ['riichi', 'tanyao'] }), H({ result: 'won', yaku: ['riichi'] })]));
  expect(pages.map(p => p.name)).toEqual(['Common', 'Rarer', 'Yakuman']);
  const riichi = pages[0].panels.flatMap(p => p.rows).find(r => r.id === 'riichi')!;
  expect(riichi).toMatchObject({ value: '2', dim: false });
  expect(pages[2].panels.flatMap(p => p.rows).find(r => r.id === 'kokushi')!.dim).toBe(true);
});
test('power chart clamps', () => {
  expect(powerChart(D([H({})]), raw)).toBeNull();
  const ten = Array.from({ length: 10 }, () => H({ result: 'draw_not_ready' }));
  const c = powerChart(D(ten), raw)!;
  expect(c.defense).toBe(5);
  expect(c.winRate).toBe(1);
  expect(c.handSize).toBe(1);
});
test('mostLike picks the nearest', () => {
  expect(mostLike(CAST_STATS.rita, CAST_STATS)).toBe('rita');
  expect(mostLike({ ...CAST_STATS.bianca, speed: CAST_STATS.bianca.speed - 0.1 }, CAST_STATS)).toBe('bianca');
});
test('series has one point per finished game', () => {
  const d = D([H({ gameId: 'a', result: 'won', han: 2 }), H({ gameId: 'a', result: 'won', han: 4 }), H({ gameId: 'b', result: 'won', han: 6 }), H({ gameId: 'x', result: 'won', han: 9 })],
    [G('a', 1, 30000, 1), G('b', 2, 30000, 2)]);
  expect(series(d, 'han').map(p => p.value)).toEqual([3, 6]);
  expect(series(d, 'dealIn')).toHaveLength(2);
});

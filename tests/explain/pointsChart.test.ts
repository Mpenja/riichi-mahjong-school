import { pointsChart, cellWorking, CHART_FU, type PointsChart } from '../../src/explain/pointsChart';
import { basePoints } from '../../src/engine/score';
import { WRC, CLASSIC } from '../../src/engine/rules';
import { HOUSE_DEFAULT } from '../../src/app/settings';

const cell = (c: PointsChart, han: number, fu: number) => c.rows[han - 1].cells[CHART_FU.indexOf(fu as never)].text;
test('non-dealer ron cells', () => {
  const c = pointsChart(WRC, false, false);
  expect(cell(c, 1, 30)).toBe('1,000'); expect(cell(c, 2, 30)).toBe('2,000'); expect(cell(c, 3, 30)).toBe('3,900');
  expect(cell(c, 1, 40)).toBe('1,300'); expect(cell(c, 3, 40)).toBe('5,200'); expect(cell(c, 4, 40)).toBe('mangan');
});
test('tsumo cells show the split; dealer tsumo shows "all"', () => {
  expect(cell(pointsChart(WRC, false, true), 1, 30)).toBe('300 / 500');
  expect(cell(pointsChart(WRC, false, true), 3, 20)).toBe('700 / 1,300');
  expect(cell(pointsChart(WRC, true, true), 1, 30)).toBe('500 all');
  expect(cell(pointsChart(WRC, true, false), 2, 30)).toBe('2,900');
});
test('impossible cells are dashes', () => {
  const ron = pointsChart(WRC, false, false), tsumo = pointsChart(WRC, false, true);
  for (let h = 1; h <= 4; h++) expect(cell(ron, h, 20)).toBe('—');
  expect(cell(tsumo, 1, 20)).toBe('—'); expect(cell(tsumo, 2, 20)).not.toBe('—');
  expect(cell(ron, 1, 25)).toBe('—'); expect(cell(ron, 2, 25)).toBe('1,600');
  expect(cell(tsumo, 2, 25)).toBe('—'); expect(cell(tsumo, 3, 25)).not.toBe('—');
});
test('round up to mangan follows the rules', () => {
  expect(cell(pointsChart(HOUSE_DEFAULT, false, false), 4, 30)).toBe('mangan');
  expect(cell(pointsChart(CLASSIC, false, false), 4, 30)).toBe('7,700');
  expect(cell(pointsChart(CLASSIC, false, false), 3, 60)).toBe('7,700');
});
test('every possible cell matches the engine', () => {
  for (const rules of [WRC, CLASSIC, HOUSE_DEFAULT]) for (const dealer of [false, true]) for (const tsumo of [false, true]) {
    const c = pointsChart(rules, dealer, tsumo);
    c.rows.forEach(r => r.cells.forEach((x, i) => { if (x.text !== '—') expect(x.base).toBe(basePoints(r.han, CHART_FU[i], rules).base); }));
  }
});
test('limit rows and honba note', () => {
  const c = pointsChart(WRC, false, false);
  expect(c.limits.map(l => l.name)).toEqual(['Mangan', 'Haneman', 'Baiman', 'Sanbaiman', 'Yakuman']);
  expect(c.limits[0]).toMatchObject({ hans: '5 han', text: '8,000' });
  expect(pointsChart(WRC, true, false).limits[0].text).toBe('12,000');
  expect(pointsChart(WRC, false, true).limits[0].text).toBe('2,000 / 4,000');
  expect(c.honbaNote).toBe('Each honba adds 300 to the total (100 from each player on a tsumo).');
});

test('a cell explains how it is worked out', () => {
  expect(cellWorking(3, 30, WRC, false, false)).toBe('3 han 30 fu: base 30 × 2⁵ = 960. Ron, non-dealer winner: 960 × 4 = 3,840, rounded up to 3,900.');
  expect(cellWorking(1, 30, WRC, false, true)).toBe('1 han 30 fu: base 30 × 2³ = 240. Tsumo: the others pay 240 × 1, rounded up to 300; the dealer pays 240 × 2 = 480, rounded up to 500.');
  expect(cellWorking(2, 30, WRC, true, true)).toBe('2 han 30 fu: base 30 × 2⁴ = 480. Dealer tsumo: everyone pays 480 × 2 = 960, rounded up to 1,000.');
  expect(cellWorking(4, 40, WRC, false, false)).toBe('4 han 40 fu: base 40 × 2⁶ = 2,560, over 2,000, so it is mangan.');
  expect(cellWorking(4, 30, WRC, false, false)).toBe('4 han 30 fu: base 30 × 2⁶ = 1,920. These rules round it up to mangan.');
});

test('follow-up 3: 1 han 110 fu only by ron, and only when a double-wind pair is 4 fu', () => {
  expect(cell(pointsChart(WRC, false, true), 1, 110)).toBe('—');
  expect(cell(pointsChart(WRC, false, false), 1, 110)).toBe('—');
  expect(cell(pointsChart(HOUSE_DEFAULT, false, false), 1, 110)).toBe('—');
  expect(cell(pointsChart(CLASSIC, false, false), 1, 110)).toBe('3,600');
  expect(cell(pointsChart(CLASSIC, false, true), 1, 110)).toBe('—');
});

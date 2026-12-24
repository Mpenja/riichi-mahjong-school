import { lineChartSvg } from '../../src/render/lineChart';

test('lineChart draws a line and a moving average', () => {
  const svg = lineChartSvg([1, 4, 2, 5, 3].map((y, x) => ({ x, y })), { yLabel: 'Average han', movingAvg: 3 });
  expect(svg.match(/<polyline/g)).toHaveLength(2);
  expect(svg).toContain('Average han');
  expect(svg).toContain('Game');
  expect(svg.match(/<circle/g)).toHaveLength(5);
  expect(svg).not.toMatch(/NaN|Infinity/);
});
test('a flat series still draws', () => {
  expect(lineChartSvg([{ x: 0, y: 2 }, { x: 1, y: 2 }, { x: 2, y: 2 }], { yLabel: 'y', movingAvg: 10 })).not.toMatch(/NaN|Infinity/);
});

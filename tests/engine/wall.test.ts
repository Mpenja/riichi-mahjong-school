import { createRng } from '../../src/engine/rng';
import { buildTileSet, buildWall, dealHands, drawLive, drawRinshan, revealKanDora, rollDice } from '../../src/engine/wall';
import { WRC } from '../../src/engine/rules';

test('same seed gives the same wall; different seed differs', () => {
  const a = buildWall(WRC, createRng(42), 0), b = buildWall(WRC, createRng(42), 0), c = buildWall(WRC, createRng(43), 0);
  expect(a.live.map(t => t.id)).toEqual(b.live.map(t => t.id));
  expect(a.live.map(t => t.id)).not.toEqual(c.live.map(t => t.id));
});
test('136 tiles, four of each kind; red fives per rules', () => {
  const set = buildTileSet(WRC);
  expect(set.length).toBe(136);
  const counts = new Array(34).fill(0); set.forEach(t => counts[t.kind]++);
  expect(counts.every(c => c === 4)).toBe(true);
  expect(set.filter(t => t.red).length).toBe(0);
  const red = buildTileSet({ ...WRC, redFives: { m: 1, p: 2, s: 1 } }).filter(t => t.red);
  expect(red.map(t => t.kind).sort((x, y) => x - y)).toEqual([4, 13, 13, 22]);
});
test('after the deal: 70 live, 14 dead, one dora indicator, 13 each', () => {
  const { hands, wall } = dealHands(buildWall(WRC, createRng(1), 0), 0);
  expect(hands.map(h => h.length)).toEqual([13, 13, 13, 13]);
  expect(wall.live.length).toBe(70);
  expect(wall.dead.length).toBe(14);
  expect(wall.doraIndicators.length).toBe(1);
  expect(wall.uraIndicators.length).toBe(1);
  const all = [...hands.flat(), ...wall.live, ...wall.dead].map(t => t.id);
  expect(new Set(all).size).toBe(136);
});
test('dice 9 with dealer 0 breaks the dealer\'s own wall', () => {
  const rng = { next: () => 0, int: () => 0 };
  const w = buildWall(WRC, createRng(5), 0, [4, 5]);
  expect(w.breakSide).toBe(0); expect(w.breakStack).toBe(9);
  expect(buildWall(WRC, createRng(5), 2, [3, 3]).breakSide).toBe(3); // 6 -> dealer+1 ... (2+6-1)%4
  expect(rollDice(createRng(9)).every(d => d >= 1 && d <= 6)).toBe(true);
  void rng;
});
test('draws shrink the live wall; 4 rinshan max; kan dora reveals', () => {
  let { wall } = dealHands(buildWall(WRC, createRng(3), 0), 0);
  const [t, w2] = drawLive(wall);
  expect(w2.live.length).toBe(69); expect(t).toBeDefined();
  wall = w2;
  for (let i = 0; i < 4; i++) { const [, w] = drawRinshan(wall); wall = revealKanDora(w); }
  expect(wall.doraIndicators.length).toBe(5);
  expect(wall.live.length).toBe(65);
  expect(() => drawRinshan(wall)).toThrow();
});

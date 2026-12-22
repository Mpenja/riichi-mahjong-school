import { stickNote } from '../../src/render/stickNote';
import type { RoundResult } from '../../src/engine/round';

const names = ['You', 'Enzo', 'Giulia', 'Martina'];
const draw: RoundResult = { type: 'exhaustive', tenpai: [], nagashi: [], payments: [] };
const winBy = (seat: number, sticks: number): RoundResult => ({ type: 'win', wins: [], doraIndicators: [], uraIndicators: null,
  payments: [{ from: 2, to: seat, amount: 3900 }, ...(sticks ? [{ from: -1, to: seat, amount: sticks }] : [])] } as never);

test('a wall game with sticks says they stay for the next winner', () => {
  expect(stickNote(draw, names, 1, 1000)).toBe('1 riichi stick (1,000 points) stays on the table. The next player to win takes it.');
  expect(stickNote(draw, names, 3, 1000)).toBe('3 riichi sticks (3,000 points) stay on the table. The next player to win takes them all.');
});
test('nothing to say when no sticks are left', () => {
  expect(stickNote(draw, names, 0, 1000)).toBe('');
  expect(stickNote(winBy(1, 0), names, 0, 1000)).toBe('');
});
test('a win that collects sticks names who took them', () => {
  expect(stickNote(winBy(0, 2000), names, 0, 1000)).toBe('You also take the riichi sticks on the table: +2,000.');
  expect(stickNote(winBy(3, 1000), names, 0, 1000)).toBe('Martina also takes the riichi sticks on the table: +1,000.');
});

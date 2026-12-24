import { STOPS, emptyRoad, applyAwards, total, isOpen, nextStop, lessonOpen, playerOpen, creditAwards, type RoadState } from '../../src/road/road';

const at = (pts: number, graduated = false): RoadState => ({ ...emptyRoad(), awarded: pts ? { test: pts } : {}, graduated });

test('stops match the spec', () => {
  expect(STOPS.map(s => s.at)).toEqual([150, 350, 550, 800, 1050, 1200]);
  expect(STOPS.map(s => s.unlock)).toEqual(['lessons2', 'star2', 'teaching', 'star3', 'rita', 'graduation']);
});
test('awards pay once', () => {
  const a = { key: 'first:win', pts: 20, label: 'First win' };
  const one = applyAwards(emptyRoad(), [a]);
  expect(one.gained).toEqual([a]);
  const two = applyAwards(one.state, [a]);
  expect(two.gained).toEqual([]);
  expect(total(two.state)).toBe(20);
  expect(two.state.recent[0]).toEqual({ label: 'First win', pts: 20 });
});
test('credits are idempotent', () => {
  const c = creditAwards([1, 2], { passed: ['step:1'], stars: ['step:1'] });
  const s = applyAwards(applyAwards(emptyRoad(), c).state, creditAwards([1, 2], { passed: ['step:1'], stars: ['step:1'] })).state;
  expect(total(s)).toBe(85);
});
test('unlocks by points', () => {
  expect(lessonOpen(at(149), 6)).toBe(true);
  expect(lessonOpen(at(149), 7)).toBe(false);
  expect(lessonOpen(at(150), 7)).toBe(true);
  expect(playerOpen(at(0), 'enzo')).toBe(true);
  expect(playerOpen(at(349), 'bianca')).toBe(false);
  expect(playerOpen(at(350), 'bianca')).toBe(true);
  expect(playerOpen(at(799), 'salvatore')).toBe(false);
  expect(playerOpen(at(800), 'salvatore')).toBe(true);
  expect(playerOpen(at(1049), 'rita')).toBe(false);
  expect(playerOpen(at(1050), 'rita')).toBe(true);
  expect(isOpen(at(549), 'teaching')).toBe(false);
  expect(isOpen(at(550), 'teaching')).toBe(true);
});
test('graduation opens everything', () => {
  for (const s of STOPS) expect(isOpen(at(0, true), s.unlock)).toBe(true);
  expect(playerOpen(at(0, true), 'rita')).toBe(true);
  expect(isOpen(at(1200), 'graduation')).toBe(true);
});
test('nextStop', () => {
  expect(nextStop(at(0))!.at).toBe(150);
  expect(nextStop(at(600))!.unlock).toBe('star3');
  expect(nextStop(at(1200))).toBeNull();
  expect(nextStop(at(0, true))).toBeNull();
});
test('teaching is on until its stop', async () => {
  const { effectiveTeaching } = await import('../../src/road/road');
  expect(effectiveTeaching({ coach: false, hints: false }, at(0))).toEqual({ coach: true, hints: true });
  expect(effectiveTeaching({ coach: false, hints: false }, at(550))).toEqual({ coach: false, hints: false });
  expect(effectiveTeaching({ coach: false, hints: true }, at(0, true))).toEqual({ coach: false, hints: true });
});

import { placementResult } from '../../src/road/road';
import { newGame } from '../../src/engine/game';
import { WRC } from '../../src/engine/rules';
import type { Seat } from '../../src/engine/tiles';
const ended = (seed: number, scores: number[]) => ({ ...newGame(WRC, seed, [{ seat: 0 as Seat, kind: 'human' as const }, ...[1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: 'lorenzo' }))]), scores, over: true });
test('placement 1st or 2nd graduates', () => {
  const s = { ...emptyRoad(), placementSeed: 77 };
  expect(placementResult(s, ended(77, [30000, 40000, 20000, 10000]))).toMatchObject({ graduated: true, placementSeed: null });
  expect(placementResult(s, ended(77, [50000, 30000, 10000, 10000])).graduated).toBe(true);
});
test('placement 3rd doesn\'t, and clears', () => {
  expect(placementResult({ ...emptyRoad(), placementSeed: 77 }, ended(77, [20000, 40000, 30000, 10000]))).toMatchObject({ graduated: false, placementSeed: null });
});
test('another game doesn\'t count', () => {
  const s = { ...emptyRoad(), placementSeed: 77 };
  expect(placementResult(s, ended(5, [50000, 30000, 10000, 10000]))).toEqual(s);
});
test('stops reached between two totals are named, for the "unlocked" message', async () => {
  const { newlyReached } = await import('../../src/road/road');
  expect(newlyReached(at(140), at(360)).map(s => s.label)).toEqual(['Lessons 7–12', '★★ players']);
  expect(newlyReached(at(360), at(370))).toEqual([]);
});
test('safe-tile helper: forced on before 550, then follows the setting', async () => {
  const { safetyOn } = await import('../../src/road/road');
  const o = (hints: boolean, safetyHelper: 'always' | 'hints' | 'off') => ({ hints, coach: true, safetyHelper });
  expect(safetyOn(o(false, 'off'), at(0), false)).toBe(true);
  expect(safetyOn(o(false, 'always'), at(550), false)).toBe(true);
  expect(safetyOn(o(true, 'off'), at(550), true)).toBe(false);
  expect(safetyOn(o(true, 'hints'), at(550), false)).toBe(true);
  expect(safetyOn(o(false, 'hints'), at(550), false)).toBe(false);
  expect(safetyOn(o(false, 'hints'), at(550), true)).toBe(true);
});
test('safe-tile helper Off still shows the markers the coach points to in a lesson 1–12 practice hand (final review)', async () => {
  const { safetyOn } = await import('../../src/road/road');
  const off = { hints: true, coach: true, safetyHelper: 'off' as const };
  expect(safetyOn(off, at(550), true, true)).toBe(true);    // lesson practice: the coach explained the riichi and names the markers
  expect(safetyOn(off, at(550), false, true)).toBe(false);  // until then, Off is off
  expect(safetyOn(off, at(550), true)).toBe(false);         // ordinary games: Off is off
});

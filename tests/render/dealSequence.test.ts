import { dealTimeline, deadWallSeat } from '../../src/render/dealSequence';
import { buildWall } from '../../src/engine/wall';
import { createRng } from '../../src/engine/rng';
import { WRC } from '../../src/engine/rules';

const wall = buildWall(WRC, createRng(4), 0, [4, 5]);

test('steps run dice → walls rise → break → flip dora → deal', () => {
  const t = dealTimeline(wall, false);
  expect(t.map(s => s.step)).toEqual(['dice', 'wallsRise', 'breakWall', 'flipDora', 'dealHands']);
  for (let i = 1; i < t.length; i++) expect(t[i].at).toBeGreaterThanOrEqual(t[i - 1].at + t[i - 1].duration);
  expect(t.every(s => s.duration > 0)).toBe(true);
});
test('reduced motion: every step takes no time', () => {
  expect(dealTimeline(wall, true).every(s => s.duration === 0 && s.at === 0)).toBe(true);
});
test('the dead wall breaks and the dora flips on the broken wall', () => {
  const t = dealTimeline(wall, false);
  expect(t.find(s => s.step === 'breakWall')?.seat).toBe(wall.breakSide);
  expect(t.find(s => s.step === 'flipDora')?.seat).toBe(wall.breakSide);
  // with a dice total of 2 the dora stack wraps onto the neighbouring wall
  const w2 = buildWall(WRC, createRng(4), 0, [1, 1]);
  expect(deadWallSeat(w2.breakSide, w2.breakStack, 2)).not.toBe(w2.breakSide);
});

test('the first hand of a game opens with a shuffle that builds the walls, instead of the walls rising', () => {
  const wall = { breakSide: 0 as const, breakStack: 5 };
  const steps = dealTimeline(wall, false, { shuffle: true }).map(s => s.step);
  expect(steps).toEqual(['shuffle', 'dice', 'breakWall', 'flipDora', 'dealHands']);
  expect(dealTimeline(wall, false).map(s => s.step)).toContain('wallsRise');
  const sh = dealTimeline(wall, false, { shuffle: true })[0];
  expect(sh.duration).toBeGreaterThanOrEqual(3500);
  expect(sh.duration).toBeLessThanOrEqual(5000);
});

test('during the opening shuffle the dice are hidden, and the walls land with their sound (final review)', async () => {
  const { playDeal } = await import('../../src/render/dealSequence');
  const log: string[] = [];
  const stage = {
    setDice: (d: unknown) => log.push(`dice:${JSON.stringify(d)}`), setWalls: (v: boolean) => log.push(`walls:${v}`),
    setDeadSlid: () => {}, setHandsShown: () => {}, rise3d: async () => {},
    shuffle3d: async () => { log.push('shuffle'); }, sfx: (id: string) => log.push(`sfx:${id}`),
  };
  vi.useFakeTimers();
  const p = playDeal(stage, { breakSide: 0, breakStack: 5, dice: [3, 4] }, false, { shuffle: true });
  await vi.runAllTimersAsync(); await p; vi.useRealTimers();
  expect(log.slice(0, log.indexOf('shuffle'))).toContain('dice:"hidden"');
  expect(log.indexOf('sfx:wallRise')).toBeGreaterThan(log.indexOf('shuffle'));
  expect(log.indexOf('sfx:wallRise')).toBeLessThan(log.indexOf('sfx:dice'));
});

import { opensWithShuffle } from '../../src/render/dealSequence';
test('the opening shuffle plays once: a new game\'s first hand, not a lesson, and not a game picked back up', () => {
  expect(opensWithShuffle({ handIndex: 0, inLesson: false, resumed: false })).toBe(true);
  expect(opensWithShuffle({ handIndex: 0, inLesson: false, resumed: true })).toBe(false);
  expect(opensWithShuffle({ handIndex: 0, inLesson: true, resumed: false })).toBe(false);
  expect(opensWithShuffle({ handIndex: 3, inLesson: false, resumed: false })).toBe(false);
});

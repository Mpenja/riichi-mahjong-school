import { emptyProgress, isUnlocked, recordRound, nextLevel, unlockHint, LEVEL_KEYS, type LevelKey } from '../../src/school/levels';

const pass = (keys: LevelKey[]) => keys.reduce((p, k) => recordRound(p, k, 8).progress, emptyProgress());

test('step 1 is open from the start; nothing else is', () => {
  const p = emptyProgress();
  expect(isUnlocked(p, 'step:1')).toBe(true);
  for (const k of ['step:2', 'points:1', 'step:mix'] as LevelKey[]) expect(isUnlocked(p, k)).toBe(false);
  expect(LEVEL_KEYS).toHaveLength(10);
});
test('8 of 10 passes and unlocks the next; 7 does not', () => {
  const r = recordRound(emptyProgress(), 'step:1', 8);
  expect(r.progress.passed).toContain('step:1'); expect(r.newlyUnlocked).toEqual(['step:2']); expect(r.star).toBe(false);
  const r7 = recordRound(emptyProgress(), 'step:1', 7);
  expect(r7.progress).toEqual(emptyProgress()); expect(r7.newlyUnlocked).toEqual([]);
});
test('10 of 10 earns the star once', () => {
  const r = recordRound(emptyProgress(), 'step:1', 10);
  expect(r.star).toBe(true); expect(r.progress.stars).toEqual(['step:1']);
  const again = recordRound(r.progress, 'step:1', 10);
  expect(again.star).toBe(false); expect(again.progress.stars).toEqual(['step:1']); expect(again.newlyUnlocked).toEqual([]);
});
test('step 4 opens both the step mixed bag and points level 1', () => {
  const p = pass(['step:1', 'step:2', 'step:3']);
  expect(recordRound(p, 'step:4', 9).newlyUnlocked).toEqual(['step:mix', 'points:1']);
});
test('points mixed bag opens after points 4', () => {
  const p = pass(['step:1', 'step:2', 'step:3', 'step:4', 'points:1', 'points:2', 'points:3']);
  expect(isUnlocked(p, 'points:mix')).toBe(false);
  expect(recordRound(p, 'points:4', 8).newlyUnlocked).toEqual(['points:mix']);
});
test('nextLevel walks the order', () => {
  expect(nextLevel(emptyProgress())).toBe('step:1');
  expect(nextLevel(pass(['step:1', 'step:2', 'step:3', 'step:4']))).toBe('step:mix');
});
test('unlockHint names the level before', () => {
  expect(unlockHint('points:1')).toBe('Score 8 of 10 on Step by step level 4 to open this.');
  expect(unlockHint('step:mix')).toBe('Score 8 of 10 on Step by step level 4 to open this.');
  expect(unlockHint('points:3')).toBe('Score 8 of 10 on Points only level 2 to open this.');
});
import { TIER_TITLE } from '../../src/school/levels';
test('follow-up 1: level 4 is named for what it adds', () => {
  expect(TIER_TITLE[4]).toBe('+ open hands, kans, seven pairs');
});

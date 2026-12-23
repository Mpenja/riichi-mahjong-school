export type Track = 'step' | 'points';
export type Tier = 1 | 2 | 3 | 4 | 'mix';
export type LevelKey = `${Track}:${Tier}`;
export interface SchoolProgress { passed: LevelKey[]; stars: LevelKey[] }

export const TIERS: Tier[] = [1, 2, 3, 4, 'mix'];
export const LEVEL_KEYS: LevelKey[] = (['step', 'points'] as Track[]).flatMap(t => TIERS.map(n => `${t}:${n}` as LevelKey));
export const TIER_TITLE: Record<Tier, string> = {
  1: 'Closed hands, ron', 2: '+ tsumo, dora, red fives', 3: '+ dealer, honba', 4: '+ open hands, kans, seven pairs', mix: 'Mixed bag',
};
export const TRACK_TITLE: Record<Track, string> = { step: 'Step by step', points: 'Points only' };
export const PASS_MARK = 8;
export const emptyProgress = (): SchoolProgress => ({ passed: [], stars: [] });

export const trackOf = (k: LevelKey) => k.split(':')[0] as Track;
export const tierOf = (k: LevelKey): Tier => { const t = k.split(':')[1]; return t === 'mix' ? 'mix' : (Number(t) as Tier); };

/** The level whose pass opens this one (null for Step by step 1). */
export function prerequisite(k: LevelKey): LevelKey | null {
  const track = trackOf(k), tier = tierOf(k);
  if (tier === 'mix') return `${track}:4`;
  if (tier === 1) return track === 'step' ? null : 'step:4';
  return `${track}:${(tier - 1) as Tier}`;
}

export function isUnlocked(p: SchoolProgress, k: LevelKey): boolean {
  const pre = prerequisite(k);
  return pre === null || p.passed.includes(pre);
}

export function unlockHint(k: LevelKey): string {
  const pre = prerequisite(k);
  if (!pre) return '';
  const tier = tierOf(pre);
  return `Score ${PASS_MARK} of 10 on ${TRACK_TITLE[trackOf(pre)]} ${tier === 'mix' ? 'Mixed bag' : `level ${tier}`} to open this.`;
}

export function nextLevel(p: SchoolProgress): LevelKey | null {
  return LEVEL_KEYS.find(k => isUnlocked(p, k) && !p.passed.includes(k)) ?? null;
}

/** Records a finished round: 8+ passes the level (opening what follows it), 10 earns its star. */
export function recordRound(p: SchoolProgress, k: LevelKey, correct: number): { progress: SchoolProgress; newlyUnlocked: LevelKey[]; star: boolean } {
  if (correct < PASS_MARK) return { progress: p, newlyUnlocked: [], star: false };
  const before = LEVEL_KEYS.filter(x => isUnlocked(p, x));
  const star = correct >= 10 && !p.stars.includes(k);
  const progress: SchoolProgress = {
    passed: p.passed.includes(k) ? p.passed : LEVEL_KEYS.filter(x => x === k || p.passed.includes(x)),
    stars: star ? LEVEL_KEYS.filter(x => x === k || p.stars.includes(x)) : p.stars,
  };
  return { progress, newlyUnlocked: LEVEL_KEYS.filter(x => isUnlocked(progress, x) && !before.includes(x)), star };
}

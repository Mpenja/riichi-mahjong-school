/** How well a player plays, set by their stars. Named numbers, so the top levels can be tuned after real games. */
export interface SkillLevel {
  tier: 1 | 2 | 3 | 'boss';
  /** Chance a ★ picks a habit discard (keeping pairs, pretty tiles) over the efficient one. */
  habitNoise: number;
  /** Counts tiles already visible when judging which discard keeps the most winning shapes. */
  countsVisible: boolean;
  /** little: barely knows safe tiles; basic: genbutsu and suji; reading: adds kabe, early outside tiles, open-hand threats. */
  safety: 'little' | 'basic' | 'reading';
  /** threshold: folds when danger passes a personal limit; value: weighs the hand's value against the danger. */
  pushFold: 'threshold' | 'value';
  /** eager: riichi whenever the personality says so; value: stays quiet (dama) when that's worth more. */
  riichiChoice: 'eager' | 'value';
  /** Nonna Rita only: plays out imagined futures for her best few discards. */
  lookahead: { samples: number; depth: number; candidates: number } | null;
}

export const SKILL: Record<1 | 2 | 3 | 'boss', SkillLevel> = {
  1: { tier: 1, habitNoise: 0.75, countsVisible: false, safety: 'little', pushFold: 'threshold', riichiChoice: 'eager', lookahead: null },
  2: { tier: 2, habitNoise: 0.15, countsVisible: true, safety: 'basic', pushFold: 'threshold', riichiChoice: 'eager', lookahead: null },
  3: { tier: 3, habitNoise: 0, countsVisible: true, safety: 'reading', pushFold: 'value', riichiChoice: 'value', lookahead: null },
  boss: { tier: 'boss', habitNoise: 0, countsVisible: true, safety: 'reading', pushFold: 'value', riichiChoice: 'value', lookahead: { samples: 80, depth: 10, candidates: 4 } },
};

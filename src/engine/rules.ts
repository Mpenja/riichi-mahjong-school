/** Ruleset model. WRC values verified against WRC Rules 2025 (worldriichi.org/wrc-rules). */
export interface Ruleset {
  id: string;
  name: string;
  rounds: 1 | 2;                 // 1 = East only, 2 = half-game (East + South)
  startingPoints: number;
  returnPoints: number;          // oka = (returnPoints - startingPoints) * 4 to 1st place
  uma: [number, number, number, number]; // thousands of points
  endOnBust: boolean;
  redFives: { m: number; p: number; s: number };
  uraDora: boolean;
  kanDora: boolean;
  kanDoraTiming: 'immediate' | 'afterDiscard';
  tableFlip: boolean;            // penalty fixed at 8,000 (spec 5.3)
  kuitan: boolean;
  multipleRon: 'multiple' | 'headBump';
  abortiveDraws: boolean;
  nagashiMangan: boolean;
  kiriageMangan: boolean;
  doubleYakuman: boolean;        // doubles for specific waits (kokushi 13, suuankou tanki, junsei chuuren, daisuushii)
  renhou: 'off' | 'mangan' | 'yakuman';
  agariYame: boolean;
  leftoverRiichiSticks: 'firstPlace' | 'lost';
  kazoe: 'yonbaiman' | 'yakuman' | 'sanbaiman'; // what 13+ counted han scores as
  placementTies: 'splitUma' | 'seatOrder';
  doubleWindPairFu: 2 | 4;       // pair that is both seat and round wind
  riichiMinWallTiles: number;    // live-wall tiles that must remain to declare riichi
  riichiCost: number;
  honbaRon: number;              // per honba, paid on ron (tsumo: a third from each payer)
  notenPenaltyTotal: number;
}

export const WRC: Ruleset = {
  id: 'wrc', name: 'WRC (World Riichi Championship)',
  rounds: 2,                      // 9.6: game ends after South 4
  startingPoints: 30000,          // 6.1
  returnPoints: 30000,            // 2: no oka
  uma: [15, 5, -5, -15],          // 10.3
  endOnBust: false,               // 2, 9.3: no bankruptcy
  redFives: { m: 0, p: 0, s: 0 }, // 2: no red fives
  uraDora: true, kanDora: true,
  kanDoraTiming: 'immediate',     // 8.7: revealed before the discard for every quad
  tableFlip: false,
  kuitan: true,                   // 2, 11.5.1
  multipleRon: 'headBump',        // 8.2, 9.1: one winner, closest to discarder
  abortiveDraws: false,           // 2, 9
  nagashiMangan: false,           // 2
  kiriageMangan: true,            // 2, 13.4
  doubleYakuman: false,           // 2: no double yakuman for a specific wait
  renhou: 'mangan',               // 11.5.4
  agariYame: false,               // 2, 10
  leftoverRiichiSticks: 'lost',   // 10.2
  kazoe: 'yonbaiman',             // 2: 13 han and greater scores yonbaiman
  placementTies: 'splitUma',      // 10.3
  doubleWindPairFu: 2,            // 11.3
  riichiMinWallTiles: 1,          // 2025 change: riichi allowed with fewer than four tiles left
  riichiCost: 1000, honbaRon: 300, notenPenaltyTotal: 3000,
};

/** A common "Japanese league / online" style preset for people who want classic options. */
export const CLASSIC: Ruleset = {
  ...WRC, id: 'classic', name: 'Classic (red fives)',
  returnPoints: 30000, startingPoints: 25000, uma: [15, 5, -5, -15],
  endOnBust: true, redFives: { m: 1, p: 1, s: 1 }, kanDoraTiming: 'afterDiscard',
  multipleRon: 'multiple', abortiveDraws: true, nagashiMangan: true, kiriageMangan: false,
  doubleYakuman: true, renhou: 'off', agariYame: true, leftoverRiichiSticks: 'firstPlace',
  kazoe: 'yakuman', placementTies: 'seatOrder', riichiMinWallTiles: 4, doubleWindPairFu: 4,
};

export function validateRuleset(r: Ruleset): string[] {
  const errs: string[] = [];
  if (!Number.isInteger(r.startingPoints) || r.startingPoints <= 0) errs.push('startingPoints must be a positive integer');
  if (r.startingPoints % 100 !== 0) errs.push('startingPoints must be a multiple of 100');
  if (!Number.isInteger(r.returnPoints) || r.returnPoints < r.startingPoints) errs.push('returnPoints must be >= startingPoints');
  if (r.uma.reduce((a, b) => a + b, 0) !== 0) errs.push('uma must sum to zero');
  for (const s of ['m', 'p', 's'] as const) {
    const n = r.redFives[s];
    if (!Number.isInteger(n) || n < 0 || n > 4) errs.push(`redFives.${s} must be 0-4`);
  }
  if (r.rounds !== 1 && r.rounds !== 2) errs.push('rounds must be 1 or 2');
  if (!Number.isInteger(r.riichiMinWallTiles) || r.riichiMinWallTiles < 1) errs.push('riichiMinWallTiles must be >= 1');
  return errs;
}

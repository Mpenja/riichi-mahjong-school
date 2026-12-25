import { CLASSIC, WRC, validateRuleset, type Ruleset } from '../engine/rules';
import { DEFAULT_BACKS } from '../render/tileArt';

export type RulesetId = 'wrc' | 'classic' | 'house' | 'custom';

/** House Rules as they come out of the box: WRC with the group's own changes. */
export const HOUSE_DEFAULT: Ruleset = {
  ...WRC, id: 'house', name: 'House Rules',
  endOnBust: true,                    // the game ends when someone drops below zero
  redFives: { m: 1, p: 1, s: 2 },     // one red five each of characters and dots, two of bamboo
  multipleRon: 'multiple',            // everyone who can ron on a tile wins
  abortiveDraws: true,
  agariYame: true,                    // a leading dealer may stop in the last hand
};
export type TermCardLevel = 'off' | 'standard' | 'everything';
export interface AppOptions {
  backs: { A: string; B: string }; rulesetId: RulesetId; custom: Ruleset; playerName: string;
  /** Teaching switches: until the road (stage 4) controls them. */
  coach: boolean; hints: boolean; termCards: TermCardLevel;
  /** Opponents' speech bubbles (riichi, wins). */
  speechBubbles: boolean;
  /** Safe-tile markers while someone is in riichi: always, with Hints (the default), or never. */
  safetyHelper: 'always' | 'hints' | 'off';
  /** Tap a discard for what that player's pond suggests (public information only). */
  discardReads: boolean;
}

export const NAME_MAX = 16;

/** Trimmed, single-spaced, at most 16 characters; blank becomes "You". */
export function cleanName(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim() : '';
  return s || 'You';
}

const HEX = /^#[0-9a-f]{6}$/i;

export const OPTIONS_VERSION = 2;

/** Options stored before House Rules became the default are moved onto House Rules once; everything else is kept. */
export function migrateStored(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const o = raw as Record<string, unknown>;
  return o.v === OPTIONS_VERSION ? o : { ...o, rulesetId: 'house', v: OPTIONS_VERSION };
}

/** Accepts anything read from storage, including options saved before a setting existed. */
export function normalizeOptions(raw: unknown): AppOptions {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const b = (o.backs && typeof o.backs === 'object' ? o.backs : {}) as Record<string, unknown>;
  const backs = { A: HEX.test(String(b.A)) ? String(b.A) : DEFAULT_BACKS.A, B: HEX.test(String(b.B)) ? String(b.B) : DEFAULT_BACKS.B };
  // with nothing chosen yet, House Rules are the default
  const ids: RulesetId[] = ['wrc', 'classic', 'house', 'custom'];
  const rulesetId: RulesetId = ids.includes(o.rulesetId as RulesetId) ? o.rulesetId as RulesetId : 'house';
  const termCards: TermCardLevel = o.termCards === 'off' || o.termCards === 'everything' ? o.termCards : 'standard';
  return {
    backs, rulesetId, custom: cleanCustom(o.custom), playerName: cleanName(o.playerName),
    coach: typeof o.coach === 'boolean' ? o.coach : true, hints: typeof o.hints === 'boolean' ? o.hints : true, termCards,
    speechBubbles: typeof o.speechBubbles === 'boolean' ? o.speechBubbles : true,
    safetyHelper: o.safetyHelper === 'always' || o.safetyHelper === 'off' ? o.safetyHelper : 'hints',
    discardReads: typeof o.discardReads === 'boolean' ? o.discardReads : true,
  };
}

/** Custom rules, starting from House Rules; any value that would break a game is put back to WRC's. */
function cleanCustom(raw: unknown): Ruleset {
  const r: Ruleset = { ...HOUSE_DEFAULT, ...(raw && typeof raw === 'object' ? raw as Partial<Ruleset> : {}), id: 'custom', name: 'Custom' };
  r.redFives = { ...WRC.redFives, ...r.redFives };
  const bad = validateRuleset(r);
  if (bad.some(e => e.startsWith('startingPoints') || e.startsWith('returnPoints'))) { r.startingPoints = WRC.startingPoints; r.returnPoints = WRC.returnPoints; }
  if (bad.some(e => e.startsWith('uma'))) r.uma = [...WRC.uma];
  if (bad.some(e => e.startsWith('redFives'))) r.redFives = { ...WRC.redFives };
  if (bad.some(e => e.startsWith('rounds'))) r.rounds = WRC.rounds;
  if (bad.some(e => e.startsWith('riichiMinWallTiles'))) r.riichiMinWallTiles = WRC.riichiMinWallTiles;
  return r;
}

export function rulesFor(o: AppOptions): Ruleset {
  return o.rulesetId === 'classic' ? CLASSIC : o.rulesetId === 'house' ? HOUSE_DEFAULT : o.rulesetId === 'custom' ? cleanCustom(o.custom) : WRC;
}

/** One control in the custom-rules editor: a group, a label, a line of help and its choices. */
export interface RuleField {
  key: string; group: string; label: string; help: string;
  covers: (keyof Ruleset)[];
  choices: { value: string; label: string }[];
  get(r: Ruleset): string;
  set(r: Ruleset, v: string): Ruleset;
}

const onOff = [{ value: 'true', label: 'On' }, { value: 'false', label: 'Off' }];
function bool(key: keyof Ruleset, group: string, label: string, help: string): RuleField {
  return { key, group, label, help, covers: [key], choices: onOff, get: r => String(r[key]), set: (r, v) => ({ ...r, [key]: v === 'true' }) };
}
function pick<K extends keyof Ruleset>(key: K, group: string, label: string, help: string, choices: [Ruleset[K], string][]): RuleField {
  return {
    key, group, label, help, covers: [key],
    choices: choices.map(([v, l]) => ({ value: String(v), label: l })),
    get: r => String(r[key]),
    set: (r, v) => ({ ...r, [key]: choices.find(([c]) => String(c) === v)?.[0] ?? r[key] }),
  };
}
const red = (s: 'm' | 'p' | 's', name: string): RuleField => ({
  key: `red_${s}`, group: 'Dora', label: `Red fives: ${name}`, covers: ['redFives'],
  help: `How many of the four ${name.toLowerCase()} fives are red. Each red five in a winning hand adds 1 han.`,
  choices: [0, 1, 2].map(n => ({ value: String(n), label: String(n) })),
  get: r => String(r.redFives[s]),
  set: (r, v) => ({ ...r, redFives: { ...r.redFives, [s]: Number(v) } }),
});

export const RULE_FIELDS: RuleField[] = [
  pick('rounds', 'Game', 'Game length', 'A half game plays the East round and the South round. A quick game is East only.', [[2, 'East + South (half game)'], [1, 'East only (quick)']]),
  {
    key: 'startingPoints', group: 'Game', label: 'Starting points', covers: ['startingPoints'],
    help: 'Points each player starts with.',
    choices: [25000, 30000, 35000].map(n => ({ value: String(n), label: n.toLocaleString() })),
    get: r => String(r.startingPoints),
    set: (r, v) => ({ ...r, startingPoints: Number(v), returnPoints: Number(v) + (r.returnPoints - r.startingPoints) }),
  },
  {
    key: 'oka', group: 'Game', label: 'Oka (first-place bonus)', covers: ['returnPoints'],
    help: 'Players are scored against a target above their start; the difference from all four goes to first place.',
    choices: [0, 5000, 10000].map(n => ({ value: String(n), label: n ? `${(n * 4).toLocaleString()} to first place` : 'None' })),
    get: r => String(r.returnPoints - r.startingPoints),
    set: (r, v) => ({ ...r, returnPoints: r.startingPoints + Number(v) }),
  },
  {
    key: 'uma', group: 'Game', label: 'Uma (placement bonus)', covers: ['uma'],
    help: 'Points given and taken for final placement, in thousands: 1st / 2nd / 3rd / 4th.',
    choices: ['15,5,-5,-15', '10,5,-5,-10', '20,10,-10,-20', '30,10,-10,-30', '0,0,0,0'].map(v => ({ value: v, label: v.split(',').map(n => (Number(n) > 0 ? `+${n}` : n)).join(' / ') })),
    get: r => r.uma.join(','),
    set: (r, v) => ({ ...r, uma: v.split(',').map(Number) as Ruleset['uma'] }),
  },
  pick('placementTies', 'Game', 'Tied placements', 'When two players finish level: share the uma for those places, or the player nearer the first dealer ranks higher.', [['splitUma', 'Share the uma'], ['seatOrder', 'By seat order']]),
  bool('endOnBust', 'Game', 'End when a player goes below zero', 'With this on, the game stops as soon as anyone drops under 0 points.'),
  bool('agariYame', 'Game', 'Agari-yame', 'In the last hand, a dealer who wins while in first place may stop the game there instead of dealing again. You get the choice; computer players always stop.'),
  pick('leftoverRiichiSticks', 'Game', 'Riichi sticks left at the end', 'Sticks still on the table when the game ends either go to first place or are lost.', [['lost', 'Lost'], ['firstPlace', 'To first place']]),
  bool('tableFlip', 'Game', 'Table flip', 'Lets you flip the table to throw in a hand. It costs 8,000 points and the hand is dealt again.'),

  red('m', 'Characters'), red('p', 'Dots'), red('s', 'Bamboo'),
  bool('uraDora', 'Dora', 'Ura dora', 'A player who wins after riichi also gets dora from the tiles under the dora indicators.'),
  bool('kanDora', 'Dora', 'Kan dora', 'Each kan turns over another dora indicator.'),
  pick('kanDoraTiming', 'Dora', 'Kan dora flip', 'When the new indicator for an open kan is turned over.', [['immediate', 'Right away'], ['afterDiscard', 'After the next discard']]),

  bool('kuitan', 'Yaku', 'Open tanyao (kuitan)', 'All-simples still counts as a yaku after you call chi, pon or kan.'),
  pick('renhou', 'Yaku', 'Renhou', 'Winning on a discard before your own first turn, with no calls made.', [['mangan', 'Mangan'], ['yakuman', 'Yakuman'], ['off', 'Not a yaku']]),
  bool('doubleYakuman', 'Yaku', 'Double yakuman', 'Certain waits (thirteen-sided kokushi, single-wait suuankou, nine-sided chuuren) and big four winds score double yakuman.'),
  pick('kazoe', 'Yaku', '13 or more han', 'What a hand counting 13 or more han (without a yakuman) is worth.', [['yonbaiman', 'Yonbaiman cap'], ['yakuman', 'Counted yakuman'], ['sanbaiman', 'Sanbaiman cap']]),
  bool('nagashiMangan', 'Yaku', 'Nagashi mangan', 'Reaching a draw with only terminals and honors in your discards, none of them called, pays mangan.'),

  bool('kiriageMangan', 'Scoring', 'Round up to mangan', '4 han 30 fu and 3 han 60 fu are scored as mangan.'),
  pick('doubleWindPairFu', 'Scoring', 'Double-wind pair', 'Fu for a pair of the wind that is both your seat wind and the round wind.', [[2, '2 fu'], [4, '4 fu']]),
  pick('multipleRon', 'Scoring', 'Two or three rons on one tile', 'Everyone who can ron wins, or only the first player after the discarder (head bump).', [['headBump', 'Head bump'], ['multiple', 'All of them win']]),
  bool('abortiveDraws', 'Scoring', 'Abortive draws', 'Hands can be called off early: nine different terminals, four of the same wind, four riichi, four kans or triple ron.'),
  pick('riichiMinWallTiles', 'Scoring', 'Riichi late in the hand', 'How many tiles must be left in the wall to declare riichi.', [[1, 'Any time you can still draw'], [4, 'At least 4 tiles left']]),
  pick('riichiCost', 'Scoring', 'Riichi stick', 'Every common ruleset uses a 1,000-point stick.', [[1000, '1,000']]),
  pick('honbaRon', 'Scoring', 'Honba bonus', 'Each repeat counter adds 300 to a win (100 from each player on tsumo).', [[300, '300']]),
  pick('notenPenaltyTotal', 'Scoring', 'No-ten payments', 'At a draw, players who are not ready pay a total of 3,000 to those who are.', [[3000, '3,000']]),
];

/** A short text copy of a ruleset (only what differs from WRC), for sharing or backing up. */
export function rulesCode(r: Ruleset): string {
  const diff: Record<string, unknown> = {};
  for (const k of Object.keys(WRC) as (keyof Ruleset)[]) {
    if (k === 'id' || k === 'name') continue;
    if (JSON.stringify(r[k]) !== JSON.stringify(WRC[k])) diff[k] = r[k];
  }
  return `RMS1:${JSON.stringify(diff)}`;
}

/** Reads a code from rulesCode; null when it isn't one. */
export function parseRulesCode(code: string): Ruleset | null {
  const m = /^\s*RMS1:(\{.*\})\s*$/s.exec(code);
  if (!m) return null;
  try { return cleanCustom({ ...WRC, ...JSON.parse(m[1]) }); } catch { return null; }
}

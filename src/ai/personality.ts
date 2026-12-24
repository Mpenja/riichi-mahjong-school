import { SKILL, type SkillLevel } from './skill';

/** A character's own style, on top of their skill level. */
export interface Habits {
  callEagerness: number;    // 0..1 — how readily they call pon/chi
  foldThreshold: number;    // 0..1 — danger they accept facing a riichi (1 = never folds)
  bigHandBias: number;      // 0..1 — keeps value tiles / one-suit shapes longer
  riichiEagerness: number;  // 0..1 — chance to riichi when they can
  minHan?: number;          // won't take a win below this many han, unless late (Gianluigi)
  tanyaoLean?: number;      // 0..1 — throws terminals/honors early and calls toward all-simples (Bianca)
  damaLean?: number;        // 0..1 — with a yaku already, skips riichi this often (Eleonora)
  trickyWaits?: boolean;    // prefers waits that look safe to others (Eleonora)
  neverFolds?: boolean;     // Enzo
}

export interface Personality { id: string; name: string; stars: 1 | 2 | 3; style: string; skill: SkillLevel; habits: Habits }

const c = (id: string, name: string, stars: 1 | 2 | 3, style: string, habits: Habits, skill: SkillLevel = SKILL[stars]): Personality =>
  ({ id, name, stars, style, skill, habits });

export const CAST: Personality[] = [
  c('enzo', 'Enzo', 1, 'Cheerful and reckless. Never folds.', { callEagerness: 0.3, foldThreshold: 1.0, bigHandBias: 0.2, riichiEagerness: 1.0, neverFolds: true }),
  c('martina', 'Martina', 1, 'Calls everything for fast, cheap hands.', { callEagerness: 0.9, foldThreshold: 0.6, bigHandBias: 0.1, riichiEagerness: 0.6 }),
  c('paolo', 'Paolo', 1, 'Chases big hands, rarely lands them.', { callEagerness: 0.2, foldThreshold: 0.7, bigHandBias: 0.8, riichiEagerness: 0.8 }),
  c('giulia', 'Giulia', 1, 'Plays it safe and folds at the first riichi.', { callEagerness: 0.2, foldThreshold: 0.1, bigHandBias: 0.2, riichiEagerness: 0.7 }),
  c('lorenzo', 'Lorenzo', 2, 'Balanced and steady.', { callEagerness: 0.4, foldThreshold: 0.4, bigHandBias: 0.3, riichiEagerness: 0.7 }),
  c('bianca', 'Bianca', 2, 'Fast and open; loves all-simples.', { callEagerness: 0.8, foldThreshold: 0.5, bigHandBias: 0.1, riichiEagerness: 0.5, tanyaoLean: 0.8 }),
  c('parigi', 'Parigi', 2, 'Defensive; folds early and well.', { callEagerness: 0.3, foldThreshold: 0.15, bigHandBias: 0.2, riichiEagerness: 0.6 },
    { ...SKILL[2], safety: 'reading' }),   // reads open hands and kabe, but still folds by a simple threshold
  c('francesca', 'Francesca', 2, 'Patient; closed hands and riichi.', { callEagerness: 0.05, foldThreshold: 0.4, bigHandBias: 0.3, riichiEagerness: 0.9 }),
  c('gianluigi', 'Gianluigi', 3, 'Big hands or nothing.', { callEagerness: 0.3, foldThreshold: 0.45, bigHandBias: 0.9, riichiEagerness: 0.7, minHan: 3 }),
  c('eleonora', 'Eleonora', 3, 'Quiet and hard to read.', { callEagerness: 0.3, foldThreshold: 0.4, bigHandBias: 0.4, riichiEagerness: 0.5, damaLean: 0.8, trickyWaits: true }),
  c('salvatore', 'Salvatore', 3, 'Calm all-rounder.', { callEagerness: 0.45, foldThreshold: 0.4, bigHandBias: 0.4, riichiEagerness: 0.7 }),
  c('rita', 'Nonna Rita', 3, 'The final boss.', { callEagerness: 0.45, foldThreshold: 0.4, bigHandBias: 0.45, riichiEagerness: 0.7 }, SKILL.boss),
];

/** The four ★ players; lessons use these. */
export const STAR1: Personality[] = CAST.slice(0, 4);
export const ALL_PERSONALITIES = CAST;

export function personalityById(id: string): Personality {
  const p = CAST.find(x => x.id === id);
  if (!p) throw new Error(`unknown bot ${id}`);
  return p;
}

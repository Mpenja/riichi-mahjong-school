import { personalityById } from '../ai/personality';
import { finalStandings, type GameState } from '../engine/game';

/**
 * The road: points from playing, learning and firsts move the player along one path of unlocks, ending at
 * graduation. Pure: works on a plain RoadState record that src/persist/road.ts saves.
 */
export type Unlock = 'lessons2' | 'star2' | 'teaching' | 'star3' | 'rita' | 'graduation';

export const STOPS: { at: number; unlock: Unlock; label: string }[] = [
  { at: 150, unlock: 'lessons2', label: 'Lessons 7–12' },
  { at: 350, unlock: 'star2', label: '★★ players' },
  { at: 550, unlock: 'teaching', label: 'Turn the coach and hints off' },
  { at: 800, unlock: 'star3', label: '★★★ players' },
  { at: 1050, unlock: 'rita', label: 'Nonna Rita' },
  { at: 1200, unlock: 'graduation', label: 'Graduation' },
];

export const LESSON_PTS = 30, SCHOOL_PASS_PTS = 15, SCHOOL_STAR_PTS = 10;

export interface RoadState {
  v: 1;
  /** Every award ever given, by key, so nothing pays twice. */
  awarded: Record<string, number>;
  /** Latest awards first, for the Road screen. */
  recent: { label: string; pts: number }[];
  graduated: boolean;
  /** The seed of a placement game in progress, if any. */
  placementSeed: number | null;
}

export const emptyRoad = (): RoadState => ({ v: 1, awarded: {}, recent: [], graduated: false, placementSeed: null });

export interface Award { key: string; pts: number; label: string; fanfare?: boolean }

export function applyAwards(s: RoadState, awards: Award[]): { state: RoadState; gained: Award[] } {
  const awarded = { ...s.awarded };
  const gained: Award[] = [];
  for (const a of awards) {
    if (a.key in awarded) continue;
    awarded[a.key] = a.pts;
    gained.push(a);
  }
  if (!gained.length) return { state: s, gained };
  const recent = [...gained.slice().reverse().map(a => ({ label: a.label, pts: a.pts })), ...s.recent].slice(0, 8);
  return { state: { ...s, awarded, recent }, gained };
}

export const total = (s: RoadState): number => Object.values(s.awarded).reduce((t, n) => t + n, 0);

export function isOpen(s: RoadState, u: Unlock): boolean {
  if (s.graduated) return true;
  return total(s) >= STOPS.find(x => x.unlock === u)!.at;
}

/** The points a stop needs, or null when it is already open. */
export function lockedAt(s: RoadState, u: Unlock): number | null {
  return isOpen(s, u) ? null : STOPS.find(x => x.unlock === u)!.at;
}

export function nextStop(s: RoadState): { at: number; unlock: Unlock; label: string } | null {
  if (s.graduated) return null;
  const t = total(s);
  return STOPS.find(x => x.at > t) ?? null;
}

export const lessonUnlock = (id: number): Unlock | null => (id <= 6 ? null : id <= 12 ? 'lessons2' : 'star3');
export const lessonOpen = (s: RoadState, id: number) => { const u = lessonUnlock(id); return !u || isOpen(s, u); };

export function playerUnlock(id: string): Unlock | null {
  if (id === 'rita') return 'rita';
  const stars = personalityById(id).stars;
  return stars === 1 ? null : stars === 2 ? 'star2' : 'star3';
}
export const playerOpen = (s: RoadState, id: string) => { const u = playerUnlock(id); return !u || isOpen(s, u); };

/** Until the 'teaching' stop the coach and hints stay on, whatever saved options say. */
export function effectiveTeaching(o: { coach: boolean; hints: boolean }, s: RoadState): { coach: boolean; hints: boolean } {
  return isOpen(s, 'teaching') ? { coach: o.coach, hints: o.hints } : { coach: true, hints: true };
}

/** Credit for lessons finished and school levels passed or starred; the keys match what finishing them awards. */
export function creditAwards(lessonsDone: number[], school: { passed: string[]; stars: string[] }): Award[] {
  return [
    ...lessonsDone.map(id => ({ key: `lesson:${id}`, pts: LESSON_PTS, label: `Lesson ${id} finished` })),
    ...school.passed.map(k => ({ key: `school:${k}`, pts: SCHOOL_PASS_PTS, label: 'Scoring school level passed' })),
    ...school.stars.map(k => ({ key: `star:${k}`, pts: SCHOOL_STAR_PTS, label: 'Scoring school gold star' })),
  ];
}

/** After a game: if it was the placement game, 1st or 2nd graduates; either way the placement is over. */
export function placementResult(s: RoadState, g: GameState): RoadState {
  if (s.placementSeed === null || g.seed !== s.placementSeed) return s;
  const me = finalStandings(g).find(x => x.seat === 0);
  return { ...s, graduated: s.graduated || (!!me && me.place <= 2), placementSeed: null };
}

/** Stops passed on the way from one road to the next, for a "now unlocked" message. */
export function newlyReached(before: RoadState, after: RoadState): { at: number; unlock: Unlock; label: string }[] {
  if (before.graduated) return [];
  const a = total(before), b = total(after);
  return STOPS.filter(st => (st.at > a && st.at <= b) || (st.unlock === 'graduation' && after.graduated && a < st.at));
}

export type SafetyHelper = 'always' | 'hints' | 'off';

/** Whether the safe-tile markers show: always on before the 'teaching' stop, then as the player's Safe-tile helper says. */
/** `lessonPractice`: a lesson 1–12 practice hand, whose coach always explains a riichi with the markers, so they show then even when Off. */
export function safetyOn(o: { hints: boolean; coach: boolean; safetyHelper: SafetyHelper }, s: RoadState, riichiExplained: boolean, lessonPractice = false): boolean {
  if (!isOpen(s, 'teaching')) return true;
  if (o.safetyHelper === 'always') return true;
  if (o.safetyHelper === 'off') return lessonPractice && riichiExplained;
  return effectiveTeaching(o, s).hints || riichiExplained;
}

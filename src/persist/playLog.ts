import type { GameState } from '../engine/game';
import { EAST, type TileKind } from '../engine/tiles';
import { emptyCoach, MOMENT_IDS, type CoachState, type MomentId } from '../teach/coach';
import { kvGet, kvSet } from './save';

export interface HandRecord {
  at: number; ruleset: string; seatWind: TileKind; dealer: boolean;
  result: 'won' | 'dealt_in' | 'tsumo_against' | 'draw_ready' | 'draw_not_ready' | 'other';
  han?: number; points?: number; called: boolean; riichi: boolean;
  moments: { id: MomentId; good: boolean }[];
}
export interface LessonRecord { at: number; lesson: number; step: number | 'done' }
export interface PlayLog { version: 1; hands: HandRecord[]; lessons: LessonRecord[] }

export const LOG_CAP = 5000;
const LOG_KEY = 'riichi-log', COACH_KEY = 'riichi-coach';
/** Storage used by the log; swappable in tests. */
export const logIO = { get: kvGet, set: kvSet };

export function pushCapped<T>(list: T[], item: T, cap: number): T[] {
  const out = [...list, item];
  return out.length > cap ? out.slice(out.length - cap) : out;
}

export async function loadLog(): Promise<PlayLog> {
  const raw = await logIO.get(LOG_KEY).catch(() => null) as Partial<PlayLog> | null;
  if (!raw || raw.version !== 1 || !Array.isArray(raw.hands) || !Array.isArray(raw.lessons)) return { version: 1, hands: [], lessons: [] };
  return raw as PlayLog;
}
async function update(f: (l: PlayLog) => PlayLog): Promise<void> {
  try { await logIO.set(LOG_KEY, f(await loadLog())); } catch { /* the log never gets in the way of play */ }
}
export const appendHand = (r: HandRecord) => update(l => ({ ...l, hands: pushCapped(l.hands, r, LOG_CAP) }));
/** Records a finished hand without waiting: a slow or hanging storage never delays the result screen. */
export function recordHandInBackground(r: HandRecord): void { void appendHand(r); }
export const appendLesson = (r: LessonRecord) => update(l => ({ ...l, lessons: pushCapped(l.lessons, r, LOG_CAP) }));

/** What happened to you (seat 0) in the hand that just finished. */
export function handRecordFor(g: GameState, moments: { id: MomentId; good: boolean }[]): HandRecord {
  const r = g.round, res = r.result, me = r.players[0];
  let result: HandRecord['result'] = 'other';
  let han: number | undefined, points: number | undefined;
  if (res?.type === 'win') {
    const mine = res.wins.find(w => w.seat === 0);
    if (mine) {
      result = 'won';
      han = mine.score.han;
      points = res.payments.filter(p => p.to === 0 && p.from !== -1).reduce((a, p) => a + p.amount, 0);
    } else if (res.wins.some(w => w.from === 0)) result = 'dealt_in';
    else if (res.wins.some(w => w.from === null)) result = 'tsumo_against';
  } else if (res?.type === 'exhaustive') result = res.tenpai.includes(0) ? 'draw_ready' : 'draw_not_ready';
  return {
    at: Date.now(), ruleset: g.rules.id, seatWind: EAST + ((0 - g.dealer + 4) % 4), dealer: g.dealer === 0,
    result, ...(han !== undefined ? { han, points } : {}),
    called: me.melds.some(m => m.open), riichi: me.riichi !== 'none', moments,
  };
}

export async function loadCoach(): Promise<CoachState> {
  const raw = await logIO.get(COACH_KEY).catch(() => null) as Partial<CoachState> | null;
  const s = emptyCoach();
  if (raw && typeof raw === 'object') for (const id of MOMENT_IDS) {
    const c = raw[id];
    if (c && Number.isInteger(c.shown) && Number.isInteger(c.good)) s[id] = { shown: c.shown, good: c.good };
  }
  return s;
}
export async function saveCoach(s: CoachState): Promise<void> {
  try { await logIO.set(COACH_KEY, s); } catch { /* ignored */ }
}
export const resetCoach = () => saveCoach(emptyCoach());

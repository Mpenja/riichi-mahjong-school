import type { Award } from '../road/road';

/** What you've done with the daily puzzles: each day's first solve, kept as it was. */
export interface DayResult { correct: boolean; tries: number; hint: boolean; onTheDay: boolean; level?: 'beginner' | 'advanced' }
/** Today's tries and hint so far, kept so closing and reopening doesn't reset them; and the level it was first played at. */
export interface Attempt { tries: number; hint: boolean; level?: 'beginner' | 'advanced' }
export interface DailyState { v: 1; days: Record<string, DayResult>; attempts?: Record<string, Attempt> }
export const emptyDaily = (): DailyState => ({ v: 1, days: {} });

export const isSolved = (d: DailyState, date: string) => !!d.days[date]?.correct;

/** Local date as YYYY-MM-DD (the puzzle changes at your midnight). */
export function todayKey(now = new Date()): string {
  const z = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${z(now.getMonth() + 1)}-${z(now.getDate())}`;
}
const addDays = (date: string, n: number) => new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10) + n)).toISOString().slice(0, 10);

/** Record an answer for `date`, played on `today`. The first correct answer is kept; replays don't change it. */
export function recordAnswer(d: DailyState, date: string, today: string, a: { correct: boolean; tries: number; hint: boolean; level?: 'beginner' | 'advanced' }): DailyState {
  if (isSolved(d, date)) return d;
  if (!a.correct) return d;
  return { ...d, days: { ...d.days, [date]: { ...a, onTheDay: date === today } } };
}

export const attemptFor = (d: DailyState, date: string): Attempt => d.attempts?.[date] ?? { tries: 0, hint: false };
/** Add tries and hint use for `date`. Only one day is kept (older ones no longer matter); the first level sticks. */
export function noteAttempt(d: DailyState, date: string, a: Attempt): DailyState {
  const was = attemptFor(d, date);
  const next: Attempt = { tries: was.tries + a.tries, hint: was.hint || a.hint };
  const level = was.level ?? a.level;
  if (level) next.level = level;
  return { ...d, attempts: { [date]: next } };
}

/** Road points: only for today's puzzle, solved; 10 first try without the hint, otherwise 5. Keyed by date, so once a day. */
export function dailyAward(date: string, today: string, a: { correct: boolean; tries: number; hint: boolean }): Award | null {
  if (date !== today || !a.correct) return null;
  return { key: `daily:${date}`, pts: a.tries === 1 && !a.hint ? 10 : 5, label: 'Daily puzzle' };
}

/** Days in a row solved on the day itself, ending today (or yesterday, while today is still open). */
export function streak(d: DailyState, today: string): number {
  const onDay = (date: string) => !!d.days[date]?.correct && d.days[date].onTheDay;
  let day = onDay(today) ? today : addDays(today, -1), n = 0;
  while (onDay(day)) { n++; day = addDays(day, -1); }
  return n;
}

/** Today and the six days before it, newest first. */
export function lastDays(d: DailyState, today: string): { date: string; solved: boolean }[] {
  return Array.from({ length: 7 }, (_, i) => { const date = addDays(today, -i); return { date, solved: isSolved(d, date) }; });
}

/** Read saved data defensively: anything malformed is dropped rather than breaking the screen. */
export function normalizeDaily(x: unknown): DailyState {
  const o = x as Partial<DailyState> | null;
  if (!o || o.v !== 1 || typeof o.days !== 'object' || !o.days) return emptyDaily();
  const days: Record<string, DayResult> = {};
  for (const [k, r] of Object.entries(o.days)) if (/^\d{4}-\d\d-\d\d$/.test(k) && r && typeof (r as DayResult).correct === 'boolean') {
    const x = r as DayResult;
    days[k] = { correct: x.correct, tries: Number(x.tries) || 1, hint: !!x.hint, onTheDay: !!x.onTheDay, ...(x.level === 'beginner' || x.level === 'advanced' ? { level: x.level } : {}) };
  }
  const attempts: Record<string, Attempt> = {};
  for (const [k, a] of Object.entries((o.attempts ?? {}) as Record<string, Attempt>)) {
    if (/^\d{4}-\d\d-\d\d$/.test(k) && a && typeof a.tries === 'number' && typeof a.hint === 'boolean') attempts[k] = { tries: a.tries, hint: a.hint, ...(a.level === 'beginner' || a.level === 'advanced' ? { level: a.level } : {}) };
  }
  return { v: 1, days, attempts };
}

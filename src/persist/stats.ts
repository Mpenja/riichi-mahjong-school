import { kvGet, kvSet } from './save';
import { emptyStats, type StatsData } from '../stats/record';

const KEY = 'stats';

/** Saved stats; anything missing or malformed starts fresh. */
export async function loadStats(): Promise<StatsData> {
  const raw = await kvGet(KEY) as Partial<StatsData> | null;
  if (!raw || raw.v !== 1 || !Array.isArray(raw.hands) || !Array.isArray(raw.games) || typeof raw.since !== 'number') return emptyStats();
  const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object';
  // Drop anything garbled so one bad entry can't break the Stats page.
  const hands = raw.hands.filter(h => obj(h) && typeof h.gameId === 'string' && typeof h.result === 'string' && typeof h.scoreChange === 'number');
  const games = raw.games.filter(g => obj(g) && typeof g.id === 'string' && [1, 2, 3, 4].includes(g.place as number) && typeof g.score === 'number');
  return { v: 1, since: raw.since, hands, games };
}

/** Saves stats; a storage failure never blocks play. */
export async function saveStats(d: StatsData): Promise<void> {
  try { await kvSet(KEY, d); } catch { /* never blocks play */ }
}

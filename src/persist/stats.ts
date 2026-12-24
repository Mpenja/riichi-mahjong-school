import { kvGet, kvSet } from './save';
import { emptyStats, type StatsData } from '../stats/record';

const KEY = 'stats';

/** Saved stats; anything missing or malformed starts fresh. */
export async function loadStats(): Promise<StatsData> {
  const raw = await kvGet(KEY) as Partial<StatsData> | null;
  if (!raw || raw.v !== 1 || !Array.isArray(raw.hands) || !Array.isArray(raw.games) || typeof raw.since !== 'number') return emptyStats();
  return { v: 1, since: raw.since, hands: raw.hands, games: raw.games };
}

/** Saves stats; a storage failure never blocks play. */
export async function saveStats(d: StatsData): Promise<void> {
  try { await kvSet(KEY, d); } catch { /* never blocks play */ }
}

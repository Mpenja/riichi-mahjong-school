import { kvGet, kvSet } from './save';
import { emptyRoad, type RoadState } from '../road/road';

const KEY = 'road';

/** The saved road; anything missing or malformed comes back as a fresh road (bad entries are dropped). */
export async function loadRoad(): Promise<RoadState> {
  const raw = await kvGet(KEY) as Partial<RoadState> | null;
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return emptyRoad();
  const awarded: Record<string, number> = {};
  if (raw.awarded && typeof raw.awarded === 'object') for (const [k, n] of Object.entries(raw.awarded)) if (typeof n === 'number' && Number.isFinite(n)) awarded[k] = n;
  const recent = Array.isArray(raw.recent) ? raw.recent.filter(r => r && typeof r.label === 'string' && typeof r.pts === 'number').slice(0, 8) : [];
  return { v: 1, awarded, recent, graduated: raw.graduated === true, placementSeed: typeof raw.placementSeed === 'number' ? raw.placementSeed : null };
}

/** Saves the road; a storage failure never blocks play. */
export async function saveRoad(s: RoadState): Promise<void> {
  try { await kvSet(KEY, s); } catch { /* never blocks play */ }
}

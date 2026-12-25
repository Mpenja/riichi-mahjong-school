import { kvGet, kvSet } from './save';
import { normalizeDaily, type DailyState } from '../daily/progress';

const KEY = 'daily';
/** Saved daily-puzzle results; anything missing or malformed starts fresh. */
export async function loadDaily(): Promise<DailyState> { return normalizeDaily(await kvGet(KEY)); }
/** Saves them; a storage failure never blocks play. */
export async function saveDaily(d: DailyState): Promise<void> { try { await kvSet(KEY, d); } catch { /* never blocks play */ } }

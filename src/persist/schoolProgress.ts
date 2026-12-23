import { LEVEL_KEYS, emptyProgress, type LevelKey, type SchoolProgress } from '../school/levels';
import { kvGet, kvSet } from './save';

const KEY = 'riichi-school';
const clean = (raw: unknown): LevelKey[] => Array.isArray(raw) ? LEVEL_KEYS.filter(k => raw.includes(k)) : [];

/** Scoring school progress: levels passed and stars earned. Tolerates anything stored. */
export async function loadSchoolProgress(): Promise<SchoolProgress> {
  try {
    const raw = await kvGet(KEY) as { passed?: unknown; stars?: unknown } | undefined;
    if (!raw || typeof raw !== 'object') return emptyProgress();
    return { passed: clean(raw.passed), stars: clean(raw.stars) };
  } catch { return emptyProgress(); }
}

export async function saveSchoolProgress(p: SchoolProgress): Promise<void> {
  try { await kvSet(KEY, p); } catch { /* never blocks play */ }
}

import { appendLesson } from './playLog';
import { kvGet, kvSet } from './save';

const KEY = 'riichi-lessons';

/** Lesson ids you have finished, in order. */
export async function loadLessonProgress(): Promise<number[]> {
  const raw = await kvGet(KEY);
  return Array.isArray(raw) ? raw.filter((n): n is number => Number.isInteger(n)).sort((a, b) => a - b) : [];
}

export async function markLessonDone(id: number): Promise<void> {
  const done = await loadLessonProgress();
  if (!done.includes(id)) { try { await kvSet(KEY, [...done, id].sort((a, b) => a - b)); } catch { /* never blocks play */ } }
  await appendLesson({ at: Date.now(), lesson: id, step: 'done' });
}

import 'fake-indexeddb/auto';
import { loadLessonProgress, markLessonDone } from '../../src/persist/lessonProgress';

test('lesson progress starts empty, records finished lessons once, in order', async () => {
  expect(await loadLessonProgress()).toEqual([]);
  await markLessonDone(2);
  await markLessonDone(1);
  await markLessonDone(2);
  expect(await loadLessonProgress()).toEqual([1, 2]);
});

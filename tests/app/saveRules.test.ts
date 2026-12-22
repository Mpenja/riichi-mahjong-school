import { clearSaveWhenGameEnds } from '../../src/app/saveRules';

test('a finished game clears the save, but a lesson\'s game never does', () => {
  expect(clearSaveWhenGameEnds({ inLesson: false })).toBe(true);
  expect(clearSaveWhenGameEnds({ inLesson: true })).toBe(false);
});

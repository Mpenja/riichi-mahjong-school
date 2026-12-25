import { emptyDaily, recordAnswer, streak, dailyAward, lastDays, isSolved, normalizeDaily } from '../../src/daily/progress';

test('a first-try answer without the hint earns 10 road points on the day; with the hint or a second try 5; practice days nothing', () => {
  expect(dailyAward('2027-01-05', '2027-01-05', { correct: true, tries: 1, hint: false })).toEqual({ key: 'daily:2027-01-05', pts: 10, label: 'Daily puzzle' });
  expect(dailyAward('2027-01-05', '2027-01-05', { correct: true, tries: 1, hint: true })?.pts).toBe(5);
  expect(dailyAward('2027-01-05', '2027-01-05', { correct: true, tries: 2, hint: false })?.pts).toBe(5);
  expect(dailyAward('2027-01-04', '2027-01-05', { correct: true, tries: 1, hint: false })).toBeNull();
  expect(dailyAward('2027-01-05', '2027-01-05', { correct: false, tries: 1, hint: false })).toBeNull();
});

test('the result is kept from the first time a day is solved; later replays do not change it', () => {
  let d = recordAnswer(emptyDaily(), '2027-01-05', '2027-01-05', { correct: false, tries: 1, hint: false });
  expect(isSolved(d, '2027-01-05')).toBe(false);
  d = recordAnswer(d, '2027-01-05', '2027-01-05', { correct: true, tries: 2, hint: false });
  expect(d.days['2027-01-05']).toEqual({ correct: true, tries: 2, hint: false, onTheDay: true });
  d = recordAnswer(d, '2027-01-05', '2027-01-06', { correct: true, tries: 1, hint: false });
  expect(d.days['2027-01-05']).toEqual({ correct: true, tries: 2, hint: false, onTheDay: true });
});

test('streak: days in a row solved on the day itself, counting back from today (or yesterday if today is still open)', () => {
  let d = emptyDaily();
  for (const day of ['2027-01-02', '2027-01-03', '2027-01-04']) d = recordAnswer(d, day, day, { correct: true, tries: 1, hint: false });
  expect(streak(d, '2027-01-04')).toBe(3);
  expect(streak(d, '2027-01-05')).toBe(3);                 // today not done yet: the streak still stands
  expect(streak(d, '2027-01-06')).toBe(0);                 // a day was missed
  d = recordAnswer(d, '2027-01-05', '2027-01-06', { correct: true, tries: 1, hint: false });   // made up late: practice
  expect(streak(d, '2027-01-06')).toBe(0);
});

test('the last 7 days, newest first, each with its result', () => {
  const d = recordAnswer(emptyDaily(), '2027-01-03', '2027-01-03', { correct: true, tries: 1, hint: false });
  const days = lastDays(d, '2027-01-05');
  expect(days.map(x => x.date)).toEqual(['2027-01-05', '2027-01-04', '2027-01-03', '2027-01-02', '2027-01-01', '2026-12-31', '2026-12-30']);
  expect(days.find(x => x.date === '2027-01-03')!.solved).toBe(true);
});

test('saved data that is garbled is dropped, not trusted', async () => {
  const { normalizeDaily } = await import('../../src/daily/progress');
  expect(normalizeDaily(null)).toEqual(emptyDaily());
  expect(normalizeDaily({ v: 1, days: { 'nope': { correct: true }, '2027-01-01': { correct: true, tries: 1, hint: false, onTheDay: true } } }).days).toEqual({ '2027-01-01': { correct: true, tries: 1, hint: false, onTheDay: true } });
});

test('final review: tries and hint use are kept per day, so closing and reopening cannot turn 5 points into 10', async () => {
  const { noteAttempt, attemptFor } = await import('../../src/daily/progress');
  let d = noteAttempt(emptyDaily(), '2027-01-05', { tries: 1, hint: false, level: 'beginner' });
  d = noteAttempt(d, '2027-01-05', { tries: 0, hint: true });
  expect(attemptFor(d, '2027-01-05')).toEqual({ tries: 1, hint: true, level: 'beginner' });
  // the level a day was first played at sticks, so crossing 800 points mid-day can't swap the puzzle
  d = noteAttempt(d, '2027-01-05', { tries: 0, hint: false, level: 'advanced' });
  expect(attemptFor(d, '2027-01-05').level).toBe('beginner');
});

test('review: the level a day was solved at is kept with the result', () => {
  const d = recordAnswer(emptyDaily(), '2027-01-04', '2027-01-04', { correct: true, tries: 1, hint: false, level: 'beginner' });
  expect(d.days['2027-01-04'].level).toBe('beginner');
  expect(normalizeDaily(JSON.parse(JSON.stringify(d))).days['2027-01-04'].level).toBe('beginner');
});

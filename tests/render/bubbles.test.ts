import { winPauseMs } from '../../src/render/bubbles';
test('a win line holds the result screen back long enough to read it', () => {
  expect(winPauseMs([{ e: 'win' }], true)).toBeGreaterThanOrEqual(1500);
  expect(winPauseMs([{ e: 'dealtIn' }], true)).toBeGreaterThanOrEqual(1500);
  expect(winPauseMs([{ e: 'riichi' }], true)).toBe(0);
  expect(winPauseMs([{ e: 'win' }], false)).toBe(0);
});

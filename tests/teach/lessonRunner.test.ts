import { advance, stepAccepts, type Lesson, type LessonStep } from '../../src/teach/lessons/types';
import { parseKinds } from '../../src/engine/tiles';

const k = (s: string) => parseKinds(s)[0];
const tapStep: LessonStep = { text: 'Tap the dragon.', expect: { kind: 'tapTile', tileKinds: [k('5z'), k('6z'), k('7z')] }, wrongHint: 'Dragons have no numbers.' };
const ronStep: LessonStep = { text: 'Win it!', expect: { kind: 'action', type: 'ron' } };
const lesson: Lesson = { id: 9, title: 'Test', steps: [tapStep, ronStep, { text: 'Done', expect: { kind: 'next' } }], practice: true };

test('stepAccepts tile kinds and action types', () => {
  expect(stepAccepts(tapStep, { tileKind: k('6z') })).toBe(true);
  expect(stepAccepts(tapStep, { tileKind: k('1m') })).toBe(false);
  expect(stepAccepts(ronStep, { action: { type: 'ron' } })).toBe(true);
  expect(stepAccepts(ronStep, { action: { type: 'pass' } })).toBe(false);
  expect(stepAccepts({ text: 'x', expect: { kind: 'next' } }, { next: true })).toBe(true);
  expect(stepAccepts({ text: 'x' }, { next: true })).toBe(true); // no expect means Next
});

test('wrong action gives hint and keeps the step', () => {
  expect(advance(lesson, 0, { tileKind: k('1m') })).toEqual({ index: 0, hint: 'Dragons have no numbers.' });
  expect(advance(lesson, 1, { action: { type: 'pass' } })).toEqual({ index: 1, hint: 'Not quite. Try again.' });
  expect(advance(lesson, 0, { tileKind: k('7z') })).toEqual({ index: 1, hint: null });
  expect(advance(lesson, 2, { next: true })).toEqual({ index: 3, hint: null }); // past the last step: practice hand next
});

test('an action step can require riichi', () => {
  const step: LessonStep = { text: 'x', expect: { kind: 'action', type: 'discard', riichi: true } };
  expect(stepAccepts(step, { action: { type: 'discard', tileId: 1 } })).toBe(false);
  expect(stepAccepts(step, { action: { type: 'discard', tileId: 1, riichi: true } })).toBe(true);
});

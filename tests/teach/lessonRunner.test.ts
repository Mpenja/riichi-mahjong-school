import { advance, stepAccepts, type Lesson, type LessonStep } from '../../src/teach/lessons/types';
import { parseKinds } from '../../src/engine/tiles';

const k = (s: string) => parseKinds(s)[0];
const tapStep: LessonStep = { text: 'Tap the dragon.', expect: { kind: 'tapTile', tileKinds: [k('5z'), k('6z'), k('7z')] }, wrongHint: 'Dragons have no numbers.' };
const ronStep: LessonStep = { text: 'Win it!', expect: { kind: 'action', type: 'ron' } };
const lesson: Lesson = { id: 9, title: 'Test', steps: [tapStep, ronStep, { text: 'Done', expect: { kind: 'next' } }], practice: 'hand' };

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

import { dealFor, playScript } from '../../src/app/lessonRunner';
import { HOUSE_DEFAULT } from '../../src/app/settings';
import type { PlayerSlot } from '../../src/engine/game';
const P4: PlayerSlot[] = [{ seat: 0, kind: 'human' }, ...[1, 2, 3].map(s => ({ seat: s as 1 | 2 | 3, kind: 'bot' as const, botId: 'enzo' }))];

test('playScript discards a named or drawn tile and passes others\' calls', () => {
  const g = dealFor({ dealer: 0, spec: { hands: ['123m456p789s1z2z3z4z', '111m555m111p999p5m', '666m777m888m22p34p', '222s333s444s678s8p'], live: '5z6z7z9s' } }, HOUSE_DEFAULT, P4);
  let r = playScript(g.round, [{ seat: 0, discard: '1z' }, { seat: 1, discard: 'drawn' }]);
  expect(r.players[0].discards.map(d => d.tile.kind)).toEqual(parseKinds('1z'));
  expect(r.players[1].discards.map(d => d.tile.kind)).toEqual(parseKinds('6z')); // seat 1 drew the 6z
  r = playScript(r, [{ seat: 2, discard: 'drawn', riichi: false }]);
  expect(r.awaiting).toMatchObject({ kind: 'turn', seat: 3 });
});

test('playScript throws on a tile the seat doesn\'t hold', () => {
  const g = dealFor({ dealer: 0, spec: { hands: ['123m456p789s1z2z3z4z', '111m555m111p999p5m', '666m777m888m22p34p', '222s333s444s678s8p'], live: '5z6z7z9s' } }, HOUSE_DEFAULT, P4);
  expect(() => playScript(g.round, [{ seat: 0, discard: '9m' }])).toThrow();
});

describe('advanced lessons', () => {
  test('lessons 13+ unlock at the ★★★ stop (800)', async () => {
    const { lessonOpen, emptyRoad } = await import('../../src/road/road');
    const at = (n: number) => ({ ...emptyRoad(), awarded: { x: n } });
    expect(lessonOpen(at(799), 13)).toBe(false);
    expect(lessonOpen(at(800), 13)).toBe(true);
    expect(lessonOpen(at(800), 18)).toBe(true);
    expect(lessonOpen({ ...emptyRoad(), graduated: true }, 16)).toBe(true);
  });
  test('hideSafety turns the markers off; lesson 10 still shows them', async () => {
    const { lessonSafety } = await import('../../src/app/lessonRunner');
    const { LESSONS } = await import('../../src/teach/lessons/content');
    expect(lessonSafety(LESSONS.find(l => l.id === 10)!)).toBe(true);
    expect(lessonSafety({ id: 13, title: 'x', steps: [], practice: 'hand', hideSafety: true })).toBe(false);
  });
  test('a lastHand practice starts on East 4 with you 2nd, 2,000 behind', async () => {
    const { lastHandGame } = await import('../../src/app/lessonRunner');
    const { finalStandings } = await import('../../src/engine/game');
    const { WRC } = await import('../../src/engine/rules');
    const players = [{ seat: 0 as const, kind: 'human' as const }, ...[1, 2, 3].map(s => ({ seat: s as 1 | 2 | 3, kind: 'bot' as const, botId: 'lorenzo' }))];
    const g = lastHandGame(WRC, 9, players);
    expect(g.rules.rounds).toBe(1);
    expect(g.roundNumber).toBe(4);
    expect(g.round.roundNumber).toBe(4);
    expect(g.dealer).toBe(((g.firstDealer + 3) % 4));
    const first = Math.max(...g.scores);
    expect(first - g.scores[0]).toBe(2000);
    expect(g.scores.filter(s => s > g.scores[0])).toHaveLength(1);
    expect(g.scores.reduce((a, b) => a + b, 0)).toBe(4 * WRC.startingPoints);
    expect(g.round.scores).toEqual(g.scores);
    expect(finalStandings({ ...g, over: true }).find(s => s.seat === 0)!.place).toBe(2);
  });
});

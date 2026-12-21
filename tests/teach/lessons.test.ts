import { readFileSync, writeFileSync } from 'node:fs';
import { legalActions } from '../../src/engine/round';
import { parseKinds } from '../../src/engine/tiles';
import { HOUSE_DEFAULT } from '../../src/app/settings';
import { dealFor } from '../../src/app/lessonRunner';
import { LESSONS, lessonsMarkdown } from '../../src/teach/lessons/content';
import type { GameState, PlayerSlot } from '../../src/engine/game';

const players: PlayerSlot[] = [{ seat: 0, kind: 'human' }, ...[1, 2, 3].map(s => ({ seat: s as 1 | 2 | 3, kind: 'bot' as const, botId: 'enzo' }))];
const sentences = (s: string) => s.split(/(?<=[.!?])\s+/).filter(x => x.trim()).length;

/** Each step with the table as it stands at that step. */
function walk(id: number) {
  const lesson = LESSONS.find(l => l.id === id)!;
  let g: GameState | null = null;
  return lesson.steps.map(step => { if (step.deal) g = dealFor(step.deal, HOUSE_DEFAULT, players); return { step, g: g! }; });
}

test('six lessons with ids 1-6', () => {
  expect(LESSONS.map(l => l.id)).toEqual([1, 2, 3, 4, 5, 6]);
  expect(LESSONS[5].title).toBe('Winning needs a yaku');
});

test('every deal builds without using a tile more than 4 times, and the first step has one', () => {
  for (const l of LESSONS) {
    expect(l.steps[0].deal, `lesson ${l.id}`).toBeDefined();
    for (const s of l.steps) if (s.deal) expect(() => dealFor(s.deal!, HOUSE_DEFAULT, players), `lesson ${l.id}: ${s.text}`).not.toThrow();
  }
});

test('every tapTile step can be answered from that step\'s hand', () => {
  for (const l of LESSONS) for (const { step, g } of walk(l.id)) {
    if (step.expect?.kind !== 'tapTile') continue;
    const kinds = new Set(g.round.players[0].hand.map(t => t.kind));
    expect(step.expect.tileKinds.some(k => kinds.has(k)), `lesson ${l.id}: ${step.text}`).toBe(true);
    expect(legalActions(g.round, 0).some(a => a.type === 'discard'), `lesson ${l.id}: it must be your turn`).toBe(true);
  }
});

test('every action step\'s action is legal at that step', () => {
  for (const l of LESSONS) for (const { step, g } of walk(l.id)) {
    const e = step.expect;
    if (e?.kind !== 'action') continue;
    const legal = legalActions(g.round, 0);
    expect(legal.some(a => a.type === e.type && (!e.riichi || (a.type === 'discard' && a.riichi))), `lesson ${l.id}: ${step.text}`).toBe(true);
  }
});

test('lesson 6 shows a complete hand where ron is not legal, then one where it is', () => {
  const steps = walk(6);
  const blocked = steps.find(({ step, g }) => !step.expect && step.deal && g.round.awaiting.kind === 'claims');
  expect(blocked).toBeDefined();
  expect(legalActions(blocked!.g.round, 0).some(a => a.type === 'ron')).toBe(false);
  const ron = steps.find(({ step }) => step.expect?.kind === 'action' && step.expect.type === 'ron');
  expect(legalActions(ron!.g.round, 0).some(a => a.type === 'ron')).toBe(true);
  expect(steps.some(({ step }) => step.expect?.kind === 'action' && step.expect.riichi)).toBe(true);
  expect(steps.some(({ step }) => step.expect?.kind === 'action' && step.expect.type === 'pon')).toBe(true);
});

test('every step text is at most three sentences', () => {
  for (const l of LESSONS) for (const s of l.steps) expect(sentences(s.text), `lesson ${l.id}: ${s.text}`).toBeLessThanOrEqual(3);
});

test('docs/teaching/lessons-1-6.md is up to date', () => {
  const path = 'docs/teaching/lessons-1-6.md';
  if (process.env.UPDATE_DOCS) writeFileSync(path, lessonsMarkdown());
  expect(readFileSync(path, 'utf8')).toBe(lessonsMarkdown());
});
void parseKinds;

import { readFileSync, writeFileSync } from 'node:fs';
import { legalActions } from '../../src/engine/round';
import { parseKinds } from '../../src/engine/tiles';
import { HOUSE_DEFAULT } from '../../src/app/settings';
import { dealFor, playScript } from '../../src/app/lessonRunner';
import { applyAction, viewFor, type Action } from '../../src/engine/round';
import { genbutsuKinds, sujiKinds } from '../../src/teach/safety';
import { LESSONS, lessonsMarkdown } from '../../src/teach/lessons/content';
import type { GameState, PlayerSlot } from '../../src/engine/game';

const players: PlayerSlot[] = [{ seat: 0, kind: 'human' }, ...[1, 2, 3].map(s => ({ seat: s as 1 | 2 | 3, kind: 'bot' as const, botId: 'enzo' }))];
const sentences = (s: string) => s.split(/(?<=[.!?])\s+/).filter(x => x.trim()).length;

/** Each step with the table as it stands at that step, applying the expected action the way the runner does. */
function walk(id: number) {
  const lesson = LESSONS.find(l => l.id === id)!;
  let g: GameState | null = null;
  return lesson.steps.map(step => {
    if (step.deal) g = dealFor(step.deal, HOUSE_DEFAULT, players);
    if (step.play) g = { ...g!, round: playScript(g!.round, step.play) };
    const here = { step, g: g! };
    const e = step.expect;
    if (e?.kind === 'action') {
      const a = legalActions(g!.round, 0).find(x => x.type === e.type && (!e.riichi || (x.type === 'discard' && x.riichi))) as Action;
      if (a) g = { ...g!, round: applyAction(g!.round, 0, a).state };
    }
    return here;
  });
}

test('twelve lessons with ids 1-12', () => {
  expect(LESSONS.map(l => l.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  expect(LESSONS[5].title).toBe('Winning needs a yaku');
  expect(LESSONS.slice(6).map(l => l.title)).toEqual(['Riichi', 'Calling tiles', 'Furiten', 'Defense', 'Dora and scoring', 'Your first game']);
});

test('every play script is legal', () => {
  for (const l of LESSONS) expect(() => walk(l.id), `lesson ${l.id}`).not.toThrow();
});

const resultAfter = (id: number, type: Action['type']) => {
  const steps = walk(id);
  const i = steps.findIndex(({ step }) => step.expect?.kind === 'action' && step.expect.type === type);
  const next = steps[i + 1]?.g ?? null;
  return { at: steps[i], next };
};

test('lesson 7: after riichi the next draw wins by tsumo with ippatsu, and a locked hand can only throw its draw', () => {
  const steps = walk(7);
  const tsumo = steps.find(({ step }) => step.expect?.kind === 'action' && step.expect.type === 'tsumo')!;
  const won = applyAction(tsumo.g.round, 0, { type: 'tsumo' }).state.result!;
  expect(won.type).toBe('win');
  const ids = won.type === 'win' ? won.wins[0].score.yaku.map(y => y.id) : [];
  expect(ids).toEqual(expect.arrayContaining(['riichi', 'ippatsu', 'menzen_tsumo']));
  expect(won.type === 'win' && won.uraIndicators?.length).toBeTruthy();
  const locked = steps.find(({ step }) => step.title?.includes('locked'))!;
  const discards = legalActions(locked.g.round, 0).filter(a => a.type === 'discard');
  expect(discards).toHaveLength(1);
  expect(discards[0]).toMatchObject({ tileId: locked.g.round.players[0].justDrew!.id });
});

test('lesson 8: a chi from the left is legal and an open half flush scores 2 han', () => {
  expect(resultAfter(8, 'chi').at).toBeDefined();
  expect(resultAfter(8, 'pon').at).toBeDefined();
  const ron = resultAfter(8, 'ron').at;
  const res = applyAction(ron.g.round, 0, { type: 'ron' }).state.result!;
  expect(res.type === 'win' && res.wins[0].score.yaku.find(y => y.id === 'honitsu')?.han).toBe(2);
});

test('lesson 9: own-discard furiten blocks ron but not tsumo; then temporary furiten blocks ron', () => {
  const steps = walk(9);
  const first = steps[0].g.round;
  expect(first.players[1].discards.length).toBe(1);
  expect(first.awaiting.kind === 'claims' && first.awaiting.seats.includes(0)).toBe(false); // the winning tile went by
  expect(steps.some(({ step }) => step.expect?.kind === 'action' && step.expect.type === 'tsumo')).toBe(true);
  const skip = steps.findIndex(({ step }) => step.expect?.kind === 'action' && step.expect.type === 'pass');
  expect(legalActions(steps[skip].g.round, 0).some(a => a.type === 'ron')).toBe(true);
  const after = steps[skip + 1].g.round;
  expect(after.awaiting.kind === 'claims' && after.awaiting.seats.includes(0)).toBe(false);
  expect(after.players[2].discards.length).toBe(1);
});

test('lesson 10: the genbutsu and suji tap steps only accept tiles with those markers', () => {
  const steps = walk(10);
  const g = steps.find(({ step }) => step.title?.includes('現物'))!;
  const s = steps.find(({ step }) => step.title?.includes('筋'))!;
  const v = viewFor(g.g.round, 0);
  const riichiSeat = v.players.findIndex(p => p.riichi !== 'none') as 1 | 2 | 3;
  expect(riichiSeat).toBeGreaterThan(0);
  const gk = genbutsuKinds(v, riichiSeat), sk = sujiKinds(v, riichiSeat);
  if (g.step.expect?.kind !== 'tapTile' || s.step.expect?.kind !== 'tapTile') throw new Error('tap steps expected');
  expect(g.step.expect.tileKinds.every(k => gk.has(k))).toBe(true);
  expect(s.step.expect.tileKinds.every(k => sk.has(k))).toBe(true);
  const hand = new Set(v.hand.map(t => t.kind));
  expect(g.step.expect.tileKinds.some(k => hand.has(k)) && s.step.expect.tileKinds.some(k => hand.has(k))).toBe(true);
});

test('lesson 11 ends a hand with a mangan', () => {
  const ron = resultAfter(11, 'ron').at;
  const res = applyAction(ron.g.round, 0, { type: 'ron' }).state.result!;
  expect(res.type === 'win' && res.wins[0].score.limit).toBe('mangan');
});

test('lesson 12 practice is an East-only game; the others are one hand', () => {
  expect(LESSONS.find(l => l.id === 12)!.practice).toBe('eastGame');
  expect(LESSONS.filter(l => l.id < 12).every(l => l.practice === 'hand')).toBe(true);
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

test('docs/teaching/lessons.md is up to date', () => {
  const path = 'docs/teaching/lessons.md';
  if (process.env.UPDATE_DOCS) writeFileSync(path, lessonsMarkdown());
  expect(readFileSync(path, 'utf8')).toBe(lessonsMarkdown());
});
void parseKinds;

const stepText = (id: number, title: string) => LESSONS.find(l => l.id === id)!.steps.find(s => s.title?.includes(title))!.text;
test('lesson facts a beginner could be misled by (final review)', () => {
  const kabe = stepText(10, 'Kabe');
  expect(kabe).toMatch(/7-8/);
  expect(kabe).not.toMatch(/8-9/);
  expect(stepText(10, 'Folding')).not.toMatch(/loses nothing/);
  expect(stepText(10, 'Folding')).toMatch(/self-draw|draw/);
  expect(stepText(11, 'Mangan')).toMatch(/12,000/);
  expect(stepText(9, 'Temporary')).toMatch(/riichi/);
});
test('lesson 8\'s open half flush scores exactly what the card says', () => {
  const steps = walk(8);
  const ron = steps.find(({ step }) => step.expect?.kind === 'action' && step.expect.type === 'ron')!;
  const res = applyAction(ron.g.round, 0, { type: 'ron' }).state.result!;
  const han = res.type === 'win' ? res.wins[0].score.yaku.reduce((a, y) => a + y.han, 0) : 0;
  expect(ron.step.text).toMatch(new RegExp(`${han} han`));
  expect(res.type === 'win' && res.wins[0].score.yaku.map(y => y.id)).not.toContain('ittsu');
});

test('lesson 7 explains that riichi sticks stay on the table when nobody wins, for the next winner', () => {
  const l7 = LESSONS.find(l => l.id === 7)!;
  const step = l7.steps.find(s => s.title?.includes('供託'))!;
  expect(step).toBeDefined();
  expect(step.text).toMatch(/nobody wins/);
  expect(step.text).toMatch(/stay on the table/);
  expect(step.text).toMatch(/next player to win/);
  expect(l7.steps.indexOf(step)).toBeLessThan(l7.steps.length - 1); // before the closing "When to riichi"
});
test('lesson 10 ends by pointing to the Safe-tile helper', async () => {
  const { LESSONS } = await import('../../src/teach/lessons/content');
  const ten = LESSONS.find(l => l.id === 10)!;
  expect(ten.steps[ten.steps.length - 1].text).toMatch(/Options.*Safe-tile helper/);
});

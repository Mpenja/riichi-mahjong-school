import { readFileSync, writeFileSync } from 'node:fs';
import { HOUSE_DEFAULT } from '../../src/app/settings';
import { dealFor, playScript } from '../../src/app/lessonRunner';
import { applyAction, legalActions, type Action, type RoundState } from '../../src/engine/round';
import { acceptance, shanten } from '../../src/engine/shanten';
import { parseKinds, type TileKind } from '../../src/engine/tiles';
import { ADVANCED_LESSONS, advancedLessonsMarkdown } from '../../src/teach/lessons/advanced';
import type { GameState, PlayerSlot } from '../../src/engine/game';

const players: PlayerSlot[] = [{ seat: 0, kind: 'human' }, ...[1, 2, 3].map(s => ({ seat: s as 1 | 2 | 3, kind: 'bot' as const, botId: 'enzo' }))];
const sentences = (s: string) => s.split(/(?<=[.!?])\s+/).filter(x => x.trim()).length;
const K = (s: string) => parseKinds(s);

function walk(id: number) {
  const lesson = ADVANCED_LESSONS.find(l => l.id === id)!;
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
const handAfter = (r: RoundState, k: TileKind) => { const h = r.players[0].hand.map(t => t.kind); h.splice(h.indexOf(k), 1); return h; };
const puzzles = (id: number) => walk(id).filter(({ step }) => step.expect?.kind === 'tapTile');
const isPuzzle = (s: { expect?: { kind: string } }) => !!s.expect && s.expect.kind !== 'next';
const accepted = (id: number) => puzzles(id).map(({ step }) => (step.expect as { tileKinds: TileKind[] }).tileKinds);

/** Every tile you can see: your hand, every discard, every called set and the dora indicators. */
function visible(r: RoundState): number[] {
  const v = new Array(34).fill(0);
  for (const t of r.players[0].hand) v[t.kind]++;
  for (const p of r.players) { for (const d of p.discards) if (!d.called) v[d.tile.kind]++; for (const m of p.melds) for (const k of m.kinds) v[k]++; }
  for (const t of r.wall.doraIndicators) v[t.kind]++;
  return v;
}
/** The discards that leave the fewest steps to ready and, among those, the most live tiles that help. */
function bestShapeDiscards(r: RoundState): TileKind[] {
  const hand = r.players[0].hand.map(t => t.kind);
  const v = visible(r);
  const options = [...new Set(hand)].map(k => {
    const rest = [...hand]; rest.splice(rest.indexOf(k), 1);
    return { k, sh: shanten(rest, 0), live: acceptance(rest, 0, v).reduce((n, a) => n + a.remaining, 0) };
  });
  const best = Math.min(...options.map(o => o.sh));
  const top = Math.max(...options.filter(o => o.sh === best).map(o => o.live));
  return options.filter(o => o.sh === best && o.live === top).map(o => o.k).sort((a, b) => a - b);
}

test('lessons 13–18 exist in order with the spec titles', () => {
  expect(ADVANCED_LESSONS.map(l => [l.id, l.title])).toEqual([[13, 'Reading the discards'], [14, 'Push or fold'], [15, 'Better shapes'],
    [16, 'Riichi or stay quiet'], [17, 'Calling well'], [18, 'The last hand']]);
  expect(ADVANCED_LESSONS.slice(3).map(l => l.opponents)).toEqual([
    ['eleonora', 'francesca', 'salvatore'], ['bianca', 'martina', 'lorenzo'], ['salvatore', 'gianluigi', 'lorenzo']]);
  expect(ADVANCED_LESSONS.map(l => l.practice)).toEqual(['hand', 'hand', 'hand', 'hand', 'hand', 'lastHand']);
});

test('lessons 13–15 exist with the spec titles, the ★★★ settings and their practice tables', () => {
  expect(ADVANCED_LESSONS.slice(0, 3).map(l => [l.id, l.title])).toEqual([[13, 'Reading the discards'], [14, 'Push or fold'], [15, 'Better shapes']]);
  for (const l of ADVANCED_LESSONS) { expect(l.advanced).toBe(true); expect(l.hideSafety).toBe(true); }
  expect(ADVANCED_LESSONS.slice(0, 3).map(l => l.opponents)).toEqual([
    ['eleonora', 'salvatore', 'lorenzo'], ['parigi', 'francesca', 'lorenzo'], ['bianca', 'lorenzo', 'francesca']]);
});

test('every advanced deal is legal and every script plays', () => {
  for (const l of ADVANCED_LESSONS) {
    expect(l.steps[0].deal, `lesson ${l.id}`).toBeDefined();
    expect(() => walk(l.id), `lesson ${l.id}`).not.toThrow();
    for (const { step, g } of walk(l.id)) {
      if (!step.deal) continue;
      const counts = new Array(34).fill(0);
      for (const p of g.round.players) { for (const t of [...p.hand, ...p.discards.filter(d => !d.called).map(d => d.tile)]) counts[t.kind]++; for (const m of p.melds) for (const k of m.kinds) counts[k]++; }
      for (const t of [...g.round.wall.live, ...g.round.wall.dead]) counts[t.kind]++;
      expect(counts.every(n => n === 4), `lesson ${l.id}: ${step.text}`).toBe(true);
    }
  }
});

test('cards are short: 6–8 cards, 2–3 puzzles, at most three sentences each', () => {
  for (const l of ADVANCED_LESSONS) {
    expect(l.steps.length, `lesson ${l.id}`).toBeGreaterThanOrEqual(6);
    expect(l.steps.length, `lesson ${l.id}`).toBeLessThanOrEqual(8);
    const n = l.steps.filter(isPuzzle).length;
    expect(n, `lesson ${l.id} puzzles`).toBeGreaterThanOrEqual(2);
    expect(n, `lesson ${l.id} puzzles`).toBeLessThanOrEqual(3);
    for (const s of l.steps) expect(sentences(s.text), `lesson ${l.id}: ${s.text}`).toBeLessThanOrEqual(3);
  }
});

test('every puzzle is your turn, its answer is in your hand, it has a hint, and no puzzle answer gets lit up', () => {
  for (const l of ADVANCED_LESSONS) for (const { step, g } of walk(l.id)) {
    if (step.expect?.kind !== 'tapTile') continue;
    expect(legalActions(g.round, 0).some(a => a.type === 'discard'), `lesson ${l.id}: ${step.text}`).toBe(true);
    for (const [seat, p] of g.round.players.entries()) expect(p.hand.length + p.melds.length * 3, `lesson ${l.id} seat ${seat}: ${step.text}`).toBe(seat === 0 ? 14 : 13);
    const kinds = new Set(g.round.players[0].hand.map(t => t.kind));
    expect(step.expect.tileKinds.every(k => kinds.has(k)), `lesson ${l.id}: ${step.text}`).toBe(true);
    expect(step.wrongHint, `lesson ${l.id}: ${step.text}`).toBeTruthy();
    expect(step.highlight ?? []).toEqual([]);
  }
});

test('lesson 13: one-chance makes the 9 of circles the read; trust an early suji over the riichi tile\'s suji', () => {
  // three 8s of circles are visible (two in hand, the dora indicator), so a 7-8 wait on the 9 is nearly impossible
  // the 6 of circles was thrown early (its suji: 3); the 4 of characters came with riichi from 4-7-7, so its suji 7 is the trap
  expect(accepted(13)).toEqual([K('9p'), K('3p')]);
  const [first, second] = puzzles(13);
  expect(visible(first.g.round)[K('8p')[0]]).toBe(3);
  const riichi = second.g.round.players[1];
  expect(riichi.riichi).toBe('riichi');
  expect(riichi.hand.filter(t => t.kind === K('7m')[0]).length).toBe(2);
});

test('lesson 14: fold a cheap one-away hand with genbutsu; push a ready full flush', () => {
  // the 9 of bamboo is the only genbutsu in hand; the hand is one from ready with nothing big in it
  // the full flush is ready; the 7 of characters is safe but breaks it, so throw the drawn 8 of circles
  expect(accepted(14)).toEqual([K('9s'), K('8p')]);
  const [fold, push] = puzzles(14);
  const kinds = (r: RoundState) => r.players[0].hand.map(t => t.kind);
  const pushHand = kinds(push.g.round);
  const without = (k: TileKind) => { const h = [...pushHand]; h.splice(h.indexOf(k), 1); return h; };
  expect(shanten(without(K('8p')[0]), 0)).toBe(0);
  expect(shanten(without(K('7m')[0]), 0)).toBeGreaterThan(0);
  const r = fold.g.round, without9 = (() => { const h = kinds(r); h.splice(h.indexOf(K('9s')[0]), 1); return h; })();
  expect(Math.min(...[...new Set(kinds(r))].map(k => { const h = kinds(r); h.splice(h.indexOf(k), 1); return shanten(h, 0); }))).toBe(1);
  expect(shanten(without9, 0)).toBe(2);
});

test('lesson 15: each puzzle accepts exactly the discards with the most live tiles that help', () => {
  for (const { step, g } of puzzles(15)) {
    expect([...(step.expect as { tileKinds: TileKind[] }).tileKinds].sort((a, b) => a - b), step.text).toEqual(bestShapeDiscards(g.round));
  }
  expect(accepted(15)).toEqual([K('6p'), K('6p')]);
  // final review: the count is the only difference: either ready hand keeps all simples, so neither needs riichi
  const count = puzzles(15)[1].g.round, simple = (k: TileKind) => k < 27 && k % 9 !== 0 && k % 9 !== 8;
  for (const k of K('5p6p')) expect(handAfter(count, k).every(simple)).toBe(true);
});

test('every action puzzle is legal at its step and has a hint', () => {
  for (const l of ADVANCED_LESSONS) for (const { step, g } of walk(l.id)) {
    const e = step.expect;
    if (e?.kind !== 'action') continue;
    expect(legalActions(g.round, 0).some(a => a.type === e.type && (!e.riichi || (a.type === 'discard' && a.riichi))), `lesson ${l.id}: ${step.text}`).toBe(true);
    expect(step.wrongHint, `lesson ${l.id}: ${step.text}`).toBeTruthy();
  }
});


test('lesson 16: a ready hand with no yaku declares riichi; a ready 4-han hand keeps all simples and stays quiet', () => {
  const steps = walk(16);
  const riichi = steps.find(({ step }) => step.expect?.kind === 'action')!;
  expect(riichi.step.expect).toEqual({ kind: 'action', type: 'discard', riichi: true });
  const h = riichi.g.round.players[0].hand.map(t => t.kind);
  expect(h.some(k => [0, 8, 9, 17, 18, 26].includes(k) || k >= 27)).toBe(true);              // a 1 or 9 somewhere: no all simples
  // the quiet hand: throw the 9 of characters to keep 6-7 for all simples and pinfu (with two dora); throwing the 6 leaves 7-9 and no yaku
  expect(accepted(16)).toEqual([K('9m')]);
  const quiet = puzzles(16)[0].g.round;
  expect(shanten(handAfter(quiet, K('9m')[0]), 0)).toBe(0);
  expect(shanten(handAfter(quiet, K('6m')[0]), 0)).toBe(0);
  expect(quiet.wall.doraIndicators.map(t => t.kind)).toEqual(K('4s'));
});

test('lesson 17: pon a dragon pair; skip a chi that leaves an open hand with no yaku', () => {
  expect(walk(17).filter(({ step }) => isPuzzle(step)).map(({ step }) => step.expect)).toEqual([
    { kind: 'action', type: 'pon' }, { kind: 'action', type: 'pass' }]);
  const skip = walk(17).find(({ step }) => step.expect?.kind === 'action' && step.expect.type === 'pass')!;
  expect(legalActions(skip.g.round, 0).some(a => a.type === 'chi')).toBe(true);
});

test('lesson 18: both tables are the last hand with set scores; fold with the riichi tile while leading, keep the yaku when any win is enough', () => {
  // leading in the last hand: the 2 of bamboo is the riichi tile (genbutsu) even though it breaks a set
  // 2nd by 600: throwing the 9 keeps all simples, so any discard on 5 or 8 wins and ends the game on top
  expect(accepted(18)).toEqual([K('2s'), K('9m')]);
  const [lead, chase] = puzzles(18).map(p => p.g);
  for (const g of [lead, chase]) { expect(g.round.roundNumber).toBe(4); expect(g.scores.reduce((a, b) => a + b, 0)).toBe(100000); }
  expect(lead.round.scores[0]).toBe(Math.max(...lead.round.scores));
  expect(lead.round.scores[0] - lead.round.scores[1]).toBe(4000);           // final review: the card's gap is the one on screen
  expect(ADVANCED_LESSONS.find(l => l.id === 18)!.steps[0].text).toContain('4,000');
  const leadHand = lead.round.players[0].hand.map(t => t.kind);
  expect(Math.min(...[...new Set(leadHand)].map(k => shanten(handAfter(lead.round, k), 0)))).toBe(1); // "one from ready"
  expect(shanten(handAfter(chase.round, K('9m')[0]), 0)).toBe(0);
  const sorted = [...chase.round.scores].sort((a, b) => b - a);
  expect(chase.round.scores[0]).toBe(sorted[1]);
  expect(sorted[0] - sorted[1]).toBe(600);
});

test('docs/teaching/advanced-lessons.md is up to date', () => {
  const path = 'docs/teaching/advanced-lessons.md';
  if (process.env.UPDATE_DOCS) writeFileSync(path, advancedLessonsMarkdown());
  expect(readFileSync(path, 'utf8')).toBe(advancedLessonsMarkdown());
});

test('lesson 16: the quiet hand really scores what the card says: 4 han, about 8,000 on a discard (final review)', () => {
  const step = ADVANCED_LESSONS.find(l => l.id === 16)!.steps.find(s => s.expect?.kind === 'tapTile')!;
  let r = dealFor(step.deal!, HOUSE_DEFAULT, players).round;
  const nine = r.players[0].hand.find(t => t.kind === K('9m')[0])!;
  r = applyAction(r, 0, { type: 'discard', tileId: nine.id }).state;
  r = playScript(r, [{ seat: 1, discard: 'drawn' }]);                 // the right player throws a 2 of characters
  const ron = legalActions(r, 0).find(a => a.type === 'ron')!;
  expect(ron).toBeDefined();
  r = applyAction(r, 0, ron).state;
  const win = (r.result as unknown as { wins: { score: { han: number; points?: number } }[]; payments: number[] }).wins[0];
  expect(win.score.han).toBe(4);
  const paid = (r.result as unknown as { payments: { to: number; amount: number }[] }).payments.filter(p => p.to === 0).reduce((n, p) => n + p.amount, 0);
  expect(paid).toBe(8000);                                                    // House rules round 4 han 30 fu up to mangan
  expect(ADVANCED_LESSONS.find(l => l.id === 16)!.steps.map(s => s.text).join(' ')).toContain('about 8,000');
});

test('no puzzle asks you to throw a red five (a dora the card never mentions)', () => {
  for (const l of ADVANCED_LESSONS) for (const { step, g } of walk(l.id)) {
    if (step.expect?.kind !== 'tapTile') continue;
    const answers = g.round.players[0].hand.filter(t => (step.expect as { tileKinds: TileKind[] }).tileKinds.includes(t.kind));
    expect(answers.some(t => !t.red), `lesson ${l.id}: ${step.text}`).toBe(true);
  }
});

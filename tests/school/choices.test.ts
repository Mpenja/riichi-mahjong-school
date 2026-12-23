import { questionsFor, answerText, choicesFor, feedback } from '../../src/school/choices';
import { buildExercise, type Exercise } from '../../src/school/builder';
import { calculate } from '../../src/calc/answer';
import { emptyHand, addTile, addIndicator, defaultSituation, setSituation, type CalcHand, type CalcSituation } from '../../src/calc/model';
import { parseKinds, EAST } from '../../src/engine/tiles';
import { HOUSE_DEFAULT } from '../../src/app/settings';

const H = HOUSE_DEFAULT;
function ex(tiles: string, win: string, change: Partial<CalcSituation> = {}, dora: string[] = []): Exercise {
  let h: CalcHand = emptyHand();
  for (const k of parseKinds(tiles + win)) h = addTile(h, { kind: k, red: false }, H);
  for (const d of dora) h = addIndicator(h, 'dora', { kind: parseKinds(d)[0], red: false }, H);
  const sit = setSituation(h, defaultSituation(), change, H).sit;
  const answer = calculate(h, { ...sit, sticks: 0 }, H);
  if (answer.kind !== 'score') throw new Error(answer.kind);
  return { tier: 1, hand: h, sit: { ...sit, sticks: 0 }, answer };
}
const PT = '23m567m345p678s22p';

test('answers match the engine', () => {
  const r = ex(PT, '4m');
  expect([answerText(r, 'han'), answerText(r, 'fu'), answerText(r, 'points')]).toEqual(['2', '30', '2,000']);
  const t = ex(PT, '4m', { byTsumo: true });
  expect(answerText(t, 'points')).toBe('700 / 1,300');
  expect(answerText(ex(PT, '4m', { byTsumo: true, seatWind: EAST }), 'points')).toMatch(/ all$/);
});
test('honba is included in the points answer', () => {
  expect(answerText(ex(PT, '4m', { honba: 2 }), 'points')).toBe('2,600');
});
test('the fu question is skipped at 5 han and not before', () => {
  expect(questionsFor(ex(PT, '4m', { byTsumo: true, riichi: 'riichi' }, ['1m']), 'step')).toEqual(['han', 'points']);
  expect(questionsFor(ex(PT, '4m'), 'step')).toEqual(['han', 'fu', 'points']);
});
test('fu reaching mangan is asked and explained', () => {
  const m = ex(PT, '4m', { riichi: 'riichi' }, ['1m']);     // riichi pinfu tanyao dora 1: 4 han 30 fu, mangan by round-up
  expect(questionsFor(m, 'step')).toContain('fu');
  expect(feedback(m, 'fu')).toContain('4 han 30 fu reaches mangan.');
});
test('closed ron offers the forgot-the-10 mistake', () => {
  const k = ex('24m567m345p678s22p', '3m', { riichi: 'riichi' });   // middle wait: 20 + 10 + 2 = 32 → 40
  expect(answerText(k, 'fu')).toBe('40');
  expect(choicesFor(k, 'fu', 1).options).toContain('30');
});
test('points mistakes include the other chart', () => {
  expect(choicesFor(ex(PT, '4m'), 'points', 3).options).toContain('2,900');
});
test('choices stay four and distinct for every seeded hand', () => {
  for (const tier of [1, 2, 3, 4] as const) for (let s = 1; s <= 100; s++) {
    const e = buildExercise(tier, H, s);
    for (const q of questionsFor(e, 'step')) {
      const c = choicesFor(e, q, s);
      expect(c.options).toHaveLength(4);
      expect(new Set(c.options).size).toBe(4);
      expect(c.options[c.right]).toBe(answerText(e, q));
    }
  }
});
test('points-only asks one question', () => {
  expect(questionsFor(ex(PT, '4m'), 'points')).toEqual(['points']);
});
test('feedback lists the han and the payment', () => {
  const r = ex(PT, '4m', { riichi: 'riichi' });
  expect(feedback(r, 'han')).toEqual(['Riichi 1', 'Tanyao 1', 'Pinfu 1', '3 han in all.']);
  expect(feedback(r, 'points')).toEqual(['The player who dealt in pays 3,900.']);
});
test('fu choices are 25 or tens, apart from the unrounded total', () => {
  for (let s = 1; s <= 200; s++) {
    const e = buildExercise(4, H, s);
    if (!questionsFor(e, 'step').includes('fu')) continue;
    const raw = e.answer.score.fuParts.filter(p => p.id !== 'round_up').reduce((t, p) => t + p.fu, 0);
    for (const o of choicesFor(e, 'fu', s).options.map(Number)) expect(o === 25 || o % 10 === 0 || o === raw, `${o} (seed ${s})`).toBe(true);
  }
});

test('review 1: a hand with more than one reading says the highest-scoring one counts', () => {
  let found: Exercise | null = null;
  for (let s = 1; s <= 2000 && !found; s++) { const e = buildExercise(2, H, s); if (e.answer.bestReading) found = e; }
  expect(found).not.toBeNull();
  const note = 'This hand can be read more than one way; the highest-scoring reading counts.';
  expect(feedback(found!, 'han')).toContain(note);
  expect(feedback(found!, 'points')).toContain(note);
});

// Owner-approved follow-ups
import { hanMistakes } from '../../src/school/choices';
import { addCalled } from '../../src/calc/model';
test('follow-up 3: every choice uses the answer\'s format', () => {
  const fmt = (s: string) => / all$/.test(s) ? 'all' : / \/ /.test(s) ? 'split' : 'one';
  for (const tier of [2, 3, 4] as const) for (let s = 1; s <= 150; s++) {
    const e = buildExercise(tier, H, s);
    const want = fmt(answerText(e, 'points'));
    for (const o of choicesFor(e, 'points', s).options) expect(fmt(o), `${o} vs ${answerText(e, 'points')}`).toBe(want);
  }
});
test('follow-up 5: an open hand offers the han it would have closed first', () => {
  let h: CalcHand = emptyHand();
  h = addCalled(h, { type: 'chi', first: 0, red: 0 }, H) as CalcHand;     // 123m
  h = addCalled(h, { type: 'chi', first: 3, red: 0 }, H) as CalcHand;     // 456m
  for (const k of parseKinds('789m222z5z5z')) h = addTile(h, { kind: k, red: false }, H);
  const sit = setSituation(h, defaultSituation(), {}, H).sit;               // South seat: South triplet is a value triplet
  const answer = calculate(h, sit, H);
  if (answer.kind !== 'score') throw new Error(answer.kind);
  const e: Exercise = { tier: 4, hand: h, sit, answer };
  const ids = answer.score.yaku.map(y => y.id);
  expect(ids).toEqual(expect.arrayContaining(['ittsu', 'honitsu']));
  expect(hanMistakes(e)[0]).toBe(String(answer.score.han + 2));            // ittsu and honitsu each lose a han when open
});

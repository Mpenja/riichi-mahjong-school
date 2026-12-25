import { dailyPuzzle, puzzleTypeFor, discardOptions, type Puzzle } from '../../src/daily/generate';
import { shanten, waits } from '../../src/engine/shanten';
import { HOUSE_DEFAULT } from '../../src/app/settings';

const rules = HOUSE_DEFAULT;
const days = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
const isolated = (hand: number[], k: number) => hand.filter(x => x === k).length === 1 && !hand.some(x => x !== k && x < 27 && k < 27 && Math.floor(x / 9) === Math.floor(k / 9) && Math.abs(x - k) <= 2);
const counts = (kinds: number[]) => { const c = new Array(34).fill(0); kinds.forEach(k => c[k]++); return c; };

test('the same date gives the same puzzle; different dates differ', () => {
  expect(dailyPuzzle('2027-01-05', 'beginner', rules)).toEqual(dailyPuzzle('2027-01-05', 'beginner', rules));
  expect(JSON.stringify(dailyPuzzle('2027-01-05', 'beginner', rules))).not.toEqual(JSON.stringify(dailyPuzzle('2027-01-12', 'beginner', rules)));
});

test('the week mixes the types: discard Mon/Wed/Fri, waits Tue/Sat, worth Thu, safe Sun (discard for beginners before defense)', () => {
  // 2027-01-04 is a Monday
  expect(['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10'].map(d => puzzleTypeFor(d, true)))
    .toEqual(['discard', 'waits', 'discard', 'worth', 'discard', 'waits', 'safe']);
  expect(puzzleTypeFor('2027-01-10', false)).toBe('discard');
});

test('every puzzle for two months is legal (no fifth tile) and has exactly one clear answer, at both levels', () => {
  for (const level of ['beginner', 'advanced'] as const) for (const d of days) {
    const p: Puzzle = dailyPuzzle(d, level, rules, { defenseOpen: true });
    expect(p.hint.length, `${d} ${p.type}`).toBeGreaterThan(10);
    if (p.type === 'discard') {
      expect(p.hand).toHaveLength(14);
      expect(counts([...p.hand, p.doraIndicator]).every(n => n <= 4)).toBe(true);
      expect(shanten(p.hand, 0)).toBe(1);
      const opts = discardOptions(p.hand, p.doraIndicator);
      const best = opts[0], next = opts.find(o => o.kind !== best.kind && o.shanten === best.shanten);
      expect(best.shanten).toBe(1);
      expect(p.answer).toEqual([best.kind]);
      if (next) expect(best.live - next.live, `${d}`).toBeGreaterThanOrEqual(4);
      if (level === 'advanced') expect(isolated(p.hand, p.answer[0]), `${d}: advanced shouldn't be "throw the lone tile"`).toBe(false);
    } else if (p.type === 'waits') {
      expect(p.hand).toHaveLength(13);
      expect(counts(p.hand).every(n => n <= 4)).toBe(true);
      expect([...p.answer].sort((a, b) => a - b)).toEqual(waits(p.hand, 0));
      if (level === 'beginner') expect(p.answer).toHaveLength(2); else expect(p.answer.length).toBeGreaterThanOrEqual(3);
    } else if (p.type === 'safe') {
      expect(p.hand).toHaveLength(14);
      expect(counts([...p.hand, ...p.riichiDiscards]).every(n => n <= 4)).toBe(true);
      const thrown = new Set(p.riichiDiscards);
      expect(p.hand.filter(k => thrown.has(k)).every(k => k === p.answer[0])).toBe(true);
      expect(p.answer).toHaveLength(1);
      expect(waits(p.riichiHand, 0).length).toBeGreaterThan(0);                 // the riichi hand really is ready
      expect(waits(p.riichiHand, 0).some(w => thrown.has(w))).toBe(false);      // and not furiten
    } else {
      expect(p.choices.options[p.choices.right]).toBeTruthy();
      expect(new Set(p.choices.options).size).toBe(p.choices.options.length);
    }
  }
});

const years = Array.from({ length: 730 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
const isolatedCount = (hand: number[]) => [...new Set(hand)].filter(k => isolated(hand, k)).length;

test('final review: no discard answer depends on seven pairs or thirteen orphans; the lone-tile hint only when exactly one tile is lone', async () => {
  const { shantenParts } = await import('../../src/engine/shanten');
  for (const level of ['beginner', 'advanced'] as const) for (const d of years) {
    const p = dailyPuzzle(d, level, rules, { defenseOpen: false });
    if (p.type !== 'discard') continue;
    for (const k of new Set(p.hand)) {
      const rest = [...p.hand]; rest.splice(rest.indexOf(k), 1);
      const s = shantenParts(rest);
      expect(Math.min(s.chiitoi, s.kokushi), `${d} ${level}`).toBeGreaterThan(s.standard);
    }
    if (p.hint.startsWith('One tile')) expect(isolatedCount(p.hand), d).toBe(1);
  }
}, 60_000);

test('final review: safe puzzles have no second certain tile (all four copies visible), and the riichi player can still win', () => {
  for (const level of ['beginner', 'advanced'] as const) for (const d of years) {
    const p = dailyPuzzle(d, level, rules, { defenseOpen: true });
    if (p.type !== 'safe') continue;
    const c = counts([...p.hand, ...p.riichiDiscards]);
    for (const k of new Set(p.hand)) if (k !== p.answer[0]) expect(c[k], `${d}: all four of a tile visible`).toBeLessThan(4);
    const all = counts([...p.hand, ...p.riichiDiscards, ...p.riichiHand]);
    expect(waits(p.riichiHand, 0).some(w => all[w] < 4), `${d}: the riichi hand's waits are all used up`).toBe(true);
  }
}, 60_000);

test('final review: waits hands never hold four of a tile (unrealistic without a kan)', () => {
  for (const d of years) {
    const p = dailyPuzzle(d, 'advanced', rules);
    if (p.type === 'waits') expect(counts(p.hand).every(n => n < 4), d).toBe(true);
  }
});

test('final review: the same puzzle on every browser: the generator never uses sort() with a random comparator', async () => {
  const src = (await import('node:fs')).readFileSync('src/daily/generate.ts', 'utf8');
  expect(src).not.toMatch(/sort\(\(\) => rng/);
});

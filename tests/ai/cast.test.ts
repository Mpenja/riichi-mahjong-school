import { CAST, STAR1, personalityById } from '../../src/ai/personality';
import { SKILL } from '../../src/ai/skill';

const IDS = ['enzo', 'martina', 'paolo', 'giulia', 'lorenzo', 'bianca', 'parigi', 'francesca', 'gianluigi', 'eleonora', 'salvatore', 'rita'];

test('twelve characters in star order with unique ids', () => {
  expect(CAST.map(c => c.id)).toEqual(IDS);
  expect(CAST.map(c => c.stars)).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3]);
  expect(STAR1.map(c => c.id)).toEqual(IDS.slice(0, 4));
});
test('stars set the skill', () => {
  for (const c of CAST) {
    if (c.id === 'rita') expect(c.skill).toBe(SKILL.boss);
    else if (c.id === 'parigi') expect(c.skill).toEqual({ ...SKILL[2], safety: 'reading' });   // ★★ who reads the table
    else expect(c.skill).toBe(SKILL[c.stars]);
  }
  expect(SKILL.boss.lookahead).not.toBeNull();
  for (const t of [1, 2, 3] as const) expect(SKILL[t].lookahead).toBeNull();
});
test('habits carry the spec\'s styles', () => {
  const h = (id: string) => personalityById(id).habits;
  expect(h('gianluigi').minHan).toBe(3);
  expect(h('bianca').tanyaoLean).toBeGreaterThan(0);
  expect(h('eleonora').damaLean).toBeGreaterThan(0); expect(h('eleonora').trickyWaits).toBe(true);
  expect(h('enzo').neverFolds).toBe(true);
  const twoStars = CAST.filter(c => c.stars === 2 && c.id !== 'parigi');
  for (const c of twoStars) expect(h('parigi').foldThreshold).toBeLessThan(c.habits.foldThreshold);
});
test('old saved players still resolve', () => {
  for (const id of ['enzo', 'martina', 'paolo', 'giulia']) expect(personalityById(id).stars).toBe(1);
});
test('style lines match the spec', () => {
  expect(personalityById('gianluigi').style).toBe('Big hands or nothing.');
  expect(personalityById('rita').name).toBe('Nonna Rita');
  expect(personalityById('rita').style).toBe('The final boss.');
  expect(personalityById('parigi').name).toBe('Parigi');
  expect(personalityById('salvatore').style).toBe('Calm all-rounder.');
});

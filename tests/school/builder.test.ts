import { buildExercise, fitsLevel, type Exercise } from '../../src/school/builder';
import { handReady } from '../../src/calc/model';
import { EAST, SOUTH } from '../../src/engine/tiles';
import { WRC, CLASSIC } from '../../src/engine/rules';
import { HOUSE_DEFAULT } from '../../src/app/settings';

const H = HOUSE_DEFAULT;
const run = (tier: 1 | 2 | 3 | 4 | 'mix', n = 300, rules = H) => Array.from({ length: n }, (_, i) => buildExercise(tier, rules, i + 1));
const parts = (e: Exercise) => e.answer.score.fuParts.map(p => p.id);
const yaku = (e: Exercise) => e.answer.score.yaku.map(y => y.id as string);

test('every tier fits its recipe under House Rules', () => {
  for (const t of [1, 2, 3, 4] as const) for (const e of run(t, 150)) {
    expect(fitsLevel(e, t, H)).toBe(true);
    expect(e.answer.score.yakumanCount).toBe(0);
    expect(handReady(e.hand)).toBe(true);
    const s = e.sit;
    expect([s.lastTile, s.rinshan, s.chankan, s.tenhou, s.chiihou, s.renhou].some(Boolean)).toBe(false);
    expect(s.sticks).toBe(0);
  }
});
test('tier 1 has variety', () => {
  const r = run(1);
  const ys = new Set(r.flatMap(yaku));
  for (const y of ['pinfu', 'tanyao', 'riichi']) expect(ys.has(y), y).toBe(true);
  expect([...ys].some(y => y.startsWith('yakuhai'))).toBe(true);
  const fus = new Set(r.map(e => e.answer.score.fu));
  expect(fus.has(30)).toBe(true); expect(fus.has(40)).toBe(true);
  expect(r.some(e => parts(e).includes('wait'))).toBe(true);
  for (const e of r) {
    expect(e.hand.called).toHaveLength(0); expect(e.sit.byTsumo).toBe(false); expect(e.sit.seatWind).not.toBe(EAST);
    expect(e.answer.score.dora + e.answer.score.red + e.answer.score.ura).toBe(0); expect(e.answer.score.limit).toBeNull();
  }
});
test('tier 2 brings tsumo, dora and red fives', () => {
  const r = run(2);
  expect(r.some(e => e.sit.byTsumo)).toBe(true);
  expect(r.some(e => e.answer.score.dora > 0)).toBe(true);
  expect(r.some(e => e.answer.score.red > 0)).toBe(true);
  for (const e of r) { expect(e.hand.called).toHaveLength(0); expect(e.sit.seatWind).not.toBe(EAST); }
});
test('tier 3 brings the dealer and honba', () => {
  const r = run(3);
  expect(r.some(e => e.sit.seatWind === EAST)).toBe(true);
  expect(r.some(e => e.sit.honba >= 1)).toBe(true);
  for (const e of r) expect(e.sit.honba).toBeLessThanOrEqual(3);
});
test('tier 4 brings every feature', () => {
  const r = run(4, 400);
  expect(r.some(e => e.hand.called.some(c => c.type !== 'ankan'))).toBe(true);
  expect(r.some(e => e.hand.called.some(c => c.type === 'kan' || c.type === 'ankan'))).toBe(true);
  expect(r.some(e => parts(e).includes('chiitoitsu'))).toBe(true);
  expect(r.some(e => parts(e).includes('open_pinfu'))).toBe(true);
  expect(r.some(e => e.answer.score.fuParts.some(p => p.id === 'meld' && p.detail?.endsWith(':closed') && p.detail.startsWith('triplet')))).toBe(true);
  expect(r.some(e => e.sit.roundWind === SOUTH)).toBe(true);
});
test('mixed draws from every tier', () => {
  expect(new Set(run('mix', 200).map(e => e.tier))).toEqual(new Set([1, 2, 3, 4]));
});
test('same seed, same hand', () => {
  expect(buildExercise(2, H, 42)).toEqual(buildExercise(2, H, 42));
});
test('builder fills every level under WRC, Classic and no-kuitan rules within the retry budget', () => {
  for (const rules of [WRC, CLASSIC, { ...H, kuitan: false }]) for (const t of [1, 2, 3, 4] as const) for (const e of run(t, 50, rules)) {
    expect(fitsLevel(e, t, rules)).toBe(true);
    if (rules === WRC) expect(e.answer.score.red).toBe(0);
  }
});

// Final review fixes
import { scoreReadings } from '../../src/engine/score';
test('review 1: no exercise has another reading with the same points but different han or fu', () => {
  for (const t of [1, 2, 3, 4] as const) for (const e of run(t, 400)) {
    const best = e.answer.score;
    for (const r of scoreReadings(e.answer.ctx)) if (r.basePoints === best.basePoints) expect([r.han, r.fu], `tier ${t}`).toEqual([best.han, best.fu]);
  }
});
test('review 1: level 1 hands can only be read one way', () => {
  for (const e of run(1, 400)) expect(e.answer.bestReading).toBe(false);
});

// Owner-approved follow-ups
import { buildExerciseSafe } from '../../src/school/builder';
test('follow-up 2: no counted yakuman under Classic', () => {
  for (const t of [2, 3, 4] as const) for (const e of run(t, 1000, CLASSIC)) expect(e.answer.score.limit).not.toBe('yakuman');
});
test('follow-up 4: a safe build returns null instead of throwing', () => {
  expect(buildExerciseSafe(1, null as never, 1)).toBeNull();
  expect(buildExerciseSafe(1, H, 1)).not.toBeNull();
});
test('follow-up 6: rules without red fives get as many fives as rules with them', () => {
  const fives = (rules: typeof H) => run(2, 600, rules).reduce((t, e) => t + [...e.hand.concealed, e.hand.win!].filter(x => x.kind < 27 && x.kind % 9 === 4).length, 0) / 600;
  expect(fives(WRC)).toBeGreaterThan(fives(H) - 0.15);
});

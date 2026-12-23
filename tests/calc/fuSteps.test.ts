import { fuSteps } from '../../src/calc/fuSteps';
import { calculate } from '../../src/calc/answer';
import { emptyHand, addTile, addCalled, addIndicator, defaultSituation, setSituation, handReady, type CalcHand, type CalcSituation, type CalledSet } from '../../src/calc/model';
import { parseKinds, EAST } from '../../src/engine/tiles';
import { WRC } from '../../src/engine/rules';
import { HOUSE_DEFAULT } from '../../src/app/settings';

const H = HOUSE_DEFAULT;
function steps(tiles: string, win: string, change: Partial<CalcSituation> = {}, called: CalledSet[] = [], dora: string[] = [], rules = H) {
  let h: CalcHand = emptyHand();
  for (const c of called) h = addCalled(h, c, rules) as CalcHand;
  for (const k of parseKinds(tiles + win)) h = addTile(h, { kind: k, red: false }, rules);
  for (const d of dora) h = addIndicator(h, 'dora', { kind: parseKinds(d)[0], red: false }, rules);
  if (!handReady(h)) throw new Error('test hand not ready');
  const a = calculate(h, setSituation(h, defaultSituation(), change, rules).sit, rules);
  if (a.kind !== 'score') throw new Error(a.kind);
  return fuSteps(a.score, a.ctx);
}
const titles = (s: ReturnType<typeof steps>) => s.map(x => x.title);

test('pinfu tanyao ron: start, closed ron, total 30', () => {
  const s = steps('23m567m345p678s22p', '4m');
  expect(titles(s)).toEqual(['Start: 20', 'Closed hand won by ron: +10']);
  expect(s.at(-1)!.running).toBe(30);
});
test('open chun with a middle wait: start, triplet, wait, round up', () => {
  const s = steps('24m567p789s11s', '3m', {}, [{ type: 'pon', first: 33, red: 0 }]);
  expect(titles(s)).toEqual(['Start: 20', 'Red dragon triplet: +4', 'Middle wait: +2', 'Round up: 26 → 30']);
  expect(s[1].tiles).toEqual([33, 33, 33]);
  expect(s[1].row).toBe('triplet');
});
test('a triplet finished by ron is explained as open', () => {
  const s = steps('234m567p789s11s55z', '5z');
  const t = s.find(x => x.title.startsWith('White dragon triplet'))!;
  expect(t.title).toBe('White dragon triplet: +4');
  expect(t.text).toMatch(/finished by ron, so it counts as open/);
});
test('seven pairs is one step', () => {
  expect(titles(steps('11m33m55p77p99s22z4z', '4z'))).toEqual(['Seven pairs: always 25']);
});
test('pinfu tsumo says it is always 20', () => {
  const s = steps('23m567m345p678s22p', '4m', { byTsumo: true });
  expect(titles(s)).toEqual(['Start: 20']);
  expect(s[0].text).toMatch(/Pinfu by tsumo is always 20\./);
});
test('mangan opens with the note', () => {
  const s = steps('23m567m345p678s22p', '4m', { byTsumo: true, riichi: 'riichi' }, [], ['1m']);
  expect(s[0].title).toBe('This is already mangan; fu doesn\'t change it here.');
  expect(s[0].fu).toBe(0);
});
test('double-wind pair follows the rules and names the tile', () => {
  const s = steps('35m555p678s234s11z', '4m', { byTsumo: true, seatWind: EAST }, [], [], WRC);
  expect(titles(s)).toContain('East wind pair: +2');
  expect(titles(s)).toContain('5 dot triplet (concealed): +4');
});

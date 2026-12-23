import { calculate, type CalcAnswer } from '../../src/calc/answer';
import { emptyHand, handReady, addTile, addCalled, addIndicator, defaultSituation, setSituation, type CalcHand, type CalcSituation, type CalledSet } from '../../src/calc/model';
import { parseKinds, EAST } from '../../src/engine/tiles';
import { WRC, CLASSIC, type Ruleset } from '../../src/engine/rules';
import { HOUSE_DEFAULT } from '../../src/app/settings';

const H = HOUSE_DEFAULT;
function build(tiles: string, win: string, rules: Ruleset, called: CalledSet[] = [], dora: string[] = [], redFirst = false): CalcHand {
  let h = emptyHand();
  for (const c of called) h = addCalled(h, c, rules) as CalcHand;
  parseKinds(tiles).forEach((k, i) => { h = addTile(h, { kind: k, red: redFirst && i === parseKinds(tiles).findIndex(x => x % 9 === 4 && x < 27) }, rules); });
  h = addTile(h, { kind: parseKinds(win)[0], red: false }, rules);
  for (const d of dora) h = addIndicator(h, 'dora', { kind: parseKinds(d)[0], red: false }, rules);
  if (!handReady(h)) throw new Error(`test hand not ready: ${tiles} + ${win}`);
  return h;
}
const sit = (h: CalcHand, change: Partial<CalcSituation>, rules: Ruleset) => setSituation(h, defaultSituation(), change, rules).sit;
const score = (a: CalcAnswer) => { if (a.kind !== 'score') throw new Error(`not scored: ${a.kind}`); return a; };
const PT = '23m567m345p678s22p';

test('pinfu tanyao ron', () => {
  const h = build(PT, '4m', H);
  const a = score(calculate(h, sit(h, {}, H), H));
  expect([a.score.han, a.score.fu]).toEqual([2, 30]);
  expect(a.lines[0]).toBe('The player who dealt in pays 2,000.');
  expect(a.total).toBe(2000);
});
test('pinfu tanyao tsumo', () => {
  const h = build(PT, '4m', H);
  const a = score(calculate(h, sit(h, { byTsumo: true }, H), H));
  expect([a.score.han, a.score.fu]).toEqual([3, 20]);
  expect(a.lines[0]).toBe('The dealer pays 1,300, the others pay 700 each.');
  expect(a.total).toBe(2700);
});
test('dealer ron', () => {
  const h = build(PT, '4m', H);
  expect(score(calculate(h, sit(h, { seatWind: EAST }, H), H)).lines[0]).toBe('The player who dealt in pays 2,900.');
});
test('open chun with a middle wait', () => {
  const h = build('24m567p789s11s', '3m', H, [{ type: 'pon', first: 33, red: 0 }]);
  const a = score(calculate(h, sit(h, {}, H), H));
  expect([a.score.han, a.score.fu]).toEqual([1, 30]);
  expect(a.total).toBe(1000);
});
test('seven pairs', () => {
  const h = build('11m33m55p77p99s22z4z', '4z', H);
  const a = score(calculate(h, sit(h, {}, H), H));
  expect([a.score.han, a.score.fu]).toEqual([2, 25]);
  expect(a.total).toBe(1600);
});
test('honba and sticks', () => {
  const h = build(PT, '4m', H);
  const a = score(calculate(h, sit(h, { honba: 2, sticks: 1 }, H), H));
  expect(a.lines).toEqual(['The player who dealt in pays 2,000 (+600 honba).', 'You also take 1 riichi stick: +1,000.']);
  expect(a.total).toBe(3600);
});
test('tsumo with honba says it is included', () => {
  const h = build(PT, '4m', H);
  expect(score(calculate(h, sit(h, { byTsumo: true, honba: 1 }, H), H)).lines[0]).toBe('The dealer pays 1,400, the others pay 800 each (honba included).');
});
test('riichi tsumo mangan', () => {
  const h = build(PT, '4m', H, [], ['1m']);
  const a = score(calculate(h, sit(h, { byTsumo: true, riichi: 'riichi' }, H), H));
  expect(a.score.han).toBe(5); expect(a.score.limit).toBe('mangan');
  expect(a.lines).toEqual(['The dealer pays 4,000, the others pay 2,000 each.', 'You also take 1 riichi stick: +1,000.']);
});
test('round up to mangan differs between House Rules and Classic', () => {
  for (const [rules, total] of [[H, 8000], [CLASSIC, 7700]] as const) {
    const h = build(PT, '4m', rules, [], ['1m']);
    const a = score(calculate(h, sit(h, { riichi: 'riichi' }, rules), rules));
    expect([a.score.han, a.score.fu]).toEqual([4, 30]);
    expect(a.total - 1000).toBe(total);
  }
});
test('double-wind pair differs between WRC and Classic', () => {
  for (const [rules, line] of [[WRC, 'Everyone pays 500.'], [CLASSIC, 'Everyone pays 700.']] as const) {
    const h = build('35m555p678s234s11z', '4m', rules);
    const a = score(calculate(h, sit(h, { byTsumo: true, seatWind: EAST }, rules), rules));
    expect(a.lines[0]).toBe(line);
  }
});
test('red fives in hand count as dora', () => {
  const h = build(PT, '4m', H, [], [], true);
  expect(score(calculate(h, sit(h, {}, H), H)).score.red).toBe(1);
});
test('incomplete hand says how far it is', () => {
  const h = build('123m456m789m11p99s', '5s', H);
  const a = calculate(h, sit(h, {}, H), H);
  expect(a.kind).toBe('incomplete');
  expect(a.kind === 'incomplete' && a.message).toBe('Not a complete hand: it needs four sets and a pair (or seven pairs, or the thirteen orphans). It\'s 1 tile away.');
});
test('complete but no yaku', () => {
  const h = build('234m567p78s55m', '9s', H, [{ type: 'pon', first: 17, red: 0 }]);
  const a = calculate(h, sit(h, {}, H), H);
  expect(a).toMatchObject({ kind: 'noYaku', message: 'Complete, but no yaku, so it can\'t win.' });
});

test('follow-up 4: the note fires when the winning tile finishes two shapes worth different scores', () => {
  const h = build('12345m567p345s99s', '3m', H);                      // 3m: edge wait in 123m, or two-sided in 345m
  const a = score(calculate(h, sit(h, { riichi: 'riichi' }, H), H));
  expect([a.score.han, a.score.fu]).toEqual([2, 30]);
  expect(a.bestReading).toBe(true);
  const plainHand = build(PT, '4m', H);
  expect(score(calculate(plainHand, sit(plainHand, {}, H), H)).bestReading).toBe(false);
});

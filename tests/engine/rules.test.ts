import { WRC, CLASSIC, validateRuleset } from '../../src/engine/rules';

test('WRC preset matches the 2025 rulebook', () => {
  expect(WRC).toMatchObject({
    rounds: 2, startingPoints: 30000, returnPoints: 30000, uma: [15, 5, -5, -15],
    endOnBust: false, redFives: { m: 0, p: 0, s: 0 }, uraDora: true, kanDora: true,
    tableFlip: false, kuitan: true, multipleRon: 'headBump', abortiveDraws: false,
    nagashiMangan: false, kiriageMangan: true, doubleYakuman: false, renhou: 'mangan',
    agariYame: false, leftoverRiichiSticks: 'lost', kazoe: 'yonbaiman',
    kanDoraTiming: 'immediate', riichiMinWallTiles: 1, placementTies: 'splitUma',
    riichiCost: 1000, honbaRon: 300, notenPenaltyTotal: 3000,
  });
});
test('valid presets', () => {
  expect(validateRuleset(WRC)).toEqual([]);
  expect(validateRuleset(CLASSIC)).toEqual([]);
});
test('rejects negative starting points', () => {
  expect(validateRuleset({ ...WRC, startingPoints: -1 }).length).toBeGreaterThan(0);
});
test('rejects more than 4 red fives in a suit', () => {
  expect(validateRuleset({ ...WRC, redFives: { m: 1, p: 5, s: 1 } }).length).toBeGreaterThan(0);
});
test('rejects uma that does not sum to zero', () => {
  expect(validateRuleset({ ...WRC, uma: [20, 10, -10, -10] }).length).toBeGreaterThan(0);
});

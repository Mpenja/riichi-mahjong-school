import type { Meld } from '../../src/engine/agari';
import { WRC } from '../../src/engine/rules';
import { startRound, viewFor } from '../../src/engine/round';
import { EAST, SOUTH, WEST, parseKinds, type Seat } from '../../src/engine/tiles';
import { roughValue, shapeAfterCall, yakuInReach, type HandShape } from '../../src/teach/yakuReach';

const pon = (t: string): Meld => ({ type: 'pon', kinds: parseKinds(t), open: true });
const chi = (t: string): Meld => ({ type: 'chi', kinds: parseKinds(t), open: true });
const shape = (concealed: string, melds: Meld[] = [], extra: Partial<HandShape> = {}): HandShape =>
  ({ concealed: parseKinds(concealed), melds, seatWind: WEST, roundWind: EAST, rules: WRC, ...extra });

test('closed hand always has riichi and menzen_tsumo', () => {
  const y = yakuInReach(shape('19m19p19s1234567z'));
  expect(y).toContain('riichi');
  expect(y).toContain('menzen_tsumo');
});

test('pon of 9m with terminals left: no yaku in reach', () => {
  expect(yakuInReach(shape('234m567p23s99s', [pon('999m')]))).toEqual([]);
});

test('pon of a dragon gives yakuhai', () => {
  expect(yakuInReach(shape('234m567p23s19s', [pon('777z')]))).toContain('yakuhai');
});
test('concealed pair of seat wind counts as yakuhai', () => {
  expect(yakuInReach(shape('234m567p23s33z', [chi('123s')]))).toContain('yakuhai'); // 3z = West = seat wind
});
test('round wind pair counts', () => {
  expect(yakuInReach(shape('234m567p23s11z', [chi('123s')]))).toContain('yakuhai'); // 1z = East = round wind
  expect(yakuInReach(shape('234m567p23s22z', [chi('123s')]))).not.toContain('yakuhai'); // South: neither
});

test('open tanyao needs kuitan on and ≤2 terminal/honor tiles concealed', () => {
  expect(yakuInReach(shape('234m567p23s68s19m', [chi('345s')]))).toContain('tanyao');      // 2 terminals
  expect(yakuInReach(shape('234m567p23s6s19m9p', [chi('345s')]))).not.toContain('tanyao'); // 3 terminals
  expect(yakuInReach(shape('234m567p23s68s19m', [chi('123s')]))).not.toContain('tanyao');  // called set has a terminal
  expect(yakuInReach(shape('234m567p23s68s45m', [chi('345s')], { rules: { ...WRC, kuitan: false } }))).not.toContain('tanyao');
});

test('toitoi needs all called sets triplets and ≥3 concealed pairs', () => {
  expect(yakuInReach(shape('22m55p88s1s', [pon('333m'), pon('666p'), pon('777s')]))).toContain('toitoi');
  expect(yakuInReach(shape('22m55p1s23s', [pon('333m'), pon('666p'), pon('777s')]))).not.toContain('toitoi');
  expect(yakuInReach(shape('22m55p88s1s', [pon('333m'), chi('456p'), pon('777s')]))).not.toContain('toitoi');
});

test('honitsu/chinitsu thresholds at 10 of 14', () => {
  // 3 called + 8 concealed of manzu/honors = 11 of 14 → honitsu
  expect(yakuInReach(shape('12345m66z78m1p', [chi('123m')]))).toContain('honitsu');
  // only 9 of 14 in one suit + honors
  expect(yakuInReach(shape('1234m66z1p2s9p5s', [chi('123m')]))).not.toContain('honitsu');
  // all manzu → chinitsu
  expect(yakuInReach(shape('1234567m99m1p', [chi('123m')]))).toContain('chinitsu');
});

test('roughValue: tanyao + 1 dora, non-dealer → 2 han, 2,000', () => {
  const s = startRound({ seed: 1, dealer: 1 as Seat, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A', rules: WRC,
    preset: { hands: ['234m567p2368s45m6p', '111m999m111p999p5m', '666m777m888m22p34p', '222z333z444z678s8p'], dead: '5z5z5z5z1s6z6z6z6z7z7z7z7z1z' } });
  const v = viewFor(s, 0);
  expect(v.doraIndicators[0].kind).toBe(parseKinds('1s')[0]); // dora 2s, one in hand
  expect(roughValue(v, ['tanyao'])).toEqual({ han: 2, points: 2000 });
  expect(roughValue(v, [])).toEqual({ han: 0, points: 0 });
});

test('shapeAfterCall puts the claimed tile into a new open set', () => {
  const s = startRound({ seed: 1, dealer: 0 as Seat, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A', rules: WRC,
    preset: { hands: ['55p234m678s19m1z2z', '111m999m111p999p5m', '666m777m888m22p34p', '222z333z444z678s8p'] } });
  const v = viewFor(s, 0);
  v.claimTile = { id: 9999, kind: parseKinds('5p')[0], red: false };
  const h = shapeAfterCall(v, { type: 'pon' });
  expect(h.melds.at(-1)).toMatchObject({ type: 'pon', kinds: parseKinds('555p'), open: true });
  expect(h.concealed).toHaveLength(v.hand.length - 2);
  expect(h.seatWind).toBe(EAST);
  void SOUTH;
});

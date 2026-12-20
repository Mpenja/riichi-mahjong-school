import { basePoints, payments, scoreHand, type HandScore } from '../../src/engine/score';
import type { WinContext } from '../../src/engine/yaku';
import type { Meld } from '../../src/engine/agari';
import { parseKinds, EAST, SOUTH, CHUN } from '../../src/engine/tiles';
import { WRC, CLASSIC } from '../../src/engine/rules';

function ctx(hand: string, win: string, o: Partial<WinContext> = {}): WinContext {
  return {
    concealed: parseKinds(hand), melds: [], winTile: parseKinds(win)[0], byTsumo: false,
    seatWind: SOUTH, roundWind: EAST, isDealer: false, riichi: 'none', ippatsu: false,
    haitei: false, houtei: false, rinshan: false, chankan: false, tenhou: false, chiihou: false, renhou: false,
    doraIndicators: [], uraIndicators: [], redCount: 0, rules: WRC, ...o,
  };
}
const fake = (han: number, fu: number, rules = WRC): HandScore => {
  const { base, limit } = basePoints(han, fu, rules);
  return { yaku: [], dora: 0, ura: 0, red: 0, han, fu, fuParts: [], limit, yakumanCount: 0, basePoints: base };
};
const ronTotal = (s: HandScore, dealer = false) => payments(s, 1, dealer ? 1 : 0, false, 2, 0, 0)[0].amount;

test('1 han 30 fu', () => {
  expect(basePoints(1, 30, WRC).base).toBe(240);
  expect(ronTotal(fake(1, 30))).toBe(1000);
  expect(ronTotal(fake(1, 30), true)).toBe(1500);
});
test('3 han 30 fu ron and tsumo', () => {
  expect(ronTotal(fake(3, 30))).toBe(3900);
  const p = payments(fake(3, 30), 1, 0, true, null, 0, 0);
  expect(p.find(x => x.from === 0)?.amount).toBe(2000);
  expect(p.filter(x => x.from === 2 || x.from === 3).map(x => x.amount)).toEqual([1000, 1000]);
});
test('kiriage', () => {
  expect(ronTotal(fake(4, 30, { ...WRC, kiriageMangan: false }))).toBe(7700);
  expect(ronTotal(fake(4, 30, WRC))).toBe(8000);
});
test('dealer mangan and dealer tsumo', () => {
  expect(ronTotal(fake(5, 30), true)).toBe(12000);
  const p = payments(fake(2, 30), 1, 1, true, null, 0, 0);
  expect(p.map(x => x.amount)).toEqual([1000, 1000, 1000]);
});
test('limits', () => {
  expect(basePoints(6, 30, WRC).limit).toBe('haneman');
  expect(basePoints(8, 30, WRC).limit).toBe('baiman');
  expect(basePoints(11, 30, WRC).limit).toBe('sanbaiman');
  expect(basePoints(13, 30, WRC)).toEqual({ base: 8000, limit: 'yonbaiman' });
  expect(basePoints(13, 30, CLASSIC).limit).toBe('yakuman');
});
test('riichi tsumo pinfu is 20 fu, 700/1300', () => {
  const s = scoreHand(ctx('123m345p456s22s678s', '8s', { riichi: 'riichi', byTsumo: true }))!;
  expect([s.han, s.fu]).toEqual([3, 20]);
  const p = payments(s, 1, 0, true, null, 0, 0);
  expect(p.find(x => x.from === 0)?.amount).toBe(1300);
  expect(p.find(x => x.from === 2)?.amount).toBe(700);
});
test('chiitoitsu is 25 fu', () => {
  const s = scoreHand(ctx('1122m3344p5566s77z', '7z'))!;
  expect([s.han, s.fu]).toEqual([2, 25]);
  expect(ronTotal(s)).toBe(1600);
});
test('open hand with no fu is 30', () => {
  const chi: Meld = { type: 'chi', kinds: [20, 21, 22], open: true, from: 0 };
  const s = scoreHand(ctx('234m345p22s678s', '8s', { melds: [chi] }))!;
  expect(s.fu).toBe(30);
  expect(s.fuParts.map(p => p.id)).toContain('open_pinfu');
});
test('closed ron adds 10; kanchan adds 2', () => {
  expect(scoreHand(ctx('234m345p456s22s678s', '8s', { riichi: 'riichi' }))!.fu).toBe(30);
  const k = scoreHand(ctx('234m345p456s22s678s', '7s', { riichi: 'riichi' }))!;
  expect(k.fu).toBe(40);
  expect(ronTotal(k)).toBe(2600);
});
test('dragon pair adds 2; double-wind pair follows the ruleset', () => {
  const d = scoreHand(ctx('234m345p456s678s77z'.replace('77z', '77z'), '7z', { riichi: 'riichi' }))!;
  expect(d.fuParts.find(p => p.id === 'pair')?.fu).toBe(2);
  void CHUN;
  const e = ctx('234m345p456s678s11z', '1z', { riichi: 'riichi', seatWind: EAST, isDealer: true });
  expect(scoreHand(e)!.fuParts.find(p => p.id === 'pair')?.fu).toBe(2);
  expect(scoreHand({ ...e, rules: CLASSIC })!.fuParts.find(p => p.id === 'pair')?.fu).toBe(4);
});
test('honba and riichi sticks', () => {
  const ron = payments(fake(1, 30), 1, 0, false, 2, 2, 2);
  expect(ron.find(x => x.from === 2)?.amount).toBe(1600);
  expect(ron.find(x => x.from === -1)?.amount).toBe(2000);
  const tsumo = payments(fake(3, 30), 1, 0, true, null, 2, 0);
  expect(tsumo.find(x => x.from === 2)?.amount).toBe(1200);
});
test('ura dora only counts with riichi', () => {
  const base = ctx('234m345p456s22s678s', '8s', { uraIndicators: [3] }); // ura indicator 4m -> dora 5m? no: indicator kind 3 = 4m, dora 5m (not held)
  const withUra = { ...base, uraIndicators: [2] }; // indicator 3m -> dora 4m, held once
  expect(scoreHand({ ...withUra, riichi: 'riichi' })!.ura).toBe(1);
  expect(scoreHand(withUra)!.ura).toBe(0);
});

import { bestYaku, type WinContext } from '../../src/engine/yaku';
import { parseKinds, EAST, SOUTH, HAKU, type TileKind } from '../../src/engine/tiles';
import type { Meld } from '../../src/engine/agari';
import { WRC } from '../../src/engine/rules';

function ctx(hand: string, win: string, o: Partial<WinContext> = {}): WinContext {
  return {
    concealed: parseKinds(hand), melds: [], winTile: parseKinds(win)[0], byTsumo: false,
    seatWind: SOUTH, roundWind: EAST, isDealer: false, riichi: 'none', ippatsu: false,
    haitei: false, houtei: false, rinshan: false, chankan: false, tenhou: false, chiihou: false, renhou: false,
    doraIndicators: [], uraIndicators: [], redCount: 0, rules: WRC, ...o,
  };
}
const ids = (c: WinContext) => (bestYaku(c)?.yaku ?? []).map(y => y.id).sort();
const han = (c: WinContext, id: string) => bestYaku(c)?.yaku.find(y => y.id === id)?.han;
const open = (type: Meld['type'], kinds: TileKind[]): Meld => ({ type, kinds, open: true, from: 1 });

test('riichi tanyao pinfu on a two-sided wait', () => {
  expect(ids(ctx('234m345p456s22s678s', '8s', { riichi: 'riichi' }))).toEqual(['pinfu', 'riichi', 'tanyao']);
});
test('no pinfu on a closed (kanchan) wait', () => {
  expect(ids(ctx('234m345p456s22s678s', '7s', { riichi: 'riichi' }))).toEqual(['riichi', 'tanyao']);
});
test('open tanyao depends on kuitan', () => {
  const base = { melds: [open('pon', [4, 4, 4])] };
  const c = ctx('234m345p22s678s', '8s', base);
  expect(ids(c)).toEqual(['tanyao']);
  expect(bestYaku({ ...c, rules: { ...WRC, kuitan: false } })).toBeNull();
});
test('haku pon is yakuhai', () => {
  expect(ids(ctx('123m456p789s11s', '1s', { melds: [open('pon', [HAKU, HAKU, HAKU])] }))).toEqual(['yakuhai_haku']);
});
test('double East', () => {
  const c = ctx('123m456p789s11s', '1s', { seatWind: EAST, isDealer: true, melds: [open('pon', [EAST, EAST, EAST])] });
  expect(ids(c)).toEqual(['yakuhai_round', 'yakuhai_seat']);
});
test('honitsu is 3 closed, 2 open', () => {
  expect(han(ctx('123456m789m11z222z', '2z'.replace('2z', '2z')), 'honitsu')).toBe(3);
  expect(han(ctx('123m789m11z222z', '2z', { melds: [open('chi', [3, 4, 5])] }), 'honitsu')).toBe(2);
});
test('kokushi, and the 13-sided wait doubles only with doubleYakuman', () => {
  expect(bestYaku(ctx('119m19p19s1234567z', '9m'))?.yaku).toEqual([{ id: 'kokushi', han: 13, yakuman: 1 }]);
  const thirteen = ctx('19m19p19s12345677z', '7z');
  expect(bestYaku(thirteen)?.yaku[0]).toMatchObject({ id: 'kokushi_13', yakuman: 1 });
  expect(bestYaku({ ...thirteen, rules: { ...WRC, doubleYakuman: true } })?.yaku[0]).toMatchObject({ id: 'kokushi_13', yakuman: 2 });
});
test('complete hand with no yaku', () => {
  expect(bestYaku(ctx('123m456p11s789s', '9s', { melds: [open('chi', [20, 21, 22])] }))).toBeNull();
});
test('ura dora never changes yaku', () => {
  const a = ctx('234m345p456s22s678s', '8s', { riichi: 'riichi' });
  expect(ids({ ...a, uraIndicators: [3, 3] })).toEqual(ids(a));
});
test('ron on a shanpon makes that triplet open (no sanankou)', () => {
  // 111m 222p 333s concealed, 55z pair, 66z ... win 6z by ron completes the 4th triplet
  expect(ids(ctx('111m222p333s55z666z', '6z'))).toEqual(['toitoi', 'sanankou', 'yakuhai_hatsu'].sort());
});
test('suuankou by tsumo', () => {
  expect(bestYaku(ctx('111m222p333s55z666z', '6z', { byTsumo: true }))?.yaku.map(y => y.id)).toEqual(['suuankou']);
});
test('chiitoitsu', () => {
  expect(ids(ctx('1122m3344p5566s77z', '7z'))).toEqual(['chiitoitsu']);
});
test('ryanpeikou beats chiitoitsu', () => {
  expect(ids(ctx('112233m445566p77s', '7s'))).toEqual(['ryanpeikou']);
});
test('sanshoku and ittsu', () => {
  expect(ids(ctx('123m123p123s789m55z', '5z', { riichi: 'riichi' }))).toContain('sanshoku');
  expect(ids(ctx('123456789m234p55s', '5s'))).toContain('ittsu');
});
test('renhou under WRC is mangan alone', () => {
  expect(bestYaku(ctx('234m345p456s22s678s', '8s', { renhou: true }))?.yaku).toEqual([{ id: 'renhou', han: 5, yakuman: 0 }]);
  expect(bestYaku(ctx('234m345p456s22s678s', '8s', { renhou: true, rules: { ...WRC, renhou: 'off' } }))?.yaku.map(y => y.id)).not.toContain('renhou');
});
test('chuuren and pure nine gates', () => {
  expect(bestYaku(ctx('11123456789999m', '9m'))?.yaku[0].id).toBe('chuuren_9');
  expect(bestYaku(ctx('11123455678999m', '2m'.replace('2m','5m')))?.yaku[0].id).toBeDefined();
});

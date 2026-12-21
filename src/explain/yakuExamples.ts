import type { Meld } from '../engine/agari';
import type { Ruleset } from '../engine/rules';
import { EAST, SOUTH, parseKinds, type TileKind } from '../engine/tiles';
import type { WinContext, YakuId } from '../engine/yaku';
import { GLOSSARY } from './glossary';
import { YAKU_VALUE } from './yakuValue';

/**
 * A winning hand that shows one yaku. `hand` is every concealed tile including the winning one; `melds` use
 * preset notation (`pon:777z`, `chi:123m`, `kan:2222m` open, `ankan:7777z` closed). Default seat: South, round: East.
 */
export interface YakuExample {
  yaku: YakuId; hand: string; win: string; tsumo: boolean; melds?: string[];
  riichi?: 'riichi' | 'double'; seatWind?: TileKind; dealer?: boolean;
  situation?: Partial<Pick<WinContext, 'ippatsu' | 'haitei' | 'houtei' | 'rinshan' | 'chankan' | 'tenhou' | 'chiihou' | 'renhou'>>;
}

const X = (yaku: YakuId, hand: string, win: string, tsumo = false, more: Partial<YakuExample> = {}): YakuExample => ({ yaku, hand, win, tsumo, ...more });

export const YAKU_EXAMPLES: YakuExample[] = [
  X('riichi', '234m567p345s99s123s', '1s', false, { riichi: 'riichi' }),
  X('double_riichi', '234m567p345s99s123s', '1s', false, { riichi: 'double' }),
  X('ippatsu', '234m567p345s99s123s', '1s', false, { riichi: 'riichi', situation: { ippatsu: true } }),
  X('menzen_tsumo', '123m789p222s55m678s', '6s', true),
  X('pinfu', '234m567p345s99s123s', '1s'),
  X('tanyao', '234m567p345s88s456s', '4s'),
  X('iipeikou', '223344m567p99s345s', '5s'),
  X('yakuhai_haku', '234m567p345s99s555z', '5z'),
  X('yakuhai_hatsu', '234m567p345s99s666z', '6z'),
  X('yakuhai_chun', '234m567p345s99s777z', '7z'),
  X('yakuhai_seat', '234m567p345s99s222z', '2z'),
  X('yakuhai_round', '234m567p345s99s111z', '1z'),
  X('haitei', '123m789p222s55m678s', '6s', true, { situation: { haitei: true } }),
  X('houtei', '123m789p222s55m678s', '6s', false, { situation: { houtei: true } }),
  X('rinshan', '123m789p55m678s', '6s', true, { melds: ['ankan:2222s'], situation: { rinshan: true } }),
  X('chankan', '123m789p222s55m678s', '6s', false, { situation: { chankan: true } }),
  X('chanta', '123m789p789s333z99s', '3m'),
  X('ittsu', '123456789m234p55s', '9m'),
  X('sanshoku', '234m234p234s567m99s', '4s'),
  X('sanshoku_doukou', '222m222p222s567m99s', '7m'),
  X('toitoi', '333s888s99s', '8s', false, { melds: ['pon:222m', 'pon:777p'] }),
  X('sanankou', '222m444p666s789s55z', '7s'),
  X('sankantsu', '789s55z', '9s', false, { melds: ['kan:2222m', 'kan:4444p', 'ankan:6666s'] }),
  X('chiitoitsu', '11m22p33s44m55p66s77z', '7z'),
  X('honroutou', '111m999p111s333z99m', '1m'),
  X('shousangen', '555z666z77z234m567p', '4m'),
  X('honitsu', '123m456m789m333z55m', '5m'),
  X('junchan', '123m789p123s789s99m', '9m'),
  X('ryanpeikou', '223344m556677p99s', '9s'),
  X('chinitsu', '123m345m567m789m99m', '9m'),
  X('renhou', '123m789p222s55m678s', '6s', false, { situation: { renhou: true } }),
  X('kokushi', '119m19p19s1234567z', '9m'),
  X('kokushi_13', '119m19p19s1234567z', '1m'),
  X('suuankou', '111m333p555s777s99m', '7s', true),
  X('suuankou_tanki', '111m333p555s777s99m', '9m'),
  X('daisangen', '555z666z777z234m99p', '9p'),
  X('shousuushii', '111z222z333z44z234m', '4m'),
  X('daisuushii', '111z222z333z444z99m', '9m'),
  X('tsuuiisou', '111z222z555z666z77z', '7z'),
  X('chinroutou', '111m999m111p999p11s', '1s'),
  X('ryuuiisou', '234s234s666s888s66z', '6z'),
  X('chuuren', '11123455678999m', '6m'),
  X('chuuren_9', '11123455678999m', '5m'),
  X('suukantsu', '99m', '9m', false, { melds: ['kan:2222m', 'kan:4444p', 'kan:6666s', 'ankan:7777z'] }),
  X('tenhou', '234m567p345s99s123s', '1s', true, { dealer: true, seatWind: EAST, situation: { tenhou: true } }),
  X('chiihou', '234m567p345s99s123s', '1s', true, { situation: { chiihou: true } }),
];

/** Open versions of the yaku that change value after a call (for checking the closed/open values). */
export const OPEN_EXAMPLES: YakuExample[] = [
  X('tanyao', '567p345s88s456s', '4s', false, { melds: ['chi:234m'] }),
  X('chanta', '789p789s333z99s', '3z', false, { melds: ['chi:123m'] }),
  X('ittsu', '456789m234p55s', '9m', false, { melds: ['chi:123m'] }),
  X('sanshoku', '234p234s567m99s', '4s', false, { melds: ['chi:234m'] }),
  X('honitsu', '456m789m333z55m', '5m', false, { melds: ['chi:123m'] }),
  X('junchan', '789p123s789s99m', '9m', false, { melds: ['chi:123m'] }),
  X('chinitsu', '345m567m789m99m', '9m', false, { melds: ['chi:123m'] }),
];

function meldOf(n: string): Meld {
  const [type, tiles] = n.split(':');
  return { type: type === 'ankan' ? 'kan' : (type as Meld['type']), kinds: parseKinds(tiles), open: type !== 'ankan' };
}

/** The scoring context for an example, as the engine sees a real win. */
export function exampleContext(e: YakuExample, rules: Ruleset): WinContext {
  const sit = e.situation ?? {};
  return {
    concealed: parseKinds(e.hand), melds: (e.melds ?? []).map(meldOf), winTile: parseKinds(e.win)[0], byTsumo: e.tsumo,
    seatWind: e.seatWind ?? SOUTH, roundWind: EAST, isDealer: !!e.dealer,
    riichi: e.riichi ?? 'none', ippatsu: !!sit.ippatsu,
    haitei: !!sit.haitei, houtei: !!sit.houtei, rinshan: !!sit.rinshan, chankan: !!sit.chankan,
    tenhou: !!sit.tenhou, chiihou: !!sit.chiihou, renhou: !!sit.renhou,
    doraIndicators: [], uraIndicators: [], redCount: 0, rules,
  };
}

export const COMMON_YAKU: YakuId[] = ['riichi', 'menzen_tsumo', 'pinfu', 'tanyao', 'yakuhai_haku', 'yakuhai_hatsu', 'yakuhai_chun',
  'yakuhai_seat', 'yakuhai_round', 'iipeikou', 'chiitoitsu', 'toitoi', 'sanshoku', 'ittsu', 'honitsu', 'chanta'];

const DOUBLE_CAPABLE: YakuId[] = ['kokushi_13', 'suuankou_tanki', 'chuuren_9', 'daisuushii'];

export interface YakuRow { id: YakuId; value: string; example: YakuExample }

/** The value shown on the list under these rules. */
function valueFor(id: YakuId, rules: Ruleset): { group: string; text: string } | null {
  const v = YAKU_VALUE[id];
  if (id === 'renhou') {
    if (rules.renhou === 'off') return null;
    return rules.renhou === 'yakuman' ? { group: 'Yakuman', text: 'Yakuman · closed only' } : { group: 'Mangan', text: 'Mangan · closed only' };
  }
  if (v.closed === 'yakuman') {
    const dbl = rules.doubleYakuman && DOUBLE_CAPABLE.includes(id);
    return { group: 'Yakuman', text: `${dbl ? 'Double yakuman' : 'Yakuman'}${v.open === null ? ' · closed only' : ''}` };
  }
  const closed = v.closed as number;
  const open = id === 'tanyao' && !rules.kuitan ? null : v.open as number | null;
  // little three dragons always brings two dragon triplets, each a 1-han yakuhai (WRC 2022, 11.5)
  if (id === 'shousangen') return { group: '2 han', text: '2 han + 2 yakuhai = 4 han' };
  const text = open === null ? `Closed only · ${closed} han` : open === closed ? `${closed} han` : `Closed ${closed} han · Open ${open} han`;
  return { group: `${closed} han`, text };
}

/** The yaku list, grouped by value: 1, 2, 3 and 6 han, then mangan and yakuman. `common` keeps the everyday ones. */
export function yakuGroups(rules: Ruleset, common: boolean): { title: string; rows: YakuRow[] }[] {
  const titles = ['1 han', '2 han', '3 han', '6 han', 'Mangan', 'Yakuman'];
  const groups = titles.map(title => ({ title, rows: [] as YakuRow[] }));
  for (const e of YAKU_EXAMPLES) {
    if (common && !COMMON_YAKU.includes(e.yaku)) continue;
    const v = valueFor(e.yaku, rules);
    if (!v) continue;
    groups.find(g => g.title === v.group)!.rows.push({ id: e.yaku, value: v.text, example: e });
  }
  return common ? groups.filter(g => g.rows.length) : groups;
}

/** First sentence of the yaku's card, for the list. */
export const yakuBlurb = (id: YakuId) => GLOSSARY[id].body.replace(/\[\[(\w+)\|([^\]]+)\]\]/g, '$2').split(/(?<=\.)\s/)[0];

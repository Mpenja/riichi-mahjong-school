import { decompose, type Decomposition, type Meld } from './agari';
import { isHonor, isTerminal, isTerminalOrHonor, toCounts, type TileKind, HATSU } from './tiles';
import type { Ruleset } from './rules';

export interface WinContext {
  concealed: TileKind[];          // includes the winning tile
  melds: Meld[];
  winTile: TileKind;
  byTsumo: boolean;
  seatWind: TileKind; roundWind: TileKind; isDealer: boolean;
  riichi: 'none' | 'riichi' | 'double';
  ippatsu: boolean;
  haitei: boolean; houtei: boolean; rinshan: boolean; chankan: boolean;
  tenhou: boolean; chiihou: boolean; renhou: boolean;
  doraIndicators: TileKind[]; uraIndicators: TileKind[]; redCount: number;
  rules: Ruleset;
}

export type YakuId = 'riichi' | 'double_riichi' | 'ippatsu' | 'menzen_tsumo' | 'pinfu' | 'tanyao' | 'iipeikou'
  | 'yakuhai_haku' | 'yakuhai_hatsu' | 'yakuhai_chun' | 'yakuhai_seat' | 'yakuhai_round'
  | 'haitei' | 'houtei' | 'rinshan' | 'chankan' | 'chanta' | 'ittsu' | 'sanshoku' | 'sanshoku_doukou'
  | 'toitoi' | 'sanankou' | 'sankantsu' | 'chiitoitsu' | 'honroutou' | 'shousangen' | 'honitsu'
  | 'junchan' | 'ryanpeikou' | 'chinitsu' | 'renhou'
  | 'kokushi' | 'kokushi_13' | 'suuankou' | 'suuankou_tanki' | 'daisangen' | 'shousuushii' | 'daisuushii'
  | 'tsuuiisou' | 'chinroutou' | 'ryuuiisou' | 'chuuren' | 'chuuren_9' | 'suukantsu' | 'tenhou' | 'chiihou';

export const YAKU_IDS: YakuId[] = ['riichi', 'double_riichi', 'ippatsu', 'menzen_tsumo', 'pinfu', 'tanyao', 'iipeikou',
  'yakuhai_haku', 'yakuhai_hatsu', 'yakuhai_chun', 'yakuhai_seat', 'yakuhai_round', 'haitei', 'houtei', 'rinshan',
  'chankan', 'chanta', 'ittsu', 'sanshoku', 'sanshoku_doukou', 'toitoi', 'sanankou', 'sankantsu', 'chiitoitsu',
  'honroutou', 'shousangen', 'honitsu', 'junchan', 'ryanpeikou', 'chinitsu', 'renhou', 'kokushi', 'kokushi_13',
  'suuankou', 'suuankou_tanki', 'daisangen', 'shousuushii', 'daisuushii', 'tsuuiisou', 'chinroutou', 'ryuuiisou',
  'chuuren', 'chuuren_9', 'suukantsu', 'tenhou', 'chiihou'];

export interface YakuHit { id: YakuId; han: number; yakuman: number }

/** Where the winning tile sits in a decomposition. */
export interface Arrangement { d: Decomposition; winIn: 'pair' | number | 'special' }
export type WaitShape = 'ryanmen' | 'kanchan' | 'penchan' | 'shanpon' | 'tanki' | 'special';

/** A set in the final hand, concealed or called. */
export interface HandSet { type: 'run' | 'triplet' | 'quad'; first: TileKind; open: boolean; concealed: boolean }

const GREEN = new Set([19, 20, 21, 23, 25, HATSU]);

export function arrangements(d: Decomposition, winTile: TileKind): Arrangement[] {
  if (d.form !== 'standard') return [{ d, winIn: 'special' }];
  const out: Arrangement[] = [];
  if (d.pair === winTile) out.push({ d, winIn: 'pair' });
  d.blocks.forEach((b, i) => {
    const has = b.type === 'triplet' ? b.first === winTile : winTile >= b.first && winTile <= b.first + 2;
    if (has && !out.some(a => a.winIn !== 'pair' && sameBlock(d.blocks[a.winIn as number], b))) out.push({ d, winIn: i });
  });
  return out;
}
const sameBlock = (a: { type: string; first: number }, b: { type: string; first: number }) => a.type === b.type && a.first === b.first;

export function waitShape(a: Arrangement, winTile: TileKind): WaitShape {
  if (a.winIn === 'special') return 'special';
  if (a.winIn === 'pair') return 'tanki';
  const d = a.d as Extract<Decomposition, { form: 'standard' }>;
  const b = d.blocks[a.winIn];
  if (b.type === 'triplet') return 'shanpon';
  const pos = winTile - b.first;
  if (pos === 1) return 'kanchan';
  const rank = b.first % 9; // 0 => 123, 6 => 789
  if ((pos === 2 && rank === 0) || (pos === 0 && rank === 6)) return 'penchan';
  return 'ryanmen';
}

export function handSets(ctx: WinContext, a: Arrangement): HandSet[] {
  const sets: HandSet[] = ctx.melds.map(m => ({
    type: m.type === 'chi' ? 'run' : m.type === 'pon' ? 'triplet' : 'quad',
    first: Math.min(...m.kinds), open: m.open, concealed: !m.open,
  }));
  if (a.d.form === 'standard') {
    a.d.blocks.forEach((b, i) => {
      const ronCompleted = !ctx.byTsumo && a.winIn === i && b.type === 'triplet';
      sets.push({ type: b.type, first: b.first, open: false, concealed: !ronCompleted });
    });
  }
  return sets;
}

const setKinds = (s: HandSet): TileKind[] => s.type === 'run' ? [s.first, s.first + 1, s.first + 2] : [s.first];
const isTripletLike = (s: HandSet) => s.type !== 'run';

export function isClosed(ctx: WinContext): boolean { return ctx.melds.every(m => !m.open); }

function allKinds(ctx: WinContext): TileKind[] {
  return [...ctx.concealed, ...ctx.melds.flatMap(m => m.kinds)];
}

function yakuman(ctx: WinContext, a: Arrangement, sets: HandSet[], closed: boolean): YakuHit[] {
  const r = ctx.rules;
  const hits: YakuHit[] = [];
  const add = (id: YakuId, doubled = false) => hits.push({ id, han: 13, yakuman: doubled && r.doubleYakuman ? 2 : 1 });
  const kinds = allKinds(ctx);
  const c = toCounts(kinds);
  if (a.d.form === 'kokushi') {
    const before = toCounts(ctx.concealed); before[ctx.winTile]--;
    const thirteen = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33].every(k => before[k] === 1);
    add(thirteen ? 'kokushi_13' : 'kokushi', thirteen);
  }
  if (ctx.tenhou) add('tenhou');
  if (ctx.chiihou) add('chiihou');
  if (ctx.renhou && r.renhou === 'yakuman') add('renhou');
  if (a.d.form === 'standard') {
    const pair = a.d.pair;
    const conc = sets.filter(s => isTripletLike(s) && s.concealed).length;
    if (conc === 4) add(a.winIn === 'pair' ? 'suuankou_tanki' : 'suuankou', a.winIn === 'pair');
    const dragons = sets.filter(s => isTripletLike(s) && s.first >= 31).length;
    if (dragons === 3) add('daisangen');
    const winds = sets.filter(s => isTripletLike(s) && s.first >= 27 && s.first <= 30).length;
    if (winds === 4) add('daisuushii', true);
    else if (winds === 3 && pair >= 27 && pair <= 30) add('shousuushii');
    if (sets.filter(s => s.type === 'quad').length === 4) add('suukantsu');
    if (closed) {
      const suit = Math.floor(kinds[0] / 9);
      if (kinds.every(k => k < 27 && Math.floor(k / 9) === suit)) {
        const sc = c.slice(suit * 9, suit * 9 + 9);
        const base = [3, 1, 1, 1, 1, 1, 1, 1, 3];
        if (sc.every((n, i) => n >= base[i])) {
          const before = sc.slice(); before[ctx.winTile - suit * 9]--;
          const pure = before.every((n, i) => n === base[i]);
          add(pure ? 'chuuren_9' : 'chuuren', pure);
        }
      }
    }
  }
  if (kinds.every(isHonor)) add('tsuuiisou');
  if (kinds.every(isTerminal)) add('chinroutou');
  if (kinds.every(k => GREEN.has(k))) add('ryuuiisou');
  return hits;
}

/** Yaku for one arrangement. Dora is not a yaku (counted in score.ts). */
export function detectYaku(ctx: WinContext, a: Arrangement): YakuHit[] {
  const r = ctx.rules;
  const closed = isClosed(ctx);
  const sets = handSets(ctx, a);
  const ym = yakuman(ctx, a, sets, closed);
  if (ym.length) return ym;
  if (a.d.form === 'kokushi') return [];

  const hits: YakuHit[] = [];
  const add = (id: YakuId, closedHan: number, openHan = closedHan) => {
    const han = closed ? closedHan : openHan;
    if (han > 0) hits.push({ id, han, yakuman: 0 });
  };
  const kinds = allKinds(ctx);

  if (ctx.riichi === 'double') add('double_riichi', 2, 0);
  else if (ctx.riichi === 'riichi') add('riichi', 1, 0);
  if (ctx.riichi !== 'none' && ctx.ippatsu) add('ippatsu', 1, 0);
  if (closed && ctx.byTsumo) add('menzen_tsumo', 1, 0);
  if (ctx.haitei) add('haitei', 1);
  if (ctx.houtei) add('houtei', 1);
  if (ctx.rinshan) add('rinshan', 1);
  if (ctx.chankan) add('chankan', 1);
  if (kinds.every(k => !isTerminalOrHonor(k)) && (closed || r.kuitan)) add('tanyao', 1);

  const suits = new Set(kinds.filter(k => k < 27).map(k => Math.floor(k / 9)));
  const hasHonor = kinds.some(isHonor);
  if (suits.size === 1 && !hasHonor) add('chinitsu', 6, 5);
  else if (suits.size === 1 && hasHonor) add('honitsu', 3, 2);
  if (kinds.every(isTerminalOrHonor) && hasHonor && kinds.some(isTerminal)) add('honroutou', 2);

  if (a.d.form === 'chiitoitsu') {
    add('chiitoitsu', 2);
  } else if (a.d.form === 'standard') {
    const pair = a.d.pair;
    const trip = sets.filter(isTripletLike);
    const runs = sets.filter(s => s.type === 'run');
    for (const t of trip) {
      if (t.first === 31) add('yakuhai_haku', 1);
      if (t.first === 32) add('yakuhai_hatsu', 1);
      if (t.first === 33) add('yakuhai_chun', 1);
      if (t.first === ctx.seatWind) add('yakuhai_seat', 1);
      if (t.first === ctx.roundWind) add('yakuhai_round', 1);
    }
    const yakuhaiPair = pair >= 31 || pair === ctx.seatWind || pair === ctx.roundWind;
    if (closed && runs.length === 4 && !yakuhaiPair && waitShape(a, ctx.winTile) === 'ryanmen') add('pinfu', 1, 0);

    if (closed) {
      const runFirsts = runs.map(s => s.first).sort((x, y) => x - y);
      let dup = 0;
      const used = new Array(runFirsts.length).fill(false);
      for (let i = 0; i < runFirsts.length; i++) for (let j = i + 1; j < runFirsts.length; j++)
        if (!used[i] && !used[j] && runFirsts[i] === runFirsts[j]) { used[i] = used[j] = true; dup++; }
      if (dup === 2) add('ryanpeikou', 3, 0);
      else if (dup === 1) add('iipeikou', 1, 0);
    }
    const firsts = new Set(runs.map(s => s.first));
    for (let n = 0; n < 7; n++) if (firsts.has(n) && firsts.has(n + 9) && firsts.has(n + 18)) { add('sanshoku', 2, 1); break; }
    for (let s = 0; s < 3; s++) if (firsts.has(s * 9) && firsts.has(s * 9 + 3) && firsts.has(s * 9 + 6)) { add('ittsu', 2, 1); break; }
    const tfirst = new Set(trip.map(s => s.first));
    for (let n = 0; n < 9; n++) if (tfirst.has(n) && tfirst.has(n + 9) && tfirst.has(n + 18)) add('sanshoku_doukou', 2);
    if (trip.length === 4) add('toitoi', 2);
    if (trip.filter(s => s.concealed).length === 3) add('sanankou', 2);
    if (sets.filter(s => s.type === 'quad').length === 3) add('sankantsu', 2);
    const dragonTrips = trip.filter(s => s.first >= 31).length;
    if (dragonTrips === 2 && pair >= 31) add('shousangen', 2);

    const allGroupsTerm = sets.every(s => setKinds(s).some(isTerminalOrHonor)) && isTerminalOrHonor(pair);
    if (allGroupsTerm && runs.length > 0) {
      if (hasHonor) add('chanta', 2, 1);
      else add('junchan', 3, 2);
    }
  }
  return hits;
}

const total = (ys: YakuHit[]) => ys.reduce((s, y) => s + (y.yakuman ? 1000 * y.yakuman : y.han), 0);

/** Every arrangement of the hand with its yaku. Callers pick the best by score. */
export function allReadings(ctx: WinContext): { arrangement: Arrangement; yaku: YakuHit[] }[] {
  const out: { arrangement: Arrangement; yaku: YakuHit[] }[] = [];
  for (const d of decompose(ctx.concealed, ctx.melds)) {
    for (const a of arrangements(d, ctx.winTile)) {
      let yaku = detectYaku(ctx, a);
      if (ctx.renhou && ctx.rules.renhou === 'mangan' && !yaku.some(y => y.yakuman)) {
        const alone: YakuHit[] = [{ id: 'renhou', han: 5, yakuman: 0 }];
        if (total(alone) >= total(yaku)) yaku = alone;
      }
      out.push({ arrangement: a, yaku });
    }
  }
  return out;
}

/** The reading with the most han (yakuman first), or null when the hand is incomplete or has no yaku. */
export function bestYaku(ctx: WinContext): { arrangement: Arrangement; yaku: YakuHit[] } | null {
  let best: { arrangement: Arrangement; yaku: YakuHit[] } | null = null;
  for (const r of allReadings(ctx)) {
    if (!r.yaku.length) continue;
    if (!best || total(r.yaku) > total(best.yaku)) best = r;
  }
  return best;
}

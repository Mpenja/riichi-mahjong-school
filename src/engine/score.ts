import { allReadings, handSets, isClosed, waitShape, type Arrangement, type WinContext, type YakuHit } from './yaku';
import { doraFromIndicator, isTerminalOrHonor, type Seat, type TileKind } from './tiles';
import type { Ruleset } from './rules';

export type FuPart = { id: 'base' | 'closed_ron' | 'tsumo' | 'meld' | 'wait' | 'pair' | 'open_pinfu' | 'chiitoitsu' | 'round_up'; fu: number; detail?: string };
export type Limit = 'mangan' | 'haneman' | 'baiman' | 'sanbaiman' | 'yonbaiman' | 'yakuman' | null;

export interface HandScore {
  yaku: YakuHit[]; dora: number; ura: number; red: number;
  han: number; fu: number; fuParts: FuPart[]; limit: Limit; yakumanCount: number;
  basePoints: number;
}
export interface Payment { from: Seat | -1; to: Seat; amount: number }

const up100 = (n: number) => Math.ceil(n / 100) * 100;

export function basePoints(han: number, fu: number, rules: Ruleset): { base: number; limit: Limit } {
  if (han >= 13) {
    if (rules.kazoe === 'sanbaiman') return { base: 6000, limit: 'sanbaiman' };
    return { base: 8000, limit: rules.kazoe === 'yakuman' ? 'yakuman' : 'yonbaiman' };
  }
  if (han >= 11) return { base: 6000, limit: 'sanbaiman' };
  if (han >= 8) return { base: 4000, limit: 'baiman' };
  if (han >= 6) return { base: 3000, limit: 'haneman' };
  if (han >= 5) return { base: 2000, limit: 'mangan' };
  const raw = fu * 2 ** (han + 2);
  if (raw >= 2000) return { base: 2000, limit: 'mangan' };
  if (rules.kiriageMangan && ((han === 4 && fu === 30) || (han === 3 && fu === 60))) return { base: 2000, limit: 'mangan' };
  return { base: raw, limit: null };
}

function computeFu(ctx: WinContext, a: Arrangement, yaku: YakuHit[]): FuPart[] {
  if (a.d.form === 'chiitoitsu') return [{ id: 'chiitoitsu', fu: 25 }];
  const parts: FuPart[] = [{ id: 'base', fu: 20 }];
  const closed = isClosed(ctx);
  const pinfu = yaku.some(y => y.id === 'pinfu');
  if (closed && !ctx.byTsumo) parts.push({ id: 'closed_ron', fu: 10 });
  if (ctx.byTsumo && !pinfu) parts.push({ id: 'tsumo', fu: 2 });
  if (a.d.form === 'standard') {
    for (const s of handSets(ctx, a)) {
      if (s.type === 'run') continue;
      let fu = 2;
      if (isTerminalOrHonor(s.first)) fu *= 2;
      if (s.concealed) fu *= 2;
      if (s.type === 'quad') fu *= 4;
      parts.push({ id: 'meld', fu, detail: `${s.type}:${s.first}:${s.concealed ? 'closed' : 'open'}` });
    }
    const shape = waitShape(a, ctx.winTile);
    if (shape === 'kanchan' || shape === 'penchan' || shape === 'tanki') parts.push({ id: 'wait', fu: 2, detail: shape });
    const p = a.d.pair;
    let pairFu = 0;
    if (p >= 31) pairFu = 2;
    else if (p === ctx.seatWind && p === ctx.roundWind) pairFu = ctx.rules.doubleWindPairFu;
    else if (p === ctx.seatWind || p === ctx.roundWind) pairFu = 2;
    if (pairFu) parts.push({ id: 'pair', fu: pairFu });
  }
  const sum = parts.reduce((s, x) => s + x.fu, 0);
  if (!closed && sum === 20) parts.push({ id: 'open_pinfu', fu: 10 });
  return parts;
}

function countDora(kinds: TileKind[], indicators: TileKind[]): number {
  return indicators.reduce((n, ind) => n + kinds.filter(k => k === doraFromIndicator(ind)).length, 0);
}

function finish(ctx: WinContext, a: Arrangement, yaku: YakuHit[]): HandScore {
  const ymCount = yaku.reduce((s, y) => s + y.yakuman, 0);
  const kinds = [...ctx.concealed, ...ctx.melds.flatMap(m => m.kinds)];
  const renhouAlone = yaku.length === 1 && yaku[0].id === 'renhou' && !yaku[0].yakuman;
  const noDora = ymCount > 0 || renhouAlone;
  const dora = noDora ? 0 : countDora(kinds, ctx.doraIndicators);
  const ura = noDora || ctx.riichi === 'none' || !ctx.rules.uraDora ? 0 : countDora(kinds, ctx.uraIndicators);
  const red = noDora ? 0 : ctx.redCount;
  const fuParts = ymCount ? [] : computeFu(ctx, a, yaku);
  const rawFu = fuParts.reduce((s, x) => s + x.fu, 0);
  const fu = rawFu === 25 ? 25 : Math.ceil(rawFu / 10) * 10;
  if (fu !== rawFu && rawFu !== 25) fuParts.push({ id: 'round_up', fu: fu - rawFu });
  if (ymCount) return { yaku, dora: 0, ura: 0, red: 0, han: 13 * ymCount, fu: 0, fuParts, limit: 'yakuman', yakumanCount: ymCount, basePoints: 8000 * ymCount };
  const han = yaku.reduce((s, y) => s + y.han, 0) + dora + ura + red;
  const { base, limit } = basePoints(han, fu, ctx.rules);
  return { yaku, dora, ura, red, han, fu, fuParts, limit, yakumanCount: 0, basePoints: base };
}

/** Scores the best reading of a winning hand. null when the hand is incomplete or has no yaku. */
export function scoreHand(ctx: WinContext): HandScore | null {
  let best: HandScore | null = null;
  for (const s of scoreReadings(ctx)) if (!best || s.basePoints > best.basePoints || (s.basePoints === best.basePoints && s.han > best.han)) best = s;
  return best;
}

/** The score of every reading of the hand that has a yaku (scoreHand picks the best). */
export function scoreReadings(ctx: WinContext): HandScore[] {
  return allReadings(ctx).filter(r => r.yaku.length).map(r => finish(ctx, r.arrangement, r.yaku));
}

export function payments(score: HandScore, winner: Seat, dealer: Seat, byTsumo: boolean,
  loser: Seat | null, honba: number, riichiSticks: number, rules?: Pick<Ruleset, 'honbaRon' | 'riichiCost'>): Payment[] {
  const honbaRon = rules?.honbaRon ?? 300, stick = rules?.riichiCost ?? 1000;
  const b = score.basePoints;
  const out: Payment[] = [];
  const winnerIsDealer = winner === dealer;
  if (!byTsumo) {
    if (loser === null) throw new Error('ron needs a loser');
    out.push({ from: loser, to: winner, amount: up100(b * (winnerIsDealer ? 6 : 4)) + honba * honbaRon });
  } else {
    for (let s = 0; s < 4; s++) {
      if (s === winner) continue;
      const mult = winnerIsDealer || s === dealer ? 2 : 1;
      out.push({ from: s as Seat, to: winner, amount: up100(b * mult) + honba * (honbaRon / 3) });
    }
  }
  if (riichiSticks) out.push({ from: -1, to: winner, amount: riichiSticks * stick });
  return out;
}

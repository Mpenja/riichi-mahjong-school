import type { Action } from '../engine/round';
import type { PlayerView } from '../engine/view';
import type { Rng } from '../engine/rng';
import { acceptance, shanten, waits } from '../engine/shanten';
import { isHonor, isRedId, isTerminalOrHonor, kindLabel, termForTile, type Tile, type TileKind } from '../engine/tiles';
import { tileDanger, visibleCounts } from './danger';
import type { Personality } from './personality';
import { estimateHandValue } from './value';
import { lookaheadPick } from './lookahead';
import { scoreHand } from '../engine/score';

/** Han a would-be win scores, judged from the player's own view (ippatsu, haitei and the like count as unknown). */
export function winHan(view: PlayerView, win: Action): number {
  const me = view.players[view.seat];
  const byTsumo = win.type === 'tsumo';
  const tiles = byTsumo ? view.hand : view.claimTile ? [...view.hand, view.claimTile] : view.hand;
  const winTile = byTsumo ? (view.justDrew ?? view.hand[view.hand.length - 1]).kind : view.claimTile!.kind;
  const meldReds = me.melds.reduce((n, m) => n + (m.tileIds ?? []).filter(id => isRedId(id, view.rules)).length, 0);
  const sc = scoreHand({
    concealed: tiles.map(t => t.kind), melds: me.melds, winTile, byTsumo,
    seatWind: 27 + ((view.seat - view.dealer + 4) % 4), roundWind: view.roundWind, isDealer: view.seat === view.dealer,
    riichi: me.riichi, ippatsu: false, haitei: false, houtei: false, rinshan: false, chankan: false,
    tenhou: false, chiihou: false, renhou: false,
    doraIndicators: view.doraIndicators.map(t => t.kind), uraIndicators: [], redCount: tiles.filter(t => t.red).length + meldReds, rules: view.rules,
  });
  return sc ? sc.han : 0;
}

function lastHandOfGame(view: PlayerView): boolean {
  return view.roundWind === (view.rules.rounds === 1 ? 27 : 28) && view.roundNumber === 4;
}

export { tileDanger } from './danger';

export interface BotDecision { action: Action; reason: string }

const name = (k: TileKind) => termForTile(k).english;

interface Candidate { tile: Tile; action: Action; shanten: number; accept: number; danger: number; value: number }

function valueBias(view: PlayerView, k: TileKind, p: Personality): number {
  // keep value honors (dragons, own/round wind) when chasing bigger hands
  const seatWind = 27 + ((view.seat - view.dealer + 4) % 4);
  const valuable = k >= 31 || k === seatWind || k === view.roundWind;
  const dora = view.doraIndicators.some(t => (t.kind < 27 ? t.kind - (t.kind % 9) + ((t.kind % 9) + 1) % 9 : t.kind <= 30 ? 27 + ((t.kind - 26) % 4) : 31 + ((t.kind - 30) % 3)) === k);
  const lean = p.habits.tanyaoLean ?? 0;
  return (valuable ? 0.5 + p.habits.bigHandBias - lean : 0) + (dora ? 1 : 0) + (isTerminalOrHonor(k) && !valuable ? -0.3 - lean : 0);
}

function isValueHonor(view: PlayerView, k: TileKind): boolean {
  return k >= 31 || k === 27 + ((view.seat - view.dealer + 4) % 4) || k === view.roundWind;
}

/** An open hand with no value-tile set: its only yaku can be all-simples (tanyao). */
function needsSimples(view: PlayerView): boolean {
  const melds = view.players[view.seat].melds;
  return melds.some(m => m.open) && !melds.some(m => m.type !== 'chi' && isValueHonor(view, m.kinds[0]));
}

function evaluateDiscards(view: PlayerView, legal: Action[], p: Personality): Candidate[] {
  const meldCount = view.players[view.seat].melds.length;
  // A beginner counts only their own tiles, not everything visible on the table.
  const visible = p.skill.countsVisible ? visibleCounts(view) : view.hand.reduce((c, t) => { c[t.kind]++; return c; }, new Array(34).fill(0) as number[]);
  const out: Candidate[] = [];
  const seen = new Set<string>();
  for (const a of legal) {
    if (a.type !== 'discard') continue;
    const tile = view.hand.find(t => t.id === a.tileId)!;
    const key = `${tile.kind}${tile.red ? 'r' : ''}${a.riichi ? 'R' : ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const rest = view.hand.filter(t => t.id !== tile.id).map(t => t.kind);
    let sh = shanten(rest, meldCount);
    // Ready but with no yaku: an open hand without a value set needs all simples, so an outside tile still to throw is a step away.
    if (sh <= 0 && needsSimples(view) && rest.some(k => isTerminalOrHonor(k) && !(isValueHonor(view, k) && rest.filter(x => x === k).length >= 3))) sh = 1;
    out.push({ tile, action: a, shanten: sh, accept: -1, danger: tileDanger(view, tile.kind, p.skill.safety), value: valueBias(view, tile.kind, p) });
  }
  const best = Math.min(...out.map(c => c.shanten));
  for (const c of out) {
    if (c.shanten > best + 1) continue;
    const rest = view.hand.filter(t => t.id !== c.tile.id).map(t => t.kind);
    c.accept = acceptance(rest, meldCount, visible).reduce((s, x) => s + x.remaining, 0);
  }
  return out;
}

const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
/** Nine or more different terminals and honors on the first draw: play on toward thirteen orphans (kokushi) instead of calling the hand off?
 *  The more different ones (and a pair of one), the likelier; big-hand players lean in, all-simples players lean out. One from ready always plays on. */
export function keepsNineTerminals(distinct: number, orphanPair: boolean, p: Personality, roll: number): boolean {
  if (distinct >= 12 || (distinct >= 11 && orphanPair)) return true;
  const base = Math.min(1, (distinct >= 11 ? 0.85 : distinct === 10 ? 0.45 : 0.2) + (orphanPair ? 0.15 : 0));
  const lean = (0.3 + 1.5 * p.habits.bigHandBias) * (1 - (p.habits.tanyaoLean ?? 0));
  return roll < Math.min(1, base * lean);
}

/** Steps from ready the best discard would leave (the hand holds its drawn tile). */
function bestAfterDiscard(kinds: TileKind[], melds: number): number {
  let best = 99;
  for (const k of new Set(kinds)) { const rest = [...kinds]; rest.splice(rest.indexOf(k), 1); best = Math.min(best, shanten(rest, melds)); }
  return best;
}

/** An open hand with no value-tile set can only win with all-simples: a kan of a terminal or honor would leave it no yaku. */
function kanKeepsYaku(view: PlayerView, k: TileKind): boolean {
  if (!view.players[view.seat].melds.some(m => m.open)) return true;
  if (isValueHonor(view, k)) return true;
  return !needsSimples(view) || !isTerminalOrHonor(k);
}

/** A kan on your own turn (closed, or adding the fourth tile to a pon): taken when it doesn't slow the hand.
 *  It gives an extra dora (for everyone) and a replacement draw. Cautious players hold off while someone else is in
 *  riichi, since the new dora may feed that hand; an added kan is skipped then too, as it can be robbed (chankan). */
function decideOwnKan(view: PlayerView, legal: Action[], p: Personality, rng: Rng): BotDecision | null {
  const kans = legal.filter((a): a is Extract<Action, { type: 'kan' }> => a.type === 'kan' && a.variant !== 'open');
  if (!kans.length) return null;
  const me = view.players[view.seat];
  const kinds = view.hand.map(t => t.kind);
  const melds = me.melds.length;
  const otherRiichi = view.players.some((pl, i) => i !== view.seat && pl.riichi !== 'none');
  for (const a of kans) {
    if (me.riichi !== 'none') {
      // the engine only offers a kan in riichi when it leaves the wait unchanged
      if (rng.next() < 0.85) return { action: a, reason: `I'm in riichi and the fourth ${name(a.kind)} doesn't change my wait, so I declare a kan: one more dora and a replacement draw.` };
      continue;
    }
    if (otherRiichi && (a.variant === 'added' || !p.habits.neverFolds && p.habits.foldThreshold < 0.9)) continue;
    const rest = [...kinds];
    for (let i = 0; i < (a.variant === 'closed' ? 4 : 1); i++) rest.splice(rest.indexOf(a.kind), 1);
    // after the kan comes a replacement draw: compare the hand without those tiles against the best plain discard
    if (shanten(rest, a.variant === 'closed' ? melds + 1 : melds) > bestAfterDiscard(kinds, melds)) continue;
    if (!kanKeepsYaku(view, a.kind)) continue;
    const open = me.melds.some(m => m.open);
    return a.variant === 'closed'
      ? { action: a, reason: `I have all four ${name(a.kind)}, so I declare a closed kan: one more dora and a replacement draw${open ? '' : ', and my hand stays closed'}.` }
      : { action: a, reason: `I drew the fourth ${name(a.kind)} for my pon, so I add it to make a kan: one more dora and a replacement draw.` };
  }
  return null;
}

function decideTurn(view: PlayerView, legal: Action[], p: Personality, rng: Rng): BotDecision {
  const kan = decideOwnKan(view, legal, p, rng);
  if (kan) return kan;
  const abortive = legal.find(a => a.type === 'abortive');
  let goingForKokushi = false;
  if (abortive) {
    const kinds = view.hand.map(t => t.kind).filter(k => ORPHANS.includes(k));
    const distinct = new Set(kinds).size;
    const pair = kinds.length > distinct;
    if (!keepsNineTerminals(distinct, pair, p, rng.next()))
      return { action: abortive, reason: `${distinct} different terminals and honors on my first draw — I call the hand off for a fresh deal.` };
    goingForKokushi = true;
  }
  const decision = decideDiscard(view, legal, p, rng);
  if (!goingForKokushi) return decision;
  const distinct = new Set(view.hand.map(t => t.kind).filter(k => ORPHANS.includes(k))).size;
  return { ...decision, reason: `${distinct} different terminals and honors: I could call the hand off, but I'm going for thirteen orphans (kokushi).` };
}

function decideDiscard(view: PlayerView, legal: Action[], p: Personality, rng: Rng): BotDecision {
  const cands = evaluateDiscards(view, legal, p);
  if (!cands.length) return { action: legal[0], reason: 'Only one thing I can do.' };
  const threatened = view.players.some((pl, i) => i !== view.seat && pl.riichi !== 'none')
    || (p.skill.safety === 'reading' && cands.some(c => c.danger > 0));
  const bestSh = Math.min(...cands.map(c => c.shanten));
  // An open hand with no value-tile set has only all-simples (tanyao) for a yaku, so outside tiles go first.
  const simplesOnly = p.skill.countsVisible && needsSimples(view);
  // A tanyao lover gives up a little speed (up to 2 fewer winning tiles) to throw outside tiles early, so she can call later.
  const lean = p.habits.tanyaoLean ?? 0;
  const topAccept = Math.max(...cands.filter(c => c.shanten === bestSh).map(c => c.accept));
  const outside = (c: Candidate) => (simplesOnly || (lean > 0 && c.accept >= topAccept - Math.round(lean * 2.5))) && isTerminalOrHonor(c.tile.kind) && !isValueHonor(view, c.tile.kind) ? 0 : 1;
  let push = cands.filter(c => c.shanten === bestSh && !(c.action as { riichi?: boolean }).riichi)
    .sort((a, b) => outside(a) - outside(b) || b.accept - a.accept || a.value - b.value || (isHonor(b.tile.kind) ? 1 : 0) - (isHonor(a.tile.kind) ? 1 : 0))[0] ?? cands[0];
  // Nonna Rita plays her best few choices forward in her head and keeps the one that wins most often.
  let lookedAhead = false, simulatedShare = -1;
  const la = p.skill.lookahead;
  if (la && bestSh <= 2 && view.players[view.seat].riichi === 'none') {
    const top = cands.filter(c => c.shanten === bestSh && !(c.action as { riichi?: boolean }).riichi && outside(c) === outside(push))
      .sort((a, b) => b.accept - a.accept).slice(0, la.candidates);
    if (top.length >= 2 || threatened) {
      const out = lookaheadPick(view, top, rng, la);
      lookedAhead = out.pick !== push;
      simulatedShare = out.winShare;
      push = out.pick;
    }
  }

  if (threatened && view.players[view.seat].riichi === 'none' && !p.habits.neverFolds && p.skill.pushFold === 'value') {
    // Weigh it: chance to win × what the hand is worth, against chance to deal in × what that usually costs.
    const rest = view.hand.filter(t => t.id !== push.tile.id);
    const value = estimateHandValue(view, rest.map(t => t.kind), rest.filter(t => t.red).length).points;
    const winChance = simulatedShare >= 0 ? simulatedShare
      : bestSh <= 0 ? Math.min(0.55, Math.max(0.1, push.accept * 0.05)) : bestSh === 1 ? 0.12 : 0.03;
    if (winChance * value < push.danger * 0.15 * 7000) {
      const safest = cands.filter(c => !(c.action as { riichi?: boolean }).riichi).sort((a, b) => a.danger - b.danger || a.shanten - b.shanten)[0];
      return { action: safest.action, reason: `My hand isn't worth the risk right now, so I fold: ${name(safest.tile.kind)} is my safest tile.` };
    }
    if (push.danger > 0.3) return { action: push.action, reason: `It's worth the risk: my hand is ${bestSh <= 0 ? 'ready' : 'close'} and worth about ${value.toLocaleString('en-US')}, so I push ${name(push.tile.kind)}.` };
  }
  if (threatened && view.players[view.seat].riichi === 'none' && !p.habits.neverFolds && p.skill.pushFold === 'threshold') {
    // Ready hands push a little further; a cautious player stays cautious even then.
    const limit = bestSh >= 1 ? p.habits.foldThreshold : Math.min(0.8, p.habits.foldThreshold * 2);
    if (push.danger > limit) {
      const safest = cands.filter(c => !(c.action as { riichi?: boolean }).riichi)
        .map(c => ({ c, tie: rng.next() }))
        .sort((a, b) => a.c.danger - b.c.danger || (p.skill.safety === 'little' ? a.tie - b.tie : b.c.shanten - a.c.shanten))[0].c;
      const why = safest.danger === 0 ? `the riichi player can't win on it (genbutsu)` : `it's the least dangerous tile I hold`;
      return { action: safest.action, reason: `Someone is in riichi, so I'm folding: I throw ${name(safest.tile.kind)} because ${why}.` };
    }
  }

  const habit = beginnerHabit(view, cands, push, bestSh, p, rng);
  if (habit) return habit;

  const riichiOpts = cands.filter(c => (c.action as { riichi?: boolean }).riichi);
  if (riichiOpts.length && p.skill.riichiChoice === 'value') {
    // Stay quiet (dama) only when the hand already has a yaku and is big without riichi.
    let r = riichiOpts.sort((a, b) => b.accept - a.accept)[0];
    if (la) r = riichiOpts.find(c => c.tile.kind === push.tile.kind) ?? r;
    if (p.habits.trickyWaits) {
      // Among near-equal waits, pick the one that looks safe to others: suji of my own discards, or honors.
      const mine = view.players[view.seat].discards.map(d => d.tile.kind);
      const looksSafe = (c: Candidate) => {
        const rest = view.hand.filter(t => t.id !== c.tile.id).map(t => t.kind);
        return acceptance(rest, view.players[view.seat].melds.length, visibleCounts(view))
          .filter(x => isHonor(x.kind) || mine.some(d => !isHonor(d) && Math.floor(d / 9) === Math.floor(x.kind / 9) && Math.abs((d % 9) - (x.kind % 9)) === 3)).length;
      };
      r = riichiOpts.filter(c => c.accept >= r.accept - 1).sort((a, b) => looksSafe(b) - looksSafe(a) || b.accept - a.accept)[0];
    }
    const rest = view.hand.filter(t => t.id !== r.tile.id);
    const est = estimateHandValue(view, rest.map(t => t.kind), rest.filter(t => t.red).length);
    // Riichi nearly always pays; a strong player stays quiet only when the hand is already big without it.
    const big = est.han - 1 >= 4;
    const ws = waits(rest.map(t => t.kind), view.players[view.seat].melds.length);
    const quietView = { ...view, hand: rest };
    const yakuOnEveryWait = ws.length > 0 && ws.every(k => winHan({ ...quietView, claimTile: { id: -1, kind: k, red: false } }, { type: 'ron' } as Action) > 0);
    const damaWorth = yakuOnEveryWait && (big || rng.next() < (p.habits.damaLean ?? 0));
    if (!damaWorth) return { action: r.action, reason: `My hand is ready (tenpai), so I declare riichi, discarding ${name(r.tile.kind)}.` };
    if (damaWorth) {
      const quiet = cands.find(c => c.tile.id === r.tile.id && !(c.action as { riichi?: boolean }).riichi);
      if (quiet) return { action: quiet.action, reason: `I'm ready, but I stay quiet: the hand already has a yaku${big ? ' and is worth plenty' : ', and nobody will see it coming'}.` };
    }
  }
  if (riichiOpts.length && p.skill.riichiChoice === 'eager' && rng.next() < p.habits.riichiEagerness) {
    let r = riichiOpts.sort((a, b) => b.accept - a.accept)[0];
    if (la) r = riichiOpts.find(c => c.tile.kind === push.tile.kind) ?? r;
    if (p.habits.trickyWaits) {
      // Among near-equal waits, pick the one that looks safe to others: suji of my own discards, or honors.
      const mine = view.players[view.seat].discards.map(d => d.tile.kind);
      const looksSafe = (c: Candidate) => {
        const rest = view.hand.filter(t => t.id !== c.tile.id).map(t => t.kind);
        return acceptance(rest, view.players[view.seat].melds.length, visibleCounts(view))
          .filter(x => isHonor(x.kind) || mine.some(d => !isHonor(d) && Math.floor(d / 9) === Math.floor(x.kind / 9) && Math.abs((d % 9) - (x.kind % 9)) === 3)).length;
      };
      r = riichiOpts.filter(c => c.accept >= r.accept - 1).sort((a, b) => looksSafe(b) - looksSafe(a) || b.accept - a.accept)[0];
    }
    return { action: r.action, reason: `My hand is ready (tenpai), so I declare riichi, discarding ${name(r.tile.kind)}.` };
  }
  return {
    action: push.action,
    reason: lookedAhead ? `I played it out in my head: keeping these tiles wins most often, so I throw ${name(push.tile.kind)}.`
      : bestSh <= 0
      ? `I'm one tile from winning; ${name(push.tile.kind)} is the tile I need least.`
      : `${name(push.tile.kind)} helps my hand least — I'm ${bestSh} step${bestSh > 1 ? 's' : ''} from ready, and ${push.accept} tiles would improve it.`,
  };
}

/** A ★ sometimes plays like a beginner: keeps pairs and pretty tiles, throws a middle tile instead. Never breaks a ready hand.
 *  The reason says it's a habit, never that it's the best play. */
function beginnerHabit(view: PlayerView, cands: Candidate[], push: Candidate, bestSh: number, p: Personality, rng: Rng): BotDecision | null {
  if (p.skill.habitNoise <= 0 || bestSh < 1 || rng.next() >= p.skill.habitNoise) return null;
  const count = (k: TileKind) => view.hand.filter(t => t.kind === k).length;
  const fondness = (k: TileKind) => (count(k) >= 2 ? 3 : 0) + (isHonor(k) ? 2 : isTerminalOrHonor(k) ? 1 : 0);
  const pick = cands.filter(c => c.shanten <= bestSh + 1 && !(c.action as { riichi?: boolean }).riichi)
    .sort((a, b) => fondness(a.tile.kind) - fondness(b.tile.kind) || a.shanten - b.shanten || b.accept - a.accept)[0];
  if (!pick || pick.tile.kind === push.tile.kind) return null;
  const k = push.tile.kind;
  const reason = count(k) >= 2 ? `I'm keeping my pairs; they feel strong. I throw ${name(pick.tile.kind)} instead.`
    : k >= 31 ? `I just like keeping my dragons, so I throw ${name(pick.tile.kind)}.`
    : k >= 27 ? `I just like keeping my winds, so I throw ${name(pick.tile.kind)}.`
    : `I'll hold on to the tiles I like and throw ${name(pick.tile.kind)}.`;
  return { action: pick.action, reason };
}

function decideClaim(view: PlayerView, legal: Action[], p: Personality, rng: Rng): BotDecision {
  const pass: Action = { type: 'pass' };
  const tile = view.claimTile;
  if (!tile) return { action: pass, reason: 'Nothing to call.' };
  const meldCount = view.players[view.seat].melds.length;
  const kinds = view.hand.map(t => t.kind);
  const before = shanten(kinds, meldCount);
  const seatWind = 27 + ((view.seat - view.dealer + 4) % 4);
  const yakuhai = tile.kind >= 31 || tile.kind === seatWind || tile.kind === view.roundWind;
  // A tanyao lover calls toward all-simples even with a couple of outside tiles left to throw.
  const slack = 1 + Math.round((p.habits.tanyaoLean ?? 0) * 1.5);
  const allSimple = view.rules.kuitan && [...kinds, tile.kind].filter(k => !isTerminalOrHonor(k)).length >= kinds.length - slack;
  // An open kan on someone's discard: rare. It opens the hand and turns a new dora for everyone, so only when the set
  // scores (a value tile) or the hand is already open, it doesn't slow the hand, nobody else is in riichi, and the player likes to call.
  const openKan = legal.find((a): a is Extract<Action, { type: 'kan' }> => a.type === 'kan' && a.variant === 'open');
  if (openKan) {
    const handOpen = view.players[view.seat].melds.some(m => m.open);
    const otherRiichi = view.players.some((pl, i) => i !== view.seat && pl.riichi !== 'none');
    const rest = kinds.filter(k => k !== tile.kind);
    const slows = shanten(rest, meldCount + 1) > before;
    if ((yakuhai || (handOpen && kanKeepsYaku(view, tile.kind))) && !slows && (!otherRiichi || p.habits.neverFolds) && rng.next() < p.habits.callEagerness * 0.6)
      return { action: openKan, reason: `I call kan on the ${name(tile.kind)}${yakuhai ? ' — a value tile, so the set scores' : ''}: one more dora and a replacement draw.` };
  }
  for (const a of legal) {
    if (a.type !== 'pon' && a.type !== 'chi') continue;
    const used = a.type === 'pon' ? [tile.kind, tile.kind] : a.tileIds.map(id => view.hand.find(t => t.id === id)!.kind);
    const rest = [...kinds];
    used.forEach(k => rest.splice(rest.indexOf(k), 1));
    // after a call you discard one; best case shanten of remaining 3n+1 tiles minus one discard
    let after = 99;
    for (let i = 0; i < rest.length; i++) after = Math.min(after, shanten(rest.filter((_, j) => j !== i), meldCount + 1));
    const meldSimple = used.every(k => !isTerminalOrHonor(k)) && !isTerminalOrHonor(tile.kind);
    const melds = view.players[view.seat].melds;
    // A value-tile set already down is the yaku: any call that speeds the hand up is fine.
    const valueSetDown = melds.some(m => m.type !== 'chi' && isValueHonor(view, m.kinds[0]));
    // Otherwise only all-simples can work, and only if every set so far is simple too.
    const simplesPath = allSimple && meldSimple && melds.every(m => m.kinds.every(k => !isTerminalOrHonor(k)));
    const hasYakuPath = (a.type === 'pon' && yakuhai) || valueSetDown || simplesPath;
    const eager = a.type === 'chi' || !yakuhai ? Math.min(1, p.habits.callEagerness + (simplesPath ? (p.habits.tanyaoLean ?? 0) * 0.3 : 0)) : p.habits.callEagerness;
    if (after < before && hasYakuPath && (yakuhai || rng.next() < eager)) {
      return { action: a, reason: a.type === 'pon'
        ? `I call pon on ${name(tile.kind)}${yakuhai ? ' — a value tile, so the hand has a yaku' : ''}.`
        : `I call chi with ${name(tile.kind)} to speed up ${valueSetDown ? 'the hand; my value-tile set is already the yaku' : 'an all-simples hand'}.` };
    }
  }
  return { action: pass, reason: `I let ${kindLabel(tile.kind)} go; calling wouldn't help enough.` };
}

export function decide(view: PlayerView, legal: Action[], p: Personality, rng: Rng): BotDecision {
  const win = legal.find(a => a.type === 'tsumo' || a.type === 'ron');
  // In riichi the hand can't grow any more, so even a big-hand player takes what he gets.
  if (win && p.habits.minHan && view.players[view.seat].riichi === 'none' && view.liveCount > 10 && !lastHandOfGame(view) && winHan(view, win) < p.habits.minHan) {
    const reason = `Under ${p.habits.minHan} han? Not worth it — I'm playing for more.`;
    if (win.type === 'ron') return { action: { type: 'pass' }, reason };
    const turn = decideTurn(view, legal.filter(a => a.type !== 'tsumo'), p, rng);
    return { action: turn.action, reason: turn.action.type === 'kan' ? `${reason} ${turn.reason}` : reason };
  }
  if (win) return { action: win, reason: win.type === 'tsumo' ? 'I drew my winning tile — tsumo!' : 'That tile completes my hand — ron!' };
  if (view.awaiting.kind === 'claims') return decideClaim(view, legal, p, rng);
  return decideTurn(view, legal, p, rng);
}

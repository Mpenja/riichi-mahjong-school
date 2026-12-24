import type { Action } from '../engine/round';
import type { PlayerView } from '../engine/view';
import type { Rng } from '../engine/rng';
import { acceptance, shanten } from '../engine/shanten';
import { isHonor, isTerminalOrHonor, kindLabel, termForTile, type Tile, type TileKind } from '../engine/tiles';
import { tileDanger, visibleCounts } from './danger';
import type { Personality } from './personality';

export { tileDanger } from './danger';

export interface BotDecision { action: Action; reason: string }

const name = (k: TileKind) => termForTile(k).english;

interface Candidate { tile: Tile; action: Action; shanten: number; accept: number; danger: number; value: number }

function valueBias(view: PlayerView, k: TileKind, p: Personality): number {
  // keep value honors (dragons, own/round wind) when chasing bigger hands
  const seatWind = 27 + ((view.seat - view.dealer + 4) % 4);
  const valuable = k >= 31 || k === seatWind || k === view.roundWind;
  const dora = view.doraIndicators.some(t => (t.kind < 27 ? t.kind - (t.kind % 9) + ((t.kind % 9) + 1) % 9 : t.kind <= 30 ? 27 + ((t.kind - 26) % 4) : 31 + ((t.kind - 30) % 3)) === k);
  return (valuable ? 0.5 + p.habits.bigHandBias : 0) + (dora ? 1 : 0) + (isTerminalOrHonor(k) && !valuable ? -0.3 : 0);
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
    const sh = shanten(rest, meldCount);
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

function decideTurn(view: PlayerView, legal: Action[], p: Personality, rng: Rng): BotDecision {
  const abortive = legal.find(a => a.type === 'abortive');
  if (abortive) return { action: abortive, reason: 'Nine different terminals and honors on my first draw — I call an abortive draw.' };
  const cands = evaluateDiscards(view, legal, p);
  if (!cands.length) return { action: legal[0], reason: 'Only one thing I can do.' };
  const threatened = view.players.some((pl, i) => i !== view.seat && pl.riichi !== 'none');
  const bestSh = Math.min(...cands.map(c => c.shanten));
  const push = cands.filter(c => c.shanten === bestSh && !(c.action as { riichi?: boolean }).riichi)
    .sort((a, b) => b.accept - a.accept || a.value - b.value || (isHonor(b.tile.kind) ? 1 : 0) - (isHonor(a.tile.kind) ? 1 : 0))[0] ?? cands[0];

  if (threatened && view.players[view.seat].riichi === 'none' && !p.habits.neverFolds) {
    const limit = bestSh >= 1 ? p.habits.foldThreshold : Math.min(1, p.habits.foldThreshold + 0.3);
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
  if (riichiOpts.length && rng.next() < p.habits.riichiEagerness) {
    const r = riichiOpts.sort((a, b) => b.accept - a.accept)[0];
    return { action: r.action, reason: `My hand is ready (tenpai), so I declare riichi, discarding ${name(r.tile.kind)}.` };
  }
  return {
    action: push.action,
    reason: bestSh <= 0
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
  const allSimple = view.rules.kuitan && [...kinds, tile.kind].filter(k => !isTerminalOrHonor(k)).length >= kinds.length - 1;
  for (const a of legal) {
    if (a.type !== 'pon' && a.type !== 'chi') continue;
    const used = a.type === 'pon' ? [tile.kind, tile.kind] : a.tileIds.map(id => view.hand.find(t => t.id === id)!.kind);
    const rest = [...kinds];
    used.forEach(k => rest.splice(rest.indexOf(k), 1));
    // after a call you discard one; best case shanten of remaining 3n+1 tiles minus one discard
    let after = 99;
    for (let i = 0; i < rest.length; i++) after = Math.min(after, shanten(rest.filter((_, j) => j !== i), meldCount + 1));
    const hasYakuPath = (a.type === 'pon' && yakuhai) || allSimple;
    if (after < before && hasYakuPath && (yakuhai || rng.next() < p.habits.callEagerness)) {
      return { action: a, reason: a.type === 'pon'
        ? `I call pon on ${name(tile.kind)}${yakuhai ? ' — a value tile, so the hand has a yaku' : ''}.`
        : `I call chi with ${name(tile.kind)} to speed up an all-simples hand.` };
    }
  }
  return { action: pass, reason: `I let ${kindLabel(tile.kind)} go; calling wouldn't help enough.` };
}

export function decide(view: PlayerView, legal: Action[], p: Personality, rng: Rng): BotDecision {
  const win = legal.find(a => a.type === 'tsumo' || a.type === 'ron');
  if (win) return { action: win, reason: win.type === 'tsumo' ? 'I drew my winning tile — tsumo!' : 'That tile completes my hand — ron!' };
  if (view.awaiting.kind === 'claims') return decideClaim(view, legal, p, rng);
  return decideTurn(view, legal, p, rng);
}

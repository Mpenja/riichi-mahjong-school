import type { GameEvent } from '../engine/events';
import { discardPreview } from '../engine/riichiPreview';
import type { Action } from '../engine/round';
import { waits } from '../engine/shanten';
import type { PlayerView } from '../engine/view';
import { safetyMarks } from './safety';
import { shapeAfterCall, yakuInReach } from './yakuReach';

export type MomentId = 'no_yaku_call' | 'first_call' | 'first_riichi_chance' | 'first_tenpai' | 'furiten' | 'opponent_riichi' | 'dealt_into_riichi' | 'nine_terminals';
export const MOMENT_IDS: MomentId[] = ['no_yaku_call', 'first_call', 'first_riichi_chance', 'first_tenpai', 'furiten', 'opponent_riichi', 'dealt_into_riichi', 'nine_terminals'];

export interface MomentCount { shown: number; good: number }
export type CoachState = Record<MomentId, MomentCount>;
export type Stage = 'pause' | 'nudge' | 'silent';
/** A teaching moment to show now: which tiles to light, and the call it is about (if any). */
export interface Moment { id: MomentId; stage: Stage; tiles: number[]; action?: Action }

export const PAUSES = 2, GOOD_TO_SILENCE = 2, STRICT_GOOD = 3;

export function emptyCoach(): CoachState {
  return Object.fromEntries(MOMENT_IDS.map(id => [id, { shown: 0, good: 0 }])) as CoachState;
}

export function stageOf(id: MomentId, s: CoachState): Stage {
  const c = s[id] ?? { shown: 0, good: 0 };
  if (id === 'no_yaku_call') return c.good < STRICT_GOOD ? 'pause' : 'nudge';
  if (c.shown < PAUSES) return 'pause';
  return c.good < GOOD_TO_SILENCE ? 'nudge' : 'silent';
}

/** A moment's card or nudge was shown. */
export function markShown(s: CoachState, id: MomentId): CoachState {
  const c = s[id] ?? { shown: 0, good: 0 };
  return { ...s, [id]: { ...c, shown: c.shown + 1 } };
}
/** The player handled a shown moment well. */
export function markGood(s: CoachState, id: MomentId): CoachState {
  const c = s[id] ?? { shown: 0, good: 0 };
  return { ...s, [id]: { ...c, good: c.good + 1 } };
}

/** Only the first (most important) moment is shown, so only it is judged and counted; the rest keep their pauses for later. */
export function planDecision(ms: Moment[]): { show: Moment | null; judge: MomentId[] } {
  return ms.length ? { show: ms[0], judge: [ms[0].id] } : { show: null, judge: [] };
}

export function recordMoment(s: CoachState, id: MomentId, good: boolean): CoachState {
  const c = s[id] ?? { shown: 0, good: 0 };
  return { ...s, [id]: { shown: c.shown + 1, good: c.good + (good ? 1 : 0) } };
}

type Call = Extract<Action, { type: 'chi' | 'pon' | 'kan' }>;
const isCall = (a: Action): a is Call => a.type === 'chi' || a.type === 'pon' || (a.type === 'kan' && a.variant === 'open');
const hasYakuAfter = (view: PlayerView, a: Call) => yakuInReach(shapeAfterCall(view, a), true).length > 0;
const callTiles = (view: PlayerView, a: Call): number[] => a.type === 'chi'
  ? [...a.tileIds]
  : view.hand.filter(t => t.kind === view.claimTile!.kind).slice(0, a.type === 'pon' ? 2 : 3).map(t => t.id);

/** The moments to teach before you choose, most important first. None when the coach is off or every one is silent. */
export function momentsBeforeDecision(view: PlayerView, legal: Action[], s: CoachState, enabled: boolean): Moment[] {
  if (!enabled) return [];
  const out: Moment[] = [];
  const add = (id: MomentId, tiles: number[], action?: Action) => {
    const stage = stageOf(id, s);
    if (stage !== 'silent') out.push({ id, stage, tiles, ...(action ? { action } : {}) });
  };
  const me = view.players[view.seat];

  // nine or more different terminals and honors on the first draw: call the hand off, or play on toward thirteen orphans
  if (legal.some(a => a.type === 'abortive')) add('nine_terminals', view.hand.filter(t => t.kind >= 27 || t.kind % 9 === 0 || t.kind % 9 === 8).map(t => t.id));

  const calls = legal.filter(isCall);
  if (calls.length && view.claimTile && !legal.some(a => a.type === 'ron')) {
    const bare = calls.find(a => !hasYakuAfter(view, a));
    if (bare) add('no_yaku_call', callTiles(view, bare), bare);
    else add('first_call', callTiles(view, calls[0]), calls[0]);
  }

  // a winning tile goes by while you're furiten on your own discards
  if (view.claimTile && !legal.some(a => a.type === 'ron')) {
    const ws = waits(view.hand.map(t => t.kind), me.melds.length);
    const ownWaits = me.discards.filter(d => ws.includes(d.tile.kind));
    if (ws.includes(view.claimTile.kind) && ownWaits.length) add('furiten', ownWaits.map(d => d.tile.id));
  }

  const discards = legal.filter((a): a is Extract<Action, { type: 'discard' }> => a.type === 'discard');
  if (discards.length && me.riichi === 'none') {
    const plain = discards.filter(a => !a.riichi);
    const previews = plain.map(a => ({ a, p: discardPreview(view, a.tileId, false) })).filter(x => x.p.waits.length);
    const furitenOnes = previews.filter(x => x.p.furiten);
    if (furitenOnes.length) {
      const ws = new Set(furitenOnes.flatMap(x => x.p.waits.map(w => w.kind)));
      add('furiten', me.discards.filter(d => ws.has(d.tile.kind)).map(d => d.tile.id));
    }
    if (discards.some(a => a.riichi)) add('first_riichi_chance', discards.filter(a => a.riichi).map(a => a.tileId));
    if (previews.length) add('first_tenpai', previews.map(x => x.a.tileId));
  }

  const order: MomentId[] = ['nine_terminals', 'no_yaku_call', 'furiten', 'first_riichi_chance', 'first_tenpai', 'first_call'];
  return out.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

/** A moment raised by what just happened at the table. */
export function momentFromEvents(events: GameEvent[], view: PlayerView): MomentId | null {
  for (const e of events) {
    if (e.type === 'riichi' && e.seat !== view.seat) return 'opponent_riichi';
    if (e.type === 'win' && e.result.type === 'win' && e.result.wins.some(w => w.from === view.seat && view.players[w.seat].riichi !== 'none')) return 'dealt_into_riichi';
  }
  return null;
}

/** Whether the choice made at this moment was a good one (design section 4, "handled well"). */
export function judge(id: MomentId, chosen: Action, view: PlayerView): boolean {
  switch (id) {
    case 'nine_terminals': return true;   // both choices are fine; the card is about knowing you have one
    case 'no_yaku_call': return isCall(chosen) ? hasYakuAfter(view, chosen) : true;
    case 'first_tenpai': return chosen.type !== 'discard' || discardPreview(view, chosen.tileId, !!chosen.riichi).waits.length > 0;
    case 'furiten': {
      if (chosen.type !== 'discard') return true;
      const p = discardPreview(view, chosen.tileId, !!chosen.riichi);
      if (!p.furiten) return true;
      // fine if every ready discard is furiten anyway
      return !view.hand.some(t => { const q = discardPreview(view, t.id, false); return q.waits.length && !q.furiten; });
    }
    case 'opponent_riichi': {
      if (chosen.type !== 'discard') return true;
      const m = safetyMarks(view).get(chosen.tileId);
      return m === 'genbutsu' || m === 'suji';
    }
    default: return true;
  }
}

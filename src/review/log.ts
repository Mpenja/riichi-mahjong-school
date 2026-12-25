import { decide } from '../ai/basicBot';
import { personalityById } from '../ai/personality';
import type { Rng } from '../engine/rng';
import { applyAction, legalActions, viewFor, type Action, type RoundState } from '../engine/round';
import type { Seat } from '../engine/tiles';

/** One move of a hand: who, what, why (bots only), and the round before and after. Round states are immutable, so keeping them is cheap. */
export interface LogStep { seat: Seat; action: Action; reason: string | null; before: RoundState; after: RoundState }
/** The hand just played, every move in order (passes on calls included; the review leaves those out). */
export interface HandLog { start: RoundState; steps: LogStep[]; names: string[] }

export const emptyLog = (start: RoundState, names: string[]): HandLog => ({ start, steps: [], names });

/** Adds a move. Mutates the log in place: it is only ever built by the one game loop that owns it. */
export function logMove(log: HandLog, step: LogStep): void { log.steps.push(step); }

/** Plays a whole hand with bots in every seat, logging it (tests and tools). */
export function playLoggedHand(start: RoundState, ids: string[], rng: Rng, names: string[]): HandLog {
  const log = emptyLog(start, names);
  let r = start, guard = 0;
  while (!r.result) {
    // the same order as the game: on a claim, the computer players answer first and you last
    const claim = r.awaiting.kind === 'claims' ? r.awaiting.seats : [];
    const seat: Seat = r.awaiting.kind === 'turn' ? r.awaiting.seat : (claim.find(x => x !== 0) ?? claim[0]);
    const d = decide(viewFor(r, seat), legalActions(r, seat), personalityById(ids[seat]), rng);
    const after = applyAction(r, seat, d.action).state;
    logMove(log, { seat, action: d.action, reason: d.reason, before: r, after });
    r = after;
    if (++guard > 5000) throw new Error('runaway hand');
  }
  return log;
}

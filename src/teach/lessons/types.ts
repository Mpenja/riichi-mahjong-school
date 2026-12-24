import type { RoundPresetSpec } from '../../engine/preset';
import type { Action } from '../../engine/round';
import type { Seat, TileKind } from '../../engine/tiles';

/** A scripted discard: a named tile, or the tile the seat just drew; optionally declaring riichi. */
export interface ScriptedDiscard { seat: Seat; discard: string | 'drawn'; riichi?: boolean }

/** A deal for a lesson step: who deals, the tiles, and discards that happen before the step's question. */
/** `lastHand`: the table is the last hand of an East-only game (East 4) with these scores (lesson 18). */
export interface LessonDeal { dealer: Seat; spec: RoundPresetSpec; before?: ScriptedDiscard[]; lastHand?: { scores: [number, number, number, number] } }

export type StepExpect = { kind: 'tapTile'; tileKinds: TileKind[] } | { kind: 'action'; type: Action['type']; riichi?: boolean } | { kind: 'next' };

/** One step: a short card (at most three sentences), maybe a new deal, tiles to light, and what the player should do. */
export interface LessonStep {
  title?: string; text: string; deal?: LessonDeal;
  /** Discards played on the table as it stands (after `deal`), before the step's question. */
  play?: ScriptedDiscard[];
  highlight?: TileKind[]; expect?: StepExpect; wrongHint?: string;
}

/** `hand`: one practice hand; `eastGame`: a whole East-only game (lesson 12); `lastHand`: the last hand of an East-only game, you 2nd (lesson 18). */
export interface Lesson {
  id: number; title: string; kanji?: string; steps: LessonStep[]; practice: 'hand' | 'eastGame' | 'lastHand';
  /** Lessons 13+: practice follows the player's own teaching settings. */
  advanced?: boolean;
  /** Who sits at the practice table (right, across, left). Default: three ★ players. */
  opponents?: [string, string, string];
  /** Hide the safe-tile markers during the cards and puzzles (they would give the answers away). */
  hideSafety?: boolean;
}

export interface StepInput { tileKind?: TileKind; action?: Action; next?: boolean }

export function stepAccepts(step: LessonStep, input: StepInput): boolean {
  const e = step.expect ?? { kind: 'next' };
  if (e.kind === 'next') return !!input.next;
  if (e.kind === 'tapTile') return input.tileKind !== undefined && e.tileKinds.includes(input.tileKind);
  if (input.action?.type !== e.type) return false;
  return !e.riichi || (input.action.type === 'discard' && !!input.action.riichi);
}

/** Where the lesson goes after this input: the next step, or the same one with a hint. Never stuck: any step can be retried. */
export function advance(lesson: Lesson, index: number, input: StepInput): { index: number; hint: string | null } {
  const step = lesson.steps[index];
  if (stepAccepts(step, input)) return { index: index + 1, hint: null };
  return { index, hint: step.wrongHint ?? 'Not quite. Try again.' };
}

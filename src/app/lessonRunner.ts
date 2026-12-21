import { newGameWithPreset, type PlayerSlot } from '../engine/game';
import { applyAction, legalActions, type Action, type RoundState } from '../engine/round';
import type { Ruleset } from '../engine/rules';
import { parseKinds, type Seat } from '../engine/tiles';
import type { InputGate } from '../render/input';
import type { Rect } from '../render/layout';
import { showLessonCard } from '../render/lessonCard';
import { advance, type Lesson, type LessonDeal, type StepInput } from '../teach/lessons/types';
import type { GameController } from './controller';

export interface LessonDeps {
  ctl: GameController; gate: InputGate; rules: Ruleset; players: PlayerSlot[];
  area(): Rect;
  /** Plays the practice hand vs ★ players with the coach on. */
  practice(): Promise<void>;
}

/** Deal the step's tiles, then play its scripted discards, passing every call offer except yours. */
export function dealFor(d: LessonDeal, rules: Ruleset, players: PlayerSlot[]) {
  const g = newGameWithPreset(rules, 1, players, d.spec, d.dealer);
  let r: RoundState = g.round;
  for (const b of d.before ?? []) {
    const t = r.players[b.seat].hand.find(x => x.kind === parseKinds(b.discard)[0])!;
    r = applyAction(r, b.seat, { type: 'discard', tileId: t.id }).state;
    while (r.awaiting.kind === 'claims' && r.awaiting.seats.some(s => s !== 0)) {
      const other = r.awaiting.seats.find(s => s !== 0)! as Seat;
      r = applyAction(r, other, { type: 'pass' }).state;
    }
  }
  return { ...g, round: r };
}

/** Runs one lesson on the real table. 'done' after the practice hand, 'quit' if the player leaves. */
export async function runLesson(lesson: Lesson, deps: LessonDeps): Promise<'done' | 'quit'> {
  const { ctl, gate } = deps;
  let i = 0, hint: string | null = null;
  const n = lesson.steps.length;
  while (i < n) {
    const step = lesson.steps[i];
    if (step.deal && hint === null) ctl.game = dealFor(step.deal, deps.rules, deps.players);
    const round = ctl.game!.round;
    ctl.coachTiles = step.highlight ? round.players[0].hand.filter(t => step.highlight!.includes(t.kind)).map(t => t.id) : [];
    ctl.redraw();
    const expect = step.expect ?? { kind: 'next' as const };
    const card = showLessonCard(deps.area(), { lesson: `Lesson ${lesson.id}`, step: `${i + 1} of ${n}`, title: step.title, text: step.text, hint, button: expect.kind === 'next' ? 'next' : null });
    let input: StepInput;
    if (expect.kind === 'next') {
      if ((await card.choice) === 'quit') return quit(deps);
      input = { next: true };
    } else {
      const legal = legalActions(round, 0).filter(a => expect.kind === 'action' || a.type === 'discard');
      const picked = await Promise.race([gate.offer(legal), card.choice.then(c => c)]);
      if (picked === 'quit') { gate.cancel(); return quit(deps); }
      card.close();
      const action = picked as Action;
      if (expect.kind === 'tapTile') input = { tileKind: action.type === 'discard' ? round.players[0].hand.find(t => t.id === action.tileId)!.kind : undefined };
      else input = { action };
      const res = advance(lesson, i, input);
      if (res.hint === null && expect.kind === 'action') ctl.game = { ...ctl.game!, round: applyAction(round, 0, action).state };
      i = res.index; hint = res.hint;
      continue;
    }
    const res = advance(lesson, i, input);
    i = res.index; hint = res.hint;
  }
  ctl.coachTiles = [];
  const last = showLessonCard(deps.area(), { lesson: `Lesson ${lesson.id}`, step: 'Practice', title: 'Practice hand', text: 'Play one hand against ★ players. The coach will step in when something new comes up.', hint: null, button: 'practice' });
  if ((await last.choice) === 'quit') return quit(deps);
  await deps.practice();
  return 'done';
}

function quit(deps: LessonDeps): 'quit' {
  deps.ctl.coachTiles = [];
  document.querySelector('.lesson-card')?.remove();
  return 'quit';
}

import { newGame, newGameWithPreset, type GameState, type PlayerSlot } from '../engine/game';
import { applyAction, legalActions, startRound, type Action, type RoundState } from '../engine/round';
import type { Ruleset } from '../engine/rules';
import { EAST, parseKinds, type Seat } from '../engine/tiles';
import type { InputGate } from '../render/input';
import type { Rect } from '../render/layout';
import { showLessonCard } from '../render/lessonCard';
import { advance, type Lesson, type LessonDeal, type ScriptedDiscard, type StepInput } from '../teach/lessons/types';
import type { GameController } from './controller';

export interface LessonDeps {
  ctl: GameController; gate: InputGate; rules: Ruleset; players: PlayerSlot[];
  area(): Rect;
  /** Plays the practice (one hand, or lesson 12's East-only game) vs ★ players with the coach on. */
  practice(kind: Lesson['practice']): Promise<void>;
  /** Stops the practice when the player leaves the lesson. */
  abandonPractice(): void;
  /** Shows a finished hand's result popup inside a lesson. */
  showResult(g: GameState): Promise<void>;
}

/** Plays scripted discards on a table, passing every other seat's call offers (yours stay open). Throws on an illegal entry. */
export function playScript(r: RoundState, script: ScriptedDiscard[]): RoundState {
  for (const b of script) {
    if (r.awaiting.kind !== 'turn' || r.awaiting.seat !== b.seat) throw new Error(`lesson script: it is not seat ${b.seat}'s turn`);
    const p = r.players[b.seat];
    const t = b.discard === 'drawn' ? p.hand.find(x => x.id === p.justDrew?.id) : p.hand.find(x => x.kind === parseKinds(b.discard)[0]);
    if (!t) throw new Error(`lesson script: seat ${b.seat} has no ${b.discard}`);
    const action: Action = { type: 'discard', tileId: t.id, ...(b.riichi ? { riichi: true } : {}) };
    if (!legalActions(r, b.seat).some(a => JSON.stringify(a) === JSON.stringify(action))) throw new Error(`lesson script: seat ${b.seat} can't discard ${b.discard}${b.riichi ? ' with riichi' : ''}`);
    r = applyAction(r, b.seat, action).state;
    while (r.awaiting.kind === 'claims' && r.awaiting.seats.some(s => s !== 0)) {
      const other = r.awaiting.seats.find(s => s !== 0)! as Seat;
      r = applyAction(r, other, { type: 'pass' }).state;
    }
  }
  return r;
}

/** Deal the step's tiles, then play its scripted discards. */
export function dealFor(d: LessonDeal, rules: Ruleset, players: PlayerSlot[]): GameState {
  let g = newGameWithPreset(rules, 1, players, d.spec, d.dealer);
  if (d.lastHand) {
    const scores = d.lastHand.scores.slice();
    const base = { ...g, rules: { ...g.rules, rounds: 1 as const }, scores, firstDealer: ((d.dealer + 1) % 4) as Seat, roundWind: EAST, roundNumber: 4, handIndex: 3 };
    g = { ...base, round: startRound({ rules: base.rules, seed: 1, dealer: d.dealer, roundWind: EAST, roundNumber: 4, honba: 0, riichiSticks: 0, scores, tileSet: 'A', preset: d.spec }) };
  }
  return { ...g, round: playScript(g.round, d.before ?? []) };
}

/** The safe-tile markers show in every lesson's cards except those that hide them (the advanced puzzles). */
export const lessonSafety = (lesson: Lesson): boolean => !lesson.hideSafety;

/** The last hand of an East-only game (East 4): you are 2nd, 2,000 behind 1st, with something to play for. */
export function lastHandGame(rules: Ruleset, seed: number, players: PlayerSlot[]): GameState {
  const g = newGame({ ...rules, rounds: 1 }, seed, players);
  const s = g.rules.startingPoints, leader = ((seed % 3) + 1) as Seat;
  const scores = [0, 1, 2, 3].map(i => (i === 0 ? s + 3000 : i === leader ? s + 5000 : s - 4000));
  const dealer = ((g.firstDealer + 3) % 4) as Seat;
  const base = { ...g, scores, dealer, roundWind: EAST, roundNumber: 4, handIndex: 3 };
  return { ...base, round: startRound({ rules: base.rules, seed: (seed * 2654435761 + 3 * 40503 + 1) >>> 0, dealer, roundWind: EAST, roundNumber: 4, honba: 0, riichiSticks: 0, scores, tileSet: 'B' }) };
}

const who = (ids: string[]) => { const n = ids.map(id => id[0].toUpperCase() + id.slice(1)); return `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`; };
/** The practice card: lessons 1–12 play ★ players with the coach on; 13–18 name their table and follow your own settings. */
export function practiceText(lesson: Lesson): string {
  if (lesson.practice === 'eastGame') return 'Play a whole East-only game against ★ players. The coach will point out the big moments as they happen.';
  if (!lesson.opponents) return 'Play one hand against ★ players. The coach will step in when something new comes up.';
  const table = lesson.practice === 'lastHand' ? `The last hand of a game: you're 2nd, 2,000 behind 1st, against ${who(lesson.opponents)}.` : `Play one hand against ${who(lesson.opponents)}.`;
  return `${table} Your own Coach, Hints and Safe-tile helper settings apply.`;
}

/** Runs one lesson on the real table. 'done' after the practice hand, 'quit' if the player leaves. */
export async function runLesson(lesson: Lesson, deps: LessonDeps): Promise<'done' | 'quit'> {
  const { ctl, gate } = deps;
  let i = 0, hint: string | null = null, lastHint: string | null = null;
  const n = lesson.steps.length;
  while (i < n) {
    const step = lesson.steps[i];
    if (hint === null) {
      if (step.deal) ctl.game = dealFor(step.deal, deps.rules, deps.players);
      if (step.play) ctl.game = { ...ctl.game!, round: playScript(ctl.game!.round, step.play) };
    }
    ctl.showSafety = lessonSafety(lesson);
    if (lesson.hideSafety) { ctl.showHints = false; ctl.showReady = false; }
    const round = ctl.game!.round;
    ctl.coachTiles = step.highlight ? round.players[0].hand.filter(t => step.highlight!.includes(t.kind)).map(t => t.id) : [];
    ctl.redraw();
    const expect = step.expect ?? { kind: 'next' as const };
    const card = showLessonCard(deps.area(), { lesson: `Lesson ${lesson.id}`, step: `${i + 1} of ${n}`, title: step.title, text: step.text, hint, button: expect.kind === 'next' ? 'next' : null, pulse: hint !== null && hint === lastHint });
    lastHint = hint;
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
      if (res.hint === null && expect.kind === 'action') {
        ctl.game = { ...ctl.game!, round: applyAction(round, 0, action).state };
        ctl.redraw();
        if (ctl.game.round.result) await deps.showResult(ctl.game);
      }
      i = res.index; hint = res.hint;
      continue;
    }
    const res = advance(lesson, i, input);
    i = res.index; hint = res.hint;
  }
  ctl.coachTiles = [];
  ctl.showReady = true;
  const game = lesson.practice === 'eastGame';
  const last = showLessonCard(deps.area(), {
    lesson: `Lesson ${lesson.id}`, step: 'Practice', title: game ? 'Your first game' : lesson.practice === 'lastHand' ? 'The last hand' : 'Practice hand',
    text: practiceText(lesson),
    hint: null, button: 'practice',
  });
  if ((await last.choice) === 'quit') return quit(deps);
  const leave = document.createElement('button');
  leave.className = 'lesson-leave';
  leave.textContent = 'Leave lesson';
  document.body.append(leave);
  const left = new Promise<'left'>(res => leave.addEventListener('click', () => res('left')));
  const outcome = await Promise.race([deps.practice(lesson.practice).then(() => 'played' as const), left]);
  leave.remove();
  if (outcome === 'left') {
    deps.abandonPractice();
    document.querySelectorAll('.coach-card, .coach-nudge, .result, .explainer, .overlay, .result-bar').forEach(e => e.remove());
    return quit(deps);
  }
  return 'done';
}

function quit(deps: LessonDeps): 'quit' {
  deps.ctl.coachTiles = [];
  document.querySelector('.lesson-card')?.remove();
  return 'quit';
}

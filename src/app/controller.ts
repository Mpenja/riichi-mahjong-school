import { decide } from '../ai/basicBot';
import { emptyLog, logMove, type HandLog } from '../review/log';
import { personalityById } from '../ai/personality';
import { advanceAfterRound, agariYameOffered, type GameState } from '../engine/game';
import type { GameEvent } from '../engine/events';
import { createRng } from '../engine/rng';
import { applyAction, legalActions, viewFor, type Action, type RoundState } from '../engine/round';
import type { Seat } from '../engine/tiles';
import type { PlayerView } from '../engine/view';
import { safetyMarks } from '../teach/safety';
import { hintLine } from '../teach/hints';
import type { Hud } from '../render/hud';
import type { InputGate } from '../render/input';
import { computeTableLayout, type TableLayout } from '../render/layout';
import type { Backs, TableRenderer } from '../render/table';

export interface ControllerHooks {
  onEvents?(events: GameEvent[], state: RoundState): void | Promise<void>;
  onRoundStart?(g: GameState): Promise<void>;
  onRoundEnd?(g: GameState): Promise<void>;
  /** Agari-yame offered to you as dealer: resolve true to keep playing, false to end the game. */
  askKeepPlaying?(g: GameState): Promise<boolean>;
  onHumanDecision?(g: GameState): void | Promise<void>;
  /** Before you choose: may resolve an action itself (a coach card's choice), or null to let you choose on the table. */
  beforeHumanDecision?(view: PlayerView, legal: Action[]): Promise<Action | null>;
  /** After you chose, with the view you chose from. */
  afterHumanDecision?(view: PlayerView, action: Action): void | Promise<void>;
  onGameOver?(g: GameState): Promise<void>;
}

export class GameController {
  layout: TableLayout;
  game: GameState | null = null;
  /** Tiles the coach is talking about, lit on the table. */
  coachTiles: number[] = [];
  private paused: Promise<void> | null = null;
  /** Stops the computer players until `until` settles (an overlay such as the yaku list is open). */
  pause(until: Promise<void>) { this.paused = until.finally(() => { this.paused = null; }); }
  /** Hints switch: the how-far line. */
  showHints = false;
  /** The tenpai panel (which discards leave you ready); lessons 13–18 switch it off for their puzzles. */
  showReady = true;
  /** True while the deal (or the opening shuffle) plays. */
  dealing = false;
  /** Safety markers: on with hints, or for the rest of a hand once the coach explained an opponent's riichi. */
  showSafety = false;
  private rng = createRng(Date.now() >>> 0);
  private stopped = false;

  constructor(private renderer: TableRenderer, private hud: Hud, private gate: InputGate,
    private opts: { botDelayMs: number; backs: Backs }, private hooks: ControllerHooks = {}) {
    this.layout = computeTableLayout(window.innerWidth, window.innerHeight, safeInsets());
    hud.layout(this.layout);
    gate.onChange(() => this.redraw());
  }

  private runId = 0;
  stop() { this.stopped = true; this.runId++; this.gate.cancel(); }
  /** Abandons the game being played (a lesson's practice was left); the next run starts clean. */
  /** Whether a run is going on right now (main's deal animation uses this to stop early). */
  /** The hand being played (or just played), every move with the bots' reasons: the hand review reads it. */
  lastHand: HandLog | null = null;
  /** While the hand review is open: the moment it shows (all hands face-up), and the width its side panel takes. */
  private reviewState: RoundState | null = null;
  private reviewPanel = 0;
  private size = { w: window.innerWidth, h: window.innerHeight };

  isRunning(id: number) { return id === this.runId; }
  get currentRun() { return this.runId; }
  abandon() { this.runId++; this.gate.cancel(); }

  resize(w: number, h: number) {
    this.size = { w, h };
    const ins = safeInsets();
    this.layout = computeTableLayout(w, h, { left: ins.left, right: this.reviewPanel || ins.right });
    this.hud.layout(this.layout);
    this.redraw();
  }

  get backs(): Backs { return this.opts.backs; }
  setBacks(b: Backs) { this.opts.backs = b; this.redraw(); }

  /** Hand review: lay the table out beside a side panel `px` wide (0 when the review closes). */
  setReviewPanel(px: number) {
    const next = Math.max(0, Math.round(px));
    (window as unknown as { __reviewPanelPx?: number }).__reviewPanelPx = next;
    if (next === this.reviewPanel) return;
    this.reviewPanel = next;
    this.resize(this.size.w, this.size.h);
  }
  /** Hand review: show this moment of the hand with every hand face-up; null goes back to the live table. */
  showReview(state: RoundState | null) { this.reviewState = state; this.redraw(); }

  redraw() {
    if (this.reviewState) {
      const view = viewFor(this.reviewState, 0);
      for (const s of [1, 2, 3] as const) view.revealedHands[s] = this.reviewState.players[s].hand.map(t => ({ ...t }));
      (window as unknown as { __reviewRevealed?: number }).__reviewRevealed = Object.keys(view.revealedHands).length;
      this.renderer.setHighlights([], []);
      this.renderer.setSafety(null);
      this.renderer.render(view, this.layout, this.opts.backs);
      this.hud.waitHelper = false;
      this.hud.update(view, [], view.tileSet === 'A' ? this.opts.backs.A : this.opts.backs.B);
      this.hud.setHint(null);
      this.hud.setSafetyAttrs(null);
      return;
    }
    if (!this.game) return;
    const r = this.game.round;
    const view = viewFor(r, 0);
    const legal = this.gate.pending ? this.gate.offered : [];
    const riichi = this.gate.armed ? this.gate.riichiTiles() : this.coachTiles;
    const dim = this.gate.armed ? view.hand.filter(t => !riichi.includes(t.id)).map(t => t.id) : [];
    this.renderer.setHighlights(riichi, dim);
    this.renderer.setSafety(this.showSafety ? safetyMarks(view) : null);
    this.renderer.render(view, this.layout, this.opts.backs);
    this.hud.readyHelper = this.showReady;
    this.hud.waitHelper = this.showHints && !this.dealing;   // the while-you-wait strip is a hint; not while the deal plays
    this.hud.update(view, legal, view.tileSet === 'A' ? this.opts.backs.A : this.opts.backs.B);
    this.hud.setHint(this.showHints && legal.some(a => a.type === 'discard') ? hintLine(view) : null);
    this.hud.setSafetyAttrs(this.showSafety ? safetyMarks(view) : null);
  }

  /** One move; `live()` is checked after every wait, so an abandoned game never touches the table again. */
  private async step(r: RoundState, live: () => boolean = () => true): Promise<RoundState> {
    let seat: Seat;
    if (r.awaiting.kind === 'claims') {
      const bots = r.awaiting.seats.filter(s => s !== 0);
      seat = bots.length ? bots[0] : 0;
    } else if (r.awaiting.kind === 'turn') seat = r.awaiting.seat;
    else return r;
    const legal = legalActions(r, seat);
    let action: Action;
    let reason: string | null = null;
    if (seat === 0) {
      this.game = { ...this.game!, round: r };
      await this.hooks.onHumanDecision?.(this.game);
      if (!live()) return r;
      const view = viewFor(r, 0);
      this.redraw();
      const fromCoach = (await this.hooks.beforeHumanDecision?.(view, legal)) ?? null;
      if (!live()) return r;
      if (fromCoach && legal.some(a => JSON.stringify(a) === JSON.stringify(fromCoach))) action = fromCoach;
      else {
        const p = this.gate.offer(legal);
        this.redraw();
        action = await p;
      }
      if (!live()) return r;
      await this.hooks.afterHumanDecision?.(view, action);
    } else {
      while (this.paused) await this.paused;
      if (!live()) return r;
      const slot = this.game!.players[seat];
      const persona = personalityById(slot.kind === 'bot' ? slot.botId : 'enzo');
      ({ action, reason } = decide(viewFor(r, seat), legal, persona, this.rng));
    }
    const { state, events } = applyAction(r, seat, action);
    if (this.lastHand) logMove(this.lastHand, { seat, action, reason, before: r, after: state });
    this.game = { ...this.game!, round: state };
    const visible = events.some(e => e.type !== 'draw' || e.seat === 0);
    if (seat !== 0 && r.awaiting.kind === 'claims' && !events.length) return state; // a silent pass
    this.redraw();
    await this.hooks.onEvents?.(events, state);
    if (!live()) return state;
    if (visible && seat !== 0) await this.renderer.play(events, this.opts.botDelayMs);
    return state;
  }

  /** Plays a game; with oneHand, stops after the first hand's result (lesson practice). */
  async run(g: GameState, opts: { oneHand?: boolean } = {}): Promise<GameState> {
    const id = ++this.runId;
    const live = () => !this.stopped && id === this.runId;
    this.game = g;
    while (!this.game.over && live()) {
      await this.hooks.onRoundStart?.(this.game);
      if (!live() || !this.game) break;
      let r = this.game.round;
      this.lastHand = emptyLog(r, []);
      this.redraw();
      while (!r.result && live()) r = await this.step(r, live);
      if (!live()) break;
      this.game = { ...this.game, round: r };
      this.redraw();
      await this.hooks.onRoundEnd?.(this.game);
      if (opts.oneHand || !live()) return this.game;
      const yours = agariYameOffered(this.game) && this.game.players[this.game.dealer].kind === 'human';
      const keepPlaying = yours ? (await this.hooks.askKeepPlaying?.(this.game)) ?? false : false;
      this.game = advanceAfterRound(this.game, { keepPlaying });
    }
    if (live() && this.game?.over) await this.hooks.onGameOver?.(this.game);
    return this.game!;
  }
}

/** The screen's left and right safe-area insets (the notch and rounded corners of an iPhone in landscape), read from CSS. */
let probe: HTMLElement | null = null;
export function safeInsets(): { left: number; right: number } {
  if (!probe) { probe = document.createElement('div'); probe.className = 'safe-probe'; document.body.append(probe); }
  const cs = getComputedStyle(probe);
  return { left: parseFloat(cs.paddingLeft) || 0, right: parseFloat(cs.paddingRight) || 0 };
}

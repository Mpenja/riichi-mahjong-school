import './style.css';
import { Application } from 'pixi.js';
import { newGame, newGameWithPreset, finalStandings, type GameState } from '../engine/game';
import { WRC } from '../engine/rules';
import { viewFor } from '../engine/round';
import { termForTile, type Seat } from '../engine/tiles';
import { STAR1, personalityById } from '../ai/personality';
import { showSeatSelect } from './seatSelect';
import { showRoad } from './roadScreen';
import { showStats } from './statsScreen';
import { loadRoad, saveRoad } from '../persist/road';
import { applyAwards, creditAwards, total, effectiveTeaching, lessonUnlock, playerUnlock, lockedAt, placementResult, newlyReached, emptyRoad, safetyOn, type Award, type RoadState, lessonOpen } from '../road/road';
import { CAST } from '../ai/personality';
import { handAwards, gameAwards } from '../road/earn';
import { showFanfare, showBigHand } from '../render/fanfare';
import { fanfareFor } from '../road/fanfare';
import { addGame, addHand, emptyStats, readyAfterDiscard, statsGameFor, statsHandFor, type StatsData } from '../stats/record';
import { gameRecap } from '../stats/recap';
import { isSolved, todayKey } from '../daily/progress';
import { loadDaily, saveDaily } from '../persist/daily';
import { showDailyPuzzle } from './dailyScreen';
import { recapHtml } from '../render/recapView';
import { loadStats, saveStats } from '../persist/stats';
import { pickLine, type LineEvent } from '../ai/lines';
import { showBubble, clearBubbles, winPauseMs } from '../render/bubbles';
import { SoundManager, VoicePlayer, sfxForEvent } from '../audio/sound';
import { contextFromView, showExplainer, type CardSubject } from '../explain/card';
import type { TermId } from '../explain/terms';
import { clearGame, kvGet, kvSet, loadGame, saveGame, storageAvailable } from '../persist/save';
import { shuffleIntoWalls3d, wallsRise3d } from '../render/deal3d';
import { opensWithShuffle, playDeal } from '../render/dealSequence';
import { Hud } from '../render/hud';
import { InputGate } from '../render/input';
import { showResult } from '../render/resultScreen';
import { showHandReview } from './handReview';
import { sequenceCues, voiceCues, type VoiceCue } from '../audio/voices';
import { closeReadBox, showReadBox } from './readBox';
import { discardReads } from '../teach/reads';
import { TableRenderer } from '../render/table';
import { TextureBank } from '../render/textures';
import { GameController } from './controller';
import { showLessonsMenu, showMenu, toast } from './menu';
import { lastHandGame, runLesson } from './lessonRunner';
import { showScoring } from './scoringScreen';
import { showCalculator } from './calculator';
import { loadSchoolProgress } from '../persist/schoolProgress';
import { showScoringSchool } from './scoringSchool';
import { LESSONS } from '../teach/lessons/content';
import { ADVANCED_LESSONS } from '../teach/lessons/advanced';
const ALL_LESSONS = [...LESSONS, ...ADVANCED_LESSONS];
import { loadLessonProgress, markLessonDone } from '../persist/lessonProgress';
import { loadOptions, showOptions } from './options';
import { handRecordFor, loadCoach, loadLog, recordHandInBackground, resetCoach, saveCoach } from '../persist/playLog';
import { emptyCoach, judge, markGood, markShown, momentFromEvents, momentsBeforeDecision, planDecision, stageOf, type MomentId } from '../teach/coach';
import { coachText } from '../teach/coachText';
import { DEV_PRESETS } from '../teach/devPresets';
import { NARRATION_TEXT, narrationAtRoundStart, type NarrationId } from '../teach/narration';
import { safetyMarks } from '../teach/safety';
import { showCoachCard, showNudge } from '../render/coachCard';
import type { PlayerView } from '../engine/view';
import type { Action } from '../engine/round';
import { HOUSE_DEFAULT, rulesFor } from './settings';
import { clearSaveWhenGameEnds } from './saveRules';

const params = new URLSearchParams(location.search);
const fast = params.has('fast');
/** `?lastHand=1` (browser tests): a throwaway last-hand game; nothing it does is saved. */
const scratch = params.has('lastHand');
const reduced = fast || matchMedia('(prefers-reduced-motion: reduce)').matches;

async function boot() {
  const host = document.getElementById('app')!;
  const app = new Application();
  await app.init({ resizeTo: window, background: '#1F5A47', antialias: true, autoDensity: true, resolution: Math.min(3, devicePixelRatio || 1), preference: 'webgl' });
  host.append(app.canvas);
  let options = loadOptions();
  const tex = new TextureBank();
  await tex.load([options.backs.A, options.backs.B]);
  const gate = new InputGate();
  const renderer = new TableRenderer(app, tex);
  const hud = new Hud(document.body, gate);
  const sound = new SoundManager();
  // voiced calls and reactions (VOICEVOX voices), sharing the sound effects' audio context
  const voice = new VoicePlayer(() => sound.context(), sound.settings.voice, undefined, import.meta.env.BASE_URL);
  const castOf = (seat: Seat): string | null => { const p = ctl.game?.players[seat]; return p && p.kind === 'bot' ? p.botId : null; };
  window.addEventListener('pointerdown', () => sound.unlock(), { once: true });
  let names = [options.playerName, '', '', ''];
  let saveWarned = false;
  // coach: counters across games, this hand's moments, and choices waiting to be judged
  let coach = emptyCoach(); // loaded once storage is known to work, below
  let road: RoadState = emptyRoad();
  let handMoments: { id: MomentId; good: boolean }[] = [];
  let pending: { id: MomentId; view: PlayerView }[] = [];
  let opponentRiichiPending = false;
  let lastDiscardView: PlayerView | null = null;
  const saveCoachState = () => { if (canSave) void saveCoach(coach); };
  const shown = (id: MomentId) => { coach = markShown(coach, id); saveCoachState(); };
  const judged = (id: MomentId, good: boolean) => { if (good) coach = markGood(coach, id); handMoments.push({ id, good }); saveCoachState(); };
  const canSave = await storageAvailable();
  if (canSave) road = await loadRoad();   // with no storage the road lives in memory for this visit
  // Stats for the Stats page: kept in memory, saved in the background (from this update on; lessons never count).
  let stats: StatsData = canSave ? await loadStats() : emptyStats();
  let handTrack: { readyTurn?: number } = {};
  if (canSave) coach = await loadCoach();

  const explain = (id: CardSubject) => showExplainer(id, ctl.game ? contextFromView(viewFor(ctl.game.round, 0)) : {});
  let narrationSeen = new Set<NarrationId>();
  let prevRoundGame: GameState | null = null;
  const narrate = async (id: NarrationId) => {
    narrationSeen.add(id);
    const t = NARRATION_TEXT[id];
    await showCoachCard(ctl.layout.callout, { title: t.title, body: t.body, nudge: '', more: t.more }, [{ label: 'Got it', action: null, primary: true }], () => explain(t.more));
  };
  let lessonGame = false; // lesson 12's East-only game: the coach narrates its big moments
  let coachForced = false; // the coach is always on in a lesson's practice hand
  // Until the road's teaching stop, the coach and hints stay on whatever the saved options say.
  const teaching = () => effectiveTeaching(options, road);
  const coachOn = () => teaching().coach || coachForced;
  let riichiExplained = false; // this hand: the coach explained an opponent's riichi, so markers stay on
  // discard reads are off in lessons (they have their own taps); set up before the lesson flag below exists
  let inLessonNow = () => false;
  let readFromLabelRef: (s: Seat) => void = () => {};
  const applyTermLevel = () => {
    renderer.termLevel = options.termCards; hud.setTerms(options.termCards, explain);
    renderer.reads = options.discardReads && !inLessonNow();
    hud.readsCb = renderer.reads ? (s => readFromLabelRef(s)) : null;
    ctl.showHints = teaching().hints; ctl.showSafety = safetyOn(options, road, riichiExplained, coachForced);
  };
  let inLesson = false; // lessons and their practice hands never overwrite your saved game
  let resumedSeed: number | null = null;   // a saved game picked back up: its first hand doesn't replay the opening shuffle
  inLessonNow = () => inLesson;
  const persist = async (g: GameState) => {
    if (inLesson || scratch) return;
    const { ok } = canSave ? await saveGame(g) : { ok: false };
    if (!ok && !saveWarned) { saveWarned = true; toast("This browser mode can't save, so progress won't be kept if you close the app."); }
  };

  const ctl: GameController = new GameController(renderer, hud, gate, { botDelayMs: fast ? 0 : 450, backs: options.backs }, {
    async onRoundStart(g) {
      handTrack = {};
      if (lessonGame) {
        if (!prevRoundGame) narrationSeen = new Set();
        const ids = narrationAtRoundStart(prevRoundGame, g, narrationSeen);
        prevRoundGame = g;
        ctl.game = g; ctl.redraw();
        for (const id of ids) await narrate(id);
      } else prevRoundGame = null;
      names = g.players.map(p => (p.kind === 'human' ? options.playerName : personalityById(p.botId).name));
      handMoments = []; pending = []; opponentRiichiPending = false; lastDiscardView = null;
      riichiExplained = false; applyTermLevel();
      hud.setNames(names, g.players.map(p => (p.kind === 'human' ? 0 : personalityById(p.botId).stars)));
      const r = g.round;
      ctl.game = g;
      // the voices at this table start loading now, before the deal (and when a saved hand is picked back up)
      void voice.preload(['you', ...g.players.map(p => (p.kind === 'bot' ? p.botId : null)).filter((c): c is string => !!c)]);
      const midHand = r.players.some(p => p.discards.length > 0 || p.melds.length > 0) || !!r.result;
      if (midHand) { renderer.diceShown = null; ctl.redraw(); return; }
      sound.play('shuffle');
      ctl.dealing = true;
      await playDeal({
        setDice: d => { renderer.diceShown = d; ctl.redraw(); },
        setWalls: v => { renderer.wallsVisible = v; ctl.redraw(); },
        setDeadSlid: (slid, dora) => { renderer.deadSlid = slid; renderer.doraShown = dora; ctl.redraw(); },
        setHandsShown: n => { renderer.handsShown = n; ctl.redraw(); },
        rise3d: ms => wallsRise3d(ctl.layout, r.tileSet === 'A' ? ctl.backs.A : ctl.backs.B, ms),
        shuffle3d: ms => shuffleIntoWalls3d(ctl.layout, r.wall, r.tileSet === 'A' ? ctl.backs.A : ctl.backs.B, ms),
        sfx: id => sound.play(id),
      }, r.wall, reduced, { shuffle: opensWithShuffle({ handIndex: g.handIndex, inLesson, resumed: g.seed === resumedSeed }) });   // a new game opens with the shuffle that builds the walls
      ctl.dealing = false;
      renderer.diceShown = null;
    },
    async onEvents(events, state) {
      const said: VoiceCue[] = [];
      for (const e of events) {
        const id = sfxForEvent(e); if (id) sound.play(id);
        said.push(...voiceCues(e, state, castOf, { reactions: sound.voiceExtras.reactions, youVoiced: sound.voiceExtras.you, rng: Math.random }));
      }
      for (const cue of sequenceCues(said)) voice.play(cue);   // one after another, never over each other
      // Stats: the first of your discards after which your hand really was ready.
      if (handTrack.readyTurn === undefined && events.some(e => e.type === 'discard' && e.seat === 0)) handTrack.readyTurn = readyAfterDiscard(state);
      // Opponents talk: a riichi, a win, or a win off your tile. Said after any coach card is up, so they never cover it.
      const lines: { seat: 1 | 2 | 3; e: LineEvent }[] = [];
      for (const e of events) {
        if (e.type === 'riichi' && e.seat !== 0) lines.push({ seat: e.seat as 1 | 2 | 3, e: 'riichi' });
        if (e.type === 'win' && e.result.type === 'win') for (const w of e.result.wins) if (w.seat !== 0) lines.push({ seat: w.seat as 1 | 2 | 3, e: w.from === 0 ? 'dealtIn' : 'win' });
      }
      const say = () => {
        if (!options.speechBubbles || !ctl.game) return;
        for (const l of lines) {
          const p = ctl.game.players[l.seat];
          if (p.kind !== 'bot') continue;
          const seed = state.players[l.seat].discards.length + state.roundNumber * 7 + state.honba * 3;
          showBubble(l.seat, pickLine(p.botId, l.e, seed), { hand: ctl.layout.hand });
        }
      };
      if (state.result) {
        // Hold the result screen back a moment so the winner's line can be read.
        say();
        const pause = fast ? 0 : winPauseMs(lines, options.speechBubbles);
        if (pause) await new Promise(r => setTimeout(r, pause));
        return;
      }
      if (!coachOn()) { say(); return; }
      const view = viewFor(state, 0);
      if (momentFromEvents(events, view) !== 'opponent_riichi') { say(); return; }
      const stage = stageOf('opponent_riichi', coach);
      if (stage === 'silent') { say(); return; }
      opponentRiichiPending = true;
      riichiExplained = true; applyTermLevel(); ctl.redraw();
      shown('opponent_riichi');
      const told = coachText({ id: 'opponent_riichi', stage, tiles: [] }, view);
      // with the Safe-tile helper Off there are no markers to point to
      const text = ctl.showSafety ? told : { ...told,
        body: 'They are one tile from winning, and their hand is locked. Tiles they have already thrown are fully safe against them.',
        nudge: 'Riichi! Tiles they have already thrown are safe against them.' };
      if (stage === 'nudge') { showNudge(ctl.layout.callout, text.nudge); say(); }
      else {
        const card = showCoachCard(ctl.layout.callout, text, [{ label: 'Got it', action: null, primary: true }], () => explain(text.more));
        say();
        await card;
      }
    },
    async onHumanDecision(g) { await persist(g); },
    async beforeHumanDecision(view, legal) {
      const plan = planDecision(momentsBeforeDecision(view, legal, coach, coachOn()));
      pending = plan.judge.map(id => ({ id, view }));
      if (opponentRiichiPending && legal.some(a => a.type === 'discard')) { pending.push({ id: 'opponent_riichi', view }); opponentRiichiPending = false; }
      if (!plan.show) return null;
      const m = plan.show;
      shown(m.id);
      const text = coachText(m, view);
      if (m.stage === 'nudge') { showNudge(ctl.layout.callout, text.nudge); return null; }
      ctl.coachTiles = m.tiles; ctl.redraw();
      const call = m.action?.type === 'chi' ? 'Chi' : m.action?.type === 'kan' ? 'Kan' : 'Pon';
      const choices = m.id === 'no_yaku_call'
        ? [{ label: 'Skip', action: { type: 'pass' } as Action, primary: true }, { label: `${call} anyway`, action: m.action ?? null }]
        : [{ label: 'Got it', action: null, primary: true }];
      const chosen = await showCoachCard(ctl.layout.callout, text, choices, () => explain(text.more));
      ctl.coachTiles = []; ctl.redraw();
      return chosen;
    },
    afterHumanDecision(view, action) {
      for (const p of pending) judged(p.id, judge(p.id, action, p.view));
      pending = [];
      if (action.type === 'discard') lastDiscardView = view;
    },
    async onRoundEnd(g) {
      if (!g.round.result) return;
      await persist(g);
      let teach: { title: string; kinds: number[] } | undefined;
      const view = viewFor(g.round, 0);
      if (coachOn() && lastDiscardView && momentFromEvents([{ type: 'win', result: g.round.result }], view) === 'dealt_into_riichi' && stageOf('dealt_into_riichi', coach) !== 'silent') {
        shown('dealt_into_riichi'); judged('dealt_into_riichi', true);
        const marks = safetyMarks(lastDiscardView);
        const kinds = [...new Set(lastDiscardView.hand.filter(t => { const m = marks.get(t.id); return m === 'genbutsu' || m === 'suji'; }).map(t => t.kind))];
        teach = { title: 'Safe tiles you held when you dealt in:', kinds };
      }
      if (canSave && !scratch) recordHandInBackground(handRecordFor(g, handMoments)); // lessons' practice hands count too
      // Road points: lesson practice earns nothing. Saving runs in the background and never blocks the result.
      let earned: { label: string; pts: number }[] = [];
      if (!inLesson && !lessonGame) {
        stats = addHand(stats, statsHandFor(g, String(g.seed), handTrack));
        if (!scratch) void saveStats(stats);
        const gained = scratch ? [] : earn(handAwards(g.round));
        earned = gained.map(a => ({ label: a.label, pts: a.pts }));
        // A big hand of yours: the first of each tier gets its card, and every yakuman gets the full moment.
        const res = g.round.result;
        const mine = res?.type === 'win' ? res.wins.find(w => w.seat === 0) : undefined;
        if (mine) {
          const tierKey = mine.score.limit === 'yonbaiman' ? 'sanbaiman' : mine.score.limit;
          const tierAward = gained.find(a => a.key === `first:${tierKey}`);
          const spec = fanfareFor(mine.score, !!tierAward);
          if (spec) await showBigHand(spec, { points: tierAward?.pts, tiles: [...mine.hand.map(t => t.kind), ...g.round.players[0].melds.flatMap(m => m.kinds)] });
        }
      }
      // The hand review: real games only (lessons have their own teaching).
      const log = !inLesson && !lessonGame ? ctl.lastHand : null;
      closeReadBox();
      // reads describe the live hand, so they're off while the review shows past moments
      const onReview = log && log.steps.length ? async () => { renderer.reads = false; hud.readsCb = null; try { await showHandReview({ ...log, names }, { show: s => ctl.showReview(s), setPanel: px => ctl.setReviewPanel(px) }); } finally { applyTermLevel(); } } : undefined;
      await showResult(g.round.result, names, g.round.scores, explain, 'Next hand', g.round.tileSet === 'A' ? ctl.backs.A : ctl.backs.B, teach, { left: g.round.riichiSticks, cost: g.rules.riichiCost }, earned, onReview);
    },
    askKeepPlaying() {
      const wrap = document.createElement('div');
      wrap.className = 'overlay';
      wrap.innerHTML = `<div class="panel agari-yame">
        <h2><button class="head-term" data-term="agari_yame">あがりやめ Agari-yame</button></h2>
        <p>You won the last hand as dealer and you're in first place. You can stop now and finish first, or keep the deal and play another hand for a bigger lead.</p>
        <p class="note">If you keep playing and someone else wins or you aren't ready at a draw, the game ends with whatever the scores are then.</p>
        <div class="row"><button class="btn" data-keep="0">Stop here</button><button class="btn ghost" data-keep="1">Keep playing</button></div></div>`;
      document.body.append(wrap);
      wrap.querySelector<HTMLElement>('.head-term')?.addEventListener('click', () => explain('agari_yame'));
      return new Promise<boolean>(res => wrap.querySelectorAll<HTMLButtonElement>('[data-keep]').forEach(b => b.addEventListener('click', () => { wrap.remove(); res(b.dataset.keep === '1'); })));
    },
    async onGameOver(g) {
      if (lessonGame && !narrationSeen.has('placement')) { await narrate('placement'); prevRoundGame = null; }
      const st = finalStandings(g);
      let earnedHtml = '';
      const wasPlacement = road.placementSeed !== null && road.placementSeed === g.seed;
      const before = road.graduated;
      if (!inLesson && !lessonGame && !scratch) {
        const gained = earn(gameAwards(g, String(g.seed)));
        if (gained.length) earnedHtml = `<div class="road-earned">${gained.map(a => `<span>+${a.pts} · ${a.label}</span>`).join('')}</div>`;
      }
      if (!inLesson && !lessonGame) { stats = addGame(stats, statsGameFor(g, wasPlacement)); if (!scratch) void saveStats(stats); }
      if (!scratch) {
        road = placementResult(road, g);
        // Save the points before the finished game is cleared, so closing the app now can't lose them.
        await saveRoad(road);
        if (clearSaveWhenGameEnds({ inLesson })) await clearGame();
      }
      const placementLine = !wasPlacement ? '' : road.graduated && !before ? '<p class="road-note">Placement game: you finished in the top two. Everything is open!</p>'
        : '<p class="road-note">Placement game over: finish 1st or 2nd to skip ahead. Your points still count, and you can try again anytime.</p>';
      // "Your game": built from this game's hands on the Stats page (not for lessons)
      const recap = inLesson || lessonGame ? '' : recapHtml(
        gameRecap(stats, String(g.seed), { lessons: ALL_LESSONS.filter(l => lessonOpen(road, l.id)).map(l => l.id) }),
        stats.hands.filter(h => h.gameId !== String(g.seed)).length);
      const wrap = document.createElement('div');
      wrap.className = 'overlay';
      wrap.innerHTML = `<div class="panel final${recap ? ' with-recap' : ''}"><h2>Final standings</h2><div class="final-cols"><div><table class="scores">${st.map(r => `<tr><td>${r.place}.</td><td>${names[r.seat]}</td><td>${r.points.toLocaleString()}</td><td>${r.result > 0 ? '+' : ''}${r.result}</td></tr>`).join('')}</table>${earnedHtml}${placementLine}</div>${recap}</div><div class="row"><button class="btn">Back to menu</button></div></div>`;
      document.body.append(wrap);
      await new Promise<void>(res => wrap.querySelector('button')!.addEventListener('click', () => { wrap.remove(); res(); }));
      if (wasPlacement && road.graduated && !before) await showFanfare('Graduated!', 'Every player, lesson and switch is open. Points are bragging rights now.');
    },
  });
  hud.yakuButton.addEventListener('click', () => {
    const rules = ctl.game?.rules ?? rulesFor(options);
    ctl.pause(showScoring(rules, id => explain(id)));
  });
  applyTermLevel();
  // Development only: lets browser tests read the round and play the human seat like a bot.
  if (import.meta.env.DEV) (window as unknown as { __dev: unknown }).__dev = { ctl, gate, viewFor, setRoad: async (r: RoadState) => { road = r; await saveRoad(r); } };
  // a read of that player's pond, from the table only; the game carries on
  const openRead = (seat: Seat, index: number, rect: { x: number; y: number; w: number; h: number }) => {
    const g = ctl.game;
    if (!g) return;
    const view = viewFor(g.round, 0);
    const d = view.players[seat].discards[index];
    if (!d) return;
    const card = d.sideways ? { label: 'What is a sideways tile?', open: () => explain('sideways_discard') }
      : options.termCards !== 'off' ? { label: `What's the ${termForTile(d.tile.kind).english}?`, open: () => explain({ tile: d.tile.kind }) } : null;
    showReadBox(discardReads(view, seat, index), names[seat] || 'You', view.players[seat].discards.length, rect, card, [ctl.layout.hand, ctl.layout.actionBar]);
  };
  // the same read from the hidden buttons in the name labels (screen readers, keyboards): the player's latest discard
  const readFromLabel = (seat: Seat) => { const g = ctl.game; if (g) openRead(seat, g.round.players[seat].discards.length - 1, ctl.layout.ponds[seat]); };
  readFromLabelRef = readFromLabel;
  renderer.onTap(t => {
    if (t.kind === 'discard') { openRead(t.seat, t.index, t.rect); return; }
    if (t.kind === 'term') explain(t.termId); else if (t.kind === 'tile') explain({ tile: t.tileKind }); else { sound.unlock(); gate.tap(t); } });
  window.addEventListener('resize', () => ctl.resize(window.innerWidth, window.innerHeight));
  document.body.dataset.ready = '1';
  document.body.dataset.storage = canSave ? 'ok' : 'off';

  const confirmPlacement = () => new Promise<boolean>(res => {
    const wrap = document.createElement('div');
    wrap.className = 'overlay';
    wrap.innerHTML = `<div class="panel"><h2>Skip ahead</h2><p>One full game against three ★★ players. Finish 1st or 2nd to unlock everything.</p>
      <div class="row"><button class="btn" data-confirm>Play it</button><button class="btn ghost" data-cancel>Not now</button></div></div>`;
    document.body.append(wrap);
    wrap.querySelector('[data-confirm]')!.addEventListener('click', () => { wrap.remove(); res(true); });
    wrap.querySelector('[data-cancel]')!.addEventListener('click', () => { wrap.remove(); res(false); });
  });

  /** Applies awards to the in-memory road (so they count even when nothing can be saved), saves in the background,
   *  and says which stops just opened. Returns what was newly earned. */
  const earn = (awards: Award[], opts: { toastPoints?: boolean } = {}): Award[] => {
    const before = road;
    const got = applyAwards(road, awards);
    if (!got.gained.length) return [];
    road = got.state;
    void saveRoad(road);
    const opened = newlyReached(before, road).map(st => st.label);
    if (opts.toastPoints) toast(`+${got.gained.reduce((t, a) => t + a.pts, 0)} road points${opened.length ? ` · Unlocked: ${opened.join(', ')}` : ''}`);
    else if (opened.length) toast(`Unlocked: ${opened.join(', ')}`, 5000);
    return got.gained;
  };

  const newPlayers = () => {
    const bots = STAR1.slice().sort(() => Math.random() - 0.5);
    return [{ seat: 0 as Seat, kind: 'human' as const }, ...[1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: bots[s - 1].id }))];
  };

  const devPreset = params.get('preset');
  if (devPreset && DEV_PRESETS[devPreset]) {
    const d = DEV_PRESETS[devPreset];
    await ctl.run(newGameWithPreset(rulesFor(options), Number(params.get('seed') ?? 1), d.players, d.preset, d.dealer));
  } else if (scratch) {
    // browser tests: the last hand of an East-only game, so the Final standings come after one hand. Nothing is saved.
    await ctl.run(lastHandGame(rulesFor(options), Number(params.get('seed') ?? (Date.now() % 1e9)), [{ seat: 0 as Seat, kind: 'human' as const }, ...[1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: STAR1[s - 1].id }))]));
  } else if (params.has('seed')) {
    // A seeded game (browser tests) seats the ★ players in a fixed order so the whole game repeats exactly.
    const fixed = [{ seat: 0 as Seat, kind: 'human' as const }, ...[1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: STAR1[s - 1].id }))];
    await ctl.run(newGame(WRC, Number(params.get('seed')), fixed));
  }
  // the daily puzzle: `?today=` pins the date for browser tests
  let daily = await loadDaily();
  for (;;) {
    const today = params.get('today') ?? todayKey();   // each time round, so an app left open past midnight moves to the new day
    hud.root.hidden = true;
    const saved = await loadGame();
    const school = await loadSchoolProgress();
    // Credit lessons finished and school levels passed; their keys pay once.
    const lessonsDone = await loadLessonProgress();
    earn(creditAwards(lessonsDone, school), { toastPoints: true });
    const roadLine = `${road.graduated ? 'Graduated · ' : ''}${total(road).toLocaleString('en-US')} pts`;
    const choice = await showMenu(saved, ({ wrc: 'WRC', classic: 'Classic', house: 'House Rules', custom: 'Custom' } as const)[options.rulesetId], school.stars.length, roadLine,
      fast ? null : { backColor: options.backs.A, still: matchMedia('(prefers-reduced-motion: reduce)').matches }, !isSolved(daily, today));
    if (choice === 'stats') {
      await showStats(stats, id => showExplainer(id));
      continue;
    }
    if (choice === 'road') {
      if ((await showRoad(road)) !== 'skip' || !(await confirmPlacement())) continue;
      // The placement game: one full game (East and South) against three ★★ players.
      const seed = (Date.now() % 1e9) >>> 0;
      road = { ...road, placementSeed: seed };
      await saveRoad(road);
      const twos = CAST.filter(c => c.stars === 2).map(c => c.id).sort(() => Math.random() - 0.5).slice(0, 3);
      hud.root.hidden = false;
      await ctl.run(newGame({ ...rulesFor(options), rounds: 2 }, seed, [{ seat: 0 as Seat, kind: 'human' as const }, ...twos.map((id, i) => ({ seat: (i + 1) as Seat, kind: 'bot' as const, botId: id }))]));
      clearBubbles();
      continue;
    }
    if (choice === 'yaku') {
      await showScoring(rulesFor(options), id => showExplainer(id));
      continue;
    }
    if (choice === 'daily') {
      await showDailyPuzzle({
        rules: rulesFor(options), today, state: daily,
        level: road.graduated || total(road) >= 800 ? 'advanced' : 'beginner',   // advanced from the road's ★★★ stop
        defenseOpen: lessonOpen(road, 10),
        onSolved: (st, award) => { daily = st; void saveDaily(st); if (award) earn([award]); },
        onSave: st => { daily = st; void saveDaily(st); },
        onTerm: id => showExplainer(id),
      });
      continue;
    }
    if (choice === 'school') {
      // Credit straight from the screen's own progress: it counts even if it couldn't be saved.
      earn(creditAwards([], await showScoringSchool(rulesFor(options), id => showExplainer(id))), { toastPoints: true });
      continue;
    }
    if (choice === 'calculator') {
      await showCalculator(rulesFor(options), id => showExplainer(id));
      continue;
    }
    if (choice === 'lessons') {
      const id = await showLessonsMenu(ALL_LESSONS, await loadLessonProgress(), lid => { const u = lessonUnlock(lid); return u ? lockedAt(road, u) : null; });
      if (id === 'fu') { earn(creditAwards([], await showScoringSchool(rulesFor(options), t => showExplainer(t))), { toastPoints: true }); continue; }
      const lesson = ALL_LESSONS.find(l => l.id === id);
      if (!lesson) continue;
      hud.root.hidden = false;
      inLesson = true;
      renderer.reads = false; hud.readsCb = null; closeReadBox();
      // Advanced lessons seat their chosen players (even ones still locked on the road).
      const lessonPlayers = lesson.opponents ? [{ seat: 0 as Seat, kind: 'human' as const }, ...lesson.opponents.map((botId, i) => ({ seat: (i + 1) as Seat, kind: 'bot' as const, botId }))] : newPlayers();
      names = lessonPlayers.map(p => (p.kind === 'human' ? options.playerName : personalityById(p.botId).name));
      hud.setNames(names, lessonPlayers.map(p => (p.kind === 'human' ? 0 : personalityById(p.botId).stars)));
      let result: 'done' | 'quit' = 'quit';
      try {
      result = await runLesson(lesson, {
        ctl, gate, rules: HOUSE_DEFAULT, players: lessonPlayers, area: () => ctl.layout.callout,
        practice: async kind => {
          // Advanced lessons practise with the player's own Coach, Hints and Safe-tile helper settings.
          coachForced = !lesson.advanced; lessonGame = kind === 'eastGame'; prevRoundGame = null; narrationSeen = new Set();
          try {
            if (kind === 'eastGame') await ctl.run(newGame({ ...HOUSE_DEFAULT, rounds: 1 }, (Date.now() % 1e9) >>> 0, newPlayers()));
            else if (kind === 'lastHand') await ctl.run(lastHandGame(rulesFor(options), (Date.now() % 1e9) >>> 0, lessonPlayers)); // plays to the final standings
            else await ctl.run(newGame(rulesFor(options), (Date.now() % 1e9) >>> 0, lesson.opponents ? lessonPlayers : newPlayers()), { oneHand: true });
          } finally { coachForced = false; lessonGame = false; }
        },
        abandonPractice: () => { ctl.abandon(); coachForced = false; lessonGame = false; },
        showResult: g => showResult(g.round.result!, names, g.round.scores, explain, 'Next', g.round.tileSet === 'A' ? ctl.backs.A : ctl.backs.B, undefined, { left: g.round.riichiSticks, cost: g.rules.riichiCost }),
      });
      } finally { inLesson = false; coachForced = false; lessonGame = false; ctl.showReady = true; applyTermLevel(); }
      if (result === 'done') {
        await markLessonDone(lesson.id);
        earn(creditAwards([lesson.id], { passed: [], stars: [] }), { toastPoints: true });
      }
      ctl.game = null;
      continue;
    }
    if (choice === 'options') {
      const log = canSave ? await loadLog() : { version: 1 as const, hands: [], lessons: [] };
      const wins = log.hands.filter(h => h.result === 'won').length;
      options = await showOptions(options, sound, { onResetCoach: async () => { await resetCoach(); coach = await loadCoach(); }, logSummary: `Hands played: ${log.hands.length} · Wins: ${wins}`, onTerm: id => showExplainer(id), teachingLockedAt: lockedAt(road, 'teaching'),
        onVoicePreview: () => { sound.unlock(); void voice.sample({ cast: 'you', line: 'riichi', delayMs: 0 }); } });
      applyTermLevel();
      await tex.load([options.backs.A, options.backs.B]);
      ctl.setBacks(options.backs);
      continue;
    }
    let table: string[] | null = null;
    if (choice !== 'continue' || !saved) {
      const lastTable = await kvGet('riichi-table').catch(() => null);
      table = await showSeatSelect(Array.isArray(lastTable) ? lastTable as string[] : null, options.playerName, pid => { const u = playerUnlock(pid); return u ? lockedAt(road, u) : null; });
      if (!table) continue;
      try { await kvSet('riichi-table', table); } catch { /* never blocks play */ }
    }
    hud.root.hidden = false;
    resumedSeed = choice === 'continue' && saved ? saved.game.seed : null;
    const g = choice === 'continue' && saved ? saved.game
      : newGame(rulesFor(options), (Date.now() % 1e9) >>> 0, [{ seat: 0 as Seat, kind: 'human' as const }, ...table!.map((id, i) => ({ seat: (i + 1) as Seat, kind: 'bot' as const, botId: id }))]);
    await ctl.run(g);
    clearBubbles();
  }
}
boot();

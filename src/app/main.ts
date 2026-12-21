import './style.css';
import { Application } from 'pixi.js';
import { newGame, finalStandings, type GameState } from '../engine/game';
import { WRC } from '../engine/rules';
import { viewFor } from '../engine/round';
import type { Seat } from '../engine/tiles';
import { STAR1, personalityById } from '../ai/personality';
import { SoundManager, sfxForEvent } from '../audio/sound';
import { contextFromView, showExplainer, type CardSubject } from '../explain/card';
import type { TermId } from '../explain/terms';
import { clearGame, loadGame, saveGame, storageAvailable } from '../persist/save';
import { wallsRise3d } from '../render/deal3d';
import { playDeal } from '../render/dealSequence';
import { Hud } from '../render/hud';
import { InputGate } from '../render/input';
import { showResult } from '../render/resultScreen';
import { TableRenderer } from '../render/table';
import { TextureBank } from '../render/textures';
import { GameController } from './controller';
import { showMenu, toast } from './menu';
import { loadOptions, showOptions } from './options';
import { loadLog, resetCoach } from '../persist/playLog';
import { rulesFor } from './settings';

const params = new URLSearchParams(location.search);
const fast = params.has('fast');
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
  window.addEventListener('pointerdown', () => sound.unlock(), { once: true });
  let names = [options.playerName, '', '', ''];
  let saveWarned = false;
  const canSave = await storageAvailable();

  const explain = (id: CardSubject) => showExplainer(id, ctl.game ? contextFromView(viewFor(ctl.game.round, 0)) : {});
  const applyTermLevel = () => { renderer.termLevel = options.termCards; hud.setTerms(options.termCards, explain); };
  applyTermLevel();
  const persist = async (g: GameState) => {
    const { ok } = canSave ? await saveGame(g) : { ok: false };
    if (!ok && !saveWarned) { saveWarned = true; toast("This browser mode can't save, so progress won't be kept if you close the app."); }
  };

  const ctl: GameController = new GameController(renderer, hud, gate, { botDelayMs: fast ? 0 : 450, backs: options.backs }, {
    async onRoundStart(g) {
      names = g.players.map(p => (p.kind === 'human' ? options.playerName : personalityById(p.botId).name));
      hud.setNames(names, g.players.map(p => (p.kind === 'human' ? 0 : personalityById(p.botId).stars)));
      const r = g.round;
      ctl.game = g;
      const midHand = r.players.some(p => p.discards.length > 0 || p.melds.length > 0) || !!r.result;
      if (midHand) { renderer.diceShown = null; ctl.redraw(); return; }
      sound.play('shuffle');
      await playDeal({
        setDice: d => { renderer.diceShown = d; ctl.redraw(); },
        setWalls: v => { renderer.wallsVisible = v; ctl.redraw(); },
        setDeadSlid: (slid, dora) => { renderer.deadSlid = slid; renderer.doraShown = dora; ctl.redraw(); },
        setHandsShown: n => { renderer.handsShown = n; ctl.redraw(); },
        rise3d: ms => wallsRise3d(ctl.layout, r.tileSet === 'A' ? ctl.backs.A : ctl.backs.B, ms),
        sfx: id => sound.play(id),
      }, r.wall, reduced);
      renderer.diceShown = null;
    },
    onEvents(events) { for (const e of events) { const id = sfxForEvent(e); if (id) sound.play(id); } },
    async onHumanDecision(g) { await persist(g); },
    async onRoundEnd(g) {
      if (!g.round.result) return;
      await persist(g);
      await showResult(g.round.result, names, g.round.scores, explain, 'Next hand', g.round.tileSet === 'A' ? ctl.backs.A : ctl.backs.B);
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
      await clearGame();
      const st = finalStandings(g);
      const wrap = document.createElement('div');
      wrap.className = 'overlay';
      wrap.innerHTML = `<div class="panel"><h2>Final standings</h2><table class="scores">${st.map(r => `<tr><td>${r.place}.</td><td>${names[r.seat]}</td><td>${r.points.toLocaleString()}</td><td>${r.result > 0 ? '+' : ''}${r.result}</td></tr>`).join('')}</table><div class="row"><button class="btn">Back to menu</button></div></div>`;
      document.body.append(wrap);
      await new Promise<void>(res => wrap.querySelector('button')!.addEventListener('click', () => { wrap.remove(); res(); }));
    },
  });
  // Development only: lets browser tests read the round and play the human seat like a bot.
  if (import.meta.env.DEV) (window as unknown as { __dev: unknown }).__dev = { ctl, gate, viewFor };
  renderer.onTap(t => { if (t.kind === 'term') explain(t.termId); else if (t.kind === 'tile') explain({ tile: t.tileKind }); else { sound.unlock(); gate.tap(t); } });
  window.addEventListener('resize', () => ctl.resize(window.innerWidth, window.innerHeight));
  document.body.dataset.ready = '1';
  document.body.dataset.storage = canSave ? 'ok' : 'off';

  const newPlayers = () => {
    const bots = STAR1.slice().sort(() => Math.random() - 0.5);
    return [{ seat: 0 as Seat, kind: 'human' as const }, ...[1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: bots[s - 1].id }))];
  };

  if (params.has('seed')) {
    await ctl.run(newGame(WRC, Number(params.get('seed')), newPlayers()));
  }
  for (;;) {
    hud.root.hidden = true;
    const saved = await loadGame();
    const choice = await showMenu(saved, ({ wrc: 'WRC', classic: 'Classic', house: 'House Rules', custom: 'Custom' } as const)[options.rulesetId]);
    if (choice === 'options') {
      const log = await loadLog();
      const wins = log.hands.filter(h => h.result === 'won').length;
      options = await showOptions(options, sound, { onResetCoach: resetCoach, logSummary: `Hands played: ${log.hands.length} · Wins: ${wins}`, onTerm: id => showExplainer(id) });
      applyTermLevel();
      await tex.load([options.backs.A, options.backs.B]);
      ctl.setBacks(options.backs);
      continue;
    }
    hud.root.hidden = false;
    const g = choice === 'continue' && saved ? saved.game : newGame(rulesFor(options), (Date.now() % 1e9) >>> 0, newPlayers());
    await ctl.run(g);
  }
}
boot();

import './style.css';
import { Application } from 'pixi.js';
import { newGame } from '../engine/game';
import { WRC } from '../engine/rules';
import { STAR1 } from '../ai/personality';
import type { Seat } from '../engine/tiles';
import { TextureBank } from '../render/textures';
import { TableRenderer } from '../render/table';
import { InputGate } from '../render/input';
import { Hud } from '../render/hud';
import { DEFAULT_BACKS } from '../render/tileArt';
import { GameController } from './controller';
import { playDeal } from '../render/dealSequence';
import { wallsRise3d } from '../render/deal3d';
import { showResult } from '../render/resultScreen';
import { personalityById } from '../ai/personality';
import { contextFromView, showExplainer } from '../explain/card';
import { viewFor } from '../engine/round';

async function boot() {
  const params = new URLSearchParams(location.search);
  const fast = params.has('fast');
  const host = document.getElementById('app')!;
  const app = new Application();
  await app.init({ resizeTo: window, background: '#1F5A47', antialias: true, autoDensity: true, resolution: Math.min(3, devicePixelRatio || 1), preference: 'webgl' });
  host.append(app.canvas);
  const tex = new TextureBank();
  await tex.load([DEFAULT_BACKS.A, DEFAULT_BACKS.B]);
  const gate = new InputGate();
  const renderer = new TableRenderer(app, tex);
  const hud = new Hud(document.body, gate);
  const reduced = fast || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const backs = { ...DEFAULT_BACKS };
  let names = ['You', '', '', ''];
  const explain = (id: Parameters<typeof showExplainer>[0]) => showExplainer(id, ctl.game ? contextFromView(viewFor(ctl.game.round, 0)) : {});
  const ctl: GameController = new GameController(renderer, hud, gate, { botDelayMs: fast ? 0 : 450, backs }, {
    async onRoundStart(g) {
      names = g.players.map(p => (p.kind === 'human' ? 'You' : personalityById(p.botId).name));
      const r = g.round;
      const stage = {
        setDice: (d: [number, number] | null) => { renderer.diceShown = d; ctl.redraw(); },
        setWalls: (v: boolean) => { renderer.wallsVisible = v; ctl.redraw(); },
        setDeadSlid: (slid: boolean, dora: boolean) => { renderer.deadSlid = slid; renderer.doraShown = dora; ctl.redraw(); },
        setHandsShown: (n: number) => { renderer.handsShown = n; ctl.redraw(); },
        rise3d: (ms: number) => wallsRise3d(ctl.layout, r.tileSet === 'A' ? backs.A : backs.B, ms),
      };
      ctl.game = g;
      await playDeal(stage, r.wall, reduced);
      renderer.diceShown = null;
    },
    async onRoundEnd(g) {
      if (!g.round.result) return;
      await showResult(g.round.result, names, g.round.scores, explain);
    },
  });
  renderer.onTap(t => {
    if (t.kind === 'term') explain(t.termId);
    else gate.tap(t);
  });
  window.addEventListener('resize', () => ctl.resize(window.innerWidth, window.innerHeight));
  const seed = Number(params.get('seed') ?? (Date.now() % 1e9));
  const bots = STAR1.slice().sort(() => Math.random() - 0.5);
  const players = [{ seat: 0 as Seat, kind: 'human' as const }, ...[1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: bots[s - 1].id }))];
  document.body.dataset.ready = '1';
  await ctl.run(newGame(WRC, seed, players));
}
boot();

import { Container, Graphics, Text } from 'pixi.js';
import type { PlayerView } from '../engine/view';
import type { Rect } from './layout';

const LED = 0x5dcaa5, LED_DIM = 0x9fe1cb, PIP_RED = 0xf09595;
const WINDS = ['東', '南', '西', '北'];
const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};
const MONO = 'ui-monospace, Menlo, monospace';

export function roundKanji(roundWind: number, roundNumber: number) {
  return `${WINDS[roundWind - 27]}${roundNumber}局`;
}

/** The auto-table's digital screen: scores facing each seat, round info, dice. */
export function drawCenterScreen(view: PlayerView, r: Rect, dice: [number, number] | null): Container {
  const c = new Container();
  c.position.set(r.x, r.y);
  const s = r.w;
  c.addChild(new Graphics().roundRect(0, 0, s, s, s * 0.08).fill(0x2c2c2c));
  c.addChild(new Graphics().roundRect(s * 0.04, s * 0.04, s * 0.92, s * 0.92, s * 0.05).fill(0x0b1a15));
  const fs = Math.max(9, s * 0.095);
  const mk = (str: string, size: number, color: number, weight: '400' | '600' = '400', mono = true) => {
    const t = new Text({ text: str, style: { fontFamily: mono ? MONO : 'system-ui, sans-serif', fontSize: size, fill: color, fontWeight: weight } });
    t.anchor.set(0.5);
    t.resolution = 3;
    return t;
  };
  for (let seat = 0; seat < 4; seat++) {
    const wind = WINDS[(seat - view.dealer + 4) % 4];
    const t = mk(`${wind} ${view.scores[seat]}`, fs, LED, '600');
    const d = s * 0.41;
    const pos: [number, number, number][] = [[0, d, 0], [d, 0, -Math.PI / 2], [0, -d, Math.PI], [-d, 0, Math.PI / 2]];
    const [dx, dy, rot] = pos[seat];
    t.position.set(s / 2 + dx, s / 2 + dy);
    t.rotation = rot;
    if (view.players[seat].riichi !== 'none') {
      const stick = new Graphics().roundRect(-s * 0.16, -s * 0.012, s * 0.32, s * 0.024, 2).fill(0xf7f3e8).circle(0, 0, s * 0.01).fill(0xc8242b);
      const sd = s * 0.3;
      const sp: [number, number][] = [[0, sd], [sd, 0], [0, -sd], [-sd, 0]];
      stick.position.set(s / 2 + sp[seat][0], s / 2 + sp[seat][1]);
      stick.rotation = rot;
      c.addChild(stick);
    }
    c.addChild(t);
  }
  const round = mk(roundKanji(view.roundWind, view.roundNumber), s * 0.13, 0xe1f5ee, '600', false);
  round.position.set(s / 2, s * 0.36);
  c.addChild(round);
  const info = mk(`${view.honba}本場 · 残 ${view.liveCount}`, fs * 0.85, LED_DIM);
  info.position.set(s / 2, s * 0.49);
  c.addChild(info);
  if (view.riichiSticks > 0) {
    const sticks = mk(`供託 ${view.riichiSticks}`, fs * 0.8, LED_DIM);
    sticks.position.set(s / 2, s * 0.58);
    c.addChild(sticks);
  }
  if (dice) {
    const ds = s * 0.13;
    dice.forEach((n, i) => {
      const g = new Graphics();
      const cx = s / 2 + (i === 0 ? -ds * 0.65 : ds * 0.65), cy = s * 0.69;
      g.roundRect(cx - ds / 2, cy - ds / 2, ds, ds, ds * 0.18).stroke({ color: LED, width: 1.2 });
      for (const [a, b] of PIPS[n]) g.circle(cx + a * ds * 0.27, cy + b * ds * 0.27, ds * 0.1).fill(n === 1 || n === 4 ? PIP_RED : LED);
      c.addChild(g);
    });
  }
  return c;
}

import { Application, Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import type { PlayerView } from '../engine/view';
import type { GameEvent } from '../engine/events';
import { drawCenterScreen } from './centerScreen';
import { claimHighlightRect, computeHitTargets, handOrder, meldFaces, meldRects, pondCells } from './hitTargets';
import { HOLD_MS } from './hud';
import type { TermCardLevel } from '../app/settings';
import type { SafetyMark } from '../teach/safety';
import type { HitTarget } from './input';
import type { Rect, TableLayout } from './layout';
import type { TextureBank } from './textures';
import { wallStacks } from './wallModel';

export interface Backs { A: string; B: string }

const FELT = 0x1f5a47, FELT_INNER = 0x1a4e3e, SLOT = 0x0b2a21;

/** Draws the whole table from a PlayerView. Redraws are cheap at this size, so render() rebuilds the scene. */
export class TableRenderer {
  readonly root = new Container();
  private tapCb: ((t: HitTarget) => void) | null = null;
  private highlight = new Set<number>();
  private dim = new Set<number>();
  diceShown: [number, number] | null | 'hidden' = null;
  wallsVisible = true;
  handsVisible = true;
  deadSlid = true;
  doraShown = true;
  handsShown = 14;

  constructor(readonly app: Application, readonly tex: TextureBank) {
    app.stage.addChild(this.root);
  }

  onTap(cb: (t: HitTarget) => void) { this.tapCb = cb; }
  private safety: Map<number, SafetyMark> | null = null;
  /** Safety markers on your hand tiles while an opponent is in riichi (null: none shown). */
  setSafety(marks: Map<number, SafetyMark> | null) { this.safety = marks && marks.size ? marks : null; }
  /** How much of the table opens term cards. */
  termLevel: TermCardLevel = 'standard';
  /** Discard reads: tapping a pond tile reports it (Options; off in lessons). */
  reads = false;
  setHighlights(ids: number[], dimIds: number[] = []) { this.highlight = new Set(ids); this.dim = new Set(dimIds); }

  private sprite(t: Texture, r: Rect, rotation = 0): Sprite {
    const s = new Sprite(t);
    s.anchor.set(0.5);
    s.position.set(r.x + r.w / 2, r.y + r.h / 2);
    s.rotation = rotation;
    const swap = Math.abs(rotation % Math.PI) > 0.1;
    s.width = swap ? r.h : r.w;
    s.height = swap ? r.w : r.h;
    return s;
  }

  /** One wall stack seen from slightly in front, kept inside its slot: the top tile's back, then (where nothing sits in front)
   *  the side facing you, one band per tile in the stack, and a soft shadow on the felt. */
  private wallStack(r: Rect, tiles: number, backC: number, vertical: boolean, bands: number) {
    const band = (vertical ? r.w : r.h) * 0.16;
    const front = band * bands;
    const g = new Graphics();
    g.roundRect(r.x + 1.5, r.y + 2, r.w - 1, r.h - 1, 2).fill({ color: 0x000000, alpha: 0.28 });
    g.roundRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1 - front, 2).fill(stackTopColor(tiles, backC));
    g.roundRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1 - front, 2).stroke({ color: 0x000000, alpha: 0.2, width: 0.8 });
    for (let k = 0; k < bands; k++) {
      const y = r.y + r.h - 0.5 - front + k * band;
      g.rect(r.x + 0.5, y, r.w - 1, band * 0.5).fill(shadeColor(backC, -0.18));    // the back's edge
      g.rect(r.x + 0.5, y + band * 0.5, r.w - 1, band * 0.5).fill(0xcfc6ae);        // the face's edge
      g.rect(r.x + 0.5, y + band - 0.6, r.w - 1, 0.6).fill({ color: 0x000000, alpha: 0.25 });
    }
    this.root.addChild(g);
  }

  render(view: PlayerView, L: TableLayout, backs: Backs): void {
    this.root.removeChildren().forEach(c => c.destroy({ children: true }));
    const backColor = view.tileSet === 'A' ? backs.A : backs.B;
    const back = this.tex.back(backColor);
    const bg = new Graphics().rect(0, 0, L.width, L.height).fill(FELT);
    const half = (L.walls[0].x + L.walls[0].w) - L.walls[0].x;
    bg.roundRect(L.walls[2].x - 3, L.walls[2].y - 3, half + 6, (L.walls[0].y + L.walls[0].h) - L.walls[2].y + 6, 8).fill(FELT_INNER);
    this.root.addChild(bg);

    // walls
    if (this.wallsVisible) {
      const undealt = this.handsShown >= 14 ? 0 : 4 * (13 - Math.min(13, this.handsShown)) + 1;
      const stacks = wallStacks({ ...view, liveCount: view.liveCount + undealt }, L, this.deadSlid);
      for (const st of stacks) {
        if (st.tiles === 0) continue;
        const vertical = st.seat === 1 || st.seat === 3;
        const below = vertical ? stacks.find(o => o.seat === st.seat && o.tiles > 0 && Math.abs(o.rect.y - (st.rect.y + st.rect.h)) < 1.5) : undefined;
        this.wallStack(st.rect, st.tiles, colorOf(backColor), vertical, frontBands(st.tiles, below ? below.tiles : null));
        if (st.doraIndex !== null && this.doraShown) {
          const ind = view.doraIndicators[st.doraIndex];
          const horizontal = st.seat === 0 || st.seat === 2;
          const size = L.pondTile;
          const r: Rect = horizontal
            ? { x: st.rect.x + st.rect.w / 2 - size.w / 2, y: st.rect.y + st.rect.h / 2 - size.h / 2, w: size.w, h: size.h }
            : { x: st.rect.x + st.rect.w / 2 - size.h / 2, y: st.rect.y + st.rect.h / 2 - size.w / 2, w: size.h, h: size.w };
          const sp = this.sprite(this.tex.face(ind.kind, ind.red, backColor), r, [0, -Math.PI / 2, Math.PI, Math.PI / 2][st.seat]);
          this.root.addChild(sp);
        }
      }
    } else {
      for (const w of L.walls) this.root.addChild(new Graphics().roundRect(w.x, w.y, w.w, w.h, 3).fill(SLOT));
    }

    // center screen
    this.root.addChild(drawCenterScreen(view, L.center, this.diceShown === 'hidden' ? null : this.diceShown ?? view.dice));

    // ponds
    view.players.forEach((p, seat) => {
      const cells = pondCells(L, seat, p.discards);
      p.discards.forEach((d, i) => {
        const rot = [0, -Math.PI / 2, Math.PI, Math.PI / 2][seat] + (d.sideways ? Math.PI / 2 : 0);
        const sp = this.sprite(this.tex.face(d.tile.kind, d.tile.red, backColor), cells[i], rot);
        if (d.called) sp.tint = 0x8a8a8a;   // taken by another player: shaded darker
        this.root.addChild(sp);
      });
    });

    // the discard you can claim right now: a bright frame around it
    const claim = claimHighlightRect(view, L);
    if (claim) {
      const pad = 3;
      this.root.addChild(new Graphics().roundRect(claim.x - pad * 2, claim.y - pad * 2, claim.w + pad * 4, claim.h + pad * 4, 6).fill({ color: 0xffd54a, alpha: 0.28 }));
      this.root.addChild(new Graphics().roundRect(claim.x - pad, claim.y - pad, claim.w + pad * 2, claim.h + pad * 2, 4).stroke({ color: 0xffd54a, width: 3 }));
    }

    // opponents' concealed hands (backs) and everyone's called sets
    if (this.handsVisible) {
      view.players.forEach((p, seat) => {
        if (seat === 0) return;
        const o = L.opponents[seat - 1];
        const shown = view.revealedHands[seat as 1 | 2 | 3];
        const tiles = shown ? handOrder({ hand: shown, justDrew: null }) : null;
        const n = tiles ? tiles.length : Math.min(p.handCount, this.handsShown);
        for (let i = 0; i < n; i++) {
          const r: Rect = seat === 2 ? { x: o.x + i * L.oppTile.w, y: o.y, w: L.oppTile.w, h: L.oppTile.h }
            : { x: o.x, y: o.y + i * L.oppTile.w, w: L.oppTile.h, h: L.oppTile.w };
          const t = tiles ? this.tex.face(tiles[i].kind, tiles[i].red, backColor) : back;   // face up once the hand is over
          this.root.addChild(this.sprite(t, r, seat === 2 ? Math.PI : seat === 1 ? -Math.PI / 2 : Math.PI / 2));
        }
      });
    }
    view.players.forEach((p, seat) => {
      const rects = meldRects(view, L, seat);
      p.melds.forEach((m, i) => {
        const r = rects[i];
        meldFaces(m, view.rules).forEach((f, k) => {
          const horizontal = seat === 0 || seat === 2;
          const cell: Rect = horizontal ? { x: r.x + k * L.pondTile.w, y: r.y, w: L.pondTile.w, h: L.pondTile.h } : { x: r.x, y: r.y + k * L.pondTile.w, w: L.pondTile.h, h: L.pondTile.w };
          const t = f.hidden ? back : this.tex.face(f.kind, f.red, backColor);
          this.root.addChild(this.sprite(t, cell, [0, -Math.PI / 2, Math.PI, Math.PI / 2][seat]));
        });
      });
    });

    // the human hand
    if (this.handsVisible) {
      const targets = computeHitTargets(view, L).filter(t => t.target.kind === 'handTile');
      const order = handOrder(view);
      const badges: Container[] = [];
      order.forEach((t, i) => {
        if (i >= this.handsShown) return;
        const r = targets[i].rect;
        const lift = this.highlight.has(t.id) ? -L.handTile.h * 0.12 : 0;
        const sp = this.sprite(this.tex.face(t.kind, t.red, backColor), { ...r, y: r.y + lift });
        if (this.dim.has(t.id)) sp.alpha = 0.45;
        sp.eventMode = 'static';
        sp.cursor = 'pointer';
        const mark = this.safety?.get(t.id);
        if (mark) {
          const size = L.handTile.w * 0.46, cx = r.x + r.w - size * 0.42, cy = r.y + lift + size * 0.42;
          const badge = new Graphics().circle(cx, cy, size / 2)
            .fill(0xffffff).stroke({ color: mark === 'genbutsu' ? 0x1f7a4d : mark === 'suji' ? 0xc9962a : 0xb23a3a, width: 2 });
          const txt = new Text({ text: SAFETY_GLYPH[mark], style: { fontFamily: 'system-ui', fontSize: size * 0.62, fill: mark === 'genbutsu' ? 0x1f7a4d : mark === 'suji' ? 0xa07414 : 0xb23a3a, fontWeight: '700' } });
          txt.anchor.set(0.5); txt.position.set(cx, cy);
          badges.push(badge, txt);
        }
        // Everything level: hold a hand tile for its card; a quick tap still discards
        let held = false, timer: ReturnType<typeof setTimeout> | null = null;
        if (this.termLevel === 'everything') {
          sp.on('pointerdown', () => { held = false; timer = setTimeout(() => { held = true; this.tapCb?.({ kind: 'tile', tileKind: t.kind }); }, HOLD_MS); });
          const cancel = () => { if (timer) clearTimeout(timer); timer = null; };
          sp.on('pointerup', cancel); sp.on('pointerupoutside', cancel);
        }
        sp.on('pointertap', () => { if (held) { held = false; return; } this.tapCb?.({ kind: 'handTile', tileId: t.id }); });
        this.root.addChild(sp);
      });
      badges.forEach(b => { b.eventMode = 'none'; this.root.addChild(b); });
    }

    // invisible tap zones for terms
    for (const pt of computeHitTargets(view, L, this.termLevel, this.reads)) {
      if (pt.target.kind !== 'term' && pt.target.kind !== 'tile' && pt.target.kind !== 'discard') continue;
      const z = new Graphics().rect(pt.rect.x, pt.rect.y, pt.rect.w, pt.rect.h).fill({ color: 0xffffff, alpha: 0.001 });
      z.eventMode = 'static';
      z.cursor = 'help';
      const target = pt.target;
      z.on('pointertap', () => this.tapCb?.(target));
      this.root.addChild(z);
    }
  }

  /** Light animation hook: waits a beat so people can follow the play. */
  async play(events: GameEvent[], delayMs: number): Promise<void> {
    if (delayMs <= 0 || !events.length) return;
    await new Promise(r => setTimeout(r, delayMs));
  }

  label(text: string, r: Rect): Text {
    const t = new Text({ text, style: { fontFamily: 'system-ui', fontSize: 11, fill: 0x9fe1cb } });
    t.position.set(r.x, r.y);
    this.root.addChild(t);
    return t;
  }
}

const SAFETY_GLYPH: Record<SafetyMark, string> = { genbutsu: '🛡', suji: '◐', danger: '⚠' };

function colorOf(hex: string): number { return parseInt(hex.replace('#', ''), 16); }
/** The top of a wall stack is always a tile back; once the top tile is taken, the lower one's back is a shade darker. */
/** How many tile edges of a wall stack show at its front: those standing above the stack in front of it (all, with none there). */
export function frontBands(tiles: number, inFront: number | null): number { return Math.max(0, tiles - (inFront ?? 0)); }

export function stackTopColor(tiles: number, backC: number): number { return tiles >= 2 ? backC : shadeColor(backC, -0.1); }
function shadeColor(c: number, f: number): number {
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v + (f < 0 ? v * f : (255 - v) * f))));
  return (ch(c >> 16) << 16) | (ch((c >> 8) & 255) << 8) | ch(c & 255);
}

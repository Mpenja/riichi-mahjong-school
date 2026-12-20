import type { Action } from '../engine/round';
import type { PlayerView } from '../engine/view';
import { termForTile } from '../engine/tiles';
import type { InputGate } from './input';
import type { Rect, TableLayout } from './layout';
import { handOrder } from './hitTargets';

const LABELS: Record<string, string> = {
  tsumo: 'ツモ Tsumo', ron: 'ロン Ron', pon: 'ポン Pon', chi: 'チー Chi', kan: 'カン Kan',
  riichi: 'リーチ Riichi', pass: 'Skip', abortive: '九種九牌 Abort hand', tableFlip: 'Flip table',
};

const place = (el: HTMLElement, r: Rect) => Object.assign(el.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });

/** DOM overlay: action buttons, the tip area, and an accessible mirror of the hand. */
export class Hud {
  readonly root = document.createElement('div');
  readonly bar = document.createElement('div');
  readonly callout = document.createElement('div');
  readonly a11yHand = document.createElement('div');
  readonly status = document.createElement('div');
  readonly label = document.createElement('div');

  constructor(parent: HTMLElement, private gate: InputGate) {
    this.root.className = 'hud';
    this.bar.className = 'action-bar';
    this.callout.className = 'callout';
    this.a11yHand.className = 'sr-only';
    this.a11yHand.id = 'a11y-hand';
    this.a11yHand.setAttribute('role', 'group');
    this.a11yHand.setAttribute('aria-label', 'Your hand');
    this.status.className = 'sr-only';
    this.status.id = 'a11y-status';
    this.status.setAttribute('aria-live', 'polite');
    this.label.className = 'player-label';
    this.root.append(this.bar, this.callout, this.label, this.a11yHand, this.status);
    parent.append(this.root);
  }

  layout(L: TableLayout) {
    place(this.bar, L.actionBar);
    place(this.callout, L.callout);
    place(this.label, L.playerLabel);
  }

  update(view: PlayerView, legal: Action[]) {
    this.bar.replaceChildren();
    const human = legal.length > 0;
    const add = (key: string, onClick: () => void, extra = '') => {
      const b = document.createElement('button');
      b.textContent = LABELS[key] + extra;
      b.dataset.action = key;
      b.addEventListener('click', onClick);
      this.bar.append(b);
    };
    if (human) {
      for (const a of legal) {
        if (a.type === 'discard' || a.type === 'pass') continue;
        if (a.type === 'chi') {
          const kinds = a.tileIds.map(id => view.hand.find(t => t.id === id)!.kind);
          add('chi', () => this.gate.tap({ kind: 'action', action: a }), ` ${kinds.map(k => termForTile(k).english.replace(/ \w+$/, '')).join('-')}`);
        } else if (a.type === 'kan' && legal.filter(x => x.type === 'kan').length > 1) {
          add('kan', () => this.gate.tap({ kind: 'action', action: a }), ` ${termForTile(a.kind).english}`);
        } else if (!this.bar.querySelector(`[data-action="${a.type}"]`)) {
          add(a.type, () => this.gate.tap({ kind: 'action', action: a }));
        }
      }
      if (this.gate.riichiTiles().length) {
        add('riichi', () => { this.gate.armRiichi(!this.gate.armed); });
        const rb = this.bar.querySelector('[data-action="riichi"]') as HTMLButtonElement;
        rb.setAttribute('aria-pressed', String(this.gate.armed));
        if (this.gate.armed) rb.classList.add('armed');
      }
      if (legal.some(a => a.type === 'pass')) add('pass', () => this.gate.tap({ kind: 'action', action: { type: 'pass' } }));
    }
    // accessible hand mirror (also used by end-to-end tests)
    this.a11yHand.replaceChildren(...handOrder(view).map(t => {
      const b = document.createElement('button');
      b.textContent = `Discard ${termForTile(t.kind).english}${t.red ? ' (red)' : ''}`;
      b.dataset.tileId = String(t.id);
      b.dataset.kind = String(t.kind);
      b.disabled = !human || !legal.some(a => a.type === 'discard' && a.tileId === t.id);
      b.addEventListener('click', () => this.gate.tap({ kind: 'handTile', tileId: t.id }));
      return b;
    }));
    this.a11yHand.dataset.count = String(view.hand.length);
    this.a11yHand.dataset.pond = String(view.players[0].discards.length);
    const seatWind = ['East', 'South', 'West', 'North'][(view.seat - view.dealer + 4) % 4];
    this.label.innerHTML = `<span class="seat">${['東', '南', '西', '北'][(view.seat - view.dealer + 4) % 4]}</span> You · ${seatWind}${view.seat === view.dealer ? ' (dealer)' : ''}<br>${view.scores[0].toLocaleString()}`;
  }

  tip(html: string | null) {
    this.callout.innerHTML = html ?? '';
    this.callout.classList.toggle('show', !!html);
  }

  announce(text: string) { this.status.textContent = text; }
}

import type { Action } from '../engine/round';
import type { PlayerView } from '../engine/view';
import { termForTile, type Seat } from '../engine/tiles';
import type { InputGate } from './input';
import type { Rect, TableLayout } from './layout';
import { handOrder, handSortKey } from './hitTargets';
import type { TermCardLevel } from '../app/settings';
import type { CardSubject } from '../explain/card';
import type { TermId } from '../explain/terms';
import { discardPreview, waitingPreview, type RiichiPreview, type WaitingPreview } from '../engine/riichiPreview';
import { svgDataUri, tileFaceSvg } from './tileArt';

const LABELS: Record<string, string> = {
  tsumo: 'ツモ Tsumo', ron: 'ロン Ron', pon: 'ポン Pon', chi: 'チー Chi', kan: 'カン Kan',
  riichi: 'リーチ Riichi', pass: 'Skip', abortive: '九種九牌 Abort hand', tableFlip: 'Flip table',
};

/** Action buttons that open a card when held (Everything level). */
const ACTION_TERM: Record<string, TermId> = { pon: 'pon', chi: 'chi', kan: 'kan', riichi: 'riichi', ron: 'ron', tsumo: 'tsumo', abortive: 'tochuu_ryuukyoku' };
export const HOLD_MS = 450;

const escHtml = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

const place = (el: HTMLElement, r: Rect) => Object.assign(el.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });

/** DOM overlay: action buttons, the tip area, and an accessible mirror of the hand. */
/** Under each winning tile: how many are left, or why it can't win (no yaku), or that only a self-draw wins. */
export function waitLabel(w: { remaining: number; ron: number | null; tsumo: number | null }, furiten: boolean): { text: string; usable: boolean } {
  if (w.ron === null && w.tsumo === null) return { text: 'no yaku', usable: false };
  if (w.ron === null && !furiten) return { text: `${w.remaining} left · tsumo only`, usable: w.remaining > 0 };
  return { text: `${w.remaining} left`, usable: w.remaining > 0 };
}

export class Hud {
  readonly root = document.createElement('div');
  readonly bar = document.createElement('div');
  readonly callout = document.createElement('div');
  readonly a11yHand = document.createElement('div');
  /** Discard reads: set while they're on (Options, not in lessons); each name label then carries a hidden button for them. */
  readsCb: ((seat: Seat) => void) | null = null;
  readonly status = document.createElement('div');
  readonly label = document.createElement('div');
  readonly riichiPanel = document.createElement('div');
  readonly hint = document.createElement('div');
  readonly yakuButton = document.createElement('button');
  readonly oppLabels = [1, 2, 3].map(() => document.createElement('div'));

  private termLevel: TermCardLevel = 'standard';
  private termCb: ((s: CardSubject) => void) | null = null;
  /** How much of the HUD opens term cards, and what opens them. */
  setTerms(level: TermCardLevel, cb: (s: CardSubject) => void) { this.termLevel = level; this.termCb = cb; }
  /** Markup for a tappable term (plain text when term cards are off). */
  private term(id: TermId, html: string): string {
    return this.termLevel === 'off' ? html : `<button class="hud-term" data-term="${id}">${html}</button>`;
  }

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
    this.riichiPanel.className = 'riichi-panel';
    this.hint.className = 'hint-line';
    this.yakuButton.className = 'yaku-button';
    this.yakuButton.textContent = '役';
    this.yakuButton.setAttribute('aria-label', 'Yaku list');
    this.oppLabels.forEach((el, i) => { el.className = 'opp-label'; el.dataset.seat = String(i + 1); });
    this.root.append(...this.oppLabels, this.yakuButton, this.hint, this.riichiPanel, this.bar, this.callout, this.label, this.a11yHand, this.status);
    parent.append(this.root);
    this.root.addEventListener('click', e => {
      // discard reads for screen-reader and keyboard users (the table's pond tiles are canvas only)
      const rd = (e.target as HTMLElement).closest<HTMLElement>('[data-read-seat]');
      if (rd && this.readsCb) { e.stopPropagation(); this.readsCb(Number(rd.dataset.readSeat) as Seat); return; }
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-term], [data-tile-card]');
      if (!el || !this.termCb || this.termLevel === 'off') return;
      e.stopPropagation();
      if (el.dataset.term) this.termCb(el.dataset.term as TermId);
      else this.termCb({ tile: Number(el.dataset.tileCard) });
    });
  }

  layout(L: TableLayout) {
    place(this.bar, L.actionBar);
    place(this.callout, L.callout);
    Object.assign(this.yakuButton.style, { left: `${Math.max(4, L.opponents[2].x)}px`, top: `${Math.max(4, L.opponents[1].y)}px`, width: `${L.opponents[2].w + 4}px`, height: `${L.opponents[2].w + 4}px` });
    place(this.hint, { ...L.callout, h: Math.min(L.callout.h, 64) });
    place(this.label, L.playerLabel);
    this.oppLabels.forEach((el, i) => place(el, L.oppLabels[i]));
    // the waiting strip sits between the 役 button and the top player's name, wrapping rather than covering it
    const stripLeft = Math.max(4, L.opponents[2].x) + L.opponents[2].w + 12;
    this.riichiPanel.style.setProperty('--wait-left', `${stripLeft}px`);
    this.riichiPanel.style.setProperty('--wait-max', `${Math.max(200, L.oppLabels[1].x - stripLeft - 8)}px`);
  }

  update(view: PlayerView, legal: Action[], backColor = '#E9B949') {
    this.updateDiscardPanel(view, legal, backColor);
    this.bar.replaceChildren();
    const human = legal.length > 0;
    const add = (key: string, onClick: () => void, extra = '') => {
      const b = document.createElement('button');
      b.textContent = LABELS[key] + extra;
      b.dataset.action = key;
      const holdTerm = ACTION_TERM[key];
      let held = false;
      if (holdTerm && this.termLevel === 'everything') {
        let timer: ReturnType<typeof setTimeout> | null = null;
        b.addEventListener('pointerdown', () => { held = false; timer = setTimeout(() => { held = true; this.termCb?.(holdTerm); }, HOLD_MS); });
        const cancel = () => { if (timer) clearTimeout(timer); timer = null; };
        b.addEventListener('pointerup', cancel); b.addEventListener('pointerleave', cancel);
      }
      b.addEventListener('click', () => { if (held) { held = false; return; } onClick(); });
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
    const turn = view.awaiting.kind === 'turn' ? view.awaiting.seat : -1;
    // the labels are rebuilt below: a keyboard user on a read button keeps their place
    const focusedRead = (document.activeElement as HTMLElement | null)?.dataset?.readSeat;
    this.oppLabels.forEach((el, i) => {
      const seat = i + 1;
      const wind = (seat - view.dealer + 4) % 4;
      const riichi = view.players[seat].riichi !== 'none';
      el.classList.toggle('active', turn === seat);
      el.innerHTML = `<span class="seat">${this.term('kazehai', ['東', '南', '西', '北'][wind])}</span><span class="who"><span class="name">${escHtml(this.names[seat])}</span>${this.stars[seat] ? `<span class="stars" aria-label="${this.stars[seat]} star">${'★'.repeat(this.stars[seat])}</span>` : ''}${riichi ? `<span class="riichi-tag">${this.term('riichi', 'リーチ')}</span>` : ''}<span class="pts">${view.scores[seat].toLocaleString()}${seat === view.dealer ? ` · ${this.term('dealer', 'dealer')}` : ''}</span></span>${this.readButton(seat, this.names[seat], view)}`;
    });
    this.a11yHand.dataset.count = String(view.hand.length);
    this.a11yHand.dataset.pond = String(view.players[0].discards.length);
    const seatWind = ['East', 'South', 'West', 'North'][(view.seat - view.dealer + 4) % 4];
    // compact so it fits beside the hand on small phones: the English wind name is for screen readers
    this.label.innerHTML = `<span class="seat">${this.term('seat_wind', ['東', '南', '西', '北'][(view.seat - view.dealer + 4) % 4])}<span class="sr-only"> ${seatWind}</span>${view.seat === view.dealer ? `<span class="pl-dealer">${this.term('dealer', 'dealer')}</span>` : ''}</span><span class="pl-name">${escHtml(this.playerName)}</span><span class="pl-pts">${view.scores[0].toLocaleString()}</span>${this.readButton(0, 'your own discards', view)}`;
    if (focusedRead !== undefined) this.root.querySelector<HTMLElement>(`[data-read-seat="${focusedRead}"]`)?.focus({ preventScroll: true });
  }

  private readButton(seat: number, who: string, view: PlayerView): string {
    if (!this.readsCb || !view.players[seat].discards.length) return '';
    return `<button class="sr-only" data-read-seat="${seat}">Discard reads for ${escHtml(who)}</button>`;
  }

  /** Player's choice to tuck the tenpai helper away; it stays tucked until they open it again. */
  private tenpaiHidden = false;
  /** Off during the advanced lessons' puzzles, where the ready panel would give the answer away. */
  readyHelper = true;
  /** The while-you-wait strip: follows the Hints setting. */
  waitHelper = true;

  private updateDiscardPanel(view: PlayerView, legal: Action[], backColor: string) {
    const myTurn = legal.some(a => a.type === 'discard');
    if (myTurn && this.gate.armed) return this.showDiscardPanel(view, 'riichi', this.gate.riichiTiles(), backColor);
    if (myTurn && this.readyHelper && view.players[view.seat].riichi === 'none') {
      const ids = legal.flatMap(a => (a.type === 'discard' && !a.riichi ? [a.tileId] : []));
      const ready = ids.filter(id => discardPreview(view, id, false).waits.length > 0);
      if (ready.length) return this.showDiscardPanel(view, 'tenpai', ready, backColor);
    }
    if (!view.result && !myTurn && view.hand.length % 3 === 2 && this.riichiPanel.classList.contains('waiting')) return;   // just drew; your moves come next — no flicker
    if (this.readyHelper && this.waitHelper) {
      // waiting: a ready hand between your turns, or your own turn after riichi (only the drawn tile can go)
      const ownRiichiTurn = myTurn && view.players[view.seat].riichi !== 'none';
      const drawn = ownRiichiTurn ? legal.find(a => a.type === 'discard') : undefined;
      const wv = drawn && drawn.type === 'discard' ? { ...view, hand: view.hand.filter(t => t.id !== drawn.tileId) } : myTurn ? null : view;
      const p = wv && waitingPreview(wv);
      if (p) return this.showWaitingPanel(view, p, backColor);
    }
    this.showDiscardPanel(null, 'tenpai', [], backColor);
  }

  private waitingOpen = false;
  private waitingKey = '';
  /** While you wait: one line with your winning tiles and what a win pays; tap for each tile's detail. Tucks away with the tenpai helper. */
  private showWaitingPanel(view: PlayerView, p: WaitingPreview, backColor: string) {
    const panel = this.riichiPanel;
    // the table redraws on every move; leave the strip alone unless what it says has changed (so taps land)
    const key = JSON.stringify([p, this.waitingOpen, this.tenpaiHidden, backColor, this.termLevel]);
    if (key === this.waitingKey && panel.classList.contains('show')) return;
    this.waitingKey = key;
    if (this.tenpaiHidden) {
      panel.className = 'riichi-panel show tucked waiting';
      panel.innerHTML = '<button class="rp-open">テンパイ Waiting · show winning tiles</button>';
      panel.querySelector('button')!.addEventListener('click', () => { this.tenpaiHidden = false; this.showWaitingPanel(view, p, backColor); });
      return;
    }
    const img = (kind: number) => `<img alt="${termForTile(kind).english}" src="${svgDataUri(tileFaceSvg(kind, false, backColor))}">`;
    const n = (x: number) => x.toLocaleString('en-US');
    const range = (xs: (number | null)[]) => {
      const v = xs.filter((x): x is number => x !== null);
      if (!v.length) return null;
      const lo = Math.min(...v), hi = Math.max(...v);
      return lo === hi ? n(lo) : `${n(lo)}–${n(hi)}`;
    };
    const usable = p.waits.filter(w => waitLabel(w, p.furiten).usable);
    const sum = usable.length ? usable : p.waits;        // the one line counts only tiles that can still come and can win
    const ron = p.furiten ? '<span class="rp-bad">furiten: no ron</span>' : (range(sum.map(w => w.ron)) ? `Ron ${range(sum.map(w => w.ron))}` : '<span class="rp-bad">no yaku for ron</span>');
    const tsumo = range(sum.map(w => w.tsumo)) ? `Tsumo ${range(sum.map(w => w.tsumo))}` : '<span class="rp-bad">no yaku</span>';
    const rows = p.waits.map(w => `<div class="wp-row${!waitLabel(w, p.furiten).usable ? ' dead' : ''}"><figure${this.termLevel !== 'off' ? ` data-tile-card="${w.kind}"` : ''}>${img(w.kind)}<figcaption>${waitLabel(w, p.furiten).text}</figcaption></figure>
      <span>${p.furiten ? `<span class="rp-bad">no ron</span>` : w.ron !== null ? `${this.term('ron', 'Ron')} ${n(w.ron)}` : `<span class="rp-bad">${this.term('yaku_nashi', 'no yaku')} for ron</span>`}</span>
      <span>${w.tsumo !== null ? `${this.term('tsumo', 'Tsumo')} ${n(w.tsumo)} <span class="rp-left">(${w.tsumoSplit})</span>` : `<span class="rp-bad">${this.term('yaku_nashi', 'no yaku')}</span>`}</span></div>`).join('');
    const notes = [p.riichi ? 'Could be more with ura dora, ippatsu, a red five, the last tile, or counters and sticks.' : 'Could be more with a red five, the last tile, or counters and sticks.'];
    if (p.furitenReason === 'own_discard') notes.push(`${this.term('furiten', 'Furiten')}: a winning tile is in your own discards, so you can only win by tsumo.`);
    if (p.furitenReason === 'temporary') notes.push(`${this.term('furiten', 'Furiten')}: you passed a winning tile, so no ron until your next turn. Tsumo still wins.`);
    if (p.furitenReason === 'riichi_permanent') notes.push(`${this.term('furiten', 'Furiten')}: you passed a winning tile after riichi, so you can only win by tsumo for the rest of the hand.`);
    panel.className = `riichi-panel show waiting${this.waitingOpen ? ' open' : ''}`;
    panel.innerHTML = `<div class="wp-line"><button class="wp-more" aria-expanded="${this.waitingOpen}" aria-label="Waiting: show each winning tile">テンパイ <span class="wp-tiles">${sum.map(w => img(w.kind)).join('')}</span> · ${ron} · ${tsumo}</button><button class="rp-hide" aria-label="Hide the tenpai helper">Hide</button></div>
      ${this.waitingOpen ? `<div class="wp-rows">${rows}</div><p class="rp-note">${notes.join(' ')}</p>` : ''}`;
    // the one line is plain text in a real button (the words' cards are in the detail rows and notes below)
    panel.querySelector('.wp-more')!.addEventListener('click', () => { this.waitingOpen = !this.waitingOpen; this.waitingKey = ''; this.showWaitingPanel(view, p, backColor); });
    panel.querySelector('.rp-hide')!.addEventListener('click', () => { this.tenpaiHidden = true; this.showWaitingPanel(view, p, backColor); });
  }

  /**
   * Every discard that leaves the hand ready: what it would wait on, how many of those are left, and what a win is worth.
   * 'riichi' while riichi is armed; 'tenpai' on any turn where a plain discard leaves the player ready.
   */
  private showDiscardPanel(view: PlayerView | null, mode: 'riichi' | 'tenpai', ids: number[], backColor: string) {
    const panel = this.riichiPanel;
    this.waitingKey = '';
    if (!view) { panel.replaceChildren(); panel.className = 'riichi-panel'; return; }
    if (mode === 'tenpai' && this.tenpaiHidden) {
      panel.className = 'riichi-panel show tucked';
      panel.innerHTML = '<button class="rp-open">テンパイ Tenpai · show winning tiles</button>';
      panel.querySelector('button')!.addEventListener('click', () => { this.tenpaiHidden = false; this.updateDiscardPanel(view, this.gate.offered, backColor); });
      return;
    }
    const img = (kind: number, red: boolean) => `<img alt="${termForTile(kind).english}" src="${svgDataUri(tileFaceSvg(kind, red, backColor))}">`;
    const pts = (n: number) => n.toLocaleString();
    const range = (xs: (number | null)[]) => {
      const v = xs.filter((x): x is number => x !== null);
      if (!v.length) return `<span class="rp-bad">${this.term('yaku_nashi', 'no yaku')}</span>`;
      const lo = Math.min(...v), hi = Math.max(...v);
      return lo === hi ? pts(lo) : `${pts(lo)}–${pts(hi)}`;
    };
    const seen = new Set<string>();
    const rows = ids.map(id => view.hand.find(t => t.id === id)!)
      .filter(t => { const key = `${t.kind}${t.red}`; if (seen.has(key)) return false; seen.add(key); return true; })
      .map(t => ({ t, p: discardPreview(view, t.id, mode === 'riichi') }))
      .map(r => ({ ...r, left: r.p.waits.filter(w => waitLabel(w, r.p.furiten).usable).reduce((a, w) => a + w.remaining, 0) }))
      .sort((a, b) => Number(a.p.noYaku) - Number(b.p.noYaku) || b.left - a.left || (b.p.max ?? 0) - (a.p.max ?? 0) || handSortKey(a.t.kind) - handSortKey(b.t.kind));
    const vals = (p: RiichiPreview) => p.noYaku
      ? `<span class="rp-bad">${this.term('yaku_nashi', 'No yaku')}: can't win yet</span>`
      : `<div><b>${this.term('ron', 'Ron')}</b> ${p.furiten ? `<span class="rp-bad">${this.term('furiten', 'furiten')}</span>` : range(p.waits.map(w => w.ron))}</div><div><b>${this.term('tsumo', 'Tsumo')}</b> ${range(p.waits.map(w => w.tsumo))}</div>`;
    const html = rows.map(({ t, p, left }) => `<div class="rp-row${left === 0 || p.noYaku ? ' dead' : ''}">
      <button class="rp-discard" data-tile-id="${t.id}" aria-label="Discard ${termForTile(t.kind).english}${mode === 'riichi' ? ' and declare riichi' : ''}">${img(t.kind, t.red)}<span>Discard</span></button>
      <div class="rp-waits">${p.waits.map(w => { const l = waitLabel(w, p.furiten); return `<figure${!l.usable ? ` class="none${w.ron === null && w.tsumo === null ? ' noyaku' : ''}"` : ''}${this.termLevel !== 'off' ? ` data-tile-card="${w.kind}"` : ''}>${img(w.kind, false)}<figcaption>${l.text}</figcaption></figure>`; }).join('')}</div>
      <div class="rp-vals">${vals(p)}</div>
    </div>`).join('');
    const notes: string[] = [];
    if (mode === 'riichi') notes.push('Values count riichi only. Ippatsu, ura dora and bonus sticks can add more.');
    else notes.push(this.gate.riichiTiles().length ? 'Values are without riichi. Declaring riichi adds at least 1 han.' : 'Values count what the hand has now, before bonus sticks.');
    if (rows.some(r => r.p.furiten)) notes.push('Furiten: one of your winning tiles is in your own discards, so you can only win by tsumo.');
    if (rows.some(r => r.p.noYaku || r.p.waits.some(w => (!r.p.furiten && w.ron === null) || w.tsumo === null))) notes.push('No yaku: a ready hand still needs a yaku to win. Winning tiles marked "no yaku" can\'t win; "tsumo only" wins only if you draw it yourself.');
    const title = mode === 'riichi' ? `${this.term('riichi', 'リーチ Riichi')} · pick your discard` : `${this.term('tenpai', 'テンパイ Tenpai')} · these discards leave you ready`;
    panel.className = 'riichi-panel show';
    panel.innerHTML = `<h3>${title}${mode === 'tenpai' ? '<button class="rp-hide" aria-label="Hide the tenpai helper">Hide</button>' : ''}</h3>
      <div class="rp-head"><span>Discard</span><span>Winning tiles</span><span>Win value</span></div>${html}
      <p class="rp-note">${notes.join(' ')}</p>`;
    panel.querySelectorAll<HTMLButtonElement>('.rp-discard').forEach(b =>
      b.addEventListener('click', () => this.gate.tap({ kind: 'handTile', tileId: Number(b.dataset.tileId) })));
    panel.querySelector('.rp-hide')?.addEventListener('click', () => { this.tenpaiHidden = true; this.showDiscardPanel(view, mode, ids, backColor); });
  }

  private playerName = 'You';
  private names: string[] = ['You', '', '', ''];
  private stars: number[] = [0, 0, 0, 0];
  /** Names for every seat (0 is you) and each computer player's star level. */
  setNames(names: string[], stars: number[]) { this.names = names.slice(); this.stars = stars.slice(); this.playerName = names[0]; }

  /** The hints line in the tip area (null hides it). Tapping it opens the shanten card. */
  setHint(text: string | null) {
    this.hint.innerHTML = text ? this.term('shanten', escHtml(text)) : '';
    this.hint.classList.toggle('show', !!text);
  }

  /** Mirrors safety markers onto the accessible hand (also used by browser tests). */
  setSafetyAttrs(marks: Map<number, string> | null) {
    this.a11yHand.querySelectorAll<HTMLButtonElement>('button').forEach(b => {
      const m = marks?.get(Number(b.dataset.tileId));
      if (m) b.dataset.safety = m; else delete b.dataset.safety;
    });
  }

  tip(html: string | null) {
    this.callout.innerHTML = html ?? '';
    this.callout.classList.toggle('show', !!html);
  }

  announce(text: string) { this.status.textContent = text; }
}

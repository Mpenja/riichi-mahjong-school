import type { Rect } from '../render/layout';
import type { DiscardRead } from '../teach/reads';

/** The small box a tapped discard opens (design: docs/superpowers/specs/2026-12-25-discard-reads-design.md).
 *  It never pauses the game: it isn't a dialog, it closes on the next tap anywhere else or after a few seconds. */
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const OPEN_MS = 7000;
let current: { el: HTMLElement; close: () => void } | null = null;

export function closeReadBox() { current?.close(); }

export function showReadBox(read: DiscardRead, who: string, count: number, at: Rect, card: { label: string; open: () => void } | null) {
  closeReadBox();
  const el = document.createElement('div');
  el.className = 'read-box';
  el.innerHTML = `<p class="read-title">${esc(read.title || who)} · ${count} discard${count === 1 ? '' : 's'}</p>
    <ul>${read.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
    ${read.tile ? `<p class="read-tile">${esc(read.tile)}</p>` : ''}
    <p class="read-foot">From the table only · real reasons in the hand review.${card ? ` <button class="read-card">${esc(card.label)} →</button>` : ''}</p>`;
  document.body.append(el);
  // beside the tapped tile, kept on screen and above the bottom of the table (your hand and the buttons)
  const r = el.getBoundingClientRect();
  const W = window.innerWidth, H = window.innerHeight;
  let x = at.x + at.w + 8, y = at.y - r.height / 2;
  if (x + r.width > W - 6) x = at.x - r.width - 8;
  x = Math.max(6, Math.min(W - r.width - 6, x));
  y = Math.max(6, Math.min(H * 0.8 - r.height, y));
  Object.assign(el.style, { left: `${x}px`, top: `${Math.max(6, y)}px` });

  const timer = setTimeout(() => close(), OPEN_MS);
  const outside = (e: PointerEvent) => { if (!el.contains(e.target as Node)) close(); };
  const close = () => {
    clearTimeout(timer);
    document.removeEventListener('pointerdown', outside, true);
    el.remove();
    if (current?.el === el) current = null;
  };
  // the tap that opened it is still finishing: listen from the next one
  setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
  el.querySelector('.read-card')?.addEventListener('click', () => { close(); card!.open(); });
  current = { el, close };
}

import type { Rect } from '../render/layout';
import type { DiscardRead } from '../teach/reads';

/** The small box a tapped discard opens (design: docs/superpowers/specs/2026-12-25-discard-reads-design.md).
 *  It never pauses the game: it isn't a dialog, it closes on the next tap anywhere else or after a few seconds. */
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const OPEN_MS = 12000;
let current: { el: HTMLElement; close: () => void } | null = null;

export function closeReadBox() { current?.close(); }

export function showReadBox(read: DiscardRead, who: string, count: number, at: Rect, card: { label: string; open: () => void } | null, avoid: Rect[] = []) {
  closeReadBox();
  const el = document.createElement('div');
  el.className = 'read-box';
  el.innerHTML = `<p class="read-title">${esc(read.title || who)} · ${count} discard${count === 1 ? '' : 's'}</p>
    <ul>${read.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
    ${read.tile ? `<p class="read-tile">${esc(read.tile)}</p>` : ''}
    <p class="read-foot">From the table only · real reasons in the hand review.${card ? ` <button class="read-card">${esc(card.label)} →</button>` : ''}</p>`;
  el.setAttribute('role', 'note');
  document.body.append(el);
  // screen readers hear the read through the page's polite status line (the box itself isn't a dialog)
  const status = document.getElementById('a11y-status');
  if (status) status.textContent = `${read.title || who}: ${read.lines.join(' ')} ${read.tile}`.trim();
  // beside the tapped tile, on screen, and clear of your hand and the action buttons (taps pass through it anyway)
  const r = el.getBoundingClientRect();
  const W = window.innerWidth, H = window.innerHeight;
  const clamp = (x: number, y: number) => ({ x: Math.max(6, Math.min(W - r.width - 6, x)), y: Math.max(6, Math.min(H - r.height - 6, y)) });
  const hits = (p: { x: number; y: number }) => avoid.some(q => p.x < q.x + q.w && q.x < p.x + r.width && p.y < q.y + q.h && q.y < p.y + r.height);
  const tries = [
    clamp(at.x + at.w + 8, at.y - r.height / 2), clamp(at.x - r.width - 8, at.y - r.height / 2),
    clamp(at.x + at.w / 2 - r.width / 2, at.y - r.height - 8), clamp(at.x + at.w / 2 - r.width / 2, at.y + at.h + 8),
    ...[0, 0.25, 0.5, 0.75, 1].flatMap(fx => [0, 0.5].map(fy => clamp(fx * (W - r.width), fy * (H - r.height)))),
  ];
  const spot = tries.find(t => !hits(t)) ?? tries[0];
  Object.assign(el.style, { left: `${spot.x}px`, top: `${spot.y}px` });

  const timer = setTimeout(() => close(), OPEN_MS);
  // any tap except on the card link closes it (the box itself lets taps through to the table)
  const outside = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest?.('.read-card')) close(); };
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

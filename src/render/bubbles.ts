/**
 * Speech bubbles beside an opponent's name label. They never take taps, never sit on top of the call buttons,
 * a coach card or the player's hand: a bubble tries a few spots around the name and is skipped if none is clear.
 */
export interface Box { x: number; y: number; w: number; h: number }

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const rectOf = (el: Element): Box => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };

/** Places on screen a bubble must not cover: call buttons, coach cards and nudges, and the given hand area. */
function keepClear(hand: Box | null): Box[] {
  const out: Box[] = [];
  document.querySelectorAll('.action-bar, .coach-card, .coach-nudge, .overlay .panel').forEach(el => {
    const b = rectOf(el);
    if (b.w > 0 && b.h > 0) out.push(b);
  });
  if (hand) out.push(hand);
  return out;
}

let live: HTMLElement[] = [];

/** Shows `text` by seat `seat`'s name label for about two seconds. Returns false if there was no clear spot. */
export function showBubble(seat: 1 | 2 | 3, text: string, opts: { hand?: Box | null; ms?: number } = {}): boolean {
  const label = document.querySelector(`.opp-label[data-seat="${seat}"]`);
  if (!label) return false;
  live.filter(b => b.dataset.seat === String(seat)).forEach(b => b.remove());
  live = live.filter(b => b.isConnected);

  const el = document.createElement('div');
  el.className = 'bubble';
  el.dataset.seat = String(seat);
  el.setAttribute('role', 'status');
  el.textContent = text;
  el.style.visibility = 'hidden';
  document.body.append(el);
  const w = el.offsetWidth, h = el.offsetHeight;
  const L = rectOf(label), gap = 6;
  const W = window.innerWidth, H = window.innerHeight;
  // Toward the middle of the table first, then above or below the name.
  // `tail` says which side of the bubble points back at the speaker.
  type Spot = Box & { tail: 'right' | 'left' | 'top' | 'bottom' };
  const spots: Spot[] = seat === 1
    ? [{ x: L.x - w - gap, y: L.y, w, h, tail: 'right' }, { x: L.x + L.w - w, y: L.y + L.h + gap, w, h, tail: 'top' }, { x: L.x + L.w - w, y: L.y - h - gap, w, h, tail: 'bottom' }]
    : seat === 3
      ? [{ x: L.x + L.w + gap, y: L.y, w, h, tail: 'left' }, { x: L.x, y: L.y + L.h + gap, w, h, tail: 'top' }, { x: L.x, y: L.y - h - gap, w, h, tail: 'bottom' }]
      : [{ x: L.x, y: L.y + L.h + gap, w, h, tail: 'top' }, { x: L.x + L.w + gap, y: L.y, w, h, tail: 'left' }, { x: L.x - w - gap, y: L.y, w, h, tail: 'right' }];
  const avoid = [...keepClear(opts.hand ?? null), ...live.filter(b => b !== el).map(rectOf)];
  const spot = spots.find(s => s.x >= 4 && s.y >= 4 && s.x + s.w <= W - 4 && s.y + s.h <= H - 4 && !avoid.some(a => overlaps(s, a)));
  if (!spot) { el.remove(); return false; }
  el.style.left = `${Math.round(spot.x)}px`;
  el.style.top = `${Math.round(spot.y)}px`;
  el.dataset.tail = spot.tail;
  el.style.visibility = '';
  live.push(el);
  const gone = () => { clearInterval(watch); el.remove(); live = live.filter(b => b !== el); };
  // Call buttons or a coach card may appear while the bubble is up: then the bubble steps aside at once.
  const watch = setInterval(() => {
    const me = rectOf(el);
    if (!el.isConnected || keepClear(opts.hand ?? null).some(a => overlaps(me, a))) gone();
  }, 100);
  setTimeout(() => { el.classList.add('fade'); setTimeout(gone, 350); }, opts.ms ?? 2000);
  return true;
}

/** Removes every bubble (a new hand, leaving the table). */
export function clearBubbles() {
  live.forEach(b => b.remove());
  live = [];
}

/** How long to hold the result screen back so a win (or "you dealt in") line can be read. */
export function winPauseMs(lines: { e: string }[], enabled: boolean): number {
  return enabled && lines.some(l => l.e === 'win' || l.e === 'dealtIn') ? 1600 : 0;
}

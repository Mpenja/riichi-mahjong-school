import type { RoundState } from '../engine/round';
import { termForTile, type Seat, type TileKind } from '../engine/tiles';
import { moments, readyInfo, reviewSteps, startText, type Moment, type ReviewStep } from '../review/analyse';
import type { HandLog } from '../review/log';
import { svgDataUri, tileFaceSvg } from '../render/tileArt';

/** The hand review (design: docs/superpowers/specs/2026-12-25-hand-review-design.md): step back through the hand just played,
 *  every hand face-up, with each computer player's own reason and a gentle note on clear mistakes of yours. */
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const img = (k: TileKind) => `<img alt="${esc(termForTile(k).english)}" src="${svgDataUri(tileFaceSvg(k, false))}">`;

export interface ReviewDeps {
  /** Draw this moment on the table with every hand face-up; null puts the live table back. */
  show(state: RoundState | null): void;
  /** Make room for the side panel (its width in px; 0 when closing). */
  setPanel(px: number): void;
}

export function showHandReview(log: HandLog, deps: ReviewDeps): Promise<void> {
  const steps: ReviewStep[] = reviewSteps(log);
  const ms: Moment[] = moments(steps, log.names);
  const who = (s: Seat) => (s === 0 ? 'You' : log.names[s] ?? `Seat ${s}`);
  const max = steps.length;                       // position 0 is the deal; position i shows the table after step i-1
  let pos = max;

  const panel = document.createElement('div');
  panel.className = 'review-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Hand review');
  panel.innerHTML = `
    <div class="review-head"><h2>Hand review</h2><button class="btn small" data-close>Back to results</button></div>
    <p class="review-count"></p>
    <div class="review-body"><p class="review-text"></p><p class="review-flag" hidden></p><div class="review-ready"></div></div>
    <p class="review-live sr-only" aria-live="polite"></p>
    <div class="review-moments">${ms.map(m => `<button class="chip ${m.kind}" data-step="${m.step + 1}">${esc(m.label)}</button>`).join('')}</div>
    <div class="review-controls">
      <button class="btn small" data-go="first" aria-label="First move">⏮</button>
      <button class="btn small" data-go="prev" aria-label="Previous move">◀</button>
      <input type="range" min="0" max="${max}" value="${max}" aria-label="Move in the hand">
      <button class="btn small" data-go="next" aria-label="Next move">▶</button>
      <button class="btn small" data-go="last" aria-label="Last move">⏭</button>
    </div>`;
  document.body.append(panel);
  document.body.classList.add('reviewing');      // compact name labels beside the narrower table
  // the panel's width follows the window (rotation, resize): keep the table beside it
  const fit = () => deps.setPanel(panel.getBoundingClientRect().width);
  fit();
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
  ro?.observe(panel);
  // everything behind the panel is out of reach while it's open (keyboard and screen readers)
  const behind = [...document.body.children].filter((e): e is HTMLElement => e !== panel && e instanceof HTMLElement && !e.inert);
  behind.forEach(e => { e.inert = true; });

  const slider = panel.querySelector<HTMLInputElement>('input[type="range"]')!;
  const text = panel.querySelector<HTMLElement>('.review-text')!;
  const flag = panel.querySelector<HTMLElement>('.review-flag')!;
  const ready = panel.querySelector<HTMLElement>('.review-ready')!;
  const count = panel.querySelector<HTMLElement>('.review-count')!;
  const live = panel.querySelector<HTMLElement>('.review-live')!;
  let announce: ReturnType<typeof setTimeout> | undefined;

  const go = (p: number) => {
    pos = Math.max(0, Math.min(max, p));
    const st = pos ? steps[pos - 1] : null;
    const state = st ? st.after : log.start;
    slider.value = String(pos);
    count.textContent = pos ? `Move ${pos} of ${max}` : `The deal · ${max} moves`;
    text.textContent = st ? st.text : startText(log);
    // announce once the slider settles, not on every tick
    clearTimeout(announce);
    announce = setTimeout(() => { live.textContent = `${count.textContent}. ${text.textContent}${st?.flag ? ` ${st.flag}` : ''}`; }, 350);
    flag.hidden = !st?.flag;
    flag.textContent = st?.flag ?? '';
    ready.innerHTML = ([0, 1, 2, 3] as Seat[]).map(s => ({ s, w: readyInfo(state, s) })).filter(x => x.w.length)
      .map(x => {
        const left = x.w.reduce((n, w) => n + w.left, 0);
        return `<p>${esc(who(x.s))}: ready on <span class="tiles">${x.w.map(w => img(w.kind)).join('')}</span> <small>${left ? `${left} left` : 'none left: every winning tile is already out'}</small></p>`;
      }).join('');
    panel.querySelectorAll<HTMLButtonElement>('.review-moments button').forEach(b => b.setAttribute('aria-current', String(Number(b.dataset.step) === pos)));
    deps.show(state);
  };

  panel.querySelectorAll<HTMLButtonElement>('[data-go]').forEach(b => b.addEventListener('click', () => {
    const d = b.dataset.go;
    go(d === 'first' ? 0 : d === 'last' ? max : d === 'prev' ? pos - 1 : pos + 1);
  }));
  slider.addEventListener('input', () => go(Number(slider.value)));
  panel.querySelectorAll<HTMLButtonElement>('.review-moments button').forEach(b => b.addEventListener('click', () => go(Number(b.dataset.step))));
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { panel.querySelector<HTMLButtonElement>('[data-close]')!.click(); return; }
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === 'ArrowLeft') go(pos - 1); else if (e.key === 'ArrowRight') go(pos + 1);
  };
  window.addEventListener('keydown', onKey);
  go(max);

  return new Promise(resolve => {
    const close = panel.querySelector<HTMLButtonElement>('[data-close]')!;
    close.focus();
    close.addEventListener('click', () => {
      window.removeEventListener('keydown', onKey);
      clearTimeout(announce);
      ro?.disconnect();
      behind.forEach(e => { e.inert = false; });
      document.body.classList.remove('reviewing');
      panel.remove();
      deps.show(null);
      deps.setPanel(0);
      resolve();
    });
  });
}

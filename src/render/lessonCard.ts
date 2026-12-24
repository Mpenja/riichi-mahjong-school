import type { Rect } from './layout';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
export interface LessonCardContent { lesson: string; step: string; title?: string; text: string; hint: string | null; button: 'next' | 'practice' | null; pulse?: boolean }

/** A lesson step's card in the tip area. Resolves 'next', 'practice' or 'quit'; `close()` removes it without a choice. */
export function showLessonCard(area: Rect, c: LessonCardContent): { choice: Promise<'next' | 'practice' | 'quit'>; close(): void } {
  document.querySelector('.lesson-card')?.remove();
  const el = document.createElement('div');
  el.className = `coach-card lesson-card${c.pulse ? ' pulse' : ''}`;
  el.setAttribute('role', 'dialog');
  // at least 260 wide to stay readable, but never past the screen's right edge (small phones)
  const width = Math.min(Math.max(area.w, 260), window.innerWidth - 8);
  const left = Math.max(4, Math.min(area.x, window.innerWidth - width - 4));
  Object.assign(el.style, { left: `${left}px`, top: `${area.y}px`, width: `${width}px`, maxHeight: `${area.h + 60}px` });
  const btn = c.button === 'next' ? '<button class="btn" data-next>Next</button>' : c.button === 'practice' ? '<button class="btn" data-practice>Start the practice hand</button>' : '';
  el.innerHTML = `<div class="lesson-head">${esc(c.lesson)} · ${esc(c.step)}</div>${c.title ? `<h3>${esc(c.title)}</h3>` : ''}<p>${esc(c.text)}</p>
    ${c.hint ? `<p class="lesson-hint">${esc(c.hint)}</p>` : ''}<div class="row">${btn}<button class="btn ghost" data-quit>Leave lesson</button></div>`;
  document.body.append(el);
  const release = keepClearOfCalls(el);
  const remove = el.remove.bind(el);
  el.remove = () => { release(); remove(); };
  const choice = new Promise<'next' | 'practice' | 'quit'>(res => {
    el.querySelector('[data-next]')?.addEventListener('click', () => { el.remove(); res('next'); });
    el.querySelector('[data-practice]')?.addEventListener('click', () => { el.remove(); res('practice'); });
    el.querySelector('[data-quit]')!.addEventListener('click', () => { el.remove(); res('quit'); });
  });
  return { choice, close: () => el.remove() };
}

/** Slides the card sideways, out of the way of any call buttons (Ron, Pon, Chi...) that appear under it,
 *  and back to its home spot when they go. Returns a function that stops watching. */
function keepClearOfCalls(el: HTMLElement): () => void {
  const home = { left: el.style.left, top: el.style.top };
  const bar = document.querySelector('.action-bar');
  const fit = () => {
    Object.assign(el.style, home);
    const buttons = bar ? [...bar.children].map(b => b.getBoundingClientRect()).filter(r => r.width > 0) : [];
    const c = el.getBoundingClientRect();
    const inBand = buttons.filter(r => r.top < c.bottom && r.bottom > c.top);
    if (!inBand.some(r => r.left < c.right && r.right > c.left)) return;
    el.style.left = `${Math.max(4, Math.min(...inBand.map(r => r.left)) - c.width - 8)}px`;
  };
  fit();
  const watch = new MutationObserver(fit);
  if (bar) watch.observe(bar, { childList: true });
  window.addEventListener('resize', fit);
  return () => { watch.disconnect(); window.removeEventListener('resize', fit); };
}

import type { Rect } from './layout';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
export interface LessonCardContent { lesson: string; step: string; title?: string; text: string; hint: string | null; button: 'next' | 'practice' | null; pulse?: boolean }

/** A lesson step's card in the tip area. Resolves 'next', 'practice' or 'quit'; `close()` removes it without a choice. */
export function showLessonCard(area: Rect, c: LessonCardContent): { choice: Promise<'next' | 'practice' | 'quit'>; close(): void } {
  document.querySelector('.lesson-card')?.remove();
  const el = document.createElement('div');
  el.className = `coach-card lesson-card${c.pulse ? ' pulse' : ''}`;
  el.setAttribute('role', 'dialog');
  Object.assign(el.style, { left: `${area.x}px`, top: `${area.y}px`, width: `${Math.max(area.w, 260)}px`, maxHeight: `${area.h + 60}px` });
  const btn = c.button === 'next' ? '<button class="btn" data-next>Next</button>' : c.button === 'practice' ? '<button class="btn" data-practice>Start the practice hand</button>' : '';
  el.innerHTML = `<div class="lesson-head">${esc(c.lesson)} · ${esc(c.step)}</div>${c.title ? `<h3>${esc(c.title)}</h3>` : ''}<p>${esc(c.text)}</p>
    ${c.hint ? `<p class="lesson-hint">${esc(c.hint)}</p>` : ''}<div class="row">${btn}<button class="btn ghost" data-quit>Leave lesson</button></div>`;
  document.body.append(el);
  const choice = new Promise<'next' | 'practice' | 'quit'>(res => {
    el.querySelector('[data-next]')?.addEventListener('click', () => { el.remove(); res('next'); });
    el.querySelector('[data-practice]')?.addEventListener('click', () => { el.remove(); res('practice'); });
    el.querySelector('[data-quit]')!.addEventListener('click', () => { el.remove(); res('quit'); });
  });
  return { choice, close: () => el.remove() };
}

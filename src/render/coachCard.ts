import type { Action } from '../engine/round';
import type { Rect } from './layout';
import type { CoachText } from '../teach/coachText';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
export interface CoachChoice { label: string; action: Action | null; primary?: boolean }

/** The coach's pause card in the tip area beside your hand. Resolves with the choice's action (null: decide on the table). */
export function showCoachCard(area: Rect, text: CoachText, choices: CoachChoice[], onMore: () => void): Promise<Action | null> {
  document.querySelector('.coach-card')?.remove();
  const el = document.createElement('div');
  el.className = 'coach-card';
  el.setAttribute('role', 'dialog');
  Object.assign(el.style, { left: `${area.x}px`, top: `${area.y}px`, width: `${Math.max(area.w, 260)}px`, maxHeight: `${area.h + 60}px` });
  el.innerHTML = `<h3>${esc(text.title)}</h3><p>${esc(text.body)}</p>
    <div class="row">${choices.map((c, i) => `<button class="btn${c.primary ? '' : ' ghost'}" data-i="${i}">${esc(c.label)}</button>`).join('')}</div>
    <button class="more">Tell me more →</button>`;
  document.body.append(el);
  el.querySelector('.more')!.addEventListener('click', onMore);
  return new Promise(res => el.querySelectorAll<HTMLButtonElement>('[data-i]').forEach(b => b.addEventListener('click', () => {
    el.remove();
    res(choices[Number(b.dataset.i)].action);
  })));
}

/** A one-line, non-blocking coach note in the tip area. */
export function showNudge(area: Rect, text: string, ms = 4000): void {
  document.querySelector('.coach-nudge')?.remove();
  const el = document.createElement('div');
  el.className = 'coach-nudge';
  el.setAttribute('role', 'status');
  Object.assign(el.style, { left: `${area.x}px`, top: `${area.y}px`, width: `${area.w}px` });
  el.textContent = text;
  document.body.append(el);
  setTimeout(() => el.remove(), ms);
}

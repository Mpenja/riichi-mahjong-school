import type { SavedGame } from '../persist/save';

export type MenuChoice = 'continue' | 'new' | 'options';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** Main menu. "Continue East 2, 1 honba" appears when a saved game exists. */
export function showMenu(saved: SavedGame | null, rulesName = ''): Promise<MenuChoice> {
  const wrap = document.createElement('div');
  wrap.className = 'overlay menu';
  const label = saved ? `Continue ${saved.summary.roundLabel}, ${saved.summary.honba} honba` : '';
  wrap.innerHTML = `<div class="panel menu-panel">
    <div class="title"><span class="kanji">麻雀</span> Riichi Mahjong School</div>
    <div class="col">
      ${saved ? `<button class="btn big" data-choice="continue">${esc(label)}</button>` : ''}
      <button class="btn big" data-choice="new">New game${rulesName ? `<small>Rules: ${esc(rulesName)}</small>` : ''}</button>
      <button class="btn" data-choice="options">Options</button>
    </div></div>`;
  document.body.append(wrap);
  return new Promise(res => {
    wrap.querySelectorAll<HTMLButtonElement>('button[data-choice]').forEach(b => b.addEventListener('click', () => { wrap.remove(); res(b.dataset.choice as MenuChoice); }));
    (wrap.querySelector('button') as HTMLButtonElement).focus();
  });
}

export function toast(text: string, ms = 3500) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.textContent = text;
  document.body.append(t);
  setTimeout(() => t.remove(), ms);
}

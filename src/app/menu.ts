import type { SavedGame } from '../persist/save';
import { startMenuTiles } from '../render/menuTiles';

export type MenuChoice = 'continue' | 'new' | 'road' | 'lessons' | 'daily' | 'school' | 'yaku' | 'calculator' | 'stats' | 'options';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** The home screen: Play, Learn and Lookup side by side, Options as a gear. Fits a landscape phone without scrolling. */
/** `tiles`: tumbling tiles behind the panel (null in test mode); `still` for reduce motion. `dailyOpen`: today's puzzle is unsolved (a dot). */
export function showMenu(saved: SavedGame | null, rulesName = '', stars = 0, road: string | null = null, tiles: { backColor: string; still: boolean } | null = null, dailyOpen = false): Promise<MenuChoice> {
  const wrap = document.createElement('div');
  wrap.className = 'overlay menu';
  const cont = saved ? `Continue ${saved.summary.roundLabel}, ${saved.summary.honba} honba` : '';
  const btn = (choice: MenuChoice, label: string, sub = '', aria = '') =>
    `<button class="btn big" data-choice="${choice}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
  wrap.innerHTML = `<div class="panel menu-panel home">
    <div class="title"><span class="kanji">麻雀</span> Riichi Mahjong School</div>
    <button class="gear" data-choice="options" aria-label="Options">⚙</button>
    <div class="menu-groups">
      <section class="menu-group play"><h3>Play</h3>
        ${saved ? btn('continue', 'Continue', `${saved.summary.roundLabel}, ${saved.summary.honba} honba`, cont) : ''}
        ${btn('new', 'New game', rulesName ? `Rules: ${rulesName}` : '')}${road !== null ? btn('road', 'Road', road) : ''}</section>
      <section class="menu-group"><h3>Learn</h3>${btn('lessons', 'Lessons')}<button class="btn big" data-choice="daily"${dailyOpen ? ' aria-label="Daily puzzle, today\'s is new"' : ''}>Daily puzzle${dailyOpen ? '<span class="dot" aria-hidden="true"></span>' : ''}</button>${btn('school', 'Scoring school', stars ? `★ ${stars} of 10` : '')}</section>
      <section class="menu-group"><h3>Lookup</h3>${btn('yaku', 'Yaku / Fu')}${btn('calculator', 'Calculator')}${btn('stats', 'Stats')}</section>
    </div></div>`;
  document.body.append(wrap);
  const stopTiles = tiles ? startMenuTiles(wrap, tiles.backColor, tiles.still) : () => {};
  return new Promise(res => {
    wrap.querySelectorAll<HTMLButtonElement>('button[data-choice]').forEach(b => b.addEventListener('click', () => { stopTiles(); wrap.remove(); res(b.dataset.choice as MenuChoice); }));
    (wrap.querySelector('.menu-group button') as HTMLButtonElement).focus();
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

/** The lessons list: ✓ on finished ones, the next unfinished one highlighted. Resolves with a lesson id, or null for Back. */
/** Resolves with a lesson id, 'fu' for the Scoring school pointer, or null for Back. */
export function showLessonsMenu(lessons: { id: number; title: string; kanji?: string; advanced?: boolean }[], done: number[], lockedAt: (id: number) => number | null = () => null): Promise<number | 'fu' | null> {
  const wrap = document.createElement('div');
  wrap.className = 'overlay menu';
  const next = lessons.find(l => !done.includes(l.id) && lockedAt(l.id) === null)?.id;
  const firstAdvanced = lessons.find(l => l.advanced)?.id;
  wrap.innerHTML = `<div class="panel lessons-panel"><h2>Lessons</h2><ol>${lessons.map(l => {
    const lock = lockedAt(l.id);
    const cls = [done.includes(l.id) ? 'done' : '', l.id === next ? 'next' : '', lock !== null ? 'locked' : ''].join(' ').trim();
    const head = l.id === firstAdvanced ? `</ol><h3 class="lessons-sub">Advanced <small>playing well</small></h3><ol start="${l.id}">` : '';
    return `${head}<li><button class="lesson-row ${cls}" data-lesson="${l.id}"${lock !== null ? ' disabled' : ''}><span class="mark">${lock !== null ? '🔒' : done.includes(l.id) ? '✓' : l.id}</span> ${esc(l.title)}${lock !== null ? ` <small class="lock-note">Unlocks at ${lock.toLocaleString('en-US')} points</small>` : ''}</button></li>`;
  }).join('')}</ol>${firstAdvanced ? '<button class="fu-pointer" data-fu>Counting fu yourself? <b>Scoring school</b> teaches it.</button>' : ''}<div class="row"><button class="btn ghost" data-back>Back</button></div></div>`;
  document.body.append(wrap);
  return new Promise(res => {
    wrap.querySelectorAll<HTMLButtonElement>('[data-lesson]').forEach(b => b.addEventListener('click', () => { wrap.remove(); res(Number(b.dataset.lesson)); }));
    wrap.querySelector('[data-back]')!.addEventListener('click', () => { wrap.remove(); res(null); });
    wrap.querySelector('[data-fu]')?.addEventListener('click', () => { wrap.remove(); res('fu'); });
  });
}

import { CAST, STAR1, personalityById, type Personality } from '../ai/personality';
import { CAST_STATS } from '../ai/castStats';
import { radarSvg } from '../render/radar';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const stars = (n: number) => `<span class="stars" aria-label="${n} star${n > 1 ? 's' : ''}">${'★'.repeat(n)}<span class="off">${'★'.repeat(3 - n)}</span></span>`;
const SEAT_NAMES = ['right', 'across', 'left'] as const;

/** Three different ★ players, in random order. */
export function randomStarterTable(): string[] {
  return STAR1.map(p => p.id).sort(() => Math.random() - 0.5).slice(0, 3);
}

/**
 * Pick who sits at the table: cards for the twelve (★, ★★, ★★★ groups, each with its measured chart) on the left,
 * the table on the right with you at the bottom. Resolves with three ids for the seats right, across and left,
 * or null for Back.
 */
export function showSeatSelect(last: string[] | null, playerName = 'You', lockedAt: (id: string) => number | null = () => null): Promise<string[] | null> {
  const valid = last && last.length === 3 && last.every(id => CAST.some(c => c.id === id) && lockedAt(id) === null) && new Set(last).size === 3;
  const seats: (string | null)[] = valid ? last!.slice() : randomStarterTable();

  const wrap = document.createElement('div');
  wrap.className = 'overlay seats';
  const card = (p: Personality) => { const lock = lockedAt(p.id); return `<button class="card${lock !== null ? ' locked' : ''}" data-id="${p.id}" aria-label="${esc(p.name)}, ${p.stars} star${p.stars > 1 ? 's' : ''}. ${lock !== null ? `Locked: unlocks at ${lock} road points. ` : ''}${esc(p.style)}">
      <span class="card-head"><b>${esc(p.name)}</b>${stars(p.stars)}</span>
      <span class="style">${esc(p.style)}</span>${radarSvg(CAST_STATS[p.id])}${lock !== null ? `<span class="lock-badge">🔒 Unlocks at ${lock.toLocaleString('en-US')} points</span>` : ''}</button>`; };
  const group = (n: 1 | 2 | 3) => `<section class="tier"><h3>${'★'.repeat(n)}</h3><div class="cards">${CAST.filter(p => p.stars === n).map(card).join('')}</div></section>`;
  wrap.innerHTML = `<div class="panel seats-panel">
    <div class="card-list" aria-label="Players">${group(1)}${group(2)}${group(3)}</div>
    <div class="table-side">
      <div class="table" aria-label="Your table"><div class="seat-slots"></div>
        <div class="seat you" aria-label="You"><b>${esc(playerName)}</b></div>
        <button class="dice" data-dice aria-label="Random table">🎲</button></div>
      <p class="status" role="status"></p>
      <div class="seats-foot"><button class="btn ghost" data-back>Back</button><button class="btn" data-play>Play</button></div>
    </div></div>`;
  document.body.append(wrap);
  const slots = wrap.querySelector<HTMLElement>('.seat-slots')!;
  const status = wrap.querySelector<HTMLElement>('.status')!;
  const play = wrap.querySelector<HTMLButtonElement>('[data-play]')!;

  const draw = () => {
    slots.innerHTML = seats.map((id, i) => {
      if (!id) return `<div class="seat empty ${SEAT_NAMES[i]}" data-seat="${i + 1}"><span>Empty seat</span></div>`;
      const p = personalityById(id);
      return `<div class="seat ${SEAT_NAMES[i]}" data-seat="${i + 1}" data-id="${id}"><b>${esc(p.name)}</b>${stars(p.stars)}
        <button class="remove" data-remove aria-label="Remove ${esc(p.name)}">−</button></div>`;
    }).join('');
    const filled = seats.filter(Boolean).length;
    play.disabled = filled < 3;
    status.textContent = filled === 3 ? 'All set!' : `Tap a card to seat ${3 - filled === 1 ? 'one more player' : `${3 - filled} more players`}.`;
    wrap.querySelectorAll<HTMLElement>('.card').forEach(c => c.classList.toggle('seated', seats.includes(c.dataset.id!)));
    slots.querySelectorAll<HTMLButtonElement>('[data-remove]').forEach(b => b.addEventListener('click', () => {
      const i = Number(b.closest<HTMLElement>('.seat')!.dataset.seat) - 1;
      seats[i] = null;
      draw();
    }));
  };
  draw();

  return new Promise(res => {
    const done = (v: string[] | null) => { wrap.remove(); res(v); };
    wrap.querySelectorAll<HTMLButtonElement>('.card').forEach(c => c.addEventListener('click', () => {
      const id = c.dataset.id!;
      const lock = lockedAt(id);
      if (lock !== null) { status.textContent = `${personalityById(id).name} unlocks at ${lock.toLocaleString('en-US')} road points.`; return; }
      if (seats.includes(id)) { status.textContent = `${personalityById(id).name} is already at the table.`; return; }
      const free = seats.indexOf(null);
      if (free < 0) { status.textContent = 'The table is full. Tap − on a seat to free it.'; return; }
      seats[free] = id;
      draw();
    }));
    wrap.querySelector('[data-dice]')!.addEventListener('click', () => {
      const pool = CAST.map(p => p.id).filter(id => lockedAt(id) === null).sort(() => Math.random() - 0.5);
      for (let i = 0; i < 3; i++) seats[i] = pool[i];
      draw();
    });
    wrap.querySelector('[data-back]')!.addEventListener('click', () => done(null));
    play.addEventListener('click', () => { if (seats.every(Boolean)) done(seats as string[]); });
    play.focus();
  });
}

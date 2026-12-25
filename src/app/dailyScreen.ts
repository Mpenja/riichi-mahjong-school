import type { Ruleset } from '../engine/rules';
import { doraFromIndicator, termForTile, type TileKind } from '../engine/tiles';
import type { TermId } from '../explain/terms';
import { dailyPuzzle, discardOptions, type Level, type Puzzle } from '../daily/generate';
import { attemptFor, dailyAward, isSolved, lastDays, noteAttempt, recordAnswer, streak, type DailyState } from '../daily/progress';
import type { Award } from '../road/road';
import { svgDataUri, tileFaceSvg } from '../render/tileArt';
import { feedback } from '../school/choices';
import { exerciseChips, exerciseHandHtml } from './scoringSchool';

/** The daily puzzle screen (design: docs/superpowers/specs/2026-12-25-daily-puzzle-design.md). */
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const name = (k: TileKind) => termForTile(k).english;
const img = (k: TileKind) => `<img alt="${esc(name(k))}" src="${svgDataUri(tileFaceSvg(k, false))}">`;
const TITLE = { discard: 'What would you discard?', waits: 'What does this hand wait on?', worth: "What's this hand worth?", safe: 'Which tile is safe?' } as const;
const dayLabel = (date: string, today: string) => {
  if (date === today) return 'Today';
  const d = new Date(`${date}T00:00:00Z`);
  return d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
};
const longDate = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' });

export interface DailyDeps {
  rules: Ruleset; level: Level; defenseOpen: boolean; today: string; state: DailyState;
  /** Called when a puzzle is solved: save the new state and credit any award. */
  onSolved(state: DailyState, award: Award | null): void;
  /** Save progress that isn't a solve (today's tries and hint use). */
  onSave(state: DailyState): void;
  onTerm(id: TermId): void;
}

export function showDailyPuzzle(deps: DailyDeps): Promise<void> {
  const wrap = document.createElement('div');
  wrap.className = 'overlay';
  const host = document.createElement('div');
  const live = document.createElement('p');            // one live region that stays put, so screen readers announce each answer
  live.className = 'daily-live sr-only'; live.setAttribute('aria-live', 'polite');
  wrap.append(host, live);
  document.body.append(wrap);
  let state = deps.state;
  let date = deps.today;
  let p: Puzzle, tries = 0, hint = false, picked: TileKind[] = [], wrong: TileKind | number | null = null, done = false, firstPick: TileKind | null = null, earned: Award | null = null, showHint = false, review = false, level: Level = deps.level;

  const load = (d: string) => {
    date = d;
    // Today's tries and hint use are saved, so closing and reopening can't reset them; the level it was first played at sticks.
    const was = d === deps.today ? attemptFor(state, d) : { tries: 0, hint: false };
    // A day already solved is rebuilt at the level it was solved at, so it's the same puzzle.
    level = state.days[d]?.level ?? ((d === deps.today && was.level) || deps.level);
    if (d === deps.today && !was.level) { state = noteAttempt(state, d, { tries: 0, hint: false, level }); deps.onSave(state); }
    p = dailyPuzzle(d, level, deps.rules, { defenseOpen: deps.defenseOpen });
    tries = was.tries; hint = was.hint; picked = []; wrong = null; done = false; firstPick = null; earned = null; showHint = hint;
    // Already solved: show how it went (answer marked, explanation), with Try it again for practice.
    review = isSolved(state, d);
    if (review) { done = true; tries = state.days[d].tries; hint = state.days[d].hint; }
    live.textContent = '';
    render();
  };

  const solve = () => {
    done = true;
    const a = { correct: true, tries, hint, level };
    const was = state;
    state = recordAnswer(state, date, deps.today, a);
    earned = was.days[date]?.correct ? null : dailyAward(date, deps.today, a);
    deps.onSolved(state, earned);
  };

  const answer = (choice: TileKind | number | TileKind[]) => {
    if (done) return;
    tries++;
    let ok: boolean;
    if (p.type === 'worth') ok = choice === p.choices.right;
    else if (p.type === 'waits') ok = [...(choice as TileKind[])].sort((a, b) => a - b).join() === [...p.answer].sort((a, b) => a - b).join();
    else ok = p.answer.includes(choice as TileKind);
    if (!ok && firstPick === null && p.type === 'discard') firstPick = choice as TileKind;
    if (ok) solve();
    else {
      wrong = Array.isArray(choice) ? -1 : choice;
      if (date === deps.today) { state = noteAttempt(state, date, { tries: 1, hint: false }); deps.onSave(state); }
    }
    live.textContent = ok ? 'Right.' : 'Not quite. Try again.';
    render();
    if (ok) wrap.querySelector('.daily-result')?.scrollIntoView({ block: 'nearest' });
  };

  const explanation = (): string => {
    if (p.type === 'discard') {
      const opts = discardOptions(p.hand, p.doraIndicator);
      const best = opts[0];
      const tiles = (o: typeof best) => o.accepts.map(a => `<span class="acc">${img(a.kind)}<small>${a.remaining}</small></span>`).join('');
      const theirs = firstPick !== null ? opts.find(o => o.kind === firstPick) : undefined;
      // Throwing the dora surprises beginners: say why speed comes first.
      const keepDora = best.kind === doraFromIndicator(p.doraIndicator) && p.hand.filter(k => k === best.kind).length === 1 ? opts.find(o => o.kind !== best.kind) : undefined;
      const doraNote = keepDora ? `<p class="daily-dora-note">Yes, it's the dora. But keeping it would leave you ${keepDora.shanten > best.shanten ? 'further from ready' : `<b>${best.live - keepDora.live}</b> fewer tiles that help`}. Speed first: a dora in a hand that never wins is worth nothing.</p>` : '';
      return `<p>Throwing the <b>${esc(name(best.kind))}</b> keeps <b>${best.live}</b> tiles that help:</p><div class="daily-acc">${tiles(best)}</div>${doraNote}`
        + (theirs ? `<p>Your first pick, the ${esc(name(theirs.kind))}, kept ${theirs.live}${theirs.shanten > best.shanten ? ' and moved you further from ready' : ''}.</p>` : '')
        + `<p class="note">Counted from what you can see: your hand and the dora indicator.</p>`;
    }
    if (p.type === 'waits') return `<p>This hand completes on ${p.answer.map(k => `<b>${esc(name(k))}</b>`).join(', ').replace(/, ([^,]*)$/, ' and $1')}.</p><div class="daily-acc">${p.answer.map(img).join('')}</div>`;
    if (p.type === 'safe') {
      return `<p>The <b>${esc(name(p.answer[0]))}</b> is genbutsu: the riichi player already threw one, and so they can't win on it from your discard (that's furiten).</p>`
        + `<p>Their hand was: </p><div class="daily-acc">${p.riichiHand.map(img).join('')}</div>`
        + '<p class="note">Other tiles might be safe too, but only genbutsu is certain.</p>';
    }
    const sc = p.ex.answer.score;
    return `<div class="chips">${exerciseChips(p.ex)}</div><p>${esc([`${sc.han} han${sc.han < 5 ? `, ${sc.fu} fu` : ''}.`, ...feedback(p.ex, 'points')].join(' '))}</p>`;
  };

  const body = (): string => {
    const q = p;   // a constant, so the type stays narrowed inside the callbacks below
    const ok = (k: TileKind) => (q.type !== 'worth' && q.answer.includes(k) ? ' data-ok="1"' : '');
    if (q.type === 'discard' || q.type === 'safe') {
      const p = q;
      const intro = p.type === 'safe'
        ? `<p class="daily-q">The player across declared riichi. Their discards (riichi on the last one):</p><div class="daily-pond">${p.riichiDiscards.map(img).join('')}</div><p class="daily-q">Which of your tiles is safe to throw?</p>`
        : `<p class="daily-q">Tap the tile you'd throw. <span class="dora">Dora indicator ${img(p.doraIndicator)}</span></p>`;
      return `${intro}<div class="daily-hand">${p.hand.map(k => `<button aria-label="${esc(name(k))}"${ok(k)}${done ? ' disabled' : ''} data-tile="${k}" class="${done && p.answer.includes(k) ? 'right' : wrong === k ? 'wrong' : ''}">${img(k)}</button>`).join('')}</div>`;
    }
    if (q.type === 'waits') {
      const p = q;
      const suits = [...new Set(p.hand.filter(k => k < 27).map(k => Math.floor(k / 9)))].sort();
      const honors = [...new Set(p.hand.filter(k => k >= 27))].sort((a, b) => a - b);
      const cand = [...suits.flatMap(s => Array.from({ length: 9 }, (_, i) => s * 9 + i)), ...honors];
      return `<div class="daily-hand static">${p.hand.map(img).join('')}</div><p class="daily-q">Tap every tile that would complete it, then Check.</p>
        <div class="daily-pick">${cand.map(k => `<button aria-label="${esc(name(k))}" aria-pressed="${picked.includes(k)}"${ok(k)} data-kind="${k}" class="${picked.includes(k) ? 'on' : ''}${done && p.answer.includes(k) ? ' right' : ''}"${done ? ' disabled' : ''}>${img(k)}</button>`).join('')}</div>
        ${done ? '' : `<div class="row"><button class="btn small" data-check${picked.length ? '' : ' disabled'}>Check</button></div>`}`;
    }
    const p2 = q;
    return `${exerciseHandHtml(p2.ex)}<p class="daily-q">What does it pay?</p><div class="choices">${p2.choices.options.map((o, i) => `<button class="btn${done && i === p2.choices.right ? ' right' : ''}${wrong === i ? ' wrong' : ''}" data-pick="${i}"${i === p2.choices.right ? ' data-ok="1"' : ''}${done ? ' disabled' : ''}>${esc(o)}</button>`).join('')}</div>`;
  };

  const render = () => {
    const days = lastDays(state, deps.today);
    const s = streak(state, deps.today);
    const practice = date !== deps.today;
    const verdict = done
      ? `<div class="daily-result"><p class="verdict ok">✓ Right${tries > 1 ? ` (${tries} tries)` : ''}</p>${explanation()}
          <p class="daily-earn">${review ? `Solved${state.days[date].onTheDay ? ' on the day' : ''}. <button class="btn small ghost" data-again>Try it again</button>` : practice ? 'Practice: points and streaks count on the day itself.' : [earned ? `+${earned.pts} road points` : '', s ? `${s}-day streak` : ''].filter(Boolean).join(' · ')}</p></div>`
      : wrong !== null ? '<p class="verdict no">✗ Not quite. Try again.</p>' : '';
    // Redrawing replaces the buttons: keep the scroll place and which button had focus.
    const scrollers = [wrap, host.querySelector<HTMLElement>('.daily-panel')].map(e => e ? e.scrollTop : 0);
    const a = document.activeElement as HTMLElement | null;
    const focusKey = a && host.contains(a) ? ['tile', 'kind', 'pick', 'day', 'check', 'hint', 'again', 'close'].map(k => a.dataset[k] !== undefined ? `[data-${k}${a.dataset[k] ? `="${a.dataset[k]}"` : ''}]` : '').find(Boolean) : '';
    host.innerHTML = `<div class="panel daily-panel">
      <div class="daily-head"><h2>Daily puzzle</h2><span>${esc(longDate(date))}${practice ? ' · Practice' : ''}</span>${s ? `<span class="streak">${s}-day streak</span>` : ''}<button class="btn small" data-close>Close</button></div>
      <div class="daily-days">${days.map(d => `<button aria-pressed="${d.date === date}" aria-label="${esc(longDate(d.date))}${d.solved ? ', solved' : ''}" data-day="${d.date}" class="${d.date === date ? 'on' : ''}">${dayLabel(d.date, deps.today)}${d.solved ? ' ✓' : ''}</button>`).join('')}</div>
      <h3 class="daily-title">${TITLE[p.type]}</h3>
      ${body()}
      ${!done ? `<div class="daily-tools"><button class="btn small ghost" data-hint${showHint ? ' disabled' : ''}>Hint</button>${showHint ? `<p class="daily-hint">${esc(p.hint)}</p>` : ''}</div>` : ''}
      ${verdict}
    </div>`;
    host.querySelectorAll<HTMLButtonElement>('[data-tile]').forEach(b => b.addEventListener('click', () => answer(Number(b.dataset.tile))));
    host.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach(b => b.addEventListener('click', () => {
      const k = Number(b.dataset.kind); picked = picked.includes(k) ? picked.filter(x => x !== k) : [...picked, k]; wrong = null; render();
    }));
    host.querySelector('[data-check]')?.addEventListener('click', () => answer(picked));
    host.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach(b => b.addEventListener('click', () => answer(Number(b.dataset.pick))));
    host.querySelector('[data-hint]')?.addEventListener('click', () => { hint = true; showHint = true; render(); });
    host.querySelectorAll<HTMLButtonElement>('[data-day]').forEach(b => b.addEventListener('click', () => load(b.dataset.day!)));
    host.querySelectorAll<HTMLButtonElement>('[data-term]').forEach(b => b.addEventListener('click', () => deps.onTerm(b.dataset.term as TermId)));
    host.querySelector('[data-again]')?.addEventListener('click', () => {
      review = false; done = false; tries = 0; hint = false; showHint = false; picked = []; wrong = null; firstPick = null; earned = null;
      render();
      live.textContent = 'Starting again, for practice.';
      host.querySelector<HTMLElement>('.daily-hand button:not([disabled]), .daily-pick button:not([disabled]), .choices button:not([disabled])')?.focus();
    });
    host.querySelector('[data-close]')!.addEventListener('click', () => { wrap.remove(); resolve(); });
    wrap.scrollTop = scrollers[0];
    const panel = host.querySelector<HTMLElement>('.daily-panel'); if (panel) panel.scrollTop = scrollers[1];
    if (focusKey) (host.querySelector<HTMLElement>(`${focusKey}:not([disabled])`) ?? panel)?.focus({ preventScroll: true });
  };

  let resolve: () => void = () => {};
  const done$ = new Promise<void>(r => { resolve = r; });
  load(date);
  return done$;
}

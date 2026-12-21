import { doraFromIndicator, termForTile, type TileKind } from '../engine/tiles';
import type { PlayerView } from '../engine/view';
import { GLOSSARY, renderBody } from './glossary';
import { tileCard } from './tileCards';
import { valueLine } from './yakuValue';
import { YAKU_IDS, type YakuId } from '../engine/yaku';
import type { TermId } from './terms';

const WIND = ['East', 'South', 'West', 'North'];

/** Context strings for an explainer, taken from what the player can see. */
export function contextFromView(v: PlayerView): Record<string, string> {
  const ind = v.doraIndicators[0];
  const name = (k: number) => { const t = termForTile(k); return `${t.kanji} ${t.english}`; };
  return {
    seat: WIND[(v.seat - v.dealer + 4) % 4],
    dealerNote: v.seat === v.dealer ? "You're the dealer this hand: wins pay you 1.5×, and you keep the deal if you win or are ready at a draw." : '',
    round: `${WIND[v.roundWind - 27]} ${v.roundNumber}`,
    indicator: ind ? name(ind.kind) : '',
    dora: ind ? name(doraFromIndicator(ind.kind)) : '',
  };
}

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export type CardSubject = TermId | { tile: TileKind };

/** Small card: kanji · romaji · English, the value line for yaku, a plain explanation with tappable links, and Show lesson →. */
export function showExplainer(subject: CardSubject, context: Record<string, string> = {}, onLesson?: (id: string) => void): HTMLElement {
  document.querySelector('.explainer')?.remove();
  const isTile = typeof subject === 'object';
  const t = isTile ? tileCard(subject.tile) : GLOSSARY[subject];
  const body = isTile ? renderTileBody(t.body) : renderBody(subject, context).html;
  const value = !isTile && (YAKU_IDS as string[]).includes(subject) ? `<p class="value">${esc(valueLine(subject as YakuId))}</p>` : '';
  const wrap = document.createElement('div');
  wrap.className = 'overlay explainer';
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-label', `${t.english} explained`);
  const lesson = t.lessonId && onLesson ? '<button class="btn lesson">Show lesson →</button>' : t.lessonId ? `<span class="lesson-note">Lesson ${esc(t.lessonId)} covers this (Lessons, in the menu)</span>` : '';
  wrap.innerHTML = `<div class="panel card"><div class="names"><span class="kanji">${esc(t.kanji)}</span> <span class="romaji">${esc(t.romaji)}</span> · <span class="english">${esc(t.english)}</span></div>
    ${value}<p>${body}</p><div class="row">${lesson}<button class="btn close">Got it</button></div></div>`;
  const close = () => wrap.remove();
  wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
  wrap.querySelector('.close')!.addEventListener('click', close);
  wrap.querySelector('.lesson')?.addEventListener('click', () => { close(); onLesson?.(t.lessonId!); });
  wrap.querySelectorAll<HTMLButtonElement>('.term-link').forEach(b => b.addEventListener('click', () => showExplainer(b.dataset.term as TermId, context, onLesson)));
  document.body.append(wrap);
  (wrap.querySelector('.close') as HTMLButtonElement).focus();
  return wrap;
}

function renderTileBody(body: string): string {
  return esc(body).replace(/\[\[(\w+)\|([^\]]+)\]\]/g, (_, id, text) => `<button class="term-link" data-term="${id}">${text}</button>`);
}

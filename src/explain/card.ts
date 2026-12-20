import { doraFromIndicator, termForTile } from '../engine/tiles';
import type { PlayerView } from '../engine/view';
import { fillBody, GLOSSARY } from './glossary';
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

/** Small card: kanji · romaji · English, a plain explanation, and (once lessons exist) Show lesson →. */
export function showExplainer(termId: TermId, context: Record<string, string> = {}, onLesson?: (id: string) => void): HTMLElement {
  document.querySelector('.explainer')?.remove();
  const t = GLOSSARY[termId];
  const wrap = document.createElement('div');
  wrap.className = 'overlay explainer';
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-label', `${t.english} explained`);
  wrap.innerHTML = `<div class="panel card"><div class="names"><span class="kanji">${esc(t.kanji)}</span> <span class="romaji">${esc(t.romaji)}</span> · <span class="english">${esc(t.english)}</span></div>
    <p>${esc(fillBody(termId, context))}</p><div class="row">${t.lessonId ? '<button class="btn lesson">Show lesson →</button>' : ''}<button class="btn close">Got it</button></div></div>`;
  const close = () => wrap.remove();
  wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
  wrap.querySelector('.close')!.addEventListener('click', close);
  wrap.querySelector('.lesson')?.addEventListener('click', () => { close(); onLesson?.(t.lessonId!); });
  document.body.append(wrap);
  (wrap.querySelector('.close') as HTMLButtonElement).focus();
  return wrap;
}

import type { Ruleset } from '../engine/rules';
import { parseKinds } from '../engine/tiles';
import type { YakuId } from '../engine/yaku';
import { GLOSSARY } from '../explain/glossary';
import type { TermId } from '../explain/terms';
import { yakuBlurb, yakuGroups, type YakuExample } from '../explain/yakuExamples';
import { handSortKey } from '../render/hitTargets';
import { svgDataUri, tileFaceSvg } from '../render/tileArt';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const img = (k: number) => `<img alt="" src="${svgDataUri(tileFaceSvg(k, false))}">`;

/** The example hand: concealed tiles in hand order, then any called sets after a gap. */
function exampleTiles(e: YakuExample): string {
  const concealed = parseKinds(e.hand).sort((a, b) => handSortKey(a) - handSortKey(b));
  const melds = (e.melds ?? []).map(m => parseKinds(m.split(':')[1]).map(img).join(''));
  return `<div class="mini-hand">${concealed.map(img).join('')}${melds.map(m => `<span class="meld-gap"></span>${m}`).join('')}</div>`;
}

/** The yaku cheat sheet. Common shows the everyday yaku; All shows every one. Tapping a row opens its card. */
export function showYakuList(rules: Ruleset, onTerm: (id: TermId) => void): Promise<void> {
  const wrap = document.createElement('div');
  wrap.className = 'overlay yaku-overlay';
  let common = true;
  const draw = () => {
    const groups = yakuGroups(rules, common);
    wrap.innerHTML = `<div class="panel yaku-list">
      <div class="yl-head"><h2>役 Yaku list</h2>
        <div class="yl-toggle" role="group" aria-label="Which yaku"><button class="${common ? 'on' : ''}" data-common="1">Common</button><button class="${common ? '' : 'on'}" data-common="0">All</button></div>
        <button class="btn small" data-close>Close</button></div>
      <p class="note">Rules: ${esc(rules.name)}. A hand needs at least one yaku to win. Tap a row for its card.</p>
      ${groups.map(g => `<section><h3>${esc(g.title)}</h3>${g.rows.map(r => {
        const t = GLOSSARY[r.id];
        return `<button class="yl-row" data-yaku="${r.id}"><span class="yl-names"><span class="kanji">${esc(t.kanji)}</span> ${esc(t.romaji)} · ${esc(t.english)}</span>
          <span class="value">${esc(r.value)}</span><span class="blurb">${esc(yakuBlurb(r.id))}</span>${exampleTiles(r.example)}</button>`;
      }).join('')}</section>`).join('')}
    </div>`;
  };
  draw();
  document.body.append(wrap);
  return new Promise(res => {
    wrap.addEventListener('click', e => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-close], [data-common], [data-yaku]');
      if (!el) return;
      if (el.dataset.close !== undefined) { wrap.remove(); res(); return; }
      if (el.dataset.common !== undefined) { common = el.dataset.common === '1'; const top = wrap.querySelector('.yaku-list')!.scrollTop; draw(); wrap.querySelector('.yaku-list')!.scrollTop = top; return; }
      onTerm(el.dataset.yaku as YakuId);
    });
  });
}

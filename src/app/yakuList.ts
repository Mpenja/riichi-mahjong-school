import type { Ruleset } from '../engine/rules';
import { parseKinds } from '../engine/tiles';
import { GLOSSARY } from '../explain/glossary';
import { yakuBlurb, yakuGroups, type YakuExample } from '../explain/yakuExamples';
import { handSortKey } from '../render/hitTargets';
import { svgDataUri, tileFaceSvg } from '../render/tileArt';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const img = (k: number) => `<img alt="" src="${svgDataUri(tileFaceSvg(k, false))}">`;

/** The example hand: concealed tiles in hand order, then any called sets after a gap. */
export function exampleTiles(e: YakuExample): string {
  const concealed = parseKinds(e.hand).sort((a, b) => handSortKey(a) - handSortKey(b));
  const melds = (e.melds ?? []).map(m => parseKinds(m.split(':')[1]).map(img).join(''));
  return `<div class="mini-hand">${concealed.map(img).join('')}${melds.map(m => `<span class="meld-gap"></span>${m}`).join('')}</div>`;
}

/** The Yaku tab's rows: Common shows the everyday yaku, All shows every one. Rows carry data-yaku for their card. */
export function yakuTabHtml(rules: Ruleset, common: boolean): string {
  return yakuGroups(rules, common).map(g => `<section><h3>${esc(g.title)}</h3>${g.rows.map(r => {
    const t = GLOSSARY[r.id];
    return `<button class="yl-row" data-yaku="${r.id}"><span class="yl-names"><span class="kanji">${esc(t.kanji)}</span> ${esc(t.romaji)} · ${esc(t.english)}</span>
      <span class="value">${esc(r.value)}</span><span class="blurb">${esc(yakuBlurb(r.id))}</span>${exampleTiles(r.example)}</button>`;
  }).join('')}</section>`).join('');
}

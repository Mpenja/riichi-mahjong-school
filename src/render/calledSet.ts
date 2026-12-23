import type { CalledSet } from '../calc/model';
import { setKinds } from '../calc/model';
import { termForTile } from '../engine/tiles';
import { svgDataUri, tileBackSvg, tileFaceSvg } from './tileArt';

const LABEL: Record<CalledSet['type'], string> = { chi: 'Chi', pon: 'Pon', kan: 'Open kan', ankan: 'Closed kan' };

/** A called set as tiles: a closed kan shows its two end tiles face down, as it sits on a real table. */
export function calledSetHtml(c: CalledSet, back = '#E9B949'): string {
  const kinds = setKinds(c);
  let reds = c.red;
  const tiles = kinds.map((k, i) => {
    if (c.type === 'ankan' && (i === 0 || i === 3)) return `<img alt="face down" src="${svgDataUri(tileBackSvg(back))}">`;
    const red = k < 27 && k % 9 === 4 && reds-- > 0;
    return `<img alt="${termForTile(k).english}${red ? ' (red)' : ''}" src="${svgDataUri(tileFaceSvg(k, red))}">`;
  }).join('');
  return `<span class="called" role="img" aria-label="${LABEL[c.type]} of ${termForTile(c.first).english}">${tiles}</span>`;
}

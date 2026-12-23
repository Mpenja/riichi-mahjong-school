import type { Ruleset } from '../engine/rules';
import type { YakuId } from '../engine/yaku';
import { fuSheet } from '../explain/fuSheet';
import { cellWorking, pointsChart } from '../explain/pointsChart';
import type { TermId } from '../explain/terms';
import { exampleTiles, yakuTabHtml } from './yakuList';

export type ScoringTab = 'yaku' | 'fu' | 'points';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

function fuTabHtml(rules: Ruleset): string {
  return fuSheet(rules).map(s => `<section><h3>${esc(s.title)}</h3>${s.rows.map(r => `<div class="yl-row fu-row" data-fu-row="${r.id}">
      <span class="yl-names">${esc(r.label)}</span><span class="value">${esc(r.value)}</span>
      <span class="blurb">${esc(r.text)}</span>${r.example ? exampleTiles(r.example) : ''}</div>`).join('')}</section>`).join('');
}

function pointsTabHtml(rules: Ruleset, dealer: boolean, tsumo: boolean, working: string): string {
  const c = pointsChart(rules, dealer, tsumo);
  const tog = (attr: string, on: boolean, a: string, b: string) =>
    `<div class="yl-toggle" role="group"><button class="${on ? '' : 'on'}" data-${attr}="0">${a}</button><button class="${on ? 'on' : ''}" data-${attr}="1">${b}</button></div>`;
  return `<div class="pc-toggles">${tog('dealer', dealer, 'Non-dealer', 'Dealer')}${tog('tsumo', tsumo, 'Ron', 'Tsumo')}</div>
    <p class="note">${tsumo && !dealer ? 'Tsumo boxes read: each other player / the dealer.' : tsumo ? 'Dealer tsumo: every other player pays this.' : 'Ron: the player who dealt in pays this.'} Tap a box to see how it's worked out.</p>
    <div class="pc-wrap"><table class="points-chart"><thead><tr><th>Han \\ Fu</th>${c.fus.map(f => `<th>${f}</th>`).join('')}</tr></thead>
      <tbody>${c.rows.map(r => `<tr><th>${r.han} han</th>${r.cells.map((x, i) => x.text === '—'
        ? `<td class="na">—</td>` : `<td><button data-han="${r.han}" data-fu="${c.fus[i]}">${esc(x.text)}</button></td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="pc-working" aria-live="polite">${esc(working)}</p>
    <table class="pc-limits">${c.limits.map(l => `<tr><th>${esc(l.name)}</th><td>${esc(l.hans)}</td><td>${esc(l.text)}</td></tr>`).join('')}</table>
    <p class="note">${esc(c.honbaNote)}</p>`;
}

/** The Yaku / Fu screen: Yaku, Fu and Points tabs for the given rules. Opens on `tab` (Yaku by default). */
export function showScoring(rules: Ruleset, onTerm: (id: TermId) => void, tab: ScoringTab = 'yaku'): Promise<void> {
  const wrap = document.createElement('div');
  wrap.className = 'overlay yaku-overlay scoring';
  let common = true, dealer = false, tsumo = false, working = '';
  const draw = () => {
    const tabs = ([['yaku', 'Yaku'], ['fu', 'Fu'], ['points', 'Points']] as const)
      .map(([id, label]) => `<button class="${tab === id ? 'on' : ''}" data-tab="${id}">${label}</button>`).join('');
    const body = tab === 'yaku' ? yakuTabHtml(rules, common) : tab === 'fu' ? fuTabHtml(rules) : pointsTabHtml(rules, dealer, tsumo, working);
    const note = tab === 'yaku' ? 'A hand needs at least one yaku to win. Tap a row for its card.' : tab === 'fu' ? 'Fu only matter below mangan.' : 'What a hand pays, from its han and fu.';
    wrap.innerHTML = `<div class="panel yaku-list">
      <div class="yl-head"><h2>Yaku / Fu</h2>
        <div class="yl-toggle yl-tabs" role="tablist">${tabs}</div>
        ${tab === 'yaku' ? `<div class="yl-toggle" role="group" aria-label="Which yaku"><button class="${common ? 'on' : ''}" data-common="1">Common</button><button class="${common ? '' : 'on'}" data-common="0">All</button></div>` : ''}
        <button class="btn small" data-close>Close</button></div>
      <p class="note">Rules: ${esc(rules.name)}. ${note}</p>
      ${body}
    </div>`;
  };
  const redraw = (keepScroll: boolean) => {
    const top = wrap.querySelector('.yaku-list')?.scrollTop ?? 0;
    draw();
    if (keepScroll) wrap.querySelector('.yaku-list')!.scrollTop = top;
  };
  draw();
  document.body.append(wrap);
  return new Promise(res => {
    wrap.addEventListener('click', e => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-close], [data-tab], [data-common], [data-yaku], [data-dealer], [data-tsumo], [data-han]');
      if (!el) return;
      const d = el.dataset;
      if (d.close !== undefined) { wrap.remove(); res(); return; }
      if (d.tab) { tab = d.tab as ScoringTab; working = ''; redraw(false); return; }
      if (d.common !== undefined) { common = d.common === '1'; redraw(true); return; }
      if (d.dealer !== undefined) { dealer = d.dealer === '1'; working = ''; redraw(true); return; }
      if (d.tsumo !== undefined) { tsumo = d.tsumo === '1'; working = ''; redraw(true); return; }
      if (d.han) { working = cellWorking(Number(d.han), Number(d.fu), rules, dealer, tsumo); redraw(true); return; }
      if (d.yaku) onTerm(d.yaku as YakuId);
    });
  });
}

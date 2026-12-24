import { overall, winsTab, handSizesTab, paymentsTab, yakuTab, series, powerChart, mostLike, type Panel, type SeriesId } from '../stats/summary';
import type { StatsData } from '../stats/record';
import { radarSvg } from '../render/radar';
import { lineChartSvg } from '../render/lineChart';
import { CAST_STATS } from '../ai/castStats';
import { personalityById } from '../ai/personality';
import raw from '../../scripts/cast-stats.raw.json';
import type { YakuId } from '../engine/yaku';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const TABS = ['Overall', 'Wins', 'Hand sizes', 'Payments', 'Yaku'] as const;
const GRAPH_LABEL: Record<SeriesId, string> = { han: 'Average han', readyTurn: 'Turn you got ready', winScore: 'Average winning score', scoreChange: 'Score change per hand', dealIn: 'Deal-in rate' };

function panelHtml(p: Panel): string {
  const rows = p.rows.map(r => `<${r.id ? 'button' : 'div'} class="stat-row${r.dim ? ' dim' : ''}"${r.id ? ` data-yaku="${r.id}"` : ''}>
    <span class="lbl">${r.id ? '<span class="i" aria-hidden="true">ⓘ</span>' : ''}${esc(r.label)}</span><span class="val">${esc(r.value)}</span>${r.share !== undefined ? `<span class="share">${esc(r.share)}</span>` : ''}${r.extra ? `<span class="extra">${esc(r.extra)}</span>` : ''}</${r.id ? 'button' : 'div'}>`).join('');
  const head = p.title ? `<h3>${esc(p.title)}${p.graph ? ` <button class="graph-btn" data-graph="${p.graph}" aria-label="Graph of ${esc(p.title)}">Graph</button>` : ''}</h3>` : '';
  return `<section class="stat-panel">${head}${rows}</section>`;
}

/** The Stats page: five tabs of your numbers, graphs over your games, and your power chart. */
export function showStats(d: StatsData, onYaku: (id: YakuId) => void): Promise<void> {
  const wrap = document.createElement('div');
  wrap.className = 'overlay stats';
  wrap.innerHTML = `<div class="panel stats-panel"><div class="stats-head"><div class="tabs" role="tablist">${TABS.map((t, i) => `<button role="tab" aria-selected="${i === 0}" data-tab="${i}">${t}</button>`).join('')}</div>
    <button class="btn ghost" data-back>Back</button></div><div class="stats-body"></div><p class="since">Counting since ${new Date(d.since).toLocaleDateString()} · lesson practice doesn't count</p></div>`;
  document.body.append(wrap);
  const body = wrap.querySelector<HTMLElement>('.stats-body')!;
  let yakuPage = 0;

  const draw = (tab: number) => {
    wrap.querySelectorAll<HTMLElement>('[role="tab"]').forEach((b, i) => b.setAttribute('aria-selected', String(i === tab)));
    if (tab === 0) {
      const chart = powerChart(d, raw);
      const power = chart
        ? `<section class="stat-panel power"><h3>Your power chart</h3>${radarSvg(chart)}<p class="like">You play most like: <b>${esc(personalityById(mostLike(chart, CAST_STATS)).name)}</b></p></section>`
        : `<section class="stat-panel power"><h3>Your power chart</h3><p class="empty">Play 10 hands to see your chart (${d.hands.length} so far).</p></section>`;
      const [games, high] = overall(d);
      body.innerHTML = `<div class="cols">${panelHtml(games)}<div class="col">${power}${panelHtml(high)}</div></div>`;
    } else if (tab === 4) {
      const pages = yakuTab(d);
      body.innerHTML = `<div class="cols">${pages[yakuPage].panels.map(panelHtml).join('')}</div>
        <div class="pager">${pages.map((p, i) => `<button data-page="${i}" aria-pressed="${i === yakuPage}">${p.name}</button>`).join('')}</div>`;
      body.querySelectorAll<HTMLElement>('[data-page]').forEach(b => b.addEventListener('click', () => { yakuPage = Number(b.dataset.page); draw(4); }));
    } else {
      const panels = tab === 1 ? winsTab(d) : tab === 2 ? handSizesTab(d) : paymentsTab(d);
      const half = Math.ceil(panels.length / 2);
      body.innerHTML = `<div class="cols"><div class="col">${panels.slice(0, half).map(panelHtml).join('')}</div><div class="col">${panels.slice(half).map(panelHtml).join('')}</div></div>`;
    }
    body.querySelectorAll<HTMLElement>('[data-yaku]').forEach(b => b.addEventListener('click', () => onYaku(b.dataset.yaku as YakuId)));
    body.querySelectorAll<HTMLElement>('[data-graph]').forEach(b => b.addEventListener('click', () => graph(b.dataset.graph as SeriesId)));
  };

  const graph = (id: SeriesId) => {
    const pts = series(d, id).slice(-60);
    const g = document.createElement('div');
    g.className = 'overlay stats-graph';
    g.innerHTML = `<div class="panel"><h3>${GRAPH_LABEL[id]}</h3>${pts.length < 3 ? '<p class="empty">Play a few more games to see a graph.</p>'
      : lineChartSvg(pts.map((p, i) => ({ x: i, y: id === 'dealIn' ? p.value * 100 : p.value })), { yLabel: id === 'dealIn' ? 'Deal-in rate (%)' : GRAPH_LABEL[id], movingAvg: 10 })}
      <div class="row"><button class="btn" data-close>Close</button></div></div>`;
    document.body.append(g);
    g.querySelector('[data-close]')!.addEventListener('click', () => g.remove());
  };

  wrap.querySelectorAll<HTMLElement>('[role="tab"]').forEach(b => b.addEventListener('click', () => draw(Number(b.dataset.tab))));
  draw(0);
  return new Promise(res => wrap.querySelector('[data-back]')!.addEventListener('click', () => { wrap.remove(); res(); }));
}

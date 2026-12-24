import { STOPS, total, nextStop, type RoadState } from '../road/road';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** The road: your points, the stops (reached, next, later), what you earned lately, and Skip ahead. */
export function showRoad(s: RoadState): Promise<'skip' | null> {
  const pts = total(s);
  const next = nextStop(s);
  const wrap = document.createElement('div');
  wrap.className = 'overlay road';
  const stop = (st: (typeof STOPS)[number], i: number) => {
    const reached = s.graduated || pts >= st.at;
    const isNext = !reached && next?.unlock === st.unlock;
    const cls = ['stop', reached ? 'reached' : '', isNext ? 'next' : '', i % 2 ? 'right' : 'left'].join(' ').trim();
    const what = reached ? '✓' : isNext ? `${(st.at - pts).toLocaleString('en-US')} points to go` : '🔒';
    return `<li class="${cls}"><span class="pts">${st.at.toLocaleString('en-US')}</span><span class="what">${esc(st.label)}</span><span class="state">${what}</span></li>`;
  };
  const recent = s.recent.length
    ? `<ul class="recent">${s.recent.map(r => `<li><b>+${r.pts}</b> ${esc(r.label)}</li>`).join('')}</ul>`
    : '<p class="note">Play games, finish lessons and pass Scoring school levels to earn points.</p>';
  wrap.innerHTML = `<div class="panel road-panel">
    <div class="road-main"><h2>The road <span class="total">${s.graduated ? 'Graduated! · ' : ''}${pts.toLocaleString('en-US')} points</span></h2>
      <ol class="path"><li class="stop-start reached left"><span class="pts">0</span><span class="what">★ players, lessons 1–6, Scoring school</span><span class="state">✓</span></li>${STOPS.map(stop).join('')}</ol></div>
    <div class="road-side"><h3>Recently earned</h3>${recent}
      ${s.graduated ? '' : `<p class="note skip-note">Played before? One full game against three ★★ players: finish 1st or 2nd to unlock everything.</p>`}
      <div class="row">${s.graduated ? '' : '<button class="btn" data-skip>Skip ahead</button>'}<button class="btn ghost" data-back>Back</button></div></div></div>`;
  document.body.append(wrap);
  wrap.querySelector('.stop.next')?.scrollIntoView({ block: 'nearest' });
  return new Promise(res => {
    wrap.querySelector('[data-back]')!.addEventListener('click', () => { wrap.remove(); res(null); });
    wrap.querySelector('[data-skip]')?.addEventListener('click', () => { wrap.remove(); res('skip'); });
  });
}

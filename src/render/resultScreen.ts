import { stickNote } from './stickNote';
import { fuSteps } from '../calc/fuSteps';
import { showFuWalk } from './fuWalk';
import type { RoundResult } from '../engine/round';
import { GLOSSARY } from '../explain/glossary';
import type { TermId } from '../explain/terms';
import { svgDataUri, tileBackSvg, tileFaceSvg } from './tileArt';
import { doraFromIndicator, termForTile, type Tile } from '../engine/tiles';
import { handSortKey } from './hitTargets';
import type { Meld } from '../engine/agari';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const LIMIT_TERM: Record<string, TermId> = { mangan: 'mangan', haneman: 'haneman', baiman: 'baiman', sanbaiman: 'sanbaiman', yonbaiman: 'yonbaiman', yakuman: 'yakuman' };
const ABORT: Record<string, string> = { kyuushu: '九種九牌 Nine different terminals and honors', suufon: '四風連打 Four of the same wind', suucha_riichi: '四家立直 Four riichi', suukaikan: '四開槓 Four kans', sanchahou: '三家和 Triple ron' };

function line(termId: TermId, value: string): string {
  const t = GLOSSARY[termId];
  return `<button class="yaku-line" data-term="${termId}"><span class="kanji">${esc(t.kanji)}</span> <span>${esc(t.romaji)} · ${esc(t.english)}</span><span class="val">${esc(value)}</span></button>`;
}
/** A row of five dead-wall slots: revealed indicators face up, the rest face down. */
function indicatorRow(termId: TermId, shown: Tile[] | null, back: string, backColor: string): string {
  const t = GLOSSARY[termId];
  const faces = (shown ?? []).map(x => `<img alt="${esc(termForTile(x.kind).english)}" src="${svgDataUri(tileFaceSvg(x.kind, x.red, backColor))}">`);
  const downs = Array.from({ length: 5 - faces.length }, () => `<img alt="" src="${back}">`);
  const gives = (shown ?? []).map(x => `${esc(termForTile(x.kind).english)} → dora ${esc(termForTile(doraFromIndicator(x.kind)).english)}`).join('; ');
  return `<div class="dora-row"><button class="dora-label" data-term="${termId}"><span class="kanji">${esc(t.kanji)}</span> ${esc(t.english)}</button>` +
    `<div class="mini-hand">${[...faces, ...downs].join('')}</div>${gives ? `<div class="dora-gives">${gives}</div>` : ''}</div>`;
}

/** The winning hand: concealed tiles in order, then each called set (pon, chi, kan) after a gap; a closed kan shows its outer tiles face down. */
export function winningHandHtml(hand: { kind: number; red: boolean }[], melds: Meld[], back = '', redIds: number[] = []): string {
  const face = (k: number, red = false) => `<img alt="" src="${svgDataUri(tileFaceSvg(k, red))}">`;
  const concealed = hand.slice().sort((a, b) => handSortKey(a.kind) - handSortKey(b.kind)).map(t => face(t.kind, t.red)).join('');
  const sets = melds.map(m => {
    const closedKan = m.type === 'kan' && !m.open;
    // the actual tiles when known (tile id / 4 is its kind), so a called red five shows red
    const shown = m.tileIds && m.tileIds.length === m.kinds.length
      ? m.tileIds.slice().sort((a, b) => a - b).map(id => ({ k: Math.floor(id / 4), red: redIds.includes(id) }))
      : m.kinds.map(k => ({ k, red: false }));
    const imgs = shown.map(({ k, red }, i) => closedKan && back && (i === 0 || i === m.kinds.length - 1) ? `<img alt="" src="${back}">` : face(k, red)).join('');
    return `<span class="called-set" aria-label="${closedKan ? 'closed kan' : `called ${m.type}`}">${imgs}</span>`;
  }).join('');
  return `<div class="mini-hand">${concealed}${sets}</div>`;
}

const tiles = (kinds: { kind: number; red: boolean }[]) => `<div class="mini-hand">${kinds.slice().sort((a, b) => handSortKey(a.kind) - handSortKey(b.kind)).map(t => `<img alt="" src="${svgDataUri(tileFaceSvg(t.kind, t.red))}">`).join('')}</div>`;

/** Shows how a hand ended. Every yaku line can be tapped for its explanation. Resolves on "Next hand". */
export function showResult(result: RoundResult, names: string[], scoresAfter: number[], onTerm: (id: TermId) => void, buttonLabel = 'Next hand', backColor = '#E9B949', teach?: { title: string; kinds: number[] }, sticks?: { left: number; cost: number }, earned: { label: string; pts: number }[] = []): Promise<void> {
  const wrap = document.createElement('div');
  wrap.className = 'overlay result';
  let html = '';
  let doraHtml = '';
  if (result.type === 'win') {
    for (const w of result.wins) {
      const s = w.score;
      const how = w.from === null ? `${line('tsumo', '')}` : `<div class="how">Ron on ${w.from === 0 ? 'your' : `${esc(names[w.from])}'s`} discard</div>`;
      html += `<h2>${names[w.seat] === 'You' ? 'You win!' : `${esc(names[w.seat])} wins!`}</h2>${how}${winningHandHtml(w.hand, w.ctx?.melds ?? [], svgDataUri(tileBackSvg(backColor)), w.meldRedIds ?? [])}<div class="lines">`;
      html += s.yaku.map(y => line(y.id, y.yakuman ? (y.yakuman > 1 ? 'Double yakuman' : 'Yakuman') : `${y.han} han`)).join('');
      if (s.dora) html += line('dora', `${s.dora} han`);
      if (s.ura) html += line('ura_dora', `${s.ura} han`);
      if (s.red) html += `<div class="yaku-line"><span class="kanji">赤</span> <span>Aka · Red fives</span><span class="val">${s.red} han</span></div>`;
      html += `</div><div class="total">${s.yakumanCount ? '' : w.ctx ? `<button class="fu-line" data-fu-win="${result.wins.indexOf(w)}">${s.han} han ${s.fu} fu <span class="fu-how">How?</span></button>` : `${s.han} han ${s.fu} fu`}${s.limit ? ` · ${line(LIMIT_TERM[s.limit], '')}` : ''}</div>`;
    }
    const back = svgDataUri(tileBackSvg(backColor));
    doraHtml = `<div class="dora-block">${indicatorRow('dora_indicator', result.doraIndicators, back, backColor)}${indicatorRow('ura_dora', result.uraIndicators, back, backColor)}</div>`;
  } else if (result.type === 'exhaustive') {
    html += `<h2><button class="head-term" data-term="ryuukyoku">流局 Ryūkyoku</button> · The wall ran out</h2><p>${result.tenpai.length ? `Ready (tenpai): ${result.tenpai.map(s => esc(names[s])).join(', ')}` : 'Nobody was ready.'}</p>`;
    if (result.nagashi.length) html += `<p>流し満貫 Nagashi mangan: ${result.nagashi.map(s => esc(names[s])).join(', ')}</p>`;
  } else if (result.type === 'abortive') {
    html += `<h2><button class="head-term" data-term="tochuu_ryuukyoku">途中流局 Abortive draw</button></h2><p>${esc(ABORT[result.reason])}</p>`;
  } else {
    html += `<h2>${esc(names[result.seat])} flipped the table!</h2><p>That cost 8,000 points. The hand is dealt again.</p>`;
  }
  const note = sticks ? stickNote(result, names, sticks.left, sticks.cost) : '';
  if (note) html += `<p class="stick-note"><button class="head-term" data-term="riichi_stick">供託</button> ${esc(note)}</p>`;
  if (earned.length) html += `<div class="road-earned">${earned.map(e => `<span>+${e.pts} · ${esc(e.label)}</span>`).join('')}</div>`;
  if (teach) html += `<div class="teach-row"><b>${esc(teach.title)}</b>${teach.kinds.length ? tiles(teach.kinds.map(kind => ({ kind, red: false }))) : '<p>None of your tiles were safe.</p>'}</div>`;
  const pays = 'payments' in result ? result.payments : [];
  const delta = [0, 0, 0, 0];
  pays.forEach(p => { if (p.from !== -1) delta[p.from] -= p.amount; delta[p.to] += p.amount; });
  const side = `<table class="scores">${names.map((n, i) => `<tr><td>${esc(n)}</td><td>${scoresAfter[i].toLocaleString()}</td><td class="${delta[i] > 0 ? 'up' : delta[i] < 0 ? 'down' : ''}">${delta[i] ? (delta[i] > 0 ? '+' : '') + delta[i].toLocaleString() : ''}</td></tr>`).join('')}</table>`;
  wrap.innerHTML = `<div class="panel result-panel"><div class="res-main">${html}</div><div class="res-side">${side}${doraHtml}<div class="row"><button class="btn next">${esc(buttonLabel)}</button><button class="btn view-table">View table</button></div></div></div>`;
  wrap.querySelectorAll<HTMLButtonElement>('button[data-term]').forEach(b => b.addEventListener('click', () => onTerm(b.dataset.term as TermId)));
  wrap.querySelectorAll<HTMLButtonElement>('button[data-fu-win]').forEach(b => b.addEventListener('click', () => {
    const w = result.type === 'win' ? result.wins[Number(b.dataset.fuWin)] : undefined;
    if (w?.ctx) void showFuWalk(fuSteps(w.score, w.ctx));
  }));
  document.body.append(wrap);
  // "View table" hides the results so the revealed hands can be studied; a small bar brings them back.
  const bar = document.createElement('div');
  bar.className = 'result-bar';
  bar.hidden = true;
  bar.innerHTML = `<button class="btn back">Show results</button><button class="btn next2">${esc(buttonLabel)}</button>`;
  document.body.append(bar);
  wrap.querySelector('.view-table')!.addEventListener('click', () => { wrap.hidden = true; bar.hidden = false; });
  bar.querySelector('.back')!.addEventListener('click', () => { bar.hidden = true; wrap.hidden = false; });
  return new Promise(res => {
    const done = () => { wrap.remove(); bar.remove(); res(); };
    const btn = wrap.querySelector('.next') as HTMLButtonElement;
    btn.focus();
    btn.addEventListener('click', done);
    bar.querySelector('.next2')!.addEventListener('click', done);
  });
}

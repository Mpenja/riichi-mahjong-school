import type { FanfareSpec } from '../road/fanfare';
import { isHonor, type TileKind } from '../engine/tiles';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** A once-off celebration card (graduation). Tap to continue. */
export function showFanfare(title: string, line: string): Promise<void> {
  const wrap = document.createElement('div');
  wrap.className = 'overlay fanfare-wrap';
  wrap.innerHTML = `<div class="panel fanfare" role="dialog" aria-label="${esc(title)}"><div class="ff-seals"><span class="ff-seal">祝</span></div>
    <h2>${esc(title)}</h2><p>${esc(line)}</p><div class="row"><button class="btn">Wonderful!</button></div></div>`;
  document.body.append(wrap);
  return new Promise(res => wrap.querySelector('button')!.addEventListener('click', () => { wrap.remove(); res(); }));
}

/** Seeded so a card looks the same each time it's replayed. */
const rnd = (i: number) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };

function sparks(bursts: number): string {
  const centres = [[50, 50], [25, 28], [76, 30], [38, 78], [66, 76]];
  let out = '';
  for (let b = 0; b <= bursts; b++) {
    const [cx, cy] = centres[b], n = b === 0 ? 22 : 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, r = 90 + rnd(b * 40 + i) * 110, s = (4 + rnd(i + b) * 5).toFixed(1);
      const c = ['#FFE08A', '#FFFFFF', '#F2A93B', '#E8524A'][i % 4];
      out += `<span class="ff-spark" style="left:${cx}%;top:${cy}%;width:${s}px;height:${s}px;background:${c};box-shadow:0 0 8px ${c};--dx:${(Math.cos(a) * r).toFixed(0)}px;--dy:${(Math.sin(a) * r).toFixed(0)}px;animation-delay:${(0.35 + b * 0.45 + rnd(i) * 0.1).toFixed(2)}s"></span>`;
    }
  }
  return `<div class="ff-sparks" aria-hidden="true">${out}</div>`;
}

const SUIT_MARK = ['萬', '筒', '索'];
const MAN = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const PIN = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨'];
const HONOR = ['東', '南', '西', '北', '□', '發', '中'];
const HONOR_COLOR = ['#1E2A44', '#1E2A44', '#1E2A44', '#1E2A44', '#3A6EA5', '#1F7A4D', '#C8242B'];

/** A tile drawn in text, good enough for a moment of celebration. */
function tileFace(k: TileKind, i: number): string {
  let top: string, bottom = '', color: string;
  if (isHonor(k)) { top = HONOR[k - 27]; color = HONOR_COLOR[k - 27]; }
  else {
    const suit = Math.floor(k / 9), n = k % 9;
    top = suit === 0 ? MAN[n] : suit === 1 ? PIN[n] : String(n + 1);
    bottom = SUIT_MARK[suit];
    color = suit === 0 ? '#1E2A44' : suit === 1 ? '#1F5A47' : '#1F7A4D';
  }
  return `<span class="ff-tile" style="animation-delay:${(1.6 + i * 0.12).toFixed(2)}s"><span style="color:${color}">${top}</span>${bottom ? `<small style="color:${suitColor(k)}">${bottom}</small>` : ''}</span>`;
}
const suitColor = (k: TileKind) => (Math.floor(k / 9) === 0 ? '#C8242B' : Math.floor(k / 9) === 1 ? '#1F5A47' : '#1F7A4D');

/** The big-hand fanfare: a stamped card for mangan to sanbaiman, the full-screen moment for a yakuman. Tap to go on. */
export function showBigHand(spec: FanfareSpec, extra: { points?: number; tiles?: TileKind[] } = {}): Promise<void> {
  const wrap = document.createElement('div');
  const pill = extra.points ? `<span class="ff-pill">+${extra.points} road points</span>` : '';
  if (spec.tier === 'yakuman') {
    wrap.className = 'overlay fanfare-wrap fanfare-yakuman';
    const rain = Array.from({ length: 46 }, (_, i) => `<span class="ff-fall" style="left:${(rnd(i) * 100).toFixed(1)}%;width:${(4 + rnd(i + 3) * 7).toFixed(0)}px;height:${(6 + rnd(i + 7) * 10).toFixed(0)}px;animation-delay:${(rnd(i + 11) * 3).toFixed(2)}s;animation-duration:${(2.6 + rnd(i + 5) * 2).toFixed(2)}s"></span>`).join('');
    const names = spec.counted ? `<div class="ff-y-name"><span class="en">${esc(spec.line1)}</span></div>`
      : (spec.yakuman ?? []).map(y => `<div class="ff-y-name"><span class="jp">${esc(y.kanji)}</span><span class="en">${esc(y.english)}</span></div>`).join('');
    wrap.innerHTML = `<div class="ff-rain" aria-hidden="true">${rain}</div>
      <div class="ff-y" role="dialog" aria-label="Yakuman!">
        <div class="ff-brush">役満</div><div class="ff-y-label">YAKUMAN</div>${names}
        <div class="ff-tiles">${(extra.tiles ?? []).map(tileFace).join('')}</div>
        ${spec.counted ? '' : `<p class="ff-y-line">${esc(spec.line1)}</p>`}<p class="ff-y-sub">${esc(spec.line2)}</p>
        ${pill}<button class="btn">Wonderful!</button></div>`;
  } else {
    wrap.className = `overlay fanfare-wrap ff-${spec.tier}`;
    const bursts = { mangan: 0, haneman: 0, baiman: 2, sanbaiman: 3 }[spec.tier];
    const letters = [...spec.title].map((ch, i) => `<span class="ff-hop" style="animation-delay:${(0.6 + i * 0.04).toFixed(2)}s">${esc(ch)}</span>`).join('');
    const seals = spec.seals.map((k, i) => `<span class="ff-seal" style="font-size:${k.length > 1 ? 26 : 40}px;animation-delay:${(0.25 + i * 0.22).toFixed(2)}s">${k}</span>`).join('');
    wrap.innerHTML = `${spec.tier !== 'mangan' ? '<div class="ff-rays" aria-hidden="true"></div>' : ''}${sparks(bursts)}
      <div class="ff-frame${spec.tier === 'baiman' || spec.tier === 'sanbaiman' ? ' ff-shake' : ''}${spec.tier !== 'mangan' ? ' foil' : ''}">
      <div class="panel fanfare" role="dialog" aria-label="${esc(spec.title)}"><div class="ff-seals">${seals}</div>
        <h2 aria-label="${esc(spec.title)}">${letters}</h2><p class="ff-l1">${esc(spec.line1)}</p><p class="ff-l2">${esc(spec.line2)}</p>
        ${pill}<div class="row"><button class="btn">Wonderful!</button></div></div></div>
      ${spec.tier === 'sanbaiman' ? '<div class="ff-flash" aria-hidden="true"></div>' : ''}`;
  }
  document.body.append(wrap);
  return new Promise(res => wrap.querySelector('button')!.addEventListener('click', () => { wrap.remove(); res(); }));
}

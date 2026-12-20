/** Original tile art, drawn as SVG. 60×80 face; the renderer scales it. */
import type { TileKind } from '../engine/tiles';

export const DEFAULT_BACKS = { A: '#E9B949', B: '#2F6DB5' } as const;

const W = 60, H = 80;
const INK = '#1E2A44', RED = '#C8242B', GREEN = '#1F7A4D', BLUE = '#2456A6';
const SERIF = "'Hiragino Mincho ProN','Yu Mincho','Noto Serif CJK JP','Songti SC',serif";
const NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];

const frame = (inner: string, tag: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" data-tile="${tag}">` +
  `<rect x="1" y="1" width="58" height="78" rx="7" fill="#F7F3E8" stroke="#BDB6A3" stroke-width="1.5"/>` +
  `<rect x="4" y="4" width="52" height="72" rx="5" fill="none" stroke="#E6DFCC" stroke-width="1"/>` +
  inner + `</svg>`;

const text = (x: number, y: number, size: number, fill: string, s: string, weight = 700) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-family="${SERIF}" font-weight="${weight}" fill="${fill}" text-anchor="middle" dominant-baseline="central">${s}</text>`;

function man(n: number, red: boolean): string {
  return frame(text(30, 25, 26, red ? RED : INK, NUM[n - 1]) + text(30, 57, 28, RED, '萬'), `m${n}${red ? 'r' : ''}`);
}

// circle layouts on a 60x80 face (my own arrangements)
const PIN_LAYOUT: number[][][] = [
  [[30, 40]],
  [[30, 22], [30, 58]],
  [[16, 18], [30, 40], [44, 62]],
  [[18, 22], [42, 22], [18, 58], [42, 58]],
  [[18, 20], [42, 20], [30, 40], [18, 60], [42, 60]],
  [[20, 18], [40, 18], [20, 40], [40, 40], [20, 62], [40, 62]],
  [[14, 15], [30, 22], [46, 29], [20, 48], [40, 48], [20, 66], [40, 66]],
  [[20, 13], [40, 13], [20, 31], [40, 31], [20, 49], [40, 49], [20, 67], [40, 67]],
  [[15, 17], [30, 17], [45, 17], [15, 40], [30, 40], [45, 40], [15, 63], [30, 63], [45, 63]],
];
function pin(n: number, red: boolean): string {
  const pts = PIN_LAYOUT[n - 1];
  const r = n === 1 ? 17 : n <= 3 ? 10 : n <= 6 ? 8.5 : 7;
  const colorFor = (i: number) => red ? RED : n === 1 ? RED : (n === 5 && i === 2) ? RED : i % 2 === 0 ? BLUE : GREEN;
  const circles = pts.map(([x, y], i) => {
    const c = colorFor(i);
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${n === 1 ? 3 : 2}"/>` +
      `<circle cx="${x}" cy="${y}" r="${r * 0.45}" fill="${c}"/>`;
  }).join('');
  return frame(circles, `p${n}${red ? 'r' : ''}`);
}

function stick(x: number, y: number, h: number, color: string): string {
  return `<rect x="${x - 3.2}" y="${y - h / 2}" width="6.4" height="${h}" rx="3" fill="${color}"/>` +
    `<line x1="${x - 3.2}" y1="${y}" x2="${x + 3.2}" y2="${y}" stroke="#F7F3E8" stroke-width="1.2"/>`;
}
const SOU_LAYOUT: number[][][] = [
  [],
  [[30, 24], [30, 56]],
  [[30, 24], [20, 56], [40, 56]],
  [[20, 24], [40, 24], [20, 56], [40, 56]],
  [[18, 24], [42, 24], [30, 40], [18, 56], [42, 56]],
  [[16, 24], [30, 24], [44, 24], [16, 56], [30, 56], [44, 56]],
  [[30, 15], [16, 40], [30, 40], [44, 40], [16, 65], [30, 65], [44, 65]],
  [[14, 24], [24, 24], [36, 24], [46, 24], [14, 56], [24, 56], [36, 56], [46, 56]],
  [[16, 15], [30, 15], [44, 15], [16, 40], [30, 40], [44, 40], [16, 65], [30, 65], [44, 65]],
];
function sou(n: number, red: boolean): string {
  if (n === 1) {
    // an original little bird perched on a bamboo stalk
    const bird = `<rect x="27" y="44" width="6" height="28" rx="3" fill="${GREEN}"/>` +
      `<ellipse cx="30" cy="34" rx="14" ry="11" fill="${GREEN}"/>` +
      `<circle cx="40" cy="24" r="7" fill="${GREEN}"/><circle cx="42" cy="22" r="1.6" fill="#F7F3E8"/>` +
      `<path d="M46 24 L53 26 L46 28 Z" fill="${RED}"/>` +
      `<path d="M17 32 L6 22 L10 36 Z" fill="${BLUE}"/><path d="M20 36 Q30 30 38 38" fill="none" stroke="#F7F3E8" stroke-width="1.5"/>`;
    return frame(bird, 's1');
  }
  const pts = SOU_LAYOUT[n - 1];
  const h = n <= 6 ? 24 : 19;
  const sticks = pts.map(([x, y], i) => stick(x, y, h, red ? RED : (n === 5 && i === 2) || (n === 7 && i === 0) || (n === 9 && i % 3 === 1) ? RED : GREEN)).join('');
  return frame(sticks, `s${n}${red ? 'r' : ''}`);
}

function honor(k: TileKind): string {
  const idx = k - 27;
  if (idx === 4) return frame(`<rect x="14" y="16" width="32" height="48" rx="3" fill="none" stroke="${BLUE}" stroke-width="3"/>`, 'z5');
  const glyph = ['東', '南', '西', '北', '', '發', '中'][idx];
  const color = idx === 5 ? GREEN : idx === 6 ? RED : INK;
  return frame(text(30, 41, 40, color, glyph), `z${idx + 1}`);
}

export function tileFaceSvg(k: TileKind, red: boolean): string {
  if (k < 9) return man(k + 1, red);
  if (k < 18) return pin(k - 8, red);
  if (k < 27) return sou(k - 17, red);
  return honor(k);
}

export function tileBackSvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" data-tile="back">` +
    `<rect x="1" y="1" width="58" height="78" rx="7" fill="${color}" stroke="#00000033" stroke-width="1.5"/>` +
    `<rect x="6" y="6" width="48" height="68" rx="4" fill="none" stroke="#FFFFFF55" stroke-width="1.5"/></svg>`;
}

export const svgDataUri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

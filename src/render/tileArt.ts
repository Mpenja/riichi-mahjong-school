/**
 * Original tile art in the style of a real Japanese set: glossy white faces on a thick body with a
 * coloured back layer; engraved navy/red dots, green/red bamboo, black/red characters; brush lettering
 * as fixed outlines (glyphs.ts). 60×80 box: face 0–71, body edge below it.
 */
import type { TileKind } from '../engine/tiles';
import { GLYPHS } from './glyphs';

export const DEFAULT_BACKS = { A: '#E9B949', B: '#2F6DB5' } as const;
export const INKS = { black: '#141414', red: '#B4161B', navy: '#1A2A57', green: '#1D4A2C', hatsu: '#0E2416' } as const;
const { black: INK, red: RED, navy: NAVY, green: GRN, hatsu: HATSU } = INKS;

const W = 60, H = 80;
const FACE_H = 71;
const CY = FACE_H / 2;   // vertical centre of the face

const shade = (hex: string, amt: number) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * (1 + amt))));
  return `#${[16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
};

/** Marks the back-layer colours inside a face, so a tile from the other set can swap them in. */
const BACK_MARK = `${shade(DEFAULT_BACKS.A, 0.08)}"/><stop offset="1" stop-color="${shade(DEFAULT_BACKS.A, -0.22)}`;

function body(inner: string, tag: string, back = '#E9B949'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" data-tile="${tag}">` +
    `<defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".8" stop-color="#F5F4EF"/><stop offset="1" stop-color="#E7E5DD"/></linearGradient>` +
    `<linearGradient id="y" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(back, 0.08)}"/><stop offset="1" stop-color="${shade(back, -0.22)}"/></linearGradient></defs>` +
    `<rect x="1" y="66" width="58" height="13.5" rx="6" fill="url(#y)"/>` +
    `<rect x="1" y="63" width="58" height="11" rx="6" fill="#E9E7DF"/>` +
    `<rect x="1" y="1" width="58" height="${FACE_H}" rx="6.5" fill="url(#f)" stroke="#D6D3C8" stroke-width=".8"/>` +
    `<path d="M8 4.2 H45 Q51 4.2 51.5 8.5" stroke="#FFFFFF" stroke-width="1.6" fill="none" opacity=".95"/>` +
    inner + `</svg>`;
}

/** A brush character centred at (cx, cy), `size` wide, thickened by `weight` (font units) to read as engraved. */
function glyph(ch: string, cx: number, cy: number, size: number, color: string, weight = 22, sx = 1): string {
  const s = size / 1000;
  return `<path d="${GLYPHS[ch]}" fill="${color}" stroke="${color}" stroke-width="${weight}" stroke-linejoin="round" ` +
    `transform="translate(${(cx - (size * sx) / 2).toFixed(2)} ${(cy - size / 2).toFixed(2)}) scale(${(s * sx).toFixed(5)} ${s.toFixed(5)})"/>`;
}

// ---------- characters (man) ----------
const NUMERAL = ['一', '二', '三', '四', '伍', '六', '七', '八', '九'];
function man(n: number, red: boolean): string {
  const numSize = n === 1 ? 30 : 27;
  return body(glyph(NUMERAL[n - 1], 30, 19, numSize, red ? RED : INK, 26) + glyph('萬', 30, 47.5, 33, RED, 18, 1.04), `m${n}${red ? 'r' : ''}`);
}

// ---------- dots (pin) ----------
const WHITE = '#FFFFFF';
/** One dot: a solid ink disc with its rings and flower pattern cut out in white. */
function rosette(x: number, y: number, r: number, c: string): string {
  const f = (v: number) => v.toFixed(2);
  let s = `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>` +
    `<circle cx="${x}" cy="${y}" r="${f(r * 0.8)}" fill="none" stroke="${WHITE}" stroke-width="${f(r * 0.1)}"/>`;
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI;
    s += `<circle cx="${f(x + r * 0.5 * Math.cos(a))}" cy="${f(y + r * 0.5 * Math.sin(a))}" r="${f(r * 0.13)}" fill="${WHITE}"/>`;
  }
  return s + `<circle cx="${x}" cy="${y}" r="${f(r * 0.22)}" fill="${WHITE}"/><circle cx="${x}" cy="${y}" r="${f(r * 0.1)}" fill="${c}"/>`;
}
function medallion(red: boolean): string {
  const o = red ? RED : NAVY, inner = RED, cx = 30, cy = CY, f = (v: number) => v.toFixed(1);
  let s = `<circle cx="${cx}" cy="${cy}" r="23.5" fill="${o}"/>` +
    `<circle cx="${cx}" cy="${cy}" r="21.4" fill="none" stroke="${WHITE}" stroke-width="1"/>` +
    `<circle cx="${cx}" cy="${cy}" r="12.6" fill="none" stroke="${WHITE}" stroke-width="1.2"/>`;
  for (let i = 0; i < 16; i++) {                       // white scrolls in the outer band
    const a = (i / 16) * 2 * Math.PI;
    const x = cx + 16.8 * Math.cos(a), y = cy + 16.8 * Math.sin(a);
    s += `<path d="M${f(x)} ${f(y)} q ${f(3.4 * Math.cos(a + 1.3))} ${f(3.4 * Math.sin(a + 1.3))} ${f(2.9 * Math.cos(a + 0.45))} ${f(2.9 * Math.sin(a + 0.45))}" stroke="${WHITE}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
  }
  s += `<circle cx="${cx}" cy="${cy}" r="11.4" fill="${inner}"/>`;
  for (let i = 0; i < 10; i++) {                       // white petals in the red heart
    const a = (i / 10) * 2 * Math.PI, x = f(cx + 7 * Math.cos(a)), y = f(cy + 7 * Math.sin(a));
    s += `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="1.35" transform="rotate(${i * 36} ${x} ${y})" fill="${WHITE}"/>`;
  }
  return s + `<circle cx="${cx}" cy="${cy}" r="3.4" fill="${WHITE}"/><circle cx="${cx}" cy="${cy}" r="1.8" fill="${inner}"/>`;
}
type Dot = [number, number, 'n' | 'r'];
const PIN: Record<number, { r: number; dots: Dot[] }> = {
  2: { r: 10, dots: [[30, 17, 'n'], [30, 53, 'n']] },
  3: { r: 9, dots: [[15, 14, 'n'], [30, 35.5, 'r'], [45, 57, 'n']] },
  4: { r: 9, dots: [[17, 17, 'n'], [43, 17, 'n'], [17, 54, 'n'], [43, 54, 'n']] },
  5: { r: 8.6, dots: [[16.5, 15, 'n'], [43.5, 15, 'n'], [30, 35.5, 'r'], [16.5, 56, 'n'], [43.5, 56, 'n']] },
  6: { r: 8, dots: [[19, 12, 'n'], [41, 12, 'n'], [19, 35.5, 'r'], [41, 35.5, 'r'], [19, 59, 'r'], [41, 59, 'r']] },
  7: { r: 7, dots: [[13.5, 10, 'n'], [30, 15.5, 'n'], [46.5, 21, 'n'], [19, 40, 'r'], [41, 40, 'r'], [19, 58, 'r'], [41, 58, 'r']] },
  8: { r: 7, dots: [[19, 9.5, 'n'], [41, 9.5, 'n'], [19, 26.8, 'n'], [41, 26.8, 'n'], [19, 44.2, 'n'], [41, 44.2, 'n'], [19, 61.5, 'n'], [41, 61.5, 'n']] },
  9: { r: 7, dots: [[14, 13, 'n'], [30, 13, 'n'], [46, 13, 'n'], [14, 35.5, 'r'], [30, 35.5, 'r'], [46, 35.5, 'r'], [14, 58, 'n'], [30, 58, 'n'], [46, 58, 'n']] },
};
function pin(n: number, red: boolean): string {
  if (n === 1) return body(medallion(red), `p1${red ? 'r' : ''}`);
  const { r, dots } = PIN[n];
  return body(dots.map(([x, y, c]) => rosette(x, y, r, red || c === 'r' ? RED : NAVY)).join(''), `p${n}${red ? 'r' : ''}`);
}

// ---------- bamboo (sou) ----------
/** One bamboo stick: knobbed ends and a joint in ink, with a white inlay down each section. */
function stick(x: number, y: number, h: number, c: string, rot = 0): string {
  const w = 4.6, k = 5.2, f = (v: number) => v.toFixed(2);
  const top = y - h / 2, bot = y + h / 2;
  const g = `<rect x="${f(x - w / 2)}" y="${f(top)}" width="${w}" height="${h}" rx="1.8" fill="${c}"/>` +
    `<ellipse cx="${x}" cy="${f(top + 1.7)}" rx="${k}" ry="2" fill="${c}"/>` +
    `<ellipse cx="${x}" cy="${f(bot - 1.7)}" rx="${k}" ry="2" fill="${c}"/>` +
    `<ellipse cx="${x}" cy="${y}" rx="${f(k * 0.9)}" ry="1.7" fill="${c}"/>` +
    `<rect x="${f(x - 0.75)}" y="${f(top + 4)}" width="1.5" height="${f(h / 2 - 6.4)}" rx=".75" fill="${WHITE}"/>` +
    `<rect x="${f(x - 0.75)}" y="${f(y + 2.4)}" width="1.5" height="${f(h / 2 - 6.4)}" rx=".75" fill="${WHITE}"/>`;
  return rot ? `<g transform="rotate(${rot} ${x} ${y})">${g}</g>` : g;
}
type Stick = [number, number, number, 'g' | 'r', number?];
const SOU: Record<number, Stick[]> = {
  2: [[30, 18, 26, 'g'], [30, 53, 26, 'g']],
  3: [[30, 18, 26, 'g'], [19, 53, 26, 'g'], [41, 53, 26, 'g']],
  4: [[19, 18, 26, 'g'], [41, 18, 26, 'g'], [19, 53, 26, 'g'], [41, 53, 26, 'g']],
  5: [[16, 18, 26, 'g'], [44, 18, 26, 'g'], [30, 35.5, 26, 'r'], [16, 53, 26, 'g'], [44, 53, 26, 'g']],
  6: [[16, 18, 26, 'g'], [30, 18, 26, 'g'], [44, 18, 26, 'g'], [16, 53, 26, 'g'], [30, 53, 26, 'g'], [44, 53, 26, 'g']],
  7: [[30, 11, 17, 'r'], [16, 35, 18, 'g'], [30, 35, 18, 'g'], [44, 35, 18, 'g'], [16, 58, 18, 'g'], [30, 58, 18, 'g'], [44, 58, 18, 'g']],
  // an M over a W: outer sticks upright, inner pairs leaning in to meet at the top, then at the bottom
  8: [[9.5, 18, 26, 'g'], [22, 18.5, 24, 'g', 20], [38, 18.5, 24, 'g', -20], [50.5, 18, 26, 'g'],
    [9.5, 53, 26, 'g'], [22, 52.5, 24, 'g', -20], [38, 52.5, 24, 'g', 20], [50.5, 53, 26, 'g']],
  9: [[16, 12, 18, 'g'], [30, 12, 18, 'r'], [44, 12, 18, 'g'], [16, 35.5, 18, 'g'], [30, 35.5, 18, 'r'], [44, 35.5, 18, 'g'],
    [16, 59, 18, 'g'], [30, 59, 18, 'r'], [44, 59, 18, 'g']],
};
/** The 1 of bamboo: an original peacock under a raised dome of eyed feathers. */
function peacock(): string {
  const f = (v: number) => v.toFixed(1);
  let s = `<path d="M7 36 A23 23 0 0 1 53 36 Z" fill="${NAVY}"/>`;          // the fan
  s += `<path d="M10 35 A20 20 0 0 1 50 35" fill="none" stroke="${WHITE}" stroke-width=".9"/>`;
  const rings: [number, number, number][] = [[18.5, 11, 2.7], [12.5, 8, 2.4], [6.8, 5, 2]];
  for (const [rad, n, er] of rings) {
    for (let i = 0; i < n; i++) {
      const a = Math.PI + ((i + 0.5) / n) * Math.PI;
      const x = 30 + rad * Math.cos(a), y = 35 + rad * Math.sin(a);
      s += `<circle cx="${f(x)}" cy="${f(y)}" r="${er}" fill="${WHITE}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(er * 0.55)}" fill="${GRN}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(er * 0.22)}" fill="${RED}"/>`;
    }
  }
  // body facing left, wing with white scale marks
  s += `<path d="M14 47 C15 40 22 37 30 38 C38 39 44 43 48 49 C51 53 53 57 54 60 C48 58 43 57 38 58 C29 60 18 57 14 47 Z" fill="${GRN}"/>`;
  for (const [x, y] of [[25, 45], [31, 44], [37, 46], [28, 50], [34, 50], [40, 52], [31, 55], [37, 56]])
    s += `<path d="M${x - 2.6} ${y} q 2.6 2.6 5.2 0" stroke="${WHITE}" stroke-width=".9" fill="none"/>`;
  // neck and head
  s += `<path d="M19 43 C16 39 14 35 13.5 31 C13 27.5 15.5 25.5 18 26.5 C20.5 27.5 20.5 31 21 35 C21.4 38 23 40 24 41 Z" fill="${NAVY}"/>`;
  s += `<path d="M14 27.6 L9 29.4 L14 30.4 Z" fill="${RED}"/><circle cx="16.4" cy="28" r=".9" fill="${WHITE}"/>`;
  s += `<path d="M16.5 26.3 L15 22.2 M18 26.4 L18.6 22 M19.3 27.2 L21.4 23.4" stroke="${NAVY}" stroke-width=".9"/>`;
  s += `<circle cx="15" cy="21.8" r=".95" fill="${RED}"/><circle cx="18.6" cy="21.6" r=".95" fill="${RED}"/><circle cx="21.6" cy="23" r=".95" fill="${RED}"/>`;
  // legs and perch
  s += `<path d="M27 58.5 L25.5 65 M32 59 L33 65" stroke="${RED}" stroke-width="1.4" stroke-linecap="round"/>`;
  s += `<path d="M22.5 65.4 L27.5 65.4 M30.5 65.4 L35.5 65.4" stroke="${RED}" stroke-width="1.1" stroke-linecap="round"/>`;
  return s;
}
function sou(n: number, red: boolean): string {
  if (n === 1) return body(peacock(), 's1');
  return body(SOU[n].map(([x, y, h, c, rot]) => stick(x, y, h, red || c === 'r' ? RED : GRN, rot ?? 0)).join(''), `s${n}${red ? 'r' : ''}`);
}

// ---------- honors ----------
function honor(k: TileKind): string {
  const i = k - 27;
  if (i === 4) return body('', 'z5'); // white dragon: a blank face
  const ch = ['東', '南', '西', '北', '', '發', '中'][i];
  const color = i === 5 ? HATSU : i === 6 ? RED : INK;
  const weight = i === 5 ? 24 : 30;
  return body(glyph(ch, 30, CY, 46, color, weight), `z${i + 1}`);
}

/** A face-up tile. `back` is the colour of its set's back layer, which shows along the tile's edge. */
export function tileFaceSvg(k: TileKind, red: boolean, back: string = DEFAULT_BACKS.A): string {
  const svg = k < 9 ? man(k + 1, red) : k < 18 ? pin(k - 8, red) : k < 27 ? sou(k - 17, red) : honor(k);
  return back === DEFAULT_BACKS.A ? svg : svg.replace(BACK_MARK, `${shade(back, 0.08)}"/><stop offset="1" stop-color="${shade(back, -0.22)}`);
}

/** A face-down tile: the coloured back on top, the white body showing along the edge. */
export function tileBackSvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" data-tile="back">` +
    `<defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(color, 0.12)}"/><stop offset=".5" stop-color="${color}"/><stop offset="1" stop-color="${shade(color, -0.12)}"/></linearGradient></defs>` +
    `<rect x="1" y="63" width="58" height="16.5" rx="6" fill="#ECEAE2"/>` +
    `<rect x="1" y="1" width="58" height="${FACE_H}" rx="6.5" fill="url(#b)" stroke="${shade(color, -0.3)}" stroke-width=".8"/>` +
    `<path d="M8 4.2 H45 Q51 4.2 51.5 8.5" stroke="#FFFFFF" stroke-width="1.4" fill="none" opacity=".45"/></svg>`;
}

export const svgDataUri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

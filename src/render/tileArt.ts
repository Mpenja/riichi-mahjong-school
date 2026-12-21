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
function rosette(x: number, y: number, r: number, c: string): string {
  let s = `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${(r * 0.17).toFixed(2)}"/>`;
  const n = 8, pr = r * 0.17, rr = r * 0.56;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI;
    s += `<circle cx="${(x + rr * Math.cos(a)).toFixed(2)}" cy="${(y + rr * Math.sin(a)).toFixed(2)}" r="${pr.toFixed(2)}" fill="none" stroke="${c}" stroke-width="${(r * 0.1).toFixed(2)}"/>`;
  }
  return s + `<circle cx="${x}" cy="${y}" r="${(r * 0.2).toFixed(2)}" fill="${c}"/>`;
}
function medallion(red: boolean): string {
  const o = red ? RED : NAVY, inner = RED, cx = 30, cy = CY;
  let s = `<circle cx="${cx}" cy="${cy}" r="23" fill="none" stroke="${o}" stroke-width="2.2"/><circle cx="${cx}" cy="${cy}" r="19.4" fill="none" stroke="${o}" stroke-width="1"/>`;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 2 * Math.PI;
    const x = cx + 16 * Math.cos(a), y = cy + 16 * Math.sin(a);
    s += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} q ${(3.2 * Math.cos(a + 1.3)).toFixed(1)} ${(3.2 * Math.sin(a + 1.3)).toFixed(1)} ${(2.7 * Math.cos(a + 0.45)).toFixed(1)} ${(2.7 * Math.sin(a + 0.45)).toFixed(1)}" stroke="${o}" stroke-width="1.15" fill="none"/>`;
  }
  s += `<circle cx="${cx}" cy="${cy}" r="11" fill="none" stroke="${inner}" stroke-width="1.5"/>`;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 2 * Math.PI, x = (cx + 6.9 * Math.cos(a)).toFixed(1), y = (cy + 6.9 * Math.sin(a)).toFixed(1);
    s += `<ellipse cx="${x}" cy="${y}" rx="2.5" ry="1.35" transform="rotate(${i * 36} ${x} ${y})" fill="${inner}"/>`;
  }
  return s + `<circle cx="${cx}" cy="${cy}" r="3.3" fill="${inner}"/>`;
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
/** One bamboo stick: a shaft with knobbed ends and a joint, highlighted like carved inlay. */
function stick(x: number, y: number, h: number, c: string, rot = 0): string {
  const w = 3.4, k = 4.6;
  const hi = shade(c, 0.9);
  const g = `<rect x="${(x - w / 2).toFixed(2)}" y="${(y - h / 2).toFixed(2)}" width="${w}" height="${h}" rx="1.4" fill="${c}"/>` +
    `<ellipse cx="${x}" cy="${(y - h / 2 + 1.6).toFixed(2)}" rx="${k}" ry="1.9" fill="${c}"/>` +
    `<ellipse cx="${x}" cy="${(y + h / 2 - 1.6).toFixed(2)}" rx="${k}" ry="1.9" fill="${c}"/>` +
    `<ellipse cx="${x}" cy="${y}" rx="${(k * 0.88).toFixed(2)}" ry="1.6" fill="${c}"/>` +
    `<line x1="${x}" y1="${(y - h / 2 + 4).toFixed(2)}" x2="${x}" y2="${(y - 2.4).toFixed(2)}" stroke="${hi}" stroke-width=".8"/>` +
    `<line x1="${x}" y1="${(y + 2.4).toFixed(2)}" x2="${x}" y2="${(y + h / 2 - 4).toFixed(2)}" stroke="${hi}" stroke-width=".8"/>`;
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
  8: [[11, 18, 25, 'g'], [24, 18, 22, 'g', 20], [36, 18, 22, 'g', -20], [49, 18, 25, 'g'],
    [11, 53, 25, 'g'], [24, 53, 22, 'g', -20], [36, 53, 22, 'g', 20], [49, 53, 25, 'g']],
  9: [[16, 12, 18, 'g'], [30, 12, 18, 'r'], [44, 12, 18, 'g'], [16, 35.5, 18, 'g'], [30, 35.5, 18, 'r'], [44, 35.5, 18, 'g'],
    [16, 59, 18, 'g'], [30, 59, 18, 'r'], [44, 59, 18, 'g']],
};
/** The 1 of bamboo: an original peacock with a raised fan of eyed feathers. */
function peacock(): string {
  let s = '';
  // feather fan
  for (let i = 0; i < 9; i++) {
    const a = (-150 + i * 15) * Math.PI / 180;
    const fx = 31 + 17 * Math.cos(a), fy = 30 + 17 * Math.sin(a);
    s += `<line x1="31" y1="30" x2="${fx.toFixed(1)}" y2="${fy.toFixed(1)}" stroke="${GRN}" stroke-width="1.1"/>`;
    s += `<ellipse cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" rx="4.2" ry="3.2" transform="rotate(${(-150 + i * 15 + 90).toFixed(0)} ${fx.toFixed(1)} ${fy.toFixed(1)})" fill="${GRN}"/>`;
    s += `<circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="1.9" fill="#F5F4EF"/><circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="1.1" fill="${NAVY}"/>`;
  }
  // body, wing, neck and head
  s += `<path d="M18 50 C18 39 27 33 35 35 C40 36 42 41 41 45 C46 46 51 50 53 56 C46 55 42 55 38 57 C31 60 21 58 18 50 Z" fill="${GRN}"/>`;
  s += `<path d="M24 49 C28 43 34 42 38 46 C34 46 29 48 26 52 Z" fill="${shade(GRN, 0.9)}"/>`;
  s += `<path d="M27 51 C31 48 35 48 37 50" stroke="#F5F4EF" stroke-width=".9" fill="none"/><path d="M26 54 C30 52 34 52 36 54" stroke="#F5F4EF" stroke-width=".9" fill="none"/>`;
  s += `<path d="M35 36 C34 30 33 25 36 21 C38 19 42 20 42 23 C42 26 39 28 39 33 Z" fill="${NAVY}"/>`;
  s += `<path d="M41.6 22.5 L46.5 23.6 L41.4 25 Z" fill="${RED}"/>`;
  s += `<circle cx="39.4" cy="22.6" r="1" fill="#F5F4EF"/>`;
  s += `<path d="M37 19.5 L36 15.5 M38.5 19 L39.5 15 M40 19.8 L42.6 16.5" stroke="${NAVY}" stroke-width=".9"/>`;
  s += `<circle cx="36" cy="15.2" r="1" fill="${RED}"/><circle cx="39.6" cy="14.7" r="1" fill="${RED}"/><circle cx="42.8" cy="16.2" r="1" fill="${RED}"/>`;
  // legs and perch
  s += `<path d="M29 58 L28 64 M33 58 L34 64" stroke="${RED}" stroke-width="1.3"/>`;
  s += `<path d="M14 65 H46" stroke="${GRN}" stroke-width="2.2" stroke-linecap="round"/>`;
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

export function tileFaceSvg(k: TileKind, red: boolean): string {
  if (k < 9) return man(k + 1, red);
  if (k < 18) return pin(k - 8, red);
  if (k < 27) return sou(k - 17, red);
  return honor(k);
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

/** Tile kinds: 0-8 man (characters) 1-9, 9-17 pin (dots), 18-26 sou (bamboo),
 *  27-30 winds E S W N, 31-33 dragons haku, hatsu, chun. */
export type TileKind = number;
/** Seat 0 is the human; seats proceed counter-clockwise (turn order). */
export type Seat = 0 | 1 | 2 | 3;
export const SEATS: Seat[] = [0, 1, 2, 3];

export interface Tile { id: number; kind: TileKind; red: boolean }
export interface TileName { kanji: string; romaji: string; english: string }

export const EAST = 27, SOUTH = 28, WEST = 29, NORTH = 30, HAKU = 31, HATSU = 32, CHUN = 33;

const SUIT_OFFSET: Record<string, number> = { m: 0, p: 9, s: 18, z: 27 };

export function suitOf(k: TileKind): 'm' | 'p' | 's' | 'z' {
  return k < 9 ? 'm' : k < 18 ? 'p' : k < 27 ? 's' : 'z';
}
/** 1-9 for suits; 1-7 for honors (E S W N haku hatsu chun). */
export function rankOf(k: TileKind): number { return k < 27 ? (k % 9) + 1 : k - 26; }
export function isHonor(k: TileKind): boolean { return k >= 27; }
export function isTerminal(k: TileKind): boolean { return k < 27 && (k % 9 === 0 || k % 9 === 8); }
export function isTerminalOrHonor(k: TileKind): boolean { return isHonor(k) || isTerminal(k); }
export function isDragon(k: TileKind): boolean { return k >= 31; }
export function isWind(k: TileKind): boolean { return k >= 27 && k <= 30; }

function parseGroups(s: string): { kind: TileKind; red: boolean }[] {
  const out: { kind: TileKind; red: boolean }[] = [];
  let digits: string[] = [];
  for (const ch of s.replace(/\s+/g, '')) {
    if (/[0-9]/.test(ch)) { digits.push(ch); continue; }
    const off = SUIT_OFFSET[ch];
    if (off === undefined) throw new Error(`bad tile notation: ${s}`);
    for (const d of digits) {
      const n = Number(d);
      if (ch === 'z' && (n < 1 || n > 7)) throw new Error(`bad honor: ${d}z`);
      if (n === 0 && ch === 'z') throw new Error('no red honors');
      out.push({ kind: off + (n === 0 ? 5 : n) - 1, red: n === 0 });
    }
    digits = [];
  }
  if (digits.length) throw new Error(`notation missing suit: ${s}`);
  return out;
}

export function parseKinds(s: string): TileKind[] { return parseGroups(s).map(g => g.kind); }

/** Assigns physical ids (kind*4 + copy). A red five always uses copy 0. */
export function parseTiles(s: string): Tile[] {
  const used = new Map<number, Set<number>>();
  return parseGroups(s).map(({ kind, red }) => {
    const set = used.get(kind) ?? new Set<number>();
    used.set(kind, set);
    let copy = red ? 0 : [1, 2, 3, 0].find(c => !set.has(c));
    if (copy === undefined || set.has(copy)) throw new Error(`more than 4 of kind ${kind}`);
    set.add(copy);
    return { id: kind * 4 + copy, kind, red };
  });
}

export function toCounts(kinds: TileKind[]): number[] {
  const c = new Array(34).fill(0);
  for (const k of kinds) c[k]++;
  return c;
}

export function doraFromIndicator(k: TileKind): TileKind {
  if (k < 27) return k - (k % 9) + ((k % 9) + 1) % 9;
  if (k <= 30) return 27 + ((k - 27 + 1) % 4);
  return 31 + ((k - 31 + 1) % 3);
}

const NUM_KANJI = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const NUM_ROMAJI = ['ii', 'ryan', 'san', 'suu', 'uu', 'roo', 'chii', 'paa', 'kyuu'];
const HONORS: TileName[] = [
  { kanji: '東', romaji: 'ton', english: 'East wind' },
  { kanji: '南', romaji: 'nan', english: 'South wind' },
  { kanji: '西', romaji: 'shaa', english: 'West wind' },
  { kanji: '北', romaji: 'pei', english: 'North wind' },
  { kanji: '白', romaji: 'haku', english: 'White dragon' },
  { kanji: '發', romaji: 'hatsu', english: 'Green dragon' },
  { kanji: '中', romaji: 'chun', english: 'Red dragon' },
];
const SUIT_NAMES = {
  m: { kanji: '萬', romaji: 'wan', english: 'character' },
  p: { kanji: '筒', romaji: 'pin', english: 'dot' },
  s: { kanji: '索', romaji: 'sou', english: 'bamboo' },
};

export function termForTile(k: TileKind): TileName {
  const s = suitOf(k);
  if (s === 'z') return HONORS[k - 27];
  const n = rankOf(k);
  const sn = SUIT_NAMES[s];
  return { kanji: NUM_KANJI[n - 1] + sn.kanji, romaji: `${NUM_ROMAJI[n - 1]}-${sn.romaji}`, english: `${n} ${sn.english}` };
}

/** Short label like "5p" or "E" for logs and tests. */
export function kindLabel(k: TileKind): string {
  return k < 27 ? `${rankOf(k)}${suitOf(k)}` : ['E', 'S', 'W', 'N', 'Wh', 'G', 'R'][k - 27];
}

/** Whether the physical tile with this id is a red five: copies 0..n-1 of each five are red, n from the rules. */
export function isRedId(id: number, rules: { redFives: { m: number; p: number; s: number } }): boolean {
  const kind = Math.floor(id / 4);
  const n = kind === 4 ? rules.redFives.m : kind === 13 ? rules.redFives.p : kind === 22 ? rules.redFives.s : 0;
  return id % 4 < n;
}

import { toCounts, type Seat, type TileKind } from './tiles';

export type Meld = { type: 'chi' | 'pon' | 'kan'; kinds: TileKind[]; open: boolean; from?: Seat; tileIds?: number[]; calledId?: number };
export type Block = { type: 'run' | 'triplet'; first: TileKind };
export type Decomposition =
  | { form: 'standard'; pair: TileKind; blocks: Block[] }
  | { form: 'chiitoitsu'; pairs: TileKind[] }
  | { form: 'kokushi'; pair: TileKind };

const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

function extractBlocks(c: number[], need: number, from: number, acc: Block[], out: Block[][]) {
  if (need === 0) { out.push(acc.slice()); return; }
  let i = from;
  while (i < 34 && c[i] === 0) i++;
  if (i >= 34) return;
  if (c[i] >= 3) {
    c[i] -= 3; acc.push({ type: 'triplet', first: i });
    extractBlocks(c, need - 1, i, acc, out);
    acc.pop(); c[i] += 3;
  }
  if (i < 27 && i % 9 <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
    c[i]--; c[i + 1]--; c[i + 2]--; acc.push({ type: 'run', first: i });
    extractBlocks(c, need - 1, i, acc, out);
    acc.pop(); c[i]++; c[i + 1]++; c[i + 2]++;
  }
}

/** All ways the concealed tiles (plus called melds) form a complete hand. [] when not complete. */
export function decompose(concealed: TileKind[], melds: Meld[]): Decomposition[] {
  const need = 4 - melds.length;
  if (concealed.length !== need * 3 + 2) return [];
  const c = toCounts(concealed);
  const out: Decomposition[] = [];
  const seen = new Set<string>();
  for (let p = 0; p < 34; p++) {
    if (c[p] < 2) continue;
    c[p] -= 2;
    const sets: Block[][] = [];
    extractBlocks(c, need, 0, [], sets);
    c[p] += 2;
    for (const blocks of sets) {
      const key = p + '|' + blocks.map(b => b.type[0] + b.first).sort().join(',');
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ form: 'standard', pair: p, blocks });
    }
  }
  if (melds.length === 0) {
    const pairs = c.flatMap((n, k) => (n === 2 ? [k] : []));
    if (pairs.length === 7) out.push({ form: 'chiitoitsu', pairs });
    if (ORPHANS.every(k => c[k] >= 1) && ORPHANS.reduce((s, k) => s + c[k], 0) === 14) {
      const pair = ORPHANS.find(k => c[k] === 2)!;
      out.push({ form: 'kokushi', pair });
    }
  }
  return out;
}

export function isComplete(concealed: TileKind[], melds: Meld[]): boolean {
  return decompose(concealed, melds).length > 0;
}


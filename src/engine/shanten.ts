import { toCounts, type TileKind } from './tiles';

const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

function standardShanten(c: number[], need: number): number {
  let best = 8;
  const dfs = (i: number, m: number, t: number, p: number) => {
    while (i < 34 && c[i] === 0) i++;
    if (i >= 34) {
      const tt = Math.min(t, need - m);
      const s = 2 * need - 2 * m - tt - p;
      if (s < best) best = s;
      return;
    }
    // triplet
    if (c[i] >= 3) { c[i] -= 3; dfs(i, m + 1, t, p); c[i] += 3; }
    // run
    if (i < 27 && i % 9 <= 6 && c[i + 1] && c[i + 2]) {
      c[i]--; c[i + 1]--; c[i + 2]--; dfs(i, m + 1, t, p); c[i]++; c[i + 1]++; c[i + 2]++;
    }
    // pair (as the head)
    if (p === 0 && c[i] >= 2) { c[i] -= 2; dfs(i, m, t, 1); c[i] += 2; }
    // partial sets
    if (m + t < need) {
      if (c[i] >= 2) { c[i] -= 2; dfs(i, m, t + 1, p); c[i] += 2; }
      if (i < 27 && i % 9 <= 7 && c[i + 1]) { c[i]--; c[i + 1]--; dfs(i, m, t + 1, p); c[i]++; c[i + 1]++; }
      if (i < 27 && i % 9 <= 6 && c[i + 2]) { c[i]--; c[i + 2]--; dfs(i, m, t + 1, p); c[i]++; c[i + 2]++; }
    }
    // leave as a floating tile
    const save = c[i]; c[i] = 0; dfs(i + 1, m, t, p); c[i] = save;
  };
  dfs(0, 0, 0, 0);
  return best;
}

function chiitoitsuShanten(c: number[]): number {
  let pairs = 0, kinds = 0;
  for (const n of c) { if (n >= 2) pairs++; if (n >= 1) kinds++; }
  return 6 - pairs + Math.max(0, 7 - kinds);
}

function kokushiShanten(c: number[]): number {
  let kinds = 0, pair = 0;
  for (const k of ORPHANS) { if (c[k]) kinds++; if (c[k] >= 2) pair = 1; }
  return 13 - kinds - pair;
}

/** -1 complete, 0 tenpai, n = tiles away from tenpai. */
export function shanten(concealed: TileKind[], meldCount: number): number {
  const c = toCounts(concealed);
  let s = standardShanten(c, 4 - meldCount);
  if (meldCount === 0) s = Math.min(s, chiitoitsuShanten(c), kokushiShanten(c));
  return s;
}

/** Kinds that would complete a 13-tile (3n+1) hand; kinds the player holds all four of are excluded. */
export function waits(concealed: TileKind[], meldCount: number): TileKind[] {
  const c = toCounts(concealed);
  const out: TileKind[] = [];
  for (let k = 0; k < 34; k++) {
    if (c[k] >= 4) continue;
    if (shanten([...concealed, k], meldCount) === -1) out.push(k);
  }
  return out;
}

/** Tiles that lower shanten of a 3n+1 hand, with how many remain unseen. `visible` counts every tile the player can see, own hand included. */
export function acceptance(concealed: TileKind[], meldCount: number, visible: number[]): { kind: TileKind; remaining: number }[] {
  const base = shanten(concealed, meldCount);
  const out: { kind: TileKind; remaining: number }[] = [];
  for (let k = 0; k < 34; k++) {
    const remaining = 4 - visible[k];
    if (remaining <= 0) continue;
    if (shanten([...concealed, k], meldCount) < base) out.push({ kind: k, remaining });
  }
  return out;
}

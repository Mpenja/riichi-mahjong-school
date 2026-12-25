import { toCounts, type TileKind } from './tiles';

const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

type Combo = [number, number, number]; // [sets, partial sets, pair 0/1]
const suitCache = new Map<number, Combo[]>();

function suitCombos(c: number[], off: number, honor: boolean): Combo[] {
  // honor keys live above every suit key (suit keys are < 5^9)
  let key = 0;
  const n = honor ? 7 : 9;
  for (let i = 0; i < n; i++) key = key * 5 + c[off + i];
  if (honor) key += 5 ** 9;
  const hit = suitCache.get(key);
  if (hit) return hit;
  const local = c.slice(off, off + n);
  const found = new Map<string, Combo>();
  const dfs = (i: number, m: number, t: number, p: number) => {
    while (i < n && local[i] === 0) i++;
    if (i >= n) { found.set(`${m},${t},${p}`, [m, t, p]); return; }
    if (local[i] >= 3) { local[i] -= 3; dfs(i, m + 1, t, p); local[i] += 3; }
    if (!honor && i <= 6 && local[i + 1] && local[i + 2]) { local[i]--; local[i + 1]--; local[i + 2]--; dfs(i, m + 1, t, p); local[i]++; local[i + 1]++; local[i + 2]++; }
    if (local[i] >= 2) {
      local[i] -= 2;
      if (p === 0) dfs(i, m, t, 1);
      dfs(i, m, t + 1, p);
      local[i] += 2;
    }
    if (!honor && i <= 7 && local[i + 1]) { local[i]--; local[i + 1]--; dfs(i, m, t + 1, p); local[i]++; local[i + 1]++; }
    if (!honor && i <= 6 && local[i + 2]) { local[i]--; local[i + 2]--; dfs(i, m, t + 1, p); local[i]++; local[i + 2]++; }
    const save = local[i]; local[i] = 0; dfs(i + 1, m, t, p); local[i] = save;
  };
  dfs(0, 0, 0, 0);
  // keep Pareto-maximal combos only
  const all = [...found.values()];
  const keep = all.filter(x => !all.some(y => y !== x && y[0] >= x[0] && y[1] >= x[1] && y[2] >= x[2] && (y[0] > x[0] || y[1] > x[1] || y[2] > x[2])));
  if (suitCache.size > 500000) suitCache.clear();
  suitCache.set(key, keep);
  return keep;
}

function standardShanten(c: number[], need: number): number {
  const groups = [suitCombos(c, 0, false), suitCombos(c, 9, false), suitCombos(c, 18, false), suitCombos(c, 27, true)];
  let best = 8;
  for (const a of groups[0]) for (const b of groups[1]) for (const d of groups[2]) for (const e of groups[3]) {
    const m = a[0] + b[0] + d[0] + e[0];
    const t = a[1] + b[1] + d[1] + e[1];
    const p = Math.min(1, a[2] + b[2] + d[2] + e[2]);
    const mm = Math.min(m, need);
    const tt = Math.min(t, need - mm);
    const sh = 2 * need - 2 * mm - tt - p;
    if (sh < best) best = sh;
  }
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

/** The three ways of counting steps to ready for a closed hand, separately (normal hand, seven pairs, thirteen orphans). */
export function shantenParts(concealed: TileKind[]): { standard: number; chiitoi: number; kokushi: number } {
  const c = toCounts(concealed);
  return { standard: standardShanten(c, 4), chiitoi: chiitoitsuShanten(c), kokushi: kokushiShanten(c) };
}

/** -1 complete, 0 tenpai, n = tiles away from tenpai. */
export function shanten(concealed: TileKind[], meldCount: number): number {
  const c = toCounts(concealed);
  let s = standardShanten(c, 4 - meldCount);
  if (meldCount === 0) s = Math.min(s, chiitoitsuShanten(c), kokushiShanten(c));
  return s;
}

/** Kinds that would complete a 13-tile (3n+1) hand; kinds the player holds all four of are excluded. */
/** Kinds that could possibly change the hand's shape: neighbours within two of a held tile, or (for seven pairs / thirteen orphans) any held or orphan tile. */
function relevantKinds(c: number[], meldCount: number): boolean[] {
  const rel = new Array(34).fill(false);
  for (let k = 0; k < 34; k++) {
    if (!c[k]) continue;
    rel[k] = true;
    if (k < 27) for (let d = -2; d <= 2; d++) { const j = k + d; if (j >= 0 && Math.floor(j / 9) === Math.floor(k / 9)) rel[j] = true; }
  }
  if (meldCount === 0 && ORPHANS.filter(k => c[k]).length >= 8) ORPHANS.forEach(k => { rel[k] = true; });
  return rel;
}

const waitCache = new Map<string, TileKind[]>();

export function waits(concealed: TileKind[], meldCount: number): TileKind[] {
  const c = toCounts(concealed);
  const key = c.join('') + meldCount;
  const hit = waitCache.get(key);
  if (hit) return hit.slice();
  const res = computeWaits(c, concealed, meldCount);
  if (waitCache.size > 100000) waitCache.clear();
  waitCache.set(key, res);
  return res.slice();
}

function computeWaits(c: number[], concealed: TileKind[], meldCount: number): TileKind[] {
  const rel = relevantKinds(c, meldCount);
  const out: TileKind[] = [];
  for (let k = 0; k < 34; k++) {
    if (c[k] >= 4 || !rel[k]) continue;
    if (shanten([...concealed, k], meldCount) === -1) out.push(k);
  }
  return out;
}

/** Tiles that lower shanten of a 3n+1 hand, with how many remain unseen. `visible` counts every tile the player can see, own hand included. */
export function acceptance(concealed: TileKind[], meldCount: number, visible: number[]): { kind: TileKind; remaining: number }[] {
  const base = shanten(concealed, meldCount);
  const c = toCounts(concealed);
  const chiitoi = meldCount === 0 && chiitoitsuShanten(c) === base;
  const rel = relevantKinds(c, meldCount);
  const out: { kind: TileKind; remaining: number }[] = [];
  for (let k = 0; k < 34; k++) {
    if (!rel[k] && !chiitoi) continue;
    const remaining = 4 - visible[k];
    if (remaining <= 0) continue;
    if (shanten([...concealed, k], meldCount) < base) out.push({ kind: k, remaining });
  }
  return out;
}

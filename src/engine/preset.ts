import { parseKinds, type Tile } from './tiles';
import type { Ruleset } from './rules';
import { buildTileSet } from './wall';
import type { Meld } from './agari';

/** A hand-built deal, used by lessons and tests. Notation as in parseKinds; '0' = red five. */
export interface RoundPresetSpec {
  hands: [string, string, string, string];
  melds?: [string[], string[], string[], string[]]; // e.g. ['pon:555p'] — tiles come out of the set
  live?: string;          // draw order from the start
  dead?: string;          // up to 14 tiles, dead-wall order
  fill?: boolean;         // default true: unused tiles are appended to live (and dead, to 14)
}
export interface RoundPreset { hands: Tile[][]; melds: Meld[][]; live: Tile[]; dead: Tile[] }

export function buildPreset(spec: RoundPresetSpec, rules: Ruleset): RoundPreset {
  const pool = buildTileSet(rules);
  const take = (s: string): Tile[] => {
    const out: Tile[] = [];
    for (const ch of tokenize(s)) {
      const kind = parseKinds(ch.n + ch.suit)[0];
      const red = ch.n === '0';
      const i = pool.findIndex(t => t.kind === kind && t.red === red) >= 0
        ? pool.findIndex(t => t.kind === kind && t.red === red)
        : pool.findIndex(t => t.kind === kind);
      if (i < 0) throw new Error(`preset uses more than 4 of ${ch.n}${ch.suit}`);
      out.push(pool.splice(i, 1)[0]);
    }
    return out;
  };
  const melds: Meld[][] = (spec.melds ?? [[], [], [], []]).map((list, seat) => list.map(m => {
    const [type, tiles] = m.split(':') as ['pon' | 'chi' | 'kan' | 'ankan', string];
    const ts = take(tiles);
    const from = ((seat + 3) % 4) as 0 | 1 | 2 | 3;
    return {
      type: type === 'ankan' ? 'kan' : type, kinds: ts.map(t => t.kind), open: type !== 'ankan',
      from: type === 'ankan' ? undefined : from, tileIds: ts.map(t => t.id), calledId: type === 'ankan' ? undefined : ts[0].id,
    } as Meld;
  }));
  const hands = spec.hands.map(take);
  const live = spec.live ? take(spec.live) : [];
  const dead = spec.dead ? take(spec.dead) : [];
  if (spec.fill !== false) {
    while (dead.length < 14) dead.push(pool.pop()!);
    live.push(...pool);
  } else {
    while (dead.length < 14) dead.push(pool.pop()!);
  }
  return { hands, melds, live, dead };
}

function tokenize(s: string): { n: string; suit: string }[] {
  const out: { n: string; suit: string }[] = [];
  let digits: string[] = [];
  for (const ch of s.replace(/\s+/g, '')) {
    if (/[0-9]/.test(ch)) digits.push(ch);
    else { digits.forEach(n => out.push({ n, suit: ch })); digits = []; }
  }
  return out;
}

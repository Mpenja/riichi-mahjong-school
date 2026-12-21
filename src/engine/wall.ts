import type { Seat, Tile } from './tiles';
import type { Ruleset } from './rules';
import { shuffle, type Rng } from './rng';

export interface Wall {
  live: Tile[];               // draw order; live[0] is drawn next
  dead: Tile[];               // 14 tiles; stacks from the break end: stack i = dead[2i] (top), dead[2i+1] (bottom)
  doraIndicators: Tile[];
  uraIndicators: Tile[];
  rinshanRemaining: number;
  dice: [number, number];
  breakSide: Seat;            // whose wall is broken (counted counter-clockwise, dealer = 1)
  breakStack: number;         // stacks counted from that wall's right end
}

const RINSHAN_ORDER = [0, 1, 2, 3];        // dead[] indices: stacks 0-1
const DORA_TOP = [4, 6, 8, 10, 12];        // stack 2 top, then kan dora stacks 3-6
const URA_BOTTOM = [5, 7, 9, 11, 13];

export function buildTileSet(rules: Ruleset): Tile[] {
  const red: Record<number, number> = { 4: rules.redFives.m, 13: rules.redFives.p, 22: rules.redFives.s };
  const out: Tile[] = [];
  for (let kind = 0; kind < 34; kind++)
    for (let copy = 0; copy < 4; copy++)
      out.push({ id: kind * 4 + copy, kind, red: copy < (red[kind] ?? 0) });
  return out;
}

export function rollDice(rng: Rng): [number, number] {
  return [1 + rng.int(6), 1 + rng.int(6)];
}

export function buildWall(rules: Ruleset, rng: Rng, dealer: Seat, dice?: [number, number]): Wall {
  const tiles = shuffle(buildTileSet(rules), rng);
  const d = dice ?? rollDice(rng);
  const sum = d[0] + d[1];
  const dead = tiles.slice(0, 14);
  return {
    live: tiles.slice(14),
    dead,
    doraIndicators: [dead[DORA_TOP[0]]],
    uraIndicators: [dead[URA_BOTTOM[0]]],
    rinshanRemaining: 4,
    dice: d,
    breakSide: ((dealer + sum - 1) % 4) as Seat,
    breakStack: sum,
  };
}

/** Deals 13 tiles to every seat in groups of 4,4,4 then 1, starting from the dealer. */
export function dealHands(wall: Wall, dealer: Seat): { hands: Tile[][]; wall: Wall } {
  const hands: Tile[][] = [[], [], [], []];
  let i = 0;
  const live = wall.live;
  for (let round = 0; round < 4; round++) {
    const n = round < 3 ? 4 : 1;
    for (let k = 0; k < 4; k++) {
      const seat = (dealer + k) % 4;
      hands[seat].push(...live.slice(i, i + n));
      i += n;
    }
  }
  return { hands, wall: { ...wall, live: live.slice(i) } };
}

export function drawLive(wall: Wall): [Tile, Wall] {
  if (!wall.live.length) throw new Error('live wall empty');
  return [wall.live[0], { ...wall, live: wall.live.slice(1) }];
}

/** Draws a replacement tile after a kan. The last live tile moves into the dead wall. */
export function drawRinshan(wall: Wall): [Tile, Wall] {
  if (wall.rinshanRemaining <= 0) throw new Error('no rinshan tiles left');
  if (!wall.live.length) throw new Error('live wall empty');
  const used = 4 - wall.rinshanRemaining;
  const tile = wall.dead[RINSHAN_ORDER[used]];
  return [tile, { ...wall, rinshanRemaining: wall.rinshanRemaining - 1, live: wall.live.slice(0, -1) }];
}

export function revealKanDora(wall: Wall): Wall {
  const n = wall.doraIndicators.length;
  if (n >= 5) return wall;
  return { ...wall, doraIndicators: [...wall.doraIndicators, wall.dead[DORA_TOP[n]]], uraIndicators: [...wall.uraIndicators, wall.dead[URA_BOTTOM[n]]] };
}

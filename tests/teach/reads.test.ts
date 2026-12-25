import { discardReads } from '../../src/teach/reads';
import { newGame } from '../../src/engine/game';
import { WRC } from '../../src/engine/rules';
import { viewFor, type RoundState } from '../../src/engine/round';
import { parseTiles, termForTile, type Seat } from '../../src/engine/tiles';
import type { PlayerView } from '../../src/engine/view';

const base = () => structuredClone(newGame(WRC, 3, [0, 1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: 'enzo' }))).round);
let seq = 0;
const pond = (tiles: string, opts: { tsumogiri?: number[]; riichiAt?: number } = {}) => parseTiles(tiles).map((tile, i) => ({
  tile: { ...tile, id: tile.id + 500 + seq }, sideways: opts.riichiAt === i, called: false, afterRiichi: opts.riichiAt !== undefined && i > opts.riichiAt,
  tsumogiri: !!opts.tsumogiri?.includes(i), seq: seq++,
}));
function view(edit: (s: RoundState) => void): PlayerView { const s = base(); for (const p of s.players) { p.discards = []; p.melds = []; p.riichi = 'none'; } edit(s); return viewFor(s, 0); }

test('a riichi read names the riichi tile and the tiles certainly safe against them', () => {
  const v = view(s => { s.players[2].discards = pond('9m1p4z6p', { riichiAt: 3 }); s.players[2].riichi = 'riichi'; s.players[2].riichiSeq = s.players[2].discards[3].seq; });
  const r = discardReads(v, 2, 3);
  expect(r.lines[0]).toMatch(/Riichi on the 6 dot/);
  expect(r.lines[0]).toMatch(/9 character/);
  expect(r.tile).toMatch(/declared riichi/);
});

test('every read is worded as a possibility, never a certainty about the hidden hand', () => {
  const v = view(s => { s.players[1].discards = pond('5m4p1z9s3m2s7p8m', { tsumogiri: [5, 6, 7] }); });
  const r = discardReads(v, 1, 0);
  expect(r.lines.length).toBeGreaterThan(0);
  expect(r.lines.length).toBeLessThanOrEqual(4);
  for (const l of r.lines) expect(l).toMatch(/probably|may|might|could|often|fairly/);
});

test('a run of drawn-and-thrown tiles, a missing suit, and no honors are read', () => {
  const v = view(s => { s.players[1].discards = pond('1m9m2p8p1m3p9p7m9m', { tsumogiri: [6, 7, 8] }); });
  const r = discardReads(v, 1, 8);
  const all = r.lines.join(' ');
  expect(all).toMatch(/last 3 discards were tiles they had just drawn/);
  expect(all).toMatch(/No bamboo thrown/);
  expect(all).toMatch(/No honors thrown/);
  expect(r.tile).toMatch(/just drawn/);
});

test('called sets: a value-tile set is their yaku; simples-only calls point to all-simples', () => {
  const v1 = view(s => { s.players[3].melds = [{ type: 'pon', kinds: [33, 33, 33], open: true, from: 1, tileIds: [132, 133, 134] }]; s.players[3].discards = pond('1z2m'); });
  expect(discardReads(v1, 3, 0).lines.join(' ')).toMatch(/Red dragon.*yaku/);
  const v2 = view(s => { s.players[3].melds = [{ type: 'chi', kinds: [2, 3, 4], open: true, from: 2, tileIds: [8, 12, 16] }, { type: 'pon', kinds: [14, 14, 14], open: true, from: 1, tileIds: [56, 57, 58] }]; s.players[3].discards = pond('1z9m1s'); });
  expect(discardReads(v2, 3, 1).lines.join(' ')).toMatch(/all-simples/);
});

test('your own pond reads as what others could read', () => {
  const v = view(s => { s.players[0].discards = pond('1m9m2p8p1m3p9p7m9m', { tsumogiri: [6, 7, 8] }); });
  const r = discardReads(v, 0, 2);
  expect(r.title).toMatch(/Your pond/);
  for (const l of r.lines) expect(l.startsWith('Others could read:')).toBe(true);
  expect(r.tile).toMatch(/your hand|you had just drawn/);
});

test('nothing stands out early', () => {
  const v = view(s => { s.players[1].discards = pond('1z9m'); });
  expect(discardReads(v, 1, 0).lines).toEqual(['Nothing stands out yet.']);
});

import { playLoggedHand } from '../../src/review/log';
import { createRng } from '../../src/engine/rng';
import { legalActions } from '../../src/engine/round';
const cast = ['enzo', 'martina', 'rita', 'salvatore'];
const states: RoundState[] = [];
for (let seed = 1; seed <= 80; seed++) {
  const r = newGame(WRC, seed, [0, 1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: cast[s] }))).round;
  for (const st of playLoggedHand(r, cast, createRng(seed), ['a', 'b', 'c', 'd']).steps) states.push(st.after);
}

test('review: "certainly safe" never lists a tile the riichi player could ron right now', () => {
  for (const s of states) {
    if (s.result || s.awaiting.kind !== 'claims') continue;
    const v = viewFor(s, 0);
    for (const seat of [0, 1, 2, 3] as Seat[]) {
      if (s.players[seat].riichi === 'none' || !s.awaiting.seats.includes(seat)) continue;
      if (!legalActions(s, seat).some(a => a.type === 'ron')) continue;
      const line = discardReads(v, seat, 0).lines[0];
      const tile = termForTile(s.awaiting.discard.kind).english;
      expect(line.split('Certainly safe')[1] ?? '').not.toContain(tile);
    }
  }
}, 120_000);

test('review: each read is meaningful — none fires for more than about one player in six', () => {
  const counts: Record<string, number> = {}; let n = 0;
  for (const s of states) { if (s.result) continue; const v = viewFor(s, 0); for (const seat of [0, 1, 2, 3] as Seat[]) { if (!v.players[seat].discards.length) continue; n++; for (const l of discardReads(v, seat, 0).lines) { const k = l.replace(/^Others could read: /, '').split(/[:(]/)[0]; counts[k] = (counts[k] ?? 0) + 1; } } }
  for (const [k, c] of Object.entries(counts)) if (k !== 'Nothing stands out yet.') expect(c / n, k).toBeLessThan(0.17);
  expect(Object.keys(counts).join(' ')).not.toMatch(/unusual/);
}, 120_000);

test('review: closed kans count (a dragon kan is a yaku; an honor kan rules out "simples only"); no tanyao read without open tanyao; no simples-safe line beside a one-suit read; N calls', () => {
  const v1 = view(s => { s.players[3].melds = [{ type: 'kan', kinds: [32, 32, 32, 32], open: false, tileIds: [128, 129, 130, 131] }]; s.players[3].discards = pond('1z2m'); });
  expect(discardReads(v1, 3, 0).lines.join(' ')).toMatch(/Green dragon.*yaku/);
  const v2 = view(s => { s.players[3].melds = [{ type: 'chi', kinds: [2, 3, 4], open: true, from: 2, tileIds: [8, 12, 16] }, { type: 'kan', kinds: [27, 27, 27, 27], open: false, tileIds: [108, 109, 110, 111] }]; s.players[3].discards = pond('9m1s'); });
  expect(discardReads(v2, 3, 0).lines.join(' ')).not.toMatch(/simple tiles only/);
  const v3 = view(s => { s.rules = { ...s.rules, kuitan: false }; s.players[3].melds = [{ type: 'chi', kinds: [2, 3, 4], open: true, from: 2, tileIds: [8, 12, 16] }]; s.players[3].discards = pond('1z9m'); });
  expect(discardReads(v3, 3, 0).lines.join(' ')).not.toMatch(/tanyao/);
  const v4 = view(s => { s.players[3].melds = [{ type: 'chi', kinds: [11, 12, 13], open: true, from: 2, tileIds: [44, 48, 52] }, { type: 'pon', kinds: [14, 14, 14], open: true, from: 1, tileIds: [56, 57, 58] }, { type: 'chi', kinds: [15, 16, 17], open: true, from: 2, tileIds: [60, 64, 68] }]; s.players[3].discards = pond('1z9m1s2m3s7m8s9m1m'); });
  const all = discardReads(v4, 3, 0).lines.join(' ');
  expect(all).toMatch(/one-suit/);
  expect(all).not.toMatch(/honors are fairly safe/);
  expect(all).toMatch(/Three calls/);
});

test('review: a few drawn-and-thrown tiles in the first discards say nothing yet', () => {
  const v = view(s => { s.players[1].discards = pond('1z2z3z4z', { tsumogiri: [1, 2, 3] }); });
  expect(discardReads(v, 1, 0).lines.join(' ')).not.toMatch(/settled/);
});

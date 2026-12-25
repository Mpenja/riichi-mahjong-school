import { discardReads } from '../../src/teach/reads';
import { newGame } from '../../src/engine/game';
import { WRC } from '../../src/engine/rules';
import { viewFor, type RoundState } from '../../src/engine/round';
import { parseTiles, type Seat } from '../../src/engine/tiles';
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

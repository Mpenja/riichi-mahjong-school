import { decide } from '../../src/ai/basicBot';
import { personalityById } from '../../src/ai/personality';
import { startRound, legalActions, applyAction, viewFor, type RoundState } from '../../src/engine/round';
import { createRng, type Rng } from '../../src/engine/rng';
import { WRC } from '../../src/engine/rules';
import { EAST, parseTiles, parseKinds, type Seat } from '../../src/engine/tiles';
import type { RoundPresetSpec } from '../../src/engine/preset';
import { runTournament, EAST_ONLY } from '../../src/sim/tournament';

const base = { seed: 3, dealer: 0 as Seat, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A' as const, rules: WRC };
const start = (preset: RoundPresetSpec) => startRound({ ...base, preset });
const eager: Rng = { next: () => 0, int: () => 0 } as unknown as Rng;
const others = ['19m19p19s1234567z', '2468m2468p2468s6z', '357m357p357s3456z'] as const;
/** The dealer's first turn holding `hand` (14 tiles, the last one just drawn) and any called sets. */
function turn(hand: string, melds: { type: 'pon'; kind: number; from: Seat }[] = []): RoundState {
  const s = structuredClone(start({ hands: ['123m456p789s1122z', ...others], live: '1z' }));
  const tiles = parseTiles(hand).map(t => ({ ...t, id: t.id + 1000 }));
  s.players[0].hand = tiles;
  s.players[0].justDrew = tiles[tiles.length - 1];
  s.players[0].melds = melds.map(m => ({ type: 'pon', kinds: [m.kind, m.kind, m.kind], open: true, from: m.from, tileIds: [2000 + m.kind, 2100 + m.kind, 2200 + m.kind] }));
  return s;
}
const d = (s: RoundState, seat: Seat, who = 'giulia', rng: Rng = createRng(1)) => decide(viewFor(s, seat), legalActions(s, seat), personalityById(who), rng);

test('a closed kan when holding all four of a tile that is not part of a run, with words for the review', () => {
  const s = turn('123m456p78s111z99s1z');
  const r = d(s, 0);
  expect(r.action).toEqual({ type: 'kan', kind: EAST, variant: 'closed' });
  expect(r.reason).toMatch(/closed kan/);
});

test('no closed kan that would break the hand (the four 4s are working in runs)', () => {
  const s = turn('34445m456p78s11z9s4m');
  expect(d(s, 0).action.type).not.toBe('kan');
});

test('an added kan on a pon when the fourth tile is drawn; not while someone else is in riichi', () => {
  const mk = () => turn('123m456p78s99s1z5z', [{ type: 'pon', kind: 31, from: 2 }]);
  const r = d(mk(), 0);
  expect(r.action).toEqual({ type: 'kan', kind: 31, variant: 'added' });
  expect(r.reason).toMatch(/fourth/);
  const s = mk();
  s.players[1].riichi = 'riichi';
  expect(d(s, 0).action.type).not.toBe('kan');
});

test('an open kan on a discard: an eager player takes it for a dragon set, never for a plain tile in a closed hand', () => {
  // seat 1 holds three Red dragons; the dealer throws the fourth
  const s0 = start({ hands: ['123m456p789s1236z', '123m456p78s777z9s', '2468m2468p2468s6z', '357m357p357s3456z'], live: '7z' });
  const discard7 = s0.players[0].hand.find(t => t.kind === 33)!;
  const s = applyAction(s0, 0, { type: 'discard', tileId: discard7.id }).state;
  const r = d(s, 1, 'martina', eager);
  expect(['kan', 'pon']).toContain(r.action.type);
  const t0 = start({ hands: ['123m456p789s1235m', '123p456p78s555m9s', '2468m2468p2468s6z', '369m357p357s3456z'], live: '7z' });
  const five = t0.players[0].hand.find(t => t.kind === 4)!;
  const t = applyAction(t0, 0, { type: 'discard', tileId: five.id }).state;
  expect(d(t, 1, 'martina', eager).action.type).not.toBe('kan');
});

test('kans happen in a realistic share of hands across the cast', () => {
  let kans = 0, hands = 0;
  const orig = console.log; void orig;
  const stats = runTournament({ tables: [['enzo', 'martina', 'paolo', 'giulia'], ['lorenzo', 'bianca', 'francesca', 'rita']], gamesPerTable: 6, seed: 5, rules: EAST_ONLY });
  for (const c of Object.values(stats)) { hands += c.hands; kans += (c as unknown as { kans: number }).kans ?? 0; }
  const share = kans / (hands / 4);
  expect(share).toBeGreaterThan(0.01);
  expect(share).toBeLessThan(0.2);
}, 120_000);

test('review: a closed kan in a hand that is already open does not claim the hand stays closed', () => {
  const s = turn('123m456p9s1111z', [{ type: 'pon', kind: 33, from: 2 }]);
  const r = d(s, 0);
  expect(r.action).toEqual({ type: 'kan', kind: EAST, variant: 'closed' });
  expect(r.reason).not.toMatch(/stays closed/);
});

test('review: no kan that leaves an open hand without a yaku (all-simples only, kanning a terminal)', () => {
  // open with a chi of simples: all-simples is the only yaku, so a kan of 1 bamboo would leave none
  const s = turn('678p234s5m1111s', []);
  s.players[0].melds = [{ type: 'chi', kinds: [2, 3, 4], open: true, from: 3, tileIds: [3000, 3001, 3002] }];
  expect(legalActions(s, 0).some(a => a.type === 'kan')).toBe(true);
  expect(d(s, 0).action.type).not.toBe('kan');
});

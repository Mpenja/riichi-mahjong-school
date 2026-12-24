import { decide } from '../../src/ai/basicBot';
import { personalityById, type Personality } from '../../src/ai/personality';
import { startRound, legalActions, viewFor } from '../../src/engine/round';
import { createRng } from '../../src/engine/rng';
import { WRC } from '../../src/engine/rules';
import { EAST, type Seat } from '../../src/engine/tiles';

const HABIT = /pairs; they feel strong|like keeping|tiles I like/;
const withNoise = (p: Personality, habitNoise: number): Personality => ({ ...p, skill: { ...p.skill, habitNoise } });
const deal = (seed: number) => startRound({ seed, dealer: 0 as Seat, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A', rules: WRC });

test('a beginner habit says so', () => {
  const paolo = personalityById('paolo');
  let found = 0;
  for (let seed = 1; seed <= 200 && found < 5; seed++) {
    const s = deal(seed), v = viewFor(s, 0), legal = legalActions(s, 0);
    const habit = decide(v, legal, withNoise(paolo, 1), createRng(1));
    const plain = decide(v, legal, withNoise(paolo, 0), createRng(1));
    if (JSON.stringify(habit.action) === JSON.stringify(plain.action)) continue;
    found++;
    expect(habit.reason, `seed ${seed}`).toMatch(HABIT);
  }
  expect(found).toBeGreaterThanOrEqual(5);
});
test('an efficient discard never claims to be a habit', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const s = deal(seed);
    expect(decide(viewFor(s, 0), legalActions(s, 0), withNoise(personalityById('paolo'), 0), createRng(1)).reason).not.toMatch(HABIT);
  }
});

// ★★★ reading and push/fold
import { tileDanger } from '../../src/ai/danger';
import { applyAction, type RoundState } from '../../src/engine/round';
import { parseKinds, type Tile } from '../../src/engine/tiles';
import type { Action } from '../../src/engine/round';
import type { PlayerView } from '../../src/engine/view';

/** Seat 3 has declared riichi discarding 9m; it's seat 0's turn. */
function facingRiichi(): RoundState {
  let s: RoundState = startRound({ seed: 3, dealer: 3 as Seat, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A', rules: WRC,
    preset: { hands: ['9m2m5m8m2p5p8p2s5s8s3z6z7z', '19p19s1234567z1m9p', '2468m2468p2468s6z', '123m456m234s5p11z9m'], live: '4p6s' } });
  const r = legalActions(s, 3).find(a => a.type === 'discard' && a.riichi && s.players[3].hand.find(t => t.id === a.tileId)!.kind === 8)!;
  s = applyAction(s, 3, r).state;
  while (s.awaiting.kind === 'claims') s = applyAction(s, s.awaiting.seats[0], { type: 'pass' }).state;
  return s;
}
const tiles = (str: string, from = 1000): Tile[] => parseKinds(str).map((kind, i) => ({ id: from + i, kind, red: false }));
function withHand(v: PlayerView, hand: string, dora: number[] = []): { v: PlayerView; legal: Action[] } {
  const h = tiles(hand);
  const view = { ...v, hand: h, justDrew: null, doraIndicators: dora.length ? dora.map((kind, i) => ({ id: 2000 + i, kind, red: false })) : v.doraIndicators };
  return { v: view, legal: h.map(t => ({ type: 'discard', tileId: t.id, riichi: false }) as Action) };
}
const thrown = (v: PlayerView, a: Action) => v.hand.find(t => t.id === (a as { tileId: number }).tileId)!.kind;

test('kabe makes a tile safer', () => {
  const v = viewFor(facingRiichi(), 0);
  const eights = tiles('8888m', 3000).map(t => ({ tile: t, sideways: false, called: false, afterRiichi: false, tsumogiri: false }));
  const seen = { ...v, players: v.players.map((p, i) => (i === 1 ? { ...p, discards: [...p.discards, ...eights] } : p)) };
  expect(tileDanger(seen, 6, 'reading')).toBeLessThan(tileDanger(seen, 6, 'basic'));
});
test('★★★ pushes a ready mangan into danger; ★★ folds', () => {
  const { v, legal } = withHand(viewFor(facingRiichi(), 0), '234m567m234p55s78s5p', [0, 9, 21]);   // tanyao + 4 dora; only throwing 5p keeps it ready (6s-9s wait)
  expect(thrown(v, decide(v, legal, personalityById('salvatore'), createRng(1)).action)).toBe(13);
  expect(thrown(v, decide(v, legal, personalityById('lorenzo'), createRng(1)).action)).not.toBe(13);
});
test('★★★ folds a slow cheap hand', () => {
  const { v, legal } = withHand(viewFor(facingRiichi(), 0), '13m46m79p13s46s5p777z');
  expect(thrown(v, decide(v, legal, personalityById('salvatore'), createRng(1)).action)).not.toBe(13);
});
test('★★★ watches open hands', () => {
  const s = deal(5);
  const v = viewFor(s, 0);
  const pon = (k: number) => ({ type: 'pon' as const, kinds: [k, k, k], open: true });
  const threat = { ...v, players: v.players.map((p, i) => (i === 1 ? { ...p, melds: [pon(31), pon(32)] } : p)) };
  expect(tileDanger(threat, 33, 'reading')).toBeGreaterThan(0.5);
  expect(tileDanger(threat, 33, 'basic')).toBe(0);
});

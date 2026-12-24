import { decide, winHan } from '../../src/ai/basicBot';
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

// Character habits
import { runTournament } from '../../src/sim/tournament';

function cheapRon(): RoundState {
  // Seat 0 waits on 6s-9s with an all-simples hand (1 han on 6s). Dealer seat 3 throws 6s.
  let s: RoundState = startRound({ seed: 4, dealer: 3 as Seat, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A', rules: WRC,
    preset: { hands: ['234m567m234p55s78s', '19p19s1234567z1m9p', '2468m2468p2468s6z', '111z222z333z444z6s'], live: '5z' } });
  const throw6s = legalActions(s, 3).find(a => a.type === 'discard' && !a.riichi && s.players[3].hand.find(t => t.id === a.tileId)!.kind === 23)!;
  return applyAction(s, 3, throw6s).state;
}
test('gianluigi passes a cheap ron early and takes it late', () => {
  const s = cheapRon();
  const legal = legalActions(s, 0);
  expect(legal.some(a => a.type === 'ron')).toBe(true);
  const early = decide(viewFor(s, 0), legal, personalityById('gianluigi'), createRng(1));
  expect(early.action.type).toBe('pass');
  expect(early.reason).toMatch(/Under 3 han/);
  const late = decide({ ...viewFor(s, 0), liveCount: 8 }, legal, personalityById('gianluigi'), createRng(1));
  expect(late.action.type).toBe('ron');
  expect(decide(viewFor(s, 0), legal, personalityById('salvatore'), createRng(1)).action.type).toBe('ron');
});
test('gianluigi never stalls a hand', () => {
  expect(() => runTournament({ tables: [['gianluigi', 'enzo', 'martina', 'paolo']], gamesPerTable: 8, seed: 5 })).not.toThrow();
}, 120000);

// Open hands need a yaku
test('an open hand with no value set keeps all-simples rather than sit ready with no yaku', () => {
  // Called 345m. Throwing 5s would be ready on 6s/9p, but neither win has a yaku; throwing 9p keeps tanyao alive.
  const base = viewFor(deal(1), 0);
  const v0 = { ...base, players: base.players.map((p, i) => (i === 0 ? { ...p, melds: [{ type: 'chi' as const, kinds: [2, 3, 4], open: true, from: 3 as Seat }] } : p)) };
  const { v, legal } = withHand(v0, '678p234s66s99p5s');
  for (const id of ['lorenzo', 'salvatore', 'bianca']) expect(thrown(v, decide(v, legal, personalityById(id), createRng(1)).action)).toBe(17);
});
test('no chi of a run with a terminal when all-simples is the only yaku', () => {
  let s: RoundState = startRound({ seed: 4, dealer: 3 as Seat, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A', rules: WRC,
    preset: { hands: ['12m456p678s34s77p9s', '19p19s1234567z1m9p', '2468m2468p2468s6z', '111z222z333z444z3m'], live: '5z' } });
  const throw3m = legalActions(s, 3).find(a => a.type === 'discard' && !a.riichi && s.players[3].hand.find(t => t.id === a.tileId)!.kind === 2)!;
  s = applyAction(s, 3, throw3m).state;
  const legal = legalActions(s, 0);
  expect(legal.some(a => a.type === 'chi')).toBe(true);
  for (let seed = 1; seed <= 10; seed++) expect(decide(viewFor(s, 0), legal, personalityById('bianca'), createRng(seed)).action.type).toBe('pass');
});
test('eleonora usually stays quiet with a yaku; salvatore declares riichi', () => {
  const { v, legal } = withHand(viewFor(deal(1), 0), '234m567m23p678s55s9p', [30]);
  const nine = v.hand.find(t => t.kind === 17)!;
  const all: Action[] = [...legal, { type: 'discard', tileId: nine.id, riichi: true }];
  const riichis = (id: string) => [...Array(20).keys()].filter(i => (decide(v, all, personalityById(id), createRng(i + 1)).action as { riichi?: boolean }).riichi).length;
  expect(riichis('salvatore')).toBe(20);
  expect(riichis('eleonora')).toBeLessThan(8);
  const quiet = decide(v, all, personalityById('eleonora'), createRng(1));
  if (!(quiet.action as { riichi?: boolean }).riichi) expect(quiet.reason).toMatch(/stay quiet/);
});

// Final review fixes
test('gianluigi in riichi takes a cheap win (his hand can no longer grow)', () => {
  // Kanchan 6-8s waiting on 7s: riichi + all simples = 2 han. Out of riichi he passes it early; in riichi he takes it.
  const base = viewFor(deal(1), 0);
  const v: PlayerView = { ...base, hand: tiles('234m567m234p55s68s'), justDrew: null, claimTile: { id: 3999, kind: 24, red: false },
    doraIndicators: [{ id: 2000, kind: 30, red: false }], liveCount: 50 };
  const legal: Action[] = [{ type: 'ron' } as Action, { type: 'pass' }];
  const inRiichi = { ...v, players: v.players.map((p, i) => (i === 0 ? { ...p, riichi: 'riichi' as const } : p)) };
  expect(winHan(inRiichi, legal[0])).toBe(2);
  expect(decide(v, legal, personalityById('gianluigi'), createRng(1)).action.type).toBe('pass');
  expect(decide(inRiichi, legal, personalityById('gianluigi'), createRng(1)).action.type).toBe('ron');
});
test('eleonora stays quiet with a pinfu-only ready hand', () => {
  // 234m 567m 234p 67s 99s + 1z: throwing East leaves a two-sided 5s-8s wait with pinfu and no other yaku.
  const { v, legal } = withHand(viewFor(deal(1), 0), '234m567m234p67s99s1z', [30]);
  const east = v.hand.find(t => t.kind === 27)!;
  const all: Action[] = [...legal, { type: 'discard', tileId: east.id, riichi: true }];
  const quiet = [...Array(20).keys()].filter(i => !(decide(v, all, personalityById('eleonora'), createRng(i + 1)).action as { riichi?: boolean }).riichi).length;
  expect(quiet).toBeGreaterThan(10);
});

// Calling runs once a value-tile set gives the hand its yaku
function afterPon(ponKind: number): { v: PlayerView; legal: Action[] } {
  // Called a set of ponKind; hand 24m 456p 78s 99s + East. Left player throws 3m: chi 2-3-4m makes the hand ready.
  const base = viewFor(deal(1), 0);
  const hand = tiles('24m456p78s99s1z');
  const v: PlayerView = { ...base, hand, justDrew: null, claimTile: { id: 3999, kind: 2, red: false },
    awaiting: { kind: 'claims', seats: [0] } as PlayerView['awaiting'],
    players: base.players.map((p, i) => (i === 0 ? { ...p, melds: [{ type: 'pon' as const, kinds: [ponKind, ponKind, ponKind], open: true, from: 2 as Seat }] } : p)) };
  const two = hand.find(t => t.kind === 1)!, four = hand.find(t => t.kind === 3)!;
  return { v, legal: [{ type: 'chi', tileIds: [two.id, four.id] } as Action, { type: 'pass' }] };
}
const chis = (id: string, v: PlayerView, legal: Action[]) => [...Array(40).keys()].filter(i => decide(v, legal, personalityById(id), createRng(i + 1)).action.type === 'chi').length;
test('after a dragon set, a caller takes a run that makes the hand ready; a patient player mostly doesn\'t', () => {
  const { v, legal } = afterPon(31);
  expect(chis('salvatore', v, legal)).toBeGreaterThan(10);
  expect(chis('bianca', v, legal)).toBeGreaterThan(25);
  expect(chis('francesca', v, legal)).toBeLessThan(8);
});
test('after a set of a wind that is not theirs, nobody calls a run (it would leave no yaku)', () => {
  const { v, legal } = afterPon(30);   // North: not the round wind or seat 0's wind here
  for (const id of ['salvatore', 'bianca', 'lorenzo']) expect(chis(id, v, legal)).toBe(0);
});

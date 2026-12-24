import { decide } from '../../src/ai/basicBot';
import { lookaheadPick } from '../../src/ai/lookahead';
import { personalityById } from '../../src/ai/personality';
import { startRound, legalActions, applyAction, type Action, type RoundState } from '../../src/engine/round';
import { viewFor, type PlayerView } from '../../src/engine/view';
import { createRng } from '../../src/engine/rng';
import { WRC } from '../../src/engine/rules';
import { EAST, parseKinds, type Seat, type Tile } from '../../src/engine/tiles';

const rita = personalityById('rita');
const tiles = (s: string, base = 1000): Tile[] => parseKinds(s).map((kind, i) => ({ id: base + i, kind, red: false }));
const deal = (seed: number, dealer: Seat = 0) => startRound({ seed, dealer, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A', rules: WRC });

test('rita finds the better wait', () => {
  // 123m 456m 789m 234p plus 5s and 9s: either single tile is a ready wait. Every 5s is already seen, so only 9s can still win.
  const base = viewFor(deal(1), 0);
  const fives = tiles('555s', 3000).map(t => ({ tile: t, sideways: false, called: false, afterRiichi: false, tsumogiri: false }));
  const v: PlayerView = { ...base, hand: tiles('123m456m789m234p5s9s'), justDrew: null,
    players: base.players.map((p, i) => (i === 2 ? { ...p, discards: [...p.discards, ...fives] } : p)) };
  const cand = (s: string) => {
    const tile = v.hand.find(t => t.kind === parseKinds(s)[0])!;
    return { tile, action: { type: 'discard', tileId: tile.id, riichi: false } as Action, shanten: 0, accept: 3, danger: 0, value: 0 };
  };
  const out = lookaheadPick(v, [cand('9s'), cand('5s')], createRng(5), { samples: 40, depth: 8 });
  expect(out.pick.tile.kind).toBe(parseKinds('5s')[0]);
  expect(out.winShare).toBeGreaterThan(0);
  const legal = v.hand.map(t => ({ type: 'discard', tileId: t.id, riichi: false }) as Action);
  const d = decide(v, legal, rita, createRng(5));
  expect(v.hand.find(t => t.id === (d.action as { tileId: number }).tileId)!.kind).toBe(parseKinds('5s')[0]);
});

test('rita decides legally with an almost empty wall and with calls', () => {
  const base = viewFor(deal(2), 0);
  const v: PlayerView = { ...base, liveCount: 2, hand: tiles('234m67p55s9s'), justDrew: null,
    players: base.players.map((p, i) => (i === 0 ? { ...p, melds: [{ type: 'pon' as const, kinds: [31, 31, 31], open: true, from: 1 as Seat }, { type: 'chi' as const, kinds: [20, 21, 22], open: true, from: 3 as Seat }] } : p)) };
  const legal = v.hand.map(t => ({ type: 'discard', tileId: t.id, riichi: false }) as Action);
  const d = decide(v, legal, rita, createRng(1));
  expect(legal).toContainEqual(d.action);
});

/** Plays a few turns with ★★ bots so Rita faces real mid-hand positions. */
function midHand(seed: number): RoundState | null {
  let s = deal(seed, (seed % 4) as Seat);
  const lor = personalityById('lorenzo');
  const rng = createRng(seed);
  const stop = 6 + (seed % 12);
  for (let n = 0; n < 400 && !s.result; n++) {
    const seat: Seat = s.awaiting.kind === 'turn' ? s.awaiting.seat : (s.awaiting as { seats: Seat[] }).seats[0];
    if (seat === 0 && s.awaiting.kind === 'turn' && s.players[0].discards.length >= stop) return s;
    s = applyAction(s, seat, decide(viewFor(s, seat), legalActions(s, seat), lor, rng).action).state;
  }
  return null;
}

test('rita is fast enough', () => {
  const times: number[] = [];
  for (let seed = 1; times.length < 200 && seed < 2000; seed++) {
    const s = midHand(seed);
    if (!s) continue;
    const t0 = performance.now();
    const d = decide(viewFor(s, 0), legalActions(s, 0), rita, createRng(seed));
    times.push(performance.now() - t0);
    expect(legalActions(s, 0)).toContainEqual(d.action);
  }
  expect(times.length).toBe(200);
  times.sort((a, b) => a - b);
  console.log('rita median ms', times[100].toFixed(1), 'p90', times[180].toFixed(1));
  expect(times[100]).toBeLessThanOrEqual(30);
}, 120000);

test('rita uses only what she can see', () => {
  for (let seed = 3; seed < 40; seed += 7) {
    const s = midHand(seed);
    if (!s) continue;
    const other: RoundState = structuredClone(s);
    other.wall.live.reverse();
    expect(viewFor(other, 0)).toEqual(viewFor(s, 0));
    const a = decide(viewFor(s, 0), legalActions(s, 0), rita, createRng(9));
    const b = decide(viewFor(other, 0), legalActions(other, 0), rita, createRng(9));
    expect(b).toEqual(a);
  }
});

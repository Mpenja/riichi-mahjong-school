import { applyAction, legalActions, startRound, viewFor } from '../../src/engine/round';
import { WRC } from '../../src/engine/rules';
import { EAST, type Seat } from '../../src/engine/tiles';
import { computeHitTargets } from '../../src/render/hitTargets';
import { computeTableLayout } from '../../src/render/layout';

function midHand() {
  let s = startRound({ rules: WRC, seed: 9, dealer: 0 as Seat, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A' });
  for (let i = 0; i < 8 && !s.result; i++) {
    const seat: Seat = s.awaiting.kind === 'turn' ? s.awaiting.seat : (s.awaiting as { seats: Seat[] }).seats[0];
    const legal = legalActions(s, seat);
    s = applyAction(s, seat, legal.find(a => a.type === 'pass') ?? legal.find(a => a.type === 'discard')!).state;
  }
  return viewFor(s, 0);
}
const L = computeTableLayout(844, 390);
const kinds = (lvl: 'off' | 'standard' | 'everything') => {
  const t = computeHitTargets(midHand(), L, lvl);
  return { all: t, terms: new Set(t.flatMap(x => x.target.kind === 'term' ? [x.target.termId] : [])), tiles: t.filter(x => x.target.kind === 'tile').length, hand: t.filter(x => x.target.kind === 'handTile').length };
};

test('off: only hand tiles are targets', () => {
  const k = kinds('off');
  expect(k.hand).toBeGreaterThan(0);
  expect(k.all.length).toBe(k.hand);
});
test('standard: today\'s targets plus nothing tile-level', () => {
  const k = kinds('standard');
  expect(k.terms.has('seat_wind')).toBe(true);
  expect(k.terms.has('dora_indicator')).toBe(true);
  expect(k.tiles).toBe(0);
  expect(k.terms.has('wall')).toBe(false);
});
test('everything: adds pond tiles, wall, dice and opponent hands', () => {
  const k = kinds('everything');
  expect(k.tiles).toBeGreaterThanOrEqual(6); // the discards so far
  for (const id of ['wall', 'dice', 'tehai'] as const) expect(k.terms.has(id), id).toBe(true);
});

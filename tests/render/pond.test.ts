import { pondCells, claimHighlightRect } from '../../src/render/hitTargets';
import { computeTableLayout } from '../../src/render/layout';
import { startRound, applyAction, viewFor } from '../../src/engine/round';
import { WRC } from '../../src/engine/rules';
import { EAST } from '../../src/engine/tiles';

const L = computeTableLayout(844, 390);
const d = (sideways = false) => ({ sideways });

test('a riichi discard takes a sideways slot and pushes the rest of its row along', () => {
  const cells = pondCells(L, 0, [d(), d(), d(true), d(), d()]);
  const { w, h } = L.pondTile;
  expect([cells[2].w, cells[2].h]).toEqual([h, w]);          // lying on its side
  expect(cells[3].x).toBeCloseTo(cells[2].x + cells[2].w);    // next tile starts after it
  expect(cells[2].y + cells[2].h).toBeCloseTo(cells[1].y + cells[1].h); // same row baseline
});
test('rows still wrap after six tiles', () => {
  const cells = pondCells(L, 0, Array.from({ length: 8 }, () => d()));
  expect(cells[6].y).toBeCloseTo(cells[0].y + L.pondTile.h);
  expect(cells[6].x).toBeCloseTo(cells[0].x);
});
test('sideways tiles work for every seat', () => {
  for (const seat of [1, 2, 3]) {
    const cells = pondCells(L, seat, [d(), d(true), d()]);
    const upright = cells[0], side = cells[1];
    expect(side.w * side.h).toBeCloseTo(upright.w * upright.h);
    expect(side.w === upright.w && side.h === upright.h).toBe(false);
  }
});
test('the discard you can claim is located for highlighting', () => {
  let s = startRound({ rules: WRC, seed: 1, dealer: 1, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A',
    preset: { hands: ['55p11m99m11s99s234z', '5p1p19m19s1234567z', '234m345p678s22s46p'.replace('46p', '47p'), '678m678p234s789s6z'], live: '9p' } });
  s = applyAction(s, 1, { type: 'discard', tileId: s.players[1].hand.find(t => t.kind === 13)!.id }).state;
  expect(s.awaiting.kind).toBe('claims');
  const r = claimHighlightRect(viewFor(s, 0), L)!;
  const last = pondCells(L, 1, s.players[1].discards).at(-1)!;
  expect(r).toEqual(last);
  expect(claimHighlightRect(viewFor({ ...s, awaiting: { kind: 'turn', seat: 2 } }, 0), L)).toBeNull();
});

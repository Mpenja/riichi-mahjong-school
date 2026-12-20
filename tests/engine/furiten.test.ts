import { furitenState } from '../../src/engine/furiten';
const P = (o: Partial<Parameters<typeof furitenState>[0]>) => furitenState({ waits: [11, 14], ownDiscards: [], passedSinceOwnTurn: [], passedAfterRiichi: [], riichi: false, ...o });

test('own discard of a wait', () => {
  expect(P({ ownDiscards: [14] })).toEqual({ furiten: true, reason: 'own_discard', tile: 14 });
});
test('temporary after passing a winning tile', () => {
  expect(P({ passedSinceOwnTurn: [11] })).toEqual({ furiten: true, reason: 'temporary', tile: 11 });
});
test('permanent after riichi', () => {
  expect(P({ riichi: true, passedAfterRiichi: [11] })).toEqual({ furiten: true, reason: 'riichi_permanent', tile: 11 });
});
test('not furiten', () => {
  expect(P({ ownDiscards: [3] })).toEqual({ furiten: false, reason: null });
});

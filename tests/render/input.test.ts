import { InputGate } from '../../src/render/input';
import type { Action } from '../../src/engine/round';

const legal: Action[] = [{ type: 'discard', tileId: 10 }, { type: 'discard', tileId: 11 }, { type: 'discard', tileId: 11, riichi: true }, { type: 'tsumo' }];

test('resolves with the first valid tap', async () => {
  const g = new InputGate();
  const p = g.offer(legal);
  g.tap({ kind: 'handTile', tileId: 10 });
  await expect(p).resolves.toEqual({ type: 'discard', tileId: 10 });
});
test('a second tap before the next offer is ignored', async () => {
  const g = new InputGate();
  const p = g.offer(legal);
  g.tap({ kind: 'handTile', tileId: 10 });
  g.tap({ kind: 'handTile', tileId: 11 });
  await expect(p).resolves.toEqual({ type: 'discard', tileId: 10 });
  expect(g.pending).toBe(false);
});
test('taps that are not legal are ignored', async () => {
  const g = new InputGate();
  const p = g.offer(legal);
  g.tap({ kind: 'handTile', tileId: 99 });
  g.tap({ kind: 'action', action: { type: 'ron' } });
  expect(g.pending).toBe(true);
  g.tap({ kind: 'action', action: { type: 'tsumo' } });
  await expect(p).resolves.toEqual({ type: 'tsumo' });
});
test('with no pending offer (a bot turn), taps do nothing', () => {
  const g = new InputGate();
  expect(() => g.tap({ kind: 'handTile', tileId: 10 })).not.toThrow();
  expect(g.pending).toBe(false);
});
test('riichi mode turns a tile tap into a riichi discard, only for tiles that allow it', async () => {
  const g = new InputGate();
  const p = g.offer(legal);
  expect(g.riichiTiles()).toEqual([11]);
  g.armRiichi(true);
  g.tap({ kind: 'handTile', tileId: 10 });
  expect(g.pending).toBe(true);
  g.tap({ kind: 'handTile', tileId: 11 });
  await expect(p).resolves.toEqual({ type: 'discard', tileId: 11, riichi: true });
});
test('term taps never resolve an offer', () => {
  const g = new InputGate();
  g.offer(legal);
  g.tap({ kind: 'term', termId: 'dora' });
  expect(g.pending).toBe(true);
});

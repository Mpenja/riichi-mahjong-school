import { decide, tileDanger } from '../../src/ai/basicBot';
import { STAR1, personalityById } from '../../src/ai/personality';
import { startRound, legalActions, applyAction, viewFor, type RoundState } from '../../src/engine/round';
import { createRng } from '../../src/engine/rng';
import { WRC } from '../../src/engine/rules';
import { EAST, type Seat } from '../../src/engine/tiles';
import type { RoundPresetSpec } from '../../src/engine/preset';

const base = { seed: 3, dealer: 0 as Seat, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A' as const, rules: WRC };
const start = (preset: RoundPresetSpec) => startRound({ ...base, preset });
const enzo = personalityById('enzo');

test('the star-1 cast', () => {
  expect(STAR1.map(p => p.id)).toEqual(['enzo', 'martina', 'paolo', 'giulia']);
  expect(STAR1.every(p => p.stars === 1)).toBe(true);
});
test('always takes a legal tsumo', () => {
  const s = start({ hands: ['123m456p789s1122z', '19m19p19s1234567z', '2468m2468p2468s7z', '357m357p357s3456z'], live: '1z' });
  const d = decide(viewFor(s, 0), legalActions(s, 0), enzo, createRng(1));
  expect(d.action).toEqual({ type: 'tsumo' });
  expect(d.reason.length).toBeGreaterThan(0);
});
test('keeps the tenpai shape: discards 3z or 5z', () => {
  const s = start({ hands: ['123m456p789s1135z', '19m19p19s1234567z', '2468m2468p2468s6z', '357m357p357s4447z'], live: '1z' });
  const d = decide(viewFor(s, 0), legalActions(s, 0), enzo, createRng(1));
  expect(d.action.type).toBe('discard');
  const id = (d.action as { tileId: number }).tileId;
  const kind = s.players[0].hand.find(t => t.id === id)!.kind;
  expect([29, 31]).toContain(kind);
});
test('Giulia folds to a riichi with a genbutsu tile', () => {
  // seat 3 declares riichi discarding 9m; then Giulia (seat 0) draws and should throw 9m (genbutsu)
  let s: RoundState = startRound({ ...base, dealer: 3, preset: { hands: ['9m2m5m8m2p5p8p2s5s8s3z6z7z', '19p19s1234567z1m9p', '2468m2468p2468s6z', '123m456m234s5p11z9m'], live: '4p6s' } });
  const riichiAct = legalActions(s, 3).find(a => a.type === 'discard' && a.riichi && s.players[3].hand.find(t => t.id === a.tileId)!.kind === 8)!;
  s = applyAction(s, 3, riichiAct).state;
  while (s.awaiting.kind === 'claims') s = applyAction(s, s.awaiting.seats[0], { type: 'pass' }).state;
  expect(s.awaiting).toEqual({ kind: 'turn', seat: 0 });
  expect(tileDanger(viewFor(s, 0), 8)).toBe(0);
  const d = decide(viewFor(s, 0), legalActions(s, 0), personalityById('giulia'), createRng(1));
  const kind = s.players[0].hand.find(t => t.id === (d.action as { tileId: number }).tileId)!.kind;
  expect(kind).toBe(8);
});
test('decisions are always legal, with a reason', () => {
  for (let seed = 0; seed < 5; seed++) {
    const s = startRound({ ...base, seed });
    for (const p of STAR1) {
      const legal = legalActions(s, 0);
      const d = decide(viewFor(s, 0), legal, p, createRng(seed));
      expect(legal).toContainEqual(d.action);
      expect(d.reason).not.toBe('');
    }
  }
});

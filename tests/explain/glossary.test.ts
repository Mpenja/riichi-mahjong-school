import { GLOSSARY, fillBody } from '../../src/explain/glossary';
import { TERM_IDS } from '../../src/explain/terms';
import { YAKU_IDS } from '../../src/engine/yaku';
import { computeHitTargets } from '../../src/render/hitTargets';
import { computeTableLayout } from '../../src/render/layout';
import { startRound, legalActions, applyAction, viewFor } from '../../src/engine/round';
import { WRC } from '../../src/engine/rules';
import { EAST, type Seat } from '../../src/engine/tiles';

test('every term and yaku has all three names and a body', () => {
  for (const id of [...TERM_IDS, ...YAKU_IDS]) {
    const t = GLOSSARY[id];
    expect(t, id).toBeDefined();
    for (const f of ['kanji', 'romaji', 'english', 'body'] as const) expect(t[f], `${id}.${f}`).not.toBe('');
  }
});
test('tanyao', () => {
  expect(GLOSSARY.tanyao).toMatchObject({ kanji: '断幺九', romaji: 'Tanyao', english: 'All Simples' });
});
test('context fills the body', () => {
  expect(fillBody('seat_wind', { seat: 'East', dealerNote: "You're the dealer this hand." })).toContain("You're the dealer this hand.");
});
test('the table exposes a tap target for each explainable marker', () => {
  let s = startRound({ rules: WRC, seed: 1, dealer: 0, roundWind: EAST, roundNumber: 1, honba: 1, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A',
    preset: { hands: ['123456789m111z5p', '55p11m99m11s99s23z', '234m678m345s678s7z', '6m6p2s3s7s8s9s567z4m4p5s'], live: '1p' } });
  const riichi = legalActions(s, 0).find(a => a.type === 'discard' && a.riichi && s.players[0].hand.find(t => t.id === a.tileId)!.kind === 13)!;
  s = applyAction(s, 0, riichi).state;
  s = applyAction(s, 1, { type: 'pon' }).state;
  while (s.awaiting.kind === 'claims') s = applyAction(s, s.awaiting.seats[0], { type: 'pass' }).state;
  const ids = new Set(computeHitTargets(viewFor(s, 0), computeTableLayout(844, 390)).flatMap(t => t.target.kind === 'term' ? [t.target.termId] : []));
  for (const id of ['seat_wind', 'dora_indicator', 'dead_wall', 'honba', 'riichi_stick', 'wall_count', 'sideways_discard', 'called_set', 'round_wind'])
    expect(ids.has(id as never), id).toBe(true);
  void (0 as Seat);
});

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

import { NEW_TERM_IDS, renderBody, linkedTerms } from '../../src/explain/glossary';
import { tileCard } from '../../src/explain/tileCards';
import { YAKU_VALUE, valueLine } from '../../src/explain/yakuValue';
import { cardsMarkdown } from '../../src/explain/review';
import { readFileSync, writeFileSync } from 'node:fs';

const sentences = (s: string) => s.replace(/\{\w+\}/g, '').split(/(?<=[.!?])\s+/).filter(x => x.trim()).length;

test('every TermId has kanji, romaji, english and a body of at most three sentences', () => {
  expect(NEW_TERM_IDS.length).toBeGreaterThanOrEqual(42);
  for (const id of [...TERM_IDS, ...YAKU_IDS]) {
    const t = GLOSSARY[id];
    expect(t, id).toBeDefined();
    expect(sentences(t.body), `${id}: ${t.body}`).toBeLessThanOrEqual(3);
  }
  expect(TERM_IDS).toEqual(expect.arrayContaining([...NEW_TERM_IDS]));
});

test('every [[link]] names a real TermId', () => {
  const known = new Set<string>([...TERM_IDS, ...YAKU_IDS]);
  for (const id of [...TERM_IDS, ...YAKU_IDS]) for (const l of linkedTerms(GLOSSARY[id].body)) expect(known.has(l), `${id} links ${l}`).toBe(true);
  const html = renderBody('yaku_nashi').html;
  expect(html).toContain('class="term-link"');
  expect(html).not.toContain('[[');
});

test('tileCard covers all 34 kinds with three names', () => {
  for (let k = 0; k < 34; k++) {
    const c = tileCard(k);
    expect(c.kanji && c.romaji && c.english && c.body).toBeTruthy();
    expect(sentences(c.body)).toBeLessThanOrEqual(3);
  }
  expect(tileCard(9).english).toBe('1 dot');
});

test('yaku cards show their value both ways', () => {
  for (const id of YAKU_IDS) expect(YAKU_VALUE[id], id).toBeDefined();
  expect(valueLine('honitsu')).toBe('Closed 3 han · Open 2 han');
  expect(valueLine('pinfu')).toBe('Closed only · 1 han');
  expect(valueLine('daisangen')).toBe('Yakuman');
});

test('the yaku cards and the new cards teach the open/closed difference', () => {
  expect(GLOSSARY.kuisagari.body).toMatch(/one han less/i);
  expect(GLOSSARY.menzen_only.body).toMatch(/riichi/i);
  expect(GLOSSARY.yaku.body).toMatch(/poker/i);
});

test('docs/teaching/term-cards.md is up to date', () => {
  const path = 'docs/teaching/term-cards.md';
  if (process.env.UPDATE_DOCS) writeFileSync(path, cardsMarkdown());
  expect(readFileSync(path, 'utf8')).toBe(cardsMarkdown());
});

test('cards that are easy to misread say the whole story (WRC 2022 rules, 11.5)', () => {
  expect(GLOSSARY.suukantsu.body).toMatch(/pair/);
  expect(GLOSSARY.shousangen.body).toMatch(/4 han/);
  expect(GLOSSARY.kokushi_13.body).toMatch(/all thirteen/);
  expect(GLOSSARY.kokushi.body).toMatch(/only one tile/i);
});

test('lessons 7-12 have their cards', () => {
  expect(GLOSSARY.kabe.kanji).toBe('壁');
  expect(GLOSSARY.doujun_furiten.kanji).toBe('同巡振聴');
  expect(GLOSSARY.furiten.lessonId).toBe('9');
  expect(GLOSSARY.genbutsu.lessonId).toBe('10');
  expect(GLOSSARY.uma.lessonId).toBe('12');
});
test('kabe and temporary furiten cards are accurate', () => {
  expect(GLOSSARY.kabe.body).not.toMatch(/8-9/);
  expect(GLOSSARY.doujun_furiten.body).toMatch(/riichi/);
});

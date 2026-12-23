import { readFileSync, writeFileSync } from 'node:fs';
import { fuSheet, fuSheetMarkdown } from '../../src/explain/fuSheet';
import { exampleContext } from '../../src/explain/yakuExamples';
import { scoreHand } from '../../src/engine/score';
import { WRC, CLASSIC, type Ruleset } from '../../src/engine/rules';
import { HOUSE_DEFAULT } from '../../src/app/settings';

test('sections come in the approved order', () => {
  expect(fuSheet(HOUSE_DEFAULT).map(s => s.title)).toEqual(['What fu is', 'When fu doesn\'t matter', 'The start', 'Sets', 'Pair and wait', 'Round up', 'Special cases']);
});
test('rule-dependent lines', () => {
  const pair = (r: Ruleset) => fuSheet(r).flatMap(s => s.rows).find(x => x.id === 'pair')!.text;
  expect(pair(HOUSE_DEFAULT)).toMatch(/both your seat wind and the round wind: 2 fu/);
  expect(pair(CLASSIC)).toMatch(/both your seat wind and the round wind: 4 fu/);
  const noMatter = (r: Ruleset) => fuSheet(r)[1].rows.map(x => x.text).join(' ');
  expect(noMatter(HOUSE_DEFAULT)).toMatch(/4 han 30 fu and 3 han 60 fu/);
  expect(noMatter(CLASSIC)).not.toMatch(/4 han 30 fu/);
});
test('set values match the engine', () => {
  const sets = fuSheet(WRC).find(s => s.title === 'Sets')!.rows;
  expect(sets.find(r => r.id === 'triplet')!.value).toBe('2 · 4 open, 4 · 8 concealed');
  expect(sets.find(r => r.id === 'kan')!.value).toBe('8 · 16 open, 16 · 32 concealed');
});
const PIECE: Record<string, string> = { closed_ron: 'closed_ron', tsumo: 'tsumo', triplet: 'meld', kan: 'meld', pair: 'pair', wait: 'wait', chiitoitsu: 'chiitoitsu', open_no_fu: 'open_pinfu' };
test('every example hand scores and shows its row\'s fu piece', () => {
  for (const r of fuSheet(WRC).flatMap(s => s.rows)) if (r.example) {
    const s = scoreHand(exampleContext(r.example, WRC));
    expect(s, r.id).not.toBeNull();
    if (PIECE[r.id]) expect(s!.fuParts.map(p => p.id), r.id).toContain(PIECE[r.id]);
    if (r.id === 'pinfu_tsumo') expect(s!.fu).toBe(20);
  }
});
test('docs/teaching/scoring.md is up to date', () => {
  const path = 'docs/teaching/scoring.md';
  if (process.env.UPDATE_DOCS) writeFileSync(path, fuSheetMarkdown());
  expect(readFileSync(path, 'utf8')).toBe(fuSheetMarkdown());
});

test('follow-up 5: every example hand still scores with open tanyao off', () => {
  const noKuitan = { ...HOUSE_DEFAULT, kuitan: false };
  for (const r of fuSheet(noKuitan).flatMap(s => s.rows)) if (r.example) expect(scoreHand(exampleContext(r.example, noKuitan)), r.id).not.toBeNull();
});

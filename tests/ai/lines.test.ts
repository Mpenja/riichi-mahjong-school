import { readFileSync, writeFileSync } from 'node:fs';
import { LINES, pickLine, castLinesMarkdown } from '../../src/ai/lines';
import { CAST } from '../../src/ai/personality';

test('every character has three lines per event, each short enough for a bubble', () => {
  expect(Object.keys(LINES).sort()).toEqual(CAST.map(c => c.id).sort());
  for (const id of Object.keys(LINES)) for (const e of ['riichi', 'win', 'dealtIn'] as const) {
    expect(LINES[id][e]).toHaveLength(3);
    expect(new Set(LINES[id][e]).size).toBe(3);
    for (const l of LINES[id][e]) { expect(l.length).toBeGreaterThan(2); expect(l.length).toBeLessThanOrEqual(60); }
  }
});
test('pickLine is one of that character\'s lines and follows the seed', () => {
  expect(LINES.rita.win).toContain(pickLine('rita', 'win', 7));
  expect(pickLine('rita', 'win', 7)).toBe(pickLine('rita', 'win', 7));
  expect(new Set([0, 1, 2].map(s => pickLine('enzo', 'riichi', s))).size).toBe(3);
  expect(LINES.enzo.riichi).toContain(pickLine('enzo', 'riichi', -5));
});
test('docs/teaching/cast-lines.md is up to date', () => {
  const path = 'docs/teaching/cast-lines.md';
  if (process.env.UPDATE_DOCS) writeFileSync(path, castLinesMarkdown());
  expect(readFileSync(path, 'utf8')).toBe(castLinesMarkdown());
});

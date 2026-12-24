import { CLASSIC, WRC, validateRuleset, type Ruleset } from '../../src/engine/rules';
import { HOUSE_DEFAULT, RULE_FIELDS, cleanName, normalizeOptions, parseRulesCode, rulesCode, rulesFor } from '../../src/app/settings';

test('with nothing chosen yet, House Rules are the default, and the name is "You"', () => {
  const o = normalizeOptions({ backs: { A: '#112233' } });
  expect(o.playerName).toBe('You');
  expect(o.rulesetId).toBe('house');
  expect(o.backs.A).toBe('#112233');
  expect(rulesFor(o)).toEqual(HOUSE_DEFAULT);
  expect(rulesFor(o).name).toBe('House Rules');
});

test('House Rules are a fixed set; edits live in Custom and never change House Rules', () => {
  const o = normalizeOptions({ rulesetId: 'house', custom: { ...WRC, kuitan: false } });
  expect(rulesFor(o)).toEqual(HOUSE_DEFAULT);
  const c = normalizeOptions({ rulesetId: 'custom', custom: { ...WRC, tableFlip: true } });
  expect(c.rulesetId).toBe('custom');
  expect(rulesFor(c).tableFlip).toBe(true);
  expect(rulesFor(c).id).toBe('custom');
  expect(rulesFor(c).name).toBe('Custom');
});

test('Custom rules start out as a copy of House Rules', () => {
  const r = rulesFor(normalizeOptions({ rulesetId: 'custom' }));
  expect({ ...r, id: 'house', name: 'House Rules' }).toEqual(HOUSE_DEFAULT);
});

test('choosing WRC still gives WRC', () => {
  expect(rulesFor(normalizeOptions({ rulesetId: 'wrc' }))).toEqual(WRC);
});

test('a rules code copied from the editor reads back as the same rules', () => {
  const r = { ...CLASSIC, tableFlip: true, redFives: { m: 1, p: 2, s: 1 }, id: 'custom', name: 'Custom' };
  const code = rulesCode(r);
  expect(code.length).toBeLessThan(400);
  expect(parseRulesCode(code)).toEqual(rulesFor(normalizeOptions({ rulesetId: 'custom', custom: r })));
  expect(parseRulesCode('not a code')).toBeNull();
});

test('player names are trimmed, kept short, and never blank', () => {
  expect(cleanName('  Ada   Lovelace ')).toBe('Ada Lovelace');
  expect(cleanName('')).toBe('You');
  expect(cleanName('   ')).toBe('You');
  expect(cleanName('A'.repeat(40))).toHaveLength(16);
  expect(cleanName('<b>Bo</b>')).toBe('<b>Bo</b>'); // stored as typed; escaped wherever shown
});

test('the ruleset picker gives WRC, Classic, or the saved Custom rules', () => {
  expect(rulesFor(normalizeOptions({ rulesetId: 'classic' }))).toEqual(CLASSIC);
  const custom = { ...WRC, redFives: { m: 1, p: 2, s: 1 }, tableFlip: true };
  const r = rulesFor(normalizeOptions({ rulesetId: 'custom', custom }));
  expect(r.redFives).toEqual({ m: 1, p: 2, s: 1 });
  expect(r.tableFlip).toBe(true);
  expect(r.id).toBe('custom');
});

test('broken custom rules fall back to WRC values rather than starting a game that cannot work', () => {
  const r = rulesFor(normalizeOptions({ rulesetId: 'custom', custom: { ...WRC, uma: [50, 5, -5, -15], startingPoints: -3 } }));
  expect(validateRuleset(r)).toEqual([]);
  expect(r.uma).toEqual(WRC.uma);
  expect(r.startingPoints).toBe(WRC.startingPoints);
});

test('every rule in the engine has a control in the custom editor', () => {
  const covered = new Set(RULE_FIELDS.flatMap(f => f.covers));
  const all = Object.keys(WRC).filter(k => k !== 'id' && k !== 'name');
  expect(all.filter(k => !covered.has(k as keyof Ruleset))).toEqual([]);
});

test('each editor control reads back what it writes, and every choice keeps the rules valid', () => {
  for (const f of RULE_FIELDS) {
    for (const base of [WRC, CLASSIC]) expect(f.set(base, f.get(base))).toEqual(base);
    for (const c of f.choices) {
      const r = f.set(WRC, c.value);
      expect(f.get(r)).toBe(c.value);
      expect(validateRuleset(r)).toEqual([]);
    }
    expect(f.help.length).toBeGreaterThan(10);
  }
});

test('House Rules out of the box are the group\'s own rules', () => {
  const code = 'RMS1:{"endOnBust":true,"redFives":{"m":1,"p":1,"s":2},"multipleRon":"multiple","abortiveDraws":true,"agariYame":true}';
  expect({ ...parseRulesCode(code)!, id: 'house', name: 'House Rules' }).toEqual(HOUSE_DEFAULT);
  expect(rulesCode(HOUSE_DEFAULT)).toBe(code);
});

import { migrateStored } from '../../src/app/settings';
test('options saved by earlier test versions switch to House Rules once, keeping the name, colors and custom rules', () => {
  const old = { playerName: 'Gina', backs: { A: '#112233', B: '#445566' }, rulesetId: 'custom', custom: { ...WRC, kuitan: false } };
  const o = normalizeOptions(migrateStored(old));
  expect(o.rulesetId).toBe('house');
  expect(o.playerName).toBe('Gina');
  expect(o.backs).toEqual({ A: '#112233', B: '#445566' });
  expect(o.custom.kuitan).toBe(false);
  // a choice made after this update is kept
  expect(normalizeOptions(migrateStored({ ...old, v: 2 })).rulesetId).toBe('custom');
});

test('teaching options default to coach on, hints on, standard cards', () => {
  const o = normalizeOptions({});
  expect([o.coach, o.hints, o.termCards]).toEqual([true, true, 'standard']);
});
test('bad stored teaching values fall back to defaults', () => {
  const o = normalizeOptions({ coach: 'yes', hints: 0, termCards: 'lots' });
  expect([o.coach, o.hints, o.termCards]).toEqual([true, true, 'standard']);
  const p = normalizeOptions({ coach: false, hints: false, termCards: 'everything' });
  expect([p.coach, p.hints, p.termCards]).toEqual([false, false, 'everything']);
});
test('migrateStored keeps the teaching fields', () => {
  const o = normalizeOptions(migrateStored({ coach: false, termCards: 'off' }));
  expect([o.coach, o.termCards]).toEqual([false, 'off']);
});
test('old options get the safe-tile helper "With hints"', async () => {
  const { normalizeOptions } = await import('../../src/app/settings');
  expect(normalizeOptions({}).safetyHelper).toBe('hints');
  expect(normalizeOptions({ safetyHelper: 'always' }).safetyHelper).toBe('always');
  expect(normalizeOptions({ safetyHelper: 'nonsense' }).safetyHelper).toBe('hints');
});

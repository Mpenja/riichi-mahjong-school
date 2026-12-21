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

test('rules saved as "custom" before the rename come back as House Rules, values intact', () => {
  const o = normalizeOptions({ rulesetId: 'custom', custom: { ...WRC, tableFlip: true } });
  expect(o.rulesetId).toBe('house');
  expect(rulesFor(o).tableFlip).toBe(true);
});

test('choosing WRC still gives WRC', () => {
  expect(rulesFor(normalizeOptions({ rulesetId: 'wrc' }))).toEqual(WRC);
});

test('a rules code copied from the editor reads back as the same rules', () => {
  const r = { ...CLASSIC, tableFlip: true, redFives: { m: 1, p: 2, s: 1 }, id: 'house', name: 'House Rules' };
  const code = rulesCode(r);
  expect(code.length).toBeLessThan(400);
  expect(parseRulesCode(code)).toEqual(rulesFor(normalizeOptions({ rulesetId: 'house', custom: r })));
  expect(parseRulesCode('not a code')).toBeNull();
});

test('player names are trimmed, kept short, and never blank', () => {
  expect(cleanName('  Ada   Lovelace ')).toBe('Ada Lovelace');
  expect(cleanName('')).toBe('You');
  expect(cleanName('   ')).toBe('You');
  expect(cleanName('A'.repeat(40))).toHaveLength(16);
  expect(cleanName('<b>Bo</b>')).toBe('<b>Bo</b>'); // stored as typed; escaped wherever shown
});

test('the ruleset picker gives WRC, Classic, or the saved House Rules', () => {
  expect(rulesFor(normalizeOptions({ rulesetId: 'classic' }))).toEqual(CLASSIC);
  const custom = { ...WRC, redFives: { m: 1, p: 2, s: 1 }, tableFlip: true };
  const r = rulesFor(normalizeOptions({ rulesetId: 'house', custom }));
  expect(r.redFives).toEqual({ m: 1, p: 2, s: 1 });
  expect(r.tableFlip).toBe(true);
  expect(r.id).toBe('house');
});

test('broken custom rules fall back to WRC values rather than starting a game that cannot work', () => {
  const r = rulesFor(normalizeOptions({ rulesetId: 'house', custom: { ...WRC, uma: [50, 5, -5, -15], startingPoints: -3 } }));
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

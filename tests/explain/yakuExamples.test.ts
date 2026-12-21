import { WRC, type Ruleset } from '../../src/engine/rules';
import { scoreHand } from '../../src/engine/score';
import { YAKU_IDS } from '../../src/engine/yaku';
import { HOUSE_DEFAULT } from '../../src/app/settings';
import { COMMON_YAKU, OPEN_EXAMPLES, YAKU_EXAMPLES, exampleContext, yakuGroups } from '../../src/explain/yakuExamples';
import { YAKU_VALUE } from '../../src/explain/yakuValue';

const scored = (e: typeof YAKU_EXAMPLES[number], rules: Ruleset = WRC) => scoreHand(exampleContext(e, rules));

test('every yaku has an example', () => {
  expect(YAKU_EXAMPLES.map(e => e.yaku).sort()).toEqual([...YAKU_IDS].sort());
});

test('every example scores its yaku with the engine', () => {
  for (const e of YAKU_EXAMPLES) {
    const s = scored(e, { ...WRC, doubleYakuman: true });
    expect(s, e.yaku).not.toBeNull();
    expect(s!.yaku.map(y => y.id), e.yaku).toContain(e.yaku);
  }
});

test('YAKU_VALUE matches the engine, closed and open', () => {
  for (const e of [...YAKU_EXAMPLES, ...OPEN_EXAMPLES]) {
    const v = YAKU_VALUE[e.yaku];
    const open = (e.melds ?? []).some(m => !m.startsWith('ankan'));
    const want = open ? v.open : v.closed;
    if (typeof want !== 'number') continue;
    const hit = scored(e)!.yaku.find(y => y.id === e.yaku)!;
    expect(hit.han, `${e.yaku} ${open ? 'open' : 'closed'}`).toBe(want);
  }
  expect(OPEN_EXAMPLES.map(e => e.yaku)).toEqual(expect.arrayContaining(['tanyao', 'chanta', 'ittsu', 'sanshoku', 'honitsu', 'junchan', 'chinitsu']));
});

test('common filter shows exactly COMMON_YAKU', () => {
  const rows = yakuGroups(WRC, true).flatMap(g => g.rows.map(r => r.id));
  expect(rows.sort()).toEqual([...COMMON_YAKU].sort());
  expect(COMMON_YAKU).toEqual(expect.arrayContaining(['riichi', 'menzen_tsumo', 'pinfu', 'tanyao', 'iipeikou', 'chiitoitsu', 'toitoi', 'sanshoku', 'ittsu', 'honitsu', 'chanta', 'yakuhai_haku']));
});

test('groups follow the ruleset (kuitan off marks tanyao closed only)', () => {
  const row = (rules: Ruleset, id: string) => yakuGroups(rules, false).flatMap(g => g.rows).find(r => r.id === id);
  expect(row(HOUSE_DEFAULT, 'tanyao')!.value).toBe('1 han');
  expect(row({ ...WRC, kuitan: false }, 'tanyao')!.value).toBe('Closed only · 1 han');
  expect(row({ ...WRC, renhou: 'off' }, 'renhou')).toBeUndefined();
  expect(yakuGroups({ ...WRC, renhou: 'yakuman' }, false).find(g => g.title === 'Yakuman')!.rows.some(r => r.id === 'renhou')).toBe(true);
  expect(row({ ...WRC, doubleYakuman: true }, 'kokushi_13')!.value).toMatch(/Double yakuman/);
  expect(row(WRC, 'kokushi_13')!.value).not.toMatch(/Double/);
  expect(yakuGroups(WRC, false).map(g => g.title)).toEqual(['1 han', '2 han', '3 han', '6 han', 'Mangan', 'Yakuman']);
});

test('little three dragons shows the two yakuhai that always come with it', () => {
  const row = yakuGroups(WRC, false).flatMap(g => g.rows).find(r => r.id === 'shousangen')!;
  expect(row.value).toBe('2 han + 2 yakuhai = 4 han');
  const s = scoreHand(exampleContext(YAKU_EXAMPLES.find(e => e.yaku === 'shousangen')!, WRC))!;
  expect(s.yaku.filter(y => y.id.startsWith('yakuhai_')).reduce((a, y) => a + y.han, 0)).toBe(2);
});

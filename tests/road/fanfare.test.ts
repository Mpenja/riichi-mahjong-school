import { fanfareFor } from '../../src/road/fanfare';
import type { HandScore } from '../../src/engine/score';

const sc = (o: Partial<HandScore>): HandScore => ({ yaku: [], dora: 0, ura: 0, red: 0, han: 5, fu: 30, fuParts: [], limit: 'mangan', yakumanCount: 0, ...o }) as HandScore;

test('mangan first time only', () => {
  const f = fanfareFor(sc({ han: 5, limit: 'mangan' }), true)!;
  expect(f.tier).toBe('mangan');
  expect(f.title).toBe('MANGAN!');
  expect(f.line1).toBe('5 han. Look at you, scoring like a grown-up.');
  expect(f.line2).toBe('First mangan! The big leagues start here.');
  expect(f.seals).toEqual(['満貫']);
  expect(fanfareFor(sc({ han: 5, limit: 'mangan' }), false)).toBeNull();
  expect(fanfareFor(sc({ han: 3, limit: null }), true)).toBeNull();
});
test('haneman, baiman and sanbaiman copy', () => {
  expect(fanfareFor(sc({ han: 7, limit: 'haneman' }), true)).toMatchObject({ title: '7 HAN HANEMAN!!!', line1: 'Che flexino qua!', line2: 'First haneman! Somebody fetch a bigger wallet.', seals: ['跳満'] });
  expect(fanfareFor(sc({ han: 8, limit: 'baiman' }), true)).toMatchObject({ title: '8 HAN BAIMAN!!!', line1: "You're out here making Big Boy hands.", seals: ['倍', '満'] });
  expect(fanfareFor(sc({ han: 12, limit: 'sanbaiman' }), true)).toMatchObject({ title: '12 HAN SANBAIMAN!!!', line1: 'TRIPLE MANGAN. An absolute unit of a hand.', seals: ['三', '倍', '満'] });
});
test('yonbaiman uses the sanbaiman card', () => {
  expect(fanfareFor(sc({ han: 14, limit: 'yonbaiman' }), true)).toMatchObject({ tier: 'sanbaiman', title: '14 HAN YONBAIMAN!!!' });
});
test('yakuman every time', () => {
  const f = fanfareFor(sc({ han: 13, limit: 'yakuman', yakumanCount: 1, yaku: [{ id: 'kokushi', han: 0, yakuman: 1 }] }), false)!;
  expect(f.tier).toBe('yakuman');
  expect(f.yakuman).toEqual([{ kanji: '国士無双', english: 'Thirteen Orphans' }]);
  expect(f.counted).toBeFalsy();
});
test('double yakuman names both', () => {
  const f = fanfareFor(sc({ limit: 'yakuman', yakumanCount: 2, yaku: [{ id: 'tsuuiisou', han: 0, yakuman: 1 }, { id: 'daisangen', han: 0, yakuman: 1 }] }), false)!;
  expect(f.yakuman!.map(y => y.english)).toHaveLength(2);
});
test('counted yakuman', () => {
  const f = fanfareFor(sc({ han: 14, limit: 'yakuman', yakumanCount: 0, yaku: [{ id: 'riichi', han: 1, yakuman: 0 }] }), false)!;
  expect(f).toMatchObject({ tier: 'yakuman', counted: true, line1: 'Counted yakuman · 14 han' });
});

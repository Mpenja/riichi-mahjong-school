import { parseKinds, parseTiles, doraFromIndicator, termForTile, toCounts, suitOf, rankOf, isHonor, isTerminalOrHonor } from '../../src/engine/tiles';

test('parseKinds', () => {
  expect(parseKinds('19m19p19s1234567z')).toEqual([0,8,9,17,18,26,27,28,29,30,31,32,33]);
});
test('red five', () => {
  const t = parseTiles('0p');
  expect(t[0].kind).toBe(13); expect(t[0].red).toBe(true);
});
test('parseTiles assigns distinct ids within a kind', () => {
  const t = parseTiles('555m');
  expect(new Set(t.map(x => x.id)).size).toBe(3);
  expect(t.every(x => Math.floor(x.id / 4) === 4)).toBe(true);
});
test('dora wraps', () => {
  expect(doraFromIndicator(8)).toBe(0);
  expect(doraFromIndicator(30)).toBe(27);
  expect(doraFromIndicator(33)).toBe(31);
  expect(doraFromIndicator(15)).toBe(16);
});
test('tile names', () => {
  expect(termForTile(9)).toMatchObject({ romaji: 'ii-pin', english: '1 dot' });
  expect(termForTile(27)).toMatchObject({ kanji: '東', romaji: 'ton', english: 'East wind' });
});
test('helpers', () => {
  expect(toCounts([0,0,33])[0]).toBe(2);
  expect(suitOf(20)).toBe('s'); expect(rankOf(20)).toBe(3);
  expect(isHonor(27)).toBe(true); expect(isTerminalOrHonor(8)).toBe(true); expect(isTerminalOrHonor(4)).toBe(false);
});

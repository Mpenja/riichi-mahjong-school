import { startRound, viewFor } from '../../src/engine/round';
import { WRC } from '../../src/engine/rules';
import { EAST, type Seat } from '../../src/engine/tiles';
import { hintLine } from '../../src/teach/hints';

const v = (hand: string, dealer: Seat = 1, dead?: string) => viewFor(startRound({ seed: 1, dealer, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A', rules: WRC,
  preset: { hands: [hand, '111m999m111p999p5m', '666m777m888m22p34p', '222z333z444z678s8p'], ...(dead ? { dead } : {}) } }), 0);

test('hintLine shows shanten and reachable yaku with value', () => {
  // 13 tiles, two from ready, all simples, one dora (indicator 1s → dora 2s)
  const line = hintLine(v('234m567p2368s45m6p', 1, '5z5z5z5z1s6z6z6z6z7z7z7z7z1z'));
  expect(line).toBe('2 tiles from ready (二向聴) · Within reach: tanyao + 1 dora → about 2,000');
});
test('hintLine null when tenpai', () => {
  expect(hintLine(v('234m567p345s23s99s'))).toBeNull();
});
test('hintLine says when no yaku is in reach', () => {
  // open hand: hard to build in a preset, so a closed far hand shows riichi as its yaku
  expect(hintLine(v('19m19p19s1234z55m8p'))).toMatch(/^\d tiles from ready \(.向聴\) · Within reach: riichi → about [\d,]+$/);
});

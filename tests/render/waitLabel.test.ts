import { waitLabel } from '../../src/render/hud';

test('a winning tile the hand has no yaku for is marked, not counted as a way to win (owner: the 9 showed as an option)', () => {
  expect(waitLabel({ remaining: 4, ron: null, tsumo: null }, false)).toEqual({ text: 'no yaku', usable: false });
  // closed hand: no yaku on a discard, but menzen tsumo makes a self-drawn win count
  expect(waitLabel({ remaining: 4, ron: null, tsumo: 1500 }, false)).toEqual({ text: '4 left · tsumo only', usable: true });
  expect(waitLabel({ remaining: 3, ron: 3900, tsumo: 4000 }, false)).toEqual({ text: '3 left', usable: true });
  expect(waitLabel({ remaining: 0, ron: 3900, tsumo: 4000 }, false)).toEqual({ text: '0 left', usable: false });
  // furiten: ron is out anyway, so it isn't singled out per tile
  expect(waitLabel({ remaining: 2, ron: null, tsumo: 2000 }, true)).toEqual({ text: '2 left', usable: true });
});

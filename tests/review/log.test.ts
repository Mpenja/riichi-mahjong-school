import { playLoggedHand } from '../../src/review/log';
import { newGame } from '../../src/engine/game';
import { WRC } from '../../src/engine/rules';
import { applyAction } from '../../src/engine/round';
import { createRng } from '../../src/engine/rng';
import type { Seat } from '../../src/engine/tiles';

const ids = ['enzo', 'enzo', 'enzo', 'enzo'];
const game = (seed: number) => newGame(WRC, seed, [0, 1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: 'enzo' })));

test('a logged hand: each step is its action applied to the state before it; bots give reasons; it ends with a result', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const log = playLoggedHand(game(seed).round, ids, createRng(seed), ['You', 'A', 'B', 'C']);
    expect(log.steps.length).toBeGreaterThan(4);
    expect(log.steps[0].before).toBe(log.start);
    for (const [i, s] of log.steps.entries()) {
      expect(applyAction(s.before, s.seat, s.action).state).toEqual(s.after);
      if (i) expect(s.before).toBe(log.steps[i - 1].after);
      expect(s.reason).toBeTruthy();
    }
    expect(log.steps.at(-1)!.after.result).toBeTruthy();
  }
});

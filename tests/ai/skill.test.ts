import { decide } from '../../src/ai/basicBot';
import { personalityById, type Personality } from '../../src/ai/personality';
import { startRound, legalActions, viewFor } from '../../src/engine/round';
import { createRng } from '../../src/engine/rng';
import { WRC } from '../../src/engine/rules';
import { EAST, type Seat } from '../../src/engine/tiles';

const HABIT = /pairs; they feel strong|like keeping|tiles I like/;
const withNoise = (p: Personality, habitNoise: number): Personality => ({ ...p, skill: { ...p.skill, habitNoise } });
const deal = (seed: number) => startRound({ seed, dealer: 0 as Seat, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A', rules: WRC });

test('a beginner habit says so', () => {
  const paolo = personalityById('paolo');
  let found = 0;
  for (let seed = 1; seed <= 200 && found < 5; seed++) {
    const s = deal(seed), v = viewFor(s, 0), legal = legalActions(s, 0);
    const habit = decide(v, legal, withNoise(paolo, 1), createRng(1));
    const plain = decide(v, legal, withNoise(paolo, 0), createRng(1));
    if (JSON.stringify(habit.action) === JSON.stringify(plain.action)) continue;
    found++;
    expect(habit.reason, `seed ${seed}`).toMatch(HABIT);
  }
  expect(found).toBeGreaterThanOrEqual(5);
});
test('an efficient discard never claims to be a habit', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const s = deal(seed);
    expect(decide(viewFor(s, 0), legalActions(s, 0), withNoise(personalityById('paolo'), 0), createRng(1)).reason).not.toMatch(HABIT);
  }
});

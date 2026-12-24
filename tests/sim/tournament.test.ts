import { runTournament } from '../../src/sim/tournament';

const T = { tables: [['enzo', 'martina', 'paolo', 'giulia']], gamesPerTable: 4, seed: 7 };

test('same seed, same stats', () => {
  expect(runTournament(T)).toEqual(runTournament(T));
}, 60000);
test('placements and counts add up', () => {
  const s = runTournament(T);
  const ids = ['enzo', 'martina', 'paolo', 'giulia'];
  for (const id of ids) {
    expect(s[id].games).toBe(4);
    expect(s[id].winRate).toBeGreaterThanOrEqual(0); expect(s[id].winRate).toBeLessThanOrEqual(1);
    expect(s[id].dealInRate).toBeGreaterThanOrEqual(0); expect(s[id].dealInRate).toBeLessThanOrEqual(1);
    expect(s[id].readyBy9Rate).toBeGreaterThanOrEqual(s[id].earlyTenpaiRate); expect(s[id].readyBy9Rate).toBeLessThanOrEqual(1);
    expect(s[id].avgWinTurn).toBeGreaterThanOrEqual(0); expect(s[id].avgWinTurn).toBeLessThan(25);
  }
  // 1+2+3+4 per game, less when WRC's tie rule lets equal scores share a place (e.g. 1, 2, 2, 4).
  const sum = ids.reduce((t, id) => t + s[id].avgPlacement, 0);
  expect(sum).toBeLessThanOrEqual(10 + 1e-9);
  expect(sum).toBeGreaterThan(9);
}, 60000);
test('seats rotate', () => {
  const s = runTournament(T);
  for (const id of ['enzo', 'martina', 'paolo', 'giulia']) expect([...s[id].seatsPlayed].sort()).toEqual([0, 1, 2, 3]);
}, 60000);

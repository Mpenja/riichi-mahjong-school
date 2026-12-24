import { runTournament, type CharStats } from '../../src/sim/tournament';

const mean = (s: Record<string, CharStats>, ids: string[], k: keyof CharStats) => ids.reduce((t, id) => t + (s[id][k] as number), 0) / ids.length;
const S1 = ['enzo', 'martina', 'paolo', 'giulia'], S2 = ['lorenzo', 'bianca', 'parigi', 'francesca'];
const S3 = ['gianluigi', 'eleonora', 'salvatore'];

test('★ are ready early far less often than ★★, defend worse, and place worse', () => {
  const tables = [[S1[0], S2[0], S1[1], S2[1]], [S1[2], S2[2], S1[3], S2[3]], [S1[0], S2[3], S1[2], S2[1]], [S1[1], S2[0], S1[3], S2[2]]];
  const s = runTournament({ tables, gamesPerTable: 12, seed: 11 });
  console.log('T3', JSON.stringify(Object.fromEntries([...S1, ...S2].map(id => [id, { p: +s[id].avgPlacement.toFixed(2), t: +s[id].avgFirstTenpai.toFixed(1), d: +s[id].dealInRate.toFixed(3), e: +s[id].earlyTenpaiRate.toFixed(3) }]))));
  expect(mean(s, S1, 'earlyTenpaiRate')).toBeLessThanOrEqual(0.6 * mean(s, S2, 'earlyTenpaiRate'));
  expect(mean(s, S1, 'avgFirstTenpai')).toBeGreaterThan(mean(s, S2, 'avgFirstTenpai'));
  expect(mean(s, S1, 'dealInRate')).toBeGreaterThan(mean(s, S2, 'dealInRate'));
  expect(mean(s, S2, 'avgPlacement')).toBeLessThan(mean(s, S1, 'avgPlacement') - 0.2);
}, 300000);

/** Every four-player table from a group, so each character meets each other equally often. */
function allTables(ids: string[]): string[][] {
  const out: string[][] = [];
  for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) for (let c = b + 1; c < ids.length; c++) for (let d = c + 1; d < ids.length; d++) out.push([ids[a], ids[b], ids[c], ids[d]]);
  return out;
}

test('★★★ out-place ★★', () => {
  // 35 tables × 4 games. Measured over 420 games the gap is about 0.18 places.
  const s = runTournament({ tables: allTables([...S2, ...S3]), gamesPerTable: 4, seed: 12 });
  console.log('T4', JSON.stringify(Object.fromEntries([...S2, ...S3].map(id => [id, { p: +s[id].avgPlacement.toFixed(2), w: +s[id].winRate.toFixed(3), d: +s[id].dealInRate.toFixed(3) }]))));
  expect(mean(s, S3, 'avgPlacement')).toBeLessThan(mean(s, S2, 'avgPlacement') - 0.08);
}, 300000);

test('Nonna Rita tops a table of ★★★', () => {
  const s = runTournament({ tables: [['rita', ...S3]], gamesPerTable: 60, seed: 14 });
  console.log('T6', JSON.stringify(Object.fromEntries(['rita', ...S3].map(id => [id, { p: +s[id].avgPlacement.toFixed(2), w: +s[id].winRate.toFixed(3), d: +s[id].dealInRate.toFixed(3) }]))));
  for (const id of S3) expect(s.rita.avgPlacement).toBeLessThan(s[id].avgPlacement);
  expect(s.rita.avgPlacement).toBeLessThan(mean(s, S3, 'avgPlacement') - 0.15);
}, 300000);

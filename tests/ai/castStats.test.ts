import { CAST_STATS, CAST_STATS_NOTE } from '../../src/ai/castStats';
import { CAST } from '../../src/ai/personality';

const S2 = ['lorenzo', 'bianca', 'parigi', 'francesca'], S3 = ['gianluigi', 'eleonora', 'salvatore'];
const axes = ['handSize', 'defense', 'winRate', 'speed', 'stealth'] as const;

test('every character has five measured axes from 1 to 5', () => {
  expect(Object.keys(CAST_STATS).sort()).toEqual(CAST.map(c => c.id).sort());
  for (const id of Object.keys(CAST_STATS)) for (const a of axes) {
    const v = CAST_STATS[id][a];
    expect(v).toBeGreaterThanOrEqual(1);
    expect(v).toBeLessThanOrEqual(5);
    expect(Math.round(v * 10) / 10).toBe(v);
  }
  expect(CAST_STATS_NOTE).toMatch(/games/);
  expect(CAST_STATS_NOTE).toMatch(/[Ss]tealth/);
});
test('the charts show each style', () => {
  for (const id of S3.filter(x => x !== 'gianluigi')) expect(CAST_STATS.gianluigi.handSize).toBeGreaterThanOrEqual(CAST_STATS[id].handSize);
  for (const id of S2) expect(CAST_STATS.parigi.defense).toBeGreaterThanOrEqual(CAST_STATS[id].defense);
  for (const id of S2) expect(CAST_STATS.bianca.speed).toBeGreaterThanOrEqual(CAST_STATS[id].speed);
  // Rita wins about as often as the best ★★★ (measured 23.4% vs Eleonora 23.5%), so allow a measured tie.
  for (const id of S3) expect(CAST_STATS.rita.winRate).toBeGreaterThanOrEqual(CAST_STATS[id].winRate - 0.3);
  for (const id of S3.filter(x => x !== 'gianluigi')) expect(CAST_STATS.gianluigi.winRate).toBeLessThanOrEqual(CAST_STATS[id].winRate);
  for (const id of S3) if (id !== 'eleonora') expect(CAST_STATS.eleonora.stealth).toBeGreaterThanOrEqual(CAST_STATS[id].stealth);
  // ★ are slower and leakier than ★★ on average
  const avg = (ids: string[], a: typeof axes[number]) => ids.reduce((t, id) => t + CAST_STATS[id][a], 0) / ids.length;
  const S1 = ['enzo', 'martina', 'paolo', 'giulia'];
  expect(avg(S1, 'speed')).toBeLessThan(avg(S2, 'speed'));
  expect(avg(S1, 'defense')).toBeLessThan(avg(S2, 'defense'));
});
test('in the measured run Eleonora declares riichi least of the ★★★ (she prefers to stay quiet)', async () => {
  const { readFileSync } = await import('node:fs');
  const raw = JSON.parse(readFileSync('scripts/cast-stats.raw.json', 'utf8')) as Record<string, { riichiRate: number }>;
  for (const id of ['gianluigi', 'salvatore', 'rita']) expect(raw.eleonora.riichiRate).toBeLessThan(raw[id].riichiRate);
});

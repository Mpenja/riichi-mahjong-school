import { gameRecap } from '../../src/stats/recap';
import { emptyStats, type StatsHand } from '../../src/stats/record';

const hand = (gameId: string, i: number, over: Partial<StatsHand> = {}): StatsHand =>
  ({ key: `${gameId}:${i}`, at: i, gameId, dealer: false, result: 'draw_not_ready', riichi: false, called: false, scoreChange: 0, ...over });
const won = (gameId: string, i: number, points: number, han: number, over: Partial<StatsHand> = {}) =>
  hand(gameId, i, { result: 'won', points, han, byTsumo: false, yaku: ['riichi'], dora: 0, readyTurn: 6, ...over });

const game = (id: string) => [
  won(id, 0, 8000, 5, { limit: 'mangan', byTsumo: true, yaku: ['riichi', 'menzen_tsumo'], dora: 3, riichi: true }),
  won(id, 1, 2000, 2),
  hand(id, 2, { result: 'dealt_in', paid: 3900, readyTurn: 8 }),
  hand(id, 3, { result: 'dealt_in', paid: 1000 }),
  hand(id, 4, { result: 'dealt_in', paid: 7700 }),
  hand(id, 5, { result: 'draw_ready', readyTurn: 10 }),
  hand(id, 6),
  hand(id, 7),
];

test('best hand, wins, deal-ins and how often you were ready, from this game only', () => {
  const d = { ...emptyStats(), hands: [...game('g1'), hand('old', 0, { result: 'won', points: 32000, han: 13 })] };
  const r = gameRecap(d, 'g1', { lessons: [] });
  expect(r.hands).toBe(8);
  expect(r.best).toEqual({ points: 8000, han: 5, limit: 'mangan', byTsumo: true, yaku: ['riichi', 'menzen_tsumo'], dora: 3 });
  expect(r.wins).toBe(2);
  expect(r.dealIns).toEqual({ count: 3, paid: 12600 });
  expect(r.ready).toEqual({ hands: 4, of: 8 });
});

test('no wins: no best hand (the screen says so kindly)', () => {
  const d = { ...emptyStats(), hands: [hand('g', 0), hand('g', 1, { result: 'dealt_in', paid: 1000 })] };
  expect(gameRecap(d, 'g', { lessons: [] }).best).toBeNull();
});

test('compared with your usual only once there are 20 earlier hands; each mark says better, same or worse', () => {
  const few = { ...emptyStats(), hands: [...game('g1'), ...Array.from({ length: 10 }, (_, i) => hand('old', i))] };
  expect(gameRecap(few, 'g1', { lessons: [] }).usual).toBeNull();
  // 40 earlier hands: 5% wins, 5% deal-ins, 25% ready; this game: 25% wins, 37.5% deal-ins, 50% ready
  const earlier = Array.from({ length: 40 }, (_, i) => hand('old', i, i < 2 ? { result: 'won', points: 1000, han: 1, readyTurn: 7 } : i < 4 ? { result: 'dealt_in', paid: 1000 } : i < 12 ? { readyTurn: 9, result: 'draw_ready' } : {}));
  const r = gameRecap({ ...emptyStats(), hands: [...game('g1'), ...earlier] }, 'g1', { lessons: [] });
  expect(r.usual).toEqual({ wins: 'better', dealIns: 'worse', ready: 'better', rates: { wins: 0.05, dealIns: 0.05, ready: 0.25 } });
});

test('one tip at most, about what stood out; a lesson is named only if it is open', () => {
  const d = { ...emptyStats(), hands: game('g1') };
  expect(gameRecap(d, 'g1', { lessons: [14] }).tip).toMatch(/3 deal-ins.*Push or fold/);
  expect(gameRecap(d, 'g1', { lessons: [] }).tip).toMatch(/3 deal-ins/);
  expect(gameRecap(d, 'g1', { lessons: [] }).tip).not.toMatch(/lesson/i);
  const calm = { ...emptyStats(), hands: [won('g2', 0, 1000, 1), hand('g2', 1, { readyTurn: 5, result: 'draw_ready' })] };
  expect(gameRecap(calm, 'g2', { lessons: [14, 15] }).tip).toBeNull();
});

test('a game with no recorded hands (e.g. stats storage failed) gives an empty recap, not an error', () => {
  const r = gameRecap(emptyStats(), 'nothing', { lessons: [] });
  expect(r.hands).toBe(0);
  expect(r.best).toBeNull();
});

test('a very short game (under 4 hands) is not compared with your usual: too few hands to mean anything', () => {
  const earlier = Array.from({ length: 40 }, (_, i) => hand('old', i));
  const r = gameRecap({ ...emptyStats(), hands: [hand('g', 0, { result: 'won', points: 1000, han: 1 }), ...earlier] }, 'g', { lessons: [] });
  expect(r.usual).toBeNull();
  expect(r.tooShort).toBe(true);
});

test('a short game\'s swings are not called better or worse: one win in 4 hands against a usual 20% is "about your usual" (final review)', () => {
  const earlier = Array.from({ length: 50 }, (_, i) => hand('old', i, i < 10 ? { result: 'won', points: 1000, han: 1 } : i < 15 ? { result: 'dealt_in', paid: 1000 } : {}));
  const four = [won('g', 0, 1000, 1), hand('g', 1), hand('g', 2), hand('g', 3)];
  expect(gameRecap({ ...emptyStats(), hands: [...four, ...earlier] }, 'g', { lessons: [] }).usual).toMatchObject({ wins: 'same', dealIns: 'same' });
  const none = [hand('g2', 0), hand('g2', 1), hand('g2', 2), hand('g2', 3)];
  expect(gameRecap({ ...emptyStats(), hands: [...none, ...earlier] }, 'g2', { lessons: [] }).usual).toMatchObject({ wins: 'same' });
});

test('the riichi tip only when a deal-in was into a riichi (final review)', () => {
  const into = (id: string, riichi: boolean) => [0, 1, 2].map(i => hand(id, i, { result: 'dealt_in', paid: 2000, paidIntoRiichi: riichi }));
  expect(gameRecap({ ...emptyStats(), hands: into('a', false) }, 'a', { lessons: [] }).tip).not.toMatch(/riichi/i);
  expect(gameRecap({ ...emptyStats(), hands: into('b', true) }, 'b', { lessons: [] }).tip).toMatch(/riichi/i);
});

test('hands called off (abortive draws) don\'t count toward "how often you were ready"', () => {
  const hs = [...game('g9'), hand('g9', 8, { result: 'other', abortive: true }), hand('g9', 9, { result: 'other', abortive: true })];
  const r = gameRecap({ ...emptyStats(), hands: hs }, 'g9', { lessons: [] });
  expect(r.ready).toEqual({ hands: 4, of: 8 });
});

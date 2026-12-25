// @vitest-environment jsdom
import { recapHtml } from '../../src/render/recapView';
import type { Recap } from '../../src/stats/recap';

const base: Recap = { hands: 8, best: { points: 8000, han: 5, limit: 'mangan', byTsumo: true, yaku: ['riichi', 'menzen_tsumo'], dora: 3 }, wins: 2, dealIns: { count: 3, paid: 12600 }, ready: { hands: 4, of: 8 }, usual: null, tip: null };
const el = (r: Recap, earlier = 0) => { const d = document.createElement('div'); d.innerHTML = recapHtml(r, earlier); return d; };

test('the best hand reads like the results screen: limit, points, yaku and dora', () => {
  const t = el(base).textContent!;
  expect(t).toContain('Your game');
  expect(t).toMatch(/Mangan 8,000 \(tsumo\)/);
  expect(t).toContain('Riichi, Menzen Tsumo, Dora 3');
  expect(t).toMatch(/Wins\s*2/);
  expect(t).toMatch(/Deal-ins\s*3 \(−12,600\)/);
  expect(t).toMatch(/Ready\s*4 of 8 hands/);
});

test('below a mangan it shows han; no wins is said kindly', () => {
  expect(el({ ...base, best: { ...base.best!, limit: undefined, han: 2, points: 2000, byTsumo: false } }).textContent).toMatch(/2 han 2,000 \(ron\)/);
  expect(el({ ...base, best: null, wins: 0 }).textContent).toMatch(/No wins this game/);
});

test('marks against your usual carry words for screen readers; before 20 earlier hands it says why there are none', () => {
  const d = el({ ...base, usual: { wins: 'better', dealIns: 'worse', ready: 'same', rates: { wins: 0.1, dealIns: 0.05, ready: 0.25 } } }, 40);
  expect([...d.querySelectorAll('.mark')].map(m => m.textContent)).toEqual(['better than usual', 'worse than usual', 'about your usual']);
  expect(el(base, 12).textContent).toMatch(/After 20 hands/);
  expect(el(base, 12).textContent).toMatch(/8 more/);
});

test('the tip shows when there is one', () => {
  expect(el({ ...base, tip: '3 deal-ins cost you 12,600.' }).querySelector('.recap-tip')!.textContent).toContain('3 deal-ins');
  expect(el(base).querySelector('.recap-tip')).toBeNull();
});

test('one hand is "1 hand"; a short game says why it is not compared; no wins reads simply', () => {
  const one = el({ ...base, ready: { hands: 0, of: 1 }, hands: 1, tooShort: true }, 40).textContent!;
  expect(one).toMatch(/0 of 1 hand\b/);
  expect(one).toMatch(/too few hands/i);
  expect(el({ ...base, best: null, wins: 0 }).textContent).toMatch(/No wins this game; the next one/);
});

test('no recorded hands: no "0 of 0" numbers (final review)', () => {
  const t = el({ ...base, hands: 0, best: null, wins: 0, dealIns: { count: 0, paid: 0 }, ready: { hands: 0, of: 0 } }).textContent!;
  expect(t).not.toMatch(/0 of 0/);
});

// @vitest-environment jsdom
import { winningHandHtml } from '../../src/render/resultScreen';

const html = (s: string) => { const d = document.createElement('div'); d.innerHTML = s; return d; };
const t = (kind: number, red = false) => ({ kind, red });

test('a winning hand shows its called sets as well as its concealed tiles (a pon of red dragons)', () => {
  // Martina's hand from the owner's screenshot: 444z... concealed 11 tiles, plus a called pon of 中
  const concealed = [30, 30, 30, 3, 4, 5, 18, 18, 10, 13, 14].map(k => t(k));
  const d = html(winningHandHtml(concealed, [{ type: 'pon', kinds: [33, 33, 33], open: true }]));
  expect(d.querySelectorAll('img').length).toBe(14);
  const called = d.querySelectorAll('.called-set');
  expect(called.length).toBe(1);
  expect(called[0].querySelectorAll('img').length).toBe(3);
  expect(called[0].getAttribute('aria-label')).toMatch(/called/i);
});

test('a closed kan shows its outer tiles face down; a closed hand shows just the hand', () => {
  const d = html(winningHandHtml([t(0), t(0)], [{ type: 'kan', kinds: [27, 27, 27, 27], open: false }], 'BACK'));
  const kan = d.querySelector('.called-set')!;
  expect([...kan.querySelectorAll('img')].map(i => i.getAttribute('src') === 'BACK')).toEqual([true, false, false, true]);
  expect(html(winningHandHtml([t(0), t(0)], [])).querySelectorAll('.called-set').length).toBe(0);
});

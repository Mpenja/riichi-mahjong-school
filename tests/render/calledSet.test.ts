import { calledSetHtml } from '../../src/render/calledSet';

test('review 2: a closed kan shows its two end tiles face down and says so', () => {
  const html = calledSetHtml({ type: 'ankan', first: 33, red: 0 });
  expect(html).toContain('aria-label="Closed kan of Red dragon"');
  expect(html.match(/alt="face down"/g)).toHaveLength(2);
  expect(calledSetHtml({ type: 'kan', first: 33, red: 0 })).toContain('aria-label="Open kan of Red dragon"');
  expect(calledSetHtml({ type: 'kan', first: 33, red: 0 })).not.toContain('face down');
  expect(calledSetHtml({ type: 'pon', first: 4, red: 1 })).toContain('(red)');
  expect(calledSetHtml({ type: 'chi', first: 2, red: 0 })).toContain('aria-label="Chi of 3 character');
});

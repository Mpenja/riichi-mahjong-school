// @vitest-environment jsdom
import { tileFaceSvg, tileBackSvg, DEFAULT_BACKS } from '../../src/render/tileArt';

const parse = (svg: string) => new DOMParser().parseFromString(svg, 'image/svg+xml');

test('every kind has a valid, distinct face', () => {
  const faces = new Set<string>();
  for (let k = 0; k < 34; k++) {
    const svg = tileFaceSvg(k, false);
    expect(parse(svg).getElementsByTagName('parsererror').length).toBe(0);
    expect(parse(svg).documentElement.nodeName).toBe('svg');
    faces.add(svg);
  }
  expect(faces.size).toBe(34);
});
test('red fives are drawn in red and differ from normal fives', () => {
  for (const k of [4, 13, 22]) {
    const red = tileFaceSvg(k, true);
    expect(red).not.toBe(tileFaceSvg(k, false));
    expect(red).toMatch(/#C8242B/i);
  }
});
test('backs use the requested color; defaults are yellow and blue', () => {
  expect(DEFAULT_BACKS).toEqual({ A: '#E9B949', B: '#2F6DB5' });
  const svg = tileBackSvg('#2F6DB5');
  expect(parse(svg).getElementsByTagName('parsererror').length).toBe(0);
  expect(svg).toContain('#2F6DB5');
});

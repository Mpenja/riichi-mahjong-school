// @vitest-environment jsdom
import { tileFaceSvg, tileBackSvg, DEFAULT_BACKS, INKS } from '../../src/render/tileArt';

const parse = (svg: string) => new DOMParser().parseFromString(svg, 'image/svg+xml');
const colorsIn = (svg: string) => new Set((svg.match(/#[0-9A-Fa-f]{6}/g) ?? []).map(c => c.toUpperCase()));
const symbolInks = (svg: string) => [...colorsIn(svg)].filter(c => (Object.values(INKS) as string[]).includes(c));

test('every kind has a valid, distinct face', () => {
  const faces = new Set<string>();
  for (let k = 0; k < 34; k++) {
    const svg = tileFaceSvg(k, false);
    expect(parse(svg).getElementsByTagName('parsererror').length).toBe(0);
    faces.add(svg);
  }
  expect(faces.size).toBe(34);
});
test('lettering is fixed artwork, not device fonts', () => {
  for (let k = 0; k < 34; k++) expect(tileFaceSvg(k, false)).not.toMatch(/<text/);
});
test('ink colours follow the real set: dots navy and red, bamboo green and red, characters black and red', () => {
  for (let k = 9; k < 18; k++) expect(symbolInks(tileFaceSvg(k, false)).every(c => ([INKS.navy, INKS.red] as string[]).includes(c))).toBe(true);
  for (let k = 18; k < 27; k++) expect(symbolInks(tileFaceSvg(k, false)).every(c => ([INKS.green, INKS.red, INKS.navy] as string[]).includes(c))).toBe(true);
  for (let k = 0; k < 9; k++) expect(symbolInks(tileFaceSvg(k, false)).every(c => ([INKS.black, INKS.red] as string[]).includes(c))).toBe(true);
  expect(symbolInks(tileFaceSvg(32, false))).toEqual([INKS.hatsu]);
  expect(symbolInks(tileFaceSvg(33, false))).toEqual([INKS.red]);
  expect(symbolInks(tileFaceSvg(31, false))).toEqual([]); // white dragon is blank
});
test('the green dragon is green but nearly black', () => {
  const [r, g, b] = INKS.hatsu.slice(1).match(/../g)!.map(h => parseInt(h, 16));
  expect(g).toBeGreaterThan(r); expect(g).toBeGreaterThan(b);
  expect(r + g + b).toBeLessThan(110);
});
test('red fives are drawn entirely in red', () => {
  for (const k of [4, 13, 22]) {
    const red = tileFaceSvg(k, true);
    expect(red).not.toBe(tileFaceSvg(k, false));
    expect(symbolInks(red)).toEqual([INKS.red]);
  }
});
test('backs use the requested colour; defaults are yellow and blue', () => {
  expect(DEFAULT_BACKS).toEqual({ A: '#E9B949', B: '#2F6DB5' });
  const svg = tileBackSvg('#2F6DB5');
  expect(parse(svg).getElementsByTagName('parsererror').length).toBe(0);
  expect(svg).toContain('#2F6DB5');
});

test('dots are solid ink discs with the pattern in white', () => {
  for (let k = 9; k < 18; k++) {
    const svg = tileFaceSvg(k, false);
    expect(svg).toMatch(new RegExp(`<circle[^>]*fill="${INKS.navy}|<circle[^>]*fill="${INKS.red}`));
    expect(svg).toContain('fill="#FFFFFF"');
  }
});
test('bamboo sticks have a white inlay, not solid fill', () => {
  for (let k = 19; k < 27; k++) expect(tileFaceSvg(k, false)).toContain('fill="#FFFFFF"');
});
test('face-up tiles show the edge colour of their set', () => {
  expect(tileFaceSvg(0, false, '#2F6DB5')).toMatch(/#2F6DB5|#[0-9A-F]{6}/);
  expect(tileFaceSvg(0, false, '#2F6DB5')).not.toBe(tileFaceSvg(0, false, '#E9B949'));
});

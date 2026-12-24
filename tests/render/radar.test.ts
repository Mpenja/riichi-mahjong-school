import { radarSvg } from '../../src/render/radar';

test('radarSvg labels five axes in order and draws one filled shape', () => {
  const svg = radarSvg({ handSize: 5, defense: 1, winRate: 3, speed: 2.5, stealth: 4 });
  const labels = ['Hand Size', 'Defense', 'Win Rate', 'Speed', 'Stealth'];
  let at = -1;
  for (const l of labels) { const i = svg.indexOf(`>${l}<`); expect(i).toBeGreaterThan(at); at = i; }
  expect(svg.match(/<polygon[^>]*class="stat"/g)).toHaveLength(1);
  expect(svg).toMatch(/role="img"/);
  expect(svg).toMatch(/aria-label="Hand Size 5 of 5, Defense 1 of 5, Win Rate 3 of 5, Speed 2.5 of 5, Stealth 4 of 5"/);
});
test('a full score reaches the edge and a 1 stays near the middle', () => {
  const pts = (svg: string) => svg.match(/class="stat" points="([^"]+)"/)![1].split(' ').map(p => p.split(',').map(Number));
  const big = pts(radarSvg({ handSize: 5, defense: 5, winRate: 5, speed: 5, stealth: 5 }));
  const small = pts(radarSvg({ handSize: 1, defense: 1, winRate: 1, speed: 1, stealth: 1 }));
  const r = (p: number[]) => Math.hypot(p[0] - 60, p[1] - 58);
  for (let i = 0; i < 5; i++) { expect(r(big[i])).toBeCloseTo(36, 0); expect(r(small[i])).toBeLessThan(10); }
});

import { shufflePose, SHUFFLE_TILES } from '../../src/render/shuffle';

const targets = Array.from({ length: SHUFFLE_TILES }, (_, i) => ({ x: 100 + (i % 17) * 16, y: 50 + Math.floor(i / 17) * 20, z: (i % 2) * 12 + 6, yaw: (Math.floor(i / 17) % 2) * Math.PI / 2 }));
const center = { x: 240, y: 180 }, radius = 90;

test('136 tiles: every one ends exactly on its wall spot', () => {
  expect(SHUFFLE_TILES).toBe(136);
  for (let i = 0; i < SHUFFLE_TILES; i++) {
    const p = shufflePose(i, 1, targets[i], center, radius);
    expect(p.x).toBeCloseTo(targets[i].x); expect(p.y).toBeCloseTo(targets[i].y); expect(p.z).toBeCloseTo(targets[i].z);
    const m = (a: number) => ((a % Math.PI) + Math.PI) % Math.PI;
    expect(Math.min(Math.abs(m(p.yaw) - m(targets[i].yaw)), Math.PI - Math.abs(m(p.yaw) - m(targets[i].yaw)))).toBeLessThan(1e-6);
  }
});

test('in the middle of the shuffle the tiles swirl around the centre of the table, inside the walls', () => {
  for (const t of [0.35, 0.5, 0.65]) for (let i = 0; i < SHUFFLE_TILES; i++) {
    const p = shufflePose(i, t, targets[i], center, radius);
    expect(Math.hypot(p.x - center.x, p.y - center.y)).toBeLessThanOrEqual(radius + 0.01);
  }
  // they move around the centre: the angle changes over time
  const a = (t: number) => { const p = shufflePose(3, t, targets[3], center, radius); return Math.atan2(p.y - center.y, p.x - center.x); };
  expect(Math.abs(a(0.5) - a(0.4))).toBeGreaterThan(0.05);
});

test('the paths are smooth (no jumps between frames)', () => {
  for (let i = 0; i < SHUFFLE_TILES; i += 7) for (let t = 0; t < 1; t += 1 / 240) {
    const a = shufflePose(i, t, targets[i], center, radius), b = shufflePose(i, t + 1 / 240, targets[i], center, radius);
    expect(Math.hypot(b.x - a.x, b.y - a.y), `tile ${i} at ${t}`).toBeLessThan(12);
  }
});

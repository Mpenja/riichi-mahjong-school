import { tumblePose, faceTowardViewer, TUMBLERS } from '../../src/render/menuTiles';

test('the home-screen tiles mostly show their faces (owner: more faces)', () => {
  let shown = 0, n = 0;
  for (let i = 0; i < TUMBLERS; i++) for (let t = 0; t < 90; t += 0.5) { n++; if (faceTowardViewer(tumblePose(i, t)) > 0.35) shown++; }
  expect(shown / n).toBeGreaterThan(0.75);
});

test('they still turn: every tile shows its back now and then', () => {
  for (let i = 0; i < TUMBLERS; i++) {
    let back = false;
    for (let t = 0; t < 120 && !back; t += 0.25) if (faceTowardViewer(tumblePose(i, t)) < 0) back = true;
    expect(back, `tile ${i}`).toBe(true);
  }
});

test('poses are smooth, repeatable, and stay on screen as they drift and wrap around', () => {
  for (let i = 0; i < TUMBLERS; i++) {
    expect(tumblePose(i, 12.3)).toEqual(tumblePose(i, 12.3));
    for (let t = 0; t < 60; t += 1 / 30) {
      const a = tumblePose(i, t), b = tumblePose(i, t + 1 / 30);
      expect(Math.abs(a.y)).toBeLessThanOrEqual(7);
      expect(Math.abs(a.x)).toBeLessThanOrEqual(12);
      expect(Math.abs(b.ry - a.ry)).toBeLessThan(0.2);   // no sudden turns
      if (Math.abs(b.x - a.x) < 5) expect(Math.abs(b.x - a.x)).toBeLessThan(0.05);   // smooth drift (apart from wrapping)
    }
  }
});

/** Variable-width brush strokes turned into filled outlines. A stroke is a list of [x, y, width] points. */
export type BrushPoint = [number, number, number];

export function brushStroke(pts: BrushPoint[]): string {
  const left: [number, number][] = [], right: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    const [x, y, w] = pts[i];
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    left.push([x - (dy * w) / 2, y + (dx * w) / 2]);
    right.push([x + (dy * w) / 2, y - (dx * w) / 2]);
  }
  const ring = [...left, ...right.reverse()];
  const f = (n: number) => n.toFixed(2);
  const mid = (p: [number, number], q: [number, number]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  // a smooth closed curve through the outline (quadratic segments between midpoints)
  let d = '';
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    const m = mid(p, q);
    d += i === 0 ? `M${f(m[0])} ${f(m[1])}` : `Q${f(p[0])} ${f(p[1])} ${f(m[0])} ${f(m[1])}`;
  }
  const first = mid(ring[0], ring[1]);
  return `${d}Q${f(ring[0][0])} ${f(ring[0][1])} ${f(first[0])} ${f(first[1])}Z`;
}

export const brushPath = (strokes: BrushPoint[][]) => strokes.map(brushStroke).join('');

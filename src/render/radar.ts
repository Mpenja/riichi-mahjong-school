/** A five-point radar chart, drawn like the cards in the other app: Hand Size at the top, then clockwise. */

export interface RadarStats { handSize: number; defense: number; winRate: number; speed: number; stealth: number }

const AXES: [keyof RadarStats, string][] = [
  ['handSize', 'Hand Size'], ['defense', 'Defense'], ['winRate', 'Win Rate'], ['speed', 'Speed'], ['stealth', 'Stealth'],
];
const CX = 60, CY = 58, R = 36;

const point = (i: number, r: number) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
};
const fmt = (p: number[]) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;

/** Each value is 1–5; 5 reaches the edge, 0 would be the centre. */
export function radarSvg(stats: RadarStats): string {
  const ring = (f: number) => AXES.map((_, i) => fmt(point(i, R * f))).join(' ');
  const shape = AXES.map(([k], i) => fmt(point(i, (R * Math.max(0, Math.min(5, stats[k]))) / 5))).join(' ');
  const spokes = AXES.map((_, i) => { const p = point(i, R); return `<line x1="${CX}" y1="${CY}" x2="${p[0].toFixed(1)}" y2="${p[1].toFixed(1)}"/>`; }).join('');
  const labels = AXES.map(([, label], i) => {
    const p = point(i, R + 9);
    const anchor = i === 0 ? 'middle' : i <= 2 ? 'start' : 'end';
    const dy = i === 0 ? -1 : i === 1 || i === 4 ? 3 : 8;
    return `<text x="${p[0].toFixed(1)}" y="${(p[1] + dy).toFixed(1)}" text-anchor="${anchor}">${label}</text>`;
  }).join('');
  const aria = AXES.map(([k, label]) => `${label} ${stats[k]} of 5`).join(', ');
  return `<svg class="radar" viewBox="-26 0 172 112" role="img" aria-label="${aria}">` +
    `<polygon class="ring" points="${ring(1)}"/><polygon class="ring inner" points="${ring(0.6)}"/>` +
    `<g class="spokes">${spokes}</g><polygon class="stat" points="${shape}"/><g class="labels">${labels}</g></svg>`;
}

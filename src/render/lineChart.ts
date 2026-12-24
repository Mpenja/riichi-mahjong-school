/** A small line chart in SVG: one dot per game, the line through them, and a faint moving average. No library. */
export function lineChartSvg(points: { x: number; y: number }[], opts: { yLabel: string; movingAvg: number }): string {
  const W = 520, H = 220, L = 62, R = 12, T = 12, B = 30;
  const ys = points.map(p => p.y);
  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.1; lo -= pad; hi += pad;
  const n = points.length;
  const X = (i: number) => L + (n === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const Y = (v: number) => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const fmt = (v: number) => (Math.abs(hi - lo) < 5 ? v.toFixed(2) : Math.round(v).toLocaleString('en-US'));
  const line = points.map((p, i) => `${X(i).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
  const ma = points.map((_, i) => { const from = Math.max(0, i - opts.movingAvg + 1); const win = ys.slice(from, i + 1); return win.reduce((a, b) => a + b, 0) / win.length; });
  const maLine = ma.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const ticks = [lo + pad, (lo + hi) / 2, hi - pad].map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="grid"/><text x="${L - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${fmt(v)}</text>`).join('');
  const dots = points.map((p, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="4" tabindex="0"><title>Game ${i + 1}: ${fmt(p.y)}</title></circle>`).join('');
  return `<svg class="line-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${opts.yLabel} over your last ${n} games">${ticks}
    <polyline class="ma" points="${maLine}"/><polyline class="line" points="${line}"/>${dots}
    <text x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">Game (oldest to newest) · faint line: ${opts.movingAvg}-game average</text>
    <text x="12" y="${(T + H - B) / 2}" text-anchor="middle" transform="rotate(-90 12 ${(T + H - B) / 2})">${opts.yLabel}</text></svg>`;
}

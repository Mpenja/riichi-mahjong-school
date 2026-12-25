import { GLOSSARY } from '../explain/glossary';
import type { TermId } from '../explain/terms';
import { USUAL_MIN_HANDS, type Mark, type Recap } from '../stats/recap';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const n = (x: number) => x.toLocaleString('en-US');
// words rather than arrows: an up arrow beside "Deal-ins 0" would read as "went up"
const MARK: Record<Mark, string> = { better: 'better than usual', same: 'about your usual', worse: 'worse than usual' };
const mark = (m: Mark | undefined) => (m ? `<span class="mark ${m}">${MARK[m]}</span>` : '');

/** "Your game" under the Final standings. `earlier`: how many of your hands from earlier games the Stats page has. */
export function recapHtml(r: Recap, earlier: number): string {
  const b = r.best;
  const size = b ? (b.limit ? `${b.limit[0].toUpperCase()}${b.limit.slice(1)}` : `${b.han} han`) : '';
  const yaku = b ? [...b.yaku.map(id => GLOSSARY[id as TermId]?.romaji ?? id), ...(b.dora ? [`Dora ${b.dora}`] : [])].join(', ') : '';
  const best = b
    ? `<p class="recap-best"><b>Best hand</b> ${esc(size)} ${n(b.points)} (${b.byTsumo ? 'tsumo' : 'ron'}) <span class="recap-yaku">${esc(yaku)}</span></p>`
    : '<p class="recap-best">No wins this game; the next one\'s yours.</p>';
  const u = r.usual;
  const nums = !r.hands ? '' : `<ul class="recap-nums">
    <li><span>Wins</span> ${r.wins} ${mark(u?.wins)}</li>
    <li><span>Deal-ins</span> ${r.dealIns.count}${r.dealIns.paid ? ` (−${n(r.dealIns.paid)})` : ''} ${mark(u?.dealIns)}</li>
    <li><span>Ready</span> ${r.ready.hands} of ${r.ready.of} ${r.ready.of === 1 ? 'hand' : 'hands'} ${mark(u?.ready)}</li></ul>`;
  const need = USUAL_MIN_HANDS - earlier;
  const note = r.tooShort ? `<p class="recap-note">Too few hands this game to compare with your usual.</p>` : !u && need > 0 ? `<p class="recap-note">After ${USUAL_MIN_HANDS} hands from earlier games, you'll see how each game compares with your usual (${need} more).</p>` : '';
  const tip = r.tip ? `<p class="recap-tip">${esc(r.tip)}</p>` : '';
  return `<section class="recap" aria-label="Your game"><h3>Your game</h3>${best}${nums}${note}${tip}</section>`;
}

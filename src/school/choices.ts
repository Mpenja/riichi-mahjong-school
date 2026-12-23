import { createRng, shuffle } from '../engine/rng';
import { basePoints, payments, type HandScore } from '../engine/score';
import type { Ruleset } from '../engine/rules';
import { EAST, type Seat } from '../engine/tiles';
import { GLOSSARY } from '../explain/glossary';
import { YAKU_VALUE } from '../explain/yakuValue';
import type { Exercise } from './builder';
import type { Track } from './levels';

export type Question = 'han' | 'fu' | 'points';
export interface Choices { options: string[]; right: number }
export const FU_SKIP_LINE = 'At 5 han or more, fu don\'t matter.';
export const READING_LINE = 'This hand can be read more than one way; the highest-scoring reading counts.';

const n = (x: number) => x.toLocaleString('en-US');
const FUS = [20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110];

/** Han, fu and points questions for Step by step (fu dropped at 5+ han); just points for Points only. */
export function questionsFor(ex: Exercise, track: Track): Question[] {
  if (track === 'points') return ['points'];
  return ex.answer.score.han >= 5 ? ['han', 'points'] : ['han', 'fu', 'points'];
}

/** What the other players pay for a hand with these base points, written as the Points tab writes it. */
function payText(base: number, dealer: boolean, tsumo: boolean, honba: number, rules: Ruleset): string {
  const score = { basePoints: base } as HandScore;
  const winner: Seat = 0, dealerSeat: Seat = dealer ? 0 : 1;
  const p = payments(score, winner, dealerSeat, tsumo, tsumo ? null : 2, honba, 0, rules);
  if (!tsumo) return n(p[0].amount);
  if (dealer) return `${n(p[0].amount)} all`;
  return `${n(p.find(x => x.from !== dealerSeat)!.amount)} / ${n(p.find(x => x.from === dealerSeat)!.amount)}`;
}
const situation = (ex: Exercise) => ({ dealer: ex.sit.seatWind === EAST, tsumo: ex.sit.byTsumo, honba: ex.sit.honba, rules: ex.answer.ctx.rules });

export function answerText(ex: Exercise, q: Question): string {
  const s = ex.answer.score;
  if (q === 'han') return String(s.han);
  if (q === 'fu') return String(s.fu);
  const { dealer, tsumo, honba, rules } = situation(ex);
  return payText(s.basePoints, dealer, tsumo, honba, rules);
}

/** Wrong answers people really give, most telling first. */
function mistakes(ex: Exercise, q: Question): string[] {
  const s = ex.answer.score;
  const parts = s.fuParts;
  const raw = parts.filter(p => p.id !== 'round_up').reduce((t, p) => t + p.fu, 0);
  if (q === 'han') return hanMistakes(ex);
  if (q === 'fu') {
    const out: number[] = [];
    if (parts.some(p => p.id === 'closed_ron')) out.push(Math.ceil((raw - 10) / 10) * 10);
    if (parts.some(p => p.id === 'chiitoitsu')) out.push(30, 50);
    if (raw !== s.fu && raw !== 25) out.push(raw);        // not rounded up
    out.push(s.fu + 10, s.fu - 10);
    return out.filter(x => x >= 20 && (x % 10 === 0 || x === 25 || x === raw)).map(String);
  }
  const { dealer, tsumo, honba, rules } = situation(ex);
  const at = (han: number, fu: number, d = dealer, t = tsumo, hb = honba) => payText(basePoints(han, fu, rules).base, d, t, hb, rules);
  const out = tsumo ? [] : [payText(s.basePoints, !dealer, tsumo, honba, rules)];   // the other chart (ron only: on a tsumo it would change the format)
  if (tsumo && !dealer) { const [o, d] = answerText(ex, 'points').split(' / '); out.push(`${d} / ${o}`); }   // dealer and others swapped
  if (!tsumo) out.push(n(payments({ basePoints: s.basePoints } as HandScore, 0, dealer ? 0 : 1, true, null, honba, 0, rules).reduce((a, p) => a + p.amount, 0)));
  if (honba) out.push(payText(s.basePoints, dealer, tsumo, 0, rules));       // honba left out
  if (!s.yakumanCount) out.push(at(s.han + 1, s.fu), at(Math.max(1, s.han - 1), s.fu), at(s.han, s.fu + 10), at(s.han, Math.max(20, s.fu - 10)));
  return out;
}

/** Han mistakes, most telling first: the han an open hand would have had closed, dora left out, then ±1, +2. */
export function hanMistakes(ex: Exercise): string[] {
  const s = ex.answer.score;
  const open = ex.hand.called.some(c => c.type !== 'ankan');
  const lost = open ? s.yaku.reduce((t, y) => { const v = YAKU_VALUE[y.id]; return t + (typeof v.closed === 'number' && typeof v.open === 'number' ? v.closed - v.open : 0); }, 0) : 0;
  const bonus = s.dora + s.red + s.ura;
  return [lost ? s.han + lost : null, bonus ? s.han - bonus : null, s.han + 1, s.han - 1, s.han + 2]
    .filter((x): x is number => x !== null && x >= 1).map(String);
}

/** More plausible values near the answer, used to make sure there are always three wrong choices. */
function neighbours(ex: Exercise, q: Question): string[] {
  const s = ex.answer.score;
  if (q === 'han') return Array.from({ length: 12 }, (_, i) => String(i + 1));
  if (q === 'fu') return FUS.map(String);
  const { dealer, tsumo, honba, rules } = situation(ex);
  const out: string[] = [];
  for (let d = 1; d <= 6; d++) for (const han of [s.han + d, s.han - d]) for (const fu of [s.fu || 30, 30, 40])
    if (han >= 1) out.push(payText(basePoints(han, fu, rules).base, dealer, tsumo, honba, rules));
  return out;
}

/** Four distinct choices, one right, in an order fixed by the seed. */
export function choicesFor(ex: Exercise, q: Question, seed: number): Choices {
  const answer = answerText(ex, q);
  const wrong: string[] = [];
  for (const c of [...mistakes(ex, q), ...neighbours(ex, q)]) {
    if (wrong.length === 3) break;
    if (c !== answer && !wrong.includes(c)) wrong.push(c);
  }
  const options = shuffle([answer, ...wrong], createRng(seed * 31 + q.length));
  return { options, right: options.indexOf(answer) };
}

/** What to show after a question is answered. */
export function feedback(ex: Exercise, q: Question): string[] {
  const s = ex.answer.score;
  if (q === 'han') {
    const lines = s.yaku.map(y => `${GLOSSARY[y.id].romaji} ${y.han}`);
    if (s.dora) lines.push(`Dora ${s.dora}`);
    if (s.ura) lines.push(`Ura dora ${s.ura}`);
    if (s.red) lines.push(`Red fives ${s.red}`);
    return [...lines, `${s.han} han in all.`, ...(ex.answer.bestReading ? [READING_LINE] : [])];
  }
  if (q === 'fu') return [`${s.fu} fu.`, ...(s.limit && s.han <= 4 ? [`${s.han} han ${s.fu} fu reaches mangan.`] : [])];
  return [...ex.answer.lines.filter(l => !l.startsWith('You also take')), ...(ex.answer.bestReading ? [READING_LINE] : [])];
}

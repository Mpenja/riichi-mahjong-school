import { acceptance, shanten, waits } from '../engine/shanten';
import type { Action, RoundState } from '../engine/round';
import { termForTile, type Seat, type TileKind } from '../engine/tiles';
import { viewFor } from '../engine/view';
import { genbutsuKinds } from '../teach/safety';
import type { HandLog, LogStep } from './log';

/** What the hand review shows: the moves that change the table (passes left out), each with its words. */
export interface ReviewStep extends LogStep { text: string; flag: string | null }
export interface Moment { step: number; kind: 'riichi' | 'call' | 'ready' | 'end'; seat: Seat; label: string }

const name = (k: TileKind) => termForTile(k).english;
const kindOf = (s: RoundState, seat: Seat, id: number) => s.players[seat].hand.find(t => t.id === id)?.kind;

/** Tiles a seat holds that make up a ready (one-away) hand: its winning tiles, or [] when not ready or not their 13. */
export function readyOn(s: RoundState, seat: Seat): TileKind[] {
  const p = s.players[seat];
  if (p.hand.length % 3 !== 1) return [];
  const ks = p.hand.map(t => t.kind);
  return shanten(ks, p.melds.length) === 0 ? waits(ks, p.melds.length) : [];
}

/** The plain words for a move: what happened, and for the computer players their own reason. */
function moveText(st: LogStep, names: string[]): string {
  const who = st.seat === 0 ? 'You' : names[st.seat] ?? `Seat ${st.seat}`;
  const a = st.action;
  let what: string;
  switch (a.type) {
    case 'discard': { const k = kindOf(st.before, st.seat, a.tileId); what = `${a.riichi ? 'declared riichi, throwing' : 'threw'} the ${k === undefined ? 'tile' : name(k)}`; break; }
    case 'tsumo': what = 'won by tsumo (self-draw)'; break;
    case 'ron': what = 'called ron'; break;
    case 'chi': case 'pon': what = `called ${a.type}`; break;
    case 'kan': what = `made a kan of ${name(a.kind)}`; break;
    case 'abortive': what = 'called the hand off (nine different terminals and honors)'; break;
    case 'tableFlip': what = 'flipped the table'; break;
    default: what = 'passed';
  }
  if (st.seat === 0) return `${who} ${what}.`;
  return `${who} ${what}.${st.reason ? ` “${st.reason}”` : ''}`;
}

export function reviewSteps(log: HandLog): ReviewStep[] {
  return log.steps.filter(s => s.action.type !== 'pass').map(s => ({ ...s, text: moveText(s, log.names), flag: s.seat === 0 ? yourFlag(s) : null }));
}

/** Chips along the slider: riichi, calls, a player first becoming ready, and the end of the hand. */
export function moments(steps: ReviewStep[], names: string[] = []): Moment[] {
  const who = (seat: Seat) => (seat === 0 ? 'You' : names[seat] ?? `Seat ${seat}`);
  const out: Moment[] = [];
  const ready = new Set<Seat>();
  steps.forEach((st, i) => {
    const a = st.action;
    if (a.type === 'discard' && a.riichi) out.push({ step: i, kind: 'riichi', seat: st.seat, label: `${who(st.seat)}: riichi` });
    else if (a.type === 'chi' || a.type === 'pon' || a.type === 'kan') out.push({ step: i, kind: 'call', seat: st.seat, label: `${who(st.seat)}: ${a.type}` });
    for (const seat of [0, 1, 2, 3] as Seat[]) {
      if (!ready.has(seat) && readyOn(st.after, seat).length) {
        ready.add(seat);
        if (!(a.type === 'discard' && a.riichi && st.seat === seat)) out.push({ step: i, kind: 'ready', seat, label: `${who(seat)}: ready` });
      }
    }
  });
  const last = steps.at(-1);
  if (last?.after.result) {
    const r = last.after.result;
    const label = r.type === 'win' ? r.wins.map(w => `${who(w.seat)}: ${w.from === null ? 'tsumo' : 'ron'}`).join(' · ') : r.type === 'exhaustive' ? 'Draw' : 'Hand off';
    out.push({ step: steps.length - 1, kind: 'end', seat: r.type === 'win' ? r.wins[0].seat : 0, label });
  }
  return out;
}

/** Every tile you could see at that moment (your hand, every pond, called sets, dora indicators), counted by kind. */
function seenBy(s: RoundState, seat: Seat): number[] {
  const c = new Array(34).fill(0);
  for (const t of s.players[seat].hand) c[t.kind]++;
  for (const p of s.players) { for (const d of p.discards) c[d.tile.kind]++; for (const m of p.melds) for (const k of m.kinds) c[k]++; }
  for (const t of s.wall.doraIndicators) c[t.kind]++;
  return c.map(n => Math.min(4, n));
}

/** A gentle note on a clear mistake of yours, or null. Good moves are never graded.
 *  - Another discard at the same distance from ready kept 4+ more tiles that help (or a discard kept you closer to ready),
 *    in a closed hand with no one in riichi;
 *  - or a tile that isn't genbutsu went into a riichi while you held a genbutsu tile and weren't ready yourself. */
export function yourFlag(st: LogStep): string | null {
  const a: Action = st.action;
  if (st.seat !== 0 || a.type !== 'discard') return null;
  const s = st.before, me = s.players[0];
  if (me.riichi !== 'none') return null;
  const chosen = kindOf(s, 0, a.tileId);
  if (chosen === undefined) return null;
  const kinds = me.hand.map(t => t.kind);
  const distinct = [...new Set(kinds)];
  if (distinct.length < 2) return null;
  const melds = me.melds.length;
  const after = (k: TileKind) => { const rest = [...kinds]; rest.splice(rest.indexOf(k), 1); return rest; };
  const youReady = shanten(after(chosen), melds) <= 0 || distinct.some(k => shanten(after(k), melds) === 0);

  const riichiSeats = ([1, 2, 3] as Seat[]).filter(x => s.players[x].riichi !== 'none');
  if (riichiSeats.length) {
    if (youReady) return null;
    const view = viewFor(s, 0);
    const sets = riichiSeats.map(x => genbutsuKinds(view, x));
    const safeForAll = (k: TileKind) => sets.every(g => g.has(k));
    if (safeForAll(chosen)) return null;
    const safe = distinct.find(safeForAll);
    if (safe === undefined) return null;
    return `Someone was in riichi. The ${name(safe)} was genbutsu (certainly safe: they'd already thrown it); the ${name(chosen)} wasn't.`;
  }

  if (me.melds.some(m => m.open !== false)) return null;          // open hands: whether a tile helps depends on the yaku
  if (youReady) return null;
  const seen = seenBy(s, 0);
  const opts = distinct.map(k => {
    const rest = after(k);
    return { k, sh: shanten(rest, melds), live: acceptance(rest, melds, seen).reduce((n, x) => n + x.remaining, 0) };
  }).sort((x, y) => x.sh - y.sh || y.live - x.live);
  const mine = opts.find(o => o.k === chosen)!, best = opts[0];
  if (best.sh < mine.sh) return `The ${name(best.k)} would have kept you closer to ready.`;
  if (best.live - mine.live >= 4) return `The ${name(best.k)} would have kept ${best.live - mine.live} more tiles that help.`;
  return null;
}

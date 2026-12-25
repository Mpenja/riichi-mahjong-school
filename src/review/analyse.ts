import { acceptance, shanten, waits } from '../engine/shanten';
import { legalActions, type Action, type RoundState } from '../engine/round';
import { doraFromIndicator, termForTile, type Seat, type TileKind } from '../engine/tiles';
import { seatWindOf } from '../engine/round';
import { viewFor } from '../engine/view';
import { genbutsuKinds } from '../teach/safety';
import type { HandLog, LogStep } from './log';

/** What the hand review shows: the moves that change the table (passes left out), each with its words. */
export interface ReviewStep extends LogStep { text: string; flag: string | null }
export interface Moment { step: number; kind: 'riichi' | 'call' | 'ready' | 'end'; seat: Seat; label: string }

const name = (k: TileKind) => termForTile(k).english;
const kindOf = (s: RoundState, seat: Seat, id: number) => s.players[seat].hand.find(t => t.id === id)?.kind;

/** Tiles a seat holds that make up a ready (one-away) hand: its winning tiles, or [] when not ready or not their 13. */
export function readyOn(s: RoundState, seat: Seat): TileKind[] { return readyInfo(s, seat).map(w => w.kind); }

/** A ready seat's winning tiles, each with how many copies are still unseen anywhere (the review sees every hand).
 *  A player holding the tile they just drew counts as ready if their hand before it was. */
export function readyInfo(s: RoundState, seat: Seat): { kind: TileKind; left: number }[] {
  const p = s.players[seat];
  let hand = p.hand;
  if (hand.length % 3 === 2) {
    if (!p.justDrew) return [];
    hand = hand.filter(t => t.id !== p.justDrew!.id);
  }
  if (hand.length % 3 !== 1) return [];
  const ks = hand.map(t => t.kind);
  if (shanten(ks, p.melds.length) !== 0) return [];
  const used = new Array(34).fill(0);
  for (const q of s.players) { for (const t of q.hand) used[t.kind]++; for (const d of q.discards) used[d.tile.kind]++; for (const m of q.melds) for (const k of m.kinds) used[k]++; }
  for (const t of s.wall.doraIndicators) used[t.kind]++;
  return waits(ks, p.melds.length).map(kind => ({ kind, left: Math.max(0, 4 - used[kind]) }));
}

/** What position 0 of the review says: the deal, or (a resumed game) where the record picks up. */
export function startText(log: HandLog): string {
  const mid = log.start.players.some(p => p.discards.length || p.melds.length);
  return mid ? 'This is where you picked the game back up; moves before it weren\'t recorded. Every hand is face-up here.'
    : 'The tiles as they were dealt. Every hand is face-up here.';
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
    case 'kan': what = a.variant === 'closed' ? `declared a closed kan of ${name(a.kind)}` : a.variant === 'added' ? `added the fourth ${name(a.kind)} to their pon (kan)` : `called kan on the ${name(a.kind)}`; break;
    case 'abortive': what = 'called the hand off (nine different terminals and honors)'; break;
    case 'tableFlip': what = 'flipped the table'; break;
    default: what = 'passed';
  }
  const said = st.seat === 0 ? `${who} ${what}.` : `${who} ${what}.${st.reason ? ` “${st.reason}”` : ''}`;
  return said + endWords(st);
}

const ABORT: Record<string, string> = {
  suufon: 'All four players threw the same wind first, before any call: the hand is called off.',
  suucha_riichi: 'That made four riichi, and nobody won on the tile: the hand is called off.',
  suukaikan: 'Four kans by more than one player: the hand is called off.',
  sanchahou: 'Three players called ron on the same tile: under these rules the hand is called off.',
};
/** Words for a hand that ended by itself on this step (the wall running out, or an automatic call-off). */
function endWords(st: LogStep): string {
  const r = st.after.result;
  if (!r || st.before.result) return '';
  if (r.type === 'exhaustive') return ' The wall ran out: the hand is a draw.';
  if (r.type === 'abortive' && r.reason !== 'kyuushu') return ` ${ABORT[r.reason] ?? ''}`.trimEnd();
  return '';
}

/** Answers to a discard (ron, calls, passes) shown as one step: what actually happened once everyone had answered. */
function claimStep(group: LogStep[], names: string[]): LogStep & { text: string } | null {
  const before = group[0].before, after = group.at(-1)!.after;
  const who = (seat: Seat) => (seat === 0 ? 'You' : names[seat] ?? `Seat ${seat}`);
  const said = (seat: Seat) => { const g = group.find(x => x.seat === seat); return seat !== 0 && g?.reason ? ` “${g.reason}”` : ''; };
  // a call or ron you could have made and let go
  const yours = group.find(g => g.seat === 0 && g.action.type === 'pass');
  const could = yours ? [...new Set(legalActions(yours.before, 0).filter(a => a.type !== 'pass').map(a => a.type))] : [];
  const tileKind = before.claim?.tile.kind;
  const passNote = could.length
    ? ` You could have called ${could.join(' or ')}${tileKind !== undefined ? ` on the ${name(tileKind)}` : ''}, and let it go.${could.includes('ron') && !after.result ? (before.players[0].riichi !== 'none' ? ' In riichi, that means no more ron for the rest of the hand (furiten).' : ' That means no ron until your next discard (furiten).') : ''}`
    : '';
  const chankan = before.claim?.kind === 'chankan';
  const r = after.result;
  if (r && !before.result) {
    if (r.type === 'win') {
      const winners = r.wins.map(w => w.seat);
      let text = winners.map(s => `${who(s)} called ron${chankan ? ', robbing the kan (chankan)' : ''}.${said(s)}`).join(' ');
      const bumped = group.filter(g => g.action.type === 'ron' && !winners.includes(g.seat)).map(g => g.seat);
      for (const s of bumped) text += ` ${who(s)} called ron too, but ${who(winners[0])} ${winners[0] === 0 ? 'sit' : 'sits'} closer in turn order and ${winners[0] === 0 ? 'take' : 'takes'} the win (head bump).`;
      const win = group.find(g => g.seat === winners[0])!;
      return { ...win, before, after, text: text + (winners.includes(0) ? '' : passNote) };
    }
    const last = group.at(-1)!;
    return { ...last, before, after, text: (endWords({ ...last, before, after }).trim() || 'The hand ended.') };
  }
  const caller = ([0, 1, 2, 3] as Seat[]).find(s => after.players[s].melds.length > before.players[s].melds.length);
  if (caller === undefined) {                                   // everyone passed: only worth a step if you let something go
    const onlyChi = could.length === 1 && could[0] === 'chi';
    return yours && passNote && !onlyChi ? { ...yours, before, after, text: passNote.trim() } : null;
  }
  const call = group.find(g => g.seat === caller && g.action.type !== 'pass') ?? group.at(-1)!;
  const what = call.action.type === 'kan' ? `called kan on the ${name(call.action.kind)}` : `called ${call.action.type}`;
  return { ...call, seat: caller, before, after, text: `${who(caller)} ${what}.${said(caller)}${caller === 0 ? '' : passNote}` };
}

export function reviewSteps(log: HandLog): ReviewStep[] {
  const out: ReviewStep[] = [];
  const steps = log.steps;
  let lastFlag: string | null = null;
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    if (st.before.awaiting.kind === 'claims') {
      const group = [st];
      while (group.at(-1)!.after.awaiting.kind === 'claims' && !group.at(-1)!.after.result && i + 1 < steps.length) group.push(steps[++i]);
      const c = claimStep(group, log.names);
      if (c) out.push({ ...c, flag: null });
      else { const prev = out.at(-1); if (prev && prev.action.type === 'kan' && prev.after === group[0].before) out[out.length - 1] = { ...prev, after: group.at(-1)!.after }; }
      continue;
    }
    let flag = st.seat === 0 ? yourFlag(st) : null;
    // the same note on back-to-back discards says nothing new
    if (flag && lastFlag && flag.split(' would')[0] === lastFlag.split(' would')[0]) flag = null;
    if (st.seat === 0 && st.action.type === 'discard') lastFlag = flag;
    out.push({ ...st, text: moveText(st, log.names), flag });
  }
  return out;
}

/** Chips along the slider: riichi, calls, a player first becoming ready, and the end of the hand. */
export function moments(steps: ReviewStep[], names: string[] = []): Moment[] {
  const who = (seat: Seat) => (seat === 0 ? 'You' : names[seat] ?? `Seat ${seat}`);
  const out: Moment[] = [];
  const ready = new Set<Seat>();
  steps.forEach((st, i) => {
    const a = st.action;
    const ronnedOnIt = (() => { const n = steps[i + 1]; return n?.after.result?.type === 'win' && n.after.result.wins.some(w => w.from === st.seat) && !n.before.result && i + 1 === steps.length - 1; })();
    const stood = (steps[i + 1] ?? st).after.players[st.seat].riichi !== 'none' || st.after.players[st.seat].riichi !== 'none' && !steps[i + 1];
    if (a.type === 'discard' && a.riichi && stood && !ronnedOnIt) out.push({ step: i, kind: 'riichi', seat: st.seat, label: `${who(st.seat)}: riichi` });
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
    const safe = distinct.find(k => safeForAll(k) && !me.forbidden.includes(k));
    if (safe === undefined) return null;
    const ownPond = riichiSeats.every(x => s.players[x].discards.some(d => d.tile.kind === safe));
    const why = ownPond ? "they'd already thrown it" : 'it was thrown after their riichi and they didn\'t win on it';
    return `Someone was in riichi. The ${name(safe)} was genbutsu (certainly safe: ${why}); the ${name(chosen)} wasn't.`;
  }

  if (me.melds.some(m => m.open !== false)) return null;          // open hands: whether a tile helps depends on the yaku
  if (youReady) return null;
  if (([1, 2, 3] as Seat[]).some(x => s.players[x].melds.filter(m => m.open !== false).length >= 3)) return null;   // likely folding against a big open hand
  const dora = new Set(s.wall.doraIndicators.map(t => doraFromIndicator(t.kind)));
  const valuable = (k: TileKind) => k >= 31 || k === seatWindOf(s, 0) || k === s.roundWind || dora.has(k) || me.hand.filter(t => t.kind === k).every(t => t.red);
  const seen = seenBy(s, 0);
  const opts = distinct.map(k => {
    const rest = after(k);
    return { k, sh: shanten(rest, melds), live: acceptance(rest, melds, seen).reduce((n, x) => n + x.remaining, 0) };
  }).sort((x, y) => x.sh - y.sh || y.live - x.live);
  const mine = opts.find(o => o.k === chosen)!, best = opts.find(o => !valuable(o.k));
  if (!best || best.k === chosen) return null;
  if (best.sh < mine.sh) return `The ${name(best.k)} would have kept you closer to ready.`;
  if (best.live - mine.live >= 4) return `The ${name(best.k)} would have kept ${best.live - mine.live} more tiles that help.`;
  return null;
}

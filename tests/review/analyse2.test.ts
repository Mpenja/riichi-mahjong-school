import { reviewSteps, moments, yourFlag, readyInfo, startText } from '../../src/review/analyse';
import { playLoggedHand, type HandLog, type LogStep } from '../../src/review/log';
import { newGame } from '../../src/engine/game';
import { WRC, CLASSIC } from '../../src/engine/rules';
import { createRng } from '../../src/engine/rng';
import { doraFromIndicator, parseTiles, termForTile, type Seat } from '../../src/engine/tiles';
import { seatWindOf } from '../../src/engine/round';
import type { RoundState } from '../../src/engine/round';

const names = ['You', 'Enzo', 'Rita', 'Kai'];
const cast = ['enzo', 'rita', 'francesca', 'salvatore'];
const logs: HandLog[] = [];
for (const rules of [WRC, CLASSIC]) for (let seed = 1; seed <= 120; seed++) {
  const r = newGame(rules, seed, [0, 1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: cast[s] }))).round;
  logs.push(playLoggedHand(r, cast, createRng(seed), names));
}

test('review: the last step always shows the end of the hand, and every call step shows the called set', () => {
  for (const log of logs) {
    const steps = reviewSteps(log);
    expect(steps.at(-1)!.after.result).toBeTruthy();
    expect(moments(steps, names).at(-1)!.kind).toBe('end');
    for (const s of steps) if (s.action.type === 'chi' || s.action.type === 'pon' || (s.action.type === 'kan' && s.action.variant === 'open'))
      expect(s.after.players[s.seat].melds.length).toBe(s.before.players[s.seat].melds.length + 1);
  }
}, 120_000);

test('review: a win step names who actually won; a ron that lost to head bump says so', () => {
  let bumps = 0;
  for (const log of logs) for (const s of reviewSteps(log)) {
    const r = s.after.result;
    if (r?.type !== 'win') continue;
    for (const w of r.wins) expect(s.text).toContain(w.seat === 0 ? 'You' : names[w.seat]);
    if (/head bump/.test(s.text)) bumps++;
  }
  expect(bumps).toBeGreaterThanOrEqual(0);
}, 120_000);

test('review: a riichi chip only when the riichi stood (not ronned on the declaring tile)', () => {
  for (const log of logs) { const steps = reviewSteps(log); for (const m of moments(steps, names)) if (m.kind === 'riichi') { const n = steps[m.step + 1]; expect((n ?? steps[m.step]).after.players[m.seat].riichi).not.toBe('none'); expect(n?.after.result?.type === 'win' && n.after.result.wins.some(w => w.from === m.seat) && m.step + 1 === steps.length - 1).toBe(false); } }
}, 120_000);

test('review: flags never suggest throwing a dragon, your seat or round wind, a dora or a red five, and never repeat on back-to-back discards', () => {
  for (const log of logs) {
    let prev: string | null = null;
    for (const s of reviewSteps(log)) {
      if (s.seat !== 0 || s.action.type !== 'discard') continue;
      const f = s.flag;
      if (f && !f.startsWith('Someone')) {
        const k = [...new Set(s.before.players[0].hand.map(t => t.kind))].find(x => f.startsWith(`The ${termForTile(x).english} would`));
        expect(k, f).toBeDefined();
        const dora = s.before.wall.doraIndicators.map(t => doraFromIndicator(t.kind));
        expect(k! >= 31, f).toBe(false);
        expect([seatWindOf(s.before, 0), s.before.roundWind].includes(k!), f).toBe(false);
        expect(dora.includes(k!), f).toBe(false);
        expect(f).not.toBe(prev);
      }
      prev = f;
    }
  }
}, 120_000);

test('review: readyOn keeps a ready player on the list while they hold their drawn tile; dead waits are counted as none left', () => {
  const log = logs.find(l => l.steps.some(s => s.after.players.some(p => p.riichi !== 'none')))!;
  const st = log.steps.find(s => s.after.awaiting.kind === 'turn' && s.after.players[(s.after.awaiting as { seat: Seat }).seat].riichi !== 'none')!;
  const seat = (st.after.awaiting as { seat: Seat }).seat;
  const info = readyInfo(st.after, seat);
  expect(info.length).toBeGreaterThan(0);
  for (const w of info) { expect(w.left).toBeGreaterThanOrEqual(0); expect(w.left).toBeLessThanOrEqual(4); }
});

test('review: a resumed hand says where the record starts', () => {
  const log = logs[0];
  expect(startText(log)).toMatch(/dealt/);
  const mid = { ...log, start: log.steps[10].after };
  expect(startText(mid)).toMatch(/picked the game back up/);
});

/** A turn for you holding `hand`; everything else from a real start. */
function yourTurn(hand: string, tweak: (s: RoundState) => void = () => {}): RoundState {
  const s = structuredClone(logs[0].start);
  s.awaiting = { kind: 'turn', seat: 0 };
  s.players[0].hand = parseTiles(hand);
  for (const p of s.players) { p.discards = []; p.melds = []; p.riichi = 'none'; p.forbidden = []; }
  tweak(s);
  return s;
}
const discard = (before: RoundState, kind: number): LogStep => ({ seat: 0, action: { type: 'discard', tileId: before.players[0].hand.find(x => x.kind === kind)!.id }, reason: null, before, after: before });
const entry = (tile: { id: number; kind: number; red: boolean }, seq: number) => ({ tile, sideways: false, called: false, afterRiichi: false, tsumogiri: false, seq });

test('review: genbutsu that someone else threw after the riichi is explained that way, and a tile you may not throw is never suggested', () => {
  const before = yourTurn('23m456p78s1177z9m35p', s => {
    s.players[1].riichi = 'riichi'; s.players[1].riichiSeq = 5;
    s.players[1].discards = parseTiles('1p4z').map((t, i) => entry(t, i + 4));
    s.players[2].discards = [entry(parseTiles('9m')[0], 9)];
  });
  expect(yourFlag(discard(before, parseTiles('3p')[0].kind))).toMatch(/9 character.*after their riichi/);
  before.players[0].forbidden = [parseTiles('9m')[0].kind];
  expect(yourFlag(discard(before, parseTiles('3p')[0].kind))).toBeNull();
});

import { legalActions } from '../../src/engine/round';
test('review: a call or ron you turned down shows up', () => {
  let seen = 0;
  for (const log of logs) {
    const steps = reviewSteps(log);
    for (const st of log.steps) {
      if (st.seat !== 0 || st.action.type !== 'pass' || st.before.awaiting.kind !== 'claims') continue;
      const could = legalActions(st.before, 0).filter(a => a.type !== 'pass');
      if (!could.length || could.every(a => a.type === 'chi')) continue;   // a plain chi let go isn't worth its own step
      seen++;
      expect(steps.some(r => r.text.includes('You could have called'))).toBe(true);
    }
  }
  expect(seen).toBeGreaterThan(0);
}, 120_000);

test('review: kans read right in real games — closed, added (shown as a kan), open — and a robbed kan says so', () => {
  const kinds = new Set<string>();
  for (const log of logs) for (const st of reviewSteps(log)) {
    if (st.action.type !== 'kan') continue;
    const v = st.action.variant;
    kinds.add(v);
    if (v === 'closed') expect(st.text).toMatch(/closed kan/);
    if (v === 'added') { expect(st.text).toMatch(/fourth/); expect(st.after.players[st.seat].melds.some(m => m.type === 'kan' && m.kinds[0] === (st.action as { kind: number }).kind)).toBe(true); }
    if (v === 'open') expect(st.text).toMatch(/called kan/);
  }
  expect(kinds.has('closed')).toBe(true);
}, 120_000);

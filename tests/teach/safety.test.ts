import { startRound, viewFor, legalActions, applyAction, type RoundState } from '../../src/engine/round';
import type { PlayerView } from '../../src/engine/view';
import { genbutsuKinds, safetyMarks, sujiKinds } from '../../src/teach/safety';
import { decide } from '../../src/ai/basicBot';
import { STAR1 } from '../../src/ai/personality';
import { createRng } from '../../src/engine/rng';
import { WRC } from '../../src/engine/rules';
import { EAST, parseKinds, type Seat, type Tile } from '../../src/engine/tiles';

const k = (s: string) => parseKinds(s)[0];
const base = { seed: 3, dealer: 0 as Seat, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A' as const, rules: WRC };

/** A view of seat 0 with hand-written ponds: entries are [seat, tile, riichiDeclare?] in table order. */
function viewWithPonds(seq: [Seat, string, boolean?][], hand = '123456789m1234p5s'): PlayerView {
  const v = viewFor(startRound({ ...base }), 0);
  let id = 1000;
  const mk = (s: string): Tile => ({ id: id++, kind: k(s), red: false });
  v.hand = parseKinds(hand).map(kind => ({ id: id++, kind, red: false }));
  v.players.forEach(p => { p.discards = []; p.riichi = 'none'; p.riichiSeq = undefined; });
  seq.forEach(([seat, tile, declare], i) => {
    const p = v.players[seat];
    p.discards.push({ tile: mk(tile), sideways: !!declare, called: false, afterRiichi: p.riichi !== 'none', tsumogiri: false, seq: i });
    if (declare) { p.riichi = 'riichi'; p.riichiSeq = i; }
  });
  return v;
}

test('genbutsu includes the riichi player\'s discards and tiles anyone discarded after the riichi, not tiles discarded before it by others', () => {
  const v = viewWithPonds([[2, '3p'], [3, '7s'], [1, '9m', true], [2, '4m'], [3, '1z']]);
  const g = genbutsuKinds(v, 1);
  expect(g.has(k('9m'))).toBe(true);   // own riichi discard
  expect(g.has(k('4m'))).toBe(true);   // after the riichi
  expect(g.has(k('1z'))).toBe(true);
  expect(g.has(k('3p'))).toBe(false);  // before the riichi, by someone else
  expect(g.has(k('7s'))).toBe(false);
});

test('missing seq never yields genbutsu beyond the riichi player\'s own discards', () => {
  const v = viewWithPonds([[2, '3p'], [1, '9m', true], [2, '4m']]);
  v.players.forEach(p => p.discards.forEach(d => { delete (d as { seq?: number }).seq; }));
  v.players[1].riichiSeq = undefined;
  const g = genbutsuKinds(v, 1);
  expect([...g]).toEqual([k('9m')]);
});

test('suji: 4 makes 1 and 7 safe-ish, 5 makes 2 and 8, 6 makes 3 and 9; never honors', () => {
  const v = viewWithPonds([[1, '4m', true], [1, '5p'], [1, '6s'], [1, '1z']]);
  const s = sujiKinds(v, 1);
  for (const t of ['1m', '7m', '2p', '8p', '3s', '9s']) expect(s.has(k(t))).toBe(true);
  expect(s.has(k('4m'))).toBe(false); // that's genbutsu, not suji
  expect([...s].some(x => x >= 27)).toBe(false);
  // 1 and 7 also make 4 suji; 4 needs both 1 and 7
  const w = viewWithPonds([[1, '1m', true]]);
  expect(sujiKinds(w, 1).has(k('4m'))).toBe(false);
  const both = viewWithPonds([[1, '1m', true], [1, '7m']]);
  expect(sujiKinds(both, 1).has(k('4m'))).toBe(true);
});

test('worst marker across two riichi players', () => {
  const v = viewWithPonds([[1, '5s', true], [2, '9p', true]], '5s9p1z123m456m789m');
  const m = safetyMarks(v);
  const id = (kind: string) => v.hand.find(t => t.kind === k(kind))!.id;
  expect(m.get(id('5s'))).toBe('danger');   // genbutsu vs seat 1, nothing vs seat 2
  expect(m.get(id('9p'))).toBe('genbutsu'); // discarded after seat 1's riichi, and seat 2's own tile
  expect(m.get(id('1z'))).toBe('danger');
  const after = viewWithPonds([[1, '5s', true], [2, '9p', true], [3, '5s']], '5s9p1z123m456m789m');
  expect(safetyMarks(after).get(after.hand.find(t => t.kind === k('5s'))!.id)).toBe('genbutsu'); // passed by both after their riichi
});

test('no riichi opponent → empty map', () => {
  expect(safetyMarks(viewWithPonds([[1, '5s'], [2, '9p']])).size).toBe(0);
});

test('a genbutsu-marked tile is never a ron for that player', () => {
  let checked = 0;
  for (let seed = 0; seed < 200; seed++) {
    const rng = createRng(seed);
    let r: RoundState = startRound({ ...base, seed });
    let guard = 0;
    while (!r.result && guard++ < 400) {
      const seat: Seat = r.awaiting.kind === 'turn' ? r.awaiting.seat : (r.awaiting as { seats: Seat[] }).seats[0];
      const legal = legalActions(r, seat);
      if (seat === 0 && r.awaiting.kind === 'turn') {
        const v = viewFor(r, 0);
        const marks = safetyMarks(v);
        for (const [tileId, mark] of marks) {
          if (mark !== 'genbutsu' || !legal.some(a => a.type === 'discard' && a.tileId === tileId && !a.riichi)) continue;
          const after = applyAction(r, 0, { type: 'discard', tileId }).state;
          for (const other of [1, 2, 3] as Seat[]) {
            if (after.players[other].riichi === 'none') continue;
            const canRon = after.awaiting.kind === 'claims' && after.awaiting.seats.includes(other) && legalActions(after, other).some(a => a.type === 'ron');
            expect(canRon).toBe(false);
            checked++;
          }
        }
      }
      r = applyAction(r, seat, decide(viewFor(r, seat), legal, STAR1[seat], rng).action).state;
    }
  }
  expect(checked).toBeGreaterThan(0);
}, 60_000);

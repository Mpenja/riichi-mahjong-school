import { reviewSteps, moments, yourFlag, readyOn } from '../../src/review/analyse';
import { playLoggedHand, type LogStep } from '../../src/review/log';
import { newGame } from '../../src/engine/game';
import { WRC } from '../../src/engine/rules';
import { createRng } from '../../src/engine/rng';
import { parseTiles, parseKinds, termForTile, type Seat } from '../../src/engine/tiles';
import { dailyPuzzle, discardOptions } from '../../src/daily/generate';
import type { RoundState } from '../../src/engine/round';

const names = ['You', 'Enzo', 'Rita', 'Kai'];
const bots = (seed: number) => newGame(WRC, seed, [0, 1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: 'enzo' }))).round;
const logged = (seed: number) => playLoggedHand(bots(seed), ['enzo', 'enzo', 'enzo', 'enzo'], createRng(seed), names);

/** A turn for you holding `hand` (14 tiles); everything else from a real start. */
function yourTurn(hand: string, tweak: (s: RoundState) => void = () => {}): RoundState {
  const s = structuredClone(bots(7));
  s.awaiting = { kind: 'turn', seat: 0 };
  s.players[0].hand = parseTiles(hand);
  for (const p of s.players) { p.discards = []; p.melds = []; p.riichi = 'none'; }
  tweak(s);
  return s;
}
const discard = (before: RoundState, kind: number): LogStep => {
  const t = before.players[0].hand.find(x => x.kind === kind)!;
  return { seat: 0, action: { type: 'discard', tileId: t.id }, reason: null, before, after: before };
};
const k = (s: string) => parseKinds(s)[0];

test('review steps leave out passes (except calls you let go), and every step has text', () => {
  for (const seed of [1, 2, 3]) {
    const log = logged(seed);
    const steps = reviewSteps(log);
    expect(steps.every(s => s.action.type !== 'pass' || (s.seat === 0 && s.text.includes('You could have called')))).toBe(true);   // a pass shows only when you let a call go
    expect(steps.every(s => s.text.length > 0)).toBe(true);
    expect(steps.at(-1)!.after.result).toBeTruthy();
  }
});

test('moments: riichi and calls point at their steps, and the last moment is the end of the hand', () => {
  let sawRiichi = false, sawCall = false;
  for (let seed = 1; seed <= 12; seed++) {
    const steps = reviewSteps(logged(seed));
    const ms = moments(steps);
    expect(ms.at(-1)!.step).toBe(steps.length - 1);
    for (const m of ms) {
      const a = steps[m.step].action;
      if (m.kind === 'riichi') { sawRiichi = true; expect(a.type === 'discard' && a.riichi).toBe(true); }
      if (m.kind === 'call') { sawCall = true; expect(['chi', 'pon', 'kan']).toContain(a.type); }
    }
  }
  expect(sawRiichi && sawCall).toBe(true);
});

test('readyOn lists the winning tiles of a ready hand, and nothing otherwise', () => {
  const s = yourTurn('123m456p789s11z23m1z');
  s.players[0].hand = parseTiles('123m456p789s11z23m');
  expect(readyOn(s, 0)).toEqual(parseKinds('14m'));
  s.players[0].hand = parseTiles('123m456p789s15z23m');
  expect(readyOn(s, 0)).toEqual([]);
});

test('your flag: a discard that keeps 4+ fewer helpful tiles than another at the same distance', () => {
  // the daily puzzle's hands have one clearly best discard
  const p = dailyPuzzle('2027-01-04', 'beginner', WRC);
  if (p.type !== 'discard') throw new Error('expected a discard puzzle');
  const copies = new Map<number, number>();
  const tiles = p.hand.map(kind => { const c = copies.get(kind) ?? 1; copies.set(kind, c + 1); return { id: kind * 4 + (c % 4), kind, red: false }; });
  const before = yourTurn('123m456p789s11z23m1z', s => { s.players[0].hand = tiles; s.wall.doraIndicators = [{ id: p.doraIndicator * 4, kind: p.doraIndicator, red: false }]; });
  const opts = discardOptions(p.hand, p.doraIndicator);
  const worse = opts.find(o => o.shanten === opts[0].shanten && opts[0].live - o.live >= 4)!;
  expect(yourFlag(discard(before, worse.kind))).toMatch(new RegExp(`${termForTile(p.answer[0]).english} would have kept \\d+ more tiles that help`));
  expect(yourFlag(discard(before, p.answer[0]))).toBeNull();
});

test('your flag: throwing a dangerous tile into riichi while holding a certainly safe one (unless you are ready)', () => {
  const riichi = (s: RoundState) => {
    s.players[1].riichi = 'riichi';
    s.players[1].discards = parseTiles('9m1p4z').map(tile => ({ tile, sideways: false, called: false, afterRiichi: false, tsumogiri: false }));
  };
  const before = yourTurn('23m456p78s1177z9m35p', riichi);
  expect(yourFlag(discard(before, k('3p')))).toMatch(/9 character was genbutsu/);
  expect(yourFlag(discard(before, k('9m')))).toBeNull();
  // ready yourself: pushing is a choice, not a mistake
  const ready = yourTurn('123m456p789s11z23m6p', riichi);
  expect(yourFlag(discard(ready, k('6p')))).toBeNull();
});

test('no flags when you are in riichi (forced) or the hand is open', () => {
  const inRiichi = yourTurn('23m456p789s1177z4z5p', s => { s.players[0].riichi = 'riichi'; });
  expect(yourFlag(discard(inRiichi, k('2m')))).toBeNull();
  const open = yourTurn('23m456p789s1177z4z5p', s => { s.players[0].hand = s.players[0].hand.slice(0, 11); s.players[0].melds = [{ type: 'pon', kinds: parseKinds('777z'), tiles: parseTiles('777z'), from: 1 } as never]; });
  expect(yourFlag(discard(open, k('2m')))).toBeNull();
});

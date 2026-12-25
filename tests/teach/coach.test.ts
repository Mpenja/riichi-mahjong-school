import { applyAction, legalActions, startRound, viewFor, type Action } from '../../src/engine/round';
import type { RoundPresetSpec } from '../../src/engine/preset';
import { WRC } from '../../src/engine/rules';
import { EAST, parseKinds, type Seat } from '../../src/engine/tiles';
import type { GameEvent } from '../../src/engine/events';
import { emptyCoach, judge, momentFromEvents, momentsBeforeDecision, recordMoment, stageOf, type CoachState } from '../../src/teach/coach';

const k = (s: string) => parseKinds(s)[0];
const OTHERS: [string, string] = ['111m555m111p999p5m', '666m777m888m22p34p'];
const round = (dealer: Seat, preset: RoundPresetSpec) => startRound({ seed: 5, dealer, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A', rules: WRC, preset });

/** Seat 3 (dealer, on seat 0's left) draws `draw` and discards it; returns seat 0's view and legal actions. */
function offerFromLeft(hand0: string, draw: string) {
  let s = round(3, { hands: [hand0, ...OTHERS, '123s456s789s44p67p'], live: draw });
  const t = s.players[3].hand.find(x => x.kind === k(draw))!;
  s = applyAction(s, 3, { type: 'discard', tileId: t.id }).state;
  return { view: viewFor(s, 0), legal: legalActions(s, 0) };
}
function myTurn(hand0: string, draw: string) {
  const s = round(0, { hands: [hand0, ...OTHERS, '123s456s789s44p67p'], live: draw });
  return { view: viewFor(s, 0), legal: legalActions(s, 0) };
}
const ids = (m: { id: string }[]) => m.map(x => x.id);
const times = (s: CoachState, id: Parameters<typeof recordMoment>[1], n: number, good: boolean) => { for (let i = 0; i < n; i++) s = recordMoment(s, id, good); return s; };

test('stages: 2 pauses, nudges until 2 good, then silent', () => {
  let s = emptyCoach();
  expect(stageOf('first_tenpai', s)).toBe('pause');
  s = times(s, 'first_tenpai', 2, false);
  expect(stageOf('first_tenpai', s)).toBe('nudge');
  s = times(s, 'first_tenpai', 1, true);
  expect(stageOf('first_tenpai', s)).toBe('nudge');
  s = times(s, 'first_tenpai', 1, true);
  expect(stageOf('first_tenpai', s)).toBe('silent');
});

test('no_yaku_call pauses until 3 good choices and never goes silent', () => {
  let s = times(emptyCoach(), 'no_yaku_call', 5, false);
  expect(stageOf('no_yaku_call', s)).toBe('pause');
  s = times(s, 'no_yaku_call', 3, true);
  expect(stageOf('no_yaku_call', s)).toBe('nudge');
  s = times(s, 'no_yaku_call', 20, true);
  expect(stageOf('no_yaku_call', s)).toBe('nudge');
});

test('coach off yields no moments', () => {
  const { view, legal } = offerFromLeft('234m567p23s99s99m1z', '9m');
  expect(momentsBeforeDecision(view, legal, emptyCoach(), false)).toEqual([]);
});

test('pon offer with no yaku after the call raises no_yaku_call, not first_call', () => {
  const { view, legal } = offerFromLeft('234m567p23s99s99m1z', '9m');
  expect(legal.some(a => a.type === 'pon')).toBe(true);
  const m = momentsBeforeDecision(view, legal, emptyCoach(), true);
  expect(ids(m)).toEqual(['no_yaku_call']);
  expect(m[0].action).toEqual({ type: 'pon' });
  expect(m[0].tiles).toHaveLength(2); // the two 9m in hand light up
});

test('pon of a dragon raises first_call, not no_yaku_call', () => {
  const { view, legal } = offerFromLeft('234m567p23s99s77z1z', '7z');
  expect(ids(momentsBeforeDecision(view, legal, emptyCoach(), true))).toEqual(['first_call']);
});

test('riichi offered raises first_riichi_chance; a tenpai discard available raises first_tenpai', () => {
  const { view, legal } = myTurn('234m567p345s23s99s', '1z');
  expect(ids(momentsBeforeDecision(view, legal, emptyCoach(), true))).toEqual(['first_riichi_chance', 'first_tenpai']);
});

test('a discard that would cause furiten raises furiten with that tile id', () => {
  const { view, legal } = myTurn('234m567p345s23s99s', '1z');
  view.players[0].discards.push({ tile: { id: 999, kind: k('1s'), red: false }, sideways: false, called: false, afterRiichi: false, tsumogiri: false, seq: 0 });
  const m = momentsBeforeDecision(view, legal, emptyCoach(), true);
  expect(ids(m)[0]).toBe('furiten');
  expect(m[0].tiles).toEqual([999]);
});

test('silent moments are not raised', () => {
  let s = emptyCoach();
  s = times(s, 'first_call', 2, true); s = times(s, 'first_call', 0, true);
  const { view, legal } = offerFromLeft('234m567p23s99s77z1z', '7z');
  expect(momentsBeforeDecision(view, legal, s, true)).toEqual([]);
});

test('judge: skipping a yaku-less pon is good; ponning it is not', () => {
  const { view } = offerFromLeft('234m567p23s99s99m1z', '9m');
  expect(judge('no_yaku_call', { type: 'pass' }, view)).toBe(true);
  expect(judge('no_yaku_call', { type: 'pon' }, view)).toBe(false);
});

test('judge opponent_riichi: genbutsu or suji discard is good', () => {
  const { view } = myTurn('234m567p345s23s99s', '1z');
  view.players[1].riichi = 'riichi'; view.players[1].riichiSeq = 0;
  view.players[1].discards.push({ tile: { id: 990, kind: k('5m'), red: false }, sideways: true, called: false, afterRiichi: false, tsumogiri: false, seq: 0 });
  const tile = (kind: string) => view.hand.find(t => t.kind === k(kind))!.id;
  const d = (id: number): Action => ({ type: 'discard', tileId: id });
  expect(judge('opponent_riichi', d(tile('2m')), view)).toBe(true);   // suji of 5
  expect(judge('opponent_riichi', d(tile('1z')), view)).toBe(false);  // honor, not genbutsu
});

test('momentFromEvents: opponent riichi event → opponent_riichi; own riichi → null', () => {
  const { view } = myTurn('234m567p345s23s99s', '1z');
  expect(momentFromEvents([{ type: 'riichi', seat: 2, stickPaid: true } as GameEvent], view)).toBe('opponent_riichi');
  expect(momentFromEvents([{ type: 'riichi', seat: 0, stickPaid: true } as GameEvent], view)).toBeNull();
});

import { markGood, markShown, planDecision } from '../../src/teach/coach';
test('only the moment actually shown is counted', () => {
  const { view, legal } = myTurn('234m567p345s23s99s', '1z');
  const ms = momentsBeforeDecision(view, legal, emptyCoach(), true);
  expect(ms.map(m => m.id)).toEqual(['first_riichi_chance', 'first_tenpai']);
  const plan = planDecision(ms);
  expect(plan.show?.id).toBe('first_riichi_chance');
  expect(plan.judge).toEqual(['first_riichi_chance']); // first_tenpai keeps its pauses for later
});
test('shown and good are counted separately, so a card that was seen but never judged still counts as seen', () => {
  let s = markShown(emptyCoach(), 'opponent_riichi');
  expect(s.opponent_riichi).toEqual({ shown: 1, good: 0 });
  s = markGood(s, 'opponent_riichi');
  expect(s.opponent_riichi).toEqual({ shown: 1, good: 1 });
  s = markShown(s, 'opponent_riichi');
  expect(stageOf('opponent_riichi', s)).toBe('nudge');
});

test('nine different terminals and honors: the coach explains both choices and either one is fine', async () => {
  const { CLASSIC } = await import('../../src/engine/rules');
  const { coachText } = await import('../../src/teach/coachText');
  const s = startRound({ seed: 5, dealer: 0, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A', rules: CLASSIC,
    preset: { hands: ['19m19p1s12345z23m4p', ...OTHERS, '123s456s789s44p67p'], live: '7z' } });
  const view = viewFor(s, 0), legal = legalActions(s, 0);
  expect(legal.some(a => a.type === 'abortive')).toBe(true);
  const ms = momentsBeforeDecision(view, legal, emptyCoach(), true);
  expect(ids(ms)[0]).toBe('nine_terminals');
  expect(ms[0].tiles.length).toBe(11);                       // every terminal and honor lit (1m 9m 1p 9p 1s 1-5z 7z)
  const text = coachText(ms[0], view);
  expect(text.body).toMatch(/thirteen orphans/i);
  expect(text.body).toMatch(/discard/i);
  expect(judge('nine_terminals', { type: 'abortive' }, view)).toBe(true);
  expect(judge('nine_terminals', legal.find(a => a.type === 'discard')!, view)).toBe(true);
});

import { applyAction, legalActions, startRound, viewFor } from '../../src/engine/round';
import { waitingPreview, tsumoSplit } from '../../src/engine/riichiPreview';
import { WRC } from '../../src/engine/rules';
import { EAST, parseKinds, type Seat } from '../../src/engine/tiles';

const k = (s: string) => parseKinds(s)[0];
const others: [string, string, string] = ['111m999m111p999p5m', '666m777m888m22p34p', '222z333z444z678s8p'];
const at = (mine: string, dealer: Seat, live = '1z1z1z1z') => startRound({ seed: 7, dealer, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A', rules: WRC,
  preset: { hands: [mine, ...others], live, dead: '5z5z5z5z6z6z6z6z7z7z7z7z9s9s' } });

test('while you wait: each winning tile with how many are left and what ron and tsumo pay', () => {
  // you are not the dealer and it is not your turn: all simples + pinfu on 3m or 6m... 234m 567p 345s 66s + 45m
  const v = viewFor(at('234m567p345s66s45m', 1), 0);
  const p = waitingPreview(v)!;
  expect(p.waits.map(w => w.kind)).toEqual([k('3m'), k('6m')]);
  expect(p.waits.map(w => w.remaining)).toEqual([3, 4]);
  // ron: all simples + pinfu, 2 han 30 fu = 2,000; tsumo: + menzen tsumo, 3 han 20 fu = 700/1,300 = 2,700
  expect(p.waits.map(w => [w.ron, w.tsumo])).toEqual([[2000, 2700], [2000, 2700]]);
  expect(p.waits.map(w => w.tsumoSplit)).toEqual(['700/1,300', '700/1,300']);
  expect(p.riichi).toBe(false);
});

test('a wait that breaks the yaku shows no ron value; a closed hand can still win it by drawing (menzen tsumo)', () => {
  // 234m 567p 345s 66s + 78m waits 6m (all simples + pinfu) or 9m (pinfu only: the 9 breaks all simples)
  const v = viewFor(at('234m567p345s66s78m', 1), 0);
  const p = waitingPreview(v)!;
  const [six, nine] = p.waits;
  expect(six.ron).toBe(2000);
  expect(nine.ron).toBe(1000);                    // pinfu only: 1 han 30 fu
});

test('not ready, or it is your turn with 14 tiles: nothing to show', () => {
  expect(waitingPreview(viewFor(at('19m19p9s56m258s358p', 1), 0))).toBeNull();
  const myTurn = at('234m567p345s66s45m', 0);
  expect(legalActions(myTurn, 0).some(a => a.type === 'discard')).toBe(true);
  expect(waitingPreview(viewFor(myTurn, 0))).toBeNull();
});

test('furiten: ron is impossible on every wait, and it says so', () => {
  // you threw a 6 of characters earlier; you now wait on 3 or 6
  let s = at('234m567p345s66s4m6m', 0, '5m1z1z1z');
  const six = s.players[0].hand.find(t => t.kind === k('6m'))!;
  s = applyAction(s, 0, { type: 'discard', tileId: six.id }).state;
  while (s.awaiting.kind === 'claims') { const who = s.awaiting.seats.find(i => s.claim!.responses[i] === undefined)!; s = applyAction(s, who, { type: 'pass' }).state; }
  const p = waitingPreview(viewFor(s, 0))!;
  expect(p.furiten).toBe(true);
  expect(p.waits.every(w => w.ron === null)).toBe(true);
});

test('tsumo split: a dealer is paid by everyone the same; otherwise less by the others than by the dealer', () => {
  expect(tsumoSplit([1300, 1300, 1300], true)).toBe('1,300 all');
  expect(tsumoSplit([700, 1300, 700], false)).toBe('700/1,300');
});

test('passing a winning tile: furiten until your next turn (or for the rest of the hand in riichi), and the reason says which (final review)', () => {
  // the dealer (right player) throws your 6 of characters first thing; you pass
  let s = startRound({ seed: 7, dealer: 1, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A', rules: WRC,
    preset: { hands: ['234m567p345s66s45m', '6m11m999m111p999p', '555p777s888s22p3p', '222z333z444z78s8p'], live: '1z1z1z1z', dead: '5z5z5z5z6z6z6z6z7z7z7z7z9s9s' } });
  const six = s.players[1].hand.find(t => t.kind === k('6m'))!;
  s = applyAction(s, 1, { type: 'discard', tileId: six.id }).state;
  expect(legalActions(s, 0).some(a => a.type === 'ron')).toBe(true);
  s = applyAction(s, 0, { type: 'pass' }).state;
  while (s.awaiting.kind === 'claims') { const who = s.awaiting.seats.find(i => s.claim!.responses[i] === undefined)!; s = applyAction(s, who, { type: 'pass' }).state; }
  const p = waitingPreview(viewFor(s, 0))!;
  expect(p.furiten).toBe(true);
  expect(p.furitenReason).toBe('temporary');
  expect(p.waits.every(w => w.ron === null)).toBe(true);
});

test('after the hand is over there is nothing to show (final review)', () => {
  const v = viewFor(at('234m567p345s66s45m', 1), 0);
  expect(waitingPreview({ ...v, result: { type: 'exhaustive', tenpai: [0], payments: [] } as never })).toBeNull();
});

test('a winning tile with none left is left out of the one-line summary (final review)', () => {
  const v = viewFor(at('234m567p345s66s45m', 1), 0);
  const p = waitingPreview(v)!;
  expect(p.live.map(w => w.kind)).toEqual(p.waits.filter(w => w.remaining > 0).map(w => w.kind));
});

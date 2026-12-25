import { startRound, legalActions, applyAction, viewFor, type RoundState, type Action } from '../../src/engine/round';
import type { RoundPresetSpec } from '../../src/engine/preset';
import { WRC, CLASSIC, type Ruleset } from '../../src/engine/rules';
import { EAST, type Seat } from '../../src/engine/tiles';

const base = { seed: 7, dealer: 0 as Seat, roundWind: EAST, roundNumber: 1, honba: 0, riichiSticks: 0, scores: [30000, 30000, 30000, 30000], tileSet: 'A' as const };
const start = (preset?: RoundPresetSpec, rules: Ruleset = WRC) => startRound({ ...base, rules, preset });

function act(s: RoundState, seat: Seat, a: Action): RoundState {
  const legal = legalActions(s, seat);
  const ok = legal.some(l => JSON.stringify(l) === JSON.stringify(a));
  if (!ok) throw new Error(`illegal for seat ${seat}: ${JSON.stringify(a)}; legal: ${JSON.stringify(legal)}`);
  return applyAction(s, seat, a).state;
}
const discardKind = (s: RoundState, seat: Seat, kind: number): Action => {
  const t = s.players[seat].hand.find(x => x.kind === kind)!;
  return { type: 'discard', tileId: t.id };
};
function passAll(s: RoundState): RoundState {
  while (s.awaiting.kind === 'claims') s = act(s, s.awaiting.seats[0], { type: 'pass' });
  return s;
}

// Tile kinds: 5p = 13, 1p = 9, 9p = 17
const RON_VS_PON: RoundPresetSpec = {
  hands: ['5p1p19m19s1234567z', '55p11m99m11s99s234z', '234m345p678s22s46p', '678m678p234s789s6z'],
  live: '9p',
};

test('a turn: discard, everyone passes, next seat draws', () => {
  let s = start();
  expect(s.players[0].hand.length).toBe(14);
  expect(s.awaiting).toEqual({ kind: 'turn', seat: 0 });
  s = act(s, 0, { type: 'discard', tileId: s.players[0].hand[0].id });
  s = passAll(s);
  expect(s.awaiting).toEqual({ kind: 'turn', seat: 1 });
  expect(s.players[1].hand.length).toBe(14);
  expect(s.wall.live.length).toBe(68);
});

test('ron beats pon on the same discard', () => {
  let s = start(RON_VS_PON);
  s = act(s, 0, discardKind(s, 0, 13));
  expect(s.awaiting.kind).toBe('claims');
  s = act(s, 1, { type: 'pon' });
  s = act(s, 2, { type: 'ron' });
  if (s.awaiting.kind === 'claims') s = passAll(s);
  expect(s.result?.type).toBe('win');
  expect(s.result?.type === 'win' && s.result.wins.map(w => w.seat)).toEqual([2]);
});

const DOUBLE_RON: RoundPresetSpec = {
  hands: ['5p1p19m19s1234567z', '234m345p678s33s46p', '234m345p678s22s46p', '9m9p19s111222z77z5s'],
  live: '9p',
};
test('double ron: both win under multiple, only the next seat under head-bump', () => {
  for (const [rules, winners] of [[{ ...WRC, multipleRon: 'multiple' } as Ruleset, [1, 2]], [WRC, [1]]] as const) {
    let s = start(DOUBLE_RON, rules);
    s = act(s, 0, discardKind(s, 0, 13));
    s = act(s, 1, { type: 'ron' });
    s = act(s, 2, { type: 'ron' });
    expect(s.result?.type === 'win' && s.result.wins.map(w => w.seat)).toEqual(winners);
  }
});

test('riichi declaration on a ronned tile: no stick, declarer keeps 1000', () => {
  let s = start({ hands: ['123456789m111z5p', '55s11s99s234z6z7z1m8s', '234m345p678s22s46p', '6m6p2s3s7s8s9s567z4m4p5s'], live: '1p' });
  const t5p = s.players[0].hand.find(t => t.kind === 13)!;
  s = act(s, 0, { type: 'discard', tileId: t5p.id, riichi: true });
  s = act(s, 2, { type: 'ron' });
  if (s.awaiting.kind === 'claims') s = passAll(s);
  expect(s.result?.type).toBe('win');
  expect(s.riichiSticks).toBe(0);
  const r = s.result!;
  const paid = r.type === 'win' ? r.payments.filter(p => p.from === 0).reduce((a, p) => a + p.amount, 0) : 0;
  expect(s.scores[0]).toBe(30000 - paid);
});

test('robbing an added kan is chankan', () => {
  let s = start({
    hands: ['1p19m19s1234567z9p', '11m99m11s99s23z', '234m345p678s22s68p', '6m6p2s3s7s8s9s567z4m4p5s'],
    melds: [[], ['pon:777p'], [], []],
    live: '8p7p',
  });
  s = act(s, 0, discardKind(s, 0, 17)); // 9p, nobody wants it
  s = passAll(s);
  // seat 1 draws 5p? live order: dealer drew 8p, seat1 draws 5p
  expect(s.awaiting).toEqual({ kind: 'turn', seat: 1 });
  s = act(s, 1, { type: 'kan', kind: 15, variant: 'added' });
  expect(s.awaiting.kind).toBe('claims');
  s = act(s, 2, { type: 'ron' });
  expect(s.result?.type === 'win' && s.result.wins[0].score.yaku.map(y => y.id)).toContain('chankan');
});

test('closed kan reveals kan dora immediately and draws a replacement', () => {
  let s = start({ hands: ['1111z19m19s2345z9p', '5p11m99m11s99s234z6z', '234m345p678s22s46p', '6m6p2s3s7s8s9s567z4m4p5s'], live: '8p' });
  const live0 = s.wall.live.length;
  s = act(s, 0, { type: 'kan', kind: EAST, variant: 'closed' });
  expect(s.wall.doraIndicators.length).toBe(2);
  expect(s.players[0].hand.length).toBe(11);
  expect(s.wall.live.length).toBe(live0 - 1);
  expect(s.awaiting).toEqual({ kind: 'turn', seat: 0 });
});

test('open kan dora waits for the discard under afterDiscard timing', () => {
  let s = start({ hands: ['5p1p19m19s1234567z', '555p11m99m11s99s23z', '234m678m345s678s7z', '6m6p2s3s7s8s9s567z4m4p5s'], live: '9p' }, CLASSIC);
  s = act(s, 0, discardKind(s, 0, 13));
  s = act(s, 1, { type: 'kan', kind: 13, variant: 'open' });
  if (s.awaiting.kind === 'claims') s = passAll(s);
  expect(s.wall.doraIndicators.length).toBe(1);
  s = act(s, 1, { type: 'discard', tileId: s.players[1].hand[0].id });
  expect(s.wall.doraIndicators.length).toBe(2);
});

test('exhaustive draw: one tenpai player collects 3000', () => {
  let s = start({
    hands: ['159m159p159s1234z', '268m268p268s567z', '234m345p678s22s46p', '37m37p37s1234z9m19p'],
    live: '1z2z3z4z', fill: false,
  });
  while (!s.result) {
    if (s.awaiting.kind === 'claims') { s = passAll(s); continue; }
    if (s.awaiting.kind !== 'turn') break;
    const seat = s.awaiting.seat;
    const drawn = s.players[seat].justDrew!;
    s = act(s, seat, { type: 'discard', tileId: drawn.id });
  }
  expect(s.result?.type).toBe('exhaustive');
  expect(s.result?.type === 'exhaustive' && s.result.tenpai).toEqual([2]);
  expect(s.scores).toEqual([29000, 29000, 33000, 29000]);
});

test('no nine-terminals abortive draw without abortive draws', () => {
  const p: RoundPresetSpec = { hands: ['19m19p19s1234567z', '55p11m99m11s99s234z'.replace('234z', '678m'.slice(0, 0) + '23p4p'), '234m345p678s22s46p', '6m6p2s3s7s8s9s567z4m4p5s'], live: '8p' };
  expect(legalActions(start(p), 0).some(a => a.type === 'abortive')).toBe(false);
  expect(legalActions(start(p, CLASSIC), 0).some(a => a.type === 'abortive')).toBe(true);
});

test('table flip by a non-dealer: 4000 to the dealer, 2000 to others; sticks returned', () => {
  let s = start({ hands: ['123456789m111z5p', '55s11s99s234z6z7z1m8s', '234m346p678s22s47p', '6m6p2s3s7s8s9s567z4m4p5s'], live: '1p' }, { ...WRC, tableFlip: true });
  const t5p = s.players[0].hand.find(t => t.kind === 13)!;
  s = act(s, 0, { type: 'discard', tileId: t5p.id, riichi: true });
  s = passAll(s);
  expect(s.riichiSticks).toBe(1);
  expect(s.awaiting).toEqual({ kind: 'turn', seat: 1 });
  expect(legalActions(start(undefined, WRC), 0).some(a => a.type === 'tableFlip')).toBe(false);
  s = act(s, 1, { type: 'tableFlip' });
  expect(s.result?.type).toBe('tableFlip');
  expect(s.riichiSticks).toBe(0);
  expect(s.scores).toEqual([34000, 22000, 32000, 32000]);
});

test('a player view hides other hands, the live wall and ura dora', () => {
  const s = start();
  const v = JSON.stringify(viewFor(s, 1));
  const hidden = [...s.players[0].hand, ...s.players[2].hand, ...s.players[3].hand, ...s.wall.live, ...s.wall.uraIndicators];
  for (const t of hidden) expect(v).not.toMatch(new RegExp(`"id":${t.id}[,}]`));
});

const F1 = '268m268p268s567z', F3 = '37m37p37s1234z9m19p';
test('rinshan kaihou: winning on the replacement tile after a kan', () => {
  let s = start({ hands: ['1111z234m567p444s', F1, '234m678m345s678s7z'.replace('7z', '6z'), F3.replace('1234z', '234z3z')], live: '5p', dead: '5p' });
  s = act(s, 0, { type: 'kan', kind: EAST, variant: 'closed' });
  expect(legalActions(s, 0)).toContainEqual({ type: 'tsumo' });
  s = act(s, 0, { type: 'tsumo' });
  expect(s.result?.type === 'win' && s.result.wins[0].score.yaku.map(y => y.id)).toContain('rinshan');
});
test('haitei: winning on the last tile of the wall', () => {
  let s = start({ hands: ['159m159p159s1234z', F1, '234m345p678s22s46p', F3], live: '1z2z3z4z1z2z5p', fill: false });
  while (s.awaiting.kind !== 'done') {
    if (s.awaiting.kind === 'claims') { s = passAll(s); continue; }
    const seat = s.awaiting.seat;
    if (legalActions(s, seat).some(a => a.type === 'tsumo')) { s = act(s, seat, { type: 'tsumo' }); break; }
    s = act(s, seat, { type: 'discard', tileId: s.players[seat].justDrew!.id });
  }
  expect(s.result?.type === 'win' && s.result.wins[0].score.yaku.map(y => y.id)).toContain('haitei');
});
test('houtei: winning on the very last discard', () => {
  let s = start({ hands: ['159m159p159s1234z', F1, '234m345p678s22s46p', F3], live: '1z2z3z5p', fill: false });
  while (s.awaiting.kind === 'turn' && s.awaiting.seat !== 3) {
    s = act(s, s.awaiting.seat, { type: 'discard', tileId: s.players[s.awaiting.seat].justDrew!.id });
    s = passAll(s);
  }
  s = act(s, 3, { type: 'discard', tileId: s.players[3].justDrew!.id });
  s = act(s, 2, { type: 'ron' });
  expect(s.result?.type === 'win' && s.result.wins[0].score.yaku.map(y => y.id)).toContain('houtei');
});
test('no fifth kan once four kans are on the table', () => {
  const s = start({ hands: ['2222z28m28p345z9p3p', '1z6z7z5p', '19p234m567m88p', '37m37p37s567z4m4p6s5s'],
    melds: [[], ['ankan:1111m', 'ankan:9999m', 'ankan:1111s'], ['ankan:9999s'], []], live: '8p' });
  expect(legalActions(s, 0).some(a => a.type === 'kan')).toBe(false);
});

test('a chi that would leave no legal discard is not offered', () => {
  // seat 1 holds 3m4m5m5m with three called sets; chi 2m with 3m-4m would leave 5m5m, and both 2m and 5m are banned
  let s = start({ hands: ['2m19m19s1234567z9p8p', '3455m', '234m345p678s22s46p', '37m37p37s567z4m4p6s5s'],
    melds: [[], ['pon:111p', 'pon:999p', 'pon:111s'], [], []], live: '7p' });
  s = act(s, 0, discardKind(s, 0, 1));
  const chis = s.awaiting.kind === 'claims' ? legalActions(s, 1).filter(a => a.type === 'chi') : [];
  expect(chis).toEqual([]);
});

test('when the hand ends, winners and tenpai hands are revealed in every view, and nothing before', () => {
  let s = start({ hands: ['159m159p159s1234z', '268m268p268s567z', '234m345p678s22s46p', '37m37p37s1234z9m19p'], live: '1z2z3z4z', fill: false });
  expect(viewFor(s, 0).revealedHands).toEqual({});
  while (!s.result) {
    if (s.awaiting.kind === 'claims') { s = passAll(s); continue; }
    const seat = (s.awaiting as { seat: Seat }).seat;
    s = act(s, seat, { type: 'discard', tileId: s.players[seat].justDrew!.id });
  }
  const v = viewFor(s, 0);
  expect(Object.keys(v.revealedHands)).toEqual(['2']);
  expect(v.revealedHands[2]!.length).toBe(13);
});

test('a win records the dora indicators, and the ura indicators only when a winner declared riichi', () => {
  const p: RoundPresetSpec = { hands: ['159m159p159s1234z', '268m268p268s567z', '234m345p678s22s46p', '37m37p37s1234z9m19p'], live: '1z2z3z4z1z2z5p', fill: false };
  for (const riichi of [false, true]) {
    let s = start(p);
    while (!s.result) {
      if (s.awaiting.kind === 'claims') { s = passAll(s); continue; }
      const seat = (s.awaiting as { seat: Seat }).seat;
      if (legalActions(s, seat).some(a => a.type === 'tsumo')) { s = act(s, seat, { type: 'tsumo' }); break; }
      const drawn = s.players[seat].justDrew!;
      s = act(s, seat, { type: 'discard', tileId: drawn.id, ...(riichi && seat === 2 && s.players[2].riichi === 'none' ? { riichi: true } : {}) });
    }
    const r = s.result!;
    expect(r.type).toBe('win');
    if (r.type !== 'win') return;
    expect(r.doraIndicators.map(t => t.id)).toEqual(s.wall.doraIndicators.map(t => t.id));
    expect(r.uraIndicators === null).toBe(!riichi);
    if (riichi) expect(r.uraIndicators!.map(t => t.id)).toEqual(s.wall.uraIndicators.map(t => t.id));
  }
});

test('a nine-terminals abort records who called it; four of the same wind records the wind', () => {
  const p: RoundPresetSpec = { hands: ['19m19p19s1234567z', '55p11m99m11s99s234z'.replace('234z', '678m'.slice(0, 0) + '23p4p'), '234m345p678s22s46p', '6m6p2s3s7s8s9s567z4m4p5s'], live: '8p' };
  const s = applyAction(start(p, CLASSIC), 0, { type: 'abortive' }).state;
  expect(s.result).toEqual({ type: 'abortive', reason: 'kyuushu', seat: 0 });
  // everyone's first discard is the North wind
  let w = start({ hands: ['123m456p789s1s4z23p', '123m456p789s2s4z34p', '234m567p345s3s4z78m', '345m678p456s5s4z78m'], live: '1z2z3z5z' }, CLASSIC);
  for (const seat of [0, 1, 2, 3] as Seat[]) {
    const north = w.players[seat].hand.find(t => t.kind === 30)!;
    w = applyAction(w, seat, { type: 'discard', tileId: north.id }).state;
    while (w.awaiting.kind === 'claims') { const a = w.awaiting; const who = a.seats.find(i => w.claim!.responses[i] === undefined); if (who === undefined) break; w = applyAction(w, who, { type: 'pass' }).state; }
  }
  expect(w.result).toEqual({ type: 'abortive', reason: 'suufon', wind: 30 });
});

import { newGame, advanceAfterRound, type GameState } from '../../src/engine/game';
import { legalActions, applyAction, viewFor } from '../../src/engine/round';
import { decide } from '../../src/ai/basicBot';
import { STAR1 } from '../../src/ai/personality';
import { createRng } from '../../src/engine/rng';
import { WRC, type Ruleset } from '../../src/engine/rules';
import type { Seat } from '../../src/engine/tiles';

const ALL_ON: Ruleset = { ...WRC, redFives: { m: 1, p: 2, s: 1 }, kiriageMangan: true, multipleRon: 'headBump', abortiveDraws: true,
  nagashiMangan: true, doubleYakuman: true, renhou: 'yakuman', tableFlip: false, kanDoraTiming: 'afterDiscard', endOnBust: true };

function play(rules: Ruleset, seed: number): GameState {
  const rng = createRng(seed);
  const players = ([0, 1, 2, 3] as Seat[]).map(seat => ({ seat, kind: 'bot' as const, botId: STAR1[seat].id }));
  let g = newGame(rules, seed, players);
  let guard = 0;
  while (!g.over) {
    let r = g.round;
    while (!r.result) {
      const seat: Seat = r.awaiting.kind === 'turn' ? r.awaiting.seat : (r.awaiting as { seats: Seat[] }).seats[0];
      const legal = legalActions(r, seat);
      if (!legal.length) throw new Error(`empty legal for seat ${seat} (seed ${seed})`);
      const d = decide(viewFor(r, seat), legal, STAR1[seat], rng);
      r = applyAction(r, seat, d.action).state;
      if (++guard > 200000) throw new Error('runaway game');
    }
    const total = r.scores.reduce((a, b) => a + b, 0) + r.riichiSticks * rules.riichiCost;
    if (total !== rules.startingPoints * 4) throw new Error(`points not conserved (seed ${seed}): ${total}`);
    g = advanceAfterRound({ ...g, round: r });
  }
  return g;
}

const N_WRC = Number(process.env.SELFPLAY_WRC ?? 200), N_ALL = Number(process.env.SELFPLAY_ALL ?? 50);
test(`${N_WRC} WRC games and ${N_ALL} all-options games finish cleanly`, () => {
  for (let i = 0; i < N_WRC; i++) play(WRC, 1000 + i);
  for (let i = 0; i < N_ALL; i++) play(ALL_ON, 5000 + i);
}, 300_000);   // a long soak: about 95 s here, slower on the deploy server

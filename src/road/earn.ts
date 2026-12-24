import type { RoundState } from '../engine/round';
import { finalStandings, type GameState } from '../engine/game';
import type { Award } from './road';

/** What a finished hand can earn the player (seat 0): "firsts" only. applyAwards drops any already earned. */
export function handAwards(r: RoundState): Award[] {
  const res = r.result;
  if (!res) return [];
  const out: Award[] = [];
  const me = r.players[0];
  const othersRiichi = r.players.some((p, i) => i !== 0 && p.riichi !== 'none');
  if (res.type === 'win') {
    const mine = res.wins.find(w => w.seat === 0);
    const dealtIn = res.wins.some(w => w.from === 0);
    if (mine) {
      out.push({ key: 'first:win', pts: 20, label: 'First win' });
      if (me.riichi !== 'none') out.push({ key: 'first:riichi_win', pts: 20, label: 'First riichi win' });
      if (mine.from === null) out.push({ key: 'first:tsumo', pts: 10, label: 'First tsumo' });
      if (me.melds.some(m => m.open)) out.push({ key: 'first:called_win', pts: 10, label: 'First win with called sets' });
      const limit = mine.score.limit === 'yonbaiman' ? 'sanbaiman' : mine.score.limit;
      const big: Record<string, number> = { mangan: 30, haneman: 40, baiman: 50, sanbaiman: 60, yakuman: 100 };
      if (limit && big[limit]) out.push({ key: `first:${limit}`, pts: big[limit], label: `First ${limit[0].toUpperCase()}${limit.slice(1)}!`, fanfare: true });
    } else if (!dealtIn && othersRiichi && me.riichi === 'none') {
      out.push({ key: 'first:safe_fold', pts: 20, label: 'First safe fold against a riichi' });
    }
  } else if (othersRiichi && me.riichi === 'none' && (res.type === 'exhaustive' || (res.type === 'abortive' && res.reason !== 'sanchahou'))) {
    // A draw you got through safely. Not a triple ron on your own tile, and not a table flip.
    out.push({ key: 'first:safe_fold', pts: 20, label: 'First safe fold against a riichi' });
  }
  return out;
}

const PLACE_PTS = [60, 40, 25, 15];
const ORDINAL = ['1st', '2nd', '3rd', '4th'];

/** Points for finishing a game (half for East-only, rounded up), plus the first 1st place. `gameKey` makes it pay once. */
export function gameAwards(g: GameState, gameKey: string): Award[] {
  const me = finalStandings(g).find(s => s.seat === 0);
  if (!me) return [];
  const full = PLACE_PTS[me.place - 1];
  const pts = g.rules.rounds === 1 ? Math.ceil(full / 2) : full;
  const out: Award[] = [{ key: `game:${gameKey}`, pts, label: `${ORDINAL[me.place - 1]} place${g.rules.rounds === 1 ? ' (East only)' : ''}` }];
  if (me.place === 1) out.push({ key: 'first:first_place', pts: 30, label: 'First 1st place' });
  return out;
}

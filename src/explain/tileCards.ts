import { isHonor, isTerminal, termForTile, type TileKind } from '../engine/tiles';
import type { Term } from './glossary';

/** A card for any tile: its three names and what that kind of tile is good for. */
export function tileCard(kind: TileKind): Term {
  const n = termForTile(kind);
  let body: string;
  if (kind >= 31) body = 'A [[sangenpai|dragon]]. Three of any dragon is a yaku worth 1 han, so keep a pair of them when you can.';
  else if (isHonor(kind)) body = 'A [[kazehai|wind]]. Three of your seat wind or the round wind is worth 1 han; other winds are often the first tiles to let go.';
  else if (isTerminal(kind)) body = 'A [[yaochuuhai|terminal]], the end of its suit. It fits fewer runs than middle tiles, so beginners often discard it early.';
  else body = 'A simple tile (2 to 8). It fits many runs, and a hand of only simples scores [[tanyao|tanyao]].';
  return { ...n, body, lessonId: '2' };
}

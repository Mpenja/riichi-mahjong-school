import { shanten } from '../engine/shanten';
import { doraFromIndicator } from '../engine/tiles';
import type { PlayerView } from '../engine/view';
import { roughValue, shapeNow, yakuInReach, type ReachYaku } from './yakuReach';

const NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八'];
const NAME: Record<ReachYaku, string> = { riichi: 'riichi', menzen_tsumo: 'self-draw', tanyao: 'tanyao', yakuhai: 'yakuhai', toitoi: 'toitoi', honitsu: 'half flush', chinitsu: 'full flush' };

/**
 * One line for the tip area when you aren't ready: how far you are, and the starter yaku still in reach with a rough value.
 * Null when you're ready (the tenpai panel covers that).
 */
export function hintLine(view: PlayerView): string | null {
  const me = view.players[view.seat];
  const sh = shanten(view.hand.map(t => t.kind), me.melds.length);
  if (sh <= 0) return null;
  const head = `${sh} tile${sh === 1 ? '' : 's'} from ready (${NUM[sh] ?? sh}向聴)`;
  const reach = yakuInReach(shapeNow(view));
  if (!reach.length) return `${head} · No yaku in reach yet`;
  // riichi and self-draw are always open to a closed hand; name riichi only when nothing else is in reach
  const named = reach.filter(y => y !== 'menzen_tsumo' && y !== 'riichi');
  const shown = named.length ? named : ['riichi' as ReachYaku];
  const tiles = [...view.hand.map(t => t.kind), ...me.melds.flatMap(m => m.kinds)];
  const dora = view.doraIndicators.reduce((n, ind) => n + tiles.filter(k => k === doraFromIndicator(ind.kind)).length, 0) + view.hand.filter(t => t.red).length;
  const { points } = roughValue(view, named.length ? named : reach);
  return `${head} · Within reach: ${shown.map(y => NAME[y]).join(' / ')}${dora ? ` + ${dora} dora` : ''} → about ${points.toLocaleString('en-US')}`;
}

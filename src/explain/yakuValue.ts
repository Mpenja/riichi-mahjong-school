import type { YakuId } from '../engine/yaku';

type V = number | 'yakuman' | 'mangan';
/** Each yaku's value with a closed hand and an open one (null: closed hands only). Renhou follows WRC (mangan). */
export const YAKU_VALUE: Record<YakuId, { closed: V; open: V | null }> = {
  riichi: { closed: 1, open: null }, double_riichi: { closed: 2, open: null }, ippatsu: { closed: 1, open: null },
  menzen_tsumo: { closed: 1, open: null }, pinfu: { closed: 1, open: null }, iipeikou: { closed: 1, open: null },
  tanyao: { closed: 1, open: 1 },
  yakuhai_haku: { closed: 1, open: 1 }, yakuhai_hatsu: { closed: 1, open: 1 }, yakuhai_chun: { closed: 1, open: 1 },
  yakuhai_seat: { closed: 1, open: 1 }, yakuhai_round: { closed: 1, open: 1 },
  haitei: { closed: 1, open: 1 }, houtei: { closed: 1, open: 1 }, rinshan: { closed: 1, open: 1 }, chankan: { closed: 1, open: 1 },
  chanta: { closed: 2, open: 1 }, ittsu: { closed: 2, open: 1 }, sanshoku: { closed: 2, open: 1 },
  sanshoku_doukou: { closed: 2, open: 2 }, toitoi: { closed: 2, open: 2 }, sanankou: { closed: 2, open: 2 },
  sankantsu: { closed: 2, open: 2 }, chiitoitsu: { closed: 2, open: null }, honroutou: { closed: 2, open: 2 },
  shousangen: { closed: 2, open: 2 }, honitsu: { closed: 3, open: 2 }, junchan: { closed: 3, open: 2 },
  ryanpeikou: { closed: 3, open: null }, chinitsu: { closed: 6, open: 5 }, renhou: { closed: 'mangan', open: null },
  kokushi: { closed: 'yakuman', open: null }, kokushi_13: { closed: 'yakuman', open: null },
  suuankou: { closed: 'yakuman', open: null }, suuankou_tanki: { closed: 'yakuman', open: null },
  daisangen: { closed: 'yakuman', open: 'yakuman' }, shousuushii: { closed: 'yakuman', open: 'yakuman' },
  daisuushii: { closed: 'yakuman', open: 'yakuman' }, tsuuiisou: { closed: 'yakuman', open: 'yakuman' },
  chinroutou: { closed: 'yakuman', open: 'yakuman' }, ryuuiisou: { closed: 'yakuman', open: 'yakuman' },
  chuuren: { closed: 'yakuman', open: null }, chuuren_9: { closed: 'yakuman', open: null },
  suukantsu: { closed: 'yakuman', open: 'yakuman' }, tenhou: { closed: 'yakuman', open: null }, chiihou: { closed: 'yakuman', open: null },
};

const show = (v: V) => (typeof v === 'number' ? `${v} han` : v === 'yakuman' ? 'Yakuman' : 'Mangan');
/** "Closed 3 han · Open 2 han", "Closed only · 1 han", or a single value when open and closed match. */
export function valueLine(id: YakuId): string {
  const { closed, open } = YAKU_VALUE[id];
  if (open === null) return closed === 'yakuman' || closed === 'mangan' ? `${show(closed)} · closed only` : `Closed only · ${show(closed)}`;
  return open === closed ? show(closed) : `Closed ${show(closed)} · Open ${show(open)}`;
}

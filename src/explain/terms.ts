import type { YakuId } from '../engine/yaku';

export type TermId = YakuId | 'seat_wind' | 'round_wind' | 'dealer' | 'dora' | 'dora_indicator' | 'ura_dora'
  | 'dead_wall' | 'honba' | 'riichi_stick' | 'wall_count' | 'riichi' | 'tenpai' | 'furiten'
  | 'chi' | 'pon' | 'kan' | 'ron' | 'tsumo' | 'mangan' | 'haneman' | 'baiman' | 'sanbaiman' | 'yonbaiman' | 'yakuman' | 'han' | 'fu'
  | 'called_set' | 'sideways_discard' | NewTermId;

/** Cards added in stage 2 (design section 7). */
export const NEW_TERM_IDS = ['manzu', 'pinzu', 'souzu', 'jihai', 'kazehai', 'sangenpai', 'yaochuuhai', 'aka_dora',
  'mentsu', 'shuntsu', 'koutsu', 'kantsu', 'jantou', 'agari', 'menzen', 'fuuro',
  'shanten', 'taatsu', 'ukeire',
  'machi', 'ryanmen', 'kanchan', 'penchan', 'shanpon', 'tanki',
  'yaku', 'yaku_nashi', 'kuisagari', 'menzen_only', 'doujun_furiten',
  'genbutsu', 'suji', 'kabe', 'anpai', 'kikenhai', 'betaori',
  'wall', 'dice', 'tehai',
  'kyoku', 'hanchan', 'ryuukyoku', 'tochuu_ryuukyoku', 'kyuushu_kyuuhai', 'suufon_renda', 'suucha_riichi', 'suukaikan', 'sanchahou', 'noten_bappu', 'renchan', 'oorasu', 'agari_yame', 'uma', 'oka'] as const;
export type NewTermId = typeof NEW_TERM_IDS[number];

export const TERM_IDS: TermId[] = ['seat_wind', 'round_wind', 'dealer', 'dora', 'dora_indicator', 'ura_dora',
  'dead_wall', 'honba', 'riichi_stick', 'wall_count', 'riichi', 'tenpai', 'furiten', 'chi', 'pon', 'kan', 'ron', 'tsumo',
  'mangan', 'haneman', 'baiman', 'sanbaiman', 'yonbaiman', 'yakuman', 'han', 'fu', 'called_set', 'sideways_discard', ...NEW_TERM_IDS];

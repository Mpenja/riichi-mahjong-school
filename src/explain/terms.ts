import type { YakuId } from '../engine/yaku';

export type TermId = YakuId | 'seat_wind' | 'round_wind' | 'dealer' | 'dora' | 'dora_indicator' | 'ura_dora'
  | 'dead_wall' | 'honba' | 'riichi_stick' | 'wall_count' | 'riichi' | 'tenpai' | 'furiten'
  | 'chi' | 'pon' | 'kan' | 'ron' | 'tsumo' | 'mangan' | 'haneman' | 'baiman' | 'sanbaiman' | 'yonbaiman' | 'yakuman' | 'han' | 'fu'
  | 'called_set' | 'sideways_discard';

export const TERM_IDS: TermId[] = ['seat_wind', 'round_wind', 'dealer', 'dora', 'dora_indicator', 'ura_dora',
  'dead_wall', 'honba', 'riichi_stick', 'wall_count', 'riichi', 'tenpai', 'furiten', 'chi', 'pon', 'kan', 'ron', 'tsumo',
  'mangan', 'haneman', 'baiman', 'sanbaiman', 'yonbaiman', 'yakuman', 'han', 'fu', 'called_set', 'sideways_discard'];

import type { TermId } from './terms';

export interface Term { kanji: string; romaji: string; english: string; body: string; lessonId: string | null }

const T = (kanji: string, romaji: string, english: string, body: string): Term => ({ kanji, romaji, english, body, lessonId: null });

/** Every explainable term: kanji · romanized · English, then a short plain-language explanation. */
export const GLOSSARY: Record<TermId, Term> = {
  // table markers
  seat_wind: T('自風', 'Jikaze', 'Seat wind', 'Your seat this hand is {seat}. {dealerNote} A set of three of your seat wind is worth 1 han.'),
  round_wind: T('場風', 'Bakaze', 'Round wind', 'The round wind is {round}. A set of three of the round wind is worth 1 han for everyone.'),
  dealer: T('親', 'Oya', 'Dealer', 'The dealer (East seat) is paid 1.5× for wins, and keeps the deal after winning or being ready at a draw.'),
  dora: T('ドラ', 'Dora', 'Bonus tile', 'Each dora in a winning hand adds 1 han. Dora is the tile after the indicator: indicator 7 → dora 8, 9 → 1, North → East, red dragon → white.'),
  dora_indicator: T('ドラ表示牌', 'Dora hyōji-hai', 'Dora indicator', 'This face-up tile on the dead wall points at the dora: the next tile in order. It is {indicator}, so the dora is {dora}.'),
  ura_dora: T('裏ドラ', 'Ura dora', 'Hidden dora', 'The tile under each dora indicator. Only a player who declared riichi and wins gets to count it.'),
  dead_wall: T('王牌', 'Wanpai', 'Dead wall', 'Fourteen tiles nobody draws in normal play. They hold the dora indicators and the replacement tiles for kans.'),
  honba: T('本場', 'Honba', 'Repeat counter', 'Goes up when the dealer keeps the deal or a hand is drawn. Each one adds 300 points to the next win.'),
  riichi_stick: T('供託', 'Kyōtaku', 'Riichi deposits', 'Each riichi costs a 1,000-point stick. The next player to win collects every stick on the table.'),
  wall_count: T('残り', 'Nokori', 'Tiles left', 'How many tiles are left to draw. When it reaches zero, the hand ends in a draw.'),
  riichi: T('立直', 'Riichi', 'Ready declaration', 'With a closed hand one tile from winning, you can bet 1,000 points to declare riichi. It is worth 1 han, but your hand is locked: you must discard every tile you draw unless it wins.'),
  tenpai: T('聴牌', 'Tenpai', 'Ready', 'Your hand needs just one more tile to win. The tiles that would complete it are your "waits".'),
  furiten: T('振聴', 'Furiten', 'Sacred discard', "You can't win off someone else's discard if one of your waits is in your own discard pile, or if you just let a winning tile go by. You can still win by drawing it yourself."),
  chi: T('チー', 'Chi', 'Call a run', 'Take the discard of the player on your left to finish a run (like 3-4-5). Your hand becomes open.'),
  pon: T('ポン', 'Pon', 'Call a triplet', 'Take anyone\'s discard to finish three of a kind. Your hand becomes open.'),
  kan: T('カン', 'Kan', 'Four of a kind', 'Declare four of a kind as a set. You draw a replacement tile from the dead wall and a new dora indicator is revealed.'),
  ron: T('ロン', 'Ron', 'Win on a discard', "Claim another player's discard to complete your hand. The player who discarded it pays the whole amount."),
  tsumo: T('ツモ', 'Tsumo', 'Self-draw win', 'Win with a tile you drew yourself. Everyone pays you, and the dealer pays double.'),
  mangan: T('満貫', 'Mangan', 'Limit hand', '5 han, or 3–4 han with enough fu: 8,000 points (12,000 for the dealer). From here, fu no longer matters.'),
  haneman: T('跳満', 'Haneman', 'Jumping limit', '6–7 han: 12,000 points (18,000 for the dealer).'),
  baiman: T('倍満', 'Baiman', 'Double limit', '8–10 han: 16,000 points (24,000 for the dealer).'),
  sanbaiman: T('三倍満', 'Sanbaiman', 'Triple limit', '11–12 han: 24,000 points (36,000 for the dealer).'),
  yonbaiman: T('四倍満', 'Yonbaiman', 'Quadruple limit', '13 or more han without a yakuman: 32,000 points (48,000 for the dealer) under WRC rules.'),
  yakuman: T('役満', 'Yakuman', 'Grand limit', 'The rarest hands: 32,000 points (48,000 for the dealer).'),
  han: T('翻', 'Han', 'Doubles', 'The main measure of a hand\'s value. Every yaku and dora adds han; each one roughly doubles the score.'),
  fu: T('符', 'Fu', 'Minipoints', 'A smaller measure based on how the hand was built and won. It matters only below mangan; the app counts it for you.'),
  called_set: T('副露', 'Fūro', 'Called set', 'A set made by calling another player\'s discard. The sideways tile shows who it came from. Called sets make a hand open.'),
  sideways_discard: T('横向き', 'Yokomuki', 'Sideways tile', 'A tile turned sideways in a discard pile marks a riichi declaration. That player is ready and their hand is locked.'),
} as Record<TermId, Term>;

const Y = (kanji: string, romaji: string, english: string, han: string, body: string) => T(kanji, romaji, english, `${han}. ${body}`);
Object.assign(GLOSSARY, {
  double_riichi: Y('ダブル立直', 'Daburu Riichi', 'Double Riichi', '2 han', 'Riichi declared on your very first discard, before anyone has called.'),
  ippatsu: Y('一発', 'Ippatsu', 'One Shot', '1 han', 'Win within one go-around after declaring riichi, with no calls in between.'),
  menzen_tsumo: Y('門前清自摸和', 'Menzen Tsumo', 'Fully Concealed Self-draw', '1 han', 'Win by drawing the tile yourself with a closed hand.'),
  pinfu: Y('平和', 'Pinfu', 'All Runs', '1 han, closed only', 'Four runs, a pair that isn\'t a value tile, and a two-sided wait.'),
  tanyao: Y('断幺九', 'Tanyao', 'All Simples', '1 han', 'Only number tiles 2 through 8 — no 1s, 9s, winds or dragons.'),
  iipeikou: Y('一盃口', 'Iipeikou', 'Twin Runs', '1 han, closed only', 'Two identical runs in the same suit, like 3-4-5 and 3-4-5 of dots.'),
  yakuhai_haku: Y('役牌 白', 'Yakuhai Haku', 'White Dragon Set', '1 han', 'Three white dragons.'),
  yakuhai_hatsu: Y('役牌 發', 'Yakuhai Hatsu', 'Green Dragon Set', '1 han', 'Three green dragons.'),
  yakuhai_chun: Y('役牌 中', 'Yakuhai Chun', 'Red Dragon Set', '1 han', 'Three red dragons.'),
  yakuhai_seat: Y('自風牌', 'Jikazehai', 'Seat Wind Set', '1 han', 'Three of your own seat wind.'),
  yakuhai_round: Y('場風牌', 'Bakazehai', 'Round Wind Set', '1 han', 'Three of the round wind.'),
  haitei: Y('海底摸月', 'Haitei', 'Last Tile Draw', '1 han', 'Win by drawing the very last tile of the wall.'),
  houtei: Y('河底撈魚', 'Houtei', 'Last Discard Win', '1 han', 'Win on the very last discard of the hand.'),
  rinshan: Y('嶺上開花', 'Rinshan Kaihou', 'After a Kan', '1 han', 'Win with the replacement tile drawn after declaring a kan.'),
  chankan: Y('槍槓', 'Chankan', 'Robbing a Kan', '1 han', 'Win on the tile someone adds to their triplet to make a kan.'),
  chanta: Y('混全帯幺九', 'Chanta', 'Outside Hand', '2 han (1 open)', 'Every set and the pair include a 1, a 9, or an honor tile.'),
  ittsu: Y('一気通貫', 'Ittsu', 'Straight', '2 han (1 open)', '1-2-3, 4-5-6 and 7-8-9 in one suit.'),
  sanshoku: Y('三色同順', 'Sanshoku', 'Three-colour Run', '2 han (1 open)', 'The same run in all three suits, like 2-3-4 of characters, dots and bamboo.'),
  sanshoku_doukou: Y('三色同刻', 'Sanshoku Doukou', 'Three-colour Triplets', '2 han', 'The same triplet in all three suits.'),
  toitoi: Y('対々和', 'Toitoi', 'All Triplets', '2 han', 'Four sets of three-of-a-kind plus a pair.'),
  sanankou: Y('三暗刻', 'Sanankou', 'Three Concealed Triplets', '2 han', 'Three triplets you built without calling.'),
  sankantsu: Y('三槓子', 'Sankantsu', 'Three Kans', '2 han', 'Three sets of four.'),
  chiitoitsu: Y('七対子', 'Chiitoitsu', 'Seven Pairs', '2 han, closed only', 'Seven different pairs instead of the usual sets.'),
  honroutou: Y('混老頭', 'Honroutou', 'All Terminals and Honors', '2 han', 'Only 1s, 9s, winds and dragons.'),
  shousangen: Y('小三元', 'Shousangen', 'Little Three Dragons', '2 han', 'Two dragon triplets and a pair of the third dragon.'),
  honitsu: Y('混一色', 'Honitsu', 'Half Flush', '3 han (2 open)', 'One suit plus honor tiles.'),
  junchan: Y('純全帯幺九', 'Junchan', 'Terminals in All Sets', '3 han (2 open)', 'Every set and the pair include a 1 or a 9, with no honors.'),
  ryanpeikou: Y('二盃口', 'Ryanpeikou', 'Two Sets of Twin Runs', '3 han, closed only', 'Two pairs of identical runs.'),
  chinitsu: Y('清一色', 'Chinitsu', 'Full Flush', '6 han (5 open)', 'Every tile from one suit.'),
  renhou: Y('人和', 'Renhou', 'Blessing of Man', 'Mangan under WRC', 'Win on a discard before your own first draw, with no calls made yet.'),
  kokushi: Y('国士無双', 'Kokushi Musou', 'Thirteen Orphans', 'Yakuman', 'One of every 1, 9, wind and dragon, plus one extra of any of them.'),
  kokushi_13: Y('国士無双十三面', 'Kokushi Juusanmen', 'Thirteen Orphans, 13-sided wait', 'Yakuman', 'Thirteen Orphans while waiting on all thirteen tiles.'),
  suuankou: Y('四暗刻', 'Suuankou', 'Four Concealed Triplets', 'Yakuman', 'Four triplets built without calling.'),
  suuankou_tanki: Y('四暗刻単騎', 'Suuankou Tanki', 'Four Concealed Triplets, pair wait', 'Yakuman', 'Four concealed triplets, winning on the pair.'),
  daisangen: Y('大三元', 'Daisangen', 'Big Three Dragons', 'Yakuman', 'Triplets of all three dragons.'),
  shousuushii: Y('小四喜', 'Shousuushii', 'Little Four Winds', 'Yakuman', 'Three wind triplets and a pair of the fourth wind.'),
  daisuushii: Y('大四喜', 'Daisuushii', 'Big Four Winds', 'Yakuman', 'Triplets of all four winds.'),
  tsuuiisou: Y('字一色', 'Tsuuiisou', 'All Honors', 'Yakuman', 'Only winds and dragons.'),
  chinroutou: Y('清老頭', 'Chinroutou', 'All Terminals', 'Yakuman', 'Only 1s and 9s.'),
  ryuuiisou: Y('緑一色', 'Ryuuiisou', 'All Green', 'Yakuman', 'Only green tiles: 2, 3, 4, 6, 8 of bamboo and the green dragon.'),
  chuuren: Y('九蓮宝燈', 'Chuuren Poutou', 'Nine Gates', 'Yakuman', '1-1-1-2-3-4-5-6-7-8-9-9-9 in one suit, plus any tile of that suit.'),
  chuuren_9: Y('純正九蓮宝燈', 'Junsei Chuuren', 'Pure Nine Gates', 'Yakuman', 'Nine Gates while waiting on all nine tiles of the suit.'),
  suukantsu: Y('四槓子', 'Suukantsu', 'Four Kans', 'Yakuman', 'Four sets of four.'),
  tenhou: Y('天和', 'Tenhou', 'Blessing of Heaven', 'Yakuman', 'The dealer\'s starting hand is already complete.'),
  chiihou: Y('地和', 'Chiihou', 'Blessing of Earth', 'Yakuman', 'A non-dealer completes their hand on their first draw, with no calls made yet.'),
});

/** Body text with {placeholders} filled in from the table. */
export function fillBody(id: TermId, ctx: Record<string, string> = {}): string {
  return GLOSSARY[id].body.replace(/\{(\w+)\}/g, (_, k) => ctx[k] ?? '').replace(/\s+/g, ' ').trim();
}

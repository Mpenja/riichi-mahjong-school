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
  riichi_stick: T('供託', 'Kyōtaku', 'Riichi deposits', 'Each riichi costs a 1,000-point stick, placed on the table. The next player to win collects every stick there. If a hand ends with nobody winning, the sticks stay and wait for the next winner, piling up over more hands like that.'),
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

/** Stage 2 cards. Bodies may link other cards with [[term_id|text]]. */
Object.assign(GLOSSARY, {
  // the tiles (lesson 2)
  manzu: T('萬子', 'Manzu', 'Characters', 'One of the three suits, numbered 1 to 9: the number is written on top and 萬 (ten thousand) below. There are four of each tile.'),
  pinzu: T('筒子', 'Pinzu', 'Dots', 'One of the three suits, numbered 1 to 9 by how many circles the tile shows. There are four of each tile.'),
  souzu: T('索子', 'Souzu', 'Bamboo', 'One of the three suits, numbered 1 to 9 by how many sticks the tile shows; the 1 is a bird. There are four of each tile.'),
  jihai: T('字牌', 'Jihai', 'Honors', 'Tiles with no numbers: the four [[kazehai|winds]] and the three [[sangenpai|dragons]]. They can only form triplets and pairs, never runs.'),
  kazehai: T('風牌', 'Kazehai', 'Winds', 'East, South, West and North. Three of your [[seat_wind|seat wind]] or the [[round_wind|round wind]] is a yaku worth 1 han.'),
  sangenpai: T('三元牌', 'Sangenpai', 'Dragons', 'White, green and red. Three of any dragon is always a yaku worth 1 han.'),
  yaochuuhai: T('么九牌', 'Yaochūhai', 'Terminals & honors', 'The 1s and 9s of each suit plus every wind and dragon. They fit into fewer sets, and a hand without any of them scores [[tanyao|tanyao]].'),
  aka_dora: T('赤ドラ', 'Aka dora', 'Red fives', 'Some fives are printed in red. Each one in a winning hand adds 1 han, like a [[dora|dora]], but it is not a yaku by itself.'),
  // building a hand (lesson 3)
  mentsu: T('面子', 'Mentsu', 'Set', 'A group of three tiles: a [[shuntsu|run]] or a [[koutsu|triplet]]. A winning hand is four sets and a [[jantou|pair]], just like melds in rummy.'),
  shuntsu: T('順子', 'Shuntsu', 'Run', 'Three numbers in a row in one suit, like 3-4-5 of dots. Honors can never make a run.'),
  koutsu: T('刻子', 'Kōtsu', 'Triplet', 'Three of the same tile, like three red dragons.'),
  kantsu: T('槓子', 'Kantsu', 'Quad', 'Four of the same tile, declared as a [[kan|kan]]. It counts as one set, and you draw a replacement tile.'),
  jantou: T('雀頭', 'Jantō', 'Pair', 'Two of the same tile. Every normal winning hand has exactly one pair, called the head.'),
  agari: T('和了', 'Agari', 'Complete hand', 'Four sets and a pair (fourteen tiles), or one of the special hands. Being complete is not enough to win: the hand also needs a [[yaku|yaku]].'),
  menzen: T('門前', 'Menzen', 'Closed hand', 'A hand with no tiles called from other players. Only a closed hand can declare [[riichi|riichi]], and some yaku need it.'),
  fuuro: T('副露', 'Fūro', 'Open hand', 'Once you call [[chi|chi]], [[pon|pon]] or an open [[kan|kan]], your hand is open. It is faster, but you can no longer riichi and some yaku are worth less or nothing; see [[kuisagari|kuisagari]].'),
  // your turn (lesson 4)
  shanten: T('向聴', 'Shanten', 'Tiles from ready', 'How many useful tiles you still need before your hand is [[tenpai|ready]]. Zero means ready; lower is better.'),
  taatsu: T('搭子', 'Tātsu', 'Partial set', 'Two tiles that need one more to become a set, like 4-5 (waiting on 3 or 6) or 4-6 (waiting on 5).'),
  ukeire: T('受け入れ', 'Ukeire', 'Tile acceptance', 'How many tiles left in the game would improve your hand. When choosing a discard, keeping more acceptance usually makes you faster.'),
  // waits (lesson 5)
  machi: T('待ち', 'Machi', 'Wait', 'The tile or tiles that would complete a ready hand. Waits on more tiles, with more copies still unseen, win more often.'),
  ryanmen: T('両面', 'Ryanmen', 'Two-sided wait', 'Two tiles in a row waiting on either end, like 4-5 waiting on 3 or 6. It is the best ordinary wait.'),
  kanchan: T('嵌張', 'Kanchan', 'Middle wait', 'Waiting on the tile in the gap, like 4-6 waiting on 5. Only one kind of tile completes it.'),
  penchan: T('辺張', 'Penchan', 'Edge wait', 'A 1-2 waiting on 3, or 8-9 waiting on 7. Only one kind of tile completes it.'),
  shanpon: T('双碰', 'Shanpon', 'Two-pair wait', 'Two pairs, waiting for either one to become a triplet. The other pair stays as the head.'),
  tanki: T('単騎', 'Tanki', 'Single wait', 'Waiting on one tile to make your pair. Easy to switch to a better tile, like an honor others have stopped discarding.'),
  // needing a yaku (lesson 6)
  yaku: T('役', 'Yaku', 'Scoring pattern', 'Like poker, a hand needs a named pattern to score: four sets and a pair alone are like "high card", which riichi doesn\'t have. A winning hand needs at least one yaku. The easiest are [[riichi|riichi]], [[tanyao|tanyao]] and [[yakuhai_haku|a dragon triplet]].'),
  yaku_nashi: T('役なし', 'Yaku nashi', 'No yaku', 'Your hand is complete or ready but has no yaku, so it cannot win, and [[dora|dora]] don\'t help: they only add to a yaku. This usually happens after calling. Know your yaku before you call.'),
  kuisagari: T('食い下がり', 'Kuisagari', 'Open hands lose a han', 'Some yaku are worth one han less once your hand is open: half flush, full flush, outside hand, straight and three-colour run. The yaku list shows each one\'s closed and open value.'),
  menzen_only: T('門前限定', 'Menzen gentei', 'Closed hands only', 'Some yaku only count while your hand is [[menzen|closed]]: riichi, self-draw, all runs (pinfu), twin runs and seven pairs. Call a tile and they are gone.'),
  doujun_furiten: T('同巡振聴', 'Dōjun furiten', 'Temporary furiten', 'After you skip a tile you could have won on, you can\'t ron any tile until your own next turn; after riichi, you stay furiten for the rest of the hand. Drawing your own winner still works.'),
  // safety (defense)
  genbutsu: T('現物', 'Genbutsu', 'Fully safe tile', 'A tile a riichi player cannot win on: one in their own discards, or one someone discarded after their riichi that they let pass. Marked 🛡.'),
  suji: T('筋', 'Suji', 'Probably safe', 'If a riichi player discarded a 4, a two-sided wait can\'t win on 1 or 7 of that suit (5 covers 2 and 8, 6 covers 3 and 9). Other waits still can, so it is only probably safe. Marked ◐.'),
  kabe: T('壁', 'Kabe', 'Wall (all four seen)', 'When all four of a tile are visible, nobody can hold a two-sided wait that needs it. With four 8s showing, nobody can wait on a 9 with 7-8, so the 9 is safer.'),
  anpai: T('安牌', 'Anpai', 'Safe tile', 'Any tile that can\'t, or almost certainly won\'t, win for an opponent. Keep a few when someone looks close to winning.'),
  kikenhai: T('危険牌', 'Kikenhai', 'Dangerous tile', 'A tile that could easily be a riichi player\'s winning tile: anything not [[genbutsu|genbutsu]] or [[suji|suji]]. Marked ⚠.'),
  betaori: T('ベタオリ', 'Betaori', 'Folding', 'Giving up on winning to discard only safe tiles. When your hand is far from ready and someone has declared riichi, folding is often best.'),
  // the table (Everything level)
  wall: T('山', 'Yama', 'The wall', 'The tiles stacked two high around the table. Players draw from it in turn, and the [[dead_wall|dead wall]] at one end is set aside.'),
  dice: T('賽', 'Sai', 'Dice', 'Rolled at the start of each hand to choose where the wall is opened.'),
  tehai: T('手牌', 'Tehai', 'Hand', 'Each player\'s own tiles, hidden from everyone else: thirteen, plus one more on their turn. Called sets are shown face up.'),
  // how a game runs
  kyoku: T('局', 'Kyoku', 'Hand', 'One deal, from the shuffle to a win or a draw. East 1 is the first hand of the East round.'),
  hanchan: T('半荘', 'Hanchan', 'Half game', 'The standard game: the East round and the South round, each with at least four hands.'),
  ryuukyoku: T('流局', 'Ryūkyoku', 'Draw', 'The wall ran out and nobody won. Players who are [[tenpai|ready]] collect the [[noten_bappu|no-ten payment]] from those who aren\'t.'),
  tochuu_ryuukyoku: T('途中流局', 'Tochū ryūkyoku', 'Abortive draw', 'A hand called off early: nine different terminals and honors in a starting hand, four of the same wind discarded first, four riichi, four kans, or three rons on one tile. It is re-dealt.'),
  kyuushu_kyuuhai: T('九種九牌', 'Kyūshu kyūhai', 'Nine terminals and honors', 'On your first draw, before anyone has called, you hold nine or more different 1s, 9s and honors. You may call the hand off for a fresh deal, or play on: it is the usual start of [[kokushi|thirteen orphans]].'),
  suufon_renda: T('四風連打', 'Sūfon renda', 'Four of the same wind', 'All four players throw the same wind as their first discard, before any call. The hand is called off. It only counts for winds, not other tiles.'),
  suucha_riichi: T('四家立直', 'Sūcha riichi', 'Four riichi', 'All four players declare [[riichi]]. If nobody wins on the fourth riichi tile, the hand is called off; the four riichi sticks stay on the table for the next winner.'),
  suukaikan: T('四開槓', 'Sūkaikan', 'Four kans', 'Four [[kan|kans]] are made in one hand by two or more players, and the hand is called off. If one player makes all four, play goes on: they can win the four-kans yakuman.'),
  sanchahou: T('三家和', 'Sanchahō', 'Triple ron', 'Three players call [[ron]] on the same discard. Under rules that allow more than one ron, three at once calls the hand off and nobody pays.'),
  noten_bappu: T('ノーテン罰符', 'Nōten bappu', 'No-ten payment', 'At a draw, players who aren\'t ready pay a total of 3,000 points, shared among those who are.'),
  renchan: T('連荘', 'Renchan', 'Dealer repeat', 'When the dealer wins, or is ready at a draw, they stay dealer for another hand and the [[honba|repeat counter]] goes up.'),
  oorasu: T('オーラス', 'Ōrasu', 'Last hand', 'The final hand of the game (South 4 in a half game). Players often play for their final placement here.'),
  agari_yame: T('あがりやめ', 'Agari-yame', 'Stopping as dealer', 'In the last hand, a dealer who wins while in first place may end the game instead of dealing again.'),
  uma: T('ウマ', 'Uma', 'Placement bonus', 'Points moved at the end of a game by final placement, like +15 / +5 / −5 / −15 thousand.'),
  oka: T('オカ', 'Oka', 'First-place bonus', 'In some rules everyone pays a little into a pot at the start, and first place takes it at the end.'),
});

/** Which beginner lesson covers each card (Show lesson →). */
export const LESSON_FOR: Partial<Record<TermId, string>> = {
  agari: '1', mentsu: '1',
  manzu: '2', pinzu: '2', souzu: '2', jihai: '2', kazehai: '2', sangenpai: '2', yaochuuhai: '2', aka_dora: '2',
  shuntsu: '3', koutsu: '3', kantsu: '3', jantou: '3', menzen: '3', fuuro: '3', called_set: '3',
  taatsu: '4', shanten: '4', ukeire: '4',
  tenpai: '5', machi: '5', ryanmen: '5', kanchan: '5', penchan: '5', shanpon: '5', tanki: '5', wall_count: '5',
  yaku: '6', yaku_nashi: '6', tanyao: '6', yakuhai_haku: '6', yakuhai_hatsu: '6', yakuhai_chun: '6', yakuhai_seat: '6', yakuhai_round: '6',
  riichi: '7', riichi_stick: '7', ippatsu: '7', ura_dora: '7',
  chi: '8', pon: '8', kan: '8', kuisagari: '8', menzen_only: '8',
  furiten: '9', doujun_furiten: '9',
  genbutsu: '10', suji: '10', kabe: '10', anpai: '10', kikenhai: '10', betaori: '10',
  dora: '11', han: '11', mangan: '11', haneman: '11', baiman: '11', sanbaiman: '11',
  dealer: '12', renchan: '12', honba: '12', oorasu: '12', uma: '12', oka: '12', hanchan: '12', kyoku: '12', ryuukyoku: '12', noten_bappu: '12',
};

/** Yaku bodies: the value line comes from YAKU_VALUE on the card, so the text is the description only. */
const Y = (kanji: string, romaji: string, english: string, _han: string, body: string) => T(kanji, romaji, english, body);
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
  shousangen: Y('小三元', 'Shousangen', 'Little Three Dragons', '2 han', 'Two dragon triplets and a pair of the third dragon. The two dragon triplets also score 1 han each as yakuhai, so the hand is worth at least 4 han.'),
  honitsu: Y('混一色', 'Honitsu', 'Half Flush', '3 han (2 open)', 'One suit plus honor tiles.'),
  junchan: Y('純全帯幺九', 'Junchan', 'Terminals in All Sets', '3 han (2 open)', 'Every set and the pair include a 1 or a 9, with no honors.'),
  ryanpeikou: Y('二盃口', 'Ryanpeikou', 'Two Sets of Twin Runs', '3 han, closed only', 'Two pairs of identical runs.'),
  chinitsu: Y('清一色', 'Chinitsu', 'Full Flush', '6 han (5 open)', 'Every tile from one suit.'),
  renhou: Y('人和', 'Renhou', 'Blessing of Man', 'Mangan under WRC', 'Win on a discard before your own first draw, with no calls made yet.'),
  kokushi: Y('国士無双', 'Kokushi Musou', 'Thirteen Orphans', 'Yakuman', 'One of every 1, 9, wind and dragon, plus one extra of any of them. Usually you are waiting on only one tile: the one kind you are still missing.'),
  kokushi_13: Y('国士無双十三面', 'Kokushi Juusanmen', 'Thirteen Orphans, 13-sided wait', 'Yakuman', 'You hold one of each of all thirteen terminals and honors, so any of the thirteen completes the hand by becoming the pair. Some rules score it as a double yakuman; WRC scores it as a normal yakuman.'),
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
  suukantsu: Y('四槓子', 'Suukantsu', 'Four Kans', 'Yakuman', 'Four kans (sets of four), open or closed, plus a pair: eighteen tiles in all.'),
  tenhou: Y('天和', 'Tenhou', 'Blessing of Heaven', 'Yakuman', 'The dealer\'s starting hand is already complete.'),
  chiihou: Y('地和', 'Chiihou', 'Blessing of Earth', 'Yakuman', 'A non-dealer completes their hand on their first draw, with no calls made yet.'),
});

/** Body text with {placeholders} filled in from the table, and [[links]] reduced to their text. */
export function fillBody(id: TermId, ctx: Record<string, string> = {}): string {
  return GLOSSARY[id].body.replace(/\{(\w+)\}/g, (_, k) => ctx[k] ?? '').replace(/\[\[(\w+)\|([^\]]+)\]\]/g, '$2').replace(/\s+/g, ' ').trim();
}

export { NEW_TERM_IDS } from './terms';

/** Term ids a body links to. */
export function linkedTerms(body: string): string[] {
  return [...body.matchAll(/\[\[(\w+)\|/g)].map(m => m[1]);
}

const escHtml = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** Body as HTML: text escaped, [[links]] turned into buttons that open the linked card. */
export function renderBody(id: TermId, ctx: Record<string, string> = {}): { html: string } {
  const raw = GLOSSARY[id].body.replace(/\{(\w+)\}/g, (_, k) => ctx[k] ?? '');
  let html = '', last = 0;
  for (const m of raw.matchAll(/\[\[(\w+)\|([^\]]+)\]\]/g)) {
    html += escHtml(raw.slice(last, m.index)) + `<button class="term-link" data-term="${escHtml(m[1])}">${escHtml(m[2])}</button>`;
    last = m.index! + m[0].length;
  }
  return { html: (html + escHtml(raw.slice(last))).replace(/\s+/g, ' ').trim() };
}

// lesson links, set once every card above exists
for (const [id, lesson] of Object.entries(LESSON_FOR)) GLOSSARY[id as TermId].lessonId = lesson!;

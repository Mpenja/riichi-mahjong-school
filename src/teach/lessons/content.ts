import type { RoundPresetSpec } from '../../engine/preset';
import { parseKinds, type Seat, type TileKind } from '../../engine/tiles';
import type { Lesson, LessonDeal } from './types';

const K = (s: string): TileKind[] => parseKinds(s);
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const NOTATION = (k: TileKind) => `${k < 27 ? (k % 9) + 1 : k - 26}${'mpsz'[Math.floor(k / 9)]}`;

/**
 * A lesson table: your thirteen tiles (fourteen if you deal), what the live wall gives first, and tiles another seat must hold
 * (for its scripted discards). The other hands are filled from what's left, honors and terminals last so they rarely matter.
 */
function table(mine: string, opts: { live?: string; dead?: string; give?: Partial<Record<1 | 2 | 3, string>>; melds?: string[] } = {}): RoundPresetSpec {
  const left = new Array(34).fill(4);
  const take = (s: string) => K(s.replace(/0/g, '5')).forEach(k => { left[k]--; if (left[k] < 0) throw new Error(`lesson table uses more than 4 of ${NOTATION(k)}`); });
  take(mine); take(opts.live ?? ''); take(opts.dead ?? '');
  for (const m of opts.melds ?? []) take(m.split(':')[1]);
  for (const s of Object.values(opts.give ?? {})) take(s!);
  const order = [...range(1, 7), ...range(10, 16), ...range(19, 25), 0, 8, 9, 17, 18, 26, ...range(27, 33)];
  const hands = ([1, 2, 3] as const).map(seat => {
    const fixed = opts.give?.[seat] ?? '';
    let out = fixed;
    let n = K(fixed).length;
    for (const k of order) while (n < 13 && left[k] > 0) { out += NOTATION(k); left[k]--; n++; if (n % 3 === 0) break; }
    for (const k of order) while (n < 13 && left[k] > 0) { out += NOTATION(k); left[k]--; n++; }
    return out;
  });
  return { hands: [mine, hands[0], hands[1], hands[2]], ...(opts.live ? { live: opts.live } : {}), ...(opts.dead ? { dead: opts.dead } : {}), ...(opts.melds ? { melds: [opts.melds, [], [], []] } : {}) };
}
export const deal = (dealer: Seat, mine: string, opts: NonNullable<Parameters<typeof table>[1]> & { before?: LessonDeal['before']; lastHand?: LessonDeal['lastHand'] } = {}): LessonDeal =>
  ({ dealer, spec: table(mine, opts), ...(opts.before ? { before: opts.before } : {}), ...(opts.lastHand ? { lastHand: opts.lastHand } : {}) });

const ALL = range(0, 33);

export const LESSONS: Lesson[] = [
  {
    id: 1, title: 'This isn\'t the matching game', kanji: '麻雀', practice: 'hand',
    steps: [
      { title: 'Welcome to riichi mahjong', text: 'Four players, 136 tiles, and no matching pairs to clear away. If you know rummy, you are close: you collect sets and win with a complete hand.',
        deal: deal(0, '123m456p789s111z5p', { live: '5p' }) },
      { title: 'Four sets and a pair', text: 'A winning hand is fourteen tiles: four sets of three and one pair. This hand is complete: 1-2-3, 4-5-6, 7-8-9, three Easts, and a pair of 5s.' },
      { title: 'Draw one, discard one', text: 'Each turn you draw a tile and throw one away, so your hand always has thirteen tiles between turns. Tap any tile in your hand to discard it.',
        expect: { kind: 'tapTile', tileKinds: ALL } },
      { title: 'That\'s the rhythm', text: 'Players take turns drawing and discarding until someone completes a hand, or the tiles run out. Next you will play a practice hand with the coach beside you.' },
    ],
  },
  {
    id: 2, title: 'Meet the tiles', kanji: '牌', practice: 'hand',
    steps: [
      { title: '萬子 Characters', text: 'Character tiles have a number written on top and 萬 below. Tap a character tile.', highlight: range(0, 8),
        deal: deal(0, '159m258p369s1z3z5z7z', { live: '0p' }), expect: { kind: 'tapTile', tileKinds: range(0, 8) }, wrongHint: 'Look for the red 萬 under a number.' },
      { title: '筒子 Dots', text: 'Dot tiles show circles: count them for the number. Tap a dots tile.', highlight: range(9, 17),
        expect: { kind: 'tapTile', tileKinds: range(9, 17) }, wrongHint: 'Dots are the round, coin-like tiles.' },
      { title: '索子 Bamboo', text: 'Bamboo tiles show green sticks; the 1 is a bird. Tap a bamboo tile.', highlight: range(18, 26),
        expect: { kind: 'tapTile', tileKinds: range(18, 26) }, wrongHint: 'Bamboo tiles have upright sticks, and the 1 is a bird.' },
      { title: '風牌 Winds', text: 'Winds and dragons are honors: they have no numbers. Tap a wind: East 東, South 南, West 西 or North 北.', highlight: range(27, 30),
        expect: { kind: 'tapTile', tileKinds: range(27, 30) }, wrongHint: 'Winds are written 東 南 西 北.' },
      { title: '三元牌 Dragons', text: 'There are three dragons: white (a framed blank), green 發 and red 中. Tap a dragon.', highlight: range(31, 33),
        expect: { kind: 'tapTile', tileKinds: range(31, 33) }, wrongHint: 'Dragons are the white, green 發 and red 中 tiles.' },
      { title: 'Four of each', text: 'There are four copies of every tile, 136 in all. Some fives are printed red: each red five in a winning hand adds a bonus han.', highlight: K('5p') },
    ],
  },
  {
    id: 3, title: 'Building a hand', kanji: '面子', practice: 'hand',
    steps: [
      { title: '順子 Runs', text: 'A run is three numbers in a row in one suit, like 2-3-4. Tap a tile from the run of characters.',
        deal: deal(0, '234m777p456s99s1z5z', { live: '7z' }), expect: { kind: 'tapTile', tileKinds: K('234m') }, wrongHint: 'The run is the 2, 3 and 4 of characters.' },
      { title: '刻子 Triplets', text: 'A triplet is three of the same tile. Tap a tile from the triplet.',
        expect: { kind: 'tapTile', tileKinds: K('7p') }, wrongHint: 'Look for three identical dots tiles.' },
      { title: '雀頭 The pair', text: 'Every winning hand also has exactly one pair, called the head. Tap the pair.',
        expect: { kind: 'tapTile', tileKinds: K('9s') }, wrongHint: 'The pair is two of the same tile.' },
      { title: 'Rules for sets', text: 'Runs only work inside one suit, and honors can never make a run. Any mix of four runs or triplets, plus the pair, is a complete hand.' },
      { title: 'Spot the loose tiles', text: 'This hand has three sets, a pair, and three loose tiles. Tap one of the loose tiles.',
        deal: deal(0, '123m456p789s55p1z9m', { live: '3z' }), expect: { kind: 'tapTile', tileKinds: K('1z9m3z') }, wrongHint: 'Find the tiles that don\'t belong to a set or the pair.' },
      { title: '門前 Closed and 副露 open', text: 'Sets you build from your own draws keep your hand closed. Taking another player\'s discard to finish a set makes it open, which comes with costs you\'ll meet in lesson 6.' },
    ],
  },
  {
    id: 4, title: 'Your turn', kanji: '打牌', practice: 'hand',
    steps: [
      { title: '搭子 Partial sets', text: 'Two tiles that need one more are a partial set, like 4-5 waiting for a 3 or a 6. Tap a tile from a partial set.',
        deal: deal(0, '23m45p67s99s9m1p1z3z5s', { live: '6z' }), expect: { kind: 'tapTile', tileKinds: K('23m45p67s') }, wrongHint: 'Look for two neighbouring numbers in the same suit.' },
      { title: 'What to let go', text: 'A lone honor can only grow into a pair or triplet, so it is usually the first to go. Tap a lone honor to discard.',
        expect: { kind: 'tapTile', tileKinds: K('1z3z6z') }, wrongHint: 'Honors are the winds and dragons, the tiles without numbers.' },
      { title: '向聴 Tiles from ready', text: 'Shanten counts how many more useful tiles you need before you are one away from winning. The line beside your hand shows it while you play.' },
      { title: 'Keep the flexible tiles', text: 'Middle numbers like 4, 5 and 6 fit into more runs than 1s and 9s. When in doubt, keep the tiles that fit the most sets.' },
    ],
  },
  {
    id: 5, title: 'Tenpai', kanji: '聴牌', practice: 'hand',
    steps: [
      { title: 'One tile away', text: 'Discard the tile that leaves your hand one tile from winning.',
        deal: deal(0, '234m567p345s23s99s', { live: '1z' }), expect: { kind: 'tapTile', tileKinds: K('1z') }, wrongHint: 'Everything is a set or the pair except the 2-3 of bamboo and one loose tile.' },
      { title: '聴牌 Tenpai', text: 'You\'re ready. The 2-3 of bamboo waits on a 1 or a 4: a two-sided wait, the best ordinary kind.', highlight: K('23s') },
      { title: '待ち Wait shapes', text: 'Waits come in shapes: two-sided (4-5), middle (4-6), edge (1-2), two pairs, and a single tile for the pair. The more tiles that complete you, the better.' },
      { title: 'Counting what\'s left', text: 'Tiles in your hand, the discards and the dora indicator can\'t be drawn. The tenpai panel counts how many of your winning tiles are still out there.' },
    ],
  },
  {
    id: 6, title: 'Winning needs a yaku', kanji: '役', practice: 'hand',
    steps: [
      { title: 'Ready, but no Ron', text: 'You\'re ready, and the 6 of bamboo you need was just discarded, but there is no Ron button. This hand has no yaku.',
        // a full go-around first, so it isn't a first-turn win (renhou)
        deal: deal(0, '123m789p222s55m78s', { live: '1z2z3z4z', give: { 3: '6s' }, before: [{ seat: 0, discard: '1z' }, { seat: 1, discard: '2z' }, { seat: 2, discard: '3z' }, { seat: 3, discard: '6s' }] }) },
      { title: '役 Think of poker', text: 'In poker, five cards are not a hand until they make a pair or a straight; riichi has no "high card". The named pattern is a yaku, and dora don\'t count: they only add to one.' },
      { title: 'Fix one: riichi', text: 'A closed, ready hand can declare riichi, which is a yaku. Tap リーチ Riichi, then discard the East.',
        deal: deal(0, '123m789p222s55m78s', { live: '1z' }), expect: { kind: 'action', type: 'discard', riichi: true }, wrongHint: 'Tap the リーチ Riichi button first, then the East.' },
      { title: 'Fix two: all simples', text: 'With only 2 through 8, the hand has tanyao. Your winning 8 of bamboo was just discarded: tap Ron.',
        deal: deal(3, '234m678p345s55m67s', { give: { 3: '8s' }, before: [{ seat: 3, discard: '8s' }] }), expect: { kind: 'action', type: 'ron' }, wrongHint: 'Tap the ロン Ron button.' },
      { title: 'Fix three: a dragon', text: 'Three of a dragon is a yaku, even after calling. The red dragon was just discarded: tap Pon.',
        deal: deal(3, '123m789p55s78s77z9m', { give: { 3: '7z' }, before: [{ seat: 3, discard: '7z' }] }), expect: { kind: 'action', type: 'pon' }, wrongHint: 'Tap the ポン Pon button.' },
      { title: 'Know your yaku before you call', text: 'Riichi needs a closed hand; tanyao needs all simples; a dragon or value-wind triplet works either way. Some yaku are worth less after calling, and some vanish: the yaku list shows which.' },
    ],
  },
  {
    id: 7, title: 'Riichi', kanji: '立直', practice: 'hand',
    steps: [
      { title: 'Declare riichi', text: 'Your hand is ready and closed. Tap リーチ Riichi, then throw the East: you bet a 1,000-point stick and get a yaku.',
        // one go-around first, so this is a plain riichi (a riichi on your very first discard is double riichi)
        deal: deal(0, '234m567p345s23s99s', { live: '7z6z6z6z1z7z7z7z4s', before: [{ seat: 0, discard: 'drawn' }, { seat: 1, discard: 'drawn' }, { seat: 2, discard: 'drawn' }, { seat: 3, discard: 'drawn' }] }),
        expect: { kind: 'action', type: 'discard', riichi: true }, wrongHint: 'Tap the リーチ Riichi button first, then the East.' },
      { title: '一発 Ippatsu', text: 'The others discarded, and you just drew the 4 of bamboo, a winning tile. Winning within one go-around of declaring riichi adds ippatsu. Tap Tsumo.',
        play: [{ seat: 1, discard: 'drawn' }, { seat: 2, discard: 'drawn' }, { seat: 3, discard: 'drawn' }], expect: { kind: 'action', type: 'tsumo' }, wrongHint: 'Tap the ツモ Tsumo button.' },
      { title: '裏ドラ Ura dora', text: 'Because you won after riichi, the tile under each dora indicator was turned over too. Those ura dora can add more han; this time luck decides.' },
      { title: 'The hand is locked', text: 'A new hand: you declared riichi a turn ago. After riichi you can\'t change your hand, so every tile you draw is thrown unless it wins. Throw the tile you drew.',
        deal: deal(0, '234m567p345s23s99s', { live: '1z6z6z6z9p', before: [{ seat: 0, discard: '1z', riichi: true }, { seat: 1, discard: 'drawn' }, { seat: 2, discard: 'drawn' }, { seat: 3, discard: 'drawn' }] }),
        expect: { kind: 'action', type: 'discard' }, wrongHint: 'Only the tile you just drew can go.' },
      { title: '供託 Sticks that stay', text: 'If nobody wins the hand, riichi sticks don\'t go back. They stay on the table, counted in the middle as 供託, and pile up over more hands like that. The next player to win takes them all, 1,000 points each.' },
      { title: 'When to riichi', text: 'Riichi is great with a good wait and a hand that needs a yaku. Its cost: you can\'t change your hand, even if someone else gets dangerous.' },
    ],
  },
  {
    id: 8, title: 'Calling tiles', kanji: '鳴き', practice: 'hand',
    steps: [
      { title: 'チー Chi', text: 'The player on your left threw a 4 of characters, which finishes your 2-3. Only the player on your left can be chi\'d. Tap Chi.',
        deal: deal(3, '23m567p345s99s1z2z5z', { give: { 3: '4m' }, before: [{ seat: 3, discard: '4m' }] }), expect: { kind: 'action', type: 'chi' }, wrongHint: 'Tap the チー Chi button.' },
      { title: 'Your hand is open', text: 'The called run sits face up at the side, and your hand is now open. After a call you discard as usual.' },
      { title: 'ポン Pon', text: 'Pon works on anyone\'s discard: here the player across threw a red dragon, and you have two. Tap Pon.',
        deal: deal(2, '234m567p345s9s77z1z2z', { give: { 2: '7z' }, before: [{ seat: 2, discard: '7z' }] }), expect: { kind: 'action', type: 'pon' }, wrongHint: 'Tap the ポン Pon button.' },
      { title: 'カン Kan', text: 'With three of a tile in hand, you can kan the fourth from anyone, or declare four you drew yourself. A kan draws a replacement tile and turns over a new dora indicator.' },
      { title: '食い下がり Open hands lose a han', text: 'This open hand is a half flush: characters plus honors. Closed it would be 3 han; open it is 2 han. Your winning 5 was just discarded: tap Ron.',
        deal: deal(3, '456m678m333z5m', { melds: ['chi:123m'], give: { 3: '5m' }, before: [{ seat: 3, discard: '5m' }] }), expect: { kind: 'action', type: 'ron' }, wrongHint: 'Tap the ロン Ron button.' },
      { title: '門前限定 Closed only', text: 'Riichi, self-draw, pinfu, twin runs and seven pairs vanish the moment you call. Before you call, check that a yaku survives it.' },
    ],
  },
  {
    id: 9, title: 'Furiten', kanji: '振聴', practice: 'hand',
    steps: [
      { title: 'No Ron', text: 'You discarded a 4 of bamboo last turn, and your wait is 1 or 4. The player on your right just threw a 1, and there is no Ron button.',
        deal: deal(0, '234m567p345s23s99s', { live: '4s1s6z6z1s', before: [{ seat: 0, discard: '4s' }, { seat: 1, discard: 'drawn' }] }) },
      { title: '振聴 Furiten', text: 'If any of your winning tiles is in your own discards, you can\'t win on anyone\'s discard. That stops players from throwing a tile and then waiting to catch it from someone else.' },
      { title: 'Tsumo still works', text: 'You can still win by drawing a winning tile yourself, and you just drew the other 1 of bamboo. Tap Tsumo.',
        play: [{ seat: 2, discard: 'drawn' }, { seat: 3, discard: 'drawn' }], expect: { kind: 'action', type: 'tsumo' }, wrongHint: 'Tap the ツモ Tsumo button.' },
      { title: 'Skipping a winning tile', text: 'A new hand. Your 1 or 4 of bamboo just came from the player on your right. Skip it this time, to see what happens.',
        deal: deal(0, '234m567p345s23s99s', { live: '1z4s1s', before: [{ seat: 0, discard: '1z' }, { seat: 1, discard: 'drawn' }] }), expect: { kind: 'action', type: 'pass' }, wrongHint: 'Tap Skip this time.' },
      { title: '同巡振聴 Temporary furiten', text: 'The next player threw a 1, but there is no Ron: after skipping a winning tile, you can\'t ron until your own next turn. After riichi, skipping one makes you furiten for the rest of the hand.',
        play: [{ seat: 2, discard: 'drawn' }] },
    ],
  },
  {
    id: 10, title: 'Defense', kanji: '守備', practice: 'hand',
    steps: [
      { title: 'An opponent declared riichi', text: 'The player on your right is one tile from winning. From now on, every tile you throw could be the one, so look at the markers on your tiles.',
        deal: deal(1, '258m147p369s1z3z5z7z', { give: { 1: '123s456s789s44p67p' }, live: '5m6z6z4z2z6z6z1p',
          before: [{ seat: 1, discard: '5m' }, { seat: 2, discard: 'drawn' }, { seat: 3, discard: 'drawn' }, { seat: 0, discard: '9s' }, { seat: 1, discard: '2z', riichi: true }, { seat: 2, discard: 'drawn' }, { seat: 3, discard: 'drawn' }] }) },
      { title: '現物 Fully safe', text: 'A tile in the riichi player\'s own discards can never win for them. Tap a tile marked 🛡.',
        expect: { kind: 'tapTile', tileKinds: K('5m') }, wrongHint: 'Look for 🛡: the riichi player threw a 5 of characters earlier.' },
      { title: '筋 Probably safe', text: 'They threw a 5, so a two-sided wait can\'t be waiting on 2 or 8 of that suit. Tap a tile marked ◐.',
        expect: { kind: 'tapTile', tileKinds: K('28m') }, wrongHint: 'Suji of a 5 are the 2 and the 8 of the same suit.' },
      { title: '壁 Kabe', text: 'When you can see all four of a tile, nobody can hold a two-sided wait that needs it. With all four 8s visible, nobody can wait on a 9 with 7-8, so a 9 can only lose to a pair, triplet or single wait.' },
      { title: 'ベタオリ Folding', text: 'When your hand is far from ready and someone has riichi, throw only safe tiles. Folding keeps you from paying for their ron, though you may still pay a little on their self-draw or at a draw.' },
      { title: 'Keep the markers', text: 'The 🛡 and ◐ marks you just used can stay on in every game. Turn them on any time in Options › Safe-tile helper, even with the other hints off.' },
    ],
  },
  {
    id: 11, title: 'Dora and scoring', kanji: '点数', practice: 'hand',
    steps: [
      { title: 'A big hand', text: 'Your winning 4 of bamboo was just discarded. Tap Ron and watch the result count it up.',
        deal: deal(0, '340m406p406s23s88s', { live: '9m9p9p9p', dead: '7z7z7z7z1z5z5z5z5z6z6z6z6z1z', give: { 3: '4s' },
          before: [{ seat: 0, discard: 'drawn' }, { seat: 1, discard: 'drawn' }, { seat: 2, discard: 'drawn' }, { seat: 3, discard: '4s' }] }),
        expect: { kind: 'action', type: 'ron' }, wrongHint: 'Tap the ロン Ron button.' },
      { title: '翻 Counting han', text: 'Add up the han: all simples 1, all runs 1, and three red fives 3. You were the dealer, so your win paid one and a half times as much.' },
      { title: '満貫 Mangan', text: 'At 5 han (or 4 han with enough fu) a hand is a mangan: 8,000 points, or 12,000 for a dealer as you just saw. It keeps climbing in steps: 6 han haneman, 8 baiman, 11 sanbaiman.' },
      { title: 'Bonus han', text: 'Dora, red fives and ura dora add han, but only once you have a yaku. The app does all the arithmetic; the scoring school will show you how.' },
    ],
  },
  {
    id: 12, title: 'Your first game', kanji: '東風戦', practice: 'eastGame',
    steps: [
      { title: 'A whole game', text: 'Now you play a full East-only game: four hands or more, one for each dealer. Everyone starts with the same points, and the highest total at the end wins.',
        deal: deal(0, '123m456p789s111z5p', { live: '5p' }) },
      { title: 'How the deal moves', text: 'When the dealer doesn\'t win, the deal passes to the right. When the dealer wins, or is ready at a draw, they deal again and the repeat counter goes up.' },
      { title: 'After East', text: 'A standard game, the half game, carries on into the South round with four more hands. This one stops after East, and the coach will point out the big moments.' },
    ],
  },
];

/** The lesson text, for the owner to review. Tests keep this in step with the app. */
export function lessonsMarkdown(): string {
  const out = ['# Lessons (review copy)', '', 'Generated from the app. Suggest wording changes in chat.', ''];
  for (const l of LESSONS) {
    out.push(`## ${l.id}. ${l.title}${l.kanji ? ` (${l.kanji})` : ''}`, '');
    l.steps.forEach((s, i) => {
      const what = s.expect?.kind === 'tapTile' ? ' — *player taps a tile*' : s.expect?.kind === 'action' ? ` — *player does: ${s.expect.riichi ? 'riichi' : s.expect.type}*` : '';
      out.push(`${i + 1}. **${s.title ?? ''}**${what}  `, `   ${s.text}${s.wrongHint ? `  \n   *If wrong:* ${s.wrongHint}` : ''}`, '');
    });
    out.push(`${l.steps.length + 1}. **${l.practice === 'eastGame' ? 'Practice game' : 'Practice hand'}** — ${l.practice === 'eastGame' ? 'a whole East-only game' : 'one hand'} against ★ players with the coach on.`, '');
  }
  return out.join('\n');
}

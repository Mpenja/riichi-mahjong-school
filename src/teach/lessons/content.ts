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
function table(mine: string, opts: { live?: string; give?: Partial<Record<1 | 2 | 3, string>> } = {}): RoundPresetSpec {
  const left = new Array(34).fill(4);
  const take = (s: string) => K(s.replace(/0/g, '5')).forEach(k => { left[k]--; if (left[k] < 0) throw new Error(`lesson table uses more than 4 of ${NOTATION(k)}`); });
  take(mine); take(opts.live ?? '');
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
  return { hands: [mine, hands[0], hands[1], hands[2]], ...(opts.live ? { live: opts.live } : {}) };
}
const deal = (dealer: Seat, mine: string, opts: Parameters<typeof table>[1] & { before?: LessonDeal['before'] } = {}): LessonDeal =>
  ({ dealer, spec: table(mine, opts), ...(opts.before ? { before: opts.before } : {}) });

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
];

/** The lesson text, for the owner to review. Tests keep this in step with the app. */
export function lessonsMarkdown(): string {
  const out = ['# Lessons 1–6 (review copy)', '', 'Generated from the app. Suggest wording changes in chat.', ''];
  for (const l of LESSONS) {
    out.push(`## ${l.id}. ${l.title}${l.kanji ? ` (${l.kanji})` : ''}`, '');
    l.steps.forEach((s, i) => {
      const what = s.expect?.kind === 'tapTile' ? ' — *player taps a tile*' : s.expect?.kind === 'action' ? ` — *player does: ${s.expect.riichi ? 'riichi' : s.expect.type}*` : '';
      out.push(`${i + 1}. **${s.title ?? ''}**${what}  `, `   ${s.text}${s.wrongHint ? `  \n   *If wrong:* ${s.wrongHint}` : ''}`, '');
    });
    out.push(`${l.steps.length + 1}. **Practice hand** — one hand against ★ players with the coach on.`, '');
  }
  return out.join('\n');
}

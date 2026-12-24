import { parseKinds, type TileKind } from '../../engine/tiles';
import { deal } from './content';
import type { Lesson, ScriptedDiscard } from './types';

/** Lessons 13–18: playing well, unlocked at the road's ★★★ stop. Copy reviewed by the owner (docs/teaching/advanced-lessons.md). */

const K = (s: string): TileKind[] => parseKinds(s);
const tap = (s: string) => ({ kind: 'tapTile' as const, tileKinds: K(s) });

/** Two go-arounds with the player on your right (the dealer) declaring riichi on the second: their discards, then everyone's draws. */
const rightRiichi = (first: string, riichiTile: string): ScriptedDiscard[] => [
  { seat: 1, discard: first }, { seat: 2, discard: 'drawn' }, { seat: 3, discard: 'drawn' }, { seat: 0, discard: 'drawn' },
  { seat: 1, discard: riichiTile, riichi: true }, { seat: 2, discard: 'drawn' }, { seat: 3, discard: 'drawn' },
];
export const ADVANCED_LESSONS: Lesson[] = [
  {
    id: 13, title: 'Reading the discards', kanji: '読み', practice: 'hand', advanced: true, hideSafety: true,
    opponents: ['eleonora', 'salvatore', 'lorenzo'],
    steps: [
      { title: 'Read it yourself', text: 'In lessons 13 to 18 the 🛡 and ◐ markers stay off: you read the table yourself. The player on your right has declared riichi, your hand is going nowhere, and you\'re folding.',
        // right player waits on the 2 of bamboo; only honors are safe, and you hold none
        deal: deal(1, '34m67m45p88p9p34s67s', { give: { 1: '234m678m345s567s2s' }, live: '1z2z3z7z6z5z4z5m', dead: '1m1m1m1m8p', before: rightRiichi('drawn', '6z') }) },
      { title: 'ワンチャンス One chance', text: 'Two 8s of circles are in your hand and one is the dora indicator, so only one is left. Which of your tiles does that make safer? Tap it.',
        expect: tap('9p'), wrongHint: 'A 9 can only be won on two-sided with a 7-8, and just one 8 is left. Tap the 9 of circles.' },
      { title: 'ノーチャンス No chance', text: 'If all four of a tile are visible, a two-sided wait just past it is impossible: that\'s no chance. Both are reads, not guarantees: a pair or single wait can still hit.' },
      { title: 'Early outside tiles', text: 'Tiles thrown in the first turns are mostly honors, 1s and 9s that nobody wanted, so they say little. A middle tile thrown early, like a 5, says more: that player had no use for the tiles around it.' },
      { title: 'The riichi tile', text: 'A new hand: the player on your right threw a 6 of circles early, then declared riichi with a 4 of characters. Both make suji, but one is a famous trap. Tap the safer tile.',
        // the riichi hand is 77m 99s 234p 567s 345s: a pair wait on the 7 of characters, set up by cutting 4 from 4-7-7
        deal: deal(1, '7m3p56m45p78p23s6s78s', { give: { 1: '77m9s234p567s34s6p4m' }, live: '5s2z3z7z9s2z3z2m', dead: '1m1m1m1m9m', before: rightRiichi('6p', '4m') }),
        expect: tap('3p'), wrongHint: 'Trust the 6 thrown early: tap the 3 of circles. The tile thrown with riichi is sometimes cut to leave a wait just outside it.' },
      { title: '引っ掛け Suji traps', text: 'The 4 came from 4-7-7: the player kept the pair of 7s and waits on them. Suji only protects against two-sided waits; pair, single, middle and edge waits ignore it.' },
      { title: 'Called sets talk', text: 'When a player calls two sets of bamboo and throws only other suits, expect a flush: their bamboo is dangerous. A called set of dragons means the hand already has its yaku, so it can win on anything it waits for.' },
      { title: 'Your turn', text: 'Next, a hand against Eleonora, Salvatore and Lorenzo. The markers follow your Options now, so try reading before you look.' },
    ],
  },
  {
    id: 14, title: 'Push or fold', kanji: '押し引き', practice: 'hand', advanced: true, hideSafety: true,
    opponents: ['parigi', 'francesca', 'lorenzo'],
    steps: [
      { title: 'Weigh it up', text: 'Against a riichi, weigh three things before each discard: how close you are to ready, what your hand is worth, and how dangerous the tile is. The player on your right just declared riichi.',
        // right player: 234m 456p 678s 55s 23p, waiting on 1 or 4 of circles; genbutsu 9s and 2s
        deal: deal(1, '567m88m34p67p789s4s', { give: { 1: '234m456p678s5s2p9s2s' }, live: '5s1z2z3z3p1z2z1m', before: rightRiichi('9s', '2s') }) },
      { title: 'Fold a cheap hand', text: 'Your hand is one tile from ready, with no dora and nothing big in it. Tap the tile you\'d throw.',
        expect: tap('9s'), wrongHint: 'A cheap hand that isn\'t ready isn\'t worth the risk. The riichi player threw a 9 of bamboo, so it can\'t win: throw it.' },
      { title: 'Fold in order', text: 'When you fold, throw genbutsu first, then suji, then honors others have thrown. Breaking your hand is fine: not paying is the point.' },
      { title: 'Push a big hand', text: 'A new hand: you\'re ready with a closed full flush, worth at least 6 han, and you drew a 5 of circles. The 7 of characters is safe, but throwing it breaks your hand. Tap the tile you\'d throw.',
        deal: deal(1, '234m567m888m99m45m', { give: { 1: '234m456p678s5s2p7m2s' }, live: '5s1z2z3z3p1z2z5p', before: rightRiichi('7m', '2s') }),
        expect: tap('5p'), wrongHint: 'A ready hand worth this much is worth the risk. Throw the 5 of circles and keep waiting.' },
      { title: 'Ready and big: push', text: 'Folding here throws away a haneman to dodge one tile. Ready and valuable: push. Far from ready and cheap: fold.' },
      { title: 'In between', text: 'Ready but cheap, or one away with a big hand, is a judgment call. Fold more against the dealer, who wins 1.5 times as much, and when two players are dangerous.' },
      { title: 'Your turn', text: 'Next, a hand against Parigi, Francesca and Lorenzo. When someone declares riichi, decide before each discard: push or fold?' },
    ],
  },
  {
    id: 15, title: 'Better shapes', kanji: '良形', practice: 'hand', advanced: true, hideSafety: true,
    opponents: ['bianca', 'lorenzo', 'francesca'],
    steps: [
      { title: 'Waits have shapes', text: 'A two-sided wait, like 4-5 waiting on 3 or 6, wins on up to eight tiles. An edge wait (1-2, waiting on 3) or a middle wait (4-6, waiting on 5) wins on at most four.',
        deal: deal(0, '234m678m567s99s34p', { live: '6p', dead: '1z1z2z2z7z' }) },
      { title: 'Pick the wait', text: 'One discard makes you ready, and you can keep 3-4 or 4-6 of circles. Tap the tile you\'d throw.',
        expect: tap('6p'), wrongHint: 'Keep 3-4: it waits on 2 and 5, eight tiles. Throw the 6 of circles.' },
      { title: 'Pair waits', text: 'Two pairs waiting for either to become a set (shanpon) win on at most four tiles, like edge and middle waits. A single-tile wait has only three.' },
      { title: 'Live tiles', text: 'Tiles you can see, in your hand, the discards or the dora indicator, can\'t come to you. Count what\'s left: those are your live tiles.' },
      { title: 'Count them', text: 'A new hand, and you can be ready two ways: 5-6 of circles, or a pair wait on the 9 of bamboo and 5 of circles. Count the live tiles for each. Tap the tile you\'d throw.',
        deal: deal(1, '234m678m567s99s55p', { give: { 1: '4p4p', 2: '4p7p', 3: '7p' }, live: '1z2z3z1z2z3z1z6p', dead: '6z6z6z6z7z',
          before: [{ seat: 1, discard: '4p' }, { seat: 2, discard: '4p' }, { seat: 3, discard: '7p' }, { seat: 0, discard: 'drawn' }, { seat: 1, discard: '4p' }, { seat: 2, discard: '7p' }, { seat: 3, discard: 'drawn' }] }),
        expect: tap('6p'), wrongHint: 'Three 4s and two 7s of circles are out, so 5-6 waits on only three tiles. The pairs wait on four: throw the 6 of circles.' },
      { title: 'Before you\'re ready', text: 'The same count works earlier: keep the tiles that leave the most ways to improve. Two-sided shapes usually win, so break edges and middle shapes first.' },
      { title: 'Your turn', text: 'Next, a hand against Bianca, Lorenzo and Francesca. Before each discard, count which shape leaves you the most live tiles.' },
    ],
  },
  {
    id: 16, title: 'Riichi or stay quiet', kanji: 'リーチ・ダマ', practice: 'hand', advanced: true, hideSafety: true,
    opponents: ['eleonora', 'francesca', 'salvatore'],
    steps: [
      { title: 'Ready, but no yaku', text: 'Your hand is ready on 3 or 6 of characters, but it has no yaku: the 7-8-9 rules out all simples and the three 2s rule out pinfu. Without riichi it can only win by drawing the tile yourself. What do you do with the North you drew?',
        deal: deal(0, '789m222p345s66s45m', { live: '7z5z5z5z4z', before: [{ seat: 0, discard: 'drawn' }, { seat: 1, discard: 'drawn' }, { seat: 2, discard: 'drawn' }, { seat: 3, discard: 'drawn' }] }),
        expect: { kind: 'action', type: 'discard', riichi: true }, wrongHint: 'This hand needs a yaku to win on a discard. Tap リーチ Riichi, then throw the North.' },
      { title: 'Riichi when it helps', text: 'Riichi gives a hand with no yaku a way to win. With a good wait it also adds a han, and ippatsu and ura dora can add more.' },
      { title: 'Ready with a yaku', text: 'A new hand. One discard makes you ready, and two dora are already in it. Tap the tile you\'d throw.',
        // 345m 567s 678p 55s + 67m: all simples, pinfu, two dora (5s; indicator 4s) = 4 han 30 fu, 7,700 on a discard
        deal: deal(3, '345m567s678p55s67m', { live: '1z9m', dead: '2z2z2z2z4s', before: [{ seat: 3, discard: 'drawn' }] }),
        expect: tap('9m'), wrongHint: 'Keep 6-7: it waits on 5 or 8, all simples and pinfu. Throw the 9 of characters.' },
      { title: 'ダマ Stay quiet', text: 'All simples, pinfu and two dora: 4 han, 7,700 points on a discard, with no riichi. Riichi would only make it 8,000, and it tells everyone to fold. Staying quiet (dama) keeps the wait hidden and lets you fold later if you must.' },
      { title: 'Which one?', text: 'Riichi when the hand needs a yaku, or when it\'s cheap and the wait is good. Stay quiet when the hand already has a yaku and is big.' },
      { title: 'Your turn', text: 'Next, a hand against Eleonora, Francesca and Salvatore. When you\'re ready, ask: does this hand need riichi?' },
    ],
  },
  {
    id: 17, title: 'Calling well', kanji: '鳴き', practice: 'hand', advanced: true, hideSafety: true,
    opponents: ['bianca', 'martina', 'lorenzo'],
    steps: [
      { title: 'A call that pays', text: 'The player across threw a red dragon, and you have two. A set of dragons is a yaku by itself, so the hand can win even open. Pon or skip?',
        deal: deal(2, '23m56m46p78s99s3z77z', { give: { 2: '7z' }, before: [{ seat: 2, discard: '7z' }] }),
        expect: { kind: 'action', type: 'pon' }, wrongHint: 'Pon it: the dragon set gives you a yaku and a slow hand gets faster.' },
      { title: 'Calls that keep a yaku', text: 'Good calls keep a yaku: dragons, your seat or round wind, or all simples with no 1s, 9s or honors. And call when it really speeds you up, not just to finish a set.' },
      { title: 'A call that kills', text: 'A new hand: the player on your left threw a 4 of characters, which finishes your 2-3. Look at the rest of your hand first. Chi or skip?',
        deal: deal(3, '23m678p345s99s58m4z', { give: { 3: '4m' }, before: [{ seat: 3, discard: '4m' }] }),
        expect: { kind: 'action', type: 'pass' }, wrongHint: 'Open, this hand has no yaku: the 9s and the North rule out all simples. Skip it and stay closed.' },
      { title: 'Stay closed for riichi', text: 'A closed hand can always get a yaku by declaring riichi. Open, a hand with no sure yaku may never be able to win.' },
      { title: 'Each call costs', text: 'Every call shows part of your hand and leaves you fewer tiles to fold with. Late in a hand, a fast cheap win can still be worth a call.' },
      { title: 'Your turn', text: 'Next, a hand against Bianca, Martina and Lorenzo. Before each call, find the yaku it keeps.' },
    ],
  },
  {
    id: 18, title: 'The last hand', kanji: 'オーラス', practice: 'lastHand', advanced: true, hideSafety: true,
    opponents: ['salvatore', 'gianluigi', 'lorenzo'],
    steps: [
      { title: 'オーラス The last hand', text: 'The last hand decides final places, so play for your place, not for points. You lead, and the dealer on your right, 3,000 behind you, just declared riichi.',
        // right player: 234m 456p 678s 55s 23p, waiting on 1 or 4 of circles; genbutsu 9s and 2s
        deal: deal(1, '234m567p88m234s6s6z', { give: { 1: '234m456p678s5s2p9s2s' }, live: '5s1z2z3z3p1z2z9p', before: rightRiichi('9s', '2s'),
          lastHand: { scores: [31000, 28000, 22000, 19000] } }) },
      { title: 'Protect the lead', text: 'Your hand is one from ready and worth a little. Tap the tile you\'d throw.',
        expect: tap('2s'), wrongHint: 'Leading in the last hand, dealing in is how you lose first place. Throw the 2 of bamboo: it\'s the riichi tile, so it can\'t win.' },
      { title: 'Let them fight', text: 'When you lead, a hand where you don\'t pay usually keeps you on top. Fold early and let the others take risks.' },
      { title: 'A cheap win is enough', text: 'A new last hand: you\'re 2nd, just 600 behind the player on your left. Any win puts you on top and ends the game. Tap the tile you\'d throw.',
        deal: deal(3, '345m567s678p44s67m', { live: '1z9m', lastHand: { scores: [26700, 24000, 22000, 27300] }, before: [{ seat: 3, discard: 'drawn' }] }),
        expect: tap('9m'), wrongHint: 'Keep all simples: 6-7 waits on 5 or 8, and you can win on any discard. Throw the 9 of characters.' },
      { title: 'What you need', text: 'Before the last hand, work out the gap to the place above. A win off that player closes it twice as fast, because they pay what you get.' },
      { title: 'Big when you must', text: 'If only a big hand moves you up, go for it, even if it\'s slower. If nothing realistic changes your place, play safe and keep it.' },
      { title: 'Your turn', text: 'Next, the last hand of a game: you\'re 2nd, 2,000 behind 1st, against Salvatore, Gianluigi and Lorenzo. What do you need?' },
    ],
  },
];

const NOTATION = (k: TileKind) => `${k < 27 ? (k % 9) + 1 : k - 26}${'mpsz'[Math.floor(k / 9)]}`;

/** The review copy for the owner: every card, what the player does, the accepted answer and the hint. */
export function advancedLessonsMarkdown(): string {
  const out = ['# Advanced lessons (review copy)', '', 'Generated from the app. Lessons 13–18 open at the ★★★ stop on the road. Suggest wording changes in chat.', ''];
  for (const l of ADVANCED_LESSONS) {
    out.push(`## ${l.id}. ${l.title}${l.kanji ? ` (${l.kanji})` : ''}`, '');
    l.steps.forEach((s, i) => {
      const e = s.expect;
      const what = e?.kind === 'tapTile' ? ` — *player taps: ${e.tileKinds.map(NOTATION).join(' or ')}*` : e?.kind === 'action' ? ` — *player does: ${e.riichi ? 'riichi' : e.type === 'pass' ? 'skip' : e.type}*` : '';
      out.push(`${i + 1}. **${s.title ?? ''}**${what}  `, `   ${s.text}${s.wrongHint ? `  \n   *If wrong:* ${s.wrongHint}` : ''}`, '');
    });
    const who = (l.opponents ?? []).map(id => id[0].toUpperCase() + id.slice(1)).join(', ');
    const practice = l.practice === 'lastHand' ? 'the last hand of an East-only game, you 2nd and 2,000 behind 1st' : 'one hand';
    out.push(`${l.steps.length + 1}. **Practice** — ${practice}, against ${who}, with your own Coach, Hints and Safe-tile helper settings.`, '');
  }
  return out.join('\n');
}


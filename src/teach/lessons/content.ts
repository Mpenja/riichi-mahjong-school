import type { Lesson } from './types';

const ALL_KINDS = Array.from({ length: 34 }, (_, k) => k);
/** Three hands for the other seats that use none of the lesson tiles' extra copies. */
export const LESSON_OTHERS: [string, string, string] = ['111m555m111p999p5m', '666m777m888m22p34p', '222z333z444z678s8p'];

export const LESSONS: Lesson[] = [
  {
    id: 1, title: 'This isn\'t the matching game', kanji: '麻雀', practice: true,
    steps: [
      {
        title: 'Welcome to riichi mahjong',
        text: 'Four players, 136 tiles, and no matching pairs to clear away. If you know rummy, you are close: you collect sets and win with a complete hand.',
        deal: { dealer: 0, spec: { hands: ['123m456p789s111z5p', ...LESSON_OTHERS], live: '5p' } },
      },
      {
        title: 'Four sets and a pair',
        text: 'A winning hand is fourteen tiles: four sets of three and one pair. This hand is complete: 1-2-3, 4-5-6, 7-8-9, three Easts, and a pair of 5s.',
      },
      {
        title: 'Draw one, discard one',
        text: 'Each turn you draw a tile and throw one away, so your hand always has thirteen tiles between turns. Tap any tile in your hand to discard it.',
        expect: { kind: 'tapTile', tileKinds: ALL_KINDS },
      },
      {
        title: 'That\'s the rhythm',
        text: 'Players take turns drawing and discarding until someone completes a hand, or the tiles run out. Next you will play a practice hand with the coach beside you.',
      },
    ],
  },
];

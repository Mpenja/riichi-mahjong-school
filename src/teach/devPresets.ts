import type { PlayerSlot } from '../engine/game';
import type { RoundPresetSpec } from '../engine/preset';
import type { Seat } from '../engine/tiles';

/** Hand-built opening deals, reachable with ?preset=<name>, for checking the coach on a real table. */
export interface DevPreset { dealer: Seat; preset: RoundPresetSpec; players: PlayerSlot[] }

const P = (s1: string, s2: string, s3: string): PlayerSlot[] => [
  { seat: 0, kind: 'human' }, { seat: 1, kind: 'bot', botId: s1 }, { seat: 2, kind: 'bot', botId: s2 }, { seat: 3, kind: 'bot', botId: s3 },
];

export const DEV_PRESETS: Record<string, DevPreset> = {
  /** You deal and can be ready on 6 or 9 of characters: all simples on the 6, nothing on a discarded 9 (the 5s of circles are a set, so no pinfu) — only a self-drawn 9 wins. */
  noYakuWait: {
    dealer: 0,
    preset: { hands: ['345s555p66s78m234p', '111z222z333z44p6p', '123s456s789s1z1p', '777z555z9p9p6z6z4s'], live: '9s' },
    players: P('martina', 'giulia', 'enzo'),
  },
  /** You start ready and someone else deals: 6 of characters (all simples + pinfu) or 9 (pinfu only), so the two waits pay differently. */
  readyWaiting: {
    dealer: 1,
    preset: { hands: ['234m567p345s66s78m', '111z222z333z44p5p', '123s456s789s1z1p', '777z555z9p9p6z6z4s'], live: '7s7s7s8p' },
    players: P('martina', 'giulia', 'enzo'),
  },
  /** You deal with ten different terminals and honors: call the hand off (九種九牌), or discard and play on toward thirteen orphans. */
  nineTerminals: {
    dealer: 0,
    preset: { hands: ['19m19p1s12345z23m4p', '234m567p345s33s68p', '234m345p678s88p46p', '6m6p2s3s7s8s9s577z4m'], live: '7z' },
    players: P('martina', 'giulia', 'enzo'),
  },
  /** The dealer on your left throws a 9 of characters you could pon, but your hand would have no yaku. */
  noYakuPon: {
    dealer: 3,
    preset: { hands: ['234m567p23s99s99m1z', '111m555m111p999p5m', '666m777m888m22p34p', '123s456s789s44p67p'], live: '9m' },
    players: P('martina', 'giulia', 'enzo'),
  },
  /** The dealer on your right is ready from the start and declares riichi on the first discard. */
  opponentRiichi: {
    dealer: 1,
    preset: { hands: ['234m567p23s99s99m2z', '123s456s789s44p67p', '666m777m888m24p9s1z', '111m555m11p99p58s3z'], live: '2z' }, // only the dealer is ready; his riichi tile (South) is one you hold
    players: P('enzo', 'martina', 'giulia'),
  },
  /** You wait on the red dragon for Thirteen Orphans (a yakuman); the dealer on your left throws it. */
  quickYakuman: {
    dealer: 3,
    preset: { hands: ['119m19p19s123456z', '159m258m369m147p1z', '111s222s333s777s8s', '444s666s888s99p11p'], live: '7z' },
    players: P('martina', 'giulia', 'enzo'),
  },
  /** You are ready for a closed one-suit straight (mangan); the dealer on your left throws your winning 4 of dots. */
  quickMangan: {
    dealer: 3,
    preset: { hands: ['123p456p789p11z23p', '159m258m369m147p1z', '111s222s333s777s8s', '444s666s888s99p11p'], live: '4p' },
    players: P('martina', 'giulia', 'enzo'),
  },
  /** The dealer on your left throws a 7 of characters you can chi with your red 5 and 6, to see the red five in the called set. */
  redChi: {
    dealer: 3,
    preset: { hands: ['06m234p567p23s99s1z', '159m258m369m147p1z', '111s222s333s777s8s', '444s666s888s99p11p'], live: '7m' },
    players: P('martina', 'giulia', 'enzo'),
  },
};

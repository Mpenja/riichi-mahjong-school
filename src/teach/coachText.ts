import type { PlayerView } from '../engine/view';
import type { TermId } from '../explain/terms';
import type { Moment, MomentId } from './coach';
import { shapeAfterCall, yakuInReach } from './yakuReach';

export interface CoachText { title: string; body: string; nudge: string; more: TermId }

const callName = (m: Moment) => (m.action?.type === 'chi' ? 'chi' : m.action?.type === 'kan' ? 'kan' : 'pon');

/** What the coach says at each moment: a title, at most three short sentences, a one-line nudge, and the card behind "Tell me more". */
export function coachText(m: Moment, view: PlayerView): CoachText {
  const T: Record<MomentId, () => CoachText> = {
    no_yaku_call: () => {
      const reach = m.action && m.action.type !== 'discard' && (m.action.type === 'chi' || m.action.type === 'pon' || m.action.type === 'kan')
        ? yakuInReach(shapeAfterCall(view, m.action), true) : [];
      return {
        title: '⚠ No yaku after this call',
        body: `If you ${callName(m)} this, your hand is open: no riichi. ${reach.length ? '' : 'It isn\'t all simples and has no dragon or value-wind triplet, so it couldn\'t win. '}Know your yaku before you call.`,
        nudge: `Careful: a ${callName(m)} here leaves you without a yaku.`, more: 'yaku_nashi',
      };
    },
    first_call: () => ({
      title: `You can ${callName(m)} this tile`,
      body: 'Calling finishes a set right away, but your hand becomes open. You lose riichi, and some yaku drop a han or disappear.',
      nudge: `You could ${callName(m)} this. Your yaku is still in reach.`, more: 'fuuro',
    }),
    first_riichi_chance: () => ({
      title: 'You can declare riichi',
      body: 'Your closed hand is one tile from winning. Riichi bets 1,000 points for a guaranteed yaku, but after it you must discard every tile you draw unless it wins. Tap リーチ Riichi to see your choices.',
      nudge: 'Riichi is available: リーチ shows each discard\'s wait and value.', more: 'riichi',
    }),
    first_tenpai: () => ({
      title: 'You can be ready (tenpai)',
      body: 'Some discards leave your hand one tile from winning. The panel shows each one\'s winning tiles, how many are left, and whether you have a yaku.',
      nudge: 'A discard here keeps you ready.', more: 'tenpai',
    }),
    furiten: () => ({
      title: '振聴 Furiten',
      body: 'A tile that would complete your hand is already in your own discards, lit up on the table. You can\'t win on anyone\'s discard while that\'s true, only by drawing it yourself.',
      nudge: 'Watch out: that wait would be furiten.', more: 'furiten',
    }),
    opponent_riichi: () => ({
      title: 'An opponent declared riichi',
      body: 'They are one tile from winning, and their hand is locked. Tiles marked 🛡 are fully safe against them and ◐ probably safe; ⚠ could deal in.',
      nudge: 'Riichi! Check the safety markers on your tiles.', more: 'genbutsu',
    }),
    nine_terminals: () => ({
      title: '九種九牌 Nine terminals and honors',
      body: 'Your first draw gives you nine or more different 1s, 9s and honors. You may call the hand off for a fresh deal with 九種九牌 Abort hand, or discard to play on. With ten or more, thirteen orphans (kokushi), a yakuman, is within reach.',
      nudge: 'Nine terminals and honors: abort the hand, or discard to play on for thirteen orphans.', more: 'kokushi',
    }),
    dealt_into_riichi: () => ({
      title: 'You dealt into a riichi',
      body: 'The tiles shown were safe at that moment. Against a riichi, a safe discard is often worth more than your own hand.',
      nudge: 'Dealt in: the safe tiles are shown below.', more: 'betaori',
    }),
  };
  return T[m.id]();
}

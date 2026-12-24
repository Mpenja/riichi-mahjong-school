import type { HandScore } from '../engine/score';
import { GLOSSARY } from '../explain/glossary';
import type { TermId } from '../explain/terms';

/** What a big-hand fanfare says. Copy is the owner's (spec: stats-and-fanfares design, Part 1). */
export interface FanfareSpec {
  tier: 'mangan' | 'haneman' | 'baiman' | 'sanbaiman' | 'yakuman';
  han: number;
  title: string;
  line1: string;
  line2: string;
  seals: string[];
  yakuman?: { kanji: string; english: string }[];
  counted?: boolean;
}

/**
 * The fanfare for one of the player's wins, or null. Every yakuman gets one; mangan to sanbaiman (yonbaiman shows as
 * sanbaiman's card) only the first time, which the caller knows from the road.
 */
export function fanfareFor(score: HandScore, firstOfTier: boolean): FanfareSpec | null {
  const h = score.han;
  if (score.limit === 'yakuman') {
    const hits = score.yaku.filter(y => y.yakuman > 0);
    const yakuman = hits.map(y => { const t = GLOSSARY[y.id as TermId]; return { kanji: t?.kanji ?? '役満', english: t?.english ?? y.id }; });
    const counted = hits.length === 0;
    return {
      tier: 'yakuman', han: h, title: 'YAKUMAN', seals: [], yakuman: counted ? undefined : yakuman, counted,
      line1: counted ? `Counted yakuman · ${h} han` : 'YOU DID THE THING. Frame it. Tell your grandkids.',
      line2: 'Most players never see one. Somewhere, Nonna Rita nods once.',
    };
  }
  if (!firstOfTier) return null;
  switch (score.limit) {
    case 'mangan': return { tier: 'mangan', han: h, title: 'MANGAN!', line1: `${h} han. Look at you, scoring like a grown-up.`, line2: 'First mangan! The big leagues start here.', seals: ['満貫'] };
    case 'haneman': return { tier: 'haneman', han: h, title: `${h} HAN HANEMAN!!!`, line1: 'Che flexino qua!', line2: 'First haneman! Somebody fetch a bigger wallet.', seals: ['跳満'] };
    case 'baiman': return { tier: 'baiman', han: h, title: `${h} HAN BAIMAN!!!`, line1: "You're out here making Big Boy hands.", line2: 'First baiman! Double mangan. The table would like a word.', seals: ['倍', '満'] };
    case 'sanbaiman':
    case 'yonbaiman': return { tier: 'sanbaiman', han: h, title: `${h} HAN ${score.limit === 'yonbaiman' ? 'YONBAIMAN' : 'SANBAIMAN'}!!!`, line1: 'TRIPLE MANGAN. An absolute unit of a hand.', line2: 'First sanbaiman! Two more han and the table needs a lie-down.', seals: ['三', '倍', '満'] };
    default: return null;
  }
}

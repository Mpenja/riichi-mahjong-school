import { CLASSIC, type Ruleset } from '../engine/rules';
import { HOUSE_DEFAULT } from '../app/settings';
import type { YakuExample } from './yakuExamples';

export type FuRowId = 'what' | 'no_matter' | 'start' | 'closed_ron' | 'tsumo' | 'triplet' | 'kan' | 'pair' | 'wait' | 'round_up'
  | 'chiitoitsu' | 'pinfu_tsumo' | 'open_no_fu';
export interface FuRow { id: FuRowId; label: string; value: string; text: string; example?: YakuExample }
export interface FuSection { title: string; rows: FuRow[] }

const ex = (yaku: YakuExample['yaku'], hand: string, win: string, tsumo = false, more: Partial<YakuExample> = {}): YakuExample => ({ yaku, hand, win, tsumo, ...more });

/** The Fu tab, in the owner-approved order. Rule-dependent numbers come from `rules`. */
export function fuSheet(rules: Ruleset): FuSection[] {
  const noMatter = [
    'At 5 han or more the hand is mangan or higher, whatever its fu.',
    '4 han with 40 fu or more, and 3 han with 70 fu or more, also reach mangan.',
    ...(rules.kiriageMangan ? ['With these rules, 4 han 30 fu and 3 han 60 fu round up to mangan too.'] : []),
    'Yakuman hands don\'t count fu at all.',
  ];
  return [
    { title: 'What fu is', rows: [
      { id: 'what', label: '符 Fu · Minipoints', value: '', text: 'Small points for how the hand is built and how it was won. Together with han they set the score, but they only matter below mangan.' },
    ] },
    { title: 'When fu doesn\'t matter', rows: [
      { id: 'no_matter', label: 'Mangan and up', value: '5+ han', text: noMatter.join(' ') },
    ] },
    { title: 'The start', rows: [
      { id: 'start', label: 'Every hand', value: '20', text: 'Every winning hand starts at 20 fu.' },
      { id: 'closed_ron', label: 'Closed hand won by ron', value: '+10', text: 'A closed hand (no calls) that wins on someone\'s discard adds 10.',
        example: ex('pinfu', '234m567p345s99s123s', '1s') },
      { id: 'tsumo', label: 'Tsumo', value: '+2', text: 'Winning on your own draw adds 2, except with pinfu.',
        example: ex('menzen_tsumo', '123m789p222s55m678s', '6s', true) },
    ] },
    { title: 'Sets', rows: [
      { id: 'triplet', label: 'Triplet: middle tiles · terminals and honors', value: '2 · 4 open, 4 · 8 concealed',
        text: 'Runs score nothing. A triplet of middle tiles (2–8) is worth 2 open or 4 concealed. Terminals (1s and 9s) and honors are worth double: 4 open, 8 concealed. A triplet finished by ron counts as open.',
        example: ex('yakuhai_chun', '234m567p345s99s777z', '3s') },
      { id: 'kan', label: 'Kan: middle tiles · terminals and honors', value: '8 · 16 open, 16 · 32 concealed',
        text: 'A kan is worth four times its triplet: 8 or 16 open, 16 or 32 concealed.',
        example: ex('yakuhai_haku', '234m567p99s345s', '5s', false, { melds: ['kan:5555z'] }) },
    ] },
    { title: 'Pair and wait', rows: [
      { id: 'pair', label: 'Pair of value tiles', value: '+2',
        text: `A pair of dragons: 2 fu. A pair of your seat wind or the round wind: 2 fu. A pair that is both your seat wind and the round wind: ${rules.doubleWindPairFu} fu. Any other pair: nothing.`,
        example: ex('riichi', '234m567p345s123s55z', '1s', false, { riichi: 'riichi' }) },
      { id: 'wait', label: 'One-tile wait', value: '+2',
        text: 'Waiting on just one tile adds 2: the middle of a run (4-6 waiting on 5), the edge (1-2 waiting on 3), or a single tile for the pair. A two-sided wait adds nothing.',
        example: ex('riichi', '234m567p345s99s123s', '2s', false, { riichi: 'riichi' }) },
    ] },
    { title: 'Round up', rows: [
      { id: 'round_up', label: 'To the next 10', value: '↑10', text: 'Add everything up, then round up to the next 10: 32 becomes 40, 26 becomes 30.' },
    ] },
    { title: 'Special cases', rows: [
      { id: 'chiitoitsu', label: 'Seven pairs', value: '25', text: 'Seven pairs is always exactly 25 fu, with no rounding.',
        example: ex('chiitoitsu', '1122m3344p5566s77z', '7z') },
      { id: 'pinfu_tsumo', label: 'Pinfu by tsumo', value: '20', text: 'Pinfu won by tsumo is always 20 fu: the tsumo 2 is not added.',
        example: ex('pinfu', '234m567p345s99s123s', '1s', true) },
      { id: 'open_no_fu', label: 'Open hand with no fu', value: '30', text: 'An open hand that would score only the starting 20 counts as 30.',
        example: ex('tanyao', '234m567p88s456s', '4s', false, { melds: ['chi:345s'] }) },
    ] },
  ];
}

/** Review copy for docs/teaching/scoring.md: the Fu tab under House Rules, then under Classic. */
export function fuSheetMarkdown(): string {
  const one = (r: Ruleset) => fuSheet(r).map(s => `### ${s.title}\n\n${s.rows.map(x =>
    `- **${x.label}**${x.value ? ` (${x.value})` : ''}: ${x.text}${x.example ? `  \n  Example: \`${x.example.hand}\`${x.example.melds ? ` + ${x.example.melds.join(', ')}` : ''}, winning tile ${x.example.win} by ${x.example.tsumo ? 'tsumo' : 'ron'}` : ''}`).join('\n')}\n`).join('\n');
  return `# Scoring: the Fu tab\n\nGenerated from src/explain/fuSheet.ts. Do not edit by hand.\n\n## House Rules\n\n${one(HOUSE_DEFAULT)}\n## Classic\n\n${one(CLASSIC)}`;
}

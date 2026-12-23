import { decompose } from '../engine/agari';
import type { HandScore } from '../engine/score';
import { isTerminalOrHonor, termForTile, type TileKind } from '../engine/tiles';
import type { WinContext } from '../engine/yaku';
import type { FuRowId } from '../explain/fuSheet';

export interface FuStep { title: string; text: string; fu: number; running: number; tiles: TileKind[]; row: FuRowId | null }

const name = (k: TileKind) => termForTile(k).english;
const LIMIT_NAME: Record<string, string> = { mangan: 'mangan', haneman: 'haneman', baiman: 'baiman', sanbaiman: 'sanbaiman', yonbaiman: 'a counted yakuman' };

/** The pair the engine scored: a dragon, or the seat or round wind, in some reading of the hand. */
function valuePair(ctx: WinContext): TileKind | null {
  for (const d of decompose(ctx.concealed, ctx.melds)) {
    if (d.form !== 'standard') continue;
    const p = d.pair;
    if (p >= 31 || p === ctx.seatWind || p === ctx.roundWind) return p;
  }
  return null;
}

/** The fu count, one piece per step, in the engine's order, with a running total. */
export function fuSteps(score: HandScore, ctx: WinContext): FuStep[] {
  if (score.limit === 'yakuman') return [{ title: 'Yakuman: fu not counted', text: 'Yakuman hands score a fixed amount. Fu don\'t enter into it.', fu: 0, running: 0, tiles: [], row: 'no_matter' }];
  const out: FuStep[] = [];
  if (score.limit) out.push({ title: `This is already ${LIMIT_NAME[score.limit] ?? score.limit}; fu doesn't change it here.`,
    text: 'From mangan up, the han alone set the score. Here is the fu count anyway, so you can see how it works.', fu: 0, running: 0, tiles: [], row: 'no_matter' });
  let running = 0;
  const push = (title: string, text: string, fu: number, tiles: TileKind[], row: FuRowId | null) => { running += fu; out.push({ title, text, fu, running, tiles, row }); };
  for (const p of score.fuParts) {
    switch (p.id) {
      case 'chiitoitsu': push('Seven pairs: always 25', 'Seven pairs is always exactly 25 fu. Nothing is added and it isn\'t rounded.', 25, [], 'chiitoitsu'); break;
      case 'base': {
        const pinfuTsumo = ctx.byTsumo && score.fuParts.length === 1;
        push('Start: 20', `Every winning hand starts at 20 fu.${pinfuTsumo ? ' Pinfu by tsumo is always 20.' : ''}`, 20, [], pinfuTsumo ? 'pinfu_tsumo' : 'start');
        break;
      }
      case 'closed_ron': push('Closed hand won by ron: +10', 'You made no calls and won on a discard, so add 10.', 10, [], 'closed_ron'); break;
      case 'tsumo': push('Tsumo: +2', 'You won on your own draw, so add 2.', 2, [ctx.winTile], 'tsumo'); break;
      case 'meld': {
        const [type, first, state] = (p.detail ?? '').split(':');
        const k = Number(first), kan = type === 'quad';
        const called = ctx.melds.some(m => m.open && Math.min(...m.kinds) === k && m.type !== 'chi');
        const kindText = isTerminalOrHonor(k) ? 'Terminals and honors count double.' : 'Middle tiles (2–8) count the least.';
        const why = state === 'closed' ? 'It is concealed, so it counts double.'
          : called ? 'It was called, so it is open.' : 'It was finished by ron, so it counts as open.';
        push(`${name(k)} ${kan ? 'kan' : 'triplet'}${state === 'closed' ? ' (concealed)' : ''}: +${p.fu}`,
          `${kindText} ${why}${kan ? ' A kan is worth four times a triplet.' : ''}`, p.fu, Array(kan ? 4 : 3).fill(k), kan ? 'kan' : 'triplet');
        break;
      }
      case 'pair': {
        const k = valuePair(ctx);
        const both = k !== null && k === ctx.seatWind && k === ctx.roundWind;
        push(`${k !== null ? name(k) : 'Value'} pair: +${p.fu}`,
          k !== null && k >= 31 ? 'A pair of dragons adds 2.' : both ? `This wind is both your seat wind and the round wind: ${p.fu} fu with these rules.` : 'A pair of your seat wind or the round wind adds 2.',
          p.fu, k !== null ? [k, k] : [], 'pair');
        break;
      }
      case 'wait': {
        const label = p.detail === 'kanchan' ? 'Middle' : p.detail === 'penchan' ? 'Edge' : 'Single-tile';
        const text = p.detail === 'kanchan' ? 'You were waiting on the tile in the gap of a run.' : p.detail === 'penchan' ? 'You were waiting on the edge of a run (a 1-2 needing 3, or 8-9 needing 7).' : 'You were waiting on one tile to finish your pair.';
        push(`${label} wait: +2`, `${text} Only one kind of tile could finish it, so add 2.`, 2, [ctx.winTile], 'wait');
        break;
      }
      case 'open_pinfu': push('Open hand with no fu: counted as 30', 'An open hand that scored only the starting 20 counts as 30.', 10, [], 'open_no_fu'); break;
      case 'round_up': {
        const before = running;
        push(`Round up: ${before} → ${before + p.fu}`, 'Fu always round up to the next 10.', p.fu, [], 'round_up');
        break;
      }
    }
  }
  return out;
}

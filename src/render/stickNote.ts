import type { RoundResult } from '../engine/round';

/** One line for the result screen about riichi sticks (供託): who collected them, or that they stay
 *  on the table for the next winner. Empty when there are none. `sticksLeft` is the count still on the table. */
export function stickNote(result: RoundResult, names: string[], sticksLeft: number, cost: number): string {
  const taken = 'payments' in result ? result.payments.find(p => p.from === -1) : undefined;
  if (result.type === 'win' && taken) {
    const who = names[taken.to] === 'You' ? 'You also take' : `${names[taken.to]} also takes`;
    return `${who} the riichi sticks on the table: +${taken.amount.toLocaleString('en-US')}.`;
  }
  if (sticksLeft <= 0) return '';
  const pts = (sticksLeft * cost).toLocaleString('en-US');
  return sticksLeft === 1
    ? `1 riichi stick (${pts} points) stays on the table. The next player to win takes it.`
    : `${sticksLeft} riichi sticks (${pts} points) stay on the table. The next player to win takes them all.`;
}

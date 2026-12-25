import type { PlayerView } from '../engine/view';
import { isTerminalOrHonor, termForTile, type Seat, type TileKind } from '../engine/tiles';
import { genbutsuKinds } from './safety';

/** Tap-a-discard reads (design: docs/superpowers/specs/2026-12-25-discard-reads-design.md).
 *  Only what anyone at the table can see, worded as possibilities: the players' real reasons stay in the hand review. */
export interface DiscardRead { title: string; lines: string[]; tile: string }

const name = (k: TileKind) => termForTile(k).english;
const SUITS = ['characters', 'dots', 'bamboo'] as const;
const list = (ks: TileKind[]) => ks.map(name).join(', ');

export function discardReads(view: PlayerView, seat: Seat, index: number): DiscardRead {
  const p = view.players[seat];
  const you = seat === view.seat;
  const ds = p.discards;
  const d = ds[index];
  const out: string[] = [];
  const valueFor = (k: TileKind) => k >= 31 || k === 27 + ((seat - view.dealer + 4) % 4) || k === view.roundWind;

  if (p.riichi !== 'none') {
    const rt = ds.find(x => x.sideways) ?? ds.find(x => x.seq === p.riichiSeq);
    // the tile waiting for answers right now isn't safe yet: the riichi player hasn't passed on it
    const pending = view.awaiting.kind === 'claims' ? view.claimTile : null;
    const seen = pending ? { ...view, players: view.players.map(q => ({ ...q, discards: q.discards.filter(x => x.tile.id !== pending.id) })) } : view;
    const safe = [...genbutsuKinds(seen, seat)].sort((a, b) => a - b);
    out.push(`${rt ? `Riichi on the ${name(rt.tile.kind)}: ` : 'Riichi: '}${you ? 'you are' : 'they are'} ready.${safe.length ? ` Certainly safe against ${you ? 'you' : 'them'}: ${list(safe.slice(0, 6))}${safe.length > 6 ? ' and more' : ''} (thrown already${you ? '' : ', so they can\'t ron on them'}).` : ''}`);
  }

  // every set on the table counts, closed kans included (everyone can see them)
  const open = p.melds.filter(m => m.open);
  const value = p.melds.find(m => m.type !== 'chi' && valueFor(m.kinds[0]));
  const suits = new Set(p.melds.flatMap(m => m.kinds.filter(k => k < 27).map(k => Math.floor(k / 9))));
  const oneSuit = open.length >= 2 && suits.size === 1 && !value;
  if (value) out.push(`${value.open ? 'Called' : 'Made'} a set of ${name(value.kinds[0])}: that's ${you ? 'your' : 'their'} yaku (a value tile), so the rest of the hand could be anything.`);
  else if (oneSuit) out.push(`Called sets all in ${SUITS[[...suits][0]]}: could be going for a one-suit hand (with honors, perhaps).`);
  else if (open.length && view.rules.kuitan && p.melds.every(m => m.kinds.every(k => !isTerminalOrHonor(k)))) out.push(`Calls of simple tiles only: probably going for all-simples (tanyao), so terminals and honors are fairly safe against ${you ? 'you' : 'them'}.`);
  if (open.length >= 2 && p.riichi === 'none' && ds.length >= 9) out.push(`${['', '', 'Two', 'Three', 'Four'][Math.min(4, open.length)]} calls and it's late: ${you ? 'you' : 'they'} may well be ready.`);

  if (p.riichi === 'none') {
    let run = 0;
    for (let i = ds.length - 1; i >= 0 && ds[i].tsumogiri; i--) run++;
    if (run >= 3 && ds.length >= 8) out.push(`The last ${run} discards were tiles ${you ? 'you' : 'they'} had just drawn: the hand had probably settled — ${you ? 'you' : 'they'} may be ready.`);
  }

  // middle tiles (3-7) among the very first discards: players usually throw honors and terminals first
  const early = ds.slice(0, 3).filter(x => { const k = x.tile.kind; return k < 27 && k % 9 >= 2 && k % 9 <= 6; });
  if (early.length >= 3) out.push(`Middle tiles (${list(early.map(x => x.tile.kind).slice(0, 3))}) among the first discards: often a sign of a hand built from outside tiles or honors.`);

  if (ds.length >= 8 && !p.melds.length) {
    const thrown = [0, 1, 2].map(s => ds.filter(x => x.tile.kind < 27 && Math.floor(x.tile.kind / 9) === s).length);
    const missing = [0, 1, 2].filter(s => thrown[s] === 0);
    if (missing.length === 1) out.push(`No ${SUITS[missing[0]]} thrown yet: ${you ? 'you' : 'they'} could be collecting ${SUITS[missing[0]]}.`);
    if (!ds.some(x => x.tile.kind >= 27)) out.push(`No honors thrown yet: ${you ? 'you' : 'they'} might be holding value tiles.`);
  }

  const lines = (out.length ? out.slice(0, 4) : ['Nothing stands out yet.']).map(l => (you && l !== 'Nothing stands out yet.' ? `Others could read: ${l}` : l));
  const tile = !d ? '' : d.sideways ? 'This tile declared riichi.'
    : d.tsumogiri ? `This was the tile ${you ? 'you' : 'they'} had just drawn.`
    : `This tile came from ${you ? 'your' : 'their'} hand, not the tile just drawn.`;
  return { title: you ? 'Your pond' : '', lines, tile };
}

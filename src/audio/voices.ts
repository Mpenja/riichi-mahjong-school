import type { GameEvent } from '../engine/events';
import type { RoundState } from '../engine/round';
import type { Seat } from '../engine/tiles';
import spec from './voiceCast.json';
import sprites from '../../public/voices/sprites.json';

/** Voiced calls and reactions (VOICEVOX voices, recorded by tools/voices/generate.py from voiceCast.json).
 *  This picks which line a moment calls for; VoicePlayer plays it. */
export interface VoiceCue { cast: string; line: string; delayMs: number }
export interface VoiceOptions { reactions: boolean; youVoiced: boolean; rng: () => number }

const SPRITES = sprites as Record<string, Record<string, number[]>>;
const CAST = spec.cast as Record<string, { credit: string; timid?: boolean }>;

/** The line to play for a wanted id: a second take sometimes, and the plain call when a mood wasn't recorded. */
export function resolveLine(cast: string, want: string, rng: () => number): string | null {
  const s = SPRITES[cast];
  if (!s) return null;
  const alt = `${want}~2`;
  if (s[alt] && rng() < 0.5) return alt;
  if (s[want]) return want;
  const plain = want.replace(/-(tense|up|huge)$/, '');
  if (want.endsWith('-huge') && s[`${plain}-up`]) return `${plain}-up`;
  return s[plain] ? (s[`${plain}~2`] && rng() < 0.5 ? `${plain}~2` : plain) : null;
}

/** Lines said together, one after another: in the order wanted, except that reactions (squeaks, groans) wait for the calls,
 *  and each starts only once the one before it has finished. */
export function sequenceCues(cues: VoiceCue[]): VoiceCue[] {
  const reaction = (c: VoiceCue) => /^(eek|ouch|nooo)$/.test(c.line);
  const ordered = [...cues.filter(c => !reaction(c)), ...cues.filter(reaction)];
  let end = 0;
  return ordered.map(c => {
    const at = Math.max(c.delayMs, end);
    end = at + (SPRITES[c.cast]?.[c.line]?.[1] ?? 0.6) * 1000 + 60;
    return { ...c, delayMs: Math.round(at) };
  });
}

/** Credits for the voices in use (VOICEVOX's terms ask for one per character). */
export const voiceCredits = (): string[] => [...new Set(Object.values(CAST).map(c => `VOICEVOX:${c.credit}`))];

const BIG = new Set(['haneman', 'baiman', 'sanbaiman', 'yonbaiman', 'yakuman']);

export function voiceCues(e: GameEvent, s: RoundState, castOf: (seat: Seat) => string | null, o: VoiceOptions): VoiceCue[] {
  const who = (seat: Seat) => (seat === 0 ? (o.youVoiced ? 'you' : null) : castOf(seat));
  const otherRiichi = (seat: Seat) => s.players.some((p, i) => i !== seat && p.riichi !== 'none');
  const cue = (seat: Seat, want: string, delayMs = 0): VoiceCue[] => {
    const cast = who(seat);
    const line = cast ? resolveLine(cast, want, o.rng) : null;
    return cast && line ? [{ cast, line, delayMs }] : [];
  };
  switch (e.type) {
    case 'discard': {
      if (!e.sideways) return [];
      // riichi: tense when chasing someone else's, fired up from last place
      // (scores from before the riichi stick, which may already be down)
      const own = s.scores[e.seat] + (s.players[e.seat].riichi !== 'none' ? s.rules.riichiCost : 0);
      const last = own < Math.min(...s.scores.filter((_, i) => i !== e.seat));
      return cue(e.seat, otherRiichi(e.seat) ? 'riichi-tense' : last ? 'riichi-up' : 'riichi');
    }
    case 'call': return cue(e.seat, otherRiichi(e.seat) ? `${e.call}-tense` : e.call);
    case 'kan': return cue(e.seat, otherRiichi(e.seat) ? 'kan-tense' : 'kan');
    case 'riichi': {
      // a timid player squeaks, now and then
      if (!o.reactions || o.rng() >= 0.5) return [];
      const timid = ([1, 2, 3] as Seat[]).find(x => x !== e.seat && CAST[castOf(x) ?? '']?.timid);
      return timid === undefined ? [] : cue(timid, 'eek', 350);
    }
    case 'win': {
      const r = e.result;
      if (r.type !== 'win') return [];
      const out: VoiceCue[] = [];
      r.wins.forEach((w, i) => {
        const k = w.from === null ? 'tsumo' : 'ron';
        const size = BIG.has(w.score.limit ?? '') ? 'huge' : (w.score.limit === 'mangan' || w.score.han >= 5) ? 'up' : '';
        out.push(...cue(w.seat, size ? `${k}-${size}` : k, i * 750));
      });
      // the player who dealt in groans (a computer player; louder for a big hand)
      const from = r.wins[0].from;
      if (o.reactions && from !== null && from !== 0) {
        const big = r.wins.some(w => w.score.limit !== null);
        if (big || o.rng() < 0.6) out.push(...cue(from, big ? 'nooo' : 'ouch', r.wins.length * 750 + 250));
      }
      return out;
    }
    default: return [];
  }
}

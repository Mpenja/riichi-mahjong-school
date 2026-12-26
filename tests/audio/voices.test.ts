import { voiceCues, resolveLine } from '../../src/audio/voices';
import sprites from '../../public/voices/sprites.json';
import spec from '../../src/audio/voiceCast.json';
import { newGame } from '../../src/engine/game';
import { WRC } from '../../src/engine/rules';
import type { RoundState } from '../../src/engine/round';
import type { GameEvent } from '../../src/engine/events';
import type { Seat } from '../../src/engine/tiles';

const cast = ['you', 'enzo', 'giulia', 'rita'];
const castOf = (s: Seat) => cast[s];
const base = (): RoundState => structuredClone(newGame(WRC, 3, [0, 1, 2, 3].map(s => ({ seat: s as Seat, kind: 'bot' as const, botId: 'enzo' }))).round);
const opts = (o = {}) => ({ reactions: true, youVoiced: true, rng: () => 0.1, ...o });
/** the line without its take number (a second take is picked at random) */
const cues = (...a: Parameters<typeof voiceCues>) => voiceCues(...a).map(c => ({ ...c, line: c.line.replace(/~2$/, '') }));
const t = { id: 1, kind: 5, red: false };
const score = (han: number, limit: string | null) => ({ yaku: [], dora: 0, ura: 0, red: 0, han, fu: 30, fuParts: [], limit, yakumanCount: 0 });

test('every cast member has a sprite with every line the picker can ask for (or a fallback that exists)', () => {
  for (const id of Object.keys(spec.cast)) {
    const s = (sprites as Record<string, Record<string, number[]>>)[id];
    expect(s, id).toBeDefined();
    for (const k of ['pon', 'chi', 'kan', 'riichi', 'tsumo', 'ron']) for (const m of ['', '-tense', '-up', '-huge'])
      expect(s[resolveLine(id, `${k}${m}`, () => 0.5)!], `${id} ${k}${m}`).toBeDefined();
  }
});

test('a riichi declaration says "riichi": tense when chasing someone else\'s riichi, fired up from last place', () => {
  const s = base();
  const e: GameEvent = { type: 'discard', seat: 1, tile: t, sideways: true, tsumogiri: false };
  expect(cues(e, s, castOf, opts())[0]).toMatchObject({ cast: 'enzo', line: 'riichi' });
  s.players[2].riichi = 'riichi';
  expect(cues(e, s, castOf, opts())[0].line).toBe('riichi-tense');
  const s2 = base(); s2.scores = [30000, 12000, 30000, 30000];
  expect(cues(e, s2, castOf, opts())[0].line).toBe('riichi-up');
});

test('calls say their name; a plain discard says nothing', () => {
  const s = base();
  expect(cues({ type: 'call', seat: 3, from: 2, call: 'pon', meld: {} as never }, s, castOf, opts())[0]).toMatchObject({ cast: 'rita', line: 'pon' });
  expect(cues({ type: 'kan', seat: 2, variant: 'closed', kind: 5, meld: {} as never }, s, castOf, opts())[0]).toMatchObject({ cast: 'giulia', line: 'kan' });
  expect(cues({ type: 'discard', seat: 1, tile: t, sideways: false, tsumogiri: false }, s, castOf, opts())).toEqual([]);
});

test('wins: plain, up for mangan, huge for haneman and above; the player who dealt in groans', () => {
  const s = base();
  const win = (han: number, limit: string | null, from: Seat | null) => ({ type: 'win', result: { type: 'win', wins: [{ seat: 3, from, score: score(han, limit), hand: [], winTile: t }], payments: [], doraIndicators: [], uraIndicators: [] } }) as unknown as GameEvent;
  expect(cues(win(2, null, null), s, castOf, opts())[0]).toMatchObject({ cast: 'rita', line: 'tsumo' });
  expect(cues(win(5, 'mangan', 1), s, castOf, opts())[0].line).toBe('ron-up');
  const big = cues(win(7, 'haneman', 1), s, castOf, opts());
  expect(big[0].line).toBe('ron-huge');
  expect(big[1]).toMatchObject({ cast: 'enzo', line: 'nooo' });
  expect(big[1].delayMs).toBeGreaterThan(big[0].delayMs);
  expect(cues(win(7, 'haneman', 1), s, castOf, opts({ reactions: false }))).toHaveLength(1);
});

test('a riichi makes a timid player squeak (sometimes); your own calls use your voice, or none', () => {
  const s = base();
  const squeak = cues({ type: 'riichi', seat: 1, stickPaid: true }, s, castOf, opts());
  expect(squeak).toEqual([expect.objectContaining({ cast: 'giulia', line: 'eek' })]);
  expect(cues({ type: 'riichi', seat: 1, stickPaid: true }, s, castOf, opts({ rng: () => 0.9 }))).toEqual([]);
  const mine: GameEvent = { type: 'call', seat: 0, from: 3, call: 'chi', meld: {} as never };
  expect(cues(mine, s, castOf, opts())[0]).toMatchObject({ cast: 'you', line: 'chi' });
  expect(cues(mine, s, castOf, opts({ youVoiced: false }))).toEqual([]);
});

import { VoicePlayer } from '../../src/audio/sound';
test('the voice player plays a line from its character\'s sprite at the right offset, after its delay, at the voice volume; off means silent', async () => {
  const started: { at: number; offset: number; dur: number; gain: number }[] = [];
  let gainNow = 0;
  const ctx = {
    currentTime: 10, destination: {},
    createGain: () => ({ gain: { set value(v: number) { gainNow = v; } }, connect: () => {} }),
    createBufferSource: () => ({ buffer: null, connect: () => {}, start: (at: number, offset: number, dur: number) => started.push({ at, offset, dur, gain: gainNow }) }),
    decodeAudioData: async () => ({ duration: 20 }),
    resume: () => {},
  } as unknown as AudioContext;
  const fetcher = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }) as unknown as Response;
  const settings = { volume: 0.5, enabled: true };
  const p = new VoicePlayer(() => ctx, settings, fetcher, '/');
  await p.preload(['rita']);
  const [start, dur] = (sprites as Record<string, Record<string, number[]>>).rita['ron-huge'];
  p.play({ cast: 'rita', line: 'ron-huge', delayMs: 500 });
  expect(started).toEqual([{ at: 10.5, offset: start, dur, gain: 0.5 }]);
  settings.enabled = false;
  p.play({ cast: 'rita', line: 'pon', delayMs: 0 });
  expect(started).toHaveLength(1);
});

import { sequenceCues } from '../../src/audio/voices';
test('cues said together never talk over each other: each starts after the one before it ends', () => {
  const S = sprites as Record<string, Record<string, number[]>>;
  const seq = sequenceCues([{ cast: 'enzo', line: 'riichi', delayMs: 0 }, { cast: 'giulia', line: 'eek', delayMs: 350 }, { cast: 'rita', line: 'pon', delayMs: 0 }]);
  for (let i = 1; i < seq.length; i++) expect(seq[i].delayMs).toBeGreaterThanOrEqual(seq[i - 1].delayMs + S[seq[i - 1].cast][seq[i - 1].line][1] * 1000);
  expect(seq.map(c => c.line)).toEqual(['riichi', 'pon', 'eek']);   // the call comes first; the squeak waits
});

test('fired up from last place counts the riichi stick the declarer just put down', () => {
  const s = base();
  s.scores = [25000, 24000, 25500, 25500];          // 25,000 before the stick
  s.players[1].riichi = 'riichi';
  const e: GameEvent = { type: 'discard', seat: 1, tile: t, sideways: true, tsumogiri: false };
  expect(cues(e, s, castOf, opts())[0].line).toBe('riichi');
});

test('the voice player keeps only the voices at the table, and stops retrying a voice that fails to load', async () => {
  let fetches = 0;
  const ctx = { currentTime: 0, destination: {}, createGain: () => ({ gain: {}, connect: () => {} }), createBufferSource: () => ({ connect: () => {}, start: () => {} }), decodeAudioData: async () => { throw new Error('bad'); } } as unknown as AudioContext;
  const p = new VoicePlayer(() => ctx, { volume: 1, enabled: true }, async () => { fetches++; return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) } as unknown as Response; }, '/');
  for (let i = 0; i < 6; i++) { await p.preload(['rita']); p.play({ cast: 'rita', line: 'pon', delayMs: 0 }); await Promise.resolve(); }
  expect(fetches).toBeLessThanOrEqual(2);
  const ok = { ...ctx, decodeAudioData: async () => ({ duration: 9 }) } as unknown as AudioContext;
  const q = new VoicePlayer(() => ok, { volume: 1, enabled: true }, async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }) as unknown as Response, '/');
  await q.preload(['rita', 'enzo']);
  await q.preload(['you', 'enzo']);
  expect(q.loadedVoices().sort()).toEqual(['enzo', 'you']);
});

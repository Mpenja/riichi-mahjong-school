import type { GameEvent } from '../engine/events';

export type Channel = 'sfx' | 'voice' | 'music';   // voice and music arrive in later stages
export type SfxId = 'draw' | 'discard' | 'riichiDiscard' | 'call' | 'reveal' | 'shuffle' | 'dice' | 'wallRise' | 'deadWallSlide' | 'riichiStick' | 'pointSticks';

type ChannelSettings = { volume: number; enabled: boolean };
const KEY = 'riichi-sound';
const DEFAULTS: Record<Channel, ChannelSettings> = { sfx: { volume: 0.8, enabled: true }, voice: { volume: 0.9, enabled: true }, music: { volume: 0.5, enabled: false } };
/** Voice extras kept with the sound settings: short reactions (groans, squeaks), and a voice for your own calls. */
export interface VoiceExtras { reactions: boolean; you: boolean }

export function sfxForEvent(e: GameEvent): SfxId | null {
  switch (e.type) {
    case 'draw': return e.seat === 0 ? 'draw' : null;
    case 'discard': return e.sideways ? 'riichiDiscard' : 'discard';
    case 'call': case 'kan': return 'call';
    case 'riichi': return 'riichiStick';
    case 'win': return 'reveal';
    case 'deal': return 'shuffle';
    case 'doraReveal': return 'draw';
    case 'tableFlip': return 'pointSticks';
    default: return null;
  }
}

/**
 * Plays table sounds. Stage 1 synthesizes them (filtered noise + a short resonant knock), so nothing
 * needs downloading or licensing; recorded clips can later be registered per id with useClip().
 */
export class SoundManager {
  settings: Record<Channel, ChannelSettings>;
  voiceExtras: VoiceExtras = { reactions: true, you: true };
  private ctx: AudioContext | null = null;
  private clips = new Map<SfxId, AudioBuffer>();

  constructor(private makeCtx: () => AudioContext = () => new AudioContext()) {
    let saved: Partial<Record<Channel, ChannelSettings>> = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { /* ignore */ }
    this.settings = { sfx: { ...DEFAULTS.sfx, ...saved.sfx }, voice: { ...DEFAULTS.voice, ...saved.voice }, music: { ...DEFAULTS.music, ...saved.music } };
    const ex = (saved as { voiceExtras?: Partial<VoiceExtras> }).voiceExtras;
    if (ex) this.voiceExtras = { reactions: ex.reactions !== false, you: ex.you !== false };
  }

  private persist() { try { localStorage.setItem(KEY, JSON.stringify({ ...this.settings, voiceExtras: this.voiceExtras })); } catch { /* storage off */ } }
  setVoiceExtras(x: Partial<VoiceExtras>) { this.voiceExtras = { ...this.voiceExtras, ...x }; this.persist(); }
  setVolume(ch: Channel, v: number) { this.settings[ch].volume = Math.max(0, Math.min(1, v)); this.persist(); }
  setEnabled(ch: Channel, on: boolean) { this.settings[ch].enabled = on; this.persist(); }
  useClip(id: SfxId, buf: AudioBuffer) { this.clips.set(id, buf); }

  /** Call from a tap handler: iOS only starts audio after a user gesture. */
  unlock() { this.context()?.resume?.(); }

  /** The one audio context, shared with the voice player. */
  context(): AudioContext | null {
    if (!this.ctx) { try { this.ctx = this.makeCtx(); } catch { return null; } }
    return this.ctx;
  }

  play(id: SfxId): void {
    const s = this.settings.sfx;
    if (!s.enabled || s.volume <= 0) return;
    const ctx = this.context();
    if (!ctx) return;
    const out = ctx.createGain();
    out.gain.value = s.volume;
    out.connect(ctx.destination);
    const clip = this.clips.get(id);
    if (clip) { const src = ctx.createBufferSource(); src.buffer = clip; src.connect(out); src.start(); return; }
    const t = ctx.currentTime;
    const P: Record<SfxId, () => void> = {
      draw: () => this.knock(ctx, out, t, 2600, 0.035, 0.25),
      discard: () => { this.knock(ctx, out, t, 1900, 0.06, 0.7); this.tone(ctx, out, t, 1150, 0.05, 0.12); },
      riichiDiscard: () => { this.knock(ctx, out, t, 1500, 0.09, 1); this.tone(ctx, out, t, 820, 0.08, 0.2); },
      call: () => { this.knock(ctx, out, t, 1700, 0.05, 0.6); this.knock(ctx, out, t + 0.07, 1700, 0.05, 0.5); this.knock(ctx, out, t + 0.14, 1700, 0.05, 0.5); },
      reveal: () => { for (let i = 0; i < 6; i++) this.knock(ctx, out, t + i * 0.045, 2100 + i * 60, 0.04, 0.45); },
      shuffle: () => this.noise(ctx, out, t, 1.1, 500, 0.25),
      dice: () => { for (let i = 0; i < 8; i++) this.knock(ctx, out, t + i * 0.07 + Math.random() * 0.03, 3200, 0.02, 0.3); },
      wallRise: () => { this.noise(ctx, out, t, 0.9, 180, 0.35); this.tone(ctx, out, t + 0.8, 140, 0.18, 0.4); },
      deadWallSlide: () => this.noise(ctx, out, t, 0.25, 900, 0.35),
      riichiStick: () => { this.knock(ctx, out, t, 900, 0.07, 0.9); this.tone(ctx, out, t, 520, 0.12, 0.25); },
      pointSticks: () => { for (let i = 0; i < 4; i++) this.tone(ctx, out, t + i * 0.06, 1400 + i * 90, 0.05, 0.18); },
    };
    P[id]();
  }

  private noiseBuffer(ctx: AudioContext, seconds: number) {
    const n = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const b = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  private knock(ctx: AudioContext, out: AudioNode, t: number, freq: number, len: number, gain: number) {
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, len);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    src.connect(f).connect(g).connect(out);
    src.start(t);
  }
  private tone(ctx: AudioContext, out: AudioNode, t: number, freq: number, len: number, gain: number) {
    const o = ctx.createOscillator();
    o.type = 'sine'; o.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + len + 0.02);
  }
  private noise(ctx: AudioContext, out: AudioNode, t: number, len: number, freq: number, gain: number) {
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, len);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gain, t + len * 0.2);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    src.connect(f).connect(g).connect(out);
    src.start(t);
  }
}

import voiceSprites from '../../public/voices/sprites.json';
import type { VoiceCue } from './voices';

/** Plays voiced lines: one MP3 per character (public/voices/<id>.mp3), each line a slice of it (sprites.json). */
export class VoicePlayer {
  private bufs = new Map<string, AudioBuffer>();
  private loading = new Map<string, Promise<void>>();
  private failures = new Map<string, number>();   // a voice that won't load is tried twice, then left alone
  private ctx: AudioContext | null = null;
  constructor(private makeCtx: () => AudioContext | null, private settings: { volume: number; enabled: boolean },
    private fetcher: (url: string) => Promise<Response> = u => fetch(u), private base = '/') {}

  private context(): AudioContext | null {
    if (!this.ctx) { try { this.ctx = this.makeCtx(); } catch { return null; } }
    return this.ctx;
  }

  /** Fetch and decode these characters' voices (call when a game starts; quietly does nothing offline-without-cache). */
  preload(casts: string[]): Promise<void> {
    const ctx = this.context();
    if (!ctx) return Promise.resolve();
    // only the voices at this table stay decoded (each is a few MB)
    for (const k of [...this.bufs.keys()]) if (!casts.includes(k)) this.bufs.delete(k);
    return this.load(casts);
  }

  private load(casts: string[]): Promise<void> {
    const ctx = this.context();
    if (!ctx) return Promise.resolve();
    return Promise.all(casts.map(c => {
      if (this.bufs.has(c) || !(voiceSprites as Record<string, unknown>)[c] || (this.failures.get(c) ?? 0) >= 2) return undefined;
      let p = this.loading.get(c);
      if (!p) {
        p = this.fetcher(`${this.base}voices/${c}.mp3`).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
          .then(b => ctx.decodeAudioData(b)).then(buf => { this.bufs.set(c, buf); }).catch(() => { this.loading.delete(c); this.failures.set(c, (this.failures.get(c) ?? 0) + 1); });
        this.loading.set(c, p);
      }
      return p;
    })).then(() => undefined);
  }

  loadedVoices(): string[] { return [...this.bufs.keys()]; }
  /** Load this voice if needed (keeping the others), then play: for samples such as the Options volume slider. */
  async sample(cue: VoiceCue): Promise<void> { await this.load([cue.cast]); this.play(cue); }

  play(cue: VoiceCue): void {
    const s = this.settings;
    if (!s.enabled || s.volume <= 0) return;
    const ctx = this.context();
    const buf = this.bufs.get(cue.cast);
    const slice = (voiceSprites as Record<string, Record<string, number[]>>)[cue.cast]?.[cue.line];
    if (!ctx || !buf || !slice) { void this.load([cue.cast]); return; }   // not loaded yet: this one is skipped, the next will play
    const out = ctx.createGain();
    out.gain.value = s.volume;
    out.connect(ctx.destination);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(out);
    src.start(ctx.currentTime + cue.delayMs / 1000, slice[0], slice[1]);
  }
}

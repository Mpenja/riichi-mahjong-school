import type { GameEvent } from '../engine/events';

export type Channel = 'sfx' | 'voice' | 'music';   // voice and music arrive in later stages
export type SfxId = 'draw' | 'discard' | 'riichiDiscard' | 'call' | 'reveal' | 'shuffle' | 'dice' | 'wallRise' | 'deadWallSlide' | 'riichiStick' | 'pointSticks';

type ChannelSettings = { volume: number; enabled: boolean };
const KEY = 'riichi-sound';
const DEFAULTS: Record<Channel, ChannelSettings> = { sfx: { volume: 0.8, enabled: true }, voice: { volume: 0.9, enabled: true }, music: { volume: 0.5, enabled: false } };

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
  private ctx: AudioContext | null = null;
  private clips = new Map<SfxId, AudioBuffer>();

  constructor(private makeCtx: () => AudioContext = () => new AudioContext()) {
    let saved: Partial<Record<Channel, ChannelSettings>> = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { /* ignore */ }
    this.settings = { sfx: { ...DEFAULTS.sfx, ...saved.sfx }, voice: { ...DEFAULTS.voice, ...saved.voice }, music: { ...DEFAULTS.music, ...saved.music } };
  }

  private persist() { try { localStorage.setItem(KEY, JSON.stringify(this.settings)); } catch { /* storage off */ } }
  setVolume(ch: Channel, v: number) { this.settings[ch].volume = Math.max(0, Math.min(1, v)); this.persist(); }
  setEnabled(ch: Channel, on: boolean) { this.settings[ch].enabled = on; this.persist(); }
  useClip(id: SfxId, buf: AudioBuffer) { this.clips.set(id, buf); }

  /** Call from a tap handler: iOS only starts audio after a user gesture. */
  unlock() { this.context()?.resume?.(); }

  private context(): AudioContext | null {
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

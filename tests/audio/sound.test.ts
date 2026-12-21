// @vitest-environment jsdom
import { SoundManager, sfxForEvent } from '../../src/audio/sound';
import type { GameEvent } from '../../src/engine/events';

const tile = { id: 1, kind: 0, red: false };
class FakeCtx {
  static made = 0; currentTime = 0; destination = {}; state = 'running'; sampleRate = 8000;
  constructor() { FakeCtx.made++; }
  createGain() { return { gain: { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} }, connect() { return this; } }; }
  createBuffer(_c: number, n: number) { return { getChannelData: () => new Float32Array(n) }; }
  createBufferSource() { return { buffer: null, connect() { return this; }, start() { FakeCtx.started++; }, stop() {}, playbackRate: { value: 1 } }; }
  createBiquadFilter() { return { type: '', frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, Q: { value: 0 }, connect() { return this; } }; }
  createOscillator() { return { type: '', frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() { return this; }, start() { FakeCtx.started++; }, stop() {} }; }
  resume() { return Promise.resolve(); }
  static started = 0;
}

beforeEach(() => { localStorage.clear(); FakeCtx.started = 0; });

test('events map to sound ids', () => {
  expect(sfxForEvent({ type: 'discard', seat: 0, tile, sideways: true, tsumogiri: false } as GameEvent)).toBe('riichiDiscard');
  expect(sfxForEvent({ type: 'discard', seat: 0, tile, sideways: false, tsumogiri: false } as GameEvent)).toBe('discard');
  expect(sfxForEvent({ type: 'riichi', seat: 1, stickPaid: true })).toBe('riichiStick');
});
test('disabling the effects channel stops playback', () => {
  const s = new SoundManager(() => new FakeCtx() as unknown as AudioContext);
  s.play('discard');
  const n = FakeCtx.started;
  expect(n).toBeGreaterThan(0);
  s.setEnabled('sfx', false);
  s.play('discard');
  expect(FakeCtx.started).toBe(n);
});
test('volume and on/off persist across instances', () => {
  const a = new SoundManager(() => new FakeCtx() as unknown as AudioContext);
  a.setVolume('sfx', 0.3); a.setEnabled('sfx', false);
  const b = new SoundManager(() => new FakeCtx() as unknown as AudioContext);
  expect(b.settings.sfx).toEqual({ volume: 0.3, enabled: false });
});

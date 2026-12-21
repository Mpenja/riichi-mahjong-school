import type { SoundManager } from '../audio/sound';
import { DEFAULT_BACKS } from '../render/tileArt';

export interface AppOptions { backs: { A: string; B: string }; rulesetId: 'wrc' }
const KEY = 'riichi-options';

export function loadOptions(): AppOptions {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { backs: { ...DEFAULT_BACKS, ...o.backs }, rulesetId: 'wrc' };
  } catch { return { backs: { ...DEFAULT_BACKS }, rulesetId: 'wrc' }; }
}
export function saveOptions(o: AppOptions) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* storage off */ } }

/** Options: sound effects, tile back colors, ruleset (WRC only in this stage). */
export function showOptions(o: AppOptions, sound: SoundManager): Promise<AppOptions> {
  const wrap = document.createElement('div');
  wrap.className = 'overlay';
  const s = sound.settings.sfx;
  wrap.innerHTML = `<div class="panel options">
    <h2>Options</h2>
    <label class="opt"><input type="checkbox" id="opt-sfx" ${s.enabled ? 'checked' : ''}> Sound effects</label>
    <label class="opt" for="opt-vol">Volume <input type="range" id="opt-vol" min="0" max="100" step="1" value="${Math.round(s.volume * 100)}"></label>
    <div class="opt">Tile backs (alternate every hand):
      <label>Set A <input type="color" id="opt-a" value="${o.backs.A}"></label>
      <label>Set B <input type="color" id="opt-b" value="${o.backs.B}"></label>
      <button class="btn small" id="opt-reset">Yellow &amp; blue</button></div>
    <label class="opt" for="opt-rules">Rules <select id="opt-rules"><option value="wrc">WRC (World Riichi Championship)</option></select></label>
    <p class="note">More rulesets unlock later on the road.</p>
    <div class="row"><button class="btn" id="opt-done">Done</button></div></div>`;
  document.body.append(wrap);
  const $ = <T extends HTMLElement>(id: string) => wrap.querySelector(`#${id}`) as T;
  $<HTMLInputElement>('opt-sfx').addEventListener('change', e => sound.setEnabled('sfx', (e.target as HTMLInputElement).checked));
  $<HTMLInputElement>('opt-vol').addEventListener('input', e => { sound.setVolume('sfx', Number((e.target as HTMLInputElement).value) / 100); sound.play('discard'); });
  $<HTMLButtonElement>('opt-reset').addEventListener('click', () => { $<HTMLInputElement>('opt-a').value = DEFAULT_BACKS.A; $<HTMLInputElement>('opt-b').value = DEFAULT_BACKS.B; });
  return new Promise(res => {
    $<HTMLButtonElement>('opt-done').addEventListener('click', () => {
      const out: AppOptions = { backs: { A: $<HTMLInputElement>('opt-a').value.toUpperCase(), B: $<HTMLInputElement>('opt-b').value.toUpperCase() }, rulesetId: 'wrc' };
      saveOptions(out);
      wrap.remove();
      res(out);
    });
  });
}

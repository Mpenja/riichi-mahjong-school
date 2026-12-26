import type { SoundManager } from '../audio/sound';
import { voiceCredits } from '../audio/voices';
import { toast } from './menu';
import type { TermId } from '../explain/terms';
import { DEFAULT_BACKS } from '../render/tileArt';
import { CLASSIC, WRC, type Ruleset } from '../engine/rules';
import { HOUSE_DEFAULT, NAME_MAX, OPTIONS_VERSION, RULE_FIELDS, migrateStored, normalizeOptions, type AppOptions, type RulesetId } from './settings';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export type { AppOptions } from './settings';
const KEY = 'riichi-options';

export function loadOptions(): AppOptions {
  try { return normalizeOptions(migrateStored(JSON.parse(localStorage.getItem(KEY) ?? '{}'))); } catch { return normalizeOptions({}); }
}
export function saveOptions(o: AppOptions) { try { localStorage.setItem(KEY, JSON.stringify({ ...o, v: OPTIONS_VERSION })); } catch { /* storage off */ } }

/** Options: your name, sound effects, tile back colors, and the rules for new games. */
export function showOptions(o: AppOptions, sound: SoundManager, extras: { onResetCoach(): Promise<void>; logSummary: string; onVoicePreview?: () => void; onTerm?: (id: TermId) => void; teachingLockedAt?: number | null } = { onResetCoach: async () => {}, logSummary: '' }): Promise<AppOptions> {
  const teachLock = extras.teachingLockedAt ?? null;
  const wrap = document.createElement('div');
  wrap.className = 'overlay';
  const s = sound.settings.sfx, v = sound.settings.voice;
  wrap.innerHTML = `<div class="panel options">
    <h2>Options</h2>
    <label class="opt" for="opt-name">Your name <input type="text" id="opt-name" maxlength="${NAME_MAX}" autocomplete="nickname" value="${esc(o.playerName)}"></label>
    <label class="opt"><input type="checkbox" id="opt-sfx" ${s.enabled ? 'checked' : ''}> Sound effects</label>
    <label class="opt" for="opt-vol">Volume <input type="range" id="opt-vol" min="0" max="100" step="1" value="${Math.round(s.volume * 100)}"></label>
    <label class="opt"><input type="checkbox" id="opt-voice" ${v.enabled ? 'checked' : ''}> Voices</label>
    <label class="opt" for="opt-vvol">Voice volume <input type="range" id="opt-vvol" min="0" max="100" step="1" value="${Math.round(v.volume * 100)}"></label>
    <label class="opt"><input type="checkbox" id="opt-react" ${sound.voiceExtras.reactions ? 'checked' : ''}> Reactions (a groan when someone deals in, a squeak at a riichi)</label>
    <label class="opt"><input type="checkbox" id="opt-you" ${sound.voiceExtras.you ? 'checked' : ''}> A voice for your own calls</label>
    <p class="opt credits">Voices: ${voiceCredits().map(esc).join(', ')}</p>
    <div class="opt">Tile backs (alternate every hand):
      <label>Set A <input type="color" id="opt-a" value="${o.backs.A}"></label>
      <label>Set B <input type="color" id="opt-b" value="${o.backs.B}"></label>
      <button class="btn small" id="opt-reset">Yellow &amp; blue</button></div>
    <div class="opt">Rules <select id="opt-rules">
        <option value="wrc"${o.rulesetId === 'wrc' ? ' selected' : ''}>WRC (World Riichi Championship)</option>
        <option value="classic"${o.rulesetId === 'classic' ? ' selected' : ''}>Classic (red fives)</option>
        <option value="house"${o.rulesetId === 'house' ? ' selected' : ''}>House Rules</option>
        <option value="custom"${o.rulesetId === 'custom' ? ' selected' : ''}>Custom</option>
      </select> <button class="btn small" id="opt-edit">Edit custom rules</button></div>
    <p class="note">Rule changes apply from your next new game. A saved game keeps the rules it started with.</p>
    <h3>Teaching</h3>
    <label class="opt"><input type="checkbox" id="opt-coach" ${o.coach || teachLock !== null ? 'checked' : ''}${teachLock !== null ? ' disabled' : ''}> Coach: stops to explain new moments</label>
    <label class="opt"><input type="checkbox" id="opt-hints" ${o.hints || teachLock !== null ? 'checked' : ''}${teachLock !== null ? ' disabled' : ''}> Hints: how close you are, what's in reach, safe tiles</label>
    <label class="opt">Safe-tile helper <select id="opt-safety">
      <option value="always"${o.safetyHelper === 'always' ? ' selected' : ''}>Always on</option>
      <option value="hints"${o.safetyHelper === 'hints' ? ' selected' : ''}>With hints</option>
      <option value="off"${o.safetyHelper === 'off' ? ' selected' : ''}>Off</option></select></label>
    <p class="note">Marks how risky each of your tiles is while someone is in riichi.</p>
    ${teachLock !== null ? `<p class="note">🔒 Turning these off unlocks at ${teachLock.toLocaleString('en-US')} road points (the safe-tile helper stays on until then).</p>` : ''}
    <label class="opt" for="opt-cards">Term cards <select id="opt-cards">
        <option value="off"${o.termCards === 'off' ? ' selected' : ''}>Off</option>
        <option value="standard"${o.termCards === 'standard' ? ' selected' : ''}>Standard</option>
        <option value="everything"${o.termCards === 'everything' ? ' selected' : ''}>Everything</option>
      </select></label>
    <label class="opt"><input type="checkbox" id="opt-reads" ${o.discardReads ? 'checked' : ''}> Discard reads: tap a discard for what that player's pond suggests</label>
    <h3>Table</h3>
    <label class="opt"><input type="checkbox" id="opt-bubbles" ${o.speechBubbles ? 'checked' : ''}> Speech bubbles: opponents talk when they riichi or win</label>
    <div class="opt"><button class="btn small" id="opt-reset-coach">Reset coach</button> <span class="note">Starts the coach's teaching over.</span></div>
    <p class="note log-summary">${esc(extras.logSummary)}</p>
    <div class="row"><button class="btn" id="opt-done">Done</button></div></div>`;
  document.body.append(wrap);
  const $ = <T extends HTMLElement>(id: string) => wrap.querySelector(`#${id}`) as T;
  const voiceParts = () => { for (const id of ['opt-vvol', 'opt-react', 'opt-you']) $<HTMLInputElement>(id).disabled = !sound.settings.voice.enabled; };
  voiceParts();
  $<HTMLInputElement>('opt-voice').addEventListener('change', e => { sound.setEnabled('voice', (e.target as HTMLInputElement).checked); voiceParts(); });
  $<HTMLInputElement>('opt-vvol').addEventListener('input', e => sound.setVolume('voice', Number((e.target as HTMLInputElement).value) / 100));
  $<HTMLInputElement>('opt-vvol').addEventListener('change', () => extras.onVoicePreview?.());   // a sample at the new volume
  $<HTMLInputElement>('opt-react').addEventListener('change', e => sound.setVoiceExtras({ reactions: (e.target as HTMLInputElement).checked }));
  $<HTMLInputElement>('opt-you').addEventListener('change', e => sound.setVoiceExtras({ you: (e.target as HTMLInputElement).checked }));
  $<HTMLInputElement>('opt-sfx').addEventListener('change', e => sound.setEnabled('sfx', (e.target as HTMLInputElement).checked));
  $<HTMLInputElement>('opt-vol').addEventListener('input', e => { sound.setVolume('sfx', Number((e.target as HTMLInputElement).value) / 100); sound.play('discard'); });
  $<HTMLButtonElement>('opt-reset').addEventListener('click', () => { $<HTMLInputElement>('opt-a').value = DEFAULT_BACKS.A; $<HTMLInputElement>('opt-b').value = DEFAULT_BACKS.B; });
  let custom = o.custom;
  $<HTMLButtonElement>('opt-edit').addEventListener('click', async () => {
    const edited = await showRulesEditor(custom, o.termCards === 'everything' ? extras.onTerm : undefined);
    if (edited) { custom = edited; $<HTMLSelectElement>('opt-rules').value = 'custom'; }
  });
  $<HTMLButtonElement>('opt-reset-coach').addEventListener('click', async () => { await extras.onResetCoach(); toast('Coach reset.'); });
  return new Promise(res => {
    $<HTMLButtonElement>('opt-done').addEventListener('click', () => {
      const out = normalizeOptions({
        backs: { A: $<HTMLInputElement>('opt-a').value.toUpperCase(), B: $<HTMLInputElement>('opt-b').value.toUpperCase() },
        rulesetId: $<HTMLSelectElement>('opt-rules').value as RulesetId, custom, playerName: $<HTMLInputElement>('opt-name').value,
        coach: teachLock !== null ? o.coach : $<HTMLInputElement>('opt-coach').checked, hints: teachLock !== null ? o.hints : $<HTMLInputElement>('opt-hints').checked, termCards: $<HTMLSelectElement>('opt-cards').value,
        speechBubbles: $<HTMLInputElement>('opt-bubbles').checked, discardReads: $<HTMLInputElement>('opt-reads').checked,
        safetyHelper: $<HTMLSelectElement>('opt-safety').value as AppOptions['safetyHelper'],
      });
      saveOptions(out);
      wrap.remove();
      res(out);
    });
  });
}

/** Every rule, grouped, each with a line saying what it does. Resolves with the new rules, or null on Cancel. */
/** Rules that have a term card, for the ⓘ beside them (Everything level). */
const RULE_TERM: Record<string, TermId> = {
  rounds: 'hanchan', uma: 'uma', oka: 'oka', agariYame: 'agari_yame', red_m: 'aka_dora', red_p: 'aka_dora', red_s: 'aka_dora',
  uraDora: 'ura_dora', kanDora: 'kan', kanDoraTiming: 'kan', kuitan: 'tanyao', renhou: 'renhou', kazoe: 'yakuman',
  kiriageMangan: 'mangan', doubleWindPairFu: 'fu', multipleRon: 'ron', abortiveDraws: 'tochuu_ryuukyoku',
  riichiMinWallTiles: 'riichi', riichiCost: 'riichi_stick', honbaRon: 'honba', notenPenaltyTotal: 'noten_bappu',
};

export function showRulesEditor(start: Ruleset, onTerm?: (id: TermId) => void): Promise<Ruleset | null> {
  const wrap = document.createElement('div');
  wrap.className = 'overlay rules-editor';
  let rules = { ...start, redFives: { ...start.redFives } };
  const draw = () => {
    const groups = [...new Set(RULE_FIELDS.map(f => f.group))];
    wrap.innerHTML = `<div class="panel rules-panel">
      <h2>Custom rules</h2>
      <div class="row start-from">Start from: <button class="btn small" data-from="house">House Rules</button><button class="btn small" data-from="wrc">WRC</button><button class="btn small" data-from="classic">Classic</button></div>
      ${groups.map(g => `<section><h3>${esc(g)}</h3>${RULE_FIELDS.filter(f => f.group === g).map(f => {
        const cur = f.get(rules);
        const opts = f.choices.some(c => c.value === cur) ? f.choices : [...f.choices, { value: cur, label: cur }];
        const fixed = opts.length === 1;
        return `<div class="rule"><label for="rule-${f.key}">${esc(f.label)}${onTerm && RULE_TERM[f.key] ? ` <button class="info" data-term="${RULE_TERM[f.key]}" aria-label="What is this?">ⓘ</button>` : ''}</label>${fixed
          ? `<span class="fixed">${esc(opts[0].label)}</span>`
          : `<select id="rule-${f.key}" data-key="${f.key}">${opts.map(c => `<option value="${esc(c.value)}"${c.value === cur ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}</select>`}
          <p>${esc(f.help)}</p></div>`;
      }).join('')}</section>`).join('')}
      <div class="row"><button class="btn" id="rules-save">Save</button><button class="btn ghost" id="rules-cancel">Cancel</button></div></div>`;
    wrap.querySelectorAll<HTMLSelectElement>('select[data-key]').forEach(sel => sel.addEventListener('change', () => {
      const f = RULE_FIELDS.find(x => x.key === sel.dataset.key)!;
      rules = f.set(rules, sel.value);
    }));
    wrap.querySelectorAll<HTMLButtonElement>('button.info').forEach(b => b.addEventListener('click', e => { e.preventDefault(); onTerm?.(b.dataset.term as TermId); }));
    wrap.querySelectorAll<HTMLButtonElement>('[data-from]').forEach(b => b.addEventListener('click', () => {
      const base = b.dataset.from === 'classic' ? CLASSIC : b.dataset.from === 'house' ? HOUSE_DEFAULT : WRC;
      rules = { ...base, redFives: { ...base.redFives }, id: 'custom', name: 'Custom' };
      const top = wrap.querySelector('.rules-panel')!.scrollTop;
      draw();
      wrap.querySelector('.rules-panel')!.scrollTop = top;
    }));
  };
  draw();
  document.body.append(wrap);
  return new Promise(res => {
    wrap.addEventListener('click', e => {
      const id = (e.target as HTMLElement).id;
      if (id === 'rules-save') { wrap.remove(); res({ ...rules, id: 'custom', name: 'Custom' }); }
      if (id === 'rules-cancel') { wrap.remove(); res(null); }
    });
  });
}

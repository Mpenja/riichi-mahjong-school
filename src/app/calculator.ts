import { calculate } from '../calc/answer';
import { fuSteps } from '../calc/fuSteps';
import {
  addCalled, addIndicator, addRedToSet, addTile, allowed, defaultSituation, emptyHand, handReady, maxIndicators, removeCalled, removeConcealed,
  removeIndicator, removeWin, setKinds, setSituation, slotCount, copiesLeft, redsLeft,
  type CalcHand, type CalcSituation, type CalledSet,
} from '../calc/model';
import type { Ruleset } from '../engine/rules';
import { EAST, NORTH, SOUTH, WEST, doraFromIndicator, termForTile, type TileKind } from '../engine/tiles';
import { GLOSSARY } from '../explain/glossary';
import type { TermId } from '../explain/terms';
import { showFuWalk } from '../render/fuWalk';
import { svgDataUri, tileFaceSvg } from '../render/tileArt';
import { showScoring } from './scoringScreen';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const n = (x: number) => x.toLocaleString('en-US');
const img = (k: TileKind, red = false) => `<img alt="${esc(termForTile(k).english)}${red ? ' (red)' : ''}" src="${svgDataUri(tileFaceSvg(k, red))}">`;
const WINDS: [TileKind, string][] = [[EAST, '東 East'], [SOUTH, '南 South'], [WEST, '西 West'], [NORTH, '北 North']];
const LIMIT_TERM: Record<string, TermId> = { mangan: 'mangan', haneman: 'haneman', baiman: 'baiman', sanbaiman: 'sanbaiman', yonbaiman: 'yonbaiman', yakuman: 'yakuman' };
const SET_LABEL: Record<CalledSet['type'], string> = { chi: 'Chi', pon: 'Pon', kan: 'Open kan', ankan: 'Closed kan' };

type Picking = null | { kind: 'set'; type: CalledSet['type'] } | { kind: 'dora' | 'ura' };

/** The score calculator: build the hand, set the situation, read the answer. Nothing is saved after it closes. */
export function showCalculator(rules: Ruleset, onTerm: (id: TermId) => void): Promise<void> {
  const wrap = document.createElement('div');
  wrap.className = 'overlay calc-overlay';
  let hand: CalcHand = emptyHand(), sit: CalcSituation = defaultSituation();
  let step: 1 | 2 | 3 = 1, picking: Picking = null, choosingSet = false, message = '';

  const palette = () => {
    const suit = (start: number, s: 'm' | 'p' | 's') => {
      const reds = rules.redFives[s] > 0
        ? `<button data-kind="${start + 4}" data-red="1" ${copiesLeft(hand, start + 4) < 1 || redsLeft(hand, s, rules) < 1 ? 'disabled' : ''} aria-label="Red 5">${img(start + 4, true)}</button>` : '';
      return `<div class="pal-row">${Array.from({ length: 9 }, (_, i) => start + i).map(k => `<button data-kind="${k}" ${copiesLeft(hand, k) < 1 ? 'disabled' : ''}>${img(k)}</button>`).join('')}${reds}</div>`;
    };
    return `<div class="palette">${suit(0, 'm')}${suit(9, 'p')}${suit(18, 's')}<div class="pal-row">${[27, 28, 29, 30, 31, 32, 33].map(k => `<button data-kind="${k}" ${copiesLeft(hand, k) < 1 ? 'disabled' : ''}>${img(k)}</button>`).join('')}</div></div>`;
  };

  const handRow = () => {
    const slots = Array.from({ length: slotCount(hand) }, (_, i) => hand.concealed[i]
      ? `<button class="slot" data-remove="${i}" aria-label="Remove">${img(hand.concealed[i].kind, hand.concealed[i].red)}</button>` : '<span class="slot empty"></span>').join('');
    const win = hand.win ? `<button class="slot win" data-remove-win aria-label="Remove winning tile">${img(hand.win.kind, hand.win.red)}</button>` : '<span class="slot empty win"></span>';
    const called = hand.called.map((c, i) => {
      let reds = c.red;
      const tiles = setKinds(c).map(k => img(k, k < 27 && k % 9 === 4 && reds-- > 0)).join('');
      const canRed = addRedToSet(hand, i, rules) !== hand;
      return `<span class="called-set"><button class="called" data-remove-called="${i}" aria-label="Remove ${SET_LABEL[c.type]}">${tiles}<small>${SET_LABEL[c.type]}</small></button>${canRed ? `<button class="btn small ghost red-add" data-add-red="${i}" aria-label="Make one five red">+赤</button>` : ''}</span>`;
    }).join('');
    return `<div class="calc-hand"><div class="slots">${slots}</div><div class="win-wrap"><small>Winning tile</small>${win}</div>${called ? `<div class="called-wrap">${called}</div>` : ''}</div>`;
  };

  const step1 = () => `${handRow()}
    ${choosingSet ? `<div class="calc-choose">Which called set? ${(['chi', 'pon', 'kan', 'ankan'] as const).map(t => `<button class="btn small" data-set="${t}">${SET_LABEL[t]}</button>`).join('')}<button class="btn small ghost" data-cancel>Cancel</button></div>` : ''}
    ${picking?.kind === 'set' ? `<div class="calc-choose">Tap the tile for the ${SET_LABEL[picking.type].toLowerCase()}${picking.type === 'chi' ? ' (its lowest tile)' : ''}. <button class="btn small ghost" data-cancel>Cancel</button></div>` : ''}
    ${palette()}
    <div class="calc-foot"><span class="calc-msg" aria-live="polite">${esc(message)}</span>
      <button class="btn small ghost" data-called>Called set</button><button class="btn small ghost" data-clear>Clear</button>
      <button class="btn small" data-next ${handReady(hand) ? '' : 'disabled'}>Next →</button></div>`;

  const seg = (attr: string, value: string, opts: [string, string][], dis: (v: string) => boolean = () => false) =>
    `<div class="yl-toggle">${opts.map(([v, label]) => `<button class="${v === value ? 'on' : ''}" data-${attr}="${v}" ${dis(v) ? 'disabled' : ''}>${label}</button>`).join('')}</div>`;
  const toggle = (key: keyof CalcSituation, label: string, ok: boolean) =>
    `<label class="calc-check${ok ? '' : ' off'}"><input type="checkbox" data-flag="${key}" ${sit[key] ? 'checked' : ''} ${ok ? '' : 'disabled'}> ${label}</label>`;
  const stepper = (key: 'honba' | 'sticks', label: string) =>
    `<div class="calc-stepper" data-stepper="${key}"><span>${label}</span><button class="btn small ghost" data-dec="${key}" aria-label="Fewer">−</button><span class="val">${sit[key]}</span><button class="btn small ghost" data-inc="${key}" aria-label="More">+</button></div>`;
  const indicators = (which: 'dora' | 'ura', label: string) => {
    const list = hand[which];
    const gives = list.map(t => termForTile(doraFromIndicator(t.kind)).english).join(', ');
    return `<div class="calc-ind"><span>${label}</span>${list.map((t, i) => `<button class="slot" data-remove-ind="${which}:${i}" aria-label="Remove">${img(t.kind, t.red)}</button>`).join('')}
      ${list.length < maxIndicators(hand, rules) ? `<button class="btn small ghost" data-pick="${which}">+ Add</button>` : ''}${gives ? `<small>Dora: ${esc(gives)}</small>` : ''}</div>`;
  };

  const step2 = () => {
    const a = allowed(hand, sit, rules);
    const first = sit.seatWind === EAST ? 'tenhou' : 'chiihou';
    return `${picking && picking.kind !== 'set' ? `<div class="calc-choose">Tap the ${picking.kind === 'dora' ? 'dora' : 'ura dora'} indicator tile. <button class="btn small ghost" data-cancel>Cancel</button></div>${palette()}` : `<div class="calc-sit">
      <div class="calc-field"><span>Won by</span>${seg('tsumo', sit.byTsumo ? '1' : '0', [['0', 'Ron (discard)'], ['1', 'Tsumo (own draw)']])}</div>
      <div class="calc-field"><span>Seat wind</span>${seg('seat', String(sit.seatWind), WINDS.map(([k, l]) => [String(k), l]))}</div>
      <div class="calc-field"><span>Round wind</span>${seg('round', String(sit.roundWind), WINDS.map(([k, l]) => [String(k), l]))}</div>
      <div class="calc-field"><span>Riichi</span>${seg('riichi', sit.riichi, [['none', 'None'], ['riichi', 'Riichi'], ['double', 'Double']], v => v !== 'none' && !a.riichi)}</div>
      <div class="calc-field calc-flags">${toggle('ippatsu', 'Ippatsu', a.ippatsu)}${toggle('lastTile', sit.byTsumo ? 'Last tile drawn' : 'Last discard', a.lastTile)}${toggle('rinshan', 'After a kan', a.rinshan)}${toggle('chankan', 'Robbing a kan', a.chankan)}</div>
      <details class="calc-more"><summary>More</summary>${toggle(first, sit.seatWind === EAST ? 'Dealer\'s first-draw win' : 'First-draw win', a[first])}${rules.renhou !== 'off' ? toggle('renhou', 'Win on a first-turn discard', a.renhou) : ''}</details>
      ${indicators('dora', 'Dora indicators')}${a.ura ? indicators('ura', 'Ura dora indicators') : ''}
      <div class="calc-field">${stepper('honba', 'Honba')}${stepper('sticks', 'Riichi sticks on the table (yours included)')}</div>
    </div>`}
    <div class="calc-foot"><span class="calc-msg">${esc(message)}</span><button class="btn small ghost" data-back>← Back</button><button class="btn small" data-next>See the score →</button></div>`;
  };

  const yakuLine = (id: TermId, value: string) => {
    const t = GLOSSARY[id];
    return `<button class="yaku-line" data-term="${id}"><span class="kanji">${esc(t.kanji)}</span> <span>${esc(t.romaji)} · ${esc(t.english)}</span><span class="val">${esc(value)}</span></button>`;
  };
  const step3 = () => {
    const a = calculate(hand, sit, rules);
    let body: string;
    if (a.kind !== 'score') body = `<p class="calc-problem">${esc(a.message)}</p>${a.kind === 'noYaku' ? '<button class="btn small ghost" data-term="yaku_nashi">What does that mean?</button>' : ''}`;
    else {
      const s = a.score;
      const lines = s.yaku.map(y => yakuLine(y.id, y.yakuman ? (y.yakuman > 1 ? 'Double yakuman' : 'Yakuman') : `${y.han} han`)).join('')
        + (s.dora ? yakuLine('dora', `${s.dora} han`) : '') + (s.ura ? yakuLine('ura_dora', `${s.ura} han`) : '')
        + (s.red ? `<div class="yaku-line"><span class="kanji">赤</span> <span>Aka · Red fives</span><span class="val">${s.red} han</span></div>` : '');
      const total = s.yakumanCount ? (s.yakumanCount > 1 ? 'Double yakuman' : 'Yakuman') : `${s.han} han ${s.fu} fu`;
      body = `<div class="lines">${lines}</div>
        <div class="total">${total}${s.limit && s.limit !== 'yakuman' ? ` · ${yakuLine(LIMIT_TERM[s.limit], '')}` : ''}</div>
        ${s.limit && s.limit !== 'yakuman' ? '<p class="note">Fu doesn\'t change this result.</p>' : ''}
        ${a.bestReading ? '<p class="note">This hand can be read more than one way; it\'s scored the best way.</p>' : ''}
        <div class="calc-pay">${a.lines.map(l => `<p>${esc(l)}</p>`).join('')}<p class="calc-total">You collect ${n(a.total)} in all.</p></div>
        ${s.yakumanCount ? '' : '<button class="btn small" data-show-how>Show me how (fu)</button>'}`;
    }
    return `<div class="calc-answer">${body}</div>
      <div class="calc-foot"><span class="calc-msg"></span><button class="btn small ghost" data-back>← Back</button><button class="btn small ghost" data-restart>New hand</button></div>`;
  };

  const draw = () => {
    const body = wrap.querySelector('.calc-body');
    const top = body?.scrollTop ?? 0;
    wrap.innerHTML = `<div class="panel calc">
      <div class="calc-head"><h2>Calculator</h2><ol class="calc-steps">${['Hand', 'Situation', 'Score'].map((l, i) => `<li class="${step === i + 1 ? 'on' : ''}">${l}</li>`).join('')}</ol>
        <span class="note">Rules: ${esc(rules.name)}</span><button class="btn small" data-close>Close</button></div>
      <div class="calc-body">${step === 1 ? step1() : step === 2 ? step2() : step3()}</div></div>`;
    if (body) wrap.querySelector('.calc-body')!.scrollTop = top;
  };
  const change = (c: Partial<CalcSituation>) => { const r = setSituation(hand, sit, c, rules); hand = r.hand; sit = r.sit; };

  draw();
  document.body.append(wrap);
  return new Promise(res => {
    wrap.addEventListener('change', e => {
      const el = e.target as HTMLInputElement;
      if (el.dataset.flag) { change({ [el.dataset.flag]: el.checked } as Partial<CalcSituation>); draw(); }
    });
    wrap.addEventListener('click', e => {
      const el = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!el || el.disabled) return;
      const d = el.dataset;
      message = '';
      if (d.close !== undefined) { wrap.remove(); res(); return; }
      if (d.term) { onTerm(d.term as TermId); return; }
      if (d.kind !== undefined) {
        const tile = { kind: Number(d.kind), red: d.red === '1' };
        if (picking?.kind === 'set') {
          const r = addCalled(hand, { type: picking.type, first: tile.kind, red: tile.red ? 1 : 0 }, rules);
          if (typeof r === 'string') message = r; else { hand = r; picking = null; }
        } else if (picking) { hand = addIndicator(hand, picking.kind, tile, rules); picking = null; }
        else {
          const before = hand;
          hand = addTile(hand, tile, rules);
          if (hand === before) message = handReady(hand) ? 'The hand is full. Tap a tile in it to take it out.' : 'No more of that tile.';
        }
      }
      else if (d.remove !== undefined) hand = removeConcealed(hand, Number(d.remove));
      else if (d.removeWin !== undefined) hand = removeWin(hand);
      else if (d.addRed !== undefined) hand = addRedToSet(hand, Number(d.addRed), rules);
      else if (d.removeCalled !== undefined) hand = removeCalled(hand, Number(d.removeCalled), rules);
      else if (d.removeInd) { const [w, i] = d.removeInd.split(':'); hand = removeIndicator(hand, w as 'dora' | 'ura', Number(i)); }
      else if (d.called !== undefined) { choosingSet = true; picking = null; }
      else if (d.set) { choosingSet = false; picking = { kind: 'set', type: d.set as CalledSet['type'] }; }
      else if (d.pick) picking = { kind: d.pick as 'dora' | 'ura' };
      else if (d.cancel !== undefined) { choosingSet = false; picking = null; }
      else if (d.clear !== undefined) { hand = emptyHand(); sit = defaultSituation(); }
      else if (d.restart !== undefined) { hand = emptyHand(); sit = defaultSituation(); step = 1; }
      else if (d.next !== undefined) { picking = null; choosingSet = false; step = step === 1 ? 2 : 3; if (step === 2) change({}); }
      else if (d.back !== undefined) { picking = null; step = step === 3 ? 2 : 1; }
      else if (d.tsumo !== undefined) change({ byTsumo: d.tsumo === '1' });
      else if (d.seat !== undefined) change({ seatWind: Number(d.seat) });
      else if (d.round !== undefined) change({ roundWind: Number(d.round) });
      else if (d.riichi) change({ riichi: d.riichi as CalcSituation['riichi'] });
      else if (d.inc) change({ [d.inc]: sit[d.inc as 'honba' | 'sticks'] + 1 });
      else if (d.dec) change({ [d.dec]: sit[d.dec as 'honba' | 'sticks'] - 1 });
      else if (d.showHow !== undefined) {
        const a = calculate(hand, sit, rules);
        if (a.kind === 'score') void showFuWalk(fuSteps(a.score, a.ctx), () => void showScoring(rules, onTerm, 'fu'));
        return;
      }
      else return;
      draw();
    });
  });
}

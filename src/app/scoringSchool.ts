import { fuSteps } from '../calc/fuSteps';
import { calledSetHtml } from '../render/calledSet';
import type { Ruleset } from '../engine/rules';
import { EAST, NORTH, SOUTH, WEST, termForTile, type TileKind } from '../engine/tiles';
import { GLOSSARY } from '../explain/glossary';
import type { TermId } from '../explain/terms';
import { loadSchoolProgress, saveSchoolProgress } from '../persist/schoolProgress';
import { showFuWalk } from '../render/fuWalk';
import { svgDataUri, tileFaceSvg } from '../render/tileArt';
import { buildExerciseSafe, type Exercise } from '../school/builder';
import { choicesFor, feedback, questionsFor, FU_SKIP_LINE, READING_LINE, type Choices, type Question } from '../school/choices';
import {
  TIERS, TIER_TITLE, TRACK_TITLE, isUnlocked, nextLevel, recordRound, tierOf, trackOf, unlockHint,
  type LevelKey, type SchoolProgress, type Track,
} from '../school/levels';
import { showScoring } from './scoringScreen';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const img = (k: TileKind, red = false) => `<img alt="${esc(termForTile(k).english)}${red ? ' (red)' : ''}" src="${svgDataUri(tileFaceSvg(k, red))}">`;
const WIND: Record<number, string> = { [EAST]: 'East', [SOUTH]: 'South', [WEST]: 'West', [NORTH]: 'North' };
const QUESTION: Record<Question, string> = { han: 'How many han?', fu: 'How many fu?', points: 'How many points?' };
const ROUND = 10;

/** An exercise's hand and situation, as Scoring school and the daily puzzle show it. */
export function exerciseHandHtml(ex: Exercise): string {
  const h = ex.hand;
  const called = h.called.map(c => calledSetHtml(c)).join('');
  const s = ex.sit;
  const ind = (label: string, list: { kind: TileKind; red: boolean }[]) => list.length ? `<span class="sit-ind">${label} ${list.map(t => img(t.kind, t.red)).join('')}</span>` : '';
  const sit = [s.byTsumo ? 'Tsumo' : 'Ron', `${WIND[s.seatWind]} seat${s.seatWind === EAST ? ' (dealer)' : ''}`, `${WIND[s.roundWind]} round`,
    ...(s.riichi !== 'none' ? ['Riichi'] : []), ...(s.honba ? [`${s.honba} honba`] : [])].join(' · ');
  return `<div class="sq-hand"><div class="tiles">${h.concealed.map(t => img(t.kind, t.red)).join('')}</div>
      <div class="win"><small>Won on</small>${h.win ? img(h.win.kind, h.win.red) : ''}</div>${called ? `<div class="calls">${called}</div>` : ''}</div>
    <div class="sq-sit">${esc(sit)} ${ind('Dora indicator', h.dora)} ${ind('Ura indicator', h.ura)}</div>`;
}

/** The yaku and dora behind a score, as tappable chips. */
export function exerciseChips(ex: Exercise): string {
  const s = ex.answer.score;
  return s.yaku.map(y => `<button class="term-chip" data-term="${y.id}">${esc(GLOSSARY[y.id].romaji)} ${y.han}</button>`).join('')
    + [s.dora ? `Dora ${s.dora}` : '', s.ura ? `Ura dora ${s.ura}` : '', s.red ? `Red fives ${s.red}` : ''].filter(Boolean).map(x => `<span class="term-chip plain">${x}</span>`).join('');
}

const levelName = (k: LevelKey) => `${TRACK_TITLE[trackOf(k)]} ${tierOf(k) === 'mix' ? 'Mixed bag' : `level ${tierOf(k)}`}`;

interface Round {
  key: LevelKey; base: number; hand: number; ex: Exercise; questions: Question[]; q: number;
  choices: Choices; picked: number | null; handWrong: boolean; correct: number;
}

/** The Scoring school: pick a level, play rounds of ten hands, earn unlocks and gold stars. */
export function showScoringSchool(rules: Ruleset, onTerm: (id: TermId) => void): Promise<SchoolProgress> {
  const wrap = document.createElement('div');
  wrap.className = 'overlay school-overlay';
  let progress: SchoolProgress = { passed: [], stars: [] };
  let round: Round | null = null;
  let message = '';
  let end: { correct: number; star: boolean; unlocked: LevelKey[]; key: LevelKey } | null = null;

  const BUILD_FAILED = 'Couldn\'t make that hand. Tap the level to try again.';
  const startHand = (r: Omit<Round, 'ex' | 'questions' | 'q' | 'choices' | 'picked' | 'handWrong'>): Round | null => {
    const ex = buildExerciseSafe(tierOf(r.key), rules, r.base + r.hand * 101);
    if (!ex) { message = BUILD_FAILED; return null; }
    const questions = questionsFor(ex, trackOf(r.key));
    return { ...r, ex, questions, q: 0, choices: choicesFor(ex, questions[0], r.base + r.hand * 7), picked: null, handWrong: false };
  };

  const listHtml = () => {
    const next = nextLevel(progress);
    const col = (track: Track) => `<div class="sl-col"><h3>${TRACK_TITLE[track]}${track === 'step' ? ' <small>han → fu → points</small>' : ''}</h3>${TIERS.map(t => {
      const k = `${track}:${t}` as LevelKey;
      const open = isUnlocked(progress, k), starred = progress.stars.includes(k), passed = progress.passed.includes(k);
      const mark = starred ? '★' : passed ? '✓' : !open ? '🔒' : k === next ? '▶ next' : '';
      return `<button class="sl-row${open ? '' : ' locked'}${k === next ? ' next' : ''}" data-level="${k}"><span class="sl-n">${t === 'mix' ? 'Mix' : t}</span><span class="sl-t">${esc(TIER_TITLE[t])}</span><span class="sl-mark">${mark}</span></button>`;
    }).join('')}</div>`;
    return `<div class="school-head"><h2>Scoring school</h2><span class="star-count">★ ${progress.stars.length} of 10</span><button class="btn small" data-close>Close</button></div>
      <p class="note">Rules: ${esc(rules.name)}. Score 8 of 10 to open the next level; 10 of 10 earns a gold star.</p>
      <p class="school-msg" aria-live="polite">${esc(message)}</p>
      <div class="sl-cols">${col('step')}${col('points')}</div>`;
  };

  const hanLines = (ex: Exercise) => exerciseChips(ex) + feedback(ex, 'han').filter(l => / han in all\.$/.test(l) || l === READING_LINE).map(l => `<p>${esc(l)}</p>`).join('');

  const exerciseHtml = (r: Round) => {
    const q = r.questions[r.q], answered = r.picked !== null, right = r.picked === r.choices.right;
    const lastQ = r.q === r.questions.length - 1;
    let fb = '';
    if (answered) {
      const verdict = `<p class="verdict ${right ? 'ok' : 'no'}">${right ? '✓ Right' : `✗ It's ${esc(r.choices.options[r.choices.right])}`}</p>`;
      if (trackOf(r.key) === 'points') {
        const sc = r.ex.answer.score;
        const count = `${sc.han} han${sc.han < 5 ? `, ${sc.fu} fu` : ''}.`;
        fb = verdict + exerciseChips(r.ex) + `<p>${esc([count, ...feedback(r.ex, 'points')].join(' '))}</p>`;
      } else if (q === 'han') {
        fb = verdict + hanLines(r.ex) + (r.questions.includes('fu') ? '' : `<p class="note">${esc(FU_SKIP_LINE)}</p>`);
      } else fb = verdict + feedback(r.ex, q).map(l => `<p>${esc(l)}</p>`).join('');
      fb = `<div class="sq-feedback">${fb}</div>`;
    }
    const how = answered && (q === 'fu' || trackOf(r.key) === 'points') && !r.ex.answer.score.yakumanCount ? '<button class="btn small ghost" data-show-how>Show me how</button>' : '';
    const nextLabel = !lastQ ? 'Next question' : r.hand < ROUND - 1 ? 'Next hand' : 'See results';
    return `<div class="school-head sq-head"><button class="btn small ghost" data-back>← Levels</button>
        <span>${esc(levelName(r.key))} · Hand ${r.hand + 1} of ${ROUND}</span><span class="sq-score">${r.correct} right</span></div>
      ${exerciseHandHtml(r.ex)}
      <div class="sq-q">${QUESTION[q]}</div>
      <div class="choices">${r.choices.options.map((o, i) => `<button class="btn${answered && i === r.choices.right ? ' right' : ''}${answered && i === r.picked && !right ? ' wrong' : ''}" data-pick="${i}"${i === r.choices.right ? ' data-ok="1"' : ''} ${answered ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>
      ${fb}
      ${answered ? `<div class="sq-foot">${how}<button class="btn small" data-next>${nextLabel}</button></div>` : ''}`;
  };

  const endHtml = () => {
    const e = end!;
    return `<div class="school-end"><h2>${e.correct} of ${ROUND} right.</h2>
      ${e.star ? '<p class="gold">★ Gold star!</p>' : e.correct === ROUND ? '<p class="gold">★ Perfect round!</p><p>You already have this level\'s gold star.</p>' : ''}
      ${e.unlocked.length ? `<p>Unlocked: ${e.unlocked.map(k => esc(levelName(k))).join(', ')}.</p>` : e.correct < 8 ? '<p>Score 8 or more to open the next level.</p>' : ''}
      <div class="row"><button class="btn" data-again>Play again</button><button class="btn ghost" data-levels>Back to levels</button></div></div>`;
  };

  const draw = () => {
    wrap.innerHTML = `<div class="panel school">${end ? endHtml() : round ? exerciseHtml(round) : listHtml()}</div>`;
  };
  const begin = (key: LevelKey) => {
    end = null; message = '';
    round = startHand({ key, base: Date.now() % 1_000_000_000, hand: 0, correct: 0 });   // null: back to the list with a message
  };

  return loadSchoolProgress().then(p => {
    progress = p;
    draw();
    document.body.append(wrap);
    return new Promise<SchoolProgress>(res => {
      wrap.addEventListener('click', e => {
        const el = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
        if (!el || el.disabled) return;
        const d = el.dataset;
        if (d.close !== undefined) { wrap.remove(); res(progress); return; }
        if (d.term) { onTerm(d.term as TermId); return; }
        if (d.showHow !== undefined && round) {
          void showFuWalk(fuSteps(round.ex.answer.score, round.ex.answer.ctx), () => void showScoring(rules, onTerm, 'fu'));
          return;
        }
        if (d.level) {
          const key = d.level as LevelKey;
          if (!isUnlocked(progress, key)) message = unlockHint(key); else begin(key);
        } else if (d.back !== undefined || d.levels !== undefined) { round = null; end = null; }
        else if (d.again !== undefined && end) begin(end.key);
        else if (d.pick !== undefined && round && round.picked === null) {
          round.picked = Number(d.pick);
          if (round.picked !== round.choices.right) round.handWrong = true;
        } else if (d.next !== undefined && round) {
          const r = round;
          if (r.q < r.questions.length - 1) {
            r.q += 1; r.picked = null;
            r.choices = choicesFor(r.ex, r.questions[r.q], r.base + r.hand * 7 + r.q);
          } else {
            const correct = r.correct + (r.handWrong ? 0 : 1);
            if (r.hand < ROUND - 1) round = startHand({ key: r.key, base: r.base, hand: r.hand + 1, correct });
            else {
              const result = recordRound(progress, r.key, correct);
              progress = result.progress;
              void saveSchoolProgress(progress);
              end = { correct, star: result.star, unlocked: result.newlyUnlocked, key: r.key };
              round = null;
            }
          }
        } else return;
        draw();
      });
    });
  });
}


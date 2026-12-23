# Stage 3c: Scoring School Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Scoring school of score-the-hand exercises (Step by step and Points only tracks, levels 1–4 plus Mixed bags, 8/10 unlocks, gold stars), reached from a redesigned home screen that fits a landscape iPhone without scrolling.

**Architecture:** Pure, seeded modules decide everything — `src/school/levels.ts` (levels, unlocking, stars), `src/school/builder.ts` (random hands to a level's recipe, scored through the calculator's `calculate`), `src/school/choices.ts` (answers and mistake-based wrong choices). A thin DOM overlay (`src/app/scoringSchool.ts`) runs rounds; progress persists like lesson progress.

**Tech Stack:** TypeScript strict, Vite 6, Vitest, Playwright; engine `createRng`, calculator model (`src/calc/model.ts`, `src/calc/answer.ts`), fu walk-through (`src/render/fuWalk.ts`).

**Spec:** `docs/superpowers/specs/2026-12-22-scoring-exercises-design.md`

## Global Constraints

- Offline; landscape iPhone, smallest target 667 × 375; the hand, the situation and all four choices fit without covering each other; the home screen fits without scrolling, with or without Continue.
- Every answer comes from the engine through `calculate(hand, sit, rules)`; every hand passes the hand model's checks (built only through `addTile` / `addCalled` / `addIndicator`).
- No yakuman and no rare situations (lastTile, rinshan, chankan, tenhou, chiihou, renhou all false) in any level.
- Rounds are 10 hands. A round of 8+ unlocks the next level; 10 of 10 earns that level's star. Ten star slots.
- Unlock chain: step:1 open; step:N+1 after step:N; step:mix after step:4; points:1 after step:4; points:N+1 after points:N; points:mix after points:4.
- Fu question skipped only when han ≥ 5 (or yakuman, which never occurs). Skip line: `At 5 han or more, fu don't matter.`
- Points answer text: ron `3,900`; non-dealer tsumo `700 / 1,300` (others / dealer); dealer tsumo `1,300 all`; honba included; riichi sticks excluded.
- Progress keeps across rule changes; existing menu choice values (`continue`, `new`, `lessons`, `yaku`, `calculator`, `options`) keep working; the new one is `school`.

## Review Focus

1. Rules without red fives (WRC) or without open tanyao — the builder must still fill every level without looping forever. (Task 2 test `builder fills every level under WRC, Classic and no-kuitan rules within the retry budget`.)
2. Hands near the mangan line (4 han 30 fu under round-up rules, 4 han 40 fu) — the fu question must still appear and the feedback must say the fu made it mangan. (Task 3 test `fu reaching mangan is asked and explained`.)
3. A round abandoned halfway (Back pressed) — no progress recorded, no star, nothing unlocked. (Task 5 e2e `leaving mid-round records nothing`.)
4. Small values where mistakes collide (1 han 30 fu ron: 1,000; "forgot the 10" gives 20 fu, which may not exist for ron) — still four distinct, sensible choices. (Task 3 test `choices stay four and distinct for every seeded hand`.)
5. Reloading the app after earning stars — stars and unlocks persist and the home screen star count matches. (Task 5 e2e `progress persists after reload`.)

---

## File Structure

- Create `src/school/levels.ts` — level keys, titles, unlock and star rules.
- Create `src/persist/schoolProgress.ts` — load and save progress (kv store, like lesson progress).
- Create `src/school/builder.ts` — seeded hand builder per level + `fitsLevel` check.
- Create `src/school/choices.ts` — answer texts, fu-skip rule, wrong-choice generation, feedback lines.
- Create `src/app/scoringSchool.ts` — level list, exercise flow, end of round.
- Modify `src/app/menu.ts` — grouped home screen with ⚙ Options; `MenuChoice` gains `'school'`.
- Modify `src/app/main.ts`, `src/app/style.css`.
- Tests: `tests/school/levels.test.ts`, `tests/school/builder.test.ts`, `tests/school/choices.test.ts`, `e2e/school.spec.ts`, `e2e/menu.spec.ts`; update `e2e/scoring.spec.ts`'s menu-order test.

---

### Task 1: Levels, unlocking and stars; progress storage

**Files:** Create `src/school/levels.ts`, `src/persist/schoolProgress.ts`; Test `tests/school/levels.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type Track = 'step' | 'points';
  export type Tier = 1 | 2 | 3 | 4 | 'mix';
  export type LevelKey = `${Track}:${Tier}`;
  export interface SchoolProgress { passed: LevelKey[]; stars: LevelKey[] }
  export const LEVEL_KEYS: LevelKey[];                       // step:1..4, step:mix, points:1..4, points:mix
  export const TIER_TITLE: Record<Tier, string>;             // 1 'Closed hands, ron', 2 '+ tsumo, dora, red fives', 3 '+ dealer, honba', 4 '+ open hands, kans, unusual fu', mix 'Mixed bag'
  export function isUnlocked(p: SchoolProgress, k: LevelKey): boolean;
  export function unlockHint(k: LevelKey): string;           // e.g. 'Score 8 of 10 on Step by step level 3 to open this.'
  export function nextLevel(p: SchoolProgress): LevelKey | null;   // first unlocked, not passed, in LEVEL_KEYS order
  export function recordRound(p: SchoolProgress, k: LevelKey, correct: number): { progress: SchoolProgress; newlyUnlocked: LevelKey[]; star: boolean };
  export const emptyProgress: () => SchoolProgress;
  // src/persist/schoolProgress.ts
  export async function loadSchoolProgress(): Promise<SchoolProgress>;   // key 'riichi-school'; tolerates junk
  export async function saveSchoolProgress(p: SchoolProgress): Promise<void>;   // never throws
  ```

- [ ] **Step 1: Write the failing tests**
  - `step 1 is open from the start; nothing else is`: `isUnlocked(emptyProgress(), 'step:1')` true; `'step:2'`, `'points:1'`, `'step:mix'` false.
  - `8 of 10 passes and unlocks the next; 7 does not`: `recordRound(empty, 'step:1', 8)` → `passed` contains `'step:1'`, `newlyUnlocked` `['step:2']`, `star` false; with 7 → progress unchanged, `newlyUnlocked` `[]`.
  - `10 of 10 earns the star once`: star true, `stars` `['step:1']`; recording 10 again → star false (already had it), stars unchanged.
  - `step 4 opens both the step mixed bag and points level 1`: passing step:4 → `newlyUnlocked` equals `['step:mix', 'points:1']`.
  - `points mixed bag opens after points 4`.
  - `nextLevel walks the order`: empty → `'step:1'`; after step:1..4 passed → `'step:mix'`.
  - `unlockHint names the level before`: `unlockHint('points:1')` === `'Score 8 of 10 on Step by step level 4 to open this.'`; `unlockHint('step:mix')` same text.
- [ ] **Step 2: Run** `npx vitest run tests/school/levels.test.ts` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** both files. Persistence mirrors `lessonProgress.ts` (`kvGet`/`kvSet`), filtering to known `LEVEL_KEYS`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `"Scoring school levels, unlocking and stars"`

---

### Task 2: Hand builder

**Files:** Create `src/school/builder.ts`; Test `tests/school/builder.test.ts`

**Interfaces:**
- Consumes: `CalcHand`, `CalcSituation`, `emptyHand`, `addTile`, `addCalled`, `addIndicator`, `defaultSituation`, `setSituation`, `handReady` (src/calc/model.ts); `calculate`, `CalcAnswer` (src/calc/answer.ts); `createRng` (src/engine/rng.ts); `Tier` (Task 1).
- Produces:
  ```ts
  export interface Exercise { tier: Exclude<Tier, 'mix'>; hand: CalcHand; sit: CalcSituation; answer: Extract<CalcAnswer, { kind: 'score' }> }
  export function buildExercise(tier: Tier, rules: Ruleset, seed: number): Exercise;      // 'mix' picks a tier 1–4 at random
  export function fitsLevel(ex: Exercise, tier: Exclude<Tier, 'mix'>, rules: Ruleset): boolean;
  ```
  Approach: from the seed, pick a shape (four blocks + pair; seven pairs only at tier 4), then tiles, a winning tile inside one block or the pair, then called sets (tier 4), then the situation, then indicators — all through the model functions so copies and reds stay valid. Run `calculate`; keep it only if `kind === 'score'`, not yakuman, and `fitsLevel`. Retry with the next derived seed; throw after 2,000 tries (the tests prove the budget is enough). Recipe per tier (cumulative):
  - Tier 1: no called sets; ron; seat ∈ {S, W, N}; round E; honba 0; riichi none or riichi; one dora indicator and `score.dora === 0`; `score.red === 0`; `score.limit === null`; ura indicators only when riichi, and `score.ura === 0`.
  - Tier 2: adds tsumo; dora and red fives may hit (red only when the rules have reds); limit allowed.
  - Tier 3: adds seat E (dealer) and honba 0–3.
  - Tier 4: adds chi/pon/open kan/closed kan (an extra indicator per kan when the rules have kan dora), concealed triplets, seven pairs, South round.
  - `sticks` stays 0 in every tier.

- [ ] **Step 1: Write the failing tests** (seeds 1..300 per case unless noted)
  - `every tier fits its recipe under House Rules`: for tiers 1–4, `fitsLevel(buildExercise(t, HOUSE_DEFAULT, s), t, HOUSE_DEFAULT)` true, `ex.answer.score.yakumanCount === 0`, `handReady(ex.hand)`, no rare-situation flag set, `ex.sit.sticks === 0`.
  - `tier 1 has variety`: across the run, yaku ids include `pinfu`, `tanyao`, `riichi` and at least one `yakuhai_*`; fu values include 30 and 40; wait fu (`fuParts` id `wait`) appears.
  - `tier 2 brings tsumo, dora and red fives`: some `sit.byTsumo`, some `score.dora > 0`, some `score.red > 0`; none has a called set or seat E.
  - `tier 3 brings the dealer and honba`: some seat E, some honba ≥ 1, every honba ≤ 3.
  - `tier 4 brings every feature`: some open called set, some kan, some `chiitoitsu` fu part, some `open_pinfu` fu part, some `meld` fu part from a concealed triplet, some round S.
  - `mixed draws from every tier`: across 200 seeds, `ex.tier` takes all of 1–4.
  - `same seed, same hand`: two calls with seed 42 are deep-equal.
  - `builder fills every level under WRC, Classic and no-kuitan rules within the retry budget` (Review Focus 1): tiers 1–4 × `[WRC, CLASSIC, { ...HOUSE_DEFAULT, kuitan: false }]` × seeds 1..50 never throw; under WRC no hand has `score.red > 0`.
- [ ] **Step 2: Run** `npx vitest run tests/school/builder.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS, under ~10 s for the file.
- [ ] **Step 5: Commit** — `"Scoring school hand builder"`

---

### Task 3: Answers, wrong choices and feedback

**Files:** Create `src/school/choices.ts`; Test `tests/school/choices.test.ts`

**Interfaces:**
- Consumes: `Exercise` (Task 2); `payments`, `basePoints` (engine); `pointsChart`-style formatting.
- Produces:
  ```ts
  export type Question = 'han' | 'fu' | 'points';
  export interface Choices { options: string[]; right: number }     // options.length === 4, distinct, options[right] is the answer
  export function questionsFor(ex: Exercise, track: Track): Question[];   // step: ['han','fu','points'] minus 'fu' when han >= 5; points: ['points']
  export function answerText(ex: Exercise, q: Question): string;          // han '3', fu '30', points per Global Constraints
  export function choicesFor(ex: Exercise, q: Question, seed: number): Choices;
  export function feedback(ex: Exercise, q: Question): string[];          // lines shown after answering
  export const FU_SKIP_LINE = 'At 5 han or more, fu don\'t matter.';
  ```
  Wrong choices per the spec's mistake lists (han ±1, dora/red left out, open reduction missed; fu without closed-ron 10, unrounded, ±10, seven pairs as 30; points from the other chart, ron↔tsumo, neighbouring han/fu box, honba left out), each rendered in the answer's own format, filtered to valid distinct values ≠ answer, then topped up from neighbours, then shuffled by the seed. Feedback: han → one line per yaku/dora/ura/red (`Riichi 1`, `Dora 2`) and a total line; fu → `30 fu`, plus `4 han 40 fu reaches mangan.` style line when `score.han <= 4 && score.limit`; points → the calculator's payment line(s) without the sticks line.

- [ ] **Step 1: Write the failing tests**
  - `answers match the engine`: for a built pinfu-tanyao ron (construct directly with the model, as in `tests/calc/answer.test.ts`): `answerText(ex,'han') === '2'`, `'fu' → '30'`, `'points' → '2,000'`; tsumo version → `'700 / 1,300'` at 3 han 20 fu; dealer tsumo → ends with `' all'`.
  - `honba is included in the points answer`: ron with honba 2 → `'2,600'`.
  - `the fu question is skipped at 5 han and not before`: 5-han hand → `questionsFor(ex,'step')` is `['han','points']`; 4 han 40 fu hand → includes `'fu'`.
  - `fu reaching mangan is asked and explained` (Review Focus 2): riichi pinfu tanyao dora-1 ron under House Rules (4 han 30 fu → mangan) → questions include fu, `feedback(ex,'fu')` contains `'4 han 30 fu reaches mangan.'`.
  - `closed ron offers the forgot-the-10 mistake`: a closed ron with a middle wait (raw 32 → 40 fu): `choicesFor(ex,'fu',1).options` contains `'40'` (answer) and `'30'` (forgot the 10: 22 → 30).
  - `points mistakes include the other chart`: non-dealer ron 2 han 30 fu → options contain `'2,900'` (dealer chart).
  - `choices stay four and distinct for every seeded hand` (Review Focus 4): for tiers 1–4 × seeds 1..100 × each question in `questionsFor(ex,'step')`: 4 options, 4 distinct, `options[right] === answerText(ex, q)`.
  - `points-only asks one question`: `questionsFor(ex,'points')` is `['points']`.
- [ ] **Step 2: Run** `npx vitest run tests/school/choices.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `"Scoring school answers, choices and feedback"`

---

### Task 4: Grouped home screen

**Files:** Modify `src/app/menu.ts`, `src/app/main.ts`, `src/app/style.css`; Test `e2e/menu.spec.ts`; update `e2e/scoring.spec.ts`

**Interfaces:**
- Produces: `MenuChoice = 'continue' | 'new' | 'lessons' | 'school' | 'yaku' | 'calculator' | 'options'`; `showMenu(saved, rulesName = '', stars = 0)` — groups `.menu-group` titled Play / Learn / Look up; Options is a `⚙` button with `data-choice="options"` and `aria-label="Options"` in the top-right; Scoring school shows `★ ${stars} of 10` when `stars > 0`. `main.ts` passes the star count from `loadSchoolProgress()` and routes `'school'` (stub that returns to the menu until Task 5).

- [ ] **Step 1: Write the failing e2e tests** (`e2e/menu.spec.ts`):
  - `the home screen groups Play, Learn and Look up`: group titles in order `['Play', 'Learn', 'Look up']`; Learn holds `[data-choice="lessons"]` and `[data-choice="school"]`; Look up holds `yaku` and `calculator`; `[aria-label="Options"]` visible.
  - For 667×375 and 932×430, `fits without scrolling, with Continue`: start a game (`/?seed=8&fast=1`, wait for the hand), return to the menu the way existing tests do, then: `[data-choice="continue"]` visible; every `.menu button` fully inside the viewport (bounding box within 0..width, 0..height); the panel's `scrollHeight <= clientHeight`.
  - Update `e2e/scoring.spec.ts` `menu reads…` to assert the groups instead of a single column order.
- [ ] **Step 2: Run** `npx playwright test e2e/menu.spec.ts e2e/scoring.spec.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** the layout per the spec sketch (three columns; Play wider; buttons fill their column height).
- [ ] **Step 4: Run** those plus the whole e2e suite (every test opens the menu) — Expected: PASS.
- [ ] **Step 5: Commit** — `"Home screen: Play, Learn, Look up groups and an Options gear"`

---

### Task 5: Scoring school screen

**Files:** Create `src/app/scoringSchool.ts`; Modify `src/app/main.ts`, `src/app/style.css`; Test `e2e/school.spec.ts`

**Interfaces:**
- Consumes: Tasks 1–3; `showFuWalk`, `fuSteps`; `showExplainer` for yaku rows; hand rendering like the calculator's answer step (concealed sorted, winning tile apart, called sets right).
- Produces: `export function showScoringSchool(rules: Ruleset, onTerm: (id: TermId) => void): Promise<void>`.

Screens: **level list** (title `Scoring school`, `★ N of 10`, two columns Step by step / Points only, each row: tier number or ★, `TIER_TITLE`, mark ✓ passed / ★ starred / `next` / 🔒 locked; a locked tap shows `unlockHint`), **exercise** (header `Step by step · Level 1 · Hand 4 of 10`, the hand, the situation line, the question, four choice buttons; after a tap: right/wrong, feedback lines, Show me how on fu feedback, **Next**), **round end** (`8 of 10 right.`, star line `Gold star!` on 10, unlock line naming any newly opened level, **Play again**, **Back to levels**). Back from an exercise returns to the level list without recording. Seeds: each round derives hand seeds from `Date.now()` once at round start. Choice buttons carry `data-ok="1"` on the right one (for tests; no secrecy needed in a self-study app).

- [ ] **Step 1: Write the failing e2e tests** (`e2e/school.spec.ts`):
  - `a perfect round on level 1 earns a star and opens level 2`: from home, `[data-choice="school"]`; tap step:1; for 10 hands answer every question with `[data-ok="1"]` then Next; expect `10 of 10 right.`, `Gold star!`, text naming level 2; Back to levels → step:2 row not locked, step:1 row shows ★, header `★ 1 of 10`.
  - `a round with wrong answers counts them`: answer the first two hands' first question with a non-ok choice, the rest right → `8 of 10 right.` and level 2 opens, no star.
  - `locked levels say what opens them`: tap points:1 → text `Score 8 of 10 on Step by step level 4 to open this.`
  - `leaving mid-round records nothing` (Review Focus 3): answer 5 hands right, press Back → step:2 still locked, no star.
  - `progress persists after reload` (Review Focus 5): after the perfect round, reload → home Scoring school shows `★ 1 of 10`; school list shows step:2 open.
  - For 667×375 and 932×430: `an exercise fits`: on the first question, every visible button in `.school` is the top element at its centre (same helper as the calculator test).
  - `Show me how opens the walk-through on fu feedback`: answer han, answer fu → `[data-show-how]` → `.fu-walk` visible.
- [ ] **Step 2: Run** `npx playwright test e2e/school.spec.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** and wire `'school'` in `main.ts` (rules from `rulesFor(options)`; after closing, the menu re-reads the star count).
- [ ] **Step 4: Run** then the whole suite: `npx tsc --noEmit && SELFPLAY_WRC=40 SELFPLAY_ALL=10 npx vitest run && npx playwright test` — Expected: all pass.
- [ ] **Step 5: Commit** — `"Scoring school screen"`

---

## Closing checks

- `npx tsc --noEmit` clean; unit and browser suites pass (self-play at the reduced local batch; CI runs the full batch).
- Screenshots at 667×375: home screen with and without Continue, level list, a Step by step question with feedback, a Points only question, round end with a star — for the owner on the test page.
- Update the private test page (not live) and ask the owner before pushing.

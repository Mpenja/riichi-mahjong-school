# Stage 2 Teaching Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the table teach: play log, adaptive coach, hints with exact safety markers, term-card levels with ~40 new cards and more tap spots, a yaku cheat sheet, and lessons 1–6.

**Architecture:** Teaching logic lives in pure modules under `src/teach/` that read only a `PlayerView` plus legal actions (fair by construction) and are unit-tested in Node. The app layer (`src/app/`) wires them into the existing controller, HUD and menu. Lessons are data (step lists over preset deals) run by one runner on the real table.

**Tech Stack:** TypeScript strict, Vite 6, Vitest (Node 22), Playwright (channel chrome), PixiJS 8, idb-keyval.

**Spec:** `docs/superpowers/specs/2026-12-20-stage2-teaching-design.md` (parent: `docs/2026-12-20-riichi-teaching-app-design.md`)

## Global Constraints

- Offline only; no network calls. Play log and coach state live in IndexedDB (`riichi-school` store), options in localStorage.
- Teaching reads only `viewFor(state, 0)` / `PlayerView`; never the full `RoundState`.
- Every term shows kanji · romaji · English.
- Coach: normal moment pauses for its first **2** occurrences, nudges until **2** good handlings, then silent. `no_yaku_call`: pauses until **3** good choices, then nudges, never silent while Coach is on.
- Genbutsu must be exact: a 🛡 tile can never be ronned by that riichi player.
- Term card levels `'off' | 'standard' | 'everything'`, default `'standard'`. Press-and-hold = **450 ms**.
- Play log keeps the newest **5,000** hand records; log/coach writes never block or throw into play.
- Cards and lesson steps: at most three short sentences each.
- Work in `/home/claude/riichi-mahjong-school`; push to `origin main` only when the owner says.

## Review Focus

1. A game saved before this stage (no `seq` on discards) is resumed: safety markers must still appear and never mark a dangerous tile 🛡 — tested in Task 1 (`missing seq never yields genbutsu beyond the riichi player's own discards`).
2. Two opponents in riichi at once: markers show the worst per tile — Task 1 (`worst marker across two riichi players`).
3. Coach switch off mid-hand, or Reset coach while a hand is on: no pause appears, counters restart at zero — Task 3 (`coach off yields no moments`) and Task 5.
4. Storage unavailable (private mode): play log and coach state fail silently, play continues — Task 4 (`log write failure resolves without throwing`).
5. A lesson step expecting a tap the player gets wrong repeatedly: never stuck, hint each time, **Next** never disabled forever — Task 10 (`wrong action gives hint and keeps the step`).

---

### Task 1: Exact genbutsu, suji and safety marks

**Files:**
- Modify: `src/engine/round.ts` (DiscardEntry gets `seq?: number`; set from a per-round counter `s.discardSeq` incremented on every discard), `src/ai/danger.ts` (use exact genbutsu)
- Create: `src/teach/safety.ts`
- Test: `tests/teach/safety.test.ts`, existing `tests/ai/basicBot.test.ts` stays green

**Interfaces:**
- Produces: `type SafetyMark = 'genbutsu' | 'suji' | 'danger'`; `genbutsuKinds(view: PlayerView, riichiSeat: Seat): Set<TileKind>`; `sujiKinds(view: PlayerView, riichiSeat: Seat): Set<TileKind>`; `safetyMarks(view: PlayerView): Map<number /*tileId*/, SafetyMark>` (empty map when no opponent is in riichi).

- [ ] **Step 1: Write failing tests** (build views with `startRound` presets and scripted actions, as in `tests/engine/round.test.ts`):
  - `genbutsu includes the riichi player's discards and tiles anyone discarded after the riichi, not tiles discarded before it by others`
  - `missing seq never yields genbutsu beyond the riichi player's own discards` (strip `seq` from a view's discards)
  - `suji: 4 makes 1 and 7 safe-ish, 5 makes 2 and 8, 6 makes 3 and 9; never honors`
  - `worst marker across two riichi players` (tile genbutsu vs A, danger vs B → `'danger'`)
  - `no riichi opponent → empty map`
  - `a genbutsu-marked tile is never a ron for that player`: property test over 200 seeded self-play hands — at every point where seat 0 sees an opponent in riichi, every `'genbutsu'` tile id, if discarded, is not in that opponent's `legalActions` as `ron`.
- [ ] **Step 2: Run** `npx vitest run tests/teach/safety.test.ts` → FAIL (module missing).
- [ ] **Step 3: Implement** `seq` on discards and `src/teach/safety.ts`. Suji is computed from the riichi player's discards only. `danger.ts` `genbutsu()` delegates to `genbutsuKinds`.
- [ ] **Step 4: Run** `npx vitest run` → all pass.
- [ ] **Step 5: Commit** `git commit -m "exact genbutsu, suji and safety marks"`

### Task 2: Yaku in reach and rough value

**Files:**
- Create: `src/teach/yakuReach.ts`
- Test: `tests/teach/yakuReach.test.ts`

**Interfaces:**
- Consumes: `Meld` (agari.ts), `Ruleset`, `PlayerView`, `Action`.
- Produces:
  - `type ReachYaku = 'riichi' | 'menzen_tsumo' | 'tanyao' | 'yakuhai' | 'toitoi' | 'honitsu' | 'chinitsu'`
  - `interface HandShape { concealed: TileKind[]; melds: Meld[]; seatWind: TileKind; roundWind: TileKind; rules: Ruleset }`
  - `yakuInReach(h: HandShape): ReachYaku[]` (spec 5.3 rules exactly; honitsu = one suit + honors with ≥1 honor, chinitsu = one suit only; at least 10 of 14 tiles counted with called sets)
  - `shapeAfterCall(view: PlayerView, call: Extract<Action, { type: 'chi' | 'pon' | 'kan' }>): HandShape` (the claimed discard joins the new open meld)
  - `shapeNow(view: PlayerView): HandShape`
  - `roughValue(view: PlayerView, yaku: ReachYaku[]): { han: number; points: number }` — han = sum of the cheapest listed yaku's han (riichi 1, menzen_tsumo 1, tanyao 1, yakuhai 1, toitoi 2, honitsu 3 closed/2 open, chinitsu 6/5; only the single highest-value yaku is counted, not a sum) + dora tiles in hand and melds + red fives; points = non-dealer or dealer ron at 30 fu via `basePoints`.

- [ ] **Step 1: Write failing tests**, each with explicit tiles:
  - `closed hand always has riichi and menzen_tsumo`
  - `pon of 9m with terminals left: no yaku in reach` (concealed `234m567p23s99s` + pon 999m → `[]`)
  - `pon of a dragon gives yakuhai`; `concealed pair of seat wind counts as yakuhai`; `round wind pair counts`
  - `open tanyao needs kuitan on and ≤2 terminal/honor tiles concealed`; with `kuitan:false` open → no tanyao
  - `toitoi needs all called sets triplets and ≥3 concealed pairs`
  - `honitsu/chinitsu thresholds at 10 of 14`
  - `roughValue: tanyao + 1 dora, non-dealer → 2 han, 2,000`
- [ ] **Step 2: Run** `npx vitest run tests/teach/yakuReach.test.ts` → FAIL.
- [ ] **Step 3: Implement** in `src/teach/yakuReach.ts`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `git commit -m "yaku in reach and rough value"`

### Task 3: Coach core (pure)

**Files:**
- Create: `src/teach/coach.ts`
- Test: `tests/teach/coach.test.ts`

**Interfaces:**
- Consumes: `yakuInReach`, `shapeAfterCall`, `shapeNow` (Task 2), `safetyMarks` (Task 1), `discardPreview` (`src/engine/riichiPreview.ts`), `furitenState` (engine).
- Produces:
  - `type MomentId = 'no_yaku_call' | 'first_call' | 'first_riichi_chance' | 'first_tenpai' | 'furiten' | 'opponent_riichi' | 'dealt_into_riichi'`
  - `interface MomentCount { shown: number; good: number }`; `type CoachState = Record<MomentId, MomentCount>`; `emptyCoach(): CoachState`
  - `type Stage = 'pause' | 'nudge' | 'silent'`; `stageOf(id: MomentId, s: CoachState): Stage` (normal: pause while `shown < 2`, nudge while `good < 2`, else silent; `no_yaku_call`: pause while `good < 3`, else nudge, never silent)
  - `interface Moment { id: MomentId; stage: Stage; tiles: number[] /*tile ids to light*/; action?: Action /*the call it is about*/ }`
  - `momentsBeforeDecision(view: PlayerView, legal: Action[], s: CoachState, enabled: boolean): Moment[]` — none when `enabled` is false or every stage is silent; `no_yaku_call` takes priority over `first_call` for the same offer
  - `momentFromEvents(events: GameEvent[], view: PlayerView): MomentId | null` — `opponent_riichi` on another seat's riichi event; `dealt_into_riichi` on a win where seat 0 is the loser and the winner is in riichi
  - `judge(id: MomentId, chosen: Action, view: PlayerView): boolean` — "handled well" per spec section 4
  - `recordMoment(s: CoachState, id: MomentId, good: boolean): CoachState` (increments `shown`, and `good` when true; immutable)

- [ ] **Step 1: Write failing tests:**
  - `stages: 2 pauses, nudges until 2 good, then silent`
  - `no_yaku_call pauses until 3 good choices and never goes silent`
  - `coach off yields no moments`
  - `pon offer with no yaku after the call raises no_yaku_call, not first_call`
  - `pon of a dragon raises first_call, not no_yaku_call`
  - `riichi offered raises first_riichi_chance`
  - `a tenpai discard available raises first_tenpai`; `a discard that would cause furiten raises furiten with that tile id`
  - `judge: skipping a yaku-less pon is good; ponning it is not`; `judge opponent_riichi: genbutsu or suji discard is good`
  - `momentFromEvents: opponent riichi event → opponent_riichi; own riichi → null`
- [ ] **Step 2: Run** `npx vitest run tests/teach/coach.test.ts` → FAIL.
- [ ] **Step 3: Implement** `src/teach/coach.ts`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `git commit -m "coach core: moments, stages, judging"`

### Task 4: Play log and coach storage

**Files:**
- Create: `src/persist/playLog.ts`
- Modify: `src/persist/save.ts` (export the shared `getStore` and `withTimeout` helpers)
- Test: `tests/persist/playLog.test.ts` (use `fake-indexeddb` already used by `tests/persist/save.test.ts`; if not present, follow that file's setup)

**Interfaces:**
- Produces:
  - `interface HandRecord { at: number; ruleset: string; seatWind: TileKind; dealer: boolean; result: 'won' | 'dealt_in' | 'tsumo_against' | 'draw_ready' | 'draw_not_ready' | 'other'; han?: number; points?: number; called: boolean; riichi: boolean; moments: { id: MomentId; good: boolean }[] }`
  - `interface LessonRecord { at: number; lesson: number; step: number | 'done' }`
  - `interface PlayLog { version: 1; hands: HandRecord[]; lessons: LessonRecord[] }`
  - `pushCapped<T>(list: T[], item: T, cap: number): T[]` (pure)
  - `appendHand(r: HandRecord): Promise<void>`, `appendLesson(r: LessonRecord): Promise<void>`, `loadLog(): Promise<PlayLog>` (empty log on missing/corrupt/old version)
  - `handRecordFor(g: GameState, moments: { id: MomentId; good: boolean }[]): HandRecord` (pure, from the finished round)
  - `loadCoach(): Promise<CoachState>`, `saveCoach(s: CoachState): Promise<void>`, `resetCoach(): Promise<void>`
  - `LOG_CAP = 5000`

- [ ] **Step 1: Write failing tests:**
  - `pushCapped keeps the newest 5000`
  - `handRecordFor: win by seat 0 → won with han/points; seat 0 loser → dealt_in; draw with seat 0 tenpai → draw_ready`
  - `log round-trips through storage`; `corrupt or old-version log loads as empty`
  - `log write failure resolves without throwing` (stub the store to reject)
  - `coach state round-trips; resetCoach returns emptyCoach()`
- [ ] **Step 2: Run** `npx vitest run tests/persist/playLog.test.ts` → FAIL.
- [ ] **Step 3: Implement.** Keys `riichi-log` and `riichi-coach` in the existing store; every call wrapped in `withTimeout` and `catch`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `git commit -m "play log and coach storage"`

### Task 5: Teaching options

**Files:**
- Modify: `src/app/settings.ts`, `src/app/options.ts`
- Test: `tests/app/settings.test.ts`, `e2e/settings.spec.ts`

**Interfaces:**
- Produces: `AppOptions` gains `coach: boolean` (default `true`), `hints: boolean` (default `true`), `termCards: 'off' | 'standard' | 'everything'` (default `'standard'`); `showOptions(o, sound, extras: { onResetCoach(): Promise<void>; logSummary: string })`.

- [ ] **Step 1: Write failing tests:** `teaching options default to coach on, hints on, standard cards`; `bad stored values fall back to defaults`; `migrateStored keeps the new fields`. E2E: Options shows **Coach**, **Hints**, **Term cards** select, **Reset coach** (confirms with a toast "Coach reset"), and a line like "Hands played: 0 · Wins: 0".
- [ ] **Step 2: Run** `npx vitest run tests/app` → FAIL.
- [ ] **Step 3: Implement** fields, controls and the extras callback.
- [ ] **Step 4: Run** `npx vitest run && npx playwright test` → PASS.
- [ ] **Step 5: Commit** `git commit -m "options: coach, hints, term card level, reset coach"`

### Task 6: Term card content

**Files:**
- Modify: `src/explain/terms.ts`, `src/explain/glossary.ts`, `src/explain/card.ts`
- Create: `src/explain/tileCards.ts`, `tools/export-cards.ts` (run with `npx tsx`; add `tsx` as devDependency only if absent — otherwise use `npx vite-node`), `docs/teaching/term-cards.md` (generated)
- Test: `tests/explain/glossary.test.ts`

**Interfaces:**
- Produces:
  - New `TermId`s (spec section 7 list) with ids: `manzu pinzu souzu jihai kazehai sangenpai yaochuuhai aka_dora mentsu shuntsu koutsu kantsu jantou agari menzen fuuro shanten taatsu ukeire machi ryanmen kanchan penchan shanpon tanki yaku yaku_nashi genbutsu suji anpai kikenhai betaori kyoku hanchan ryuukyoku tochuu_ryuukyoku noten_bappu renchan oorasu agari_yame uma oka kuisagari menzen_only`
  - `YAKU_VALUE: Record<YakuId, { closed: number | 'yakuman' | 'double'; open: number | 'yakuman' | null }>` in `src/explain/yakuValue.ts` (`null` = closed only); yaku cards render a value line from it ("Closed 3 han · Open 2 han" / "Closed only").
  - Card bodies may link terms with `[[term_id|visible text]]`; `renderBody(id, ctx): { html: string }` turns links into `<button class="term-link" data-term="…">` (escaped).
  - `tileCard(kind: TileKind): Term` (three names from `termForTile`, plus one line by type: terminal, simple, honor, wind, dragon).
  - `showExplainer(termId | { tile: TileKind }, ctx, onLesson)`.
  - `Term.lessonId` set to `'1'..'6'` for cards those lessons cover (mapping table in glossary.ts).
- [ ] **Step 1: Write failing tests:** `every TermId has kanji, romaji, english and a body of at most three sentences`; `every [[link]] names a real TermId`; `tileCard covers all 34 kinds with three names`; `docs/teaching/term-cards.md is up to date` (compares the export function's output with the file); `YAKU_VALUE matches the engine` (for each yaku, a closed and, where allowed, an open example hand scored by `scoreHand` contains that yaku with those han; examples shared with Task 11b).
- [ ] **Step 2: Run** `npx vitest run tests/explain` → FAIL.
- [ ] **Step 3: Write** the ~40 cards (plain language, poker framing on `yaku` and `yaku_nashi`, "Know your yaku before you call."), links, tile cards, and generate the review file.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `git commit -m "term cards: 40 new cards, tile cards, links, review file"`

### Task 7: Term card levels and tap spots

**Files:**
- Modify: `src/render/hitTargets.ts`, `src/render/input.ts` (`HitTarget` gains `{ kind: 'tile'; tileKind: TileKind }` and `{ kind: 'hold'; target: HitTarget }`), `src/render/table.ts` (press-and-hold), `src/render/hud.ts` (name tags, panels, action-button hold), `src/render/resultScreen.ts` (draw headings), `src/app/main.ts` (agari-yame box link), `src/app/options.ts` (ⓘ per rule)
- Test: `tests/render/hitTargets.test.ts` (new), `e2e/termCards.spec.ts` (new)

**Interfaces:**
- Consumes: `AppOptions.termCards` (Task 5), `showExplainer` with tile cards (Task 6).
- Produces: `computeHitTargets(view, L, level: 'off' | 'standard' | 'everything')`; `HOLD_MS = 450`.

- [ ] **Step 1: Write failing tests:** `off: only hand tiles are targets`; `standard: today's targets plus nothing tile-level`; `everything: adds pond, meld, dora and wall/dice/opponent-hand targets`; e2e: `standard: tapping a name tag wind opens 自風`; `everything: holding a hand tile 450 ms opens its tile card and does not discard`; `a quick tap still discards`; `tenpai panel word "tenpai" opens its card`; `card link opens the linked card`.
- [ ] **Step 2: Run** `npx vitest run tests/render && npx playwright test e2e/termCards.spec.ts` → FAIL.
- [ ] **Step 3: Implement.** Press-and-hold: pointerdown starts a 450 ms timer; release before it fires is a normal tap; firing cancels the tap.
- [ ] **Step 4: Run** `npx vitest run && npx playwright test` → PASS.
- [ ] **Step 5: Commit** `git commit -m "term card levels, new tap spots, press and hold"`

### Task 8: Coach on the table

**Files:**
- Create: `src/render/coachCard.ts`
- Modify: `src/app/controller.ts` (before `gate.offer`, ask a new hook), `src/app/main.ts` (wire coach state, options, log moments), `src/render/resultScreen.ts` (dealt-into-riichi safe tiles row)
- Test: `e2e/coach.spec.ts` (needs a deterministic offer: add a dev-only `?preset=<name>` URL hook in `main.ts` under `import.meta.env.DEV` that starts a round from `src/teach/devPresets.ts`)

**Interfaces:**
- Consumes: `momentsBeforeDecision`, `momentFromEvents`, `judge`, `recordMoment`, `stageOf` (Task 3); `loadCoach/saveCoach` (Task 4); `AppOptions.coach` (Task 5).
- Produces: `ControllerHooks.beforeHumanDecision?(view: PlayerView, legal: Action[]): Promise<Action | null>` — resolves an action chosen on the coach card (e.g. **Skip** → `{type:'pass'}`), or `null` to continue to the normal gate; `showCoachCard(m: Moment, text: { title: string; body: string }, choices: { label: string; action: Action | null }[], onMore: () => void): Promise<Action | null>`; `showNudge(text: string)` (tip area, 4 s).
- Coach copy (title / body) for each moment lives in `src/teach/coachText.ts`, at most three sentences, `no_yaku_call` body names which starter yaku are missing.

- [ ] **Step 1: Write failing e2e:** `no-yaku pon pauses with Skip / Pon anyway, lights the pon tiles, Skip passes`; `after 3 good skips it nudges instead`; `coach off: no card`; `opponent riichi shows the card once and safety markers appear`.
- [ ] **Step 2: Run** `npx playwright test e2e/coach.spec.ts` → FAIL.
- [ ] **Step 3: Implement** the hook, card, nudges, moment recording into the current hand's moment list, and the dealt-into-riichi row.
- [ ] **Step 4: Run** `npx vitest run && npx playwright test` → PASS.
- [ ] **Step 5: Commit** `git commit -m "coach on the table"`

### Task 9: Hints on the table

**Files:**
- Modify: `src/render/hud.ts` (shanten + reach line in the tip area when nothing else shows), `src/render/table.ts` (safety marker badges on hand tiles: 🛡 ◐ ⚠, top-right corner of each tile)
- Test: `tests/render/hintLine.test.ts`, `e2e/hints.spec.ts`

**Interfaces:**
- Consumes: `safetyMarks` (Task 1), `yakuInReach`, `shapeNow`, `roughValue` (Task 2), `shanten` (engine), `AppOptions.hints` (Task 5).
- Produces: `hintLine(view: PlayerView): string | null` (pure: e.g. `"2 tiles from ready (二向聴) · Within reach: tanyao + 1 dora → about 2,000"`; `null` when tenpai, since the tenpai panel covers it); `TableRenderer.setSafety(marks: Map<number, SafetyMark> | null)`.

- [ ] **Step 1: Write failing tests:** `hintLine shows shanten and reachable yaku with value`; `hintLine null when tenpai`; `hints off: no line, no badges`; e2e `opponent riichi shows badges on hand tiles`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Markers show when Hints are on, or after `opponent_riichi` fired this hand.
- [ ] **Step 4: Run** `npx vitest run && npx playwright test` → PASS.
- [ ] **Step 5: Commit** `git commit -m "hints: shanten line, yaku in reach, safety markers"`

### Task 10: Lesson engine and Lessons menu

**Files:**
- Create: `src/teach/lessons/types.ts`, `src/app/lessonRunner.ts`, `src/persist/lessonProgress.ts`
- Modify: `src/app/menu.ts` (`MenuChoice` gains `'lessons'`), `src/app/main.ts`
- Test: `tests/teach/lessonRunner.test.ts`, `e2e/lessons.spec.ts`

**Interfaces:**
- Produces:
  - `interface LessonStep { text: string; highlight?: TileKind[]; expect?: { kind: 'tapTile'; tileKinds: TileKind[] } | { kind: 'action'; type: Action['type'] } | { kind: 'next' }; wrongHint?: string; preset?: RoundPresetSpec }`
  - `interface Lesson { id: number; title: string; kanji?: string; steps: LessonStep[]; practice: true }`
  - `stepAccepts(step: LessonStep, tapped: { tileKind?: TileKind; action?: Action }): boolean` (pure)
  - `runLesson(lesson: Lesson, deps): Promise<'done' | 'quit'>` — shows each step's card in the tip area, waits for the expected input (wrong input → `wrongHint` or a default hint, step stays), then plays the practice hand vs ★ with coach on
  - `loadLessonProgress(): Promise<number[]>` (finished lesson ids), `markLessonDone(id: number): Promise<void>`
  - Menu **Lessons** lists lessons with ✓ for done; the next unfinished one is highlighted.

- [ ] **Step 1: Write failing tests:** `stepAccepts tile kinds and action types`; `wrong action gives hint and keeps the step`; e2e `Lessons menu lists lesson 1 first and highlighted`; `finishing lesson 1 marks it ✓`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** runner, progress storage (`riichi-lessons` key), menu entry, log writes via `appendLesson`. A card's **Show lesson →** starts that lesson; during a game the game is saved first, so the menu offers **Continue** afterwards.
- [ ] **Step 4: Run** `npx vitest run && npx playwright test` → PASS.
- [ ] **Step 5: Commit** `git commit -m "lesson engine and Lessons menu"`

### Task 11: Lessons 1–6 content

**Files:**
- Create: `src/teach/lessons/content.ts`, `docs/teaching/lessons-1-6.md` (generated by `tools/export-cards.ts`, same up-to-date test pattern as Task 6)
- Modify: `src/explain/glossary.ts` (`lessonId` mapping now points at real lessons)
- Test: `tests/teach/lessons.test.ts`

**Interfaces:**
- Consumes: `Lesson` (Task 10), `buildPreset` (engine).
- Produces: `LESSONS: Lesson[]` (ids 1–6, titles from spec section 6).

- [ ] **Step 1: Write failing tests:** `six lessons with ids 1-6`; `every preset builds without using a tile more than 4 times`; `every tapTile step's kinds are in that step's hand`; `every action step's action is legal at that step`; `lesson 6 shows a complete hand where ron is not legal, then one where it is`; `every step text is at most three sentences`; `review file is up to date`.
- [ ] **Step 2: Run** `npx vitest run tests/teach/lessons.test.ts` → FAIL.
- [ ] **Step 3: Write** the six lessons (spec section 6 content; lesson 6 uses the poker framing and the three fixes).
- [ ] **Step 4: Run** `npx vitest run && npx playwright test` → PASS.
- [ ] **Step 5: Commit** `git commit -m "lessons 1-6"`

### Task 11b: Yaku list (cheat sheet) and main menu

**Files:**
- Create: `src/explain/yakuExamples.ts`, `src/app/yakuList.ts`
- Modify: `src/app/menu.ts` (`MenuChoice` gains `'yaku'`; order Continue · New game · Lessons · Yaku list · Options), `src/render/hud.ts` (small 役 button, top-left corner of the table, left of the left player's name tag area), `src/app/main.ts`
- Test: `tests/explain/yakuExamples.test.ts`, `e2e/yakuList.spec.ts`

**Interfaces:**
- Consumes: `YAKU_VALUE` (Task 6), `GLOSSARY`, `scoreHand`, `tileFaceSvg`, active `Ruleset` (`rulesFor`).
- Produces:
  - `interface YakuExample { yaku: YakuId; hand: string /*parseKinds notation, 14 tiles incl. win tile*/; melds?: string[] /*preset meld notation*/; win: string; tsumo: boolean; riichi?: boolean; seatWind?: TileKind; roundWind?: TileKind }`
  - `YAKU_EXAMPLES: YakuExample[]` (one per yaku the engine knows)
  - `COMMON_YAKU: YakuId[]` = riichi, menzen_tsumo, pinfu, tanyao, yakuhai (all yakuhai ids), iipeikou, chiitoitsu, toitoi, sanshoku, ittsu, honitsu, chanta
  - `yakuGroups(rules: Ruleset, common: boolean): { title: string; rows: YakuId[] }[]` (pure; groups 1 han, 2 han, 3 han, 6 han, mangan, yakuman; hides yaku the rules turn off, e.g. open tanyao note when `kuitan` false, double yakuman per rules)
  - `showYakuList(rules: Ruleset, onTerm: (id: TermId) => void): Promise<void>` (overlay; Common/All toggle default Common; tapping a row opens the card; Close resolves)
- In game, opening the list pauses bot moves (the controller awaits the overlay) and closing returns to the same decision.

- [ ] **Step 1: Write failing tests:** `every example scores its yaku with the engine`; `every yaku has an example`; `common filter shows exactly COMMON_YAKU`; `groups follow the ruleset (kuitan off marks tanyao closed only)`; e2e `menu Yaku list opens Common, toggling All shows yakuman`; `in game 役 opens the list and closing returns to the same turn`.
- [ ] **Step 2: Run** `npx vitest run tests/explain && npx playwright test e2e/yakuList.spec.ts` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run && npx playwright test` → PASS.
- [ ] **Step 5: Commit** `git commit -m "yaku list: cheat sheet in the menu and in game"`

### Task 12: Play log wiring and test page

**Files:**
- Modify: `src/app/main.ts` (append a `HandRecord` at each round end with that hand's coach moments; log summary in Options)
- Test: `e2e/playLog.spec.ts`

- [ ] **Step 1: Write failing e2e:** `after one hand, Options shows Hands played: 1`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx tsc -p . && npx vitest run && npx playwright test` → all PASS.
- [ ] **Step 5: Commit** `git commit -m "record hands in the play log"`, then rebuild the private test page (`PREVIEW_PAGE=1`) for the owner.

## Final checks

- `npx tsc -p . && npx vitest run && npx playwright test` → all pass.
- Self-play sim still ≤ 1 s/game: `npx vitest run tests/sim`.
- Owner reviews `docs/teaching/term-cards.md` and `docs/teaching/lessons-1-6.md` on the test page before anything is pushed to GitHub.

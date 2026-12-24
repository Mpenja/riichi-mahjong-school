# Advanced Lessons and Safe-tile Helper Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Six advanced lessons (13–18) unlocked at the ★★★ road stop, and an Options setting that keeps the safe-tile markers on (or off) independently of Hints.

**Architecture:** The lesson format gains a few optional fields (advanced, opponents, no markers, a set-up last-hand practice); the runner and main's practice path obey them; the road maps lessons 13–18 to the ★★★ stop. Lesson content is data in a new `src/teach/lessons/advanced.ts`, checked by tests that every deal is legal and every puzzle's accepted tiles are right. The helper is one new option read where the markers are switched on.

**Tech Stack:** TypeScript strict, Vite, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-24-advanced-lessons-design.md`

## Global Constraints

- Lessons 13–18: titles Reading the discards / Push or fold / Better shapes / Riichi or stay quiet / Calling well / The last hand; 6–8 cards each, two or three puzzles, cards at most three sentences.
- Practice opponents per the spec's table; seated even if locked on the road.
- Markers hidden in lessons 13–18's cards and puzzles; practice hands follow the player's Coach / Hints / Safe-tile helper.
- Lesson 18 practice: East-only, last hand (East 4), you 2nd, 2,000 behind 1st.
- Unlock at 800 points (★★★ stop); graduation/placement opens them; 30 road points each.
- Safe-tile helper: Always on / With hints (default) / Off; forced on before 550 points; old options → With hints.
- Lesson 10 gains a last card pointing to Options › Safe-tile helper.
- "Counting fu" points to Scoring school. Opponents' play does not change.

## Review Focus

1. A deal in an advanced lesson that uses more than four copies of a tile, or puts a player at the wrong tile count. (Task 3/4 test `every advanced deal is legal`.)
2. A puzzle whose accepted tiles include a worse choice or miss an equally good one. (Task 3/4 tests per puzzle.)
3. Saved options from before this change (no `safetyHelper`). (Task 1 test `old options get With hints`.)
4. Helper "Off" during lesson 10 — lesson 10 must still show markers. (Task 2 test `lesson 10 still shows markers`.)
5. Lessons list at 667×375 with 18 lessons and an Advanced header — scrolls, Back reachable. (Task 2 e2e `lessons list fits`.)

---

### Task 1: Safe-tile helper

**Files:** Modify `src/app/settings.ts`, `src/app/options.ts`, `src/app/main.ts`, `src/road/road.ts`, `src/teach/lessons/content.ts`; Test `tests/road/road.test.ts`, `tests/app/settings.test.ts` (or the existing settings test), `e2e/settings.spec.ts`

**Interfaces:** `AppOptions.safetyHelper: 'always' | 'hints' | 'off'`; `export function safetyOn(o: { hints: boolean; safetyHelper: 'always'|'hints'|'off' }, s: RoadState, riichiExplained: boolean): boolean` in road.ts (before 'teaching' → true; always → true; off → false; hints → `effectiveTeaching(o,s).hints || riichiExplained`).

- [ ] **Step 1: Failing tests**: `safetyOn` table (6 cases incl. forced before 550); `old options get With hints` (normalize `{}` → 'hints'); e2e `the helper can stay on with hints off` (graduated; Options: Hints off, helper Always on → opponentRiichi preset shows `.safety` marks); lesson 10's last card text mentions "Safe-tile helper".
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** (Options: a select under the teaching switches, note "On until 550 road points" while locked). **Step 4: Run** — PASS. **Step 5: Commit** `"Safe-tile helper setting"`

### Task 2: Advanced lesson plumbing

**Files:** Modify `src/teach/lessons/types.ts`, `src/app/lessonRunner.ts`, `src/app/main.ts`, `src/app/menu.ts`, `src/road/road.ts`; Create `src/teach/lessons/advanced.ts` (empty list to start); Test `tests/teach/lessons.test.ts`, `tests/road/road.test.ts`, `e2e/lessons.spec.ts`

**Interfaces:** `Lesson` gains `advanced?: boolean; opponents?: [string, string, string]; hideSafety?: boolean`; `practice` gains `'lastHand'`; `ADVANCED_LESSONS: Lesson[]` exported from advanced.ts and appended to the lessons list; `lessonUnlock(id)`: 1–6 none, 7–12 'lessons2', 13+ 'star3'.

- [ ] **Step 1: Failing tests**: road `advanced lessons unlock at 800`; runner `hideSafety turns the markers off` and `lesson 10 still shows markers` (helper Off); e2e `lessons list shows an Advanced section with a Scoring school pointer` and `lessons list fits` (667×375). Unit: `a lastHand practice starts on East 4 with you 2nd, 2,000 behind` (pure `lastHandGame(rules, seed, players): GameState` in lessonRunner.ts).
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** Practice for advanced lessons: seat `opponents`, don't force the coach, East-only last hand for 'lastHand'. Lessons menu: "Advanced" heading before 13, and a line "Counting fu yourself? Scoring school teaches it." that opens Scoring school. **Step 4: Run** — PASS + existing lesson tests. **Step 5: Commit** `"Advanced lesson plumbing"`

### Task 3: Lessons 13–15

**Files:** Modify `src/teach/lessons/advanced.ts`; Test `tests/teach/advancedLessons.test.ts`

- [ ] **Step 1: Failing tests**: `every advanced deal is legal` (each step's deal: 13/14 tiles per seat as dealt, ≤4 copies of each kind across hands+melds+live); `cards are short` (≤3 sentences, 6–8 cards, 2–3 puzzles each); per-puzzle checks: lesson 15 puzzles accept exactly the discards with the most live winning/improving tiles (via `acceptance`); lessons 13–14 puzzles' accepted tiles are asserted literally with a comment naming the idea.
- [ ] **Step 2: Run** — FAIL. **Step 3: Write the three lessons** (copy per the spec's "Covers"). **Step 4: Run** — PASS. **Step 5: Commit** `"Lessons 13–15"`

### Task 4: Lessons 16–18 and the review document

**Files:** Modify `src/teach/lessons/advanced.ts`; Create `docs/teaching/advanced-lessons.md`; Test `tests/teach/advancedLessons.test.ts`

- [ ] **Step 1: Failing tests**: same deal/length checks for 16–18; `the review document is up to date` (generated from the lessons; `UPDATE_DOCS=1` rewrites it); e2e `lesson 13 runs to its practice hand` (puzzles answered, practice seats Eleonora, Salvatore and Lorenzo).
- [ ] **Step 2: Run** — FAIL. **Step 3: Write the three lessons + generator.** **Step 4: Run whole suite** — PASS. **Step 5: Commit** `"Lessons 16–18"`

---

## Closing checks

- `npx tsc --noEmit && SELFPLAY_WRC=40 SELFPLAY_ALL=10 npx vitest run && npx playwright test` green.
- Screenshots at 667×375: lessons list, a puzzle card in lesson 13 and 15, Options with the helper.
- Final review by a fresh reviewer; one fix pass.
- Update the private test page; ask the owner to review lesson wording (docs/teaching/advanced-lessons.md) and before pushing live.

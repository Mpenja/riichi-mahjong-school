# Hand review Implementation Plan

> **For agentic workers:** executed inline (native), as for earlier improvements.

**Goal:** a "Review hand" button on the results screen opens a step-through of the hand just played, all hands face-up, with each bot's real reason and gentle flags on clear mistakes of yours.

**Architecture:** the controller records `{seat, action, reason, state}` for every visible move of the current hand (pure data, `src/review/log.ts`). Pure functions turn a log into steps, key moments and your flags (`src/review/analyse.ts`). A screen (`src/app/handReview.ts`) draws a step through the real table renderer with a review view, plus a bottom control bar.

**Spec:** docs/superpowers/specs/2026-12-25-hand-review-design.md

## Global Constraints
- Same mistake margin as the daily puzzle: another discard at the same steps-to-ready keeps ≥ 4 more live tiles.
- Never grade good moves; flags are notes, not scores.
- Fits 667×375 and 568×320. Not in lessons.

## Review Focus
1. A hand that ends on the first move (abortive nine terminals, or a dealer tenhou) — review still opens with ≥1 step.
2. Calls and kans: the step after a pon shows the caller's discard reason; rinshan draws don't make empty steps.
3. Multiple ron (two winners): the winning step names both.
4. Flags never fire on a forced move (riichi tsumogiri, only one legal discard) or on your riichi-declare discard when that's the riichi choice.
5. Closing the review returns to the results with Next still working; resizing during review redraws.

---

### Task 1: Hand log (`src/review/log.ts`, controller)
- `interface LogStep { seat: Seat; action: Action; reason: string | null; before: RoundState; after: RoundState }`, `interface HandLog { start: RoundState; steps: LogStep[]; names: string[] }`.
- Controller: `lastHand: HandLog | null`, reset at round start, pushed in `step()` for every move except silent passes; bot reason from `decide(...).reason`.
- Test (tests/review/log.test.ts): run a seeded bot-only hand through a headless loop helper `recordHand(seed)`; every step's `after` equals applying its action to `before`; bot steps have non-empty reasons; final `after.result` is set.

### Task 2: Analysis (`src/review/analyse.ts`)
- `reviewSteps(log)`: draws folded into the next move of the same seat (one step per visible move).
- `moments(log)`: chips for riichi, chi/pon/kan, a seat becoming ready (shanten 0 first time), and the win/draw.
- `yourFlags(log)`: per your discard, the acceptance rule and the genbutsu rule, skipping forced moves and when you were ready.
- `readyOn(state, seat)`: waits when ready.
- Tests with crafted states for each rule, and Review Focus 1, 3, 4.

### Task 3: Screen and wiring
- `showHandReview(log, deps)`: bottom bar (⏮ ◀ slider ▶ ⏭, Close), chips over the slider, bubble with the step's text; renders via `renderer.render(reviewView(state), layout, backs)`.
- Results screen: optional `onReview` adds a "Review hand" button; main passes it for real games (not lessons).
- e2e (e2e/review.spec.ts): play a hand (`playOutHand`), open review, step, see a bot reason, jump with a chip, close back to results, Next works; fits 667×375.

### Task 4: Review, test page
- Full suites, fresh opus review, fixes test-first, update test page, ask before pushing.

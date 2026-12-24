# Stats Page and Fanfares Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tiered big-hand fanfares (every yakuman, first of each lower tier) and a five-tab stats page with graphs and the player's own power chart.

**Architecture:** A pure fanfare chooser (`src/road/fanfare.ts`) feeds a richer card renderer. A new stats record (`src/stats/`) is written per hand and per game alongside the play log; pure summary functions turn it into the numbers, series and chart each panel shows; the Stats screen and an in-house SVG line chart draw them.

**Tech Stack:** TypeScript strict, Vite, Vitest, Playwright, idb-keyval via `kvGet`/`kvSet`.

**Spec:** `docs/superpowers/specs/2026-12-24-stats-and-fanfares-design.md` (builds on `2026-12-24-road-design.md`, same branch)

## Global Constraints

- Fanfare copy exactly as the spec's table, `<han>` = real han; yonbaiman titled "<han> HAN YONBAIMAN!!!" on the sanbaiman card; kazoe yakuman → yakuman screen "Counted yakuman · <han> han".
- Yakuman fanfare every time; lower tiers only the first time. Only seat 0's wins; never in lessons. Reduce-motion: finished look, no movement.
- Stats count from this update; lesson practice never counts; unfinished games count their hands, not as games, no graph point.
- Power chart: each axis = the player's raw value placed on the twelve's raw scale (`scripts/cast-stats.raw.json`), clamped 1–5; needs 10 hands.
- Averages leave out hands lacking the field (never count missing as zero).
- Stats/fanfares never delay or block play when storage fails. Fits 667×375; no outside chart library.

## Review Focus

1. A double ron where the player is one winner, or a double yakuman: one fanfare per player win, names of every yakuman shown. (Task 1 test `double yakuman names both`.)
2. Storage failing: stats show this visit's hands from memory; no crash on an empty record. (Task 4 e2e `stats with storage off`.)
3. Zero data: every panel and graph shows its empty message, no NaN or "Infinity". (Task 3 test `empty stats have no NaN`.)
4. The player's raw value beyond the twelve's range (better than Rita, worse than Enzo): clamps to 5 / 1. (Task 3 test `power chart clamps`.)
5. A resumed saved game: its hands keep its game id and the finished game is recorded once. (Task 2 test `a game is recorded once`.)

---

### Task 1: Choosing and showing fanfares

**Files:** Create `src/road/fanfare.ts`; Modify `src/render/fanfare.ts`, `src/app/main.ts`, `src/app/style.css`, `src/teach/devPresets.ts`; Test `tests/road/fanfare.test.ts`, `e2e/road.spec.ts`

**Interfaces:**
- Produces: `export interface FanfareSpec { tier: 'mangan'|'haneman'|'baiman'|'sanbaiman'|'yakuman'; han: number; title: string; line1: string; line2: string; seals: string[]; yakuman?: { kanji: string; english: string }[]; counted?: boolean }`; `export function fanfareFor(score: HandScore, firstOfTier: boolean): FanfareSpec | null` (null below mangan, or a repeat lower tier); `showFanfare(spec: FanfareSpec, extra: { points?: number; tiles?: TileKind[] }): Promise<void>`.
- Yakuman names: from the existing yaku names table used by the result screen (kanji + English).

- [ ] **Step 1: Failing tests**: `mangan first time only` (limit mangan, han 5 → title 'MANGAN!', line1 '5 han. Look at you, scoring like a grown-up.'; firstOfTier false → null); `haneman copy` (han 7 → '7 HAN HANEMAN!!!', 'Che flexino qua!'); `yonbaiman uses the sanbaiman card` (limit yonbaiman, han 14 → tier sanbaiman, title '14 HAN YONBAIMAN!!!'); `yakuman every time` (firstOfTier false → spec, tier yakuman); `double yakuman names both` (yaku kokushi + suuankou hits → 2 names); `counted yakuman` (limit yakuman, no yakuman hit → counted true); e2e `a yakuman fanfare shows every time` (new preset `quickYakuman`: you wait on kokushi's 13th tile, the dealer throws it) — `.fanfare-yakuman` visible twice in two runs, names "Thirteen Orphans".
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** (port the mockup's CSS/markup; spark positions computed in code). **Step 4: Run** — PASS, plus existing `e2e/road.spec.ts`. **Step 5: Commit** `"Tiered fanfares; every yakuman"`

### Task 2: Recording stats

**Files:** Create `src/stats/record.ts`, `src/persist/stats.ts`; Modify `src/app/main.ts`; Test `tests/stats/record.test.ts`, `tests/persist/stats.test.ts`

**Interfaces:**
- Produces:
  - `export interface StatsHand { at: number; gameId: string; dealer: boolean; result: 'won'|'dealt_in'|'tsumo_against'|'draw_ready'|'draw_not_ready'|'other'; byTsumo?: boolean; han?: number; points?: number; limit?: Limit; yaku?: YakuId[]; dora?: number; red?: number; ura?: number; ippatsu?: boolean; hardWait?: boolean; paid?: number; paidToDealer?: boolean; paidIntoRiichi?: boolean; paidIntoIppatsu?: boolean; riichi: boolean; riichiFirst?: boolean; called: boolean; readyTurn?: number; riichiTurn?: number; winTurn?: number; scoreChange: number }`
  - `export interface StatsGame { id: string; at: number; place: 1|2|3|4; score: number; ruleset: string; placement: boolean }`
  - `export interface StatsData { v: 1; since: number; hands: StatsHand[]; games: StatsGame[] }`
  - `export function statsHandFor(g: GameState, gameId: string, track: { readyTurn?: number }): StatsHand`
  - `export function statsGameFor(g: GameState, placement: boolean): StatsGame`
  - `loadStats(): Promise<StatsData>`, `saveStats(d): Promise<void>` (key `'stats'`, caps 5000 hands / 2000 games), `addHand(d, h)`, `addGame(d, g)` (no duplicate game id).
- Game id = `String(g.seed)`. `riichiFirst` = your riichi discard came before any other seat's (by `seq`). `readyTurn` = your discard count when you were first ready (tracked in main at each of your turns). `hardWait` = the win's fu parts include the 'wait' part, as `src/sim/tournament.ts` does.

- [ ] **Step 1: Failing tests**: `a riichi tsumo win is recorded fully` (built state → byTsumo, limit, yaku ids, dora/red/ura, riichi, winTurn); `a deal-in records what you paid and to whom`; `a game is recorded once` (addGame twice same id → one); `bad saved stats load empty`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement**; main records hands in `onRoundEnd` and games in `onGameOver` (not in lessons), in memory first, saving in the background. **Step 4: Run** — PASS. **Step 5: Commit** `"Record stats per hand and game"`

### Task 3: Stats numbers (pure)

**Files:** Create `src/stats/summary.ts`; Test `tests/stats/summary.test.ts`

**Interfaces:**
- Produces: `overall(d)`, `winsTab(d)`, `handSizesTab(d)`, `paymentsTab(d)`, `yakuTab(d, rules)` each returning `{ title: string; rows: { label: string; value: string; share?: string }[]; since?: number }[]` (panels); `export type SeriesId = 'han'|'readyTurn'|'winScore'|'scoreChange'|'dealIn'`; `series(d, id): { gameAt: number; value: number }[]` (one point per finished game with data); `powerChart(d, raw: Record<string, CharStats>): RadarStats | null` (null under 10 hands); `mostLike(chart, castStats): string` (nearest by Euclidean distance on the five axes).

- [ ] **Step 1: Failing tests**: `places and shares` (4 games 1/1/2/4 → "2" and "50.0%", avg 2.00); `streaks`; `hand tiers`; `averages skip missing fields`; `empty stats have no NaN` (every panel value matches `/^[^N]*$/` and no "Infinity"); `power chart clamps` (raw deal-in 0 → defense 5; win rate 0 → 1); `mostLike picks the nearest`; `series has one point per finished game`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** Power axis: linear between the twelve's min and max raw value (defense inverted), clamped. **Step 4: Run** — PASS. **Step 5: Commit** `"Stats numbers"`

### Task 4: Stats screen and graphs

**Files:** Create `src/app/statsScreen.ts`, `src/render/lineChart.ts`; Modify `src/app/menu.ts` (Stats in Lookup), `src/app/main.ts`, `src/app/style.css`; Test `tests/render/lineChart.test.ts`, `e2e/stats.spec.ts`

**Interfaces:** `lineChartSvg(points: { x: number; y: number }[], opts: { yLabel: string; movingAvg: number }): string`; `showStats(d: StatsData, rules: Ruleset): Promise<void>`; `MenuChoice` gains `'stats'`.

- [ ] **Step 1: Failing tests**: unit `lineChart draws a line and a moving average` (two `<polyline>`s, axis labels); e2e `Stats opens on Overall with five tabs` (`.stats [role=tab]` count 5; empty message "Play 10 hands to see your chart"); `stats after a hand` (play `quickMangan`, then Stats → Wins shows "1" win; Hand sizes Mangan 1); `a graph opens` (Graph button → `.stats-graph svg`, fewer than 3 games → the "Play a few more games" message); `Yaku pages and explainers` (Yakuman page lists Kokushi greyed; tapping a name opens the explainer card); `fits at 667x375`; `stats with storage off`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run whole suite** — PASS. **Step 5: Commit** `"Stats screen and graphs"`

---

## Closing checks

- `npx tsc --noEmit && SELFPLAY_WRC=40 SELFPLAY_ALL=10 npx vitest run && npx playwright test` green.
- Screenshots at 667×375: each fanfare tier, a yakuman, each stats tab, a graph.
- Final review by a fresh reviewer; one fix pass.
- Update the private test page (not live) and ask the owner before pushing (road + stats go live together).

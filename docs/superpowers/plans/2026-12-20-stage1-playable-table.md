# Stage 1 — Playable Table Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An offline, installable web app in which one person plays a full WRC half-game against three ★ computer players on a landscape iPhone, with the auto-table deal, alternating yellow/blue tile sets, the center digital screen, tap-to-explain, save & resume, and tile sound effects — on a rules engine that already supports every ruleset option.

**Architecture:** A pure TypeScript rules engine (`src/engine`) with no DOM access, driven by immutable state + `applyAction` and emitting events. Computer players (`src/ai`) see only a `PlayerView`. Rendering is PixiJS for the flat table (`src/render`), with a small three.js overlay used only for the wall-rise moment. The app shell (`src/app`) wires engine → renderer → audio → persistence, and a service worker makes it work offline.

**Tech Stack:** TypeScript 5 (strict), Vite 6, Vitest, Playwright (Chromium + WebKit), PixiJS 8, three.js, idb-keyval, vite-plugin-pwa (Workbox), Web Audio API.

**Spec:** `docs/2026-12-20-riichi-teaching-app-design.md`

## Global Constraints

- Default ruleset is WRC (current edition); starting points 30,000; half-game (East + South); no red fives; ura dora only for a riichi winner; kan dora on; no abortive draws.
- Engine must support every ruleset option from day one: table flip (8,000 penalty), number of rounds, starting points, game ends on bust, red dora layouts, ura dora, kan dora, kuitan, multiple ron vs head-bump, abortive draws, nagashi mangan, kiriage mangan, double yakuman, renhou (off/mangan/yakuman), agari-yame.
- Table flip payout: 4,000 to the dealer and 2,000 to each other player (4,000 to each if the flipper is dealer); hand redealt, same dealer, no honba added, riichi sticks returned to owners.
- Two tile sets, **yellow-backed and blue-backed, alternating every hand**; back colors configurable, yellow/blue default.
- Every term shown as **kanji · romanized · English**.
- Computer players never read hidden information (other hands, wall order, ura dora).
- Fully offline after first load; landscape iPhone primary; oldest target iPhone XR / 11 on iOS 16+; app + assets under ~40 MB.
- Tile art original; sound effects CC0 only; no code, art, sound or names from *Riichi Mahjong* (Flyout Studios).
- No purchases, ads, timers or network calls at runtime.
- Respect `prefers-reduced-motion`: skip animations to their final frame.

## Review Focus

1. **App closed mid-claim-window or mid-animation** → on reopen, the game resumes at the last stable decision point, never with a half-applied action. Test in Task 12.
2. **Small or portrait screens** (iPhone SE 667×375, any portrait) → portrait shows a "rotate your phone" screen; landscape SE fits with no overlapping zones. Tests in Task 14 and Task 18.
3. **Rare rule paths** — chankan, rinshan kaihou, haitei/houtei, riichi refused with <4 tiles left in the wall or <1,000 points, four kans, multiple ron under both options. Tests in Tasks 8 and 9.
4. **Rapid or out-of-turn taps** (double-tap discards two tiles; tapping during a bot turn) → only one action accepted, only on the human's decision. Test in Task 15.
5. **Storage unavailable** (private mode, quota full) → game still plays; a one-time notice says progress won't be saved. Test in Task 12.

---

### Task 1: Project scaffold and tile model

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `.gitignore`
- Create: `src/engine/tiles.ts`
- Test: `tests/engine/tiles.test.ts`

**Interfaces:**
- Produces:
  - `type TileKind = number` — 0–8 man 1–9, 9–17 pin, 18–26 sou, 27–30 winds E S W N, 31–33 dragons haku, hatsu, chun.
  - `interface Tile { id: number /* 0..135 */; kind: TileKind; red: boolean }`
  - `parseKinds(s: string): TileKind[]` — notation `"123m456p789s1234567z"`; `0` means a red five (kind 5 of that suit).
  - `parseTiles(s: string): Tile[]` — as above, with ids assigned and `red` set for `0`.
  - `toCounts(kinds: TileKind[]): number[]` (length 34)
  - `doraFromIndicator(k: TileKind): TileKind` — 9→1 within a suit; winds E→S→W→N→E; dragons haku→hatsu→chun→haku.
  - `termForTile(k: TileKind): Term` (see Task 16 for `Term`; until then return `{kanji, romaji, english}`)
  - `isTerminalOrHonor(k)`, `isHonor(k)`, `suitOf(k): 'm'|'p'|'s'|'z'`, `rankOf(k): number`

- [ ] **Step 1:** `git init`, scaffold Vite + TS (strict) + Vitest; commit the spec and this plan.
- [ ] **Step 2: Write the failing tests**

```ts
test('parseKinds', () => {
  expect(parseKinds('19m19p19s1234567z')).toEqual([0,8,9,17,18,26,27,28,29,30,31,32,33]);
});
test('red five', () => {
  const t = parseTiles('0p');
  expect(t[0].kind).toBe(13); expect(t[0].red).toBe(true);
});
test('dora wraps', () => {
  expect(doraFromIndicator(8)).toBe(0);   // 9m -> 1m
  expect(doraFromIndicator(30)).toBe(27); // N -> E
  expect(doraFromIndicator(33)).toBe(31); // chun -> haku
  expect(doraFromIndicator(15)).toBe(16); // 7p -> 8p (mockup example)
});
test('tile names', () => {
  expect(termForTile(9)).toMatchObject({ romaji: 'ii-pin', english: '1 dot' });
  expect(termForTile(27)).toMatchObject({ kanji: '東', romaji: 'ton', english: 'East wind' });
});
```

- [ ] **Step 3:** Run `npx vitest run tests/engine/tiles.test.ts` → FAIL.
- [ ] **Step 4:** Implement `src/engine/tiles.ts`.
- [ ] **Step 5:** Run tests → PASS. Commit `"scaffold and tile model"`.

---

### Task 2: Ruleset and WRC preset

**Files:**
- Create: `src/engine/rules.ts`
- Test: `tests/engine/rules.test.ts`

**Interfaces:**
- Produces:

```ts
interface Ruleset {
  id: string; name: string;
  rounds: 1 | 2;                    // 1 = East only, 2 = half-game
  startingPoints: number;
  returnPoints: number;             // for oka
  uma: [number, number, number, number]; // in thousands
  endOnBust: boolean;
  redFives: { m: number; p: number; s: number };
  uraDora: boolean; kanDora: boolean;
  tableFlip: boolean;               // penalty fixed at 8000
  kuitan: boolean;
  multipleRon: 'multiple' | 'headBump';
  abortiveDraws: boolean;
  nagashiMangan: boolean;
  kiriageMangan: boolean;
  doubleYakuman: boolean;
  renhou: 'off' | 'mangan' | 'yakuman';
  agariYame: boolean;
  leftoverRiichiSticks: 'firstPlace' | 'lost';
  riichiMinWallTiles: 4; riichiCost: 1000; honbaRon: 300; notenPenaltyTotal: 3000;
}
const WRC: Ruleset;
function validateRuleset(r: Ruleset): string[]; // [] when valid
```

- [ ] **Step 1: Verify the WRC values** against the current official WRC rulebook (worldriichi.org). Put a comment with the rulebook section next to each field. Expected values: rounds 2, startingPoints 30000, returnPoints 30000, uma [15,5,-5,-15], endOnBust false, redFives {0,0,0}, uraDora true, kanDora true, tableFlip false, kuitan true, abortiveDraws false. Copy `multipleRon`, `nagashiMangan`, `kiriageMangan`, `doubleYakuman`, `renhou`, `agariYame` and `leftoverRiichiSticks` from the rulebook. If the rulebook contradicts any expected value, the rulebook wins; update the test to match.
- [ ] **Step 2: Failing tests:** `WRC` has the verified values; `validateRuleset(WRC)` is `[]`; `validateRuleset({...WRC, startingPoints: -1})` is non-empty; `validateRuleset({...WRC, redFives:{m:1,p:5,s:1}})` is non-empty (max 4 per suit).
- [ ] **Step 3:** Run → FAIL. **Step 4:** Implement. **Step 5:** Run → PASS. Commit `"ruleset model and WRC preset"`.

---

### Task 3: Seeded RNG, wall, dice and deal

**Files:**
- Create: `src/engine/rng.ts`, `src/engine/wall.ts`
- Test: `tests/engine/wall.test.ts`

**Interfaces:**
- Consumes: `Tile`, `Ruleset`.
- Produces:
  - `createRng(seed: number): Rng` with `next(): number` (0–1) and `int(n): number` (mulberry32).
  - `buildTileSet(rules: Ruleset): Tile[]` — 136 tiles; red fives marked per `rules.redFives`.
  - `rollDice(rng): [number, number]`
  - `buildWall(rules, rng, dealerSeat: Seat): Wall`, where `type Seat = 0|1|2|3` (0 = the human, counter-clockwise) and

```ts
interface Wall {
  live: Tile[];            // draw order
  dead: Tile[];            // 14 tiles
  doraIndicators: Tile[];  // revealed, starts with 1
  uraIndicators: Tile[];   // hidden, same count as doraIndicators
  rinshanRemaining: number;// 4
  dice: [number, number];
  breakSide: Seat;         // whose wall breaks: (dealer + sum - 1) mod 4, counter-clockwise
  breakStack: number;      // stacks counted from that wall's right end = dice sum
}
```

  - `dealHands(wall): { hands: Tile[][]; wall: Wall }` — dealer gets 14, others 13; dealt in groups of 4 (3 rounds), then 1 each, then the dealer's extra.
  - `drawLive(wall)`, `drawRinshan(wall)`, `revealKanDora(wall)`.

- [ ] **Step 1: Failing tests:**
  - Same seed → identical wall; different seed → different wall.
  - 136 tiles, each kind ×4; with `redFives {1,2,1}` exactly 4 red tiles (one 5m, two 5p, one 5s).
  - After the deal: `live.length === 70`, `dead.length === 14`, one dora indicator.
  - Dice sum 9, dealer 0 → `breakSide === 0` (the dealer's own wall: counting counter-clockwise from the dealer, 1, 5, 9 are self).
  - After 4 `drawRinshan`, a 5th throws.
- [ ] **Steps 2–4:** Run → FAIL; implement; run → PASS. Commit `"wall, dice and deal"`.

---

### Task 4: Hand decomposition (agari)

**Files:**
- Create: `src/engine/agari.ts`
- Test: `tests/engine/agari.test.ts`

**Interfaces:**
- Consumes: `TileKind`, `toCounts`.
- Produces:

```ts
type Meld = { type: 'chi'|'pon'|'kan'; kinds: TileKind[]; open: boolean; from?: Seat };
type Block = { type: 'run'|'triplet'; first: TileKind };
type Decomposition =
  | { form: 'standard'; pair: TileKind; blocks: Block[] }
  | { form: 'chiitoitsu'; pairs: TileKind[] }
  | { form: 'kokushi'; pair: TileKind };
function decompose(concealed: TileKind[], melds: Meld[]): Decomposition[]; // all of them; [] = not complete
```

- [ ] **Step 1: Failing tests:** `decompose(parseKinds('123m456p789s11122z'), [])` has length 1 (standard). `'111222333m11p'` + one open pon returns both the triplet reading and the run reading (2 decompositions, since `111222333` can be 3 triplets or 3 runs). `'1122m3344p5566s77z'` → chiitoitsu. `'119m19p19s1234567z'` → kokushi. `'1111m2233p4455s66z'` → `[]` (four of a kind isn't two pairs for chiitoitsu). `'123m456p789s1112z'` → `[]`.
- [ ] **Steps 2–4:** FAIL → implement (recursive extraction on counts) → PASS. Commit `"agari decomposition"`.

---

### Task 5: Shanten, waits and tile acceptance

**Files:**
- Create: `src/engine/shanten.ts`
- Test: `tests/engine/shanten.test.ts`

**Interfaces:**
- Produces:
  - `shanten(concealed: TileKind[], meldCount: number): number` — min over standard, chiitoitsu (only if `meldCount === 0`) and kokushi (same). −1 = complete, 0 = tenpai.
  - `waits(concealed13: TileKind[], meldCount: number): TileKind[]` — kinds that complete the hand, excluding kinds of which the player already holds all 4.
  - `acceptance(concealed: TileKind[], meldCount: number, visible: number[]): { kind: TileKind; remaining: number }[]` — tiles that lower shanten, with remaining = 4 − visible count.
- [ ] **Step 1: Failing tests:** `shanten('123m456p789s1122z')` = 0 with `waits` = [1z, 2z] (kinds 27, 28). `'1112345678999m'` waits = all of 1–9m (nine-sided wait). `'123456789m1234z'` = 1. Chiitoitsu one-away: `'1122m3344p5566s7z'` = 0 with waits [7z]. `acceptance` subtracts visible tiles.
- [ ] **Steps 2–4:** FAIL → implement → PASS. Commit `"shanten and waits"`.

---

### Task 6: Yaku detection

**Files:**
- Create: `src/engine/yaku.ts`, `src/engine/winContext.ts`
- Test: `tests/engine/yaku.test.ts`

**Interfaces:**
- Consumes: `Decomposition`, `Meld`, `Ruleset`.
- Produces:

```ts
interface WinContext {
  concealed: TileKind[];        // includes the winning tile
  melds: Meld[];
  winTile: TileKind; byTsumo: boolean;
  seatWind: TileKind; roundWind: TileKind; isDealer: boolean;
  riichi: 'none'|'riichi'|'double'; ippatsu: boolean;
  haitei: boolean; houtei: boolean; rinshan: boolean; chankan: boolean;
  tenhou: boolean; chiihou: boolean; renhou: boolean;
  doraIndicators: TileKind[]; uraIndicators: TileKind[]; redCount: number;
  rules: Ruleset;
}
type YakuId = 'riichi'|'double_riichi'|'ippatsu'|'menzen_tsumo'|'pinfu'|'tanyao'|'iipeikou'
 |'yakuhai_haku'|'yakuhai_hatsu'|'yakuhai_chun'|'yakuhai_seat'|'yakuhai_round'
 |'haitei'|'houtei'|'rinshan'|'chankan'|'chanta'|'ittsu'|'sanshoku'|'sanshoku_doukou'
 |'toitoi'|'sanankou'|'sankantsu'|'chiitoitsu'|'honroutou'|'shousangen'|'honitsu'
 |'junchan'|'ryanpeikou'|'chinitsu'|'renhou'
 |'kokushi'|'kokushi_13'|'suuankou'|'suuankou_tanki'|'daisangen'|'shousuushii'|'daisuushii'
 |'tsuuiisou'|'chinroutou'|'ryuuiisou'|'chuuren'|'chuuren_9'|'suukantsu'|'tenhou'|'chiihou';
interface YakuHit { id: YakuId; han: number; yakuman: number /* 0, 1 or 2 */ }
function detectYaku(ctx: WinContext, d: Decomposition): YakuHit[];
function bestYaku(ctx: WinContext): { decomposition: Decomposition; yaku: YakuHit[] } | null; // null = no yaku
```

Dora is not a yaku; it is counted in Task 7. Open-hand reductions: chanta, ittsu, sanshoku, honitsu, junchan, chinitsu each lose 1 han when open. Double-yakuman ids count 2 only when `rules.doubleYakuman`. `renhou` returns per `rules.renhou` (off → not awarded; mangan → 5 han; yakuman → 1). Tanyao when open only if `rules.kuitan`.

- [ ] **Step 1: Failing tests** (one hand per yaku family, at least):
  - Closed `'234m345p456s22s67s'` + ron on 8s, riichi, seat S, round E → exactly {riichi, tanyao, pinfu}.
  - Closed `'234m345p456s22s68s'` + ron on 7s (kanchan), riichi → exactly {riichi, tanyao} (no pinfu).
  - Open tanyao: awarded when `kuitan: true`, absent when `kuitan: false`.
  - Haku pon + any complete hand → `yakuhai_haku` 1 han.
  - Double East (seat E, round E, East triplet) → two yakuhai hits.
  - Closed honitsu 3 han, open 2 han.
  - `'119m19p19s1234567z'` + win 9m → kokushi 1; waiting on any of the 13 (13-sided) → `kokushi_13` with yakuman 2 when `doubleYakuman`, 1 otherwise.
  - Complete hand with no yaku (open, no yakuhai, not tanyao) → `bestYaku` returns `null`.
  - Ura dora never affects yaku.
- [ ] **Steps 2–4:** FAIL → implement → PASS. Commit `"yaku detection"`.

---

### Task 7: Fu, han and payments

**Files:**
- Create: `src/engine/score.ts`
- Test: `tests/engine/score.test.ts`

**Interfaces:**
- Consumes: `WinContext`, `bestYaku`, `doraFromIndicator`.
- Produces:

```ts
type FuPart = { id: 'base'|'closed_ron'|'tsumo'|'meld'|'wait'|'pair'|'open_pinfu'|'chiitoitsu'|'round_up'; fu: number; detail?: string };
type Limit = 'mangan'|'haneman'|'baiman'|'sanbaiman'|'yakuman'|null;
interface HandScore {
  yaku: YakuHit[]; dora: number; ura: number; red: number;
  han: number; fu: number; fuParts: FuPart[]; limit: Limit; yakumanCount: number;
  basePoints: number;
}
function scoreHand(ctx: WinContext): HandScore | null;  // null = no yaku
function basePoints(han: number, fu: number, rules: Ruleset): { base: number; limit: Limit };
interface Payment { from: Seat; to: Seat; amount: number }
function payments(score: HandScore, winner: Seat, dealer: Seat, byTsumo: boolean,
  loser: Seat | null, honba: number, riichiSticks: number): Payment[]; // riichi sticks as a payment from the "table" seat: use from = -1
```

Rounding: base = fu × 2^(han+2), capped at 2,000 (mangan); ron pays 4× base (6× for dealer), tsumo splits 1×/2× (dealer 2× each), all rounded up to 100. Limits: 5 han mangan, 6–7 haneman (3,000), 8–10 baiman (4,000), 11–12 sanbaiman (6,000), 13+ counted yakuman (8,000 × count; WRC kazoe value per rulebook). Kiriage when on: 4 han 30 fu and 3 han 60 fu become mangan.

- [ ] **Step 1: Failing tests** (exact values):
  - `basePoints(1,30)` → 240; non-dealer ron 1,000; dealer ron 1,500.
  - 3 han 30 fu non-dealer ron 3,900; tsumo 1,000/2,000.
  - 4 han 30 fu non-dealer ron 7,700 with kiriage off; 8,000 with kiriage on.
  - Dealer mangan ron 12,000; dealer 2 han 30 fu tsumo 1,000 all.
  - Riichi + tsumo + pinfu (20 fu, 3 han), non-dealer → 700/1,300.
  - Chiitoitsu always 25 fu; 2 han 25 fu ron 1,600.
  - Open hand with no fu → 30 fu (`open_pinfu` part).
  - Closed ron adds 10; kanchan/penchan/tanki wait +2; dragon pair +2; seat-and-round-wind pair: the value from the WRC rulebook.
  - Honba 2: ron +600 from the loser; tsumo +200 from each payer.
  - 2 riichi sticks on the table → winner receives +2,000.
  - Ura dora counted only when `riichi !== 'none'` and `rules.uraDora`.
- [ ] **Steps 2–4:** FAIL → implement → PASS. Commit `"fu, han and payments"`.

---

### Task 8: Calls, furiten and riichi legality

**Files:**
- Create: `src/engine/calls.ts`, `src/engine/furiten.ts`
- Test: `tests/engine/calls.test.ts`, `tests/engine/furiten.test.ts`

**Interfaces:**
- Produces:
  - `chiOptions(hand: Tile[], discard: Tile, fromLeft: boolean): Tile[][]` — only from the player to the left (kamicha).
  - `ponOption(hand, discard): Tile[] | null`, `openKanOption(hand, discard)`, `closedKanOptions(hand)`, `addedKanOptions(hand, melds)`.
  - `forbiddenDiscardsAfterCall(call: Meld, hand: Tile[]): TileKind[]` — no swap-calling (kuikae), per WRC.
  - `riichiKanAllowed(handBefore: Tile[], drawn: Tile, waitsBefore: TileKind[]): boolean` — only if the waits don't change.
  - `furitenState(p: { waits: TileKind[]; ownDiscards: TileKind[]; passedSinceOwnTurn: TileKind[]; passedAfterRiichi: TileKind[]; riichi: boolean }): { furiten: boolean; reason: 'own_discard'|'temporary'|'riichi_permanent'|null; tile?: TileKind }`
  - `canRiichi(p: { closed: boolean; shanten: number; points: number; liveWallRemaining: number; rules: Ruleset }): { ok: boolean; reason?: 'open'|'not_tenpai'|'points'|'wall' }`
- [ ] **Step 1: Failing tests:**
  - Chi is offered only when `fromLeft`; pon from anyone.
  - After chi 4-5 on 3m, 3m and 6m are forbidden discards that turn.
  - Waiting on 3p/6p with 6p in own discards → `{furiten:true, reason:'own_discard', tile:6p}` (the spec's teaching example).
  - Passing a winning tile → temporary furiten until own next draw; after riichi → permanent.
  - `canRiichi` refuses with 3 tiles left (`'wall'`) and with 900 points (`'points'`); allows with 4 tiles and 1,000.
- [ ] **Steps 2–4:** FAIL → implement → PASS. Commit `"calls, furiten, riichi legality"`.

---

### Task 9: Round state machine

**Files:**
- Create: `src/engine/round.ts`, `src/engine/events.ts`, `src/engine/view.ts`
- Test: `tests/engine/round.test.ts`

**Interfaces:**
- Consumes: Tasks 1–8.
- Produces:

```ts
type Action =
  | { type: 'discard'; tileId: number; riichi?: boolean }
  | { type: 'tsumo' } | { type: 'ron' }
  | { type: 'chi'; tileIds: [number, number] } | { type: 'pon' }
  | { type: 'kan'; kind: TileKind; variant: 'closed'|'added'|'open' }
  | { type: 'pass' } | { type: 'tableFlip' };
type Awaiting = { kind: 'turn'; seat: Seat } | { kind: 'claims'; seats: Seat[]; discard: Tile } | { kind: 'done' };
interface RoundState { /* hands, melds, discards (with riichi-sideways flags and "called" flags), wall,
  dealer, roundWind, roundNumber, honba, riichiSticks, scores, riichi flags, ippatsu flags,
  firstGoAround, furiten tracking, tileSet: 'A'|'B', awaiting, result?: RoundResult */ }
type RoundResult =
  | { type: 'win'; wins: { seat: Seat; from: Seat | null; score: HandScore }[]; payments: Payment[] }
  | { type: 'exhaustive'; tenpai: Seat[]; nagashi: Seat[]; payments: Payment[] }
  | { type: 'abortive'; reason: 'kyuushu'|'suufon'|'suucha_riichi'|'suukaikan'|'sanchahou' }
  | { type: 'tableFlip'; seat: Seat; payments: Payment[] };
function startRound(input: { rules: Ruleset; seed: number; dealer: Seat; roundWind: TileKind;
  roundNumber: number; honba: number; riichiSticks: number; scores: number[]; tileSet: 'A'|'B' }): RoundState;
function legalActions(s: RoundState, seat: Seat): Action[];
function applyAction(s: RoundState, seat: Seat, a: Action): { state: RoundState; events: GameEvent[] };
function viewFor(s: RoundState, seat: Seat): PlayerView; // own hand + all public info only
```

`GameEvent` is a discriminated union the renderer and audio consume: `deal`, `draw`, `discard`, `call`, `kan`, `doraReveal`, `riichi`, `win`, `exhaustiveDraw`, `abortiveDraw`, `tableFlip`. Each carries enough to animate and speak (tile, seat, sideways flag).

Claim resolution: collect every claimant's response, then ron > pon/kan > chi. Several rons follow `rules.multipleRon`; under `headBump` the first in turn order from the discarder wins. Triple ron under `abortiveDraws` → `sanchahou` abortive. Chankan is allowed on an added kan only. A riichi declaration fails if its discard is ronned (no stick is paid).

- [ ] **Step 1: Failing tests** (seeded or hand-built states):
  - A turn: dealer discards → claims window → all pass → next seat draws.
  - Ron beats pon on the same discard.
  - Double ron: both win when `multiple`; only the next seat in turn order wins when `headBump`.
  - Riichi tile ronned → `riichiSticks` unchanged and the declarer keeps 1,000.
  - Added kan robbed → `chankan` in the win's yaku.
  - Kan → rinshan draw, plus kan dora revealed per `rules.kanDora` (open/added kan dora revealed after the discard, closed kan immediately).
  - Last tile drawn and discarded → `exhaustive`; payments 3,000 split between noten and tenpai players (1 tenpai: 1,000 each to them; 2: 1,500 each; 3: 3,000 from the noten player).
  - With `abortiveDraws: false`, nine different terminals at the first draw offer no abortive draw action.
  - `tableFlip` when `rules.tableFlip`: the non-dealer flipper pays 4,000 to the dealer and 2,000 to each other player; sticks returned; not legal when the rule is off.
  - `viewFor(s, 1)` contains no other player's concealed tiles and no live-wall or ura tiles (assert by JSON-stringifying and checking that none of those tile ids appear).
- [ ] **Steps 2–4:** FAIL → implement → PASS. Commit `"round state machine"`.

---

### Task 10: Game flow and final placement

**Files:**
- Create: `src/engine/game.ts`
- Test: `tests/engine/game.test.ts`

**Interfaces:**
- Produces:

```ts
interface GameState { rules: Ruleset; seed: number; players: PlayerSlot[]; scores: number[];
  dealer: Seat; roundWind: TileKind; roundNumber: number; honba: number; riichiSticks: number;
  handIndex: number; round: RoundState; over: boolean }
type PlayerSlot = { seat: Seat; kind: 'human' } | { seat: Seat; kind: 'bot'; botId: string };
function newGame(rules: Ruleset, seed: number, players: PlayerSlot[]): GameState;
function advanceAfterRound(g: GameState): GameState; // next hand, or over = true
function finalStandings(g: GameState): { seat: Seat; points: number; place: 1|2|3|4; result: number }[];
```

Tile set: `handIndex % 2 === 0 ? 'A' : 'B'` (A = yellow backs, B = blue). Dealer repeats when it wins or is tenpai at an exhaustive draw (honba +1); a non-dealer win passes the deal and resets honba to 0; a noten exhaustive draw passes the deal with honba +1. Abortive draw: same dealer, honba +1. Table flip: same dealer, honba unchanged. The game ends after the last round's 4th hand, on bust if `endOnBust`, or by agari-yame if enabled and taken. Ties in placement go to the seat nearer the first dealer. `result` = (points − returnPoints)/1000 + uma.

- [ ] **Step 1: Failing tests:** tile sets alternate A, B, A across three hands; a dealer win → same dealer, honba 1; S4 non-dealer win → `over`; bust under `endOnBust: true` ends the game; WRC final standings for scores [45000, 30000, 25000, 20000] → results [+30, +5, −10, −25]; the total of all scores is conserved across hands (excluding riichi sticks still on the table).
- [ ] **Steps 2–4:** FAIL → implement → PASS. Commit `"game flow and placement"`.

---

### Task 11: ★ computer players and simulation

**Files:**
- Create: `src/ai/personality.ts`, `src/ai/basicBot.ts`, `src/ai/danger.ts`
- Test: `tests/ai/basicBot.test.ts`, `tests/sim/selfplay.test.ts`

**Interfaces:**
- Consumes: `PlayerView`, `legalActions`, `shanten`, `acceptance`.
- Produces:

```ts
interface Personality { id: string; name: string; stars: 1|2|3;
  callEagerness: number; foldThreshold: number; bigHandBias: number; riichiEagerness: number; }
const STAR1: Personality[]; // enzo, martina, paolo, giulia — spec §6.8 styles
interface BotDecision { action: Action; reason: string } // plain-English reason, used by teaching in stage 2
function decide(view: PlayerView, legal: Action[], p: Personality, rng: Rng): BotDecision;
function tileDanger(view: PlayerView, k: TileKind): number; // 0 = genbutsu vs every riichi player … 1
```

Discard choice: lowest shanten, then highest acceptance, adjusted by personality. Fold: when an opponent is in riichi and `tileDanger` of the best push tile exceeds `foldThreshold` (shaped by shanten), discard the lowest-danger tile. ★ styles: Enzo `foldThreshold 1.0` (never folds), Martina `callEagerness 0.9`, Paolo `bigHandBias 0.8`, Giulia `foldThreshold 0.1`. Always win when a win is legal.

- [ ] **Step 1: Failing tests:**
  - Always takes a legal `tsumo`/`ron`.
  - From `'123m456p789s1135z'` + drawn 1z, discards 3z or 5z (keeps the tenpai shape).
  - Giulia, facing a riichi, discards a genbutsu tile when one is held.
  - Every `decide` returns an action contained in `legal` and a non-empty `reason`.
- [ ] **Step 2: Self-play test** (`selfplay.test.ts`): 200 seeded 4-bot half-games under WRC, plus 50 under a ruleset with every option flipped (red fives 1/2/1, kiriage, headBump, abortive draws, nagashi, double yakuman, renhou yakuman, tableFlip off). Each must finish without throwing, conserve points, and never call `decide` with an empty `legal`. Timeout 120 s.
- [ ] **Steps 3–4:** Implement → PASS. Commit `"star-1 bots and self-play"`.

---

### Task 12: Save and resume

**Files:**
- Create: `src/persist/save.ts`
- Test: `tests/persist/save.test.ts`

**Interfaces:**
- Produces:

```ts
interface SavedGame { version: 1; savedAt: number; game: GameState; summary: { roundLabel: string; honba: number } } // "East 2"
function saveGame(g: GameState): Promise<{ ok: boolean }>;
function loadGame(): Promise<SavedGame | null>;
function clearGame(): Promise<void>;
function storageAvailable(): Promise<boolean>;
```

Save only at stable decision points: after each `applyAction` whose resulting `awaiting` is a `turn` or `claims` for the human, and at round end. Never save during an animation. Uses idb-keyval; ignores (with `ok:false`) any storage error.

- [ ] **Step 1: Failing tests** (fake-indexeddb):
  - A save/load round trip deep-equals the original.
  - `summary.roundLabel` for roundWind S, roundNumber 2 → `"South 2"`.
  - A corrupt record or `version !== 1` → `loadGame()` returns `null`.
  - Review Focus 1: a state awaiting human claims, saved then loaded, has `legalActions` identical to the original's.
  - Review Focus 5: with IndexedDB throwing, `saveGame` resolves `{ok:false}` and doesn't throw.
- [ ] **Steps 2–4:** FAIL → implement → PASS. Commit `"save and resume"`.

---

### Task 13: Original tile art and backs

**Files:**
- Create: `src/render/tileArt.ts`
- Test: `tests/render/tileArt.test.ts`

**Interfaces:**
- Produces:
  - `tileFaceSvg(k: TileKind, red: boolean): string` — original SVG drawings: man (number kanji + 萬), pin (circles), sou (bamboo sticks; 1s a stylized original bird), winds/dragons (kanji; haku a blank framed face).
  - `tileBackSvg(color: string): string`
  - `DEFAULT_BACKS = { A: '#E9B949' /* yellow */, B: '#2F6DB5' /* blue */ }`
- [ ] **Step 1: Failing tests:** all 34 kinds produce valid SVG (DOMParser, no `parsererror`); red fives use a red fill; faces are distinct strings for all 34 kinds.
- [ ] **Steps 2–4:** FAIL → implement → PASS. Commit `"original tile art"`.

---

### Task 14: Table layout (pure)

**Files:**
- Create: `src/render/layout.ts`
- Test: `tests/render/layout.test.ts`

**Interfaces:**
- Produces:

```ts
type Rect = { x: number; y: number; w: number; h: number };
interface TableLayout { hand: Rect; handTile: { w: number; h: number }; opponents: Rect[]; // seats 1..3
  ponds: Rect[]; walls: Rect[]; center: Rect; callout: Rect; actionBar: Rect; playerLabel: Rect }
function computeTableLayout(width: number, height: number): TableLayout;
```

Proportions from spec §6.3 "Approved mockup layout": hand along the bottom, hand tile ≈ 13% of the height, walls a square ≈ the middle 40% of the width × 60% of the height, center screen inside the walls, callout to the right of the walls and never overlapping a pond, opponents' backs on the top, left and right edges.

- [ ] **Step 1: Failing tests** at 844×390, 896×414 and 667×375 (Review Focus 2): handTile.h within 12–14% of the height; no two of {hand, ponds[i], walls[i], center, callout, actionBar} intersect; everything inside the viewport.
- [ ] **Steps 2–4:** FAIL → implement → PASS. Commit `"table layout"`.

---

### Task 15: Table renderer and input

**Files:**
- Create: `src/render/table.ts`, `src/render/centerScreen.ts`, `src/render/input.ts`
- Test: `tests/render/input.test.ts`, `e2e/table.spec.ts`

**Interfaces:**
- Consumes: `computeTableLayout`, `tileFaceSvg`, `tileBackSvg`, `RoundState`, `GameEvent`.
- Produces:
  - `class TableRenderer { constructor(app: PIXI.Application); render(view: PlayerView, layout: TableLayout, backs: {A:string;B:string}): void; play(events: GameEvent[]): Promise<void>; onTap(cb: (target: HitTarget) => void): void }`
  - `type HitTarget = { kind: 'handTile'; tileId: number } | { kind: 'action'; action: Action } | { kind: 'term'; termId: TermId }` (TermId from Task 16)
  - `class InputGate { constructor(); offer(legal: Action[]): Promise<Action>; tap(t: HitTarget): void }` — resolves once, then ignores further taps until the next `offer`.

The center screen draws each seat's wind and score facing that seat, the round as e.g. `東1局`, `N本場 · 残 NN`, riichi sticks, and dice as LED pips (red pips on 1 and 4). Discards: 6 per row; riichi tile sideways; called tiles dimmed. Action bar buttons for chi/pon/kan/riichi/tsumo/ron/pass, with labels in kanji + romaji (e.g. `ポン Pon`).

- [ ] **Step 1: Failing tests (Review Focus 4):** `InputGate` resolves with the first valid tap; a second tap before the next `offer` is ignored; a tap whose action isn't in `legal` is ignored; with no pending `offer` (a bot's turn), taps are ignored.
- [ ] **Step 2: E2E** (Playwright, WebKit, 844×390): start a game with seed 1 → 13 or 14 hand tiles visible; tapping a tile on the human's turn removes it from the hand and adds it to the pond.
- [ ] **Steps 3–4:** Implement → PASS. Commit `"table renderer and input"`.

---

### Task 16: Tap-to-explain glossary and cards

**Files:**
- Create: `src/explain/glossary.ts`, `src/explain/card.ts`
- Test: `tests/explain/glossary.test.ts`

**Interfaces:**
- Produces:

```ts
type TermId = YakuId | 'seat_wind' | 'round_wind' | 'dealer' | 'dora' | 'dora_indicator' | 'ura_dora'
  | 'dead_wall' | 'honba' | 'riichi_stick' | 'wall_count' | 'riichi' | 'tenpai' | 'furiten'
  | 'chi' | 'pon' | 'kan' | 'ron' | 'tsumo' | 'mangan' | 'haneman' | 'baiman' | 'sanbaiman' | 'yakuman' | 'han' | 'fu';
interface Term { kanji: string; romaji: string; english: string; body: string; lessonId: string | null }
const GLOSSARY: Record<TermId, Term>;
function showExplainer(termId: TermId, context?: Record<string, string>): void; // overlay card; "Show lesson →" hidden while lessonId is null (lessons arrive in stage 2)
```

Card format from spec §6.6, e.g. 東 · Ton · East seat (dealer), then a short plain-language body. Body text for seat and dealer is filled in from the context (e.g. "You're the dealer this hand").

- [ ] **Step 1: Failing tests:** every `TermId` and every `YakuId` has an entry with non-empty kanji, romaji, english and body; `GLOSSARY.tanyao` matches `{kanji:'断幺九', romaji:'Tanyao', english:'All Simples'}`; the renderer exposes a hit target for the seat wind, dora indicator, dead wall, honba, riichi sticks, wall count, sideways discards and called sets (assert against the list of `HitTarget`s `TableRenderer` registers for a seeded mid-round state).
- [ ] **Steps 2–4:** FAIL → implement → PASS. Commit `"tap-to-explain"`.

---

### Task 17: Deal sequence with 3D wall rise, and result screen

**Files:**
- Create: `src/render/dealSequence.ts`, `src/render/deal3d.ts`, `src/render/resultScreen.ts`
- Test: `tests/render/dealSequence.test.ts`

**Interfaces:**
- Produces:
  - `type DealStep = 'dice' | 'wallsRise' | 'breakWall' | 'flipDora' | 'dealHands'`
  - `dealTimeline(wall: Wall, reducedMotion: boolean): { step: DealStep; at: number; duration: number }[]`
  - `playDeal(renderer: TableRenderer, wall: Wall, tileSet: 'A'|'B'): Promise<void>` — the three.js overlay is used only for `wallsRise`, then hands off to the 2D walls.
  - `showResult(result: RoundResult, names: string[]): Promise<void>` — one line per yaku in kanji · romaji · English with han, then dora, then han/fu, limit name and payments; every yaku line is a `term` hit target.
- [ ] **Step 1: Failing tests:** step order dice → wallsRise → breakWall → flipDora → dealHands; with `reducedMotion` every duration is 0; the dead-wall slide and dora flip happen on `wall.breakSide`.
- [ ] **Steps 2–4:** FAIL → implement → PASS. Commit `"deal sequence and result screen"`.

---

### Task 18: Sound effects, app shell and offline install

**Files:**
- Create: `src/audio/sound.ts`, `src/audio/sfxMap.ts`, `public/sfx/*.ogg` + `public/sfx/CREDITS.md`
- Create: `src/app/main.ts`, `src/app/menu.ts`, `src/app/options.ts`, `src/app/rotate.ts`, `public/manifest.webmanifest`, icons
- Modify: `vite.config.ts` (vite-plugin-pwa, precache everything)
- Test: `tests/audio/sound.test.ts`, `e2e/offline.spec.ts`, `e2e/resume.spec.ts`

**Interfaces:**
- Produces:
  - `type Channel = 'sfx' | 'voice' | 'music'` (voice and music reserved for later stages)
  - `type SfxId = 'draw'|'discard'|'riichiDiscard'|'call'|'reveal'|'shuffle'|'dice'|'wallRise'|'deadWallSlide'|'riichiStick'|'pointSticks'`
  - `class SoundManager { load(): Promise<void>; play(id: SfxId): void; setVolume(ch: Channel, v: number): void; setEnabled(ch: Channel, on: boolean): void }` — volumes persisted in localStorage.
  - `sfxForEvent(e: GameEvent): SfxId | null`
  - Options: sound effects on/off, sfx volume, tile back colors for sets A/B (default yellow/blue), ruleset dropdown showing only WRC in this stage.
  - Menu: **Continue East 2, 1 honba** (when a save exists) / **New game** / Options. New game seats three ★ bots chosen at random.
  - Portrait orientation shows a full-screen "Turn your phone sideways" panel.
- [ ] **Step 1: Failing tests:** `sfxForEvent` maps a riichi discard to `riichiDiscard` and a plain discard to `discard`; `setEnabled('sfx', false)` stops playback (mock AudioContext); the volume persists across instances.
- [ ] **Step 2: E2E offline** (Review Focus 2 and installability): load, wait for the service worker, set the context offline, reload → menu renders and New game reaches the deal; at a 390×844 portrait viewport the rotate panel is visible.
- [ ] **Step 3: E2E resume:** play to the human's second turn, reload → **Continue** label matches, and continuing restores the same hand.
- [ ] **Step 4:** Implement, sourcing CC0 effects and listing each file's source URL and license in `CREDITS.md`.
- [ ] **Step 5:** `npm run build` → total size of `dist/` under 40 MB; all tests and e2e pass. Commit `"sound, shell, offline"`.
- [ ] **Step 6:** Deploy `dist/` to a free static host the owner chooses and send them the link with "Add to Home Screen" instructions.

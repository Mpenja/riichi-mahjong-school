# Stage 3a: score calculator and Scoring screen — design

Parent spec: `docs/2026-12-20-riichi-teaching-app-design.md` (sections 6.10–6.12). Stage 3 is scoring, built as
three projects in this order: **3a calculator + Scoring screen** (this doc), 3b game-night scorekeeper (reuses the
calculator), 3c scoring school and drills (drills earn no road points until stage 4 adds them).

## Intent

Scoring is the part of riichi even experienced players find hard. The owner wants the app to replace pen and paper
at in-person game nights and to teach scoring. 3a gives the two tools everything else in stage 3 leans on: a
calculator that scores any real-life hand and shows its working, and a Scoring screen of reference tabs for yaku, fu and points.

Audience: the owner and people they know, total beginners included, on an iPhone in landscape, fully offline.

## Goals

- Score any winning hand typed in by tapping tiles, with the same engine and rules the game uses.
- Show the working: each yaku (kanji · romaji · English) with han, dora, fu, the limit name, and who pays what.
- **Show me how**: a step-by-step fu walk-through, one piece at a time, with the tiles behind each piece highlighted.
- Say plainly why a hand doesn't score ("not a complete hand", "complete, but no yaku").
- Turn the Yaku list into **Yaku / Fu** (owner-named) with three tabs: **Yaku · Fu · Points**.
- Everything follows the rules selected in Options (House Rules by default, WRC, or Custom).

## Non-goals

- The scorekeeper and the scoring school (3b, 3c).
- Saving or sharing calculated hands; camera/photo entry.
- Scoring a hand that the engine can't (anything the game scores, the calculator scores).

## Anti-goals

- A number in the calculator or the sheets that disagrees with what the game would score under the same rules.
- Letting someone enter an impossible hand (a fifth copy, a 15-tile hand, ippatsu without riichi) without saying so.
- Too slow for a game-night table: entering a typical closed hand and getting the answer should take under ~30 s.

## Approaches

1. **Plain app screens (chosen).** DOM overlays like the Yaku list and result screen, using the existing tile art
   (`tileFaceSvg`), with every number from the engine (`scoreHand`, `payments`, `basePoints`, `decompose`). Fits how
   every non-table screen is already built; forms and toggles are easy.
2. Drawing the calculator on the game table's Pixi canvas. Built for animation, not forms. More work, no gain.
3. Hand-typed fu sheet and points chart. Quicker at first but wrong the moment the rules change (double-wind pair
   fu and round-up-to-mangan differ between rule sets: House Rules and WRC give 2 fu and round up; Classic gives
   4 fu and doesn't). Rejected: generate both from the engine and rules.

## The calculator

Reached from a new main-menu button **Calculator**. Three steps on one screen flow; Back keeps what was entered.
State lives while the calculator is open; **Clear** empties it. Not saved between visits (builder's call, see below).

### Step 1 — the hand

- Tile palette along the bottom: characters 1–9, circles 1–9, bamboo 1–9, winds and dragons, plus a red five per
  suit when the rules have red fives (no more reds than the rules allow; no red palette tile when they have none).
- Tapping a palette tile fills the next concealed slot. When the concealed slots are full, the next tap fills the
  separate **winning tile** slot. Tapping a placed tile removes it. Tiles in hand are kept sorted.
- **Called set** opens a choice: Chi · Pon · Open kan · Closed kan, then one tap on a palette tile (for chi, the
  lowest tile of the run; only suited 1–7 allowed). Called sets show to the right, apart from the hand.
- Concealed slot count = 13 − 3 × (number of called sets). Kans count as a set of 3 for this.
- No fifth copy of any tile across hand, winning tile, called sets and dora indicators that are physically showing:
  the palette tile greys out at four. (Dora indicators count against the four; ura indicators too.)
- **Next** is enabled once the hand and winning tile are complete.

```
 [二][三][四][5p][6p][7p][2s][2s][3s][4s][中][中][中]  | win [5s] |  called: —
 ─────────────────────────────────────────────────────────────────────────────
  一 二 三 四 五 六 七 八 九 赤5   ① ② … ⑨ 赤5   1 2 … 9 赤5   東 南 西 北 白 發 中
                                          [Called set]   [Clear]   [Next →]
```

### Step 2 — the situation

- **Ron / Tsumo.**
- **Seat wind** and **round wind** (East seat = dealer).
- **Riichi**: none · riichi · double riichi. Only offered when the hand has no open called set (closed kans are fine).
- **Ippatsu**: only with riichi.
- **Last tile**: shown as *Last tile drawn* (haitei, tsumo only) or *Last discard* (houtei, ron only).
- **After a kan** (rinshan): tsumo only, and only when the hand has a kan.
- **Robbing a kan** (chankan): ron only.
- **More** (folded away): dealer's first-draw win (tenhou, dealer tsumo, no calls), non-dealer's first-draw win
  (chiihou, same), renhou only if the rules score it.
- **Dora indicators**: tap tiles; up to 1 + number of kans. The app shows which tile each makes dora. **Ura dora
  indicators** appear when riichi is on, same count. Red fives are counted from the tiles themselves.
- **Honba** and **riichi sticks on the table**: steppers, default 0. (Sticks aren't in the parent spec's list; added
  because they change what the winner collects and the scorekeeper needs them next.) The sticks count means *every*
  stick on the table at the moment of the win: leftovers from earlier hands, other players' bets this hand, and the
  winner's own bet. Turning Riichi or Double riichi on raises the count to at least 1 (the winner's own stick);
  the label reads "Riichi sticks on the table (yours included)". The winner collects all of them, matching the game,
  where each bet is taken off the declarer's score when declared. The 3b scorekeeper passes this same total.
- Options that conflict with other choices are disabled, never silently ignored; switching Ron/Tsumo clears the
  ones that no longer apply.

### Step 3 — the answer

- One row per yaku: kanji · romaji · English, then han. Tapping a row opens its existing term card.
- Dora, ura dora and red fives rows when non-zero.
- Total: "N han M fu" and the limit name if any (mangan, haneman, baiman, sanbaiman, yakuman). For mangan and up,
  a line says fu doesn't change the result.
- Payments in plain words, honba and sticks included and itemised:
  - Ron: "The player who dealt in pays 3,900 (+300 honba)."
  - Non-dealer tsumo: "The dealer pays 2,000, the others pay 1,000 each."
  - Dealer tsumo: "Everyone pays 2,000."
  - Sticks: "You also take 2 riichi sticks: +2,000."
  - Total collected.
- When the engine finds more than one way to read the hand, it scores the best one; a note says so.
- **Show me how** (below) under the fu line.
- Hands that don't score:
  - Not complete: "Not a complete hand: it needs four sets and a pair (or seven pairs, or the thirteen orphans)."
    Plus how far it is, from the shanten function ("1 tile away").
  - Complete but no yaku: "Complete, but no yaku, so it can't win." Reuse the stage 2 no-yaku wording.

### Show me how (fu walk-through)

A short card sequence, one fu piece per card, each with the tiles behind it highlighted and a link to its row on the
Fu tab. Pieces come straight from the engine's `fuParts`:

1. Start: 20 (base).
2. Closed hand won by ron: +10. / Tsumo: +2 (none with pinfu).
3. Each triplet or kan, with why it scores what it does (middle tiles vs terminals/honors, open vs concealed; a
   triplet finished by ron counts as open).
4. The pair, when it scores (dragon, seat wind, round wind, double wind per the rules).
5. The wait, when it scores (middle, edge, or single-tile wait).
6. Open hand with no fu: counted as 30.
7. Round up to the next 10, showing the before and after.

Special cases get one card each: seven pairs (always 25), pinfu tsumo (always 20), yakuman (fu not counted).
For mangan and up the walk-through still runs, opening with "this is already mangan; fu doesn't change it here."

**Also:** the "N han M fu" line on the game's win screen becomes tappable and opens the same walk-through for that
win (builder's call; the parent spec's win screen wants fu pieces shown, and this reuses the component).

## Scoring screen (the old Yaku list)

The main-menu **Yaku list** button becomes **Yaku / Fu** (owner's name). Menu order: Continue · New game · Lessons ·
Yaku / Fu · Calculator · Options. The 3c scoring school will live inside this screen rather than as another menu button; the in-game 役 button opens it too (on the Yaku tab).
Tabs across the top: **Yaku · Fu · Points**. The Yaku tab is today's Yaku list, unchanged.

### Fu tab (owner-approved order)

1. **What fu is**: small points for how the hand is built; they only matter below mangan.
2. **When fu doesn't matter**: 5 han and up is mangan or more whatever the fu. 4 han 40+ fu and 3 han 70+ fu are
   mangan too. With *Round up to mangan* on, so are 4 han 30 fu and 3 han 60 fu (line shown only when that rule is
   on, or phrased per the selected rules). Yakuman ignore fu.
3. **The start**: every hand starts at 20. A closed hand won by ron adds 10. A tsumo adds 2 (not with pinfu).
4. **Sets**: table of triplet / kan × middle tiles / terminals and honors × open / concealed:
   triplet 2 · 4 (open) and 4 · 8 (concealed); kan 8 · 16 (open) and 16 · 32 (concealed).
   Note: a triplet finished by ron counts as open.
5. **Pair and wait**: dragon pair 2; seat-wind pair 2; round-wind pair 2; double-wind pair per the rules (2 in House
   Rules and WRC, 4 in Classic). Middle, edge or single-tile wait 2.
6. **Round up** to the next 10.
7. **Special cases**: seven pairs always 25; pinfu tsumo always 20; an open hand with no fu counts as 30.

Each row is tappable and opens a card with an example hand. Rule-dependent numbers come from the selected ruleset,
and the tab says which rules it shows (as the Yaku tab does).

### Points tab

The han × fu payment chart, generated from the engine for the selected rules.

- Four charts, picked by a two-way toggle: **Non-dealer / Dealer** × **Ron / Tsumo**.
- Rows: 1–4 han. Columns: 20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110 fu.
- Below the grid, the limit rows: mangan (5), haneman (6–7), baiman (8–10), sanbaiman (11–12), and 13+ per the
  rules' counted-yakuman setting, plus yakuman.
- Tsumo cells show the split: non-dealer "300 / 500" (others / dealer), dealer "500 all".
- Cells that reach mangan read "mangan". Impossible cells show a dash: 20 fu only exists for tsumo at 2+ han;
  25 fu (seven pairs) needs 2+ han, and 3+ han for tsumo; 1 han 20/25 fu never happens.
- A line under the chart: honba add 300 per counter to the total (100 from each player on a tsumo).
- Tapping a cell shows how it's worked out (base points × multiplier, rounded up to 100) — builder's call on form.

## Constraints

- Offline; landscape iPhone (smallest target 667 × 375); everything usable by touch, nothing hidden under the call
  bar or notch.
- Every number comes from the engine; the sheets regenerate when the rules change.
- Text style as elsewhere: short sentences, kanji · romaji · English for named terms, tappable term cards.

## Testing (what proves it)

- Calculator: a table of known hands (closed and open, ron and tsumo, dealer and non-dealer, seven pairs, kokushi,
  a kan with rinshan, dora/ura/red, honba and sticks) checked against hand-worked answers, under House Rules and WRC.
- Points chart: every cell equals what `payments(basePoints(...))` gives under each built-in ruleset; impossible
  cells are dashes; round-up-to-mangan cells flip with the rule.
- Fu tab: the double-wind pair and round-up lines change between House Rules/WRC and Classic.
- Validation: fifth copy blocked; slot count follows called sets; conflicting situation options disabled.
- Browser tests at 667 × 375, 844 × 390, 932 × 430: palette, slots and the answer fit without covering each other.
- Review copy: the Fu tab text and calculator messages go into `docs/teaching/` like the term cards, for wording review.

## Builder's calls (owner may override)

- Calculator entries aren't saved between visits.
- Riichi sticks stepper added to step 2, counting every stick on the table including the winner's own.
- House Rules stay as they are (2 fu double-wind pair, round-up on, same as WRC); this project changes no rules.
- Win-screen fu line opens the same walk-through.
- Exact layout of step 2 (toggles vs segmented controls) and of the Points cell explanation.
- Example hands for each Fu row.

# Stats page and big-hand fanfares — design

Builds on the road (`docs/superpowers/specs/2026-12-24-road-design.md`, same branch, not yet live). Owner approved
the direction on 2026-12-24 from screenshots of another app's stats screens (Overall / Wins / Hand Sizes / Payments /
Yaku tabs, a "power rating" radar, Graph buttons) and from the fanfare mockups
(https://claude.ai/artifact/E4zjyEoUMZWJ2Pq35B74BK).

## Intent

Let players see how they really play and watch it change — milestones up front, details a tap away — and make big
hands feel like events. Audience: beginners and the owner's friends, iPhone landscape, offline.

## Part 1: fanfares

Shown before the result screen, waiting for a tap. Look and motion as in the mockups (cream card, gold border, red hanko
seal(s), hopping title letters; app greens and golds). Reduce-motion: finished cards, no movement.

| Tier | When | Seal(s) | Title | Line 1 | Line 2 | Extras |
|---|---|---|---|---|---|---|
| Mangan | first ever | 満貫 | MANGAN! | `<han> han. Look at you, scoring like a grown-up.` | First mangan! The big leagues start here. | one spark burst |
| Haneman | first ever | 跳満 | `<han> HAN HANEMAN!!!` | Che flexino qua! | First haneman! Somebody fetch a bigger wallet. | gold rays, foil border |
| Baiman | first ever | 倍 満 | `<han> HAN BAIMAN!!!` | You're out here making Big Boy hands. | First baiman! Double mangan. The table would like a word. | 3 bursts, shake |
| Sanbaiman | first ever | 三 倍 満 | `<han> HAN SANBAIMAN!!!` | TRIPLE MANGAN. An absolute unit of a hand. | First sanbaiman! Two more han and the table needs a lie-down. | gold flash, 4 bursts, shake |
| Yakuman | **every time** | — | full-screen 役満 brushed in, gold leaf falling | the yakuman's kanji + English name (each, for a double) | the winning hand, tiles flipping in | "YOU DID THE THING. Frame it. Tell your grandkids." / "Most players never see one. Somewhere, Nonna Rita nods once." |

- `<han>` is the hand's real han. 13+ han follows the rules in play: where they make it a counted (kazoe) yakuman it
  gets the yakuman screen ("Counted yakuman · <han> han") and counts as a yakuman everywhere; where they cap it at
  yonbaiman or sanbaiman it gets the sanbaiman card (title "<han> HAN YONBAIMAN!!!" for yonbaiman) and counts as
  sanbaiman on the road and in Hand sizes (builder's call, ledgered).
- Mangan reached by fu (e.g. 4 han 40 fu) still says `<han> han`.
- Road points stay as the road spec says (first of each tier only); the pill "+N road points" shows only when they were earned.
- Only the player's (seat 0) own wins get fanfares; lesson practice never does.

## Part 2: stats page

**Where:** a **Stats** button in the home screen's Lookup group. Fits 667×375 without sideways scrolling; panels may
scroll vertically. Back returns home.

**What counts:** every hand and game against the computer players, including the placement game, from this update on
(the old play log can't tell lesson practice apart, so it isn't used; owner-approved call). Lesson practice never
counts. A game left unfinished counts its hands but not as a game played, and gets no graph point.

**Tabs** (two panels side by side, like the screenshots):

1. **Overall** — Games played; 1st/2nd/3rd/4th counts and shares; average place; longest streak of top-two finishes;
   longest streak without a 4th. **Your power chart** (the same five axes as the opponents' cards) and "You play most
   like: <name>" (the nearest of the twelve on those five numbers). **Scaled honestly against the twelve (owner's
   choice):** each axis places your raw number on the same scale as the opponents' charts, from their measured raw
   values in `scripts/cast-stats.raw.json`, clamped to 1–5 — a beginner may see mostly 1s and climb. Highscores: best final score, biggest hand won
   (points), most points won in one game. Needs 10 hands before the chart shows ("Play 10 hands to see your chart").
2. **Wins** — Hands played; wins (share), tsumo, ron, riichi wins, ippatsu, quiet (dama) wins, called-hand wins,
   yakuman. Riichi: riichi hands (share), first to riichi, chasing riichi, called hands. Win chance once you riichi /
   once you call.
3. **Hand sizes** — Normal / mangan / haneman / baiman / sanbaiman / counted yakuman / yakuman counts and shares.
   Yaku & dora: average yaku, dora (incl. red), ura dora, han. Speed: average turn you got ready, declared riichi, won.
4. **Payments** — Average winning score: all, tsumo, ron, riichi, ippatsu, quiet, called. Deal-ins: total (share,
   average paid), to the dealer, into a riichi, into ippatsu. Draws: ready vs not ready. Average score change per hand.
5. **Yaku** — every yaku the rules can score with how many of your wins had it, in three pages (Common, Rarer,
   Yakuman), each name opening the existing explainer card. Yaku never won are greyed.

**Graphs:** a "Graph" button on these panels: Yaku & dora (average han), Speed (turn ready), Winning hand score,
Payments (score change per hand), Deal-ins (rate). A graph is a line over your history, one point per game played
(the panel's number for that game's hands), with a faint 10-game moving average, axes labelled, tap a point for its
value. Fewer than 3 games: "Play a few more games to see a graph". Drawn by the app itself (no outside chart library,
offline).

## Data to record (new)

Per hand (added to the existing hand record): limit tier, yaku ids (and yakuman ids), dora/red/ura counts, tsumo or
ron, ippatsu, points paid when dealing in and whether the winner was dealer / in riichi / ippatsu, who declared riichi
first (first vs chasing), the turn you got ready, declared riichi and won, your score change for the hand, and the
game it belongs to, and the winning wait's shape (for Stealth). Per game: date, final place, final score, ruleset, whether it was the placement game.

## Anti-goals

- No numbers that lie: anything not recorded for a hand is left out of that average, never counted as zero.
- No stat that needs hidden information the player couldn't see.
- Stats never slow a hand's result or block play when storage fails (they live in memory for that visit).

## Left to the builder

Storage layout and migration of the existing log, exact graph styling, panel breakpoints, wording of labels beyond the
names above, and which panels are tappable for explainers.

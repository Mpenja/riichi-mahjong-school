# Stage 4b: the road — design

Parent spec: `docs/2026-12-20-riichi-teaching-app-design.md` §6.9. Owner approved this design on 2026-12-24.
Stage 4 order: 4a full cast (live), **4b the road** (this doc), 4c advanced lessons.

## Intent

Give beginners a reason to keep going and a gentle order to meet things in. Points come from playing, learning and
"firsts"; they move you along one visible road that unlocks stronger opponents, later lessons and turning the teaching
off, ending at graduation where everything is open. Experienced players can skip it with one placement game.

## What the player sees

- **Home:** a **Road** button in the Play group, showing your points (e.g. "Road · 340 pts").
- **Road screen:** a winding path of stops. Each stop shows what it unlocks and how many points it needs; reached stops
  are ticked, the next one is highlighted with "N points to go". Your total and the last few things you earned
  ("+40 · 2nd place", "+20 · First riichi win") are shown. A **Skip ahead** button starts the placement game. Back
  returns home. Fits 667×375 without sideways scrolling (the path may scroll vertically).
- **After every game** (and after a lesson or a school level): a short "+N points" line with what earned them. A
  first-time big hand (mangan and up) or any "first" gets a small fanfare card, once.
- **Locked things** stay visible with a lock and "Unlocks at N points": lessons in the lesson list, player cards on
  the seat screen (🎲 picks only unlocked players), the Coach and Hints switches in Options (shown on and greyed).

## Points (tunable constants; my calls, set for ~6–8 hours to graduation for a true beginner)

| Earned by | Points |
|---|---|
| Finishing a half game (East + South): 1st / 2nd / 3rd / 4th | 60 / 40 / 25 / 15 |
| Finishing an East-only game | half of the above |
| Finishing a lesson (first time only) | 30 |
| Passing a Scoring school level (first time) / gold star (first time) | 15 / +10 |
| Firsts (once each): first win 20, first riichi win 20, first tsumo 10, first win with a called hand 10, first hand where someone declared riichi and you neither dealt in nor were the one who won (a safe fold) 20, first 1st place 30 | as listed |
| First mangan / haneman / baiman / sanbaiman / yakuman (with fanfare) | 30 / 40 / 50 / 60 / 100 |

Lessons' practice games and abandoned games earn nothing. Leaving a game halfway earns nothing for it.

## The road (stops, in order)

| Points | Unlocks |
|---|---|
| 0 | ★ players (Enzo, Martina, Paolo, Giulia); lessons 1–6; Scoring school; Yaku / Fu; Calculator |
| 150 | Lessons 7–12 |
| 350 | ★★ players (Lorenzo, Bianca, Parigi, Francesca) |
| 550 | Coach and Hints switches (non-teaching mode) |
| 800 | ★★★ players (Gianluigi, Eleonora, Salvatore) |
| 1050 | Nonna Rita |
| 1200 | **Graduation:** everything open; points become bragging rights |

Rules, tile-back colors and the player name stay open from the start (no tile designs exist to unlock; not made in
this phase).

## Placement game ("Skip ahead")

One half game against three ★★ players picked at random, with your current rules. Finish 1st or 2nd → graduated
(everything unlocks). Any other finish keeps the points earned and returns you to the road; it can be retried anytime.
It is offered until graduation.

## Existing players

Nothing is wiped. On first open after this update, lessons already finished and school levels/stars already earned
are credited (once). Past games aren't credited (the log doesn't record placements). A remembered table that holds a
now-locked player is replaced by a random ★ table.

## Anti-goals

- A beginner must never be stuck: the road always shows what to do next, and points come from ordinary play.
- No grinding loops: lessons, school levels and firsts pay once.
- Locks never hide what exists — locked things are visible with their price.
- No money, no ads, no timers.

## Left to the builder

Storage format (one saved record of what has been awarded, so nothing pays twice), how "firsts" are detected from the
finished hand, the road's drawing, the fanfare's look (respecting reduce-motion), and exact wording.

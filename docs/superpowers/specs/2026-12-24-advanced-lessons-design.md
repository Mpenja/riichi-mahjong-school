# Stage 4c: advanced lessons, and the safe-tile helper — design

Parent: `docs/2026-12-20-riichi-teaching-app-design.md` (§ lessons, "Advanced lessons (unlocked on the road): reading
discards, push vs fold, counting fu yourself, and more"). Owner approved this design on 2026-12-24.

## Intent

Players who finished lessons 1–12 know the rules; the advanced lessons teach them to play *well* — and especially to
defend, where the owner himself is "still amateur". Separately, anyone can keep the safe-tile markers on even after
turning the other hints off.

## Part 1: six advanced lessons (13–18)

Same format as lessons 1–12: short cards (at most three sentences), scripted tables, tiles lit up, "tap the tile you'd
throw" puzzles with a hint on a wrong tap, then a practice hand. Each has 6–8 cards and two or three puzzles.

| # | Title | Covers | Practice hand against |
|---|---|---|---|
| 13 | Reading the discards | one-chance (three of a neighbour seen), early outside tiles (a 1 or 9 thrown early says little), the tile thrown just before riichi (suji traps), reading a hand with called sets (one suit, dragons) | Eleonora, Salvatore, Lorenzo |
| 14 | Push or fold | weigh your hand's value and how close it is to ready against the danger; fold from one-away with a cheap hand; push a ready, valuable hand; fold in the right order (genbutsu, then suji, then honors seen) | Parigi, Francesca, Lorenzo |
| 15 | Better shapes | two-sided waits beat edge, middle and pair waits; keep the shape with more winning tiles; count the tiles that help (live tiles) | Bianca, Lorenzo, Francesca |
| 16 | Riichi or stay quiet | riichi when the hand needs it or the wait is good; stay quiet (dama) when the hand already has a yaku and is big, or to keep a wait hidden | Eleonora, Francesca, Salvatore |
| 17 | Calling well | calls that keep a yaku (value tiles, all-simples) and really speed you up; when calling makes the hand worthless; staying closed for riichi | Bianca, Martina, Lorenzo |
| 18 | The last hand | play for your final place: what you need to move up, when a cheap win is enough, when to avoid dealing in at all | Salvatore, Gianluigi, Lorenzo |

- "Counting fu yourself" is not a lesson: the lesson list points to Scoring school, which already teaches it.
- Practice hands seat the listed players even if they're still locked on the road (as the placement game does).
- Lesson copy is drafted by the builder and collected in `docs/teaching/advanced-lessons.md` for the owner to review.
- **The safe-tile markers are hidden during lessons 13–18's cards and puzzles** (they would give away the answers, and
  would call the tile thrown just before riichi "probably safe" while the card calls it a trap). Lessons 1–12 keep
  today's behaviour; lesson 10 always shows them. (Builder's call.)
- **Practice hands follow the player's own Coach, Hints and Safe-tile helper settings**: players here know the rules,
  and the point is to use the skill. (Builder's call.)
- **Lesson 18's practice is a set-up last hand**: East-only game, last hand, you in 2nd, 2,000 points behind 1st.
  Lessons 13–17 practise on an ordinary hand. (Builder's call.)

## Road

- Lessons 13–18 unlock at the ★★★ stop (800 points), shown with the lock and price like lessons 7–12. Graduating or
  winning the placement game opens them too.
- Each pays 30 road points the first time, as the other lessons do.

## Part 2: the safe-tile helper

A new Options setting, **Safe-tile helper** ("Marks how risky each of your tiles is while someone is in riichi"):

- **Always on** — whenever anyone is in riichi, even with Hints off.
- **With hints** (default) — as today: on when Hints is on, or for the rest of a hand after the coach explains a riichi.
- **Off** — never.

Before the road's teaching stop (550 points) the helper stays on whatever is picked (the setting can still be chosen; a
note says it takes effect at 550). Old saved options get "With hints".

Lesson 10 (Defense) gets one more card at its end: the markers it just used can be kept on at any time in Options ›
Safe-tile helper, even with the other hints off.

## Anti-goals

- No lesson longer than 8 cards before its practice hand; no wall of text.
- No puzzle with two defensible answers: each has one clearly best tile, or accepts all equally good ones. Answers are
  checked by hand against the lesson's idea (the bots' danger logic doesn't know one-chance or riichi-tile traps, and
  is not changed for this, so the opponents don't change). Efficiency puzzles are also checked by the app's
  tile-counting.
- The helper never shows information the player couldn't see (it uses the existing safety marks).

## Left to the builder

Exact card wording and deals (reviewed by the owner after), which tiles each puzzle accepts, wording of the Options note.

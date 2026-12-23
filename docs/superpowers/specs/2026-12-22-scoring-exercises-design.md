# Stage 3c: scoring exercises — design

Parent spec: `docs/2026-12-20-riichi-teaching-app-design.md` §6.10 (scoring school). Stage 3a (calculator and the
Yaku / Fu screen) is live; 3b (scorekeeper) was dropped by the owner. This is the last part of stage 3.

## Intent

The owner wants the scoring school to be **score-the-hand exercises**, nothing else: no separate scoring lessons.
You see a winning hand and work out what it's worth. Exercises start easy and get harder, first answering han, fu
and points step by step, then answering the points alone (the advanced version), and finally a mixed bag of either.
Small rewards keep it fun: a gold star for a perfect round, with a running star count.

Audience: the owner, their partner and friends, total beginners included; iPhone landscape; offline.

## Goals

- A **Scoring school** screen of its own, reached from a new main-menu button (owner's choice: not a tab in Yaku / Fu,
  which keeps its Yaku · Fu · Points tabs).
- A **redesigned home screen** that fits on the smallest landscape iPhone without scrolling (owner-approved, below).
- Two tracks of levels, played in rounds of 10 hands:
  - **Step by step** (han → fu → points): levels 1–4, then a Mixed bag.
  - **Points only**: levels 1–4, then a Mixed bag.
- Each level adds one kind of complication (below).
- A level unlocks after **one round of 8 or more out of 10** on the level before it.
- A **gold star** for 10 out of 10 on any level, shown on the level list, with a count at the top ("★ 3 of 10").
- Progress (unlocked levels, stars) is saved on the phone.
- Every hand is built fresh by a **hand builder** to the level's recipe, scored by the game's engine under the
  selected rules, and thrown away and rebuilt if it doesn't fit the level.

## Non-goals

- Scoring lessons or explanations beyond the per-answer feedback (the Fu tab, Points tab and walk-through already exist).
- Road points (stage 4 adds them; the design leaves a hook: a finished round reports its result).
- Typed answers, timers, leaderboards.
- Yakuman and rare situations (last tile, after a kan, robbing a kan, first-turn wins) in any level.

## Anti-goals

- An exercise whose "right" answer differs from what the engine scores under the selected rules.
- A hand that can't exist (a fifth copy, more reds than the rules have) or that breaks its level's recipe.
- A wrong choice that equals the right answer, or two identical choices.
- Busywork: unlocking must not take more than one good round per level.

## Approaches (owner picked 3)

1. A fixed set of hand-written hands (~20 per level). Fully reviewable, but repeats by the third round and ~200
   hands to write and keep correct.
2. Hands harvested from the computer players' games. Realistic, but the computer players' habits (lots of calls)
   leave some levels thin, and hands can't be steered to a level.
3. **A hand builder (chosen).** For each level, build a random winning hand to a recipe; score it with the engine;
   reject and rebuild anything that doesn't fit. Endless, always the right difficulty, checked by the engine.

## The levels

Both tracks use the same four recipes. Each level includes everything from the levels before it.

| Level | Adds | Recipe (all: no yakuman, no rare situations) |
|---|---|---|
| 1 | Closed hands, ron | Closed, won by ron, non-dealer (seat South/West/North), round East, honba 0. One dora indicator shown that makes no tile in the hand dora; no red fives in the hand. Total below mangan. |
| 2 | Tsumo splits, dora, red fives | Adds tsumo, dora indicators that hit the hand, red fives (when the rules have them). Still closed, non-dealer. May reach mangan or more. |
| 3 | Dealer, honba | Adds the dealer seat (East) and honba 0–3. |
| 4 | Open hands, kans, seven pairs | Adds called chi and pon, open and closed kans (with their extra dora indicator), concealed triplets, one-tile waits, value-tile pairs, seven pairs (always 25 fu), the open hand with no fu counted as 30, and the South round (so a double-wind pair can come up for any seat). |
| ★ | Mixed bag | Any of the above, picked at random. |

The builder aims for variety inside a level. In level 1, for example, it mixes riichi, pinfu, tanyao and yakuhai
hands, edge and middle waits as well as two-sided ones, and both closed-ron 30 and 40 fu results.

**Unlocking:** Step by step 1 is open from the start. Each later level opens after a round of 8+ on the one before.
Step by step ★ opens after Step by step 4. Points only 1 opens after Step by step 4. Points only ★ opens after Points
only 4. Ten star slots in all (5 levels × 2 tracks).

## An exercise

The screen shows the hand as in the calculator's answer step (concealed tiles sorted, winning tile set apart, called
sets to the right) and the situation: ron or tsumo, seat and round wind, riichi if declared, dora indicators (and ura
indicators when riichi, as revealed at the win), honba.

```
 Step by step · Level 1 · Hand 4 of 10
 [二三四][⑤⑥⑦][3 4 5 s][6 7 8 s][2p 2p] | won on 4m    Ron · South seat · East round · Riichi · Dora indicator 9s
 How many han?     [1]  [2]  [3]  [4]
```

### Step by step

Three questions in turn, each with four choices:

1. **How many han?** After answering: right/wrong, and the list of yaku and dora with their han.
2. **How many fu?** Skipped only when the hand has 5 han or more, where fu truly can't change the score (a line
   says "At 5 han or more, fu don't matter"). A 3- or 4-han hand that reaches mangan *because of* its fu (4 han 40 fu,
   3 han 70 fu, and 4 han 30 / 3 han 60 under round-up-to-mangan) still gets the fu question, and the feedback says
   so ("4 han 40 fu reaches mangan"). After answering: right/wrong, the fu total, and a **Show me how** button that
   opens the existing fu walk-through.
3. **How many points?** After answering: right/wrong and the payment in words, as the calculator writes it.

A hand counts as right only if every question on it was answered right.

### Points only

One question: **How many points?** After answering: right/wrong, the han and fu, the yaku list, Show me how, and
the payment in words.

### The points question

The answer is what the other players pay, honba included, written like the Points tab:
- Ron: one amount ("3,900").
- Non-dealer tsumo: "others / dealer" ("700 / 1,300").
- Dealer tsumo: "X all" ("1,300 all").

### Wrong choices

Built from real mistakes, then topped up from neighbouring values so there are always four distinct choices with
the right one among them, in a shuffled order:
- **Han:** one more or less; dora or red fives left out; an open-hand han reduction missed.
- **Fu:** the closed-ron 10 forgotten; not rounded up; ±10; seven pairs not treated as 25.
- **Points:** the dealer chart used for a non-dealer (and the reverse); ron and tsumo mixed up; the neighbouring
  han or fu box; honba left out.

### End of a round

"8 of 10 right." A gold star animation for 10 of 10. A line saying what unlocked, if anything. Buttons: **Play
again** and **Back to levels**.

## The home screen (owner-approved)

The one-column stack of buttons is already taller than a landscape iPhone when Continue shows. The new home screen
uses the width: three groups side by side, with Options as a small gear in the top-right corner.

```
                     麻雀  Riichi Mahjong School                        ⚙
 ┌─ Play ──────────────────┐  ┌─ Learn ───────────┐  ┌─ Look up ─────────┐
 │ Continue                │  │ Lessons           │  │ Yaku / Fu         │
 │ East 2 · 1 honba        │  │                   │  │                   │
 ├─────────────────────────┤  ├───────────────────┤  ├───────────────────┤
 │ New game                │  │ Scoring school    │  │ Calculator        │
 │ Rules: House Rules      │  │ ★ 3 of 10         │  │                   │
 └─────────────────────────┘  └───────────────────┘  └───────────────────┘
```

- **Play:** Continue (only when a game is saved) and New game with its rules line.
- **Learn:** Lessons and Scoring school (showing the star count once any star is earned).
- **Look up:** Yaku / Fu and Calculator.
- **⚙ Options**, top-right.
- Fits without scrolling at 667 × 375 and up, with or without Continue. Existing menu choices keep their values, so
  the rest of the app and its tests don't change behaviour.

## The level list

The first thing on the Scoring school screen:

```
 Scoring school                              ★ 3 of 10
 Step by step (han → fu → points)        Points only
   1  Closed hands, ron        ★              1  Closed hands, ron     🔒
   2  + tsumo, dora, red fives ✓              2  …                     🔒
   3  + dealer, honba          ▶ next
   4  + open hands, kans, seven pairs 🔒
   ★  Mixed bag                🔒
```

Passed levels show ✓, starred levels ★, the next level to play is marked, locked levels show a lock. Tapping a
locked level says what unlocks it.

## Rules

Hands are built and scored under the rules selected in Options when the round starts. A recipe that needs something
the rules don't have skips it (no red fives under WRC; no open tanyao when it's off). Progress doesn't depend on the
rules: switching rules keeps unlocked levels and stars.

## Constraints

- Offline; landscape iPhone, smallest target 667 × 375; the hand, the situation and all four choices fit without
  covering each other.
- Every answer comes from the engine (`scoreHand`, `payments`); the hand is valid under the hand model's checks
  (no fifth copy, reds within the rules).
- Short sentences; term cards tappable where names appear (yaku rows).
- The builder is seeded, so tests can reproduce any hand.

## Testing (what proves it)

- Builder: for each level and for House Rules, WRC and Classic, a few hundred seeded hands all score, fit their
  recipe (closed/open, ron/tsumo, dealer, honba, no yakuman, below mangan for level 1), and pass the hand model's
  validity checks. Level 4 produces each of its features across a run.
- Choices: always four, distinct, exactly one right, the right one equal to the engine's answer; mistakes appear
  when they make sense (a closed-ron hand offers the "forgot the 10" fu).
- Unlocking and stars: 8 of 10 unlocks, 7 doesn't; 10 gives a star; the Points only and Mixed gates.
- Browser tests at 667 × 375, 844 × 390, 932 × 430: a full round plays through; nothing covered; progress persists
  after a reload.

## Builder's calls (owner may override)

- Riichi sticks are shown in the situation when present but aren't part of the points answer (they only add a fixed
  1,000 each, and the result screen already teaches that). The level 3 row is "dealer, honba".
- No rare situations or yakuman anywhere.
- A hand in Step by step counts right only if all its questions are right.
- Progress keeps across rule changes.
- The fu question is skipped only at 5+ han; 3–4 han hands that reach mangan through their fu keep it.
- Seven pairs first appear in level 4 ("open hands, kans, seven pairs"), so level 1–3 closed hands are always four sets and a pair.
- The round is East in levels 1–3; level 4 and the mixed bags also use the South round.

- (Owner, after review) Level 4 is titled "+ open hands, kans, seven pairs": level 1 already includes concealed triplets, one-tile waits and value pairs, because it needs them for 40 fu and wait variety.

# Stage 4a: the full cast — design

Parent spec: `docs/2026-12-20-riichi-teaching-app-design.md` §6.8 (computer players). Stage 4 is three projects in
this order (owner agreed): **4a the full cast** (this doc), 4b the road (points, unlocks, graduation, placement
shortcut), 4c advanced lessons. Locks in 4b may reset existing progress; the owner is fine with a restart.

## Intent

Today there are four ★ opponents, and they all pick tiles like strong players: measured over 400 hands they reach
tenpai around their 9th discard and declare riichi around their 9th (experienced humans: about the 10th), with an
early riichi (by the 4th discard) in roughly 1 hand in 13. The owner noticed they're "tenpai very quickly, quite
often". The deal is fair (starting hands average 3.5 shanten, as in real play) and they see only what their seat
could; the cause is that every bot discards with near-optimal tile efficiency and only personality differs.

The owner wants: **stars that mean real skill**, **personality that matters at every star level** (a ★★★ who wins
less because he chases big hands, a ★★ who is harder than the other ★★s because she plays fast shapes, ★ players
with little defense), all twelve characters from the draft cast, and a seat-selection screen like the other app's
"Player selection" (cards with stars and a five-axis chart, the table with you at the bottom, a dice button).
★★★ players should be beatable by the owner on a good day; **Nonna Rosa should be tough for anyone**.

**The owner's level:** has played riichi for a long time, but is still an amateur on defense. So ★★★ must be genuinely
strong — sound tile efficiency, real push/fold judgment and good reading — strong enough that loose defense gets
punished, while a good day still beats them. Nonna Rosa must be clearly stronger than the ★★★s. Today's bot (efficient
discards plus basic genbutsu/suji folding) is roughly the new ★★, so ★★★ and Rosa are real new work, not small tweaks.

## Goals

- Twelve characters: ★ Enzo, Martina, Paolo, Giulia; ★★ Lorenzo, Bianca, Parigi, Francesca; ★★★ Gianluigi, Eleonora,
  Alessandro, Nonna Rosa.
- A shared skeleton with **skill levels** set by stars, and a **style block** per character on top.
- ★ players reach tenpai noticeably later than today and defend little.
- Proven ordering: in mixed tables, ★★ clearly out-place ★, ★★★ clearly out-place ★★, and Nonna Rosa out-places
  everyone.
- **Honest charts:** each character's five axes (Hand Size, Defense, Win Rate, Speed, Stealth) are measured from
  simulated games, not invented.
- **Seat selection** before a new game.
- **Personality lines:** a few per character for riichi, winning, and when you deal into them, shown briefly at the table.
- Every move still has a plain-words reason. Reasons stay truthful: a ★'s deliberate habit says so ("I just like
  keeping my dragons"), never presenting a weak move as good play. (Reasons aren't shown to players today; this keeps
  them safe for the coach later.)

## Non-goals

- Points, unlocks, suggested opponents by progress (4b). In 4a every character is available.
- Voices (stage 5).
- A trained neural-network player (ruled out: big, slow to build, can't explain moves).

## Anti-goals

- Any player using information their seat couldn't see.
- The star groups out of order on average (★★ group above ★★★ group, ★ above ★★), or any character out-placing Nonna
  Rosa. (Individual characters may cross one neighbour when their style explains it: Gianluigi's refusal of cheap
  wins may let fast Bianca edge past him. Owner-agreed builder's call.)
- ★ players so weak they feel silly: they still win hands and still punish a careless beginner now and then.
- Slow turns: no noticeable pause from ★–★★★; Nonna Rosa under about 150 ms per decision on an iPhone XR.
- Characters whose style can't be seen in play (a "big-hand" player whose average win isn't actually bigger).

## Approaches (owner picked 3, the hybrid)

1. One shared brain with skill settings only: cheapest, but characters at the same star blur together.
2. Separate hand-written brains per character: most distinct, but twelve copies of the rules, the star order is hard
   to keep, and explanations drift.
3. **Shared skeleton + per-character style blocks (chosen).** The skeleton handles rules, tile sense and safety, set
   by stars; each character's habits live in one small, readable block. Option 2's distinct characters at option 1's
   cost; test tournaments keep the star order honest.

## Skill levels (the skeleton)

- **★ (beginner):** chooses among the reasonable discards with deliberate beginner habits — keeps pairs and
  "pretty" tiles (honors, terminals it likes) too long, sometimes throws a tile that isn't the most efficient, doesn't
  count tiles already visible. Little defense: rarely uses safe-tile knowledge even when it does fold.
  Target: average first tenpai at least 2 discards later than today's ★ (today ≈ 9.4 discards).
- **★★ (solid):** efficient discards counting visible tiles; folds sensibly against riichi using genbutsu, suji and kabe.
- **★★★ (strong):** adds reading — danger from other players' discards (early outside tiles, calls, tsumogiri vs
  tedashi where visible), weighs hand value and tenpai against danger before pushing, chooses riichi or staying quiet
  (dama) by value and wait.
- **Nonna Rosa (boss):** ★★★ plus a short look-ahead: for her top few discard choices she plays out many quick
  imaginary futures from what she can see and picks the one that wins or survives most. Same information limits.

## The cast (style blocks)

| Character | ★ | Style (one line on the card) | Habits |
|---|---|---|---|
| Enzo | 1 | Cheerful and reckless. Never folds. | Riichi whenever possible; never folds. |
| Martina | 1 | Calls everything for fast, cheap hands. | Calls readily; little care for value. |
| Paolo | 1 | Chases big hands, rarely lands them. | Holds value tiles and one-suit shapes long. |
| Giulia | 1 | Folds at the first riichi. | Folds immediately, but with ★ tile knowledge she sometimes deals in while hiding. |
| Lorenzo | 2 | Balanced and steady. | No strong lean. |
| Bianca | 2 | Fast and open; loves all-simples. | Builds tanyao shapes, calls early; the toughest ★★. |
| Parigi | 2 | Defensive; folds early and well. | Folds on danger sooner than other ★★s. |
| Francesca | 2 | Patient; closed hands and riichi. | Rarely calls; riichis good waits. |
| Gianluigi | 3 | Big hands or nothing. | Won't win with under 3 han unless late or forced; wins less, wins big. |
| Eleonora | 3 | Quiet and hard to read. | Prefers dama; chooses waits that are hard to read. |
| Alessandro | 3 | Calm all-rounder. | Sound everywhere. |
| Nonna Rosa | 3 | The final boss. | Look-ahead on top of ★★★. |

The existing four keep their ids and personality one-liners; their play changes to the ★ skill level.

## Proof: test tournaments

A tournament runner plays many complete games with mixed tables (seats rotated, fixed seeds) and reports per
character: average placement, win rate, deal-in rate, average winning hand, average first-tenpai discard, share of
wins without riichi, and so on.

- A smaller fixed tournament runs in the unit tests and must show: ★★ average placement better than ★ by a clear
  margin; ★★★ better than ★★; Nonna Rosa best of all; ★ first tenpai ≥ 2 discards later than ★★; Gianluigi's average
  winning hand largest among ★★★ and his win rate lowest; Bianca fastest ★★ to tenpai; Parigi lowest deal-in rate
  among ★★; Eleonora's riichi rate lowest among ★★★.
- A full-size tournament runs as a script (not in every test run) and writes the chart numbers to a generated file
  committed with the code.

## The five-axis charts

From the full tournament, each axis scaled across the twelve characters (1–5):
- **Hand Size:** average winning hand value.
- **Defense:** low deal-in rate (inverted).
- **Win Rate:** share of hands won.
- **Speed:** early average first tenpai.
- **Stealth:** share of wins without riichi and on hard-to-read waits (edge, middle, single, pair waits) — exact formula
  left to the builder, stated in the generated file.

Drawn as a five-point radar like the other app's cards.

## Seat selection

Reached from **New game** (rules stay as chosen in Options):

```
 Choose your table                                                  [Back]  [Play →]
 ┌ ★ Enzo ──────┐ ┌ ★ Martina ───┐ ┌ ★ Paolo ─────┐      ┌──────────── table ────────────┐
 │  (radar)     │ │  (radar)     │ │  (radar)     │      │            Giulia ★ ⊖          │
 │ Reckless…    │ │ Calls every… │ │ Chases big…  │      │  Enzo ★ ⊖            Bianca ★★ ⊖ │
 └──────────────┘ └──────────────┘ └──────────────┘      │              You               │
 … (scrolls: ★, ★★, ★★★ groups)                          │                         🎲      │
                                                          └────────────────────────────────┘
```

- Cards grouped by stars; tap a card to seat that character in the next empty seat; ⊖ removes; 🎲 fills a random table
  (any characters, builder's choice of mix).
- Play is enabled with three seated. The last table is remembered as the default.
- Lessons keep using ★ players.
- Must fit 667 × 375 (cards area scrolls; the table and Play stay visible).

## Personality lines

Three lines per character for each of: **declares riichi**, **wins**, **you deal into them**. Shown as a small speech
bubble by their name for about two seconds, never covering the hand, call buttons or a coach card. Short, friendly,
in character, English with an occasional Italian word. A review copy `docs/teaching/cast-lines.md` is generated by a
test (like the term cards) for the owner to edit. A setting to turn bubbles off (default on).

## Constraints

- Fair information only (`PlayerView`).
- Deterministic with a seed (tests and tournaments reproducible).
- Performance as in the anti-goals; Nonna Rosa's look-ahead has a fixed time/sample budget.
- Existing saved games keep working (bot ids unchanged; new ids added).
- Every decision returns a reason sentence.

## Strength yardstick

There is no outside strong bot to measure against offline. Strength is shown by the tournaments (Rosa clearly first,
★★★ clearly above ★★) and then by the owner playing: the skill settings are kept as a few named numbers per level, so
★★★ and Rosa can be tuned up or down after the owner's games without changing code structure.

## Left to the builder

- Exact numbers for skill noise, defense thresholds, push/fold formula, look-ahead sample count and depth.
- The stealth formula; chart scaling.
- Tournament sizes (unit-test size vs full script).
- The personality lines' first draft (owner edits).
- The 🎲 mix.

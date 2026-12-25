# Hand review — design

Improvement (1) of the plan agreed 2026-12-25. Approved by the owner as proposed ("Let's run with it!").

## Intent

After a hand, a beginner can step back through it with all four hands face-up and read what each computer player was actually thinking. Learning comes from seeing the game from every seat: why someone folded, what they were waiting on when you dealt in. The bots' real reasons appear only here, never during play (improvement (2), tap-a-discard reads, will show only public-information possibilities during the hand and point here for the truth).

## Goals

- "Review hand" button on the results screen, beside View table, after every hand of a real game: win, exhaustive draw, abortive draw.
- The table drawn with all four hands face-up at any step; controls ◀ ▶ (one move), ⏮ ⏭ (start / end), and a slider to scrub.
- Under each computer move, a bubble with that bot's actual reason (the `reason` the bot already produces), naming the character.
- Key-moment chips along the slider: riichi, calls, kans, a player becoming ready, the winning tile. Tapping one jumps there.
- When a player is ready at the shown step, show their winning tiles ("Ready on 3–6 dot").
- The player's own moves: only clear mistakes are flagged, gently, never good moves graded:
  - a discard where another tile at the same steps-to-ready kept at least 4 more live tiles (same rule as the daily puzzle), or
  - a discard of a non-genbutsu tile while an opponent was in riichi and a genbutsu tile was in hand, unless you were ready yourself.
  The flag is a small note on that step ("The 8 dot would have kept 6 more tiles that help"), also a chip.

## Non-goals

- No saved history: only the hand just played (memory only). Not in tutorial lessons. Scratch games (`?lastHand=1`) do have it.
- No new analysis engine: reasons come from the bots, flags from the existing acceptance counts and genbutsu.
- No editing or "what if" play.

## Anti-goals

- Feeling judged: no scores, no grading of good moves, at most a gentle note on clear mistakes.
- Misleading: bot reasons are shown as that bot's own thinking, not as the right play (a ★ bot's habits are habits).

## Approaches

1. **Record each move's state snapshot in the controller and redraw the real table from it (chosen).** Every step already produces a fresh immutable round state, so keeping `{seat, action, reason, state}` per move is cheap. Reviewing reuses the table renderer, so it looks exactly like the game.
2. Record only actions and replay them from the start state on demand. Smaller, but needs the engine to be perfectly deterministic for replays and doubles the work; no benefit at one hand's size.
3. A text-only move list. Simplest, but loses the "see all four seats" point.

## Builder's calls

- The review view is `viewFor(state, 0)` with `revealedHands` filled for seats 1–3, so the renderer draws them face-up; the human's own hand already shows.
- Silent claim passes are not steps. Draw steps are folded into the following discard (one ▶ = one visible move) — the drawn tile is shown in hand.
- Controls sit in a bar along the bottom over the human's hand area; the bubble sits above the bar. Must fit 667×375 and 568×320.
- Closing the review returns to the results screen.

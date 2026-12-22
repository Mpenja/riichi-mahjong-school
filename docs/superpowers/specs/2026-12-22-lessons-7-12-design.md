# Lessons 7–12 — Design

Date: 2026-12-22 · Status: approved in conversation ("let's build it")
Builds on: `docs/superpowers/specs/2026-12-20-stage2-teaching-design.md` (lesson format, coach, markers)

## Intent
Finish the beginner path so a new player goes from "what is riichi?" to playing a whole (short) game alone. Same format as lessons 1–6: a few minutes on the real table, short cards (≤ 3 sentences), hints instead of failure, a practice hand at the end.

## Content (owner-approved)
7. **Riichi** — declare on a ready hand; the 1,000 stick; the locked hand (every draw is thrown unless it wins); win on the next draw for **ippatsu**; the result shows **ura dora** turned over.
8. **Calling tiles** — chi only from the player on your left; pon and kan from anyone; a call opens your hand; **kuisagari** (half flush 3 → 2 han); **closed-only** yaku (pinfu, riichi) disappear; "know your yaku before you call".
9. **Furiten** — your winning tile is discarded but there's no Ron, because it's in your own discards; you can still win by drawing it. **Temporary furiten**: after skipping a winning tile you can't ron until your next turn.
10. **Defense** — an opponent declares riichi; pick a 🛡 genbutsu, then a ◐ suji tile; **kabe** (all four of a tile visible) taught as an idea with no marker; when far from ready, **fold**.
11. **Dora & scoring basics** — count han on a finished hand (yaku + dora + red fives); **mangan** caps 5 han; dealer wins pay 1.5×; the app does the arithmetic (scoring school comes in stage 3).
12. **A full game, East only** — a real East-only game against ★ players. The coach narrates each big moment the first time: the deal passing, a dealer repeat and its counter, the last hand (オーラス), and placement with uma at the end. A card explains that a standard game continues into the South round.

## Approach
One sensible way: extend the existing lesson engine (step lists over preset deals on the real table). Alternatives (separate mini-boards, scripted videos) were rejected in stage 2 for the same reasons.

Engine additions:
- **Scripted play on the current table** (`play`): other seats discard a named tile or the tile they just drew, optionally declaring riichi — so a step can continue a hand instead of dealing a new one.
- **Round-ending actions show the real result popup** (dora / ura rows, yaku, points), then the lesson continues.
- **Practice kinds**: one hand (1–11) or an East-only game (12, lesson rules = House Rules with `rounds: 1`).
- **Game narration** for lesson 12: new-dealer, dealer-repeat, last-hand and final-placement cards, each once per game.
- Safety markers are always on inside lessons.
- Stage 2 deferred fixes folded in: **Leave lesson** during the practice hand; a visible pulse when the same wrong-tap hint repeats.

## New term cards
壁 Kabe "Wall (all four seen)" and 同巡振聴 Dōjun furiten "Temporary furiten"; lesson links for cards covered by 7–12.

## Calls (builder's, owner may override)
- Lesson rules are House Rules (as in 1–6); lesson 12's game uses House Rules East-only.
- Narration cards only appear in lesson 12's game, not in free play.
- Wording drafted by the builder; owner reviews on the test page before it goes live.

# Tap-a-discard reads — design

Improvement (2), approved by the owner as proposed ("Perf. Run it!").

## Intent
During a hand, tapping any player's discards (yours included) shows a small box of reads drawn only from public information, worded as possibilities. It never pauses the game; it closes on a tap elsewhere or after a few seconds; an Options switch ("Discard reads", on by default) turns it off. The players' real reasons stay in the hand review.

## What it reads (at most four lines, most telling first)
- Riichi: the riichi tile, "ready", and the tiles certainly safe against them (genbutsu).
- Called sets: a value-tile set is their yaku; simples-only calls → probably all-simples (terminals and honors fairly safe); calls all in one suit → could be a one-suit hand; two or more calls late → may well be ready.
- A run of three or more tiles thrown straight after drawing them → the hand had probably settled, may be ready.
- Middle tiles (3–7) thrown among the first discards → unusual, could be aiming at an outside or honor hand.
- A suit not thrown at all after eight or more discards → could be collecting it.
- No honors thrown after eight or more discards → might be holding value tiles.
- The tapped tile: declared riichi / the tile just drawn / from the hand.
- Your own pond: the same reads, as "Others could read: …".
- Footer: "From the table only · real reasons in the hand review", and a link to the tile's card (or the riichi card) so the old tap isn't lost.

## Approaches
1. **Pure read function over the player's view + a DOM box anchored at the tapped tile (chosen).** Testable, uses only public data by construction (the view hides hands).
2. Ask the bots for their reasons and soften them — rejected: leaks private information and could mislead.
3. A permanent side panel of reads — rejected: intrusive.

## Builder's calls
- The tap target replaces the existing pond-tile taps (riichi card, tile card) when reads are on, with a link to that card in the box.
- The box sits beside the tapped pond, never over your hand or the action bar; pointer events only on itself.
- Lessons keep their own taps (reads off there).

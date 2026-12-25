# Home-screen tiles, the opening shuffle, and walls with depth

Approved by the owner from two previews (artifact "Home screen tiles: options 1 and 3", option 3; "Table with depth", version 2).

## Intent
Make the table feel like a real automatic table: tiles tumbling behind the home menu, a shuffle that builds the walls when a game starts, and walls that look like two-high stacks lying the right way.

## What gets built
1. **Home-screen tumble.** About twenty real tile faces drift sideways along the strips above and below the home menu (the panel covers the middle) and turn slowly, mostly showing their faces (owner: "I'd rather see more of the tiles' faces"). Stops when you leave the home screen. Reduce motion: a still arrangement. Test mode (`?fast=1`): off.
2. **Opening shuffle.** The first hand of a game (not lessons, not a resumed mid-hand): 136 face-down tiles swirl like an automatic table in the middle of the table, then settle into the 68 two-high wall stacks, where the 2D walls take over; then dice, break, dora and deal as today. It replaces the walls-rise for that hand only. Reduce motion / fast: skipped.
3. **Walls turned and given depth.** Each wall tile lies like the discards in front of it: short side along the wall, long side toward its player (owner: walls "run the wrong way"). Stacks show the side facing you, one band per tile left; along the side walls only the nearest stack's side shows; a soft shadow. Discards, called sets and hands stay flat (owner: "I do not like it for the discards"). The 3D walls-rise uses the same shape.

## Non-goals
No 3D table during play; no change to tap targets, discards, hand, or sizes other than the walls' depth.

## Approaches
- Tumble: three.js scene behind the menu panel (chosen; three is already used for the walls-rise) vs CSS-animated images (no real turning).
- Shuffle: a 3D overlay in screen coordinates like the walls-rise, ending exactly on the 2D stack rectangles (chosen) vs a perspective camera like the preview (would not line up with the 2D walls).

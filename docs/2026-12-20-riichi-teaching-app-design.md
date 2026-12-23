# Riichi Mahjong Teaching App — Design

Date: 2026-12-20
Status: draft for approval

## 1. Intent

A riichi mahjong app for iPhone (landscape) in which one person plays against three computer players, built to take someone who has **never heard of riichi mahjong** (or thinks "mahjong" is the Windows tile-matching game) to confident, independent play — and to teach scoring, which even experienced players find hard.

Why: the owner learned from *Riichi Mahjong* by Flyout Studios (iOS, Unity). It plays well, has configurable rules and good computer players, and it did teach the owner — but only because they went looking. Its teaching is text you have to seek out. This app's difference is **teaching that comes to you and is interactive**: you learn by doing on the real table, and the app explains what just happened at the moment it happens.

Audience for this build: the owner and people they know. Not the App Store (yet).

### What success looks like
- A total beginner can go from "what is this" to finishing a half-game (hanchan) without outside help.
- A true beginner reaches "graduation" (everything unlocked, teaching optional) in **about 6–8 hours**: ~1.5 h of lessons plus 8–10 half-games.
- Losing still feels like progress; a big win feels like a celebration.
- At an in-person game night, the app scores any hand (the calculator); the group keeps points with sticks.

## 2. Goals, non-goals, anti-goals

**Goals**
- Full 4-player riichi mahjong: 1 human vs 3 computer players, every rule handled by the app.
- Works **fully offline** once installed (saved to the iPhone home screen).
- Interactive lesson path, adaptive in-game coach, tap-to-explain on everything.
- Scoring school, score calculator, and a full game-night scorekeeper.
- Japanese and English throughout: every yaku and term shown as **kanji + romanized + English**; voice callouts in Japanese or English.
- Rewarding progression via points earned by play and learning.

**Non-goals (this build)**
- Online multiplayer, accounts, cloud sync between devices.
- App Store distribution (keep the door open; don't build for it).
- Music (leave a slot in the sound system; add later).
- Languages other than English for the interface text.

**Anti-goals (would make it a failure even if it works)**
- Any purchase, ad, timer, energy system, or "come back tomorrow" mechanic. No pay-to-progress, ever.
- A grind: progression that demands dedicating your life to mahjong.
- Teaching that is walls of text the player must go looking for.
- Computer players that cheat (see the player's hand or the wall).
- A cluttered phone screen where the table becomes hard to read.
- Robotic, synthesizer-sounding voices.

## 3. Constraints

- **Device:** iPhone in landscape is the primary target. Tablets get the same layout with more room. Must run smoothly on older iPhones.
- **Offline:** after first load, everything (game, computer players, lessons, voice clips, sound) runs with no network.
- **Delivery:** an installable web app (PWA) the user opens once from a link and adds to the home screen. Needs a free static host for that first load. Home-screen install matters: it keeps saved data from being cleared.
- **Free:** no paid services. Voice clips generated once with a free, open model; sound effects from CC0 libraries.
- **Originality:** we model the feature set on *Riichi Mahjong* but use none of its code, art, sounds, or character names. Tile art is original.
- **Rules source:** World Riichi Championship (WRC) rules, current edition, as the default.

## 4. Approaches considered

1. **Web app built from parts (chosen).** Plain-code rules/scoring engine shared by game, lessons, drills, calculator and scorekeeper; fast 2D renderer for the table; a small 3D layer only for showpiece moments; rule-based computer players; PWA for offline. Light, fast on phones, overlays for teaching are easy, can later be wrapped for the App Store. Trade-off: 3D is limited to moments, not a full 3D table.
2. **Game engine (Unity/Godot) exported to web.** How *Riichi Mahjong* is built; full 3D. Rejected: web exports are tens of MB, run poorly in iPhone Safari, awkward offline. Only pays off going native.
3. **Full 3D web table.** Closest to a real auto-table at all times. Rejected: harder to read on a phone, harder to overlay teaching, heavier, much longer to build, and contradicts the owner's choice of a flat table with 3D moments.

The owner picked approach 1.

## 5. Rules

### 5.1 Default: WRC
Lessons always teach WRC. Key WRC points to honor: no red fives; dora, kan dora, and ura dora (ura only for a riichi winner); no abortive draws (a hand ends only by win or exhaustive draw); 30,000 starting points; half-game (East + South). The builder implements the current WRC rulebook in full (yaku list, fu, payments, uma/oka, chombo, tenpai payments, dealer repeat, end-of-game conditions); where the rulebook is silent, follow common Japanese practice and note it.

### 5.2 Custom rulesets
Modeled on *Riichi Mahjong*'s custom rules screen: a ruleset dropdown (WRC default, plus user-made presets via "+"), each option with an ⓘ that explains it in beginner terms and links to its lesson. Options visible so far:
- Table flip: off / "Table flips are chombo"
- Number of rounds
- Starting points
- Game ends on bust
- Red dora: none / red-five layouts (e.g. 1 in man & sou, 2 in pin)
- Ura dora on/off
- Kan dora on/off
- **Advanced rules** (all supported by the engine from the start):
  - Open tanyao (kuitan) on/off
  - Multiple ron: double ron allowed / head-bump (first in turn order only)
  - Abortive draws on/off (WRC: off)
  - Nagashi mangan on/off
  - Kiriage mangan (4 han 30 fu and 3 han 60 fu round up) on/off
  - Double yakuman on/off
  - Renhou (blessing of man): off / mangan / yakuman
  - Agari-yame (last-hand dealer may stop while in 1st) on/off

All basic options from §5.2 (table flip, rounds, starting points, bust, red dora, ura dora, kan dora) and all advanced options are built into the engine from day one.

Teaching mode, hand suggestions and score estimates always follow the **active** ruleset. Custom rulesets are unlocked from the start but tucked behind an "advanced" area so beginners don't meet them first.

### 5.3 Table flip
A special move available when enabled. The player abandons the current hand at a cost of **8,000 points**, paid out like a non-dealer/dealer mangan chombo (4,000 to the dealer and 2,000 to each other player; 4,000 to each if the flipper is dealer) so table totals stay balanced. Then: the hand is redealt, same dealer, no honba added, riichi sticks returned to their owners. Comes with a dramatic tiles-flying animation; teaching mode gives a one-line cost reminder. Off by default under WRC.

## 6. Screens and features

### 6.1 Main areas
- **Lessons** (the beginner path)
- **Play** (free play vs computer players; teaching on/off once unlocked)
- **Scoring school** (lessons + drills)
- **Calculator & scorekeeper** (for in-person play)
- **Road / progress**
- **Options** (voice language, volumes, tile backs, ruleset, coach reset)

### 6.2 The table (landscape)
- Player's hand along the bottom; opponents' hands (tile backs) on the other three edges; discard ponds in the middle region; four walls around the center.
- **Center digital display** styled like a tournament auto-table: each seat's score facing that seat with its seat wind, the round (e.g. 東1局), honba (本場), tiles left in the wall (残), riichi sticks on the table; dice roll as LED pips on this screen.
- **Two tile sets, yellow-backed and blue-backed, alternating every hand**, like a tournament auto-table. Back colors configurable in Options; yellow/blue default.
- Flat 2D tiles for play, original art (traditional suits and honors).

### 6.3 Deal sequence (auto-table)
1. Dice roll on the center screen (animated pips → result).
2. Walls rise out of the table (3D moment, mechanical sound).
3. Wall breaks where the dice say; the 7-stack **dead wall (王牌)** visibly slides apart.
4. Dora indicator flips face-up on the dead wall (3rd stack from the break).
5. Hands dealt in groups of four.
Teaching mode adds a callout naming the dead wall and stating the actual dora (indicator + 1) during the first few deals, then stops.

**Approved mockup layout** (landscape, proportions on a 720×340 canvas):
- Felt table fills the screen. Player's 13–14 tiles across the bottom edge (the largest tiles on screen, about 13% of screen height). Opponent tile backs: a row along the top edge, columns along the left and right edges.
- Four walls of 17 stacks form a square in the middle (roughly the middle 40% of width, 60% of height). The dead wall slides outward from its wall by about half a tile width.
- Center of the square: the auto-table digital screen (dark panel with lighter bezel). Each seat's wind + score is printed along the edge facing that seat (bottom upright, top upside down, sides rotated). Middle of the screen: round (東1局), then "N本場 · 残 NN", then the two dice drawn as LED pips (red pips for 1 and 4, as on real dice) with "= total".
- Discard ponds sit between each hand and the walls (not shown in the deal mockup; standard 6-per-row layout).
- Teaching callouts sit to the right of the walls, near the player's hand, and never cover the discard ponds. The dead-wall callout points at the dead wall with a leader line.
- Player label (seat wind, dealer marker) bottom-left.

### 6.4 Lessons (interactive path)
Short hands-on puzzles on the real table, each a few minutes, each ending with a practice hand vs ★ opponents. Draft order (approved in principle):
1. This isn't the matching game
2. Meet the tiles (萬 characters, 筒 circles, 索 bamboo, winds, dragons; 4 of each)
3. Building a hand (runs, triplets, pair; 4 sets + 1 pair)
4. Your turn (draw, discard, choosing the least useful tile)
5. Tenpai (waits, how many are still live)
6. Winning needs a yaku (riichi, tanyao, yakuhai first)
7. Riichi (declaring, 1,000 stick, locked hand, ippatsu, ura dora)
8. Calling tiles (chi, pon, kan; open vs closed; the cost of calling)
9. Furiten (shown with your own discards)
10. Defense (genbutsu, suji, kabe)
11. Dora & scoring basics (han, dora, mangan — app counts points)
12. A full game (dealer rotation, honba, South round, placement)
**Advanced lessons** (unlocked on the road): reading discards, push vs fold, counting fu yourself, and more.

### 6.5 Teaching mode (in free play)
Shows:
- Tiles left in the wall.
- Tenpai indicator, waits, and how many of each wait are live.
- Suggested hands to aim for: how many tiles away, and a rough score range.
- Safety markers on your tiles when an opponent is in riichi: 🛡 現物 genbutsu (fully safe — includes tiles the riichi player discarded and tiles they passed on after riichi), ◐ suji (probably safe), ⚠ dangerous; kabe and honors later.
- Explanations whenever a rule steps in (furiten, illegal call, win refused for no yaku), pointing at the exact tiles responsible.
- When an opponent declares riichi: what riichi means (sideways tile, stick, locked hand), then how to defend.

**Adaptive coach:** each teaching moment ("first pon chance", "first tenpai", "first furiten", "first opponent riichi", …) is tracked. First couple of times: the game pauses and asks/offers a choice. After the player handles it correctly: a non-blocking nudge. Eventually: silent. Coach can be reset in Options.

### 6.6 Tap-to-explain (always available, even with teaching off)
Any table marker or term can be tapped for a small explainer card: seat wind, round marker, dora indicator, honba/riichi sticks, sideways discards, called sets, dead wall, and every line on the win screen (e.g. tap 平和 Pinfu to see why the hand counted). Card format: **kanji · romanized · English**, a short plain-language explanation, and **Show lesson →** which plays the relevant lesson as a quick replay and returns to the game exactly where it was. In non-teaching mode nothing pops up unprompted.

### 6.7 Naming convention
Every yaku and game term appears as kanji + romanized + English, e.g. 断幺九 Tanyao · All Simples · 1 han; 立直 riichi; 振聴 furiten; 聴牌 tenpai. Where English has no good name, use a short description.

### 6.8 Computer players
- A cast of named characters with **classic Italian names**, each with a 1–3 star skill rating and a five-axis style chart (hand size, defense, win rate, speed, stealth), modeled on *Riichi Mahjong*'s roster. Draft cast:
  - ★ Enzo (reckless, never folds), Martina (calls everything, cheap fast hands), Paolo (chases big hands), Giulia (folds at first riichi)
  - ★★ Lorenzo (balanced), Bianca (fast/open, loves tanyao), Matteo (defensive), Francesca (patient, closed/riichi)
  - ★★★ Gianluigi (big hands), Eleonora (stealthy waits), Alessandro (calm all-rounder), Nonna Rosa (final boss)
- Each gets a few lines of personality (on riichi, on win, when you deal in).
- Seat selection: fill three seats or roll the dice for a random table.
- Beginners start at ★ tables; stronger players are suggested as the player improves.
- **Fair:** they only use information a human at that seat could see.
- Rule-based, not a trained neural net: hand efficiency (shanten / tile acceptance), tile danger estimation, push/fold, then personality weights. Must be able to state the reason for a move in words (used by teaching).

### 6.9 Progression ("the road")
- Points from: placement (4th still earns some), lesson milestones, firsts (first riichi win, first safe fold vs riichi, first yakuman…).
- Big wins (mangan, haneman, baiman, sanbaiman, yakuman) get a fanfare and bonus the first time.
- Unlocks along one visible road: new opponents (Nonna Rosa last), later and advanced lessons, tile designs, and **non-teaching mode**.
- **Graduation:** everything open, teaching optional, hints a toggle. After graduation points are bragging rights and stats only.
- **Placement shortcut** for experienced players: one placement game vs ★★ opponents unlocks everything.
- East-only games count for half points.
- Target pace: ~6–8 hours for a true beginner. No money anywhere.

### 6.10 Scoring school
Order: (1) counting han, (2) limit hands (mangan and up — fu irrelevant), (3) the common 30/40 fu rows, (4) counting fu piece by piece, (5) payments (dealer/non-dealer, ron/tsumo splits, honba). Each step has puzzles. **Drills:** "What's this hand worth?", multiple choice first, then exact; drills earn road points. In real games, the win screen shows yaku → han → fu pieces → points, every line tappable.

### 6.11 Score calculator (in-person)
Build the hand by tapping tiles; set calls, winning tile, ron/tsumo, seat and round wind, riichi/ippatsu/other situational yaku, dora count, honba. Output: each yaku (three names) with han, fu, final points and payments. **Show me how** walks through the fu count step by step.

### 6.12 Game-night scorekeeper
> **Dropped (owner, 2026-12-22):** the owner's group plays with point sticks, so nobody needs scores kept between hands; the calculator (6.11) was the real goal. A small end-of-game placement/uma helper can be added later if wanted.

Track a full in-person game: four players' names and totals, dealer, round, honba, riichi sticks on the table; enter each hand's result (via the calculator or a direct han/fu entry, draws with tenpai/noten, chombo); final placement with WRC uma/oka (or the active ruleset). Reuses the same scoring engine.

### 6.13 Save & resume
State saved after every action, on the device. On reopening mid-hand: "Continue East 2, 1 honba?" or "Start new". Progress, coach state, rulesets and stats are all saved locally per device.

### 6.14 Sound
- **Options:** Voice Japanese / English / Off; sound effects on/off; separate volume sliders.
- **Voice callouts:** every discard named (e.g. "ii-pin" / "one dot"); calls (pon, chi, kan, riichi, ron, tsumo); on win, each yaku read out, then the limit name (mangan, haneman, baiman, sanbaiman, yakuman). Ideally distinct voices per character.
- **Voice source:** pre-generated clips using **Kokoro** (free, Apache-2.0 open model with English and Japanese voices), generated once on a computer and bundled. Japanese voices are fewer and less polished: generate a sample set early for the owner to judge before generating everything. Every clip must be replaceable (so human recordings can be swapped in later).
- **Effects:** draw click, discard clack, harder slap for the riichi discard, called sets sliding, ron/tsumo reveal, auto-table shuffle hum, dice rattle, walls rising clunk, dead wall slide, riichi stick knock, point-stick clink. From CC0 libraries; owner's own tile recordings could replace them.
- **Music:** none this build; reserve a music channel in the sound system.

### 6.15 Animations
- Riichi: stick slams into the table, center screen flash.
- Ron / tsumo: dramatic hand reveal.
- Mangan and above: escalating celebration, biggest for yakuman.
- Table flip: tiles flying (3D).
- Menu background: tumbling 3D tiles.
- Respect the phone's reduce-motion setting.

## 7. Decided "how" (owner's choices and my calls)

Owner decided: web app (approach 1), offline PWA, landscape iPhone, flat 2D table with 3D moments, WRC default + custom rulesets, free Kokoro-generated voices, Italian-named cast, no monetization.

My calls (owner may override):
- One shared rules/scoring engine used by everything; heavily tested against known hands.
- Rule-based computer players with explainable decisions.
- Chombo-style payout for table flip; teaching overlays placed bottom-right near the hand.
- Points/unlock pacing numbers are tunable constants, set to hit the 6–8 hour target.
- **Teaching vs hints:** before graduation, teaching mode is always on (the adaptive coach governs how often it interrupts). At graduation it splits into two separate toggles: **Coach** (pauses, rule explanations, riichi briefings) and **Hints** (tenpai/waits, live-tile counts, hand suggestions, safety markers). The wall count lives on the center screen and is always visible. Tap-to-explain is always available and is not a toggle.
- **Placement shortcut:** one game vs ★★ opponents; finishing 1st or 2nd unlocks everything. Any other finish just returns you to the normal road with the points earned; it can be retried anytime.
- **Oldest supported phone:** iPhone XR / iPhone 11 on iOS 16 or later. Voice clips stored as compressed audio, and the whole app plus clips kept under ~40 MB.

## 8. Left to the builder
- Specific libraries (2D renderer, 3D layer, build tooling), file structure, and data formats.
- Exact computer-player algorithms and tuning per character.
- Exact point values per event and unlock thresholds (within the pacing target).
- Tile art production approach (must be original), UI styling details beyond the approved mockup.
- Choice of CC0 sound sources and free static host.
- Full wording of lessons, explainer cards, and character lines (owner reviews).

## 9. Build order (owner approved)
Each stage ends with something the owner can play and give feedback on.
1. **Playable table:** full WRC game vs ★ opponents, auto-table deal, two alternating tile sets, center digital screen, tap-to-explain, save & resume, tile sound effects. Rules engine supports every ruleset option from day one.
2. **Teaching:** adaptive coach, hints, safety markers, first lessons.
3. **Scoring:** calculator, game-night scorekeeper, scoring school and drills.
4. **Full cast and the road:** all 12 opponents, points, unlocks, graduation, placement shortcut, remaining and advanced lessons, custom ruleset screen.
5. **Voices and big animations:** Japanese voice samples reviewed by the owner first, then full clip sets; riichi/ron/tsumo/limit-hand/table-flip animations.

## 10. Open questions
None blocking. Owner reviews lesson wording, character lines and voice samples as they're produced.

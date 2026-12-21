# Stage 2: Teaching — Design

Date: 2026-12-20
Status: approved in conversation ("let's build"), pending owner review of this write-up
Parent spec: `docs/2026-12-20-riichi-teaching-app-design.md` (sections 6.4–6.7, 6.9, 7)

## 1. Intent

Stage 1 gave a playable table. Stage 2 makes the table teach, so a friend who has never played can learn without the owner sitting beside them. The owner's friends mostly know rummy, so building melds comes easily. **The biggest hang-up the owner sees is a complete hand that can't win: "why does this hand score nothing?"** Stage 2 is built around catching and explaining that, along with the other first-time moments.

The framing the owner approved for that hang-up:
- Rummy explains the shape (sets and a pair). **Poker explains the scoring:** a hand needs a named pattern, a yaku, and riichi has no "high card".
- Why the rule exists: without it, the best play would be to call everything and finish junk hands fast.
- The trap is narrow: a closed hand almost always has a yaku available (riichi, or winning on your own draw). Trouble starts when you call. **"Know your yaku before you call."**
- Three starter yaku cover most hands: riichi (closed), tanyao (all simples; open is allowed under House Rules), yakuhai (dragon or value-wind triplet).
- Dora are not yaku: they multiply, and zero times anything is zero.

## 2. Goals, non-goals, anti-goals

**Goals**
1. **Play log:** a local record of every hand played and every coach moment, which the coach (now) and the road (stage 4) learn from.
2. **Coach:** pauses, nudges and goes silent per moment, as in section 4.
3. **Hints:** waits and live tiles (the existing tenpai/riichi panel), how far the hand is from ready, the yaku in reach with a rough value, and safety markers when an opponent is in riichi.
4. **Lessons 1–6** of the beginner path, each a few minutes on the real table and ending with a practice hand.
5. **Term cards:** about 40 new cards, more places to tap, and an Options setting with three levels.
6. **Options:** Coach on/off, Hints on/off, Term cards Off / Standard / Everything, Reset coach.
7. **Yaku list:** a cheat sheet of every yaku, reachable from the main menu and from a 役 button during a game (section 7a).
8. **Main menu:** Continue · New game · Lessons · Yaku list · Options. Scoring joins in stage 3; no placeholder before then.

**Non-goals (later stages)**
- Lessons 7–12: a stage 2 follow-up, written after the owner reviews 1–6.
- Advanced lessons, kabe and push/fold reads: stage 4.
- The points road, unlocks and graduation: stage 4. Until then the Options switches stand in.
- Voice: stage 5.

**Anti-goals**
- Walls of text. Every explanation is one short card pointing at the actual tiles.
- A coach that nags a player who already knows. Nudges fade, and the switches turn it off.
- A "safe" marker on a tile someone can ron on. Genbutsu must be exact.
- Cluttering the table on a phone screen.

## 3. Constraints

- Everything stays offline and on the device. The play log lives in IndexedDB beside saved games.
- No new paid services or network calls.
- Computer players stay fair: hints and markers are computed from the player's own view (`viewFor`), never the full state.
- Teaching text follows the naming rule: kanji · romaji · English.

## 4. The coach

The coach watches for every moment at once. For each moment it remembers how many times it paused and how many times the player handled it well.

| Moment | When | What it does |
|---|---|---|
| `no_yaku_call` *(strict)* | A chi, pon or open kan is offered, and after it no yaku would be in reach (section 5.3) | Pauses before the call. Says which starter yaku are and aren't in reach. Choices **Skip** / **Call anyway** / Tell me more. Good choice: skipping, or calling with a yaku in reach. |
| `first_call` | The first chi or pon offer where a yaku *is* in reach | Explains what calling costs: open hand, no riichi, some yaku drop a han. |
| `first_riichi_chance` | Riichi is offered | Explains the bet, the 1,000 stick and the locked hand. Opens the riichi panel. |
| `first_tenpai` | A discard would leave the hand ready, without riichi | Points at the tenpai panel's waits and live counts, and whether the hand has a yaku. |
| `furiten` | A discard would leave the player furiten, or they are furiten when a winning tile is discarded | Highlights the discard responsible. |
| `opponent_riichi` | An opponent declares riichi | Explains riichi from the other side and turns on safety markers for this hand. |
| `dealt_into_riichi` | The player's discard is ronned by a riichi player | On the result screen, shows which of the player's tiles were safe at that moment. |

**Stages:** a normal moment pauses for its first 2 occurrences. After that it nudges (a small non-blocking line in the tip area) until the player has handled it well twice, then goes silent. `no_yaku_call` keeps pausing until the player has made 3 good choices, then nudges, and never goes silent before graduation. Graduation arrives in stage 4; until then, "never" means while the Coach switch is on.

**Handled well** means: `first_call` and `first_riichi_chance`, any decision once the card has been read (they teach, they don't test). `first_tenpai`, choosing a discard that keeps the hand ready. `furiten`, choosing a discard that avoids furiten when one exists. `opponent_riichi`, the player's next discard being genbutsu or suji. `dealt_into_riichi` is shown after the fact and counts each time it fires.

**Look:** the game waits; a card appears in the tip area beside the hand (bottom right, as in the parent spec); the tiles it talks about light up. The card has a title, at most three short sentences, the choices, and **Tell me more →**, which opens the term card or lesson.

**State:** per-moment counters are saved on the device. **Reset coach** in Options clears them.

## 5. Hints

### 5.1 Tenpai and riichi panel (exists)
No change in behavior. The words "tenpai", "furiten" and "no yaku" and each wait tile become tappable (term cards, Standard).

### 5.2 How far from ready
When not tenpai, the tip area shows one line: "2 tiles from ready (二向聴)". Tapping the line opens the shanten card. It is hidden while a coach card or a panel is showing.

### 5.3 Yaku in reach
One shared check, used by the coach's no-yaku warning and by the hint line. Given the hand after a possible call or discard, it reports which of these are still reachable:
- **Riichi:** the hand is closed.
- **Menzen tsumo:** the hand is closed.
- **Tanyao:** every called set is all simples, the rules allow open tanyao or the hand is closed, and no more than 2 concealed tiles are terminals or honors.
- **Yakuhai:** a called or concealed triplet, or a concealed pair, of a dragon, the seat wind or the round wind.
- **Toitoi:** every called set is a triplet or quad, and the concealed tiles hold at least 3 pairs.
- **Honitsu / chinitsu:** every called set and at least 10 of the 14 tiles are in one suit plus honors.

Anything else (sanshoku, ittsu, chanta and so on) is not counted. That is deliberate: a warning is advice with **Call anyway**, and the starter yaku are the ones a beginner plans around. The hint line shows the reachable ones with a rough value, e.g. "Within reach: tanyao (1 han) + 1 dora → about 2,000".

### 5.4 Safety markers
Shown on the player's hand tiles while any opponent is in riichi (when Hints are on, or always after the `opponent_riichi` moment in that hand):
- 🛡 **Genbutsu (fully safe):** the tile is in that riichi player's discards, or someone discarded it after their riichi and they didn't ron. This must be exact. It replaces the bots' approximate version, and the bots switch to the exact one too.
- ◐ **Suji (probably safe):** by the riichi player's discards: 4 makes 1 and 7 suji, 5 makes 2 and 8, 6 makes 3 and 9, and each pairs back.
- ⚠ **Dangerous:** everything else, honors included (honor reads come later).
- **Several riichi players:** a tile shows the worst of its markers against each of them.

## 6. Lessons 1–6

**Format:** every lesson runs on the real table, using hand-built deals (the existing preset system). A lesson is a list of steps. Each step shows a short card (at most three sentences), may light up tiles, and either waits for **Next** or for one specific action ("Tap the tile that doesn't belong"). A wrong action gets a one-line hint and another try, never a fail. The last step of each lesson is a practice hand against ★ players with the coach on. Finishing it (win, lose or draw) completes the lesson.

**Menu:** the main menu gains **Lessons**, a list of 1–6 with check marks. The next unfinished lesson is highlighted. Progress is saved on the device and written to the play log.

**Content** (wording drafted by the builder, then reviewed by the owner on the test page):
1. **This isn't the matching game.** What riichi is, the rummy comparison: four sets and a pair, four players, draw one and discard one.
2. **Meet the tiles.** The three suits, winds and dragons, four of each, red fives. Tap-to-find puzzles.
3. **Building a hand.** Runs, triplets, the pair; spotting complete and incomplete hands.
4. **Your turn.** Draw and discard; choosing the least useful tile; partial sets.
5. **Tenpai.** Waits (two-sided, middle, edge, two-pair, single) and counting how many are left.
6. **Winning needs a yaku.** The poker framing. A complete hand with no Ron button, then fixing it three ways: stay closed and riichi, move toward all simples, pon a dragon. "Know your yaku before you call."

Each term card covered by a lesson gets **Show lesson →**.

## 7. Term cards

**Levels** (Options, default Standard):
- **Off:** nothing on the table opens a card. Cards still open when asked for: **Tell me more**, **Show lesson** and the lessons themselves.
- **Standard:** everything tappable today, plus about 40 new cards (below) and these new spots: name tags (wind, dealer, riichi badge), the riichi/tenpai panels (tenpai, furiten, no yaku, each wait), draw and abortive headings in the result popup, the agari-yame box, and terms inside a card's own text.
- **Everything:** Standard plus every tile on the table (discards, called tiles, dora indicators, panel tiles: a tile card with its three names and what it's useful for), the walls and dice, opponents' face-down hands, an ⓘ beside each rule in Options and the rules editor, and **press and hold** on the player's own hand tiles and the action buttons. Normal taps keep doing what they do now.

**New cards** (kanji · romaji · English):
- Tiles: 萬子 Manzu Characters · 筒子 Pinzu Dots · 索子 Souzu Bamboo · 字牌 Jihai Honors · 風牌 Kazehai Winds · 三元牌 Sangenpai Dragons · 么九牌 Yaochūhai Terminals & honors · 赤ドラ Aka dora Red fives
- Hand: 面子 Mentsu Set · 順子 Shuntsu Run · 刻子 Kōtsu Triplet · 槓子 Kantsu Quad · 雀頭 Jantō Pair · 和了 Agari Complete hand · 門前 Menzen Closed hand · 副露 Fūro Open hand
- Turn: 向聴 Shanten Tiles from ready · 搭子 Tātsu Partial set · 受け入れ Ukeire Tile acceptance
- Waits: 待ち Machi Wait · 両面 Ryanmen Two-sided · 嵌張 Kanchan Middle · 辺張 Penchan Edge · 双碰 Shanpon Two pairs · 単騎 Tanki Single
- Yaku: 役 Yaku · 役なし Yaku nashi No yaku
- Safety: 現物 Genbutsu · 筋 Suji · 安牌 Anpai Safe tile · 危険牌 Kikenhai Dangerous tile · ベタオリ Betaori Folding
- Open vs closed: 食い下がり Kuisagari "Open hands lose a han" · 門前限定 Menzen-only "Closed hands only"
- Game: 局 Kyoku Hand · 半荘 Hanchan Half game · 流局 Ryūkyoku Draw · 途中流局 Tochū ryūkyoku Abortive draw · ノーテン罰符 Nōten bappu No-ten payment · 連荘 Renchan Dealer repeat · オーラス Ōrasu Last hand · あがりやめ Agari-yame · ウマ Uma Placement bonus · オカ Oka First-place bonus

Every yaku card also shows its value both ways: "Closed 3 han · Open 2 han", or "Closed only". The coach's first-call card links to Kuisagari and Menzen-only; lesson 6 mentions them (full treatment in lesson 8).

Plus one card per tile kind (34) for the Everything level, built from the existing tile names rather than written one by one.

All new card text is collected in one review file, `docs/teaching/term-cards.md`, which the owner reviews; the app reads the same text.

## 7a. Yaku list (cheat sheet)

- Every yaku, grouped by value: 1 han, 2 han, 3 han, 6 han, mangan, yakuman. Each row: kanji · romaji · English, closed / open value with a "closed only" mark, a one-line description, and a small example hand in real tiles. Tapping a row opens the full card.
- **Common / All** toggle, default Common: riichi, menzen tsumo, pinfu, tanyao, yakuhai, iipeikou, chiitoitsu, toitoi, sanshoku, ittsu, honitsu, chanta.
- Follows the active ruleset (for example, open tanyao shown as allowed or not, double yakuman on or off).
- Every example hand is checked by the real scoring engine in the tests: it must score that yaku.
- Opens from the main menu (**Yaku list**) and from a small **役** button on the table during a game. During a game the list opens over the table, play waits, and closing it returns to the exact same moment.

## 8. Play log

- One record per finished hand: date, ruleset id, seat wind, dealer or not, result (won / dealt in / tsumo against / draw ready / draw not ready), han and points if won, whether the player called or declared riichi, and the coach moments that fired with the player's choice.
- One record per lesson step completed and per lesson finished.
- Kept in IndexedDB under its own key, with a format version. The newest 5,000 hand records are kept; older ones are dropped. That is years of play.
- Writing to the log must never block or break play: failures are ignored, like saving.
- No screen shows the log yet. The road (stage 4) does. A tiny "hands played / wins" line in Options proves it's recording.

## 9. Approaches considered

1. **Teaching layers on the existing table (chosen).** The coach is a pure function from the player's view and legal actions to "moments", and lessons are step lists over preset deals. Everything reuses the real engine, table and input gate. It is testable without a browser, and lessons feel like the real game because they are the real game.
2. **Separate lesson screens with their own mini-boards.** Easier to lay out one puzzle at a time, but it's a second rendering of tiles and hands to maintain, and it breaks the parent spec's "learn by doing on the real table".
3. **Scripted tutorials (pre-recorded sequences).** Cheapest to author, but not interactive, and it can't react to the player's actual hand. That works against the reason for this stage.

## 10. Decided "how"

Owner decided: the yaku list with a Common/All toggle, in the menu and in game; kuisagari and menzen-only cards; lessons 1–6 now and 7–12 next; the stricter no-yaku moment; term cards for "basically everything"; three term-card levels defaulting to Standard; press and hold for hand tiles and buttons; the poker framing.

Builder's calls (owner may override):
- The yaku-in-reach rules in 5.3, deliberately limited to starter yaku.
- Coach counts: 2 pauses, then nudges until 2 good handlings; the strict moment needs 3.
- Safety markers come on with Hints, or for that hand once `opponent_riichi` has fired.
- Play log cap of 5,000 hands.
- Press-and-hold time of 450 ms, the usual iPhone feel.
- The shanten line in the tip area only shows when nothing else is there.

## 11. Left to the builder
- File structure and data formats for lessons, the coach state and the log.
- Exact card and lesson wording (owner reviews).
- Visual details of the coach card, markers and Lessons menu, within the existing style.

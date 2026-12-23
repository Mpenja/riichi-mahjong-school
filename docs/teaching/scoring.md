# Scoring: the Fu tab

Generated from src/explain/fuSheet.ts. Do not edit by hand.

## House Rules

### What fu is

- **符 Fu · Minipoints**: Small points for how the hand is built and how it was won. Together with han they set the score, but they only matter below mangan.

### When fu doesn't matter

- **Mangan and up** (5+ han): At 5 han or more the hand is mangan or higher, whatever its fu. 4 han with 40 fu or more, and 3 han with 70 fu or more, also reach mangan. With these rules, 4 han 30 fu and 3 han 60 fu round up to mangan too. Yakuman hands don't count fu at all.

### The start

- **Every hand** (20): Every winning hand starts at 20 fu.
- **Closed hand won by ron** (+10): A closed hand (no calls) that wins on someone's discard adds 10.  
  Example: `234m567p345s99s123s`, winning tile 1s by ron
- **Tsumo** (+2): Winning on your own draw adds 2, except with pinfu.  
  Example: `123m789p222s55m678s`, winning tile 6s by tsumo

### Sets

- **Triplet: middle tiles · terminals and honors** (2 · 4 open, 4 · 8 concealed): Runs score nothing. A triplet of middle tiles (2–8) is worth 2 open or 4 concealed. Terminals (1s and 9s) and honors are worth double: 4 open, 8 concealed. A triplet finished by ron counts as open.  
  Example: `234m567p345s99s777z`, winning tile 3s by ron
- **Kan: middle tiles · terminals and honors** (8 · 16 open, 16 · 32 concealed): A kan is worth four times its triplet: 8 or 16 open, 16 or 32 concealed.  
  Example: `234m567p99s345s` + kan:5555z, winning tile 5s by ron

### Pair and wait

- **Pair of value tiles** (+2): A pair of dragons: 2 fu. A pair of your seat wind or the round wind: 2 fu. A pair that is both your seat wind and the round wind: 2 fu. Any other pair: nothing.  
  Example: `234m567p345s123s55z`, winning tile 1s by ron
- **One-tile wait** (+2): Waiting on just one tile adds 2: the middle of a run (4-6 waiting on 5), the edge (1-2 waiting on 3), or a single tile for the pair. A two-sided wait adds nothing.  
  Example: `234m567p345s99s123s`, winning tile 2s by ron

### Round up

- **To the next 10** (↑10): Add everything up, then round up to the next 10: 32 becomes 40, 26 becomes 30.

### Special cases

- **Seven pairs** (25): Seven pairs is always exactly 25 fu, with no rounding.  
  Example: `1122m3344p5566s77z`, winning tile 7z by ron
- **Pinfu by tsumo** (20): Pinfu won by tsumo is always 20 fu: the tsumo 2 is not added.  
  Example: `234m567p345s99s123s`, winning tile 1s by tsumo
- **Open hand with no fu** (30): An open hand that would score only the starting 20 counts as 30.  
  Example: `456m789m345p22s` + chi:123m, winning tile 4m by ron

## Classic

### What fu is

- **符 Fu · Minipoints**: Small points for how the hand is built and how it was won. Together with han they set the score, but they only matter below mangan.

### When fu doesn't matter

- **Mangan and up** (5+ han): At 5 han or more the hand is mangan or higher, whatever its fu. 4 han with 40 fu or more, and 3 han with 70 fu or more, also reach mangan. Yakuman hands don't count fu at all.

### The start

- **Every hand** (20): Every winning hand starts at 20 fu.
- **Closed hand won by ron** (+10): A closed hand (no calls) that wins on someone's discard adds 10.  
  Example: `234m567p345s99s123s`, winning tile 1s by ron
- **Tsumo** (+2): Winning on your own draw adds 2, except with pinfu.  
  Example: `123m789p222s55m678s`, winning tile 6s by tsumo

### Sets

- **Triplet: middle tiles · terminals and honors** (2 · 4 open, 4 · 8 concealed): Runs score nothing. A triplet of middle tiles (2–8) is worth 2 open or 4 concealed. Terminals (1s and 9s) and honors are worth double: 4 open, 8 concealed. A triplet finished by ron counts as open.  
  Example: `234m567p345s99s777z`, winning tile 3s by ron
- **Kan: middle tiles · terminals and honors** (8 · 16 open, 16 · 32 concealed): A kan is worth four times its triplet: 8 or 16 open, 16 or 32 concealed.  
  Example: `234m567p99s345s` + kan:5555z, winning tile 5s by ron

### Pair and wait

- **Pair of value tiles** (+2): A pair of dragons: 2 fu. A pair of your seat wind or the round wind: 2 fu. A pair that is both your seat wind and the round wind: 4 fu. Any other pair: nothing.  
  Example: `234m567p345s123s55z`, winning tile 1s by ron
- **One-tile wait** (+2): Waiting on just one tile adds 2: the middle of a run (4-6 waiting on 5), the edge (1-2 waiting on 3), or a single tile for the pair. A two-sided wait adds nothing.  
  Example: `234m567p345s99s123s`, winning tile 2s by ron

### Round up

- **To the next 10** (↑10): Add everything up, then round up to the next 10: 32 becomes 40, 26 becomes 30.

### Special cases

- **Seven pairs** (25): Seven pairs is always exactly 25 fu, with no rounding.  
  Example: `1122m3344p5566s77z`, winning tile 7z by ron
- **Pinfu by tsumo** (20): Pinfu won by tsumo is always 20 fu: the tsumo 2 is not added.  
  Example: `234m567p345s99s123s`, winning tile 1s by tsumo
- **Open hand with no fu** (30): An open hand that would score only the starting 20 counts as 30.  
  Example: `456m789m345p22s` + chi:123m, winning tile 4m by ron

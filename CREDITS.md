# Credits

- Tile art: original SVG drawings made for this app in the style of a real Japanese set (src/render/tileArt.ts).
- Sound effects: synthesized in code with the Web Audio API (src/audio/sound.ts). No recorded samples are used yet; recorded clips can replace any effect via SoundManager.useClip().
- Rules: World Riichi Championship Rules 2025 (worldriichi.org). The rulebook text is not reproduced; the engine implements its rules.
- Libraries: PixiJS (MIT), three.js (MIT), idb-keyval (Apache-2.0), Workbox via vite-plugin-pwa (MIT).
- Brush lettering on the tiles: outlines generated from Yuji Boku (Kinuta Font Factory), SIL Open Font License 1.1 — see LICENSE-OFL-YujiBoku.txt. Regenerate with `node tools/build-glyphs.cjs`.
- Winds and dragons: outlines from 衡山毛筆フォント行書 (Kouzan Brush Font Gyousho) by calligrapher 青柳衡山 (Aoyagi Kouzan), distributed free by Musashi System (opentype.jp/kouzangyousho.htm); the publisher states commercial use is allowed. Source outlines: tools/kouzan-gyosho-honors.json.

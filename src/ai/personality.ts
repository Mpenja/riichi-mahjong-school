export interface Personality {
  id: string; name: string; stars: 1 | 2 | 3;
  style: string;            // one line, shown on the player card
  callEagerness: number;    // 0..1 — how readily they call pon/chi
  foldThreshold: number;    // 0..1 — danger they accept facing a riichi (1 = never folds)
  bigHandBias: number;      // 0..1 — keeps value tiles / one-suit shapes longer
  riichiEagerness: number;  // 0..1 — chance to riichi when they can
}

export const STAR1: Personality[] = [
  { id: 'enzo', name: 'Enzo', stars: 1, style: 'Cheerful and reckless. Never folds.', callEagerness: 0.3, foldThreshold: 1.0, bigHandBias: 0.2, riichiEagerness: 1.0 },
  { id: 'martina', name: 'Martina', stars: 1, style: 'Calls everything for fast, cheap hands.', callEagerness: 0.9, foldThreshold: 0.6, bigHandBias: 0.1, riichiEagerness: 0.6 },
  { id: 'paolo', name: 'Paolo', stars: 1, style: 'Chases big hands, rarely lands them.', callEagerness: 0.2, foldThreshold: 0.7, bigHandBias: 0.8, riichiEagerness: 0.8 },
  { id: 'giulia', name: 'Giulia', stars: 1, style: 'Plays it safe and folds at the first riichi.', callEagerness: 0.2, foldThreshold: 0.1, bigHandBias: 0.2, riichiEagerness: 0.7 },
];

export const ALL_PERSONALITIES: Personality[] = [...STAR1];

export function personalityById(id: string): Personality {
  const p = ALL_PERSONALITIES.find(x => x.id === id);
  if (!p) throw new Error(`unknown bot ${id}`);
  return p;
}

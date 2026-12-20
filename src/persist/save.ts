import { createStore, del, get, set, type UseStore } from 'idb-keyval';
import type { GameState } from '../engine/game';
import type { TileKind } from '../engine/tiles';

export interface SavedGame { version: 1; savedAt: number; game: GameState; summary: { roundLabel: string; honba: number } }

const KEY = 'riichi-save';
let store: UseStore | null = null;
function getStore(): UseStore {
  if (!store) store = createStore('riichi-school', 'kv');
  return store;
}

const WIND_NAMES = ['East', 'South', 'West', 'North'];
export function roundLabel(roundWind: TileKind, roundNumber: number): string {
  return `${WIND_NAMES[roundWind - 27]} ${roundNumber}`;
}

/** Call only at stable decision points (the human's turn or claim, or a finished hand). */
export async function saveGame(g: GameState): Promise<{ ok: boolean }> {
  try {
    const rec: SavedGame = { version: 1, savedAt: Date.now(), game: g, summary: { roundLabel: roundLabel(g.roundWind, g.roundNumber), honba: g.honba } };
    await set(KEY, rec, getStore());
    return { ok: true };
  } catch {
    store = null;
    return { ok: false };
  }
}

export async function loadGame(): Promise<SavedGame | null> {
  try {
    const rec = await get(KEY, getStore());
    if (!rec || typeof rec !== 'object' || rec.version !== 1 || !rec.game?.round || !rec.summary) return null;
    return rec as SavedGame;
  } catch {
    store = null;
    return null;
  }
}

export async function clearGame(): Promise<void> {
  try { await del(KEY, getStore()); } catch { store = null; }
}

export async function storageAvailable(): Promise<boolean> {
  try {
    await set('probe', 1, getStore());
    await del('probe', getStore());
    return true;
  } catch {
    store = null;
    return false;
  }
}

import { createStore, del, get, set, type UseStore } from 'idb-keyval';
import type { GameState } from '../engine/game';
import type { TileKind } from '../engine/tiles';

export interface SavedGame { version: 1; savedAt: number; game: GameState; summary: { roundLabel: string; honba: number } }

const KEY = 'riichi-save';
/** Some browsers' storage hangs instead of failing; give up after this long so play never waits on it. */
export const STORAGE_TIMEOUT_MS = 1500;
function withTimeout<T>(p: Promise<T>): Promise<T> {
  return new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('storage timed out')), STORAGE_TIMEOUT_MS);
    p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); });
  });
}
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
    await withTimeout(set(KEY, rec, getStore()));
    return { ok: true };
  } catch {
    store = null;
    return { ok: false };
  }
}

export async function loadGame(): Promise<SavedGame | null> {
  try {
    const rec = await withTimeout(get(KEY, getStore()));
    if (!rec || typeof rec !== 'object' || rec.version !== 1 || !rec.game?.round || !rec.summary) return null;
    return rec as SavedGame;
  } catch {
    store = null;
    return null;
  }
}

/** Read a value from the app's on-device store; null on any failure. */
export async function kvGet(key: string): Promise<unknown> {
  try { return await withTimeout(get(key, getStore())); } catch { store = null; return null; }
}
/** Write a value to the app's on-device store; throws on failure (callers decide whether that matters). */
export async function kvSet(key: string, value: unknown): Promise<void> {
  try { await withTimeout(set(key, value, getStore())); } catch (e) { store = null; throw e; }
}

export async function clearGame(): Promise<void> {
  try { await withTimeout(del(KEY, getStore())); } catch { store = null; }
}

export async function storageAvailable(): Promise<boolean> {
  try {
    await withTimeout(set('probe', 1, getStore()));
    await withTimeout(del('probe', getStore()));
    return true;
  } catch {
    store = null;
    return false;
  }
}

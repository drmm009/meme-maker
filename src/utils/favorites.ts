// The starred templates (My Favorites), one list for the whole app: Home's grid, Explore and the
// editor's Templates sheet all read it with useFavorites, so a star made in one shows in the others
// straight away. Kept on the device in localStorage (meme_favorite_templates, as before); while
// someone is signed in, services/backend/favoritesSync keeps it in step with their account.
import { useSyncExternalStore } from 'react';
import { safeGet, safeSet } from './storage';

export const FAVORITES_KEY = 'meme_favorite_templates';
const EVENT = 'memelime-favorites';

let cached: { raw: string | null; list: string[] } = { raw: null, list: [] };

export function readFavorites(): string[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(FAVORITES_KEY);
  } catch {
    return cached.list;
  }
  if (raw === cached.raw) return cached.list;
  const saved: unknown = safeGet(FAVORITES_KEY);
  const list = Array.isArray(saved) ? [...new Set(saved.filter((v): v is string => typeof v === 'string' && v.length > 0))] : [];
  cached = { raw, list };
  return list;
}

// Replaces the list. `fromSync` marks a change that came from the account, so it isn't sent back.
export function writeFavorites(list: string[], fromSync = false) {
  const next = [...new Set(list)];
  if (!safeSet(FAVORITES_KEY, next)) cached = { raw: cached.raw, list: next };
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { fromSync } }));
}

// A template in or out of My Favorites.
export function toggleFavorite(id: string) {
  const list = readFavorites();
  writeFavorites(list.includes(id) ? list.filter((f) => f !== id) : [...list, id]);
}

// Called when the list changes here (not when a sync brought the change), for syncing it.
export function onFavoritesEdited(fn: () => void): () => void {
  const handler = (e: Event) => {
    if (!(e as CustomEvent<{ fromSync?: boolean }>).detail?.fromSync) fn();
  };
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function useFavorites(): string[] {
  return useSyncExternalStore(subscribe, readFavorites, readFavorites);
}

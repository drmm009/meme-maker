// @vitest-environment jsdom
// Starred templates: the shared list, the three-way merge, and syncs between two devices against a
// pretend favorites table (no network).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const USER = '0f8e7c1a-1234-4abc-8def-0123456789ab';
vi.mock('./auth', () => ({ accountSession: async () => ({ token: 'user-token', userId: USER }) }));
vi.mock('./config', () => ({ SUPABASE_URL: 'https://example.supabase.co', SUPABASE_KEY: 'sb_publishable_test' }));

// The account's favorites table.
let table: Set<string>;
async function backend(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = new URL(String(input));
  const method = init?.method || 'GET';
  if (method === 'GET') return new Response(JSON.stringify([...table].map((template_id) => ({ template_id }))));
  if (method === 'POST') {
    for (const { template_id } of JSON.parse(String(init?.body))) table.add(template_id);
    return new Response(null, { status: 201 });
  }
  if (method === 'DELETE') {
    const list = decodeURIComponent(url.search).match(/in\.\((.*)\)/)?.[1] ?? '';
    for (const id of list.split(',')) table.delete(id.replace(/^"|"$/g, ''));
    return new Response(null, { status: 204 });
  }
  return new Response(null, { status: 400 });
}

let favorites: typeof import('../../utils/favorites');
let sync: typeof import('./favoritesSync');

beforeEach(async () => {
  vi.resetModules();
  localStorage.clear();
  table = new Set();
  vi.stubGlobal('fetch', vi.fn(backend));
  favorites = await import('../../utils/favorites');
  sync = await import('./favoritesSync');
});

// Two devices, each with its own localStorage.
const devices: Record<'phone' | 'laptop', Record<string, string>> = { phone: {}, laptop: {} };
async function on(name: 'phone' | 'laptop', run: () => unknown) {
  localStorage.clear();
  for (const [k, v] of Object.entries(devices[name])) localStorage.setItem(k, v);
  await run();
  devices[name] = Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k) as string]));
}
const starsOn = (name: 'phone' | 'laptop') => JSON.parse(devices[name].meme_favorite_templates || '[]').sort();

describe('the shared list', () => {
  it('is one list for every view, toggled in place, and says when it was edited here', () => {
    const edited = vi.fn();
    favorites.onFavoritesEdited(edited);
    const a = renderHook(() => favorites.useFavorites());
    const b = renderHook(() => favorites.useFavorites());
    act(() => favorites.toggleFavorite('drake'));
    expect(a.result.current).toEqual(['drake']);
    expect(b.result.current).toEqual(['drake']);
    act(() => favorites.toggleFavorite('drake'));
    expect(b.result.current).toEqual([]);
    expect(edited).toHaveBeenCalledTimes(2);
    act(() => favorites.writeFavorites(['x'], true));
    expect(a.result.current).toEqual(['x']);
    expect(edited).toHaveBeenCalledTimes(2);
  });

  it('reads the list kept before, ignoring junk', () => {
    localStorage.setItem('meme_favorite_templates', JSON.stringify(['a', 'a', 3, '', 'b']));
    expect(favorites.readFavorites()).toEqual(['a', 'b']);
    localStorage.setItem('meme_favorite_templates', 'not json');
    expect(favorites.readFavorites()).toEqual([]);
  });
});

describe('mergeFavorites', () => {
  it('joins both lists the first time', () => {
    const m = sync.mergeFavorites(['a', 'b'], ['b', 'c'], null);
    expect(m.local.sort()).toEqual(['a', 'b', 'c']);
    expect(m.add).toEqual(['a']);
    expect(m.remove).toEqual([]);
  });

  it('then carries additions and removals each way', () => {
    // Agreed a, b, c. Here: c unstarred, d starred. In the account: b unstarred, e starred.
    const m = sync.mergeFavorites(['a', 'b', 'd'], ['a', 'c', 'e'], ['a', 'b', 'c']);
    expect(m.local.sort()).toEqual(['a', 'd', 'e']);
    expect(m.add).toEqual(['d']);
    expect(m.remove).toEqual(['c']);
    expect(m.agreed.sort()).toEqual(['a', 'd', 'e']);
  });

  it('keeps ids the table can\'t hold on the device only', () => {
    const m = sync.mergeFavorites(['ok-1', 'has space'], [], null);
    expect(m.add).toEqual(['ok-1']);
    expect(m.local).toContain('has space');
    expect(m.agreed).toEqual(['ok-1']);
  });
});

describe('syncing two devices', () => {
  it('brings stars to the other device, and unstarring spreads too', async () => {
    devices.laptop.meme_favorite_templates = JSON.stringify(['old-laptop-star']);
    await on('phone', async () => {
      favorites.writeFavorites(['drake', 'distracted']);
      await sync.syncFavorites();
    });
    expect([...table].sort()).toEqual(['distracted', 'drake']);

    await on('laptop', () => sync.syncFavorites());
    expect(starsOn('laptop')).toEqual(['distracted', 'drake', 'old-laptop-star']);
    expect(table.has('old-laptop-star')).toBe(true);

    await on('phone', () => sync.syncFavorites());
    expect(starsOn('phone')).toEqual(['distracted', 'drake', 'old-laptop-star']);

    // Unstarred on the laptop: gone from the account and the phone.
    await on('laptop', async () => {
      favorites.toggleFavorite('drake');
      await sync.syncFavorites();
    });
    expect(table.has('drake')).toBe(false);
    await on('phone', () => sync.syncFavorites());
    expect(starsOn('phone')).toEqual(['distracted', 'old-laptop-star']);
  });

  it('keeps a star unstarred while its sync was adding it, unstarred everywhere', async () => {
    await on('phone', async () => {
      favorites.toggleFavorite('drake');
      // Unstarred while the star is being added to the account.
      vi.mocked(fetch).mockImplementation(async (input, init) => {
        if (init?.method === 'POST') {
          favorites.toggleFavorite('drake');
          vi.mocked(fetch).mockImplementation(backend);
        }
        return backend(input, init);
      });
      await sync.syncFavorites();
    });
    expect(table.has('drake')).toBe(false);
    expect(starsOn('phone')).toEqual([]);
  });

  it('after a sync overtaken by a change here, still takes in stars and unstars made elsewhere', () => {
    // Here: a, b (agreed), the account dropped b and gained c; this round added d from here.
    const merge = sync.mergeFavorites(['a', 'b', 'd'], ['a', 'c'], ['a', 'b']);
    const agreed = sync.agreedAfterRace(['a', 'b', 'd'], ['a', 'c'], merge, ['a', 'b']);
    // a and d are in both; b stays agreed so the next round takes it off here; c isn't, so it comes here.
    expect(agreed.sort()).toEqual(['a', 'b', 'd']);
    const next = sync.mergeFavorites(['a', 'b', 'd', 'e'], ['a', 'c', 'd'], agreed);
    expect(next.local.sort()).toEqual(['a', 'c', 'd', 'e']);
    expect(next.add).toEqual(['e']);
    expect(next.remove).toEqual([]);
  });

  it('forgets the account on sign-out, keeping the stars here', async () => {
    favorites.writeFavorites(['a']);
    await sync.syncFavorites();
    sync.resetFavoritesSync();
    expect(localStorage.getItem('memelime_fav_sync_v1')).toBeNull();
    expect(favorites.readFavorites()).toEqual(['a']);
  });

  it('keeps the stars as they are when the account can\'t be reached', async () => {
    favorites.writeFavorites(['a']);
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError('offline'));
    await sync.syncFavorites();
    expect(favorites.readFavorites()).toEqual(['a']);
    expect(localStorage.getItem('memelime_fav_sync_v1')).toBeNull();
  });
});

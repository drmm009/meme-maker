// MemeLime's template catalog from the database (supabase/migrations: templates), in the shape the
// app's built-in templates have (src/data/templates.js), so Home, Explore and the editor treat them
// alike. A catalog template with the id of a built-in one replaces it where it stands; the rest come
// after the built-in ones. With no backend, or none reachable, the catalog is empty and the app uses
// its built-in list; the last catalog fetched is kept on the device for the next start.
import { backendConfigured, mediaUrl } from './config';
import { restGet, rpc } from './rest';

export interface CatalogRow {
  id: string;
  kind: 'image' | 'video' | 'social';
  name: string;
  category_id: string | null;
  tags: string[] | null;
  language: string | null;
  media_path: string;
  thumb_path: string;
  preview_path: string | null;
  width: number | null;
  height: number | null;
  duration_ms: number | null;
  default_captions: unknown[] | null;
  options: Record<string, unknown> | null;
  source: string;
  license: string;
  attribution: string | null;
  editorial_score: number | null;
}

export type CatalogTemplate = { id: string; name: string; [key: string]: unknown };

const COLUMNS = 'id,kind,name,category_id,tags,language,media_path,thumb_path,preview_path,width,height,duration_ms,default_captions,options,source,license,attribution,editorial_score';
const CACHE_KEY = 'memelime_catalog_v1';

// A catalog row as an app template.
export function catalogTemplate(row: CatalogRow): CatalogTemplate {
  const media = mediaUrl(row.media_path);
  const thumb = mediaUrl(row.thumb_path);
  const base: CatalogTemplate = {
    // Editor options (canvas colour, aspect ratio, editor mode…) first, so the row's own fields win.
    ...(row.options || {}),
    id: row.id,
    name: row.name,
    category: row.category_id || undefined,
    tags: row.tags || [],
    width: row.width ?? undefined,
    height: row.height ?? undefined,
    defaultCaptions: row.default_captions || [],
    trendingScore: row.editorial_score ?? 0,
    source: row.source,
    license: row.license,
    attribution: row.attribution || undefined,
    language: row.language || undefined,
    fromCatalog: true,
  };
  if (row.kind === 'video') {
    return { ...base, type: 'video', videoUrl: media, thumbnailUrl: thumb, durationMs: row.duration_ms ?? undefined };
  }
  return { ...base, imageUrl: media, fallbackUrl: media, ...(row.preview_path ? { previewUrl: mediaUrl(row.preview_path) } : {}) };
}

// The built-in list with the catalog laid over it: same id replaced in place, new ones after. Our own
// and CC0 templates (the ones with a `source`) are all in the catalog, so one it no longer lists was
// retired or taken down there and goes from the app too.
export function overlayCatalog<T extends { id: unknown }>(local: T[], catalog: CatalogTemplate[]): (T | CatalogTemplate)[] {
  const byId = new Map(catalog.map((t) => [t.id, t]));
  const used = new Set<string>();
  const out = local.flatMap((t): (T | CatalogTemplate)[] => {
    const hit = byId.get(String(t.id));
    if (!hit) return catalog.length && 'source' in t ? [] : [t];
    used.add(hit.id);
    return [hit];
  });
  for (const t of catalog) if (!used.has(t.id)) out.push(t);
  return out;
}

let loaded: Promise<CatalogTemplate[]> | null = null;
let ids = new Set<string>();

function readCache(): CatalogTemplate[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const rows = raw ? (JSON.parse(raw) as CatalogRow[]) : [];
    return Array.isArray(rows) ? rows.map(catalogTemplate) : [];
  } catch {
    return [];
  }
}

// The published catalog: fetched once a session, falling back to the copy kept from last time.
export function fetchCatalog(): Promise<CatalogTemplate[]> {
  if (!backendConfigured()) return Promise.resolve([]);
  if (!loaded) {
    loaded = restGet<CatalogRow[]>(`templates?select=${COLUMNS}&status=eq.published&order=editorial_score.desc,name.asc`)
      .then((rows) => {
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(rows));
        } catch {
          // A full or blocked storage only costs the offline copy.
        }
        return rows.map(catalogTemplate);
      })
      .catch((err) => {
        if (import.meta.env?.DEV) console.warn('[catalog] using the copy on this device:', err);
        loaded = null;
        return readCache();
      })
      .then((list) => {
        ids = new Set(list.map((t) => t.id));
        return list;
      });
  }
  return loaded;
}

export type TemplateEvent = 'open' | 'export' | 'save';

// Counts one open, export or save of a catalog template, so Trending can follow real use. Only the
// template's id and what happened are sent (nothing about the person or the device); built-in and
// Imgflip templates aren't counted, and a failure is ignored.
export function recordTemplateEvent(templateId: unknown, event: TemplateEvent): void {
  if (typeof templateId !== 'string' || !ids.has(templateId)) return;
  rpc('record_template_event', { template_id: templateId, event }).catch(() => {});
}

// For tests: forget what was fetched.
export function resetCatalog(): void {
  loaded = null;
  ids = new Set();
}

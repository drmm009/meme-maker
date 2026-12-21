import { MEME_TEMPLATES as LOCAL_TEMPLATES, type MemeTemplate } from '../data/templates';
import { fromImgflip, fromMemegen, mergeTemplates, type ImgflipMeme, type MemegenTemplate, type OnlineTemplate } from '../utils/memeTemplateSources';
import { fetchCatalog, overlayCatalog, type CatalogTemplate } from './backend/catalog';

// A template from any source: the app's own, the database's catalog, Imgflip or memegen.
export type ListedTemplate = MemeTemplate | CatalogTemplate | OnlineTemplate;

// In-memory cache for open-source API templates
let cachedTemplates: ListedTemplate[] | null = null;

// Fetches JSON, giving up after `ms`.
const fetchJson = async (url: string, ms = 8000): Promise<unknown> => {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
};

/**
 * The curated templates with MemeLime's catalog from the database laid over them (services/backend/
 * catalog: a catalog template replaces the built-in one with its id, new ones follow), then
 * Imgflip's top 100 and memegen.link's ~200, each meme once (see utils/memeTemplateSources). Any
 * source may be down; whatever loads is used, and with none the curated templates alone.
 */
export async function fetchOpenSourceMemes(): Promise<ListedTemplate[]> {
  if (cachedTemplates) {
    return cachedTemplates;
  }

  const [imgflip, memegen, catalog] = await Promise.allSettled([
    fetchJson('https://api.imgflip.com/get_memes').then((body) => {
      const data = body as { success?: boolean; data?: { memes?: ImgflipMeme[] } } | null;
      return data?.success && Array.isArray(data.data?.memes) ? data.data.memes.map(fromImgflip) : [];
    }),
    fetchJson('https://api.memegen.link/templates').then((list) => (Array.isArray(list) ? (list as MemegenTemplate[]).filter((t) => t?.id && t?.blank).map(fromMemegen) : [])),
    fetchCatalog(),
  ]);
  for (const r of [imgflip, memegen]) {
    if (r.status === 'rejected') console.warn('A meme template source is offline; using the others:', r.reason);
  }
  const online = [imgflip, memegen].flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  // The catalog's video clips are the Clips library's (fetchVideoClips), not picture templates.
  const ours = catalog.status === 'fulfilled' ? catalog.value.filter((t) => t.type !== 'video') : [];
  const merged = mergeTemplates<ListedTemplate>(overlayCatalog(LOCAL_TEMPLATES, ours), online);
  // Keep trying next time while nothing online came through.
  if (online.length) cachedTemplates = merged;
  return merged;
}

/**
 * The meme video clips: the catalog's clips (services/backend/catalog), best first. Empty with no
 * backend, or none reachable and no copy on this device.
 */
export async function fetchVideoClips(): Promise<CatalogTemplate[]> {
  const catalog = await fetchCatalog().catch(() => []);
  return catalog
    .filter((t) => t.type === 'video' && t.videoUrl)
    .sort((a, b) => (Number(b.trendingScore) || 0) - (Number(a.trendingScore) || 0));
}

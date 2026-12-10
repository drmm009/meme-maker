// The admin page's plain rules (AdminPage.tsx): which categories and placements it offers, a new
// template's id and file paths, and the catalog row it adds (supabase/migrations: templates).

export type AdminKind = 'image' | 'video';

// The categories a new template can be filed under, as Explore names them. Comparison is for
// pictures only (two things side by side).
export const ADMIN_CATEGORIES: { id: string; label: string; kinds: AdminKind[] }[] = [
  { id: 'desi', label: 'Bollywood Culture', kinds: ['image', 'video'] },
  { id: 'reaction', label: 'Reactions', kinds: ['image', 'video'] },
  { id: 'comparison', label: 'Comparison & VS', kinds: ['image'] },
  { id: 'work', label: 'Work & Office', kinds: ['image', 'video'] },
  { id: 'relatable', label: 'Relationships', kinds: ['image', 'video'] },
  { id: 'animals', label: 'Animals', kinds: ['image', 'video'] },
  { id: 'classic', label: 'Classics', kinds: ['image', 'video'] },
];

// Where it ranks: Explore and Home sort by this score, and 140 and up is Trending.
export const PLACEMENTS: { id: string; label: string; score: number }[] = [
  { id: 'normal', label: 'With the rest', score: 85 },
  { id: 'featured', label: 'Near the top', score: 120 },
  { id: 'trending', label: 'In Trending', score: 150 },
];

export const categoryLabel = (id: string | null): string => ADMIN_CATEGORIES.find((c) => c.id === id)?.label || id || 'No category';
export const placementOf = (score: number): string => (score >= 140 ? 'trending' : score >= 100 ? 'featured' : 'normal');

export const THIRD_PARTY_LICENSE = 'Not licensed to MemeLime; rights belong to their owners. Taken down on request.';
export const OWN_LICENSE = 'MemeLime original';

// The largest file each kind may be (the Worker's limits, cloudflare/ai-worker/src/admin.ts).
export const MAX_VIDEO_BYTES = 95 * 1024 * 1024;

// The types the Worker stores, by extension.
export const MIME: Record<string, string> = {
  webp: 'image/webp',
  jpg: 'image/jpeg',
  png: 'image/png',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
};

// A picked file's kind and, for a clip, the extension it's kept under; null for anything else.
export function fileKind(file: { name: string; type: string }): { kind: AdminKind; ext?: string } | null {
  const type = file.type.toLowerCase();
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (type.startsWith('image/')) return { kind: 'image' };
  if (type === 'video/mp4' || (!type && ext === 'mp4') || ext === 'm4v') return { kind: 'video', ext: 'mp4' };
  if (type === 'video/webm' || ext === 'webm') return { kind: 'video', ext: 'webm' };
  if (type === 'video/quicktime' || ext === 'mov') return { kind: 'video', ext: 'mov' };
  return null;
}

// A name from the file's: "apun-hi-bhagwan_hai (1).mp4" -> "Apun Hi Bhagwan Hai".
export function nameFromFile(fileName: string): string {
  const base = fileName.replace(/\.[a-z0-9]+$/i, '').replace(/\(\d+\)/g, '').replace(/[-_.]+/g, ' ').replace(/\s+/g, ' ').trim();
  return base.split(' ').map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ').slice(0, 80);
}

export const slugOf = (name: string): string =>
  name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '');

// A new template's id: its kind, its name and four random letters, so two of the same name don't clash.
export function newTemplateId(kind: AdminKind, name: string, random: () => number = Math.random): string {
  const tail = Array.from({ length: 4 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(random() * 32)]).join('');
  return `${kind === 'video' ? 'clip' : 'pic'}-${slugOf(name) || 'template'}-${tail}`;
}

export const mediaPath = (id: string, ext: string): string => `uploads/${id}/media.${ext}`;
export const thumbPath = (id: string, ext: string): string => `uploads/${id}/thumb.${ext}`;

export interface NewTemplate {
  id: string;
  kind: AdminKind;
  name: string;
  category: string;
  placement: string;
  own: boolean;
  mediaExt: string;
  thumbExt: string;
  width: number;
  height: number;
  durationMs?: number;
}

// The catalog row for a new template, published straight away.
export function templateRow(t: NewTemplate): Record<string, unknown> {
  const fontSize = Math.max(28, Math.round(t.width * 0.075));
  const caption = (text: string, y: number) => ({ text, x: 0.5, y, width: 0.9, fontSize, color: '#ffffff', stroke: '#000000', align: 'center', autoFit: true, maxLines: 3 });
  const words = [...new Set(slugOf(t.name).split('-').filter((w) => w.length > 1))].slice(0, 6);
  return {
    id: t.id,
    kind: t.kind,
    name: t.name.trim().slice(0, 80),
    category_id: t.category,
    tags: [t.kind === 'video' ? 'clip' : 'upload', ...words],
    language: t.category === 'desi' ? 'hi' : null,
    media_path: mediaPath(t.id, t.mediaExt),
    thumb_path: thumbPath(t.id, t.thumbExt),
    width: t.width,
    height: t.height,
    duration_ms: t.kind === 'video' ? Math.max(1, Math.round(t.durationMs || 0)) : null,
    default_captions: t.kind === 'video' ? [{ text: 'ME WHEN...', fontSize: 48, y: 0.1 }] : [caption('TOP TEXT', 0.1), caption('BOTTOM TEXT', 0.9)],
    source: t.own ? 'own' : 'third-party',
    license: t.own ? OWN_LICENSE : THIRD_PARTY_LICENSE,
    status: 'published',
    editorial_score: (PLACEMENTS.find((p) => p.id === t.placement) || PLACEMENTS[0]).score,
  };
}

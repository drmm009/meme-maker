// Stable numeric order for mixed string ids ("imgflip-123", "giphy-abc", "custom-..."), shared by
// the home page and Explore. Trailing digits win; otherwise fall back to trendingScore so sort is
// deterministic (never NaN).
export function templateNumericId(t: { id?: string | number; trendingScore?: number } | null | undefined): number {
  if (!t) return 0;
  const m = String(t.id || '').match(/(\d+)$/);
  if (m) return Number(m[1]);
  return t.trendingScore || 0;
}

export const TRENDING_LIMIT = 14;

// The Trending list, shared by Home and Explore: non-social templates, highest trendingScore first.
export function trendingTemplates<T extends { category?: string; tags?: string[]; trendingScore?: number }>(
  list: T[],
  limit = TRENDING_LIMIT,
): T[] {
  return list
    .filter((t) => t.category !== 'social' && !(t.tags && t.tags.includes('social')))
    .sort((a, b) => (b.trendingScore || 0) - (a.trendingScore || 0))
    .slice(0, limit);
}

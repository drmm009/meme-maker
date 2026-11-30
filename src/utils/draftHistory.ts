// The few drafts kept before the current one, in both editors' draft stores (memeDraftStore,
// videoDraftStore): a new session's first save moves the draft it replaces among them rather than
// losing it, and the oldest go past a limit.

// Whether the draft about to be replaced is kept: it was saved before this session began (a draft
// from this session is this session's own work), and it isn't the draft this session continues (a
// restored draft carries on as the current one).
export const keepsPrevious = (prev: { savedAt: number } | null | undefined, sessionStart: number, continuing: number | null = null): boolean =>
  Boolean(prev && prev.savedAt < sessionStart && prev.savedAt !== continuing);

// The kept drafts past the newest `max` (to delete), given their ids and when they were saved.
export const overflowDrafts = (list: { id: string; savedAt: number }[], max: number): string[] =>
  [...list].sort((a, b) => b.savedAt - a.savedAt).slice(max).map((d) => d.id);

// The kept drafts to delete when they're kept by age (the video editor's, whose drafts hold their
// clip files): the newest `keep` always stay, then others up to `max` while younger than `maxAgeMs`.
// A burst of sessions in one day then can't push out last week's work as soon as a count would.
export const staleDrafts = (
  list: { id: string; savedAt: number }[],
  { keep, max, maxAgeMs, now = Date.now() }: { keep: number; max: number; maxAgeMs: number; now?: number },
): string[] =>
  [...list]
    .sort((a, b) => b.savedAt - a.savedAt)
    .filter((d, i) => i >= keep && (i >= max || now - d.savedAt > maxAgeMs))
    .map((d) => d.id);

// A session's start and the saved time of the draft it continues (a restored one), for its first save.
export interface DraftSession {
  start: number;
  continuing?: number | null;
}

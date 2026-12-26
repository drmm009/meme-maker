// A copy of the meme for an undo step (useMemeEditorStore's history): its own objects and arrays, so
// changing the meme later can't change the step, but the same strings. A string can't be changed, so
// sharing one is safe, and the big ones are the pictures (data: URLs of uploads and cut-outs, often
// megabytes, the same one in several fields). structuredClone copied each into every step: one 5 MB
// photo came to over 600 MB across 30 steps.
//
// Blobs can't be changed either and are shared too. Anything else that isn't a plain object or array
// (a Date, a Map, a typed array) is copied whole by structuredClone; what it can't copy is shared.
export function cloneSnapshot<T>(value: T): T {
  return copy(value) as T;
}

/** Whether two copies hold the same meme. A picture's string is the same one in both, so comparing it is quick. What
    isn't a plain object or array counts as different unless it is the very same one. */
export function sameSnapshot(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => sameSnapshot(v, b[i]));
  }
  const plain = (o: object) => { const proto = Object.getPrototypeOf(o); return proto === Object.prototype || proto === null; };
  if (!plain(a) || !plain(b)) return false;
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  // (A key set to undefined is as good as none.)
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].every((key) => sameSnapshot(x[key], y[key]));
}

function copy(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(copy);
  const proto = Object.getPrototypeOf(value);
  if (proto === Object.prototype || proto === null) {
    const out: Record<string, unknown> = proto === null ? Object.create(null) : {};
    for (const key of Object.keys(value)) out[key] = copy((value as Record<string, unknown>)[key]);
    return out;
  }
  if (typeof Blob !== 'undefined' && value instanceof Blob) return value;
  try {
    return structuredClone(value);
  } catch {
    return value;
  }
}

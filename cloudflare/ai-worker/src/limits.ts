// Who may ask, how much, and how often: the Worker's guards that aren't about captions.

// An IPv6 address's 8 groups, or null for IPv4 (an IPv4 address written as IPv6, ::ffff:a.b.c.d, is IPv4).
function ipv6Groups(ip: string): string[] | null {
  if (!ip.includes(':') || ip.includes('.')) return null;
  const [head, tail] = ip.toLowerCase().split('::');
  const first = head ? head.split(':') : [];
  const last = tail ? tail.split(':') : [];
  return tail === undefined ? first : [...first, ...Array(Math.max(0, 8 - first.length - last.length)).fill('0'), ...last];
}

const ipv4 = (ip: string): string => ip.replace(/^::ffff:/i, '');

// A visitor, for the limits: an IPv4 address, or the first half of an IPv6 one (a home or phone gets
// the whole other half, so it could pick a new full address for every request).
export function visitorKey(ip: string | null): string {
  if (!ip) return 'unknown';
  const groups = ipv6Groups(ip);
  return groups ? groups.slice(0, 4).join(':') : ipv4(ip);
}

// The wider network a visitor is in: an IPv4 /24, or an IPv6 /48. Anyone can get a /48 (65,536
// visitors' worth) from a free tunnel service, and a /24 is often one provider's or one office's.
export function networkKey(ip: string | null): string {
  if (!ip) return 'unknown';
  const groups = ipv6Groups(ip);
  return groups ? `${groups.slice(0, 3).join(':')}::/48` : `${ipv4(ip).split('.').slice(0, 3).join('.')}.0/24`;
}

// A request's JSON, or null when it's longer than `max` bytes ('big') or isn't JSON. Reads no further
// than `max`, whatever length the request claims.
export async function readSmallJson(req: Request, max: number): Promise<{ big: boolean; body: unknown }> {
  if (Number(req.headers.get('content-length')) > max) return { big: true, body: null };
  const reader = req.body?.getReader();
  if (!reader) return { big: false, body: null };
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return { big: true, body: null };
    }
    text += decoder.decode(value, { stream: true });
  }
  try {
    return { big: false, body: JSON.parse(text + decoder.decode()) };
  } catch {
    return { big: false, body: null };
  }
}

interface CounterStorage {
  get: (key: string) => Promise<number | undefined>;
  put: (key: string, value: number) => Promise<void>;
  setAlarm: (time: number) => Promise<void>;
  deleteAll: () => Promise<void>;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// One visitor's caption requests today (a Durable Object each, named by the day and the visitor):
// each call adds one and answers the total. It wipes itself after a day.
export class DailyCounter {
  private storage: CounterStorage;

  constructor(state: { storage: CounterStorage }) {
    this.storage = state.storage;
  }

  async fetch(): Promise<Response> {
    const count = ((await this.storage.get('n')) || 0) + 1;
    if (count === 1) await this.storage.setAlarm(Date.now() + DAY_MS);
    await this.storage.put('n', count);
    return new Response(String(count));
  }

  async alarm(): Promise<void> {
    await this.storage.deleteAll();
  }
}

export interface Crash {
  message: string;
  stack: string;
  where: string;
}

const text = (value: unknown, max: number): string =>
  typeof value !== 'string'
    ? ''
    : value
        .slice(0, max)
        .replace(/(data|blob):[^\s)'"]+/gi, '$1:…')
        .replace(/(https?:\/\/[^\s?#)'"]+)[?#][^\s:)'"]*/gi, '$1')
        // No control characters but new lines, so a report can't forge other log lines.
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
        .trim();

// The app's crash report (src/utils/crashReport.ts), cleaned again; null when it isn't one.
export function readCrash(body: unknown): Crash | null {
  const b = (body || {}) as Record<string, unknown>;
  const message = text(b.message, 300);
  if (!message) return null;
  return { message, stack: text(b.stack, 2000), where: text(b.where, 40) };
}

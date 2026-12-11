import { templateNote } from './templates';

// AI meme captions: what the app may ask, the instructions the model gets, and reading its answer.
// Plain TypeScript (no Workers types), tested in captions.test.ts with the app's tests.

// The AI Meme page's vibes (src/data/aiMemeCaptions.js AI_MEME_CATEGORIES), in words for the model.
export const VIBES: Record<string, string> = {
  all: 'anything funny',
  tech: 'tech, coding and developer life',
  work: 'office life, bosses and meetings',
  gaming: 'gaming',
  life: 'relatable everyday life',
  sarcasm: 'sarcastic and dry',
  students: 'school, college and exams',
};

export const MAX_COUNT = 6;
const MAX_IDEA = 200;
const MAX_NAME = 100;
const MAX_LINE = 90;
// A meme's text boxes the app may say it has (each one's sample text, or '' for a blank box; with
// `about`, what each is for).
export const MAX_BOXES = 9;
const MAX_BOX = 120;
const MAX_ABOUT = 320;

export interface Ask {
  prompt: string;
  templateName: string;
  vibe: string;
  count: number;
  boxes: string[];
  // What the meme's joke is, in the app's own words; '' to go by our note for its name.
  about: string;
}

const text = (v: unknown, max: number) =>
  typeof v === 'string'
    ? [...v]
        // Control characters (line breaks, tabs and the like) become spaces.
        .map((ch) => (ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? ' ' : ch))
        .join('')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, max)
    : '';

// The app's request, cleaned up: short single-line text, a known vibe, 1 to 6 captions.
export function readAsk(body: unknown): Ask {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const category = typeof b.category === 'string' && b.category in VIBES ? b.category : 'all';
  const count = Math.min(MAX_COUNT, Math.max(1, Math.round(Number(b.count) || 4)));
  const about = text(b.about, MAX_ABOUT);
  // One box is only worth saying when the app says what it's for.
  const boxes = Array.isArray(b.boxes) && b.boxes.length >= (about ? 1 : 2) && b.boxes.length <= MAX_BOXES ? b.boxes.map((x) => text(x, MAX_BOX)) : [];
  return { prompt: text(b.prompt, MAX_IDEA), templateName: text(b.templateName, MAX_NAME), vibe: category, count, boxes, about };
}

// How many lines each caption has: one per text box the meme has, or up to two (a setup and punchline).
export const linesFor = (ask: Ask) => ask.boxes.length || 2;

// What the model is told about the template: its joke, if the app or we describe it, and its text
// boxes in order, each with what it's for (from the app or our note, or the template's sample text).
function aboutTemplate(ask: Ask): string[] {
  const n = ask.about ? { about: ask.about, boxes: ask.boxes } : templateNote(ask.templateName);
  const out = n ? [`About this meme: ${n.about}`] : [];
  const count = ask.boxes.length;
  if (ask.about) out.push('Never start a line with the name of who is speaking or pictured, like "Father:" or "The Rock:", unless the box asks for it: the picture already shows who it is. Write only the words themselves.');
  if (count === 1) {
    out.push(`It has one text box. Every caption must be a single line, with no "\\n", for this box: ${ask.boxes[0]}`);
    return out;
  }
  if (!count) return out;
  const roles = n?.boxes?.length === count ? n.boxes : ask.boxes.map((sample, i) => (sample ? `like "${sample}"` : `text ${i + 1}`));
  out.push(
    `It has ${count} text boxes. Every caption must be exactly ${count} lines separated by "\\n", one line for each box in this order:`,
    ...roles.map((role, i) => `${i + 1}. ${role}`),
    'A box for a person or a thing gets just a short label of 1 to 5 words, not a sentence. Where a box says exactly "...", write those words. Keep every other line short too; together the lines make one joke.',
  );
  return out;
}

export function buildMessages(ask: Ask): { role: 'system' | 'user'; content: string }[] {
  return [
    {
      role: 'system',
      content: [
        'You write meme captions for MemeLime, a free meme maker used mostly in India.',
        'Reply with ONLY a JSON array of strings, nothing before or after it.',
        'Good captions are short (under 70 characters a line), specific and observational: a tiny true moment people recognise, with a twist at the end. Never explain the joke, never use filler like "when you" twice, never sound like an advert.',
        'Draw on everyday Indian life where it fits: chai, relatives, exams and marks, traffic, UPI, cricket, WhatsApp family groups, hostel life, Monday office.',
        'Use English, or Hinglish (Hindi words in Latin letters) when it sounds natural. Never use Devanagari.',
        'Every caption is ONE string in the array. A caption with two parts keeps both parts in that one string, separated by "\\n"; never split a caption\'s parts into separate strings or nested arrays.',
        'Fit the template\'s format if you know the meme. Two-part memes always get both parts: Drake is "thing rejected\\nthing preferred", Two Buttons is "choice one\\nchoice two", Expectation vs Reality is "expectation\\nreality". Other memes: a single line, or a setup and punchline separated by "\\n". When the request lists the meme\'s text boxes, write exactly one line per box instead.',
        'No hashtags, no emojis, no quotation marks around a caption. Every caption must be different.',
        'Never write hate, slurs, sexual content, violence, self-harm, or jokes about religion, caste, gender, appearance or real private people. If the idea asks for any of that, write harmless captions about the general topic instead.',
        'Examples of the style: ["Studying for 10 minutes\\nRewarding myself with a 3-hour break", "Mom: there is food at home\\nThe food at home: dal again", "UPI saying payment successful but the shopkeeper still looks at you like a criminal", "Me: I will sleep early tonight\\nAlso me at 2 AM: watching how bricks are made"]',
      ].join(' '),
    },
    {
      role: 'user',
      content: [
        `Meme template: ${ask.templateName || 'any meme picture'}`,
        ...aboutTemplate(ask),
        `Vibe: ${VIBES[ask.vibe]}`,
        `Idea: ${ask.prompt || 'surprise me'}`,
        `Write ${ask.count} different captions (${ask.count} strings in the array).`,
      ].join('\n'),
    },
  ];
}

// The model's text, from either answer shape Workers AI returns ({ response } or OpenAI-style choices).
export function answerText(out: unknown): string {
  if (typeof out === 'string') return out;
  const o = (out && typeof out === 'object' ? out : {}) as Record<string, unknown>;
  if (typeof o.response === 'string') return o.response;
  if (o.response && typeof o.response === 'object') return JSON.stringify(o.response);
  const choice = Array.isArray(o.choices) ? (o.choices[0] as Record<string, unknown> | undefined) : undefined;
  const message = choice?.message as Record<string, unknown> | undefined;
  if (typeof message?.content === 'string') return message.content;
  return '';
}

const tidy = (s: string, lines: number) =>
  s
    .replace(/\\n/g, '\n')
    .replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '')
    .trim()
    // Quotation marks around the whole caption go; a quote inside it (or starting it) stays.
    .replace(/^["“](.*)["”]$/s, (whole, inner: string) => (/["“”]/.test(inner) ? whole : inner))
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    // A one-line caption the model broke in two is joined up again.
    .reduce<string[]>((all, line) => (lines === 1 && all.length ? [`${all[0]} ${line}`] : [...all, line]), [])
    .slice(0, lines)
    .map((line) => line.slice(0, MAX_LINE))
    .join('\n');

// Captions from the model's answer: its JSON array if it gave one, else its lines. At most `count`,
// no blanks or repeats.
export function parseCaptions(answer: string, count: number, lines = 2): string[] {
  let list: unknown[] = [];
  const json = answer.match(/\[[\s\S]*\]/);
  if (json) {
    // One array, or (some models) several side by side, with or without commas between them:
    // ["no", "yes"], ["no", "yes"]  or  ["no", "yes"]\n["no", "yes"].
    for (const candidate of [json[0], `[${json[0].replace(/\]\s*,?\s*\[/g, '],[')}]`]) {
      try {
        const parsed = JSON.parse(candidate);
        if (Array.isArray(parsed)) {
          list = parsed;
          break;
        }
      } catch {
        // Try the next reading.
      }
    }
  }
  if (!list.length) list = answer.split('\n').filter((line) => /^\s*(?:\d+[.)]|[-*•])\s+/.test(line));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    // A pair of lines (a setup and punchline, or Drake's no and yes) is one two-line caption.
    const item = Array.isArray(raw) && raw.every((x) => typeof x === 'string') ? raw.slice(0, Math.max(2, lines)).join('\n') : raw;
    if (typeof item !== 'string') continue;
    const caption = tidy(item, lines);
    const key = caption.toLowerCase();
    if (!caption || seen.has(key)) continue;
    seen.add(key);
    out.push(caption);
  }
  // For a meme of three or more boxes, captions that fill every box come first.
  const fit = (c: string) => (lines > 2 && c.split('\n').length !== lines ? 1 : 0);
  return out.sort((a, b) => fit(a) - fit(b)).slice(0, count);
}

// Letters and digits only, in lower case, one space apart: for finding a name in what a box is for.
const words = (s: string) => ` ${s.toLowerCase().replace(/['’]s\b/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

// A caption without the speakers' names the model writes in front of lines anyway ("Father: Too
// cold"), as the picture shows who they are: a name the app's words for the meme use. A box that asks
// for a colon ("TOTAL:", "Nobody:") keeps its line as it is, and so does a meme the app says nothing about.
export function dropSpeakers(caption: string, ask: Ask): string {
  if (!ask.about) return caption;
  const known = words([ask.about, ...ask.boxes].join(' . '));
  return caption
    .split('\n')
    .map((line, i) => {
      const m = line.match(/^([^:"“]{2,30}):\s+(\S.*)$/);
      if (!m || ask.boxes[i]?.includes(':')) return line;
      return known.includes(words(m[1])) ? m[2] : line;
    })
    .join('\n');
}

// The browser origins the Worker answers: MemeLime, the Android app and local development.
export const ORIGINS = new Set([
  'https://memelime.com',
  'https://www.memelime.com',
  'https://localhost',
  'capacitor://localhost',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
]);

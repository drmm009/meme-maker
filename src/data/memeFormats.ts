// MemeLime's own meme formats: joke structures (tier list, alignment chart, iceberg…) drawn for the
// app as SVG (public/images/formats/), with editable starting captions placed on the drawing. Nothing
// here is third-party artwork, so every format is ours to host and share (source 'own'). They join
// the curated templates (templates.js) under the 'formats' category: Explore's Meme Formats chip and
// shelf, and Home's Meme Formats row.
//
// Captions are placed as the editor's are: x and y are the caption's centre as fractions of the
// picture, width a fraction of its width, fontSize in the picture's own pixels (1080 wide). Most use
// shrink-to-fit (autoFit with maxLines) so a longer line still fits its box.

// Type aliases (not interfaces) so they fit the app's open-ended Template type.
export type FormatCaption = {
  text: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
  hasCustomWidth: true;
  color: string;
  stroke: string;
  align: 'left' | 'center' | 'right';
  fontFamily: string;
  autoFit?: boolean;
  maxLines?: number;
  rotation?: number;
  italic?: boolean;
};

export type MemeFormat = {
  id: string;
  name: string;
  category: 'formats';
  tag: 'new';
  tags: string[];
  imageUrl: string;
  fallbackUrl: string;
  // What the template's card shows instead of the drawing, where the drawing alone says little.
  previewUrl?: string;
  width: number;
  height: number;
  aspectRatio: string;
  canvasBgColor: string;
  trendingScore: number;
  source: 'own';
  license: string;
  defaultCaptions: FormatCaption[];
};

const SANS = 'Montserrat, sans-serif';
const MARKER = '"Permanent Marker", "Comic Sans MS", cursive';
const LICENSE = 'MemeLime original';
// Formats whose drawing is mostly blank (plain white, an empty sign): their cards show the drawing
// with its sample text instead (public/images/formats/previews/).
const WITH_PREVIEW = new Set(['nobody-me', 'hot-take-sign']);

type CaptionOptions = Partial<Omit<FormatCaption, 'text' | 'x' | 'y' | 'width' | 'fontSize'>>;

const cap = (text: string, x: number, y: number, width: number, fontSize: number, options: CaptionOptions = {}): FormatCaption => ({
  text,
  x,
  y,
  width,
  fontSize,
  hasCustomWidth: true,
  color: '#111111',
  stroke: 'transparent',
  align: 'center',
  fontFamily: SANS,
  autoFit: true,
  maxLines: 2,
  ...options,
});

const format = (
  id: string,
  name: string,
  tags: string[],
  size: [number, number],
  trendingScore: number,
  defaultCaptions: FormatCaption[]
): MemeFormat => ({
  id: `format-${id}`,
  name,
  category: 'formats',
  tag: 'new',
  tags: ['formats', ...tags],
  imageUrl: `./images/formats/${id}.svg`,
  fallbackUrl: `./images/formats/${id}.svg`,
  ...(WITH_PREVIEW.has(id) ? { previewUrl: `./images/formats/previews/${id}.svg` } : {}),
  width: size[0],
  height: size[1],
  aspectRatio: size[0] === size[1] ? '1:1' : '4:5',
  canvasBgColor: '#ffffff',
  trendingScore,
  source: 'own',
  license: LICENSE,
  defaultCaptions,
});

const SQUARE: [number, number] = [1080, 1080];
const TALL: [number, number] = [1080, 1350];

// The rows of a tier list, top (S) to bottom (D), in the dark area right of the letters.
const TIER_Y = [0.1, 0.3, 0.5, 0.7, 0.9];
// The middles of a 3 × 3 grid's columns, and where a cell's text sits under its printed label.
const GRID_X = [1 / 6, 0.5, 5 / 6];
const ALIGN_Y = [0.19, 0.52, 0.86];
// The middles of My Week's seven rows.
const WEEK_Y = [0.192, 0.316, 0.44, 0.564, 0.688, 0.812, 0.936];

export const MEME_FORMATS: MemeFormat[] = [
  format('tier-list', 'Tier List', ['tier list', 'ranking', 'rating'], SQUARE, 92,
    ['Sleeping in', 'Free food', 'Long weekends', 'Group projects', 'Monday 9 AM meetings'].map((text, i) =>
      cap(text, 0.5926, TIER_Y[i], 0.76, 52, { color: '#ffffff' }))),

  format('alignment-chart', 'Alignment Chart', ['alignment chart', 'grid', '3x3'], SQUARE, 90, [
    ['Adds ginger every single time', 'Whatever the office machine makes', 'Chai at midnight'],
    ['Exactly two sugars', 'Cutting chai', 'Dips everything in it'],
    ['Reheats yesterday\'s chai', 'Lets it go cold', 'Adds salt'],
  ].flatMap((row, r) => row.map((text, c) => cap(text, GRID_X[c], ALIGN_Y[r], 0.3, 38, { maxLines: 4 })))),

  format('venn-diagram', 'Venn Diagram', ['venn', 'diagram', 'overlap'], SQUARE, 88, [
    cap('My weekend plans', 0.5, 0.08, 0.9, 58, { maxLines: 1 }),
    cap('Things I said I\'d do', 0.205, 0.555, 0.2, 38, { maxLines: 4 }),
    cap('Sleep', 0.5, 0.555, 0.13, 38, { maxLines: 3 }),
    cap('Things I actually did', 0.795, 0.555, 0.2, 38, { maxLines: 4 }),
  ]),

  format('nobody-me', 'Nobody: / Me:', ['nobody', 'text', 'me'], SQUARE, 91, [
    cap('Nobody:', 0.5, 0.16, 0.84, 64, { align: 'left', maxLines: 1 }),
    cap('Absolutely no one:', 0.5, 0.29, 0.84, 64, { align: 'left', maxLines: 1 }),
    cap('Me at 3 AM:', 0.5, 0.42, 0.84, 64, { align: 'left', maxLines: 1 }),
    cap('*opens the fridge for the fifth time to see if anything new appeared*', 0.5, 0.66, 0.84, 58, { align: 'left', italic: true, maxLines: 5 }),
  ]),

  format('tough-choice', 'Tough Choice', ['two buttons', 'choice', 'decision', 'sweating'], SQUARE, 93, [
    cap('Save money this month', 0.278, 0.155, 0.32, 40, { maxLines: 3, rotation: -3 }),
    cap('Order food again', 0.722, 0.155, 0.32, 40, { maxLines: 3, rotation: 3 }),
    cap('Me at 11 PM', 0.5, 0.955, 0.9, 52, { maxLines: 1 }),
  ]),

  format('level-up', 'Level Up', ['levels', 'genius', 'expanding', 'smart'], SQUARE, 89,
    ['Saying "ok"', 'Saying "okay"', 'Saying "okie dokie"', 'Sending a voice note that just says "ok"'].map((text, i) =>
      cap(text, 0.25, 0.125 + i * 0.25, 0.44, 46, { maxLines: 4 }))),

  format('starter-pack', 'Starter Pack', ['starter pack', 'collage', 'exam'], SQUARE, 90, [
    cap('The exam night starter pack', 0.5, 0.07, 0.92, 58, { maxLines: 1 }),
    cap('Chai number four', 0.25, 0.395, 0.42, 34),
    cap('Same PDF, three tabs', 0.75, 0.395, 0.42, 34),
    cap('"I\'ll sleep at 2"', 0.25, 0.64, 0.42, 34),
    cap('A highlighter that ran dry', 0.75, 0.64, 0.42, 34),
    cap('6 AM panic', 0.5, 0.93, 0.5, 38),
  ]),

  format('pain-scale', 'Pain Scale', ['pain scale', 'faces', 'rating', 'mood'], SQUARE, 87, [
    cap('My pain scale', 0.5, 0.07, 0.9, 58, { maxLines: 1 }),
    cap('0: A holiday', GRID_X[0], 0.465, 0.3, 32, { maxLines: 3 }),
    cap('2: Monday', GRID_X[1], 0.465, 0.3, 32, { maxLines: 3 }),
    cap('4: Could\'ve been an email', GRID_X[2], 0.465, 0.3, 32, { maxLines: 3 }),
    cap('6: Wi-Fi on one bar', GRID_X[0], 0.855, 0.3, 32, { maxLines: 3 }),
    cap('8: Phone on 1%', GRID_X[1], 0.855, 0.3, 32, { maxLines: 3 }),
    cap('10: "Can we talk?"', GRID_X[2], 0.855, 0.3, 32, { maxLines: 3 }),
  ]),

  format('pie-chart', 'Pie Chart', ['pie chart', 'chart', 'graph', 'thoughts'], SQUARE, 88, [
    cap('What my brain does all day', 0.5, 0.08, 0.92, 54, { maxLines: 1 }),
    cap('Replaying something awkward from 2014', 0.877, 0.435, 0.22, 28, { align: 'left', maxLines: 4 }),
    cap('Songs I don\'t even like', 0.877, 0.555, 0.22, 28, { align: 'left', maxLines: 4 }),
    cap('Actual work', 0.877, 0.675, 0.22, 28, { align: 'left', maxLines: 4 }),
  ]),

  format('bar-chart', 'Bar Chart', ['bar chart', 'chart', 'graph', 'energy'], SQUARE, 86, [
    cap('My energy levels', 0.5, 0.08, 0.92, 58, { maxLines: 1 }),
    cap('Energy', 0.05, 0.5, 0.34, 34, { rotation: -90, maxLines: 1 }),
    ...['8 AM', '2 PM', '7 PM', '11 PM', '3 AM'].map((text, i) => cap(text, 0.194 + i * (180 / 1080), 0.87, 0.16, 30)),
  ]),

  format('line-graph', 'Line Graph', ['line graph', 'chart', 'graph', 'motivation'], SQUARE, 87, [
    cap('My motivation this semester', 0.5, 0.07, 0.92, 54, { maxLines: 1 }),
    cap('Week 1: "I\'m topping this class"', 0.38, 0.215, 0.4, 30, { maxLines: 3 }),
    cap('Week 8: "What\'s a syllabus?"', 0.46, 0.8, 0.3, 30, { maxLines: 3 }),
    cap('The night before the exam', 0.73, 0.17, 0.36, 30, { maxLines: 3 }),
    cap('Motivation', 0.05, 0.5, 0.4, 34, { rotation: -90, maxLines: 1 }),
    cap('Time', 0.58, 0.9, 0.3, 34, { maxLines: 1 }),
  ]),

  format('iceberg', 'Iceberg', ['iceberg', 'levels', 'deep', 'chai'], TALL, 90, [
    cap('The chai iceberg', 0.5, 0.05, 0.9, 58, { maxLines: 1 }),
    cap('Masala chai', 0.5, 0.17, 0.5, 36),
    cap('Cutting chai', 0.5, 0.33, 0.5, 36),
    cap('Irani chai with bun maska', 0.5, 0.52, 0.5, 36),
    cap('Pink noon chai', 0.5, 0.71, 0.5, 36),
    cap('Chai your nani makes at 6 AM', 0.5, 0.9, 0.44, 36),
  ]),

  format('flowchart', 'Flowchart', ['flowchart', 'decision', 'yes no', 'text'], TALL, 89, [
    cap('Should I text them?', 0.5, 0.096, 0.45, 40),
    cap('Did they text first?', 0.5, 0.326, 0.3, 36, { maxLines: 3 }),
    cap('Reply in 0.2 seconds, then regret it', 0.167, 0.593, 0.25, 30, { maxLines: 4 }),
    cap('Wait three business days', 0.833, 0.593, 0.25, 30, { maxLines: 4 }),
    cap('Text them anyway at 2 AM', 0.5, 0.885, 0.5, 42),
  ]),

  format('hot-take-sign', 'Hot Take Sign', ['sign', 'hot take', 'opinion', 'prove me wrong'], SQUARE, 91, [
    cap('Maggi is a breakfast food.\nProve me wrong.', 0.5, 0.36, 0.62, 64, { fontFamily: MARKER, color: '#1f2937', maxLines: 4 }),
  ]),

  format('my-week', 'My Week', ['week', 'days', 'mood', 'calendar'], SQUARE, 86, [
    cap('My week, honestly', 0.5, 0.075, 0.92, 58, { maxLines: 1 }),
    ...['New week, new me', 'Old me is back', 'Why is it only Wednesday', 'Basically Friday', 'Plans!!', 'Cancelled the plans', 'Sunday scaries at 6 PM'].map((text, i) =>
      cap(text, 0.611, WEEK_Y[i], 0.72, 38, { align: 'left' })),
  ]),
];

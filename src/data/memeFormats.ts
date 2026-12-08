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
const WITH_PREVIEW = new Set([
  'nobody-me',
  'hot-take-sign',
  'expectation-reality',
  'days-since',
  'wanted-poster',
  'achievement-unlocked',
  'receipt',
  'caution-sign',
]);
const MONO = '"Courier New", Courier, monospace';
// A drawing redrawn under a new file name, so a browser's cached copy of the old one (the CDN lets
// browsers keep pictures for a day) never pairs with the new captions. The old files stay for
// app versions still open on the old list.
const DRAWING: Record<string, string> = { 'tier-list': 'tier-list-light' };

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
  imageUrl: `./images/formats/${DRAWING[id] ?? id}.svg`,
  fallbackUrl: `./images/formats/${DRAWING[id] ?? id}.svg`,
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

// The rows of a tier list, top (S) to bottom (D), in the light area right of the letters.
const TIER_Y = [0.1, 0.3, 0.5, 0.7, 0.9];
// The middles of a 3 × 3 grid's columns, and where a cell's text sits under its printed label.
const GRID_X = [1 / 6, 0.5, 5 / 6];
const ALIGN_Y = [0.19, 0.52, 0.86];
// The middles of My Week's seven rows.
const WEEK_Y = [0.192, 0.316, 0.44, 0.564, 0.688, 0.812, 0.936];
// Social Battery's five rows; Bingo's three columns and rows; Mood Forecast's five day cards.
const BATTERY_Y = [0.231, 0.389, 0.546, 0.704, 0.861];
const BINGO = [0.222, 0.5, 0.778];
const BINGO_Y = [0.287, 0.565, 0.843];
const FORECAST_X = [0.1227, 0.3125, 0.5023, 0.6921, 0.8819];
// Receipt (1080 × 1350): its item rows, and the item and price columns.
const RECEIPT_Y = [0.237, 0.311, 0.385, 0.459, 0.533];

// The mascot formats (scripts/formats/drawMascotFormats.ts): MemeLime's own versions of famous meme
// layouts, drawn with its citrus cast. Text over the art is white with a black outline, as on a
// classic meme; text in a plain panel is dark.
const IMPACT = 'Impact, "Arial Black", sans-serif';
const ON_ART: CaptionOptions = { fontFamily: IMPACT, color: '#ffffff', stroke: '#000000' };
// A reaction face: a line over the top and a line under it.
const topBottom = (top: string, bottom: string) => [
  cap(top, 0.5, 0.09, 0.94, 76, { ...ON_ART, maxLines: 2 }),
  cap(bottom, 0.5, 0.91, 0.94, 76, { ...ON_ART, maxLines: 2 }),
];
// The middles of a four-row (Galaxy Brain) and three-row (Panic / Calm / Panic) tall format.
const FOUR_ROWS = [0.125, 0.375, 0.625, 0.875];
const THREE_ROWS = [1 / 6, 0.5, 5 / 6];

// No name here may be a famous template's own (Trade Offer, Bell Curve): of two templates with one
// name the app keeps the first, which would hide the famous one (utils/memeTemplateSources.ts).
export const MEME_FORMATS: MemeFormat[] = [
  format('tier-list', 'Tier List', ['tier list', 'ranking', 'rating'], SQUARE, 92,
    ['Sleeping in', 'Free food', 'Long weekends', 'Group projects', 'Monday 9 AM meetings'].map((text, i) =>
      cap(text, 0.5926, TIER_Y[i], 0.76, 52))),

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

  format('expectation-reality', 'Expectation vs Reality', ['expectation', 'reality', 'vs', 'plans'], SQUARE, 92, [
    cap('Weekend: finish the assignment, clean my room, go for a run', 0.5, 0.29, 0.86, 50, { maxLines: 4 }),
    cap('Weekend: 14 hours of reels', 0.5, 0.76, 0.86, 54, { maxLines: 4 }),
  ]),

  format('days-since', 'Days Since', ['days since', 'sign', 'office', 'counter'], SQUARE, 89, [
    cap('0', 0.5, 0.384, 0.28, 190, { maxLines: 1 }),
    cap('someone said "just a quick call"', 0.5, 0.713, 0.74, 58, { color: '#ffffff', maxLines: 3 }),
  ]),

  format('quadrant-chart', 'Quadrant Chart', ['quadrant', 'chart', '2x2', 'matrix', 'compass'], SQUARE, 88, [
    cap('Snacks, ranked by science', 0.5, 0.055, 0.92, 54, { maxLines: 1 }),
    cap('Tasty', 0.5, 0.13, 0.3, 36, { maxLines: 1 }),
    cap('Not tasty', 0.5, 0.982, 0.3, 36, { maxLines: 1 }),
    cap('Healthy', 0.04, 0.555, 0.3, 36, { maxLines: 1, rotation: -90 }),
    cap('Unhealthy', 0.96, 0.555, 0.3, 36, { maxLines: 1, rotation: 90 }),
    cap('Fruit chaat', 0.301, 0.37, 0.34, 40, { maxLines: 3 }),
    cap('Samosa at 5 PM', 0.699, 0.37, 0.34, 40, { maxLines: 3 }),
    cap('Plain oats', 0.301, 0.741, 0.34, 40, { maxLines: 3 }),
    cap('Stale chips from last week', 0.699, 0.741, 0.34, 40, { maxLines: 3 }),
  ]),

  format('podium', 'Podium', ['podium', 'winners', 'ranking', 'top 3'], SQUARE, 87, [
    cap('Things keeping me alive', 0.5, 0.075, 0.92, 56, { maxLines: 1 }),
    cap('Chai', 0.241, 0.537, 0.25, 42, { maxLines: 3 }),
    cap('Sleep', 0.5, 0.42, 0.25, 42, { maxLines: 3 }),
    cap('Wi-Fi', 0.759, 0.62, 0.25, 42, { maxLines: 3 }),
  ]),

  format('social-battery', 'Social Battery', ['battery', 'social', 'energy', 'introvert'], SQUARE, 90, [
    cap('My social battery at a wedding', 0.5, 0.075, 0.92, 56, { maxLines: 1 }),
    ...['Arrived, dressed up, ready', 'Said hi to 40 relatives', '"Beta, what are you doing these days?"', 'Hiding near the dessert counter', 'Waiting in the car since 10 PM'].map((text, i) =>
      cap(text, 0.639, BATTERY_Y[i], 0.64, 40, { align: 'left' })),
  ]),

  format('wanted-poster', 'Wanted Poster', ['wanted', 'poster', 'reward', 'photo'], TALL, 88, [
    cap('THE LAST SAMOSA THIEF', 0.5, 0.685, 0.8, 62, { color: '#3b2a1a', maxLines: 1 }),
    cap('For eating the last samosa and saying nothing', 0.5, 0.741, 0.7, 38, { color: '#3b2a1a', maxLines: 2 }),
    cap('REWARD: ₹10 AND A CHAI', 0.5, 0.852, 0.8, 56, { color: '#3b2a1a', maxLines: 1 }),
  ]),

  format('achievement-unlocked', 'Achievement Unlocked', ['achievement', 'trophy', 'game', 'win'], SQUARE, 89, [
    cap('Woke up before 10 AM on a Sunday', 0.606, 0.532, 0.565, 46, { color: '#ffffff', align: 'left' }),
    cap('+100 adulting points', 0.5, 0.731, 0.8, 44, { color: '#6b7280', maxLines: 1 }),
  ]),

  format('bingo', 'Bingo', ['bingo', 'card', 'whatsapp', 'family'], SQUARE, 90, [
    cap('Family WhatsApp group bingo', 0.5, 0.075, 0.92, 52, { maxLines: 1 }),
    ...[
      'Good morning image with flowers', 'Forwarded as received', 'Uncle\'s essay on politics',
      'Blurry photo of dinner', null, 'Who added this number?',
      'Birthday wishes three days late', 'Four-minute voice note', '"Very nice" on everything',
    ].flatMap((text, i) => (text ? [cap(text, BINGO[i % 3], BINGO_Y[Math.floor(i / 3)], 0.25, 34, { maxLines: 4 })] : [])),
  ]),

  format('receipt', 'Receipt', ['receipt', 'bill', 'total', 'weekend'], TALL, 87, [
    cap('MY WEEKEND STORE', 0.5, 0.111, 0.6, 52, { fontFamily: MONO, maxLines: 1 }),
    ...[['Plans made', '3'], ['Plans cancelled', '3'], ['Hours on reels', '11'], ['Naps', '4'], ['Productive hours', '0']].flatMap(([item, price], i) => [
      cap(item, 0.426, RECEIPT_Y[i], 0.407, 36, { fontFamily: MONO, align: 'left', maxLines: 1 }),
      cap(price, 0.713, RECEIPT_Y[i], 0.13, 36, { fontFamily: MONO, align: 'right', maxLines: 1 }),
    ]),
    cap('TOTAL', 0.426, 0.637, 0.407, 44, { fontFamily: MONO, align: 'left', maxLines: 1 }),
    cap('1 Monday', 0.678, 0.637, 0.2, 40, { fontFamily: MONO, align: 'right', maxLines: 1 }),
    cap('Thank you, come again next weekend', 0.5, 0.748, 0.6, 32, { fontFamily: MONO }),
  ]),

  format('spectrum', 'Spectrum', ['spectrum', 'scale', 'range', 'reply'], SQUARE, 86, [
    cap('How fast I reply', 0.5, 0.075, 0.92, 58, { maxLines: 1 }),
    cap('Instantly', 0.18, 0.36, 0.3, 40, { maxLines: 1 }),
    cap('Never', 0.82, 0.36, 0.3, 40, { maxLines: 1 }),
    cap('Crush', 0.213, 0.68, 0.28, 38, { maxLines: 3 }),
    cap('Mom', 0.5, 0.68, 0.28, 38, { maxLines: 3 }),
    cap('Group project chat', 0.787, 0.68, 0.28, 38, { maxLines: 3 }),
  ]),

  format('mood-forecast', 'Mood Forecast', ['forecast', 'weather', 'mood', 'week'], SQUARE, 87, [
    cap('This week\'s mood forecast', 0.5, 0.075, 0.92, 54, { maxLines: 1 }),
    ...['Sunny and hopeful', 'Mostly fine, some panic', 'Cloudy brain', 'Heavy deadlines', 'Storms. Send snacks'].map((text, i) =>
      cap(text, FORECAST_X[i], 0.63, 0.165, 32, { maxLines: 6 })),
  ]),

  format('caution-sign', 'Caution Sign', ['caution', 'warning', 'sign', 'chai'], SQUARE, 91, [
    cap('Do not talk to me before my morning chai', 0.5, 0.574, 0.78, 82, { maxLines: 4 }),
  ]),

  format('my-week', 'My Week', ['week', 'days', 'mood', 'calendar'], SQUARE, 86, [
    cap('My week, honestly', 0.5, 0.075, 0.92, 58, { maxLines: 1 }),
    ...['New week, new me', 'Old me is back', 'Why is it only Wednesday', 'Basically Friday', 'Plans!!', 'Cancelled the plans', 'Sunday scaries at 6 PM'].map((text, i) =>
      cap(text, 0.611, WEEK_Y[i], 0.72, 38, { align: 'left' })),
  ]),
  // ——— MemeLime's own versions of famous formats, drawn with its mascot cast ———

  format('nah-yeah', 'Nah / Yeah', ['classic', 'reject', 'prefer', 'two panel', 'choice'], SQUARE, 93, [
    cap('Studying for the exam', 0.75, 0.25, 0.44, 60, { maxLines: 5 }),
    cap('Making a colour-coded timetable to study for the exam', 0.75, 0.75, 0.44, 60, { maxLines: 5 }),
  ]),

  format('looking-back', 'Looking Back', ['classic', 'distracted', 'tempted', 'jealous'], SQUARE, 92, [
    cap('A new hobby', 0.185, 0.3, 0.32, 60, ON_ART),
    cap('Me', 0.5, 0.26, 0.3, 60, ON_ART),
    cap('The hobby I started last week', 0.81, 0.3, 0.32, 60, ON_ART),
  ]),

  format('galaxy-brain', 'Galaxy Brain', ['classic', 'brain', 'smart', 'levels'], TALL, 91,
    ['Setting one alarm', 'Setting five alarms', 'Sleeping in tomorrow\'s clothes to save time', 'Never sleeping at all'].map((text, i) =>
      cap(text, 0.25, FOUR_ROWS[i], 0.44, 52, { maxLines: 5 }))),

  format('exit-ramp', 'Exit Ramp', ['classic', 'exit', 'swerve', 'choice', 'road'], SQUARE, 91, [
    cap('Going to bed early', 0.278, 0.134, 0.4, 46, { color: '#ffffff', maxLines: 3 }),
    cap('One more episode', 0.722, 0.134, 0.4, 46, { color: '#ffffff', maxLines: 3 }),
    cap('Me at 1 AM', 0.62, 0.5, 0.5, 56, ON_ART),
  ]),

  format('we-agree', 'We Agree', ['classic', 'handshake', 'agree', 'common ground'], SQUARE, 90, [
    cap('Wishing the bell rang sooner', 0.5, 0.12, 0.86, 64, ON_ART),
    cap('Students', 0.2, 0.83, 0.34, 56, ON_ART),
    cap('Teachers', 0.8, 0.83, 0.34, 56, ON_ART),
  ]),

  format('is-this-a', 'Is This A…?', ['classic', 'butterfly', 'confused', 'mistake'], SQUARE, 90, [
    cap('Me', 0.3, 0.22, 0.4, 56, ON_ART),
    cap('Two days off', 0.76, 0.5, 0.36, 52, ON_ART),
    cap('Is this a vacation?', 0.5, 0.93, 0.9, 58, { color: '#ffffff', maxLines: 2 }),
  ]),

  format('trade-offer', 'The Deal', ['classic', 'trade', 'trade offer', 'deal', 'offer'], SQUARE, 91, [
    cap('Your last samosa', 0.255, 0.356, 0.38, 46, { maxLines: 4 }),
    cap('My best smile', 0.745, 0.356, 0.38, 46, { maxLines: 4 }),
  ]),

  format('smiling-through-it', 'Smiling Through It', ['reaction', 'fine', 'pain', 'smile'], SQUARE, 92,
    topBottom('"Haha no worries"', 'Me, worrying a lot')),

  format('side-eye', 'Side-Eye', ['reaction', 'side eye', 'suspicious', 'judging'], SQUARE, 91,
    topBottom('When someone says', '"I\'ll pay you back tomorrow"')),

  format('facepalm', 'Facepalm', ['reaction', 'facepalm', 'embarrassed', 'silly'], SQUARE, 90,
    topBottom('Me after replying all', 'to the whole company')),

  format('shocked', 'Shocked', ['reaction', 'shocked', 'surprised', 'omg'], SQUARE, 90,
    topBottom('Me opening my', 'screen time report')),

  format('thinking', 'Thinking Hard', ['reaction', 'thinking', 'hmm', 'logic'], SQUARE, 89,
    topBottom('If I never check my bank balance', 'it can never be low')),

  format('disappointed', 'Disappointed', ['reaction', 'disappointed', 'unimpressed', 'meh'], SQUARE, 88,
    topBottom('"Delivered" says the app', 'The parcel: not here')),

  format('strong-weak', 'Strong vs Weak', ['classic', 'strong', 'weak', 'then vs now', 'comparison'], SQUARE, 92, [
    cap('Kids in 2005', 0.25, 0.08, 0.44, 54, { maxLines: 2 }),
    cap('Kids now', 0.75, 0.08, 0.44, 54, { maxLines: 2 }),
    cap('Played outside till the streetlights came on', 0.25, 0.9, 0.44, 40, { maxLines: 3 }),
    cap('Need Wi-Fi to breathe', 0.75, 0.9, 0.44, 40, { maxLines: 3 }),
  ]),

  format('bell-curve', 'Genius Curve', ['classic', 'bell curve', 'iq', 'overthinking'], SQUARE, 90, [
    cap('Sleep is good', 0.16, 0.5, 0.3, 36, { maxLines: 3 }),
    cap('Sleep is for the weak, I\'ll grind all night!', 0.5, 0.17, 0.62, 40, { maxLines: 3 }),
    cap('Sleep is good', 0.84, 0.5, 0.3, 36, { maxLines: 3 }),
  ]),

  format('panic-calm', 'Panic / Calm / Panic', ['classic', 'panic', 'calm', 'plot twist'], TALL, 91,
    ['Phone at 2%', 'Found a charger', 'Wrong cable'].map((text, i) => cap(text, 0.25, THREE_ROWS[i], 0.44, 52, { maxLines: 5 }))),

  format('the-plan', 'The Plan', ['classic', 'plan', 'board', 'four panel'], SQUARE, 90,
    ['Make a budget', 'Order food to celebrate', 'Spend the budget', 'Spend the budget'].map((text, i) =>
      cap(text, i % 2 ? 0.831 : 0.331, i < 2 ? 0.23 : 0.73, 0.26, 36, { maxLines: 6 }))),

  format('right-right', 'Right? Right?', ['classic', 'right', 'hope', 'four panel'], SQUARE, 90, [
    cap('I\'m starting the gym tomorrow', 0.25, 0.435, 0.46, 40, ON_ART),
    cap('You\'ll actually go, right?', 0.75, 0.435, 0.46, 40, ON_ART),
    cap('You\'ll actually go, right?', 0.75, 0.935, 0.46, 40, ON_ART),
  ]),

  format('gussa-stare', 'Gussa Stare', ['desi', 'reaction', 'angry', 'stare'], SQUARE, 91,
    topBottom('Mummy when I say', '"I\'ll do it later"')),

  format('rona-aa-gaya', 'Rona Aa Gaya', ['desi', 'reaction', 'crying', 'sad'], SQUARE, 90,
    topBottom('When the chai', 'is finished')),

  format('ye-kya', 'Ye Kya Kar Raha Hai?', ['desi', 'reaction', 'confused', 'what'], SQUARE, 90,
    topBottom('Me watching my friend reply "ok"', 'to a two-page message')),

  format('kya', 'Kya?!', ['desi', 'reaction', 'disbelief', 'shocked'], SQUARE, 90,
    topBottom('When they say', '"Pizza without cheese"')),

  format('sharmaana', 'Sharmaana', ['desi', 'reaction', 'shy', 'blush', 'crush'], SQUARE, 89,
    topBottom('When your crush says', '"Hi"')),
];

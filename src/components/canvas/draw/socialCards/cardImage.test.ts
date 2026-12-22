import { describe, it, expect, afterEach } from 'vitest';
import { cardImageHeight, coverCrop, drawCardImage, isCardImage } from './cardImage';
import { getTweetCardHeight, getTweetCardLayout, drawTweetCard } from './tweet';
import { getWhatsAppCardMetrics, drawWhatsAppCard } from './whatsapp';
import { getInstagramCardHeight, getInstagramCardLayout, drawInstagramCard } from './instagram';
import { setSocialCardImage, socialCardImageCache } from './shared';
import { callsNamed, createRecordingCanvas, createRecordingContext, textsDrawn } from '../../testing/recordingContext';
import type { RecordingContext } from '../../testing/recordingContext';
import type { WhatsAppMessage } from '../../../../model/memeDocument';
import { as, cap } from '../../testing/fixtures';

// A picture already loaded, as the card painters find it in their cache.
const loaded = (url: string, width: number, height: number) => {
  setSocialCardImage(url, as<HTMLImageElement>({ complete: true, naturalWidth: width, naturalHeight: height }));
  return { url, width, height };
};
// A recording context on a canvas of the given height (the painters read ctx.canvas.height).
const ctxOn = (height: number): RecordingContext => {
  const ctx = createRecordingContext();
  return new Proxy(ctx, { get: (t, p) => (p === 'canvas' ? { width: 1080, height } : (t as unknown as Record<string | symbol, unknown>)[p]) });
};

afterEach(() => socialCardImageCache.clear());

describe('cardImageHeight', () => {
  const fit = { minRatio: 0.5, maxRatio: 1.25 };

  it('keeps the picture\'s own shape within the limits', () => {
    expect(cardImageHeight({ width: 1600, height: 900 }, 400, fit)).toBe(225);
    expect(cardImageHeight({ width: 3000, height: 500 }, 400, fit)).toBe(200); // flatter than 2:1
    expect(cardImageHeight({ width: 500, height: 1500 }, 400, fit)).toBe(500); // taller than 4:5
  });

  it('uses the fallback shape for a picture of unknown size, and never goes past maxH', () => {
    expect(cardImageHeight(null, 400, { ...fit, fallbackRatio: 0.72 })).toBe(288);
    expect(cardImageHeight({ width: 0, height: 10 }, 400, fit)).toBe(200);
    expect(cardImageHeight({ width: 1000, height: 1000 }, 400, { ...fit, maxH: 300 })).toBe(300);
  });

  it('knows a card image from anything else', () => {
    expect(isCardImage({ url: 'data:image/png;base64,x', width: 1, height: 1 })).toBe(true);
    expect(isCardImage({ url: '' })).toBe(false);
    expect(isCardImage(null)).toBe(false);
    expect(isCardImage('data:image/png;base64,x')).toBe(false);
  });
});

describe('coverCrop', () => {
  it('cuts a wide picture\'s sides and a tall picture\'s top and bottom, centred', () => {
    expect(coverCrop(2000, 1000, 100, 100)).toEqual({ sx: 500, sy: 0, sw: 1000, sh: 1000 });
    expect(coverCrop(1000, 2000, 200, 100)).toEqual({ sx: 0, sy: 750, sw: 1000, sh: 500 });
  });
});

describe('drawCardImage', () => {
  it('draws a loaded picture into its box, clipped to rounded corners', () => {
    const img = loaded('data:image/png;base64,wide', 2000, 1000);
    const ctx = createRecordingContext();
    expect(drawCardImage(ctx, img.url, 10, 20, 100, 100, 12, '#eee')).toBe(true);
    const [draw] = callsNamed(ctx, 'drawImage');
    expect(draw.args.slice(1)).toEqual([500, 0, 1000, 1000, 10, 20, 100, 100]);
    expect(callsNamed(ctx, 'clip')).toHaveLength(1);
    expect(callsNamed(ctx, 'arcTo')[0].args[4]).toBe(12);
  });

  it('fills the placeholder while the picture loads', () => {
    socialCardImageCache.set('data:image/png;base64,slow', as<HTMLImageElement>({ complete: false, naturalWidth: 0, naturalHeight: 0 }));
    const ctx = createRecordingContext();
    expect(drawCardImage(ctx, 'data:image/png;base64,slow', 0, 0, 50, 40, 8, '#eee')).toBe(false);
    expect(callsNamed(ctx, 'drawImage')).toHaveLength(0);
    expect(callsNamed(ctx, 'fillRect')[0]).toMatchObject({ args: [0, 0, 50, 40], state: { fillStyle: '#eee' } });
  });
});

describe('tweet card photo', () => {
  const tweet = cap({ isTweetCard: true, text: 'look at this', tweetTheme: 'dark', fontSize: 18 });

  it('grows by the photo and a gap, the photo as wide as the words', () => {
    const ctx = createRecordingContext();
    const plain = getTweetCardHeight(ctx, tweet, 480);
    const layout = getTweetCardLayout(ctx, { ...tweet, tweetImage: { url: 'x', width: 1600, height: 900 } }, 480);
    expect(layout.imageW).toBe(480 - 36);
    expect(layout.imageH).toBe(Math.round(444 * 9 / 16));
    expect(layout.totalH).toBe(plain + 12 + layout.imageH);
  });

  it('crops a tall photo so the card stays on the canvas', () => {
    const cap = { ...tweet, tweetImage: { url: 'x', width: 800, height: 1000 } };
    const free = getTweetCardLayout(createRecordingContext(), cap, 950);
    const onCanvas = getTweetCardLayout(ctxOn(1080), cap, 950);
    expect(free.totalH).toBeGreaterThan(1080);
    expect(onCanvas.totalH).toBeLessThanOrEqual(Math.round(1080 * 0.92));
    expect(onCanvas.imageH).toBeLessThan(free.imageH);
  });

  it('draws the photo under the words with rounded corners, and no sample words with a photo alone', () => {
    const img = loaded('data:image/png;base64,tweet', 1600, 900);
    const ctx = createRecordingContext();
    drawTweetCard(ctx, 480, { ...tweet, tweetImage: img });
    const [draw] = callsNamed(ctx, 'drawImage');
    const words = textsDrawn(ctx).find((t) => t.text === 'look at this');
    expect(draw.at!.y).toBeGreaterThan(words!.at!.y);
    expect(draw.args[0].naturalWidth).toBe(1600);

    const alone = createRecordingContext();
    drawTweetCard(alone, 480, { ...tweet, text: '', tweetImage: img });
    expect(textsDrawn(alone).some((t) => /database/.test(t.text))).toBe(false);
    expect(callsNamed(alone, 'drawImage')).toHaveLength(1);
  });

  it('is unchanged without a photo', () => {
    const ctx = createRecordingContext();
    expect(getTweetCardHeight(ctx, { ...tweet, tweetImage: null }, 480)).toBe(getTweetCardHeight(ctx, tweet, 480));
  });
});

describe('WhatsApp photo messages', () => {
  const chat = (messages: Partial<WhatsAppMessage>[]) => cap({ isWhatsAppCard: true, waShowDoodles: false, waShowHeader: false, waShowDate: false, waShowFooter: false, waMessages: messages as WhatsAppMessage[], fontSize: 14 });
  const photo = { url: 'data:image/png;base64,wa', width: 1200, height: 900 };

  it('sizes a photo bubble by the photo, with room for a caption', () => {
    const ctx = createRecordingContext();
    const [bare] = getWhatsAppCardMetrics(ctx, chat([{ id: 'a', text: '', direction: 'sent', image: photo }]), 560).bubbleLayouts;
    expect(bare.bubbleW).toBe(360); // at scale 1 (a 560px chat)
    expect(bare.photoW).toBe(bare.bubbleW - 6);
    expect(bare.photoH).toBe(Math.round(bare.photoW * 0.75));
    expect(bare.bubbleH).toBe(bare.photoH + 6);

    const [captioned] = getWhatsAppCardMetrics(ctx, chat([{ id: 'a', text: 'the view', direction: 'sent', image: photo }]), 560).bubbleLayouts;
    expect(captioned.wrappedLines).toEqual(['the view']);
    expect(captioned.bubbleH).toBeGreaterThan(bare.bubbleH);
  });

  it('draws the photo on its side, the time in white on it, or under the caption', () => {
    loaded(photo.url, 1200, 900);
    const ctx = createRecordingContext();
    drawWhatsAppCard(ctx, 560, chat([
      { id: 'a', text: '', direction: 'received', time: '9:01 PM', image: photo },
      { id: 'b', text: 'my cat', direction: 'sent', time: '9:02 PM', ticks: 'blue', image: photo },
    ]));
    const [received, sent] = callsNamed(ctx, 'drawImage');
    // Theirs against the left edge (-280), yours against the right (+280), past the tails.
    expect(received.at!.x).toBeLessThan(-250);
    expect(sent.at!.x + sent.args[7]).toBeGreaterThan(250);
    const texts = textsDrawn(ctx);
    expect(texts.find((t) => t.text === '9:01 PM')!.color).toBe('#ffffff');
    expect(texts.find((t) => t.text === '9:02 PM')!.color).not.toBe('#ffffff');
    expect(texts.find((t) => t.text === 'my cat')!.at!.y).toBeGreaterThan(sent.at!.y);
  });

  it('shrinks photos with the rest of the chat so it fits the canvas', () => {
    const canvasCtx = ctxOn(1080);
    const many = chat(['a', 'b', 'c', 'd'].map((id, i) => ({ id, text: '', direction: i % 2 ? 'sent' : 'received', image: { ...photo, width: 900, height: 1200 } })));
    const metrics = getWhatsAppCardMetrics(canvasCtx, many, 907);
    expect(metrics.totalH).toBeLessThanOrEqual(Math.round(1080 * 0.88));
    expect(metrics.bubbleLayouts[0].bubbleW).toBeLessThan(360 * 1.4);
  });

  it('leaves text messages as they were', () => {
    const ctx = createRecordingContext();
    const msg: Partial<WhatsAppMessage> = { id: 'a', text: 'hi', direction: 'sent' };
    const [withNull] = getWhatsAppCardMetrics(ctx, chat([{ ...msg, image: null }]), 560).bubbleLayouts;
    const [without] = getWhatsAppCardMetrics(ctx, chat([msg]), 560).bubbleLayouts;
    expect(withNull.bubbleH).toBe(without.bubbleH);
    expect(withNull.bubbleW).toBe(without.bubbleW);
  });
});

describe('Instagram post photo', () => {
  const post = cap({ isInstagramCard: true, text: 'caption', igTheme: 'light', fontSize: 15 });

  it('keeps the fixed shape for a photo of unknown size, and the photo\'s own for a picked one', () => {
    const ctx = createRecordingContext();
    expect(getInstagramCardLayout(ctx, { ...post, igPostImage: 'x' }, 500).postImageH).toBe(360);
    const tall = getInstagramCardLayout(ctx, { ...post, igPostImage: 'x', igPostImageSize: { width: 1080, height: 1350 } }, 500);
    expect(tall.postImageH).toBe(625);
    const wide = getInstagramCardLayout(ctx, { ...post, igPostImage: 'x', igPostImageSize: { width: 1910, height: 1000 } }, 500);
    expect(wide.postImageH).toBe(262);
    expect(tall.totalH - wide.totalH).toBe(625 - 262);
  });

  it('stays on the canvas, and draws the photo across the card', () => {
    const cap = { ...post, igPostImage: loaded('data:image/png;base64,ig', 1080, 1350).url, igPostImageSize: { width: 1080, height: 1350 } };
    expect(getInstagramCardHeight(ctxOn(1080), cap, 950)).toBeLessThanOrEqual(Math.round(1080 * 0.92));
    const canvas = createRecordingCanvas(1080, 1080);
    drawInstagramCard(canvas.ctx, 500, cap);
    const [draw] = callsNamed(canvas.ctx, 'drawImage');
    expect(draw.args[7]).toBe(500);
  });
});

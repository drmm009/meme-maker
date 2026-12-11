import { describe, expect, it } from 'vitest';
import { AI_CAPTION_PREFIX, AI_CAPTION_STYLES, aiCaptionAbout, aiCaptionBoxes, aiCaptionLayers, aiCaptionStyleOf, aiCaptionText, aiCaptionedTemplate, aiMemeTemplate, aiRestart, fillWithAiCaption, isUnwrittenCaption, opensOnPrompt } from './aiMeme';

const drake = { id: 'drake', name: 'Drake', imageUrl: 'drake.jpg', defaultCaptions: [{ id: 'c1', text: 'old' }] };

describe('aiMeme', () => {
  it('a generated caption makes the meme: just that caption, the page done with, the ask kept', () => {
    const meme = aiCaptionedTemplate(drake, 'hi', { prompt: 'mondays', category: 'work', ideas: ['hi', 'yo'] });
    expect(meme).toMatchObject({ editorMode: 'ai', aiPicked: true, aiPrompt: 'mondays', aiCategory: 'work', aiIdeas: ['hi', 'yo'] });
    expect(meme.defaultCaptions).toHaveLength(1);
    expect(meme.defaultCaptions[0]).toMatchObject({ text: 'hi' });
    expect(meme.defaultCaptions[0].id.startsWith(AI_CAPTION_PREFIX)).toBe(true);
    expect(opensOnPrompt(meme)).toBe(false);
  });

  it('New starts the same meme again on the page, with its idea and vibe and no caption', () => {
    const again = aiRestart(aiCaptionedTemplate(aiMemeTemplate(drake), 'hi', { prompt: 'mondays', category: 'work', ideas: ['hi'] }));
    expect(again).toMatchObject({ id: 'drake', editorMode: 'ai', aiPrompt: 'mondays', aiCategory: 'work', defaultCaptions: [] });
    expect(again).not.toHaveProperty('aiPicked');
    expect(again).not.toHaveProperty('aiIdeas');
    expect(opensOnPrompt(again)).toBe(true);
  });

  it('a caption has the style its font and colour match, or none once changed by hand', () => {
    for (const st of AI_CAPTION_STYLES) expect(aiCaptionStyleOf(st.look)).toBe(st.id);
    expect(aiCaptionStyleOf({ fontFamily: 'Impact, sans-serif', color: '#ff0000' })).toBeNull();
  });

  it("a two-line caption puts each line in the meme's own place", () => {
    // Drake's two-panel picture: the lines in its white panels, top then bottom.
    const panels = aiCaptionLayers({ id: 'imgflip-181913649', imageUrl: 'https://i.imgflip.com/30b1gx.jpg' }, 'Studying all year\nCramming all night', 7);
    expect(panels).toMatchObject([
      { id: `${AI_CAPTION_PREFIX}7-0`, text: 'Studying all year', x: 0.75, y: 0.25, color: '#000000' },
      { id: `${AI_CAPTION_PREFIX}7-1`, text: 'Cramming all night', x: 0.75, y: 0.75 },
    ]);
    expect(aiCaptionText(panels)).toBe('Studying all year\nCramming all night');
    // A single-photo Drake (whose fallback is the two-panel one) and any other picture: top and bottom.
    const photo = aiCaptionLayers({ id: '181913649', imageUrl: './images/drake-smile.jpg', fallbackUrl: 'https://i.imgflip.com/30b1gx.jpg' }, 'Me: early night\nAlso me at 2 AM: reels', 7);
    expect(photo.map((c) => [c.text, c.x, c.y])).toEqual([['Me: early night', 0.5, 0.12], ['Also me at 2 AM: reels', 0.5, 0.88]]);
    // A format of two halves: its own first two places, in their look.
    const format = { id: 'format-expectation-reality', defaultCaptions: [{ id: 'a', text: 'x', x: 0.5, y: 0.29, color: '#111111' }, { id: 'b', text: 'y', x: 0.5, y: 0.76 }] };
    expect(aiCaptionLayers(format, 'Plan\nNap', 7).map((c) => [c.text, c.y, c.color])).toEqual([['Plan', 0.29, '#111111'], ['Nap', 0.76, undefined]]);
  });

  it("a caption of more lines fills a meme's boxes one by one", () => {
    // Distracted Boyfriend: its three people, in the order the AI is told.
    const boyfriend = { id: '112126428', imageUrl: 'https://i.imgflip.com/1ur9b0.jpg', defaultCaptions: [{ text: 'TEXT 1' }, { text: 'TEXT 2' }] };
    expect(aiCaptionBoxes(boyfriend)).toEqual(['', '', '']);
    expect(aiCaptionLayers(boyfriend, 'Reels\nMe\nSleep', 7).map((c) => [c.text, c.x])).toEqual([['Reels', 0.28], ['Me', 0.62], ['Sleep', 0.85]]);
    // A format's own boxes, with their sample text for the AI; extra lines join the last box.
    const tier = { id: 'format-tier-list', defaultCaptions: ['Sleeping in', 'Free food', 'Mondays'].map((text, i) => ({ id: `t${i}`, text, x: 0.59, y: 0.1 + i * 0.2 })) };
    expect(aiCaptionBoxes(tier)).toEqual(['Sleeping in', 'Free food', 'Mondays']);
    expect(aiCaptionLayers(tier, 'Chai\nNaps\nAlarms\nTraffic', 7).map((c) => [c.text, c.y])).toEqual([['Chai', 0.1], ['Naps', 0.30000000000000004], ['Alarms Traffic', 0.5]]);
    // Blank boxes say nothing to the AI; a meme of one box asks for no boxes.
    expect(aiCaptionBoxes({ defaultCaptions: [{ text: 'TOP TEXT' }, { text: 'BOTTOM TEXT' }] })).toEqual(['', '']);
    expect(aiCaptionBoxes(drake)).toEqual([]);
    expect(aiCaptionBoxes(null)).toEqual([]);
  });

  it("a template's guide says what its joke is and where each line goes", () => {
    const guide = {
      about: 'A man weighs two things.',
      boxes: [
        { for: 'the first thing', x: 0.25, y: 0.25, w: 0.4, h: 0.4, ink: 'dark' },
        { for: 'the second thing', x: 0.75, y: 0.5, w: 0.2, h: 0.06, ink: 'light', rotate: 8 },
      ],
    };
    const meme = { id: 'classic-x', width: 500, height: 500, aiGuide: guide, defaultCaptions: [{ text: 'TOP TEXT' }, { text: 'BOTTOM TEXT' }] };
    expect(aiCaptionAbout(meme)).toBe('A man weighs two things.');
    expect(aiCaptionBoxes(meme)).toEqual(['the first thing', 'the second thing']);
    const [a, b] = aiCaptionLayers(meme, 'Going to the gym\nBiryani', 7);
    expect(a).toMatchObject({ text: 'Going to the gym', x: 0.25, y: 0.25, width: 0.4, hasCustomWidth: true, color: '#000000', autoFit: true });
    expect(b).toMatchObject({ text: 'Biryani', x: 0.75, y: 0.5, width: 0.2, rotation: 8, autoFit: true, maxLines: 1 });
    expect(b).not.toHaveProperty('color');
    expect(a).not.toHaveProperty('for');
    // As big as its place allows (the canvas is 1080 px here) and no bigger.
    expect(a.fontSize as number).toBeGreaterThan(50);
    expect(a.fontSize as number * 1.2 * (a.maxLines as number)).toBeLessThanOrEqual(0.4 * 1080);
    expect(b.fontSize as number * 1.2).toBeLessThanOrEqual(0.06 * 1080 + 1);
    // More words, smaller type in more lines.
    const [long] = aiCaptionLayers(meme, 'Going to the gym every morning at five with no excuses at all this year\nBiryani', 7);
    expect(long.fontSize as number).toBeLessThan(a.fontSize as number);
    expect(long.maxLines as number).toBeGreaterThan(a.maxLines as number);
    // A caption of one line goes in the first place when that's roomy, else across the top.
    expect(aiCaptionLayers(meme, 'Just one line', 7)).toMatchObject([{ x: 0.25, y: 0.25, color: '#000000' }]);
    expect(aiCaptionLayers({ ...meme, aiGuide: { ...guide, boxes: [guide.boxes[1], guide.boxes[0]] } }, 'Just one line', 7)).toMatchObject([{ x: 0.5, y: 0.12 }]);
    // A meme with one place puts the whole caption there.
    const one = { ...meme, aiGuide: { about: '', boxes: [guide.boxes[0]] } };
    expect(aiCaptionBoxes(one)).toEqual(['the first thing']);
    expect(aiCaptionLayers(one, 'Setup\nPunchline', 7)).toMatchObject([{ text: 'Setup Punchline', x: 0.25 }]);
    // A format's places are its captions' own fields.
    const own = { ...meme, aiGuide: { about: '', boxes: [{ for: 'title', x: 0.5, y: 0.1, width: 0.9, fontSize: 58, fontFamily: 'Montserrat' }, { for: 'row', x: 0.5, y: 0.5, fontSize: 40 }] } };
    expect(aiCaptionLayers(own, 'A\nB', 7)).toMatchObject([{ text: 'A', y: 0.1, fontSize: 58, fontFamily: 'Montserrat' }, { text: 'B', y: 0.5, fontSize: 40 }]);
    // A guide that makes no sense is as good as none.
    for (const aiGuide of [null, 'x', { boxes: [] }, { about: 'x', boxes: [null, { for: 'x' }] }]) {
      expect(aiCaptionBoxes({ ...meme, aiGuide })).toEqual(['', '']);
      expect(aiCaptionAbout({ ...meme, aiGuide })).toBe('');
    }
  });

  it('keeps its places for other captions once one is on the meme', () => {
    const meme = { id: 'x', width: 500, height: 500, aiGuide: { about: 'x', boxes: [{ for: 'it', x: 0.3, y: 0.3, w: 0.4, h: 0.4, ink: 'dark' }] } };
    const made = aiCaptionedTemplate(meme, 'First');
    expect(aiCaptionLayers(made, 'Second', 7)).toMatchObject([{ text: 'Second', x: 0.3, y: 0.3 }]);
  });

  it('a one-line caption stays one caption across the top', () => {
    const one = aiCaptionLayers({ imageUrl: 'https://i.imgflip.com/30b1gx.jpg' }, 'Monday again', 7);
    expect(one).toEqual([{ id: `${AI_CAPTION_PREFIX}7`, text: 'Monday again', x: 0.5, y: 0.12, fontSize: 46 }]);
    expect(aiCaptionedTemplate(drake, 'a\nb').defaultCaptions).toHaveLength(2);
  });

  it('only boxes nobody has written in count as unwritten', () => {
    const t = { defaultCaptions: [{ id: 's1', text: 'When you see it' }] };
    expect(isUnwrittenCaption({ id: 'a', text: 'TOP TEXT' }, t)).toBe(true);
    expect(isUnwrittenCaption({ id: 'a', text: '  ' }, t)).toBe(true);
    expect(isUnwrittenCaption({ id: 'a', text: 'When you see it' }, t)).toBe(true);
    expect(isUnwrittenCaption({ id: `${AI_CAPTION_PREFIX}1`, text: 'mine?' }, t)).toBe(true);
    expect(isUnwrittenCaption({ id: 'a', text: 'My own words' }, t)).toBe(false);
    expect(isUnwrittenCaption({ id: 'a', text: '', isHeaderCaption: true }, t)).toBe(false);
  });

  it('an AI caption fills the unwritten boxes and keeps your text, on top', () => {
    const caps = [{ id: 'a', text: 'TOP TEXT', zIndex: 0 }, { id: 'b', text: 'Mine', zIndex: 4 }, { id: `${AI_CAPTION_PREFIX}old`, text: 'old', zIndex: 1 }];
    const out = fillWithAiCaption(caps, { imageUrl: 'https://i.imgflip.com/30b1gx.jpg' }, 'Homework\nGaming', 9);
    expect(out.map((c) => c.text)).toEqual(['Mine', 'Homework', 'Gaming']);
    expect(out.slice(1).map((c) => c.zIndex)).toEqual([5, 6]);
    expect(out[1]).toMatchObject({ id: `${AI_CAPTION_PREFIX}9-0`, fontFamily: 'Arial, sans-serif', rotation: 0 });
  });
});


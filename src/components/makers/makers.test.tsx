// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { ImagePlus } from 'lucide-react';
import MakerPicks from './MakerPicks';
import MakerStart from './MakerStart';
import type { MakerId } from './MakerArt';
import { THEME_CORAL } from '../canvas/render/handles';

const FS = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ FS)) as { readFileSync: (file: string, encoding: 'utf8') => string };

afterEach(cleanup);

// Meme video is the app's own orange, the others calm shades.
const CALM: MakerId[] = ['ai', 'stickers', 'gif', 'faceswap'];

describe('the makers’ colours', () => {
  // The stylesheet itself, as the tests turn CSS off.
  const css = readFileSync('src/components/makers/makerColours.css', 'utf8');
  const shades = (maker: string) => {
    const block = css.match(new RegExp(`\\[data-maker='${maker}'\\] \\{([^}]*)\\}`))?.[1] ?? '';
    return Object.fromEntries([...block.matchAll(/--mk-(\w+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
  };
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };

  it.each(CALM)('%s: words read on its cards and buttons in both themes, and a frame shows on any picture', (maker) => {
    const c = shades(maker);
    expect(Object.keys(c)).toEqual(['deep', 'lit', 'mid', 'pale', 'dark']);
    // White words on the deep card and button, dark ones on the pale card and the lit button.
    expect(contrast('#ffffff', c.deep)).toBeGreaterThan(7);
    expect(contrast(c.dark, c.pale)).toBeGreaterThan(7);
    expect(contrast(c.dark, c.lit)).toBeGreaterThan(7);
    expect(contrast(c.mid, '#ffffff')).toBeGreaterThan(2.8);
    expect(contrast(c.mid, '#000000')).toBeGreaterThan(2.8);
  });

  it('Meme video is the app\'s own orange, as the image editor has it in each theme, and words read on its card', () => {
    const c = shades('video');
    const theme = readFileSync('src/styles/theme.css', 'utf8');
    expect(Object.keys(c)).toEqual(['deep', 'lit', 'mid', 'pale', 'dark']);
    expect(c.lit).toBe(THEME_CORAL);
    expect(c.mid).toBe(THEME_CORAL);
    expect(c.deep).toBe(theme.match(/--lt-accent: (#[0-9a-f]{6});/)?.[1]);
    expect(contrast(c.dark, c.lit)).toBeGreaterThan(6);
    expect(contrast('#ffffff', c.deep)).toBeGreaterThan(4.4);
    // Its card: white words, the small ones too, in the dark theme; dark ones on the pale one in the light.
    const card = css.match(/\[data-maker='video'\] \{\s*--mk: (#[0-9a-f]{6});\s*--mk-ink-2: #ffffff;/)?.[1] ?? '#ffffff';
    expect(contrast('#ffffff', card)).toBeGreaterThan(4.5);
    expect(contrast(c.dark, c.pale)).toBeGreaterThan(7);
  });

  it('but for the orange, are as light as each other, so no card shouts over the rest', () => {
    for (const shade of ['deep', 'lit', 'pale'] as const) {
      const all = CALM.map((m) => light(shades(m)[shade]) + 0.05);
      expect(Math.max(...all) / Math.min(...all), shade).toBeLessThan(1.2);
    }
  });
});

describe('MakerStart', () => {
  it('is a label for a file, which can be picked again after it was', () => {
    const onFile = vi.fn();
    render(<MakerStart maker="stickers" title="Turn a photo into a sticker" go={{ label: 'Upload a photo', Icon: ImagePlus, accept: 'image/*', onFile }} />);
    const input = screen.getByLabelText<HTMLInputElement>('Upload a photo');
    const file = new File(['x'], 'cat.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(onFile).toHaveBeenCalledWith(file);
    expect(input.value).toBe('');
  });

  it('takes a file dropped on it, of any kind it asks for, and keeps it from what is under it', () => {
    const onFile = vi.fn();
    const under = vi.fn();
    render(<div onDrop={under}><MakerStart maker="image" label="Start your meme" title="Turn a photo into a meme" go={{ label: 'Add a photo', Icon: ImagePlus, accept: 'image/*,video/*', onFile }} /></div>);
    const card = screen.getByRole('group', { name: 'Start your meme' });
    for (const [name, type] of [['cat.png', 'image/png'], ['cat.mp4', 'video/mp4']]) {
      const file = new File(['x'], name, { type });
      fireEvent.drop(card, { dataTransfer: { files: [file] } });
      expect(onFile).toHaveBeenLastCalledWith(file);
    }
    expect(under).not.toHaveBeenCalled();
    // One it can't take is left to what is under it.
    fireEvent.drop(card, { dataTransfer: { files: [new File(['x'], 'a.txt', { type: 'text/plain' })] } });
    expect(onFile).toHaveBeenCalledTimes(2);
    expect(under).toHaveBeenCalledTimes(1);
  });

  it('is a button for anything else, its character for show only', () => {
    const onPick = vi.fn();
    const { container } = render(<MakerStart maker="video" label="Start your video" title="Turn a clip into a meme" go={{ label: 'Add a video', Icon: ImagePlus, onPick }} />);
    fireEvent.click(within(screen.getByRole('group', { name: 'Start your video' })).getByRole('button', { name: 'Add a video' }));
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(container.querySelector('.maker-sticker')?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('MakerPicks', () => {
  const picks = [{ id: 'a', name: 'Doge', src: 'doge.webp' }, { id: 'b', name: 'A clip', src: 'clip.webp', tag: '5s' }];

  it('names each picture, marks the one in use and says which was tapped', () => {
    const onPick = vi.fn();
    render(<MakerPicks title="Try one" picks={picks} picked="b" onPick={onPick} />);
    const row = within(screen.getByRole('region', { name: 'Try one' }));
    expect(row.getAllByRole('button').map((b) => [b.getAttribute('aria-label'), b.getAttribute('aria-pressed')])).toEqual([['Doge', 'false'], ['A clip', 'true']]);
    expect(row.queryByRole('button', { name: 'See all' })).toBeNull();
    fireEvent.click(row.getByRole('button', { name: 'Doge' }));
    expect(onPick).toHaveBeenCalledWith('a');
  });

  it('writes a name where its picture can\'t be had', () => {
    const { container } = render(<MakerPicks title="Try one" picks={picks} onPick={() => {}} />);
    fireEvent.error(container.querySelector('img[src="doge.webp"]')!);
    expect(container.querySelector('img[src="doge.webp"]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Doge' }).textContent).toBe('Doge');
    expect(container.querySelector('img[src="clip.webp"]')).toBeTruthy();
  });

  it('holds its place while its pictures load', () => {
    const { container } = render(<MakerPicks title="Try one" picks={[]} waiting onPick={() => {}} onSeeAll={() => {}} />);
    expect(container.querySelectorAll('.maker-pick--wait')).toHaveLength(6);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['See all']);
  });
});

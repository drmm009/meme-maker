import { describe, it, expect } from 'vitest';
import { arcOf, effectShades, writerLook } from './writerLook';

describe('writerLook', () => {
  it('shows each effect on the words as the canvas draws it', () => {
    expect(effectShades('flat', '#ffffff', 40)).toEqual([]);
    expect(effectShades('glow', '#ffffff', 40).every((s) => s.color === '#00f0ff' && s.x === 0)).toBe(true);
    expect(effectShades('glitch', '#ffffff', 40).map((s) => [s.x, s.color])).toEqual([[-2, '#ff0055'], [2, '#00f0ff']]);
    // 3D: orange layers under light text (blue under dark), the last one black.
    const light = effectShades('3d', '#ffffff', 40);
    expect(light[0].color).toBe('#ea580c');
    expect(light[light.length - 1].color).toBe('#000000');
    expect(effectShades('3d', '#000000', 40)[0].color).toBe('#0284c7');
    expect(writerLook({ effect: 'shadow' }, 40).style.textShadow).toContain('rgba(0, 0, 0, 0.85)');
  });

  it('draws Hollow as the letters’ outline, with drop shadows for see-through letters', () => {
    const hollow = writerLook({ effect: 'hollow', color: '#ffd60a', shadowSize: 10 }, 40).style;
    expect(hollow.color).toBe('transparent');
    expect(String(hollow.WebkitTextStroke)).toContain('#ffd60a');
    expect(hollow.textShadow).toBeUndefined();
    expect(String(hollow.filter)).toContain('drop-shadow');
    // A gradient fills the letters, unless there's a box behind them.
    expect(writerLook({ gradient: ['#ff5a36', '#ec4899'] }, 40).style.color).toBe('transparent');
    expect(writerLook({ gradient: ['#ff5a36', '#ec4899'], bgColor: 'black' }, 40).style.backgroundColor).toBe('#000000');
  });

  it('says how much Arch and Smile bend, and their arc', () => {
    expect(writerLook({ effect: 'arch', curve: 40 }, 40).curve).toBe(40);
    expect(writerLook({}, 40).curve).toBe(0);
    const { radius, span } = arcOf(200, 40);
    expect(span).toBeCloseTo(0.4 * Math.PI * 0.72);
    expect(radius).toBeCloseTo(200 / span);
  });
});

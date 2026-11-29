import { describe, it, expect } from 'vitest';
import { drawingStack, isPlaced, layersTop, stackNumbers } from './layerStack';

const shape = (id: string, zIndex?: number) => ({ id, type: 'shape', shape: 'line', points: [{ x: 0, y: 0 }, { x: 1, y: 1 }], ...(zIndex === undefined ? {} : { zIndex }) });

describe('layerStack', () => {
  it('numbers layers 0, 1, 2…, shapes between them in order, and leaves shapes over the top layer unnumbered', () => {
    expect(stackNumbers(['drawing', 'layer', 'drawing', 'drawing', 'layer', 'drawing'])).toEqual([-0.5, 0, 0.5, 1 - 1 / 3, 1, undefined]);
    expect(stackNumbers(['drawing', 'drawing'])).toEqual([undefined, undefined]);
  });

  it('draws a placed shape at its number and the rest above every layer and placed shape, in list order', () => {
    const stack = drawingStack([{ id: 'pen', type: 'pen' }, shape('new'), shape('placed', 4.5), shape('newer')], 3);
    expect(stack.map(({ d, z }) => [d.id, z])).toEqual([['new', 5.5], ['placed', 4.5], ['newer', 6.5]]);
    expect(isPlaced(shape('x', 1.5))).toBe(true);
    expect(isPlaced(shape('x'))).toBe(false);
    expect(isPlaced({ id: 'pen', type: 'pen', zIndex: 1 })).toBe(false);
  });

  it('finds the layers’ highest number', () => {
    expect(layersTop([{ zIndex: 2 }], undefined, [{}])).toBe(2);
    expect(layersTop()).toBe(-1);
  });
});

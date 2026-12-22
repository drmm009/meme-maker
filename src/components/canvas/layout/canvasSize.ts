// The canvas's size, apart from the text measuring in canvasLayout.ts, so code that only needs the
// size (the makers' starting templates, loaded with Home) doesn't bring the caption drawing with it.

// The canvas's internal resolution is capped at this on its longer side. Font sizes stay
// consistent relative to the canvas across aspect ratios, and huge originals stay cheap.
export const CANVAS_MAX_DIM = 1080;

const ASPECT_SIZES: Record<string, [number, number]> = {
  '16:9': [1920, 1080],
  '9:16': [1080, 1920],
  '4:5': [1080, 1350],
};

// A saved canvas shape as the editor names it ('original', '1:1', '4:5', '9:16', '16:9'). Stickers
// made before 2026-12 saved their square as the number 1, so the size menus lit no shape when one
// was opened again; anything else that isn't a name is the template's own shape.
export const canvasAspectOf = (value: unknown): string =>
  value === 1 || value === '1' ? '1:1' : typeof value === 'string' && value ? value : 'original';

// Image-area size in canvas pixels for an aspect ratio ('original' follows the template or loaded image).
export function getCanvasSize(
  aspectRatio: string,
  template: { width?: number; height?: number } | null | undefined,
  naturalSize: { w: number; h: number }
): { canvasW: number; canvasH: number } {
  let rawW = 1080;
  let rawH = 1080;
  if (ASPECT_SIZES[aspectRatio]) {
    [rawW, rawH] = ASPECT_SIZES[aspectRatio];
  } else if (aspectRatio === 'original') {
    rawW = template?.width || naturalSize.w || 1080;
    rawH = template?.height || naturalSize.h || 1080;
  }
  const maxDim = Math.max(rawW, rawH);
  if (maxDim <= 0) return { canvasW: 1080, canvasH: 1080 };
  return {
    canvasW: Math.round((rawW / maxDim) * CANVAS_MAX_DIM),
    canvasH: Math.round((rawH / maxDim) * CANVAS_MAX_DIM),
  };
}

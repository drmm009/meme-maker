// Where the picture goes: the whole image area, or inset in the Poster frame, or in a meme style's
// frame (`frame`, editor/memeStyles' memeFrame: margins a share `pad` of the canvas width).
export function getImageArea({
  canvasH, canvasW, demotivational, headerExtH, frame = null
}: {
  canvasH: number;
  canvasW: number;
  demotivational?: { enabled?: boolean } | null;
  headerExtH: number;
  frame?: { pad: number } | null;
}): { imageAreaX: number; imageAreaY: number; imageAreaW: number; imageAreaH: number } {
  // Available image area (below header extension if active)
  let imageAreaX = 0;

  let imageAreaY = headerExtH;

  let imageAreaW = canvasW;

  let imageAreaH = canvasH;

  if (demotivational?.enabled) {
    const sidePad = Math.round(canvasW * 0.08);
    const topPad = Math.round(canvasH * 0.08);
    const botPad = Math.max(160, Math.round(canvasH * 0.28));
    imageAreaX = sidePad;
    imageAreaY = headerExtH + topPad;
    imageAreaW = canvasW - sidePad * 2;
    imageAreaH = canvasH - topPad - botPad;
  } else if (frame && frame.pad > 0) {
    const pad = Math.round(canvasW * frame.pad);
    imageAreaX = pad;
    imageAreaY = headerExtH + pad;
    imageAreaW = canvasW - pad * 2;
    imageAreaH = canvasH - pad * 2;
  }

  return { imageAreaX, imageAreaY, imageAreaW, imageAreaH };
}

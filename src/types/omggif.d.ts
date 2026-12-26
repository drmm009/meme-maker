// The part of omggif (GIF decoding for browsers without ImageDecoder) that utils/gif.ts and its tests use.
declare module 'omggif' {
  export interface GifFrameInfo {
    x: number;
    y: number;
    width: number;
    height: number;
    // Hundredths of a second.
    delay: number;
    // 0/1 keep the frame, 2 clear it to see-through, 3 put back what was there before.
    disposal: number;
  }

  export class GifReader {
    constructor(bytes: Uint8Array);
    width: number;
    height: number;
    numFrames(): number;
    // How many times it plays: 0 for ever, null when it doesn't say (once).
    loopCount(): number | null;
    frameInfo(index: number): GifFrameInfo;
    decodeAndBlitFrameRGBA(index: number, pixels: Uint8ClampedArray): void;
  }
}

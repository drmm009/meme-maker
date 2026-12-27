// A video's frames at the moments asked for: read straight from its file where the browser can take it apart
// (WebCodecs, through Mediabunny, loaded only now), else from a <video> moved from one moment to the next.

export type DrawFrame = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export interface ClipFrames {
  /** The frame at each of these moments (seconds, in order), to be drawn before the next one is asked for. */
  at(moments: number[]): AsyncGenerator<DrawFrame>;
  close(): void;
}

const LOAD_MS = 30000;
const SEEK_MS = 8000;

const once = (video: HTMLVideoElement, event: string, ms: number) => new Promise<void>((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`The video took too long (${event})`)), ms);
  const done = (ok: boolean) => () => {
    clearTimeout(timer);
    if (ok) resolve();
    else reject(new Error('The video could not be read'));
  };
  video.addEventListener(event, done(true), { once: true });
  video.addEventListener('error', done(false), { once: true });
});

/** From the file itself; null when this browser can't read it that way. */
export async function framesFromFile(file: Blob): Promise<ClipFrames | null> {
  if (typeof VideoDecoder === 'undefined') return null;
  const { BlobSource, Input, MATROSKA, MP4, QTFF, VideoSampleSink, WEBM } = await import('mediabunny');
  const input = new Input({ formats: [MP4, QTFF, WEBM, MATROSKA], source: new BlobSource(file) });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) {
      input.dispose();
      return null;
    }
    const first = await track.getFirstTimestamp();
    const sink = new VideoSampleSink(track);
    return {
      async *at(moments) {
        for await (const sample of sink.samplesAtTimestamps(moments.map((t) => Math.max(first, t)))) {
          if (!sample) throw new Error('A frame is missing');
          try {
            yield (ctx, w, h) => sample.draw(ctx, 0, 0, w, h);
          } finally {
            sample.close();
          }
        }
      },
      close: () => input.dispose(),
    };
  } catch {
    input.dispose();
    return null;
  }
}

/** From a <video>, for any the browser can play. */
export async function framesFromPlayer(file: Blob): Promise<ClipFrames> {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const url = URL.createObjectURL(file);
  const close = () => {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  };
  try {
    const loaded = once(video, 'loadeddata', LOAD_MS);
    video.src = url;
    await loaded;
  } catch (e) {
    close();
    throw e;
  }
  return {
    async *at(moments) {
      for (const t of moments) {
        if (Math.abs(video.currentTime - t) > 0.0005) {
          const seeked = once(video, 'seeked', SEEK_MS);
          video.currentTime = t;
          await seeked;
        }
        yield (ctx, w, h) => {
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(video, 0, 0, w, h);
        };
      }
    },
    close,
  };
}

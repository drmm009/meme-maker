// The GIF maker: a video clip made into a looping GIF. A page of its own (App's 'gif' view, link #/gif), one of the
// makers' pages (makers/makerPage.css; its own parts in gifMaker.css). With no video it is the GIF maker card from
// Home grown large (MakerStart: Doge, rocking), all of it picking a video or taking one dropped on it, with Record
// under the button, over a row of the meme clips the video editor offers (a pick is downloaded; See all opens the
// lot), and the GIF last worked on, to carry on with (gifWork). With one: the live preview on its stage (GifPreview),
// with Change and Pause under it; then the clip's trim (TrimBar, at most 10 seconds), the caption (top or bottom), and
// Speed, Loop and Size. Export, on the right of the header, makes the GIF, saying how far along it is, with Cancel
// (Back does the same), and opens Your GIF: the GIF, its name to edit, Download, Share and Save to My Studio.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Camera, Check, Clapperboard, Download, Film, FolderHeart, HardDrive, LoaderCircle, Maximize2, Pencil, RefreshCw, Share2, Timer } from 'lucide-react';
import DraftOffer from '../editor/DraftOffer';
import PickerSheet from '../makers/PickerSheet';
import ClipsSheet from '../video-editor/ClipsSheet';
import { clipPicks } from '../video-editor/clipPicks';
import { useVideoClips, type VideoClip } from '../video-editor/useVideoClips';
import { loadEditorFonts } from '../../utils/editorFonts';
import FileInput from '../makers/FileInput';
import MakerHeader from '../makers/MakerHeader';
import MakerPicks from '../makers/MakerPicks';
import MakerStart from '../makers/MakerStart';
import { MAX_CLIP_S, defaultTrim, gifDimensions, gifFileName, gifSeconds } from './gifPlan';
import type { CaptionPlace, GifSize, Loop, Trim } from './gifPlan';
import { FRESH, forgetWork, keepWork, keptWork } from './gifWork';
import type { GifWork } from './gifWork';
import GifPreview from './GifPreview';
import { makeGif } from './renderGif';
import TrimBar from './TrimBar';
import { downloadImageHelper } from '../../utils/downloadHelper';
import { lengthOf } from '../../utils/mediaLength';
import './gifMaker.css';

interface VideoSrc { file: File; url: string; duration: number; w: number; h: number }
interface Result { blob: Blob; url: string; w: number; h: number; seconds: number }
export interface SavedGif { kind: 'gif'; name: string; imageUrl: string; rawImageUrl: string }

const SPEEDS = [{ value: 0.5, label: '0.5×' }, { value: 1, label: '1×' }, { value: 2, label: '2×' }];
const LOOPS: { value: Loop; label: string }[] = [{ value: 'loop', label: 'Loop' }, { value: 'bounce', label: 'Bounce' }];
const SIZES: { value: GifSize; label: string }[] = [{ value: 320, label: 'Small' }, { value: 480, label: 'Large' }];
const PLACES: { value: CaptionPlace; label: string }[] = [{ value: 'top', label: 'Top' }, { value: 'bottom', label: 'Bottom' }];
const OWN = 'your video';
// Past this, some of the apps a GIF is sent with won't take it.
const HEAVY = 8 * 1024 * 1024;

const readDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

// A video's length and shape; null if it has no picture that can be shown here (a sound, or a kind this browser can't play).
function videoInfo(url: string) {
  return new Promise<{ duration: number; w: number; h: number } | null>((resolve) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.onloadedmetadata = async () => {
      v.onloadedmetadata = null;
      const duration = v.videoWidth ? (await lengthOf(v)) / 1000 : 0;
      resolve(duration > 0 ? { duration, w: v.videoWidth, h: v.videoHeight } : null);
    };
    v.onerror = () => resolve(null);
    v.src = url;
  });
}

function Segmented<T extends string | number>({ label, options, value, onChange, disabled }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="gm-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.label} type="button" role="radio" aria-checked={value === o.value} className={`gm-seg-btn${value === o.value ? ' is-on' : ''}`} disabled={disabled} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function GifMaker({ onBack, onSaveToGallery }: { onBack: () => void; onSaveToGallery?: (gif: SavedGif) => boolean | void | Promise<boolean | void> }) {
  const [video, setVideo] = useState<VideoSrc | null>(null);
  const [error, setError] = useState('');
  const [trim, setTrim] = useState<Trim>({ start: 0, end: 0 });
  const [speed, setSpeed] = useState<number>(FRESH.speed);
  const [loop, setLoop] = useState<Loop>(FRESH.loop);
  const [size, setSize] = useState<GifSize>(FRESH.size);
  const [caption, setCaption] = useState<string>(FRESH.caption);
  const [place, setPlace] = useState<CaptionPlace>(FRESH.place);
  // The moment held on the trim, for the preview to show.
  const [hold, setHold] = useState<number | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [saved, setSaved] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // The GIF's name (its file's and My Studio's): the caption, or My GIF, until it is edited.
  const [name, setName] = useState('');
  const [library, setLibrary] = useState(false);
  const [fetching, setFetching] = useState<string | null>(null);
  const making = progress !== null;
  const stop = useRef<AbortController | null>(null);
  // The GIF as last made, and what of: Export opens it again while nothing has changed.
  const made = useRef<{ of: string; video: VideoSrc; result: Result } | null>(null);
  const [offer, setOffer] = useState(keptWork);
  const clips = useVideoClips();

  // Object URLs go when they're replaced or the page closes.
  const urls = useRef<Set<string>>(new Set());
  const keep = (url: string) => { urls.current.add(url); return url; };
  useEffect(() => {
    loadEditorFonts();
  }, []);

  useEffect(() => () => {
    stop.current?.abort();
    urls.current.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  useEffect(() => {
    if (video) keepWork({ file: video.file, duration: video.duration, w: video.w, h: video.h, trim, speed, loop, size, caption, place });
  }, [video, trim, speed, loop, size, caption, place]);

  const dims = gifDimensions(video?.w ?? 1, video?.h ?? 1, size);
  const seconds = gifSeconds({ clip: trim.end - trim.start, speed, loop });

  const takeFile = async (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    // (One recorded in a browser is played through first, to know how long it is.)
    const slow = setTimeout(() => setFetching(OWN), 500);
    const info = await videoInfo(url);
    clearTimeout(slow);
    setFetching(null);
    if (!info) {
      URL.revokeObjectURL(url);
      setError(file.type.startsWith('audio/') ? 'That’s a sound, and a GIF needs a video.' : 'That video can’t be played here. Try an MP4.');
      return;
    }
    keep(url);
    setVideo({ file, url, ...info });
    setTrim(defaultTrim(info.duration));
    setError('');
  };
  const pickVideo = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    void takeFile(file);
  };
  // A meme clip from the app's library (the video editor's Clips), downloaded to make the GIF from.
  const pickClip = async (clip: VideoClip) => {
    setFetching(clip.name);
    setError('');
    try {
      const res = await fetch(clip.videoUrl);
      if (!res.ok) throw new Error('unavailable');
      const blob = await res.blob();
      await takeFile(new File([blob], `${clip.name}.mp4`, { type: blob.type || 'video/mp4' }));
    } catch {
      setError("That clip couldn't be downloaded. Check the connection and try again.");
    } finally {
      setFetching(null);
    }
  };
  const set = (work: Pick<GifWork, keyof typeof FRESH>) => {
    setSpeed(work.speed);
    setLoop(work.loop);
    setSize(work.size);
    setCaption(work.caption);
    setPlace(work.place);
  };
  const startOver = () => {
    setVideo(null);
    setResult(null);
    set(FRESH);
    setError('');
    setOffer(keptWork());
  };
  const carryOn = () => {
    if (!offer) return;
    setVideo({ file: offer.file, url: keep(URL.createObjectURL(offer.file)), duration: offer.duration, w: offer.w, h: offer.h });
    setTrim(offer.trim);
    set(offer);
    setError('');
  };

  const make = async () => {
    if (!video || making) return;
    setError('');
    const of = JSON.stringify([trim, speed, loop, size, caption.trim(), caption.trim() && place]);
    if (made.current?.of === of && made.current.video === video) {
      setResult(made.current.result);
      return;
    }
    const { signal } = (stop.current = new AbortController());
    setProgress(0);
    try {
      const blob = await makeGif({ file: video.file, trim, speed, loop, w: dims.w, h: dims.h, caption: { text: caption, place } }, { onProgress: setProgress, signal });
      const next = { blob, url: keep(URL.createObjectURL(blob)), ...dims, seconds };
      made.current = { of, video, result: next };
      setResult(next);
      setSaved(false);
      setSaveFailed(false);
      setName(caption.trim() || 'My GIF');
    } catch {
      if (!signal.aborted) setError("The GIF couldn't be made. Try a shorter clip.");
    } finally {
      setProgress(null);
    }
  };

  // The meme clips, full height over the page, in the page's look (gm-clips).
  const clipLibrary = library && (
    <div className="gm-library ie-panels--full">
      <ClipsSheet className="gm-clips" title="Pick a clip" Icon={Clapperboard} onClose={() => setLibrary(false)} onPick={(c) => void pickClip(c)} />
    </div>
  );
  const problem = error && <p className="gm-error" role="alert">{error}</p>;

  if (!video) {
    return (
      <div className="ui-theme gm maker-page" data-maker="gif">
        <MakerHeader title="GIF Studio" status={fetching ? `${fetching === OWN ? 'Opening' : 'Getting'} ${fetching}…` : 'Add a video'} onBack={onBack} />
        <div className="maker-body" role="region" aria-label="Make a GIF">
          <MakerStart
            maker="gif"
            title="Turn a video into a GIF"
            hint={`Up to ${MAX_CLIP_S} seconds of it, looping forever`}
            go={fetching
              ? { label: fetching === OWN ? 'Opening your video…' : 'Getting the clip…', Icon: LoaderCircle, disabled: true, onPick: () => {} }
              : { label: 'Choose a video', Icon: Film, accept: 'video/*', onFile: (file) => void takeFile(file) }}
          >
            <label className={`maker-more-btn maker-more-btn--camera${fetching ? ' is-disabled' : ''}`}>
              <Camera size={18} strokeWidth={2.3} aria-hidden="true" />
              Record one
              <FileInput accept="video/*" capture="environment" label="Record a video" disabled={Boolean(fetching)} onFile={pickVideo} />
            </label>
          </MakerStart>
          {offer && !fetching && (
            <DraftOffer
              className="gm-offer"
              title="Continue editing?"
              details={[offer.caption.trim() || offer.file.name.replace(/\.\w+$/, ''), `${(offer.trim.end - offer.trim.start).toFixed(1)} s clip`]}
              onRestore={carryOn}
              onDismiss={() => { forgetWork(); setOffer(null); }}
            />
          )}
          {problem}
          {clips?.length !== 0 && (
            <MakerPicks
              title="Or start from a meme clip"
              shape="wide"
              picks={clipPicks(clips)}
              waiting={clips === null}
              disabled={Boolean(fetching)}
              onPick={(id) => { const clip = clips?.find((c) => c.id === id); if (clip) void pickClip(clip); }}
              onSeeAll={() => setLibrary(true)}
            />
          )}
        </div>
        {clipLibrary}
      </div>
    );
  }

  return (
    <div className="ui-theme gm maker-page maker-page--work" data-maker="gif">
      {/* Back stops the making, else starts over on this page (its start card, Clips); from there it leaves. */}
      <MakerHeader title="GIF Studio" status={making ? 'Making your GIF' : result ? 'Ready to export' : 'Ready to make'} onBack={() => (making ? stop.current?.abort() : startOver())}>
        <button type="button" className="maker-export" disabled={making} onClick={() => void make()}>
          <Download size={18} strokeWidth={2.4} aria-hidden="true" />
          Export
        </button>
      </MakerHeader>

      <div className="maker-body" role="region" aria-label="Make a GIF">
        <GifPreview url={video.url} aspect={video.w / Math.max(1, video.h)} trim={trim} speed={speed} loop={loop} caption={caption} place={place} hold={hold} progress={progress} onCancel={() => stop.current?.abort()}>
          <label className="maker-chip">
            <RefreshCw size={15} strokeWidth={2.6} aria-hidden="true" />
            {fetching ? 'Opening…' : 'Change'}
            <FileInput accept="video/*" label="Change the video" disabled={Boolean(fetching)} onFile={pickVideo} />
          </label>
        </GifPreview>

        {/* On a desktop, a column at the side of the stage (makers/makerPage.css). */}
        <div className="maker-side gm-side">
          {problem}
          <TrimBar key={video.url} url={video.url} duration={video.duration} trim={trim} onChange={setTrim} onScrub={setHold} disabled={making} />

          <div className="maker-box gm-caption">
            <input
              className="gm-caption-field"
              type="text"
              aria-label="Caption"
              placeholder="Add a caption"
              maxLength={80}
              value={caption}
              disabled={making}
              onChange={(e) => setCaption(e.target.value)}
            />
            <Segmented label="Caption place" options={PLACES} value={place} onChange={setPlace} disabled={making} />
          </div>

          <div className="maker-box gm-settings">
            <div className="gm-setting">
              <span className="maker-box-title">Speed</span>
              <Segmented label="Speed" options={SPEEDS} value={speed} onChange={setSpeed} disabled={making} />
            </div>
            <div className="gm-setting">
              <span className="maker-box-title">Loop <small className="maker-box-value">{seconds.toFixed(1)} s</small></span>
              <Segmented label="Loop" options={LOOPS} value={loop} onChange={setLoop} disabled={making} />
            </div>
            <div className="gm-setting">
              <span className="maker-box-title">Size <small className="maker-box-value">{dims.w} × {dims.h}</small></span>
              <Segmented label="Size" options={SIZES} value={size} onChange={setSize} disabled={making} />
            </div>
          </div>
        </div>
      </div>

      {clipLibrary}

      {result && (
        <PickerSheet title="Your GIF" className="gm-export" head={<GifNameField name={name} onName={setName} />} onClose={() => setResult(null)}>
          <ResultSheet result={result} name={name} saved={saved} saveFailed={saveFailed} onSave={onSaveToGallery ? async () => {
            const dataUrl = await readDataUrl(result.blob);
            const ok = await onSaveToGallery({ kind: 'gif', name: name.trim() || 'My GIF', imageUrl: dataUrl, rawImageUrl: dataUrl });
            setSaveFailed(ok === false);
            setSaved(ok !== false);
          } : undefined} />
        </PickerSheet>
      )}
    </div>
  );
}

// The GIF's name to edit (the file's name and the name in My Studio) with .gif after it: at the top
// of its sheet, in the title's place.
function GifNameField({ name, onName }: { name: string; onName: (name: string) => void }) {
  return (
    <label className="gm-result-name">
      <Pencil size={16} strokeWidth={2.3} aria-hidden="true" />
      <input
        type="text"
        aria-label="GIF name"
        placeholder="Name your GIF"
        maxLength={60}
        value={name}
        onChange={(e) => onName(e.target.value)}
        onFocus={(e) => e.currentTarget.select()}
      />
      <span className="gm-result-ext" aria-hidden="true">.gif</span>
    </label>
  );
}

// Your GIF (its name, GifNameField, heads the sheet): the GIF on a card of its own shape, filling it,
// and its size, weight and length as small pills; Download and Save to My
// Studio (a grey pill) side by side; then Share, where the browser can share files, under them.
function ResultSheet({ result, name, saved, saveFailed, onSave }: {
  result: Result;
  name: string;
  saved: boolean;
  saveFailed?: boolean;
  onSave?: () => Promise<void>;
}) {
  const fileName = gifFileName(name);
  const file = useMemo(() => new File([result.blob], fileName, { type: 'image/gif' }), [result.blob, fileName]);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  const kb = result.blob.size / 1024;
  const weight = kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(kb))} KB`;

  const download = async () => downloadImageHelper(await readDataUrl(result.blob), file.name);
  const share = () => navigator.share({ files: [file] }).catch(() => {});

  return (
    <div className="gm-result">
      <div className="gm-result-pic" style={{ aspectRatio: `${result.w} / ${result.h}`, width: `min(100%, calc(var(--gm-pic-h, 40vh) * ${result.w / result.h}))` }}>
        <img src={result.url} alt="Your GIF" />
        <span className="gm-result-tag" aria-hidden="true">GIF</span>
      </div>
      <ul className="gm-result-meta" aria-label="About the GIF">
        <li><Maximize2 size={13} strokeWidth={2.4} aria-hidden="true" />{result.w} × {result.h}</li>
        <li><HardDrive size={13} strokeWidth={2.4} aria-hidden="true" />{weight}</li>
        <li><Timer size={13} strokeWidth={2.4} aria-hidden="true" />{result.seconds.toFixed(1)} s</li>
      </ul>


      <div className="gm-result-actions">
        <button type="button" className="maker-main gm-result-main" onClick={() => void download()}>
          <Download size={18} strokeWidth={2.4} aria-hidden="true" />
          <span>Download</span>
        </button>
        {onSave && (
          <button type="button" className={`gm-result-btn${saved ? ' is-done' : ''}`} aria-label={saved ? 'Saved to My Studio' : 'Save to My Studio'} disabled={saved} onClick={() => void onSave()}>
            {saved ? <Check size={17} strokeWidth={2.6} aria-hidden="true" /> : <FolderHeart size={17} aria-hidden="true" />}
            <span>{saved ? 'Saved' : 'Save to My Studio'}</span>
          </button>
        )}
      </div>
      {canShare && (
        <button type="button" className="gm-result-btn gm-result-share" onClick={() => void share()}>
          <Share2 size={17} aria-hidden="true" />
          <span>Share</span>
        </button>
      )}
      {result.blob.size > HEAVY && <p className="gm-result-hint">Some apps won’t take a GIF this big. Make it Small, or the clip shorter.</p>}
      {saveFailed && (
        <p className="gm-result-error" role="alert">Couldn't save to My Studio. Your device may be out of space. Download it instead.</p>
      )}
    </div>
  );
}

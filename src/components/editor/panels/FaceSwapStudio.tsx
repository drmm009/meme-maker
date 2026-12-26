import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { ArrowRightLeft, Camera, CloudOff, ImagePlus, LayoutTemplate, RefreshCw, UserRound } from 'lucide-react';
import FileInput from '../../makers/FileInput';
import MakerHeader from '../../makers/MakerHeader';
import MakerPicks from '../../makers/MakerPicks';
import { MakerSticker } from '../../makers/MakerStart';
import PickerSheet from '../../makers/PickerSheet';
import { Slider } from '../../ui';
import { useWideScreen } from '../../ui/useWideScreen';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { useMemeEditorStore, type EditorTemplate } from '../store/useMemeEditorStore';
import { usePickedPhoto } from '../hooks/usePickedPhoto';
import {
  SAMPLE_FACES, detectFaces, faceSwapTemplate, getRememberedFace, loadPicture, pictureSize, rememberFace, serverReady, swapFace,
} from '../faceSwap';
import type { Picture, TargetFace } from '../faceSwap';
import type { EditorActions } from './selection';
import './faceSwap.css';

type Server = 'checking' | 'online' | 'offline';

// The meme the maker opened on, as the picture to swap into.
const targetOf = (t: EditorTemplate | null | undefined): Picture | null => (t?.faceSwap?.target
  ?? (t?.imageUrl ? { src: t.imageUrl, name: t.name || 'Meme', width: t.width, height: t.height, captions: t.defaultCaptions } : null));

// The Face Swap maker's page (makers/makerPage.css; its own parts in faceSwap.css), over the meme: the Face swap card
// from Home grown large, with the picture as a print stuck to it (a tap picks another: a photo, or a meme) and the face
// to put on it as a round sticker on the print's corner, empty until there is one. Whose face goes on it: a photo of
// yours, a selfie, or one of the sample faces in the row under the card. Then which faces to swap, when the picture has
// several, how strongly, and Swap faces, whose result becomes the meme straight away (the editing page). On a desktop the picture has the stage at the left, the rest a column at the right. Needs
// face_swap_server.py running.
export default function FaceSwapStudio({ actions, onClose, onBack }: { actions: EditorActions; onClose: () => void; onBack?: () => void }) {
  const activeTemplate = useMemeEditorStore((s) => s.activeTemplate);
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const swapped = Boolean(activeTemplate?.faceSwap);
  const [face, setFaceState] = useState<Picture | null>(() => activeTemplate?.faceSwap?.face ?? getRememberedFace());
  const [target, setTargetState] = useState<Picture | null>(() => targetOf(activeTemplate));
  const [server, setServer] = useState<Server>('checking');
  const [check, setCheck] = useState(0);
  const [targetFaces, setTargetFaces] = useState<TargetFace[] | null>(null);
  const [faces, setFaces] = useState<number | 'all'>('all');
  const [strength, setStrength] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const wide = useWideScreen();
  const open = usePickedPhoto();
  // The target as sent to the server (scaled data URL), with its size.
  const sent = useRef<{ src: string; width?: number; height?: number } | null>(null);

  // Any change to the inputs or settings clears the last error.
  const changed = () => setError(null);
  const setFace = (next: Picture) => {
    rememberFace(next);
    setFaceState(next);
    changed();
  };
  const setTarget = (next: Picture) => {
    sent.current = null;
    setTargetState(next);
    setTargetFaces(null);
    changed();
  };

  useEffect(() => {
    let alive = true;
    setServer('checking');
    serverReady().then((ok) => alive && setServer(ok ? 'online' : 'offline'));
    return () => {
      alive = false;
    };
  }, [check]);

  // The faces in the target, to pick which to swap: all of them when there are several.
  useEffect(() => {
    if (server !== 'online' || !target) return undefined;
    let alive = true;
    setTargetFaces(null);
    loadPicture(target.src).then(async (picture) => {
      sent.current = picture;
      try {
        const found = await detectFaces(picture.src);
        if (!alive) return;
        setTargetFaces(found);
        setFaces(found.length === 1 ? 0 : 'all');
      } catch {
        // The server has gone, which is not the same as a picture with no faces.
        if (alive) setServer('offline');
      }
    });
    return () => {
      alive = false;
    };
  }, [server, target]);

  const pickFile = (apply: (p: Picture) => void, name: string) => async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = open(e);
    setPicking(false);
    const photo = await picked;
    if (photo) apply({ src: photo.url, name, width: photo.width, height: photo.height });
  };

  const noFaces = targetFaces !== null && targetFaces.length === 0;
  const ready = server === 'online' && Boolean(face && target) && targetFaces !== null && !noFaces && !busy;

  const swap = async () => {
    if (!ready || !face || !target) return;
    setBusy(true);
    setError(null);
    try {
      const [faceData, targetData] = await Promise.all([loadPicture(face.src), sent.current ? Promise.resolve(sent.current) : loadPicture(target.src)]);
      const result = await swapFace({ face: faceData.src, target: targetData.src, faces, strength });
      // The meme takes the swapped picture's own size (the target's may not be known).
      const size = await pictureSize(result);
      actions.handleChangeMeme(faceSwapTemplate(result, { face, target: { ...target, width: size.width ?? target.width, height: size.height ?? target.height } }));
    } catch (e) {
      setError((e as Error).message === 'offline' ? 'Lost the face swap server. Is it still running?' : (e as Error).message);
      setBusy(false);
    }
  };

  // (While swapping, a chip on the picture says so; this says how long.)
  const status = busy ? 'This can take up to a minute'
    : server === 'offline' ? null
    : server === 'checking' ? 'Connecting to the face swap server…'
    : !face ? 'Add a face to start'
    : !target ? 'Pick a picture to put it on'
    : targetFaces === null ? 'Finding faces…'
    : noFaces ? 'No faces found in that picture. Try another.'
    : 'Ready to swap';

  const samples = SAMPLE_FACES.map((f) => ({ id: f.src, name: f.name, src: f.src }));
  const picture = (
    <>
      {target ? (
        <div className="fsw-figure">
          <button type="button" className="fsw-print" aria-label="Change the picture" title="Change the picture" disabled={busy} onClick={() => setPicking(true)}>
            <img src={target.src} alt="" draggable={false} />
            {busy && <span className="fsw-sweep" aria-hidden="true" />}
          </button>
          <span className={`fsw-face${face ? '' : ' is-empty'}`} aria-hidden="true">
            {face ? <img src={face.src} alt="" draggable={false} /> : <UserRound size={34} strokeWidth={2} />}
            <span className="maker-chip maker-chip--round is-still fsw-swap"><ArrowRightLeft size={17} strokeWidth={2.6} /></span>
          </span>
        </div>
      ) : (
        <MakerSticker maker="faceswap" />
      )}
      {busy && <span className="maker-chip is-still fsw-busy" role="status"><span className="maker-spinner" aria-hidden="true" />Swapping faces…</span>}
    </>
  );
  // Until there is a face, a photo of yours is the one big button; then it's a quieter way to change it.
  const yours = (className: string) => (
    <label className={className}>
      <ImagePlus size={className === 'maker-go' ? 20 : 18} strokeWidth={2.3} aria-hidden="true" />
      {face ? 'Another photo' : 'Upload a photo'}
      <FileInput accept="image/*" label="Upload your face" disabled={busy} onFile={pickFile(setFace, 'Your photo')} />
    </label>
  );
  const selfie = (
    <label className="maker-more-btn maker-more-btn--camera">
      <Camera size={18} strokeWidth={2.3} aria-hidden="true" />
      Selfie
      <FileInput accept="image/*" capture="user" label="Take a selfie" disabled={busy} onFile={pickFile(setFace, 'Selfie')} />
    </label>
  );
  const change = (
    <button type="button" className="maker-more-btn" disabled={busy} onClick={() => setPicking(true)}>
      <LayoutTemplate size={18} strokeWidth={2.3} aria-hidden="true" />
      {target ? 'Other picture' : 'Pick a picture'}
    </button>
  );
  const faceRow = (
    <MakerPicks
      title="Or borrow one of these"
      shape="round"
      oneRow
      picks={samples}
      picked={face?.src ?? null}
      disabled={busy}
      onPick={(id) => { const sample = SAMPLE_FACES.find((f) => f.src === id); if (sample) setFace(sample); }}
    />
  );
  const offline = server === 'offline' && (
    <div className="fsw-offline" role="status">
      <CloudOff size={20} strokeWidth={2.2} aria-hidden="true" />
      <p>
        {/* The face swap server runs beside the dev server; anyone else gets a plain note. */}
        <b>{import.meta.env.DEV ? 'Face swap is offline' : "Face swap isn't available yet"}</b>
        {import.meta.env.DEV ? 'Start face_swap_server.py on this computer, then try again.' : "It's coming in a later version. Every other maker works as usual."}
      </p>
      <button type="button" className="fsw-retry" onClick={() => setCheck((n) => n + 1)}>
        <RefreshCw size={15} strokeWidth={2.5} aria-hidden="true" /> Retry
      </button>
    </div>
  );
  const settings = (
    <div className="maker-box fsw-settings">
      {targetFaces && targetFaces.length > 1 && (
        <div className="fsw-setting">
          <span className="maker-box-title">Swap</span>
          <div className="fsw-faces" role="radiogroup" aria-label="Faces to swap">
            <button type="button" role="radio" aria-checked={faces === 'all'} className={`fsw-all${faces === 'all' ? ' is-on' : ''}`} onClick={() => { setFaces('all'); changed(); }}>
              All {targetFaces.length}
            </button>
            {targetFaces.map((f) => (
              <button key={f.index} type="button" role="radio" aria-checked={faces === f.index} aria-label={`Face ${f.index + 1}`} className={`fsw-one${faces === f.index ? ' is-on' : ''}`} onClick={() => { setFaces(f.index); changed(); }}>
                <img src={f.thumb} alt="" />
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="fsw-setting">
        <span className="maker-box-title">Strength</span>
        <Slider label="Swap strength" min={0.5} max={1} step={0.05} value={strength} onChange={(v) => { setStrength(v); changed(); }} />
        <span className="maker-box-value">{Math.round(strength * 100)}%</span>
      </div>
    </div>
  );
  const header = <MakerHeader title="Face Swap" status="Pick a face and a picture" onBack={swapped ? onClose : onBack ?? onClose} />;
  const foot = (
    <div className="maker-foot">
      <div className="fsw-go">
        {swapped && <button type="button" className="fsw-cancel" disabled={busy} onClick={onClose}>Cancel</button>}
        <button type="button" className="maker-main" disabled={!ready} onClick={() => void swap()}>
          <ArrowRightLeft size={20} strokeWidth={2.4} aria-hidden="true" />
          {busy ? 'Swapping…' : 'Swap faces'}
        </button>
      </div>
      {(error || status) && <p className={`maker-note${error ? ' is-error' : ''}`} role={error ? 'alert' : undefined} aria-live={error ? undefined : 'polite'}>{error || status}</p>}
    </div>
  );
  const pictureSheet = picking && (
    <PickerSheet title="The picture" onClose={() => setPicking(false)}>
      <div className="maker-sheet-ways">
        <label className="maker-sheet-way">
          <ImagePlus size={26} strokeWidth={2.1} aria-hidden="true" />
          Upload a photo
          <FileInput accept="image/*" label="Upload a picture to swap into" onFile={pickFile(setTarget, 'Picture')} />
        </label>
        <button type="button" className="maker-sheet-way" onClick={() => { setPicking(false); openSheet('memes'); }}>
          <LayoutTemplate size={26} strokeWidth={2.1} aria-hidden="true" />
          Pick a meme
        </button>
      </div>
    </PickerSheet>
  );

  if (wide) {
    return (
      <section className="maker-page maker-page--work fsw" data-maker="faceswap" aria-label="Face swap">
        {header}
        <div className="maker-body">
          <div className="maker-stage fsw-stage">
            {picture}
            <button type="button" className="maker-chip fsw-change" disabled={busy} onClick={() => setPicking(true)}>
              <RefreshCw size={15} strokeWidth={2.6} aria-hidden="true" />
              {target ? 'Change' : 'Pick a picture'}
            </button>
          </div>
          <div className="maker-side maker-boxes">
            {offline}
            <div className="maker-box fsw-whose">
              <h2 className="maker-box-title">Whose face goes on it?</h2>
              {yours(`fsw-upload${face ? ' is-quiet' : ''}`)}
              {faceRow}
            </div>
            {settings}
          </div>
        </div>
        {foot}
        {pictureSheet}
      </section>
    );
  }

  return (
    <section className="maker-page fsw" data-maker="faceswap" aria-label="Face swap">
      {header}
      <div className="maker-body">
        {offline}
        <div className="maker-start">
          <div className="maker-start-in">
            {target ? <div className="maker-sticker fsw-pair">{picture}</div> : picture}
            <h2 className="maker-start-title">Whose face goes on it?</h2>
            {!face && <p className="maker-start-hint">A clear photo, looking at the camera</p>}
            {!face && yours('maker-go')}
            <div className="maker-more">
              {face ? yours('maker-more-btn') : selfie}
              {change}
            </div>
          </div>
        </div>
        {faceRow}
        {face && settings}
      </div>
      {foot}
      {pictureSheet}
    </section>
  );
}

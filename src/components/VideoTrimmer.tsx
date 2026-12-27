import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Pause, Play, X } from 'lucide-react';
import useEscape from './useEscape';
import type { MakerId } from './makers/MakerArt';
import './makers/makerColours.css';
import './videoTrimmer.css';

// The shortest a clip can be cut to, in seconds.
const SHORTEST = 0.5;
const time = (sec: number) => `${Math.floor(sec / 60)}:${(sec % 60).toFixed(1).padStart(4, '0')}`;

/** A clip on its way onto the meme: watch it, and keep only a part of it. Nothing is re-encoded: the layer remembers where it
    starts and ends. */
export default function VideoTrimmer({ videoUrl, trimStart = 0, trimEnd, maker = 'image', onApply, onClose }: {
  videoUrl: string;
  trimStart?: number;
  trimEnd?: number | null;
  maker?: MakerId;
  onApply: (trimStart: number, trimEnd: number) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(trimStart);
  const [end, setEnd] = useState(trimEnd || 0);
  const [now, setNow] = useState(trimStart);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useEscape(true, onClose);

  const loaded = () => {
    const length = videoRef.current?.duration ?? 0;
    if (!Number.isFinite(length) || length <= 0) return;
    setDuration(length);
    setEnd((e) => (e > start && e <= length ? e : length));
  };
  // (One already loaded, as a clip from the device is, has said so before anyone listened.)
  useEffect(() => {
    if ((videoRef.current?.readyState ?? 0) >= 1) loaded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // It plays from the start handle to the end one, round and round, as it will on the meme.
  const tick = () => {
    const v = videoRef.current;
    if (!v) return;
    if (!v.paused && end > start && v.currentTime >= end) v.currentTime = start;
    setNow(v.currentTime);
  };
  const seek = (t: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.pause();
    v.currentTime = t;
    setNow(t);
  };
  const toggle = () => {
    const v = videoRef.current;
    if (!v) return;
    if (!v.paused) { v.pause(); return; }
    if (v.currentTime < start || v.currentTime >= end - 0.05) v.currentTime = start;
    v.play().catch(() => {});
  };
  const least = Math.min(SHORTEST, duration);
  const cutStart = (t: number) => { const s = Math.max(0, Math.min(t, end - least)); setStart(s); seek(s); };
  const cutEnd = (t: number) => { const e = Math.min(duration, Math.max(t, start + least)); setEnd(e); seek(e); };

  // A hundred stops, so the last is the clip's very end.
  const step = duration ? duration / 100 : 0.1;
  const share = (t: number) => (duration > 0 ? Math.min(100, Math.max(0, (t / duration) * 100)) : 0);
  const marks = { '--from': `${share(start)}%`, '--to': `${duration ? share(end) : 100}%`, '--now': `${share(now)}%` } as CSSProperties;

  return (
    <div className="vtr" data-maker={maker} role="dialog" aria-modal="true" aria-label="Add a clip">
      <div className="vtr-dim" aria-hidden="true" onClick={onClose} />
      <div className="vtr-card">
        <header className="vtr-head">
          <h2>Add a clip</h2>
          <button type="button" className="vtr-close" aria-label="Close" onClick={onClose}><X size={19} strokeWidth={2.4} /></button>
        </header>
        <div className="vtr-screen">
          <video
            ref={videoRef}
            src={videoUrl}
            playsInline
            preload="auto"
            onLoadedMetadata={loaded}
            onDurationChange={loaded}
            onTimeUpdate={tick}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onError={() => setFailed(true)}
          />
          {failed
            ? <p className="vtr-failed" role="alert">This browser can’t play that clip. Try an MP4.</p>
            : <button type="button" className="vtr-play" aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}>{playing ? <Pause size={22} fill="currentColor" strokeWidth={0} /> : <Play size={22} fill="currentColor" strokeWidth={0} />}</button>}
        </div>
        <div className="vtr-cut" style={marks}>
          <div className="vtr-track" aria-hidden="true"><span className="vtr-kept" /><span className="vtr-now" /></div>
          <input type="range" className="ui-slider" aria-label="Where it starts" aria-valuetext={time(start)} min={0} max={duration || 1} step={step} value={start} disabled={!duration} onChange={(e) => cutStart(Number(e.target.value))} />
          <input type="range" className="ui-slider" aria-label="Where it ends" aria-valuetext={time(end)} min={0} max={duration || 1} step={step} value={end || duration || 1} disabled={!duration} onChange={(e) => cutEnd(Number(e.target.value))} />
        </div>
        <div className="vtr-times">
          <span>{time(start)}</span>
          <strong>{Math.max(0, end - start).toFixed(1)} s</strong>
          <span>{time(end)}</span>
        </div>
        <p className="vtr-note">It plays round and round on your meme, without its sound.</p>
        <div className="vtr-foot">
          <button type="button" className="vtr-cancel" onClick={onClose}>Cancel</button>
          <button type="button" className="vtr-go" disabled={failed || !duration} onClick={() => onApply(start, end)}>Add to meme</button>
        </div>
      </div>
    </div>
  );
}

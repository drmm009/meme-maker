import { useEffect, useRef, useState } from 'react';
import { useEditorStore } from '../../store/useVideoEditorStore';
import { canRecordVoice, startVoiceRecording } from '../../utils/voiceRecorder';
import { addSound } from './addToTimeline';
import { togglePlayback } from './usePlaybackLoop';
import { formatClock } from './timeline/timelineMath';

// Voiceover: recording plays the video from the playhead so you can talk over it; stopping (or the
// video ending) drops the recording on the timeline where it started.
export default function VoicePanel() {
  const [state, setState] = useState<'idle' | 'starting' | 'recording'>('idle')
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<Awaited<ReturnType<typeof startVoiceRecording>> | null>(null);
  const startMsRef = useRef(0);

  const finish = async () => {
    const rec = recRef.current;
    if (!rec) return;
    recRef.current = null;
    const st = useEditorStore.getState();
    if (st.isPlaying) st.setIsPlaying(false);
    const { blob, type, durationMs } = await rec.stop();
    setState('idle');
    if (!blob.size || durationMs < 300) return;
    const count = useEditorStore.getState().items.filter((i) => i.type === 'audio' && i.isVoiceover).length;
    addSound({
      type: 'audio', url: URL.createObjectURL(blob), name: `Voiceover ${count + 1}`, icon: '🎙️',
      durationMs, startMs: startMsRef.current, mimeType: type, isVoiceover: true,
    });
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  const start = async () => {
    setError(null);
    if (!canRecordVoice()) { setError('This browser can’t record audio.'); return; }
    setState('starting');
    try {
      recRef.current = await startVoiceRecording();
      if (!useEditorStore.getState().isPlaying) togglePlayback();
      startMsRef.current = useEditorStore.getState().playhead;
      setElapsed(0);
      setState('recording');
    } catch (e) {
      setState('idle');
      setError((e as Error)?.name === 'NotAllowedError'
        ? 'Microphone access is blocked. Allow it in your browser settings to record.'
        : 'Couldn’t start the microphone.');
    }
  };

  // Count up while recording, and stop when playback stops (paused, or the video ended).
  useEffect(() => {
    if (state !== 'recording') return undefined;
    const t0 = performance.now();
    const timer = setInterval(() => setElapsed(performance.now() - t0), 250);
    const unsub = useEditorStore.subscribe((s: { isPlaying: boolean }, p: { isPlaying: boolean }) => { if (p.isPlaying && !s.isPlaying) finishRef.current(); });
    return () => { clearInterval(timer); unsub(); };
  }, [state]);
  // Closing the panel keeps what was recorded.
  useEffect(() => () => { finishRef.current(); }, []);

  const recording = state === 'recording';
  return (
    <div className="vt-voice">
      <button
        type="button"
        className={`vt-rec-btn${recording ? ' is-recording' : ''}`}
        onClick={recording ? finish : start}
        disabled={state === 'starting'}
        aria-label={recording ? 'Stop recording' : 'Start recording'}
      >
        <span />
      </button>
      <div className="vt-voice-text">
        <strong>{recording ? `Recording ${formatClock(elapsed)}` : 'Record a voiceover'}</strong>
        <span>{error || (recording ? 'Tap to stop. It lands where you started.' : 'The video plays from the playhead so you can talk over it.')}</span>
      </div>
    </div>
  );
}

// Main-thread side of the Whisper worker. One worker is reused while it lives; cancel() terminates
// it (the next call starts a fresh one, with the model still cached by the browser).

// A recognised word, with its start and end in seconds (end may be missing).
export interface HeardWord {
  text: string;
  start: number;
  end?: number;
}

export interface TranscribeProgress {
  phase: 'download' | 'transcribe';
  progress: number;
}

export interface Transcript {
  words: HeardWord[];
  text: string;
}

// The worker's replies (workers/whisper.worker.ts).
type WorkerReply =
  | ({ type: 'progress'; id: number } & TranscribeProgress)
  | ({ type: 'result'; id: number } & Transcript)
  | { type: 'error'; id: number; message: string };

interface Job {
  resolve: (t: Transcript) => void;
  reject: (e: Error) => void;
  onProgress?: (p: TranscribeProgress) => void;
}

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, Job>();

const failAll = (message: string) => {
  for (const { reject } of pending.values()) reject(new Error(message));
  pending.clear();
};

const getWorker = () => {
  if (worker) return worker;
  worker = new Worker(new URL('../workers/whisper.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
    const job = pending.get(data.id);
    if (!job) return;
    if (data.type === 'progress') job.onProgress?.(data);
    else if (data.type === 'result') { pending.delete(data.id); job.resolve(data); }
    else if (data.type === 'error') { pending.delete(data.id); job.reject(new Error(data.message)); }
  };
  worker.onerror = (e) => {
    failAll(e.message || 'Speech recognition failed to start');
    worker = null;
  };
  return worker;
};

export class TranscribeCancelledError extends Error {
  constructor() { super('Cancelled'); this.name = 'TranscribeCancelledError'; }
}

// audio: 16 kHz mono samples. Resolves to the words heard, with times in seconds.
export const transcribe = (audio: Float32Array, onProgress?: (p: TranscribeProgress) => void) => new Promise<Transcript>((resolve, reject) => {
  const id = nextId++;
  pending.set(id, { resolve, reject, onProgress });
  getWorker().postMessage({ type: 'transcribe', id, audio }, [audio.buffer]);
});

export const cancelTranscription = () => {
  if (!worker) return;
  worker.terminate();
  worker = null;
  for (const { reject } of pending.values()) reject(new TranscribeCancelledError());
  pending.clear();
};

import type { RefObject } from 'react';
import { useMemeEditorStoreApi } from '../store/useMemeEditorStore';
import { applyMemeStyle } from '../memeStyles';
import type { MemeStyleId, StyleDoc } from '../memeStyles';

type Setter = (value: unknown) => void;
type DocState = StyleDoc & {
  setCaptions: Setter;
  setCanvasHeader: Setter;
  setCanvasFooter: Setter;
  setDemotivational: Setter;
  setMemeStyle: Setter;
  pushHistory: () => void;
};

// The Meme style sheet's one action: lay the meme out in a style (editor/memeStyles), each pick one
// undo step. The canvas's width sizes the bands to their caption.
export function useMemeStyleActions({ canvasRef }: { canvasRef: RefObject<(HTMLCanvasElement & { imageArea?: { w: number } }) | null> }) {
  const docApi = useMemeEditorStoreApi() as unknown as { getState: () => DocState };

  const handleApplyMemeStyle = (id: MemeStyleId, color: string) => {
    const s = docApi.getState() as DocState;
    const canvasW = canvasRef.current?.imageArea?.w || canvasRef.current?.width || 1080;
    const next = applyMemeStyle(s, id, color, canvasW);
    s.setCaptions(next.captions);
    s.setCanvasHeader(next.canvasHeader);
    s.setCanvasFooter(next.canvasFooter);
    s.setDemotivational(next.demotivational);
    s.setMemeStyle(next.memeStyle);
    s.pushHistory();
  };

  return { handleApplyMemeStyle };
}

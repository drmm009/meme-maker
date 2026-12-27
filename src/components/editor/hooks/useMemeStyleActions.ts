import type { RefObject } from 'react';
import { useMemeEditorStoreApi } from '../store/useMemeEditorStore';
import { reshape } from '../store/reshape';
import { applyMemeStyle } from '../memeStyles';
import type { MemeStyleId } from '../memeStyles';

// The Meme style sheet's one action: lay the meme out in a style (editor/memeStyles), each pick one
// undo step. The canvas's width sizes the bands to their caption.
export function useMemeStyleActions({ canvasRef }: { canvasRef: RefObject<(HTMLCanvasElement & { imageArea?: { w: number } }) | null> }) {
  const docApi = useMemeEditorStoreApi();

  const handleApplyMemeStyle = (id: MemeStyleId, color: string) => {
    const s = docApi.getState();
    const canvasW = canvasRef.current?.imageArea?.w || canvasRef.current?.width || 1080;
    const next = applyMemeStyle(s, id, color, canvasW);
    // (The rest of the meme stays with its picture, which a frame or bars may move.)
    reshape(docApi, () => {
      s.setCaptions(next.captions);
      s.setCanvasHeader(next.canvasHeader);
      s.setCanvasFooter(next.canvasFooter);
      s.setDemotivational(next.demotivational);
      s.setMemeStyle(next.memeStyle);
    });
    s.pushHistory();
  };

  return { handleApplyMemeStyle };
}

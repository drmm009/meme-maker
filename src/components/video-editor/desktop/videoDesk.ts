// What's open in the desktop video editor: the rail's panel, and which of the settings' sections are unfolded.
import { create } from 'zustand';

export type VideoTool = 'media' | 'clips' | 'templates' | 'text' | 'stickers' | 'emoji' | 'sounds' | 'voice' | 'captions';

interface VideoDeskState {
  tool: VideoTool | null;
  // By section id; one not here is as it starts (VideoSection's `shut`).
  sections: Record<string, boolean>;
}

export const useVideoDesk = create<VideoDeskState>(() => ({ tool: 'media', sections: {} }));

export const setVideoTool = (tool: VideoTool | null): void => useVideoDesk.setState({ tool });

export const setVideoSection = (id: string, open: boolean): void => useVideoDesk.setState((s) => ({ sections: { ...s.sections, [id]: open } }));

// Unfolds a section and brings it into view (a photo's Crop button).
export const showVideoSection = (id: string): void => {
  setVideoSection(id, true);
  requestAnimationFrame(() => {
    document.querySelector(`.de-inspector [data-desk-section="${id}"]`)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  });
};

// Where each of the phone's add tools is on a desktop: what the canvas's start card, the timeline and a pasted
// link ask for.
export const TOOL_FOR: Record<string, VideoTool> = {
  link: 'media', clips: 'clips', templates: 'templates', sounds: 'sounds', stickers: 'stickers', emoji: 'emoji', gifs: 'stickers',
  video: 'media', image: 'media', sticker: 'stickers', audio: 'sounds',
};

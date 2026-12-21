// The builders (the layout builder, the image editor, the video editor) stay mounted once opened,
// hidden while another page shows, so their layers and edits are kept. Each has a session key:
// opening it afresh (a new template) bumps the key, which starts it over.
import { useCallback, useEffect, useState } from 'react';
import { BUILDER_VIEWS, type View } from './views';

export type Builder = 'custom-builder' | 'editor' | 'video-editor';

const ZERO: Record<Builder, number> = { 'custom-builder': 0, editor: 0, 'video-editor': 0 };

export function useEditorSessions(view: View, openedOnEditor: boolean) {
  const [opened, setOpened] = useState<Record<Builder, boolean>>({ 'custom-builder': false, editor: openedOnEditor, 'video-editor': false });
  const [keys, setKeys] = useState(ZERO);
  // The last builder page, which the site nav's Builder link resumes.
  const [lastBuilder, setLastBuilder] = useState<Builder>('custom-builder');

  const open = useCallback((builder: Builder) => setOpened((o) => (o[builder] ? o : { ...o, [builder]: true })), []);
  // Starts a builder over (a new template, or after it crashed).
  const restart = useCallback((builder: Builder) => setKeys((k) => ({ ...k, [builder]: k[builder] + 1 })), []);

  useEffect(() => {
    if (!BUILDER_VIEWS.includes(view)) return undefined;
    const builder = view as Builder;
    setLastBuilder(builder);
    open(builder);
    // After the page shows, so a canvas measures its real size.
    const timer = setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
    return () => clearTimeout(timer);
  }, [view, open]);

  return { opened, keys, open, restart, lastBuilder, setLastBuilder };
}

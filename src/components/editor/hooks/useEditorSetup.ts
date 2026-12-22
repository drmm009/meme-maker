import { useEffect } from 'react';
import { fetchOpenSourceMemes } from '../../../services/memeService';
import { isSocialCardCaption } from '../memeEditorUtils';
import { useMemeEditorStore, type EditorTemplate } from '../store/useMemeEditorStore';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { ensureFontLoaded } from './useCustomFonts';

// Editor start-up: load the template (a social-card template starts with its card selected; the
// card's Details form is already open, see buildInitialUi), start on the Text tab, and fetch the
// online template list for the image-layer picker.
export function useEditorSetup(template: EditorTemplate | null | undefined) {
  const setActiveTemplate = useMemeEditorStore((s) => s.setActiveTemplate);
  const activeLayerId = useMemeEditorStore((s) => s.activeLayerId);
  const setActiveLayerId = useMemeEditorStore((s) => s.setActiveLayerId);
  const setActiveTab = useEditorUiStore((s) => s.setActiveTab);
  const setOpenSourceTemplates = useEditorUiStore((s) => s.setOpenSourceTemplates);
  const setLastUsedSettingButton = useEditorUiStore((s) => s.setLastUsedSettingButton);
  const mode = useEditorUiStore((s) => s.mode);

  useEffect(() => {
    setActiveTemplate(template);
    const socialCap = template?.defaultCaptions?.find((c) => isSocialCardCaption(c));
    if (socialCap && mode !== 'social') {
      setActiveLayerId(socialCap.id ?? null);
    } else if (!socialCap) {
      setActiveLayerId(null);
    }
    setActiveTab('text');
    // A canvas doesn't make the page download a web font, so the fonts the template's captions
    // start in (Montserrat, Permanent Marker…) are asked for here and the meme redrawn once they
    // arrive, instead of showing a fallback until the next edit.
    new Set((template?.defaultCaptions || []).map((c) => c.fontFamily).filter((f): f is string => Boolean(f))).forEach((f) => ensureFontLoaded(f));
    // The mode only matters as the session opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template, setActiveTemplate, setActiveLayerId, setActiveTab]);

  useEffect(() => {
    let isMounted = true;
    fetchOpenSourceMemes().then((data) => {
      if (isMounted && Array.isArray(data) && data.length > 0) {
        setOpenSourceTemplates(data);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [setOpenSourceTemplates]);

  // Ensure Text tab is active by default when user reaches editor and no layer is auto-selected
  useEffect(() => {
    setActiveLayerId(null);
    setActiveTab('text');
  }, [setActiveLayerId, setActiveTab]);

  // Reset tweet toolbar submenus on active layer change
  useEffect(() => {
    setLastUsedSettingButton(null);
  }, [activeLayerId, setLastUsedSettingButton]);
}

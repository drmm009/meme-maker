import React, { useState, useEffect, useRef, useCallback, Suspense, lazy } from 'react';
import TemplateDiscovery from './components/TemplateDiscovery';
import ErrorBoundary from './components/ErrorBoundary';

// Code-split heavy views and editors so the initial bundle stays lean.
const CustomLayoutBuilder = lazy(() => import('./components/CustomLayoutBuilder'));
import CreatorSheet from './components/CreatorSheet';
import TemplatePreviewSheet from './components/TemplatePreviewSheet';
import useSecretTaps from './components/useSecretTaps';
import PageLoader from './components/pages/PageLoader';
import BrandLogo from './components/brand/BrandLogo';
import EditorLoader from './components/brand/EditorLoader';
const VideoLayoutBuilder = lazy(() => import('./components/video-editor/VideoLayoutBuilder'));
const MyGallery = lazy(() => import('./components/MyGallery'));
const AccountSheet = lazy(() => import('./components/AccountSheet'));
const CreditsModal = lazy(() => import('./components/CreditsModal'));
const MakerSheet = lazy(() => import('./components/MakerSheet'));
const MemeEditor = lazy(() => import('./components/MemeEditor'));
const VideoEditor = lazy(() => import('./components/video-editor/VideoEditor'));
const NotificationsModal = lazy(() => import('./components/NotificationsModal'));
const MemeIdeas = lazy(() => import('./components/MemeIdeas'));
const AiCaptionModal = lazy(() => import('./components/AiCaptionModal'));
const ExploreView = lazy(() => import('./components/ExploreView'));
const GifMaker = lazy(() => import('./components/gif-maker/GifMaker'));
// The templates admin (memelime.com/#admin, or Account > Add templates), for admins only.
const AdminPage = lazy(() => import('./components/admin/AdminPage'));
const ADMIN_LINK = '#admin';
import { MEME_TEMPLATES } from './data/templates';
import { makerOfLink, makerTemplate, linkOfTemplate } from './components/editor/makers';
import { INITIAL_NOTIFICATIONS, withReadMarks } from './data/notifications';
import { idbPutMeme, idbGetAllMemes, idbGetMeme, idbDeleteMeme, dataURLToBlob, createThumbnail, toMetadata, repairStickerThumbnails } from './utils/galleryStore';
import { keepSaves } from './utils/keepSaves';
import { galleryRecord } from './model/galleryRecord';
import { deleteSavedVideo, getSavedVideoFile, listSavedVideos } from './utils/videoDraftStore';
import { FolderHeart, User, Sun, Moon, Bell, Plus, Lightbulb, Compass, Home } from 'lucide-react';
// The slim motion build: `m` components, their DOM animation features loaded after Home shows
// (motionFeatures.ts; the full `motion` used by pages that load later still works inside LazyMotion).
import { LazyMotion, m as motion, AnimatePresence } from 'framer-motion';
import { GIF_MAKER_LINK } from './components/gif-maker/gifPlan';
import { recordTemplateEvent } from './services/backend/catalog';
import { startAuth } from './services/backend/auth';
import { getSyncStatus, noteStudioDeleted, onStudioPulled, requestStudioSync, resetStudioSync, syncStudio } from './services/backend/studioSync';
import { requestFavoritesSync, resetFavoritesSync, syncFavorites } from './services/backend/favoritesSync';
import { onFavoritesEdited } from './utils/favorites';
import { useLocalProfile } from './utils/localProfile';
import './App.css';
import SiteNav from './components/SiteNav';

const loadMotionFeatures = () => import('./motionFeatures').then((m) => m.default);

function App() {
  // Opened on a maker's link (#/stickers…, a shared link or a home-screen shortcut): start in that
  // maker, with Home a step back.
  const [linkedTemplate] = useState(() => {
    const maker = makerOfLink(window.location.hash);
    return maker ? makerTemplate(maker, MEME_TEMPLATES) : null;
  });
  // The GIF maker's link (#/gif) opens on it too.
  const [currentView, setCurrentView] = useState(linkedTemplate ? 'editor' : window.location.hash === GIF_MAKER_LINK ? 'gif' : window.location.hash === ADMIN_LINK ? 'admin' : 'templates'); // 'templates' | 'custom-builder' | 'editor' | 'video-editor' | 'gallery' | 'gif'
  const [builderMode, setBuilderMode] = useState('image');
  // Which section Choose Canvas Layout opens on ('image' or 'video'); the Creator sheet picks it.
  const [canvasKind, setCanvasKind] = useState('image');
  const [creatorSheetOpen, setCreatorSheetOpen] = useState(false);
  // The template picked on Home or Explore, shown in its preview sheet before the editor opens, with
  // the page's templates (for the sheet's similar row).
  const [preview, setPreview] = useState(null);
  const [exploreCategory, setExploreCategory] = useState('all'); // 'image' | 'video'
  const [selectedTemplate, setSelectedTemplate] = useState(linkedTemplate || MEME_TEMPLATES[0]);

  // Dynamic world-class theme system (Dark default with sunset-orange palette)
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('meme_studio_theme') || 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    try {
      document.documentElement.setAttribute('data-theme', theme);
      document.documentElement.setAttribute('data-palette', 'sunset-orange');
      if (document.body) {
        document.body.setAttribute('data-theme', theme);
        document.body.setAttribute('data-palette', 'sunset-orange');
      }
      localStorage.setItem('meme_studio_theme', theme);
    } catch (e) {
      console.error('Failed to set theme', e);
    }
  }, [theme]);

  // What is at the top of the screen, for Safari's status bar (App.css's .top-edge): the header, the
  // glow on a phone page that hides it, or an editor's own top bar.
  const HEADERLESS_ON_PHONE = ['explore', 'social', 'gallery', 'custom-builder'];
  const topEdge = ['editor', 'video-editor', 'gif', 'admin'].includes(currentView)
    ? 'editor'
    : HEADERLESS_ON_PHONE.includes(currentView) ? 'bare' : 'header';
  const topEdgeRef = useRef(null);

  // <meta name="theme-color"> follows the strip's colour (older iPhones and Chrome on Android tint their
  // bars with it), on each page and theme, and when the window crosses the phone width.
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const edge = topEdgeRef.current;
    if (!meta || !edge) return undefined;
    const sync = () => {
      const strip = getComputedStyle(edge);
      // A hidden strip (the header is showing) still carries the header's colour.
      meta.setAttribute('content', strip.backgroundColor);
    };
    sync();
    const wide = window.matchMedia?.('(width <= 900px)');
    wide?.addEventListener?.('change', sync);
    return () => wide?.removeEventListener?.('change', sync);
  }, [theme, topEdge]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  // Remembers the last builder page so the Builder nav button resumes it
  const [lastBuilderView, setLastBuilderView] = useState('custom-builder');

  // Custom Builder persisted state (retains step 2, slot images & framing when navigating back)
  const [customBuilderState, setCustomBuilderState] = useState(null);

  // Modals state
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  // A sign-in problem to show in the sheet (Google's round trip came back with an error).
  const [accountNotice, setAccountNotice] = useState('');

  // Accounts (services/backend/auth): pick up a sign-in coming back from Google, or a session kept on
  // this device. Coming back signed in, or with a problem, opens the sign-in sheet to show it.
  useEffect(() => {
    let live = true;
    startAuth().then(({ justSignedIn, error }) => {
      if (!live) return;
      if (error) setAccountNotice(error);
      if (justSignedIn || error) setAccountModalOpen(true);
    });
    return () => {
      live = false;
    };
  }, []);
  const [creditsOpen, setCreditsOpen] = useState(false);
  // Meet the maker: null, or how it was opened (found by the slice's secret taps, or not).
  const [maker, setMaker] = useState(null);
  const makerSecret = useSecretTaps(useCallback(() => setMaker({ found: true }), []));
  const [notificationsModalOpen, setNotificationsModalOpen] = useState(false);
  const [aiGeneratorModalOpen, setAiGeneratorModalOpen] = useState(false);

  // Notifications state with persistence
  const [notifications, setNotifications] = useState(() => {
    try {
      const saved = localStorage.getItem('meme_studio_notifications');
      if (saved) return withReadMarks(JSON.parse(saved));
    } catch {}
    return INITIAL_NOTIFICATIONS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('meme_studio_notifications', JSON.stringify(notifications));
    } catch {}
  }, [notifications]);

  const unreadNotifsCount = notifications.filter((n) => !n.read).length;

  const handleMarkAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  // The view the editor was opened from, for its Back button.
  const editorFrom = useRef(null);
  const lastView = useRef(currentView);
  useEffect(() => {
    if (currentView === lastView.current) return;
    if (currentView === 'editor') editorFrom.current = lastView.current;
    lastView.current = currentView;
  }, [currentView]);

  // Mobile & Android gesture / hardware back-button history navigation
  useEffect(() => {
    if (!window.history.state?.view) {
      // Keep the rest of the address (a sign-in coming back from Google carries its code in it).
      window.history.replaceState({ view: 'templates' }, '', window.location.pathname + window.location.search + window.location.hash);
    }

    const handlePopState = (event) => {
      if (preview) {
        setPreview(null);
        return;
      }
      if (notificationsModalOpen) {
        setNotificationsModalOpen(false);
        return;
      }
      if (aiGeneratorModalOpen) {
        setAiGeneratorModalOpen(false);
        return;
      }
      if (accountModalOpen) {
        setAccountModalOpen(false);
        return;
      }
      const targetView = event.state?.view || 'templates';
      setCurrentView(targetView);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [accountModalOpen, notificationsModalOpen, aiGeneratorModalOpen, preview]);

  // Each view is a history entry, so Back returns to the one before. A focused maker's entry carries
  // its link (#/stickers…, editor/makers.ts), which opens it again when reloaded or shared.
  useEffect(() => {
    const url = window.location.pathname + window.location.search + (currentView === 'editor' ? linkOfTemplate(selectedTemplate) : currentView === 'gif' ? GIF_MAKER_LINK : currentView === 'admin' ? ADMIN_LINK : '');
    if (window.history.state?.view !== currentView) {
      window.history.pushState({ view: currentView }, '', url);
    } else if (window.location.pathname + window.location.search + window.location.hash !== url) {
      window.history.replaceState(window.history.state, '', url);
    }
  }, [currentView, selectedTemplate]);

  // The preview sheet is a history entry of its own, so Back closes it rather than leaving the page.
  const previewOpen = Boolean(preview);
  useEffect(() => {
    if (previewOpen && window.history.state?.modal !== 'preview') {
      window.history.pushState({ modal: 'preview', view: currentView }, '', window.location.pathname + window.location.search);
    }
  }, [previewOpen, currentView]);

  useEffect(() => {
    if (accountModalOpen && window.history.state?.modal !== 'account') {
      window.history.pushState({ modal: 'account', view: currentView }, '', window.location.pathname + window.location.search);
    }
  }, [accountModalOpen, currentView]);

  // Saved Memes (IndexedDB for bytes + small metadata in state; avoids localStorage quota crashes)
  const [savedMemes, setSavedMemes] = useState([]);
  // The list as it is now, for code that runs after an await (handleSaveToGallery's names).
  const savedMemesRef = useRef(savedMemes);
  savedMemesRef.current = savedMemes;
  // Videos saved to My Studio from the video editor (their own database; see videoDraftStore).
  const [savedVideos, setSavedVideos] = useState([]);
  useEffect(() => {
    let alive = true;
    listSavedVideos().then((list) => { if (alive) setSavedVideos(list); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  // Gemini keys were once typed in by users and kept in this browser; captions now come from the
  // app (a backend later), so a key left behind is removed.
  useEffect(() => {
    try { localStorage.removeItem('gemini_api_key'); } catch { /* storage blocked */ }
  }, []);
  const [galleryReady, setGalleryReady] = useState(false);
  // After a backup is restored (My Studio's Backup sheet): list everything saved again.
  const reloadStudio = React.useCallback(() => {
    idbGetAllMemes().then((records) => setSavedMemes(records.map(toMetadata))).catch(() => {});
    listSavedVideos().then(setSavedVideos).catch(() => {});
  }, []);
  const fullUrlCache = React.useRef(new Map());

  // Cloud backup (services/backend/studioSync): while signed in to an account, memes, stickers and
  // GIFs (and starred templates, favoritesSync) sync with it: now, when the app comes back to the screen or online (at most once a minute),
  // and after each save or delete (handleSaveToGallery, handleDeleteMeme). Saves that arrive from
  // the account are listed again. Signing out forgets the account's state; saves here stay.
  const signedInAccount = useLocalProfile()?.account === true;
  useEffect(() => {
    if (!signedInAccount) {
      resetStudioSync();
      resetFavoritesSync();
      return undefined;
    }
    syncStudio().catch(() => {});
    // Starred templates too (services/backend/favoritesSync): now, after each star, and with backup.
    syncFavorites().catch(() => {});
    const offStars = onFavoritesEdited(() => requestFavoritesSync());
    const offPulled = onStudioPulled(reloadStudio);
    const nudge = () => {
      if (document.visibilityState !== 'visible') return;
      const last = getSyncStatus().lastSynced;
      if (!last || Date.now() - last > 60000) {
        requestStudioSync(0);
        requestFavoritesSync(0);
      }
    };
    window.addEventListener('online', nudge);
    document.addEventListener('visibilitychange', nudge);
    return () => {
      offPulled();
      offStars();
      window.removeEventListener('online', nudge);
      document.removeEventListener('visibilitychange', nudge);
    };
  }, [signedInAccount, reloadStudio]);

  // Cleanup object URLs on unmount/pagehide to prevent mobile Safari memory leaks
  useEffect(() => {
    const cleanupUrls = () => {
      fullUrlCache.current.forEach((url) => {
        try { URL.revokeObjectURL(url); } catch { /* ignore */ }
      });
      fullUrlCache.current.clear();
    };
    window.addEventListener('pagehide', cleanupUrls);
    return () => {
      window.removeEventListener('pagehide', cleanupUrls);
      cleanupUrls();
    };
  }, []);

  // One-time load + migration from legacy localStorage key
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const records = await idbGetAllMemes();
        if (!cancelled && records.length > 0) {
          setSavedMemes(records.map(toMetadata));
          // Stickers saved with a JPEG thumbnail (black where see-through) get a PNG one, once.
          repairStickerThumbnails(records).then((fixed) => {
            if (cancelled || !fixed.length) return;
            const byId = new Map(fixed.map((r) => [r.id, r.thumbnailUrl]));
            setSavedMemes((cur) => cur.map((m) => (byId.has(m.id) ? { ...m, thumbnailUrl: byId.get(m.id), imageUrl: byId.get(m.id) } : m)));
          }).catch(() => {});
        } else {
          // Migrate legacy localStorage gallery (full dataURLs) into IDB once, then free the key
          try {
            const stored = localStorage.getItem('meme_creator_saved');
            const legacy = stored ? JSON.parse(stored) : [];
            if (Array.isArray(legacy) && legacy.length > 0) {
              const migrated = [];
              for (const m of legacy.slice(0, 100)) {
                try {
                  const id = m.id || `meme-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
                  const imageUrl = m.imageUrl || m.thumbnailUrl || '';
                  const thumbnailUrl = imageUrl.startsWith('data:image')
                    ? await createThumbnail(imageUrl, 320, m.kind === 'sticker' ? 'image/png' : 'image/jpeg')
                    : imageUrl;
                  const record = galleryRecord(m, {
                    id,
                    name: m.name || 'My Meme',
                    createdAt: m.createdAt || new Date().toISOString(),
                    thumbnailUrl,
                    imageBlob: imageUrl.startsWith('data:image') ? dataURLToBlob(imageUrl) : null,
                  });
                  await idbPutMeme(record);
                  migrated.push(toMetadata(record));
                } catch { /* skip corrupt entry */ }
              }
              if (!cancelled) setSavedMemes(migrated);
            }
          } catch { /* ignore */ }
          try {
            localStorage.removeItem('meme_creator_saved');
          } catch { /* ignore */ }
        }
      } catch (e) {
        console.error('Failed to load gallery from IndexedDB', e);
      } finally {
        if (!cancelled) setGalleryReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-scroll window to top on view or template changes and lock scroll in editor modes
  useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;

    const isEditorView = currentView === 'editor' || currentView === 'video-editor' || currentView === 'gif' || currentView === 'admin';
    if (isEditorView) {
      document.body.classList.add('editor-view-locked');
      document.documentElement.classList.add('editor-view-locked');
    } else {
      document.body.classList.remove('editor-view-locked');
      document.documentElement.classList.remove('editor-view-locked');
    }

    return () => {
      document.body.classList.remove('editor-view-locked');
      document.documentElement.classList.remove('editor-view-locked');
    };
  }, [currentView, selectedTemplate]);

  // Prevent background scrolling whenever any modal is open across the entire app
  useEffect(() => {
    const updateScrollLock = () => {
      const hasModal = document.querySelector('.modal-backdrop') !== null;
      if (hasModal) {
        document.body.classList.add('modal-open');
        document.documentElement.classList.add('modal-open');
        document.body.style.overflow = 'hidden';
      } else {
        document.body.classList.remove('modal-open');
        document.documentElement.classList.remove('modal-open');
        document.body.style.overflow = '';
      }
    };

    updateScrollLock();

    const observer = new MutationObserver(updateScrollLock);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      document.body.classList.remove('modal-open');
      document.documentElement.classList.remove('modal-open');
      document.body.style.overflow = '';
    };
  }, []);

  // Persistent session states for builders so layers & edits are never lost
  const [hasOpenedEditor, setHasOpenedEditor] = useState(Boolean(linkedTemplate));
  const [hasOpenedVideoEditor, setHasOpenedVideoEditor] = useState(false);
  const [hasOpenedCustomBuilder, setHasOpenedCustomBuilder] = useState(false);
  const [editorSessionKey, setEditorSessionKey] = useState(0);
  const [videoSessionKey, setVideoSessionKey] = useState(0);
  const [customBuilderKey, setCustomBuilderKey] = useState(0);

  // Track the last builder-related view and ensure builders are initialized
  useEffect(() => {
    if (currentView === 'custom-builder' || currentView === 'editor' || currentView === 'video-editor') {
      setLastBuilderView(currentView);
      if (currentView === 'editor') setHasOpenedEditor(true);
      if (currentView === 'video-editor') setHasOpenedVideoEditor(true);
      if (currentView === 'custom-builder') setHasOpenedCustomBuilder(true);

      // Trigger resize event after DOM display update so canvas syncs dimensions accurately
      const timer = setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [currentView]);

  // Handlers
  const handleSelectTemplate = (template) => {
    setSelectedTemplate(template);
    recordTemplateEvent(template?.id, 'open');
    if (template.type === 'video') {
      setVideoSessionKey((k) => k + 1);
      setHasOpenedVideoEditor(true);
      setCurrentView('video-editor');
    } else {
      setEditorSessionKey((k) => k + 1);
      setHasOpenedEditor(true);
      setCurrentView('editor');
    }
  };

  // A template card's tap on Home or Explore: its preview sheet.
  const handlePreviewTemplate = (template, templates = []) => setPreview({ template, templates });

  // The preview sheet closed from itself: its history entry goes too.
  const closePreview = () => {
    setPreview(null);
    if (window.history.state?.modal === 'preview') window.history.back();
  };

  // The preview sheet's Edit or a maker: the editor, the sheet's history entry becoming the page's
  // again, so Back from the editor returns to the page.
  const openFromPreview = (template) => {
    setPreview(null);
    if (window.history.state?.modal === 'preview') window.history.replaceState({ view: currentView }, '', window.location.pathname + window.location.search);
    handleSelectTemplate(template);
  };

  // A maker's link typed into the address bar while the app is open (#/stickers, #/gif…) opens
  // that maker, as it does on a fresh load. Only for a new entry: the app's own history entries
  // carry a state, and Back and Forward through them are handled by popstate above.
  const selectTemplateRef = useRef(handleSelectTemplate);
  selectTemplateRef.current = handleSelectTemplate;
  useEffect(() => {
    const onHashChange = () => {
      if (window.history.state?.view) return;
      const hash = window.location.hash;
      if (hash === GIF_MAKER_LINK) {
        setCurrentView('gif');
        return;
      }
      if (hash === ADMIN_LINK) {
        setCurrentView('admin');
        return;
      }
      const maker = makerOfLink(hash);
      const template = maker ? makerTemplate(maker, MEME_TEMPLATES) : null;
      if (template) selectTemplateRef.current(template);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleCreateCustom = (mode) => {
    if (mode === 'video') {
      // Video goes straight to an empty video editor (no layout page first): a blank custom template
      // opens it with nothing on the timeline.
      setBuilderMode('video');
      handleSelectTemplate({ id: `custom-video-${Date.now()}`, name: 'New video', type: 'video', category: 'custom', width: 1080, height: 1080, aspectRatio: 1, defaultCaptions: [] });
      return;
    }
    setBuilderMode(mode);
    setCanvasKind('image');
    setCustomBuilderKey((k) => k + 1);
    setCustomBuilderState(null);
    setHasOpenedCustomBuilder(true);
    setLastBuilderView('custom-builder');
    setCurrentView('custom-builder');
  };

  // The Creator sheet's pick: Choose Canvas Layout, opened afresh on that kind's section.
  const openCanvas = (kind) => {
    setCreatorSheetOpen(false);
    setBuilderMode('image');
    setCanvasKind(kind);
    setCustomBuilderKey((k) => k + 1);
    setCurrentView('custom-builder');
  };

  // The Creator sheet's makers, as Home's maker cards open them: the GIF maker's own page, or the
  // editor on that maker's starting template (editor/makers).
  const openMaker = (maker) => {
    setCreatorSheetOpen(false);
    if (maker === 'gif') {
      setCurrentView('gif');
      return;
    }
    const template = makerTemplate(maker === 'stickers' ? 'sticker' : maker, MEME_TEMPLATES);
    if (template) handleSelectTemplate(template);
  };

  const handleCustomLayoutComplete = (customTemplate) => {
    setSelectedTemplate(customTemplate);
    if (builderMode === 'video' || customTemplate?.type === 'video') {
      setVideoSessionKey((k) => k + 1);
      setHasOpenedVideoEditor(true);
      setCurrentView('video-editor');
    } else {
      setEditorSessionKey((k) => k + 1);
      setHasOpenedEditor(true);
      setCurrentView('editor');
    }
  };

  const handleOpenAiGenerator = () => {
    setAiGeneratorModalOpen(true);
  };

  const handleApplyAiGeneratedMeme = (captionText) => {
    setAiGeneratorModalOpen(false);
    const baseTemplate = selectedTemplate || MEME_TEMPLATES[0];
    setSelectedTemplate({
      ...baseTemplate,
      defaultCaptions: [
        {
          text: captionText,
          x: 0.5,
          y: 0.15,
          color: '#ffffff',
          stroke: '#000000',
          fontSize: 38,
          align: 'center'
        }
      ]
    });
    setEditorSessionKey((k) => k + 1);
    setHasOpenedEditor(true);
    setCurrentView('editor');
  };

  const handleNotificationAction = (item) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
    );
    setNotificationsModalOpen(false);

    if (item.action?.type === 'template') {
      const t = MEME_TEMPLATES.find((x) => String(x.id) === String(item.action.templateId)) || MEME_TEMPLATES[0];
      handleSelectTemplate(t);
    } else if (item.action?.type === 'custom-builder') {
      handleCreateCustom('image');
    } else if (item.action?.type === 'gallery') {
      setCurrentView('gallery');
    } else if (item.action?.type === 'ai-prompt') {
      handleOpenAiGenerator();
    }
  };

  const handleRemixIdea = (post) => {
    const matchedTemplate = MEME_TEMPLATES.find((t) => String(t.id) === String(post.templateId));
    if (matchedTemplate) {
      setSelectedTemplate({
        ...matchedTemplate,
        defaultCaptions: post.captions?.map((c) => ({
          text: c.text,
          x: 0.5,
          y: c.y,
          color: '#ffffff',
          stroke: '#000000',
          fontSize: 36,
          align: 'center'
        })) || matchedTemplate.defaultCaptions
      });
    } else {
      setSelectedTemplate({
        id: `remix-${post.id}-${Date.now()}`,
        name: `Remix: ${post.title}`,
        imageUrl: post.imageUrl,
        category: 'custom',
        defaultCaptions: post.captions?.map((c) => ({
          text: c.text,
          x: 0.5,
          y: c.y,
          color: '#ffffff',
          stroke: '#000000',
          fontSize: 36,
          align: 'center'
        })) || []
      });
    }
    setEditorSessionKey((k) => k + 1);
    setHasOpenedEditor(true);
    setCurrentView('editor');
  };

  // Saves a meme, sticker or GIF to My Studio. Resolves true once it is stored, or false when it
  // couldn't be (storage full or blocked), so the maker can say so instead of celebrating.
  const handleSaveToGallery = async (newMeme) => {
    const baseName = (newMeme.name || 'My Meme').trim();
    const existingNames = savedMemesRef.current.map((m) => (m.name || '').toLowerCase());
    let finalName = baseName;
    if (existingNames.includes(baseName.toLowerCase())) {
      let counter = 1;
      while (existingNames.includes(`${baseName} (${counter})`.toLowerCase())) counter++;
      finalName = `${baseName} (${counter})`;
    }
    const id = newMeme.id || `meme-${Date.now()}`;
    const createdAt = newMeme.createdAt || new Date().toISOString();
    let record;
    try {
      const imageUrl = newMeme.imageUrl || '';
      const thumbnailUrl = imageUrl.startsWith('data:image')
        ? await createThumbnail(imageUrl, 320, newMeme.kind === 'sticker' ? 'image/png' : 'image/jpeg')
        : imageUrl;
      record = galleryRecord(newMeme, {
        id,
        name: finalName,
        createdAt,
        thumbnailUrl,
        imageBlob: imageUrl.startsWith('data:image') ? dataURLToBlob(imageUrl) : null,
      });
      await idbPutMeme(record);
    } catch (e) {
      console.error('Failed to save to My Studio', e);
      return false;
    }
    setSavedMemes((prev) => [toMetadata(record), ...prev.filter((m) => m.id !== id)]);
    setLastBuilderView('custom-builder');
    setCurrentView('gallery');
    requestStudioSync();
    keepSaves('meme', signedInAccount);
    return true;
  };

  const handleVideoSaved = (meta) => {
    setSavedVideos((prev) => [meta, ...prev.filter((v) => v.id !== meta.id)]);
    keepSaves('video');
  };
  const handleOpenVideo = (meta) => handleSelectTemplate({ id: `saved-${meta.id}`, type: 'video', category: 'saved', name: meta.name, savedVideoId: meta.id });
  const handleDeleteVideo = (id) => {
    setSavedVideos((prev) => prev.filter((v) => v.id !== id));
    deleteSavedVideo(id).catch((e) => console.error('Failed to delete video', e));
  };

  const handleDeleteMeme = (id) => {
    setSavedMemes((prev) => prev.filter((m) => m.id !== id));
    const cached = fullUrlCache.current.get(id);
    if (cached) {
      try {
        URL.revokeObjectURL(cached);
      } catch { /* ignore */ }
      fullUrlCache.current.delete(id);
    }
    noteStudioDeleted(id);
    idbDeleteMeme(id).catch((e) => console.error('Failed to delete meme from IndexedDB', e));
    requestStudioSync();
  };

  // Resolve full-resolution object URL for preview/download/edit (cached per id)
  const resolveMemeFullImage = async (meme) => {
    if (!meme) return '';
    const cached = fullUrlCache.current.get(meme.id);
    if (cached) return cached;
    try {
      const record = await idbGetMeme(meme.id);
      if (record?.imageBlob) {
        // Bound cache to 40 items max (LRU eviction for mobile/Safari memory)
        if (fullUrlCache.current.size >= 40) {
          const oldestKey = fullUrlCache.current.keys().next().value;
          const oldestUrl = fullUrlCache.current.get(oldestKey);
          if (oldestUrl) {
            try { URL.revokeObjectURL(oldestUrl); } catch { /* ignore */ }
          }
          fullUrlCache.current.delete(oldestKey);
        }
        const url = URL.createObjectURL(record.imageBlob);
        fullUrlCache.current.set(meme.id, url);
        return url;
      }
    } catch (e) {
      console.error('Failed to resolve full meme image', e);
    }
    return meme.thumbnailUrl || meme.imageUrl || '';
  };

  // The editor's Back returns to the view it was opened from (Home, Explore, the layout builder…),
  // or Home when the app opened straight into it from a maker's link.
  const handleEditorBack = () => {
    setLastBuilderView('custom-builder');
    setCurrentView(editorFrom.current || 'templates');
  };

  return (
    <LazyMotion features={loadMotionFeatures}>
    <div
      className={`app-root theme-${theme}`}
      data-theme={theme}
    >
      {/* Hardware-accelerated static fixed background for seamless mobile & desktop rendering */}
      <div className="app-static-bg" aria-hidden="true" />
      <div ref={topEdgeRef} className={`top-edge top-edge--${topEdge}`} aria-hidden="true" />

      {/* Top Navbar Header - HIDDEN ON EDITOR & BUILDER VIEWS FOR BIGGER CANVAS */}
      {currentView !== 'editor' && currentView !== 'video-editor' && currentView !== 'gif' && currentView !== 'admin' && (
        <header className={`app-header glass-card ${HEADERLESS_ON_PHONE.includes(currentView) ? 'app-header--hide-mobile' : ''}`}>
          <div className="header-container flex-between">
            <div className="app-brand flex-gap" onClick={() => setCurrentView('templates')}>
              <BrandLogo
                onTap={makerSecret.onTap}
                markClassName={makerSecret.tap ? `mk-tap-${makerSecret.tap}` : ''}
              />
            </div>

            <SiteNav
              current={['custom-builder', 'editor', 'video-editor'].includes(currentView) ? 'builder' : currentView}
              saved={savedMemes.length + savedVideos.length}
              onGo={(view) => setCurrentView(view === 'builder' ? lastBuilderView : view)}
            />

            {/* User Controls */}
            <div className="user-controls flex-gap" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
              <button type="button" className="site-create" aria-haspopup="dialog" onClick={() => setCreatorSheetOpen(true)}>
                <Plus size={18} strokeWidth={2.4} aria-hidden="true" /> Create
              </button>
              <motion.button
                className="header-icon-circle notif-btn"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setNotificationsModalOpen(true)}
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell className="icon-sm" />
                {unreadNotifsCount > 0 && <span className="notif-dot" />}
              </motion.button>

              <motion.button
                className="header-icon-circle theme-toggle-header-btn"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.95 }}
                onClick={toggleTheme}
                title={theme === 'light' ? 'Switch to Dark Obsidian Mode' : 'Switch to Light Pearl Mode'}
                aria-label="Toggle theme"
              >
                {theme === 'light' ? <Moon className="icon-sm" /> : <Sun className="icon-sm" />}
              </motion.button>

              <motion.button
                className="header-icon-circle account-header-btn"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setAccountModalOpen(true)}
                title="Account & Sync"
                aria-label="Account"
              >
                <User className="icon-sm" />
              </motion.button>
            </div>
          </div>
        </header>
      )}

      {/* Main Content Area with Animated Motion Transitions */}
      {/* Main Content Area with Animated Transitions & Persistent Builder Tabs */}
      <main
        className={`main-content-container ${
          currentView === 'editor' || currentView === 'video-editor' ? 'editor-view-mode' : ''
        } ${HEADERLESS_ON_PHONE.includes(currentView) ? 'main-content--no-header-mobile' : ''}`}
      >
        {/* The first view shows as it is, without fading in: it doesn't wait for the motion features
            (loadMotionFeatures) or keep the page hidden while it fades. Later views fade in. */}
        <AnimatePresence mode="wait" initial={false}>
          {currentView === 'templates' && (
            <motion.div
              key="templates"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
            >
              <TemplateDiscovery
                onSelectTemplate={handleSelectTemplate}
                onPreviewTemplate={handlePreviewTemplate}
                onCreateCustom={handleCreateCustom}
                onOpenAiGenerator={handleOpenAiGenerator}
                onNavigateExplore={(cat) => {
                  if (cat) setExploreCategory(cat);
                  setCurrentView('explore');
                }}
                onOpenGifMaker={() => setCurrentView('gif')}
                onOpenCreator={() => setCreatorSheetOpen(true)}
              />
            </motion.div>
          )}

                    {currentView === 'explore' && (
            <motion.div
              key="explore"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
            >
              <Suspense fallback={<PageLoader title="Explore" layout="explore" />}>
                <ExploreView
                  initialCategory={exploreCategory}
                  onSelectTemplate={handleSelectTemplate}
                  onPreviewTemplate={handlePreviewTemplate}
                />
              </Suspense>
            </motion.div>
          )}

          {currentView === 'social' && (
            <motion.div
              key="social"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
            >
              <Suspense fallback={<PageLoader title="Ideas" layout="social" />}>
                <MemeIdeas
                  onRemix={handleRemixIdea}
                />
              </Suspense>
            </motion.div>
          )}

          {currentView === 'admin' && (
            <motion.div key="admin" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <Suspense fallback={<EditorLoader label="Loading…" />}>
                <AdminPage onBack={() => setCurrentView('templates')} onSignIn={() => setAccountModalOpen(true)} />
              </Suspense>
            </motion.div>
          )}

          {currentView === 'gif' && (
            <motion.div key="gif" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <Suspense fallback={<EditorLoader label="Loading GIF maker…" />}>
                <GifMaker onBack={() => setCurrentView('templates')} onSaveToGallery={handleSaveToGallery} />
              </Suspense>
            </motion.div>
          )}

          {currentView === 'gallery' && (
            <motion.div
              key="gallery"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
            >
              <Suspense fallback={<PageLoader title="My Studio" layout="studio" />}>
                <MyGallery
                  savedMemes={savedMemes}
                  galleryReady={galleryReady}
                  onDeleteMeme={handleDeleteMeme}
                  onSelectMeme={handleSelectTemplate}
                  onResolveFullImage={resolveMemeFullImage}
                  savedVideos={savedVideos}
                  onOpenVideo={handleOpenVideo}
                  onDeleteVideo={handleDeleteVideo}
                  onGetVideoFile={getSavedVideoFile}
                  onBrowseTemplates={() => setCurrentView('explore')}
                  onRestored={() => { reloadStudio(); requestStudioSync(); }}
                  onOpenAccount={() => setAccountModalOpen(true)}
                  onMake={(kind) => {
                    if (kind === 'sticker') handleSelectTemplate(makerTemplate('sticker', MEME_TEMPLATES));
                    else if (kind === 'gif') setCurrentView('gif');
                    else if (kind === 'video') handleCreateCustom('video');
                    else setCurrentView('explore');
                  }}
                />
              </Suspense>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Persistent Builder Views - Kept mounted in DOM so element layers, stickers & edits are preserved */}
        <div
          className={`persistent-builder-view ${currentView === 'custom-builder' ? 'active-view' : 'hidden-view'}`}
        >
          {hasOpenedCustomBuilder && (
            <Suspense fallback={<PageLoader title="Canvas Layout" layout="builder" />}>
              {builderMode === 'video' ? (
                <VideoLayoutBuilder
                  key={`video-builder-${customBuilderKey}`}
                  onLayoutComplete={handleCustomLayoutComplete}
                  onBack={() => setCurrentView('templates')}
                />
              ) : (
                <CustomLayoutBuilder
                  key={`custom-builder-${customBuilderKey}`}
                  kind={canvasKind}
                  savedState={customBuilderState}
                  onSaveState={setCustomBuilderState}
                  onSelectTemplate={handleSelectTemplate}
                  onLayoutComplete={handleCustomLayoutComplete}
                  onBack={() => setCurrentView('templates')}
                />
              )}
            </Suspense>
          )}
        </div>

        <div
          className={`persistent-builder-view ${currentView === 'editor' ? 'active-view' : 'hidden-view'}`}
        >
          {hasOpenedEditor && selectedTemplate && (
            <ErrorBoundary
              fallbackTitle="Editor crashed"
              fallbackMessage="Something went wrong in the meme editor. Try going back and selecting a different template."
              onBack={handleEditorBack}
              onReset={() => setEditorSessionKey((k) => k + 1)}
            >
              <Suspense fallback={<EditorLoader label="Loading editor…" />}>
                <MemeEditor
                  key={`${selectedTemplate?.id || 'editor'}-${editorSessionKey}`}
                  template={selectedTemplate}
                  onBack={handleEditorBack}
                  onSaveToGallery={handleSaveToGallery}
                  theme={theme}
                />
              </Suspense>
            </ErrorBoundary>
          )}
        </div>

        <div
          className={`persistent-builder-view ${currentView === 'video-editor' ? 'active-view' : 'hidden-view'}`}
        >
          {hasOpenedVideoEditor && selectedTemplate && (
            <ErrorBoundary
              fallbackTitle="Video editor crashed"
              fallbackMessage="Something went wrong in the video editor. Try going back and selecting a different template."
              onBack={handleEditorBack}
              onReset={() => setVideoSessionKey((k) => k + 1)}
            >
              <Suspense fallback={<EditorLoader label="Loading video editor…" />}>
                <VideoEditor
                  key={`${selectedTemplate?.id || 'video-editor'}-${videoSessionKey}`}
                  template={selectedTemplate}
                  onBack={handleEditorBack}
                  onSaved={handleVideoSaved}
                  theme={theme}
                />
              </Suspense>
            </ErrorBoundary>
          )}
        </div>
      </main>

      {/* Floating Island Capsule Dock - Hidden during editing for maximum canvas space */}
      {currentView !== 'editor' && currentView !== 'video-editor' && currentView !== 'gif' && currentView !== 'admin' && (
        <nav className="floating-island-dock">
          <button
            className={`dock-nav-item ${currentView === 'templates' ? 'active' : ''}`}
            onClick={() => setCurrentView('templates')}
          >
            <Home className="dock-icon" size={20} />
            <span className="dock-label">Home</span>
            {currentView === 'templates' && <span className="dock-active-dot" />}
          </button>

          <button
            className={`dock-nav-item ${currentView === 'explore' ? 'active' : ''}`}
            onClick={() => setCurrentView('explore')}
          >
            <Compass className="dock-icon" size={20} />
            <span className="dock-label">Explore</span>
            {currentView === 'explore' && <span className="dock-active-dot" />}
          </button>

          <div className="dock-creator-wrapper">
            <motion.button
              className={`dock-creator-squircle ${currentView === 'custom-builder' ? 'active' : ''}`}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              onClick={() => setCreatorSheetOpen(true)}
              title="Create a meme"
              aria-haspopup="dialog"
            >
              <Plus size={22} strokeWidth={2.8} />
            </motion.button>
            <span className="dock-creator-label">Creator</span>
            {currentView === 'custom-builder' && <span className="dock-active-dot" style={{ bottom: '-6px' }} />}
          </div>

          <button
            className={`dock-nav-item ${currentView === 'social' ? 'active' : ''}`}
            onClick={() => setCurrentView('social')}
          >
            <Lightbulb className="dock-icon" size={20} />
            <span className="dock-label">Ideas</span>
            {currentView === 'social' && <span className="dock-active-dot" />}
          </button>

          <button
            className={`dock-nav-item ${currentView === 'gallery' ? 'active' : ''}`}
            onClick={() => setCurrentView('gallery')}
          >
            <FolderHeart className="dock-icon" size={20} />
            <span className="dock-label">My Studio</span>
            {savedMemes.length + savedVideos.length > 0 && (
              <span className="dock-count-badge">{savedMemes.length + savedVideos.length}</span>
            )}
            {currentView === 'gallery' && <span className="dock-active-dot" />}
          </button>
        </nav>
      )}

      {/* The sign-in sheet (My Studio's Sign in, the header's account button) */}
      {accountModalOpen && (
        <Suspense fallback={null}>
          <AccountSheet
            notice={accountNotice}
            onClose={() => { setAccountModalOpen(false); setAccountNotice(''); }}
            onOpenCredits={() => { setAccountModalOpen(false); setCreditsOpen(true); }}
            onOpenMaker={(found) => { setAccountModalOpen(false); setMaker({ found }); }}
            onOpenAdmin={() => { setAccountModalOpen(false); setCurrentView('admin'); }}
          />
        </Suspense>
      )}

      {/* Meet the maker: five quick taps on the slice logo, or "Made with ♥" in the sign-in sheet */}
      {maker && (
        <Suspense fallback={null}>
          <MakerSheet found={maker.found} onClose={() => setMaker(null)} />
        </Suspense>
      )}

      {/* Credits & licences, opened from the sign-in sheet */}
      {creditsOpen && (
        <Suspense fallback={null}>
          <CreditsModal onClose={() => setCreditsOpen(false)} />
        </Suspense>
      )}

      {/* Notifications Modal */}
      {notificationsModalOpen && (
        <Suspense fallback={null}>
          <NotificationsModal
            isOpen={true}
            onClose={() => setNotificationsModalOpen(false)}
            notifications={notifications}
            onMarkAllRead={handleMarkAllNotificationsRead}
            onNotificationAction={handleNotificationAction}
          />
        </Suspense>
      )}

      {/* The dock's Creator: Video meme or Image meme, then Choose Canvas Layout on that kind's section */}
      <TemplatePreviewSheet
        template={preview?.template || null}
        templates={preview?.templates}
        onClose={closePreview}
        onOpen={openFromPreview}
        onPreview={(template) => setPreview((p) => ({ template, templates: p?.templates || [] }))}
      />
      <CreatorSheet open={creatorSheetOpen} onClose={() => setCreatorSheetOpen(false)} onPick={openCanvas} onMaker={openMaker} />

      {/* Standalone AI Prompt Generator Modal */}
      {aiGeneratorModalOpen && (
        <Suspense fallback={null}>
          <AiCaptionModal
            isOpen={true}
            onClose={() => setAiGeneratorModalOpen(false)}
            onApplyCaption={handleApplyAiGeneratedMeme}
            templateName={selectedTemplate?.name || 'Popular Meme'}
          />
        </Suspense>
      )}
    </div>
    </LazyMotion>
  );
}

export default App;

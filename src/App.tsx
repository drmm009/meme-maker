// The app: which page shows (currentView, src/app/views.ts), what opens what, and the sheets over
// the pages. Its parts are in src/app/: the browser history (useAppHistory), My Studio's saves
// (useStudio), the builders kept mounted (useEditorSessions), the theme, the bell's tips, the
// sign-in sheet, the page locks, the site header and the dock.
import { useState, useEffect, useCallback, Suspense, lazy } from 'react';
// The slim motion build: `m` components, their DOM animation features loaded after Home shows
// (motionFeatures.ts; the full `motion` used by pages that load later still works inside LazyMotion).
import { LazyMotion, AnimatePresence } from 'framer-motion';
import TemplateDiscovery from './components/TemplateDiscovery';
import ErrorBoundary from './components/ErrorBoundary';
import CreatorSheet from './components/CreatorSheet';
import TemplatePreviewSheet from './components/TemplatePreviewSheet';
import useSecretTaps from './components/useSecretTaps';
import PageLoader from './components/pages/PageLoader';
import EditorLoader from './components/brand/EditorLoader';
import { MEME_TEMPLATES } from './data/templates';
import { makerOfLink, makerTemplate } from './components/editor/makers';
import { getSavedVideoFile } from './utils/videoDraftStore';
import { recordTemplateEvent } from './services/backend/catalog';
import { requestStudioSync } from './services/backend/studioSync';
import { HEADERLESS_ON_PHONE, isFullScreen, viewOfLink, type View } from './app/views';
import type { AppTemplate } from './app/appTemplate';
import type { PreviewTemplate } from './components/templatePreview';
import type { CanvasKind, CreatorMaker } from './components/CreatorSheet';
import type { MemeIdea } from './components/MemeIdeas';
import type { AppNotification } from './components/NotificationsModal';
import type { EditorTemplate } from './components/editor/store/useMemeEditorStore';
import type { VideoEditorTemplate } from './components/video-editor/VideoEditor';
import type { SavedVideoMeta } from './utils/videoDraftStore';
import { useTheme } from './app/useTheme';
import { useTopEdge } from './app/useTopEdge';
import { useNotifications } from './app/useNotifications';
import { useAccountSheet } from './app/useAccountSheet';
import { useStudio } from './app/useStudio';
import { closeSheetEntry, leaveSheetEntry, useAppHistory, useSheetEntry } from './app/useAppHistory';
import { usePageLocks } from './app/usePageLocks';
import { useEditorSessions, type Builder } from './app/useEditorSessions';
import { type NewMeme } from './app/useStudio';
import SiteHeader from './app/SiteHeader';
import BottomDock from './app/BottomDock';
import PageFade from './app/PageFade';
import './App.css';

// Code-split heavy views and editors so the initial bundle stays lean.
const CustomLayoutBuilder = lazy(() => import('./components/CustomLayoutBuilder'));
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
const AdminPage = lazy(() => import('./components/admin/AdminPage'));

const loadMotionFeatures = () => import('./motionFeatures').then((m) => m.default);

// A centred white caption with a black outline, `y` down the meme (0 to 1).
const caption = (text: string, y: number, fontSize: number) => ({ text, x: 0.5, y, color: '#ffffff', stroke: '#000000', fontSize, align: 'center' });

function App() {
  // Opened on a maker's link (#/stickers…, a shared link or a home-screen shortcut): start in that
  // maker, with Home a step back. The GIF maker's and the admin's links open on those.
  const [linkedTemplate] = useState((): AppTemplate | null => {
    const maker = makerOfLink(window.location.hash);
    return maker ? makerTemplate(maker, MEME_TEMPLATES as AppTemplate[]) : null;
  });
  const [currentView, setCurrentView] = useState<View>(() => (linkedTemplate ? 'editor' : viewOfLink(window.location.hash) || 'templates'));
  const [selectedTemplate, setSelectedTemplate] = useState<AppTemplate>(linkedTemplate || MEME_TEMPLATES[0]);
  const [builderMode, setBuilderMode] = useState<CanvasKind>('image');
  // Which section Choose Canvas Layout opens on ('image' or 'video'); the Creator sheet picks it.
  const [canvasKind, setCanvasKind] = useState<CanvasKind>('image');
  const [exploreCategory, setExploreCategory] = useState('all');

  // The template picked on Home or Explore, shown in its preview sheet before the editor opens, with
  // the page's templates (for the sheet's similar row).
  const [preview, setPreview] = useState<{ template: PreviewTemplate; templates: PreviewTemplate[] } | null>(null);
  const [creatorSheetOpen, setCreatorSheetOpen] = useState(false);
  const [notificationsModalOpen, setNotificationsModalOpen] = useState(false);
  const [aiGeneratorModalOpen, setAiGeneratorModalOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  // Meet the maker: null, or how it was opened (found by the slice's secret taps, or not).
  const [maker, setMaker] = useState<{ found: boolean } | null>(null);
  const makerSecret = useSecretTaps(useCallback(() => setMaker({ found: true }), []));

  const [theme, toggleTheme] = useTheme();
  const topEdge = useTopEdge(currentView, theme);
  const tips = useNotifications();
  const account = useAccountSheet();
  const studio = useStudio();
  const sessions = useEditorSessions(currentView, Boolean(linkedTemplate));
  usePageLocks(currentView, selectedTemplate);

  // Gemini keys were once typed in by users and kept in this browser; captions now come from the
  // app, so a key left behind is removed.
  useEffect(() => {
    try { localStorage.removeItem('gemini_api_key'); } catch { /* storage blocked */ }
  }, []);

  // The editor (or the video editor, for a video template) opened afresh on a template.
  const openEditor = (template: AppTemplate, builder: Builder = template?.type === 'video' ? 'video-editor' : 'editor') => {
    setSelectedTemplate(template);
    sessions.restart(builder);
    sessions.open(builder);
    setCurrentView(builder);
  };

  const handleSelectTemplate = (template: AppTemplate) => {
    recordTemplateEvent(template?.id, 'open');
    openEditor(template);
  };

  const { editorFrom } = useAppHistory({
    view: currentView,
    setView: setCurrentView,
    template: selectedTemplate,
    openTemplate: handleSelectTemplate,
    // Back closes these first, in this order.
    sheets: [
      { open: Boolean(preview), close: () => setPreview(null) },
      { open: notificationsModalOpen, close: () => setNotificationsModalOpen(false) },
      { open: aiGeneratorModalOpen, close: () => setAiGeneratorModalOpen(false) },
      { open: account.open, close: () => account.setOpen(false) },
    ],
  });
  // Each sheet is a history entry of its own while it is open (Back closes it).
  useSheetEntry(Boolean(preview), 'preview', currentView);
  useSheetEntry(notificationsModalOpen, 'notifications', currentView);
  useSheetEntry(aiGeneratorModalOpen, 'ai', currentView);
  useSheetEntry(account.open, 'account', currentView);

  const closeNotifications = () => {
    setNotificationsModalOpen(false);
    closeSheetEntry('notifications');
  };
  const closeAi = () => {
    setAiGeneratorModalOpen(false);
    closeSheetEntry('ai');
  };
  const closeAccount = () => {
    account.close();
    closeSheetEntry('account');
  };
  // The sign-in sheet's links to other things (credits, the maker, the admin) take its place.
  const leaveAccount = () => {
    account.setOpen(false);
    leaveSheetEntry('account');
  };

  // A template card's tap on Home or Explore: its preview sheet.
  const handlePreviewTemplate = (template: PreviewTemplate, templates: PreviewTemplate[] = []) => setPreview({ template, templates });

  // The preview sheet closed from itself: its history entry goes too.
  const closePreview = () => {
    setPreview(null);
    closeSheetEntry('preview');
  };

  // The preview sheet's Edit or a maker: the editor, the sheet's history entry becoming the page's
  // again, so Back from the editor returns to the page.
  const openFromPreview = (template: PreviewTemplate) => {
    setPreview(null);
    leaveSheetEntry('preview');
    handleSelectTemplate(template as AppTemplate);
  };

  // Choose Canvas Layout afresh: for an image ('image', on `kind`'s section), or a video.
  const openLayoutBuilder = (mode: CanvasKind, kind: CanvasKind = 'image') => {
    setBuilderMode(mode);
    setCanvasKind(kind);
    sessions.restart('custom-builder');
    sessions.open('custom-builder');
    setCurrentView('custom-builder');
  };

  const handleCreateCustom = (mode: CanvasKind) => {
    if (mode === 'video') {
      // Video goes straight to an empty video editor (no layout page first): a blank custom template
      // opens it with nothing on the timeline.
      setBuilderMode('video');
      handleSelectTemplate({ id: `custom-video-${Date.now()}`, name: 'New video', type: 'video', category: 'custom', width: 1080, height: 1080, aspectRatio: 1, defaultCaptions: [] });
      return;
    }
    openLayoutBuilder(mode);
  };

  // The Creator sheet's pick: Choose Canvas Layout, opened afresh on that kind's section.
  const openCanvas = (kind: CanvasKind) => {
    setCreatorSheetOpen(false);
    openLayoutBuilder('image', kind);
  };

  // The Creator sheet's makers, as Home's maker cards open them: the GIF maker's own page, or the
  // editor on that maker's starting template (editor/makers).
  const openMaker = (kind: CreatorMaker) => {
    setCreatorSheetOpen(false);
    if (kind === 'gif') {
      setCurrentView('gif');
      return;
    }
    const template = makerTemplate(kind === 'stickers' ? 'sticker' : kind, MEME_TEMPLATES as AppTemplate[]);
    if (template) handleSelectTemplate(template);
  };

  // The layout builder's Next: the editor on the layout made.
  const handleCustomLayoutComplete = (customTemplate: AppTemplate) => {
    openEditor(customTemplate, builderMode === 'video' || customTemplate?.type === 'video' ? 'video-editor' : 'editor');
  };

  // AI captions' pick: the current template (or the first) with that caption at the top.
  const handleApplyAiGeneratedMeme = (captionText: string) => {
    setAiGeneratorModalOpen(false);
    leaveSheetEntry('ai');
    openEditor({ ...(selectedTemplate || MEME_TEMPLATES[0]), defaultCaptions: [caption(captionText, 0.15, 38)] }, 'editor');
  };

  const handleNotificationAction = (item: AppNotification) => {
    tips.markRead(item.id);
    setNotificationsModalOpen(false);
    leaveSheetEntry('notifications');
    const action = item.action?.type;
    if (action === 'template') {
      handleSelectTemplate(MEME_TEMPLATES.find((t) => String(t.id) === String(item.action?.templateId)) || MEME_TEMPLATES[0]);
    } else if (action === 'custom-builder') {
      handleCreateCustom('image');
    } else if (action === 'gallery') {
      setCurrentView('gallery');
    } else if (action === 'ai-prompt') {
      setAiGeneratorModalOpen(true);
    }
  };

  // An idea's Remix: its template with the idea's captions, or its picture as a template of its own.
  const handleRemixIdea = (post: MemeIdea) => {
    const captions = post.captions?.map((c) => caption(c.text, c.y, 36));
    const matched = MEME_TEMPLATES.find((t) => String(t.id) === String(post.templateId));
    openEditor(matched
      ? { ...matched, defaultCaptions: captions || matched.defaultCaptions }
      : { id: `remix-${post.id}-${Date.now()}`, name: `Remix: ${post.title}`, imageUrl: post.imageUrl, category: 'custom', defaultCaptions: captions || [] }, 'editor');
  };

  // Saves a meme, sticker or GIF to My Studio, then shows it there. Resolves true once it is stored,
  // or false when it couldn't be (storage full or blocked), so the maker can say so.
  const handleSaveToGallery = async (newMeme: NewMeme) => {
    const saved = await studio.saveMeme(newMeme);
    if (saved) {
      sessions.setLastBuilder('custom-builder');
      setCurrentView('gallery');
    }
    return saved;
  };

  const handleOpenVideo = (meta: SavedVideoMeta) => handleSelectTemplate({ id: `saved-${meta.id}`, type: 'video', category: 'saved', name: meta.name, savedVideoId: meta.id });

  // The editor's Back returns to the view it was opened from (Home, Explore, the layout builder…),
  // or Home when the app opened straight into it from a maker's link.
  const handleEditorBack = () => {
    sessions.setLastBuilder('custom-builder');
    setCurrentView(editorFrom.current || 'templates');
  };

  const goHome = () => setCurrentView('templates');
  const openCreator = () => setCreatorSheetOpen(true);
  const openAccount = () => account.setOpen(true);
  const fullScreen = isFullScreen(currentView);

  return (
    <LazyMotion features={loadMotionFeatures}>
    <div className={`app-root theme-${theme}`} data-theme={theme}>
      {/* Hardware-accelerated static fixed background for seamless mobile & desktop rendering */}
      <div className="app-static-bg" aria-hidden="true" />
      <div ref={topEdge.ref} className={`top-edge top-edge--${topEdge.edge}`} aria-hidden="true" />

      {/* Hidden on the full-screen pages, for a bigger canvas */}
      {!fullScreen && (
        <SiteHeader
          view={currentView}
          saved={studio.savedCount}
          theme={theme}
          unread={tips.unread > 0}
          logoTaps={makerSecret}
          onGo={(view) => setCurrentView(view === 'builder' ? sessions.lastBuilder : view)}
          onCreate={openCreator}
          onNotifications={() => setNotificationsModalOpen(true)}
          onToggleTheme={toggleTheme}
          onAccount={openAccount}
        />
      )}

      <main
        className={`main-content-container ${
          currentView === 'editor' || currentView === 'video-editor' ? 'editor-view-mode' : ''
        } ${HEADERLESS_ON_PHONE.includes(currentView) ? 'main-content--no-header-mobile' : ''}`}
      >
        {/* The first view shows as it is, without fading in: it doesn't wait for the motion features
            (loadMotionFeatures) or keep the page hidden while it fades. Later views fade in. */}
        <AnimatePresence mode="wait" initial={false}>
          {currentView === 'templates' && (
            <PageFade key="templates">
              <TemplateDiscovery
                onSelectTemplate={handleSelectTemplate}
                onPreviewTemplate={handlePreviewTemplate}
                onCreateCustom={handleCreateCustom}
                onOpenAiGenerator={() => setAiGeneratorModalOpen(true)}
                onNavigateExplore={(cat) => {
                  if (cat) setExploreCategory(cat);
                  setCurrentView('explore');
                }}
                onOpenGifMaker={() => setCurrentView('gif')}
                onOpenCreator={openCreator}
              />
            </PageFade>
          )}

          {currentView === 'explore' && (
            <PageFade key="explore">
              <Suspense fallback={<PageLoader title="Explore" layout="explore" />}>
                <ExploreView initialCategory={exploreCategory} onSelectTemplate={handleSelectTemplate} onPreviewTemplate={handlePreviewTemplate} />
              </Suspense>
            </PageFade>
          )}

          {currentView === 'social' && (
            <PageFade key="social">
              <Suspense fallback={<PageLoader title="Ideas" layout="social" />}>
                <MemeIdeas onRemix={handleRemixIdea} />
              </Suspense>
            </PageFade>
          )}

          {currentView === 'admin' && (
            <PageFade key="admin" fade>
              <Suspense fallback={<EditorLoader label="Loading…" />}>
                <AdminPage onBack={goHome} onSignIn={openAccount} />
              </Suspense>
            </PageFade>
          )}

          {currentView === 'gif' && (
            <PageFade key="gif" fade>
              <Suspense fallback={<EditorLoader label="Loading GIF maker…" />}>
                <GifMaker onBack={goHome} onSaveToGallery={handleSaveToGallery} />
              </Suspense>
            </PageFade>
          )}

          {currentView === 'gallery' && (
            <PageFade key="gallery">
              <Suspense fallback={<PageLoader title="My Studio" layout="studio" />}>
                <MyGallery
                  savedMemes={studio.savedMemes}
                  galleryReady={studio.galleryReady}
                  onDeleteMeme={studio.deleteMeme}
                  onSelectMeme={(meme) => meme && handleSelectTemplate(meme)}
                  onResolveFullImage={studio.fullImageOf}
                  savedVideos={studio.savedVideos}
                  onOpenVideo={handleOpenVideo}
                  onDeleteVideo={studio.deleteVideo}
                  onGetVideoFile={getSavedVideoFile}
                  onBrowseTemplates={() => setCurrentView('explore')}
                  onRestored={() => { studio.reloadStudio(); requestStudioSync(); }}
                  onOpenAccount={openAccount}
                  onMake={(kind) => {
                    if (kind === 'sticker') handleSelectTemplate(makerTemplate('sticker', MEME_TEMPLATES as AppTemplate[]) as AppTemplate);
                    else if (kind === 'gif') setCurrentView('gif');
                    else if (kind === 'video') handleCreateCustom('video');
                    else setCurrentView('explore');
                  }}
                />
              </Suspense>
            </PageFade>
          )}
        </AnimatePresence>

        {/* The builders, kept mounted once opened (useEditorSessions) so their layers and edits are kept */}
        <div className={`persistent-builder-view ${currentView === 'custom-builder' ? 'active-view' : 'hidden-view'}`}>
          {sessions.opened['custom-builder'] && (
            <Suspense fallback={<PageLoader title="Canvas Layout" layout="builder" />}>
              {builderMode === 'video' ? (
                <VideoLayoutBuilder
                  key={`video-builder-${sessions.keys['custom-builder']}`}
                  onLayoutComplete={(layout) => handleCustomLayoutComplete(layout as unknown as AppTemplate)}
                  onBack={goHome}
                />
              ) : (
                <CustomLayoutBuilder
                  key={`custom-builder-${sessions.keys['custom-builder']}`}
                  kind={canvasKind}
                  onSelectTemplate={handleSelectTemplate}
                  onLayoutComplete={handleCustomLayoutComplete}
                />
              )}
            </Suspense>
          )}
        </div>

        <div className={`persistent-builder-view ${currentView === 'editor' ? 'active-view' : 'hidden-view'}`}>
          {sessions.opened.editor && selectedTemplate && (
            <ErrorBoundary
              fallbackTitle="Editor crashed"
              fallbackMessage="Something went wrong in the meme editor. Try going back and selecting a different template."
              onBack={handleEditorBack}
              onReset={() => sessions.restart('editor')}
            >
              <Suspense fallback={<EditorLoader label="Loading editor…" />}>
                <MemeEditor
                  key={`${selectedTemplate?.id || 'editor'}-${sessions.keys.editor}`}
                  template={selectedTemplate as EditorTemplate}
                  onBack={handleEditorBack}
                  onSaveToGallery={handleSaveToGallery}
                />
              </Suspense>
            </ErrorBoundary>
          )}
        </div>

        <div className={`persistent-builder-view ${currentView === 'video-editor' ? 'active-view' : 'hidden-view'}`}>
          {sessions.opened['video-editor'] && selectedTemplate && (
            <ErrorBoundary
              fallbackTitle="Video editor crashed"
              fallbackMessage="Something went wrong in the video editor. Try going back and selecting a different template."
              onBack={handleEditorBack}
              onReset={() => sessions.restart('video-editor')}
            >
              <Suspense fallback={<EditorLoader label="Loading video editor…" />}>
                <VideoEditor
                  key={`${selectedTemplate?.id || 'video-editor'}-${sessions.keys['video-editor']}`}
                  template={selectedTemplate as VideoEditorTemplate}
                  onBack={handleEditorBack}
                  onSaved={studio.addVideo}
                />
              </Suspense>
            </ErrorBoundary>
          )}
        </div>
      </main>

      {/* Hidden on the full-screen pages, for a bigger canvas */}
      {!fullScreen && (
        <BottomDock view={currentView} saved={studio.savedCount} onGo={setCurrentView} onCreate={openCreator} />
      )}

      {/* The sign-in sheet (My Studio's Sign in, the header's account button) */}
      {account.open && (
        <Suspense fallback={null}>
          <AccountSheet
            notice={account.notice}
            onClose={closeAccount}
            onOpenCredits={() => { leaveAccount(); setCreditsOpen(true); }}
            onOpenMaker={(found) => { leaveAccount(); setMaker({ found }); }}
            onOpenAdmin={() => { leaveAccount(); setCurrentView('admin'); }}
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

      {notificationsModalOpen && (
        <Suspense fallback={null}>
          <NotificationsModal
            isOpen={true}
            onClose={closeNotifications}
            notifications={tips.notifications}
            onMarkAllRead={tips.markAllRead}
            onNotificationAction={handleNotificationAction}
          />
        </Suspense>
      )}

      <TemplatePreviewSheet
        template={preview?.template || null}
        templates={preview?.templates}
        onClose={closePreview}
        onOpen={openFromPreview}
        onPreview={(template) => setPreview((p) => ({ template, templates: p?.templates || [] }))}
      />
      {/* The dock's Creator: Video meme or Image meme, then Choose Canvas Layout on that kind's section */}
      <CreatorSheet open={creatorSheetOpen} onClose={() => setCreatorSheetOpen(false)} onPick={openCanvas} onMaker={openMaker} />

      {/* AI captions, from Home or the bell: a caption for the current template */}
      {aiGeneratorModalOpen && (
        <Suspense fallback={null}>
          <AiCaptionModal
            isOpen={true}
            onClose={closeAi}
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

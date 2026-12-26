// My Studio: everything saved on this device, on the shared iOS look (pages/iosLook.css; its own parts
// in MyGallery.css). The large title with Search, the account card (StudioAccountCard.tsx, whose Back up
// row opens the Backup sheet),
// a row of kind chips (All, Memes, Stickers, GIFs, Videos, each with its count) that filters the page,
// the latest save as a wide card with Share on it (on All), then one collage of the saves, newest first,
// each picture at its own shape with a More menu (Edit, Share, Download, Delete; Delete asks first).
// Search looks through the chosen kind by name. Tapping a save opens it in a sheet (StudioSaveSheet.tsx).
import { useCallback, useMemo, useRef, useState } from 'react';
import { Download, Ellipsis, Pencil, Play, Search, Share, Trash2 } from 'lucide-react';
import { downloadImageHelper } from '../utils/downloadHelper';
import { canShareFile, downloadBlob, shareFile } from '../utils/shareFile';
import { dataURLToBlob } from '../utils/galleryStore';
import { durationClock } from '../utils/timeLabels';
import type { SavedVideoMeta } from '../utils/videoDraftStore';
import useCollageColumns, { dealColumns } from './useCollageColumns';
import { useWideScreen } from './ui/useWideScreen';
import SearchField from './pages/SearchField';
import useSlidingKey from './pages/useSlidingKey';
import PullDownMenu from './pages/PullDownMenu';
import type { MenuAction } from './pages/PullDownMenu';
import StudioBackupSheet from './StudioBackupSheet';
import StudioAccountCard from './StudioAccountCard';
import { ConfirmDelete, SaveSheet } from './StudioSaveSheet';
import { STUDIO_KINDS, STUDIO_KIND_ORDER, fileBase, isStudioKind, savedWhen } from './studioKinds';
import type { StudioItem, StudioKind, StudioMeme } from './studioKinds';
import type { AppTemplate } from '../app/appTemplate';
import './MyGallery.css';

export type { StudioMeme };

type Item = StudioItem;

interface MyGalleryProps {
  savedMemes?: StudioMeme[];
  galleryReady?: boolean;
  onDeleteMeme?: (id: string) => void;
  onSelectMeme?: (template: AppTemplate | null) => void;
  onResolveFullImage?: (meme: StudioMeme) => Promise<string>;
  savedVideos?: SavedVideoMeta[];
  onOpenVideo?: (video: SavedVideoMeta) => void;
  onDeleteVideo?: (id: string) => void;
  onGetVideoFile?: (id: string) => Promise<Blob | null | undefined>;
  onBrowseTemplates?: () => void;
  onMake?: (kind: StudioKind) => void;
  onRestored?: () => void;
  onOpenAccount?: () => void;
}

const NO_VIDEOS: SavedVideoMeta[] = [];
const NO_MEMES: StudioMeme[] = [];

const keyOf = (it: Item) => `${it.kind}-${it.id}`;

const toMs = (d: string | number | undefined): number =>
  typeof d === 'number' ? d : (d && Date.parse(d)) || 0;

// Can this browser hand a picture to the system share sheet? Asked once.
const canShareImages = (): boolean => {
  try {
    return typeof File !== 'undefined' && canShareFile(new File([''], 'meme.png', { type: 'image/png' }));
  } catch {
    return false;
  }
};

// A save's picture, from a data: URL or any other URL.
async function blobOf(url: string): Promise<Blob> {
  if (url.startsWith('data:')) return dataURLToBlob(url);
  return (await fetch(url)).blob();
}

// A picture as a PNG, the one image type every clipboard takes.
async function pngOf(blob: Blob): Promise<Blob> {
  if (blob.type === 'image/png') return blob;
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((png) => (png ? resolve(png) : reject(new Error('No PNG'))), 'image/png')
  );
}

// The picture on a tile or the latest card, or its kind's icon when there is none.
function SavePicture({ it, className = '' }: { it: Item; className?: string }) {
  const { Icon } = STUDIO_KINDS[it.kind];
  return it.thumb ? (
    <img className={className} src={it.thumb} alt="" decoding="async" loading="lazy" draggable={false} />
  ) : (
    <Icon className="mg-placeholder" aria-hidden="true" />
  );
}

// The empty page's picture: what saves will look like, three sample tiles fanned out (a meme, a
// sticker on the checkerboard, a video), each named on a frosted tag. Decoration only.
function EmptyPreview() {
  return (
    <div className="mg-empty-fan" aria-hidden="true">
      <span className="mg-empty-tile mg-empty-tile--meme">
        <img src="./images/drake-smile.jpg" alt="" draggable={false} decoding="async" />
        <span className="mg-empty-kind">Meme</span>
      </span>
      <span className="mg-empty-tile mg-empty-tile--video">
        <img src="./images/creator-batman-slap.jpg" alt="" draggable={false} decoding="async" />
        <span className="mg-empty-play"><Play size={14} fill="currentColor" strokeWidth={0} /></span>
        <span className="mg-empty-kind">Video</span>
      </span>
      <span className="mg-empty-tile mg-empty-tile--sticker">
        <img src="./images/hero/bento-shiba.webp" alt="" draggable={false} decoding="async" />
        <span className="mg-empty-kind">Sticker</span>
      </span>
    </div>
  );
}

export default function MyGallery({
  savedMemes = NO_MEMES,
  galleryReady,
  onDeleteMeme,
  onSelectMeme,
  onResolveFullImage,
  savedVideos = NO_VIDEOS,
  onOpenVideo,
  onDeleteVideo,
  onGetVideoFile,
  onBrowseTemplates,
  onMake,
  onRestored,
  onOpenAccount,
}: MyGalleryProps) {
  const [backupOpen, setBackupOpen] = useState(false);
  // Which kind the page shows: every save, or one kind.
  const [filter, setFilter] = useState<StudioKind | 'all'>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  // The save open in its sheet (StudioSaveSheet.tsx), by kind and id.
  const [openKey, setOpenKey] = useState<string | null>(null);
  const closeSheet = useCallback(() => setOpenKey(null), []);
  const [shareable] = useState(canShareImages);
  // The save waiting on Delete's confirmation.
  const [pendingDelete, setPendingDelete] = useState<Item | null>(null);
  // On a desktop the title, search, kinds and account are a column at the side of the collage, which
  // then has four columns at most.
  const wide = useWideScreen();
  const collageCount = useCollageColumns();
  const columnCount = wide ? Math.min(4, collageCount) : collageCount;
  const chipsRef = useRef<HTMLDivElement>(null);

  // Everything as one list, newest first.
  const items = useMemo<Item[]>(() => {
    const images: Item[] = savedMemes.map((m) => ({
      kind: isStudioKind(m.kind) && m.kind !== 'video' ? m.kind : 'meme',
      id: m.id,
      name: m.name || 'Untitled',
      ms: toMs(m.createdAt),
      thumb: m.thumbnailUrl || m.imageUrl || '',
      meme: m,
    }));
    const videos: Item[] = savedVideos.map((v) => ({
      kind: 'video',
      id: v.id,
      name: v.name || 'Untitled video',
      ms: toMs(v.savedAt),
      thumb: v.thumbnail,
      video: v,
    }));
    return [...images, ...videos].sort((a, b) => b.ms - a.ms);
  }, [savedMemes, savedVideos]);

  const byKind = useMemo(() => {
    const groups: Record<StudioKind, Item[]> = { meme: [], sticker: [], gif: [], video: [] };
    for (const it of items) groups[it.kind].push(it);
    return groups;
  }, [items]);

  // The chosen kind's saves, narrowed by the search.
  const q = query.trim().toLowerCase();
  const results = useMemo(() => {
    const pool = filter === 'all' ? items : byKind[filter];
    return q ? pool.filter((it) => it.name.toLowerCase().includes(q)) : pool;
  }, [items, byKind, filter, q]);

  const loading = galleryReady === false;
  const hasSaves = !loading && items.length > 0;
  // The black key that slides behind the picked kind chip, as on Explore; placed again when the
  // chips first show (the gallery has loaded) as well as when the pick changes.
  useSlidingKey(chipsRef, `${filter}:${hasSaves}`, '[aria-pressed="true"]');
  const latest = hasSaves ? items[0] : null;

  const fullImage = async (meme: StudioMeme) =>
    (onResolveFullImage ? await onResolveFullImage(meme) : '') || meme.thumbnailUrl || meme.imageUrl || '';

  const downloadMeme = async (meme: StudioMeme) => {
    const ext = meme.kind === 'gif' ? 'gif' : 'png';
    const name = `${fileBase(meme.name, meme.kind || 'meme')}-${Date.now()}.${ext}`;
    const url = await fullImage(meme);
    // Where Share sits beside it, Download only downloads; elsewhere the helper may still offer the
    // share sheet, the one way to save a file on some phones.
    if (shareable) downloadBlob(await blobOf(url), name);
    else await downloadImageHelper(url, name);
  };

  const downloadVideo = async (it: Item) => {
    const blob = await onGetVideoFile?.(it.id);
    if (blob) downloadBlob(blob, `${fileBase(it.name, 'video')}.${it.video?.exportType === 'image/gif' ? 'gif' : 'mp4'}`);
  };

  // Share hands the file to the system share sheet where the browser can; elsewhere it downloads.
  const shareItem = async (it: Item) => {
    try {
      let blob: Blob | null | undefined;
      let name: string;
      if (it.video) {
        blob = await onGetVideoFile?.(it.id);
        name = `${fileBase(it.name, 'video')}.${it.video.exportType === 'image/gif' ? 'gif' : 'mp4'}`;
      } else if (it.meme) {
        blob = await blobOf(await fullImage(it.meme));
        name = `${fileBase(it.name, it.kind)}.${it.kind === 'gif' ? 'gif' : 'png'}`;
      } else return;
      if (!blob) return;
      const file = new File([blob], name, { type: blob.type || 'image/png' });
      if ((await shareFile(file, { title: it.name })) === 'unsupported') downloadBlob(blob, name);
    } catch (e) {
      console.error('Could not share the save', e);
    }
  };

  // The sheet's Share: the share sheet where there is one; elsewhere a picture goes to the clipboard
  // (as a PNG, the type every browser takes), and a GIF or video, which can't, downloads.
  const shareFromSheet = async (it: Item): Promise<'shared' | 'copied' | 'downloaded' | void> => {
    if (shareable) {
      await shareItem(it);
      return 'shared';
    }
    if (it.meme && it.kind !== 'gif' && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      try {
        const png = await pngOf(await blobOf(await fullImage(it.meme)));
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
        return 'copied';
      } catch {
        // No clipboard for pictures here: download it instead.
      }
    }
    if (it.video) await downloadVideo(it);
    else if (it.meme) await downloadMeme(it.meme);
    return 'downloaded';
  };

  const editMeme = async (meme: StudioMeme) => {
    const fullUrl = onResolveFullImage ? await onResolveFullImage(meme) : meme.rawImageUrl || meme.imageUrl;
    onSelectMeme?.({
      id: meme.id || `custom-saved-${Date.now()}`,
      name: meme.name || 'Saved Meme',
      imageUrl: fullUrl || meme.rawImageUrl || meme.imageUrl,
      rawImageUrl: meme.rawImageUrl || fullUrl || meme.imageUrl,
      category: 'saved',
      isNativeLayout: meme.isNativeLayout || false,
      layoutDef: meme.layoutDef || null,
      slotImages: meme.slotImages || [],
      slotTransforms: meme.slotTransforms || [],
      aspectRatio: meme.aspectRatio || 'original',
      imageFit: meme.imageFit || 'cover',
      defaultCaptions: meme.captions || [],
      defaultStickers: meme.stickers || [],
      imageLayers: meme.imageLayers || [],
    });
  };


  // Delete asks first: a save lives only on this device, so it can't come back.
  const confirmDelete = () => {
    const it = pendingDelete;
    setPendingDelete(null);
    if (!it) return;
    if (openKey === keyOf(it)) setOpenKey(null);
    if (it.video) onDeleteVideo?.(it.id);
    else onDeleteMeme?.(it.id);
  };

  const make = (kind: StudioKind) => {
    if (onMake) onMake(kind);
    else if (onBrowseTemplates) onBrowseTemplates();
    else onSelectMeme?.(null);
  };

  const openItem = (it: Item) => setOpenKey(keyOf(it));

  // What a save's More menu offers: Edit (not for a GIF), Share where the browser can share files,
  // Download, Delete. An unexported video has no file, so its Download opens its sheet.
  const actionsFor = (it: Item): MenuAction[] => {
    const { label } = STUDIO_KINDS[it.kind];
    const actions: MenuAction[] = [];
    if (it.kind !== 'gif') {
      actions.push({
        id: 'edit',
        label: 'Edit',
        title: `Edit ${label}`,
        Icon: Pencil,
        run: () => (it.video ? onOpenVideo?.(it.video) : it.meme && editMeme(it.meme)),
      });
    }
    const hasFile = !it.video || Boolean(it.video.exportType);
    if (shareable && hasFile) {
      actions.push({ id: 'share', label: 'Share', title: `Share ${label}`, Icon: Share, run: () => shareItem(it) });
    }
    actions.push(
      {
        id: 'download',
        label: 'Download',
        title: `Download ${label}`,
        Icon: Download,
        run: () => (it.video ? (hasFile ? downloadVideo(it) : openItem(it)) : it.meme && downloadMeme(it.meme)),
      },
      {
        id: 'delete',
        label: 'Delete',
        title: `Delete ${label}`,
        Icon: Trash2,
        destructive: true,
        run: () => setPendingDelete(it),
      }
    );
    return actions;
  };

  const toggleSearch = () => {
    if (searchOpen) setQuery('');
    setSearchOpen(!searchOpen);
  };

  // The collage: each picture at its own shape, dealt across columns so the newest run along the top.
  // It is keyed by the filter, so picking a chip fades the new set in.
  const collage = (list: Item[], label: string) => (
    <div className="mg-grid" role="region" aria-label={label} key={`${filter}-${q}`}>
      {dealColumns(list, columnCount).map((column, c) => (
        <div className="mg-grid-col" key={c}>
          {column.map((it) => (
            <article key={`${it.kind}-${it.id}`} className={`mg-tile mg-tile--${it.kind}`}>
              <button type="button" className="mg-tile-open" onClick={() => openItem(it)}>
                <span className="mg-tile-pic">
                  <SavePicture it={it} />
                  {it.video && <span className="mg-time">{durationClock(it.video.durationMs)}</span>}
                </span>
                <span className="mg-sr mg-tile-text">
                  <span className="mg-tile-name">{it.name}</span>
                  <span className="mg-tile-comma">, </span>
                  <span className="mg-tile-when">{savedWhen(it.ms)}</span>
                </span>
              </button>
              <PullDownMenu
                label={`More for ${it.name}`}
                menuLabel={it.name}
                actions={actionsFor(it)}
                buttonClassName="mg-tile-more"
              >
                <Ellipsis size={18} aria-hidden="true" />
              </PullDownMenu>
            </article>
          ))}
        </div>
      ))}
    </div>
  );

  const openSave = openKey ? items.find((r) => keyOf(r) === openKey) : undefined;
  // On All, with no search, the newest save leads as the latest card, and the collage holds the rest
  // (a desktop shows many saves at once, so there they are all in the collage).
  const showLatest = Boolean(latest) && filter === 'all' && !q && !wide;
  const gridItems = showLatest ? results.slice(1) : results;
  const filterLabel = filter === 'all' ? 'All saves' : STUDIO_KINDS[filter].plural;

  let body;
  if (loading) {
    body = (
      <div className="ios-empty" role="status">
        <span className="ios-spinner" aria-hidden="true" />
        <h2 className="ios-empty-title">Loading your saves…</h2>
      </div>
    );
  } else if (items.length === 0) {
    body = (
      <div className="ios-empty">
        <EmptyPreview />
        <h2 className="ios-empty-title">Nothing Saved Yet</h2>
        <p className="ios-empty-text">Memes, stickers, GIFs and videos you save appear here.</p>
        {wide ? (
          <div className="mg-makes">
            {STUDIO_KIND_ORDER.map((k) => {
              const { make: makeLabel, Icon } = STUDIO_KINDS[k];
              return (
                <button key={k} type="button" className={`mg-make mg-make--${k}`} onClick={() => make(k)}>
                  <Icon size={22} aria-hidden="true" />
                  {makeLabel}
                </button>
              );
            })}
          </div>
        ) : (
          <button type="button" className="ios-btn ios-btn--filled" onClick={() => make('meme')}>
            Make a meme
          </button>
        )}
      </div>
    );
  } else if (q && results.length === 0) {
    body = (
      <div className="ios-empty">
        <Search className="ios-empty-icon" aria-hidden="true" />
        <h2 className="ios-empty-title">No Results for “{query.trim()}”</h2>
        <p className="ios-empty-text">Check the spelling or try a new search.</p>
        <button type="button" className="ios-text-btn" onClick={() => setQuery('')}>
          Clear Search
        </button>
      </div>
    );
  } else if (filter !== 'all' && results.length === 0) {
    const { plural, make: makeLabel, Icon } = STUDIO_KINDS[filter];
    body = (
      <div className="ios-empty">
        <Icon className="ios-empty-icon" aria-hidden="true" />
        <h2 className="ios-empty-title">No {plural} Yet</h2>
        <p className="ios-empty-text">{plural} you save appear here.</p>
        <button type="button" className="ios-btn ios-btn--filled" onClick={() => make(filter)}>
          {makeLabel}
        </button>
      </div>
    );
  } else {
    body = (
      <>
        {showLatest && latest && (
          <section className={`mg-latest mg-latest--${latest.kind}`} aria-label="Latest save">
            <div className="mg-latest-pic">
              <SavePicture it={latest} className="mg-latest-img" />
            </div>
            {/* The whole card opens the save; the name and actions sit on top of it. */}
            <button
              type="button"
              className="mg-latest-open"
              onClick={() => openItem(latest)}
              aria-label={`Open ${latest.name}, ${STUDIO_KINDS[latest.kind].label}, ${savedWhen(latest.ms)}`}
            />
            <div className="mg-latest-bar">
              <div className="mg-latest-text" aria-hidden="true">
                <span className="mg-latest-name">{latest.name}</span>
                <span className="mg-latest-when">
                  <span className="mg-latest-kind">{STUDIO_KINDS[latest.kind].label} · </span>
                  {savedWhen(latest.ms)}
                </span>
              </div>
              {(!latest.video || latest.video.exportType) && (
                <div className="mg-latest-actions">
                  {shareable && (
                    <button
                      type="button"
                      className="mg-latest-download"
                      onClick={() => (latest.video ? downloadVideo(latest) : latest.meme && downloadMeme(latest.meme))}
                      aria-label="Download"
                      title="Download"
                    >
                      <Download size={18} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    className="mg-latest-send"
                    onClick={() =>
                      shareable
                        ? shareItem(latest)
                        : latest.video
                          ? downloadVideo(latest)
                          : latest.meme && downloadMeme(latest.meme)
                    }
                  >
                    {shareable ? <Share size={17} aria-hidden="true" /> : <Download size={17} aria-hidden="true" />}
                    {shareable ? 'Share' : 'Download'}
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
        {gridItems.length > 0 && collage(gridItems, q ? `Results for ${query.trim()}` : filterLabel)}
      </>
    );
  }

  const account = (
    <StudioAccountCard onSignIn={onOpenAccount} onBackup={loading ? undefined : () => setBackupOpen(true)} />
  );

  return (
    <div className="my-gallery mg ios ios-page">
      <StudioBackupSheet
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        saveCount={items.length}
        onRestored={() => onRestored?.()}
      />
      <header className="mg-nav">
        <div className="ios-nav-row">
          <h1 className="ios-title">My Studio</h1>
          <div className="mg-nav-actions">
            {hasSaves && !wide && (
              <button
                type="button"
                className="mg-round-btn"
                aria-label="Search"
                title="Search My Studio"
                aria-pressed={searchOpen}
                onClick={toggleSearch}
              >
                <Search size={18} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        {hasSaves && (searchOpen || wide) && (
          <SearchField value={query} onChange={setQuery} label="Search My Studio" placeholder="Search by name" />
        )}
        {!q && !wide && account}
        {hasSaves && (
          <div className="mg-chips" role="group" aria-label="Show" ref={chipsRef}>
            <span className="mg-chips-key" aria-hidden="true" />
            {(['all', ...STUDIO_KIND_ORDER] as const).map((k) => (
              <button
                key={k}
                type="button"
                className={`mg-chip mg-chip--${k}`}
                aria-pressed={filter === k}
                onClick={() => setFilter(k)}
              >
                {k === 'all' ? 'All' : STUDIO_KINDS[k].plural}
                <span className="mg-chip-count">{k === 'all' ? items.length : byKind[k].length}</span>
              </button>
            ))}
          </div>
        )}
        {wide && account}
      </header>

      <div className="mg-main">{body}</div>

      {openSave && (
        <SaveSheet
          key={keyOf(openSave)}
          it={openSave}
          onClose={closeSheet}
          resolveFull={onResolveFullImage}
          getVideoFile={onGetVideoFile}
          onShare={shareFromSheet}
          onEdit={(it) => {
            if (it.video) {
              setOpenKey(null);
              onOpenVideo?.(it.video);
            } else if (it.meme) editMeme(it.meme);
          }}
          onDownload={(it) => (it.video ? downloadVideo(it) : it.meme && downloadMeme(it.meme))}
          onDelete={setPendingDelete}
        />
      )}

      {pendingDelete && (
        <ConfirmDelete
          name={pendingDelete.name}
          kindLabel={STUDIO_KINDS[pendingDelete.kind].label}
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </div>
  );
}

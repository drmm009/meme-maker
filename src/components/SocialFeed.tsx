// Social: the community's memes as a feed, in the pages' iOS look (pages/iosLook.css, SocialFeed.css).
// A large title with a small Feed switch at the top right (For you, Trending, Hot), a search field, a
// row of top creators (tap one for their profile sheet: their likes, memes and remixes and a grid of
// their memes; a meme there scrolls the feed to it, and a button shows only theirs), then the posts: each a square
// picture card with the creator over its top, and Like (or double-tap the picture), Remix (opens it
// in the editor, App's handleRemixCommunityMeme) and Download over its foot. Likes are
// remembered on this device.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { Check, Download, Heart, Repeat, Search, X } from 'lucide-react';
import { COMMUNITY_MEMES, CREATOR_GLOW } from '../data/communityMemes';
import { safeGet, safeSet } from '../utils/storage';
import SegmentedControl from './pages/SegmentedControl';
import SearchField from './pages/SearchField';
import ModalPortal from './ModalPortal';
import { useWideScreen } from './ui/useWideScreen';
import './SocialFeed.css';

interface Creator {
  name: string;
  handle: string;
  // An emoji, shown when there's no photo.
  avatar: string;
  // A profile picture (public/images/avatars/).
  photo?: string;
  badge?: string;
}

interface CommunityPost {
  id: string;
  creator: Creator;
  title: string;
  timestamp: string;
  imageUrl: string;
  fallbackUrl?: string;
  likes: number;
  remixes?: number;
  category: string;
  tags: string[];
  captions?: { text: string; y?: number }[];
  // Where the square crop centres on a picture that isn't square (CSS object-position), when the
  // middle would miss the subject.
  focus?: string;
  // How the captions are drawn when not the default (e.g. 'poster').
  captionLook?: string;
}

interface PostProps {
  post: CommunityPost;
  // Just brought into view from a profile: it glows for a moment.
  spotlit?: boolean;
  liked: boolean;
  onLike: (id: string) => void;
  onDownload: (post: CommunityPost) => void;
  onRemix: (post: CommunityPost) => void;
}

const POSTS = COMMUNITY_MEMES as CommunityPost[];

const FILTERS = [
  { id: 'all', label: 'For you' },
  { id: 'trending', label: 'Trending' },
  { id: 'hot', label: 'Hot' },
];

const LIKES_KEY = 'meme_liked_posts';
// Creators whose profile has been opened since they last posted: their ring goes from orange to grey.
const SEEN_KEY = 'meme_seen_creators';
// Posted today ("18m ago", "5h ago"): the creator has something new.
const isFresh = (timestamp: string) => /^\d+[mh] ago$/.test(timestamp);
const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}k` : String(n));
const fileName = (title: string) => `${String(title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'meme'}.jpg`;

const inFilter = (post: CommunityPost, filter: string) =>
  filter === 'all' ||
  (filter === 'trending' && (post.category === 'trending' || post.likes > 400)) ||
  post.category === filter;

const matches = (post: CommunityPost, query: string) => {
  if (!query) return true;
  const q = query.toLowerCase().replace(/^[#@]/, '');
  return (
    post.title.toLowerCase().includes(q) ||
    post.creator.name.toLowerCase().includes(q) ||
    post.creator.handle.toLowerCase().includes(q) ||
    post.tags.some((t) => t.toLowerCase().includes(q))
  );
};

// The community's creators, most-liked first.
const CREATORS = (() => {
  const byHandle = new Map<string, Creator & { likes: number; fresh?: boolean }>();
  for (const p of POSTS) {
    const c = byHandle.get(p.creator.handle) || { ...p.creator, likes: 0 };
    c.likes += p.likes;
    if (isFresh(p.timestamp)) c.fresh = true;
    byHandle.set(p.creator.handle, c);
  }
  return [...byHandle.values()].sort((a, b) => b.likes - a.likes);
})();

// A creator's profile picture, or their emoji when they have none (or it fails to load).
function Avatar({ creator, className }: { creator: Creator; className: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className={className} aria-hidden="true">
      {creator.photo && !broken ? (
        <img className="sf-avatar-img" src={creator.photo} alt="" draggable={false} onError={() => setBroken(true)} />
      ) : (
        creator.avatar
      )}
    </span>
  );
}

// A meme: its picture with its captions laid over it (sized to the picture, so a small one in the
// profile grid reads like the big one in the feed).
function MemePicture({ post, tile = false }: { post: CommunityPost; tile?: boolean }) {
  const [src, setSrc] = useState(post.imageUrl);
  return (
    <div className={`sf-meme${post.captionLook ? ` sf-meme--${post.captionLook}` : ''}${tile ? ' sf-meme--tile' : ''}`}>
      <img
        src={src}
        style={post.focus ? { objectPosition: post.focus } : undefined}
        alt={tile ? '' : post.title}
        loading="lazy"
        decoding="async"
        draggable={false}
        onError={() => {
          if (post.fallbackUrl && src !== post.fallbackUrl) setSrc(post.fallbackUrl);
        }}
      />
      {(post.captions || []).map((c, i) => (
        <span key={i} className="sf-meme-caption" style={{ '--y': c.y ?? 0.5 } as CSSProperties}>{c.text}</span>
      ))}
    </div>
  );
}

// One post: the meme as a square, rounded picture card with the creator in a small frosted pill
// at its top left, and along its foot small frosted pills for Like and Remix, Download at
// the right, all laid on the picture. The title is the post's name for screen readers only.
function Post({ post, spotlit, liked, onLike, onDownload, onRemix }: PostProps) {
  const [burst, setBurst] = useState(0);
  const likes = post.likes + (liked ? 1 : 0);
  const like = (e: MouseEvent) => {
    // A double-tap on one of the pills is two taps on that button, not a like.
    if ((e.target as HTMLElement).closest('button')) return;
    if (!liked) onLike(post.id);
    setBurst((b) => b + 1);
  };

  return (
    <article className={`sf-post${spotlit ? ' is-spotlit' : ''}`} aria-label={post.title} data-post-id={post.id}>
      <div className="sf-card" onDoubleClick={like}>
        <MemePicture post={post} />
        {burst > 0 && <Heart key={burst} className="sf-meme-heart" aria-hidden="true" fill="currentColor" strokeWidth={0} />}

        <header className="sf-post-head">
          <Avatar creator={post.creator} className="sf-avatar" />
          <span className="sf-post-who">
            <span className="sf-post-name">
              {/* Just the name: a creator's badge (PRO, TOP CREATOR…) is shown on their profile, not on every post. */}
              <span className="sf-post-name-text">{post.creator.name}</span>
            </span>
            <span className="sf-post-meta">{post.timestamp}</span>
          </span>
        </header>

        <div className="sf-actions">
          <button
            type="button"
            className={`sf-pill ${liked ? 'is-liked' : ''}`}
            onClick={() => onLike(post.id)}
            aria-pressed={liked}
            aria-label={liked ? 'Unlike' : 'Like'}
          >
            <Heart size={15} fill="currentColor" strokeWidth={liked ? 0 : 2} aria-hidden="true" />
            <span>{compact(likes)}</span>
          </button>
          <button type="button" className="sf-pill" onClick={() => onRemix(post)} aria-label={`Remix ${post.title}`}>
            <Repeat size={14} strokeWidth={2.4} aria-hidden="true" />
            <span>Remix</span>
          </button>
          <button
            type="button"
            className="sf-pill sf-pill--round sf-pill--end"
            onClick={() => onDownload(post)}
            aria-label="Download"
            title="Download"
          >
            <Download size={14} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

interface ProfileSheetProps {
  creator: Creator;
  posts: CommunityPost[];
  onClose: () => void;
  onShowPost: (post: CommunityPost) => void;
  onShowAll: () => void;
}

const CLOSE_PX = 70;

// A creator's profile, in a frosted sheet from the bottom (centred on a wide screen): their avatar,
// name and badge, @handle, their likes, memes and remixes, then their memes in a grid. Tapping one
// closes the sheet and scrolls the feed to it; the button at the foot shows only theirs in the feed.
// Escape, a tap outside or dragging the grabber down closes it.
function ProfileSheet({ creator, posts, onClose, onShowPost, onShowAll }: ProfileSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  // On a desktop a window with a close button (no grabber to drag).
  const wide = useWideScreen();
  const dragFrom = useRef<number | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [dragY, setDragY] = useState(0);
  const likes = posts.reduce((sum, p) => sum + p.likes, 0);
  const remixes = posts.reduce((sum, p) => sum + (p.remixes || 0), 0);

  useEffect(() => {
    const opener = document.activeElement;
    sheetRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  const onGrab = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragFrom.current = e.clientY;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onGrabMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragFrom.current !== null) setDragY(Math.max(0, e.clientY - dragFrom.current));
  };
  const onGrabEnd = () => {
    if (dragFrom.current === null) return;
    dragFrom.current = null;
    if (dragY > CLOSE_PX) onClose();
    else setDragY(0);
  };

  return (
    <ModalPortal>
      <div className="ios ios-layer sf-profile-backdrop" onClick={onClose} role="presentation">
        <div
          ref={sheetRef}
          className={`sf-profile ${dragY ? 'is-dragging' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={`${creator.name}’s profile`}
          tabIndex={-1}
          style={dragY ? { transform: `translateY(${dragY}px)` } : undefined}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="sf-profile-grab"
            onPointerDown={onGrab}
            onPointerMove={onGrabMove}
            onPointerUp={onGrabEnd}
            onPointerCancel={onGrabEnd}
            aria-hidden="true"
          >
            <span className="sf-profile-grabber" />
          </div>
          {wide && (
            <button type="button" className="sf-profile-close" onClick={onClose} aria-label="Close">
              <X size={18} aria-hidden="true" />
            </button>
          )}

          <div className="sf-profile-head">
            <Avatar creator={creator} className="sf-profile-avatar" />
            <h2 className="sf-profile-name">
              {creator.name}
              {creator.badge && <span className="sf-profile-badge">{creator.badge}</span>}
            </h2>
            {/* A creator who goes by their username needs no second @line. */}
            {creator.handle !== creator.name && <p className="sf-profile-handle">@{creator.handle}</p>}
          </div>

          <dl className="sf-profile-stats">
            <div>
              <dt>Likes</dt>
              <dd>{compact(likes)}</dd>
            </div>
            <div>
              <dt>Memes</dt>
              <dd>{posts.length}</dd>
            </div>
            <div>
              <dt>Remixes</dt>
              <dd>{compact(remixes)}</dd>
            </div>
          </dl>

          <div className="sf-profile-grid" role="list" aria-label={`Memes by ${creator.name}`}>
            {posts.map((post) => (
              <button
                key={post.id}
                type="button"
                role="listitem"
                className="sf-profile-tile"
                onClick={() => onShowPost(post)}
                aria-label={post.title}
              >
                <MemePicture post={post} tile />
              </button>
            ))}
          </div>

          <button type="button" className="ios-btn ios-btn--gray sf-profile-all" onClick={onShowAll}>
            Show only {creator.name}’s memes
          </button>
        </div>
      </div>
    </ModalPortal>
  );
}

export default function SocialFeed({ onRemixMeme }: { onRemixMeme?: (post: CommunityPost) => void }) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [creator, setCreator] = useState<string | null>(null);
  const [liked, setLiked] = useState<string[]>(() => {
    const v: unknown = safeGet(LIKES_KEY);
    return Array.isArray(v) ? v : [];
  });
  const [toast, setToast] = useState('');
  const toastTimer = useRef(0);
  // The creator whose profile sheet is open, and the post to bring into view after it closes.
  const [profile, setProfile] = useState<string | null>(null);
  const [spotlight, setSpotlight] = useState<string | null>(null);
  const [seen, setSeen] = useState<string[]>(() => {
    const v: unknown = safeGet(SEEN_KEY);
    return Array.isArray(v) ? v : [];
  });

  const openProfile = (handle: string) => {
    setProfile(handle);
    if (!seen.includes(handle)) {
      const next = [...seen, handle];
      setSeen(next);
      safeSet(SEEN_KEY, next);
    }
  };

  useEffect(() => {
    if (!spotlight) return;
    const el = document.querySelector<HTMLElement>(`[data-post-id="${spotlight}"]`);
    el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    const timer = window.setTimeout(() => setSpotlight(null), 1600);
    return () => window.clearTimeout(timer);
  }, [spotlight]);

  const say = (msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2200);
  };

  const toggleLike = (id: string) => {
    setLiked((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      safeSet(LIKES_KEY, next);
      return next;
    });
  };

  const download = (post: CommunityPost) => {
    const a = document.createElement('a');
    a.href = post.imageUrl;
    a.download = fileName(post.title);
    document.body.appendChild(a);
    a.click();
    a.remove();
    say('Downloading…');
  };

  const posts = useMemo(
    () => POSTS.filter((p) => inFilter(p, filter) && matches(p, query.trim()) && (!creator || p.creator.handle === creator)),
    [filter, query, creator]
  );
  const creatorName = creator && CREATORS.find((c) => c.handle === creator)?.name;
  const profileCreator = profile ? CREATORS.find((c) => c.handle === profile) : undefined;

  // From the profile: a meme in the feed, everything else cleared so it's there to see.
  const showPost = (post: CommunityPost) => {
    setProfile(null);
    setQuery('');
    setFilter('all');
    setCreator(null);
    setSpotlight(post.id);
  };

  const reset = () => {
    setQuery('');
    setFilter('all');
    setCreator(null);
  };

  return (
    <div className="sf ios ios-page">
      {/* On a desktop a column at the side that stays put while the memes scroll. */}
      <div className="sf-side">
        <header className="sf-nav">
          <div className="ios-nav-row sf-nav-row">
            <h1 className="ios-title">Social</h1>
            {/* Which feed: a small switch at the top right. */}
            <SegmentedControl label="Feed" segments={FILTERS} value={filter} onChange={setFilter} className="sf-feed-switch" />
          </div>
          <SearchField value={query} onChange={setQuery} label="Search memes" placeholder="Search memes, creators, #tags" />
        </header>

        <section className="sf-creators" aria-labelledby="sf-creators-title">
          <h2 id="sf-creators-title" className="sf-creators-title">
            Top creators of the day
          </h2>
          <div className="sf-creator-row">
            {CREATORS.map((c, i) => {
              const isNew = c.fresh && !seen.includes(c.handle);
              return (
                <button
                  key={c.handle}
                  type="button"
                  className="sf-creator"
                  onClick={() => openProfile(c.handle)}
                  aria-haspopup="dialog"
                  data-new={isNew || undefined}
                  data-showing={creator === c.handle || undefined}
                  aria-label={`Open ${c.name}’s profile${isNew ? ', new memes' : ''}`}
                >
                  {/* A halo in the creator's own colour breathes behind the picture, each a beat after the
                      one before; a creator with new memes also has a slowly turning orange ring. */}
                  <span
                    className="sf-creator-ring"
                    style={{ '--glow': (CREATOR_GLOW as Record<string, string>)[c.handle] || '#ff5a36', '--i': i } as CSSProperties}
                  >
                    <Avatar creator={c} className="sf-creator-avatar" />
                  </span>
                  {/* A username on one line, cut with an ellipsis if it is too long, as on a stories row. */}
                  <span className="sf-creator-name">{c.name}</span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <div className="sf-main">
        {creatorName && (
          <div className="sf-filtering">
            <span>
              Showing memes by <strong>{creatorName}</strong>
            </span>
            <button type="button" className="ios-text-btn" onClick={() => setCreator(null)}>Show all</button>
          </div>
        )}

        {posts.length === 0 ? (
          <div className="ios-empty">
            <Search className="ios-empty-icon" aria-hidden="true" />
            <h2 className="ios-empty-title">No memes found</h2>
            <p className="ios-empty-text">{query.trim() ? `Nothing matches “${query.trim()}”.` : 'Nothing here yet.'} Try another word or filter.</p>
            <button type="button" className="ios-btn ios-btn--gray ios-btn--capsule" onClick={reset}>Reset filters</button>
          </div>
        ) : (
          <div className="sf-feed">
            {posts.map((post) => (
              <Post
                key={post.id}
                post={post}
                spotlit={spotlight === post.id}
                liked={liked.includes(post.id)}
                onLike={toggleLike}
                onDownload={download}
                onRemix={(p) => onRemixMeme?.(p)}
              />
            ))}
          </div>
        )}
      </div>

      {profileCreator && (
        <ProfileSheet
          creator={profileCreator}
          posts={POSTS.filter((p) => p.creator.handle === profileCreator.handle)}
          onClose={() => setProfile(null)}
          onShowPost={showPost}
          onShowAll={() => {
            setCreator(profileCreator.handle);
            setProfile(null);
          }}
        />
      )}

      {toast && (
        <div className="sf-toast" role="status">
          <Check size={17} strokeWidth={2.6} aria-hidden="true" /> {toast}
        </div>
      )}
    </div>
  );
}

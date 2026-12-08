// Ideas: ready-made memes to remix (data/memeIdeas.js, our own captions on the app's pictures), in the
// pages' iOS look (pages/iosLook.css, MemeIdeas.css). A large title with a small topic switch at the top
// right (All, Work, Desi, Life), a search field, then the memes: each a square picture card with Like
// (or double-tap the picture; remembered on this device only) and Remix (opens it in the editor,
// App's handleRemixIdea) over its foot.
import { useMemo, useState } from 'react';
import type { CSSProperties, MouseEvent } from 'react';
import { Heart, Repeat, Search } from 'lucide-react';
import { MEME_IDEAS } from '../data/memeIdeas';
import { safeGet, safeSet } from '../utils/storage';
import SegmentedControl from './pages/SegmentedControl';
import SearchField from './pages/SearchField';
import './MemeIdeas.css';

export interface MemeIdea {
  id: string;
  title: string;
  imageUrl: string;
  templateId?: string;
  topic: string;
  tags: string[];
  captions: { text: string; y: number }[];
  // Where the square crop centres on a picture that isn't square (CSS object-position), when the
  // middle would miss the subject.
  focus?: string;
  // How the captions are drawn when not the default (e.g. 'poster').
  captionLook?: string;
}

const IDEAS: MemeIdea[] = MEME_IDEAS;

const TOPICS = [
  { id: 'all', label: 'All' },
  { id: 'work', label: 'Work' },
  { id: 'desi', label: 'Desi' },
  { id: 'life', label: 'Life' },
];

const LIKES_KEY = 'meme_liked_posts';

const matches = (idea: MemeIdea, query: string) => {
  const q = query.toLowerCase().replace(/^#/, '');
  return !q || [idea.title, ...idea.tags, ...idea.captions.map((c) => c.text)].some((t) => t.toLowerCase().includes(q));
};

// One idea: the meme as a square, rounded picture card, small frosted pills for Like and Remix along
// its foot. The title is its name for screen readers only.
function Idea({ idea, liked, onLike, onRemix }: {
  idea: MemeIdea;
  liked: boolean;
  onLike: (id: string) => void;
  onRemix: (idea: MemeIdea) => void;
}) {
  const [burst, setBurst] = useState(0);
  const like = (e: MouseEvent) => {
    // A double-tap on one of the pills is two taps on that button, not a like.
    if ((e.target as HTMLElement).closest('button')) return;
    if (!liked) onLike(idea.id);
    setBurst((b) => b + 1);
  };

  return (
    <article className="sf-post" aria-label={idea.title}>
      <div className="sf-card" onDoubleClick={like}>
        <div className={`sf-meme${idea.captionLook ? ` sf-meme--${idea.captionLook}` : ''}`}>
          <img
            src={idea.imageUrl}
            style={idea.focus ? { objectPosition: idea.focus } : undefined}
            alt={idea.title}
            loading="lazy"
            decoding="async"
            draggable={false}
          />
          {idea.captions.map((c, i) => (
            <span key={i} className="sf-meme-caption" style={{ '--y': c.y } as CSSProperties}>{c.text}</span>
          ))}
        </div>
        {burst > 0 && <Heart key={burst} className="sf-meme-heart" aria-hidden="true" fill="currentColor" strokeWidth={0} />}

        <div className="sf-actions">
          <button
            type="button"
            className={`sf-pill sf-pill--round ${liked ? 'is-liked' : ''}`}
            onClick={() => onLike(idea.id)}
            aria-pressed={liked}
            aria-label={liked ? 'Unlike' : 'Like'}
          >
            <Heart size={15} fill="currentColor" strokeWidth={liked ? 0 : 2} aria-hidden="true" />
          </button>
          <button type="button" className="sf-pill" onClick={() => onRemix(idea)} aria-label={`Remix ${idea.title}`}>
            <Repeat size={14} strokeWidth={2.4} aria-hidden="true" />
            <span>Remix</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export default function MemeIdeas({ onRemix }: { onRemix?: (idea: MemeIdea) => void }) {
  const [topic, setTopic] = useState('all');
  const [query, setQuery] = useState('');
  const [liked, setLiked] = useState<string[]>(() => {
    const v: unknown = safeGet(LIKES_KEY);
    return Array.isArray(v) ? v : [];
  });

  const toggleLike = (id: string) => {
    const next = liked.includes(id) ? liked.filter((x) => x !== id) : [...liked, id];
    setLiked(next);
    safeSet(LIKES_KEY, next);
  };

  const ideas = useMemo(
    () => IDEAS.filter((p) => (topic === 'all' || p.topic === topic) && matches(p, query.trim())),
    [topic, query]
  );

  return (
    <div className="sf ios ios-page">
      {/* On a desktop a column at the side that stays put while the memes scroll. */}
      <div className="sf-side">
        <header className="sf-nav">
          <div className="ios-nav-row sf-nav-row">
            <h1 className="ios-title">Ideas</h1>
            <SegmentedControl label="Topic" segments={TOPICS} value={topic} onChange={setTopic} className="sf-feed-switch" />
          </div>
          <p className="sf-about">Memes made by MemeLime. Remix one and make it yours.</p>
          <SearchField value={query} onChange={setQuery} label="Search ideas" placeholder="Search ideas, #tags" />
        </header>
      </div>

      <div className="sf-main">
        {ideas.length === 0 ? (
          <div className="ios-empty">
            <Search className="ios-empty-icon" aria-hidden="true" />
            <h2 className="ios-empty-title">No ideas found</h2>
            <p className="ios-empty-text">{query.trim() ? `Nothing matches “${query.trim()}”.` : 'Nothing here yet.'} Try another word or topic.</p>
            <button type="button" className="ios-btn ios-btn--gray ios-btn--capsule" onClick={() => { setQuery(''); setTopic('all'); }}>Show all ideas</button>
          </div>
        ) : (
          <div className="sf-feed">
            {ideas.map((idea) => (
              <Idea key={idea.id} idea={idea} liked={liked.includes(idea.id)} onLike={toggleLike} onRemix={(p) => onRemix?.(p)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// The hero banner's headline (HeroBento.tsx): two titles taking turns. On each turn (useHeroTurn.ts) the
// one showing leaves upward, then the next comes up from below (heroBento.css). Screen readers get the
// title showing; the other is hidden.

/** Each title, its middle words in white. */
const HEADLINES: [string, string, string][] = [
  ['Meme ', 'anything', ' in seconds.'],
  ['Cook memes that ', 'slap', '. No cap.'],
];

export default function HeroHeadline({ id, turn }: { id: string; turn: number }) {
  const now = turn % HEADLINES.length;
  const was = turn > 0 ? (turn - 1) % HEADLINES.length : -1;
  return (
    <div className={`hb-head${turn > 0 ? ' is-turning' : ''}`}>
      {HEADLINES.map(([before, accent, after], i) => (
        <h2
          key={accent}
          id={i === now ? id : undefined}
          className={`hb-title${i === now ? ' is-on' : ''}${i === was ? ' is-off' : ''}`}
          aria-hidden={i === now ? undefined : true}
        >
          {before}
          <span className="hb-title-accent">{accent}</span>
          {after}
        </h2>
      ))}
    </div>
  );
}

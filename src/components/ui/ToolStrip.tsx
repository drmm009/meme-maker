import type { ChangeEvent, ComponentType, ReactNode } from 'react';

export interface StripItem {
  id: string;
  label: string;
  Icon?: ComponentType<{ size?: number; strokeWidth?: number }>;
  // Drawn instead of Icon (a colour swatch, say); in a stacked strip, a picture of what the tool does, which
  // fills its box.
  icon?: ReactNode;
  title?: string;
  // On/off tools say themselves whether they are on; otherwise the strip's `active` id is.
  active?: boolean;
  // Makes the button a file picker (onSelect isn't called).
  accept?: string;
  onFile?: (e: ChangeEvent<HTMLInputElement>) => void;
  className?: string;
}

interface ToolStripProps {
  items: StripItem[];
  active?: string | null;
  // A tool that stays in use with its settings closed (Draw: the brush still draws on the meme),
  // marked apart from `active`.
  live?: string | null;
  onSelect: (id: string) => void;
  ariaLabel: string;
  // 'stacked' puts each tool's picture (or icon) in a box with its label under it, as an app's icon, in a row
  // that scrolls when they don't all fit.
  layout?: 'row' | 'stacked';
  // Ready-made things to add at one tap (StripPick), after the tools.
  children?: ReactNode;
}

/** A ready-made thing in a stacked strip, after its tools: its picture, its name under it. */
export function StripPick({ label, title, children, onPick }: { label: string; title?: string; children: ReactNode; onPick: () => void }) {
  return (
    <button type="button" className="ui-strip-btn" title={title || label} onClick={onPick}>
      <span className="ui-strip-art">{children}</span>
      <span className="ui-strip-label">{label}</span>
    </button>
  );
}

// A row of tool buttons above the dock, for the open dock section (Draw: Brush, Glow, Marker;
// Canvas: Color, Watermark, Mirror, Header, Footer).
export default function ToolStrip({ items, active = null, live = null, onSelect, ariaLabel, layout = 'row', children }: ToolStripProps) {
  const stacked = layout === 'stacked';
  return (
    <div className={`ui-strip${stacked ? ' ui-strip--stacked' : ''}`} role="toolbar" aria-label={ariaLabel}>
      {items.map(({ id, label, Icon, icon, title, active: on, accept, onFile, className }) => {
        const isLive = !(on ?? active === id) && live === id;
        const pressed = (on ?? active === id) || isLive;
        const picture = icon ?? (Icon ? <Icon size={stacked ? 23 : 17} strokeWidth={stacked ? 2 : 2.1} /> : null);
        const body = stacked ? (
          <>
            <span className="ui-strip-art">{picture}</span>
            <span className="ui-strip-label">{label}</span>
          </>
        ) : (
          <>
            {picture}
            <span>{label}</span>
          </>
        );
        if (onFile) {
          return (
            <label key={id} className={`ui-strip-btn${className ? ` ${className}` : ''}`} title={title || label}>
              {body}
              <input
                type="file"
                accept={accept}
                aria-label={label}
                hidden
                onChange={(e) => {
                  onFile(e);
                  e.target.value = '';
                }}
              />
            </label>
          );
        }
        return (
          <button
            key={id}
            type="button"
            className={`ui-strip-btn${pressed && !isLive ? ' is-on' : ''}${isLive ? ' is-live' : ''}${className ? ` ${className}` : ''}`}
            aria-pressed={pressed}
            title={title || label}
            onClick={() => onSelect(id)}
          >
            {body}
          </button>
        );
      })}
      {children && <span className="ui-strip-rule" aria-hidden="true" />}
      {children}
    </div>
  );
}

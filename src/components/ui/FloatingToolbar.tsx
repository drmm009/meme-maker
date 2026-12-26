import { Fragment } from 'react';
import type { ComponentType, CSSProperties, ReactNode, Ref } from 'react';
import type { LucideIcon } from 'lucide-react';

export interface ToolbarItem {
  id: string;
  label: string;
  onClick: () => void;
  Icon?: ComponentType<{ size?: number; strokeWidth?: number; className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }> | LucideIcon;
  // Drawn instead of Icon (a colour dot, a font sample…).
  icon?: ReactNode;
  title?: string;
  active?: boolean;
  danger?: boolean;
  // In the group after a divider: the actions every layer shares (Copy, Layers, Delete), after the tools for this
  // kind of layer.
  shared?: boolean;
}

interface FloatingToolbarProps {
  items: ToolbarItem[];
  // A pointer on the bar's top or bottom edge, x pixels from its left.
  tail?: { side: 'top' | 'bottom'; x: number } | null;
  ariaLabel: string;
  className?: string;
  style?: CSSProperties;
  toolbarRef?: Ref<HTMLDivElement>;
}

// A row of tools, each its icon in a box over its name, for a selected layer, say; then any shared ones after a thin
// divider. When there are more than fit (its max-width), the row scrolls sideways.
export default function FloatingToolbar({ items, ariaLabel, className = '', style, toolbarRef, tail }: FloatingToolbarProps) {
  return (
    <div ref={toolbarRef} className={`ui-float ${className}`} role="toolbar" aria-label={ariaLabel} style={style}>
      <div className="ui-float-items">
        {items.map(({ id, label, onClick, Icon, icon, title, active, danger, shared }, i) => (
          <Fragment key={id}>
            {shared && i > 0 && !items[i - 1].shared && <span className="ui-float-divider" aria-hidden="true" />}
            <button
              type="button"
              className={`ui-float-item${active ? ' is-on' : ''}${danger ? ' ui-float-item--danger' : ''}`}
              title={title || label}
              aria-pressed={active === undefined ? undefined : active}
              onClick={onClick}
            >
              {icon ?? (Icon ? <Icon size={22} strokeWidth={2} aria-hidden="true" /> : null)}
              <span>{label}</span>
            </button>
          </Fragment>
        ))}
      </div>
      {tail && <span className={`ui-float-tail ui-float-tail--${tail.side}`} style={{ left: tail.x }} aria-hidden="true" />}
    </div>
  );
}

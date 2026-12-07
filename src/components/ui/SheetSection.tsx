import { ChevronRight } from 'lucide-react';
import { SheetSectionContext } from './sectionContext';
import type { SheetSectionState } from './sectionContext';
import type { SheetProps } from './Sheet';

// A sheet as a section of a side panel: its heading (which folds it), its switch or button, and its controls.
// It has nothing to close, so a button that only closes the sheet (Meme style's Done) is left out, and using
// the switch on a folded section unfolds it.
export default function SheetSection({ title, onClose, badge, action, className = '', hideTitle = false, aside, ariaLabel, children, section }: SheetProps & { section: SheetSectionState }) {
  const { id, open, onToggle } = section;
  const button = open && action && action.onClick !== onClose ? action : null;
  const ButtonIcon = button?.Icon;
  return (
    <section className={`ui-sheet ui-sheet--section${open ? '' : ' is-shut'} ${className}`} aria-label={ariaLabel || title} data-desk-section={id}>
      {(!hideTitle || button || aside) && (
        <header className="ui-sheet-head">
          {!hideTitle && (
            <h3 className="ui-sheet-title">
              {onToggle ? (
                <button type="button" className="ui-sheet-fold" aria-expanded={open} onClick={onToggle}>
                  <ChevronRight size={14} strokeWidth={2.4} aria-hidden="true" />
                  {title}
                </button>
              ) : title}
            </h3>
          )}
          {!hideTitle && badge && <span className="ui-badge">{badge}</span>}
          <div className="ui-sheet-head-end">
            {aside && <span className="ui-sheet-aside" onClick={open ? undefined : onToggle}>{aside}</span>}
            {button && (
              <button type="button" className="ui-sheet-action ui-sheet-action--plain" disabled={button.disabled} onClick={button.onClick}>
                {ButtonIcon && <ButtonIcon size={14} strokeWidth={2.2} aria-hidden="true" />}
                {button.label}
              </button>
            )}
          </div>
        </header>
      )}
      {open && <SheetSectionContext.Provider value={null}><div className="ui-sheet-body">{children}</div></SheetSectionContext.Provider>}
    </section>
  );
}

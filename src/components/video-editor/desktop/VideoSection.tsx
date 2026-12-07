import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { Sheet } from '../../ui';
import type { SheetAction } from '../../ui/Sheet';
import { SheetSectionContext } from '../../ui/sectionContext';
import { setVideoSection, useVideoDesk } from './videoDesk';

const noop = () => {};

// One of the phone's settings sheets as a section of a desktop panel: a heading that folds it (`shut` starts it
// folded, `fixed` never folds), its switch or button, and its controls. Kept open or folded from clip to clip.
export default function VideoSection({ id, title, shut = false, fixed = false, aside, action, hideTitle, className = '', children }: {
  id: string;
  title: string;
  shut?: boolean;
  fixed?: boolean;
  aside?: ReactNode;
  action?: SheetAction;
  hideTitle?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const kept = useVideoDesk((s) => s.sections[id]);
  const open = fixed || (kept ?? !shut);
  const section = useMemo(() => ({ id, open, onToggle: fixed ? undefined : () => setVideoSection(id, !open) }), [id, open, fixed]);
  return (
    <SheetSectionContext.Provider value={section}>
      <Sheet title={title} onClose={noop} aside={aside} action={action} hideTitle={hideTitle} className={`vt-sheet ${className}`}>{children}</Sheet>
    </SheetSectionContext.Provider>
  );
}

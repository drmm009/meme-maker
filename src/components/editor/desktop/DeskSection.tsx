import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { SheetSectionContext } from '../../ui/sectionContext';
import { useEditorUiStore } from '../store/useEditorUiStore';

type Sections = Record<string, boolean>;

// One of the phone's sheets as a section of a desktop panel. Whether it's open is kept in the UI store, so a
// section opened on one photo is open on the next; `shut` starts it folded, `fixed` never folds.
export default function DeskSection({ id, shut = false, fixed = false, children }: { id: string; shut?: boolean; fixed?: boolean; children: ReactNode }) {
  const kept: boolean | undefined = useEditorUiStore((s: { deskSections: Sections }) => s.deskSections[id]);
  const setDeskSections = useEditorUiStore((s: { setDeskSections: (fn: (prev: Sections) => Sections) => void }) => s.setDeskSections);
  const open = fixed || (kept ?? !shut);
  const section = useMemo(
    () => ({ id, open, onToggle: fixed ? undefined : () => setDeskSections((prev: Sections) => ({ ...prev, [id]: !open })) }),
    [id, open, fixed, setDeskSections],
  );
  return <SheetSectionContext.Provider value={section}>{children}</SheetSectionContext.Provider>;
}

import { createContext } from 'react';

// Inside this context a Sheet is a section of the panel it's in (SheetSection) instead of a sheet docked at
// the bottom: the desktop image editor shows the same sheets in its side panels (editor/desktop).
export interface SheetSectionState {
  id: string;
  open: boolean;
  // Folds the section by its heading; without it the section is always open.
  onToggle?: () => void;
}

export const SheetSectionContext = createContext<SheetSectionState | null>(null);

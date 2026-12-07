// The close button of a pop-up on a desktop, where it is a window in the middle of the page with no
// grabber to drag down (pages/iosLook.css, .ios-window-close). Nothing on a phone. Goes straight inside
// the sheet, which must be positioned.
import { X } from 'lucide-react';
import { useWideScreen } from '../ui/useWideScreen';

export default function WindowClose({ onClose, disabled = false }: { onClose: () => void; disabled?: boolean }) {
  const wide = useWideScreen();
  if (!wide) return null;
  return (
    <button type="button" className="ios-window-close" onClick={onClose} disabled={disabled} aria-label="Close">
      <X size={18} aria-hidden="true" />
    </button>
  );
}

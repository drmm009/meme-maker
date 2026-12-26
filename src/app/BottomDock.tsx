// The floating dock at the foot of the app's pages (not the full-screen ones, nor Choose Canvas Layout), in two pieces: a bar of the
// pages (Home, Explore and My Studio, with how many things it has) and, beside it, the round
// orange + that opens the Creator sheet. The page you're on says its name beside its icon, on a pill as wide
// on every page; the others are their icons alone, close beside it, their names there for screen readers. So
// the + stays put as the names come and go.
import type { ComponentType } from 'react';
import { Compass, FolderHeart, Home, Plus } from 'lucide-react';
import { m as motion } from 'framer-motion';
import type { View } from './views';

type DockView = 'templates' | 'explore' | 'gallery';

function DockTab({ view, current, label, Icon, badge = 0, onGo }: {
  view: DockView;
  current: View;
  label: string;
  Icon: ComponentType<{ size?: number; strokeWidth?: number }>;
  badge?: number;
  onGo: (view: DockView) => void;
}) {
  const active = current === view;
  return (
    <button type="button" className={`dock-nav-item ${active ? 'active' : ''}`} aria-label={badge > 0 ? `${label}, ${badge} saved` : label} aria-current={active ? 'page' : undefined} onClick={() => onGo(view)}>
      <span className="dock-label">{label}</span>
      {/* Shown before the name, read after it: its count sits on it. */}
      <span className="dock-icon">
        <Icon size={22} strokeWidth={active ? 2.4 : 2} />
        {badge > 0 && <span className="dock-count-badge">{badge}</span>}
      </span>
    </button>
  );
}

export default function BottomDock({ view, saved, onGo, onCreate }: {
  view: View;
  // How many things My Studio has.
  saved: number;
  onGo: (view: DockView) => void;
  onCreate: () => void;
}) {
  const tab = { current: view, onGo };
  return (
    <nav className="floating-island-dock" aria-label="Pages">
      <div className="dock-bar">
        <DockTab {...tab} view="templates" label="Home" Icon={Home} />
        <DockTab {...tab} view="explore" label="Explore" Icon={Compass} />
        <DockTab {...tab} view="gallery" label="My Studio" Icon={FolderHeart} badge={saved} />
      </div>
      <motion.button
        type="button"
        className="dock-create"
        whileTap={{ scale: 0.9 }}
        onClick={onCreate}
        aria-label="Create a meme"
        aria-haspopup="dialog"
      >
        <Plus size={28} strokeWidth={2.6} aria-hidden="true" />
      </motion.button>
    </nav>
  );
}

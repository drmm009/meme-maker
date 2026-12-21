// The floating dock at the foot of the app's pages (not the full-screen ones): Home, Explore, the
// Creator, Ideas and My Studio (with how many things it has).
import type { ComponentType } from 'react';
import { Compass, FolderHeart, Home, Lightbulb, Plus } from 'lucide-react';
import { m as motion } from 'framer-motion';
import type { View } from './views';

type DockView = 'templates' | 'explore' | 'social' | 'gallery';

function DockTab({ view, current, label, Icon, badge = 0, onGo }: {
  view: DockView;
  current: View;
  label: string;
  Icon: ComponentType<{ className?: string; size?: number }>;
  badge?: number;
  onGo: (view: DockView) => void;
}) {
  const active = current === view;
  return (
    <button className={`dock-nav-item ${active ? 'active' : ''}`} onClick={() => onGo(view)}>
      <Icon className="dock-icon" size={20} />
      <span className="dock-label">{label}</span>
      {badge > 0 && <span className="dock-count-badge">{badge}</span>}
      {active && <span className="dock-active-dot" />}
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
    <nav className="floating-island-dock">
      <DockTab {...tab} view="templates" label="Home" Icon={Home} />
      <DockTab {...tab} view="explore" label="Explore" Icon={Compass} />

      <div className="dock-creator-wrapper">
        <motion.button
          className={`dock-creator-squircle ${view === 'custom-builder' ? 'active' : ''}`}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          onClick={onCreate}
          title="Create a meme"
          aria-haspopup="dialog"
        >
          <Plus size={22} strokeWidth={2.8} />
        </motion.button>
        <span className="dock-creator-label">Creator</span>
        {view === 'custom-builder' && <span className="dock-active-dot" style={{ bottom: '-6px' }} />}
      </div>

      <DockTab {...tab} view="social" label="Ideas" Icon={Lightbulb} />
      <DockTab {...tab} view="gallery" label="My Studio" Icon={FolderHeart} badge={saved} />
    </nav>
  );
}

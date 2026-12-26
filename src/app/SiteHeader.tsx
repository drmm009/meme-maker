// The site header over the app's pages (not the full-screen ones): the brand, the site nav, Create,
// the bell, the theme switch and the account button. Hidden on a phone on the pages that have their
// own title (HEADERLESS_ON_PHONE).
import { Bell, Moon, Plus, Sun, User } from 'lucide-react';
import { m as motion } from 'framer-motion';
import BrandLogo from '../components/brand/BrandLogo';
import SiteNav, { type SiteView } from '../components/SiteNav';
import { BUILDER_VIEWS, HEADERLESS_ON_PHONE, type View } from './views';
import type { Theme } from './useTheme';

const PRESS = { whileHover: { scale: 1.08 }, whileTap: { scale: 0.95 } };

export default function SiteHeader({
  view, saved, theme, unread, logoTaps, onGo, onCreate, onNotifications, onToggleTheme, onAccount,
}: {
  view: View;
  // How many things My Studio has.
  saved: number;
  theme: Theme;
  // Whether the bell has unread tips.
  unread: boolean;
  // The brand's secret taps (useSecretTaps): its handler, and which tap it is on.
  logoTaps: { onTap: () => void; tap: number };
  onGo: (view: SiteView) => void;
  onCreate: () => void;
  onNotifications: () => void;
  onToggleTheme: () => void;
  onAccount: () => void;
}) {
  return (
    <header className={`app-header ${HEADERLESS_ON_PHONE.includes(view) ? 'app-header--hide-mobile' : ''}`}>
      <div className="header-container flex-between">
        <button type="button" className="app-brand flex-gap" aria-label="MemeLime — Go to Home" onClick={() => onGo('templates')}>
          <BrandLogo onTap={logoTaps.onTap} markClassName={logoTaps.tap ? `mk-tap-${logoTaps.tap}` : ''} />
        </button>

        <SiteNav current={BUILDER_VIEWS.includes(view) ? 'builder' : (view as SiteView)} saved={saved} onGo={onGo} />

        <div className="user-controls flex-gap" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          <button type="button" className="site-create" aria-haspopup="dialog" onClick={onCreate}>
            <Plus size={18} strokeWidth={2.4} aria-hidden="true" /> Create
          </button>
          <motion.button className="header-icon-circle notif-btn" {...PRESS} onClick={onNotifications} title="Notifications" aria-label="Notifications">
            <Bell className="icon-sm" />
            {unread && <span className="notif-dot" />}
          </motion.button>
          <motion.button
            className="header-icon-circle theme-toggle-header-btn"
            {...PRESS}
            onClick={onToggleTheme}
            title={theme === 'light' ? 'Switch to Dark Obsidian Mode' : 'Switch to Light Pearl Mode'}
            aria-label="Toggle theme"
          >
            {theme === 'light' ? <Moon className="icon-sm" /> : <Sun className="icon-sm" />}
          </motion.button>
          <motion.button className="header-icon-circle account-header-btn" {...PRESS} onClick={onAccount} title="Account & Sync" aria-label="Account">
            <User className="icon-sm" />
          </motion.button>
        </div>
      </div>
    </header>
  );
}

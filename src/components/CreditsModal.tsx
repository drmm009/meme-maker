import { useEffect } from 'react';
import { ExternalLink, X } from 'lucide-react';
import ModalPortal from './ModalPortal';
import { CREDIT_GROUPS, CREDITS_NOTE } from '../data/credits';
import './pages/iosLook.css';
import './CreditsModal.css';

interface CreditsModalProps {
  onClose: () => void;
}

// Credits & licences: the packs, services, libraries and fonts behind the app (src/data/credits.ts).
export default function CreditsModal({ onClose }: CreditsModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <ModalPortal>
      <div className="ios ios-layer credits-backdrop" onClick={onClose}>
        <div
          className="credits-sheet"
          role="dialog"
          aria-modal="true"
          aria-labelledby="credits-title"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="credits-head">
            <h2 id="credits-title" className="credits-title">Credits &amp; licences</h2>
            <button type="button" className="credits-close" onClick={onClose} aria-label="Close">
              <X size={20} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>

          <div className="credits-body">
            <p className="credits-lead">MemeLime is built on these free projects and services. Thank you to everyone who made them.</p>

            {CREDIT_GROUPS.map((group) => (
              <section key={group.title} aria-label={group.title}>
                <h3 className="credits-group-title">{group.title}</h3>
                <ul className="credits-list">
                  {group.items.map((item) => (
                    <li key={item.name} className="credits-item">
                      <a href={item.url} target="_blank" rel="noopener noreferrer">
                        <span className="credits-name">{item.name}<ExternalLink aria-hidden="true" /></span>
                        <span className="credits-what">{item.what}</span>
                      </a>
                      <span className="credits-license">{item.license}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            <p className="credits-note">{CREDITS_NOTE}</p>
            <p className="credits-note">
              Something here uses your work without permission?{' '}
              <a href="./report/" target="_blank" rel="noopener">
                Report it
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

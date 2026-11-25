// My Studio's account card (studioAccountCard.css), under the large title. Its top row: a round avatar,
// the name (Guest, or the signed-in name with its initial in orange) with "Not signed in" or the email
// under it, and a pill (Sign in, or Account once signed in) that opens the sign-in sheet
// (AccountSheet.tsx). Under a hairline, a full-width row: the amber cloud and "Only on this device" on
// the left, "Back up" on the right; tapping it opens the Backup sheet (StudioBackupSheet.tsx). Without
// a backup to offer (the gallery still loading) the row only says where the saves are.
import { ChevronRight, CloudAlert, UserRound } from 'lucide-react';
import { useLocalProfile } from '../utils/localProfile';
import './studioAccountCard.css';

interface StudioAccountCardProps {
  onSignIn?: () => void;
  onBackup?: () => void;
}

export default function StudioAccountCard({ onSignIn, onBackup }: StudioAccountCardProps) {
  const profile = useLocalProfile();
  const where = (
    <span className="sac-where">
      <CloudAlert size={16} strokeWidth={2.4} aria-hidden="true" />
      Only on this device
    </span>
  );
  return (
    <section className="sac" aria-label="Account">
      <div className="sac-main">
        <span className={`sac-avatar ${profile ? 'sac-avatar--signed-in' : ''}`} aria-hidden="true">
          {profile ? profile.name.slice(0, 1).toUpperCase() : <UserRound size={24} strokeWidth={2.2} />}
        </span>
        <div className="sac-text">
          <span className="sac-name">{profile ? profile.name : 'Guest'}</span>
          <span className="sac-sub">{profile ? profile.email : 'Not signed in'}</span>
        </div>
        {onSignIn && (
          <button type="button" className="sac-signin" onClick={onSignIn} aria-haspopup="dialog">
            {profile ? 'Account' : 'Sign in'}
          </button>
        )}
      </div>
      {onBackup ? (
        <button type="button" className="sac-backup" onClick={onBackup} aria-haspopup="dialog">
          {where}
          <span className="sac-backup-go">
            Back up
            <ChevronRight size={17} strokeWidth={2.4} aria-hidden="true" />
          </span>
        </button>
      ) : (
        <p className="sac-backup sac-backup--static">{where}</p>
      )}
    </section>
  );
}

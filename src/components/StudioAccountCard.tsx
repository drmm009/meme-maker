// My Studio's account card (studioAccountCard.css), under the large title. Its top row: a round avatar,
// the name (Guest, or the signed-in name with its initial in orange) with "Not signed in" or the email
// under it, and a pill (Sign in, or Account once signed in) that opens the sign-in sheet
// (AccountSheet.tsx). Under a hairline, a full-width row: where the saves are on the left, "Back up" on
// the right; tapping it opens the Backup sheet (StudioBackupSheet.tsx, a backup file, which also
// holds videos). Signed out the row says "Only on this device" in amber; signed in to an account it
// shows cloud backup (services/backend/studioSync): "Backing up…", "Backed up to your account" in
// green, "Backup full" or "Backup paused" in amber. Without a backup to offer (the gallery still
// loading) the row only says where the saves are.
import { ChevronRight, CloudAlert, CloudCheck, CloudOff, CloudUpload, UserRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useLocalProfile } from '../utils/localProfile';
import { useStudioSync } from '../services/backend/studioSync';
import type { SyncPhase } from '../services/backend/studioSync';
import './studioAccountCard.css';

const CLOUD: Record<SyncPhase, { Icon: LucideIcon; text: string; tone?: 'ok' }> = {
  off: { Icon: CloudUpload, text: 'Backing up…' },
  syncing: { Icon: CloudUpload, text: 'Backing up…' },
  synced: { Icon: CloudCheck, text: 'Backed up to your account', tone: 'ok' },
  full: { Icon: CloudAlert, text: 'Backup full' },
  error: { Icon: CloudOff, text: 'Backup paused' },
};

interface StudioAccountCardProps {
  onSignIn?: () => void;
  onBackup?: () => void;
}

export default function StudioAccountCard({ onSignIn, onBackup }: StudioAccountCardProps) {
  const profile = useLocalProfile();
  const sync = useStudioSync();
  const cloud = profile?.account ? CLOUD[sync.phase] : null;
  const Icon = cloud ? cloud.Icon : CloudAlert;
  const where = (
    <span className={`sac-where ${cloud?.tone === 'ok' ? 'sac-where--ok' : ''}`}>
      <Icon size={16} strokeWidth={2.4} aria-hidden="true" />
      {cloud ? cloud.text : 'Only on this device'}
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

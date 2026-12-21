// The sign-in sheet (AccountSheet), and accounts starting up (services/backend/auth): a sign-in
// coming back from Google, or a session kept on this device. Coming back signed in, or with a
// problem, opens the sheet to show it.
import { useCallback, useEffect, useState } from 'react';
import { startAuth } from '../services/backend/auth';

export function useAccountSheet() {
  const [open, setOpen] = useState(false);
  // A sign-in problem to show in the sheet (Google's round trip came back with an error).
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let live = true;
    startAuth().then(({ justSignedIn, error }) => {
      if (!live) return;
      if (error) setNotice(error);
      if (justSignedIn || error) setOpen(true);
    });
    return () => {
      live = false;
    };
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setNotice('');
  }, []);

  return { open, setOpen, notice, close };
}

// The profile kept on this device after signing in (AccountSheet.tsx). There is no server yet, so
// signing in only remembers the email here, to greet the user; nothing syncs and no password is
// stored. useLocalProfile keeps every reader (My Studio's account card, the sheet) in step.
import { useSyncExternalStore } from 'react';

const KEY = 'meme_studio_profile';
const EVENT = 'meme-studio-profile';

export interface LocalProfile {
  email: string;
  // What to call the user: the part of the email before the @.
  name: string;
}

let cached: { raw: string | null; profile: LocalProfile | null } = { raw: null, profile: null };

export function readProfile(): LocalProfile | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return null;
  }
  if (raw === cached.raw) return cached.profile;
  let profile: LocalProfile | null = null;
  try {
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed.email === 'string' && parsed.email) {
      profile = { email: parsed.email, name: typeof parsed.name === 'string' && parsed.name ? parsed.name : nameOf(parsed.email) };
    }
  } catch {
    profile = null;
  }
  cached = { raw, profile };
  return profile;
}

export const nameOf = (email: string): string => email.split('@')[0] || email;

function announce() {
  window.dispatchEvent(new Event(EVENT));
}

export function signInLocally(email: string): LocalProfile {
  const clean = email.trim();
  const profile = { email: clean, name: nameOf(clean) };
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    // Private mode: the profile lasts until the page closes.
  }
  announce();
  return profile;
}

export function signOutLocally() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing kept.
  }
  announce();
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function useLocalProfile(): LocalProfile | null {
  return useSyncExternalStore(subscribe, readProfile, () => null);
}

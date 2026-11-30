// Who is signed in, as this device shows it: written by services/backend/auth when someone signs in
// to their MemeLime account (name and email, marked `account`) and cleared when they sign out. No
// password or token is kept here (the sign-in library keeps its own session). useLocalProfile keeps
// every reader (My Studio's account card, the sign-in sheet) in step.
import { useSyncExternalStore } from 'react';

const KEY = 'meme_studio_profile';
const EVENT = 'meme-studio-profile';

export interface LocalProfile {
  email: string;
  // What to call the user: their name from Google, else the part of the email before the @.
  name: string;
  // A real MemeLime account. A profile without it was left by the old device-only sign-in.
  account?: boolean;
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
      profile = {
        email: parsed.email,
        name: typeof parsed.name === 'string' && parsed.name ? parsed.name : nameOf(parsed.email),
        ...(parsed.account === true ? { account: true } : {}),
      };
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

// Shows a signed-in account (services/backend/auth).
export function setAccountProfile({ email, name }: { email: string; name: string }): LocalProfile {
  const profile: LocalProfile = { email: email.trim(), name: name.trim() || nameOf(email.trim()), account: true };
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

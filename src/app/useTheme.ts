// The light or dark theme, kept on this device and set on <html> and <body> for the stylesheets.
import { useCallback, useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';
const KEY = 'meme_studio_theme';

const savedTheme = (): Theme => {
  try {
    return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
};

export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(savedTheme);

  useEffect(() => {
    try {
      for (const el of [document.documentElement, document.body]) {
        el?.setAttribute('data-theme', theme);
        el?.setAttribute('data-palette', 'sunset-orange');
      }
      localStorage.setItem(KEY, theme);
    } catch (e) {
      console.error('Failed to set theme', e);
    }
  }, [theme]);

  const toggle = useCallback(() => setTheme((t) => (t === 'light' ? 'dark' : 'light')), []);
  return [theme, toggle];
}

// For tests: a screen of a desktop's width (useWideScreen), until the returned function puts the old one back.
export function desktopScreen(): () => void {
  const before = window.matchMedia;
  window.matchMedia = ((media: string) => ({
    media,
    matches: media === '(min-width: 1024px)',
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  return () => {
    window.matchMedia = before;
  };
}

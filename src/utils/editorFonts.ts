// Meme-editor Google Fonts (loaded lazily when an editor or GIF Maker opens, so Home only downloads
// Plus Jakarta Sans and Baloo 2 upfront). Safe to call multiple times.
const EDITOR_FONTS_URL =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&family=Montserrat:wght@700;800;900&family=Oswald:wght@700&family=Comic+Neue:wght@700&family=Anton&family=Bangers&family=Bebas+Neue&family=Permanent+Marker&family=Pacifico&family=Lobster&family=Roboto:wght@900&family=Playfair+Display:wght@700&family=Press+Start+2P&family=Mukta:wght@800&family=Hind:wght@700&family=Baloo+Bhai+2:wght@800&family=Hind+Vadodara:wght@700&family=Yatra+One&family=Syne:wght@700;800&family=Space+Mono:wght@700&display=swap';

let loaded = false;

export function loadEditorFonts(): void {
  if (loaded || typeof document === 'undefined') return;
  loaded = true;
  if (document.head.querySelector(`link[data-editor-fonts]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = EDITOR_FONTS_URL;
  link.setAttribute('data-editor-fonts', 'true');
  document.head.appendChild(link);
}

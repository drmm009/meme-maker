---
version: 1
slug: "src-components-mygallery-jsx"
primary_target: "src/components/MyGallery.jsx"
related_targets: ["src/components/MyGallery.css","src/components/StudioAccountCard.tsx"]
---

# My Studio

Scope: the My Studio page (`src/components/MyGallery.tsx`), phone first, also desktop. Visitor mode: Operate.

Audience and job: a casual phone creator coming back to find something they made, then re-share, download, edit or delete it. Finished saves only (memes, stickers, GIFs, videos); no drafts, no folders. Keep: account card (Guest, Only on this device, Sign in), Backup sheet, search, the save sheets (image and video) with Re-Edit / Download / Delete, empty and loading states.

Memorable moment: the newest save waiting at the top with Share on it.

## Direction contract

THESIS: My Studio is the user's own collage: the newest save leads as a wide card with Share on it, then everything else in one picture-first collage, filtered by kind chips. It refuses rows sorted into categories (tried and rejected by the user on 2026-11-25) and the uniform square grid.

OWN-WORLD: the app's iOS look, unchanged: black ground (white in light), #1c1c1e surfaces, system greys, orange #ff5a36 for the primary action, Plus Jakarta Sans 800 headings. Kind chips carry a dot in the maker's own colour (memes orange, stickers green #2fd39b, GIFs lime #c4f04d, videos blue #38bdf8; darker on light); sticker tiles sit on a checkerboard.

STORY: open the page, see the last thing made and send it in one tap; scroll the collage to find an older one; tap a chip to see only one kind; search by name.

FIRST VIEWPORT: large title "My Studio" left, round Search and Backup buttons right; account card; chips All / Memes / Stickers / GIFs / Videos with counts; latest-save card (full width, picture whole over a blurred copy, name and "Meme · time" on a dark fade, orange Share pill with a round Download beside it); then the collage's first pictures in two columns.

FORM: one collage with kind filters, chosen by the user over the earlier shelves-by-kind build (dealt list position 2, replaced). seed:411b69e0f72d5c6e

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Open decisions
- Share uses the Web Share API with files where supported; where it isn't (desktop browsers, Android's WebView in the Capacitor app) the card shows Download alone. A native share in the Android app would need `@capacitor/share`.
- The kind moved from a chip on the latest card to the line under its name ("Meme · Today, 9:12 pm"), after the finish review (a label on the card read as an eyebrow).
- A save opens in a frosted bottom sheet with a row of square action tiles (Share orange, Download, Edit, Delete red), chosen by the user on 2026-11-25 after rejecting a full-screen Photos-style viewer.

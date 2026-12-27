# MemeLime Design System

Concise reference for tokens, typography, theming, and UI guardrails across pages and editors. Product truth lives in [PRODUCT.md](PRODUCT.md).

## Visual Direction
- **Flat surfaces, no glow:** One flat page background (`--bg-dark`), solid rounded cards/sheets, no ambient radial glows, and no orange-to-pink gradients.
- **Memes lead:** Chrome stays neutral grey so user memes and templates bring the colour, each shown at its own aspect ratio.
- **Dark by default, warm light theme:** Swapped via `data-theme="light"` on `<html>` / `<body>`.

## Colours & Accents

### App Pages (`src/styles/theme.css`, `src/components/pages/iosLook.css`)
| Role | Dark | Light | Token |
|------|------|-------|-------|
| Page background | `#0c0d11` | `#f6f4f1` | `--bg-dark` |
| Surface / card | `#17191f` | `#ffffff` | `--ios-surface` |
| Secondary surface | `#21242c` | `#f3efea` | `--ios-surface-2` |
| Label (primary) | `#f5f5f7` | `#17130f` | `--ios-label` |
| Label (secondary) | `#a4a8b6` | `#655c53` | `--ios-label-2` |
| Selected pill / key | `#f7f7f9` (`#0c0d11` ink) | `#17130f` (`#ffffff` ink) | `--ios-key` / `--ios-key-ink` |
| Primary accent | `#ff5e36` | `#ff5e36` | `--accent` |
| Ink on `--accent` | `#1a0b05` (6:1) | `#1a0b05` (6:1) | `--on-accent` |
| Accent text / link | `#ff7652` | `#c2410c` | `--accent-text` |
| Active tab tint | `rgba(255, 94, 54, 0.16)` | `#ffe6de` | `--accent-tint` |

### Editors & Makers (`src/components/makers/makerColours.css`)
Every editor root carries `data-maker`. Each maker defines 5 calm shades (`--mk-deep`, `--mk-lit`, `--mk-mid`, `--mk-pale`, `--mk-dark`):
- `image` / `video` (orange): `#d8401c`, `#ff5a36` (matches canvas selection handles in `canvas/render/handles.ts` and `makers.test.tsx`), `#ff5a36`, `#fca67f`, `#1a0b05`. Dark theme card uses `#c04c12` under white text.
- `ai` (violet): `#4d437b`, `#c9c2fe`, `#8f7ce3`, `#cecaf3`, `#241f3d`
- `stickers` (green): `#1d5948`, `#82e0c2`, `#15ab83`, `#abdcca`, `#002c20`
- `gif` (moss): `#455a1c`, `#bad78f`, `#7ea040`, `#c9d6ac`, `#202805`
- `faceswap` (brick): `#7b372c`, `#ffb6a8`, `#e66a51`, `#f2c3b7`, `#3a1911`

Inside editors and sheets, always reference `--ui-accent` / `--ui-on-accent` (and `--lt-*` tokens with dark fallbacks, enforced by `src/styles/lightTheme.test.ts`), never hard-coded `#ff5e36` or cool slate greys. Light-mode editors use `--lt-accent: #d8401c` with `--on-orange: #ffffff`.

## Typography & Fonts
- **App font:** `Plus Jakarta Sans` (loaded in `index.html`). Logo wordmark uses `Baloo 2` 800.
- **Editor-only meme fonts:** 20 additional Google Fonts loaded lazily via `src/utils/editorFonts.ts` (`loadEditorFonts()`) when `MemeEditor`, `VideoEditor`, or `GifMaker` mounts.
- **7-step scale (`src/styles/typeScale.test.ts`):** `--fs-xs` (`12px`), `--fs-sm` (`13px`), `--fs-base` (`15px`), `--fs-lg` (`17px`), `--fs-xl` (`22px`), `--fs-2xl` (`34px`), `--fs-display` (`60px`).

## Interaction & Quality Guardrails
- **Focus rings (`src/styles/focusRing.test.ts`):** Never force `outline: none !important` on keyboard focus (`:focus-visible`). Use `2px solid var(--accent-text)` / `var(--ui-accent)`.
- **Backdrop blur (`src/styles/glassBlur.test.ts`):** Max `20px` radius; always declare `-webkit-backdrop-filter` before `backdrop-filter`.
- **Touch targets:** Aim for `>= 44px` on primary mobile controls (never `< 24px` WCAG 2.2 SC 2.5.8). Use `::before`/`::after` padding for compact visuals (e.g., `.ex-card-star`, `.gm-handle`, `.ie-export-name-clear`).
- **Motion:** Respect `prefers-reduced-motion: reduce` with intentional brief feedback (`0.12s`), keeping state transitions readable. Avoid resting `will-change` and `transition: all`.
- **Landmarks & sheets:** Keep one `<main>` per page (`App.tsx`). Use `<div role="region">` inside full-screen makers. Pass `hideCloseHandle` on `Sheet` when rendering an explicit visible close button (`BrowseSheet`).

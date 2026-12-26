# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Casual creators on their phone. They make a quick meme, sticker or GIF to drop into a chat or post on social, often in a spare minute, then come back later to find, re-share or tweak what they made. No account needed: what they save stays on their device unless they choose to sign in and back it up.

## Product Purpose
MemeLime (memelime.com; formerly Meme Creator Studio) lets anyone make memes, stickers, GIFs and short meme videos in the browser (installable as a PWA and wrapped for Android), with no sign-up. Editing runs on the device; an optional sign-in adds a cloud backup. Success is a finished meme in the user's hands, downloaded or shared, in as few taps as possible.

## Positioning
Editing runs on the device: the image editor, background removal and video export (FFmpeg in the browser) work without uploading the user's pictures anywhere.

## Operating Context
Used one-handed on a phone, between other apps; output goes to chat apps and social feeds. Also usable on desktop in a browser.

## Capabilities and Constraints
- Makers: meme image editor, video editor, sticker maker, GIF maker, AI meme (captions from the AI Worker when it is set up, else a built-in library), layout/collage builder; Explore templates; finished memes to remix, on Home and in Explore. Face swap shows in dev builds only.
- My Studio holds the user's finished saves (memes, stickers, GIFs, videos) in IndexedDB on the device, with backup and restore to a `.memestudio` file. It shows finished saves only (confirmed 2026-11-24); editor drafts and folders are not part of it.
- An optional backend: sign-in, cloud backup and the template catalog (Supabase), and AI captions and crash reports (a Cloudflare Worker). Nothing needs an account; the app works without the backend.
- Heavy libraries load lazily; asset paths stay relative (`base: './'`).

## Brand Commitments
- The pages outside the editors use one iOS-style look (`src/components/pages/iosLook.css`): one flat page colour with no glow, solid cards and sheets with big round corners, very large titles, pill buttons, Plus Jakarta Sans. Dark by default with a warm off-white light theme.
- One orange (#ff5e36, `--accent`), only where a meme starts (Home's solid orange hero, a screen's main button, the dock's +), on the page you're on in the dock, and on links; near-black ink on it (white fails contrast except on the hero's large headline); the hero's own button is white with that ink, as it lies on the orange and on a picture. What is picked is the page's opposite colour, white on dark and black on light. The memes bring the rest of the colour, each shown at its own shape. No orange-to-pink gradients.
- The editors match the pages: the same flat page colour with no glow, the same greys, one orange for the main button and what is picked. Tools show a picture of what they do, not a line icon, where they can.
- Each maker has its own calm colour, the same on its card on Home and in its editor (Meme video the app's orange, never blue: the user's choice, 2026-12-23; AI violet, stickers green, GIF moss, face swap brick; `src/components/makers/makerColours.css`).

## Evidence on Hand
No real users, testimonials, metrics or pricing. Do not invent them. The "Pro" upgrade does not exist.

## Product Principles
- The user's own memes lead; chrome stays out of their way.
- A finished meme is one tap from shared or downloaded.
- Private by default: say plainly that saves live only on this device.
- Phone first, one hand, thumb reach.

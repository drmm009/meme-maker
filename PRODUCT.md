# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Casual creators on their phone. They make a quick meme, sticker or GIF to drop into a chat or post on social, often in a spare minute, then come back later to find, re-share or tweak what they made. No account; everything they save stays on their device.

## Product Purpose
MemeLime (memelime.com; formerly Meme Creator Studio) lets anyone make memes, stickers, GIFs and short meme videos in the browser (installable as a PWA and wrapped for Android), with no sign-up and no server. Success is a finished meme in the user's hands, downloaded or shared, in as few taps as possible.

## Positioning
Everything runs on the device: the image editor, background removal, face swap and video export (FFmpeg in the browser) work without uploading the user's pictures anywhere.

## Operating Context
Used one-handed on a phone, between other apps; output goes to chat apps and social feeds. Also usable on desktop in a browser.

## Capabilities and Constraints
- Makers: meme image editor, video editor, sticker maker, GIF maker, AI meme (captions from a built-in library, no AI backend), face swap, layout/collage builder; Explore templates; Social tab.
- My Studio holds the user's finished saves (memes, stickers, GIFs, videos) in IndexedDB on the device, with backup and restore to a `.memestudio` file. It shows finished saves only (confirmed 2026-11-24); editor drafts and folders are not part of it.
- No backend: sign-in is local only; there is no cloud sync.
- Heavy libraries load lazily; asset paths stay relative (`base: './'`).

## Brand Commitments
- The pages outside the editors use one iOS-style look (`src/components/pages/iosLook.css`): system greys, one orange accent (#ff5a36), large titles, Plus Jakarta Sans. Dark by default with a light theme.
- Each maker has its own accent (stickers green, GIF lime, AI violet, video blue).

## Evidence on Hand
No real users, testimonials, metrics or pricing. Do not invent them. The "Pro" upgrade does not exist.

## Product Principles
- The user's own memes lead; chrome stays out of their way.
- A finished meme is one tap from shared or downloaded.
- Private by default: say plainly that saves live only on this device.
- Phone first, one hand, thumb reach.

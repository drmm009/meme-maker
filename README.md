# MemeLime

Browser-first meme studio: templates, custom multi-panel builder, canvas-2D image editor, Konva video editor, FFmpeg video export, local gallery. PWA + Capacitor wrapper.

## Run
- `npm install`
- `npm run dev` (Vite, default `http://localhost:5173`; also on the local network by IP address or a `.local` name. Any other name, such as a tunnel's, must be listed in `DEV_ALLOWED_HOSTS=name1,name2`, which guards against DNS rebinding)
- `npm run build` / `npm run preview`
- `npm run lint` (oxlint)
- Deploy: `npm run deploy` (`gh-pages -d dist`) to GitHub Pages at https://memelime.com (`public/CNAME`); memelime.app redirects there

## Env (.env, see .env.example)
- `VITE_GIPHY_API_KEY=` optional. Without it, GIF search shows a disabled state and video templates fall back to local only. No hardcoded keys are shipped.
- `VITE_SUPABASE_URL=`, `VITE_SUPABASE_PUBLISHABLE_KEY=` optional: the template catalog and Google sign-in come from Supabase when set (in `.env.local` for builds, so the published site has them). Only the publishable key; never the secret key. `VITE_MEDIA_BASE=` where catalog files are served from (default the site itself).

## Database (Supabase)
- Project `memelime` in Mumbai (ap-south-1). Schema changes are SQL files in `supabase/migrations/`, applied in name order. Never edit one that has been pushed; add a new one.
- Tested in `npm test` against PGlite (`supabase/tests/`); no Docker needed.
- First time on a computer: `npx supabase login`, then `npx supabase link --project-ref <ref>` (the ref is in the project's dashboard URL; it asks for the database password).
- Meme formats in the catalog come from `src/data/memeFormats.ts`: after changing them, `node scripts/catalog/formatsToSql.ts > supabase/migrations/<timestamp>_seed_formats.sql` and push.
- Apply new migrations to the live database: `npx supabase db push --remote` (without `--remote` the CLI aims at a local database). After `npx supabase login` it signs in with a temporary login role, so no database password is needed (add `--dry-run` to preview first). It connects through the IPv4 pooler, since the direct database address is IPv6-only.

## Files (Cloudflare R2)
- memelime.com's DNS runs at Cloudflare (nameservers `ruth`/`sid.ns.cloudflare.com`; the GitHub Pages records are DNS only, not proxied). memelime.app still redirects at Spaceship.
- Bucket `memelime-media` (Asia-Pacific), served at **https://cdn.memelime.com** (TLS 1.2+, cached a day). Its CORS rules are `cloudflare/r2-cors.json`: memelime.com, the Android app (`https://localhost`) and local dev may load files, so the editor can draw and export them. Re-apply with `npx wrangler r2 bucket cors set memelime-media --file cloudflare/r2-cors.json`.
- The published site's `.env.local` sets `VITE_MEDIA_BASE=https://cdn.memelime.com/`, so catalog pictures come from the CDN. The 15 format pictures (and the two card previews) are there at the same paths as in `public/`; the app's built-in list keeps its own copies for offline use. When a format picture changes, upload it again.
- Upload a file (after `npx wrangler login`): `npx wrangler r2 object put memelime-media/<path> --file <file> --content-type <type> --remote`. Catalog rows store `<path>`; the app adds `VITE_MEDIA_BASE`.

## Notes
- Gallery + favorites + watermark live in `localStorage` (5MB quota — keep exports small).
- AI captions: from the built-in curated library for now; a backend will write them later.
- Heavy models load at runtime: MediaPipe (CDN; faces and background removal) and FFmpeg WASM.
- Optional local face-swap: `face_swap_server.py` on `:5174` (Vite proxies `/api/face-swap`). Requires `insightface` + `inswapper_128.onnx`.

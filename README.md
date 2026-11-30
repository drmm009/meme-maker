# MemeLime

Browser-first meme studio: templates, custom multi-panel builder, canvas-2D image editor, Konva video editor, FFmpeg video export, local gallery. PWA + Capacitor wrapper.

## Run
- `npm install`
- `npm run dev` (Vite, default `http://localhost:5173`)
- `npm run build` / `npm run preview`
- `npm run lint` (oxlint)
- Deploy: `npm run deploy` (`gh-pages -d dist`) to GitHub Pages at https://memelime.com (`public/CNAME`); memelime.app redirects there

## Env (.env, see .env.example)
- `VITE_GIPHY_API_KEY=` optional. Without it, GIF search shows a disabled state and video templates fall back to local only. No hardcoded keys are shipped.
- `VITE_SUPABASE_URL=`, `VITE_SUPABASE_PUBLISHABLE_KEY=` optional: the template catalog comes from Supabase when set (in `.env.local` for builds, so the published site has them). Only the publishable key; never the secret key. `VITE_MEDIA_BASE=` where catalog files are served from (default the site itself).

## Database (Supabase)
- Project `memelime` in Mumbai (ap-south-1). Schema changes are SQL files in `supabase/migrations/`, applied in name order. Never edit one that has been pushed; add a new one.
- Tested in `npm test` against PGlite (`supabase/tests/`); no Docker needed.
- First time on a computer: `npx supabase login`, then `npx supabase link --project-ref <ref>` (the ref is in the project's dashboard URL; it asks for the database password).
- Meme formats in the catalog come from `src/data/memeFormats.ts`: after changing them, `node scripts/catalog/formatsToSql.ts > supabase/migrations/<timestamp>_seed_formats.sql` and push.
- Apply new migrations to the live database: `npx supabase db push --remote` (without `--remote` the CLI aims at a local database). After `npx supabase login` it signs in with a temporary login role, so no database password is needed (add `--dry-run` to preview first). It connects through the IPv4 pooler, since the direct database address is IPv6-only.

## Notes
- Gallery + favorites + watermark live in `localStorage` (5MB quota — keep exports small).
- AI captions: from the built-in curated library for now; a backend will write them later.
- Heavy models load at runtime: MediaPipe (CDN; faces and background removal) and FFmpeg WASM.
- Optional local face-swap: `face_swap_server.py` on `:5174` (Vite proxies `/api/face-swap`). Requires `insightface` + `inswapper_128.onnx`.

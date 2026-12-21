import { defineConfig, loadEnv } from 'vite'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { withCsp } from './vite.csp.ts'

// https://vite.dev/config/
// The Face Swap samples are for development only (src/utils/features.ts): published builds leave them out.
const withoutDevFiles = {
  name: 'without-dev-files',
  apply: 'build',
  closeBundle: () => rmSync('dist/faces', { recursive: true, force: true })
}

// Every page's Content-Security-Policy (vite.csp.ts). On writeBundle: after the pages are written,
// before the service worker lists them by their contents (VitePWA, on closeBundle).
const contentSecurityPolicy = {
  name: 'content-security-policy',
  apply: 'build',
  async writeBundle() {
    for (const page of ['index.html', 'privacy/index.html', 'terms/index.html', 'report/index.html']) {
      writeFileSync(`dist/${page}`, await withCsp(readFileSync(`dist/${page}`, 'utf8')))
    }
  }
}

// Where the dev server sends face swaps: face_swap_server.py on this computer, or its copy on Modal
// (modal_face_swap.py) when .env.local has that one's address and token. Without a VITE_ prefix they
// stay in the dev server, out of the app.
const { FACE_SWAP_URL, FACE_SWAP_KEY, FACE_SWAP_SECRET } = loadEnv('development', process.cwd(), 'FACE_SWAP_')
const faceSwapServer = FACE_SWAP_URL
  ? { target: FACE_SWAP_URL, headers: { 'Modal-Key': FACE_SWAP_KEY || '', 'Modal-Secret': FACE_SWAP_SECRET || '' } }
  : { target: 'http://127.0.0.1:5174' }

export default defineConfig({
  base: './',
  // The speech worker imports transformers.js at runtime, which needs an ES module worker.
  worker: { format: 'es' },
  test: {
    // e2e/ is Playwright's (npm run e2e), in a real browser; .claude/ holds Claude Code's worktrees,
    // whole copies of the project with their own node_modules.
    exclude: ['node_modules/**', 'dist/**', 'android/**', '_old/**', 'e2e/**', '.claude/**'],
    testTimeout: 30000,
    isolate: false
  },
  // This computer only: the proxies below reach the local helpers and add the Modal token, so the
  // server isn't offered to the network, and Vite's Host check stays on (a page elsewhere can't reach
  // it by pointing its own name at 127.0.0.1). To try it on a phone on the same Wi-Fi, for a while:
  // npm run dev -- --host (addresses like 192.168.x.x pass the Host check).
  server: {
    proxy: {
      '/api/face-swap': {
        ...faceSwapServer,
        changeOrigin: true
      },
      // The video link helper (video_link_server.py), for the video editor's Paste link.
      '/api/video-link': {
        target: 'http://127.0.0.1:5175',
        changeOrigin: true
      }
    }
  },
  plugins: [
    react(),
    withoutDevFiles,
    contentSecurityPolicy,
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        maximumFileSizeToCacheInBytes: 5000000,
        // The privacy, terms and report pages (public/privacy, public/terms, public/report) are pages
        // of their own, not the app: opening them must never be answered with the app's index.html.
        navigateFallbackDenylist: [/\/(privacy|terms|report)(\/|$)/],
        // Not downloaded up front: the wasm engines, FFmpeg's core script and the emoji list
        // (emojibase's data.json, the data-* chunk). They are big and only some people use them;
        // the rule below keeps each one once it has loaded.
        globIgnores: ["**/*.wasm", "**/ffmpeg/ffmpeg-core.js", "**/assets/data-*.js"],
        runtimeCaching: [
          {
            // Built files have a hash in their name, so a cached copy never goes stale.
            urlPattern: ({ url }) => url.pathname.includes('/assets/') && /\.(js|mjs|css)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'lazy-chunks', expiration: { maxEntries: 80 } }
          }
        ]
      },
      manifest: {
        name: 'MemeLime',
        short_name: 'MemeLime',
        description: 'Free meme maker: memes, stickers, GIFs and meme videos',
        start_url: './',
        scope: './',
        display: 'standalone',
        theme_color: '#1a1a1a',
        icons: [
          // The lime on a full-bleed dark square, inside the maskable safe circle (public/app-icon.svg).
          {
            src: './app-icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          },
          // PNG copies (public/icons/) for installers and stores that don't take SVG.
          { src: './icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: './icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ],
        // Long-press the home-screen icon: each focused maker, by its link (src/components/editor/makers.ts).
        shortcuts: [
          { name: 'Make a sticker', short_name: 'Sticker', url: './#/stickers' },
          { name: 'AI meme', short_name: 'AI Meme', url: './#/ai-meme' },
          { name: 'GIF maker', short_name: 'GIF', url: './#/gif' },
          { name: 'Social card', short_name: 'Social Card', url: './#/social-card' }
        ].map((s) => ({ ...s, icons: [{ src: './favicon.svg', sizes: 'any', type: 'image/svg+xml' }] }))
      }
    })
  ],
})

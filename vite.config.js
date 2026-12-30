import { defineConfig, loadEnv } from 'vite'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { withCsp, withFrameGuard } from './vite.csp.ts'

// https://vite.dev/config/
// The Face Swap samples are for development only (src/utils/features.ts): published builds leave them out.
const withoutDevFiles = {
  name: 'without-dev-files',
  apply: 'build',
  closeBundle: () => rmSync('dist/faces', { recursive: true, force: true })
}

// Every page's frame guard and Content-Security-Policy (vite.csp.ts); builds only, so the dev server's
// pages can still be shown framed (tools' previews). On writeBundle: after the pages are written,
// before the service worker lists them by their contents (VitePWA, on closeBundle).
const contentSecurityPolicy = {
  name: 'content-security-policy',
  apply: 'build',
  async writeBundle() {
    for (const page of ['index.html', 'privacy/index.html', 'terms/index.html', 'report/index.html']) {
      writeFileSync(`dist/${page}`, await withCsp(withFrameGuard(readFileSync(`dist/${page}`, 'utf8'))))
    }
  }
}

// Where the dev server sends face swaps: face_swap_server.py on this computer, or its copy on Modal
// (modal_face_swap.py) when .env.local has that one's address and token. Without a VITE_ prefix they
// stay in the dev server, out of the app.
const { FACE_SWAP_URL, FACE_SWAP_KEY, FACE_SWAP_SECRET } = loadEnv('development', process.cwd(), 'FACE_SWAP_')
// The token goes only with requests from this computer: the dev server is on the local network too
// (server.host), and a phone or anyone else on the Wi-Fi mustn't swap on our Modal account.
const fromThisComputer = (req) => /^(::1$|127\.|::ffff:127\.)/.test(req.socket?.remoteAddress || '')
const faceSwapServer = FACE_SWAP_URL
  ? {
      target: FACE_SWAP_URL,
      configure: (proxy) => proxy.on('proxyReq', (proxyReq, req) => {
        if (!fromThisComputer(req)) return
        proxyReq.setHeader('Modal-Key', FACE_SWAP_KEY || '')
        proxyReq.setHeader('Modal-Secret', FACE_SWAP_SECRET || '')
      })
    }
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
  server: {
    // On the local network too, so a phone on the same Wi-Fi can open it by this computer's address.
    host: true,
    // Only these names (Vite always allows localhost and IP addresses): any name at all would let a
    // website the developer visits point its own name at this server (DNS rebinding) and read it, and
    // reach the helpers behind /api. A tunnel's name goes in DEV_ALLOWED_HOSTS (comma-separated).
    allowedHosts: ['.local', ...(process.env.DEV_ALLOWED_HOSTS || '').split(',').map((h) => h.trim()).filter(Boolean)],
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
        // Not downloaded up front: the wasm engines, FFmpeg's core script, the emoji list
        // (emojibase's data.json, the data-* chunk), and the heavy lazy editors/admin bundles.
        // The rule below keeps each one in the lazy-chunks cache once loaded.
        globIgnores: [
          "**/*.wasm",
          "**/ffmpeg/ffmpeg-core.js",
          "**/assets/data-*.js",
          "**/assets/MemeEditor-*.js",
          "**/assets/MemeEditor-*.css",
          "**/assets/VideoEditor-*.js",
          "**/assets/VideoEditor-*.css",
          "**/assets/desk-*.js",
          "**/assets/desk-*.css",
          "**/assets/useGifFrames-*.js",
          "**/assets/AdminPage-*.js",
          "**/assets/fluentStickers-*.js"
        ],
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
        // The dark page's colour (theme.css --bg-dark): the title bar, and the splash behind the icon.
        theme_color: '#0c0d11',
        background_color: '#0c0d11',
        icons: [
          // Transparent lime icons (no black square) for Google Search, browsers and non-masked uses.
          { src: './favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: './icons/favicon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: './icons/favicon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          // The lime on a full-bleed dark square, inside the maskable safe circle (Android/home screen).
          { src: './app-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
          { src: './icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: './icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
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

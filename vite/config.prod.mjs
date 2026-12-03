import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const GAME_BACKGROUND = '#1b1b2f';

// PWA lives only in the production config, so the dev server never registers a service worker.
//
// Updates never reload the page mid-game. A new version downloads and precaches in the
// background, then WAITS; it takes over only once every window of the game has been closed,
// so it applies the next time the game is opened. That is why:
// - registerType is 'prompt', not 'autoUpdate': in autoUpdate mode the plugin's
//   virtual:pwa-register helper (if ever imported) would skip waiting and reload the page.
// - injectRegister 'script' adds a tiny registerSW.js that only registers sw.js on load.
// - skipWaiting and clientsClaim are off, and we never send the SKIP_WAITING message.
const pwa = VitePWA({
    registerType: 'prompt',
    injectRegister: 'script',
    // globPatterns below already precache the icons and manifest; avoid listing them twice.
    includeManifestIcons: false,
    manifest: {
        name: 'Bro Nod',
        short_name: 'Bro Nod',
        description: 'Who leaked this to the ladies?',
        display: 'standalone',
        display_override: ['fullscreen'],
        orientation: 'portrait',
        theme_color: GAME_BACKGROUND,
        background_color: GAME_BACKGROUND,
        start_url: './',
        scope: './',
        icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
    },
    workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico,webp,jpg,jpeg,mp3,ogg,wav,m4a,woff,woff2,ttf,json}'],
        // The Phaser bundle is ~1.4 MB; Workbox skips files over 2 MB by default. Leave room for audio.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        skipWaiting: false,
        clientsClaim: false,
    },
});

export default defineConfig({
    base: './',
    logLevel: 'warning',
    build: {
        rollupOptions: {
            output: {
                manualChunks: {
                    phaser: ['phaser']
                }
            }
        },
        minify: 'terser',
        terserOptions: {
            compress: {
                passes: 2
            },
            mangle: true,
            format: {
                comments: false
            }
        }
    },
    server: {
        port: 8080
    },
    // Different port from the dev server (8080): a service worker registered by the preview
    // must never control the dev origin and serve it stale production files.
    preview: {
        port: 4173,
        strictPort: true
    },
    plugins: [pwa]
});

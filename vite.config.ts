import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const preview = process.env.PREVIEW_PAGE === '1'; // a private hosted test page: relative paths, no service worker
// where the app is served from, e.g. '/riichi-mahjong-school/' on GitHub Pages; '/' locally
const base = (process.env.BASE_PATH ?? '/').replace(/\/?$/, '/');

export default defineConfig({
  base: preview ? './' : base,
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
  build: { target: 'es2020', chunkSizeWarningLimit: 2000 },
  plugins: preview ? [] : [VitePWA({
    registerType: 'autoUpdate',
    injectRegister: 'auto',
    includeAssets: ['icons/*.png'],
    manifest: {
      name: 'Riichi Mahjong School', short_name: 'Riichi School', description: 'Learn and play riichi mahjong against computer players, offline.',
      start_url: base, scope: base, display: 'standalone', orientation: 'landscape', background_color: '#1F5A47', theme_color: '#1F5A47',
      icons: [
        { src: `${base}icons/icon-192.png`, sizes: '192x192', type: 'image/png' },
        { src: `${base}icons/icon-512.png`, sizes: '512x512', type: 'image/png' },
        { src: `${base}icons/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: { globPatterns: ['**/*.{js,css,html,png,svg,webmanifest,ogg,mp3,woff2}'], maximumFileSizeToCacheInBytes: 8 * 1024 * 1024, navigateFallback: `${base}index.html` },
  })],
});

import { voicePacks } from './src/audio/packs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

// Strict Content-Security-Policy for the built app: no third-party origins,
// network only to this site (voice clips) and the family cloud Worker (progress
// sync after a parent logs in; never photos), images only from the site or from
// in-memory blobs (device-only photo slots).
export const FAMILY_WORKER_ORIGIN = 'https://mojikazu-family-woff.kichijoji-osaki-clinic.workers.dev';
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  `connect-src 'self' ${FAMILY_WORKER_ORIGIN}`,
  "font-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function csp(): Plugin {
  return {
    name: 'iokun-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace('<meta charset="UTF-8">', `<meta charset="UTF-8">\n  <meta http-equiv="Content-Security-Policy" content="${CSP}">`);
    },
  };
}

export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 550,
    rollupOptions: { output: { manualChunks: id => /[/\\]node_modules[/\\]three[/\\]/.test(id) ? 'three' : undefined } },
  },
  plugins: [react(), csp(), VitePWA({
    strategies: 'injectManifest',
    srcDir: 'src', filename: 'sw.ts',
    registerType: 'autoUpdate',
    injectRegister: false,
    includeAssets: ['icons/icon.svg', 'icons/apple-touch-icon.png'],
    manifest: {
      name: 'いおくんのパンやさん',
      short_name: 'いおくんのパンやさん',
      description: '2さいの こどもと いっしょに あそぶ、どうぶつの パンやさん',
      lang: 'ja', start_url: './', scope: './', display: 'standalone', orientation: 'any',
      theme_color: '#ffd9a0', background_color: '#bfe6ff',
      icons: [
        { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
        { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icons/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    injectManifest: {
      maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}', ...voicePacks.core.map(file => `voices/${file}.mp3`)],
      // The filesystem can enumerate the same assets in a different order on CI.
      manifestTransforms: [async (entries) => ({
        manifest: entries.sort((a, b) => (a.url < b.url ? -1 : a.url > b.url ? 1 : 0)),
      })],
    },
  })],
  test: { include: ['src/**/*.test.{ts,tsx}'], environment: 'node' },
});

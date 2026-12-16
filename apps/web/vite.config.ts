import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// A full file path. On Windows the address starts with "/C:", so drop that first slash.
const EMPTY_MODULE = decodeURIComponent(new URL('./src/pdf/emptyModule.ts', import.meta.url).pathname).replace(/^\/(?=\w:)/, '');

// CSP for production only: the dev server needs inline scripts for hot reload.
function contentSecurityPolicy(apiBaseUrl: string): Plugin {
  let apiOrigin = '';
  try {
    apiOrigin = apiBaseUrl ? new URL(apiBaseUrl).origin : '';
  } catch {
    apiOrigin = '';
  }
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self' data:",
    `connect-src 'self'${apiOrigin ? ` ${apiOrigin}` : ''}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ');

  return {
    name: 'readam-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
      );
    },
  };
}

// Makes manifest.webmanifest and sw.js (from src/sw.ts) in production builds. Nothing happens in dev.
const pwa = VitePWA({
  strategies: 'injectManifest',
  srcDir: 'src',
  filename: 'sw.ts',
  includeManifestIcons: false, // already in globPatterns
  injectRegister: false, // src/pwa registers it, so it can ask before updating
  manifest: {
    id: '/',
    name: 'ReadAm',
    short_name: 'ReadAm',
    description: 'Read am before you sign am. Understand a property paper before you sign or pay.',
    lang: 'en',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    theme_color: '#1f4d3a',
    background_color: '#FAF8F4',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  injectManifest: {
    // Everything the app needs to open without internet.
    globPatterns: ['*.{html,svg}', 'icons/*.png', 'assets/*.{js,css}', 'assets/*-latin-*.woff2'],
    // Optional parts are kept the first time they are used instead (see src/sw.ts).
    // icon-maskable.svg is only the source for the PNG icons (scripts/generate-icons.mjs), never shown.
    globIgnores: ['assets/{buildPdf,combinePages,jspdf.es.min,SpeechPlayer,engine,emptyModule}-*.js', 'icon-maskable.svg'],
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  // Dev only: forward /api to the local backend (apps/api), so VITE_API_BASE_URL can stay empty.
  const apiProxyTarget = loadEnv(mode, '.', 'API_').API_PROXY_TARGET || 'http://localhost:8080';
  return {
    plugins: [react(), contentSecurityPolicy(env.VITE_API_BASE_URL ?? ''), pwa],
    server: { proxy: { '/api': { target: apiProxyTarget, changeOrigin: true }, '/health': { target: apiProxyTarget, changeOrigin: true } } },
    // Optional parts of jsPDF that ReadAm never uses.
    resolve: { alias: Object.fromEntries(['html2canvas', 'dompurify', 'canvg'].map((name) => [name, EMPTY_MODULE])) },
    worker: { format: 'es' },
    build: {
      target: 'es2020',
      sourcemap: false,
    },
  };
});

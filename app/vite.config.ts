import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  server: { port: 5173 },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Keyring', short_name: 'Keyring', description: 'Your properties, money and documents, shared with the people you choose',
        theme_color: '#0e6b68', background_color: '#f6f5f2', display: 'standalone', start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // The app shell only. Firestore keeps its own offline copy; its traffic goes to Google's hosts and is never cached here.
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, // the PDF worker is over the 2 MB default
        navigateFallback: '/index.html',
        importScripts: ['push-sw.js'], // the alert handlers, in app/public
        navigateFallbackDenylist: [/^\/__\//], // Firebase Hosting's reserved URLs, such as /__/firebase/init.json and /__/auth
      },
    }),
  ],
});

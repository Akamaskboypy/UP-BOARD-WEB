import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(), 
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['upboardlogo.png', 'icon.svg'],
        devOptions: {
          enabled: true
        },
        manifest: {
          name: 'UP Board Class 12',
          short_name: 'UP Board',
          description: 'Chapter-wise study tracker for UP Board Class 12',
          theme_color: '#F8FAFC',
          background_color: '#F8FAFC',
          display: 'standalone',
          icons: [
            {
              src: '/upboardlogo.png',
              sizes: '554x554',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: 'icon.svg',
              sizes: '192x192',
              type: 'image/svg+xml',
              purpose: 'any maskable'
            },
            {
              src: 'icon.svg',
              sizes: '512x512',
              type: 'image/svg+xml',
              purpose: 'any maskable'
            }
          ]
        }
      })
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});

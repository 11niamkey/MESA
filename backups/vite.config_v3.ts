import { fileURLToPath, URL } from 'node:url';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const BUILD_ID = `${Date.now()}`;

export default defineConfig({
  define: {
    __MESA_BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'mesa-version-manifest',
      closeBundle() {
        try {
          const outDir = resolve(fileURLToPath(new URL('.', import.meta.url)), 'dist');
          mkdirSync(outDir, { recursive: true });
          writeFileSync(
            resolve(outDir, 'version.json'),
            JSON.stringify({ buildId: BUILD_ID, builtAt: new Date().toISOString() })
          );
        } catch {
          // Non bloccare la build in caso di directory sola lettura
        }
      },
    },
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)),
    }
  },
  build: {
    rollupOptions: {
      output: {
        // Long-lived vendor chunks: app deploys don't invalidate the browser cache
        // for React/Firebase/Motion, which rarely change.
        manualChunks: {
          react: ['react', 'react-dom'],
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          motion: ['motion'],
        },
      },
    },
  },
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const pkg = require('./package.json');

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __DISPLAY_VERSION__: JSON.stringify(pkg.displayVersion || pkg.version),
  },
  base: './',
  // Treat Blockbench model files as bundled assets (imported via ?url).
  assetsInclude: ['**/*.bbmodel'],
  // Serve the root-level assets/ folder as the static public dir
  // PNG files placed in assets/ are served as /filename.png in dev
  // and copied to dist/ root in production builds
  publicDir: path.resolve(__dirname, 'assets'),
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          motion: ['framer-motion'],
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  css: {
    devSourcemap: true,
  },
});

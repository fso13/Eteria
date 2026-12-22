import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => ({
  // В собранном виде приложение кладётся в подпапку сайта (…/editor/),
  // поэтому ассеты должны запрашиваться относительно index.html.
  base: command === 'build' ? './' : '/',
  plugins: [react()],
  build: {
    outDir: '../editor',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('campaign-outline.json')) return 'campaign';
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('@xyflow') || id.includes('@dagrejs') || id.includes('dagre')) {
            return 'graph';
          }
          if (id.includes('lucide-react')) return 'icons';
          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
            return 'react';
          }
          return 'vendors';
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5183,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 5183,
    strictPort: true,
  },
}));

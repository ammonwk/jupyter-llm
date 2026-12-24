import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:6050' } },
  worker: { format: 'es', rollupOptions: { output: { entryFileNames: 'assets/kernel.worker-[hash].js' } } },
  build: { target: 'es2022', assetsInlineLimit: 0 },
});

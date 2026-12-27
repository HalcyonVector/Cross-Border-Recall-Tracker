import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative paths, so the build works from any folder, including a GitHub Pages project path.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 2000 },
});

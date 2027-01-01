import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// DevHire is deployed to GitHub Pages as a project site:
// https://muazali51180.github.io/devhire/
// so every asset URL must be prefixed with /devhire/.
export default defineConfig({
  plugins: [react()],
  base: '/devhire/',
});

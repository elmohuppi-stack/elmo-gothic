import { defineConfig } from 'vite';

export default defineConfig({
  // Havok lädt seine WASM-Datei selbst; Vorab-Bündeln würde den Pfad brechen.
  optimizeDeps: { exclude: ['@babylonjs/havok'] },
  build: { target: 'es2023', chunkSizeWarningLimit: 2000 },
});

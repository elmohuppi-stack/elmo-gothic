import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const PROBE_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)), 'assets-src/download');
const TYPES: Record<string, string> = {
  '.gltf': 'model/gltf+json',
  '.glb': 'model/gltf-binary',
  '.bin': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

/** Nur beim Entwickeln: Stilprobe-Dateien aus assets-src/download unter /_stilprobe/ ausliefern, ohne sie in public/ zu kopieren. */
function styleProbeFiles(): Plugin {
  return {
    name: 'style-probe-files',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = decodeURIComponent((req.url ?? '').split('?')[0] ?? '');
        if (!url.startsWith('/_stilprobe/')) return next();
        const file = normalize(join(PROBE_DIR, url.slice('/_stilprobe/'.length)));
        if (!file.startsWith(PROBE_DIR) || !statSync(file, { throwIfNoEntry: false })?.isFile()) return next();
        res.setHeader('Content-Type', TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream');
        createReadStream(file).pipe(res);
      });
    },
  };
}

export default defineConfig({
  // Läuft unter games.elmarhepp.de/games/elmo-gothic/: relative Pfade, sonst fehlen die Dateien.
  base: './',
  plugins: [styleProbeFiles()],
  // Havok lädt seine WASM-Datei selbst; Vorab-Bündeln würde den Pfad brechen.
  optimizeDeps: { exclude: ['@babylonjs/havok'] },
  build: { target: 'es2023', chunkSizeWarningLimit: 2000 },
});

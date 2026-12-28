import { defineConfig } from 'vite';

export default defineConfig({
  // Chemins relatifs : le jeu fonctionne aussi servi depuis un sous-dossier.
  base: './',
  // Rapier embarque son WASM en base64 : un gros fichier est attendu.
  build: { chunkSizeWarningLimit: 5000 },
});

/** Regroupe chaque commande du serveur en un fichier, pour l'image. */
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const ici = fileURLToPath(new URL('.', import.meta.url));
await build({
  absWorkingDir: ici,
  entryPoints: ['sauvegarder.ts', 'restaurer.ts', 'mot-de-passe.ts', 'controle-en-ligne.ts'],
  outdir: process.argv[2] ?? 'dist',
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  external: ['better-sqlite3'],
});

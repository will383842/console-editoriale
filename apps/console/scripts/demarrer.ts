/** Démarre la console construite (sortie « standalone »), sur 127.0.0.1 par défaut. */
import { spawn } from 'node:child_process';
import { cpSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const application = fileURLToPath(new URL('..', import.meta.url));
const autonome = path.join(application, '.next/standalone/apps/console');
if (!existsSync(path.join(autonome, 'server.js'))) {
  console.error('La console n’est pas construite. Lancez d’abord : pnpm build');
  process.exit(1);
}
cpSync(path.join(application, '.next/static'), path.join(autonome, '.next/static'), { recursive: true });

const serveur = spawn(process.execPath, ['server.js'], {
  cwd: autonome,
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'production',
    // HOSTNAME contient souvent le nom de la machine : on ne s'y fie pas. Utilisez HOTE.
    HOSTNAME: process.env.HOTE ?? '127.0.0.1',
    PORT: process.env.PORT ?? '3000',
    DONNEES_DIR: path.resolve(application, process.env.DONNEES_DIR ?? 'donnees'),
  },
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => serveur.kill(signal));
serveur.on('exit', (code) => process.exit(code ?? 0));

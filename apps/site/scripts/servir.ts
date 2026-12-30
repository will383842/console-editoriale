// Petit serveur pour voir le site construit : node scripts/servir.ts [dossier] [port]
import { readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const racine = resolve(process.argv[2] ?? 'out');
const port = Number(process.argv[3] ?? 3000);
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};

function lire(chemin: string): Buffer | null {
  try {
    return statSync(chemin).isFile() ? readFileSync(chemin) : null;
  } catch {
    return null;
  }
}

createServer((demande, reponse) => {
  let adresse: string;
  try {
    adresse = decodeURIComponent(new URL(demande.url ?? '/', 'http://local').pathname);
  } catch {
    adresse = '/404';
  }
  let chemin = join(racine, adresse, adresse.endsWith('/') ? 'index.html' : '');
  const dedans = chemin.startsWith(racine + sep);
  const contenu = dedans ? lire(chemin) : null;
  if (!contenu) chemin = join(racine, '404.html');
  reponse.writeHead(contenu ? 200 : 404, {
    'content-type': TYPES[extname(chemin)] ?? 'application/octet-stream',
    'x-content-type-options': 'nosniff',
  });
  reponse.end(contenu ?? lire(chemin) ?? 'Introuvable');
}).listen(port, '127.0.0.1', () => console.log(`Site servi sur http://127.0.0.1:${port}`));

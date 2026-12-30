/** Construit vraiment le site public avec un export, puis le sert. */
import { spawn, exec } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { APPLICATION } from './chemins';

const SITE = path.join(APPLICATION, '../site');
const VERROU = path.join(tmpdir(), 'recettes-a-construction-du-site');

/** Le site se construit toujours au même endroit : un seul à la fois. */
async function seul<T>(faire: () => Promise<T>): Promise<T> {
  for (;;) {
    try {
      mkdirSync(VERROU);
      break;
    } catch {
      const age = Date.now() - (statSync(VERROU, { throwIfNoEntry: false })?.mtimeMs ?? Date.now());
      if (age > 5 * 60_000) rmSync(VERROU, { recursive: true, force: true });
      await new Promise((fini) => setTimeout(fini, 500));
    }
  }
  try {
    return await faire();
  } finally {
    rmSync(VERROU, { recursive: true, force: true });
  }
}

export async function construireSite(fichierExport: string, sortie: string) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const cle of ['NODE_ENV', 'NODE_OPTIONS', 'CONTACT_ADRESSE', 'MENTIONS_LEGALES', 'FORCE_COLOR']) delete env[cle];
  await seul(async () => {
    await promisify(exec)('pnpm build', {
      cwd: SITE,
      env: {
        ...env,
        EXPORT_PUBLIC: fichierExport,
        SITE_INDEXABLE: 'oui',
        SITE_URL: 'https://exemple.test',
        NOM_AFFICHE: 'Camille Exemple',
        NEXT_TELEMETRY_DISABLED: '1',
      },
    });
    rmSync(sortie, { recursive: true, force: true });
    cpSync(path.join(SITE, 'out'), sortie, { recursive: true });
  });
}

/** Tous les fichiers construits, avec leur contenu brut. */
export const fichiers = (sortie: string) =>
  readdirSync(sortie, { recursive: true, encoding: 'utf8' })
    .filter((nom) => statSync(path.join(sortie, nom)).isFile())
    .map((nom) => ({ nom, contenu: readFileSync(path.join(sortie, nom)) }));

/** « nom du fichier : mot » pour chaque mot retrouvé, dans les noms comme dans les contenus. */
export const retrouves = (sortie: string, mots: string[]) =>
  fichiers(sortie).flatMap(({ nom, contenu }) =>
    mots
      .filter((mot) => contenu.includes(mot) || nom.toLowerCase().includes(mot.toLowerCase()))
      .map((mot) => `${nom} : ${mot}`),
  );

export async function servir<T>(sortie: string, port: number, faire: (adresse: string) => Promise<T>): Promise<T> {
  const serveur = spawn(process.execPath, ['scripts/servir.ts', sortie, String(port)], { cwd: SITE, stdio: ['ignore', 'pipe', 'inherit'] });
  const fin = once(serveur, 'exit');
  try {
    await once(serveur.stdout, 'data');
    return await faire(`http://127.0.0.1:${port}`);
  } finally {
    serveur.kill();
    await fin;
  }
}

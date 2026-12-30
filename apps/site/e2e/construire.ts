import { execSync, spawnSync } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CAS } from './cas.ts';

const dossier = fileURLToPath(new URL('..', import.meta.url));
// Aucun réglage de votre machine ne doit se glisser dans les essais.
const propres = { ...process.env };
for (const cle of ['NOM_AFFICHE', 'SITE_URL', 'SITE_INDEXABLE', 'CONTACT_ADRESSE', 'MENTIONS_LEGALES', 'PHOTO_ACCUEIL', 'PHOTO_ALT']) delete propres[cle];

const reglages = (env: Record<string, string>, fichier: string) => ({
  ...propres, ...env, EXPORT_PUBLIC: `essais/donnees/${fichier}.json`, NEXT_TELEMETRY_DISABLED: '1',
});

// Un export invalide doit arrêter la construction, avec un message clair et sans recopier son contenu.
console.log('Construction du cas « hostile » : elle doit échouer');
const essai = spawnSync('pnpm build', { cwd: dossier, shell: true, encoding: 'utf8', env: reglages({}, 'hostile') });
const journal = `${essai.stdout}${essai.stderr}`;
if (essai.status === 0) throw new Error('Un export invalide a été accepté.');
if (!journal.includes('EXPORT_PUBLIC : export invalide')) throw new Error(`Message peu clair :\n${journal}`);
if (journal.includes('SECRET-RESERVE')) throw new Error('Le journal recopie le contenu refusé.');

for (const [nom, cas] of Object.entries(CAS)) {
  console.log(`Construction du cas « ${nom} »`);
  execSync('pnpm build', {
    cwd: dossier,
    stdio: ['ignore', 'ignore', 'inherit'],
    env: reglages(cas.env, 'donnees' in cas ? cas.donnees : nom),
  });
  const copie = `${dossier}/sorties-essai/${nom}`;
  rmSync(copie, { recursive: true, force: true });
  cpSync(`${dossier}/out`, copie, { recursive: true });
}

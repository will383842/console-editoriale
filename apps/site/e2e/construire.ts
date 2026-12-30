import { execSync } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CAS } from './cas.ts';

const dossier = fileURLToPath(new URL('..', import.meta.url));
// Aucun réglage de votre machine ne doit se glisser dans les essais.
const propres = { ...process.env };
for (const cle of ['NOM_AFFICHE', 'SITE_URL', 'SITE_INDEXABLE', 'CONTACT_ADRESSE', 'MENTIONS_LEGALES']) delete propres[cle];

for (const [nom, { env }] of Object.entries(CAS)) {
  console.log(`Construction du cas « ${nom} »`);
  execSync('pnpm build', {
    cwd: dossier,
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...propres, ...env, EXPORT_PUBLIC: `essais/donnees/${nom}.json`, NEXT_TELEMETRY_DISABLED: '1' },
  });
  const copie = `${dossier}/sorties-essai/${nom}`;
  rmSync(copie, { recursive: true, force: true });
  cpSync(`${dossier}/out`, copie, { recursive: true });
}

/** Données FICTIVES pour les essais. Refusé si la base contient déjà des fiches. */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ouvrirBase } from '../src/serveur/base';
import { semer } from '../src/serveur/semences';

const application = fileURLToPath(new URL('..', import.meta.url));
process.chdir(application);
process.env.DONNEES_DIR = path.resolve(application, process.env.DONNEES_DIR ?? 'donnees');

const nombre = Number(process.argv[2] ?? 24);
if (!Number.isInteger(nombre) || nombre < 8 || nombre > 20_000) {
  console.error('Indiquez un nombre de fiches entre 8 et 20000.');
  process.exit(1);
}
const base = await ouvrirBase();
try {
  semer(base, nombre);
  console.log(`${nombre} fiches fictives ajoutées dans ${base.dossier}.`);
} catch (erreur) {
  console.error((erreur as Error).message);
  process.exitCode = 1;
} finally {
  base.fermer();
}

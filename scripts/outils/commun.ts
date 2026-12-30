/** Ce que partagent les commandes du serveur. */
import { existsSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { dossierDonnees } from '../../apps/console/src/serveur/config';

/** Un refus attendu : on affiche la phrase, sans détail technique. */
export class Refus extends Error {}

export const dossier = () => dossierDonnees();
export const fichierBase = (racine: string) => path.join(racine, 'console.sqlite');

/** La base existante, sans la créer ni la mettre à jour. */
export function ouvrirExistante(racine: string): Database.Database {
  if (!existsSync(fichierBase(racine))) {
    throw new Refus(`Aucune donnée trouvée dans ${racine}. Vérifiez DONNEES_DIR.`);
  }
  const db = new Database(fichierBase(racine), { fileMustExist: true });
  db.pragma('busy_timeout = 5000');
  db.pragma('foreign_keys = ON');
  return db;
}

/** Lance la commande, et traduit un refus en une phrase et un code de sortie 1. */
export async function lancer(commande: () => Promise<void>): Promise<void> {
  try {
    await commande();
  } catch (erreur) {
    console.error(erreur instanceof Refus ? erreur.message : erreur);
    process.exitCode = 1;
  }
}

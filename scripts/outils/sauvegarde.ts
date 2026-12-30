/** Fait une sauvegarde tout de suite. La console peut rester allumée. */
import { sauvegarderMaintenant } from '../../apps/console/src/serveur/sauvegarde';
import { ouvrirExistante } from './commun';

export async function sauvegarder(racine: string): Promise<string> {
  const db = ouvrirExistante(racine);
  try {
    return await sauvegarderMaintenant(db, racine);
  } finally {
    db.close();
  }
}

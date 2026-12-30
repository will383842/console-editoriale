/** Commande : restaurer une sauvegarde. Console arrêtée. */
import path from 'node:path';
import { dossier, lancer, Refus } from './outils/commun';
import { restaurer } from './outils/restauration';

await lancer(async () => {
  const fichier = process.argv[2];
  if (!fichier) throw new Refus('Indiquez la sauvegarde à restaurer : restaurer <fichier>');
  const { avant } = await restaurer(dossier(), path.resolve(fichier));
  console.log('Restauration faite. Vous pouvez redémarrer la console.');
  if (avant) console.log(`L’état d’avant est gardé ici : ${avant}`);
});

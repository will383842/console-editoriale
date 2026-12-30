/** Commande : restaurer une sauvegarde. Console arrêtée. */
import path from 'node:path';
import { dossier, lancer, Refus } from './outils/commun';
import { restaurer } from './outils/restauration';

await lancer(async () => {
  const fichier = process.argv[2];
  if (!fichier) throw new Refus('Indiquez la sauvegarde à restaurer : restaurer <fichier>');
  const { avant, eteintes, comparee } = await restaurer(dossier(), path.resolve(fichier));
  console.log('Restauration faite. Vous pouvez redémarrer la console.');
  if (eteintes.length === 0) console.log('Aucune fiche n’a été éteinte.');
  else console.log(`${eteintes.length === 1 ? '1 fiche a été éteinte' : `${eteintes.length} fiches ont été éteintes`} : ${eteintes.join(', ')}.`);
  console.log('Un site déjà en ligne ne change pas : exportez le public, puis reconstruisez-le.');
  if (!comparee) console.log('Les données d’avant étaient absentes ou illisibles : tout arrive éteint.');
  if (avant) console.log(`L’état d’avant est gardé ici : ${avant}`);
});

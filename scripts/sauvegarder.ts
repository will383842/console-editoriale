/** Commande : faire une sauvegarde. Affiche le chemin du fichier créé. */
import { dossier, lancer } from './outils/commun';
import { sauvegarder } from './outils/sauvegarde';

await lancer(async () => console.log(await sauvegarder(dossier())));
